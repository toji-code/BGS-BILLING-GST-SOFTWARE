import React, { useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  SlidersHorizontal,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  MoreVertical,
  Printer,
  ExternalLink,
  XCircle,
  ArrowRightLeft,
} from 'lucide-react';
import { useBankingStore } from '../../store/banking.store';
import { useUIStore } from '../../store/ui.store';
import { AccountStatementEntry } from '../../types/banking';
import { PrintPreviewTarget } from '../../types/print';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';
import {
  getPresetDateRange,
  StandardDatePreset,
  TransactionFilterBar,
} from '../../components/common/TransactionFilterBar';
import { SortableTh, useTableSort } from '../../components/common/SortableTableHeader';
import { UniversalPrintPreviewModal } from '../../components/print/UniversalPrintPreviewModal';
import { exportReportToExcel } from '../../utils/export-utils';
import { toLocalYMD } from '../../utils/date';

type CashSortCol = 'type' | 'ref' | 'party' | 'date' | 'amount' | 'balance';

export const CashInHandView: React.FC = () => {
  const {
    accounts,
    cashSummary,
    accountStatement,
    loadAccounts,
    loadCashSummary,
    loadAccountStatement,
    adjustCash,
    transferBankToBank,
  } = useBankingStore();
  const { setCurrentRoute, setAnalyticsMode, openEditableTransaction } = useUIStore();

  const defaultRange = useMemo(() => getPresetDateRange('this_month'), []);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<StandardDatePreset>('this_month');
  const [startDate, setStartDate] = useState(defaultRange.startDate);
  const [endDate, setEndDate] = useState(defaultRange.endDate);
  const [flowFilter, setFlowFilter] = useState<'ALL' | 'IN' | 'OUT'>('ALL');

  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [adjustForm, setAdjustForm] = useState({
    adj_type: 19 as 19 | 20,
    amount: 0,
    adj_date: toLocalYMD(new Date()),
    description: '',
  });

  const [isContraOpen, setIsContraOpen] = useState(false);
  const [contraForm, setContraForm] = useState({
    from_account_id: 1,
    to_account_id: 2,
    amount: 0,
    transfer_date: toLocalYMD(new Date()),
    reference_number: '',
    description: '',
  });

  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<PrintPreviewTarget | null>(null);

  useEffect(() => {
    loadAccounts();
    loadCashSummary();
    loadAccountStatement(1, { startDate, endDate });
  }, [loadAccounts, loadCashSummary, loadAccountStatement, startDate, endDate]);

  useEffect(() => {
    const onChanged = () => {
      loadCashSummary();
      loadAccountStatement(1, { startDate, endDate });
    };
    window.addEventListener('bgs:data-changed', onChanged);
    return () => window.removeEventListener('bgs:data-changed', onChanged);
  }, [loadCashSummary, loadAccountStatement, startDate, endDate]);

  const cashBalance = cashSummary?.cashInHandBalance ?? 0;
  const isCashStatementLoaded = accountStatement?.account.account_id === 1;
  const totalInflow = isCashStatementLoaded ? accountStatement.totalDeposits : 0;
  const totalOutflow = isCashStatementLoaded ? accountStatement.totalWithdrawals : 0;
  const netCashFlow = totalInflow - totalOutflow;

  const filteredEntries = useMemo(() => {
    const raw = isCashStatementLoaded ? accountStatement.entries : [];
    const q = searchQuery.trim().toLowerCase();
    return raw.filter((e) => {
      if (flowFilter === 'IN' && e.deposit_amount <= 0) return false;
      if (flowFilter === 'OUT' && e.withdrawal_amount <= 0) return false;
      if (!q) return true;
      return (
        e.type_label.toLowerCase().includes(q) ||
        e.ref_number.toLowerCase().includes(q) ||
        e.party_or_desc.toLowerCase().includes(q)
      );
    });
  }, [isCashStatementLoaded, accountStatement, flowFilter, searchQuery]);

  const { sortState, toggleSort, sortedItems } = useTableSort<AccountStatementEntry, CashSortCol>(
    filteredEntries,
    {
      type: (r) => r.type_label,
      ref: (r) => r.ref_number,
      party: (r) => r.party_or_desc,
      date: (r) => r.entry_date,
      amount: (r) => (r.deposit_amount > 0 ? r.deposit_amount : -r.withdrawal_amount),
      balance: (r) => r.running_balance,
    }
  );

  const handleAdjustCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await adjustCash(adjustForm);
    if (ok) {
      setIsAdjustOpen(false);
      await loadAccountStatement(1, { startDate, endDate });
    }
  };

  const handleSaveContra = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await transferBankToBank(contraForm);
    if (ok) {
      setIsContraOpen(false);
      await loadAccountStatement(1, { startDate, endDate });
    }
  };

  const handleExportExcel = () => {
    exportReportToExcel(`Cash_In_Hand_Ledger_${startDate}_${endDate}`, [
      {
        name: 'Cash In Hand',
        data: sortedItems.map((r) => ({
          Date: r.entry_date,
          Type: r.type_label,
          'Reference ID': r.ref_number,
          'Party / Description': r.party_or_desc,
          'Cash In (+₹)': r.deposit_amount,
          'Cash Out (-₹)': r.withdrawal_amount,
          'Running Balance (₹)': r.running_balance,
        })),
      },
    ]);
  };

  const handlePrint = () => {
    setPrintTarget({
      kind: 'report',
      report: {
        title: 'CASH IN HAND — DAILY DRAWER REGISTER',
        dateRange: `${startDate} to ${endDate}`,
        summaryCards: [
          {
            label: 'Current Drawer Balance',
            value: `₹${cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          },
          {
            label: 'Cash Inflow (Period)',
            value: `₹${totalInflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          },
          {
            label: 'Cash Outflow (Period)',
            value: `₹${totalOutflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          },
          {
            label: 'Net Cash Flow',
            value: `₹${netCashFlow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          },
        ],
        columns: [
          { key: 'date', label: 'Date', isMono: true },
          { key: 'type', label: 'Type' },
          { key: 'ref', label: 'Reference ID', isMono: true },
          { key: 'party', label: 'Party / Description' },
          { key: 'amount', label: 'Cash Flow (₹)', align: 'right', isCurrency: true },
          { key: 'balance', label: 'Running Bal (₹)', align: 'right', isCurrency: true },
        ],
        rows: sortedItems.map((r) => ({
          date: r.entry_date,
          type: r.type_label,
          ref: r.ref_number,
          party: r.party_or_desc,
          amount:
            r.deposit_amount > 0
              ? `+₹${r.deposit_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
              : `-₹${r.withdrawal_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
          balance: `₹${r.running_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
        })),
      },
    });
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight">Cash In Hand</h1>
              <span
                className={`px-3 py-1 rounded-full text-sm font-mono font-black border ${
                  cashBalance >= 0
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-500 border-rose-500/30'
                }`}
              >
                ₹{cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              {cashBalance < 0 && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Negative Cash Balance — Verify Opening Cash
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Physical cash register inflows, petty cash expenses, customer cash receipts &amp; adjustments
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const firstBank = accounts.find((a) => a.account_id > 1)?.account_id || 2;
              setContraForm({
                from_account_id: 1,
                to_account_id: firstBank,
                amount: 0,
                transfer_date: toLocalYMD(new Date()),
                reference_number: '',
                description: 'Cash deposited to Bank',
              });
              setIsContraOpen(true);
            }}
            className="px-3.5 py-2 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-xs font-semibold flex items-center gap-1.5"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-primary" />
            <span>Deposit Cash to Bank</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAdjustForm({
                adj_type: 19,
                amount: 0,
                adj_date: toLocalYMD(new Date()),
                description: '',
              });
              setIsAdjustOpen(true);
            }}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Adjust Cash</span>
          </button>
        </div>
      </div>

      {/* 4 Compact Cash KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span>Current Cash Drawer Balance</span>
            <Wallet className="w-4 h-4 text-emerald-500" />
          </div>
          <div
            className={`text-xl font-black font-mono mt-1.5 ${
              cashBalance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            ₹{cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span>Total Cash Inflow (Period)</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl font-black font-mono mt-1.5 text-emerald-600 dark:text-emerald-400">
            +₹{totalInflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span>Total Cash Outflow (Period)</span>
            <ArrowUpRight className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-black font-mono mt-1.5 text-rose-500">
            -₹{totalOutflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span>Net Cash Flow (In - Out)</span>
            <TrendingUp className="w-4 h-4 text-blue-500" />
          </div>
          <div
            className={`text-xl font-black font-mono mt-1.5 ${
              netCashFlow >= 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-500'
            }`}
          >
            {netCashFlow >= 0 ? '+' : ''}₹{netCashFlow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Filter Bar + Flow Pills */}
      <TransactionFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search cash transactions, reference, party..."
        activePreset={dateFilter}
        onPresetChange={(p, s, e) => {
          setDateFilter(p);
          setStartDate(s);
          setEndDate(e);
        }}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={(d) => {
          setStartDate(d);
          setDateFilter('custom');
        }}
        onEndDateChange={(d) => {
          setEndDate(d);
          setDateFilter('custom');
        }}
        onAnalyticsClick={() => {
          setAnalyticsMode('sales');
          setCurrentRoute('sales-analytics');
        }}
        onExportClick={handleExportExcel}
        exportTitle="Export Cash Ledger (.xlsx)"
        onPrintClick={handlePrint}
        printTitle="Print Cash Register"
      >
        <div className="flex items-center gap-1.5 pt-2 border-t border-border/50 text-xs">
          {(
            [
              ['ALL', 'All Cash Entries'],
              ['IN', 'Cash In (+)'],
              ['OUT', 'Cash Out (-)'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFlowFilter(id)}
              className={`px-3 py-1 rounded-lg font-medium transition-all ${
                flowFilter === id
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'bg-secondary/40 text-muted-foreground hover:bg-secondary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </TransactionFilterBar>

      {/* Cash Register Table */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-secondary/60 text-muted-foreground border-b border-border uppercase text-[10.5px] font-semibold">
              <tr>
                <SortableTh label="Type" sortKey="type" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Reference ID" sortKey="ref" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Party / Description" sortKey="party" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Date" sortKey="date" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Amount (₹)" sortKey="amount" sortState={sortState} onSort={toggleSort} align="right" />
                <SortableTh label="Running Cash Balance (₹)" sortKey="balance" sortState={sortState} onSort={toggleSort} align="right" />
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {sortedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    No physical cash drawer entries found for this date range.
                  </td>
                </tr>
              ) : (
                sortedItems.map((entry) => {
                  const isIn = entry.deposit_amount > 0;
                  const amt = isIn ? entry.deposit_amount : entry.withdrawal_amount;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => {
                        if (entry.txn_id && entry.txn_type) {
                          openEditableTransaction(entry.txn_id, entry.txn_type);
                        }
                      }}
                      className={`hover:bg-primary/5 transition-colors ${
                        entry.txn_id && entry.txn_type ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-secondary text-foreground text-[10.5px] font-semibold">
                          {entry.type_label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold">{entry.ref_number}</td>
                      <td className="py-2.5 px-3 text-foreground">{entry.party_or_desc}</td>
                      <td className="py-2.5 px-3 font-mono text-muted-foreground">{entry.entry_date}</td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-bold ${
                          isIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
                        }`}
                      >
                        {isIn ? '+' : '-'}₹{amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">
                        ₹{entry.running_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td
                        className="py-2.5 px-4 text-right relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setOpenMenuId(openMenuId === entry.id ? null : entry.id)}
                          className="p-1 rounded hover:bg-secondary text-muted-foreground"
                        >
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                        {openMenuId === entry.id && (
                          <div className="absolute right-4 mt-1 w-44 rounded-lg border border-border bg-card shadow-lg z-30 py-1 text-xs">
                            {entry.txn_id && entry.txn_type && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  openEditableTransaction(entry.txn_id!, entry.txn_type!);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-secondary flex items-center gap-2"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Open / Edit Voucher</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                handlePrint();
                              }}
                              className="w-full px-3 py-1.5 text-left hover:bg-secondary flex items-center gap-2"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Print Cash Register</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADJUST CASH MODAL */}
      {isAdjustOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAdjustOpen(false);
          }}
        >
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
              <h3 className="font-bold text-base">Adjust Cash Drawer</h3>
              <button onClick={() => setIsAdjustOpen(false)} className="text-muted-foreground">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAdjustCashSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAdjustForm({ ...adjustForm, adj_type: 19 })}
                  className={`py-2.5 px-3 rounded-lg border font-bold transition ${
                    adjustForm.adj_type === 19
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'border-border hover:bg-secondary'
                  }`}
                >
                  + Add Cash
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustForm({ ...adjustForm, adj_type: 20 })}
                  className={`py-2.5 px-3 rounded-lg border font-bold transition ${
                    adjustForm.adj_type === 20
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'border-border hover:bg-secondary'
                  }`}
                >
                  - Reduce Cash
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">Amount (₹) *</label>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="any"
                    value={adjustForm.amount || ''}
                    onChange={(e) =>
                      setAdjustForm({ ...adjustForm, amount: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">Date</label>
                  <CalendarDatePicker
                    value={adjustForm.adj_date}
                    onChange={(val) => setAdjustForm({ ...adjustForm, adj_date: val })}
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-muted-foreground mb-1">Description / Remarks</label>
                <input
                  value={adjustForm.description}
                  onChange={(e) => setAdjustForm({ ...adjustForm, description: e.target.value })}
                  placeholder="Opening cash / owner drawings / petty cash"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsAdjustOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  Save Cash Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DEPOSIT CASH TO BANK CONTRA MODAL */}
      {isContraOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsContraOpen(false);
          }}
        >
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
              <h3 className="font-bold text-base">Deposit Cash into Bank</h3>
              <button onClick={() => setIsContraOpen(false)} className="text-muted-foreground">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveContra} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-muted-foreground mb-1">Destination Bank *</label>
                <select
                  value={contraForm.to_account_id}
                  onChange={(e) =>
                    setContraForm({ ...contraForm, to_account_id: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                >
                  {accounts
                    .filter((a) => a.account_id > 1)
                    .map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.account_name} (₹{a.current_balance.toLocaleString('en-IN')})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">Amount (₹) *</label>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="any"
                    value={contraForm.amount || ''}
                    onChange={(e) =>
                      setContraForm({ ...contraForm, amount: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">Date</label>
                  <CalendarDatePicker
                    value={contraForm.transfer_date}
                    onChange={(val) => setContraForm({ ...contraForm, transfer_date: val })}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsContraOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-emerald-600 text-white font-bold"
                >
                  Deposit Cash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UniversalPrintPreviewModal
        target={printTarget}
        isOpen={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
      />
    </div>
  );
};
