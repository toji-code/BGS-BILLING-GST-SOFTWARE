-- Phase 20: CA-Grade Double-Entry Accounting Engine Pro
-- Schedule III Chart of Accounts hierarchy, All 8 Voucher Types, Bank Reconciliation, and MCA Audit Log

-- 1. MCA Compliance Statutory Audit Log
CREATE TABLE IF NOT EXISTS accounting_audit_log (
    audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type VARCHAR(32) NOT NULL,      -- 'VOUCHER', 'ACCOUNT', 'BRS'
    entity_id INTEGER NOT NULL,
    voucher_number VARCHAR(64) DEFAULT '',
    action VARCHAR(32) NOT NULL,           -- 'CREATED', 'EDITED', 'DELETED', 'CANCELLED', 'RECONCILED'
    before_state_json TEXT DEFAULT '',
    after_state_json TEXT DEFAULT '',
    user_id INTEGER DEFAULT 1,
    user_name VARCHAR(128) DEFAULT 'Admin / Owner',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_entity ON accounting_audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON accounting_audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_journal_voucher_type ON journal_entries(voucher_type);

-- 2. Tag Existing Seeded Accounts (IDs 1..13) with Schedule III Group & Hierarchy Metadata
UPDATE chart_of_accounts SET account_group = 'Cash-in-Hand', sub_group = 'Current Assets', schedule_iii_head = 'Cash & Cash Equivalents' WHERE account_id = 1 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Bank Accounts', sub_group = 'Current Assets', schedule_iii_head = 'Cash & Cash Equivalents' WHERE account_id = 2 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Sundry Debtors (Receivables)', sub_group = 'Current Assets', schedule_iii_head = 'Trade Receivables' WHERE account_id = 3 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Stock-in-Hand', sub_group = 'Current Assets', schedule_iii_head = 'Inventories' WHERE account_id = 4 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Input Tax Credit', sub_group = 'Current Assets', schedule_iii_head = 'Other Current Assets' WHERE account_id = 5 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Sundry Creditors (Payables)', sub_group = 'Current Liabilities', schedule_iii_head = 'Trade Payables' WHERE account_id = 6 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Duties & Taxes', sub_group = 'Current Liabilities', schedule_iii_head = 'Other Current Liabilities' WHERE account_id = 7 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Capital Account', sub_group = 'Shareholders Funds', schedule_iii_head = 'Share Capital / Owner Capital' WHERE account_id = 8 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Reserves & Surplus', sub_group = 'Shareholders Funds', schedule_iii_head = 'Reserves & Surplus' WHERE account_id = 9 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Sales Accounts', sub_group = 'Revenue from Operations', schedule_iii_head = 'Revenue from Operations' WHERE account_id = 10 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Indirect Incomes', sub_group = 'Other Income', schedule_iii_head = 'Other Income' WHERE account_id = 11 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Purchase Accounts', sub_group = 'Direct Costs', schedule_iii_head = 'Cost of Materials & Purchases' WHERE account_id = 12 AND (account_group IS NULL OR account_group = '');
UPDATE chart_of_accounts SET account_group = 'Indirect Expenses', sub_group = 'Operating Expenses', schedule_iii_head = 'Other Expenses' WHERE account_id = 13 AND (account_group IS NULL OR account_group = '');

-- 3. Seed Full Indian Schedule III / Tally Primary Accounts (INSERT OR IGNORE keeps existing IDs intact)
INSERT OR IGNORE INTO chart_of_accounts (account_code, account_name, account_type, account_group, sub_group, schedule_iii_head, is_system, is_active) VALUES
-- ASSETS
('1060', 'Deposits & Advances', 'ASSET', 'Deposits & Advances', 'Current Assets', 'Short-Term Loans & Advances', 1, 1),
('1070', 'CGST Input Credit (ITC)', 'ASSET', 'Input Tax Credit', 'Current Assets', 'Other Current Assets', 1, 1),
('1071', 'SGST Input Credit (ITC)', 'ASSET', 'Input Tax Credit', 'Current Assets', 'Other Current Assets', 1, 1),
('1072', 'IGST Input Credit (ITC)', 'ASSET', 'Input Tax Credit', 'Current Assets', 'Other Current Assets', 1, 1),
('1080', 'TDS / TCS Receivable', 'ASSET', 'TDS / TCS Receivable', 'Current Assets', 'Other Current Assets', 1, 1),
('1510', 'Plant, Machinery & Equipment', 'ASSET', 'Fixed Assets', 'Non-Current Assets', 'Property, Plant & Equipment', 1, 1),
('1520', 'Computers, Furniture & Fixtures', 'ASSET', 'Fixed Assets', 'Non-Current Assets', 'Property, Plant & Equipment', 1, 1),
-- LIABILITIES & EQUITY
('2030', 'CGST Output Payable', 'LIABILITY', 'Duties & Taxes', 'Current Liabilities', 'Other Current Liabilities', 1, 1),
('2031', 'SGST Output Payable', 'LIABILITY', 'Duties & Taxes', 'Current Liabilities', 'Other Current Liabilities', 1, 1),
('2032', 'IGST Output Payable', 'LIABILITY', 'Duties & Taxes', 'Current Liabilities', 'Other Current Liabilities', 1, 1),
('2040', 'TDS / TCS Payable', 'LIABILITY', 'TDS / TCS Payable', 'Current Liabilities', 'Other Current Liabilities', 1, 1),
('2050', 'Provisions & Accrued Expenses', 'LIABILITY', 'Provisions', 'Current Liabilities', 'Short-Term Provisions', 1, 1),
('2210', 'Secured Loans (Bank Term Loan)', 'LIABILITY', 'Secured Loans', 'Non-Current Liabilities', 'Long-Term Borrowings', 1, 1),
('2220', 'Unsecured Loans & Advances', 'LIABILITY', 'Unsecured Loans', 'Non-Current Liabilities', 'Short-Term Borrowings', 1, 1),
-- INCOME
('4030', 'Direct Incomes (Service / Handling)', 'INCOME', 'Direct Incomes', 'Revenue from Operations', 'Revenue from Operations', 1, 1),
('4040', 'Discount Received', 'INCOME', 'Indirect Incomes', 'Other Income', 'Other Income', 1, 1),
('4050', 'Interest & Commission Income', 'INCOME', 'Indirect Incomes', 'Other Income', 'Other Income', 1, 1),
-- EXPENSES
('5030', 'Freight Inward & Packaging', 'EXPENSE', 'Direct Expenses', 'Direct Costs', 'Direct Expenses', 1, 1),
('5040', 'Wages & Power Charges', 'EXPENSE', 'Direct Expenses', 'Direct Costs', 'Direct Expenses', 1, 1),
('5110', 'Rent Expense', 'EXPENSE', 'Indirect Expenses', 'Operating Expenses', 'Other Expenses', 1, 1),
('5120', 'Salaries & Staff Welfare', 'EXPENSE', 'Indirect Expenses', 'Employee Benefits', 'Employee Benefit Expenses', 1, 1),
('5130', 'Electricity & Communication', 'EXPENSE', 'Indirect Expenses', 'Operating Expenses', 'Other Expenses', 1, 1),
('5140', 'Bank Charges & Merchant Fees', 'EXPENSE', 'Indirect Expenses', 'Finance Costs', 'Finance Costs', 1, 1),
('5150', 'Depreciation & Amortization', 'EXPENSE', 'Indirect Expenses', 'Depreciation', 'Depreciation & Amortization', 1, 1),
('5160', 'Discount Allowed & Bad Debts', 'EXPENSE', 'Indirect Expenses', 'Operating Expenses', 'Other Expenses', 1, 1);

-- 4. Seed Prefixes for All 8 Accounting Voucher Types
INSERT OR IGNORE INTO kb_prefix (voucher_type, prefix_val, sequence_num) VALUES
(41, 'CNTR-', 1),  -- Contra
(42, 'RCPT-', 1),  -- Accounting Receipt
(43, 'PYMT-', 1),  -- Accounting Payment
(44, 'DN-', 1),    -- Accounting Debit Note
(46, 'CN-', 1),    -- Accounting Credit Note
(47, 'SJV-', 1),   -- Accounting Sales / Service JV
(48, 'PJV-', 1);   -- Accounting Purchase / Expense JV
