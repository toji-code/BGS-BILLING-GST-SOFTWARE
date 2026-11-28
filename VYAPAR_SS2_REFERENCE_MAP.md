# VYAPAR SS 2 REFERENCE SCREENSHOT AUDIT & 23-POINT SPECIFICATION MAP

## Overview
This document catalogs the 123 high-resolution ground-truth screenshots located at:
`X:\Reports\PROJECT RESOURCES\BGS BILLING SOFTWARE\ss 2\`
Captured between `2026-11-28 17:40:33` and `2026-11-29 00:08:30`.

It defines the exact mapping between the user's **23 handwritten / exact specifications** and our codebase implementation in `app/`.

---

## The 23 Exact Specifications & Codebase Target Matrix

| # | Exact Specification | Relevant `ss 2` Screenshots | Target Codebase Files in `app/` | Status |
|---|---|---|---|---|
| **1** | **Top Bar Shade:** Distinct elevated slate/blue-tinted header `#EFF4FB` / `#F1F5F9` with bottom border `#CBD5E1`. | `174033.png`, `174120.png` | `app/src/components/layout/TopHeader.tsx` | Ready for Implementation |
| **2** | **Top Bar Cleanup:** Remove WhatsApp Connect & Google Profile buttons. Keep `Ctrl+K` prominent. | `174033.png` | `app/src/components/layout/TopHeader.tsx` | Ready for Implementation |
| **3** | **Total Sales Graph:** Smooth SVG Spline Area Chart (cubic Bezier curve + soft gradient fill) with 6 period selectors: `This Week`, `This Month`, `Last Month`, `This Quarter`, `Half Year`, `This Year`. | `174033.png`, `174215.png` | `app/src/features/dashboard/DashboardView.tsx`, `SplineAreaChart.tsx` | Ready for Implementation |
| **4** | **Right-Side Vertical Stack:** Dedicated vertical column on right of Total Payable and Spline Chart: `Stock Value` → `Purchase` → `Cash in Hand` → `Low Stock Items` → `Total Bank Balance` → `Expense`. | `174033.png` | `app/src/features/dashboard/DashboardView.tsx` | Ready for Implementation |
| **5** | **Drill-Down Navigation & Most Used Reports:** Clickable pills (`Sale`, `Purchase`, `Day Book`, `Profit & Loss`, `Stock Summary` + `View All`). Every card/chart clickable to dedicated detail view. | `174033.png`, `174100.png` | `app/src/features/dashboard/DashboardView.tsx`, `app/src/store/ui.store.ts` | Ready for Implementation |
| **6** | **Add Widget Customizer:** Slide-over drawer with `Add Widget +` and remove `×` toggles (persisted in settings/localStorage). | `174150.png`, `174200.png` | `app/src/features/dashboard/DashboardView.tsx`, `WidgetCustomizer.tsx` | Ready for Implementation |
| **7** | **Global Typography Scale:** Default base font size 16px–17px across entire app. | All `ss 2` screenshots | `app/src/index.css`, `tailwind.config.js` | Ready for Implementation |
| **8** | **Permanent Card Borders:** Total Receivable permanent Green border (`border-2 border-emerald-500`, hover emerald-700/bg-emerald-50/40); Total Payable permanent Red border (`border-2 border-rose-500`, hover rose-700/bg-rose-50/40). | `174033.png` | `app/src/features/dashboard/DashboardView.tsx` | Ready for Implementation |
| **9** | **Settings Typography Controls:** In Settings → General: App Text Size (`Compact 95%`, `Comfortable Default 105%`, `Large 115%`, `Extra Large 125%`) and Sidebar Size (`Standard`, `Large Default`, `Extra Large`). | `182320.png` | `app/src/features/settings/SettingsView.tsx`, `app/src/store/ui.store.ts` | Ready for Implementation |
| **10** | **Left Sidebar Typography & Hover `+`:* Bold 15px–16px font; hover `+` on Parties opens Add Party modal immediately. | `174033.png`, `174441.png` | `app/src/components/layout/LeftSidebar.tsx` | Ready for Implementation |
| **11** | **Strict Foreign-Key Linking:** `txn_name_id` strictly links to `kb_names.name_id` and updates party balance. | Schema & DB | `app/electron/db/repositories/sales.repo.ts`, `purchase.repo.ts`, `payment.repo.ts` | Ready for Implementation |
| **12** | **Party Transaction History:** Display full chronological transaction history table below Party Details card in `PartiesView.tsx`. | `174441.png`, `174620.png` | `app/src/features/parties/PartiesView.tsx` | Ready for Implementation |
| **13** | **Items View Polish:** Vibrant Green `+ Add Item` button (`bg-emerald-600 hover:bg-emerald-700`); highlight search results with light-grey background (`bg-slate-100`). | `175400.png` | `app/src/features/items/ItemsView.tsx` | Ready for Implementation |
| **14** | **Sale Invoices List Header:** Add `Sort By` and `Filter By Date` (`This Week`, `This Month`, `This Quarter`, `This Year`, `Custom Date Range`). Add 3 functional icon buttons: Graph (toggle sales trend), XLS (export Excel), Print (print register). | `221115.png` | `app/src/features/sales/SalesListView.tsx` | Ready for Implementation |
| **15** | **Sidebar Dedicated Pages:** Remove horizontal sub-tabs from `SalesListView.tsx`; ensure each sub-type (`Sale Invoices`, `Estimate/Quotation`, `Proforma`, `Payment-In`, `Sale Order`, `Delivery Challan`, `Sale Return`) has its own working page. | `221115.png` - `231000.png` | `LeftSidebar.tsx`, `SalesListView.tsx`, `app/src/store/ui.store.ts` | Ready for Implementation |
| **16** | **Purchase Bills List & Vendor Dropdown:** Larger `+ Add Purchase` button; remove ITC column from list table; in Add Purchase, Vendor dropdown filters to Suppliers ONLY (`name_type IN (2, 3)`), pre-filling phone and address. | `231510.png`, `232500.png` | `PurchasesListView.tsx`, `PurchaseFormView.tsx` | Ready for Implementation |
| **17** | **Full-Screen Form & Inline Item Row:** Add Sale & Add Purchase open full-screen viewport overlay (`fixed inset-0 z-50 bg-white`). Remove "Search Catalog" button; blank item cell itself drops down inline searchable list. Selecting item populates row, auto-focuses `Qty`, and appends new blank row. Place `Save & Print`, `Save`, `Discard` below price summary section. | `223000.png`, `232500.png` | `SaleInvoiceFormView.tsx`, `PurchaseFormView.tsx` | Ready for Implementation |
| **18** | **Sidebar Parent Dropdown & Navigation:** Clicking parent items expands sub-items AND navigates to main page. | `174033.png` | `app/src/components/layout/LeftSidebar.tsx` | Ready for Implementation |
| **19** | **Sidebar Sub-Pages Parity:** All Sale & Purchase sub-items open working pages. | `174033.png`, `221115.png` | `app/src/components/layout/LeftSidebar.tsx`, `ui.store.ts` | Ready for Implementation |
| **20** | **All 9 Report Categories & Exact Sub-Reports:** Ensure all 9 categories and specific sub-reports exist in `ReportsView.tsx` and `reports.repo.ts`. | `175950.png` - `180009.png` | `app/src/features/reports/ReportsView.tsx`, `reports.repo.ts` | Ready for Implementation |
| **21** | **Sync, Share & Backup:** Gmail connection + OTP, multi-device database sharing & sync panel, Backup to Computer, Backup to Drive, Restore Backup. | `000500.png`, `000830.png` | `app/src/features/settings/SyncBackupView.tsx` | Ready for Implementation |
| **22** | **Utilities Page 12 Tools:** All 12 tools in `UtilitiesView.tsx` (Import Items, Accountant Access, Barcode Generator, Update Items Bulk, Import Tally, Import Parties, Export Tally, Export Items, Export Parties, Export My Data, Verify My Data, Close Financial Year). | `234811.png` - `235956.png` | `app/src/features/utilities/UtilitiesView.tsx` | Ready for Implementation |
| **23** | **My Company Edit Profile:** Clicking "My Company" opens Edit Company Profile modal (Business Name, Phone, GSTIN, Email, Address, State, Logo upload, Signature upload) saving directly to `kb_firms`. | `000003.png` | `app/src/components/layout/LeftSidebar.tsx`, `CompanyProfileModal.tsx`, `firms.repo.ts` | Ready for Implementation |

