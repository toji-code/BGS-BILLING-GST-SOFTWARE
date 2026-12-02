-- Migration 011: Phase 18 Cash & Bank Treasury Enhancements

-- 1. Seed Dedicated Double-Entry Accounts for Loans, Cheques, Interest, Depreciation & Assets
INSERT OR IGNORE INTO chart_of_accounts (account_code, account_name, account_type, is_system, is_active) VALUES
('1015', 'Cheques in Hand', 'ASSET', 1, 1),
('1060', 'Fixed Assets', 'ASSET', 1, 1),
('1070', 'Loans & Advances Given', 'ASSET', 1, 1),
('2030', 'Business Loans Payable', 'LIABILITY', 1, 1),
('4030', 'Bank Interest & Other Income', 'INCOME', 1, 1),
('5030', 'Loan Interest Expense', 'EXPENSE', 1, 1),
('5040', 'Depreciation Expense', 'EXPENSE', 1, 1),
('5050', 'Bank Charges & Fee Expense', 'EXPENSE', 1, 1);

-- 2. Performance Indexes for Bank Statement, Cash Register & Treasury Queries
CREATE INDEX IF NOT EXISTS idx_txn_bank_acc ON kb_transactions(bank_account_id);
CREATE INDEX IF NOT EXISTS idx_cash_adj_date ON kb_cash_adjustments(adj_date);
CREATE INDEX IF NOT EXISTS idx_loans_closed ON kb_loans(is_closed);
