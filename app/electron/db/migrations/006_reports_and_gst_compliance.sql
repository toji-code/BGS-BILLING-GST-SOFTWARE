-- 006_reports_and_gst_compliance.sql
-- Statutory GST Compliance, E-Way Bill & E-Invoice Metadata, and Analytical Indexes

-- 1. Performance Indexes for Fast Reporting
CREATE INDEX IF NOT EXISTS idx_txn_type_status_date ON kb_transactions(txn_type, txn_status, txn_date);
CREATE INDEX IF NOT EXISTS idx_lineitem_txn_item ON kb_lineitems(lineitem_txn_id, item_id);
CREATE INDEX IF NOT EXISTS idx_names_gstin_type ON kb_names(name_gstin_number, name_type);
CREATE INDEX IF NOT EXISTS idx_txn_name_date ON kb_transactions(txn_name_id, txn_date);
CREATE INDEX IF NOT EXISTS idx_lineitem_item ON kb_lineitems(item_id);
CREATE INDEX IF NOT EXISTS idx_journal_entry_date ON journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account ON journal_entry_lines(account_id);
