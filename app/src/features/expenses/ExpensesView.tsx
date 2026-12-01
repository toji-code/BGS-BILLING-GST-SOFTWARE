import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Filter,
  DollarSign,
  TrendingDown,
  Calendar,
  Tag,
  Receipt,
  CreditCard,
  Building2,
  X,
  Check,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';
import { ExpenseTransaction, ExpenseCategory, CreateExpenseInput } from '../../types/payment';
import { useBankingStore } from '../../store/banking.store';
import { useCompanyStore } from '../../store/company.store';
import { CalendarDatePicker, DateRangePickers } from '../../components/common/CalendarDatePicker';
import { toLocalYMD } from '../../utils/date';

export const ExpensesView: React.FC = () => {
  const [expenses, setExpenses] = useState<ExpenseTransaction[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'ALL' | 'CUSTOM'>('THIS_MONTH');
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    return toLocalYMD(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => toLocalYMD(new Date()));

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isAddCatModalOpen, setIsAddCatModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New Expense Form State
  const [formDate, setFormDate] = useState<string>(() => toLocalYMD(new Date()));
  const [formCategoryId, setFormCategoryId] = useState<number>(1);
  const [formAmount, setFormAmount] = useState<string>('');
  const [formPaymentMode, setFormPaymentMode] = useState<'CASH' | 'BANK'>('CASH');
  const [formBankAccountId, setFormBankAccountId] = useState<number>(1);
  const [formTaxRate, setFormTaxRate] = useState<number>(0);
  const [formTaxType, setFormTaxType] = useState<1 | 2>(1); // 1=Exclusive, 2=Inclusive
  const [formVendorName, setFormVendorName] = useState<string>('');
  const [formVendorGstin, setFormVendorGstin] = useState<string>('');
  const [formRefNumber, setFormRefNumber] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');

  // New Category Form State
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatDesc, setNewCatDesc] = useState<string>('');

  const { accounts, loadAccounts } = useBankingStore();
  const { activeCompany } = useCompanyStore();

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [expRes, catRes] = await Promise.all([
        window.api.listExpenses(),
        window.api.listExpenseCategories(),
      ]);
      if (expRes.success && expRes.expenses) {
        setExpenses(expRes.expenses);
      }
      if (catRes.success && catRes.categories) {
        setCategories(catRes.categories);
        if (catRes.categories.length > 0 && !formCategoryId) {
          setFormCategoryId(catRes.categories[0].category_id);
        }
      }
    } catch (err) {
      console.error('Failed to load expenses data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    loadAccounts();
  }, []);

  // Filtered Expenses
  const filteredExpenses = useMemo(() => {
    const now = new Date();
    const todayStr = toLocalYMD(now);

    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const startOfWeekStr = toLocalYMD(startOfWeek);

    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfMonthStr = toLocalYMD(startOfMonth);

    return expenses.filter((exp) => {
      // Date filter
      if (dateFilter === 'TODAY' && exp.txn_date !== todayStr) return false;
      if (dateFilter === 'THIS_WEEK' && exp.txn_date < startOfWeekStr) return false;
      if (dateFilter === 'THIS_MONTH' && exp.txn_date < startOfMonthStr) return false;
      if (dateFilter === 'CUSTOM') {
        if (customStartDate && exp.txn_date < customStartDate) return false;
        if (customEndDate && exp.txn_date > customEndDate) return false;
      }

      // Category filter
      if (selectedCategory !== 'ALL' && exp.category_name !== selectedCategory) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesRef = exp.txn_ref_number_char?.toLowerCase().includes(q);
        const matchesCat = exp.category_name?.toLowerCase().includes(q);
        const matchesNotes = exp.notes?.toLowerCase().includes(q);
        const matchesVendor = exp.vendor_name?.toLowerCase().includes(q);
        return matchesRef || matchesCat || matchesNotes || matchesVendor;
      }

      return true;
    });
  }, [expenses, dateFilter, customStartDate, customEndDate, selectedCategory, searchQuery]);

  // Metrics
  const metrics = useMemo(() => {
    let total = 0;
    let direct = 0;
    let indirect = 0;

    filteredExpenses.forEach((exp) => {
      const amt = exp.amount || 0;
      total += amt;
      const lower = exp.category_name?.toLowerCase() || '';
      if (lower.includes('freight') || lower.includes('packing') || lower.includes('wages') || lower.includes('direct')) {
        direct += amt;
      } else {
        indirect += amt;
      }
    });

    return { total, direct, indirect, count: filteredExpenses.length };
  }, [filteredExpenses]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(formAmount);
    if (!amt || amt <= 0) {
      setErrorMsg('Please enter a valid expense amount.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const payload: CreateExpenseInput = {
        category_id: formCategoryId,
        expense_date: formDate,
        amount: amt,
        payment_mode: formPaymentMode,
        bank_account_id: formPaymentMode === 'BANK' ? formBankAccountId : 1,
        tax_rate: formTaxRate,
        is_tax_inclusive: formTaxType === 2,
        vendor_name: formVendorName.trim() || '',
        vendor_gstin: formVendorGstin.trim() || '',
        reference_number: formRefNumber.trim() || '',
        notes: formNotes.trim() || '',
      };

      const res = await window.api.recordExpense(payload);
      if (res.success) {
        setIsAddModalOpen(false);
        setFormAmount('');
        setFormVendorName('');
        setFormVendorGstin('');
        setFormRefNumber('');
        setFormNotes('');
        await loadData();
      } else {
        setErrorMsg(res.error || 'Failed to record expense.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error occurred while recording expense.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    try {
      const res = await window.api.createExpenseCategory(newCatName.trim(), newCatDesc.trim());
      if (res.success && res.category) {
        setCategories((prev) => [...prev, res.category!]);
        setFormCategoryId(res.category.category_id);
        setIsAddCatModalOpen(false);
        setNewCatName('');
        setNewCatDesc('');
      }
    } catch (err) {
      console.error('Failed to create category:', err);
    }
  };

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2">
            <span>Expenses & Overhead Register</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-rose-50 text-rose-700 border border-rose-200 font-bold">
              {metrics.count} Entries
            </span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track business operating costs, indirect overheads, GST input claims & petty cash outflows
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsAddCatModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            <Tag className="w-3.5 h-3.5 text-primary" />
            <span>Add Category</span>
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 hover:bg-rose-700 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Record Expense</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Total Expenses
            </div>
            <div className="text-lg font-bold text-slate-900 font-mono">
              ₹ {metrics.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Direct Expenses
            </div>
            <div className="text-lg font-bold text-blue-700 font-mono">
              ₹ {metrics.direct.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Indirect Overheads
            </div>
            <div className="text-lg font-bold text-amber-700 font-mono">
              ₹ {metrics.indirect.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Categories Active
            </div>
            <div className="text-lg font-bold text-slate-800 font-mono">
              {categories.length} Categories
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by ref, category or vendor..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 outline-none focus:border-primary"
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.category_id} value={c.category_name}>
                {c.category_name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto justify-end">
          <button
            onClick={() => setDateFilter('TODAY')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              dateFilter === 'TODAY'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Today
          </button>
          <button
            onClick={() => setDateFilter('THIS_WEEK')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              dateFilter === 'THIS_WEEK'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            This Week
          </button>
          <button
            onClick={() => setDateFilter('THIS_MONTH')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              dateFilter === 'THIS_MONTH'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            This Month
          </button>
          <button
            onClick={() => setDateFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              dateFilter === 'ALL'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            All Time
          </button>
          <button
            onClick={() => setDateFilter('CUSTOM')}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              dateFilter === 'CUSTOM'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Custom</span>
          </button>
          {dateFilter === 'CUSTOM' && (
            <DateRangePickers
              startDate={customStartDate}
              endDate={customEndDate}
              onStartChange={setCustomStartDate}
              onEndChange={setCustomEndDate}
              allowClear
              variant="compact"
            />
          )}
        </div>
      </div>

      {/* Expenses Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase text-[11px] font-semibold tracking-wider">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Ref Number</th>
                <th className="py-3 px-4">Expense Category</th>
                <th className="py-3 px-4">Vendor / Payee</th>
                <th className="py-3 px-4">Payment Account</th>
                <th className="py-3 px-4">Description / Notes</th>
                <th className="py-3 px-4 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Loading expenses register...
                  </td>
                </tr>
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-slate-700">No expense records found</p>
                    <p className="text-xs text-slate-400 mt-0.5">Click "+ Record Expense" to log your first business expense</p>
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((exp) => (
                  <tr key={exp.txn_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-slate-600">{exp.txn_date}</td>
                    <td className="py-3 px-4 font-mono font-bold text-slate-800">
                      {exp.txn_ref_number_char}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                        <Tag className="w-3 h-3" />
                        {exp.category_name}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      {exp.vendor_name || <span className="text-slate-400">-</span>}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                        {exp.payment_mode === 'CASH' ? 'Cash in Hand' : exp.bank_account_name || 'Bank Account'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500 truncate max-w-xs">
                      {exp.notes || '-'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-rose-600 text-sm">
                      ₹ {(exp.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Expense Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 text-base flex items-center gap-2">
                <Receipt className="w-5 h-5 text-rose-600" />
                Record Business Expense
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expense Category *
                  </label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(Number(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary outline-none"
                    required
                  >
                    {categories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.category_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expense Date *
                  </label>
                  <CalendarDatePicker
                    value={formDate}
                    onChange={setFormDate}
                    variant="form"
                    title="Select Expense Date"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Amount (₹) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  placeholder="0.00"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-900 focus:border-primary outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Paid Via *
                  </label>
                  <select
                    value={formPaymentMode}
                    onChange={(e) => setFormPaymentMode(e.target.value as 'CASH' | 'BANK')}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary outline-none"
                  >
                    <option value="CASH">Cash in Hand</option>
                    <option value="BANK">Bank Account / Online</option>
                  </select>
                </div>

                {formPaymentMode === 'BANK' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Bank Account
                    </label>
                    <select
                      value={formBankAccountId}
                      onChange={(e) => setFormBankAccountId(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary outline-none"
                    >
                      {accounts.map((b) => (
                        <option key={b.account_id} value={b.account_id}>
                          {b.account_name} ({b.bank_name})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      GST Tax Slab
                    </label>
                    <select
                      value={formTaxRate}
                      onChange={(e) => setFormTaxRate(Number(e.target.value))}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary outline-none"
                    >
                      <option value={0}>0% (None)</option>
                      <option value={5}>GST @ 5%</option>
                      <option value={12}>GST @ 12%</option>
                      <option value={18}>GST @ 18%</option>
                      <option value={28}>GST @ 28%</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payee / Vendor Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Reliance Energy"
                    value={formVendorName}
                    onChange={(e) => setFormVendorName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bill / Voucher Ref No
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. BILL-4912"
                    value={formRefNumber}
                    onChange={(e) => setFormRefNumber(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 font-mono focus:border-primary outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Remarks / Description
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Notes about this expense..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 resize-none focus:border-primary outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-rose-600 text-white rounded-xl text-xs font-semibold shadow-md shadow-rose-600/20 hover:bg-rose-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Recording...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {isAddCatModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Tag className="w-4 h-4 text-primary" />
                Add Expense Category
              </h3>
              <button
                onClick={() => setIsAddCatModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Office Stationery"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Pens, paper, printer toner"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:border-primary outline-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddCatModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-primary text-white rounded-lg text-xs font-semibold hover:bg-primary-hover shadow-sm"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
