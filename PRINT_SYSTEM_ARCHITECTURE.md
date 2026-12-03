# PRINT_SYSTEM_ARCHITECTURE.md — Phase 17 Universal Print & Multi-Format Engine Blueprint

## 1. Executive Summary
This document defines the unified, ground-up **Print Architecture, Print Settings Suite, Native Electron Print & PDF Engine, Dynamic UPI Payment QR System, MRP "You Saved" Engine, and Multi-Format Templates** across the entire billing application (`app/`).

It combines Indian GST statutory compliance and industry benchmarks (**BGS Billing, TallyPrime, Enterprise ERP, Retail & Logistics**) with every feature visible in the reference screenshots:
- **Split-Pane Live Interactive Designer** inside Settings → Print (`CHANGE LAYOUT`, `CHANGE COLORS`, `Printer Setup & Margins`, `Custom Transaction Names`, `Item Table Columns`, `Totals & HSN Summary`, `You Saved (MRP Savings)`, `Previous Balance Reminder`, `Business UPI QR & Bank`, `Signatures & Footer`) updating the right-hand preview in real time.
- **Native Electron Print & PDF Engine** supporting Windows system printers (`getPrintersAsync()`), silent/direct printing, multi-copy labels (`ORIGINAL FOR RECIPIENT`, `DUPLICATE FOR TRANSPORTER`, `TRIPLICATE FOR SUPPLIER`), exact `A4`, `A5`, `Letter`, `58mm (2 Inch)`, `80mm (3 Inch)`, `104mm (4 Inch)` thermal paper widths, and native Chromium `printToPDF()`.
- **Unified App-Wide Print Modal & Templates** covering Invoices, POS Thermal Slips, Purchase Bills, Payment-In/Out Vouchers, Expenses, Party Statements, Item Stock Valuation Lists, Bank/Cash Registers, Accounting Statements, and Financial Reports.

---

## 2. Print Feature Matrix (Industry Benchmark + Screenshot Parity)

### A. Regular Printer (`A4`, `A5`, `Letter`) — 15 Distinct Themes
| Theme ID | Display Name | Visual Style & Target Industry |
|---|---|---|
| `bgs-standard` | **BGS Standard** | Classic dual-header Bill To / Invoice Details card, striped table, bottom-left Bank/QR + bottom-right Amount Summary |
| `tally` | **Classic GST Tally** | Crisp monochrome boxed grid, bold black rules, dense CA/auditor structure, right-aligned GST & HSN breakdown |
| `modern` | **Modern Executive** | Rounded cards, Navy/accent top banner, subtle tinted totals box, clean sans-serif hierarchy |
| `minimal` | **Minimalist Clean** | Borderless airy spacing, thin hairline dividers, generous whitespace for retail & services |
| `bold-strip` | **Bold Header Strip** | Full-bleed accent header strip with inverted white business title, bold badge document type, strong subtotal card |
| `compact-half` | **Compact A5 Half** | Tight padding & condensed typography tuned for A5 landscape/portrait half-page stationery |
| `double-border` | **Double-Border Classic** | Ornate traditional outer double-frame border, centered company masthead, classic Indian traditional layout |
| `mono-contrast` | **Monochrome Laser** | Pure 1-bit `#000000` ink-saver laser layout (`0` background fills) for fast dot-matrix & monochrome laser printers |
| `corporate-banner` | **Corporate Blue Banner** | Full-width banner header, 3 metadata pills (`Invoice #`, `Date`, `Due Date`), shaded Total badge |
| `ecommerce-retail` | **E-Commerce Retail Sheet** | Right-aligned brand logo, 3-column Customer/Billing/Supply grid, bottom stamp + UPI QR |
| `editorial-stripe` | **Vibrant Accent Editorial** | Bold accent divider stripe, right-aligned company GSTIN, saturated accent table header, inline payment log |
| `superstore-gst` | **Boxed Superstore GST** | Strict framed box layout with Dispatch From, full vertical grid, paid badge & embedded HSN matrix |
| `distributor-grid` | **FMCG Distributor Grid** | Framed top header with split meta, Rate/Per grid columns, full HSN/SAC summary & split Notes/Terms |
| `service-consultancy` | **Enterprise Consultancy** | Clean whitespace, hairline table rules, boxed Total highlight & left-aligned Receiver's Signature |
| `einvoice-logistics` | **E-Invoice & E-Way Pro** | IRN/Acknowledgement header with top-right IRN QR, E-Way Bill & Vehicle No. cells + full HSN table |

