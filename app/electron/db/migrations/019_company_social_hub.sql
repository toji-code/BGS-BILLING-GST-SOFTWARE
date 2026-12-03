-- Migration 019: Company Social Connections & Omnichannel Post History Hub
CREATE TABLE IF NOT EXISTS company_social_channels (
    platform VARCHAR(32) PRIMARY KEY,
    is_connected INTEGER DEFAULT 0,
    handle_or_url VARCHAR(512) DEFAULT '',
    account_name VARCHAR(256) DEFAULT '',
    followers_label VARCHAR(64) DEFAULT '',
    auth_mode VARCHAR(32) DEFAULT 'NONE',
    encrypted_token_ref VARCHAR(512) DEFAULT '',
    last_synced_at DATETIME DEFAULT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS company_social_posts (
    post_id INTEGER PRIMARY KEY AUTOINCREMENT,
    title VARCHAR(256) DEFAULT '',
    message TEXT NOT NULL,
    media_path VARCHAR(1024) DEFAULT '',
    media_type VARCHAR(32) DEFAULT 'NONE',
    target_platforms_json TEXT NOT NULL DEFAULT '[]',
    results_json TEXT NOT NULL DEFAULT '{}',
    created_by VARCHAR(128) DEFAULT 'Owner',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO company_social_channels (platform, is_connected, auth_mode) VALUES
  ('whatsapp', 0, 'NONE'),
  ('youtube', 0, 'NONE'),
  ('instagram', 0, 'NONE'),
  ('twitter', 0, 'NONE'),
  ('facebook', 0, 'NONE'),
  ('google_business', 0, 'NONE');
