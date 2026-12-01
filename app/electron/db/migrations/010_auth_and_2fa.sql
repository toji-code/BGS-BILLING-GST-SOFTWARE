-- ====================================================================
-- MIGRATION 010: Live App Authentication, Password Hashing & 2FA
-- ====================================================================

-- Indexes for email and login lookup on urp_users
-- (Columns are added idempotently via runner.ts ensureColumn)
CREATE INDEX IF NOT EXISTS idx_users_email ON urp_users(email);