### B. Thermal Printer (`ESC/POS` 2" `58mm`, 3" `68/80mm`, 4" `88/104mm`) — 4 Themes
| Theme ID | Display Name | Layout Signature |
|---|---|---|
| `theme1` | **Theme 1 — Classic Cash Slip** | Centered header, dashed dividers, compact `Item / Qty / Price / Amt` lines, stacked total & change |
| `theme2` | **Theme 2 — Detailed MRP & Batch** | Sub-line item metadata (`HSN`, `MRP`, `Batch`, `Exp`, `Rate`), itemized `You Saved`, itemized GST/discount summary |
| `theme3` | **Theme 3 — Compact Express POS** | Single-line compressed format maximizing items per centimeter on `58mm` & `80mm` rolls |
| `theme4` | **Theme 4 — Framed GST Receipt** | Structured column grid with boxed Tax & HSN summary + framed UPI QR + Previous Balance summary |

### C. Global Printer, Copy & Accent Controls
- **Default Print Mode:** `Regular Printer` vs `Thermal Printer`
- **Paper Size & Orientation:**
  - Regular: `A4` (`210 × 297 mm`), `A5` (`148 × 210 mm`), `Letter` (`215.9 × 279.4 mm`); Orientation `Portrait` | `Landscape`
  - Thermal: `2inch` (`58 mm`), `3inch` (`80 mm` / `68 mm` printable), `4inch` (`104 mm` / `88 mm` printable), `custom` char-width
- **Page Margins (mm):** Top / Bottom / Left / Right (`0–25 mm`)
- **Text Scale & Row Spacing:** Regular Font Size (`Small` / `Medium` / `Large`), Minimum Empty Item Rows (`0–15`), `Expand item table to fill full page`
- **Multi-Copy Printing (`1` / `2` / `3` copies):**
  - Automatic copy badges: `ORIGINAL FOR RECIPIENT`, `DUPLICATE FOR TRANSPORTER`, `TRIPLICATE FOR SUPPLIER` (or custom copy label array)
- **Native Hardware Bridge:**
  - Default Regular Printer (`deviceName`) & Default Thermal Printer (`thermalDeviceName`) fetched from `window.api.listPrinters()`
  - `Direct Silent Print` toggle (skip system print dialog & bypass modal on Save & Print when enabled)
  - Thermal hardware options: `Use Bold Headers`, `Auto Cut Paper (ESC/POS)`, `Open Cash Drawer (RJ11)`, `Extra feed lines at bottom`
- **Color Palette (`CHANGE COLORS`):**
  - Curated swatches (Cobalt Navy, Slate Charcoal, Deep Forest, Crimson Ruby, Royal Indigo, Warm Amber, Monochrome Black) + custom hex picker + `Print in Black & White (Ink-Saver)` override toggle.

### D. Custom Transaction Print Titles
Configurable per voucher type:
- Sale Invoice (`TAX INVOICE`), POS Bill (`TAX INVOICE / POS RECEIPT`), Estimate (`ESTIMATE / QUOTATION`), Proforma (`PROFORMA INVOICE`), Sale Order (`SALE ORDER`), Delivery Challan (`DELIVERY CHALLAN`), Credit Note (`CREDIT NOTE`), Purchase Bill (`PURCHASE VOUCHER / BILL`), Purchase Order (`PURCHASE ORDER`), Debit Note (`DEBIT NOTE`), Payment-In (`PAYMENT RECEIPT`), Payment-Out (`PAYMENT VOUCHER`), Expense (`EXPENSE VOUCHER`).

