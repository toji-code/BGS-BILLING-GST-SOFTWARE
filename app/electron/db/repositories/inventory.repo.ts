import { getDatabaseConnection, SQLiteConnection } from '../connection';
import {
  BatchFilter,
  ItemBatch,
  ItemStoreStock,
  SERIAL_STATUS_DEFECTIVE,
  SERIAL_STATUS_IN_STOCK,
  SERIAL_STATUS_RETURNED,
  SERIAL_STATUS_SOLD,
  SerialDetail,
  SerialFilter,
  Store,
  StoreInput,
  StoreSchema,
  StoreStockSummary,
  StoreTransfer,
  StoreTransferInput,
  StoreTransferSchema,
} from '../../../src/types/inventory';
import { TXN_TYPE_STOCK_TRANSFER } from '../../../src/types/transaction';
import { round2 } from '../../../src/utils/gst-calculator';

export class InventoryRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  // ====================================================================
  // Stores / Warehouses Management
  // ====================================================================

  public listStores(): Store[] {
    const conn = this.getConn();
    const rows = conn
      .prepare('SELECT * FROM stores WHERE is_active = 1 ORDER BY is_default DESC, store_id ASC')
      .all() as any[];

    return rows.map((r) => ({
      store_id: r.store_id,
      store_name: r.store_name,
      store_code: r.store_code,
      address: r.address || '',
      phone: r.phone || '',
      is_default: r.is_default || 0,
      is_active: r.is_active || 1,
      created_at: r.created_at,
    }));
  }

  public createStore(rawInput: StoreInput): Store {
    const input = StoreSchema.parse(rawInput);
    const conn = this.getConn();

    const res = conn
      .prepare(`
        INSERT INTO stores (store_name, store_code, address, phone, is_default, is_active)
        VALUES (?, ?, ?, ?, ?, 1)
      `)
      .run(
        input.store_name,
        input.store_code.toUpperCase(),
        input.address || '',
        input.phone || '',
        input.is_default || 0
      );

    const storeId = res.lastInsertRowid;
    return this.getStoreById(storeId)!;
  }

  public updateStore(id: number, input: Partial<StoreInput>): Store {
    const conn = this.getConn();
    const current = this.getStoreById(id);
    if (!current) throw new Error(`Store ${id} not found`);

    conn
      .prepare(`
        UPDATE stores SET
          store_name = COALESCE(?, store_name),
          store_code = COALESCE(?, store_code),
          address = COALESCE(?, address),
          phone = COALESCE(?, phone),
          is_default = COALESCE(?, is_default)
        WHERE store_id = ?
      `)
      .run(
        input.store_name ?? null,
        input.store_code ? input.store_code.toUpperCase() : null,
        input.address ?? null,
        input.phone ?? null,
        input.is_default ?? null,
        id
      );

    return this.getStoreById(id)!;
  }

  public getStoreById(id: number): Store | null {
    const conn = this.getConn();
    const row = conn.prepare('SELECT * FROM stores WHERE store_id = ?').get(id) as any;
    if (!row) return null;
    return {
      store_id: row.store_id,
      store_name: row.store_name,
      store_code: row.store_code,
      address: row.address || '',
      phone: row.phone || '',
      is_default: row.is_default || 0,
      is_active: row.is_active || 1,
      created_at: row.created_at,
    };
  }

  public getStoreStockSummary(storeId?: number): StoreStockSummary[] {
    const conn = this.getConn();
    let whereClause = '';
    const params: any[] = [];
    if (storeId) {
      whereClause = 'WHERE s.store_id = ?';
      params.push(storeId);
    }

    const rows = conn
      .prepare(`
        SELECT 
          s.store_id,
          s.store_name,
          s.store_code,
          s.is_default,
          COUNT(DISTINCT ss.item_id) as totalItemsCount,
          COALESCE(SUM(ss.quantity), 0) as totalQuantity,
          COALESCE(SUM(ss.quantity * i.item_purchase_unit_price), 0) as totalStockValue
        FROM stores s
        LEFT JOIN store_stock ss ON s.store_id = ss.store_id AND ss.quantity > 0
        LEFT JOIN kb_items i ON ss.item_id = i.item_id
        ${whereClause}
        GROUP BY s.store_id, s.store_name, s.store_code, s.is_default
        ORDER BY s.is_default DESC, s.store_id ASC
      `)
      .all(...params) as any[];

    return rows.map((r) => ({
      store_id: r.store_id,
      store_name: r.store_name,
      store_code: r.store_code,
      is_default: r.is_default || 0,
      totalItemsCount: r.totalItemsCount || 0,
      totalQuantity: round2(r.totalQuantity || 0),
      totalStockValue: round2(r.totalStockValue || 0),
    }));
  }

  // ====================================================================
  // Inter-Warehouse Stock Transfer
  // ====================================================================

  private getNextTransferNumber(): string {
    const conn = this.getConn();
    let prefixRow = conn
      .prepare('SELECT prefix_val, sequence_num FROM kb_prefix WHERE voucher_type = ?')
      .get(TXN_TYPE_STOCK_TRANSFER) as any;

    if (!prefixRow) {
      conn
        .prepare('INSERT INTO kb_prefix (voucher_type, prefix_val, sequence_num) VALUES (?, ?, ?)')
        .run(TXN_TYPE_STOCK_TRANSFER, 'ST-', 1);
      prefixRow = { prefix_val: 'ST-', sequence_num: 1 };
    }

    const nextSeq = prefixRow.sequence_num || 1;
    const transferNumber = `${prefixRow.prefix_val}${String(nextSeq).padStart(4, '0')}`;
    conn
      .prepare('UPDATE kb_prefix SET sequence_num = sequence_num + 1 WHERE voucher_type = ?')
      .run(TXN_TYPE_STOCK_TRANSFER);

    return transferNumber;
  }

  public transferStock(rawInput: StoreTransferInput): StoreTransfer {
    const input = StoreTransferSchema.parse(rawInput);
    if (input.from_store_id === input.to_store_id) {
      throw new Error('Origin and destination stores cannot be identical');
    }

    const conn = this.getConn();

    return conn.transaction(() => {
      const transferNumber = this.getNextTransferNumber();

      // 1. Create store_transfers record
      const transRes = conn
        .prepare(`
          INSERT INTO store_transfers (transfer_number, transfer_date, from_store_id, to_store_id, notes)
          VALUES (?, ?, ?, ?, ?)
        `)
        .run(transferNumber, input.transfer_date, input.from_store_id, input.to_store_id, input.notes || '');

      const transferId = transRes.lastInsertRowid;

      // 2. Process items
      const insertItemStmt = conn.prepare(`
        INSERT INTO store_transfer_items (transfer_id, item_id, quantity, batch_number, serial_numbers_json)
        VALUES (?, ?, ?, ?, ?)
      `);

      for (const item of input.items) {
        // A. Verify origin store stock
        const originStock = conn
          .prepare('SELECT id, quantity FROM store_stock WHERE store_id = ? AND item_id = ?')
          .get(input.from_store_id, item.item_id) as any;

        const available = originStock?.quantity || 0;
        if (available < item.quantity) {
          const itm = conn.prepare('SELECT item_name FROM kb_items WHERE item_id = ?').get(item.item_id) as any;
          throw new Error(
            `Insufficient stock for "${itm?.item_name || item.item_id}" in source warehouse. Available: ${available}, Transfer: ${item.quantity}`
          );
        }

        // B. Decrement origin store_stock
        conn
          .prepare('UPDATE store_stock SET quantity = quantity - ? WHERE id = ?')
          .run(item.quantity, originStock.id);

        // C. Increment destination store_stock
        const destStock = conn
          .prepare('SELECT id, quantity FROM store_stock WHERE store_id = ? AND item_id = ?')
          .get(input.to_store_id, item.item_id) as any;

        if (destStock) {
          conn
            .prepare('UPDATE store_stock SET quantity = quantity + ? WHERE id = ?')
            .run(item.quantity, destStock.id);
        } else {
          conn
            .prepare('INSERT INTO store_stock (store_id, item_id, quantity) VALUES (?, ?, ?)')
            .run(input.to_store_id, item.item_id, item.quantity);
        }

        // D. Update batch location / balance
        if (item.batch_number && item.batch_number.trim()) {
          const batchNum = item.batch_number.trim();
          conn
            .prepare(
              'UPDATE kb_item_batches SET available_qty = MAX(0, available_qty - ?) WHERE item_id = ? AND store_id = ? AND batch_number = ?'
            )
            .run(item.quantity, item.item_id, input.from_store_id, batchNum);

          const destBatch = conn
            .prepare(
              'SELECT batch_id FROM kb_item_batches WHERE item_id = ? AND store_id = ? AND batch_number = ?'
            )
            .get(item.item_id, input.to_store_id, batchNum) as any;

          if (destBatch) {
            conn
              .prepare('UPDATE kb_item_batches SET available_qty = available_qty + ? WHERE batch_id = ?')
              .run(item.quantity, destBatch.batch_id);
          } else {
            const origBatch = conn
              .prepare('SELECT * FROM kb_item_batches WHERE item_id = ? AND store_id = ? AND batch_number = ?')
              .get(item.item_id, input.from_store_id, batchNum) as any;

            conn
              .prepare(`
                INSERT INTO kb_item_batches (
                  item_id, store_id, batch_number, mfg_date, expiry_date, mrp, purchase_price, sale_price, available_qty, is_active
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
              `)
              .run(
                item.item_id,
                input.to_store_id,
                batchNum,
                origBatch?.mfg_date || null,
                origBatch?.expiry_date || null,
                origBatch?.mrp || 0,
                origBatch?.purchase_price || 0,
                origBatch?.sale_price || 0,
                item.quantity
              );
          }
        }

        // E. Update Serials store_id
        if (item.serial_numbers && item.serial_numbers.length > 0) {
          const updateSerialStmt = conn.prepare(
            'UPDATE kb_serial_details SET store_id = ? WHERE item_id = ? AND serial_number = ?'
          );
          for (const s of item.serial_numbers) {
            if (s && s.trim()) {
              updateSerialStmt.run(input.to_store_id, item.item_id, s.trim());
            }
          }
        }

        insertItemStmt.run(
          transferId,
          item.item_id,
          item.quantity,
          item.batch_number || '',
          JSON.stringify(item.serial_numbers || [])
        );
      }

      return this.getStoreTransferById(transferId)!;
    });
  }

  public getStoreTransferById(transferId: number): StoreTransfer | null {
    const conn = this.getConn();
    const row = conn
      .prepare(`
        SELECT 
          st.*,
          s1.store_name as from_store_name,
          s2.store_name as to_store_name,
          COUNT(sti.id) as items_count,
          COALESCE(SUM(sti.quantity), 0) as total_quantity
        FROM store_transfers st
        LEFT JOIN stores s1 ON st.from_store_id = s1.store_id
        LEFT JOIN stores s2 ON st.to_store_id = s2.store_id
        LEFT JOIN store_transfer_items sti ON st.transfer_id = sti.transfer_id
        WHERE st.transfer_id = ?
        GROUP BY st.transfer_id
      `)
      .get(transferId) as any;

    if (!row) return null;

    const itemRows = conn
      .prepare(`
        SELECT 
          sti.*,
          i.item_name,
          i.item_code
        FROM store_transfer_items sti
        LEFT JOIN kb_items i ON sti.item_id = i.item_id
        WHERE sti.transfer_id = ?
      `)
      .all(transferId) as any[];

    return {
      transfer_id: row.transfer_id,
      transfer_number: row.transfer_number,
      transfer_date: row.transfer_date,
      from_store_id: row.from_store_id,
      from_store_name: row.from_store_name,
      to_store_id: row.to_store_id,
      to_store_name: row.to_store_name,
      notes: row.notes || '',
      items_count: row.items_count,
      total_quantity: row.total_quantity,
      created_at: row.created_at,
      items: itemRows.map((ir) => ({
        id: ir.id,
        transfer_id: ir.transfer_id,
        item_id: ir.item_id,
        item_name: ir.item_name,
        item_code: ir.item_code,
        quantity: ir.quantity,
        batch_number: ir.batch_number,
        serial_numbers: JSON.parse(ir.serial_numbers_json || '[]'),
      })),
    };
  }

  public listStoreTransfers(): StoreTransfer[] {
    const conn = this.getConn();
    const rows = conn
      .prepare(`
        SELECT 
          st.*,
          s1.store_name as from_store_name,
          s2.store_name as to_store_name,
          COUNT(sti.id) as items_count,
          COALESCE(SUM(sti.quantity), 0) as total_quantity
        FROM store_transfers st
        LEFT JOIN stores s1 ON st.from_store_id = s1.store_id
        LEFT JOIN stores s2 ON st.to_store_id = s2.store_id
        LEFT JOIN store_transfer_items sti ON st.transfer_id = sti.transfer_id
        GROUP BY st.transfer_id
        ORDER BY st.transfer_date DESC, st.transfer_id DESC
      `)
      .all() as any[];

    return rows.map((r) => ({
      transfer_id: r.transfer_id,
      transfer_number: r.transfer_number,
      transfer_date: r.transfer_date,
      from_store_id: r.from_store_id,
      from_store_name: r.from_store_name,
      to_store_id: r.to_store_id,
      to_store_name: r.to_store_name,
      notes: r.notes || '',
      items_count: r.items_count,
      total_quantity: r.total_quantity,
      created_at: r.created_at,
    }));
  }

  // ====================================================================
  // Batches & Expiry Management
  // ====================================================================

  public listBatches(filter: BatchFilter = {}): ItemBatch[] {
    const conn = this.getConn();
    const whereClauses: string[] = ['b.is_active = 1'];
    const params: any[] = [];

    if (filter.item_id) {
      whereClauses.push('b.item_id = ?');
      params.push(filter.item_id);
    }

    if (filter.store_id) {
      whereClauses.push('b.store_id = ?');
      params.push(filter.store_id);
    }

    if (filter.search && filter.search.trim()) {
      whereClauses.push('(b.batch_number LIKE ? OR i.item_name LIKE ? OR i.item_code LIKE ?)');
      const s = `%${filter.search.trim()}%`;
      params.push(s, s, s);
    }

    const sql = `
      SELECT 
        b.*,
        i.item_name,
        i.item_code,
        s.store_name
      FROM kb_item_batches b
      LEFT JOIN kb_items i ON b.item_id = i.item_id
      LEFT JOIN stores s ON b.store_id = s.store_id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY b.expiry_date ASC, b.batch_id DESC
    `;

    const rows = conn.prepare(sql).all(...params) as any[];
    const now = new Date();
    const nowTime = now.getTime();

    const batches: ItemBatch[] = [];

    for (const r of rows) {
      let daysToExpiry: number | null = null;
      let expiryStatus: 'expired' | 'expiring_soon' | 'healthy' = 'healthy';

      if (r.expiry_date) {
        const expDate = new Date(r.expiry_date);
        if (!isNaN(expDate.getTime())) {
          const diffMs = expDate.getTime() - nowTime;
          daysToExpiry = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

          if (daysToExpiry <= 0) {
            expiryStatus = 'expired';
          } else if (daysToExpiry <= (filter.expiringSoonDays || 60)) {
            expiryStatus = 'expiring_soon';
          }
        }
      }

      // Filter by expiry criteria if specified
      if (filter.expiringSoonDays && expiryStatus !== 'expiring_soon' && expiryStatus !== 'expired') {
        continue;
      }
      if (filter.includeExpired === false && expiryStatus === 'expired') {
        continue;
      }

      batches.push({
        batch_id: r.batch_id,
        item_id: r.item_id,
        item_name: r.item_name,
        item_code: r.item_code,
        store_id: r.store_id,
        store_name: r.store_name,
        batch_number: r.batch_number,
        mfg_date: r.mfg_date,
        expiry_date: r.expiry_date,
        mrp: r.mrp || 0,
        purchase_price: r.purchase_price || 0,
        sale_price: r.sale_price || 0,
        available_qty: r.available_qty || 0,
        is_active: r.is_active || 1,
        created_at: r.created_at,
        days_to_expiry: daysToExpiry,
        expiry_status: expiryStatus,
      });
    }

    return batches;
  }

  // ====================================================================
  // Serial / IMEI Management
  // ====================================================================

  public listSerials(filter: SerialFilter = {}): SerialDetail[] {
    const conn = this.getConn();
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (filter.item_id) {
      whereClauses.push('sd.item_id = ?');
      params.push(filter.item_id);
    }

    if (filter.store_id) {
      whereClauses.push('sd.store_id = ?');
      params.push(filter.store_id);
    }

    if (filter.status) {
      whereClauses.push('sd.status = ?');
      params.push(filter.status);
    }

    if (filter.search && filter.search.trim()) {
      whereClauses.push('(sd.serial_number LIKE ? OR i.item_name LIKE ? OR i.item_code LIKE ?)');
      const s = `%${filter.search.trim()}%`;
      params.push(s, s, s);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const sql = `
      SELECT 
        sd.*,
        i.item_name,
        i.item_code,
        s.store_name,
        tp.txn_ref_number_char as purchase_ref_number,
        ts.txn_ref_number_char as sale_ref_number
      FROM kb_serial_details sd
      LEFT JOIN kb_items i ON sd.item_id = i.item_id
      LEFT JOIN stores s ON sd.store_id = s.store_id
      LEFT JOIN kb_transactions tp ON sd.purchase_txn_id = tp.txn_id
      LEFT JOIN kb_transactions ts ON sd.sale_txn_id = ts.txn_id
      ${whereSql}
      ORDER BY sd.serial_id DESC
    `;

    const rows = conn.prepare(sql).all(...params) as any[];

    return rows.map((r) => ({
      serial_id: r.serial_id,
      item_id: r.item_id,
      item_name: r.item_name,
      item_code: r.item_code,
      store_id: r.store_id,
      store_name: r.store_name,
      serial_number: r.serial_number,
      status: r.status,
      purchase_txn_id: r.purchase_txn_id,
      purchase_ref_number: r.purchase_ref_number,
      sale_txn_id: r.sale_txn_id,
      sale_ref_number: r.sale_ref_number,
      notes: r.notes || '',
      created_at: r.created_at,
    }));
  }

  public lookupSerial(serialNumber: string): SerialDetail | null {
    const list = this.listSerials({ search: serialNumber.trim() });
    const exact = list.find((s) => s.serial_number.toLowerCase() === serialNumber.trim().toLowerCase());
    return exact || null;
  }
}
