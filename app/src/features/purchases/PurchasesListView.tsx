import React, { useEffect, useState, useMemo } from 'react';
import {
  ShoppingBag,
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
  RotateCcw,
  Clock,
  CheckCircle2,
  Warehouse,
  ShieldCheck,
  Download,
  Calendar,
  SlidersHorizontal,
  ChevronDown,
  BarChart3,
  MoreVertical,
  MessageSquare,
  Mail,
  Copy,
  Trash2,
} from 'lucide-react';
import { usePurchaseStore } from '../../store/purchase.store';
import {
  PurchaseTransaction,
  TXN_STATUS_CANCELLED,
  TXN_STATUS_PAID,
  TXN_STATUS_PARTIAL,
  TXN_STATUS_UNPAID,
  TXN_TYPE_PURCHASE_BILL,
  TXN_TYPE_PURCHASE_ORDER,
  TXN_TYPE_PURCHASE_RETURN,
} from '../../types/purchase';
import { PurchaseFormView } from './PurchaseFormView';
import { PurchasePrintPreviewModal } from './PurchasePrintPreviewModal';
import { useUIStore } from '../../store/ui.store';
import { useCompanyStore } from '../../store/company.store';

const DOC_TABS = [
  { id: TXN_TYPE_PURCHASE_BILL, label: 'Purchase Bills', icon: ShoppingBag },
  { id: TXN_TYPE_PURCHASE_ORDER, label: 'Purchase Orders', icon: FileCheck },
  { id: TXN_TYPE_PURCHASE_RETURN, label: 'Debit Notes (Returns)', icon: RotateCcw },
];

