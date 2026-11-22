# Feature Inventory — Vyapar Billing Software

This document provides a comprehensive inventory of all features and capabilities identified in the reference application, grouped into 10 core functional domains.

---

## 1. Dashboard & Navigation

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `DASH-01` | **KPI Summary Metrics** | Top-level summary cards showing Total Sales, Total Purchases, You'll Receive (Debtors), You'll Pay (Creditors), Cash in Hand, and Bank Balance. | `components_dashboard_*` |
| `DASH-02` | **Sales & Purchase Graphs** | Visual trend charts showing weekly, monthly, and yearly sales vs. purchase volume. | `Utilities_GraphHelper_js` |
| `DASH-03` | **Quick Action Buttons** | One-click shortcut buttons on top header: `+ Add Sale`, `+ Add Purchase`, `+ Add More` (Estimate, Order, Expense, etc.). | `UIComponent_jsx_page-layout_*` |
| `DASH-04` | **Recent Transactions Feed** | Interactive Ag-Grid table displaying recent invoices, payments, and expenses with status pills (Paid, Unpaid, Partial). | `transaction-list-page_index_tsx` |
| `DASH-05` | **Stock Alert Widget** | Notification panel highlighting items that have reached or dropped below their minimum stock threshold. | `kb_items.item_min_stock_quantity` |
| `DASH-06` | **Global Search** | Universal search bar allowing instant search across Parties, Items, and Invoices. | `kb_fts_vtable` (FTS SQLite table) |
| `DASH-07` | **Multi-Company Switcher** | Dropdown header allowing users to manage, switch, or create separate companies. | `BusinessNames\company_list.json` |

---

## 2. Sales Operations & Invoicing

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `SALE-01` | **Sale Invoice (Tax Invoice)** | Standard GST-compliant B2B and B2C sales invoicing with itemized tax, discounts, and roundoff (`txn_type = 1`). | `TxnTypeConstant.TXN_TYPE_SALE` |
| `SALE-02` | **POS Billing Mode** | High-speed retail billing interface optimized for barcode scanning, quick quantity toggles, and instant cash tender (`txn_sub_type = 3`). | `TXN_SUB_TYPE_POS_SALE` |
| `SALE-03` | **Lite Sale** | Simplified lightweight invoice creation for quick counter sales (`txn_sub_type = 5`). | `TXN_SUB_TYPE_LITE_SALE` |
| `SALE-04` | **Estimate / Quotation** | Non-accounting commercial quote that does not alter stock or ledgers (`txn_type = 27`). Can be converted to Sale Invoice in 1 click. | `TXN_TYPE_ESTIMATE` |
| `SALE-05` | **Sale Order** | Order tracking pipeline (`txn_type = 24`) tracking pending, partially fulfilled, and completed customer orders. | `TXN_TYPE_SALE_ORDER` |
| `SALE-06` | **Delivery Challan** | Goods dispatch document (`txn_type = 30`) that reduces physical stock without creating a financial debt entry until converted to an invoice. | `TXN_TYPE_DELIVERY_CHALLAN` |
| `SALE-07` | **Sale Return / Credit Note** | Records returned goods (`txn_type = 21`), restocks inventory, and credits the customer's balance. | `TXN_TYPE_SALE_RETURN` |
| `SALE-08` | **Proforma Invoice** | Preliminary bill of sale sent to buyers in advance of goods shipment (`txn_type = 83`). | `TXN_TYPE_PROFORMA` |
| `SALE-09` | **Repeating Invoices** | Automated recurring invoice templates for subscriptions, rent, and retainer contracts. | `repeat_invoice_template` (Table) |
| `SALE-10` | **Fixed Asset Sale** | Dedicated transaction recording the disposal or sale of capitalized business assets (`txn_type = 60`). | `TXN_TYPE_SALE_FA` |
| `SALE-11` | **Custom Invoice Prefixes** | Multi-prefix support (e.g., `INV/26-27/001`, `RETAIL-01`) configured per company profile. | `kb_prefix` (Table) |
| `SALE-12` | **Multi-Payment Invoicing** | Split payment support on invoice generation (e.g., ₹500 Cash + ₹1,500 UPI + ₹3,000 Credit). | `txn_payment_mapping` (Table) |

---

