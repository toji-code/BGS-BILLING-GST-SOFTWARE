import { SQLiteConnection } from '../connection';

export type StockMovementType =
  | 'OPENING_STOCK'
  | 'PURCHASE'
  | 'PURCHASE_RETURN'
  | 'SALE'
  | 'SALE_RETURN'
  | 'DELIVERY_CHALLAN'
  | 'POS_SALE'
  | 'ADJUSTMENT'
  | 'TRANSFER_OUT'
  | 'TRANSFER_IN'
  | 'MANUFACTURING_OUT'
  | 'MANUFACTURING_IN'
  | 'RECONCILE';

export interface ApplyWarehouseStockDeltaParams {
  itemId: number;
  storeId?: number | null;
  quantityDelta: number;
  movementType: StockMovementType;
  referenceTxnId?: number | null;
  referenceTransferId?: number | null;
  referenceMfgId?: number | null;
  referenceNumber?: string;
  notes?: string;
  rackBinLocation?: string;
  /** Optional override for kb_items.item_purchase_unit_price before recomputing stock value */
  overridePurchaseUnitPrice?: number;
}

export function getPrimaryStoreId(conn: SQLiteConnection): number {
  const row = conn
    .prepare('SELECT store_id FROM stores WHERE is_active = 1 ORDER BY is_default DESC, store_id ASC LIMIT 1')
    .get() as { store_id?: number } | undefined;
  if (row?.store_id) return Number(row.store_id);

  conn
    .prepare(
      "INSERT OR IGNORE INTO stores (store_id, store_code, store_name, is_default, is_active) VALUES (1, 'MAIN', 'Main Warehouse / Store', 1, 1)"
    )
    .run();
  return 1;
}

/**
 * Recomputes kb_items.item_stock_quantity and kb_items.item_stock_value strictly
 * from SUM(store_stock.quantity) across all active stores, and sets item_location
 * to the top-stocked active store name if item_location was empty or out-of-date.
 * Must be called inside an existing transaction when invoked from write paths.
 */
export function recomputeItemGlobalStockFromWarehouses(
  conn: SQLiteConnection,
  itemId: number,
  overridePurchaseUnitPrice?: number
): { totalQty: number; totalValue: number; primaryStoreName: string } {
  const item = conn
    .prepare('SELECT item_id, item_type, item_purchase_unit_price, item_location FROM kb_items WHERE item_id = ?')
    .get(itemId) as any;

  if (!item) {
    return { totalQty: 0, totalValue: 0, primaryStoreName: '' };
  }

  const sumRow = conn
    .prepare(`
      SELECT COALESCE(SUM(ss.quantity), 0) AS total_qty
      FROM store_stock ss
      JOIN stores s ON ss.store_id = s.store_id
      WHERE ss.item_id = ? AND s.is_active = 1
    `)
    .get(itemId) as { total_qty?: number } | undefined;

  const totalQty = Math.round((Number(sumRow?.total_qty) || 0) * 10000) / 10000;
  const purchasePrice =
    overridePurchaseUnitPrice !== undefined && overridePurchaseUnitPrice > 0
      ? overridePurchaseUnitPrice
      : Number(item.item_purchase_unit_price) || 0;
  const totalValue = Math.max(0, Math.round(totalQty * purchasePrice * 100) / 100);

  const topStore = conn
    .prepare(`
      SELECT s.store_name
      FROM store_stock ss
      JOIN stores s ON ss.store_id = s.store_id
      WHERE ss.item_id = ? AND s.is_active = 1
      ORDER BY ss.quantity DESC, s.is_default DESC, s.store_id ASC
      LIMIT 1
    `)
    .get(itemId) as { store_name?: string } | undefined;

  const primaryStoreName = topStore?.store_name || 'Main Warehouse / Store';

  conn
    .prepare(`
      UPDATE kb_items SET
        item_stock_quantity = ?,
        item_purchase_unit_price = ?,
        item_stock_value = ?,
        item_date_modified = CURRENT_TIMESTAMP
      WHERE item_id = ?
    `)
    .run(totalQty, purchasePrice, totalValue, itemId);

  return { totalQty, totalValue, primaryStoreName };
}

/**
 * Single Source of Truth stock mutator.
 * Updates store_stock(store_id, item_id), recomputes kb_items global qty & value from SUM(store_stock),
 * and logs an immutable row into kb_stock_movements.
 * Must NOT call conn.transaction() internally (safe for sql.js outer transactions).
 */