export const PurchasesListView: React.FC = () => {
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
    convertOrder,
    cancelTransaction,
  } = usePurchaseStore();

  const [statusFilter, setStatusFilter] = useState<number | null>(null);
  const [dateFilter, setDateFilter] = useState<
    'All' | 'This Week' | 'This Month' | 'Last Month' | 'This Quarter' | 'Half Year' | 'This Year' | 'Custom Range'
  >('All');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');
  const [openMenuTxnId, setOpenMenuTxnId] = useState<number | null>(null);

  useEffect(() => {
    if (currentRoute === 'purchase-orders') {
      setActiveDocType(TXN_TYPE_PURCHASE_ORDER);
    } else if (currentRoute === 'purchase-returns') {
      setActiveDocType(TXN_TYPE_PURCHASE_RETURN);
    } else if (currentRoute === 'purchase-bills' || currentRoute === 'purchases') {
      setActiveDocType(TXN_TYPE_PURCHASE_BILL);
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

  const handleConvertPO = async (txn: PurchaseTransaction) => {
    if (window.confirm(`Convert Purchase Order ${txn.txn_ref_number_char} to Purchase Bill?`)) {
      await convertOrder(txn.txn_id);
    }
  };

  const handleCancel = async (txn: PurchaseTransaction) => {
    if (
      window.confirm(
        `Are you sure you want to cancel ${txn.txn_ref_number_char}? This will revert inventory stock and supplier balances.`
      )
    ) {
      await cancelTransaction(txn.txn_id);
    }
  };

  // Export current table to Excel / CSV
  const handleExportXLS = () => {
    const headers = ['Ref #', 'Date', 'Supplier', 'Supplier Inv #', 'Warehouse', 'Total Amount', 'Paid', 'Balance Due', 'Status'];
    const rows = sortedAndFilteredTxns.map((t) => [
      t.txn_ref_number_char,
      t.txn_date,
      `"${t.supplier_name || 'Cash Supplier'}"`,
      t.supplier_invoice_number || '',
      t.store_name || 'Main Warehouse',
      t.txn_total_amount.toFixed(2),
      (t.txn_cash_amount || 0).toFixed(2),
      t.txn_balance_amount.toFixed(2),
      t.txn_status === 1 ? 'Paid' : t.txn_status === 2 ? 'Partial' : 'Unpaid',
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Purchase_Register_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleShareRowWhatsApp = (txn: PurchaseTransaction) => {
    const text = encodeURIComponent(
      `Hello ${txn.supplier_name || 'Supplier'},\nReference: Purchase Bill #${txn.txn_ref_number_char}\nDate: ${txn.txn_date}\nTotal Amount: ₹${txn.txn_total_amount.toFixed(2)}\nBalance Due: ₹${txn.txn_balance_amount.toFixed(2)}\nFrom: ${activeCompany?.name || 'Our Company'}`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const handleShareRowEmail = (txn: PurchaseTransaction) => {
    const subject = encodeURIComponent(`Purchase Order / Bill ${txn.txn_ref_number_char} - ${activeCompany?.name || 'Company'}`);
    const body = encodeURIComponent(
      `Dear ${txn.supplier_name || 'Supplier'},\n\nDetails of Purchase #${txn.txn_ref_number_char}:\nDate: ${txn.txn_date}\nTotal Amount: ₹${txn.txn_total_amount.toFixed(2)}\nBalance: ₹${txn.txn_balance_amount.toFixed(2)}\n\nThank you!`
    );
    window.open(`mailto:?subject=${subject}&body=${body}`, '_blank');
  };

  const handleCopyRowSummary = (txn: PurchaseTransaction) => {
    const text = `Purchase: ${txn.txn_ref_number_char} | Supplier: ${txn.supplier_name || 'Cash Supplier'} | Date: ${txn.txn_date} | Total: ₹${txn.txn_total_amount.toFixed(2)} | Balance Due: ₹${txn.txn_balance_amount.toFixed(2)}`;
    navigator.clipboard.writeText(text);
    alert('Purchase summary copied to clipboard!');
  };

  // Sort and date filtering (Point 5 & 7)
  const sortedAndFilteredTxns = useMemo(() => {
    let list = [...transactions];

    // Status filter (Point 6: All, Paid, Partial, Unpaid)
    if (statusFilter !== null) {
      list = list.filter((t) => t.txn_status === statusFilter);
    }

    // Date filter presets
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
    const paidAmount = sortedAndFilteredTxns.reduce((sum, t) => sum + (t.txn_cash_amount || 0), 0);
    const balanceDue = sortedAndFilteredTxns.reduce((sum, t) => sum + (t.txn_balance_amount || 0), 0);
    const count = sortedAndFilteredTxns.length;
    return { totalAmount, paidAmount, balanceDue, count };
  }, [sortedAndFilteredTxns]);

  const getStatusBadge = (status: number) => {
    switch (status) {
      case TXN_STATUS_PAID:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" /> Paid
          </span>
        );
      case TXN_STATUS_PARTIAL:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3" /> Partial
          </span>
        );
      case TXN_STATUS_UNPAID:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <AlertCircle className="w-3 h-3" /> Unpaid
          </span>
        );
      case TXN_STATUS_CANCELLED:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-muted text-muted-foreground border border-border">
            <XCircle className="w-3 h-3" /> Cancelled
          </span>
        );
      default:
        return null;
    }
  };

  const getDocTypeTitle = () => {
    switch (activeDocType) {
      case TXN_TYPE_PURCHASE_ORDER:
        return 'Purchase Orders';
      case TXN_TYPE_PURCHASE_RETURN:
        return 'Debit Notes (Purchase Returns)';
      default:
        return 'Purchase Bills & Inward Supplies';
    }
  };

  const getPrimaryButtonLabel = () => {
    switch (activeDocType) {
      case TXN_TYPE_PURCHASE_ORDER:
        return 'Add Purchase Order';
      case TXN_TYPE_PURCHASE_RETURN:
        return 'Add Debit Note';
      default:
        return 'Add Purchase';
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Top Header & Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 border-b border-border bg-card/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-primary" />
            {getDocTypeTitle()}
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage vendor bills, purchase orders, debit notes, warehouse stocks & ITC eligibility
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Refresh */}
          <button
            onClick={() => {
              loadTransactions();
              loadStats();
            }}
            disabled={isLoading}
            className="p-2 border border-border rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground transition-all"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Graph Icon to Analytics View (Point 4 & 7) */}
          <button
            onClick={() => setCurrentRoute('sales-analytics')}
            className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold transition-all"
            title="Open Deep Purchase & Expenses Analytics"
          >
            <BarChart3 className="w-4 h-4 text-primary" />
            <span className="hidden sm:inline">Analytics</span>
          </button>

          {/* Export CSV / Excel */}
          <button
            onClick={handleExportXLS}
            className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-xl hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold transition-all"
            title="Export Table to CSV / Excel"
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span className="hidden sm:inline">Export</span>
          </button>

          {/* Primary Action Button: Vibrant Red, Taller Height, Single Clean '+' Icon (Point 10) */}
          <button
            onClick={() => openCreateEditor(activeDocType)}
            className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 text-sm rounded-xl shadow-md transition-all shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>{getPrimaryButtonLabel()}</span>
          </button>
        </div>
      </div>

      {/* Dynamic KPI Stats Strip Synced to Active Date Filter (Point 8 & 9) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-6 pb-2">
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Total Inward Purchases</span>
            <DollarSign className="w-4 h-4 text-primary" />
          </div>
          <div className="text-xl font-bold text-foreground">
            ₹{dynamicKpis.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            Period: {dateFilter}
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Accounts Payable (Balance)</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-bold text-rose-600">
            ₹{dynamicKpis.balanceDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-rose-500/80 mt-1">
            Pending supplier dues
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Total Paid Amount</span>
            <CheckCircle2 className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-xl font-bold text-blue-600">
            ₹{dynamicKpis.paidAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            Settled via Cash / Bank / UPI
          </div>
        </div>

        {/* Renamed count card to Total Purchases Count (Point 9) */}
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Total Purchases Count</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-bold text-foreground">
            {dynamicKpis.count}
          </div>
          <div className="text-[11px] text-emerald-600/80 mt-1">
            Total vouchers in selected period
          </div>
        </div>
      </div>

      {/* Tabs & Search Filter Bar */}
      <div className="px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Document Tabs */}
        <div className="flex items-center p-1 bg-muted/60 border border-border rounded-2xl w-full md:w-auto overflow-x-auto">
          {DOC_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeDocType === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveDocType(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Search, Date Filter & Status Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Search Box */}
          <div className="relative flex-1 md:w-56">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search supplier, bill #..."
              value={filter.search || ''}
              onChange={(e) => setFilter({ search: e.target.value })}
              className="w-full pl-9 pr-4 py-2 text-xs bg-card border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Date Filter Presets + Custom Calendar (Point 5 & 7) */}
          <div className="relative flex items-center gap-1.5">
            <div className="flex items-center gap-1 bg-muted/60 border border-border rounded-xl px-2.5 py-1.5 text-xs">
              <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as any)}
                className="bg-transparent text-xs font-medium text-foreground outline-none cursor-pointer"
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
              <div className="flex items-center gap-1 bg-card border border-border rounded-xl p-1 text-xs">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-transparent text-[11px] font-mono outline-none px-1 text-foreground"
                  title="From Date"
                />
                <span className="text-muted-foreground text-[10px]">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-transparent text-[11px] font-mono outline-none px-1 text-foreground"
                  title="To Date"
                />
              </div>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1 bg-muted/60 border border-border rounded-xl px-2.5 py-1.5 text-xs">
            <SlidersHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-xs font-medium text-foreground outline-none cursor-pointer"
            >
              <option value="date_desc">Date: Newest First</option>
              <option value="date_asc">Date: Oldest First</option>
              <option value="amount_desc">Amount: High to Low</option>
              <option value="amount_asc">Amount: Low to High</option>
            </select>
          </div>

          {/* Status Tabs: All, Paid, Partial, Unpaid (Point 6: Cancelled removed) */}
          <div className="flex items-center gap-1 bg-muted/60 border border-border rounded-xl p-1 text-xs">
            <button
              onClick={() => handleStatusFilter(null)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                statusFilter === null
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_PAID)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                statusFilter === TXN_STATUS_PAID
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Paid
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_PARTIAL)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                statusFilter === TXN_STATUS_PARTIAL
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Partial
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_UNPAID)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                statusFilter === TXN_STATUS_UNPAID
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Unpaid
            </button>
          </div>
        </div>
      </div>

      {/* Main Transactions Table */}
      <div className="flex-1 overflow-y-auto px-6 pb-6" onClick={() => setOpenMenuTxnId(null)}>
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                <th className="py-3 px-4">Ref #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Supplier Inv #</th>
                <th className="py-3 px-4">Warehouse</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {sortedAndFilteredTxns.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-muted-foreground">
                    <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="font-medium">No purchase transactions found</p>
                    <p className="text-[11px] mt-0.5">
                      Click the button above to create a new purchase bill or order.
                    </p>
                  </td>
                </tr>
              ) : (
                sortedAndFilteredTxns.map((txn) => (
                  <tr key={txn.txn_id} className="hover:bg-muted/20 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-foreground">
                      {txn.txn_ref_number_char}
                      {txn.converted_from_ref_number && (
                        <div className="text-[10px] text-blue-600 font-sans font-normal">
                          from {txn.converted_from_ref_number}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                      {txn.txn_date}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-foreground">
                        {txn.supplier_name || 'Cash Supplier'}
                      </div>
                      {txn.supplier_gstin && (
                        <div className="text-[10px] font-mono text-muted-foreground">
                          {txn.supplier_gstin}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-muted-foreground">
                      {txn.supplier_invoice_number || '-'}
                      {txn.supplier_invoice_date && (
                        <div className="text-[10px]">{txn.supplier_invoice_date}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Warehouse className="w-3.5 h-3.5 opacity-60" />
                        <span>{txn.store_name || 'Main Warehouse'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-foreground">
                      ₹{txn.txn_total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold">
                      {txn.txn_balance_amount > 0 ? (
                        <span className="text-rose-600">
                          ₹{txn.txn_balance_amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      ) : (
                        <span className="text-emerald-600">₹0.00</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {getStatusBadge(txn.txn_status)}
                    </td>
                    <td className="py-3 px-4 text-right relative">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Quick Print button */}
                        <button
                          onClick={() => openPrintModal(txn)}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
                          title="Print / Preview"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {/* Convert PO button */}
                        {txn.txn_type === TXN_TYPE_PURCHASE_ORDER &&
                          txn.txn_status !== TXN_STATUS_CANCELLED && (
                            <button
                              onClick={() => handleConvertPO(txn)}
                              className="px-2 py-1 text-[11px] font-semibold bg-primary/10 text-primary hover:bg-primary/20 rounded-lg flex items-center gap-1 transition-colors"
                              title="Convert to Purchase Bill"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Convert
                            </button>
                          )}

                        {/* 3-Dot Action Menu Button (Point 6 & 7) */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuTxnId(openMenuTxnId === txn.txn_id ? null : txn.txn_id);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
                          title="More Actions"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Dropdown Menu */}
                      {openMenuTxnId === txn.txn_id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-4 top-10 w-44 bg-card border border-border shadow-xl rounded-xl py-1.5 z-30 text-xs divide-y divide-border/60 animate-in fade-in duration-100"
                        >
                          <div className="py-1">
                            <button
                              onClick={() => {
                                openPrintModal(txn);
                                setOpenMenuTxnId(null);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-foreground hover:bg-muted text-left transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5 text-primary" />
                              <span>Print / PDF</span>
                            </button>
                            <button
                              onClick={() => {
                                handleShareRowWhatsApp(txn);
                                setOpenMenuTxnId(null);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-foreground hover:bg-muted text-left transition-colors"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                              <span>WhatsApp</span>
                            </button>
                            <button
                              onClick={() => {
                                handleShareRowEmail(txn);
                                setOpenMenuTxnId(null);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-foreground hover:bg-muted text-left transition-colors"
                            >
                              <Mail className="w-3.5 h-3.5 text-blue-600" />
                              <span>Email</span>
                            </button>
                            <button
                              onClick={() => {
                                handleCopyRowSummary(txn);
                                setOpenMenuTxnId(null);
                              }}
                              className="w-full flex items-center gap-2.5 px-3 py-1.5 text-foreground hover:bg-muted text-left transition-colors"
                            >
                              <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                              <span>Copy Summary</span>
                            </button>
                          </div>

                          {txn.txn_status !== TXN_STATUS_CANCELLED && (
                            <div className="py-1">
                              <button
                                onClick={() => {
                                  setOpenMenuTxnId(null);
                                  handleCancel(txn);
                                }}
                                className="w-full flex items-center gap-2.5 px-3 py-1.5 text-rose-600 hover:bg-rose-500/10 text-left transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Cancel Bill</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Editor Modal */}
      {isEditorOpen && (
        <PurchaseFormView
          onClose={closeEditor}
          initialDocType={activeDocType}
        />
      )}

      {/* Print Preview Modal */}
      {isPrintModalOpen && printingTransaction && (
        <PurchasePrintPreviewModal
          isOpen={isPrintModalOpen}
          transaction={printingTransaction}
          onClose={closePrintModal}
        />
      )}
    </div>
  );
};