## 3. Purchase Operations

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `PUR-01` | **Purchase Bill** | Inward purchase invoice recording supplier liability and increasing inventory stock (`txn_type = 2`). | `TxnTypeConstant.TXN_TYPE_PURCHASE` |
| `PUR-02` | **Purchase Order (PO)** | Formal procurement order (`txn_type = 28`) sent to vendors. Tracks open vs. fulfilled quantities. | `TXN_TYPE_PURCHASE_ORDER` |
| `PUR-03` | **Purchase Return / Debit Note** | Records goods returned to suppliers (`txn_type = 23`), deducting stock and debiting vendor balance. | `TXN_TYPE_PURCHASE_RETURN` |
| `PUR-04` | **OCR Purchase Scanner** | AI/OCR bill ingestion tool (`txn_sub_type = 4`) that scans vendor paper bills and auto-fills line items. | `TXN_SUB_TYPE_OCR_PURCHASE` |
| `PUR-05` | **Fixed Asset Purchase** | Capital expenditure purchases (`txn_type = 61`) creating assets on the Balance Sheet rather than expense ledgers. | `TXN_TYPE_PURCHASE_FA` |
| `PUR-06` | **ITC Eligibility Flagging** | Allows line-item and bill-level declaration of Input Tax Credit eligibility (Eligible, Ineligible, Blocked under Sec 17(5)). | `kb_transactions.txn_itc_applicable` |

---

## 4. Customer & Supplier Management (Parties)

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `PTY-01` | **Party Master Ledger** | Unified party directory storing Customers, Suppliers, or dual-role parties with current running balance. | `kb_names` (34 columns) |
| `PTY-02` | **GSTIN Verification** | Validates 15-character GSTIN structure, auto-detects State Code, and verifies business registration. | `kb_names.name_verified_gstin` |
| `PTY-03` | **Dual Address Support** | Independent storage of Billing Address and multiple Shipping/Consignee Addresses with PIN codes. | `name_shipping_address`, `pincode` |
| `PTY-04` | **Credit Limit Control** | Configurable credit ceiling with warning/blocking triggers when an invoice exceeds the limit. | `credit_limit`, `credit_limit_enabled` |
| `PTY-05` | **Party Categorization** | Hierarchical categorization of parties into custom business groups (Retail, Wholesale, VIP, Region). | `kb_party_groups` (Table) |
| `PTY-06` | **Party-Wise Custom Pricing** | Dynamic rate locking where an item's selling rate auto-populates based on the last price sold to that specific party. | `kb_party_item_rate` (Table) |
| `PTY-07` | **Automated Reminders** | Configurable payment reminder frequencies with WhatsApp and SMS template generation. | `frequency_of_payment_reminder` |
| `PTY-08` | **Bill-by-Bill Allocation** | Tracks outstanding balances at the specific invoice level rather than a single lump sum. | `kb_linked_transactions` |

---

## 5. Inventory & Stock Management

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `INV-01` | **Item / Service Directory** | Product master (`kb_items`, 42 cols) distinguishing between physical goods (`item_type = 1`) and services (`item_type = 2`). | `kb_items.item_type` |
| `INV-02` | **Multi-Unit Measurement** | Base units and secondary units with user-defined multiplier conversions (e.g., 1 Carton = 24 Bottles). | `kb_item_units`, `kb_item_units_mapping` |
| `INV-03` | **Batch Tracking** | Complete batch control with Batch Number, Manufacturing Date, and Expiry Date tracking. | `lineitem_batch_number`, `lineitem_expiry_date` |
| `INV-04` | **Serial / IMEI Tracking** | Individual piece tracking via unique Serial Number or IMEI for electronics and appliances. | `kb_serial_details`, `kb_serial_mapping` |
| `INV-05` | **Wholesale Price Tiers** | Dual-tier pricing allowing distinct Retail Price and Wholesale Price with Minimum Wholesale Quantity trigger. | `item_wholesale_price`, `item_min_wholesale_qty` |
| `INV-06` | **MRP & Margin Discounting** | Selling price calculation derived directly from Maximum Retail Price (MRP) and discount percentages. | `item_mrp`, `item_dis_on_mrp_for_sp` |
| `INV-07` | **Stock Adjustments** | Manual stock corrections for damage, loss, shrinkage, or audit reconciliations (`txn_type = 11, 12`). | `kb_item_adjustments` |
| `INV-08` | **Manufacturing & BOM** | Bill of Materials assembly module linking raw material consumption (`txn_type = 53`) to finished goods production (`txn_type = 52`). | `item_def_assembly`, `item_def_assembly_additional_costs` |
| `INV-09` | **Multi-Store / Warehouse** | Multi-location stock tracking with Store-to-Store Stock Transfers (`txn_type = 66`). | `stores`, `store_transactions` |
| `INV-10` | **Barcode Management** | Barcode generation, label printing, and instant scanning support for item codes. | `BARCODE_*` settings keys |

---

