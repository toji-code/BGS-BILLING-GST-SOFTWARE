# Vyapar Desktop Billing Software - Complete Feature Tree & Screen Audit
*Authoritative Reference Architecture based on 79 Inspected High-Resolution Screenshots from `X:\Reports\PROJECT RESOURCES\BGS BILLING SOFTWARE`*

---

## 1. Global Hierarchical Feature Tree (Mermaid Graph)

```mermaid
graph TD
    App[Vyapar Desktop Billing App] --> TopNav[Top Header Bar]
    App --> SideNav[Collapsible Left Sidebar]
    App --> MainArea[Main Workspace Content]

    %% Top Navigation
    TopNav --> TopMenu["Top Menu (Company, Help, Versions, Shortcuts, Refresh)"]
    TopNav --> CompanyBadge["Active Firm / Business Name Display"]
    TopNav --> QuickActions["Quick Action Bar"]
    QuickActions --> BtnSale["+ Add Sale (Alt+S)"]
    QuickActions --> BtnPurchase["+ Add Purchase (Alt+P)"]
    QuickActions --> BtnMore["+ Add More (Ctrl+Enter)"]
    BtnMore --> DropSale["Sale (Invoice, Payment-In, Return, Order, Estimate, Proforma, Challan)"]
    BtnMore --> DropPurchase["Purchase (Bill, Payment-Out, Return, Order)"]
    BtnMore --> DropOthers["Others (Expenses, Party-to-Party Transfer)"]

    %% Sidebar Navigation
    SideNav --> SearchBox["Open Anything / Universal Search (Ctrl+F / Ctrl+K)"]
    SideNav --> NavHome["1. Home (Dashboard)"]
    SideNav --> NavParties["2. Parties [+]"]
    SideNav --> NavItems["3. Items [+]"]
    SideNav --> NavSale["4. Sale [Expandable +]"]
    SideNav --> NavPurchase["5. Purchase & Expense [Expandable +]"]
    SideNav --> NavMarketing["6. Grow Your Business [Expandable]"]
    SideNav --> NavCashBank["7. Cash & Bank [Expandable +]"]
    SideNav --> NavReports["8. Reports [35+ Categorized Sub-Reports]"]
    SideNav --> NavSync["9. Sync, Share & Backup [Dedicated Hub]"]
    SideNav --> NavUtilities["10. Utilities [12 Business Tools]"]
    SideNav --> NavSettings["11. Settings [10 Specialized Suites]"]

    %% Home Widgets
    NavHome --> HomeKPIs["KPI Row: Receivable (Green), Payable (Red), Total Sale (Growth %), Total Purchase"]
    NavHome --> HomeChart["Interactive Area Chart (Sale vs Purchase with Period Switcher)"]
    NavHome --> HomeReports["Most Used Reports Quick Launchers"]
    NavHome --> HomeWidgets["Sidebar Widgets: Purchases, Expenses, Stock Value, Cash in Hand, Bank Balances, Low Stock Items"]

    %% Parties Sub-items
    NavParties --> PartyList["Party Details Split-Pane (Search, Balance Color-Coding, Ledger)"]
    NavParties --> WhatsAppConnect["WhatsApp Connect [NEW] (UPI QR & Inquiries)"]

    %% Items Sub-items
    NavItems --> ItemProducts["Products Sub-Tab"]
    NavItems --> ItemServices["Services Sub-Tab"]
    NavItems --> ItemCategory["Category Sub-Tab"]
    NavItems --> ItemUnits["Units Sub-Tab"]
    NavItems --> ItemAdjust["Adjust Item Stock Modal"]
    NavItems --> ItemBulk["Bulk Update Items Modal"]
    NavItems --> ItemPartyRates["Party-Wise Custom Rates Modal"]

    %% Sale Sub-items
    NavSale --> SaleInv["Sale Invoices [+] (Multi-Tab Drafts, 5-Digit Padded 00001)"]
    NavSale --> SaleEst["Estimate / Quotation [+]"]
    NavSale --> SaleProf["Proforma Invoice [+]"]
    NavSale --> SalePayIn["Payment-In [+] (Bill Settlement, Cash/Bank/UPI)"]
    NavSale --> SaleOrd["Sale Order [+] (Convert to Sale / Challan)"]
    NavSale --> SaleChal["Delivery Challan [+]"]
    NavSale --> SaleRet["Sale Return / Credit Note [+]"]
    NavSale --> SalePOS["Vyapar POS (Rapid Counter Billing, F-Keys, Mint Save & Print)"]

    %% Purchase Sub-items
    NavPurchase --> PurBills["Purchase Bills [+] (Unique per Supplier, OCR/Excel Upload)"]
    NavPurchase --> PurPayOut["Payment-Out [+]"]
    NavPurchase --> PurExp["Expenses [+] (Direct & Indirect with GST Input)"]
    NavPurchase --> PurOrd["Purchase Order [+]"]
    NavPurchase --> PurRet["Purchase Return / Debit Note [+]"]

    %% Cash & Bank Sub-items
    NavCashBank --> BankAcc["Bank Accounts [+] (Split-Pane, Deposit/Withdraw, Statement)"]
    NavCashBank --> CashInHand["Cash In Hand [+] (Adjust Cash, Inflow/Outflow Journal)"]
    NavCashBank --> Cheques["Cheques (Pending, Cleared, Bounced)"]
    NavCashBank --> LoanAcc["Loan Accounts [+] (Borrowed / Lent, Principal & Interest)"]
    NavCashBank --> FixedAssets["Fixed Assets (Asset Register & Depreciation)"]

    %% Reports Sub-sections
    NavReports --> RepTxn["Transaction Reports: Sale, Purchase, Day Book, All Txns, P&L, Bill Profit, Cash Flow, Trial Balance, Balance Sheet"]
    NavReports --> RepParty["Party Reports: Statement, Party P&L, All Parties, Report by Item, Sale/Purchase by Party, Party Group"]
    NavReports --> RepGST["GST Reports: GSTR-1, GSTR-2, GSTR-3B, GSTR-9, HSN Summary, SAC Report"]
    NavReports --> RepStock["Item / Stock Reports: Stock Summary, Item by Party, Item P&L, Low Stock, Stock Detail, Item Detail, Category P&L, Valuation, Discount"]
    NavReports --> RepStatus["Business Status: Bank Statement, Discount Report"]
    NavReports --> RepTax["Taxes: GST Tax Summary, GST Rate Report, Form 27EQ, TCS/TDS"]
    NavReports --> RepExp["Expense Reports: Expense Txn, Category Report, Item Report"]
    NavReports --> RepOrders["Order Reports: Sale Orders, Sale Order Items"]
    NavReports --> RepLoans["Loan Accounts: Loan Statement"]

    %% Sync & Backup Sub-items
    NavSync --> SyncMulti["Sync & Share (Multi-User Role Access)"]
    NavSync --> AutoBackup["Auto Backup (Daily Local / Cloud trigger)"]
    NavSync --> BackupLocal["Backup To Computer (Encrypted .bgsbak)"]
    NavSync --> BackupDrive["Backup To Drive (Google Drive API v3)"]
    NavSync --> RestoreBack["Restore Backup (Drive Download & Local Restore)"]

    %% Utilities Sub-items
    NavUtilities --> UtilImport["Import Items (Barcode, Excel, Library)"]
    NavUtilities --> UtilBizSetup["Set Up My Business"]
    NavUtilities --> UtilAccountant["Accountant Access"]
    NavUtilities --> UtilBarcode["Barcode Generator (Code128 / Label Sheet)"]
    NavUtilities --> UtilBulk["Update Items In Bulk"]
    NavUtilities --> UtilTallyIn["Import From Tally (Tally XML)"]
    NavUtilities --> UtilPartiesIn["Import Parties (Excel/CSV)"]
    NavUtilities --> UtilSalesmen["Track Your Salesmen"]
    NavUtilities --> UtilTallyOut["Exports To Tally (Voucher XML)"]
    NavUtilities --> UtilItemsOut["Export Items (Excel/CSV)"]
    NavUtilities --> UtilVerify["Verify My Data (Integrity Diagnostic & 1-Click Fix)"]
    NavUtilities --> UtilCloseYear["Close Financial Year (Net Profit to Reserves & Surplus)"]
    NavUtilities --> UtilRecycle["Recycle Bin (Restore/Purge Voided Vouchers & Data)"]
```

