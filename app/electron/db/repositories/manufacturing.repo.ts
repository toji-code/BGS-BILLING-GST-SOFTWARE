import { getDatabaseConnection, SQLiteConnection } from '../connection';
import {
  BOMComponentDetail,
  BOMHeaderDetail,
  BOMHeaderSchema,
  CreateBOMInput,
  ExecuteProductionInput,
  ExecuteProductionSchema,
  ManufacturingOrder,
} from '../../../src/types/manufacturing';
import {
  TXN_TYPE_MANUFACTURING_IN,
  TXN_TYPE_MANUFACTURING_OUT,
} from '../../../src/types/transaction';
import { round2 } from '../../../src/utils/gst-calculator';
import { applyWarehouseStockDelta, getPrimaryStoreId } from './stock-sync';

export class ManufacturingRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  private getNextManufacturingNumber(): string {
    const conn = this.getConn();
    let prefixRow = conn
      .prepare('SELECT prefix_val, sequence_num FROM kb_prefix WHERE voucher_type = ?')
      .get(TXN_TYPE_MANUFACTURING_OUT) as any;

    if (!prefixRow) {
      conn
        .prepare('INSERT INTO kb_prefix (voucher_type, prefix_val, sequence_num) VALUES (?, ?, ?)')
        .run(TXN_TYPE_MANUFACTURING_OUT, 'MFG-', 1);
      prefixRow = { prefix_val: 'MFG-', sequence_num: 1 };
    }

    const nextSeq = prefixRow.sequence_num || 1;
    const mfgNumber = `${prefixRow.prefix_val}${String(nextSeq).padStart(4, '0')}`;
    conn
      .prepare('UPDATE kb_prefix SET sequence_num = sequence_num + 1 WHERE voucher_type = ?')
      .run(TXN_TYPE_MANUFACTURING_OUT);

