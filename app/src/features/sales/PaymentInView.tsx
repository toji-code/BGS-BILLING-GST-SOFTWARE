import React, { useEffect, useState, useMemo } from 'react';
import {
  ArrowDownLeft,
  Plus,
  Search,
  Printer,
  FileSpreadsheet,
  Trash2,
  Calendar,
  Building,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Wallet,
  QrCode,
  SlidersHorizontal,
} from 'lucide-react';
import { usePaymentStore } from '../../store/payment.store';
import { usePartyStore } from '../../store/party.store';
import { useBankingStore } from '../../store/banking.store';
import { useCompanyStore } from '../../store/company.store';
import { TXN_TYPE_PAYMENT_IN } from '../../types/transaction';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';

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

  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<
    'All' | 'This Week' | 'This Month' | 'Last Month' | 'This Quarter' | 'Half Year' | 'This Year' | 'Custom Range'
  >('All');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    party_id: 0,
    payment_date: new Date().toISOString().split('T')[0],
    total_amount: 0,
    payment_mode: 'CASH' as 'CASH' | 'BANK' | 'CHEQUE' | 'UPI',
    bank_account_id: 1,
    cheque_number: '',
    cheque_date: new Date().toISOString().split('T')[0],
    cheque_bank_name: '',
    reference_number: '',
    notes: '',
    auto_allocate_fifo: true,
  });
  const [manualAllocations, setManualAllocations] = useState<Record<number, number>>({});

  useEffect(() => {
    loadPayments();
    loadParties();
    loadAccounts();
  }, [loadPayments, loadParties, loadAccounts]);

  // Filter and sort payments strictly for Payment-In (Receipts)
  const receipts = useMemo(() => {
    let list = payments.filter((p) => p.txn_type === TXN_TYPE_PAYMENT_IN);

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter((p) => {
        const matchParty = p.party_name?.toLowerCase().includes(q);
        const matchRef = p.txn_ref_number_char?.toLowerCase().includes(q);
        return matchParty || matchRef;
      });
    }

    const now = new Date();
    if (dateFilter === 'This Week') {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(now.getDate() - 7);
      list = list.filter((p) => new Date(p.txn_date) >= oneWeekAgo);
    } else if (dateFilter === 'This Month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      list = list.filter((p) => new Date(p.txn_date) >= startOfMonth);
    } else if (dateFilter === 'Last Month') {
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      list = list.filter((p) => {
        const d = new Date(p.txn_date);
        return d >= startOfLastMonth && d <= endOfLastMonth;
      });
    } else if (dateFilter === 'This Quarter') {
      const currentQuarter = Math.floor(now.getMonth() / 3);
      const startOfQuarter = new Date(now.getFullYear(), currentQuarter * 3, 1);
      list = list.filter((p) => new Date(p.txn_date) >= startOfQuarter);
    } else if (dateFilter === 'Half Year') {
      const halfYearAgo = new Date();
      halfYearAgo.setMonth(now.getMonth() - 6);
      list = list.filter((p) => new Date(p.txn_date) >= halfYearAgo);
    } else if (dateFilter === 'This Year') {
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      list = list.filter((p) => new Date(p.txn_date) >= startOfYear);
    } else if (dateFilter === 'Custom Range') {
      if (customStartDate) {
        list = list.filter((p) => p.txn_date >= customStartDate);
      }
      if (customEndDate) {
        list = list.filter((p) => p.txn_date <= customEndDate);
      }
    }

    // Sort By
    list.sort((a, b) => {
      if (sortBy === 'date_asc') {
        return new Date(a.txn_date).getTime() - new Date(b.txn_date).getTime();
      } else if (sortBy === 'amount_desc') {
        return (b.total_amount || 0) - (a.total_amount || 0);
      } else if (sortBy === 'amount_asc') {
        return (a.total_amount || 0) - (b.total_amount || 0);
      }
      return new Date(b.txn_date).getTime() - new Date(a.txn_date).getTime();
    });

    return list;
  }, [payments, searchTerm, dateFilter, customStartDate, customEndDate, sortBy]);

  // KPIs
  const totalReceived = useMemo(() => {
    return receipts.reduce((sum, p) => sum + (p.total_amount || 0), 0);
  }, [receipts]);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayReceived = useMemo(() => {
    return receipts
      .filter((p) => p.txn_date === todayStr)
      .reduce((sum, p) => sum + (p.total_amount || 0), 0);
  }, [receipts, todayStr]);

  const customerParties = useMemo(() => {
    return parties.filter((p) => p.name_type === 1 || p.name_type === 3);
  }, [parties]);

  const handlePartyChange = async (partyId: number) => {
    setPaymentForm((prev) => ({ ...prev, party_id: partyId }));
    setManualAllocations({});
    if (partyId > 0) {
      await loadUnpaidInvoices(partyId, 'SALE');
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
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 text-foreground select-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
            <span>Payment-In (Customer Receipts)</span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Record incoming collections, bank credits, cash settlements & invoice allocations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportExcel}
            className="gap-1.5 text-xs font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export Excel</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
            className="gap-1.5 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5 text-blue-600" />
            <span>Print</span>
          </Button>

          <Button
            size="sm"
            onClick={() => setIsModalOpen(true)}
            className="gap-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Record Payment-In</span>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Collections
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            ₹ {totalReceived.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            From {receipts.length} receipts
          </div>
        </Card>

        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Today's Collections
          </div>
          <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
            ₹ {todayReceived.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {todayStr}
          </div>
        </Card>

        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Vouchers Recorded
          </div>
          <div className="text-2xl font-bold font-mono text-foreground mt-1">
            {receipts.length}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Committed in SQLite
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="p-4 bg-card border-border shadow-xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Customer or Voucher #..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-secondary/40 border border-border rounded-lg pl-8 pr-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Presets */}
            <div className="flex items-center gap-1 bg-secondary/40 border border-border rounded-lg px-2.5 py-1">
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

            {/* Custom Range Picker */}
            {dateFilter === 'Custom Range' && (
              <div className="flex items-center gap-1.5 bg-secondary/40 border border-border rounded-lg px-2.5 py-1">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="bg-transparent border-0 text-foreground font-mono text-xs focus:outline-none"
                  title="From Date"
                />
                <span className="text-muted-foreground">to</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="bg-transparent border-0 text-foreground font-mono text-xs focus:outline-none"
                  title="To Date"
                />
              </div>
            )}

            {/* Sort Selector */}
            <div className="flex items-center gap-1 bg-secondary/40 border border-border rounded-lg px-2.5 py-1">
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

            {(dateFilter !== 'All' || customStartDate || customEndDate || searchTerm) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDateFilter('All');
                  setCustomStartDate('');
                  setCustomEndDate('');
                  setSearchTerm('');
                }}
                className="text-xs h-7 px-2 text-muted-foreground hover:text-foreground"
              >
                Clear
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Receipts Table */}
      <Card className="p-5 bg-card border-border shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground text-[11px] font-semibold uppercase">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Voucher #</th>
                <th className="py-2.5 px-3">Customer Name</th>
                <th className="py-2.5 px-3">Mode / Account</th>
                <th className="py-2.5 px-3">Settled Invoices</th>
                <th className="py-2.5 px-3 text-right">Amount Received</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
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
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => handleDelete(r.txn_id)}
                        className="p-1 hover:bg-rose-500/10 text-rose-500 rounded transition"
                        title="Delete Receipt"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* RECORD PAYMENT-IN MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl shadow-2xl max-w-lg w-full p-6 text-foreground">
            <div className="flex items-center justify-between pb-3 border-b border-border mb-4">
              <h3 className="font-bold text-base flex items-center gap-2">
                <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
                <span>Record Payment-In (Customer Receipt)</span>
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
                <label className="block font-semibold mb-1">Customer / Party *</label>
                <select
                  value={paymentForm.party_id}
                  onChange={(e) => handlePartyChange(Number(e.target.value))}
                  required
                  className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                >
                  <option value={0}>-- Select Customer --</option>
                  {customerParties.map((p) => (
                    <option key={p.name_id} value={p.name_id}>
                      {p.full_name} (Bal: ₹{p.amount})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Receipt Date *</label>
                  <input
                    type="date"
                    value={paymentForm.payment_date}
                    onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
                    required
                    className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none font-mono"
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
                    <input
                      type="date"
                      value={paymentForm.cheque_date}
                      onChange={(e) => setPaymentForm({ ...paymentForm, cheque_date: e.target.value })}
                      className="w-full bg-background border border-border rounded p-1.5 text-xs font-mono"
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
                <label className="block font-semibold mb-1">Amount Received (₹) *</label>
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

              {/* Unpaid Invoices Allocation */}
              {unpaidInvoices.length > 0 && (
                <div className="p-3 bg-secondary/20 border border-border rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs">Unpaid Invoices ({unpaidInvoices.length})</span>
                    <label className="flex items-center gap-1.5 text-muted-foreground text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={paymentForm.auto_allocate_fifo}
                        onChange={(e) =>
                          setPaymentForm({ ...paymentForm, auto_allocate_fifo: e.target.checked })
                        }
                      />
                      <span>Auto-allocate FIFO</span>
                    </label>
                  </div>

                  {!paymentForm.auto_allocate_fifo && (
                    <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                      {unpaidInvoices.map((inv) => {
                        const isAllocated = (manualAllocations[inv.txn_id] || 0) > 0;
                        return (
                          <div
                            key={inv.txn_id}
                            className={`flex items-center justify-between p-2 rounded text-xs transition-colors border ${
                              isAllocated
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
    </div>
  );
};
