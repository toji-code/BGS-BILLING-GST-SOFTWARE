-- =============================================================================
-- Migration 014: Phase 22 Marketing & WhatsApp Business Suite
-- Tables: marketing_campaigns, marketing_campaign_logs, marketing_saved_designs
-- =============================================================================

CREATE TABLE IF NOT EXISTS marketing_campaigns (
  campaign_id INTEGER PRIMARY KEY AUTOINCREMENT,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(64) DEFAULT 'PROMO_POSTER',
  message_text TEXT DEFAULT '',
  poster_config_json TEXT DEFAULT '{}',
  poster_image_path TEXT DEFAULT '',
  total_recipients INTEGER DEFAULT 0,
  sent_count INTEGER DEFAULT 0,
  failed_count INTEGER DEFAULT 0,
  status VARCHAR(32) DEFAULT 'COMPLETED',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_created_at
  ON marketing_campaigns(created_at DESC);

CREATE TABLE IF NOT EXISTS marketing_campaign_logs (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NULL REFERENCES marketing_campaigns(campaign_id) ON DELETE CASCADE,
  party_id INTEGER NULL,
  party_name VARCHAR(200) NOT NULL DEFAULT '',
  phone_number VARCHAR(32) NOT NULL DEFAULT '',
  message_type VARCHAR(32) NOT NULL DEFAULT 'PROMO_POSTER', -- 'PROMO_POSTER' | 'INVOICE_PDF' | 'PAYMENT_REMINDER' | 'PAYMENT_RECEIPT'
  ref_number VARCHAR(64) DEFAULT '',
  attachment_name VARCHAR(200) DEFAULT '',
  message_preview TEXT DEFAULT '',
  status VARCHAR(32) NOT NULL DEFAULT 'SENT', -- 'SENT' | 'FAILED' | 'SKIPPED' | 'WA_FALLBACK'
  error_message TEXT DEFAULT '',
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_marketing_logs_campaign
  ON marketing_campaign_logs(campaign_id);

CREATE INDEX IF NOT EXISTS idx_marketing_logs_sent_at
  ON marketing_campaign_logs(sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketing_logs_type_status
  ON marketing_campaign_logs(message_type, status);

CREATE TABLE IF NOT EXISTS marketing_saved_designs (
  design_id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(64) NOT NULL DEFAULT 'Custom',
  design_json TEXT NOT NULL DEFAULT '{}',
  thumbnail_data_url TEXT DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_marketing_saved_designs_created_at
  ON marketing_saved_designs(created_at DESC);
