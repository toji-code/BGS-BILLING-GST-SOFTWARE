# Vyapar Desktop Billing Software - Complete UI & Feature Map
*Comprehensive Visual & Functional Analysis of Reference Screenshots (`X:\Reports\PROJECT RESOURCES\BGS BILLING SOFTWARE`)*

---

## 1. Executive Summary & Design System Analysis

The reference application is **Vyapar Desktop Billing Software (Windows)**. Across all 53 inspected visual screenshots, Vyapar employs a distinctive, high-productivity enterprise desktop design system optimized for Indian SMEs, retail counters, wholesalers, and accountants.

### 1.1 Color Palette & Visual Identity
- **Canvas / App Background:** Off-white / light slate (`#F0F4F7` to `#F4F6F9`).
- **Surface / Card Background:** Crisp pure white (`#FFFFFF`) with subtle border lines (`#E2E8F0` / `#CBD5E1`) and soft dropshadows (`rgba(0, 0, 0, 0.04)`).
- **Navigation Sidebar:** Deep midnight indigo/slate (`#121829` / `#1E1B4B` / `#16192E`). Active items are highlighted in vibrant red pill (`#ED1C24` / `#DC2626`) or clean contrast white text with deep blue indicator (`#2563EB`).
- **Primary Action Accents:**
  - `+ Add Sale` / Primary Action: Vibrant Red (`#EF4444` / `#DC2626` / `#ED1C24`).
  - `+ Add Purchase` / Secondary Action: Vibrant Blue (`#2563EB` / `#1D4ED8`).
  - `Save & Print Bill` (POS): Mint Green (`#86EFAC` / `#10B981` / `#059669`).
  - `Financial Balance Tags:` Positive/Receivable in Emerald Green (`#16A34A`), Negative/Payable in Coral/Crimson (`#DC2626`), Neutral in Slate (`#64748B`).
- **Typography:** Modern clean sans-serif (`Inter`, `Segoe UI`, `Roboto`), crisp tabular numbers for currency formatting (`font-variant-numeric: tabular-nums`).

---

## 2. Global Navigation Architecture

### 2.1 Left Sidebar Structure
The left sidebar is permanently docked with a collapsible chevron toggle (`<`), structured as follows:

1. **Top Quick Search Bar:**
   - Input: `Open Anything (Ctrl+F)` or Universal Search (`Ctrl+K`).
2. **Main Navigation Groups:**
   - **Home** (Dashboard with KPIs, Sales Area Graph, WhatsApp & Google Profile quick widgets, Most Used Reports).
   - **Parties** (Expandable: `Party Details`, `WhatsApp Connect [NEW]`).
   - **Items** (with hover `+` quick-add icon; sub-tabs: `Products`, `Services`, `Category`, `Units`).
   - **Sale** (Expandable with `+` quick create buttons):
     - `Sale Invoices [+]`
     - `Estimate / Quotation [+]`
     - `Proforma Invoice [+]`
     - `Payment-In [+]`
     - `Sale Order [+]`
     - `Delivery Challan [+]`
     - `Sale Return / Credit Note [+]`
     - `Vyapar POS` (Rapid counter billing mode)
   - **Purchase & Expense** (Expandable with `+` quick create buttons):
     - `Purchase Bills [+]`
     - `Payment-Out [+]`
     - `Expenses [+]`
     - `Purchase Order [+]`
     - `Purchase Return / Dr. Note [+]`
   - **Grow Your Business** (Expandable marketing suite):
     - `Google Profile Manager`
     - `Marketing Tools`
     - `WhatsApp Marketing`
     - `Online Store`
     - `Smart Ads`
   - **Cash & Bank** (Expandable treasury):
     - `Bank Accounts [+]`
     - `Cash In Hand [+]`
     - `Cheques`
     - `Loan Accounts [+]`
   - **Reports** (Internal two-level categorized tree: Transactions, Party, GST, Item/Stock, Taxes, Expenses, Orders, Loans).
   - **Sync, Share & Backup** (Expandable):
     - `Sync & Share` (Multi-user role access)
     - `Auto Backup`
     - `Backup To Computer`
     - `Backup To Drive`
     - `Restore Backup`
   - **Utilities** (Expandable business tools):
     - `Import Items` (Barcode, Excel, Library)
     - `Set Up My Business`
     - `Accountant Access`
     - `Barcode Generator`
     - `Update Items In Bulk`
     - `Import From Tally`
     - `Import Parties`
     - `Track Your Salesmen`
     - `Exports To Tally`
     - `Export Items`
     - `Verify My Data`
     - `Close Financial Year`
   - **Settings** (Modal / overlay suite with 10 categorized sections).
   - **Plans & Pricing**