## 6. GST & Taxation Engine

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `TAX-01` | **GST Tax Code Directory** | Native support for all 33 Indian tax definitions (Exempt, Nil, 0.1%, 0.25%, 1.5%, 3%, 5%, 6%, 12%, 18%, 28%). | `kb_tax_code` (33 rows) |
| `TAX-02` | **Dual Split (CGST + SGST)** | Automated 50/50 split for Intra-State sales based on Company State vs. Place of Supply. | `kb_tax_mapping` (16 rows) |
| `TAX-03` | **Integrated GST (IGST)** | 100% IGST mapping for Inter-State transactions based on Place of Supply. | `txn_place_of_supply` |
| `TAX-04` | **Cess Engine** | Support for both Ad-Valorem percentage Cess and specific Per-Unit Cess (e.g., ₹1,000/ton). | `item_additional_cess_per_unit` |
| `TAX-05` | **Reverse Charge (RCM)** | Flagging transactions where tax liability shifts to the recipient under Section 9(3) or 9(4). | `txn_reverse_charge` |
| `TAX-06` | **Inclusive vs Exclusive Tax** | Configurable line-item calculation where item rate either includes tax or tax is added on top. | `item_tax_type`, `txn_tax_inclusive` |
| `TAX-07` | **TCS & TDS Engine** | Tax Collected at Source (`kb_tcs_tax_rates`) and Tax Deducted at Source (`tds_tax_rates`) calculations. | `txn_tcs_tax_amount`, `txn_tds_tax_amount` |
| `TAX-08` | **E-Way Bill Integration** | Captures Transporter ID, Vehicle Number, Distance, and Doc Date for invoices exceeding statutory limits. | `txn_eway_bill_number`, `txn_eway_bill_api_generated` |
| `TAX-09` | **E-Invoicing (IRN & QR)** | Generation and printing of 64-character Invoice Reference Number (IRN) and digitally signed B2B QR code. | `txn_irn_number`, `txn_einvoice_qr` |

---

## 7. Payments, Banking & Cash

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `PAY-01` | **Payment-In** | Inward cash/bank collection receipt (`txn_type = 3`) against customer outstanding balances. | `TXN_TYPE_CASHIN` |
| `PAY-02` | **Payment-Out** | Outward disbursement voucher (`txn_type = 4`) against supplier bills. | `TXN_TYPE_CASHOUT` |
| `PAY-03` | **Multi-Bank Management** | Ledger management for unlimited bank accounts with Account Number, Bank Name, and IFSC. | `kb_bank_accounts` (Table) |
| `PAY-04` | **Bank-to-Bank Transfer** | Contra voucher recording funds transferred between two internal bank accounts (`txn_type = 25`). | `TXN_TYPE_BANK_TO_BANK` |
| `PAY-05` | **Cash-in-Hand Drawer** | Physical cash register management with cash adjustment vouchers (`txn_type = 19, 20`). | `kb_cash_adjustments` |
| `PAY-06` | **Cheque Status Lifecycle** | Cheque lifecycle management (Deposited, Cleared, Bounced) with automatic ledger rollback on bounce. | `kb_cheque_status`, `TXN_TYPE_CHEQUE_TRANSFER` |
| `PAY-07` | **Dynamic UPI QR Code** | Renders dynamic UPI QR code on printed invoice linked directly to the business bank account. | `firm_upi_bank_account_number` |
| `PAY-08` | **Payment Gateway Integration**| Generates payment links via online payment gateways for customer collection. | `kb_payment_gateway`, `txn_paymentgateway_link` |

---

## 8. Accounting & Reports (51 Reports Catalog)

