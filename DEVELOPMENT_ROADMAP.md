# Development Roadmap & Architecture Specification

This roadmap provides a phased, structured engineering blueprint for developing an independent, modern, high-performance Windows desktop billing application with complete feature parity to Vyapar, superior performance, offline-first reliability, and modern UI/UX.

---

## 1. Architectural Blueprint & Recommended Technology Stack

```
┌────────────────────────────────────────────────────────────────────────┐
│                      MODERN DESKTOP APPLICATION                        │
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                        FRONTEND UI                             │   │
│   │   • React 19 / TypeScript / Vite                               │   │
│   │   • Tailwind CSS + Radix UI / shadcn/ui components             │   │
│   │   • TanStack Table / Ag-Grid for ultra-fast transaction grids  │   │
│   │   • Lucide Icons + Recharts / Chart.js for financial charts    │   │
│   └───────────────────────────────┬────────────────────────────────┘   │
│                                   │ Type-Safe IPC Bridge               │
│   ┌───────────────────────────────▼────────────────────────────────┐   │
│   │                     APPLICATION BACKEND                        │   │
│   │   • Node.js / Electron Desktop Runtime                         │   │
│   │   • Zod Data Validation & Calculation Engine                   │   │
│   │   • PDFKit / Puppeteer for vector invoice PDF generation       │   │
│   │   • Native ESC/POS Thermal Printing Driver                     │   │
│   └───────────────────────────────┬────────────────────────────────┘   │
│                                   │ Native C++ SQLite Wrapper          │
│   ┌───────────────────────────────▼────────────────────────────────┐   │
│   │                      DATA STORAGE LAYER                        │   │
│   │   • Better-SQLite3 (High performance, WAL mode enabled)        │   │
│   │   • Automated Daily Local Backups (.bak / .sqlite)             │   │
│   │   • AES-256 Encrypted Google Drive & Cloud Object Storage Sync │   │
│   └────────────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────────────┘
```

### 1.1 Key Advantages over Legacy Architecture
1. **Dramatically Faster Startup & Lower Memory:** Modern bundle optimization and tree-shaking reduces app launch time from 5–8 seconds down to <1 second.
2. **Type Safety Across Full Stack:** 100% TypeScript with Zod validation eliminates runtime calculation and null-pointer bugs.
3. **SQLite WAL (Write-Ahead Logging):** Enables simultaneous background reporting queries without locking billing transactions at the counter.
4. **Modern, Accessible UI:** Clean ergonomics, high contrast support, full dark/light theme toggle, and keyboard-first navigation for cashiers.

---

## 2. Phased Development Roadmap

```mermaid
gantt
    title Desktop Billing Software Implementation Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1: Core Shell & DB
    Project Setup & Window Management    :p1_1, 2026-12-01, 7d
    SQLite Schema & Migration System    :p1_2, after p1_1, 7d
    section Phase 2: Master Data
    Parties & Address Management        :p2_1, after p1_2, 7d
    Items, Units & Barcode Catalog      :p2_2, after p2_1, 10d
    Tax Slabs & GST Engine Config       :p2_3, after p2_2, 5d
    section Phase 3: Sales & POS
    Sales Invoicing (Exclusive/Inclusive):p3_1, after p2_3, 10d
    High-Speed POS Terminal & Barcode   :p3_2, after p3_1, 8d
    Quotations, Orders & Challans       :p3_3, after p3_2, 7d
    section Phase 4: Purchase & Stock
    Purchase Bills & Vendor Debits      :p4_1, after p3_3, 8d
    Stock Valuation & Batch/Serial      :p4_2, after p4_1, 7d
    Manufacturing & BOM Module          :p4_3, after p4_2, 7d
    section Phase 5: Banking & Ledger
    Cash, Bank & Cheque Management      :p5_1, after p4_3, 7d
    Double-Entry Ledger & Journal       :p5_2, after p5_1, 8d
    section Phase 6: Compliance & Reports
    E-Way Bill & E-Invoice Integration  :p6_1, after p5_2, 7d
    51 Reports Suite & Financial P&L    :p6_2, after p6_1, 14d
    section Phase 7: Peripherals & Migration
    Thermal Printing & Hardware Drivers :p7_1, after p6_2, 7d
    1-Click Vyapar Migration & Backup   :p7_2, after p7_1, 7d
```

---

## 3. Phase Breakdown & Deliverables

