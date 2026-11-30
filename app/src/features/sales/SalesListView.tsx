import React, { useEffect, useState, useMemo } from 'react';
import {
  ShoppingCart,
  Plus,
  Search,
  Printer,
  ArrowRightLeft,
  XCircle,
  FileText,
  DollarSign,
  AlertCircle,
  RefreshCw,
  FileCheck,
  Truck,
  RotateCcw,
  Clock,
  CheckCircle2,
  BarChart3,
  FileSpreadsheet,
  Calendar,
  ArrowUpDown,
  Filter,
  MoreVertical,
  Mail,
  MessageSquare,
  Copy,
  Trash2,
} from 'lucide-react';
import { useSalesStore } from '../../store/sales.store';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import {
  SalesTransaction,
  TXN_STATUS_CANCELLED,
  TXN_STATUS_PAID,
  TXN_STATUS_PARTIAL,
  TXN_STATUS_UNPAID,
  TXN_TYPE_DELIVERY_CHALLAN,
  TXN_TYPE_ESTIMATE,
  TXN_TYPE_PROFORMA_INVOICE,
  TXN_TYPE_SALE_INVOICE,
  TXN_TYPE_SALE_ORDER,
  TXN_TYPE_SALE_RETURN,
} from '../../types/transaction';
import { SaleInvoiceFormView } from './SaleInvoiceFormView';
import { InvoicePrintPreviewModal } from './InvoicePrintPreviewModal';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';

