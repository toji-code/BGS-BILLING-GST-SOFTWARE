# Database Requirements & Relational Schema Specification

This document provides the complete database requirements, entity-relationship diagrams, and table definitions reverse-engineered from the active SQLite database (`BusinessNames\8088224416.vyp`) and application data access layer (`DBManager_DALLayer_*`).

---

## 1. Entity-Relationship Diagram (Core Domain)

```mermaid
erDiagram
    kb_firms ||--o{ kb_transactions : "issues"
    kb_names ||--o{ kb_transactions : "participates_in"
    kb_transactions ||--|{ kb_lineitems : "contains"
    kb_items ||--o{ kb_lineitems : "referenced_in"
    kb_items ||--o{ kb_item_adjustments : "adjusted_by"
    kb_item_units ||--o{ kb_items : "measured_by"
    kb_tax_code ||--o{ kb_lineitems : "taxed_by"
    kb_bank_accounts ||--o{ kb_transactions : "settles"
    kb_transactions ||--o{ kb_linked_transactions : "links"
    journal_entry ||--|{ journal_entry_line_items : "contains"

    kb_firms {
        INTEGER firm_id PK
        varchar firm_name
        varchar firm_gstin_number
        varchar firm_phone
        varchar firm_state
    }

    kb_names {
        INTEGER name_id PK
        varchar full_name
        varchar phone_number
        varchar name_gstin_number
        double amount
        INTEGER credit_limit
    }

    kb_items {
        INTEGER item_id PK
        varchar item_name
        double item_sale_unit_price
        double item_purchase_unit_price
        double item_stock_quantity
        varchar item_code
        varchar item_hsn_sac_code
    }

    kb_transactions {
        INTEGER txn_id PK
        INTEGER txn_name_id FK
        INTEGER txn_type
        date txn_date
        double txn_cash_amount
        double txn_balance_amount
        double txn_tax_amount
        varchar txn_ref_number_char
    }

    kb_lineitems {
        INTEGER lineitem_id PK
        INTEGER lineitem_txn_id FK
        INTEGER item_id FK
        double quantity
        double priceperunit
        double total_amount
        double lineitem_tax_amount
    }

    kb_tax_code {
        INTEGER tax_id PK
        varchar tax_name
        double tax_rate
    }
```

---

## 2. Core Relational Data Dictionary

The reference database contains **84 tables**. The following 12 tables form the vital backbone of all business operations:

### 2.1 `kb_transactions` (Master Invoices, Orders & Payments)
Total Columns: 91 | Primary Key: `txn_id`

| Column Name | Data Type | Nullable | Description / Business Rule |
|---|---|---|---|
| `txn_id` | `INTEGER` | NO (PK) | Auto-incrementing internal transaction ID. |
| `txn_date_created` | `datetime` | YES | Creation timestamp. |
| `txn_date_modified` | `datetime` | YES | Last update timestamp. |
| `txn_name_id` | `INTEGER` | YES (FK) | Reference to `kb_names.name_id` (Customer/Supplier). |
| `txn_cash_amount` | `double` | YES | Amount received/paid upfront on invoice creation. |
| `txn_balance_amount`| `double` | YES | Remaining unpaid balance ($Total - CashAmount$). |
| `txn_type` | `INTEGER` | YES | Transaction Type Code (1=Sale, 2=Purchase, 3=PayIn, etc.). |
| `txn_date` | `date` | YES | Accounting voucher date. |
| `txn_due_date` | `date` | YES | Payment due date for aging and credit reminders. |
| `txn_discount_percent`| `double` | YES | Overall bill discount percentage. |
| `txn_discount_amount`| `double` | YES | Overall bill discount fixed amount. |
| `txn_tax_amount` | `double` | YES | Total accumulated GST tax across all lines. |
| `txn_ref_number_char`| `varchar(50)`| YES | Formatted invoice number (e.g., `INV-26-001`). |
| `txn_status` | `INTEGER` | YES | Payment Status (1=Unpaid, 2=Partial, 3=Paid, 4=Cancelled). |
| `txn_reverse_charge`| `INTEGER` | YES | 1 if Reverse Charge Mechanism (RCM) applies; else 0. |
| `txn_place_of_supply`| `varchar(256)`| YES | State code and name of supply destination (e.g., "29-Karnataka"). |
| `txn_round_off_amount`| `double` | YES | Difference added/deducted to round bill to integer rupee. |
| `txn_itc_applicable` | `INTEGER` | YES | ITC eligibility for purchases (1=Eligible, 0=Ineligible). |
| `txn_eway_bill_number`| `varchar(50)`| YES | 12-digit statutory E-Way Bill Number. |
| `txn_irn_number` | `varchar(256)`| YES | 64-character hash Invoice Reference Number for E-Invoicing. |
| `txn_einvoice_qr` | `varchar` | YES | Signed QR code text payload for B2B E-Invoicing. |
| `txn_payment_type_id`| `INTEGER` | YES | Sourced from `kb_paymentTypes` (1=Cash, 2=Cheque, etc.). |
| `store_id` | `INTEGER` | YES (FK) | Warehouse/Store ID for multi-branch environments. |

