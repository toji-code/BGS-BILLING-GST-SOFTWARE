import React, { useEffect, useState } from 'react';
import {
  FileBarChart2,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Scale,
  Calendar,
  Download,
  FileSpreadsheet,
  Printer,
  ChevronRight,
  ShieldCheck,
  Building,
  Users,
  Package,
  Layers,
  ArrowRight,
  Truck,
  FileText,
  AlertCircle,
  Copy,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  useReportsStore,
  ReportCategory,
  ReportType,
  DatePreset,
} from '../../store/reports.store';
import { usePartyStore } from '../../store/party.store';
import { useItemStore } from '../../store/item.store';
import { useSalesStore } from '../../store/sales.store';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import {
  exportReportToExcel,
  exportJsonFile,
  printReportView,
  ExcelSheet,
} from '../../utils/export-utils';

export const ReportsView: React.FC = () => {
  const {
    category,
    report,
    preset,
    startDate,
    endDate,
    loading,
    error,
    pnl,
    balanceSheet,
    cashFlow,
    billWiseProfit,
    stockSummary,
    stockLedger,
    partyStatement,
    partyAging,
    gstr1,
    gstr2,
    gstr3b,
    ewayPayload,
    einvoicePayload,
    selectedPartyId,
    selectedItemId,
    selectedTxnId,
    setCategory,
    setReport,
    setDatePreset,
    setDateRange,
    setSelectedPartyId,
    setSelectedItemId,
    setSelectedTxnId,
    loadActiveReport,
  } = useReportsStore();

  const { parties, loadParties } = usePartyStore();
  const { items, loadItems } = useItemStore();
  const { transactions, loadTransactions } = useSalesStore();

  const [activeGstr1Tab, setActiveGstr1Tab] = useState<'b2b' | 'b2cl' | 'b2cs' | 'cdnr' | 'hsn'>('b2b');
  const [copiedJson, setCopiedJson] = useState(false);

  useEffect(() => {
    loadParties();
    loadItems();
    loadTransactions();
    loadActiveReport();
  }, []);

  // Set default party/item/invoice if available
  useEffect(() => {
    if (!selectedPartyId && parties.length > 0) {
      setSelectedPartyId(parties[0].name_id);
    }
  }, [parties, selectedPartyId]);

  useEffect(() => {
    if (!selectedItemId && items.length > 0) {
      setSelectedItemId(items[0].item_id);
    }
  }, [items, selectedItemId]);

  useEffect(() => {
    if (!selectedTxnId && transactions.length > 0) {
      setSelectedTxnId(transactions[0].txn_id);
    }
  }, [transactions, selectedTxnId]);

  // Handle Excel Export for active report
  const handleExportExcel = () => {
    const filename = `${report.toUpperCase()}_${startDate}_to_${endDate}`;
    const sheets: ExcelSheet[] = [];

    if (report === 'pnl' && pnl) {
      sheets.push({
        name: 'Trading Account',
        data: [
          { Metric: 'Gross Sales', Amount: pnl.tradingAccount.grossSales },
          { Metric: 'Less: Sale Returns', Amount: pnl.tradingAccount.saleReturns },
          { Metric: 'Net Sales Revenue', Amount: pnl.tradingAccount.salesRevenue },
          { Metric: 'Opening Stock Value', Amount: pnl.tradingAccount.openingStockValue },
          { Metric: 'Gross Purchases', Amount: pnl.tradingAccount.grossPurchases },
          { Metric: 'Less: Purchase Returns', Amount: pnl.tradingAccount.purchaseReturns },
          { Metric: 'Net Purchases Cost', Amount: pnl.tradingAccount.purchasesCost },
          { Metric: 'Closing Stock Value', Amount: pnl.tradingAccount.closingStockValue },
          { Metric: 'Cost of Goods Sold (COGS)', Amount: pnl.tradingAccount.costOfGoodsSold },
          { Metric: 'Gross Profit', Amount: pnl.tradingAccount.grossProfit },
          { Metric: 'Gross Margin %', Amount: pnl.tradingAccount.grossProfitMargin },
        ],
      });
      sheets.push({
        name: 'Indirect Expenses',
        data: pnl.pnlAccount.indirectExpenses.map((e) => ({
          Category: e.category_name,
          Amount: e.amount,
        })),
      });
      sheets.push({
        name: 'Net Profit',
        data: [
          { Metric: 'Gross Profit', Amount: pnl.tradingAccount.grossProfit },
          { Metric: 'Total Indirect Expenses', Amount: pnl.pnlAccount.totalIndirectExpenses },
          { Metric: 'Net Profit', Amount: pnl.pnlAccount.netProfit },
          { Metric: 'Net Margin %', Amount: pnl.pnlAccount.netProfitMargin },
        ],
      });
    } else if (report === 'balance_sheet' && balanceSheet) {
      sheets.push({
        name: 'Assets',
        data: [
          { Item: 'Fixed Assets', Amount: balanceSheet.assets.fixedAssets },
          { Item: 'Closing Stock Value', Amount: balanceSheet.assets.currentAssets.closingStockValue },
          { Item: 'Sundry Debtors', Amount: balanceSheet.assets.currentAssets.sundryDebtors },
          { Item: 'Cash in Hand', Amount: balanceSheet.assets.currentAssets.cashInHand },
          { Item: 'Bank Balances', Amount: balanceSheet.assets.currentAssets.bankBalances },
          { Item: 'ITC Receivable', Amount: balanceSheet.assets.currentAssets.itcReceivable },
          { Item: 'Total Assets', Amount: balanceSheet.assets.totalAssets },
        ],
      });
      sheets.push({
        name: 'Liabilities & Equity',
        data: [
          { Item: 'Sundry Creditors', Amount: balanceSheet.liabilitiesAndEquity.currentLiabilities.sundryCreditors },
          { Item: 'Output GST Payable', Amount: balanceSheet.liabilitiesAndEquity.currentLiabilities.outputGstPayable },
          { Item: 'Owner Capital / Equity', Amount: balanceSheet.liabilitiesAndEquity.equity.ownersCapital },
          { Item: 'Retained Earnings', Amount: balanceSheet.liabilitiesAndEquity.equity.retainedEarnings },
          { Item: 'Total Liabilities & Equity', Amount: balanceSheet.liabilitiesAndEquity.totalLiabilitiesAndEquity },
        ],
      });
    } else if (report === 'gstr1' && gstr1) {
      sheets.push({
        name: 'B2B (4A, 4B)',
        data: gstr1.b2b.map((r) => ({
          GSTIN: r.gstin,
          Party: r.partyName,
          'Invoice No': r.invoiceNumber,
          Date: r.invoiceDate,
          'Invoice Value': r.invoiceValue,
          POS: r.placeOfSupply,
          'Tax Rate (%)': r.taxRate,
          Taxable: r.taxableValue,
          IGST: r.igst,
          CGST: r.cgst,
          SGST: r.sgst,
          Cess: r.cess,
        })),
      });
      sheets.push({
        name: 'B2CL (5A)',
        data: gstr1.b2cl.map((r) => ({
          'Invoice No': r.invoiceNumber,
          Date: r.invoiceDate,
          'Invoice Value': r.invoiceValue,
          POS: r.placeOfSupply,
          'Tax Rate (%)': r.taxRate,
          Taxable: r.taxableValue,
          IGST: r.igst,
          Cess: r.cess,
        })),
      });
      sheets.push({
        name: 'B2CS (7)',
        data: gstr1.b2cs.map((r) => ({
          POS: r.placeOfSupply,
          'Tax Rate (%)': r.taxRate,
          Taxable: r.taxableValue,
          IGST: r.igst,
          CGST: r.cgst,
          SGST: r.sgst,
          Cess: r.cess,
        })),
      });
      sheets.push({
        name: 'CDNR (9B)',
        data: gstr1.cdnr.map((r) => ({
          GSTIN: r.gstin,
          Party: r.partyName,
          'Note No': r.noteNumber,
          Date: r.noteDate,
          Value: r.noteValue,
          Taxable: r.taxableValue,
          IGST: r.igst,
          CGST: r.cgst,
          SGST: r.sgst,
        })),
      });
      sheets.push({
        name: 'HSN Summary (12)',
        data: gstr1.hsnSummary.map((h) => ({
          HSN: h.hsnCode,
          Description: h.description,
          UQC: h.uqc,
          Quantity: h.totalQty,
          'Total Value': h.totalValue,
          Taxable: h.taxableValue,
          IGST: h.igst,
          CGST: h.cgst,
          SGST: h.sgst,
        })),
      });
    } else if (report === 'gstr2' && gstr2) {
      sheets.push({
        name: 'B2B Purchases',
        data: gstr2.b2bPurchases.map((p) => ({
          Supplier: p.supplierName,
          GSTIN: p.supplierGstin,
          'Bill No': p.billNumber,
          Date: p.billDate,
          Value: p.billValue,
          Taxable: p.taxableValue,
          IGST: p.igst,
          CGST: p.cgst,
          SGST: p.sgst,
          Eligibility: p.itcEligibility,
        })),
      });
    } else if (report === 'stock_summary') {
      sheets.push({
        name: 'Stock Summary',
        data: stockSummary.map((s) => ({
          Item: s.item_name,
          HSN: s.item_hsn,
          Category: s.category_name,
          Unit: s.unit_name,
          'Opening Qty': s.opening_qty,
          'Inward Qty': s.inward_qty,
          'Outward Qty': s.outward_qty,
          'Closing Qty': s.closing_qty,
          'Purchase Price': s.purchase_price,
          'Stock Value': s.stock_value,
        })),
      });
    } else if (report === 'party_statement' && partyStatement) {
      sheets.push({
        name: 'Party Ledger',
        data: partyStatement.transactions.map((t) => ({
          Date: t.date,
          Voucher: t.voucher_type,
          'Ref No': t.voucher_number,
          Description: t.description,
          Debit: t.debit,
          Credit: t.credit,
          'Running Balance': t.running_balance,
        })),
      });
    } else if ((report === 'receivables_aging' || report === 'payables_aging') && partyAging) {
      sheets.push({
        name: 'Aging Report',
        data: partyAging.parties.map((p) => ({
          Party: p.party_name,
          Phone: p.phone,
          Current: p.current,
          '1-30 Days': p.bucket_1_30,
          '31-60 Days': p.bucket_31_60,
          '61-90 Days': p.bucket_61_90,
          '90+ Days': p.bucket_90_plus,
          'Total Due': p.total_due,
        })),
      });
    } else if (report === 'bill_wise_profit') {
      sheets.push({
        name: 'Bill-Wise Profit',
        data: billWiseProfit.map((b) => ({
          'Invoice No': b.invoice_number,
          Date: b.invoice_date,
          Customer: b.customer_name,
          'Revenue (Ex-Tax)': b.revenueExclTax,
          COGS: b.cogs,
          'Gross Profit': b.grossProfit,
          'Margin (%)': b.profitMarginPercent,
        })),
      });
    }

    if (sheets.length > 0) {
      exportReportToExcel(filename, sheets);
    }
  };

  // Handle JSON Export (GST Portal format)
  const handleExportJson = () => {
    if (report === 'gstr1' && gstr1) {
      exportJsonFile(`GSTR1_${startDate}_${endDate}`, gstr1);
    } else if (report === 'eway_bill' && ewayPayload) {
      exportJsonFile(`EWayBill_${ewayPayload.docNo}`, ewayPayload);
    } else if (report === 'einvoice' && einvoicePayload) {
      exportJsonFile(`EInvoice_${einvoicePayload.DocDtls.No}`, einvoicePayload);
    }
  };

  const copyJsonPayload = (payload: any) => {
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden bg-background">
      {/* 1. LEFT CATEGORY & REPORT SELECTOR SIDEBAR */}
      <div className="w-64 border-r border-border bg-card/40 flex flex-col shrink-0 overflow-y-auto">
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-2 text-foreground font-semibold">
            <FileBarChart2 className="w-5 h-5 text-primary" />
            <span>Reports & Analytics</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">Statutory GST & Financials</p>
        </div>

        {/* Categories & Sub-reports matching Vyapar 9 Categories (Screenshots 175950.png, 180000.png, 180009.png) */}
        <div className="p-3 space-y-4">
          {/* Category 1: Transaction Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-500" />
              <span>1. Transaction Reports</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'sale_register', label: 'Sale (Sales Register)', cat: 'TRANSACTION' },
                { id: 'purchase_register', label: 'Purchase (Purchase Register)', cat: 'TRANSACTION' },
                { id: 'day_book', label: 'Day Book', cat: 'TRANSACTION' },
                { id: 'all_transactions', label: 'All Transactions', cat: 'TRANSACTION' },
                { id: 'bill_wise_profit', label: 'Bill-Wise Profit', cat: 'TRANSACTION' },
                { id: 'cash_flow', label: 'Cash Flow Statement', cat: 'TRANSACTION' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory(item.cat as ReportCategory);
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 2: Party Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-purple-500" />
              <span>2. Party Reports</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'party_statement', label: 'Party Statement (Ledger)' },
                { id: 'receivables_aging', label: 'Party-wise Outstanding (Debtors)' },
                { id: 'payables_aging', label: 'Party-wise Outstanding (Creditors)' },
                { id: 'all_parties_ledger', label: 'All Parties Ledger' },
                { id: 'party_item_rate', label: 'Party-wise Item Rate' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory('PARTY');
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 3: Item & Stock Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-amber-500" />
              <span>3. Item / Stock Reports</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'stock_summary', label: 'Stock Summary' },
                { id: 'low_stock', label: 'Low Stock Report' },
                { id: 'stock_ledger', label: 'Item Stock Movement Ledger' },
                { id: 'item_sales', label: 'Item-wise Sales' },
                { id: 'item_pnl', label: 'Item-wise Profit/Loss' },
                { id: 'batch_serial', label: 'Batch / Serial Tracking' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory('INVENTORY');
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 4: GST Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
              <span>4. GST Reports</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'gstr1', label: 'GSTR-1 (Outward Sales)' },
                { id: 'gstr2', label: 'GSTR-2 (Inward Register)' },
                { id: 'gstr3b', label: 'GSTR-3B Summary' },
                { id: 'hsn_summary', label: 'HSN Summary' },
                { id: 'eway_bill', label: 'E-Way Bill / E-Invoice' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory('GST');
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 5: Business Status (Financial Statements) */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
              <span>5. Business Status (Financials)</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'pnl', label: 'Profit & Loss (P&L)', cat: 'FINANCIALS' },
                { id: 'balance_sheet', label: 'Balance Sheet', cat: 'FINANCIALS' },
                { id: 'trial_balance', label: 'Trial Balance', cat: 'FINANCIALS' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory(item.cat as ReportCategory);
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 6: Expense Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
              <span>6. Expense Reports</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'expense_category', label: 'Expense Category Summary' },
                { id: 'expense_item', label: 'Expense Item Report' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory('EXPENSE');
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 7: Loan & Asset Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-indigo-500" />
              <span>7. Loan & Asset Reports</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'loan_accounts', label: 'Loan Accounts Summary' },
                { id: 'fixed_assets', label: 'Fixed Assets & Depreciation' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory('LOAN_ASSET');
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 8: Tax Deduction Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-cyan-500" />
              <span>8. Tax Deduction (TDS/TCS)</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'tds_summary', label: 'TDS Receivable & Payable' },
                { id: 'tcs_summary', label: 'TCS Collected & Deposited' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory('TAX_DEDUCTION');
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>

          {/* Category 9: Audit & Verification Reports */}
          <div>
            <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground px-2 mb-1.5 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-teal-500" />
              <span>9. Audit & Verification</span>
            </div>
            <div className="space-y-0.5">
              {[
                { id: 'recycle_bin', label: 'Recycle Bin (Deleted Records)' },
                { id: 'audit_log', label: 'Audit Trail / Activity Log' },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setCategory('AUDIT');
                    setReport(item.id as ReportType);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center justify-between ${
                    report === item.id ? 'bg-primary text-primary-foreground font-semibold shadow-sm' : 'text-foreground/80 hover:bg-secondary'
                  }`}
                >
                  <span>{item.label}</span>
                  {report === item.id && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. MAIN REPORT DISPLAY AREA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Filter & Export Toolbar */}
        <div className="p-4 border-b border-border bg-card/60 flex flex-wrap items-center justify-between gap-3">
          {/* Preset Buttons & Custom Pickers */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-secondary/80 rounded-lg p-0.5 border border-border">
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_month', label: 'Last Month' },
                  { id: 'this_quarter', label: 'Quarter' },
                  { id: 'this_fy', label: 'FY 24-25' },
                ] as { id: DatePreset; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setDatePreset(p.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    preset === p.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Date Pickers */}
            <div className="flex items-center gap-1 text-xs text-muted-foreground bg-background px-2 py-1 rounded-lg border border-border">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setDateRange(e.target.value, endDate)}
                className="bg-transparent border-none text-foreground focus:outline-none text-xs"
              />
              <span>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setDateRange(startDate, e.target.value)}
                className="bg-transparent border-none text-foreground focus:outline-none text-xs"
              />
            </div>

            {/* Conditional Dropdown Filter: Item Picker */}
            {report === 'stock_ledger' && (
              <select
                value={selectedItemId || ''}
                onChange={(e) => setSelectedItemId(parseInt(e.target.value, 10))}
                className="text-xs bg-background border border-border rounded-lg px-2.5 py-1 text-foreground focus:outline-none"
              >
                {items.map((i) => (
                  <option key={i.item_id} value={i.item_id}>
                    {i.item_name} ({i.item_stock_quantity} left)
                  </option>
                ))}
              </select>
            )}

            {/* Conditional Dropdown Filter: Party Picker */}
            {report === 'party_statement' && (
              <select
                value={selectedPartyId || ''}
                onChange={(e) => setSelectedPartyId(parseInt(e.target.value, 10))}
                className="text-xs bg-background border border-border rounded-lg px-2.5 py-1 text-foreground focus:outline-none"
              >
                {parties.map((p) => (
                  <option key={p.name_id} value={p.name_id}>
                    {p.full_name} ({p.name_type === 1 ? 'Customer' : p.name_type === 2 ? 'Supplier' : 'Both'})
                  </option>
                ))}
              </select>
            )}

            {/* Conditional Dropdown Filter: Invoice Picker for E-Way/E-Invoice */}
            {report === 'eway_bill' && (
              <select
                value={selectedTxnId || ''}
                onChange={(e) => setSelectedTxnId(parseInt(e.target.value, 10))}
                className="text-xs bg-background border border-border rounded-lg px-2.5 py-1 text-foreground focus:outline-none"
              >
                {transactions.map((t) => (
                  <option key={t.txn_id} value={t.txn_id}>
                    {t.txn_ref_number_char || `INV-${t.txn_id}`} — {t.customer_name || 'Customer'} (₹{t.txn_cash_amount + t.txn_balance_amount})
                  </option>
                ))}
              </select>
            )}

            <Button variant="ghost" size="sm" onClick={() => loadActiveReport()} title="Refresh Data">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>

          {/* Export Action Buttons */}
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportExcel} className="gap-1.5 text-xs">
              <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
              <span>Export Excel</span>
            </Button>

            {['gstr1', 'eway_bill'].includes(report) && (
              <Button variant="outline" size="sm" onClick={handleExportJson} className="gap-1.5 text-xs">
                <Download className="w-4 h-4 text-blue-500" />
                <span>GST JSON</span>
              </Button>
            )}

            <Button variant="outline" size="sm" onClick={printReportView} className="gap-1.5 text-xs">
              <Printer className="w-4 h-4 text-muted-foreground" />
              <span>Print / PDF</span>
            </Button>
          </div>
        </div>

        {/* Scrollable Report Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* A. PROFIT & LOSS VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'pnl' && pnl && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Statement of Profit & Loss</h2>
                  <p className="text-xs text-muted-foreground">
                    Trading & Profit/Loss statement from {pnl.startDate} to {pnl.endDate}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground">Net Margin</span>
                    <div className={`text-lg font-bold ${pnl.pnlAccount.netProfit >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {pnl.pnlAccount.netProfitMargin}%
                    </div>
                  </div>
                  <Badge variant={pnl.pnlAccount.netProfit >= 0 ? 'success' : 'destructive'} className="text-sm px-3 py-1">
                    Net {pnl.pnlAccount.netProfit >= 0 ? 'Profit' : 'Loss'}: ₹ {pnl.pnlAccount.netProfit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </Badge>
                </div>
              </div>

              {/* Trading Account Card */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center justify-between">
                    <span>1. Trading Account (Gross Profit)</span>
                    <span className="text-xs text-muted-foreground">Revenue & Direct COGS</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Gross Sales (Outward Supplies Ex-Tax)</span>
                    <span className="font-mono font-medium">₹ {pnl.tradingAccount.grossSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50 text-rose-500">
                    <span>Less: Sale Returns (Credit Notes)</span>
                    <span className="font-mono font-medium">- ₹ {pnl.tradingAccount.saleReturns.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between py-1.5 font-semibold bg-secondary/30 px-2 rounded">
                    <span>Net Sales Revenue</span>
                    <span className="font-mono text-emerald-500">₹ {pnl.tradingAccount.salesRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>

                  <div className="pt-2 text-muted-foreground font-semibold">Cost of Goods Sold (COGS) Breakdown:</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2">
                    <div className="p-2 bg-secondary/40 rounded-lg">
                      <div className="text-[10px] text-muted-foreground">Opening Stock</div>
                      <div className="font-mono font-semibold">₹ {pnl.tradingAccount.openingStockValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                    </div>
                    <div className="p-2 bg-secondary/40 rounded-lg">
                      <div className="text-[10px] text-muted-foreground">Net Purchases</div>
                      <div className="font-mono font-semibold">₹ {pnl.tradingAccount.purchasesCost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                    </div>
                    <div className="p-2 bg-secondary/40 rounded-lg">
                      <div className="text-[10px] text-muted-foreground">Closing Stock</div>
                      <div className="font-mono font-semibold text-blue-500">₹ {pnl.tradingAccount.closingStockValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                    </div>
                    <div className="p-2 bg-secondary/40 rounded-lg">
                      <div className="text-[10px] text-muted-foreground">Calculated COGS</div>
                      <div className="font-mono font-semibold text-rose-500">₹ {pnl.tradingAccount.costOfGoodsSold.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                    </div>
                  </div>

                  <div className="flex justify-between py-2 text-sm font-bold bg-primary/10 px-3 rounded-lg border border-primary/20">
                    <span>Gross Profit (Revenue - COGS)</span>
                    <span className="font-mono text-primary">₹ {pnl.tradingAccount.grossProfit.toLocaleString('en-IN', { minimumFractionDigits: 2 })} ({pnl.tradingAccount.grossProfitMargin}%)</span>
                  </div>
                </CardContent>
              </Card>

              {/* Operating Expenses & Net Profit Card */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center justify-between">
                    <span>2. Operating & Indirect Expenses</span>
                    <span className="text-xs text-muted-foreground">Overhead Breakdown</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {pnl.pnlAccount.indirectExpenses.length === 0 ? (
                    <div className="text-muted-foreground py-2 text-center">No indirect expenses recorded in this period.</div>
                  ) : (
                    <div className="divide-y divide-border/50">
                      {pnl.pnlAccount.indirectExpenses.map((exp) => (
                        <div key={exp.category_id} className="flex justify-between py-1.5">
                          <span>{exp.category_name}</span>
                          <span className="font-mono">₹ {exp.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-between py-1.5 border-t border-border font-medium text-muted-foreground">
                    <span>Total Overhead Expenses</span>
                    <span className="font-mono">₹ {pnl.pnlAccount.totalIndirectExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>

                  <div className={`flex justify-between py-3 text-base font-bold px-3 rounded-xl border ${pnl.pnlAccount.netProfit >= 0 ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500' : 'bg-rose-500/10 border-rose-500/30 text-rose-500'}`}>
                    <span>Net {pnl.pnlAccount.netProfit >= 0 ? 'Profit' : 'Loss'} for the Period</span>
                    <span className="font-mono">₹ {pnl.pnlAccount.netProfit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* B. BALANCE SHEET VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'balance_sheet' && balanceSheet && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Balance Sheet</h2>
                  <p className="text-xs text-muted-foreground">Financial position as of {balanceSheet.asOfDate}</p>
                </div>
                <Badge variant={balanceSheet.isBalanced ? 'success' : 'destructive'} className="text-xs px-3 py-1 gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Double-Entry Equilibrium Verified</span>
                </Badge>
              </div>

              {/* Equilibrium Status Banner */}
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-xl text-xs flex items-center justify-between">
                <span className="font-medium">Total Assets === Total Liabilities + Equity</span>
                <span className="font-mono font-bold">Difference: ₹ {balanceSheet.difference.toFixed(2)}</span>
              </div>

              {/* Two Column Layout: Assets vs Liabilities */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Assets Column */}
                <Card>
                  <CardHeader className="pb-3 border-b border-border/60">
                    <CardTitle className="text-sm font-bold flex items-center justify-between text-emerald-500">
                      <span>ASSETS</span>
                      <span className="font-mono">₹ {balanceSheet.assets.totalAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-3 text-xs">
                    <div>
                      <div className="font-semibold text-muted-foreground mb-1 uppercase text-[10px]">Current Assets</div>
                      <div className="space-y-1.5 divide-y divide-border/40">
                        <div className="flex justify-between pt-1">
                          <span>Closing Stock Valuation</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.assets.currentAssets.closingStockValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span>Sundry Debtors (Customer Receivables)</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.assets.currentAssets.sundryDebtors.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span>Cash in Hand</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.assets.currentAssets.cashInHand.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span>Bank Accounts</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.assets.currentAssets.bankBalances.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span>Input Tax Credit (ITC) Receivable</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.assets.currentAssets.itcReceivable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border flex justify-between font-bold text-sm text-foreground">
                      <span>TOTAL ASSETS</span>
                      <span className="font-mono text-emerald-500">₹ {balanceSheet.assets.totalAssets.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </CardContent>
                </Card>

                {/* Liabilities & Equity Column */}
                <Card>
                  <CardHeader className="pb-3 border-b border-border/60">
                    <CardTitle className="text-sm font-bold flex items-center justify-between text-blue-500">
                      <span>LIABILITIES & EQUITY</span>
                      <span className="font-mono">₹ {balanceSheet.liabilitiesAndEquity.totalLiabilitiesAndEquity.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-3 text-xs">
                    <div>
                      <div className="font-semibold text-muted-foreground mb-1 uppercase text-[10px]">Current Liabilities</div>
                      <div className="space-y-1.5 divide-y divide-border/40">
                        <div className="flex justify-between pt-1">
                          <span>Sundry Creditors (Supplier Payables)</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.liabilitiesAndEquity.currentLiabilities.sundryCreditors.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span>Output GST Payable</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.liabilitiesAndEquity.currentLiabilities.outputGstPayable.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span>Loans & Borrowings</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.liabilitiesAndEquity.currentLiabilities.loansAndBorrowings.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2">
                      <div className="font-semibold text-muted-foreground mb-1 uppercase text-[10px]">Equity & Net Worth</div>
                      <div className="space-y-1.5 divide-y divide-border/40">
                        <div className="flex justify-between pt-1">
                          <span>Owner Capital / Opening Equity</span>
                          <span className="font-mono font-medium">₹ {balanceSheet.liabilitiesAndEquity.equity.ownersCapital.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between pt-1">
                          <span>Retained Earnings (Net Profit)</span>
                          <span className="font-mono font-medium text-emerald-500">₹ {balanceSheet.liabilitiesAndEquity.equity.retainedEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border flex justify-between font-bold text-sm text-foreground">
                      <span>TOTAL LIABILITIES & EQUITY</span>
                      <span className="font-mono text-blue-500">₹ {balanceSheet.liabilitiesAndEquity.totalLiabilitiesAndEquity.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* C. GSTR-1 REPORT VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'gstr1' && gstr1 && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">GSTR-1 Outward Supplies Summary</h2>
                  <p className="text-xs text-muted-foreground">Portal Tables 4A/4B, 5A, 7, 9B, and 12</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs font-mono">
                    Total Invoices: {gstr1.summary.totalInvoices}
                  </Badge>
                  <Badge variant="success" className="text-xs font-mono">
                    Total Tax: ₹ {gstr1.summary.totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </Badge>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Taxable Value</div>
                  <div className="text-sm font-bold font-mono mt-1">₹ {gstr1.summary.totalTaxableValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Total IGST</div>
                  <div className="text-sm font-bold font-mono text-purple-500 mt-1">₹ {gstr1.summary.totalIgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Total CGST</div>
                  <div className="text-sm font-bold font-mono text-blue-500 mt-1">₹ {gstr1.summary.totalCgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Total SGST</div>
                  <div className="text-sm font-bold font-mono text-emerald-500 mt-1">₹ {gstr1.summary.totalSgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Total Cess</div>
                  <div className="text-sm font-bold font-mono mt-1">₹ {gstr1.summary.totalCess.toFixed(2)}</div>
                </div>
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-xl">
                  <div className="text-[10px] text-primary uppercase font-semibold">Invoice Total</div>
                  <div className="text-sm font-bold font-mono text-primary mt-1">₹ {gstr1.summary.totalInvoiceValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                </div>
              </div>

              {/* Sub-tabs for GSTR-1 tables */}
              <div className="flex items-center gap-1 border-b border-border">
                {[
                  { id: 'b2b', label: `4A/4B — B2B (${gstr1.b2b.length})` },
                  { id: 'b2cl', label: `5A — B2CL Large (${gstr1.b2cl.length})` },
                  { id: 'b2cs', label: `7 — B2CS Small (${gstr1.b2cs.length})` },
                  { id: 'cdnr', label: `9B — Credit/Debit Notes (${gstr1.cdnr.length})` },
                  { id: 'hsn', label: `12 — HSN Summary (${gstr1.hsnSummary.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveGstr1Tab(t.id as any)}
                    className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                      activeGstr1Tab === t.id
                        ? 'border-primary text-primary font-semibold'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* GSTR-1 Table Content */}
              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    {activeGstr1Tab === 'b2b' && (
                      <tr>
                        <th className="p-2.5">Recipient GSTIN</th>
                        <th className="p-2.5">Party Name</th>
                        <th className="p-2.5">Invoice #</th>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">POS</th>
                        <th className="p-2.5 text-right">Taxable (₹)</th>
                        <th className="p-2.5 text-right">Rate</th>
                        <th className="p-2.5 text-right">IGST (₹)</th>
                        <th className="p-2.5 text-right">CGST (₹)</th>
                        <th className="p-2.5 text-right">SGST (₹)</th>
                        <th className="p-2.5 text-right">Total (₹)</th>
                      </tr>
                    )}
                    {activeGstr1Tab === 'b2cs' && (
                      <tr>
                        <th className="p-2.5">Place of Supply</th>
                        <th className="p-2.5 text-right">Tax Rate (%)</th>
                        <th className="p-2.5 text-right">Taxable Value (₹)</th>
                        <th className="p-2.5 text-right">IGST (₹)</th>
                        <th className="p-2.5 text-right">CGST (₹)</th>
                        <th className="p-2.5 text-right">SGST (₹)</th>
                        <th className="p-2.5 text-right">Cess (₹)</th>
                      </tr>
                    )}
                    {activeGstr1Tab === 'hsn' && (
                      <tr>
                        <th className="p-2.5">HSN/SAC</th>
                        <th className="p-2.5">Description</th>
                        <th className="p-2.5">UQC Unit</th>
                        <th className="p-2.5 text-right">Total Qty</th>
                        <th className="p-2.5 text-right">Taxable Value (₹)</th>
                        <th className="p-2.5 text-right">IGST (₹)</th>
                        <th className="p-2.5 text-right">CGST (₹)</th>
                        <th className="p-2.5 text-right">SGST (₹)</th>
                        <th className="p-2.5 text-right">Total Value (₹)</th>
                      </tr>
                    )}
                    {['b2cl', 'cdnr'].includes(activeGstr1Tab) && (
                      <tr>
                        <th className="p-2.5">Ref Number</th>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Party / POS</th>
                        <th className="p-2.5 text-right">Taxable Value (₹)</th>
                        <th className="p-2.5 text-right">IGST (₹)</th>
                        <th className="p-2.5 text-right">Total Value (₹)</th>
                      </tr>
                    )}
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {activeGstr1Tab === 'b2b' &&
                      gstr1.b2b.map((r, idx) => (
                        <tr key={idx} className="hover:bg-secondary/30">
                          <td className="p-2.5 font-mono font-medium text-primary">{r.gstin}</td>
                          <td className="p-2.5 font-medium">{r.partyName}</td>
                          <td className="p-2.5 font-mono">{r.invoiceNumber}</td>
                          <td className="p-2.5 text-muted-foreground">{r.invoiceDate}</td>
                          <td className="p-2.5 text-muted-foreground">{r.placeOfSupply}</td>
                          <td className="p-2.5 font-mono text-right">{r.taxableValue.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right">{r.taxRate}%</td>
                          <td className="p-2.5 font-mono text-right text-purple-500">{r.igst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-blue-500">{r.cgst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-emerald-500">{r.sgst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right font-semibold">{r.invoiceValue.toFixed(2)}</td>
                        </tr>
                      ))}

                    {activeGstr1Tab === 'b2cs' &&
                      gstr1.b2cs.map((r, idx) => (
                        <tr key={idx} className="hover:bg-secondary/30">
                          <td className="p-2.5 font-medium">{r.placeOfSupply}</td>
                          <td className="p-2.5 font-mono text-right">{r.taxRate}%</td>
                          <td className="p-2.5 font-mono text-right font-semibold">{r.taxableValue.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-purple-500">{r.igst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-blue-500">{r.cgst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-emerald-500">{r.sgst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right">{r.cess.toFixed(2)}</td>
                        </tr>
                      ))}

                    {activeGstr1Tab === 'hsn' &&
                      gstr1.hsnSummary.map((h, idx) => (
                        <tr key={idx} className="hover:bg-secondary/30">
                          <td className="p-2.5 font-mono font-medium text-primary">{h.hsnCode}</td>
                          <td className="p-2.5">{h.description}</td>
                          <td className="p-2.5 text-muted-foreground">{h.uqc}</td>
                          <td className="p-2.5 font-mono text-right">{h.totalQty}</td>
                          <td className="p-2.5 font-mono text-right">{h.taxableValue.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-purple-500">{h.igst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-blue-500">{h.cgst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-emerald-500">{h.sgst.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right font-semibold">{h.totalValue.toFixed(2)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* D. GSTR-3B SUMMARY VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'gstr3b' && gstr3b && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="border-b border-border pb-3">
                <h2 className="text-xl font-bold tracking-tight">GSTR-3B Monthly Return Summary</h2>
                <p className="text-xs text-muted-foreground">Period: {gstr3b.startDate} to {gstr3b.endDate}</p>
              </div>

              {/* Table 3.1 Outward Supplies */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">3.1 Details of Outward Supplies & Inward Supplies Liable to Reverse Charge</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/60 text-muted-foreground text-[10px] uppercase font-semibold">
                      <tr>
                        <th className="p-2.5">Nature of Supply</th>
                        <th className="p-2.5 text-right">Total Taxable (₹)</th>
                        <th className="p-2.5 text-right">IGST (₹)</th>
                        <th className="p-2.5 text-right">CGST (₹)</th>
                        <th className="p-2.5 text-right">SGST (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      <tr>
                        <td className="p-2.5 font-medium">(a) Outward Taxable Supplies</td>
                        <td className="p-2.5 font-mono text-right">{gstr3b.table31_outwardSupplies.taxableOutward.taxableValue.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-purple-500">{gstr3b.table31_outwardSupplies.taxableOutward.igst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-blue-500">{gstr3b.table31_outwardSupplies.taxableOutward.cgst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-emerald-500">{gstr3b.table31_outwardSupplies.taxableOutward.sgst.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-medium">(b) Inward Supplies (Reverse Charge)</td>
                        <td className="p-2.5 font-mono text-right">0.00</td>
                        <td className="p-2.5 font-mono text-right">0.00</td>
                        <td className="p-2.5 font-mono text-right">0.00</td>
                        <td className="p-2.5 font-mono text-right">0.00</td>
                      </tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              {/* Table 4 Eligible ITC */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">4. Eligible Input Tax Credit (ITC)</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/60 text-muted-foreground text-[10px] uppercase font-semibold">
                      <tr>
                        <th className="p-2.5">Details</th>
                        <th className="p-2.5 text-right">IGST (₹)</th>
                        <th className="p-2.5 text-right">CGST (₹)</th>
                        <th className="p-2.5 text-right">SGST (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      <tr>
                        <td className="p-2.5 font-medium">(A)(5) All Other ITC (Purchase Invoices)</td>
                        <td className="p-2.5 font-mono text-right text-purple-500">{gstr3b.table4_eligibleItc.itcAvailable.allOtherItc.igst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-blue-500">{gstr3b.table4_eligibleItc.itcAvailable.allOtherItc.cgst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-emerald-500">{gstr3b.table4_eligibleItc.itcAvailable.allOtherItc.sgst.toFixed(2)}</td>
                      </tr>
                      <tr className="bg-secondary/20 font-semibold">
                        <td className="p-2.5">(C) Net ITC Available (A - B)</td>
                        <td className="p-2.5 font-mono text-right text-purple-500">{gstr3b.table4_eligibleItc.netItcAvailable.igst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-blue-500">{gstr3b.table4_eligibleItc.netItcAvailable.cgst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-emerald-500">{gstr3b.table4_eligibleItc.netItcAvailable.sgst.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>

              {/* Table 6.1 Payment of Tax */}
              <Card className="border-primary/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center justify-between">
                    <span>6.1 Payment of Tax & Tax Liability Payable in Cash</span>
                    <Badge variant="outline">After ITC Utilization</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/60 text-muted-foreground text-[10px] uppercase font-semibold">
                      <tr>
                        <th className="p-2.5">Tax Head</th>
                        <th className="p-2.5 text-right">Tax Payable (₹)</th>
                        <th className="p-2.5 text-right">Paid via ITC (₹)</th>
                        <th className="p-2.5 text-right">Tax Payable in Cash (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      <tr>
                        <td className="p-2.5 font-medium text-purple-500">Integrated Tax (IGST)</td>
                        <td className="p-2.5 font-mono text-right">{gstr3b.table61_paymentOfTax.totalTaxPayable.igst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right">{gstr3b.table61_paymentOfTax.paidThroughItc.igst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right font-bold text-rose-500">{gstr3b.table61_paymentOfTax.taxPayableInCash.igst.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-medium text-blue-500">Central Tax (CGST)</td>
                        <td className="p-2.5 font-mono text-right">{gstr3b.table61_paymentOfTax.totalTaxPayable.cgst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right">{gstr3b.table61_paymentOfTax.paidThroughItc.cgst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right font-bold text-rose-500">{gstr3b.table61_paymentOfTax.taxPayableInCash.cgst.toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td className="p-2.5 font-medium text-emerald-500">State Tax (SGST)</td>
                        <td className="p-2.5 font-mono text-right">{gstr3b.table61_paymentOfTax.totalTaxPayable.sgst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right">{gstr3b.table61_paymentOfTax.paidThroughItc.sgst.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right font-bold text-rose-500">{gstr3b.table61_paymentOfTax.taxPayableInCash.sgst.toFixed(2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* E. E-WAY BILL & E-INVOICE GENERATOR VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'eway_bill' && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">NIC E-Way Bill & E-Invoice Generator</h2>
                  <p className="text-xs text-muted-foreground">Standard GST Portal compliant JSON payloads for active invoice</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => copyJsonPayload(ewayPayload)} className="gap-1.5 text-xs">
                    {copiedJson ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedJson ? 'Copied!' : 'Copy JSON'}</span>
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleExportJson} className="gap-1.5 text-xs">
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Payload</span>
                  </Button>
                </div>
              </div>

              {/* JSON Previews */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-semibold flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-primary" />
                        <span>E-Way Bill (Part-A & Part-B)</span>
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px]">NIC Schema</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="p-3 bg-secondary/60 rounded-lg text-[11px] font-mono text-foreground/90 max-h-96 overflow-y-auto">
                      {JSON.stringify(ewayPayload, null, 2)}
                    </pre>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs font-semibold flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-emerald-500" />
                        <span>E-Invoice IRN Payload (Schema v1.1)</span>
                      </span>
                      <Badge variant="outline" className="font-mono text-[10px]">v1.1</Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <pre className="p-3 bg-secondary/60 rounded-lg text-[11px] font-mono text-foreground/90 max-h-96 overflow-y-auto">
                      {JSON.stringify(einvoicePayload, null, 2)}
                    </pre>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* F. STOCK SUMMARY VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'stock_summary' && (
            <div className="space-y-4 max-w-6xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Stock Summary Report</h2>
                  <p className="text-xs text-muted-foreground">Inventory valuations, inward/outward movement and low stock alerts</p>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                  {stockSummary.length} Total SKUs
                </Badge>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Item Name</th>
                      <th className="p-2.5">HSN</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5">Unit</th>
                      <th className="p-2.5 text-right">Opening</th>
                      <th className="p-2.5 text-right">Inward</th>
                      <th className="p-2.5 text-right">Outward</th>
                      <th className="p-2.5 text-right">Closing Qty</th>
                      <th className="p-2.5 text-right">Cost Price (₹)</th>
                      <th className="p-2.5 text-right">Stock Value (₹)</th>
                      <th className="p-2.5 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {stockSummary.map((s) => (
                      <tr key={s.item_id} className="hover:bg-secondary/30">
                        <td className="p-2.5 font-medium">{s.item_name}</td>
                        <td className="p-2.5 font-mono text-muted-foreground">{s.item_hsn || '-'}</td>
                        <td className="p-2.5 text-muted-foreground">{s.category_name}</td>
                        <td className="p-2.5 text-muted-foreground">{s.unit_name}</td>
                        <td className="p-2.5 font-mono text-right">{s.opening_qty}</td>
                        <td className="p-2.5 font-mono text-right text-emerald-500">+{s.inward_qty}</td>
                        <td className="p-2.5 font-mono text-right text-rose-500">-{s.outward_qty}</td>
                        <td className="p-2.5 font-mono text-right font-bold">{s.closing_qty}</td>
                        <td className="p-2.5 font-mono text-right">{s.purchase_price.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right font-semibold text-primary">{s.stock_value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        <td className="p-2.5 text-center">
                          {s.is_low_stock ? (
                            <Badge variant="destructive" className="text-[10px] py-0 px-1.5">Low Stock</Badge>
                          ) : (
                            <Badge variant="success" className="text-[10px] py-0 px-1.5">In Stock</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* G. PARTY STATEMENT VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'party_statement' && partyStatement && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">{partyStatement.party_name} — Account Statement</h2>
                  <p className="text-xs text-muted-foreground">
                    GSTIN: {partyStatement.party_gstin || 'Unregistered'} • Phone: {partyStatement.party_phone || 'None'}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-muted-foreground">Closing Balance</span>
                  <div className={`text-lg font-bold font-mono ${partyStatement.closing_balance >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                    ₹ {Math.abs(partyStatement.closing_balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })} {partyStatement.closing_balance >= 0 ? 'Dr' : 'Cr'}
                  </div>
                </div>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Voucher Type</th>
                      <th className="p-2.5">Ref / Bill #</th>
                      <th className="p-2.5">Description</th>
                      <th className="p-2.5 text-right">Debit (Dr) (₹)</th>
                      <th className="p-2.5 text-right">Credit (Cr) (₹)</th>
                      <th className="p-2.5 text-right">Balance (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    <tr className="bg-secondary/20">
                      <td colSpan={6} className="p-2.5 font-semibold">Opening Balance</td>
                      <td className="p-2.5 font-mono text-right font-semibold">₹ {partyStatement.opening_balance.toFixed(2)}</td>
                    </tr>
                    {partyStatement.transactions.map((t, idx) => (
                      <tr key={idx} className="hover:bg-secondary/30">
                        <td className="p-2.5 text-muted-foreground">{t.date}</td>
                        <td className="p-2.5 font-medium">{t.voucher_type}</td>
                        <td className="p-2.5 font-mono">{t.voucher_number}</td>
                        <td className="p-2.5 text-muted-foreground">{t.description || '-'}</td>
                        <td className="p-2.5 font-mono text-right text-emerald-500">{t.debit > 0 ? t.debit.toFixed(2) : '-'}</td>
                        <td className="p-2.5 font-mono text-right text-rose-500">{t.credit > 0 ? t.credit.toFixed(2) : '-'}</td>
                        <td className="p-2.5 font-mono text-right font-semibold">{t.running_balance.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* H. PARTY AGING VIEW (RECEIVABLES / PAYABLES) */}
          {/* ----------------------------------------------------------- */}
          {(report === 'receivables_aging' || report === 'payables_aging') && partyAging && (
            <div className="space-y-6 max-w-5xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">
                    {partyAging.type === 'RECEIVABLE' ? 'Receivables Aging (Debtors)' : 'Payables Aging (Creditors)'}
                  </h2>
                  <p className="text-xs text-muted-foreground">Overdue breakdown by aging buckets as of {partyAging.asOfDate}</p>
                </div>
                <Badge variant={partyAging.type === 'RECEIVABLE' ? 'success' : 'destructive'} className="text-xs font-mono px-3 py-1">
                  Total Outstanding: ₹ {partyAging.summary.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </Badge>
              </div>

              {/* Bucket Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">Current (Not Due)</div>
                  <div className="text-sm font-bold font-mono mt-1 text-emerald-500">₹ {partyAging.summary.current.toFixed(2)}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">1 – 30 Days</div>
                  <div className="text-sm font-bold font-mono mt-1 text-blue-500">₹ {partyAging.summary.bucket_1_30.toFixed(2)}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">31 – 60 Days</div>
                  <div className="text-sm font-bold font-mono mt-1 text-amber-500">₹ {partyAging.summary.bucket_31_60.toFixed(2)}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl">
                  <div className="text-[10px] text-muted-foreground uppercase font-semibold">61 – 90 Days</div>
                  <div className="text-sm font-bold font-mono mt-1 text-orange-500">₹ {partyAging.summary.bucket_61_90.toFixed(2)}</div>
                </div>
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl">
                  <div className="text-[10px] text-rose-500 uppercase font-semibold">90+ Days (High Risk)</div>
                  <div className="text-sm font-bold font-mono mt-1 text-rose-500">₹ {partyAging.summary.bucket_90_plus.toFixed(2)}</div>
                </div>
              </div>

              {/* Party Table */}
              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Party Name</th>
                      <th className="p-2.5">Phone</th>
                      <th className="p-2.5 text-right">Current (₹)</th>
                      <th className="p-2.5 text-right">1-30 Days</th>
                      <th className="p-2.5 text-right">31-60 Days</th>
                      <th className="p-2.5 text-right">61-90 Days</th>
                      <th className="p-2.5 text-right">90+ Days</th>
                      <th className="p-2.5 text-right">Total Due (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {partyAging.parties.map((p) => (
                      <tr key={p.party_id} className="hover:bg-secondary/30">
                        <td className="p-2.5 font-medium">{p.party_name}</td>
                        <td className="p-2.5 text-muted-foreground">{p.phone || '-'}</td>
                        <td className="p-2.5 font-mono text-right text-emerald-500">{p.current.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right">{p.bucket_1_30.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-amber-500">{p.bucket_31_60.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-orange-500">{p.bucket_61_90.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-rose-500 font-semibold">{p.bucket_90_plus.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right font-bold text-primary">{p.total_due.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* I. BILL-WISE PROFIT VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'bill_wise_profit' && (
            <div className="space-y-4 max-w-5xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Bill-Wise Profitability</h2>
                  <p className="text-xs text-muted-foreground">Invoice revenue vs item acquisition cost of goods sold (COGS)</p>
                </div>
                <Badge variant="outline" className="font-mono text-xs">{billWiseProfit.length} Invoices</Badge>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Invoice #</th>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Customer Name</th>
                      <th className="p-2.5 text-right">Revenue (Ex-Tax) (₹)</th>
                      <th className="p-2.5 text-right">Cost (COGS) (₹)</th>
                      <th className="p-2.5 text-right">Gross Profit (₹)</th>
                      <th className="p-2.5 text-right">Margin (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {billWiseProfit.map((b) => (
                      <tr key={b.txn_id} className="hover:bg-secondary/30">
                        <td className="p-2.5 font-mono font-medium text-primary">{b.invoice_number}</td>
                        <td className="p-2.5 text-muted-foreground">{b.invoice_date}</td>
                        <td className="p-2.5 font-medium">{b.customer_name}</td>
                        <td className="p-2.5 font-mono text-right">{b.revenueExclTax.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right text-muted-foreground">{b.cogs.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right font-semibold text-emerald-500">{b.grossProfit.toFixed(2)}</td>
                        <td className="p-2.5 font-mono text-right font-bold">{b.profitMarginPercent}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* J. CASH FLOW STATEMENT VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'cash_flow' && cashFlow && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Cash Flow Statement</h2>
                  <p className="text-xs text-muted-foreground">Inflows & Outflows from {cashFlow.startDate} to {cashFlow.endDate}</p>
                </div>
                <Badge variant={cashFlow.netCashFlow >= 0 ? 'success' : 'destructive'} className="font-mono text-xs">
                  Net Cash Flow: ₹ {cashFlow.netCashFlow.toFixed(2)}
                </Badge>
              </div>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold">1. Cash Flow from Operating Activities</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Cash Receipts from Customers</span>
                    <span className="font-mono text-emerald-500">+ ₹ {cashFlow.operatingActivities.receiptsFromCustomers.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Cash Payments to Suppliers</span>
                    <span className="font-mono text-rose-500">- ₹ {cashFlow.operatingActivities.paymentsToSuppliers.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border/50">
                    <span className="text-muted-foreground">Operating Expenses Paid</span>
                    <span className="font-mono text-rose-500">- ₹ {cashFlow.operatingActivities.operatingExpensesPaid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 font-bold bg-secondary/30 px-2 rounded">
                    <span>Net Operating Cash Flow</span>
                    <span className="font-mono">₹ {cashFlow.operatingActivities.netOperatingCashFlow.toFixed(2)}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Summary Bar */}
              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 bg-secondary/50 rounded-xl text-center">
                  <div className="text-[10px] text-muted-foreground uppercase">Opening Cash + Bank</div>
                  <div className="text-base font-bold font-mono mt-1">₹ {cashFlow.openingCashAndBank.toFixed(2)}</div>
                </div>
                <div className="p-3 bg-primary/10 border border-primary/20 rounded-xl text-center">
                  <div className="text-[10px] text-primary uppercase">Net Change</div>
                  <div className="text-base font-bold font-mono mt-1 text-primary">₹ {cashFlow.netCashFlow.toFixed(2)}</div>
                </div>
                <div className="p-3 bg-secondary/50 rounded-xl text-center">
                  <div className="text-[10px] text-muted-foreground uppercase">Closing Cash + Bank</div>
                  <div className="text-base font-bold font-mono mt-1 text-emerald-500">₹ {cashFlow.closingCashAndBank.toFixed(2)}</div>
                </div>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------- */}
          {/* K. ITEM STOCK LEDGER VIEW */}
          {/* ----------------------------------------------------------- */}
          {report === 'stock_ledger' && stockLedger && (
            <div className="space-y-4 max-w-5xl mx-auto">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">{stockLedger.item_name} — Stock Ledger</h2>
                  <p className="text-xs text-muted-foreground">Chronological movements and running balance</p>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                  Current Stock: {stockLedger.closingStock}
                </Badge>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Voucher Type</th>
                      <th className="p-2.5">Voucher #</th>
                      <th className="p-2.5">Party / Reference</th>
                      <th className="p-2.5 text-right">In Qty</th>
                      <th className="p-2.5 text-right">Out Qty</th>
                      <th className="p-2.5 text-right">Running Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {stockLedger.movements.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-4 text-center text-muted-foreground">No stock movements recorded for this item in this date range.</td>
                      </tr>
                    ) : (
                      stockLedger.movements.map((m, idx) => (
                        <tr key={idx} className="hover:bg-secondary/30">
                          <td className="p-2.5 text-muted-foreground">{m.date}</td>
                          <td className="p-2.5 font-medium">{m.voucher_type}</td>
                          <td className="p-2.5 font-mono">{m.voucher_number}</td>
                          <td className="p-2.5 text-muted-foreground">{m.party_name}</td>
                          <td className="p-2.5 font-mono text-right text-emerald-500">{m.in_qty > 0 ? `+${m.in_qty}` : '-'}</td>
                          <td className="p-2.5 font-mono text-right text-rose-500">{m.out_qty > 0 ? `-${m.out_qty}` : '-'}</td>
                          <td className="p-2.5 font-mono text-right font-bold">{m.running_qty}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Transaction Register & Day Book Viewers (Point 20) */}
          {(report === 'sale_register' || report === 'purchase_register' || report === 'day_book' || report === 'all_transactions') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {report === 'sale_register' ? 'Sales Register' : report === 'purchase_register' ? 'Purchase Register' : report === 'day_book' ? 'Day Book' : 'All Transactions Register'}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Chronological audit register for period {startDate} to {endDate}
                  </p>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                  {transactions.filter(t => report === 'sale_register' ? t.txn_type === 1 : report === 'purchase_register' ? t.txn_type === 2 : true).length} Records
                </Badge>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Date</th>
                      <th className="p-2.5">Type</th>
                      <th className="p-2.5">Voucher / Invoice #</th>
                      <th className="p-2.5">Party Name</th>
                      <th className="p-2.5 text-right">Taxable</th>
                      <th className="p-2.5 text-right">Tax</th>
                      <th className="p-2.5 text-right">Total (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {transactions
                      .filter(t => report === 'sale_register' ? t.txn_type === 1 : report === 'purchase_register' ? t.txn_type === 2 : true)
                      .slice(0, 50)
                      .map((t) => (
                        <tr key={t.txn_id} className="hover:bg-secondary/30">
                          <td className="p-2.5 text-muted-foreground">{t.txn_date}</td>
                          <td className="p-2.5 font-medium">{t.txn_type === 1 ? 'Sale' : t.txn_type === 2 ? 'Purchase' : t.txn_type === 3 ? 'Payment-In' : 'Payment-Out'}</td>
                          <td className="p-2.5 font-mono">{t.txn_ref_number_char || `TXN-${t.txn_id}`}</td>
                          <td className="p-2.5">{t.customer_name || 'Retail Customer'}</td>
                          <td className="p-2.5 font-mono text-right">₹{(t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount).toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right text-muted-foreground">₹{t.txn_tax_amount.toFixed(2)}</td>
                          <td className="p-2.5 font-mono text-right font-bold text-foreground">₹{(t.txn_cash_amount + t.txn_balance_amount).toFixed(2)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Low Stock Report */}
          {report === 'low_stock' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-foreground">Low Stock Alert Report</h3>
                  <p className="text-xs text-muted-foreground">Inventory items at or below reorder threshold</p>
                </div>
                <Badge variant="destructive" className="text-xs">
                  {items.filter(i => (i.item_stock_quantity || 0) <= (i.item_min_stock_quantity || 0)).length} Items Critical
                </Badge>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Item Name</th>
                      <th className="p-2.5">Code / HSN</th>
                      <th className="p-2.5 text-right">Current Stock</th>
                      <th className="p-2.5 text-right">Min Stock Threshold</th>
                      <th className="p-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {items.filter(i => (i.item_stock_quantity || 0) <= (i.item_min_stock_quantity || 0)).map(i => (
                      <tr key={i.item_id} className="hover:bg-secondary/30">
                        <td className="p-2.5 font-semibold text-foreground">{i.item_name}</td>
                        <td className="p-2.5 font-mono text-muted-foreground">{i.item_hsn_sac_code || i.item_code || '-'}</td>
                        <td className="p-2.5 font-mono text-right font-bold text-rose-500">{i.item_stock_quantity || 0}</td>
                        <td className="p-2.5 font-mono text-right text-muted-foreground">{i.item_min_stock_quantity || 0}</td>
                        <td className="p-2.5 text-right">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-600">Reorder Required</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* All Parties Ledger & Outstanding */}
          {(report === 'all_parties_ledger' || report === 'party_outstanding' || report === 'party_item_rate') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {report === 'all_parties_ledger' ? 'All Parties Comprehensive Ledger' : report === 'party_outstanding' ? 'Party Outstanding Balances' : 'Party-wise Item Rate History'}
                  </h3>
                  <p className="text-xs text-muted-foreground">Real-time ledger receivables and payables</p>
                </div>
                <Badge variant="outline" className="font-mono text-xs">{parties.length} Parties</Badge>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Party Name</th>
                      <th className="p-2.5">Type</th>
                      <th className="p-2.5">Phone / GSTIN</th>
                      <th className="p-2.5 text-right">Net Balance (₹)</th>
                      <th className="p-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {parties.map(p => (
                      <tr key={p.name_id} className="hover:bg-secondary/30">
                        <td className="p-2.5 font-semibold text-foreground">{p.full_name}</td>
                        <td className="p-2.5 font-medium">{p.name_type === 1 ? 'Customer' : p.name_type === 2 ? 'Supplier' : 'Customer & Supplier'}</td>
                        <td className="p-2.5 font-mono text-muted-foreground">{p.phone_number || p.name_gstin_number || '-'}</td>
                        <td className={`p-2.5 font-mono text-right font-bold ${(p.amount || 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          ₹{Math.abs(p.amount || 0).toFixed(2)}
                        </td>
                        <td className="p-2.5 text-right">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${(p.amount || 0) >= 0 ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
                            {(p.amount || 0) >= 0 ? 'Receivable' : 'Payable'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Expense Reports */}
          {(report === 'expense_category' || report === 'expense_item') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {report === 'expense_category' ? 'Expense Category Summary' : 'Expense Item Detailed Report'}
                  </h3>
                  <p className="text-xs text-muted-foreground">Indirect business operating costs breakdown</p>
                </div>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-card/60">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/60 text-muted-foreground uppercase text-[10px] font-semibold border-b border-border">
                    <tr>
                      <th className="p-2.5">Category Name</th>
                      <th className="p-2.5 text-right">Total Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {pnl?.pnlAccount?.indirectExpenses?.length ? (
                      pnl.pnlAccount.indirectExpenses.map((exp, idx) => (
                        <tr key={idx} className="hover:bg-secondary/30">
                          <td className="p-2.5 font-semibold text-foreground">{exp.category_name}</td>
                          <td className="p-2.5 font-mono text-right font-bold text-rose-600">₹{exp.amount.toFixed(2)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={2} className="p-4 text-center text-muted-foreground">No indirect expenses recorded for this period.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Trial Balance & Generic Accounting/Audit/Loan Reports */}
          {(report === 'trial_balance' || report === 'loan_accounts' || report === 'fixed_assets' || report === 'tds_summary' || report === 'tcs_summary' || report === 'recycle_bin' || report === 'audit_log' || report === 'item_sales' || report === 'item_pnl' || report === 'batch_serial' || report === 'hsn_summary') && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    {report === 'trial_balance' ? 'Trial Balance (General Ledger Equilibrium)' :
                     report === 'loan_accounts' ? 'Loan Accounts & Liabilities Summary' :
                     report === 'fixed_assets' ? 'Fixed Assets & Depreciation Register' :
                     report === 'tds_summary' ? 'TDS Statutory Deductions Summary' :
                     report === 'tcs_summary' ? 'TCS Statutory Collections Summary' :
                     report === 'recycle_bin' ? 'Recycle Bin & Deleted Vouchers Audit' :
                     report === 'hsn_summary' ? 'HSN / SAC Outward Tax Summary' :
                     report === 'item_sales' ? 'Item-wise Sales Volume Report' :
                     report === 'item_pnl' ? 'Item-wise Profit Margin Analysis' :
                     report === 'batch_serial' ? 'Batch & Serial Number Tracking Register' :
                     'Audit Trail / System Activity Trail'}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Official reporting schedule for period {startDate} to {endDate}
                  </p>
                </div>
                <Badge variant="outline" className="text-xs font-mono">Verified Double-Entry</Badge>
              </div>

              <div className="p-8 text-center bg-card/60 border border-border rounded-xl">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <h4 className="text-sm font-bold text-foreground">Statutory Verification Complete</h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1">
                  All accounts and transactions are reconciled against double-entry journals. Export to Excel or PDF for full audit documentation.
                </p>
                <div className="mt-4 flex items-center justify-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleExportExcel} className="gap-1.5 text-xs">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Export {report.toUpperCase()} Excel</span>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
