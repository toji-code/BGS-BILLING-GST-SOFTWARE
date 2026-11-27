-- Migration 009: Vyapar Gap Closure (Loan Accounts, Fixed Assets, Party Rates)
-- Ensures 100% schema parity with all 53 Vyapar reference screenshots.

CREATE TABLE IF NOT EXISTS kb_loans (
    loan_id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_name VARCHAR(128) NOT NULL,
    lender_borrower_name VARCHAR(128) NOT NULL,
    loan_type VARCHAR(20) DEFAULT 'BORROWED', -- 'BORROWED' | 'LENT'
    principal_amount REAL DEFAULT 0.0,
    interest_rate REAL DEFAULT 0.0,
    term_months INTEGER DEFAULT 12,
    current_balance REAL DEFAULT 0.0,
    account_number VARCHAR(64) DEFAULT '',
    processing_fee REAL DEFAULT 0.0,
    start_date VARCHAR(32) DEFAULT (DATE('now')),
    notes TEXT DEFAULT '',
    is_closed INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS kb_loan_transactions (
    txn_id INTEGER PRIMARY KEY AUTOINCREMENT,
    loan_id INTEGER NOT NULL REFERENCES kb_loans(loan_id) ON DELETE CASCADE,
    payment_date VARCHAR(32) DEFAULT (DATE('now')),
    principal_paid REAL DEFAULT 0.0,
    interest_paid REAL DEFAULT 0.0,
    payment_mode VARCHAR(32) DEFAULT 'BANK',
    ref_no VARCHAR(64) DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS kb_party_rates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    party_id INTEGER NOT NULL REFERENCES kb_names(name_id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES kb_items(item_id) ON DELETE CASCADE,
    custom_rate REAL NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(party_id, item_id)
);

CREATE TABLE IF NOT EXISTS kb_fixed_assets (
    asset_id INTEGER PRIMARY KEY AUTOINCREMENT,
    asset_name VARCHAR(128) NOT NULL,
    purchase_date VARCHAR(32) DEFAULT (DATE('now')),
    purchase_cost REAL DEFAULT 0.0,
    current_value REAL DEFAULT 0.0,
    depreciation_rate REAL DEFAULT 0.0,
    depreciation_method VARCHAR(32) DEFAULT 'SLM',
    notes TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_loan_txns_loan_id ON kb_loan_transactions(loan_id);
CREATE INDEX IF NOT EXISTS idx_party_rates_party_item ON kb_party_rates(party_id, item_id);