    return mfgNumber;
  }

  // ====================================================================
  // Bill of Materials (BOM) Management
  // ====================================================================

  public listBOMs(): BOMHeaderDetail[] {
    const conn = this.getConn();
    const rows = conn
      .prepare(`
        SELECT 
          h.*,
          i.item_name as finished_item_name,
          i.item_code as finished_item_code
        FROM item_bom_headers h
        LEFT JOIN kb_items i ON h.finished_item_id = i.item_id
        WHERE h.is_active = 1
        ORDER BY h.bom_id DESC
      `)
      .all() as any[];

    return rows.map((r) => this.getBOMById(r.bom_id)!);
  }

  public getBOMById(id: number): BOMHeaderDetail | null {
    const conn = this.getConn();
    const header = conn
      .prepare(`
        SELECT 
          h.*,
          i.item_name as finished_item_name,
          i.item_code as finished_item_code
        FROM item_bom_headers h
        LEFT JOIN kb_items i ON h.finished_item_id = i.item_id
        WHERE h.bom_id = ?
      `)
      .get(id) as any;

    if (!header) return null;

    const componentRows = conn
      .prepare(`
        SELECT 
          c.*,
          i.item_name as raw_item_name,
          i.item_code as raw_item_code,
          i.item_stock_quantity as current_stock,
          i.item_purchase_unit_price as purchase_price,
          u.unit_name
        FROM item_bom_components c
        LEFT JOIN kb_items i ON c.raw_item_id = i.item_id
        LEFT JOIN kb_item_units u ON c.unit_id = u.unit_id
        WHERE c.bom_id = ?
        ORDER BY c.id ASC
      `)
      .all(id) as any[];

    let rawMaterialCost = 0;
    const components: BOMComponentDetail[] = componentRows.map((cr) => {
      const price = cr.purchase_price || 0;
      const compCost = round2(cr.quantity_per_batch * price);
      rawMaterialCost = round2(rawMaterialCost + compCost);

      return {
        id: cr.id,
        bom_id: cr.bom_id,
        raw_item_id: cr.raw_item_id,
        raw_item_name: cr.raw_item_name,
        raw_item_code: cr.raw_item_code,
        quantity_per_batch: cr.quantity_per_batch,
        unit_id: cr.unit_id,
        unit_name: cr.unit_name || 'PCS',
        current_stock: cr.current_stock || 0,
        purchase_price: price,
        component_cost: compCost,
      };
    });

    const addCost = header.additional_cost || 0;
    const totalBatchCost = round2(rawMaterialCost + addCost);
    const outQty = header.output_quantity > 0 ? header.output_quantity : 1;
    const estimatedUnitCost = round2(totalBatchCost / outQty);

    return {
      bom_id: header.bom_id,
      finished_item_id: header.finished_item_id,
      finished_item_name: header.finished_item_name,
      finished_item_code: header.finished_item_code,
      bom_name: header.bom_name,
      output_quantity: outQty,
      additional_cost: addCost,
      notes: header.notes || '',
      is_active: header.is_active || 1,
      created_at: header.created_at,
      components_count: components.length,
      raw_material_cost: rawMaterialCost,
      total_batch_cost: totalBatchCost,
      estimated_unit_cost: estimatedUnitCost,
      components,
    };
  }

  public createBOM(rawInput: CreateBOMInput): BOMHeaderDetail {
    const input = BOMHeaderSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      const res = conn
        .prepare(`
          INSERT INTO item_bom_headers (finished_item_id, bom_name, output_quantity, additional_cost, notes, is_active)
          VALUES (?, ?, ?, ?, ?, 1)
        `)
        .run(
          input.finished_item_id,
          input.bom_name,
          input.output_quantity || 1.0,
          input.additional_cost || 0.0,
          input.notes || ''
        );

      const bomId = res.lastInsertRowid;

      const insertComp = conn.prepare(`
        INSERT INTO item_bom_components (bom_id, raw_item_id, quantity_per_batch, unit_id)
        VALUES (?, ?, ?, ?)
      `);

      for (const comp of input.components) {
        insertComp.run(bomId, comp.raw_item_id, comp.quantity_per_batch, comp.unit_id || 1);
      }

      return this.getBOMById(bomId)!;
    });
  }

  public updateBOM(id: number, rawInput: CreateBOMInput): BOMHeaderDetail {
    const input = BOMHeaderSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      conn
        .prepare(`
          UPDATE item_bom_headers SET
            finished_item_id = ?,
            bom_name = ?,
            output_quantity = ?,
            additional_cost = ?,
            notes = ?
          WHERE bom_id = ?
        `)
        .run(
          input.finished_item_id,
          input.bom_name,
          input.output_quantity || 1.0,
          input.additional_cost || 0.0,
          input.notes || '',
          id
        );

      // Re-create components
      conn.prepare('DELETE FROM item_bom_components WHERE bom_id = ?').run(id);

      const insertComp = conn.prepare(`
        INSERT INTO item_bom_components (bom_id, raw_item_id, quantity_per_batch, unit_id)
        VALUES (?, ?, ?, ?)
      `);

      for (const comp of input.components) {
        insertComp.run(id, comp.raw_item_id, comp.quantity_per_batch, comp.unit_id || 1);
      }

      return this.getBOMById(id)!;
    });
  }

  public deleteBOM(id: number): boolean {
    const conn = this.getConn();
    return conn.transaction(() => {
      conn.prepare('UPDATE item_bom_headers SET is_active = 0 WHERE bom_id = ?').run(id);
      return true;
    });
  }

  // ====================================================================
  // Production Execution
  // ====================================================================

  public executeProduction(rawInput: ExecuteProductionInput): ManufacturingOrder {
    const input = ExecuteProductionSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      const bom = this.getBOMById(input.bom_id);
      if (!bom) {
        throw new Error(`BOM Recipe ${input.bom_id} not found`);
      }

      const defaultStore = input.store_id || getPrimaryStoreId(conn);
      const rawStoreId = input.raw_store_id || defaultStore;
      const finishedStoreId = input.finished_store_id || defaultStore;
      const mult = input.batch_multiplier || 1.0;
      const producedQty = round2(bom.output_quantity * mult);

      // 1. Availability validation: Check every component in raw material warehouse
      for (const comp of bom.components) {
        const requiredQty = round2(comp.quantity_per_batch * mult);
        const storeStockRow = conn
          .prepare('SELECT quantity FROM store_stock WHERE store_id = ? AND item_id = ?')
          .get(rawStoreId, comp.raw_item_id) as any;

        const available = storeStockRow?.quantity || 0;
        if (available < requiredQty) {
          throw new Error(
            `Insufficient raw material: "${comp.raw_item_name}" requires ${requiredQty} units, but only ${available} available in selected warehouse.`
          );
        }
      }

      const mfgNumber = this.getNextManufacturingNumber();

      // 2. Deduct Raw Materials atomically via store_stock + kb_items + kb_stock_movements
      let totalRawMaterialCost = 0;

      for (const comp of bom.components) {
        const requiredQty = round2(comp.quantity_per_batch * mult);
        const itemRow = conn
          .prepare('SELECT item_purchase_unit_price FROM kb_items WHERE item_id = ?')
          .get(comp.raw_item_id) as any;

        const price = itemRow?.item_purchase_unit_price || 0;
        totalRawMaterialCost = round2(totalRawMaterialCost + requiredQty * price);

        applyWarehouseStockDelta(conn, {
          itemId: comp.raw_item_id,
          storeId: rawStoreId,
          quantityDelta: -requiredQty,
          movementType: 'MANUFACTURING_IN',
          referenceNumber: mfgNumber,
          notes: `Consumed for BOM: ${bom.bom_name} (${mfgNumber})`,
        });
      }

      // 3. Add Finished Good atomically via store_stock + kb_items + kb_stock_movements
      const additionalCost =
        input.additional_cost !== undefined ? input.additional_cost : round2(bom.additional_cost * mult);
      const totalProductionCost = round2(totalRawMaterialCost + additionalCost);
      const unitCost = round2(totalProductionCost / producedQty);

      applyWarehouseStockDelta(conn, {
        itemId: bom.finished_item_id,
        storeId: finishedStoreId,
        quantityDelta: producedQty,
        movementType: 'MANUFACTURING_OUT',
        referenceNumber: mfgNumber,
        notes: `Produced via BOM: ${bom.bom_name} (${mfgNumber})`,
        overridePurchaseUnitPrice: unitCost,
      });

      // 4. Create Manufacturing Order record
      const mfgRes = conn
        .prepare(`
          INSERT INTO manufacturing_orders (
            mfg_number, mfg_date, bom_id, finished_item_id, store_id, batch_multiplier,
            produced_qty, raw_material_cost, additional_cost, total_production_cost, unit_cost, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          mfgNumber,
          input.mfg_date,
          bom.bom_id,
          bom.finished_item_id,
          finishedStoreId,
          mult,
          producedQty,
          totalRawMaterialCost,
          additionalCost,
          totalProductionCost,
          unitCost,
          input.notes || ''
        );

      const mfgId = mfgRes.lastInsertRowid;

      // Update reference_mfg_id on logged movements for audit traceability
      conn
        .prepare('UPDATE kb_stock_movements SET reference_mfg_id = ? WHERE reference_number = ?')
        .run(mfgId, mfgNumber);

      // 5. Insert audit transaction records into kb_transactions
      // Raw materials consumption (TXN_TYPE_MANUFACTURING_IN = 53)
      conn
        .prepare(`
          INSERT INTO kb_transactions (
            txn_firm_id, txn_cash_amount, txn_balance_amount, txn_total_amount,
            txn_type, txn_sub_type, txn_date, txn_ref_number_char, txn_status,
            store_id, txn_notes, txn_description
          ) VALUES (
            1, 0, 0, ?,
            ?, 1, ?, ?, 3,
            ?, ?, ?
          )
        `)
        .run(
          totalRawMaterialCost,
          TXN_TYPE_MANUFACTURING_IN,
          input.mfg_date,
          `IN-${mfgNumber}`,
          rawStoreId,
          `Raw materials consumed for ${mfgNumber}`,
          `Consumption for BOM: ${bom.bom_name}`
        );

      // Finished goods production (TXN_TYPE_MANUFACTURING_OUT = 52)
      conn
        .prepare(`
          INSERT INTO kb_transactions (
            txn_firm_id, txn_cash_amount, txn_balance_amount, txn_total_amount,
            txn_type, txn_sub_type, txn_date, txn_ref_number_char, txn_status,
            store_id, txn_notes, txn_description
          ) VALUES (
            1, 0, 0, ?,
            ?, 1, ?, ?, 3,
            ?, ?, ?
          )
        `)
        .run(
          totalProductionCost,
          TXN_TYPE_MANUFACTURING_OUT,
          input.mfg_date,
          mfgNumber,
          finishedStoreId,
          `Finished goods produced: ${producedQty} units`,
          `Production for BOM: ${bom.bom_name}`
        );

      return this.getManufacturingOrderById(mfgId)!;
    });
  }

  public getManufacturingOrderById(id: number): ManufacturingOrder | null {
    const conn = this.getConn();
    const row = conn
      .prepare(`
        SELECT 
          m.*,
          b.bom_name,
          i.item_name as finished_item_name,
          i.item_code as finished_item_code,
          s.store_name
        FROM manufacturing_orders m
        LEFT JOIN item_bom_headers b ON m.bom_id = b.bom_id
        LEFT JOIN kb_items i ON m.finished_item_id = i.item_id
        LEFT JOIN stores s ON m.store_id = s.store_id
        WHERE m.mfg_id = ?
      `)
      .get(id) as any;

    if (!row) return null;

    return {
      mfg_id: row.mfg_id,
      mfg_number: row.mfg_number,
      mfg_date: row.mfg_date,
      bom_id: row.bom_id,
      bom_name: row.bom_name,
      finished_item_id: row.finished_item_id,
      finished_item_name: row.finished_item_name,
      finished_item_code: row.finished_item_code,
      store_id: row.store_id,
      store_name: row.store_name || 'Main Warehouse',
      batch_multiplier: row.batch_multiplier,
      produced_qty: row.produced_qty,
      raw_material_cost: row.raw_material_cost,
      additional_cost: row.additional_cost,
      total_production_cost: row.total_production_cost,
      unit_cost: row.unit_cost,
      notes: row.notes || '',
      created_at: row.created_at,
    };
  }

  public listManufacturingOrders(): ManufacturingOrder[] {
    const conn = this.getConn();
    const rows = conn
      .prepare(`
        SELECT 
          m.*,
          b.bom_name,
          i.item_name as finished_item_name,
          i.item_code as finished_item_code,
          s.store_name
        FROM manufacturing_orders m
        LEFT JOIN item_bom_headers b ON m.bom_id = b.bom_id
        LEFT JOIN kb_items i ON m.finished_item_id = i.item_id
        LEFT JOIN stores s ON m.store_id = s.store_id
        ORDER BY m.mfg_date DESC, m.mfg_id DESC
      `)
      .all() as any[];

    return rows.map((r) => ({
      mfg_id: r.mfg_id,
      mfg_number: r.mfg_number,
      mfg_date: r.mfg_date,
      bom_id: r.bom_id,
      bom_name: r.bom_name,
      finished_item_id: r.finished_item_id,
      finished_item_name: r.finished_item_name,
      finished_item_code: r.finished_item_code,
      store_id: r.store_id,
      store_name: r.store_name || 'Main Warehouse',
      batch_multiplier: r.batch_multiplier,
      produced_qty: r.produced_qty,
      raw_material_cost: r.raw_material_cost,
      additional_cost: r.additional_cost,
      total_production_cost: r.total_production_cost,
      unit_cost: r.unit_cost,
      notes: r.notes || '',
      created_at: r.created_at,
    }));
  }
}