---

## Detailed Visual Breakdown of `ss 2`

### 1. Dashboard & Header (174033 - 174347)
- Header is elevated with subtle cool tint `#EFF4FB` / `#F1F5F9`, distinct border line `#CBD5E1`.
- Clean top-right: Quick Add `+ Add More` dropdown with 3 columns (Transactions, Master, Utilities), Notification Bell, Calculator icon, Settings cog. No WhatsApp button, no Google avatar.
- Two prominent hero cards side-by-side:
  - **Total Receivable**: Bold green outline (`border-2 border-emerald-500`), clean typography, chevron link to Receivables detail.
  - **Total Payable**: Bold crimson outline (`border-2 border-rose-500`), clean typography, chevron link to Payables detail.
- **Sales Analytics Chart**:
  - Positioned directly under Total Receivable.
  - Smooth SVG Spline Area curve (cubic Bezier) with subtle gradient fill (`rgba(59, 130, 246, 0.15)` fading to transparent).
  - 6 period filter pills: `This Week`, `This Month`, `Last Month`, `This Quarter`, `Half Year`, `This Year`.
  - Hover tooltips showing formatted date and exact rupee amount.
  - Click anywhere on chart opens dedicated Full-Screen Sales Analytics View.
- **Right-Side Vertical Stack Column**:
  - Sits directly to the right of Total Payable and the Spline Area Chart.
  - Contains vertical list of cards:
    1. Stock Value (Rupees, with link to Stock Summary)
    2. Purchase (Rupees, with link to Purchase Bills)
    3. Cash in Hand (Rupees, with link to Cash in Hand)
    4. Low Stock Items (Count, with link to Low Stock list)
    5. Total Bank Balance (Rupees, with link to Bank Accounts)
    6. Expense (Rupees, with link to Expenses list)
  - Bottom button: `+ Add Widget` opening drawer to toggle visible cards with remove `×` icons.
