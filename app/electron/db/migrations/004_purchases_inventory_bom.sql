-- ====================================================================
-- MIGRATION 004: Purchase Operations, Advanced Inventory (Multi-Store, Batch/Serial) & Manufacturing (BOM)
-- ====================================================================

-- 1. Multi-Warehouse / Store Management Tables
CREATE TABLE IF NOT EXISTS stores (
    store_id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_name VARCHAR(128) NOT NULL,
    store_code VARCHAR(32) NOT NULL UNIQUE,
    address VARCHAR(256),
    phone VARCHAR(32),
    is_default INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed Default Store
INSERT OR IGNORE INTO stores (store_id, store_name, store_code, address, is_default, is_active)
VALUES (1, 'Main Warehouse / Store', 'MAIN', 'Default Primary Godown', 1, 1);

CREATE TABLE IF NOT EXISTS store_stock (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    quantity REAL DEFAULT 0.0,
    UNIQUE(store_id, item_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id),
    FOREIGN KEY (item_id) REFERENCES kb_items(item_id)
);
CREATE INDEX IF NOT EXISTS idx_store_stock_store ON store_stock(store_id);
CREATE INDEX IF NOT EXISTS idx_store_stock_item ON store_stock(item_id);

CREATE TABLE IF NOT EXISTS store_transfers (
    transfer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    transfer_number VARCHAR(64) NOT NULL UNIQUE,
    transfer_date VARCHAR(32) NOT NULL,
    from_store_id INTEGER NOT NULL,
    to_store_id INTEGER NOT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_store_id) REFERENCES stores(store_id),
    FOREIGN KEY (to_store_id) REFERENCES stores(store_id)
);

CREATE TABLE IF NOT EXISTS store_transfer_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transfer_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    quantity REAL NOT NULL,
    batch_number VARCHAR(64),
    serial_numbers_json TEXT DEFAULT '[]',
    FOREIGN KEY (transfer_id) REFERENCES store_transfers(transfer_id),
    FOREIGN KEY (item_id) REFERENCES kb_items(item_id)
);

-- 2. Batch & Serial / IMEI Tracking Tables
CREATE TABLE IF NOT EXISTS kb_item_batches (
    batch_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    store_id INTEGER DEFAULT 1,
    batch_number VARCHAR(64) NOT NULL,
    mfg_date VARCHAR(32),
    expiry_date VARCHAR(32),
    mrp REAL DEFAULT 0.0,
    purchase_price REAL DEFAULT 0.0,
    sale_price REAL DEFAULT 0.0,
    available_qty REAL DEFAULT 0.0,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES kb_items(item_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);
CREATE INDEX IF NOT EXISTS idx_batches_item ON kb_item_batches(item_id);
CREATE INDEX IF NOT EXISTS idx_batches_expiry ON kb_item_batches(expiry_date);

CREATE TABLE IF NOT EXISTS kb_serial_details (
    serial_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    store_id INTEGER DEFAULT 1,
    serial_number VARCHAR(128) NOT NULL UNIQUE,
    status INTEGER DEFAULT 1, -- 1=IN_STOCK, 2=SOLD, 3=RETURNED, 4=DEFECTIVE
    purchase_txn_id INTEGER,
    sale_txn_id INTEGER,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES kb_items(item_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);
CREATE INDEX IF NOT EXISTS idx_serials_item ON kb_serial_details(item_id);
CREATE INDEX IF NOT EXISTS idx_serials_status ON kb_serial_details(status);

-- 3. Manufacturing & Bill of Materials (BOM) Tables
CREATE TABLE IF NOT EXISTS item_bom_headers (
    bom_id INTEGER PRIMARY KEY AUTOINCREMENT,
    finished_item_id INTEGER NOT NULL,
    bom_name VARCHAR(128) NOT NULL,
    output_quantity REAL DEFAULT 1.0,
    additional_cost REAL DEFAULT 0.0,
    notes TEXT,
    is_active INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (finished_item_id) REFERENCES kb_items(item_id)
);

CREATE TABLE IF NOT EXISTS item_bom_components (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bom_id INTEGER NOT NULL,
    raw_item_id INTEGER NOT NULL,
    quantity_per_batch REAL NOT NULL,
    unit_id INTEGER DEFAULT 1,
    FOREIGN KEY (bom_id) REFERENCES item_bom_headers(bom_id),
    FOREIGN KEY (raw_item_id) REFERENCES kb_items(item_id)
);

CREATE TABLE IF NOT EXISTS manufacturing_orders (
    mfg_id INTEGER PRIMARY KEY AUTOINCREMENT,
    mfg_number VARCHAR(64) NOT NULL UNIQUE,
    mfg_date VARCHAR(32) NOT NULL,
    bom_id INTEGER NOT NULL,
    finished_item_id INTEGER NOT NULL,
    store_id INTEGER DEFAULT 1,
    batch_multiplier REAL DEFAULT 1.0,
    produced_qty REAL NOT NULL,
    raw_material_cost REAL DEFAULT 0.0,
    additional_cost REAL DEFAULT 0.0,
    total_production_cost REAL DEFAULT 0.0,
    unit_cost REAL DEFAULT 0.0,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (bom_id) REFERENCES item_bom_headers(bom_id),
    FOREIGN KEY (finished_item_id) REFERENCES kb_items(item_id),
    FOREIGN KEY (store_id) REFERENCES stores(store_id)
);

-- 4. Seed Prefixes for Purchases, Manufacturing & Stock Transfers
INSERT OR IGNORE INTO kb_prefix (prefix_id, voucher_type, prefix_val, sequence_num)
VALUES 
    (8, 2, 'PB-', 1),    -- Purchase Bill
    (9, 28, 'PO-', 1),   -- Purchase Order
    (10, 23, 'DN-', 1),  -- Debit Note / Purchase Return
    (11, 52, 'MFG-', 1), -- Manufacturing Order
    (12, 66, 'ST-', 1);  -- Stock Transfer