3. **Bottom Sidebar Footer:**
   - Free Trial / License Status Pill: `1 days Free Trial left`, `Get Vyapar Premium ->`.
   - Active Company Switcher: `[M] My Company >` with Change Company / Rename Company popup.

### 2.2 Top Header Bar
- **Left:** Top application menu (`Company`, `Help`, `Versions`, `Shortcuts`, `Refresh`).
- **Center:** Active Company Name indicator (`• Enter Business Name` / `• My Company`).
- **Support Toll-Free:** `Customer Support: 📞 +91-9333911911 +917795687633 | (•) Get Instant Online Support`.
- **Right Action Buttons:**
  - `+ Add Sale` (Red rounded button).
  - `+ Add Purchase` (Blue rounded button with dropdown chevron).
  - `+` (More quick transactions dropdown: Estimate, Payment-In, Expense, Delivery Challan, etc.).
  - Window Controls: Minimize, Maximize/Restore, Close.

---

## 3. Detailed Screenshot-by-Screenshot Audit (53 Files)

| # | File Name | Screen / Feature | Layout & UI Elements | Key Gaps & Parity Actions |
|---|---|---|---|---|
| **01** | `Screenshot 2026-11-27 211243.png` | First Sale Onboarding | Welcome split view: Left action card ("Make your 1st Sale Bill"), Right live Tax Invoice preview. | Add live invoice preview during initial setup/empty state. |
| **02** | `Screenshot 2026-11-27 211303.png` | Edit Business Profile | Logo upload circle, Business Details (Name, Phone, Email), More Details (GSTIN, State, PAN), Address, Signature. | Ensure business profile modal includes signature canvas/upload and bank details. |
| **03** | `Screenshot 2026-11-27 211334.png` | Company Switcher Dropdown | Top-left "Company" menu: "Change Company", "Rename Company Name". | Support quick company switching & multi-firm management. |
| **04** | `Screenshot 2026-11-27 211351.png` | Open Anything (Ctrl+F) | Centered search modal with icon, search bar, list of suggested screens and quick navigation. | Wire `Ctrl+F` and `Ctrl+K` to universal search dialog. |
| **05** | `Screenshot 2026-11-27 211522.png` | Home Dashboard | KPIs: Total Receivable, Total Payable; Sales Area Chart; WhatsApp Marketing & Google Profile cards; Most Used Reports. | Polish Dashboard with high-contrast light theme KPI cards & sales chart. |
| **06** | `Screenshot 2026-11-27 211613.png` | Parties View (Master Split Pane) | Left: Party search, list of parties with balances (Green = Receivable, Red = Payable). Right: Party details, phone, WhatsApp/SMS reminder icons, transaction ledger table. | Master two-column split layout for Parties view. |
| **07** | `Screenshot 2026-11-27 211651.png` | Add Item Modal (Pricing Tab) | Product vs Service toggle, Item Name*, HSN search, Category, Item Code/Barcode, Unit, Item Image, Sale Price (with/without tax), Discount, Purchase Price, Tax Rate (GST %). | Complete Add Item modal tabs: Pricing, Stock, Images. |
| **08** | `Screenshot 2026-11-27 211657.png` | Add Item Modal (Stock Tab) | Opening Quantity, At Price, As of Date, Min Stock Alert (Low Stock), Item Location / Godown. | Add low stock alert threshold and opening stock fields. |
| **09** | `Screenshot 2026-11-27 211704.png` | Items View (Master Split Pane) | Top Sub-tabs (`PRODUCTS`, `SERVICES`, `CATEGORY`, `UNITS`). Left: Items list with stock badges. Right: Item details, prices, stock value, `Adjust Item` button, transaction history table. | Implement top sub-tabs (Products, Services, Category, Units) and right details pane. |
| **10** | `Screenshot 2026-11-27 211715.png` | Sale Invoices List View | Period filter ("This Month", date picker), All Firms dropdown. KPI cards: Total Sales Amount with % vs last month, Received, Balance. Transactions table with Excel/Print. | Display Received / Balance KPI summary above sales table. |
| **11** | `Screenshot 2026-11-27 211801.png` | Vyapar POS Billing Window | POS Mode: Top search bar, items table (Item Code, Name, Qty, Unit, Price, Discount, Tax, Total). Bottom F-keys (`[F2]` Qty, `[F3]` Disc, `[F4]` Del, `[F6]` Unit, `[F8]` Charges, `[F9]` Bill Disc, `[F10]` Loyalty, `[F12]` Remarks). Right: Customer F11, Total breakup, Pay mode, Tendered/Change, mint green `Save & Print Bill [Ctrl+P]`. | Dedicated high-speed POS terminal layout with full keyboard shortcuts. |
| **12** | `Screenshot 2026-11-27 212059.png` | Purchase Bills List View | Period filter, KPI cards: `Paid` (green) + `Unpaid` (blue) = `Total` (gold). Table: Date, Invoice No, Party, Payment Type, Amount, Balance Due, Print/Share. | Purchase list summary cards matching Paid + Unpaid = Total. |
| **13** | `Screenshot 2026-11-27 212157.png` | WhatsApp Marketing Suite | Categories: Greetings, Trending, Business, Offers. Sub-filters: Good Morning, Suvichar, Motivation. Grid of marketing posters with `View ->` overlay. | Include Grow Your Business / WhatsApp promotional graphics tool. |
| **14** | `Screenshot 2026-11-27 212248.png` | Share & Download Poster Modal | Left: Logo upload, Business Name, Contact Person, Phone, Additional Text, WhatsApp text. Right: Live composite marketing card preview. Actions: Download Image, Share On WhatsApp. | Dynamic canvas marketing banner generator. |
| **15** | `Screenshot 2026-11-27 212306.png` | My Online Store (Intro) | Hero banner: "Ab India Karega business online", 3 value props, `+ Create Online Store` button. | Online store catalog creation screen. |
| **16** | `Screenshot 2026-11-27 212447.png` | My Online Store (Configured) | Store URL, Force Sync, Preview, Edit Store Info. Analytics: Order Value Received, Open Orders, Store Views, Total Orders. Quick actions: Manage Items, Manage Orders, Store Reports. | Store dashboard with web catalog sync status. |
| **17** | `Screenshot 2026-11-27 212509.png` | Sale Orders (Online Orders Tab) | Sub-tabs: `SALE ORDERS` \| `ONLINE ORDERS`. Empty state with "No Online Orders", `Share Store` button. | Support Sale Orders with sub-tab for Online/Web orders. |
| **18** | `Screenshot 2026-11-27 212537.png` | Bank Accounts (Empty State) | Illustration, 3 value cards: "Print Bank Details on Invoices", "Unlimited Payment Types", "Print UPI QR Code on Invoices". Button: `+ Add Bank Account`. | Polish Bank Accounts landing page with setup value props. |
| **19** | `Screenshot 2026-11-27 212550.png` | Add Bank Account (Form Top) | Account Display Name*, Opening Balance, As of Date, `+ Add more fields` link (Account Number, IFSC, Bank/Branch, UPI ID), Checkboxes for UPI QR on Invoice, Print Bank Details, Accept Online. | Bank account creation form with invoice print toggles. |
| **20** | `Screenshot 2026-11-27 212559.png` | Add Bank Account (Payment Gateways) | Integrations cards at bottom: PhonePe SQR, Card Machine (EDC), Razorpay Payment Gateway. Cancel & Save Details buttons. | Payment gateway & EDC machine integration options. |
| **21** | `Screenshot 2026-11-27 212625.png` | Reports Master View (Navigation Tree) | Left tree menu for all 35+ financial and GST reports. Right: report details pane. | Unified Reports view with internal left sub-navigation sidebar. |
| **22** | `Screenshot 2026-11-27 212639.png` | Reports Menu (Lower Section) | Expense reports, Sale Order reports, Loan accounts, Taxes (GST, Rate, 27EQ, TCS, TDS). | Full categorical tree coverage for all statutory & managerial reports. |
| **23** | `Screenshot 2026-11-27 212654.png` | Reports Menu (Stock Section) | Stock summary, Item Report by Party, Item Wise P&L, Low Stock Summary, Stock Detail, Item Detail. | Comprehensive inventory reporting section. |
| **24** | `Screenshot 2026-11-27 212719.png` | Profit And Loss Report | View toggle: `Vyapar` vs `Accounting`. Hierarchical income and expenses tree: Cost of Goods Sold, Purchases, Opening/Closing stock, Net Profit. | Accounting P&L view with expanding account groups. |
| **25** | `Screenshot 2026-11-27 212731.png` | Sale Invoices Report Table | Filter by This Month, Date range, All Firms. KPI: Total Sales Amount with growth badge. Transactions table with search and action icons. | Sale report with granular date & firm filtering. |
| **26** | `Screenshot 2026-11-27 212744.png` | Purchase Bills Report Table | Paid + Unpaid = Total summary cards, granular purchase transactions list with Excel/Print export. | Purchase transactions report with balance tracking. |
| **27** | `Screenshot 2026-11-27 212757.png` | Day Book Report | Date picker, All Firms, Excel/Print. Table: Ref No, Type (Sale, POS, Purchase), Total, Money In, Money Out. Bottom totals: Total Money-In, Money-Out, Net Cash Movement. | Daily cash/bank inflow and outflow journal (Day Book). |
| **28** | `Screenshot 2026-11-27 212814.png` | Balance Sheet Report | Date range, Horizontal vs Vertical view switch! Left: Equities & Liabilities (Capital, Reserves, Net Profit, Creditors). Right: Assets (Debtors, Duties, Bank, Cash, Stock). Double-entry balance equilibrium! | Horizontal T-format Balance Sheet with strict equilibrium. |
| **29** | `Screenshot 2026-11-27 212853.png` | Party Wise Profit & Loss | Table: Party Name, Phone, Total Sale Amount, Profit (+) / Loss (-). Bottom Totals. | Customer/Party profitability reporting. |
| **30** | `Screenshot 2026-11-27 212900.png` | All Parties Summary Report | Multi-select checkboxes, Party Name, Email, Phone, Receivable Balance (Green), Payable Balance (Red), Credit Limit. Bottom summary totals. | Master party directory report with credit limits and net balances. |
| **31** | `Screenshot 2026-11-27 212921.png` | GSTR-1 Statutory Report | Toggles: Remove e-invoice, non-tax as exempt. JSON/Excel export. Error badges: Business [3], Item [2], Party [OK], Invoice [OK]. Summary Table: B2B, B2C Large, B2C Small, CDNR, CDNUR, Export, Advances. | GSTR-1 filing tables with auto-error detection pills. |
| **32** | `Screenshot 2026-11-27 212936.png` | GSTR-2 Purchase Tax Report | From/To month picker, Excel/Print, GSTIN/UIN, Party Name, Bill Details (No, Date, Value), Tax Rate, Cess. | Inward supply reconciliation report for ITC claim. |
| **33** | `Screenshot 2026-11-27 212943.png` | GSTR-3B Summary Report | Table 1: Outward & reverse charge supplies. Table 2: Inter-state supplies to unregistered. Table 3: Eligible ITC breakdown. | Official 3-table GSTR-3B return summary. |
| **34** | `Screenshot 2026-11-27 213005.png` | Item Wise Profit And Loss | Date range, `[ ] Items Having Sale`, Columns: Item Name, Sale, Cr Note, Purchase, Dr Note, Opening Stock, Closing Stock, Tax, Mfg Cost, Net Profit. | Item-level gross and net margin analysis. |
| **35** | `Screenshot 2026-11-27 213027.png` | GST Tax Report | Party Name, Sale Tax (Output GST), Purchase/Expense Tax (Input GST). Bottom: Total Tax In vs Total Tax Out. | High-level GST liability vs input credit reconciliation. |
| **36** | `Screenshot 2026-11-27 213035.png` | GST Rate Report | Breakdown by Tax Slab (SGST@2.5%, CGST@2.5%, etc.): Taxable Sale Amount, Tax In, Taxable Purchase Amount, Tax Out. | Slab-wise statutory tax distribution report. |
| **37** | `Screenshot 2026-11-27 213053.png` | Expenses Report (Empty State) | Illustration with wallet & rupee symbol: "Add your 1st Expense - Record your business expenses & know your real profits." Button: `+ Add Expenses`. | Clean empty state for direct/indirect expense logging. |
| **38** | `Screenshot 2026-11-27 213108.png` | Sync & Share (Staff Access) | Illustration: "Give Access To Your Staff - Share your company with your staff in a secure manner by assigning roles." Button: `Enable Sync`. | Staff role permission landing page. |
| **39** | `Screenshot 2026-11-27 213123.png` | Settings -> GENERAL | 3-column layout: Application settings (Passcode, Currency, Decimals, Negative Stock block), Multi-Firm switcher, Backup & Audit Trail, View Zoom/Scale slider. | Build authentic 3-column General Settings with screen scaling & toggles. |
| **40** | `Screenshot 2026-11-27 213146.png` | Settings -> TRANSACTION | 3-column layout: Header fields, Items Table options (inclusive tax, purchase price), More features (E-way, passcode edit, repeat), Prefixes per voucher type, Round off, Billing type (Lite vs Full). | Build Transaction Settings with live prefix mapping and round-off rules. |
| **41** | `Screenshot 2026-11-27 213156.png` | Settings -> PRINT (Regular A4) | Left: Template selectors (Tally, Landscape, GST Theme 1), Company info header toggles. Right: **LIVE INTERACTIVE TAX INVOICE PREVIEW PANE!** | Implement Live Invoice Preview Pane reflecting print toggles in real-time. |
| **42** | `Screenshot 2026-11-27 213206.png` | Settings -> PRINT (Thermal Receipt) | Left: Thermal theme picker, Page Size (`2 Inch 58mm`, `3 Inch 68mm`, `4 Inch`), Printing type (Text/Graphic), Auto-cut, Cash drawer. Right: **LIVE THERMAL RECEIPT PREVIEW!** | Implement Live Thermal Slip Preview pane with paper width selector. |
| **43** | `Screenshot 2026-11-27 213213.png` | Settings -> TAXES & GST | Checkboxes: Enable GST, HSN/SAC Code, Reverse Charge, Place of Supply, Composite Scheme, TCS, TDS. Link: `Tax List >`. | Taxes & GST toggles directly bound to tax calculation rules. |
| **44** | `Screenshot 2026-11-27 213221.png` | Settings -> TRANSACTION MESSAGE | Select Message Type (Vyapar SMS vs Personal WhatsApp), Recipient settings, Automatic triggers, dynamic message body editor, **Live WhatsApp Message Preview Bubble**. | WhatsApp message templates with live chat bubble preview. |
| **45** | `Screenshot 2026-11-27 213228.png` | Settings -> PARTY | Party grouping, Shipping address, Manage party status, Payment reminders (due in X days), 4 custom fields with "Show in Print" toggle, Loyalty points toggle. | Party settings with customizable fields and automated payment reminders. |
| **46** | `Screenshot 2026-11-27 213238.png` | Settings -> ITEM | Enable item, What do you sell (Product/Service), Barcode scan, Stock maintenance, Manufacturing, Low stock dialog, Decimals, Additional fields: MRP, Serial No, Batch Tracking. | Item settings with batch/serial/expiry toggles and custom fields. |
| **47** | `Screenshot 2026-11-27 213249.png` | Settings -> ACCOUNTING | Enable accounting module toggle, Show GSTR-1 Errors toggle. | Accounting module enable/disable switches. |
| **48** | `Screenshot 2026-11-27 213300.png` | Settings -> MULTI CURRENCY | Multi-currency banner, Get live exchange rate toggle, `+ Add New Currency`, empty state with `+ Add Base Currency`. | Multi-currency exchange rate manager. |
| **49** | `Screenshot 2026-11-27 213317.png` | Sync & Share Landing Page | Detailed illustration carousel for multi-user collaboration & role permissions. | Multi-user sync & team permissions hub. |
| **50** | `Screenshot 2026-11-27 213334.png` | Utilities -> Import Items | Select Import Method: `Import From Barcode` (Recommended), `Import From Excel`, `Import From Vyapar Library`. Continue button. | Comprehensive item import wizard supporting Barcode, Excel, and catalog. |
| **51** | `Screenshot 2026-11-27 213510.png` | Utilities -> Exports To Tally | Date range filter, `Export To Tally` button, transaction type filters (`Sale`, `Credit Note`, `Purchase`, `Debit Note`, `Sale[Cancelled]`), transactions preview table. | Dedicated Tally XML export workspace with voucher type filters. |
| **52** | `Screenshot 2026-11-27 213642.png` | Global Keyboard Shortcuts (Top) | Actions (Orange: `ALT+*`), Navigation (Green: `SHIFT+*`), Activities (Blue: `CTRL+*`). | Complete shortcuts reference modal mapped to keyboard event listeners. |
| **53** | `Screenshot 2026-11-27 213650.png` | Global Keyboard Shortcuts (Bottom) | Additional actions (`ALT+B` Bank, `ALT+Z` POS) and tab management (`CTRL+W`, `CTRL+Tab`). | Complete desktop keyboard accelerators. |

