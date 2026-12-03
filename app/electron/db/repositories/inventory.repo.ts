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
  StockMovement,
  StockMovementFilter,
  Store,
  StoreInput,
  StoreSchema,
  StoreStockSummary,
  StoreTransfer,
  StoreTransferInput,
  StoreTransferSchema,
  UpsertBatchInput,
  UpsertBatchSchema,
  WarehouseInventoryRow,
} from '../../../src/types/inventory';
import { TXN_TYPE_STOCK_TRANSFER } from '../../../src/types/transaction';
import { round2 } from '../../../src/utils/gst-calculator';
import { applyWarehouseStockDelta, applyBatchStockDelta, reconcileAllWarehouseStock } from './stock-sync';
import { SettingsRepository } from './settings.repo';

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

    const storeId = conn.transaction(() => {
      if (input.is_default === 1) {
        conn.prepare('UPDATE stores SET is_default = 0').run();
      }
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
      return res.lastInsertRowid;
    });

    return this.getStoreById(storeId)!;
  }

  public updateStore(id: number, input: Partial<StoreInput>): Store {
    const conn = this.getConn();
    const current = this.getStoreById(id);
    if (!current) throw new Error(`Store ${id} not found`);

    conn.transaction(() => {
      if (input.is_default === 1) {
        conn.prepare('UPDATE stores SET is_default = 0 WHERE store_id != ?').run(id);
      }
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
    });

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
          COUNT(DISTINCT CASE WHEN ss.quantity > 0 THEN ss.item_id END) as totalItemsCount,
          COALESCE(SUM(ss.quantity), 0) as totalQuantity,
          COALESCE(SUM(ss.quantity * i.item_purchase_unit_price), 0) as totalStockValue,
          COUNT(DISTINCT CASE
            WHEN i.item_id IS NOT NULL
              AND (
                (COALESCE(ss.min_stock_level, 0) > 0 AND ss.quantity <= ss.min_stock_level)
                OR (COALESCE(ss.min_stock_level, 0) = 0 AND COALESCE(i.item_min_stock_quantity, 0) > 0 AND ss.quantity <= i.item_min_stock_quantity)
              )
            THEN ss.item_id
          END) as lowStockItemsCount
        FROM stores s
        LEFT JOIN store_stock ss ON s.store_id = ss.store_id
        LEFT JOIN kb_items i ON ss.item_id = i.item_id AND i.item_is_active = 1 AND i.item_type = 1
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
      lowStockItemsCount: r.lowStockItemsCount || 0,
    }));
  }

  public getWarehouseInventory(storeId?: number): WarehouseInventoryRow[] {
    const conn = this.getConn();
    const whereClauses: string[] = ['s.is_active = 1', 'i.item_is_active = 1', 'i.item_type = 1'];
    const params: any[] = [];
    if (storeId && storeId > 0) {
      whereClauses.push('ss.store_id = ?');
      params.push(storeId);
    }

    const rows = conn
      .prepare(`
        SELECT
          ss.id,
          ss.store_id,
          s.store_name,
          s.store_code,
          i.item_id,
          i.item_name,
          COALESCE(i.item_code, '') as item_code,
          COALESCE(i.item_hsn_sac_code, '') as item_hsn_sac_code,
          COALESCE(c.category_name, 'General') as category_name,
          COALESCE(u.unit_short_name, 'PCS') as unit_short_name,
          ss.quantity,
          CASE WHEN COALESCE(ss.min_stock_level, 0) > 0 THEN ss.min_stock_level ELSE COALESCE(i.item_min_stock_quantity, 0) END as min_stock_level,
          COALESCE(NULLIF(ss.rack_bin_location, ''), i.item_location, '') as rack_bin_location,
          COALESCE(i.item_purchase_unit_price, 0) as purchase_price,
          COALESCE(i.item_sale_unit_price, 0) as sale_price,
          COALESCE(i.item_mrp, 0) as mrp,
          ROUND(ss.quantity * COALESCE(i.item_purchase_unit_price, 0), 2) as stock_value,
          COALESCE(ss.updated_at, '') as updated_at
        FROM store_stock ss
        JOIN stores s ON ss.store_id = s.store_id
        JOIN kb_items i ON ss.item_id = i.item_id
        LEFT JOIN kb_item_categories c ON i.category_id = c.category_id
        LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
        WHERE ${whereClauses.join(' AND ')}
        ORDER BY i.item_name ASC, s.is_default DESC, s.store_id ASC
      `)
      .all(...params) as any[];

    return rows.map((r) => ({
      ...r,
      quantity: round2(Number(r.quantity) || 0),
      min_stock_level: round2(Number(r.min_stock_level) || 0),
      purchase_price: round2(Number(r.purchase_price) || 0),
      sale_price: round2(Number(r.sale_price) || 0),
      mrp: round2(Number(r.mrp) || 0),
      stock_value: round2(Number(r.stock_value) || 0),
    }));
  }

  public updateStoreRackBin(
    storeId: number,
    itemId: number,
    rackBinLocation: string,
    minStockLevel?: number
  ): void {
    const conn = this.getConn();
    const existing = conn
      .prepare('SELECT id FROM store_stock WHERE store_id = ? AND item_id = ?')
      .get(storeId, itemId) as { id?: number } | undefined;
    if (existing?.id) {
      conn
        .prepare(`
          UPDATE store_stock SET
            rack_bin_location = ?,
            min_stock_level = COALESCE(?, min_stock_level),
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(rackBinLocation || '', minStockLevel ?? null, existing.id);
    } else {
      conn
        .prepare(`
          INSERT INTO store_stock (store_id, item_id, quantity, min_stock_level, rack_bin_location, updated_at)
          VALUES (?, ?, 0, ?, ?, CURRENT_TIMESTAMP)
        `)
        .run(storeId, itemId, minStockLevel ?? 0, rackBinLocation || '');
    }
  }

  public listStockMovements(filter: StockMovementFilter = {}): StockMovement[] {
    const conn = this.getConn();
    const whereClauses: string[] = [];
    const params: any[] = [];

    if (filter.store_id && filter.store_id > 0) {
      whereClauses.push('m.store_id = ?');
      params.push(filter.store_id);
    }
    if (filter.item_id && filter.item_id > 0) {
      whereClauses.push('m.item_id = ?');
      params.push(filter.item_id);
    }
    if (filter.movement_type && filter.movement_type !== 'ALL') {
      whereClauses.push('m.movement_type = ?');
      params.push(filter.movement_type);
    }
    if (filter.start_date) {
      whereClauses.push('DATE(m.created_at) >= DATE(?)');
      params.push(filter.start_date);
    }
    if (filter.end_date) {
      whereClauses.push('DATE(m.created_at) <= DATE(?)');
      params.push(filter.end_date);
    }
    if (filter.search && filter.search.trim()) {
      whereClauses.push('(i.item_name LIKE ? OR i.item_code LIKE ? OR m.reference_number LIKE ? OR m.notes LIKE ?)');
      const s = `%${filter.search.trim()}%`;
      params.push(s, s, s, s);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const limit = filter.limit && filter.limit > 0 ? Math.min(filter.limit, 1000) : 250;

    return conn
      .prepare(`
        SELECT
          m.*,
          COALESCE(i.item_name, 'Item #' || m.item_id) as item_name,
          COALESCE(i.item_code, '') as item_code,
          COALESCE(u.unit_short_name, 'PCS') as unit_short_name,
          COALESCE(s.store_name, 'Main Warehouse') as store_name,
          COALESCE(s.store_code, '') as store_code
        FROM kb_stock_movements m
        LEFT JOIN kb_items i ON m.item_id = i.item_id
        LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
        LEFT JOIN stores s ON m.store_id = s.store_id
        ${whereSql}
        ORDER BY m.movement_id DESC
        LIMIT ?
      `)
      .all(...params, limit) as StockMovement[];
  }

  public reconcileWarehouseStock(): { reconciledItems: number; totalDeltaAllocated: number } {
    return reconcileAllWarehouseStock(this.getConn(), true);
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
      new SettingsRepository(conn).assertDateNotLocked(input.transfer_date);
      const transferNumber = this.getNextTransferNumber();

      // 1. Create store_transfers record
      const transRes = conn
        .prepare(`
          INSERT INTO store_transfers (transfer_number, transfer_date, from_store_id, to_store_id, reference_no, status, notes)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          transferNumber,
          input.transfer_date,
          input.from_store_id,
          input.to_store_id,
          input.reference_no || transferNumber,
          input.status || 'COMPLETED',
          input.notes || ''
        );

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

        // B & C. Atomic Single-Source-of-Truth transfer out & transfer in + kb_stock_movements ledger
        applyWarehouseStockDelta(conn, {
          itemId: item.item_id,
          storeId: input.from_store_id,
          quantityDelta: -item.quantity,
          movementType: 'TRANSFER_OUT',
          referenceTransferId: transferId,
          referenceNumber: transferNumber,
          notes: `Transferred to Store #${input.to_store_id}${input.notes ? ` — ${input.notes}` : ''}`,
        });

        applyWarehouseStockDelta(conn, {
          itemId: item.item_id,
          storeId: input.to_store_id,
          quantityDelta: item.quantity,
          movementType: 'TRANSFER_IN',
          referenceTransferId: transferId,
          referenceNumber: transferNumber,
          notes: `Received from Store #${input.from_store_id}${input.notes ? ` — ${input.notes}` : ''}`,
        });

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

  public upsertItemBatch(rawInput: UpsertBatchInput): ItemBatch {
    const input = UpsertBatchSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      let targetBatchId = input.batch_id;
      const cleanBatch = input.batch_number.trim();

      if (targetBatchId) {
        const prev = conn
          .prepare('SELECT * FROM kb_item_batches WHERE batch_id = ?')
          .get(targetBatchId) as any;
        if (!prev) throw new Error(`Batch #${targetBatchId} not found`);

        conn
          .prepare(`
            UPDATE kb_item_batches SET
              store_id = ?,
              batch_number = ?,
              mfg_date = ?,
              expiry_date = ?,
              mrp = ?,
              purchase_price = ?,
              sale_price = ?,
              available_qty = ?,
              is_active = 1
            WHERE batch_id = ?
          `)
          .run(
            input.store_id,
            cleanBatch,
            input.mfg_date || null,
            input.expiry_date || null,
            input.mrp || 0,
            input.purchase_price || 0,
            input.sale_price || 0,
            input.available_qty,
            targetBatchId
          );

        if (input.sync_store_stock) {
          const qtyDiff = round2(input.available_qty - (Number(prev.available_qty) || 0));
          if (Math.abs(qtyDiff) > 0.0001) {
            applyWarehouseStockDelta(conn, {
              itemId: input.item_id,
              storeId: input.store_id,
              quantityDelta: qtyDiff,
              movementType: 'ADJUSTMENT',
              referenceNumber: `BATCH-${cleanBatch}`,
              notes: `Batch ${cleanBatch} quantity updated`,
            });
          }
        }
      } else {
        const existing = conn
          .prepare('SELECT batch_id, available_qty FROM kb_item_batches WHERE item_id = ? AND store_id = ? AND batch_number = ?')
          .get(input.item_id, input.store_id, cleanBatch) as any;

        applyBatchStockDelta(conn, {
          itemId: input.item_id,
          storeId: input.store_id,
          batchNumber: cleanBatch,
          mfgDate: input.mfg_date,
          expiryDate: input.expiry_date,
          mrp: input.mrp || 0,
          purchasePrice: input.purchase_price || 0,
          salePrice: input.sale_price || 0,
          quantityDelta: input.available_qty,
        });

        if (input.sync_store_stock && input.available_qty > 0) {
          applyWarehouseStockDelta(conn, {
            itemId: input.item_id,
            storeId: input.store_id,
            quantityDelta: input.available_qty,
            movementType: 'ADJUSTMENT',
            referenceNumber: `BATCH-${cleanBatch}`,
            notes: `Added stock under Batch ${cleanBatch}`,
          });
        }

        const inserted = conn
          .prepare('SELECT batch_id FROM kb_item_batches WHERE item_id = ? AND store_id = ? AND batch_number = ?')
          .get(input.item_id, input.store_id, cleanBatch) as any;
        targetBatchId = existing?.batch_id || inserted?.batch_id;
      }

      const list = this.listBatches({ item_id: input.item_id });
      const found = list.find((b) => b.batch_id === targetBatchId) || list[0];
      if (!found) throw new Error('Failed to save batch');
      return found;
    });
  }

  public deleteItemBatch(batchId: number): boolean {
    const conn = this.getConn();
    const res = conn.prepare('UPDATE kb_item_batches SET is_active = 0 WHERE batch_id = ?').run(batchId);
    return res.changes > 0;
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
