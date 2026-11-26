import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { useSalesStore } from '../../store/sales.store';
import {
  SalesTransaction,
  TXN_STATUS_CANCELLED,
  TXN_STATUS_PAID,
  TXN_STATUS_PARTIAL,
  TXN_STATUS_UNPAID,
  TXN_TYPE_DELIVERY_CHALLAN,
  TXN_TYPE_ESTIMATE,
  TXN_TYPE_SALE_INVOICE,
  TXN_TYPE_SALE_ORDER,
  TXN_TYPE_SALE_RETURN,
} from '../../types/transaction';
import { SaleInvoiceFormView } from './SaleInvoiceFormView';
import { InvoicePrintPreviewModal } from './InvoicePrintPreviewModal';

const DOC_TABS = [
  { id: TXN_TYPE_SALE_INVOICE, label: 'Sale Invoices', icon: ShoppingCart },
  { id: TXN_TYPE_ESTIMATE, label: 'Estimates / Quotations', icon: FileText },
  { id: TXN_TYPE_SALE_ORDER, label: 'Sale Orders', icon: FileCheck },
  { id: TXN_TYPE_DELIVERY_CHALLAN, label: 'Delivery Challans', icon: Truck },
  { id: TXN_TYPE_SALE_RETURN, label: 'Sale Returns (Credit Notes)', icon: RotateCcw },
];