---

## 2. Complete Screenshot-by-Screenshot Master Audit (79 Files)

| # | Screenshot Filename | Screen / Feature Category | Specific Layout & UI Elements Visible |
|:---:|---|---|---|
| **01** | `Screenshot 2026-11-27 211243.png` | First Sale Onboarding | Welcome split view: Left action card ("Make your 1st Sale Bill"), Right live Tax Invoice preview. |
| **02** | `Screenshot 2026-11-27 211303.png` | Edit Business Profile | Circular logo uploader, Business Details (Name, Phone, Email), More Details (GSTIN, State, PAN), Address, Signature canvas. |
| **03** | `Screenshot 2026-11-27 211334.png` | Company Switcher | Top-left "Company" menu: "Change Company", "Rename Company Name". |
| **04** | `Screenshot 2026-11-27 211351.png` | Open Anything (`Ctrl+F`) | Centered spotlight search dialog with shortcut cues and immediate navigation. |
| **05** | `Screenshot 2026-11-27 211522.png` | Home Dashboard | KPIs: Total Receivable, Total Payable; Area Chart; WhatsApp & Google Profile cards; Most Used Reports. |
| **06** | `Screenshot 2026-11-27 211613.png` | Parties Split Pane | Master-detail two-column layout: Left party search and balance list; Right party details and ledger table. |
| **07** | `Screenshot 2026-11-27 211651.png` | Add Item Modal (Pricing) | Product vs Service toggle, Item Name, HSN search, Category, Item Code/Barcode, Unit, Sale/Purchase Price, Tax Rate (GST %). |
| **08** | `Screenshot 2026-11-27 211657.png` | Add Item Modal (Stock) | Opening Quantity, At Price, As of Date, Min Stock Alert (Low Stock), Item Location / Godown. |
| **09** | `Screenshot 2026-11-27 211704.png` | Items View | Sub-tabs: `PRODUCTS`, `SERVICES`, `CATEGORY`, `UNITS`. Master-detail split pane with stock metrics. |
| **10** | `Screenshot 2026-11-27 211715.png` | Sale Invoices List View | Period filter ("This Month", date picker), All Firms dropdown. KPI cards: Total Sales Amount with growth %, Received, Balance. |
| **11** | `Screenshot 2026-11-27 211801.png` | Vyapar POS Billing Window | POS Mode: Top search bar, items table. Bottom F-keys (`[F2]`-`[F12]`). Right tender & mint green `Save & Print Bill [Ctrl+P]`. |
| **12** | `Screenshot 2026-11-27 212059.png` | Purchase Bills List View | Period filter, KPI cards: `Paid` + `Unpaid` = `Total`. Table: Date, Invoice No, Party, Payment Type, Amount, Balance Due. |
| **13** | `Screenshot 2026-11-27 212157.png` | WhatsApp Marketing Suite | Categories: Greetings, Trending, Business, Offers. Sub-filters: Good Morning, Suvichar, Motivation. Grid of marketing posters. |
| **14** | `Screenshot 2026-11-27 212248.png` | Share & Download Poster Modal | Left: Logo, Business Name, Contact Person, Phone, Additional Text. Right: Live composite poster preview with WhatsApp share. |
| **15** | `Screenshot 2026-11-27 212306.png` | My Online Store (Intro) | Hero banner: "Ab India Karega business online", value props, `+ Create Online Store` button. |
| **16** | `Screenshot 2026-11-27 212447.png` | My Online Store (Dashboard) | Store URL, Force Sync, Preview, Analytics (Order Value, Open Orders, Store Views), Manage Orders. |
| **17** | `Screenshot 2026-11-27 212509.png` | Sale Orders (Online Orders) | Sub-tabs: `SALE ORDERS` \| `ONLINE ORDERS`. Empty state with "No Online Orders", `Share Store` button. |
| **18** | `Screenshot 2026-11-27 212537.png` | Bank Accounts Landing | Empty state with 3 value cards: Print Bank Details, Unlimited Payment Types, Print UPI QR Code on Invoices. |
| **19** | `Screenshot 2026-11-27 212550.png` | Add Bank Account (Top) | Account Display Name, Opening Balance, As of Date, Account Number, IFSC, UPI ID, invoice print checkboxes. |
| **20** | `Screenshot 2026-11-27 212559.png` | Add Bank Account (Gateways) | Bottom payment gateway integrations: PhonePe SQR, Card Machine (EDC), Razorpay. |
| **21** | `Screenshot 2026-11-27 212625.png` | Reports Master View (Tree) | Unified Reports view with internal categorical left sub-navigation sidebar. |
| **22** | `Screenshot 2026-11-27 212639.png` | Reports Menu (Lower Section) | Expense reports, Sale Order reports, Loan accounts, Taxes (GST, Rate, 27EQ, TCS, TDS). |
| **23** | `Screenshot 2026-11-27 212654.png` | Reports Menu (Stock Section) | Stock summary, Item Report by Party, Item Wise P&L, Low Stock Summary, Stock Detail, Item Detail. |
| **24** | `Screenshot 2026-11-27 212719.png` | Profit And Loss Report | Hierarchical accounting income/expense tree: COGS, Purchases, Opening/Closing stock, Net Profit. |
| **25** | `Screenshot 2026-11-27 212731.png` | Sale Invoices Report Table | Date & firm filter, Total Sales Amount KPI badge, search, Excel/Print export. |
| **26** | `Screenshot 2026-11-27 212744.png` | Purchase Bills Report Table | Paid + Unpaid = Total summary cards, granular purchase transactions list with export. |
| **27** | `Screenshot 2026-11-27 212757.png` | Day Book Report | Daily cash & bank inflow/outflow journal, Ref No, Voucher Type, Money In, Money Out, Net Cash Movement. |
| **28** | `Screenshot 2026-11-27 212814.png` | Balance Sheet Report | Horizontal T-format: Left Equities & Liabilities; Right Assets. Strict double-entry equilibrium. |
| **29** | `Screenshot 2026-11-27 212853.png` | Party Wise Profit & Loss | Customer profitability report: Party Name, Phone, Total Sale, Net Profit/Loss. |
| **30** | `Screenshot 2026-11-27 212900.png` | All Parties Summary Report | Multi-select checkboxes, Party Name, Email, Phone, Receivable Balance (Green), Payable (Red), Credit Limit. |
| **31** | `Screenshot 2026-11-27 212921.png` | GSTR-1 Statutory Report | Toggles: Remove e-invoice, non-tax as exempt. Tables: B2B, B2C Large, B2C Small, CDNR, Export. JSON export. |
| **32** | `Screenshot 2026-11-27 212936.png` | GSTR-2 Purchase Tax Report | Month picker, GSTIN/UIN, Party Name, Bill Details (No, Date, Value), Tax Rate, Cess, ITC claim. |
| **33** | `Screenshot 2026-11-27 212943.png` | GSTR-3B Summary Report | Table 1 Outward supplies; Table 2 Inter-state unregistered; Table 3 Eligible ITC breakdown. |
| **34** | `Screenshot 2026-11-27 213005.png` | Item Wise Profit And Loss | Date range, Item Name, Sale, Cr Note, Purchase, Dr Note, Opening/Closing stock, Mfg Cost, Net Profit. |
| **35** | `Screenshot 2026-11-27 213027.png` | GST Tax Summary Report | Output GST vs Input GST credit breakdown, Net Tax Liability calculation. |
| **36** | `Screenshot 2026-11-27 213035.png` | GST Rate Report | Breakdown by Tax Slab (SGST@2.5%, CGST@2.5%, IGST@18%, etc.): Taxable Sale, Tax In, Purchase, Tax Out. |
| **37** | `Screenshot 2026-11-27 213053.png` | Expenses Report (Empty State) | Illustration with wallet & rupee symbol: "Add your 1st Expense", button `+ Add Expenses`. |
| **38** | `Screenshot 2026-11-27 213108.png` | Sync & Share (Staff Access) | Staff access illustration: "Share your company with your staff in a secure manner", `Enable Sync`. |
| **39** | `Screenshot 2026-11-27 213123.png` | Settings -> GENERAL | 3-column layout: Passcode, Currency, Decimals, Negative Stock Stop, Multi-Firm, Zoom Scale slider. |
| **40** | `Screenshot 2026-11-27 213146.png` | Settings -> TRANSACTION | Header fields, Items Table options, Voucher Prefixes, Round off, E-Way Bill toggles. |
| **41** | `Screenshot 2026-11-27 213156.png` | Settings -> PRINT (Regular A4) | Left template selectors & company info switches; Right LIVE INTERACTIVE TAX INVOICE PREVIEW. |
| **42** | `Screenshot 2026-11-27 213206.png` | Settings -> PRINT (Thermal) | Left thermal theme picker, Page Size (`2 Inch`, `3 Inch`, `4 Inch`), Auto-cut; Right LIVE THERMAL PREVIEW. |
| **43** | `Screenshot 2026-11-27 213213.png` | Settings -> TAXES & GST | Enable GST, HSN/SAC Code, Reverse Charge, Place of Supply, Composite Scheme, TCS, TDS. |
| **44** | `Screenshot 2026-11-27 213221.png` | Settings -> TXN MESSAGE | SMS vs Personal WhatsApp, dynamic message templates, LIVE WHATSAPP MESSAGE PREVIEW BUBBLE. |
| **45** | `Screenshot 2026-11-27 213228.png` | Settings -> PARTY | Party grouping, Shipping address, Payment reminders (due in X days), 4 custom fields, Loyalty points. |
| **46** | `Screenshot 2026-11-27 213238.png` | Settings -> ITEM | Product/Service, Barcode scan, Stock maintenance, Low stock dialog, MRP, Serial No, Batch Tracking. |
| **47** | `Screenshot 2026-11-27 213249.png` | Settings -> ACCOUNTING | Enable accounting module toggle, Show GSTR-1 Errors toggle. |
| **48** | `Screenshot 2026-11-27 213300.png` | Settings -> MULTI CURRENCY | Base currency selector, Live exchange rates toggle, `+ Add New Currency`. |
| **49** | `Screenshot 2026-11-27 213317.png` | Sync & Share Hub | Multi-user collaboration & role permissions illustration. |
| **50** | `Screenshot 2026-11-27 213334.png` | Utilities -> Import Items | Select Import Method: `Import From Barcode` (Recommended), `Import From Excel`, `Import From Vyapar Library`. |
| **51** | `Screenshot 2026-11-27 213510.png` | Utilities -> Exports To Tally | Date range filter, `Export To Tally` button, transaction type filters, preview table. |
| **52** | `Screenshot 2026-11-27 213642.png` | Global Keyboard Shortcuts (Top) | Actions (`ALT+*`), Navigation (`SHIFT+*`), Activities (`CTRL+*`). |
| **53** | `Screenshot 2026-11-27 213650.png` | Global Keyboard Shortcuts (Bottom)| Additional actions (`ALT+B` Bank, `ALT+Z` POS) and tab management (`CTRL+W`, `CTRL+Tab`). |
| **54** | `Screenshot 2026-11-28 174033.png` | Home Dashboard (Live Data) | Top KPIs: Total Receivable ₹ 1,000, Total Payable ₹ 103; Total Sale ₹ 1,945 with Quarter selector; WhatsApp/Google connect cards. |
| **55** | `Screenshot 2026-11-28 174052.png` | Header `+ Add More` Dropdown | Flyout menu: Sale (Invoice, Payment-In, Return, Order, Estimate, Proforma, Challan), Purchase (Bill, Payment-Out, Return, Order), Others (Expenses, Party-to-Party Transfer). Shortcut: `Ctrl+Enter`. |
| **56** | `Screenshot 2026-11-28 174113.png` | Sale Invoice Form (Customer Dropdown) | Multi-tab bill header (`Sale #1 [X] [+]`), Customer dropdown with `+ Add Party`, Party Balances (Green/Red arrows), Credit/Cash toggle. |
| **57** | `Screenshot 2026-11-28 174158.png` | Sale Form (Item Selection Dropdown) | Inline table item lookup popup showing `+ Add Item`, SALE PRICE, PURCHASE PRICE, and Available STOCK (color-coded). |
| **58** | `Screenshot 2026-11-28 174306.png` | Sale Form (Payment & Footer Controls) | Payment Type selector (`Cash`, `+ Add Payment type`), Round Off box, Received amount (Mark as paid toggle), Balance Due, `Generate e-Invoice`, `Save`. |
| **59** | `Screenshot 2026-11-28 174347.png` | Home Dashboard (Add Widget Panel) | Slide-out widget customizer: Purchases, Expenses, Stock Value, Cash In Hand, Total Bank Balance, Low Stocks Items. |
| **60** | `Screenshot 2026-11-28 174441.png` | Purchase Bill Creation Form | Multi-tab purchase header (`SUPPLIER 1 [X] [+]`), Supplier balance, Bill Number `V1-1`, Item line table, Payment Type dropdown (`Cash`, `Cheque`, `+ Add Bank A/C`), Paid toggle, `Upload Bill` button. |
| **61** | `Screenshot 2026-11-28 174514.png` | Edit Business Profile (Form View) | Business Details (Name, Phone, GSTIN, Email, Books Beginning Date), More Details (Type, Category, State, PIN), Address, Upload Signature. |
| **62** | `Screenshot 2026-11-28 174535.png` | Manage Companies Hub | Logged in user email indicator, `Restore Backup`, `+ Add New Company`, Company cards with `ACTIVE` tag, Last week sales, `OPEN` action. |
| **63** | `Screenshot 2026-11-28 174652.png` | Sidebar Utilities Menu (Full Expanded) | 12 Sub-items: Import Items, Set Up My Business, Accountant Access, Barcode Generator, Update Items In Bulk, Import From Tally, Import Parties, Track Your Salesmen, Exports To Tally, Export Items, Verify My Data, Close Financial Year. |
| **64** | `Screenshot 2026-11-28 174731.png` | Sync, Share & Backup Menu (Full Expanded)| 5 Sub-items: Sync & Share, Auto Backup, Backup To Computer, Backup To Drive, Restore Backup. Connect Multiple Devices carousel with logged in email. |
| **65** | `Screenshot 2026-11-28 174838.png` | Sidebar Sale Menu (Full Expanded) | 8 Sub-items with `+` buttons: Sale Invoices [+], Estimate/ Quotation [+], Proforma Invoice [+], Payment-In [+], Sale Order [+], Delivery Challan [+], Sale Return/ Credit Note [+], Vyapar POS. |
| **66** | `Screenshot 2026-11-28 174848.png` | Sidebar Purchase Menu (Full Expanded) | 5 Sub-items with `+` buttons: Purchase Bills [+], Payment-Out [+], Expenses [+], Purchase Order [+], Purchase Return/ Dr. Note [+]. Upload Purchase Bills button with dropdown. |
| **67** | `Screenshot 2026-11-28 175223.png` | Upload Purchase Bills Dropdown | Upload Purchase Bills button showing `View Uploaded bills` dropdown action. |
| **68** | `Screenshot 2026-11-28 175321.png` | Purchase Bill Upload In Progress | "Uploading File - Please do not close this. Upload in progress" modal. |
| **69** | `Screenshot 2026-11-28 175329.png` | Purchase Bill OCR Column Review | Review Columns modal mapping Item Name, HSN Code, Quantity, Unit, Price/Unit, Tax Rate. |
| **70** | `Screenshot 2026-11-28 175950.png` | Reports Menu - Top Section | Transaction Reports (Sale, Purchase, Day book, All Transactions, P&L, Bill Wise Profit, Cash flow, Trial Balance, Balance Sheet); Party Reports (Statement, Party P&L, All parties, Report By Item, Sale Purchase By Party, Party Group). |
| **71** | `Screenshot 2026-11-28 180000.png` | Reports Menu - Middle Section | GST Reports (GSTR 1, GSTR 2, GSTR 3 B, GSTR 9, Sale Summary By HSN, SAC Report); Item/Stock Reports (Stock summary, Item Report By Party, Item Wise P&L, Item Category Wise P&L, Low Stock Summary, Stock Detail, Item Detail, Category Reports, Item Wise Discount). |
| **72** | `Screenshot 2026-11-28 180009.png` | Reports Menu - Bottom Section | Business Status (Bank Statement, Discount Report); Taxes (GST Report, GST Rate Report, Form No. 27EQ, TCS Receivable, TDS Payable, TDS Receivable); Expense Reports (Expense, Expense Category, Expense Item); Sale Order Reports (Sale Orders, Sale Order Item); Loan Accounts (Loan Statement). |
| **73** | `Screenshot 2026-11-28 182320.png` | Parties Master-Detail View | Left search party by name/phone with balance color badges; Right party action buttons (WhatsApp, SMS, Reminder), transaction history table. |
| **74** | `Screenshot 2026-11-28 182344.png` | Items Master-Detail View | Sub-tabs (Products, Services, Category, Units), Left item search and stock count; Right item details, Sale Price, Purchase Price, Stock Quantity, Stock Value, Adjust Item button, Transactions table. |
| **75** | `Screenshot 2026-11-28 182403.png` | Sale Invoices Table View | Total Sales Amount ₹ 2,990, Received ₹ 1,990, Balance ₹ 1,000. Table: Date, Invoice no, Party Name, Transaction, Payment Type, Amount, Balance, Actions. |
| **76** | `Screenshot 2026-11-28 182441.png` | Purchase Bills Table View | Paid ₹ 500.00 + Unpaid ₹ 103.00 = Total ₹ 603.00 summary cards. Table of purchase transactions. |
| **77** | `Screenshot 2026-11-28 182752.png` | Cash In Hand View | Cash In Hand balance display (₹ 29,922), `Adjust Cash` button, transactions list with Green (Inflow) and Red (Outflow). Sidebar Cash & Bank expanded: Bank Accounts [+], Cash In Hand [+], Cheques, Loan Accounts [+]. |
| **78** | `Screenshot 2026-11-28 182906.png` | Banks Master-Detail View | Left bank accounts list (YES BANK ₹ 20,00,00,000.00); Right `Deposit / Withdraw` action button, transactions table with Opening Balance. Top `+ Add Bank` button. |
| **79** | `Screenshot 2026-11-28 184049.png` | Utilities -> Import Items View | Three import cards: `Import From Barcode` (Recommended), `Import From Excel`, `Import From Vyapar Library`. `Continue` button. |