---

## 3. Granular Content & Compliance Rules

### 1. Party Previous Balance Reminder (Strict Accounting Separation)
- **Rule:** A customer's previous pending receivable (`previousBalance`) or updated closing balance (`closingBalance = previousBalance + currentUnpaidBalance`) is NEVER added into the current invoice's `Grand Total`.
- When `showPreviousBalance` is enabled and `txn_name_id` is linked to a party, a clearly labeled separate box displays:
  - `Previous Balance`
  - `Current Bill Total`
  - `Net Closing Balance`

### 2. MRP & "You Saved" Discount Engine (Requirement #18)
- Line item MRP is read from `lineItem.mrp` (populated from Item Master when billed, or editable).
- **Per-line & Total Savings Formula:**
  - Effective unit/line MRP total = `mrp × (quantity + freeQuantity)` (when `mrp > 0`).
  - Effective paid/charged line total = `total_amount` (or `priceperunit × quantity` net of item discount).
  - If `effectiveMrp > chargedAmount`, `lineSaving = effectiveMrp - chargedAmount`.
  - Plus any bill-level flat discount (`txn_discount_amount`).
  - Displayed as a highlighted badge/row: **`You Saved: ₹X.XX`** when `showYouSaved` is enabled and `totalSavings > 0` (on both Regular Invoices and Thermal Receipts).

### 3. Business UPI ID Setup & Dynamic UPI Payment QR (Requirement #19)
- **Storage Hierarchy (Real Offline-First Data):**
  1. Primary active Bank Account (`bank_accounts.upi_id` where `upi_id` is non-empty / default business bank account).
  2. Explicit override/quick-setup key in `kb_settings`: `business_upi_id` and `business_upi_payee_name`.
  3. Dedicated **Business UPI ID** management inside **Cash & Bank** (`LeftSidebar.tsx` quick item + `CashBankView.tsx` header & modal) AND synced with **Print Settings**.
- **QR Code Generation (`qrcode` library via `app/src/utils/upi-qr.ts`):**
  - URI: `upi://pay?pa=<upiId>&pn=<payeeName>&am=<exactBalanceDue>&cu=INR&tn=<voucherNo>`
  - When `txn_balance_amount > 0` (unpaid or partial bill), `am` is locked to the exact pending balance (`txn_balance_amount`).
  - When fully paid (`txn_balance_amount <= 0`), QR is either hidden when `"Only show UPI QR when balance > 0"` is toggled on, or encodes generic payee `upi://pay?pa=...` without fixed amount.

### 4. Statutory GST Breakdown & HSN/SAC Summary Matrix
- Intra-State (`firmState === placeOfSupply`): `CGST + SGST` columns & summary.
- Inter-State (`firmState !== placeOfSupply`): `IGST` column & summary.
- Dedicated **HSN/SAC Summary Table** grouped by `hsn_sac_code` + `tax_rate`:
  - Columns: `HSN/SAC`, `Taxable Value`, `CGST % / Amt`, `SGST % / Amt` (or `IGST % / Amt`), `Cess`, `Total Tax`.
- **Indian Numbering System (`Amount in Words`)**: Uses `numberToWordsINR()` from `app/src/utils/gst-calculator.ts` (`Rupees ... Paise ... Only`).

---

## 4. Storage Schema (`kb_settings` + `usePrintStore`)
All settings are stored atomically in SQLite `kb_settings` (scoped per active company database!) via `window.api.getSettings()` / `window.api.setSetting(key, value)`.
- Structured JSON key: `print_config_v2` storing the full typed `PrintConfig` object.
- Backward-compatible flat keys synchronized automatically for legacy readers:
  - `print_default_mode` (`regular` | `thermal`)
  - `print_regular_theme`, `print_paper_size`, `print_accent_color`, `print_bw_mode`
  - `print_show_logo`, `print_show_address`, `print_show_gstin`, `print_show_bank_details`, `print_show_upi_qr`, `print_show_terms`, `print_show_you_saved`, `print_show_prev_balance`, `print_show_hsn_summary`
  - `thermal_theme`, `thermal_page_size`, `thermal_bold_styling`, `thermal_auto_cut`, `thermal_open_cash_drawer`, `thermal_print_upi_qr`
  - `print_logo_data_url`, `print_signature_data_url`, `business_upi_id`, `business_upi_payee_name`

