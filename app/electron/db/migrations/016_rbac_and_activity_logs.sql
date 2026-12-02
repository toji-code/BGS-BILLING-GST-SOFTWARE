-- ====================================================================
-- MIGRATION 016: 4-Tier Multi-User RBAC & Forensic Activity Audit Logs
-- ====================================================================

-- 1. Normalize legacy user roles into 4-tier hierarchy:
--    OWNER (singleton), MANAGER, ACCOUNTANT, COUNTER_BILLER
UPDATE urp_users
SET role = 'OWNER'
WHERE UPPER(role) = 'ADMIN';

UPDATE urp_users
SET role = 'COUNTER_BILLER'
WHERE UPPER(role) = 'BILLER';

UPDATE urp_users
SET role = UPPER(role)
WHERE role IS NOT NULL;

-- Ensure singleton active OWNER invariant on existing databases:
-- Keep earliest/lowest user_id OWNER as 'OWNER', convert any extra OWNER rows to 'MANAGER'.
UPDATE urp_users
SET role = 'MANAGER'
WHERE role = 'OWNER'
  AND user_id != (
    SELECT MIN(user_id) FROM urp_users WHERE role = 'OWNER' AND is_active = 1
  );

-- Apply default password enforcement flag per role:
-- Counter Billers default to passwordless 1-click login unless a password was configured.
UPDATE urp_users
SET require_password = CASE
  WHEN role = 'COUNTER_BILLER' AND (password_hash IS NULL OR password_hash = '') THEN 0
  WHEN role IN ('OWNER', 'MANAGER', 'ACCOUNTANT') THEN 1
  ELSE COALESCE(require_password, 1)
END;

-- 2. Create Forensic Activity Logs table (Owner-only audit trail)
CREATE TABLE IF NOT EXISTS app_activity_logs (
  log_id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  action_type TEXT NOT NULL, -- 'PAGE_VIEW' | 'FEATURE_CLICK' | 'CREATE' | 'UPDATE' | 'DELETE' | 'AUTH' | 'BACKUP' | 'EXPORT'
  module_name TEXT NOT NULL, -- 'Sale', 'Purchase', 'Items', 'Parties', 'Cash & Bank', 'Inventory', 'Accounting', 'Reports', 'Marketing', 'Utilities', 'Sync & Accounts', 'Settings'
  description TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON app_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_user ON app_activity_logs(user_id, user_role);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON app_activity_logs(action_type, module_name);