### Phase 1: Core Foundation & Database Engine (Weeks 1–2)
- **Deliverables:**
  - Initialize Electron + Vite + React 19 + TypeScript template.
  - Implement SQLite 3 schema using `better-sqlite3` with Write-Ahead Logging (WAL).
  - Create database migration runner supporting automatic schema upgrades.
  - Build App Settings Registry storing all 390+ configuration toggles.
  - Multi-company database management (create, switch, backup).

### Phase 2: Master Data Management (Weeks 3–5)
- **Deliverables:**
  - **Parties Module:** Customers & Suppliers directory, GSTIN format validator, dual billing/shipping addresses, credit limits, party balance tracking.
  - **Items Module:** Products vs. Services, Base & Secondary Unit converter (e.g. 1 Box = 10 Pcs), HSN/SAC directory, MRP & Wholesale pricing.
  - **Tax Module:** 33 Indian GST tax codes, intra-state CGST+SGST split, inter-state IGST, and cess.

### Phase 3: Sales Engine & Rapid POS Terminal (Weeks 6–8)
- **Deliverables:**
  - **Sale Invoice Engine:** Exact calculation parity for inclusive/exclusive tax, discounts, cess, additional charges, and auto-roundoff.
  - **High-Speed POS Checkout:** 100% keyboard-navigable interface, continuous barcode scanner listening, bill hold/recall, cash tender calculation.
  - **Commercial Pipeline:** Quotation / Estimate, Sale Order, Delivery Challan, Sale Return (Credit Note), Proforma Invoice.
  - **Invoice Designer:** Configurable invoice print templates (A4, A5, Letter, 2-inch & 3-inch thermal rolls).

### Phase 4: Purchase, Inventory & Manufacturing (Weeks 9–11)
- **Deliverables:**
  - Purchase Bills, Purchase Orders, Debit Notes.
  - Batch Management (Batch No, Mfg Date, Expiry Date alerts).
  - Serial Number & IMEI tracker.
  - Multi-Warehouse / Store Management with inter-store stock transfers.
  - Bill of Materials (BOM) & Manufacturing assembly tracking.

### Phase 5: Banking, Cash & Payment Settlement (Weeks 12–13)
- **Deliverables:**
  - Payment-In and Payment-Out vouchers.
  - Bill-by-bill allocation engine (explicit linking + FIFO auto-allocation).
  - Multi-bank accounts, cash registers, and bank-to-bank transfers.
  - Cheque lifecycle management (Deposited, Cleared, Bounced).
  - Dynamic UPI QR code rendering on invoices.

### Phase 6: GST Compliance & Reports Suite (Weeks 14–16)
- **Deliverables:**
  - **Statutory GST:** E-Way Bill JSON generation, E-Invoicing (IRN generation and signed B2B QR code).
  - **Tax Filing Reports:** GSTR-1, GSTR-2, GSTR-3B, GSTR-9, HSN Summary.
  - **Financial Reports:** Profit & Loss Statement, Balance Sheet, Cash Flow, Trial Balance, Day Book, Bill-wise Profit.
  - **Stock & Party Reports:** Stock Summary, Batch Expiry, Party Statement, Receivables/Payables Aging.
  - **Export Engine:** Native Excel (`.xlsx`) and PDF vector generation.

### Phase 7: Hardware Peripherals, Migration & Cloud Sync (Weeks 17–18)
- **Deliverables:**
  - Direct raw ESC/POS thermal printing over USB, Serial, and Network (TCP/IP).
  - Barcode label printer formatting (TVS, Zebra, TSC).
  - **1-Click Vyapar Migration Engine:** Direct ingestion of `.vyp` files with automatic balance and stock reconciliation.
  - Tally XML bi-directional import/export.
  - Google Drive automated cloud backup integration.

---

## 4. Quality Assurance & Verification Gates

Each phase must satisfy the following completion criteria before progressing:
1. **Mathematical Accuracy Gate:** 100% calculation match with Vyapar across 1,000 synthetic test invoices (covering inclusive, exclusive, cess, and multi-discounts).
2. **Database Integrity Gate:** Zero orphan records; foreign key constraints strictly enforced; ACID compliance under abrupt process termination.
3. **Performance Benchmark:**
   - Cold app start: $< 1.5$ seconds.
   - Invoice creation & save: $< 25$ milliseconds.
   - 10,000-line report rendering: $< 200$ milliseconds.
4. **Data Portability Gate:** 100% data fidelity when importing existing Vyapar `.vyp` databases.