---

### 2.2 `kb_lineitems` (Transaction Line Item Details)
Total Columns: 32 | Primary Key: `lineitem_id`

| Column Name | Data Type | Nullable | Description / Business Rule |
|---|---|---|---|
| `lineitem_id` | `INTEGER` | NO (PK) | Auto-incrementing line ID. |
| `lineitem_txn_id` | `INTEGER` | YES (FK) | Parent reference to `kb_transactions.txn_id`. |
| `item_id` | `INTEGER` | YES (FK) | Reference to product master `kb_items.item_id`. |
| `quantity` | `double` | YES | Billed item quantity. |
| `priceperunit` | `double` | YES | Effective unit selling/purchase rate. |
| `total_amount` | `double` | YES | Final line total including tax and discount. |
| `lineitem_tax_amount` | `double` | YES | Calculated tax component for this line item. |
| `lineitem_discount_amount` | `double` | YES | Calculated discount deduction for this line item. |
| `lineitem_discount_percent`| `double` | YES | Percentage discount on line item. |
| `lineitem_unit_id` | `INTEGER` | YES (FK) | Unit of measurement from `kb_item_units`. |
| `lineitem_tax_id` | `INTEGER` | YES (FK) | Reference to `kb_tax_code.tax_id`. |
| `lineitem_mrp` | `double` | YES | Maximum Retail Price printed on packaging. |
| `lineitem_batch_number` | `varchar` | YES | Batch or lot identifier. |
| `lineitem_expiry_date` | `datetime` | YES | Expiration date for perishables/pharmaceuticals. |
| `lineitem_manufacturing_date`| `datetime` | YES | Manufacturing production date. |
| `lineitem_serial_number` | `varchar` | YES | Unique serial or IMEI numbers. |
| `lineitem_free_quantity` | `double` | YES | Free bonus stock dispatched (e.g. Buy 10 Get 1 Free). |
| `lineitem_additional_cess`| `double` | YES | Calculated Cess amount on this line item. |

---

### 2.3 `kb_items` (Inventory Product & Service Master)
Total Columns: 42 | Primary Key: `item_id`

| Column Name | Data Type | Nullable | Description / Business Rule |
|---|---|---|---|
| `item_id` | `INTEGER` | NO (PK) | Unique item identifier. |
| `item_name` | `varchar(256)` | NO | Display name of product or service. |
| `item_type` | `INTEGER` | NO | 1 = Physical Goods (stock-tracked), 2 = Service (non-stock). |
| `item_code` | `varchar(32)` | YES | Barcode, SKU, or short alphanumeric code. |
| `item_hsn_sac_code` | `varchar(32)` | YES | Harmonized System of Nomenclature code. |
| `item_sale_unit_price` | `double` | YES | Default selling price per unit. |
| `item_purchase_unit_price`| `double` | YES | Default cost/purchase price per unit. |
| `item_stock_quantity` | `double` | YES | Current on-hand physical inventory balance. |
| `item_min_stock_quantity` | `double` | YES | Low-stock warning trigger point. |
| `item_stock_value` | `double` | YES | Inventory valuation ($Quantity \times Cost$). |
| `base_unit_id` | `INTEGER` | YES (FK) | Primary unit (e.g. PCS, KGS, BOX). |
| `secondary_unit_id` | `INTEGER` | YES (FK) | Alternate packaging unit. |
| `item_tax_id` | `INTEGER` | YES (FK) | Default tax slab from `kb_tax_code`. |
| `item_tax_type` | `INTEGER` | YES | 1 = Exclusive (Rate + Tax), 2 = Inclusive (Tax embedded). |
| `item_mrp` | `double` | YES | Maximum Retail Price. |
| `item_wholesale_price` | `double` | YES | Special rate for bulk B2B purchases. |
| `item_min_wholesale_qty` | `double` | YES | Minimum quantity required to trigger wholesale price. |
| `item_is_active` | `INTEGER` | YES | Soft-delete flag (1=Active, 0=Archived). |