| Feature ID | Feature Name | Report Category | Description |
|---|---|---|---|
| `REP-01` | **Balance Sheet** | Financial Accounting | Real-time Statement of Financial Position showing Assets, Liabilities, and Equity. |
| `REP-02` | **Profit & Loss Statement** | Financial Accounting | Income Statement detailing Gross Profit, Operating Expenses, Other Income, and Net Profit. |
| `REP-03` | **Bill-Wise Profit & Loss** | Transaction Analysis | Calculates gross profit per individual invoice based on item purchase cost. |
| `REP-04` | **Day Book** | Audit & Daily Operations | Comprehensive chronological register of all transactions generated on a selected date. |
| `REP-05` | **Cash Flow Statement** | Financial Accounting | Breakdown of cash inflows and outflows across operating, investing, and financing heads. |
| `REP-06` | **Trial Balance** | Financial Accounting | Summary ledger balances confirming debit and credit equilibrium. |
| `REP-07` | **GSTR-1 Report** | Tax Compliance | Detailed report formatted for GST Portal upload covering B2B, B2CL, B2CS, and Credit Notes. |
| `REP-08` | **GSTR-2 Report** | Tax Compliance | Inward supply purchase register for ITC reconciliation with GSTR-2B. |
| `REP-09` | **GSTR-3B Report** | Tax Compliance | Monthly summary return detailing outward taxable supplies, eligible ITC, and tax payable. |
| `REP-10` | **GSTR-9 / 9A Report** | Tax Compliance | Annual GST audit report for regular and composition taxpayers. |
| `REP-11` | **Stock Summary Report** | Inventory | Comprehensive stock position report: Item Name, Opening Qty, Inward Qty, Outward Qty, Closing Qty, Stock Value. |
| `REP-12` | **Stock Detail Report** | Inventory | Chronological inventory ledger showing movement history for an individual item. |
| `REP-13` | **Item Batch Report** | Inventory | Stock tracking segmented by Batch Number, Manufacturing Date, and Expiration Date. |
| `REP-14` | **Item Serial Report** | Inventory | Serial number status tracking (In-Stock, Sold, Returned, Defective). |
| `REP-15` | **Party Statement** | Party Ledgers | Comprehensive ledger account statement for a customer or supplier with running debit/credit balance. |
| `REP-16` | **Party Aging Report** | Credit Management | Receivables and payables aging analysis partitioned by credit buckets (0-30, 31-60, 61-90, 90+ days). |
| `REP-17` | **Expense Category Report**| Financial Accounting | Detailed itemization of business expenses grouped by accounting category. |
| `REP-18` | **Bank Statement** | Treasury | Reconciled statement of all inflows and outflows for a selected bank account. |

---

## 9. Business Settings & Customization (390 Keys Engine)

| Domain | Key Setting Toggles | Description |
|---|---|---|
| **Printing & Invoicing** | `PRINTDUPLICATECOPYTEXT`, `VYAPAR.EXPANDTABLETOPRINTONWHOLEPAGE`, `VYAPAR.DEFALUTPRINTER` | Custom copy watermarks, thermal printer selection, table expansion, paper size selection (A4, A5, 2-inch, 3-inch). |
| **Tax Settings** | `VYAPAR.GSTENABLED`, `VYAPAR.ITEMWISETAXENABLED`, `VYAPAR.INCLUSIVEEXCLUSIVETAXONTRANSACTION` | Master GST toggle, item-level vs bill-level tax, default tax inclusive/exclusive behavior. |
| **Item Configuration** | `VYAPAR.ITEMBATCHNUMBERENABLED`, `VYAPAR.ADDITIONALCESSONITEMENABLED`, `VYAPAR.DISCOUNT_ON_MRP_ENABLED` | Enables batch tracking, serial tracking, MRP discounting, and wholesale pricing. |
| **Party Controls** | `VYAPAR.PARTYGROUP`, `VYAPAR.PARTYSHIPPINGADDRESSENABLED`, `credit_limit_enabled` | Enables party grouping, multiple shipping addresses, and credit limit blocks. |
| **Compliance** | `VYAPAR.EINVOICEENABLED`, `VYAPAR.ENABLEEWAYBILLNUMBER` | Integrates statutory E-Invoicing and E-Way Bill fields into invoice workflows. |
| **User Role Permissions** | `urp_users`, `urp_activity`, `urp_item_category_access` | Multi-user role permissions (Admin, Biller, Salesman, Accountant) restricting sensitive ledgers. |

---

## 10. Data Import, Export & Backup

| Feature ID | Feature Name | Description | Verification Source |
|---|---|---|---|
| `DAT-01` | **Direct `.vyp` Backup** | Complete single-file SQLite database backup carrying all transaction history, settings, and media. | `BusinessNames\8088224416.vyp` |
| `DAT-02` | **Scheduled Auto-Backup** | Automatic background backup triggered on app launch or exit at configurable intervals (Daily, Weekly). | `VYAPAR.AUTOBACKUPENABLED` |
| `DAT-03` | **Google Drive Cloud Backup** | Automated encrypted backup upload to the user's private Google Drive storage via OAuth2. | `googleapis` v130.0.0 dependency |
| `DAT-04` | **Tally XML Integration** | Direct export of Masters (Ledgers, Stock Items) and Vouchers (Sales, Purchases) into Tally-compliant XML. | `Utilities_TallyExportHelpers_js` |
| `DAT-05` | **Excel Bulk Item Import** | Spreadsheet ingestion parsing product name, HSN code, unit, cost, sale price, opening stock, and tax slab. | `BulkUpdateItemsHelper_ts` |
| `DAT-06` | **Excel Bulk Party Import** | Spreadsheet ingestion parsing customer/vendor names, phone numbers, addresses, and opening balances. | `PartyUtility_js` |
| `DAT-07` | **PDF Invoice Generation** | High-fidelity vector PDF generation for invoices, receipts, and reports with embedded fonts and signatures. | `ReportHTMLGenerator_*` |
