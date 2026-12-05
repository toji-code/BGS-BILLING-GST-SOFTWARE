<div align="center">

# BGS Billing & GST Software

**Offline-First Cross-Platform GST Invoicing, Retail POS, Multi-Godown Inventory, Double-Entry Accounting & D2C Online Store Suite**

[![Electron](https://img.shields.io/badge/Electron-45-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![SQLite WAL](https://img.shields.io/badge/SQLite-WAL_Engine-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://sqlite.org/)
[![Double-Entry Accounting](https://img.shields.io/badge/Accounting-Double--Entry_GL-10B981?style=for-the-badge)](#double-entry-general-ledger--statutory-accounting)
[![MIT License](https://img.shields.io/badge/License-MIT-F59E0B?style=for-the-badge)](LICENSE)
[![Cross-Platform](https://img.shields.io/badge/OS-Windows_%7C_macOS_%7C_Linux-6366F1?style=for-the-badge)](#-1-line-terminal-quick-install)

Built for Indian MSMEs, retail counters, wholesalers, distributors, and manufacturers who demand desktop speed, 100% local data ownership, GST & statutory accuracy, and zero mandatory cloud subscriptions.

### 🌐 [**Visit Official Website & Download Page →**](https://toji-code.github.io/BGS-BILLING-GST-SOFTWARE/download/)  
[Official Portal](https://toji-code.github.io/) • [Privacy Policy](https://toji-code.github.io/privacy.html) • [Terms of Service](https://toji-code.github.io/terms.html)

</div>

---

## ⚡ 1-Line Terminal Quick Install

Install the latest compiled release straight from [GitHub Releases](https://github.com/toji-code/BGS-BILLING-GST-SOFTWARE/releases/latest) in one command:

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/toji-code/BGS-BILLING-GST-SOFTWARE/main/scripts/install.ps1 | iex
```

### macOS & Linux (Terminal)
```bash
curl -fsSL https://raw.githubusercontent.com/toji-code/BGS-BILLING-GST-SOFTWARE/main/scripts/install.sh | bash
```
- **macOS:** Auto-detects Apple Silicon (`arm64`) or Intel (`x64`), downloads the `.dmg` into `~/Downloads/`, and mounts it immediately.
- **Linux:** Downloads the `.AppImage` to `~/Applications/BGS-Billing-Software.AppImage`, marks it executable, and registers `~/.local/share/applications/bgs-billing.desktop` so it appears directly in your desktop app launcher.

### Direct Downloads

| Platform | Installer Format | Architecture | Download |
| :--- | :--- | :--- | :--- |
| **Windows 10 / 11** | NSIS Setup `.exe` / Portable `.exe` | `x64` | [Latest `.exe` Release](https://github.com/toji-code/BGS-BILLING-GST-SOFTWARE/releases/latest) |
| **macOS** | Disk Image `.dmg` / `.zip` | Universal (`arm64` + `x64`) | [Latest `.dmg` Release](https://github.com/toji-code/BGS-BILLING-GST-SOFTWARE/releases/latest) |
| **Linux** | `.AppImage` / `.deb` | `x64` | [Latest `.AppImage` Release](https://github.com/toji-code/BGS-BILLING-GST-SOFTWARE/releases/latest) |

> **Zero-Config Google Sign-In:** Official releases embed a production Google Desktop PKCE OAuth 2.0 Client ID so **1-click Google Drive Encrypted Backups**, **Online Store Catalog Sync**, and **Gmail Invoice Dispatch** work out of the box—no developer setup needed.

---

## 🚀 Complete Audited Feature Suite

Every module below is implemented end-to-end across SQLite repositories, Electron IPC services, and the React 19 UI.

### 1. GST Billing, Invoicing & High-Speed Counter POS
- **Full Voucher Lifecycle:** Tax Invoices, Retail POS Bills, Estimates / Quotations, Proforma Invoices, Sale Orders (including auto-synced Online Store orders with badges), Delivery Challans, and Sale Returns / Credit Notes.
- **Retail Counter POS (`POSBillingView`):** Keyboard-first (`F1`–`F12`), barcode/USB scale scanning, multi-cart tabs, Hold & Resume Bills, Cash/UPI/Card/Split/Credit tender modes, live dynamic UPI QR generation, quick customer lookup/add, and loyalty points redemption.
- **E-Compliance Ready:** Built-in E-Way Bill & E-Invoice NIC JSON generators alongside GST HSN/SAC validation and reverse-charge toggles.
- **Customizable Print Studio:** Thermal (`58mm` / `80mm`) & A4 PDF/print templates with live theme preview, custom signatures, bank/UPI QR codes, terms & conditions, and multi-currency equivalents.
- **Productivity UX:** Multi-tab voucher drafts, interactive mini-calculator, customizable keyboard shortcuts (`Esc × 2` quick exit on full-screen bills), and configurable default date-range presets across modules.

### 2. Purchases, Vendor Management & Expense Tracking
- **Purchase Suite:** Purchase Bills (with ITC applicability tracking & supplier invoice metadata), Purchase Orders (1-click convert to Bill), Debit Notes / Purchase Returns, and Payment-Out vouchers with FIFO/manual bill linking.
- **Business Expenses:** Categorized vendor and indirect expenses with GST support, bank/cash settlement, printable vouchers, and category analytics.

### 3. Double-Entry General Ledger & Statutory Accounting
- **Automated Real-Time Posting Engine:** Every Sale, Purchase, Receipt, Payment, Return, Expense, Cheque Clearance, and Payroll/Loan transaction automatically posts balanced Debit/Credit journal entries (`journal_entries`).
- **Complete Books & Statements:** Chart of Accounts (Assets, Liabilities, Equity, Income, Expense with Schedule III heads), Day Book (`JV`, `CNTR`, `RCPT`, `PYMT`, `DN`, `CN`, `S-JV`, `P-JV`), General Ledger Explorer, Trial Balance (`detailed`/`grouped` & 6-column view), Profit & Loss Statement, and Balance Sheet.
- **Fixed Assets & Period Controls:** Fixed Asset Register with SLM/WDV depreciation, Financial Year lock dates (`acc_lock_before_date`), Fiscal Year archive switching, and a **4-Step Year-End Closing Wizard**.

### 4. Multi-Godown Inventory, Batches, Serials & Manufacturing (BOM)
- **Warehouse & Godown Control:** Multi-store/godown stock ledgers, inter-warehouse Stock Transfers, and Stock Adjustments with full movement history.
- **Traceability:** Batch/Lot numbers with Manufacturing & Expiry alerts (`batch_expiry_report`), Serial/IMEI tracking per unit, and low-stock reorder thresholds.
- **Manufacturing & BOM:** Multi-component Bill of Materials definitions, automatic raw-material deduction & finished-goods costing per production run.
- **Catalog Tools:** Bulk Spreadsheet Item Editor, Party-Specific Pricing Rules, Stock Card Drawer, and **Barcode Label Studio** (Thermal roll & A4 sticker sheets).

### 5. Cash, Bank, Cheques & Loan Accounts
- **Treasury & Banking:** Unlimited Bank Accounts, Cash-in-Hand drawer ledger, Inter-Account Contra transfers, and **Business UPI VPA Manager** with click-to-enlarge QR lightbox across the entire app.
- **Cheque Register & BRS:** Track Post-Dated Cheques (PDC Inward/Outward), clear/bounce workflow, and Bank Reconciliation Statement matching.
- **Loan Accounts:** Term loan tracking, principal vs. interest split, and EMI payment scheduling.

### 6. 50+ Financial, GST & MIS Reports (`56` Built-In Reports Across `9` Categories)
- **Transactions & Statements:** Sale Register, Purchase Register, Day Book, All Transactions, Profit & Loss, Bill-Wise Profit, Sale & Purchase Ageing, Cash Flow, Trial Balance, Balance Sheet.
- **Parties & Groups:** Party Ledger Statement, Party-Wise P&L, All Parties Summary, Party Report by Item, Turnover by Party / Group.
- **GST & Tax Deductions:** **GSTR-1** (`B2B`, `B2CL`, `B2CS`, `CDNR` + JSON export), **GSTR-2** & Input Tax Credit, **GSTR-3B Monthly Summary**, **GSTR-9 Annual Return**, HSN & SAC Summaries, E-Way/E-Invoice Register, GST Tax Summary, **TDS Payable/Receivable**, and **TCS Form 27EQ**.
- **Inventory, Banking, Expenses & Audit:** Godown Stock, Batch & Expiry, Bank & Cash Statements, Cheque/PDC Register, Expense Category Breakdown, Order/Challan Trackers, Loan & Fixed Asset Schedules, Recycle Bin Audit, and MCA-compliant CA Audit Trail.
- Export any report to Excel (`.xlsx`), CSV, PDF Print, Tally XML, or share directly via WhatsApp / Email.

### 7. Live D2C Online Storefront & WhatsApp Omnichannel Engine
- **E-Commerce Storefront (`storefront-web/`):** Self-contained responsive online catalog deployed automatically to GitHub Pages. Features solid/gradient/opacity theme presets, Indian 6-digit Pincode & browser GPS address detection, customer portal, **1-click Direct Order Placement** via Cloudflare Workers + D1 relay (`Order` + `Cash on Delivery` / `Store Pickup`), plus **Order via WhatsApp**.
- **Instant Order Sync:** Background desktop relay sync (`StoreOrderSyncService`) imports incoming web/WhatsApp orders directly into **Online Store → Customer Orders** and links them into **Sale → Sale Orders** with one-click conversion to a GST Sale Invoice.
- **WhatsApp Business Engine:** Persistent multi-device QR pairing (`whatsapp-web.js`), automatic startup reconnect, **Multi-Account Primary + Automatic Failover** slots, top-header quick-status popover, configurable anti-ban human delays, and PDF invoice attachment dispatch.
- **Poster Studio Pro & Broadcasting Desk:** Pre-built retail festival/offer templates canvas editor and segmented WhatsApp broadcast campaigns.

### 8. My Company & Business Hub + Executive BI Analytics
- **Business Hub:** Centralized company switcher, editable brand identity & logo lightbox, multi-currency switcher & live FX conversion across billing forms and POS, and non-colliding social/Google account connections.
- **16-Metric Executive Analytics (`CompanyAnalyticsEngine`):** Drill-down visualizations covering ABC inventory Pareto classification, Customer RFM segmentation, DSO/DPO receivables & payables ageing, Cash Runway, and monthly GST liability vs. ITC split.

### 9. Security, Migration, Multi-PC Sync & Disaster Recovery
- **4-Tier Role-Based Access Control (RBAC):** `Owner`, `Manager`, `Accountant`, and `Counter Biller` with configurable 4-Digit PIN, 6-Digit PIN, or Custom Passwords, Lock Screen overlay, optional Owner startup password enforcement, and TOTP / Email OTP 2FA.
- **Automated AES-256 Encrypted Backups:** Custom-scheduled (`Hourly`, `Every 6h`, `Daily`, `Weekly`, `Monthly`, `On Close`) local backups and automatic retention-managed **Google Drive** `.bgsbak` cloud snapshots.
- **Live Multi-PC Sync:** Real-time **LAN Sync**, **Google Drive Delta Sync**, and **Hybrid Sync** modes across shop counters and back-office terminals with live top-bar connection telemetry.
- **Import, Export & Data Health Utilities:** Read-only `.vyp` backup migration wizard, TallyPrime XML import/export, Excel/CSV importers, 8-point Database Verify & Auto-Heal engine, full Recycle Bin GL/stock restoration, and CA Audit Package exporter.

---

## 🏗️ Architecture & Repository Layout

```text
├── app/                         # Electron + React 19 + TypeScript Desktop App
│   ├── electron/
│   │   ├── main/                # Electron lifecycle & Multi-company SQLite manager
│   │   ├── db/
│   │   │   ├── migrations/      # 25 idempotent SQLite schema migrations (001–025)
│   │   │   ├── migration-vyp/   # Read-only .vyp archive reader & reconciler
│   │   │   └── repositories/    # 25+ domain repositories (WAL SQLite)
│   │   ├── ipc/                 # Modular typed IPC handlers
│   │   ├── preload/             # Context-isolated contextBridge API
│   │   └── services/            # OAuth2 PKCE, Drive Backup, WhatsApp, Sync, Mailer, Print
│   └── src/
│       ├── features/            # 20 feature modules (POS, Accounting, Reports, Marketing, etc.)
│       ├── store/               # Zustand reactive state stores
│       ├── components/          # Shared UI components, modals, lightboxes & print templates
│       └── utils/               # RBAC, currency FX, shortcuts, date & export utilities
├── storefront-web/              # Standalone static D2C web storefront (GitHub Pages)
├── scripts/                     # Cross-platform 1-line terminal installers (PS1 & Bash)
├── .github/workflows/           # Automated GitHub Pages & multi-OS Release CI/CD
├── SETUP_GOOGLE_CLOUD.md        # Optional self-hosting guide for custom Google OAuth keys
└── LICENSE                      # MIT License
```

---

## 🛠️ Local Development & Building from Source

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **Git**

### Setup & Run
```bash
# 1. Clone the repository
git clone https://github.com/toji-code/BGS-BILLING-GST-SOFTWARE.git
cd BGS-BILLING-GST-SOFTWARE

# 2. Install desktop application dependencies
npm --prefix app install

# 3. Launch Vite + Electron in hot-reload dev mode
npm --prefix app run dev
```

### Verification & Native Packaging Commands
```bash
# Typecheck both React Renderer & Electron Main processes
npm --prefix app run typecheck

# Compile Electron + production Vite bundle
npm --prefix app run build

# Build native distributable installers (output to app/release/)
npm --prefix app run package:win     # Windows (.exe NSIS + Portable)
npm --prefix app run package:mac     # macOS (.dmg + .zip Universal)
npm --prefix app run package:linux   # Linux (.AppImage + .deb)
```

> **Optional Custom Google OAuth Credentials:** See [`SETUP_GOOGLE_CLOUD.md`](SETUP_GOOGLE_CLOUD.md) if you are forking this repository and want to supply your own `GOOGLE_CLIENT_ID`.

---

## 📄 License & Legal

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for full details.

- **Official Portal:** [https://toji-code.github.io/](https://toji-code.github.io/)
- **Privacy Policy:** [https://toji-code.github.io/privacy.html](https://toji-code.github.io/privacy.html) ([`PrivacyPolicy.md`](PrivacyPolicy.md))
- **Terms of Service:** [https://toji-code.github.io/terms.html](https://toji-code.github.io/terms.html) ([`TermsOfService.md`](TermsOfService.md))
