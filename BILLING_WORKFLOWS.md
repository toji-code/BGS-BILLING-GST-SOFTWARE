# Billing Workflows & Calculation Specifications

This document defines the mathematical calculation engine, lifecycle state machines, and operational transaction flows reverse-engineered from Vyapar's runtime bundles (`BizLogic_AccountInfo`, `salePurchaseContainer`, `default-features_e-invoicing`).

---

## 1. Sales Billing Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Estimate: Quotation Given (txn_type=27)
    Estimate --> SaleOrder: Customer Confirms (txn_type=24)
    SaleOrder --> DeliveryChallan: Dispatch Goods (txn_type=30)
    DeliveryChallan --> TaxInvoice: Generate Final Bill (txn_type=1)
    Estimate --> TaxInvoice: Direct Conversion (Skip Order/Challan)
    SaleOrder --> TaxInvoice: Direct Conversion (Skip Challan)
    TaxInvoice --> PaymentIn: Collect Payment (txn_type=3)
    TaxInvoice --> SaleReturn: Customer Returns Goods (txn_type=21)
    TaxInvoice --> Cancelled: Cancelled Invoice (txn_type=65)
    PaymentIn --> [*]: Settled
    SaleReturn --> [*]: Stock Returned & Credit Given
```

### 1.1 Step-by-Step Flow Description
1. **Estimate / Quotation (`TXN_TYPE_ESTIMATE = 27`):**
   - Issued to prospective buyers with prices, taxes, and terms.
   - **Accounting Impact:** None.
   - **Inventory Impact:** None.
2. **Sale Order (`TXN_TYPE_SALE_ORDER = 24`):**
   - Contractual commitment from buyer.
   - **Accounting Impact:** None.
   - **Inventory Impact:** Stock is flagged as "Reserved/Ordered", but physical quantity is not deducted.
3. **Delivery Challan (`TXN_TYPE_DELIVERY_CHALLAN = 30`):**
   - Accompanies goods during physical transit.
   - **Accounting Impact:** None (no receivable debt created).
   - **Inventory Impact:** Physical stock (`item_stock_quantity`) is deducted.
4. **Tax Invoice (`TXN_TYPE_SALE = 1`):**
   - Legally binding GST tax invoice.
   - **Accounting Impact:** Debits Party Receivable / Cash / Bank; Credits Sales Account; Credits GST Tax Payable (CGST+SGST or IGST).
   - **Inventory Impact:** Deducts physical stock (unless converted from a Delivery Challan that already deducted stock).
5. **Payment-In (`TXN_TYPE_CASHIN = 3`):**
   - Records incoming cash, cheque, or bank transfer against an unpaid or partial invoice.
   - **Accounting Impact:** Debits Cash / Bank; Credits Party Receivable.

---

## 2. Procurement & Purchase Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PurchaseOrder: Send PO to Vendor (txn_type=28)
    PurchaseOrder --> PurchaseBill: Inward Goods & Bill (txn_type=2)
    PurchaseBill --> PaymentOut: Disburse Funds (txn_type=4)
    PurchaseBill --> PurchaseReturn: Return Damaged Goods (txn_type=23)
    PaymentOut --> [*]: Supplier Balance Settled
    PurchaseReturn --> [*]: Stock Deducted & Debit Given
```

1. **Purchase Order (`TXN_TYPE_PURCHASE_ORDER = 28`):** Tracks pending supplier deliveries. No financial ledger entry.
2. **Purchase Bill (`TXN_TYPE_PURCHASE = 2`):** Increases inventory quantity and cost valuation. Debits Purchase Account and Input Tax Credit (ITC) ledger; Credits Supplier Payable.
3. **Payment-Out (`TXN_TYPE_CASHOUT = 4`):** Debits Supplier Payable; Credits Cash / Bank.
4. **Purchase Return / Debit Note (`TXN_TYPE_PURCHASE_RETURN = 23`):** Deducts stock and reduces supplier debt.

---

## 3. Mathematical Calculation Engine Specification

The following formulas are reverse-engineered directly from `BizLogic` bundles and represent the exact mathematical calculations required for 100% computational parity with Vyapar.

### 3.1 Line-Item Level Calculations

#### Notation:
- $Q$: Quantity (`quantity`)
- $R$: Base Price / Rate per unit (`priceperunit`)
- $D_{\%}$: Line discount percentage (`lineitem_discount_percent`)
- $D_{amt}$: Line discount fixed amount (`lineitem_discount_amount`)
- $T_{\%}$: GST tax rate percentage (`kb_tax_code.rate`, e.g., $18\%$)
- $C_{\%}$: Ad-valorem Cess percentage
- $C_{unit}$: Additional Cess per unit (`lineitem_additional_cess_per_unit`)

---

#### Case A: Exclusive Tax (`item_tax_type = 1` or `EXCLUSIVE`)
In Exclusive Tax mode, the quoted rate $R$ is strictly pre-tax.