---

## 5. Native Electron Print & PDF IPC Architecture
- Service: `app/electron/services/print.service.ts`
- IPC Handlers (`app/electron/ipc/print.ipc.ts`):
  1. `print:listPrinters` → Returns OS printer list via `webContents.getPrintersAsync()` + default printer flag.
  2. `print:html` → Offscreen `BrowserWindow` (`show: false`, `webPreferences: { sandbox: true }`), injects `@page` rules, handles `silent`, `deviceName`, `copies`, `landscape`, exact `pageSize` (`A4`, `A5`, `Letter`, or custom micron dimensions `{ width: mm * 1000, height: mm * 1000 }` for `58mm`/`80mm`/`104mm`), margins, waits for fonts & images (`data:` QR images), and executes `win.webContents.print(...)`.
  3. `print:exportPdf` → Offscreen `BrowserWindow` + `win.webContents.printToPDF(...)` supporting A4/A5/Letter/Thermal custom sizes in inches, landscape, `printBackground: true`. Opens `dialog.showSaveDialog` unless `outputPath` is provided directly, writes Buffer to disk, returns `{ success, filePath, byteLength }`.

---

## 6. App-Wide Universal Print Wiring Matrix
| Module / View | Print Capability Wired | Template Component |
|---|---|---|
| `SaleInvoiceFormView` | `Print`, `Save & Print` (Direct silent or Preview modal) | `UniversalPrintPreviewModal` → `RegularInvoiceTemplate` / `ThermalReceiptTemplate` |
| `PurchaseFormView` | `Print`, `Save & Print` (Purchase Bill / PO / Debit Note) | `UniversalPrintPreviewModal` → `RegularInvoiceTemplate` / `VoucherPrintTemplate` |
| `POSBillingView` | Instant `58mm`/`80mm` Thermal or A4 POS print + Silent auto-print | `UniversalPrintPreviewModal` → `ThermalReceiptTemplate` / `RegularInvoiceTemplate` |
| `SalesListView` & `POSSalesListView` | Row Action `Print` + Filtered Table `Print Register` | `UniversalPrintPreviewModal` + `ReportAndRegisterPrintTemplate` |
| `PurchasesListView` | Row Action `Print` + Filtered Table `Print Register` | `UniversalPrintPreviewModal` + `ReportAndRegisterPrintTemplate` |
| `PaymentInView` / `PaymentOutView` | Row `Print Receipt/Voucher` + `Print Register` | `UniversalPrintPreviewModal` → `VoucherPrintTemplate` / `ReportAndRegisterPrintTemplate` |
| `ExpensesView` | Row `Print Expense Voucher` + `Print Register` | `UniversalPrintPreviewModal` → `VoucherPrintTemplate` / `ReportAndRegisterPrintTemplate` |
| `PartiesView` | `Print Party Statement / Ledger` | `UniversalPrintPreviewModal` → `ReportAndRegisterPrintTemplate` |
| `ItemsView` | Barcode Label Print (`BarcodeLabelModal`) + `Print Stock Valuation List` | `UniversalPrintPreviewModal` → `ReportAndRegisterPrintTemplate` |
| `CashBankView` | Business UPI ID Manager + `Print Bank/Cash Statement` | `UniversalPrintPreviewModal` → `ReportAndRegisterPrintTemplate` |
| `AccountingView` | `Print Trial Balance / P&L / Balance Sheet / Day Book` | `UniversalPrintPreviewModal` → `ReportAndRegisterPrintTemplate` |
| `ReportsView` | `Print / Export PDF` for any active financial/GST report | `UniversalPrintPreviewModal` → `ReportAndRegisterPrintTemplate` |