export function applyWarehouseStockDelta(
  conn: SQLiteConnection,
  params: ApplyWarehouseStockDeltaParams
): { storeBalanceAfter: number; globalQtyAfter: number } {
  const item = conn
    .prepare('SELECT item_id, item_type, item_purchase_unit_price FROM kb_items WHERE item_id = ?')
    .get(params.itemId) as any;

  if (!item || Number(item.item_type) !== 1) {
    return { storeBalanceAfter: 0, globalQtyAfter: 0 };
  }

  const targetStoreId = params.storeId && params.storeId > 0 ? params.storeId : getPrimaryStoreId(conn);
  const delta = Math.round((Number(params.quantityDelta) || 0) * 10000) / 10000;

  const existing = conn
    .prepare('SELECT id, quantity, rack_bin_location FROM store_stock WHERE store_id = ? AND item_id = ?')
    .get(targetStoreId, params.itemId) as any;

  let storeBalanceAfter = delta;
  if (existing) {
    storeBalanceAfter = Math.round(((Number(existing.quantity) || 0) + delta) * 10000) / 10000;
    const nextRack =
      params.rackBinLocation !== undefined ? params.rackBinLocation : existing.rack_bin_location || '';
    conn
      .prepare(`
        UPDATE store_stock SET
          quantity = ?,
          rack_bin_location = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
      .run(storeBalanceAfter, nextRack, existing.id);
  } else {
    conn
      .prepare(`
        INSERT INTO store_stock (store_id, item_id, quantity, rack_bin_location, updated_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      `)
      .run(targetStoreId, params.itemId, storeBalanceAfter, params.rackBinLocation || '');
  }

  const { totalQty } = recomputeItemGlobalStockFromWarehouses(
    conn,
    params.itemId,
    params.overridePurchaseUnitPrice
  );

  if (delta !== 0 || params.movementType === 'OPENING_STOCK') {
    conn
      .prepare(`
        INSERT INTO kb_stock_movements (
          item_id, store_id, movement_type, quantity_delta, balance_after,
          reference_txn_id, reference_transfer_id, reference_mfg_id, reference_number, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        params.itemId,
        targetStoreId,
        params.movementType,
        delta,
        storeBalanceAfter,
        params.referenceTxnId || null,
        params.referenceTransferId || null,
        params.referenceMfgId || null,
        params.referenceNumber || '',
        params.notes || ''
      );
  }

  return { storeBalanceAfter, globalQtyAfter: totalQty };
}

/**
 * Reconciles every physical item so SUM(store_stock.quantity) === kb_items.item_stock_quantity.
 * Any unallocated delta (for legacy items created before Phase 19) is credited to the Primary Store.
 * Do NOT start a nested transaction if already inside one; pass insideTransaction=true when called standalone.
 */
export function reconcileAllWarehouseStock(
  conn: SQLiteConnection,
  insideTransaction = false
): { reconciledItems: number; totalDeltaAllocated: number } {
  const work = () => {
    const primaryStoreId = getPrimaryStoreId(conn);
    const items = conn
      .prepare(`
        SELECT i.item_id, i.item_name, i.item_stock_quantity, i.item_location,
               COALESCE((
                 SELECT SUM(ss.quantity)
                 FROM store_stock ss
                 JOIN stores s ON ss.store_id = s.store_id
                 WHERE ss.item_id = i.item_id AND s.is_active = 1
               ), 0) AS store_sum
        FROM kb_items i
        WHERE i.item_type = 1 AND i.item_is_active = 1
      `)
      .all() as any[];

    let reconciledItems = 0;
    let totalDeltaAllocated = 0;

    for (const item of items) {
      const globalQty = Math.round((Number(item.item_stock_quantity) || 0) * 10000) / 10000;
      const storeSum = Math.round((Number(item.store_sum) || 0) * 10000) / 10000;
      const diff = Math.round((globalQty - storeSum) * 10000) / 10000;

      // Ensure at least a row exists in primary store if item has globalQty != 0 or already has location
      if (Math.abs(diff) > 0.0001) {
        const existingPrimary = conn
          .prepare('SELECT id, quantity FROM store_stock WHERE store_id = ? AND item_id = ?')
          .get(primaryStoreId, item.item_id) as any;

        const nextPrimaryQty = Math.round(((Number(existingPrimary?.quantity) || 0) + diff) * 10000) / 10000;

        if (existingPrimary) {
          conn
            .prepare('UPDATE store_stock SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
            .run(nextPrimaryQty, existingPrimary.id);
        } else {
          conn
            .prepare('INSERT INTO store_stock (store_id, item_id, quantity, rack_bin_location, updated_at) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)')
            .run(primaryStoreId, item.item_id, nextPrimaryQty, item.item_location || '');
        }

        conn
          .prepare(`
            INSERT INTO kb_stock_movements (
              item_id, store_id, movement_type, quantity_delta, balance_after, reference_number, notes
            ) VALUES (?, ?, 'RECONCILE', ?, ?, 'SYNC-AUTO', ?)
          `)
          .run(
            item.item_id,
            primaryStoreId,
            diff,
            nextPrimaryQty,
            `Auto-reconciled global stock (${globalQty}) vs warehouse sum (${storeSum}) into Primary Warehouse`
          );

        reconciledItems++;
        totalDeltaAllocated = Math.round((totalDeltaAllocated + Math.abs(diff)) * 10000) / 10000;
      }

      // Always normalize kb_items stock & valuation to match SUM(store_stock)
      recomputeItemGlobalStockFromWarehouses(conn, item.item_id);
    }

    return { reconciledItems, totalDeltaAllocated };
  };

  if (insideTransaction) {
    return conn.transaction(work);
  }
  return work();
}