1. **Gross Item Amount:**
   $$A_{gross} = Q \times R$$

2. **Discount Calculation:**
   $$\text{If percentage: } D = A_{gross} \times \left(\frac{D_{\%}}{100}\right)$$
   $$\text{If fixed amount: } D = D_{amt}$$

3. **Taxable Amount (Base for Tax Calculation):**
   $$A_{taxable} = A_{gross} - D$$

4. **GST Tax Calculation:**
   $$T = A_{taxable} \times \left(\frac{T_{\%}}{100}\right)$$
   - If Intra-State ($PlaceOfSupply == CompanyState$):
     $$CGST = \frac{T}{2}, \quad SGST = \frac{T}{2}$$
   - If Inter-State ($PlaceOfSupply \neq CompanyState$):
     $$IGST = T$$

5. **Cess Calculation:**
   $$Cess = \left[A_{taxable} \times \left(\frac{C_{\%}}{100}\right)\right] + (Q \times C_{unit})$$

6. **Line Item Total Amount:**
   $$Total_{line} = A_{taxable} + T + Cess$$

---

#### Case B: Inclusive Tax (`item_tax_type = 2` or `INCLUSIVE`)
In Inclusive Tax mode, the quoted rate $R$ already incorporates the base tax rate $T_{\%}$.

1. **Gross Item Amount (Tax-Inclusive):**
   $$A_{gross\_inc} = Q \times R$$

2. **Discount Calculation (on Inclusive Value):**
   $$D = A_{gross\_inc} \times \left(\frac{D_{\%}}{100}\right) \quad \text{or} \quad D = D_{amt}$$

3. **Net Inclusive Amount:**
   $$A_{net\_inc} = A_{gross\_inc} - D$$

4. **Taxable Amount (Back-Calculated Base):**
   $$A_{taxable} = \frac{A_{net\_inc}}{1 + \left(\frac{T_{\%}}{100}\right)}$$

5. **GST Tax Calculation (Extracted Tax):**
   $$T = A_{net\_inc} - A_{taxable}$$
   - If Intra-State:
     $$CGST = \frac{T}{2}, \quad SGST = \frac{T}{2}$$
   - If Inter-State:
     $$IGST = T$$

6. **Cess Calculation:**
   $$Cess = \left[A_{taxable} \times \left(\frac{C_{\%}}{100}\right)\right] + (Q \times C_{unit})$$

7. **Line Item Total Amount:**
   $$Total_{line} = A_{net\_inc} + Cess$$

---

### 3.2 Invoice / Bill Summary Calculations

1. **Subtotal Taxable Amount:**
   $$Total_{taxable} = \sum_{i=1}^{N} A_{taxable, i}$$

2. **Total GST Tax:**
   $$Total_{tax} = \sum_{i=1}^{N} T_i$$

3. **Total Cess:**
   $$Total_{cess} = \sum_{i=1}^{N} Cess_i$$

4. **Bill-Level Additional Charges ($AC_1, AC_2, AC_3$):**
   Additional charges (e.g. Shipping, Packaging) have their own taxable amounts and GST:
   $$Total_{AC} = \sum_{k=1}^{3} \left[AC_{base, k} + \left(AC_{base, k} \times \frac{AC_{tax\%, k}}{100}\right)\right]$$

5. **Bill-Level Cash Discount ($D_{bill}$):**
   If an overall invoice discount is applied:
   $$D_{bill} = Total_{taxable} \times \left(\frac{D_{bill\%}}{100}\right) \quad \text{or} \quad D_{bill\_amt}$$

6. **Gross Invoice Total (Pre-Roundoff):**
   $$Total_{raw} = Total_{taxable} + Total_{tax} + Total_{cess} + Total_{AC} - D_{bill}$$

7. **Automatic Round-Off Calculation:**
   $$Total_{final} = \text{round}(Total_{raw})$$
   $$RoundOffAmount = Total_{final} - Total_{raw} \quad (-0.50 \le RoundOffAmount \le +0.50)$$

8. **Balance Due Calculation:**
   $$BalanceDue = Total_{final} - AmountReceived$$

---

## 4. Bill-by-Bill Payment Allocation (FIFO vs. Explicit)

When a customer pays a lump-sum via Payment-In:
1. **Explicit Allocation:** The user checks specific invoices in the `kb_linked_transactions` modal, allocating exact partial or full payments.
2. **FIFO Auto-Allocation:** If unlinked, the payment auto-allocates to the oldest unpaid invoice based on `txn_date` and `txn_due_date`.
3. **Transaction Status State Machine:**
   - `txn_status = 1` (UNPAID): $AmountReceived == 0$
   - `txn_status = 2` (PARTIAL): $0 < AmountReceived < Total_{final}$
   - `txn_status = 3` (PAID): $AmountReceived == Total_{final}$
   - `txn_status = 4` (CANCELLED): Invoice voided, ledger and inventory reversed.
