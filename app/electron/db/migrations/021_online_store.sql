-- =============================================================================
-- Migration 021: Phase 33 1-Click Online Store, Order Receiver & WhatsApp Session Logs
-- Tables: online_store_config, online_store_items, online_store_orders,
--         online_store_sync_logs, whatsapp_session_logs
-- =============================================================================

CREATE TABLE IF NOT EXISTS online_store_config (
  config_id INTEGER PRIMARY KEY CHECK (config_id = 1),
  store_name TEXT NOT NULL DEFAULT 'My Online Store',
  tagline TEXT DEFAULT '',
  whatsapp_number TEXT DEFAULT '',
  upi_id TEXT DEFAULT '',
  theme_color TEXT DEFAULT '#2563EB',
  logo_data_url TEXT DEFAULT '',
  banner_message TEXT DEFAULT '',
  accept_cod INTEGER NOT NULL DEFAULT 1,
  accept_upi INTEGER NOT NULL DEFAULT 1,
  min_order_amount REAL NOT NULL DEFAULT 0,
  delivery_charge REAL NOT NULL DEFAULT 0,
  free_delivery_above REAL NOT NULL DEFAULT 0,
  custom_store_base_url TEXT DEFAULT '',
  drive_file_id TEXT DEFAULT '',
  drive_folder_id TEXT DEFAULT '',
  drive_public_url TEXT DEFAULT '',
  last_published_at TEXT DEFAULT '',
  is_live INTEGER NOT NULL DEFAULT 1,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS online_store_items (
  item_id INTEGER PRIMARY KEY REFERENCES kb_items(item_id) ON DELETE CASCADE,
  is_visible INTEGER NOT NULL DEFAULT 1,
  store_price_override REAL,
  store_description TEXT DEFAULT '',
  badge_text TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_online_store_items_visible
  ON online_store_items(is_visible, sort_order);

CREATE TABLE IF NOT EXISTS online_store_orders (
  order_id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL DEFAULT 'Online Customer',
  customer_phone TEXT NOT NULL DEFAULT '',
  customer_address TEXT DEFAULT '',
  customer_notes TEXT DEFAULT '',
  payment_mode TEXT NOT NULL DEFAULT 'COD',
  items_json TEXT NOT NULL DEFAULT '[]',
  subtotal_amount REAL NOT NULL DEFAULT 0,
  delivery_charge REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'NEW',
  converted_txn_id INTEGER NULL REFERENCES kb_transactions(txn_id) ON DELETE SET NULL,
  converted_ref_number TEXT DEFAULT '',
  source TEXT NOT NULL DEFAULT 'WHATSAPP',
  raw_message TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_online_store_orders_status
  ON online_store_orders(status, created_at DESC);

CREATE TABLE IF NOT EXISTS online_store_sync_logs (
  sync_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUCCESS',
  items_count INTEGER NOT NULL DEFAULT 0,
  drive_file_id TEXT DEFAULT '',
  share_url TEXT DEFAULT '',
  details TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_online_store_sync_logs_created
  ON online_store_sync_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS whatsapp_session_logs (
  session_log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'INFO',
  phone_number TEXT DEFAULT '',
  push_name TEXT DEFAULT '',
  details TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_session_logs_created
  ON whatsapp_session_logs(created_at DESC);
