-- ====================================================================
-- MIGRATION 023: Enhanced User Credential Modes & Granular Permissions
-- ====================================================================
-- Added columns to urp_users (idempotently via runner.ts ensureColumn):
--   credential_type TEXT NOT NULL DEFAULT 'PASSWORD'  -- 'PIN_4' | 'PIN_6' | 'PASSWORD' | 'NONE'
--   credential_plain_enc TEXT                         -- AES-GCM/DPAPI encrypted credential for Owner edit/reveal
--   custom_permissions_json TEXT                      -- Granular per-user permission overrides JSON
--   require_auth_on_switch INTEGER NOT NULL DEFAULT 1 -- Require auth when quick-switching to this user

UPDATE urp_users
SET credential_type = 'NONE'
WHERE UPPER(role) IN ('COUNTER_BILLER', 'BILLER')
  AND COALESCE(require_password, 0) = 0
  AND (password_hash IS NULL OR password_hash = '')
  AND (pin_hash IS NULL OR pin_hash = '');
