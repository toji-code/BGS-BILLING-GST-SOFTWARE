import React, { useEffect, useState, useMemo } from 'react';
import {
  ArrowDownLeft,
  Plus,
  Trash2,
  CheckCircle2,
  RefreshCw,
  DollarSign,
  Clock,
  Link2,
} from 'lucide-react';
import { usePaymentStore } from '../../store/payment.store';
import { PaymentTransaction } from '../../types/payment';
import { usePartyStore } from '../../store/party.store';
import { useBankingStore } from '../../store/banking.store';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { TXN_TYPE_PAYMENT_IN } from '../../types/transaction';
import { Button } from '../../components/ui/button';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';
import { LinkPaymentModal } from '../../components/common/LinkPaymentModal';
import {
  TransactionFilterBar,
  StandardDatePreset,
  getPresetDateRange,
} from '../../components/common/TransactionFilterBar';
import { SortableTh, useTableSort } from '../../components/common/SortableTableHeader';
import { toLocalYMD } from '../../utils/date';

type PaymentInSortCol = 'date' | 'voucher' | 'party' | 'mode' | 'settled' | 'amount';

export const PaymentInView: React.FC = () => {
  const {
    payments,
    loading,
    unpaidInvoices,
    loadPayments,
    loadUnpaidInvoices,
    recordPayment,
    deletePayment,
  } = usePaymentStore();

  const { parties, loadParties } = usePartyStore();
  const { accounts, loadAccounts } = useBankingStore();
  const { activeCompany } = useCompanyStore();
  const { setCurrentRoute, setAnalyticsMode } = useUIStore();

  const defaultRange = useMemo(() => getPresetDateRange('this_month'), []);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<StandardDatePreset>('this_month');
  const [customStartDate, setCustomStartDate] = useState(defaultRange.startDate);
  const [customEndDate, setCustomEndDate] = useState(defaultRange.endDate);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    party_id: 0,
    payment_date: toLocalYMD(new Date()),
    total_amount: 0,
    payment_mode: 'CASH' as 'CASH' | 'BANK' | 'CHEQUE' | 'UPI',
    bank_account_id: 1,
    cheque_number: '',
    cheque_date: toLocalYMD(new Date()),
    cheque_bank_name: '',
    reference_number: '',
    notes: '',
    auto_allocate_fifo: true,
  });
  const [manualAllocations, setManualAllocations] = useState<Record<number, number>>({});
  const [billLookupScope, setBillLookupScope] = useState<'SALE' | 'PURCHASE' | 'ALL'>('SALE');
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkingTargetPayment, setLinkingTargetPayment] = useState<PaymentTransaction | null>(null);

  useEffect(() => {
    loadPayments();
    loadParties();
    loadAccounts();
  }, [loadPayments, loadParties, loadAccounts]);

  // Filter payments strictly for Payment-In (Receipts)
  const filteredReceipts = useMemo(() => {
    let list = payments.filter((p) => p.txn_type === TXN_TYPE_PAYMENT_IN);

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter((p) => {
        const matchParty = p.party_name?.toLowerCase().includes(q);
        const matchRef = p.txn_ref_number_char?.toLowerCase().includes(q);
        return matchParty || matchRef;
      });
    }

    if (customStartDate) {
      list = list.filter((p) => (p.txn_date || '').slice(0, 10) >= customStartDate);
    }
    if (customEndDate) {
      list = list.filter((p) => (p.txn_date || '').slice(0, 10) <= customEndDate);
    }

    return list;
  }, [payments, searchTerm, customStartDate, customEndDate]);

  const {
    sortState,
    toggleSort,
    sortedItems: receipts,
  } = useTableSort<PaymentTransaction, PaymentInSortCol>(filteredReceipts, {
    date: (r) => (r.txn_date || '').slice(0, 10),
    voucher: (r) => r.txn_ref_number_char || '',
    party: (r) => r.party_name || '',
    mode: (r) => `${r.payment_mode || ''} ${r.bank_account_name || ''}`,
    settled: (r) => (r.allocated_invoices || []).map((i) => i.invoice_ref).join(', '),
    amount: (r) => r.total_amount || 0,
  });

  // KPIs
  const totalReceived = useMemo(() => {
    return receipts.reduce((sum, p) => sum + (p.total_amount || 0), 0);
  }, [receipts]);

  const todayStr = toLocalYMD(new Date());
  const todayReceived = useMemo(() => {
    return receipts
      .filter((p) => (p.txn_date || '').slice(0, 10) === todayStr)
      .reduce((sum, p) => sum + (p.total_amount || 0), 0);
  }, [receipts, todayStr]);

  const linkedAmount = useMemo(() => {
    return receipts.reduce(
      (sum, p) =>
        sum + (p.allocated_invoices || []).reduce((acc, inv) => acc + Number(inv.allocated_amount || 0), 0),
      0
    );
  }, [receipts]);

  const allParties = useMemo(() => {
    return [...parties].sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));
  }, [parties]);

  const handlePartyChange = async (partyId: number, scope: 'SALE' | 'PURCHASE' | 'ALL' = billLookupScope) => {
    setPaymentForm((prev) => ({ ...prev, party_id: partyId }));
    setManualAllocations({});
    if (partyId > 0) {
      await loadUnpaidInvoices(partyId, scope);
    }
  };

  const handleBillScopeChange = async (scope: 'SALE' | 'PURCHASE' | 'ALL') => {
    setBillLookupScope(scope);
    setManualAllocations({});
    if (paymentForm.party_id > 0) {
      await loadUnpaidInvoices(paymentForm.party_id, scope);
    }
  };

  const handleManualAllocationChange = (invId: number, amt: number) => {
    const next = { ...manualAllocations, [invId]: amt };
    setManualAllocations(next);
    const sum = Object.values(next).reduce((a, b) => a + (Number(b) || 0), 0);
    setPaymentForm((prev) => ({ ...prev, total_amount: sum }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.party_id) {
      alert('Please select a customer.');
      return;
    }
    if (paymentForm.total_amount <= 0) {
      alert('Payment amount must be greater than zero.');
      return;
    }

    setIsSubmitting(true);
    try {
      const allocations = paymentForm.auto_allocate_fifo
        ? []
        : Object.entries(manualAllocations)
          .filter(([_, amt]) => amt > 0)
          .map(([invId, amt]) => ({ invoice_txn_id: Number(invId), allocated_amount: amt }));

      const success = await recordPayment({
        txn_type: TXN_TYPE_PAYMENT_IN,
        party_id: paymentForm.party_id,
        total_amount: Number(paymentForm.total_amount),
        payment_date: paymentForm.payment_date,
        payment_mode: paymentForm.payment_mode,
        bank_account_id:
          paymentForm.payment_mode === 'CASH' ? 1 : (paymentForm.bank_account_id || 1),
        cheque_number:
          paymentForm.payment_mode === 'CHEQUE' ? (paymentForm.cheque_number || '') : '',
        cheque_date:
          paymentForm.payment_mode === 'CHEQUE' ? (paymentForm.cheque_date || '') : '',
        cheque_bank_name:
          paymentForm.payment_mode === 'CHEQUE' ? (paymentForm.cheque_bank_name || '') : '',
        reference_number: paymentForm.reference_number || '',
        notes: paymentForm.notes || '',
        auto_allocate_fifo: paymentForm.auto_allocate_fifo,
        allocations,
      });

      if (success) {
        setIsModalOpen(false);
        setPaymentForm({
          party_id: 0,
          payment_date: new Date().toISOString().split('T')[0],
          total_amount: 0,
          payment_mode: 'CASH',
          bank_account_id: accounts[0]?.account_id || 1,
          cheque_number: '',
          cheque_date: new Date().toISOString().split('T')[0],
          cheque_bank_name: '',
          reference_number: '',
          notes: '',
          auto_allocate_fifo: true,
        });
        setManualAllocations({});
        loadPayments();
      }
    } catch (err) {
      console.error('Submit payment error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (txnId: number) => {
    if (window.confirm('Are you sure you want to delete this payment receipt? Ledger balances will be rolled back.')) {
      await deletePayment(txnId);
      loadPayments();
    }
  };

  const handleExportExcel = () => {
    let csv = `PAYMENT IN (CUSTOMER RECEIPTS)\n`;
    csv += `Company: ${activeCompany?.name || 'Company'}\n`;
    csv += `Exported: ${new Date().toLocaleDateString()}\n\n`;
    csv += `Date,Voucher #,Customer Name,Payment Mode,Account,Settled Invoices,Amount\n`;

    receipts.forEach((r) => {
      const settled = (r.allocated_invoices || []).map((i) => i.invoice_ref).join('; ');
      csv += `"${r.txn_date}","${r.txn_ref_number_char}","${r.party_name}","${r.payment_mode}","${r.bank_account_name || 'Cash'}","${settled}",${r.total_amount}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Payment_In_Receipts_${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto pb-12 text-foreground select-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ArrowDownLeft className="w-6 h-6 text-emerald-600" />
            <span>Payment-In (Customer Receipts)</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Record incoming collections, bank credits, cash settlements & bill linking
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => loadPayments()}
            disabled={loading}
            className="p-2.5 rounded-xl border border-border bg-card hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setLinkingTargetPayment(null);
              setIsLinkModalOpen(true);
            }}
            className="flex items-center gap-2 py-2.5 px-4 border border-border bg-card hover:bg-secondary text-foreground font-semibold rounded-xl text-xs shadow-sm transition-all"
            title="Link an existing Payment-In receipt to unpaid bills of that party"
          >
            <Link2 className="w-4 h-4 text-primary" />
            <span>Link Payment</span>
          </button>

          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 py-3 px-6 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-md transition-all"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Record Payment-In</span>
          </button>
        </div>
      </div>

      {/* Dynamic KPI Stats Strip (Matches Sales Page Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Total Collections</p>
            <h3 className="text-xl font-bold font-mono text-emerald-500 mt-1">
              ₹{totalReceived.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Filtered timeframe receipts</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Today's Collections</p>
            <h3 className="text-xl font-bold font-mono text-blue-500 mt-1">
              ₹{todayReceived.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">{todayStr}</span>
          </div>
          <div className="p-3 bg-blue-500/10 text-blue-500 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Linked to Bills</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              ₹{linkedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h3>
            <span className="text-[10px] text-muted-foreground">Settled against invoices</span>
          </div>
          <div className="p-3 bg-primary/10 text-primary rounded-xl">
            <Link2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium">Total Vouchers Count</p>
            <h3 className="text-xl font-bold font-mono text-foreground mt-1">
              {receipts.length}
            </h3>
            <span className="text-[10px] text-muted-foreground">Receipts in active filter</span>
          </div>
          <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Standardized Filter and Search Bar */}
      <TransactionFilterBar
        searchQuery={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search Customer or Voucher #..."
        activePreset={dateFilter}
        onPresetChange={(preset, s, e) => {
          setDateFilter(preset);
          setCustomStartDate(s);
          setCustomEndDate(e);
        }}
        startDate={customStartDate}
        endDate={customEndDate}
        onStartDateChange={(d) => {
          setCustomStartDate(d);
          setDateFilter('custom');
        }}
        onEndDateChange={(d) => {
          setCustomEndDate(d);
          setDateFilter('custom');
        }}
        onAnalyticsClick={() => {
          setAnalyticsMode('sales');
          setCurrentRoute('sales-analytics');
        }}
        analyticsTitle="Open Sales Analytics Dashboard"
        onExportClick={handleExportExcel}
        exportTitle="Export Payment-In Receipts to Excel / CSV"
        onPrintClick={() => window.print()}
        printTitle="Print Payment-In Register"
      />

      {/* Receipts Table */}
      <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-secondary/50 text-muted-foreground border-b border-border uppercase text-[11px] font-semibold tracking-wider">
              <tr>
                <SortableTh label="Date" sortKey="date" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Voucher #" sortKey="voucher" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Party Name" sortKey="party" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Mode / Account" sortKey="mode" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Linked Bills" sortKey="settled" sortState={sortState} onSort={toggleSort} />
                <SortableTh label="Amount Received" sortKey="amount" sortState={sortState} onSort={toggleSort} align="right" />
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                    <RefreshCw className="w-4 h-4 animate-spin inline mr-2" />
                    Loading receipts...
                  </td>
                </tr>
              ) : receipts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                    No Payment-In receipts recorded. Click <strong>+ Record Payment-In</strong> to record customer collections.
                  </td>
                </tr>
              ) : (
                receipts.map((r) => (
                  <tr key={r.txn_id} className="hover:bg-secondary/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-muted-foreground">{r.txn_date}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {r.txn_ref_number_char}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-foreground">
                      {r.party_name}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-foreground">{r.payment_mode}</div>
                      <div className="text-[10px] text-muted-foreground">{r.bank_account_name || 'Cash in Hand'}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      {r.allocated_invoices && r.allocated_invoices.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {r.allocated_invoices.map((inv) => (
                            <span
                              key={inv.invoice_txn_id}
                              className="px-1.5 py-0.5 rounded text-[10px] bg-secondary text-secondary-foreground font-mono"
                            >
                              {inv.invoice_ref} (₹{inv.allocated_amount})
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-[10px]">On Account / Advance</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      ₹ {r.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setLinkingTargetPayment(r);
                            setIsLinkModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-[11px] transition-colors"
                          title="Link Payment to Bills"
                        >
                          <Link2 className="w-3 h-3" />
                          <span>Link Payment</span>
                        </button>
                        <button
                          onClick={() => handleDelete(r.txn_id)}
                          className="p-1.5 hover:bg-rose-500/10 text-rose-500 rounded-lg transition"
                          title="Delete Receipt"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RECORD PAYMENT-IN MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl shadow-2xl max-w-lg w-full p-6 text-foreground max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
              <h3 className="font-bold text-base flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
                <span>Record Payment-In</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Party (All Parties) *</label>
                <select
                  value={paymentForm.party_id}
                  onChange={(e) => handlePartyChange(Number(e.target.value))}
                  required
                  className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                >
                  <option value={0}>-- Select Party --</option>
                  {allParties.map((p) => (
                    <option key={p.name_id} value={p.name_id}>
                      {p.full_name} ({p.amount > 0 ? `Receivable: ₹${p.amount.toFixed(2)}` : p.amount < 0 ? `Payable: ₹${Math.abs(p.amount).toFixed(2)}` : 'Settled'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Receipt Date *</label>
                  <CalendarDatePicker
                    value={paymentForm.payment_date}
                    onChange={(d) => setPaymentForm({ ...paymentForm, payment_date: d })}
                    variant="form"
                    title="Select Receipt Date"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Mode *</label>
                  <select
                    value={paymentForm.payment_mode}
                    onChange={(e) =>
                      setPaymentForm({
                        ...paymentForm,
                        payment_mode: e.target.value as any,
                      })
                    }
                    className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                  >
                    <option value="CASH">Cash in Hand</option>
                    <option value="BANK">Bank Transfer / IMPS / NEFT</option>
                    <option value="UPI">UPI QR / Virtual Payment</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>

              {paymentForm.payment_mode !== 'CASH' && (
                <div>
                  <label className="block font-semibold mb-1">Bank Account *</label>
                  <select
                    value={paymentForm.bank_account_id}
                    onChange={(e) =>
                      setPaymentForm({ ...paymentForm, bank_account_id: Number(e.target.value) })
                    }
                    className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                  >
                    {accounts.map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.account_name} ({a.bank_name || 'Bank'}) - Bal: ₹{a.current_balance}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {paymentForm.payment_mode === 'CHEQUE' && (
                <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-secondary/30 border border-border">
                  <div>
                    <label className="block font-semibold mb-1">Cheque No.</label>
                    <input
                      type="text"
                      placeholder="e.g. 000123"
                      value={paymentForm.cheque_number}
                      onChange={(e) => setPaymentForm({ ...paymentForm, cheque_number: e.target.value })}
                      className="w-full bg-background border border-border rounded p-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Cheque Date</label>
                    <CalendarDatePicker
                      value={paymentForm.cheque_date}
                      onChange={(d) => setPaymentForm({ ...paymentForm, cheque_date: d })}
                      variant="form"
                      title="Select Cheque Date"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Bank Name</label>
                    <input
                      type="text"
                      placeholder="e.g. HDFC Bank"
                      value={paymentForm.cheque_bank_name}
                      onChange={(e) => setPaymentForm({ ...paymentForm, cheque_bank_name: e.target.value })}
                      className="w-full bg-background border border-border rounded p-1.5 text-xs"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">Amount Received (₹) *</label>
                  {paymentForm.party_id > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentForm((prev) => ({
                          ...prev,
                          auto_allocate_fifo: !prev.auto_allocate_fifo,
                        }))
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        !paymentForm.auto_allocate_fifo
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-primary/10 text-primary hover:bg-primary/20'
                      }`}
                    >
                      <Link2 className="w-3 h-3" />
                      <span>{!paymentForm.auto_allocate_fifo ? 'Linking Bills' : 'Link Payment'}</span>
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={paymentForm.total_amount || ''}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, total_amount: parseFloat(e.target.value) || 0 })
                  }
                  required
                  placeholder="0.00"
                  className="w-full bg-secondary/40 border border-border rounded-lg p-2.5 text-base font-bold font-mono text-emerald-600 focus:outline-none"
                />
              </div>

              {/* Link Payment / Unpaid Bills Allocation */}
              {paymentForm.party_id > 0 && (
                <div className="p-3 bg-secondary/20 border border-border rounded-lg space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-xs">
                      Link Bills ({unpaidInvoices.length} open)
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="inline-flex items-center bg-background border border-border rounded-lg p-0.5 text-[10px]">
                        {(['SALE', 'PURCHASE', 'ALL'] as const).map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => handleBillScopeChange(sc)}
                            className={`px-2 py-0.5 rounded font-medium ${
                              billLookupScope === sc
                                ? 'bg-primary text-primary-foreground'
                                : 'text-muted-foreground hover:text-foreground'
                            }`}
                          >
                            {sc === 'SALE' ? 'Sales' : sc === 'PURCHASE' ? 'Purchases' : 'All Bills'}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-1 text-muted-foreground text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={paymentForm.auto_allocate_fifo}
                          onChange={(e) =>
                            setPaymentForm({ ...paymentForm, auto_allocate_fifo: e.target.checked })
                          }
                        />
                        <span>Auto FIFO</span>
                      </label>
                    </div>
                  </div>

                  {!paymentForm.auto_allocate_fifo && (
                    unpaidInvoices.length === 0 ? (
                      <div className="py-3 text-center text-[11px] text-muted-foreground">
                        No open bills in this scope. Try switching to &quot;All Bills&quot;.
                      </div>
                    ) : (
                    <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                      {unpaidInvoices.map((inv) => {
                        const isAllocated = (manualAllocations[inv.txn_id] || 0) > 0;
                        return (
                          <div
                            key={inv.txn_id}
                            className={`flex items-center justify-between p-2 rounded text-xs transition-colors border ${isAllocated
                              ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                              : 'bg-background border-border'
                              }`}
                          >
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={isAllocated}
                                onChange={(e) => {
                                  handleManualAllocationChange(
                                    inv.txn_id,
                                    e.target.checked ? inv.txn_balance_amount : 0
                                  );
                                }}
                                className="rounded text-emerald-600 focus:ring-emerald-500"
                              />
                              <div>
                                <span className="font-semibold text-foreground">{inv.txn_ref_number_char}</span>
                                <span className="text-[10px] text-muted-foreground ml-2 font-mono">
                                  Due: ₹{inv.txn_balance_amount.toFixed(2)}
                                </span>
                              </div>
                            </label>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-muted-foreground">Allocate: ₹</span>
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max={inv.txn_balance_amount}
                                placeholder="0.00"
                                value={manualAllocations[inv.txn_id] || ''}
                                onChange={(e) =>
                                  handleManualAllocationChange(inv.txn_id, parseFloat(e.target.value) || 0)
                                }
                                className="w-24 bg-secondary/50 border border-border rounded px-2 py-0.5 text-right font-mono text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    )
                  )}
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">Reference / Note</label>
                <input
                  type="text"
                  placeholder="Optional reference / transaction notes"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  {isSubmitting ? 'Recording...' : 'Record Payment-In'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Existing Payment to Party Bills Modal */}
      <LinkPaymentModal
        isOpen={isLinkModalOpen}
        payment={linkingTargetPayment}
        availablePayments={receipts}
        defaultDirection="SALE"
        accentColor="emerald"
        onClose={() => {
          setIsLinkModalOpen(false);
          setLinkingTargetPayment(null);
        }}
        onLinked={() => loadPayments()}
      />
    </div>
  );
};
