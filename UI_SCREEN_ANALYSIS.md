# UI Screen Analysis — Layouts, Forms & User Controls

This document details the interface architecture, screen layouts, form fields, and user interaction mechanics discovered in the reference application.

---

## 1. Global Application Shell

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ [Company Switcher ▼]   [🔍 Global Search: Parties, Items, Invoices]     [❓ Help] [⚙️ Settings] │
├───────────────┬────────────────────────────────────────────────────────────────────────┤
│ 📊 Dashboard  │ TOP ACTION BAR:                                                        │
│ 👥 Parties    │ [+ Add Sale (Alt+S)]   [+ Add Purchase (Alt+P)]   [+ Add More (Alt+M) ▼]│
│ 📦 Items      ├────────────────────────────────────────────────────────────────────────┤
│ 🛒 Sales ▼    │                                                                        │
│ 🛍️ Purchases ▼│                           PRIMARY VIEWPORT                             │
│ 🏦 Cash & Bank│                     (Ag-Grid Tables / Forms / Modals)                  │
│ 📑 Reports    │                                                                        │
│ ⚙️ Settings   │                                                                        │
├───────────────┴────────────────────────────────────────────────────────────────────────┤
│ 🔔 Backup Alert: Last backup 2026-11-22  |  Thermal Printer: Online  |  Offline Mode: Active │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 1.1 Structural Layout Components
- **Top Header Bar:**
  - Company Switcher (`company_list.json` selector) with active company name and business category tag.
  - Global Search Input (Searches across `kb_names`, `kb_items`, and `kb_transactions` with autocomplete suggestions).
  - Utility Icons: WhatsApp Cloud status, Help & Support, Notification bell, Settings drawer trigger.
- **Left Navigation Drawer (Collapsible):**
  - Section 1: Dashboard (`/dashboard`)
  - Section 2: Parties (`/parties`, filterable by Customers, Suppliers)
  - Section 3: Items (`/items`, filterable by Products, Services, Categories)
  - Section 4: Sales Submenu (`/sale-invoices`, `/pos-billing`, `/estimates`, `/sale-orders`, `/delivery-challans`, `/sale-returns`)
  - Section 5: Purchases Submenu (`/purchase-bills`, `/purchase-orders`, `/purchase-returns`)
  - Section 6: Cash & Bank (`/bank-accounts`, `/cash-in-hand`, `/cheques`, `/loan-accounts`)
  - Section 7: Reports (`/reports`, categorized into Financial, Tax, Stock, and Party)
  - Section 8: Settings & Tools (`/settings`, `/sync`, `/backup-restore`)

---

## 2. Sale Invoice Form (`sale-invoice_index_tsx`)

The Sale Invoice creation interface is the centerpiece of the application, structured into three distinct zones: Header, Line Items Grid, and Summary/Footer.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ SALE INVOICE                                                            Invoice #: [INV-001]   │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ [Customer Name: "John Doe" ▼]  [Phone: 9876543210]  [Billing Address: 123 Main St... ▼]│
│ [Invoice Date: 22-11-2026]     [Payment Term: 30 Days] [Due Date: 22-12-2026]          │
│ [State of Supply: 29-Karnataka] [Place of Supply: Intra-State] [Reverse Charge: [ ] ] │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ ITEM DETAILS TABLE:                                                                    │
│ # | Item Name / Barcode  | Qty | Unit | Price/Unit | Disc % | Tax % | Cess % | Amount   │
│ 1 | Ultra Monitor 27"    |  2  | PCS  |  15,000.00 |  5.0%  | 18.0% |   --   | 33,630.00│
│   | [Batch: B-101 | Exp: 12/2027 | Serial: SN849204812, SN849204813]                  │
│ 2 | [+ Add Item Row / Scan Barcode (F2)]                                               │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ PAYMENT & SUMMARY:                                                                     │
│ Payment Mode: [Cash / UPI / Bank]  │ Subtotal:                           ₹ 28,500.00  │
│ Received Amount: [ ₹ 10,000.00 ]   │ Total Tax (CGST 9% + SGST 9%):      ₹  5,130.00  │
│ Balance Due:     [ ₹ 23,630.00 ]   │ Additional Charges (Shipping):      ₹    500.00  │
│ Description / Notes:               │ Round Off:                          ₹     -0.00  │
│ [ "Goods once sold cannot be... "] │ Total Amount:                       ₹ 34,130.00  │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ [Print Settings] [Save & New (Ctrl+S)] [Save & Print (Ctrl+P)] [Share WhatsApp (Alt+W)]│
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Form Field Hierarchy & Validation
1. **Customer Information:**
   - `Customer Name`: Auto-complete select dropdown linked to `kb_names`. Supports on-the-fly party creation via modal.
   - `Phone Number`: Auto-populates from party master; editable for one-time retail cash customers.
   - `Billing & Shipping Address`: Toggles independent consignee shipping address if enabled in settings (`VYAPAR.PARTYSHIPPINGADDRESSENABLED`).
   - `State of Supply`: Required for GST tax determination (Intra-state vs Inter-state).