---

## 4. Vyapar Settings Suite Architecture

The reference Vyapar Settings UI is an overlay/modal with an internal left sidebar listing 10 specialized categories:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ Settings                                                                             ✕ │
├──────────────┬─────────────────────────────────────────────────────────────────────────┤
│ GENERAL      │ Application: Passcode, Currency, Decimals, Negative Stock Stop          │
│ TRANSACTION  │ Multi-Firm: Company Switcher & Default Firm                             │
│ PRINT        │ Backup & History: Auto Backup, Audit Trail                              │
│ TAXES & GST  │ Customize Your View: Screen Zoom Scale (70% - 130%)                     │
│ TXN MESSAGE  │                                                                         │
│ PARTY        │ More Transactions: Estimate, Proforma, Orders, Challan                  │
│ ITEM         │ Godown Management: Stock Transfer Between Godowns                       │
│ SERVICE REM. ├─────────────────────────────────────────────────────────────────────────┤
│ ACCOUNTING   │ (Print Section features LIVE INVOICE PREVIEW on right)                  │
│ MULTI CURR.  │ (Transaction Message features LIVE WHATSAPP BUBBLE PREVIEW on right)    │
└──────────────┴─────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Keyboard Shortcut Matrix (Standard Accelerators)

| Group | Shortcut | Target Action |
|---|---|---|
| **Actions (Orange)** | `ALT + S` | Create New Sale Invoice |
| | `ALT + P` | Create New Purchase Bill |
| | `ALT + I` | Record Payment-In (Receipt) |
| | `ALT + O` | Record Payment-Out |
| | `ALT + E` | Add Expense |
| | `ALT + N` | Add New Party (Customer/Supplier) |
| | `ALT + A` | Add New Item / Product |
| | `ALT + F` | Create Sale Order |
| | `ALT + G` | Create Purchase Order |
| | `ALT + D` | Create Delivery Challan |
| | `ALT + M` | Create Quotation / Estimate |
| | `ALT + K` | Create Proforma Invoice |
| | `ALT + R` | Create Credit Note / Sale Return |
| | `ALT + L` | Create Debit Note / Purchase Return |
| | `ALT + B` | Add Bank Account |
| | `ALT + Z` | Launch Vyapar POS Billing Counter |
| **Navigation (Green)**| `SHIFT + H` | Go to Home / Dashboard |
| | `SHIFT + P` | Go to Parties View |
| | `SHIFT + I` | Go to Items View |
| | `SHIFT + R` | Go to Reports Suite |
| | `SHIFT + B` | Go to Bank Accounts |
| | `SHIFT + C` | Go to Cash In Hand |
| | `SHIFT + E` | Go to Expenses |
| | `SHIFT + 1` | Open Settings Suite |
| **Activities (Blue)** | `CTRL + S` | Save Current Voucher |
| | `CTRL + N` | Save & Create New Voucher |
| | `CTRL + P` | Save & Print Voucher |
| | `CTRL + R` | Save & Preview Voucher |
| | `CTRL + K` | Universal Global Search ("Open Anything") |
| | `CTRL + F` | Find / Open Anything |
