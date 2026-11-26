import React, { useEffect, useState } from 'react';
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
  ShieldAlert,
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

const DOC_TABS = [
  { id: TXN_TYPE_PURCHASE_BILL, label: 'Purchase Bills', icon: ShoppingBag },
  { id: TXN_TYPE_PURCHASE_ORDER, label: 'Purchase Orders', icon: FileCheck },
  { id: TXN_TYPE_PURCHASE_RETURN, label: 'Debit Notes (Returns)', icon: RotateCcw },
];

export const PurchasesListView: React.FC = () => {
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

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Top Header & Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 border-b border-border bg-card/40">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-primary" />
            Purchases & Inward Supplies
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage vendor bills, purchase orders, debit notes, warehouse stocks & ITC eligibility
          </p>
        </div>

        <div className="flex items-center gap-3">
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

          <button
            onClick={() => openCreateEditor(activeDocType)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-xs font-semibold rounded-xl hover:bg-primary/90 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>
              {activeDocType === TXN_TYPE_PURCHASE_ORDER
                ? 'New Purchase Order'
                : activeDocType === TXN_TYPE_PURCHASE_RETURN
                ? 'New Debit Note'
                : 'New Purchase Bill'}
            </span>
          </button>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-6 pb-2">
        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Total Inward Purchases</span>
            <DollarSign className="w-4 h-4 text-primary" />
          </div>
          <div className="text-xl font-bold text-foreground">
            ₹{(stats?.totalPurchasesAmount || 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            {stats?.totalBillsCount || 0} Bills Total &bull; {stats?.paidBillsCount || 0} Paid
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Accounts Payable (Balance)</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-bold text-rose-600">
            ₹{(stats?.totalBalanceDue || 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-rose-500/80 mt-1">
            {stats?.unpaidBillsCount || 0} Unpaid &bull; {stats?.partialBillsCount || 0} Partial
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Eligible ITC (GST Credit)</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-bold text-emerald-600">
            ₹{(stats?.totalEligibleITC || 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-emerald-600/80 mt-1">
            Available to offset sales tax
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-muted-foreground mb-1">
            <span className="text-xs font-medium">Total Paid Amount</span>
            <CheckCircle2 className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-xl font-bold text-blue-600">
            ₹{(stats?.totalPaidAmount || 0).toFixed(2)}
          </div>
          <div className="text-[11px] text-muted-foreground mt-1">
            Settled via Cash / Bank / UPI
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

        {/* Search & Filter */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search vendor, invoice #..."
              value={filter.search || ''}
              onChange={(e) => setFilter({ search: e.target.value })}
              className="w-full pl-9 pr-4 py-2 text-xs bg-card border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-1 bg-muted/60 border border-border rounded-xl p-1 text-xs">
            <button
              onClick={() => handleStatusFilter(null)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                statusFilter === null
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground'
              }`}
            >
              All
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_PAID)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                statusFilter === TXN_STATUS_PAID
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground'
              }`}
            >
              Paid
            </button>
            <button
              onClick={() => handleStatusFilter(TXN_STATUS_UNPAID)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                statusFilter === TXN_STATUS_UNPAID
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground'
              }`}
            >
              Unpaid
            </button>
          </div>
        </div>
      </div>

      {/* Main Transactions Table */}
      <div className="flex-1 overflow-y-auto px-6 pb-6">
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
                <th className="py-3 px-4 text-center">ITC</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-muted-foreground">
                    <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="font-medium">No purchase transactions found</p>
                    <p className="text-[11px] mt-0.5">
                      Click the button above to create a new purchase bill or order.
                    </p>
                  </td>
                </tr>
              ) : (
                transactions.map((txn) => (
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
                      ₹{txn.txn_total_amount.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold">
                      {txn.txn_balance_amount > 0 ? (
                        <span className="text-rose-600">
                          ₹{txn.txn_balance_amount.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-emerald-600">₹0.00</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {txn.txn_itc_applicable === 1 ? (
                        <span
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                          title="Eligible for Input Tax Credit"
                        >
                          <ShieldCheck className="w-3 h-3" /> Eligible
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-600 border border-rose-500/20"
                          title="Ineligible / Blocked Sec 17(5)"
                        >
                          <ShieldAlert className="w-3 h-3" /> Ineligible
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {getStatusBadge(txn.txn_status)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openPrintModal(txn)}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors"
                          title="Print / Preview"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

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

                        {txn.txn_status !== TXN_STATUS_CANCELLED && (
                          <button
                            onClick={() => handleCancel(txn)}
                            className="p-1.5 text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
                            title="Cancel Voucher"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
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
