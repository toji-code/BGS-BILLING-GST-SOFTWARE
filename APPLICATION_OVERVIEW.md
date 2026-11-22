# Application Overview — Vyapar Desktop Billing Software

## 1. System Identity & Positioning
**Vyapar** is India's leading desktop and mobile billing, accounting, and inventory management solution designed specifically for Micro, Small, and Medium Enterprises (MSMEs). 

It addresses common operational hurdles for small businesses, including:
- Complex Goods and Services Tax (GST) invoicing and filing.
- Cash vs. credit transaction tracking with outstanding receivables and payables.
- Real-time inventory valuation across retail, wholesale, and multi-warehouse setups.
- Offline business continuity without dependence on high-speed internet connections.
- Rapid billing at physical counters using barcode scanners and thermal receipt printers.

---

## 2. Technical Stack & Internal Architecture

Through REA inspection of `C:\Users\DEUS\AppData\Local\Programs\Vyaparapp\resources\app.asar` and runtime processes, the exact technical composition of the reference application has been confirmed:

```
┌────────────────────────────────────────────────────────────────────────┐
│                          PRESENTATION LAYER                            │
│  • React 17.0.2 / TypeScript                                           │
│  • Material-UI 4.12 & Custom Components (@shubhamfzd/vyp-visual-ui)    │
│  • AG-Grid Community 22.1.1 (High-performance ledger tables)           │
│  • Lottie Animations & Chart.js (Dashboard visualizations)             │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ IPC (Electron remote / contextBridge)
┌───────────────────────────────────▼────────────────────────────────────┐
│                        BUSINESS LOGIC LAYER                            │
│  • BizLogic Controller (Tax, Discount, Cess, Stock Valuation)          │
│  • State Machine Manager (Transaction Lifecycle & Transitions)         │
│  • E-Way Bill & E-Invoicing Client Engine (NIC API payload builders)   │
│  • Tally XML Exporter & Importer Engine                                │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Internal Data Access Layer (DAL)
┌───────────────────────────────────▼────────────────────────────────────┐
│                          DATA STORAGE LAYER                            │
│  • SQLite 3 Database Engine (@vyapar/better-sqlite3 v12.11.1)          │
│  • Single-file Company Archive (.vyp format, unencrypted SQLite)       │
│  • Electron Store JSON (Session state, Window prefs, Licensing tokens) │
│  • Native Hardware Drivers (serialport 10.4, electron-printer 2.0.4)   │
└────────────────────────────────────────────────────────────────────────┘
```

### 2.1 Technology Breakdown
| Component | Implementation Technology | Purpose in System |
|---|---|---|
| **Desktop Shell** | Electron (Chromium + Node.js) | Cross-platform desktop runtime on Windows 11. |
| **Frontend Framework** | React 17 with Webpack bundling | Dynamic single-page application interface. |
| **Data Grid Engine** | Ag-Grid Community v22.1.1 | High-throughput transaction tables, cell editing, column filters. |
| **Database Engine** | `@vyapar/better-sqlite3` v12.11.1 | High-performance synchronous C++ SQLite wrapper for Node.js. |
| **Data File Format** | Custom `.vyp` extension | Standard SQLite 3 file format holding all company tables. |
| **Hardware Peripherals** | `serialport` v10.4.0 | Barcode scanners, weighing scales, and external serial displays. |
| **Direct Printing** | `@thesusheer/electron-printer` | Native raw ESC/POS thermal printing and Windows print spooling. |
| **Image Processing** | `sharp` v0.32.6 | Image compression for item photos and company logos. |
| **Cloud Integration** | `googleapis` v130.0.0 & Firebase FCM | Google Drive automatic backups and push notifications. |
| **Registry Access** | `regedit` v5.1.2 | Hardware machine ID generation and Windows registry checks. |

---

## 3. Data Storage & File Layout

All persistent application data resides in standard Windows user directories:

### 3.1 Application Binaries
- **Path:** `C:\Users\DEUS\AppData\Local\Programs\Vyaparapp\`
- **Core Package:** `resources\app.asar` (277,610,769 bytes)
- **Native Unpacked Node Modules:** `resources\app.asar.unpacked\node_modules\` (contains compiled `.node` C++ binaries for SQLite, SerialPort, and Sharp).

### 3.2 User Data & Company Databases
- **Path:** `C:\Users\DEUS\AppData\Roaming\Vyaparapp\`
- **Database Directory:** `BusinessNames\`
  - `8088224416.vyp`: Active SQLite database for "My Company".
  - `company_list.json`: Multi-company registry mapping company IDs to `.vyp` file paths.
  - `currentDB.txt`: Stores the absolute path of the currently opened company.
- **Settings Store:** `electron-store\vyapar-store.json` (Stores UI theme, printer assignments, window states).

---

## 4. Key Functional Domains

The application is structured into 10 primary business domains:

1. **Dashboard & Executive Overview:** Real-time metrics for Total Sales, Total Purchases, To Receive (Debtors), To Pay (Creditors), Cash In Hand, and Bank Balance.
2. **Sales Operations:** End-to-end sales pipeline covering Quotation/Estimate, Sale Order, Delivery Challan, Tax Invoice, POS Billing, and Sale Returns.
3. **Purchase Operations:** Procurement pipeline covering Purchase Orders, Inward Goods, Purchase Bills, Debit Notes, and OCR Bill Scanning.
4. **Party Management:** Customer and supplier ledgers, credit limit controls, party categories, billing vs shipping address management, and WhatsApp/SMS payment reminders.
5. **Inventory & Warehouse:** Stock tracking, multi-unit conversions (e.g., Box to Pieces), batch numbers with expiry dates, serial numbers/IMEI tracking, MRP, wholesale pricing tiers, and Bill of Materials (BOM) manufacturing.
6. **GST & Statutory Compliance:** Support for all Indian GST slabs (0%, 0.1%, 0.25%, 1.5%, 3%, 5%, 6%, 12%, 18%, 28%), Cess, Reverse Charge Mechanism (RCM), Place of Supply rules, E-Way Bill generation, and E-Invoicing (IRN).
7. **Treasury & Banking:** Cash register tracking, multiple bank accounts, cheque clearing status, UPI QR code generation, and payment gateway links.
8. **Financial Accounting:** Standard Double-Entry system behind the scenes with a 42-account default Chart of Accounts, Journal Entries, Day Book, Profit & Loss, Balance Sheet, and Trial Balance.
9. **Business Configuration:** Highly configurable engine with 390+ settings keys governing tax behavior, printing formats, invoice layouts, and user permissions.
10. **Data Portability:** Native Tally XML integration, Excel bulk import/export for items and parties, and automated local and Google Drive backups.

---

## 5. Offline-First Architectural Principles

A core strength of Vyapar is its **strict offline-first architecture**:
1. **Local-Only Processing:** Every transaction, tax calculation, and ledger update is executed directly against the local SQLite database.
2. **Zero Cloud Latency:** The UI does not await network responses during billing. Counters can generate invoices without internet connectivity.
3. **Periodic / Asynchronous Sync:** Optional cloud sync (Google Drive backup or multi-device sync) occurs in the background without blocking the cashier.
4. **Resilience to Network Outages:** Invoices, stock adjustments, and customer statements function seamlessly during internet downtime.