export const SalesListView: React.FC = () => {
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

  useEffect(() => {
    loadTransactions();
    loadStats();
  }, [loadTransactions, loadStats]);

  const handleStatusFilter = (status: number | null) => {
    setStatusFilter(status);
    setFilter({ status: status || undefined });
  };

  const handleConvert = async (txn: SalesTransaction) => {
    let targetType = TXN_TYPE_SALE_INVOICE;
    let targetLabel = 'Tax Invoice';

    if (txn.txn_type === TXN_TYPE_ESTIMATE) {
      if (window.confirm(`Convert Estimate "${txn.txn_ref_number_char}" to Tax Invoice?`)) {
        await convertTransaction(txn.txn_id, TXN_TYPE_SALE_INVOICE);
      }
    } else if (txn.txn_type === TXN_TYPE_SALE_ORDER) {
      if (window.confirm(`Convert Sale Order "${txn.txn_ref_number_char}" to Tax Invoice?`)) {
        await convertTransaction(txn.txn_id, TXN_TYPE_SALE_INVOICE);
      }
    } else if (txn.txn_type === TXN_TYPE_DELIVERY_CHALLAN) {
      if (window.confirm(`Convert Delivery Challan "${txn.txn_ref_number_char}" to Tax Invoice (stock already deducted)?`)) {
        await convertTransaction(txn.txn_id, TXN_TYPE_SALE_INVOICE);
      }
    }
  };

  const handleCancel = async (txn: SalesTransaction) => {
    if (window.confirm(`Are you sure you want to cancel invoice "${txn.txn_ref_number_char}"? This will void the invoice and reverse any stock or ledger impacts.`)) {
      await cancelTransaction(txn.txn_id);
    }
  };

  // If editor is open, render the full-page editor
  if (isEditorOpen) {
    return (
      <SaleInvoiceFormView
        onClose={closeEditor}
        onSuccess={() => {
          loadTransactions();
          loadStats();
        }}
      />
    );
  }

  const currentTab = DOC_TABS.find((t) => t.id === activeDocType) || DOC_TABS[0];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ShoppingCart className="w-6 h-6 text-primary" />
            Sales & Commercial Pipeline
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage tax invoices, quotations, delivery notes, credit notes, and commercial conversion pipelines
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              loadTransactions();
              loadStats();
            }}
            className="p-2 rounded-xl border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => openCreateEditor(activeDocType)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground font-semibold rounded-xl text-xs shadow-md shadow-primary/20 hover:bg-primary/90 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create {currentTab.label.split(' ')[0]}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Total Sales Revenue</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              ₹{(stats?.totalSalesAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Active tax invoices</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Amount Received</p>
            <h3 className="text-xl font-bold font-mono text-emerald-500 mt-1">
              ₹{(stats?.totalReceivedAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
              ₹{(stats?.totalBalanceDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Pending customer dues</span>
          </div>
          <div className="p-3 bg-rose-500/10 text-rose-500 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Invoices Count</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              {stats?.totalInvoicesCount || 0}
            </h3>
            <span className="text-[10px] text-muted-foreground">
              {stats?.paidInvoicesCount || 0} Paid &bull; {stats?.unpaidInvoicesCount || 0} Unpaid
            </span>
          </div>
          <div className="p-3 bg-primary/10 text-primary rounded-xl">
            <ShoppingCart className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2 overflow-x-auto">
        {DOC_TABS.map((tab) => {
          const isActive = activeDocType === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveDocType(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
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

          {/* Status Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              onClick={() => handleStatusFilter(null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === null
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
            >
              All Status
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_PAID)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === TXN_STATUS_PAID
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-secondary/40 text-emerald-500 hover:bg-secondary'
              }`}
            >
              Paid
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_PARTIAL)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === TXN_STATUS_PARTIAL
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-secondary/40 text-amber-500 hover:bg-secondary'
              }`}
            >
              Partial
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_UNPAID)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === TXN_STATUS_UNPAID
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-secondary/40 text-rose-500 hover:bg-secondary'
              }`}
            >
              Unpaid
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_CANCELLED)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === TXN_STATUS_CANCELLED
                  ? 'bg-zinc-700 text-white shadow-sm'
                  : 'bg-secondary/40 text-muted-foreground hover:bg-secondary'
              }`}
            >
              Cancelled
            </button>
          </div>
        </div>
      </div>

      {/* Main Documents Table */}
      <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-secondary/60 border-b border-border text-muted-foreground uppercase text-[10px] tracking-wider select-none font-semibold">
              <tr>
                <th className="py-3 px-4">Date & Ref #</th>
                <th className="py-3 px-4">Customer Name</th>
                <th className="py-3 px-4 text-center">Payment Mode</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4 text-right">Received</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="font-medium text-xs">No documents found matching your filter</p>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      Click "+ Create {currentTab.label.split(' ')[0]}" above to record new transactions
                    </p>
                  </td>
                </tr>
              ) : (
                transactions.map((txn) => {
                  const isCancelled = txn.txn_status === TXN_STATUS_CANCELLED;
                  const canConvert =
                    txn.txn_type === TXN_TYPE_ESTIMATE ||
                    txn.txn_type === TXN_TYPE_SALE_ORDER ||
                    txn.txn_type === TXN_TYPE_DELIVERY_CHALLAN;

                  return (
                    <tr
                      key={txn.txn_id}
                      className={`hover:bg-secondary/30 transition-colors ${
                        isCancelled ? 'opacity-50' : ''
                      }`}
                    >
                      {/* Date & Ref */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div>
                            <span className="font-mono font-bold text-foreground text-xs block">
                              {txn.txn_ref_number_char}
                            </span>
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {txn.txn_date}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-3 px-4">
                        <span className="font-semibold text-foreground block">
                          {txn.customer_name}
                        </span>
                        {txn.customer_phone && (
                          <span className="text-[10px] text-muted-foreground font-mono">
                            {txn.customer_phone}
                          </span>
                        )}
                        {txn.converted_from_ref_number && (
                          <span className="text-[9px] text-primary/80 font-mono block">
                            via {txn.converted_from_ref_number}
                          </span>
                        )}
                      </td>

                      {/* Payment Mode */}
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-secondary text-foreground font-medium font-mono">
                          {txn.payment_type_name || 'Cash'}
                        </span>
                      </td>

                      {/* Total Amount */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-foreground">
                        ₹{txn.txn_total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Received Amount */}
                      <td className="py-3 px-4 text-right font-mono text-emerald-500 font-medium">
                        ₹{txn.txn_cash_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Balance Due */}
                      <td className="py-3 px-4 text-right font-mono">
                        <span
                          className={`font-semibold ${
                            txn.txn_balance_amount > 0 ? 'text-rose-500' : 'text-muted-foreground'
                          }`}
                        >
                          ₹{txn.txn_balance_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        {isCancelled ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/10 text-zinc-400">
                            Cancelled
                          </span>
                        ) : txn.txn_status === TXN_STATUS_PAID ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-500">
                            Paid
                          </span>
                        ) : txn.txn_status === TXN_STATUS_PARTIAL ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-500">
                            Partial
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/10 text-rose-500">
                            Unpaid
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPrintModal(txn)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                            title="Print / Preview Invoice"
                          >
                            <Printer className="w-3.5 h-3.5 text-primary" />
                          </button>

                          {canConvert && !isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleConvert(txn)}
                              className="px-2 py-1 bg-primary/10 hover:bg-primary/20 text-primary rounded-lg text-[10px] font-semibold flex items-center gap-1 transition-colors"
                              title="Convert to Tax Invoice"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              <span>To Invoice</span>
                            </button>
                          )}

                          {!isCancelled && (
                            <button
                              type="button"
                              onClick={() => handleCancel(txn)}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                              title="Cancel / Void Invoice"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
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

      {/* Print Preview Modal */}
      <InvoicePrintPreviewModal
        transaction={printingTransaction}
        isOpen={isPrintModalOpen}
        onClose={closePrintModal}
      />
    </div>
  );
};
