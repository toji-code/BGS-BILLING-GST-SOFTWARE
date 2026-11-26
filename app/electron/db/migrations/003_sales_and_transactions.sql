-- ====================================================================
-- MIGRATION 003: Sales Engine, Commercial Pipeline & Transaction Enchancements
-- ====================================================================

-- 1. Performance Indexes on Transactions & Line Items
CREATE INDEX IF NOT EXISTS idx_txn_type_date ON kb_transactions(txn_type, txn_date);
CREATE INDEX IF NOT EXISTS idx_txn_status ON kb_transactions(txn_status);
CREATE INDEX IF NOT EXISTS idx_txn_name ON kb_transactions(txn_name_id);
CREATE INDEX IF NOT EXISTS idx_lineitem_txn ON kb_lineitems(lineitem_txn_id);
CREATE INDEX IF NOT EXISTS idx_lineitem_item ON kb_lineitems(item_id);

-- 2. Seed Default Prefixes for Document Numbering (if not already present)
INSERT OR IGNORE INTO kb_prefix (prefix_id, voucher_type, prefix_val, sequence_num)
VALUES 
    (1, 1, 'INV-', 1),   -- Sale Invoice
    (2, 27, 'EST-', 1),  -- Estimate / Quotation
    (3, 24, 'SO-', 1),   -- Sale Order
    (4, 30, 'DC-', 1),   -- Delivery Challan
    (5, 21, 'CN-', 1),   -- Sale Return / Credit Note
    (6, 83, 'PI-', 1),   -- Proforma Invoice
    (7, 101, 'POS-', 1); -- POS Invoice

-- 3. Seed Default Payment Types
INSERT OR IGNORE INTO kb_paymentTypes (payment_type_id, payment_type_name, is_active)
VALUES
    (1, 'Cash', 1),
    (2, 'UPI / QR', 1),
    (3, 'Bank Transfer / NEFT', 1),
    (4, 'Credit / Debit Card', 1),
    (5, 'Cheque', 1);

-- 4. Seed Standard Additional Charges
INSERT OR IGNORE INTO kb_extra_charges (charge_id, charge_name, sac_code, default_rate, tax_code_id)
VALUES
    (1, 'Shipping / Delivery Charges', '9965', 0.0, 1),
    (2, 'Packaging & Handling', '9985', 0.0, 1),
    (3, 'Installation & Assembly', '9987', 0.0, 1);
