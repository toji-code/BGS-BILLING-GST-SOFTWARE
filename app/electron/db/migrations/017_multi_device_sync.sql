-- ====================================================================
-- MIGRATION 017: Real-Time Multi-PC Sync Engine (Outbox, Applied Ledger, Peer Registry)
-- ====================================================================

CREATE TABLE IF NOT EXISTS sync_outbox (
  outbox_id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_uuid TEXT NOT NULL UNIQUE,
  device_id TEXT NOT NULL,
  device_name TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_uuid TEXT NOT NULL,
  operation TEXT NOT NULL, -- 'UPSERT' | 'DELETE'
  payload_json TEXT NOT NULL,
  created_at_utc TEXT NOT NULL,
  lan_synced INTEGER NOT NULL DEFAULT 0,
  drive_synced INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_sync_outbox_pending ON sync_outbox(lan_synced, drive_synced, outbox_id);
CREATE INDEX IF NOT EXISTS idx_sync_outbox_created ON sync_outbox(created_at_utc DESC);

CREATE TABLE IF NOT EXISTS sync_applied_events (
  event_uuid TEXT PRIMARY KEY,
  source_device_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_uuid TEXT NOT NULL,
  applied_at_utc TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sync_applied_time ON sync_applied_events(applied_at_utc DESC);

CREATE TABLE IF NOT EXISTS sync_peer_devices (
  device_id TEXT PRIMARY KEY,
  device_name TEXT NOT NULL,
  role_label TEXT DEFAULT '',
  ip_address TEXT DEFAULT '',
  transport TEXT NOT NULL, -- 'LAN' | 'DRIVE'
  last_seen_utc TEXT NOT NULL,
  events_received INTEGER DEFAULT 0,
  events_sent INTEGER DEFAULT 0,
  status TEXT DEFAULT 'ONLINE'
);
