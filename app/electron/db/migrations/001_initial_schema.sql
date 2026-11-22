-- Migration 001: Initial Core Relational Schema
-- Reverse-engineered from Vyapar desktop database architecture

-- 1. Schema Migrations Ledger
CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(64) PRIMARY KEY,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Companies / Firms Master (kb_firms)
CREATE TABLE IF NOT EXISTS kb_firms (
    firm_id INTEGER PRIMARY KEY AUTOINCREMENT,
    firm_name VARCHAR(256) NOT NULL,
    firm_invoice_prefix VARCHAR(10) DEFAULT 'INV',
    firm_invoice_number INTEGER DEFAULT 0,
    firm_tax_invoice_prefix VARCHAR(10) DEFAULT 'TAX',
    firm_tax_invoice_number INTEGER DEFAULT 0,
    firm_email VARCHAR(256),
    firm_phone VARCHAR(20),
    firm_address VARCHAR(256),
    firm_tin_number VARCHAR(20),
    firm_logo INTEGER DEFAULT NULL,
    firm_signature INTEGER DEFAULT NULL,
    firm_gstin_number VARCHAR(32) DEFAULT '',
    firm_state VARCHAR(32) DEFAULT '',
    firm_bank_name VARCHAR(32) DEFAULT '',
    firm_bank_account_number VARCHAR(32) DEFAULT '',
    firm_bank_ifsc_code VARCHAR(32) DEFAULT '',
    firm_estimate_prefix VARCHAR(10) DEFAULT 'EST',
    firm_estimate_number INTEGER DEFAULT 0,
    firm_cash_in_prefix VARCHAR(10) DEFAULT 'PAY',
    firm_delivery_challan_prefix VARCHAR(32) DEFAULT 'DC',
    firm_upi_bank_account_number VARCHAR(32) DEFAULT '',
    firm_upi_bank_ifsc_code VARCHAR(32) DEFAULT '',
    firm_business_type INTEGER DEFAULT 1,
    firm_business_category VARCHAR(50) DEFAULT '',
    firm_description VARCHAR(256) DEFAULT '',
    firm_pincode VARCHAR(10) DEFAULT '',
    firm_dispatch_address VARCHAR(2000) DEFAULT '',
    firm_dispatch_pincode VARCHAR(10) DEFAULT '',
    firm_phone_secondary VARCHAR(20) DEFAULT NULL,
    firm_date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    firm_date_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Configuration & Settings Registry (kb_settings)
CREATE TABLE IF NOT EXISTS kb_settings (
    setting_id INTEGER PRIMARY KEY AUTOINCREMENT,
    setting_key VARCHAR(256) NOT NULL UNIQUE,
    setting_value VARCHAR(1024)
);

-- 4. Indian GST Tax Codes & Tax Slabs (kb_tax_code)
CREATE TABLE IF NOT EXISTS kb_tax_code (
    tax_code_id INTEGER PRIMARY KEY AUTOINCREMENT,
    tax_code_name VARCHAR(64) NOT NULL,
    tax_rate DOUBLE NOT NULL DEFAULT 0.0,
    tax_code_type INTEGER DEFAULT 0, -- 0=Single Slab, 1=Composite Group
    tax_rate_type INTEGER DEFAULT NULL, -- 1=SGST, 2=CGST, 3=IGST, 4=CESS
    tax_code_date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    tax_code_date_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Tax Group Mappings (kb_tax_mapping)
CREATE TABLE IF NOT EXISTS kb_tax_mapping (
    tax_mapping_id INTEGER PRIMARY KEY AUTOINCREMENT,
    tax_mapping_group_id INTEGER NOT NULL,
    tax_mapping_code_id INTEGER NOT NULL,
    tax_mapping_date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    tax_mapping_date_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (tax_mapping_group_id) REFERENCES kb_tax_code(tax_code_id),
    FOREIGN KEY (tax_mapping_code_id) REFERENCES kb_tax_code(tax_code_id)
);

-- 6. Item Units of Measurement (kb_item_units)
CREATE TABLE IF NOT EXISTS kb_item_units (
    unit_id INTEGER PRIMARY KEY AUTOINCREMENT,
    unit_name VARCHAR(64) NOT NULL UNIQUE,
    unit_short_name VARCHAR(32) NOT NULL,
    unit_full_name_editable INTEGER DEFAULT 0,
    unit_deletable INTEGER DEFAULT 0
);

-- 7. Item Units Mapping / Conversion (kb_item_units_mapping)
CREATE TABLE IF NOT EXISTS kb_item_units_mapping (
    unit_mapping_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    base_unit_id INTEGER NOT NULL,
    secondary_unit_id INTEGER NOT NULL,
    conversion_rate DOUBLE NOT NULL DEFAULT 1.0,
    FOREIGN KEY (base_unit_id) REFERENCES kb_item_units(unit_id),
    FOREIGN KEY (secondary_unit_id) REFERENCES kb_item_units(unit_id)
);

-- 8. Parties Ledger: Customers & Suppliers (kb_names)
CREATE TABLE IF NOT EXISTS kb_names (
    name_id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name VARCHAR(256) NOT NULL,
    phone_number VARCHAR(20),
    email VARCHAR(128),
    amount DOUBLE DEFAULT 0.0, -- Running balance (+ve: Receivable, -ve: Payable)
    address VARCHAR(2000),
    pincode VARCHAR(10),
    name_gstin_number VARCHAR(32) DEFAULT '',
    name_state VARCHAR(64) DEFAULT '',
    name_shipping_address VARCHAR(2000),
    name_shipping_pincode VARCHAR(10),
    name_type INTEGER DEFAULT 1, -- 1=Customer, 2=Supplier, 3=Both
    credit_limit INTEGER DEFAULT 0,
    credit_limit_enabled INTEGER DEFAULT 0,
    name_is_active INTEGER DEFAULT 1,
    name_date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    name_date_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Inventory Product & Service Master (kb_items)
CREATE TABLE IF NOT EXISTS kb_items (
    item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_name VARCHAR(256) NOT NULL,
    item_type INTEGER NOT NULL DEFAULT 1, -- 1=Physical Product, 2=Service
    item_code VARCHAR(64),
    item_hsn_sac_code VARCHAR(32),
    item_sale_unit_price DOUBLE DEFAULT 0.0,
    item_purchase_unit_price DOUBLE DEFAULT 0.0,
    item_stock_quantity DOUBLE DEFAULT 0.0,
    item_min_stock_quantity DOUBLE DEFAULT 0.0,
    item_stock_value DOUBLE DEFAULT 0.0,
    base_unit_id INTEGER DEFAULT 1,
    secondary_unit_id INTEGER DEFAULT NULL,
    item_tax_id INTEGER DEFAULT 1,
    item_tax_type INTEGER DEFAULT 1, -- 1=Exclusive, 2=Inclusive
    item_mrp DOUBLE DEFAULT 0.0,
    item_wholesale_price DOUBLE DEFAULT 0.0,
    item_min_wholesale_qty DOUBLE DEFAULT 0.0,
    item_is_active INTEGER DEFAULT 1,
    item_date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    item_date_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (base_unit_id) REFERENCES kb_item_units(unit_id),
    FOREIGN KEY (item_tax_id) REFERENCES kb_tax_code(tax_code_id)
);

-- 10. Master Transactions (Invoices, Orders, Payments, Purchases) (kb_transactions)
CREATE TABLE IF NOT EXISTS kb_transactions (
    txn_id INTEGER PRIMARY KEY AUTOINCREMENT,
    txn_date_created TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    txn_date_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    txn_name_id INTEGER,
    txn_firm_id INTEGER DEFAULT 1,
    txn_cash_amount DOUBLE DEFAULT 0.0,
    txn_balance_amount DOUBLE DEFAULT 0.0,
    txn_type INTEGER NOT NULL, -- 1=Sale, 2=Purchase, 3=CashIn, 4=CashOut, etc.
    txn_date DATE NOT NULL,
    txn_due_date DATE,
    txn_discount_percent DOUBLE DEFAULT 0.0,
    txn_discount_amount DOUBLE DEFAULT 0.0,
    txn_tax_amount DOUBLE DEFAULT 0.0,
    txn_ref_number_char VARCHAR(64),
    txn_status INTEGER DEFAULT 1, -- 1=Unpaid, 2=Partial, 3=Paid, 4=Cancelled
    txn_reverse_charge INTEGER DEFAULT 0,
    txn_place_of_supply VARCHAR(256),
    txn_round_off_amount DOUBLE DEFAULT 0.0,
    txn_itc_applicable INTEGER DEFAULT 1,
    txn_eway_bill_number VARCHAR(50),
    txn_irn_number VARCHAR(256),
    txn_einvoice_qr TEXT,
    txn_payment_type_id INTEGER DEFAULT 1,
    store_id INTEGER DEFAULT 1,
    txn_description TEXT,
    FOREIGN KEY (txn_name_id) REFERENCES kb_names(name_id),
    FOREIGN KEY (txn_firm_id) REFERENCES kb_firms(firm_id)
);

-- 11. Transaction Line Item Details (kb_lineitems)
CREATE TABLE IF NOT EXISTS kb_lineitems (
    lineitem_id INTEGER PRIMARY KEY AUTOINCREMENT,
    lineitem_txn_id INTEGER NOT NULL,
    item_id INTEGER,
    item_name VARCHAR(256),
    quantity DOUBLE NOT NULL DEFAULT 1.0,
    priceperunit DOUBLE NOT NULL DEFAULT 0.0,
    total_amount DOUBLE NOT NULL DEFAULT 0.0,
    lineitem_tax_amount DOUBLE DEFAULT 0.0,
    lineitem_discount_amount DOUBLE DEFAULT 0.0,
    lineitem_discount_percent DOUBLE DEFAULT 0.0,
    lineitem_unit_id INTEGER DEFAULT 1,
    lineitem_tax_id INTEGER DEFAULT 1,
    lineitem_mrp DOUBLE DEFAULT 0.0,
    lineitem_batch_number VARCHAR(64),
    lineitem_expiry_date DATETIME,
    lineitem_manufacturing_date DATETIME,
    lineitem_serial_number VARCHAR(256),
    lineitem_free_quantity DOUBLE DEFAULT 0.0,
    lineitem_additional_cess DOUBLE DEFAULT 0.0,
    FOREIGN KEY (lineitem_txn_id) REFERENCES kb_transactions(txn_id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES kb_items(item_id),
    FOREIGN KEY (lineitem_tax_id) REFERENCES kb_tax_code(tax_code_id)
);

-- 12. Bank Accounts Master (kb_bank_accounts)
CREATE TABLE IF NOT EXISTS kb_bank_accounts (
    account_id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_display_name VARCHAR(128) NOT NULL,
    bank_name VARCHAR(128),
    account_number VARCHAR(64),
    ifsc_code VARCHAR(32),
    opening_balance DOUBLE DEFAULT 0.0,
    current_balance DOUBLE DEFAULT 0.0,
    account_type INTEGER DEFAULT 1, -- 1=Bank, 2=Cash, 3=Loan
    is_active INTEGER DEFAULT 1
);

-- 13. Payment Modes (kb_paymentTypes)
CREATE TABLE IF NOT EXISTS kb_paymentTypes (
    payment_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_type_name VARCHAR(64) NOT NULL,
    is_active INTEGER DEFAULT 1
);

-- 14. Linked Transactions / Settlements (kb_linked_transactions)
CREATE TABLE IF NOT EXISTS kb_linked_transactions (
    link_id INTEGER PRIMARY KEY AUTOINCREMENT,
    source_txn_id INTEGER NOT NULL,
    target_txn_id INTEGER NOT NULL,
    linked_amount DOUBLE NOT NULL,
    link_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (source_txn_id) REFERENCES kb_transactions(txn_id) ON DELETE CASCADE,
    FOREIGN KEY (target_txn_id) REFERENCES kb_transactions(txn_id) ON DELETE CASCADE
);

-- 15. Prefix Management (kb_prefix)
CREATE TABLE IF NOT EXISTS kb_prefix (
    prefix_id INTEGER PRIMARY KEY AUTOINCREMENT,
    voucher_type INTEGER NOT NULL,
    prefix_val VARCHAR(16) NOT NULL,
    sequence_num INTEGER DEFAULT 1
);

-- 16. Additional Charges (Freight, Packaging, Insurance) (kb_extra_charges)
CREATE TABLE IF NOT EXISTS kb_extra_charges (
    charge_id INTEGER PRIMARY KEY AUTOINCREMENT,
    charge_name VARCHAR(128) NOT NULL,
    sac_code VARCHAR(32),
    default_rate DOUBLE DEFAULT 0.0,
    tax_code_id INTEGER DEFAULT 1,
    FOREIGN KEY (tax_code_id) REFERENCES kb_tax_code(tax_code_id)
);

-- ==========================================
-- PERFORMANCE INDEXES (Sub-10ms Queries)
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_txn_date_type ON kb_transactions (txn_date, txn_type);
CREATE INDEX IF NOT EXISTS idx_txn_name ON kb_transactions (txn_name_id);
CREATE INDEX IF NOT EXISTS idx_txn_ref_num ON kb_transactions (txn_ref_number_char);
CREATE INDEX IF NOT EXISTS idx_lineitem_txn ON kb_lineitems (lineitem_txn_id);
CREATE INDEX IF NOT EXISTS idx_lineitem_item ON kb_lineitems (item_id);
CREATE INDEX IF NOT EXISTS idx_item_code ON kb_items (item_code);
CREATE INDEX IF NOT EXISTS idx_item_name ON kb_items (item_name);
CREATE INDEX IF NOT EXISTS idx_party_phone ON kb_names (phone_number);
CREATE INDEX IF NOT EXISTS idx_party_gstin ON kb_names (name_gstin_number);