2. **Transaction Metadata:**
   - `Invoice Prefix & Number`: Auto-incrementing identifier based on `kb_prefix`.
   - `Invoice Date`: Defaults to current system date; allows historical entry with backdated permission.
   - `Payment Terms & Due Date`: Dropdown supporting "Net 15", "Net 30", "Net 60", or custom days.
3. **Line Items Grid (Ag-Grid):**
   - `Item Autocomplete`: Fast typeahead searching name, item code, or scanning barcode.
   - `Quantity & Unit`: Numeric input supporting decimal fractions based on unit type.
   - `Price per Unit`: Defaults to `item_sale_unit_price` or party-specific locked rate.
   - `Discount Column`: Toggleable between Percentage (%) or Absolute Amount (₹).
   - `Tax Slab Dropdown`: Sourced from `kb_tax_code` (0% to 28%).
   - `Batch & Serial Modal`: Pops up if the item has batch or serial tracking enabled.
4. **Totals & Financial Footer:**
   - `Additional Charges (AC1, AC2, AC3)`: Sourced from `kb_extra_charges` (e.g. Freight, Insurance, Packaging). Each extra charge supports its own SAC code and GST rate.
   - `Auto Round-Off`: Automatically calculates fractional difference to the nearest integer rupee.
   - `Payment Split`: Allows instant allocation of received cash/online amount and calculates unpaid balance.

---

## 3. High-Speed POS Billing Screen (`POSBilling`)

