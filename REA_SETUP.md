# REA (Reverse Engineer Anything) — Setup & Inspection Protocol

## 1. Overview
This document specifies the architecture, toolchain, and operational protocol of the **REA (Reverse Engineer Anything)** environment established to inspect and reverse-engineer the installed **Vyapar Billing Software** on Windows 11.

The primary objective is to extract 100% verified, ground-truth technical specifications—including database schemas, transaction state machines, tax calculation formulas, UI screen hierarchies, and business workflows—without altering or corrupting the installed system.

---

## 2. Environment & Toolchain

### 2.1 Host Environment
- **Operating System:** Windows 11 Home Single Language (64-bit)
- **Local Application Path:** `C:\Users\DEUS\AppData\Local\Programs\Vyaparapp\VyaparApp.exe`
- **Application Data Path:** `C:\Users\DEUS\AppData\Roaming\Vyaparapp\`
- **Database File Format:** SQLite 3 format (unencrypted `.vyp` archive)
- **Active Database Path:** `C:\Users\DEUS\AppData\Roaming\Vyaparapp\BusinessNames\8088224416.vyp`

### 2.2 Execution Runtime & Tooling
- **Python 3.13:** Primary automation engine for schema introspection, bundle extraction, and AST analysis.
- **Node.js v26.7.0 / npm:** Available for running JavaScript/TypeScript AST parsers and bundle de-obfuscation.
- **Python Libraries Installed:**
  - `uiautomation` (v2.0.29): UI Automation interface for Windows GUI inspection.
  - `pywinauto` (v0.6.9): Programmatic control and inspection of Win32/UIA elements.
  - `pywin32` / `ctypes`: Native Win32 API access (`user32.dll`, `gdi32.dll`, `kernel32.dll`).
  - `pillow` (v13.0.0): Image processing, inspection, and screenshot verification.
  - `mss` (v10.2.0): High-performance screen capture utility.
  - `sqlite3` (Standard Library): Direct relational querying with read-only URI enforcement.

---

## 3. Reverse-Engineering Methodology

REA operates on a dual-track reverse-engineering strategy:

```
                      ┌──────────────────────────────────────────────┐
                      │          Vyapar Billing Software             │
                      └──────────────────────┬───────────────────────┘
                                             │
                     ┌───────────────────────┴───────────────────────┐
                     ▼                                               ▼
         [ TRACK 1: Dynamic Inspection ]                [ TRACK 2: Static Analysis ]
         • Win32 / UIA Window Detection                 • Electron ASAR Introspection
         • Desktop Session Navigation                   • Webpack Bundle De-packaging
         • Screen & Component Hierarchy                 • SQLite Schema PRAGMA Queries
         • Real-Time Process Telemetry                  • Constant & Enum Extraction
                     │                                               │
                     └───────────────────────┬───────────────────────┘
                                             ▼
                      ┌──────────────────────────────────────────────┐
                      │    Ground-Truth Technical Specifications     │
                      │   (Schemas, Calculations, Workflows, APIs)   │
                      └──────────────────────────────────────────────┘
```

### 3.1 Track 1: Dynamic UI Inspection
1. **Desktop Isolation Handling:** 
   In Windows 11, background processes run on isolated virtual desktops (e.g. `exebox-...`). REA attaches to the interactive desktop (`WinSta0\default`) via `OpenDesktopW` and `SetThreadDesktop` within clean worker threads to access active application windows.
2. **GPU Hardware Acceleration Diagnostics:**
   Chromium/Electron applications utilize DirectComposition and DirectX swapchains. Standard GDI `PrintWindow` captures return blank/transparent buffers unless accelerated composition is hooked or inspected through UIAutomation accessibility trees.
3. **Control Tree Introspection:**
   UI elements, automation IDs, accessible roles, and bounding rectangles are mapped using `uiautomation.ControlFromHandle`.

### 3.2 Track 2: Static Archive & Code Analysis
1. **Electron ASAR Introspection:**
   Vyapar packages its core logic inside `resources\app.asar` (277 MB). REA uses custom binary stream parsers to decode the ASAR 16-byte header (`base_offset = 1407464`) and JSON directory manifest.
2. **Code Extraction:**
   Over 600 key application bundles, UI components (`UIComponent_jsx_*`), database abstraction layers (`DBManager_DALLayer_*`), and business logic files (`BizLogic_*`) were extracted to `rea_tools/extracted/` for direct syntactic analysis.
3. **Database Schema Extraction:**
   The primary `.vyp` file was verified to be a standard SQLite 3 database. REA extracted all 84 tables, column types, constraints, default values, and master records using read-only mode (`?mode=ro`).

---

## 4. Reusable REA Scripts in `rea_tools/`

The following custom scripts were developed and persist in the project directory:

| Script Name | Purpose | Execution Command |
|---|---|---|
| `inspect_db.py` | Connects to `.vyp` in read-only mode, extracts 84 table schemas, column data types, and row counts to `vyapar_db_schema.json`. | `python rea_tools\inspect_db.py` |
| `inspect_ui.py` | Detects Vyapar PIDs, identifies visible window handles, and grabs UIAutomation control trees. | `python rea_tools\inspect_ui.py` |
| `test_fresh_thread.py` | Binds to `WinSta0\default` to enumerate all interactive windows across the desktop. | `python rea_tools\test_fresh_thread.py` |
| `capture_vyapar.py` | Captures window boundaries and renders full buffer frames to `rea_tools\screenshots\`. | `python rea_tools\capture_vyapar.py` |
| `inspect_asar.py` | Parses ASAR archive headers and generates the 5,198-file catalog in `asar_manifest.json`. | `python rea_tools\inspect_asar.py` |
| `extract_app_modules.py` | Extracts 616 core JavaScript bundles, styles, and configurations to `rea_tools\extracted\`. | `python rea_tools\extract_app_modules.py` |
| `deep_analysis.py` | Extracts 390 business settings, tax slabs, units, chart of accounts, and master definitions. | `python rea_tools\deep_analysis.py` |
| `find_txn_types.py` / `dump_txn_block.py` | Recovers complete transaction type enums (IDs 1 through 83) from compiled runtime bundles. | `python rea_tools\dump_txn_block.py` |
| `categorize_reports.py` | Discovers and catalogs all 51 financial, GST, inventory, and party report components. | `python rea_tools\categorize_reports.py` |
| `print_txns.py` / `print_parties_items.py` | Dumps formatted column definitions for Transactions (91 cols), Items (42 cols), and Parties (34 cols). | `python rea_tools\print_txns.py` |

---

## 5. Non-Destructive Safety Rules & Compliance

To maintain 100% data integrity and ensure no interference with the user's business operations:
1. **Strict Read-Only Database Connections:** All SQLite connections enforce `file:<path>?mode=ro&immutable=1` URI parameters.
2. **Zero In-Memory Mutations:** No IPC calls, write transactions, or file mutations are sent to running Vyapar processes.
3. **No Synthetic Clicks or Keypresses:** REA tools do not simulate clicks or form submissions on active business records.
4. **Sandboxed Output:** All extracted assets, schemas, manifests, and logs are strictly confined to `rea_tools/` inside the billing software project repository.