- **Most Used Reports Quick Bar**:
  - Horizontal pill strip below chart/stack: `Sale`, `Purchase`, `Day Book`, `Profit & Loss`, `Stock Summary` + `View All ->`.
- **Recent Transactions Table**:
  - Clean rows with Type badge, Party Name, Date, Amount, Status, and 3-dot action menu.

### 2. Parties View (174441 - 175329)
- Split view: Left list (search, filter Customer/Supplier, + Add Party button) and Right Details card.
- Below Party Details card: Full **Party Transactions History** table showing Date, Type, Txn Number, Payment Mode, Total Amount, Balance Due, and Actions (Print/Share/View).

### 3. Items View (175400 - 175940)
- Prominent vibrant green `+ Add Item` button (`bg-emerald-600 hover:bg-emerald-700 text-white font-semibold`).
- Filter tabs: All, Low Stock, Services.
- Search bar highlights matches in light grey background (`bg-slate-100`).

### 4. Sale Invoices List (221115 - 223000)
- Top controls: Sort By dropdown, Date Range filter (`This Week`, `This Month`, `This Quarter`, `This Year`, `Custom`).
- 3 utility action buttons:
  - **Graph icon**: Toggles sales volume mini-bar/trend at top of list.
  - **XLS icon**: Exports current filtered view to Excel (.xlsx).
  - **Print icon**: Prints sale register report.
- Removed horizontal tabs: Each sale sub-type (Estimate, Proforma, Payment-In, Sale Order, Delivery Challan, Sale Return) is reached via Left Sidebar.