Designed for retail supermarkets, pharmacies, and fast-paced retail checkout counters:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ POS TERMINAL #1  [User: Cashier 01]                               [ 22-11-2026 21:05 ] │
├──────────────────────────────────────────────────────┬─────────────────────────────────┤
│ [📷 Scan Barcode / Enter Item Code (Ctrl+B)        ] │ CART TOTAL:                     │
├──────────────────────────────────────────────────────┤                                 │
│ ITEM LIST (Cart):                                    │ ITEMS: 4     QTY: 7             │
│ • Amul Butter 500g        x 2   @ ₹275.00  = ₹550.00 │                                 │
│ • Basmati Rice 5kg        x 1   @ ₹620.00  = ₹620.00 │ SUBTOTAL:             ₹1,820.00 │
│ • Tata Tea Gold 1kg       x 2   @ ₹450.00  = ₹900.00 │ GST (Included):         ₹110.00 │
│ • Parle-G Biscuit 250g    x 2   @ ₹ 30.00  = ₹ 60.00 │ DISCOUNT:             ₹ -50.00  │
├──────────────────────────────────────────────────────┤ ROUND OFF:            ₹   0.00  │
│ KEYBOARD SHORTCUTS:                                  ├─────────────────────────────────┤
│ [F1: Customer] [F2: Qty] [F3: Disc] [F4: Price]     │ NET PAYABLE:          ₹1,770.00 │
│ [F8: Hold Bill] [F9: Recall Bill] [F12: Tender Cash] ├─────────────────────────────────┤
│ [Space: Quick Print & Complete]                      │ TENDERED CASH:       [ ₹2,000 ] │
│                                                      │ CHANGE DUE:            ₹ 230.00 │
└──────────────────────────────────────────────────────┴─────────────────────────────────┘
```

### 3.1 POS Key Capabilities
- **Zero-Mouse Checkout:** 100% operable via keyboard shortcuts and barcode scanner.
- **Continuous Scanner Buffer:** Keeps input focus locked onto the barcode input field after every row addition.
- **Bill Hold / Recall (`F8 / F9`):** Temporarily parks an unfinished cart to serve another customer in line.
- **Direct Thermal Receipt Dispatch:** Directly writes raw ESC/POS commands to thermal printers (2-inch or 3-inch roll) via `@thesusheer/electron-printer` without opening the Windows print dialog.

---

## 4. Item Master Management (`Items_jsx`)

### 4.1 Item List View
- Header metrics: Total Inventory Value, Low Stock Alert Count, Total Item Categories.
- Ag-Grid tabular list with column sorting, category tree filters, and search.
- Actions per row: Edit Item, Stock Adjustment, View Stock Ledger, Print Barcode Label, Delete/Deactivate.

### 4.2 Add / Edit Item Modal
The modal organizes product details across 4 tabs:
1. **Basic Details Tab:**
   - `Item Type`: Physical Product vs. Service.
   - `Item Name`: Mandatory unique product label.
   - `Item Code / Barcode`: Alphanumeric identifier or UPC/EAN barcode.
   - `Category`: Dropdown linked to `kb_item_categories`.
   - `Base Unit & Secondary Unit`: Dropdown linked to `kb_item_units` with conversion ratio.
2. **Pricing & Taxes Tab:**
   - `Sale Price`: Base selling rate.
   - `Tax Type`: Inclusive vs. Exclusive toggle.
   - `Purchase Price`: Cost price for margin calculations.
   - `Tax Rate`: Sourced from `kb_tax_code`.
   - `HSN/SAC Code`: 4, 6, or 8-digit GST commodity code.
   - `MRP & Wholesale Price`: Wholesale rate with minimum wholesale quantity trigger.
3. **Stock & Inventory Tab:**
   - `Opening Stock Quantity & Rate`: Initial stock on hand.
   - `Minimum Stock Alert Level`: Threshold for low stock warning badges.
   - `Item Location`: Warehouse rack or bin identifier.
4. **Batch & Advanced Tracking Tab:**
   - Toggles for Batch Tracking, Expiry Date alerts, and Serial/IMEI tracking.

---

## 5. Party (Customer / Supplier) Management (`PartyUtility_js`)

### 5.1 Party Master List View
- Left Sidebar: List of parties sorted alphabetically with search input and balance pills (Red: You'll Receive, Green: You'll Pay).
- Right Details Pane:
  - Top Card: Total Outstanding Balance, Credit Limit status bar, Action buttons (Receive Payment, Pay Supplier, Send Reminder).
  - Tabs:
    - **Transactions Ledger:** Chronological record of all invoices, returns, and payment vouchers.
    - **Profile Details:** Addresses, GSTIN, phone, email, contact person.
    - **Item Wise Rates:** History of custom negotiated selling rates locked for this party.

### 5.2 Add / Edit Party Modal
- `Party Name` & `Mobile Number`: Primary identification fields.
- `GST Type`: Registered Regular, Registered Composition, Unregistered Consumer, Overseas.
- `GSTIN`: 15-character statutory format with automated state validation.
- `State & PIN Code`: Sourced from postal directory.
- `Billing Address & Shipping Address`: Multi-line textareas with distinct PIN codes.
- `Credit Limit & Credit Period`: Financial risk management limits.

---

## 6. Reports Interface (`ViewReportsComponent`)

### 6.1 Report Viewer Architecture
- **Sidebar Tree:** Hierarchical navigation categorizing all 51 business reports:
  - Transaction Reports (Sale, Purchase, Expense, Day Book).
  - Accounting Reports (Profit & Loss, Balance Sheet, Trial Balance, Cash Flow).
  - GST Reports (GSTR-1, GSTR-2, GSTR-3B, GSTR-9, HSN Summary).
  - Stock Reports (Stock Summary, Batch Report, Low Stock, Serial Report).
  - Party Reports (Party Statement, Aging Analysis, Bill-wise Profit).
- **Control Bar:**
  - Date Range Preset Selector: Today, Yesterday, This Week, This Month, This Quarter, This FY, Custom Range.
  - Column Filter / Chooser: Show/hide table columns dynamically.
  - Export Toolbar: `Export to Excel (.xlsx)`, `Export to PDF`, `Print Report`.
