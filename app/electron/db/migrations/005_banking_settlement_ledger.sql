-- Migration 005: Banking, Cash Register, Bill-by-Bill Settlement & Double-Entry Ledger

-- 1. Cash Adjustments Ledger (Add / Reduce Cash in register)
CREATE TABLE IF NOT EXISTS kb_cash_adjustments (
    adj_id INTEGER PRIMARY KEY AUTOINCREMENT,
    adj_date DATE NOT NULL,
    adj_type INTEGER NOT NULL, -- 19=Cash Add, 20=Cash Reduce
    amount DOUBLE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Cheque Register & Lifecycle
CREATE TABLE IF NOT EXISTS kb_cheque_register (
    cheque_id INTEGER PRIMARY KEY AUTOINCREMENT,
    txn_id INTEGER,
    party_id INTEGER,
    cheque_number VARCHAR(64) NOT NULL,
    cheque_date DATE NOT NULL,
    bank_name VARCHAR(128),
    direction VARCHAR(16) NOT NULL, -- 'INWARD' (Received from Customer) | 'OUTWARD' (Issued to Vendor)
    amount DOUBLE NOT NULL,
    status INTEGER NOT NULL DEFAULT 1, -- 1=PENDING_DEPOSIT, 2=DEPOSITED, 3=CLEARED, 4=BOUNCED
    target_bank_id INTEGER,
    cleared_date DATE,
    bounce_reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (txn_id) REFERENCES kb_transactions(txn_id) ON DELETE SET NULL,
    FOREIGN KEY (party_id) REFERENCES kb_names(name_id) ON DELETE SET NULL,
    FOREIGN KEY (target_bank_id) REFERENCES kb_bank_accounts(account_id) ON DELETE SET NULL
);

-- 3. Expense Categories Master
CREATE TABLE IF NOT EXISTS kb_expense_categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_name VARCHAR(128) NOT NULL UNIQUE,
    description TEXT,
    is_active INTEGER DEFAULT 1
);

-- 4. Chart of Accounts (Double-Entry General Ledger)
CREATE TABLE IF NOT EXISTS chart_of_accounts (
    account_id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_code VARCHAR(32) NOT NULL UNIQUE,
    account_name VARCHAR(128) NOT NULL,
    account_type VARCHAR(32) NOT NULL, -- 'ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'
    parent_account_id INTEGER,
    current_balance DOUBLE DEFAULT 0.0,
    is_system INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    FOREIGN KEY (parent_account_id) REFERENCES chart_of_accounts(account_id)
);

-- 5. Journal Entries Header
CREATE TABLE IF NOT EXISTS journal_entries (
    entry_id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_number VARCHAR(64) NOT NULL UNIQUE,
    entry_date DATE NOT NULL,
    reference_number VARCHAR(64),
    txn_id INTEGER,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (txn_id) REFERENCES kb_transactions(txn_id) ON DELETE SET NULL
);

-- 6. Journal Entry Lines (Debits and Credits)
CREATE TABLE IF NOT EXISTS journal_entry_lines (
    line_id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL,
    account_id INTEGER NOT NULL,
    debit_amount DOUBLE DEFAULT 0.0,
    credit_amount DOUBLE DEFAULT 0.0,
    narration TEXT,
    FOREIGN KEY (entry_id) REFERENCES journal_entries(entry_id) ON DELETE CASCADE,
    FOREIGN KEY (account_id) REFERENCES chart_of_accounts(account_id)
);

-- 7. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_cheque_status ON kb_cheque_register(status);
CREATE INDEX IF NOT EXISTS idx_cheque_party ON kb_cheque_register(party_id);
CREATE INDEX IF NOT EXISTS idx_journal_txn ON journal_entries(txn_id);
CREATE INDEX IF NOT EXISTS idx_journal_lines_account ON journal_entry_lines(account_id);
CREATE INDEX IF NOT EXISTS idx_journal_date ON journal_entries(entry_date);

-- 8. Seed Default Cash-in-Hand in kb_bank_accounts
INSERT OR IGNORE INTO kb_bank_accounts (
    account_id, account_display_name, bank_name, account_number, ifsc_code, opening_balance, current_balance, account_type, is_active
) VALUES (
    1, 'Cash-in-Hand', 'Cash Register', 'CASH-001', 'CASH0001', 0.0, 0.0, 2, 1
);

-- 9. Seed Default Expense Categories
INSERT OR IGNORE INTO kb_expense_categories (category_id, category_name, description) VALUES
(1, 'Rent', 'Office, warehouse, or retail space rent'),
(2, 'Electricity & Utilities', 'Electricity, water, gas, and utility bills'),
(3, 'Salaries & Wages', 'Staff payroll, wages, and contract labour'),
(4, 'Travel & Conveyance', 'Business travel, fuel, taxi, and transit charges'),
(5, 'Office Supplies', 'Stationery, printer cartridges, and office consumables'),
(6, 'Freight & Delivery', 'Inward/outward transport, courier, and shipping'),
(7, 'Marketing & Advertising', 'Online ads, brochures, banners, and promotions'),
(8, 'Bank Charges', 'Bank fees, transaction fees, and card processing fees');

-- 10. Seed Default Chart of Accounts
INSERT OR IGNORE INTO chart_of_accounts (account_id, account_code, account_name, account_type, is_system, is_active) VALUES
(1, '1010', 'Cash-in-Hand', 'ASSET', 1, 1),
(2, '1020', 'Bank Accounts', 'ASSET', 1, 1),
(3, '1030', 'Accounts Receivable (Customers)', 'ASSET', 1, 1),
(4, '1040', 'Inventory Asset', 'ASSET', 1, 1),
(5, '1050', 'Input GST Credit (ITC)', 'ASSET', 1, 1),
(6, '2010', 'Accounts Payable (Suppliers)', 'LIABILITY', 1, 1),
(7, '2020', 'Output GST Payable', 'LIABILITY', 1, 1),
(8, '3010', 'Owner''s Capital / Equity', 'EQUITY', 1, 1),
(9, '3020', 'Retained Earnings', 'EQUITY', 1, 1),
(10, '4010', 'Sales Revenue', 'INCOME', 1, 1),
(11, '4020', 'Other Income', 'INCOME', 1, 1),
(12, '5010', 'Cost of Goods Sold (COGS)', 'EXPENSE', 1, 1),
(13, '5020', 'Operating Expenses', 'EXPENSE', 1, 1);

-- 11. Seed Default Voucher Prefixes
INSERT OR IGNORE INTO kb_prefix (voucher_type, prefix_val, sequence_num) VALUES
(3, 'RCPT-', 1),  -- Payment-In
(4, 'PAY-', 1),   -- Payment-Out
(7, 'EXP-', 1),   -- Expense
(25, 'CNT-', 1),  -- Contra / Bank-to-Bank Transfer
(40, 'JV-', 1);   -- Journal Entry
