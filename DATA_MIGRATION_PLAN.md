# Data Migration & Interoperability Plan

This document outlines the data extraction, transformation, and migration strategy required to seamlessly transition existing Vyapar users and business data into our newly developed desktop billing application.

---

## 1. Ground-Truth Data Architecture Discovery

During REA analysis, a critical architectural finding was confirmed:
> **The Vyapar backup and database file format (`.vyp`) is a standard, unencrypted SQLite 3 relational database.**

### 1.1 Technical Validation
- **Header Signature:** `53 51 4c 69 74 65 20 66 6f 72 6d 61 74 20 33 00` (`SQLite format 3\0`).
- **Encryption:** None. The SQLite database is directly readable via standard SQLite client libraries (`better-sqlite3`, Python `sqlite3`, etc.).
- **Location:** `C:\Users\DEUS\AppData\Roaming\Vyaparapp\BusinessNames\<PhoneOrID>.vyp`.

This means **100% automated, lossless migration** can be executed in seconds by reading the `.vyp` file directly, with zero reliance on complex screen scraping or error-prone OCR.

---

## 2. Migration Pipelines

```mermaid
flowchart TD
    subgraph SOURCEDATA["Source: Vyapar Desktop"]
        V1[".vyp SQLite Database File"]
        V2["Vyapar Auto-Backup .zip/.vyp"]
        V3["Excel / CSV Exports"]
        V4["Tally XML Backup Files"]
    end

    subgraph MIGRATIONENGINE["REA Ingestion & Validation Pipeline"]
        M1["Direct SQLite Stream Reader (Read-Only)"]
        M2["Schema Normalization & Entity Mapping"]
        M3["Integrity & Balance Reconciliation Engine"]
    end

    subgraph TARGETDATA["Target: New Desktop Application"]
        T1["Target SQLite 3 Engine"]
        T2["Historical Ledgers Preserved"]
        T3["Live Stock & Balances Restored"]
    end

    V1 --> M1
    V2 --> M1
    V3 --> M2
    V4 --> M2
    M1 --> M2
    M2 --> M3
    M3 --> T1
    T1 --> T2
    T1 --> T3
```

---

## 3. Entity-by-Entity Mapping Specification

| Source Table (`.vyp`) | Target Entity | Mapping Strategy & Data Cleansing Rules |
|---|---|---|
| `kb_firms` | `CompanyProfile` | Map Business Name, GSTIN, Phone, Address, State, Bank Details, and Custom Invoice Prefixes (`firm_invoice_prefix`). |
| `kb_names` | `PartyMaster` | Filter by `name_is_active = 1`. Separate into Customers and Suppliers based on `name_type`. Preserve historical closing balance in `amount`. Maintain credit limits. |
| `kb_items` | `ItemMaster` | Distinguish Goods vs. Services (`item_type`). Map base units, secondary units, conversion mappings (`kb_item_units_mapping`), sale/purchase prices, MRP, wholesale rates, and HSN/SAC codes. |
| `kb_transactions` | `TransactionHeader` | Maintain original `txn_id` and formatted invoice numbers (`txn_ref_number_char`). Map `txn_type` to modern Enum (Sale=1, Purchase=2, etc.). Preserve payment status and tax amounts. |
| `kb_lineitems` | `TransactionLineItem` | Re-link directly to parent `txn_id` and `item_id`. Preserve batch numbers, expiry dates, serial numbers, discounts, and tax breakdowns. |
| `kb_tax_code` | `TaxSlabs` | Map existing tax code rates (0% through 28%) and cess definitions. |
| `kb_bank_accounts` | `BankLedger` | Restore bank accounts, opening balances, account numbers, and IFSC codes. |
| `kb_settings` | `AppSettings` | Ingest key settings (Invoice themes, default thermal printer, barcode settings, tax inclusive flags) to maintain exact user preferences. |

---

## 4. Tally XML Interoperability Specification

Vyapar contains dedicated Tally export modules (`Utilities_TallyExportHelpers_js`). Our new application must support bi-directional Tally XML import and export:

### 4.1 Master Export XML Schema
```xml
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <LEDGER NAME="Customer ABC" ACTION="Create">
            <NAME>Customer ABC</NAME>
            <PARENT>Sundry Debtors</PARENT>
            <OPENINGBALANCE>-15000.00</OPENINGBALANCE>
            <GSTIN>29ABCDE1234F1Z5</GSTIN>
          </LEDGER>
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
```

### 4.2 Voucher Export XML Schema
- Export Sales Vouchers (`VOUCHERTYPENAME: Sales`), Purchase Vouchers, Payment Vouchers, and Journal Entries directly compatible with **TallyPrime** and **Tally.ERP 9**.

---

## 5. Excel / CSV Spreadsheet Interoperability

For users transitioning from spreadsheets or other accounting platforms (BUSY, Marg, QuickBooks, Zoho):

1. **Item Import Template:**
   - Columns: `Item Name*`, `Item Code/Barcode`, `Category`, `HSN/SAC Code`, `Unit*`, `Sale Price*`, `Tax Inclusive (Y/N)`, `Tax Slab*`, `Purchase Price`, `Opening Stock Qty`, `Opening Stock Value`, `Min Stock Alert`.
2. **Party Import Template:**
   - Columns: `Party Name*`, `Mobile Number*`, `Party Type (Customer/Supplier)*`, `GSTIN`, `State*`, `Billing Address`, `Shipping Address`, `Opening Balance (To Receive/To Pay)*`, `Credit Limit`.
3. **Data Cleaning & Sanity Filter:**
   - Automated trimming of whitespace, normalization of phone numbers to 10 digits, validation of 15-character alphanumeric GSTIN formats, and verification of HSN codes against statutory GST tables.

---

## 6. Zero-Data-Loss Verification & Reconciliation Protocol

Before completing any data migration from Vyapar, the automated verification engine executes 4 mandatory reconciliation audits:

1. **Financial Debtors/Creditors Balance Audit:**
   $$\sum \text{Imported Party Balances} == \sum \text{Source Vyapar } kb\_names.amount$$
2. **Stock Valuation & Quantity Audit:**
   $$\sum \text{Imported Item Stock} == \sum \text{Source Vyapar } kb\_items.item\_stock\_quantity$$
   $$\sum \text{Imported Inventory Value} == \sum \text{Source Vyapar } kb\_items.item\_stock\_value$$
3. **Transaction Register Audit:**
   $$\text{Count}(\text{Imported Invoices}) == \text{Count}(\text{Source Invoices})$$
   $$\sum \text{Gross Turnover} == \sum \text{Source Gross Turnover}$$
4. **Invoice Number Sequence Continuity:**
   Audits sequence numbers per prefix to ensure no gaps or duplicate invoice numbers are introduced.
