-- Migration 002: Master Data Management Enhancements
-- Parties (kb_names), Party Groups, Categories, Items, and Adjustments

-- 1. Party Groups Master
CREATE TABLE IF NOT EXISTS kb_party_groups (
    group_id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_name VARCHAR(64) NOT NULL UNIQUE,
    group_description VARCHAR(256) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO kb_party_groups (group_id, group_name, group_description) VALUES
(1, 'General', 'Default party group'),
(2, 'Retail', 'Retail customers'),
(3, 'Wholesale', 'Wholesale distributors and buyers'),
(4, 'VIP', 'High priority accounts');

-- 2. Item Categories Master
CREATE TABLE IF NOT EXISTS kb_item_categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_name VARCHAR(128) NOT NULL UNIQUE,
    category_description VARCHAR(256) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO kb_item_categories (category_id, category_name, category_description) VALUES
(1, 'General', 'Uncategorized items'),
(2, 'Electronics', 'Electronic appliances, gadgets and parts'),
(3, 'Groceries', 'Food, beverages, and daily essentials'),
(4, 'Services', 'Consulting, maintenance and labor services');

-- 3. Stock Adjustments Ledger
CREATE TABLE IF NOT EXISTS kb_item_adjustments (
    adjustment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    adjustment_type VARCHAR(16) NOT NULL, -- 'add' | 'reduce'
    quantity DOUBLE NOT NULL,
    unit_id INTEGER DEFAULT 1,
    unit_price DOUBLE DEFAULT 0.0,
    total_value DOUBLE DEFAULT 0.0,
    adjustment_reason VARCHAR(256) DEFAULT '',
    adjustment_date DATE DEFAULT (DATE('now')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES kb_items(item_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_adjustment_item ON kb_item_adjustments (item_id, adjustment_date);