### 5. Add Sale & Add Purchase Forms (223000 - 232500)
- **Full-Screen Viewport Overlay**:
  - `fixed inset-0 z-50 bg-white flex flex-col overflow-y-auto`
  - Top bar with document type title, invoice number, date picker, due date picker, state of supply, and close `×` button.
- **Inline Item Row**:
  - Table starts with a blank item row.
  - Clicking in "Item Name" input or typing shows inline floating autocomplete dropdown with item name, barcode, current stock, and sale/purchase price.
  - Selecting an item fills the row (HSN, Unit, Rate, Tax Slab, Amount), automatically shifts focus to `Qty` input, and immediately appends a new blank row at the bottom.
  - NO separate "Search Catalog" button required.
- **Footer Section**:
  - Left side: Notes, Terms & Conditions, Payment Mode (Cash, Bank Transfer, Cheque, UPI), Amount Received/Paid, Balance Due.
  - Right side: Subtotal, Discount (%), Tax summary breakdown (CGST, SGST, IGST), Round-off (+/-), and Grand Total.
  - Action button bar directly below: `Save & Print` (primary blue), `Save` (secondary blue/slate), `Discard` (outline/red).

### 6. Purchase Bills List & Vendor Selection (231510 - 233500)
- Big `+ Add Purchase` button in header.
- ITC column removed from table list for clean display.
- In `Add Purchase`: Vendor dropdown filters strictly to Suppliers (`name_type IN (2, 3)`). Pre-fills phone number and billing address. Includes Supplier Invoice # field.

### 7. Left Sidebar (174033)
- Base font 15px–16px medium/semibold.
- Hovering over `Parties` reveals a small `+` icon button; clicking `+` immediately opens `Add Party` modal.
- Clicking parent item (e.g. `Sale`) opens/closes dropdown AND navigates to the primary page (`Sale Invoices`).
- Every sub-item has a dedicated working route and view.
- Top section: Clicking "My Company" / Company Name opens `CompanyProfileModal` to edit Business Name, Phone, GSTIN, Address, Email, State, Logo, and Signature in `kb_firms`.

### 8. All 9 Report Categories (175950 - 180009)
1. **Transaction Reports**: Sale, Purchase, Day Book, All Transactions, Bill Wise Profit, Cash Flow.
2. **Party Reports**: Party Statement, Party-wise Outstanding, All Parties Ledger, Party-wise Item Rate.
3. **Item/Stock Reports**: Stock Summary, Low Stock Report, Item-wise Sales, Item-wise Profit/Loss, Batch/Serial Report.
4. **GST Reports**: GSTR-1, GSTR-2, GSTR-3B, HSN Summary, E-Way Bill JSON, E-Invoice JSON.
5. **Business Status / Financial Statements**: Profit & Loss, Balance Sheet, Trial Balance.
6. **Expense Reports**: Expense Category Summary, Expense Item Report.
7. **Loan & Asset Reports**: Loan Accounts Summary, Fixed Assets Depreciation.
8. **Tax Deduction Reports**: TDS Summary, TCS Summary.
9. **Audit & Verification Reports**: Recycle Bin, Audit Log / Activity Trail.

### 9. Utilities Suite (12 Tools) (234811 - 235956)
1. Import Items (Barcode, Excel, Vyapar Catalog)
2. Accountant Access
3. Barcode Label Generator
4. Bulk Update Items
5. Import Tally Data
6. Import Parties
7. Export to Tally (XML)
8. Export Items (Excel/CSV)
9. Export Parties (Excel/CSV)
10. Export My Data (Full Backup / JSON)
11. Verify My Data (Integrity Doctor)
12. Close Financial Year

### 10. Sync, Share & Backup (000500 - 000830)
- Gmail / Drive connection with OAuth / OTP verification simulation.
- Multi-device database sharing & sync panel.
- Backup to Computer (encrypted `.bgsbak`).
- Backup to Google Drive.
- Restore from Backup.
