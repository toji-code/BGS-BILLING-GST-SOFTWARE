-- Phase 31: Structured Multi-UPI Registry with Optional Bank Account Linking
CREATE TABLE IF NOT EXISTS business_upi_ids (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  upi_id TEXT NOT NULL,
  payee_name TEXT NOT NULL,
  label TEXT DEFAULT '',
  bank_account_id INTEGER NULL REFERENCES kb_bank_accounts(account_id) ON DELETE SET NULL,
  notes TEXT DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_business_upi_bank ON business_upi_ids(bank_account_id);
CREATE INDEX IF NOT EXISTS idx_business_upi_primary ON business_upi_ids(is_primary);
CREATE INDEX IF NOT EXISTS idx_business_upi_active ON business_upi_ids(is_active);