---

## 3. Core Architectural Implementation Invariants

1. **Sale & Purchase Entry:**
   - Multi-tab support (`Sale #1`, `Sale #2`, `+`) for simultaneous drafting.
   - Sequential 5-digit zero-padded Sale Bill numbers (`00001`, `00002`).
   - Per-supplier unique Purchase Bill number constraint (`UNIQUE(txn_name_id, supplier_invoice_number)`).
   - Rich popup item selector with stock level color-coding, cost/MRP visibility, and hidden supplier info in customer receipts.
   - 1-click "Mark as Paid" toggle setting Paid = Grand Total and Balance Due = ₹0.00.
2. **Dashboard:**
   - Interactive Area Chart with Period Switcher (`This Month`, `Last Month`, `This Quarter`, `This Year`, `Custom`).
   - Secondary widget grid with live counts & balances (Stock Value, Low Stock, Cash, Bank, Open Orders).
3. **Reports:**
   - 100% of all 9 categories and 35+ reports strictly matching screenshots 70, 71, and 72.
4. **Cloud & Sync:**
   - Google Drive backup & restore (`BGS Billing Software Backups`).
   - 6-digit OTP verification for Gmail and Business Phone.
5. **Utilities:**
   - Barcode generator, bulk update, Tally XML import/export, data verification & auto-fix, recycle bin, year closing.