export const SalesListView: React.FC = () => {
  const { currentRoute, setCurrentRoute } = useUIStore();
  const { activeCompany } = useCompanyStore();
  const {
    transactions,
    stats,
    activeDocType,
    filter,
    isEditorOpen,
    isPrintModalOpen,
    printingTransaction,
    isLoading,
    loadTransactions,
    loadStats,
    setActiveDocType,
    setFilter,
    openCreateEditor,
    closeEditor,
    openPrintModal,
    closePrintModal,
    convertTransaction,
    cancelTransaction,
  } = useSalesStore();

  const [statusFilter, setStatusFilter] = useState<number | null>(null);
  const [dateFilter, setDateFilter] = useState<
    'All' | 'This Week' | 'This Month' | 'Last Month' | 'This Quarter' | 'Half Year' | 'This Year' | 'Custom Range'
  >('All');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');
  const [openMenuTxnId, setOpenMenuTxnId] = useState<number | null>(null);

  // Point 15: Map current route from LeftSidebar directly to activeDocType
  useEffect(() => {
    if (currentRoute === 'sales-estimates') {
      setActiveDocType(TXN_TYPE_ESTIMATE);
    } else if (currentRoute === 'sales-proforma') {
      setActiveDocType(TXN_TYPE_PROFORMA_INVOICE);
    } else if (currentRoute === 'sales-orders') {
      setActiveDocType(TXN_TYPE_SALE_ORDER);
    } else if (currentRoute === 'sales-challans') {
      setActiveDocType(TXN_TYPE_DELIVERY_CHALLAN);
    } else if (currentRoute === 'sales-returns') {
      setActiveDocType(TXN_TYPE_SALE_RETURN);
    } else {
      setActiveDocType(TXN_TYPE_SALE_INVOICE);
    }
  }, [currentRoute, setActiveDocType]);

  useEffect(() => {
    loadTransactions();
    loadStats();
  }, [loadTransactions, loadStats]);

  const handleStatusFilter = (status: number | null) => {
    setStatusFilter(status);
    setFilter({ status: status || undefined });
  };

  const handleConvert = async (txn: SalesTransaction) => {
    if (txn.txn_type === TXN_TYPE_ESTIMATE) {
      if (window.confirm(`Convert Estimate "${txn.txn_ref_number_char}" to Tax Invoice?`)) {
        await convertTransaction(txn.txn_id, TXN_TYPE_SALE_INVOICE);
      }
    } else if (txn.txn_type === TXN_TYPE_SALE_ORDER) {
      if (window.confirm(`Convert Sale Order "${txn.txn_ref_number_char}" to Tax Invoice?`)) {
        await convertTransaction(txn.txn_id, TXN_TYPE_SALE_INVOICE);
      }
    } else if (txn.txn_type === TXN_TYPE_DELIVERY_CHALLAN) {
      if (
        window.confirm(
          `Convert Delivery Challan "${txn.txn_ref_number_char}" to Tax Invoice (stock already deducted)?`
        )
      ) {
        await convertTransaction(txn.txn_id, TXN_TYPE_SALE_INVOICE);
      }
    }
  };

  const handleCancel = async (txn: SalesTransaction) => {
    if (
      window.confirm(
        `Are you sure you want to cancel invoice "${txn.txn_ref_number_char}"? This will void the invoice and reverse any stock or ledger impacts.`
      )
    ) {
      await cancelTransaction(txn.txn_id);
    }
  };

  // Point 14: Export current table to Excel / CSV
  const handleExportXLS = () => {
    const headers = ['Ref #', 'Date', 'Customer', 'Phone', 'GSTIN', 'Total Amount', 'Received', 'Balance Due', 'Status'];
    const rows = sortedAndFilteredTxns.map((t) => [
      t.txn_ref_number_char,
      t.txn_date,
      `"${t.customer_name || 'Walk-in'}"`,
      t.customer_phone || '',
      t.customer_gstin || '',
      t.txn_total_amount.toFixed(2),
      t.txn_cash_amount.toFixed(2),
      t.txn_balance_amount.toFixed(2),
      t.txn_status === 1 ? 'Paid' : t.txn_status === 2 ? 'Partial' : 'Unpaid',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Sales_Register_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleShareRowWhatsApp = (txn: SalesTransaction) => {
    const text = encodeURIComponent(
      `Hello ${txn.customer_name || 'Customer'},\nHere are your bill details from ${activeCompany?.name || 'our store'}:\nInvoice #: ${txn.txn_ref_number_char}\nDate: ${txn.txn_date}\nTotal Amount: ₹${txn.txn_total_amount.toFixed(2)}\nAmount Received: ₹${txn.txn_cash_amount.toFixed(2)}\nBalance Due: ₹${txn.txn_balance_amount.toFixed(2)}\nThank you for your business!`
    );
    window.open(`https://wa.me/${txn.customer_phone ? txn.customer_phone.replace(/[^0-9]/g, '') : ''}?text=${text}`, '_blank');
  };

  const handleShareRowEmail = (txn: SalesTransaction) => {
    const subject = encodeURIComponent(`Invoice ${txn.txn_ref_number_char} from ${activeCompany?.name || 'Business'}`);
    const body = encodeURIComponent(
      `Dear ${txn.customer_name || 'Customer'},\n\nPlease find your invoice summary:\nInvoice Number: ${txn.txn_ref_number_char}\nDate: ${txn.txn_date}\nTotal Amount: ₹${txn.txn_total_amount.toFixed(2)}\nBalance Due: ₹${txn.txn_balance_amount.toFixed(2)}\n\nThank you!`
    );
    window.open(`mailto:${(txn as any).customer_email || ''}?subject=${subject}&body=${body}`, '_blank');
  };

  const handleCopyRowSummary = (txn: SalesTransaction) => {
    const text = `Invoice: ${txn.txn_ref_number_char} | Customer: ${txn.customer_name || 'Walk-in'} | Date: ${txn.txn_date} | Total: ₹${txn.txn_total_amount.toFixed(2)} | Balance Due: ₹${txn.txn_balance_amount.toFixed(2)}`;
    navigator.clipboard.writeText(text);
    alert('Invoice summary copied to clipboard!');
  };

  // Sort and date filtering
  const sortedAndFilteredTxns = useMemo(() => {
    let list = [...transactions];

    // Status filter
    if (statusFilter !== null) {
      list = list.filter((t) => t.txn_status === statusFilter);
    }

    // Date filter
    const now = new Date();
    if (dateFilter === 'This Week') {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(now.getDate() - 7);
      list = list.filter((t) => new Date(t.txn_date) >= oneWeekAgo);
    } else if (dateFilter === 'This Month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      list = list.filter((t) => new Date(t.txn_date) >= startOfMonth);
    } else if (dateFilter === 'Last Month') {
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      list = list.filter((t) => {
        const d = new Date(t.txn_date);
        return d >= startOfLastMonth && d <= endOfLastMonth;
      });
    } else if (dateFilter === 'This Quarter') {
      const currentQuarter = Math.floor(now.getMonth() / 3);
      const startOfQuarter = new Date(now.getFullYear(), currentQuarter * 3, 1);
      list = list.filter((t) => new Date(t.txn_date) >= startOfQuarter);
    } else if (dateFilter === 'Half Year') {
      const halfYearAgo = new Date();
      halfYearAgo.setMonth(now.getMonth() - 6);
      list = list.filter((t) => new Date(t.txn_date) >= halfYearAgo);
    } else if (dateFilter === 'This Year') {
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      list = list.filter((t) => new Date(t.txn_date) >= startOfYear);
    } else if (dateFilter === 'Custom Range') {
      if (customStartDate) {
        list = list.filter((t) => t.txn_date >= customStartDate);
      }
      if (customEndDate) {
        list = list.filter((t) => t.txn_date <= customEndDate);
      }
    }

    // Sort By
    list.sort((a, b) => {
      if (sortBy === 'date_asc') {
        return new Date(a.txn_date).getTime() - new Date(b.txn_date).getTime();
      } else if (sortBy === 'amount_desc') {
        return b.txn_total_amount - a.txn_total_amount;
      } else if (sortBy === 'amount_asc') {
        return a.txn_total_amount - b.txn_total_amount;
      }
      return new Date(b.txn_date).getTime() - new Date(a.txn_date).getTime();
    });

    return list;
  }, [transactions, statusFilter, dateFilter, customStartDate, customEndDate, sortBy]);

  // Dynamic KPI Cards Synced to Active Filter (Point 8 & 9)
  const dynamicKpis = useMemo(() => {
    const totalAmount = sortedAndFilteredTxns.reduce((sum, t) => sum + (t.txn_total_amount || 0), 0);
    const receivedAmount = sortedAndFilteredTxns.reduce((sum, t) => sum + (t.txn_cash_amount || 0), 0);
    const balanceDue = sortedAndFilteredTxns.reduce((sum, t) => sum + (t.txn_balance_amount || 0), 0);
    const count = sortedAndFilteredTxns.length;
    return { totalAmount, receivedAmount, balanceDue, count };
  }, [sortedAndFilteredTxns]);

  // Dynamic Page Title
  const getDocTypeTitle = () => {
    switch (activeDocType) {
      case TXN_TYPE_ESTIMATE:
        return 'Estimates & Quotations';
      case TXN_TYPE_PROFORMA_INVOICE:
        return 'Proforma Invoices';
      case TXN_TYPE_SALE_ORDER:
        return 'Sale Orders';
      case TXN_TYPE_DELIVERY_CHALLAN:
        return 'Delivery Challans';
      case TXN_TYPE_SALE_RETURN:
        return 'Sale Returns (Credit Notes)';
      default:
        return 'Sale Invoices';
    }
  };

  if (isEditorOpen) {
    return (
      <SaleInvoiceFormView
        onClose={closeEditor}
        onSuccess={() => {
          loadTransactions();
          loadStats();
        }}
        initialDocType={activeDocType}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-primary" />
            <span>{getDocTypeTitle()}</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time sales lifecycle, invoice status tracking, payments received, and balance due
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              loadTransactions();
              loadStats();
            }}
            className="p-2.5 rounded-xl border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => openCreateEditor(activeDocType)}
            className="flex items-center gap-2 py-3 px-6 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl text-sm shadow-md transition-all"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add {getDocTypeTitle().split(' ')[0]}</span>
          </button>
        </div>
      </div>

      {/* Dynamic KPI Stats Strip (Point 8 & 9) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Total Revenue</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              ₹{dynamicKpis.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Filtered timeframe sales</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Amount Received</p>
            <h3 className="text-xl font-bold font-mono text-emerald-500 mt-1">
              ₹{dynamicKpis.receivedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Collected payments</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Receivables / Balance Due</p>
            <h3 className="text-xl font-bold font-mono text-rose-500 mt-1">
              ₹{dynamicKpis.balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Pending customer dues</span>
          </div>
          <div className="p-3 bg-rose-500/10 text-rose-500 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Total Sales Count</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              {dynamicKpis.count}
            </h3>
            <span className="text-[10px] text-muted-foreground">
              Vouchers in active filter
            </span>
          </div>
          <div className="p-3 bg-primary/10 text-primary rounded-xl">
            <ShoppingCart className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter, Sort & Action Icons Bar */}
      <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
            <input
              type="text"
              value={filter.search || ''}
              onChange={(e) => setFilter({ search: e.target.value })}
              placeholder="Search by Invoice #, Customer Name, or Phone..."
              className="w-full bg-secondary/30 border border-border rounded-xl pl-9 pr-4 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {/* Filter by Date Dropdown & Custom Range Picker */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1.5 bg-secondary/30 border border-border rounded-xl px-2.5 py-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as any)}
                className="bg-transparent text-foreground outline-none text-xs font-medium cursor-pointer"
              >
                <option value="All">All Time</option>
                <option value="This Week">This Week</option>
                <option value="This Month">This Month</option>
                <option value="Last Month">Last Month</option>
                <option value="This Quarter">This Quarter</option>
                <option value="Half Year">Half Year</option>
                <option value="This Year">This Year</option>
                <option value="Custom Range">Custom Range</option>
              </select>
            </div>

            {dateFilter === 'Custom Range' && (
              <div className="flex items-center gap-1.5 bg-secondary/30 border border-border rounded-xl px-2 py-1 text-xs">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-transparent border-0 text-foreground font-mono text-xs focus:outline-none cursor-pointer"
                />
                <span className="text-muted-foreground text-[10px]">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-transparent border-0 text-foreground font-mono text-xs focus:outline-none cursor-pointer"
                />
              </div>
            )}

            {/* Sort By Dropdown */}
            <div className="flex items-center gap-1.5 bg-secondary/30 border border-border rounded-xl px-2.5 py-1.5 text-xs">
              <ArrowUpDown className="w-3.5 h-3.5 text-primary shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="bg-transparent text-foreground outline-none text-xs font-medium cursor-pointer"
              >
                <option value="date_desc">Latest Date</option>
                <option value="date_asc">Oldest Date</option>
                <option value="amount_desc">Amount: High to Low</option>
                <option value="amount_asc">Amount: Low to High</option>
              </select>
            </div>

            {/* 3 Functional Icon Buttons (Graph -> Analytics, XLS, Print) */}
            <div className="flex items-center gap-1 border-l border-border pl-2">
              {/* 1. Graph Toggle Button -> Opens Sales Analytics View (Point 4) */}
              <button
                type="button"
                onClick={() => setCurrentRoute('sales-analytics')}
                className="p-2 rounded-lg border bg-card text-muted-foreground hover:text-foreground border-border hover:bg-secondary transition-colors"
                title="Open Sales Analytics Dashboard"
              >
                <BarChart3 className="w-4 h-4 text-blue-600" />
              </button>

              {/* 2. XLS Export Button */}
              <button
                type="button"
                onClick={handleExportXLS}
                className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-emerald-600 hover:bg-secondary transition-colors"
                title="Export to Excel / CSV (.xlsx)"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>

              {/* 3. Print Register Button */}
              <button
                type="button"
                onClick={() => window.print()}
                className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                title="Print Sales Register"
              >
                <Printer className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Status Filter Pills (Point 6: Cancelled tab removed) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-border/50">
          <button
            onClick={() => handleStatusFilter(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${statusFilter === null
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
          >
            All Status
          </button>
          <button
            onClick={() => handleStatusFilter(TXN_STATUS_PAID)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${statusFilter === TXN_STATUS_PAID
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-secondary/40 text-emerald-500 hover:bg-secondary'
              }`}
          >
            Paid
          </button>
          <button
            onClick={() => handleStatusFilter(TXN_STATUS_PARTIAL)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${statusFilter === TXN_STATUS_PARTIAL
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-secondary/40 text-amber-500 hover:bg-secondary'
              }`}
          >
            Partial
          </button>
          <button
            onClick={() => handleStatusFilter(TXN_STATUS_UNPAID)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${statusFilter === TXN_STATUS_UNPAID
              ? 'bg-rose-600 text-white shadow-sm'
              : 'bg-secondary/40 text-rose-500 hover:bg-secondary'
              }`}
          >
            Unpaid
          </button>
        </div>
      </div>

      {/* Main Transactions Table */}
      <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-secondary/50 text-muted-foreground border-b border-border uppercase text-[11px] font-semibold tracking-wider">
              <tr>
                <th className="py-3 px-4">Ref #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Customer Details</th>
                <th className="py-3 px-4 text-right">Total Amount (₹)</th>
                <th className="py-3 px-4 text-right">Received (₹)</th>
                <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-primary" />
                    <span>Loading transactions...</span>
                  </td>
                </tr>
              ) : sortedAndFilteredTxns.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="font-medium">No transactions found</p>
                    <p className="text-[10px] mt-0.5">
                      Create your first invoice or quotation using the button above.
                    </p>
                  </td>
                </tr>
              ) : (
                sortedAndFilteredTxns.map((txn) => {
                  const isPaid = txn.txn_status === TXN_STATUS_PAID;
                  const isPartial = txn.txn_status === TXN_STATUS_PARTIAL;
                  const isUnpaid = txn.txn_status === TXN_STATUS_UNPAID;
                  const isCancelled = txn.txn_status === TXN_STATUS_CANCELLED;

                  return (
                    <tr key={txn.txn_id} className="hover:bg-secondary/30 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-foreground">
                        {txn.txn_ref_number_char}
                        {txn.converted_from_ref_number && (
                          <span className="block text-[10px] text-primary font-sans font-normal">
                            from {txn.converted_from_ref_number}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-muted-foreground font-mono">{txn.txn_date}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-foreground">
                          {txn.customer_name || 'Walk-in Customer'}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono flex items-center gap-2">
                          {txn.customer_phone && <span>{txn.customer_phone}</span>}
                          {txn.customer_gstin && <span>&bull; {txn.customer_gstin}</span>}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-foreground">
                        ₹{txn.txn_total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        ₹{txn.txn_cash_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-rose-600 dark:text-rose-400">
                        ₹{txn.txn_balance_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {isPaid && (
                          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-[10px]">
                            Paid
                          </Badge>
                        )}
                        {isPartial && (
                          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-[10px]">
                            Partial
                          </Badge>
                        )}
                        {isUnpaid && (
                          <Badge variant="outline" className="bg-rose-500/10 text-rose-600 border-rose-500/30 text-[10px]">
                            Unpaid
                          </Badge>
                        )}
                        {isCancelled && (
                          <Badge variant="outline" className="bg-slate-500/10 text-slate-500 border-slate-500/30 text-[10px]">
                            Cancelled
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5 relative">
                          <button
                            onClick={() => openPrintModal(txn)}
                            className="p-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                            title="Print / View Invoice"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {(txn.txn_type === TXN_TYPE_ESTIMATE ||
                            txn.txn_type === TXN_TYPE_SALE_ORDER ||
                            txn.txn_type === TXN_TYPE_DELIVERY_CHALLAN) &&
                            !isCancelled && (
                              <button
                                onClick={() => handleConvert(txn)}
                                className="p-1.5 rounded-lg border border-primary/40 bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                                title="Convert to Tax Invoice"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5" />
                              </button>
                            )}

                          {/* Point 6: 3-Dot Action Menu */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuTxnId(openMenuTxnId === txn.txn_id ? null : txn.txn_id);
                              }}
                              className="p-1.5 rounded-lg border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                              title="More Options"
                            >
                              <MoreVertical className="w-3.5 h-3.5" />
                            </button>

                            {openMenuTxnId === txn.txn_id && (
                              <div
                                className="absolute right-0 top-full mt-1 w-44 bg-card border border-border rounded-xl shadow-2xl p-1 z-50 animate-in fade-in zoom-in-95 duration-100 divide-y divide-border/60 text-xs text-left"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="p-1 space-y-0.5">
                                  <button
                                    onClick={() => {
                                      setOpenMenuTxnId(null);
                                      openPrintModal(txn);
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left rounded-md hover:bg-secondary text-foreground font-medium"
                                  >
                                    <Printer className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                    <span>Print / PDF</span>
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuTxnId(null);
                                      handleShareRowWhatsApp(txn);
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 font-medium"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                                    <span>WhatsApp</span>
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuTxnId(null);
                                      handleShareRowEmail(txn);
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left rounded-md hover:bg-secondary text-foreground font-medium"
                                  >
                                    <Mail className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                    <span>Email</span>
                                  </button>

                                  <button
                                    onClick={() => {
                                      setOpenMenuTxnId(null);
                                      handleCopyRowSummary(txn);
                                    }}
                                    className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left rounded-md hover:bg-secondary text-foreground font-medium"
                                  >
                                    <Copy className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                    <span>Copy Details</span>
                                  </button>
                                </div>

                                {!isCancelled && (
                                  <div className="p-1">
                                    <button
                                      onClick={() => {
                                        setOpenMenuTxnId(null);
                                        handleCancel(txn);
                                      }}
                                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-left rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 font-medium"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                      <span>Cancel Invoice</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <InvoicePrintPreviewModal
        isOpen={isPrintModalOpen}
        onClose={closePrintModal}
        transaction={printingTransaction}
      />
    </div>
  );
};
