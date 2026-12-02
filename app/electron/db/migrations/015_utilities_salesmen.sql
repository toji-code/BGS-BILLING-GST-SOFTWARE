-- =============================================================================
-- Migration 015: Phase 23 Business Utilities & Salesmen Performance Tracker
-- Tables: kb_salesmen + optional kb_transactions.salesman_id
-- =============================================================================

CREATE TABLE IF NOT EXISTS kb_salesmen (
  salesman_id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(160) NOT NULL,
  phone VARCHAR(32) DEFAULT '',
  email VARCHAR(160) DEFAULT '',
  commission_percent DOUBLE DEFAULT 0.0,
  monthly_target DOUBLE DEFAULT 0.0,
  is_active INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_salesmen_active ON kb_salesmen(is_active);
CREATE INDEX IF NOT EXISTS idx_transactions_salesman ON kb_transactions(salesman_id);
