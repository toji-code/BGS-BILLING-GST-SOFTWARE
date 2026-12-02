import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calendar,
  FileSpreadsheet,
  Plus,
  Scale,
  Search,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Layers,
  ArrowLeft,
  ChevronRight,
} from 'lucide-react';
import { useLedgerStore } from '../../store/ledger.store';
import { ChartOfAccount, AccountCategory, TrialBalanceItem } from '../../types/ledger';
import { useUIStore } from '../../store/ui.store';
import { Printer } from 'lucide-react';
import { CalendarDatePicker, DateRangePickers } from '../../components/common/CalendarDatePicker';
import { PrintPreviewTarget } from '../../types/print';
import { UniversalPrintPreviewModal } from '../../components/print/UniversalPrintPreviewModal';

export const AccountingView: React.FC = () => {
  const {
    accounts,
    trialBalance,
    dayBook,
    currentLedger,
    loading,
    loadAccounts,
    loadTrialBalance,
    loadDayBook,
    loadAccountLedger,
    createAccount,
    createJournalEntry,
    selectedAccountId,
    setSelectedAccountId,
  } = useLedgerStore();

  const { setCurrentRoute } = useUIStore();
  const [activeTab, setActiveTab] = useState<'daybook' | 'chart' | 'trial'>('daybook');
  const [printTarget, setPrintTarget] = useState<PrintPreviewTarget | null>(null);

  const handleExportExcel = () => {
    let csv = '';
    if (activeTab === 'daybook') {
      csv = `DAY BOOK TRANSACTIONS\nDate,Reference ID,Type,Particulars,Account,Debit,Credit\n`;
      dayBook.forEach((r) => {
        csv += `"${r.entry_date}","${r.voucher_number}","${r.voucher_type_name}","${r.party_name}","${r.account_name}",${r.debit_amount},${r.credit_amount}\n`;
      });
    } else if (activeTab === 'chart') {
      csv = `CHART OF ACCOUNTS\nCode,Account Name,Category,System,Current Balance\n`;
      accounts.forEach((a) => {
        csv += `"${a.account_code}","${a.account_name}","${a.account_type}",${a.is_system ? 'Yes' : 'No'},${a.current_balance}\n`;
      });
    } else {
      csv = `TRIAL BALANCE AS OF ${trialBalanceDate}\nCode,Account Name,Category,Debit Balance,Credit Balance\n`;
      ((trialBalance?.items || []) as TrialBalanceItem[]).forEach((l) => {
        csv += `"${l.account_code}","${l.account_name}","${l.account_type}",${l.debit_balance},${l.credit_balance}\n`;
      });
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Accounting_${activeTab}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Day Book Filter
  const [dayBookDate, setDayBookDate] = useState({
    startDate: '',
    endDate: '',
  });

  // Trial Balance As-Of
  const [trialBalanceDate, setTrialBalanceDate] = useState(new Date().toISOString().split('T')[0]);

  // Modals
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  // Journal Voucher Form State
  const [journalForm, setJournalForm] = useState({
    entry_date: new Date().toISOString().split('T')[0],
    reference_number: '',
    notes: '',
    lines: [
      { account_id: 1, debit_amount: 0, credit_amount: 0, narration: '' },
      { account_id: 2, debit_amount: 0, credit_amount: 0, narration: '' },
    ],
  });

  // Account Form State
  const [accountForm, setAccountForm] = useState({
    account_code: '',
    account_name: '',
    account_type: 'ASSET' as AccountCategory,
    opening_balance: 0,
  });

  useEffect(() => {
    loadAccounts();
    loadDayBook();
    loadTrialBalance();
  }, []);

  const totalJournalDebit = journalForm.lines.reduce((s, l) => s + (Number(l.debit_amount) || 0), 0);
  const totalJournalCredit = journalForm.lines.reduce((s, l) => s + (Number(l.credit_amount) || 0), 0);
  const journalDifference = Math.round(Math.abs(totalJournalDebit - totalJournalCredit) * 100) / 100;
  const isJournalBalanced = journalDifference === 0 && totalJournalDebit > 0;

  const handleAddJournalLine = () => {
    setJournalForm({
      ...journalForm,
      lines: [
        ...journalForm.lines,
        { account_id: accounts[0]?.account_id || 1, debit_amount: 0, credit_amount: 0, narration: '' },
      ],
    });
  };

  const handleRemoveJournalLine = (index: number) => {
    if (journalForm.lines.length <= 2) return;
    const next = [...journalForm.lines];
    next.splice(index, 1);
    setJournalForm({ ...journalForm, lines: next });
  };

  const handleSaveJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isJournalBalanced) return;

    const success = await createJournalEntry({
      entry_date: journalForm.entry_date,
      reference_number: journalForm.reference_number,
      notes: journalForm.notes,
      lines: journalForm.lines.map((l) => ({
        account_id: l.account_id,
        debit_amount: Number(l.debit_amount) || 0,
        credit_amount: Number(l.credit_amount) || 0,
        narration: l.narration,
      })),
    });

    if (success) {
      setIsJournalModalOpen(false);
      loadAccounts();
      loadTrialBalance();
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountForm.account_code || !accountForm.account_name) return;

    const success = await createAccount(accountForm);
    if (success) {
      setIsAccountModalOpen(false);
    }
  };

  const handleFilterDayBook = (e: React.FormEvent) => {
    e.preventDefault();
    loadDayBook(dayBookDate);
  };

  // Group accounts by Category
  const groupedAccounts = accounts.reduce((acc, a) => {
    if (!acc[a.account_type]) acc[a.account_type] = [];
    acc[a.account_type].push(a);
    return acc;
  }, {} as Record<AccountCategory, ChartOfAccount[]>);

  const categoryLabels: Record<AccountCategory, string> = {
    ASSET: 'Assets (1000s)',
    LIABILITY: 'Liabilities (2000s)',
    EQUITY: 'Owner Equity & Capital (3000s)',
    INCOME: 'Income & Revenue (4000s)',
    EXPENSE: 'Expenditure & COGS (5000s)',
  };

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-y-auto">
      {/* Top Header */}
      <div className="p-6 border-b border-border bg-card/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Accounting & General Ledger</h1>
              <p className="text-sm text-muted-foreground">
                Double-entry Day Book, Chart of Accounts, manual Journal Vouchers & Trial Balance
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleExportExcel}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-card text-foreground hover:bg-secondary border border-border flex items-center gap-1.5 transition"
              title="Export Current Accounting View to Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export</span>
            </button>
            <button
              onClick={() => {
                if (activeTab === 'daybook') {
                  setPrintTarget({
                    kind: 'report',
                    report: {
                      title: 'ACCOUNTING DAY BOOK REGISTER',
                      dateRange:
                        dayBookDate.startDate || dayBookDate.endDate
                          ? `${dayBookDate.startDate || 'Start'} to ${dayBookDate.endDate || 'Present'}`
                          : 'All Entries',
                      columns: [
                        { key: 'date', label: 'Date', isMono: true },
                        { key: 'voucher', label: 'Voucher #', isMono: true },
                        { key: 'type', label: 'Type' },
                        { key: 'particulars', label: 'Particulars / Account' },
                        { key: 'debit', label: 'Debit (₹)', align: 'right', isCurrency: true },
                        { key: 'credit', label: 'Credit (₹)', align: 'right', isCurrency: true },
                      ],
                      rows: dayBook.map((r) => ({
                        date: r.entry_date,
                        voucher: r.voucher_number,
                        type: r.voucher_type_name,
                        particulars: `${r.account_name}${r.party_name ? ` (${r.party_name})` : ''}`,
                        debit: r.debit_amount > 0 ? `₹${r.debit_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—',
                        credit: r.credit_amount > 0 ? `₹${r.credit_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—',
                      })),
                      totalsRow: {
                        particulars: 'TOTAL DAY BOOK',
                        debit: `₹${dayBook.reduce((s, r) => s + (r.debit_amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                        credit: `₹${dayBook.reduce((s, r) => s + (r.credit_amount || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                      },
                    },
                  });
                } else if (activeTab === 'chart') {
                  setPrintTarget({
                    kind: 'report',
                    report: {
                      title: 'CHART OF ACCOUNTS',
                      columns: [
                        { key: 'code', label: 'Code', isMono: true },
                        { key: 'name', label: 'Account Name' },
                        { key: 'type', label: 'Category' },
                        { key: 'balance', label: 'Current Balance (₹)', align: 'right', isCurrency: true },
                      ],
                      rows: accounts.map((a) => ({
                        code: a.account_code,
                        name: a.account_name,
                        type: a.account_type,
                        balance: `₹${(a.current_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                      })),
                    },
                  });
                } else {
                  const tbItems = (trialBalance?.items || []) as TrialBalanceItem[];
                  setPrintTarget({
                    kind: 'report',
                    report: {
                      title: 'TRIAL BALANCE',
                      dateRange: `As of ${trialBalanceDate}`,
                      columns: [
                        { key: 'code', label: 'Code', isMono: true },
                        { key: 'name', label: 'Account Name' },
                        { key: 'type', label: 'Category' },
                        { key: 'debit', label: 'Debit Balance (₹)', align: 'right', isCurrency: true },
                        { key: 'credit', label: 'Credit Balance (₹)', align: 'right', isCurrency: true },
                      ],
                      rows: tbItems.map((l) => ({
                        code: l.account_code,
                        name: l.account_name,
                        type: l.account_type,
                        debit: l.debit_balance > 0 ? `₹${l.debit_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—',
                        credit: l.credit_balance > 0 ? `₹${l.credit_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—',
                      })),
                      totalsRow: {
                        name: 'TOTAL TRIAL BALANCE',
                        debit: `₹${tbItems.reduce((s, l) => s + (l.debit_balance || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                        credit: `₹${tbItems.reduce((s, l) => s + (l.credit_balance || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                      },
                    },
                  });
                }
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-card text-foreground hover:bg-secondary border border-border flex items-center gap-1.5 transition"
              title="Print / Export PDF"
            >
              <Printer className="w-3.5 h-3.5 text-blue-600" />
              <span>Print</span>
            </button>
            <button
              onClick={() => setCurrentRoute('reports')}
              className="px-3 py-2 text-xs font-semibold rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border flex items-center gap-1.5 transition"
              title="View P&L and Balance Sheet Statements"
            >
              <TrendingUp className="w-3.5 h-3.5 text-purple-600" />
              <span>Financial Statements &rarr;</span>
            </button>
            <button
              onClick={() => setIsAccountModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              + Add Account
            </button>
            <button
              onClick={() => {
                setJournalForm({
                  entry_date: new Date().toISOString().split('T')[0],
                  reference_number: '',
                  notes: '',
                  lines: [
                    { account_id: accounts[0]?.account_id || 1, debit_amount: 0, credit_amount: 0, narration: '' },
                    { account_id: accounts[1]?.account_id || 2, debit_amount: 0, credit_amount: 0, narration: '' },
                  ],
                });
                setIsJournalModalOpen(true);
              }}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground flex items-center gap-1.5 shadow-sm transition"
            >
              <Scale className="w-4 h-4" />
              + Manual Journal Voucher (JV)
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 border-b border-border/60 -mb-6">
          <button
            onClick={() => {
              setActiveTab('daybook');
              setSelectedAccountId(null);
            }}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'daybook'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Daily Day Book ({dayBook.length})
          </button>
          <button
            onClick={() => setActiveTab('chart')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'chart'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Chart of Accounts & Ledger ({accounts.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('trial');
              setSelectedAccountId(null);
              loadTrialBalance(trialBalanceDate);
            }}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'trial'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Trial Balance
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-6 flex-1">
        {/* TAB 1: DAY BOOK */}
        {activeTab === 'daybook' && (
          <div className="space-y-4">
            {/* Filter Bar */}
            <form onSubmit={handleFilterDayBook} className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-card/60 border border-border">
              <span className="text-xs text-muted-foreground font-semibold">Date Range:</span>
              <DateRangePickers
                startDate={dayBookDate.startDate}
                endDate={dayBookDate.endDate}
                onStartChange={(d) => setDayBookDate({ ...dayBookDate, startDate: d })}
                onEndChange={(d) => setDayBookDate({ ...dayBookDate, endDate: d })}
                allowClear
                variant="pill"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Filter Vouchers
              </button>
              {(dayBookDate.startDate || dayBookDate.endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setDayBookDate({ startDate: '', endDate: '' });
                    loadDayBook();
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground underline ml-2"
                >
                  Clear Filter
                </button>
              )}
            </form>

            {/* Day Book Table */}
            <div className="rounded-xl border border-border overflow-hidden bg-card/40">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Reference ID</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Particulars / Party</th>
                    <th className="py-3 px-4 font-semibold">Account Mode</th>
                    <th className="py-3 px-4 font-semibold text-right">Debit (In)</th>
                    <th className="py-3 px-4 font-semibold text-right">Credit (Out)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dayBook.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-muted-foreground">
                        No transactions found in this date range.
                      </td>
                    </tr>
                  ) : (
                    dayBook.map((row) => (
                      <tr key={row.id} className="hover:bg-secondary/20 transition">
                        <td className="py-3 px-4 font-mono">{row.entry_date}</td>
                        <td className="py-3 px-4 font-mono font-bold text-primary">{row.voucher_number}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-secondary">
                            {row.voucher_type_name}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-foreground">
                          {row.party_name}
                          {row.notes && <span className="text-[10px] text-muted-foreground block truncate">{row.notes}</span>}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">{row.account_name}</td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-500">
                          {row.debit_amount > 0 ? `₹${row.debit_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-500">
                          {row.credit_amount > 0 ? `₹${row.credit_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: CHART OF ACCOUNTS & DRILLDOWN LEDGER */}
        {activeTab === 'chart' && (
          <div>
            {selectedAccountId && currentLedger ? (
              // LEDGER DRILLDOWN VIEW
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSelectedAccountId(null)}
                      className="p-1.5 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground transition"
                      title="Back to Accounts"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-primary/20 text-primary font-mono text-xs font-bold">
                          {currentLedger.account.account_code}
                        </span>
                        <h2 className="text-xl font-bold">{currentLedger.account.account_name}</h2>
                      </div>
                      <span className="text-xs text-muted-foreground">Category: {currentLedger.account.account_type}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-muted-foreground">Current Balance</span>
                    <div className="text-2xl font-bold text-primary">
                      ₹{currentLedger.closingBalance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border overflow-hidden bg-card/40">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Date</th>
                        <th className="py-2.5 px-4 font-semibold">Reference ID</th>
                        <th className="py-2.5 px-4 font-semibold">Narration</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Debit</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Credit</th>
                        <th className="py-2.5 px-4 font-semibold text-right">Running Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {currentLedger.lines.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 text-center text-muted-foreground">
                            No ledger journal lines found for this account.
                          </td>
                        </tr>
                      ) : (
                        currentLedger.lines.map((l) => (
                          <tr key={l.line_id} className="hover:bg-secondary/20">
                            <td className="py-2.5 px-4 font-mono">{l.entry_date}</td>
                            <td className="py-2.5 px-4 font-mono font-bold text-primary">{l.entry_number}</td>
                            <td className="py-2.5 px-4 text-muted-foreground">{l.narration || '-'}</td>
                            <td className="py-2.5 px-4 text-right font-medium text-emerald-500">
                              {l.debit_amount > 0 ? `₹${l.debit_amount.toLocaleString('en-IN')}` : '-'}
                            </td>
                            <td className="py-2.5 px-4 text-right font-medium text-rose-500">
                              {l.credit_amount > 0 ? `₹${l.credit_amount.toLocaleString('en-IN')}` : '-'}
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-foreground">
                              ₹{l.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              // CHART OF ACCOUNTS LIST
              <div className="space-y-6">
                {(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'] as AccountCategory[]).map((cat) => {
                  const list = groupedAccounts[cat] || [];
                  return (
                    <div key={cat} className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                        <span>{categoryLabels[cat]}</span>
                        <span>{list.length} Accounts</span>
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {list.map((acc) => (
                          <div
                            key={acc.account_id}
                            onClick={() => loadAccountLedger(acc.account_id)}
                            className="p-3.5 rounded-xl border border-border bg-card/60 hover:border-primary/50 cursor-pointer transition flex items-center justify-between group"
                          >
                            <div className="flex items-center gap-3">
                              <span className="px-2 py-1 rounded bg-secondary font-mono text-[11px] font-bold text-primary">
                                {acc.account_code}
                              </span>
                              <div>
                                <h4 className="font-semibold text-xs text-foreground group-hover:text-primary transition">
                                  {acc.account_name}
                                </h4>
                                <span className="text-[10px] text-muted-foreground">
                                  {acc.is_system ? 'System Account' : 'Custom'}
                                </span>
                              </div>
                            </div>

                            <div className="text-right flex items-center gap-2">
                              <div>
                                <span className="text-xs font-bold text-foreground block">
                                  ₹{acc.current_balance.toLocaleString('en-IN')}
                                </span>
                              </div>
                              <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:translate-x-0.5 transition" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TRIAL BALANCE */}
        {activeTab === 'trial' && (
          <div className="space-y-6">
            {/* Equilibrium Summary Banner */}
            {trialBalance && (
              <div className="p-4 rounded-xl border border-border bg-card/60 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Equilibrium Status</span>
                  <div className="flex items-center gap-2 mt-1">
                    {trialBalance.is_balanced ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        BALANCED (DEBIT = CREDIT)
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-500 border border-rose-500/30 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        OUT OF BALANCE
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Total Debits</span>
                  <div className="text-xl font-bold mt-1 text-emerald-500">
                    ₹{trialBalance.total_debits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold text-muted-foreground uppercase">Total Credits</span>
                  <div className="text-xl font-bold mt-1 text-rose-500">
                    ₹{trialBalance.total_credits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <CalendarDatePicker
                    value={trialBalanceDate}
                    onChange={(d) => {
                      setTrialBalanceDate(d);
                      loadTrialBalance(d);
                    }}
                    variant="pill"
                    align="right"
                    title="Select As-Of Date"
                  />
                  <button
                    onClick={() => loadTrialBalance(trialBalanceDate)}
                    className="p-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80"
                    title="Refresh"
                  >
                    <Scale className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Trial Balance Table */}
            <div className="rounded-xl border border-border overflow-hidden bg-card/40">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Account Code</th>
                    <th className="py-3 px-4 font-semibold">Account Name</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold text-right">Debit Balance</th>
                    <th className="py-3 px-4 font-semibold text-right">Credit Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {trialBalance?.items.map((item) => (
                    <tr key={item.account_id} className="hover:bg-secondary/20 transition">
                      <td className="py-2.5 px-4 font-mono font-bold text-primary">{item.account_code}</td>
                      <td className="py-2.5 px-4 font-medium text-foreground">{item.account_name}</td>
                      <td className="py-2.5 px-4 text-muted-foreground">{item.account_type}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-500">
                        {item.debit_balance > 0 ? `₹${item.debit_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-rose-500">
                        {item.credit_balance > 0 ? `₹${item.credit_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-secondary/60 font-bold border-t-2 border-border text-sm">
                  <tr>
                    <td colSpan={3} className="py-3 px-4 text-right">
                      Grand Equilibrium Totals:
                    </td>
                    <td className="py-3 px-4 text-right text-emerald-500">
                      ₹{trialBalance?.total_debits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right text-rose-500">
                      ₹{trialBalance?.total_credits.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: MANUAL JOURNAL VOUCHER (JV) */}
      {isJournalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-2xl p-6 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="text-lg font-bold">Manual Journal Voucher</h3>
                <p className="text-xs text-muted-foreground">Direct multi-line double-entry adjustment voucher</p>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                  isJournalBalanced
                    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                }`}
              >
                {isJournalBalanced ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" /> Balanced
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" /> Diff: ₹{journalDifference}
                  </>
                )}
              </span>
            </div>

            <form onSubmit={handleSaveJournal} className="space-y-4 mt-4 text-xs overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Voucher Date *</label>
                  <CalendarDatePicker
                    value={journalForm.entry_date}
                    onChange={(d) => setJournalForm({ ...journalForm, entry_date: d })}
                    variant="form"
                    title="Select Voucher Date"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Reference / Note #</label>
                  <input
                    type="text"
                    value={journalForm.reference_number}
                    onChange={(e) => setJournalForm({ ...journalForm, reference_number: e.target.value })}
                    placeholder="e.g. AUDIT-ADJ-2026"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                  />
                </div>
              </div>

              {/* Multi-line Debit / Credit Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold uppercase tracking-wider text-muted-foreground text-[11px]">
                    Ledger Debit & Credit Lines
                  </label>
                  <button
                    type="button"
                    onClick={handleAddJournalLine}
                    className="px-2.5 py-1 text-[11px] font-bold rounded bg-secondary hover:bg-secondary/80 text-foreground"
                  >
                    + Add Line
                  </button>
                </div>

                <div className="rounded-xl border border-border overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/40 text-muted-foreground uppercase border-b border-border">
                      <tr>
                        <th className="py-2 px-3">Account</th>
                        <th className="py-2 px-3 text-right">Debit (₹)</th>
                        <th className="py-2 px-3 text-right">Credit (₹)</th>
                        <th className="py-2 px-3">Narration</th>
                        <th className="py-2 px-3 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {journalForm.lines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-secondary/10">
                          <td className="py-2 px-3">
                            <select
                              value={line.account_id}
                              onChange={(e) => {
                                const next = [...journalForm.lines];
                                next[idx].account_id = parseInt(e.target.value);
                                setJournalForm({ ...journalForm, lines: next });
                              }}
                              className="w-full px-2 py-1 rounded bg-background border border-border"
                            >
                              {accounts.map((a) => (
                                <option key={a.account_id} value={a.account_id}>
                                  {a.account_code} - {a.account_name} ({a.account_type})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={line.debit_amount || ''}
                              onChange={(e) => {
                                const next = [...journalForm.lines];
                                next[idx].debit_amount = parseFloat(e.target.value) || 0;
                                if (parseFloat(e.target.value) > 0) next[idx].credit_amount = 0;
                                setJournalForm({ ...journalForm, lines: next });
                              }}
                              placeholder="0.00"
                              className="w-24 px-2 py-1 text-right rounded border border-border bg-background font-bold text-emerald-500"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="any"
                              min="0"
                              value={line.credit_amount || ''}
                              onChange={(e) => {
                                const next = [...journalForm.lines];
                                next[idx].credit_amount = parseFloat(e.target.value) || 0;
                                if (parseFloat(e.target.value) > 0) next[idx].debit_amount = 0;
                                setJournalForm({ ...journalForm, lines: next });
                              }}
                              placeholder="0.00"
                              className="w-24 px-2 py-1 text-right rounded border border-border bg-background font-bold text-rose-500"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={line.narration}
                              onChange={(e) => {
                                const next = [...journalForm.lines];
                                next[idx].narration = e.target.value;
                                setJournalForm({ ...journalForm, lines: next });
                              }}
                              placeholder="Narration"
                              className="w-full px-2 py-1 rounded border border-border bg-background"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            {journalForm.lines.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveJournalLine(idx)}
                                className="text-muted-foreground hover:text-rose-500"
                              >
                                &times;
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-secondary/40 font-bold border-t border-border">
                      <tr>
                        <td className="py-2 px-3 text-right">Totals:</td>
                        <td className="py-2 px-3 text-right text-emerald-500">₹{totalJournalDebit}</td>
                        <td className="py-2 px-3 text-right text-rose-500">₹{totalJournalCredit}</td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Overall Notes</label>
                <input
                  type="text"
                  value={journalForm.notes}
                  onChange={(e) => setJournalForm({ ...journalForm, notes: e.target.value })}
                  placeholder="e.g. Month-end depreciation adjustment"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsJournalModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isJournalBalanced}
                  className={`px-5 py-2 rounded-lg font-bold ${
                    isJournalBalanced
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'bg-muted text-muted-foreground cursor-not-allowed'
                  }`}
                >
                  Post Journal Voucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD ACCOUNT TO CHART */}
      {isAccountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Add Ledger Account</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Create a new double-entry account in the Chart</p>

            <form onSubmit={handleSaveAccount} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Account Code *</label>
                <input
                  type="text"
                  required
                  value={accountForm.account_code}
                  onChange={(e) => setAccountForm({ ...accountForm, account_code: e.target.value })}
                  placeholder="e.g. 5030"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Account Name *</label>
                <input
                  type="text"
                  required
                  value={accountForm.account_name}
                  onChange={(e) => setAccountForm({ ...accountForm, account_name: e.target.value })}
                  placeholder="e.g. Software & Subscriptions"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                />
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Account Category *</label>
                <select
                  value={accountForm.account_type}
                  onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                >
                  <option value="ASSET">Asset (1000s)</option>
                  <option value="LIABILITY">Liability (2000s)</option>
                  <option value="EQUITY">Equity (3000s)</option>
                  <option value="INCOME">Income / Revenue (4000s)</option>
                  <option value="EXPENSE">Expense / Cost (5000s)</option>
                </select>
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Opening Balance (₹)</label>
                <input
                  type="number"
                  step="any"
                  value={accountForm.opening_balance || ''}
                  onChange={(e) => setAccountForm({ ...accountForm, opening_balance: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsAccountModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  Create Account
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
