-- Phase 19: Inventory & Warehouse Single-Source-of-Truth Synchronization
-- Extends store_stock, store_transfers, kb_transactions, kb_lineitems and adds kb_stock_movements ledger

-- 1. Guarantee Primary Store exists
INSERT OR IGNORE INTO stores (store_id, store_code, store_name, is_default, is_active)
VALUES (1, 'MAIN', 'Main Warehouse / Store', 1, 1);

-- 2. Stock Movement Audit Ledger Table
CREATE TABLE IF NOT EXISTS kb_stock_movements (
    movement_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    store_id INTEGER NOT NULL DEFAULT 1,
    movement_type VARCHAR(32) NOT NULL, -- OPENING_STOCK, PURCHASE, PURCHASE_RETURN, SALE, SALE_RETURN, DELIVERY_CHALLAN, POS_SALE, ADJUSTMENT, TRANSFER_OUT, TRANSFER_IN, MANUFACTURING_OUT, MANUFACTURING_IN, RECONCILE
    quantity_delta REAL NOT NULL,
    balance_after REAL NOT NULL DEFAULT 0.0,
    reference_txn_id INTEGER DEFAULT NULL,
    reference_transfer_id INTEGER DEFAULT NULL,
    reference_mfg_id INTEGER DEFAULT NULL,
    reference_number VARCHAR(64) DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES kb_items(item_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_item_store ON kb_stock_movements(item_id, store_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_created ON kb_stock_movements(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_stock_store_item ON store_stock(store_id, item_id);
CREATE INDEX IF NOT EXISTS idx_store_transfers_stores ON store_transfers(from_store_id, to_store_id);
CREATE INDEX IF NOT EXISTS idx_txn_store ON kb_transactions(store_id);