---

### 2.4 `kb_names` (Parties: Customers & Suppliers)
Total Columns: 34 | Primary Key: `name_id`

| Column Name | Data Type | Nullable | Description / Business Rule |
|---|---|---|---|
| `name_id` | `INTEGER` | NO (PK) | Unique party ledger identifier. |
| `full_name` | `varchar(50)` | NO | Customer or Supplier commercial name. |
| `phone_number` | `varchar(11)` | YES | Primary contact mobile number. |
| `email` | `varchar(50)` | YES | Billing email address. |
| `amount` | `double` | YES | Current running ledger balance (+ve: Receivable, -ve: Payable). |
| `address` | `varchar(2000)`| YES | Principal place of business / Billing address. |
| `pincode` | `varchar(10)` | YES | Billing postal code. |
| `name_gstin_number` | `varchar(32)` | YES | 15-character GSTIN. |
| `name_state` | `varchar(32)` | YES | State for GST Place of Supply determination. |
| `name_shipping_address` | `varchar(2000)`| YES | Consignee shipping destination address. |
| `name_type` | `INTEGER` | YES | 1 = Customer, 2 = Supplier, 3 = Both. |
| `credit_limit` | `INTEGER` | YES | Maximum allowed unpaid credit exposure. |
| `credit_limit_enabled` | `INTEGER` | YES | 1 = Enforce credit ceiling checks on invoice save. |
| `name_is_active` | `INTEGER` | YES | Soft-delete flag (1=Active, 0=Archived). |

---

### 2.5 `kb_settings` (Application Configuration Registry)
Total Columns: 3 | Primary Key: `setting_id`

| Column Name | Data Type | Nullable | Description |
|---|---|---|---|
| `setting_id` | `INTEGER` | NO (PK) | Auto-incrementing row ID. |
| `setting_key` | `varchar(256)` | NO | Unique property key (e.g. `VYAPAR.GSTENABLED`). |
| `setting_value` | `varchar(1024)`| YES | String-serialized boolean, integer, or JSON value. |

---

## 3. Required Indexes & Optimization Rules

To guarantee sub-10ms response times on datasets exceeding 100,000 invoices:

```sql
-- Transaction queries by date range and type
CREATE INDEX IF NOT EXISTS idx_txn_date_type ON kb_transactions (txn_date, txn_type);
CREATE INDEX IF NOT EXISTS idx_txn_name ON kb_transactions (txn_name_id);
CREATE INDEX IF NOT EXISTS idx_txn_ref_num ON kb_transactions (txn_ref_number_char);

-- Line item joins
CREATE INDEX IF NOT EXISTS idx_lineitem_txn ON kb_lineitems (lineitem_txn_id);
CREATE INDEX IF NOT EXISTS idx_lineitem_item ON kb_lineitems (item_id);

-- Item barcode and code searches
CREATE INDEX IF NOT EXISTS idx_item_code ON kb_items (item_code);
CREATE INDEX IF NOT EXISTS idx_item_name ON kb_items (item_name);

-- Party search
CREATE INDEX IF NOT EXISTS idx_party_phone ON kb_names (phone_number);
CREATE INDEX IF NOT EXISTS idx_party_gstin ON kb_names (name_gstin_number);

-- Full-text search virtual table for instant universal search
CREATE VIRTUAL TABLE IF NOT EXISTS kb_fts_vtable USING fts4(name, phone, code);
```
