import React, { useEffect, useState } from 'react';
import {
  Landmark,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Plus,
  ArrowRightLeft,
  SlidersHorizontal,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  Building,
  CreditCard,
  QrCode,
  AlertCircle,
  Trash2,
  ExternalLink,
  Printer,
  Check,
} from 'lucide-react';
import { useBankingStore } from '../../store/banking.store';
import { usePaymentStore } from '../../store/payment.store';
import { usePartyStore } from '../../store/party.store';
import { BankAccount, ChequeRecord } from '../../types/banking';
import { UpiQrCode } from '../../components/common/UpiQrCode';
import { TXN_TYPE_PAYMENT_IN, TXN_TYPE_PAYMENT_OUT } from '../../types/transaction';
import { useUIStore } from '../../store/ui.store';
import { usePrintStore } from '../../store/print.store';
import { useCompanyStore } from '../../store/company.store';
import { PrintPreviewTarget } from '../../types/print';
import { UniversalPrintPreviewModal } from '../../components/print/UniversalPrintPreviewModal';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';

export const CashBankView: React.FC = () => {
  const {
    accounts,
    cashSummary,
    cheques,
    loading: bankingLoading,
    loadAccounts,
    loadCashSummary,
    loadCheques,
    createAccount,
    updateAccount,
    adjustCash,
    transferBankToBank,
    updateChequeStatus,
  } = useBankingStore();

  const {
    payments,
    expenses,
    expenseCategories,
    unpaidInvoices,
    loading: paymentLoading,
    loadPayments,
    loadExpenses,
    loadExpenseCategories,
    loadUnpaidInvoices,
    recordPayment,
    deletePayment,
    recordExpense,
    createExpenseCategory,
  } = usePaymentStore();

  const { parties, loadParties } = usePartyStore();

  const { currentRoute, setCurrentRoute } = useUIStore();
  const { config: printConfig, loadConfig: loadPrintConfig, setBusinessUpi } = usePrintStore();
  const { activeCompany } = useCompanyStore();
  const [activeTab, setActiveTab] = useState<'accounts' | 'payments' | 'cheques' | 'expenses' | 'loans' | 'assets'>('accounts');
  const [searchTerm, setSearchTerm] = useState('');
  const [isBusinessUpiOpen, setIsBusinessUpiOpen] = useState(false);
  const [businessUpiInput, setBusinessUpiInput] = useState('');
  const [businessUpiPayeeInput, setBusinessUpiPayeeInput] = useState('');
  const [upiSaveSuccess, setUpiSaveSuccess] = useState(false);
  const [printPreviewTarget, setPrintPreviewTarget] = useState<PrintPreviewTarget | null>(null);

  useEffect(() => {
    loadPrintConfig();
  }, [loadPrintConfig]);

  useEffect(() => {
    if (currentRoute === 'banking-banks' || currentRoute === 'banking') {
      setActiveTab('accounts');
    } else if (currentRoute === 'banking-cash') {
      setActiveTab('accounts');
    } else if (currentRoute === 'banking-cheques') {
      setActiveTab('cheques');
    } else if (currentRoute === 'banking-loans') {
      setActiveTab('loans');
    } else if (currentRoute === 'banking-assets') {
      setActiveTab('assets');
    } else if (currentRoute === 'banking-upi') {
      setActiveTab('accounts');
      setBusinessUpiInput(printConfig.upiId || '');
      setBusinessUpiPayeeInput(printConfig.upiPayeeName || activeCompany?.name || '');
      setIsBusinessUpiOpen(true);
    }
  }, [currentRoute, printConfig.upiId, printConfig.upiPayeeName, activeCompany?.name]);

  // Loans & Assets State
  const [loans, setLoans] = useState<any[]>([]);
  const [fixedAssets, setFixedAssets] = useState<any[]>([]);
  const [isAddLoanOpen, setIsAddLoanOpen] = useState(false);
  const [isRepaymentOpen, setIsRepaymentOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<any | null>(null);
  const [isAddAssetOpen, setIsAddAssetOpen] = useState(false);

  const [loanForm, setLoanForm] = useState({
    account_name: '',
    lender_borrower_name: '',
    loan_type: 'BORROWED' as 'BORROWED' | 'LENT',
    principal_amount: 0,
    interest_rate: 0,
    term_months: 12,
    account_number: '',
    notes: '',
  });

  const [repaymentForm, setRepaymentForm] = useState({
    payment_date: new Date().toISOString().split('T')[0],
    principal_paid: 0,
    interest_paid: 0,
    payment_mode: 'BANK' as 'BANK' | 'CASH' | 'UPI',
    ref_no: '',
    notes: '',
  });

  const [assetForm, setAssetForm] = useState({
    asset_name: '',
    purchase_date: new Date().toISOString().split('T')[0],
    purchase_cost: 0,
    current_value: 0,
    depreciation_rate: 10,
    depreciation_method: 'SLM',
    notes: '',
  });

  const loadLoans = async () => {
    try {
      const res = await window.api.listLoans();
      if (res.success && res.loans) setLoans(res.loans);
    } catch (err) {
      console.error('Load loans error:', err);
    }
  };

  const loadFixedAssets = async () => {
    try {
      const res = await window.api.listFixedAssets();
      if (res.success && res.assets) setFixedAssets(res.assets);
    } catch (err) {
      console.error('Load assets error:', err);
    }
  };

  // Modals
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [isAdjustCashOpen, setIsAdjustCashOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentType, setPaymentType] = useState<number>(TXN_TYPE_PAYMENT_IN);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [activeChequeAction, setActiveChequeAction] = useState<{ cheque: ChequeRecord; action: 'DEPOSIT' | 'CLEAR' | 'BOUNCE' } | null>(null);
  const [selectedUpiAccount, setSelectedUpiAccount] = useState<BankAccount | null>(null);

  // Form states for Add Account
  const [accountForm, setAccountForm] = useState({
    account_name: '',
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    upi_id: '',
    opening_balance: 0,
    account_type: 'BANK' as 'BANK' | 'CASH' | 'OD_LOAN',
    is_default: false,
  });

  // Form states for Adjust Cash
  const [adjustCashForm, setAdjustCashForm] = useState({
    adj_date: new Date().toISOString().split('T')[0],
    adj_type: 19 as 19 | 20,
    amount: 0,
    description: '',
  });

  // Form states for Bank Transfer (Contra)
  const [transferForm, setTransferForm] = useState({
    from_account_id: 1,
    to_account_id: 2,
    amount: 0,
    transfer_date: new Date().toISOString().split('T')[0],
    reference_number: '',
    description: '',
  });

  // Form states for Payment In / Out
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

  // Form states for Expense
  const [expenseForm, setExpenseForm] = useState({
    expense_date: new Date().toISOString().split('T')[0],
    category_id: 1,
    amount: 0,
    tax_rate: 0,
    is_tax_inclusive: false,
    payment_mode: 'CASH' as 'CASH' | 'BANK' | 'CHEQUE' | 'UPI',
    bank_account_id: 1,
    vendor_name: '',
    vendor_gstin: '',
    reference_number: '',
    notes: '',
  });
  const [newCategoryName, setNewCategoryName] = useState('');
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Cheque action form
  const [chequeActionForm, setChequeActionForm] = useState({
    target_bank_id: 1,
    cleared_date: new Date().toISOString().split('T')[0],
    bounce_reason: '',
  });

  useEffect(() => {
    loadAccounts();
    loadCashSummary();
    loadCheques();
    loadPayments();
    loadExpenses();
    loadExpenseCategories();
    loadParties();
    loadLoans();
    loadFixedAssets();
  }, []);

  useEffect(() => {
    const consumePending = () => {
      if ((window as any).__bgsPendingShortcutAction === 'new-bank-account') {
        (window as any).__bgsPendingShortcutAction = null;
        setActiveTab('accounts');
        openAddAccount();
      }
    };
    consumePending();
    const onAction = (e: Event) => {
      const detail = (e as CustomEvent<{ action?: string }>).detail;
      if (detail?.action === 'new-bank-account') {
        (window as any).__bgsPendingShortcutAction = null;
        setActiveTab('accounts');
        openAddAccount();
      }
    };
    window.addEventListener('bgs:shortcut-action', onAction);
    return () => window.removeEventListener('bgs:shortcut-action', onAction);
  }, []);

  const openAddAccount = (account?: BankAccount) => {
    if (account) {
      setEditingAccount(account);
      setAccountForm({
        account_name: account.account_name,
        bank_name: account.bank_name || '',
        account_number: account.account_number || '',
        ifsc_code: account.ifsc_code || '',
        upi_id: account.upi_id || '',
        opening_balance: account.opening_balance,
        account_type: account.account_type === 'CASH' ? 'CASH' : account.account_type === 'OD_LOAN' ? 'OD_LOAN' : 'BANK',
        is_default: Boolean(account.is_default),
      });
    } else {
      setEditingAccount(null);
      setAccountForm({
        account_name: '',
        bank_name: '',
        account_number: '',
        ifsc_code: '',
        upi_id: '',
        opening_balance: 0,
        account_type: 'BANK',
        is_default: false,
      });
    }
    setIsAddAccountOpen(true);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountForm.account_name.trim()) return;

    if (editingAccount) {
      await updateAccount(editingAccount.account_id, accountForm);
    } else {
      await createAccount(accountForm);
    }
    setIsAddAccountOpen(false);
  };

  const handleAdjustCash = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adjustCashForm.amount <= 0) return;
    await adjustCash(adjustCashForm);
    setIsAdjustCashOpen(false);
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (transferForm.amount <= 0) return;
    await transferBankToBank(transferForm);
    setIsTransferOpen(false);
  };

  const handleOpenPayment = (type: number) => {
    setPaymentType(type);
    const initialPartyId = parties[0]?.name_id || 0;
    setPaymentForm({
      party_id: initialPartyId,
      payment_date: new Date().toISOString().split('T')[0],
      total_amount: 0,
      payment_mode: 'CASH',
      bank_account_id: 1,
      cheque_number: '',
      cheque_date: new Date().toISOString().split('T')[0],
      cheque_bank_name: '',
      reference_number: '',
      notes: '',
      auto_allocate_fifo: true,
    });
    setManualAllocations({});
    if (initialPartyId) {
      loadUnpaidInvoices(initialPartyId, type === TXN_TYPE_PAYMENT_IN ? 'SALE' : 'PURCHASE');
    }
    setIsPaymentModalOpen(true);
  };

  const handlePartyChangeInPayment = (partyId: number) => {
    setPaymentForm((prev) => ({ ...prev, party_id: partyId }));
    setManualAllocations({});
    loadUnpaidInvoices(partyId, paymentType === TXN_TYPE_PAYMENT_IN ? 'SALE' : 'PURCHASE');
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.party_id || paymentForm.total_amount <= 0) return;

    const allocations = Object.entries(manualAllocations)
      .filter(([_, amt]) => amt > 0)
      .map(([invId, amt]) => ({
        invoice_txn_id: Number(invId),
        allocated_amount: Number(amt),
      }));

    const success = await recordPayment({
      txn_type: paymentType as 3 | 4,
      party_id: paymentForm.party_id,
      payment_date: paymentForm.payment_date,
      total_amount: paymentForm.total_amount,
      payment_mode: paymentForm.payment_mode,
      bank_account_id: paymentForm.bank_account_id,
      cheque_number: paymentForm.cheque_number,
      cheque_date: paymentForm.cheque_date,
      cheque_bank_name: paymentForm.cheque_bank_name,
      reference_number: paymentForm.reference_number,
      notes: paymentForm.notes,
      auto_allocate_fifo: paymentForm.auto_allocate_fifo,
      allocations,
    });

    if (success) {
      setIsPaymentModalOpen(false);
      loadAccounts();
      loadCashSummary();
      loadCheques();
    }
  };

  const handleAutoAllocateFIFO = () => {
    let remaining = paymentForm.total_amount;
    const newAlloc: Record<number, number> = {};
    for (const inv of unpaidInvoices) {
      if (remaining <= 0) break;
      const amt = Math.min(remaining, inv.txn_balance_amount);
      newAlloc[inv.txn_id] = amt;
      remaining -= amt;
    }
    setManualAllocations(newAlloc);
    setPaymentForm((prev) => ({ ...prev, auto_allocate_fifo: false }));
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expenseForm.amount <= 0 || !expenseForm.category_id) return;

    const success = await recordExpense(expenseForm);
    if (success) {
      setIsExpenseModalOpen(false);
      loadAccounts();
      loadCashSummary();
    }
  };

  const handleExecuteChequeAction = async () => {
    if (!activeChequeAction) return;
    const { cheque, action } = activeChequeAction;

    let newStatus = 2; // DEPOSITED
    if (action === 'CLEAR') newStatus = 3;
    if (action === 'BOUNCE') newStatus = 4;

    await updateChequeStatus({
      cheque_id: cheque.cheque_id,
      new_status: newStatus as 1 | 2 | 3 | 4,
      target_bank_id: chequeActionForm.target_bank_id,
      cleared_date: chequeActionForm.cleared_date,
      bounce_reason: chequeActionForm.bounce_reason,
    });

    setActiveChequeAction(null);
  };

  const handleSaveLoan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loanForm.account_name || loanForm.principal_amount <= 0) return;
    try {
      const res = await window.api.createLoan(loanForm);
      if (res.success) {
        setIsAddLoanOpen(false);
        setLoanForm({
          account_name: '',
          lender_borrower_name: '',
          loan_type: 'BORROWED',
          principal_amount: 0,
          interest_rate: 0,
          term_months: 12,
          account_number: '',
          notes: '',
        });
        await loadLoans();
      }
    } catch (err) {
      console.error('Save loan error:', err);
    }
  };

  const handleSaveRepayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan || repaymentForm.principal_paid <= 0) return;
    try {
      const res = await window.api.recordLoanPayment({
        ...repaymentForm,
        loan_id: selectedLoan.loan_id,
      });
      if (res.success) {
        setIsRepaymentOpen(false);
        setSelectedLoan(null);
        setRepaymentForm({
          payment_date: new Date().toISOString().split('T')[0],
          principal_paid: 0,
          interest_paid: 0,
          payment_mode: 'BANK',
          ref_no: '',
          notes: '',
        });
        await loadLoans();
      }
    } catch (err) {
      console.error('Save repayment error:', err);
    }
  };

  const handleDeleteLoan = async (loanId: number) => {
    if (!window.confirm('Delete this loan account and all its transaction history?')) return;
    try {
      await window.api.deleteLoan(loanId);
      await loadLoans();
    } catch (err) {
      console.error('Delete loan error:', err);
    }
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assetForm.asset_name || assetForm.purchase_cost <= 0) return;
    try {
      const res = await window.api.createFixedAsset(assetForm);
      if (res.success) {
        setIsAddAssetOpen(false);
        setAssetForm({
          asset_name: '',
          purchase_date: new Date().toISOString().split('T')[0],
          purchase_cost: 0,
          current_value: 0,
          depreciation_rate: 10,
          depreciation_method: 'SLM',
          notes: '',
        });
        await loadFixedAssets();
      }
    } catch (err) {
      console.error('Save asset error:', err);
    }
  };

  const handleDeleteAsset = async (assetId: number) => {
    if (!window.confirm('Delete this fixed asset record?')) return;
    try {
      await window.api.deleteFixedAsset(assetId);
      await loadFixedAssets();
    } catch (err) {
      console.error('Delete asset error:', err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-y-auto">
      {/* Top Header */}
      <div className="p-6 border-b border-border bg-card/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20">
                <Landmark className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">Cash & Bank Hub</h1>
                <p className="text-sm text-muted-foreground">
                  Treasury registers, bill-by-bill settlements, cheque lifecycle & expenses
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => openAddAccount()}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border flex items-center gap-1.5 transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Bank Account
            </button>
            <button
              onClick={() => setIsTransferOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border flex items-center gap-1.5 transition"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Contra Transfer
            </button>
            <button
              onClick={() => setIsAdjustCashOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border flex items-center gap-1.5 transition"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Adjust Cash
            </button>
            <button
              onClick={() => handleOpenPayment(TXN_TYPE_PAYMENT_IN)}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-sm transition"
            >
              <ArrowDownLeft className="w-4 h-4" />
              + Payment-In
            </button>
            <button
              onClick={() => handleOpenPayment(TXN_TYPE_PAYMENT_OUT)}
              className="px-4 py-2 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 shadow-sm transition"
            >
              <ArrowUpRight className="w-4 h-4" />
              + Payment-Out
            </button>
            <button
              onClick={() => setIsExpenseModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-500 text-white flex items-center gap-1.5 shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" />
              + Add Expense
            </button>
            <button
              onClick={() => {
                setBusinessUpiInput(printConfig.upiId || '');
                setBusinessUpiPayeeInput(printConfig.upiPayeeName || activeCompany?.name || '');
                setIsBusinessUpiOpen(true);
              }}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-indigo-600/15 hover:bg-indigo-600/25 text-indigo-400 border border-indigo-500/30 flex items-center gap-1.5 transition"
              title="Set Business UPI ID for Invoice QR Codes"
            >
              <QrCode className="w-3.5 h-3.5" />
              {printConfig.upiId ? `UPI: ${printConfig.upiId}` : 'Setup Business UPI'}
            </button>
            <button
              onClick={() =>
                setPrintPreviewTarget({
                  kind: 'report',
                  report: {
                    title: 'CASH & BANK TREASURY SUMMARY',
                    subtitle: 'All Bank Accounts, UPI Handles & Cash Register Balances',
                    dateRange: `As of ${new Date().toLocaleDateString('en-IN')}`,
                    summaryCards: [
                      {
                        label: 'Cash-in-Hand',
                        value: `₹${(cashSummary?.cashInHandBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                      },
                      {
                        label: 'Active Accounts',
                        value: `${accounts.length}`,
                      },
                      {
                        label: 'Business UPI ID',
                        value: printConfig.upiId || 'Not Set',
                      },
                    ],
                    columns: [
                      { key: 'name', label: 'Account Name' },
                      { key: 'bank', label: 'Bank / Type' },
                      { key: 'acno', label: 'A/C Number', isMono: true },
                      { key: 'ifsc', label: 'IFSC', isMono: true },
                      { key: 'upi', label: 'UPI ID', isMono: true },
                      { key: 'balance', label: 'Balance (₹)', align: 'right', isCurrency: true },
                    ],
                    rows: accounts.map((acc) => ({
                      name: acc.account_name,
                      bank: acc.bank_name || acc.account_type || 'Cash',
                      acno: acc.account_number || '—',
                      ifsc: acc.ifsc_code || '—',
                      upi: acc.upi_id || '—',
                      balance: `₹${(acc.current_balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                    })),
                    totalsRow: {
                      name: 'TOTAL TREASURY BALANCE',
                      balance: `₹${accounts
                        .reduce((s, a) => s + (a.current_balance || 0), 0)
                        .toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                    },
                  },
                })
              }
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border flex items-center gap-1.5 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Statement
            </button>
          </div>
        </div>

        {/* Overview KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
          <div className="p-4 rounded-xl border border-border bg-card/60 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cash-in-Hand</span>
              <Wallet className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold mt-2 text-emerald-500">
              ₹{(cashSummary?.cashInHandBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-muted-foreground mt-1 block">Physical Drawer Balance</span>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card/60 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total Bank Balances</span>
              <Building className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold mt-2 text-blue-500">
              ₹{(cashSummary?.totalBankBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-muted-foreground mt-1 block">{accounts.length - 1} Active Bank Accounts</span>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card/60 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Uncleared Inward Cheques</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold mt-2 text-amber-500">
              ₹{(cashSummary?.pendingChequesInwardAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-muted-foreground mt-1 block">
              {cashSummary?.pendingChequesInwardCount || 0} Cheques from Customers
            </span>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card/60 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Uncleared Outward Cheques</span>
              <CreditCard className="w-4 h-4 text-rose-500" />
            </div>
            <div className="text-2xl font-bold mt-2 text-rose-500">
              ₹{(cashSummary?.pendingChequesOutwardAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[11px] text-muted-foreground mt-1 block">
              {cashSummary?.pendingChequesOutwardCount || 0} Cheques Issued to Vendors
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 border-b border-border/60 -mb-6">
          <button
            onClick={() => setActiveTab('accounts')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'accounts'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Bank & Cash Accounts ({accounts.length})
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'payments'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Payments In & Out ({payments.length})
          </button>
          <button
            onClick={() => setActiveTab('cheques')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'cheques'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Cheque Register ({cheques.length})
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'expenses'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Expenses ({expenses.length})
          </button>
          <button
            onClick={() => setActiveTab('loans')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'loans'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Loan Accounts ({loans.length})
          </button>
          <button
            onClick={() => setActiveTab('assets')}
            className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
              activeTab === 'assets'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Fixed Assets ({fixedAssets.length})
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-6 flex-1">
        {/* TAB 1: ACCOUNTS */}
        {activeTab === 'accounts' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {accounts.map((acc) => {
                const isCash = acc.account_id === 1 || acc.account_type === 'CASH';
                return (
                  <div
                    key={acc.account_id}
                    className="p-5 rounded-xl border border-border bg-card/60 hover:border-primary/40 transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`p-2 rounded-lg ${
                              isCash ? 'bg-emerald-500/10 text-emerald-500' : 'bg-blue-500/10 text-blue-500'
                            }`}
                          >
                            {isCash ? <Wallet className="w-5 h-5" /> : <Building className="w-5 h-5" />}
                          </div>
                          <div>
                            <h3 className="font-bold text-sm leading-none">{acc.account_name}</h3>
                            <span className="text-[11px] text-muted-foreground mt-0.5 block">{acc.bank_name || 'Cash Register'}</span>
                          </div>
                        </div>
                        {acc.is_default === 1 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/20 text-primary border border-primary/30">
                            DEFAULT
                          </span>
                        )}
                      </div>

                      <div className="mt-4 pt-3 border-t border-border/50">
                        <span className="text-xs text-muted-foreground">Current Balance</span>
                        <div
                          className={`text-xl font-bold mt-0.5 ${
                            acc.current_balance >= 0 ? 'text-foreground' : 'text-rose-500'
                          }`}
                        >
                          ₹{acc.current_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                      </div>

                      {!isCash && (
                        <div className="mt-3 space-y-1 text-xs text-muted-foreground font-mono">
                          {acc.account_number && <div>A/C: {acc.account_number}</div>}
                          {acc.ifsc_code && <div>IFSC: {acc.ifsc_code}</div>}
                          {acc.upi_id && (
                            <div className="flex items-center justify-between text-primary mt-1">
                              <span>UPI: {acc.upi_id}</span>
                              <button
                                onClick={() => setSelectedUpiAccount(acc)}
                                className="p-1 hover:bg-secondary rounded text-muted-foreground hover:text-foreground"
                                title="Show UPI QR"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-3 border-t border-border flex items-center justify-between text-xs">
                      <button
                        onClick={() => openAddAccount(acc)}
                        className="text-primary hover:underline font-semibold"
                      >
                        Edit Details
                      </button>
                      {isCash && (
                        <button
                          onClick={() => setIsAdjustCashOpen(true)}
                          className="px-2.5 py-1 rounded bg-secondary text-secondary-foreground hover:bg-secondary/80 font-medium"
                        >
                          Adjust Cash
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Recent Cash Adjustments Log */}
            {cashSummary && cashSummary.recentAdjustments.length > 0 && (
              <div className="mt-8">
                <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  Recent Cash Adjustments Audit Log
                </h3>
                <div className="rounded-xl border border-border overflow-hidden bg-card/40">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Date</th>
                        <th className="py-2.5 px-4 font-semibold">Action</th>
                        <th className="py-2.5 px-4 font-semibold">Amount</th>
                        <th className="py-2.5 px-4 font-semibold">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {cashSummary.recentAdjustments.map((adj) => (
                        <tr key={adj.adj_id} className="hover:bg-secondary/20">
                          <td className="py-2.5 px-4 font-mono">{adj.adj_date}</td>
                          <td className="py-2.5 px-4">
                            {adj.adj_type === 19 ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-500">
                                CASH ADDED
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-500">
                                CASH REDUCED
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-4 font-bold ${
                              adj.adj_type === 19 ? 'text-emerald-500' : 'text-rose-500'
                            }`}
                          >
                            {adj.adj_type === 19 ? '+' : '-'}₹{adj.amount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-4 text-muted-foreground">{adj.description || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PAYMENTS */}
        {activeTab === 'payments' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border overflow-hidden bg-card/40">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Reference ID</th>
                    <th className="py-3 px-4 font-semibold">Type</th>
                    <th className="py-3 px-4 font-semibold">Party Name</th>
                    <th className="py-3 px-4 font-semibold">Mode / Account</th>
                    <th className="py-3 px-4 font-semibold">Settled Invoices</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3 px-4 font-semibold text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        No payments recorded yet. Click <strong>+ Payment-In</strong> or <strong>+ Payment-Out</strong> above.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => {
                      const isIn = p.txn_type === TXN_TYPE_PAYMENT_IN;
                      return (
                        <tr key={p.txn_id} className="hover:bg-secondary/20 transition">
                          <td className="py-3 px-4 font-mono">{p.txn_date}</td>
                          <td className="py-3 px-4 font-mono font-bold text-primary">{p.txn_ref_number_char}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                isIn
                                  ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                                  : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                              }`}
                            >
                              {isIn ? 'RECEIPT (IN)' : 'PAYMENT (OUT)'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-foreground">{p.party_name}</td>
                          <td className="py-3 px-4">
                            <span className="font-semibold">{p.payment_mode}</span>
                            <span className="text-[11px] text-muted-foreground block truncate max-w-[140px]">
                              {p.bank_account_name}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {p.allocated_invoices && p.allocated_invoices.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {p.allocated_invoices.map((inv) => (
                                  <span
                                    key={inv.invoice_txn_id}
                                    className="px-1.5 py-0.5 rounded bg-secondary text-[10px] font-mono"
                                  >
                                    {inv.invoice_ref} (₹{inv.allocated_amount})
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-muted-foreground italic text-[11px]">Advance / On Account</span>
                            )}
                          </td>
                          <td className={`py-3 px-4 text-right font-bold text-sm ${isIn ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {isIn ? '+' : '-'}₹{p.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => {
                                if (confirm(`Rollback payment ${p.txn_ref_number_char}? This will restore settled invoices and balances.`)) {
                                  deletePayment(p.txn_id).then(() => {
                                    loadAccounts();
                                    loadCashSummary();
                                  });
                                }
                              }}
                              className="p-1 hover:bg-rose-500/10 rounded text-muted-foreground hover:text-rose-500 transition"
                              title="Delete & Rollback Payment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: CHEQUE REGISTER */}
        {activeTab === 'cheques' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border overflow-hidden bg-card/40">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Cheque #</th>
                    <th className="py-3 px-4 font-semibold">Cheque Date</th>
                    <th className="py-3 px-4 font-semibold">Party</th>
                    <th className="py-3 px-4 font-semibold">Direction</th>
                    <th className="py-3 px-4 font-semibold">Bank</th>
                    <th className="py-3 px-4 font-semibold">Amount</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cheques.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        No cheques currently in register.
                      </td>
                    </tr>
                  ) : (
                    cheques.map((c) => (
                      <tr key={c.cheque_id} className="hover:bg-secondary/20 transition">
                        <td className="py-3 px-4 font-mono font-bold text-primary">{c.cheque_number}</td>
                        <td className="py-3 px-4 font-mono">{c.cheque_date}</td>
                        <td className="py-3 px-4 font-medium">{c.party_name}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              c.direction === 'INWARD'
                                ? 'bg-emerald-500/10 text-emerald-500'
                                : 'bg-rose-500/10 text-rose-500'
                            }`}
                          >
                            {c.direction}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">{c.bank_name || '-'}</td>
                        <td className="py-3 px-4 font-bold text-sm">₹{c.amount.toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4">
                          {c.status === 1 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500 border border-amber-500/30">
                              PENDING DEPOSIT
                            </span>
                          )}
                          {c.status === 2 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-500 border border-blue-500/30">
                              DEPOSITED
                            </span>
                          )}
                          {c.status === 3 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
                              CLEARED ({c.cleared_date})
                            </span>
                          )}
                          {c.status === 4 && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-500 border border-rose-500/30"
                              title={c.bounce_reason || 'Bounced'}
                            >
                              BOUNCED
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          {c.status !== 3 && c.status !== 4 && (
                            <div className="flex items-center justify-center gap-1.5">
                              {c.status === 1 && (
                                <button
                                  onClick={() => setActiveChequeAction({ cheque: c, action: 'DEPOSIT' })}
                                  className="px-2 py-1 text-[11px] font-semibold rounded bg-blue-600 hover:bg-blue-500 text-white"
                                >
                                  Deposit
                                </button>
                              )}
                              <button
                                onClick={() => setActiveChequeAction({ cheque: c, action: 'CLEAR' })}
                                className="px-2 py-1 text-[11px] font-semibold rounded bg-emerald-600 hover:bg-emerald-500 text-white"
                              >
                                Clear
                              </button>
                              <button
                                onClick={() => setActiveChequeAction({ cheque: c, action: 'BOUNCE' })}
                                className="px-2 py-1 text-[11px] font-semibold rounded bg-rose-600 hover:bg-rose-500 text-white"
                              >
                                Bounce
                              </button>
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
        )}

        {/* TAB 4: EXPENSES */}
        {activeTab === 'expenses' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border overflow-hidden bg-card/40">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Reference ID</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold">Paid Through</th>
                    <th className="py-3 px-4 font-semibold">Notes</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-muted-foreground">
                        No expenses recorded yet. Click <strong>+ Add Expense</strong> above.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((e) => (
                      <tr key={e.txn_id} className="hover:bg-secondary/20 transition">
                        <td className="py-3 px-4 font-mono">{e.txn_date}</td>
                        <td className="py-3 px-4 font-mono font-bold text-amber-500">{e.txn_ref_number_char}</td>
                        <td className="py-3 px-4 font-medium">
                          <span className="px-2 py-0.5 rounded bg-secondary font-semibold">{e.category_name}</span>
                        </td>
                        <td className="py-3 px-4 text-muted-foreground">{e.bank_account_name}</td>
                        <td className="py-3 px-4 text-muted-foreground">{e.notes || '-'}</td>
                        <td className="py-3 px-4 text-right font-bold text-sm text-foreground">
                          ₹{e.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: LOAN ACCOUNTS */}
        {activeTab === 'loans' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">Loan & Liability Accounts</h3>
                <p className="text-xs text-muted-foreground">Manage borrowed business loans, lent advances, and monthly EMI repayments</p>
              </div>
              <button
                onClick={() => setIsAddLoanOpen(true)}
                className="px-3.5 py-2 text-xs font-bold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground flex items-center gap-1.5 shadow-sm transition"
              >
                <Plus className="w-3.5 h-3.5" />
                + Add Loan Account
              </button>
            </div>

            <div className="rounded-xl border border-border overflow-hidden bg-card/40">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Account Name</th>
                    <th className="py-3 px-4 font-semibold">Lender / Borrower</th>
                    <th className="py-3 px-4 font-semibold text-center">Type</th>
                    <th className="py-3 px-4 font-semibold text-right">Principal</th>
                    <th className="py-3 px-4 font-semibold text-right">Interest Rate</th>
                    <th className="py-3 px-4 font-semibold text-right">Remaining Balance</th>
                    <th className="py-3 px-4 font-semibold text-center">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loans.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        No loan accounts recorded. Click <strong>+ Add Loan Account</strong> above.
                      </td>
                    </tr>
                  ) : (
                    loans.map((l) => (
                      <tr key={l.loan_id} className="hover:bg-secondary/20 transition">
                        <td className="py-3 px-4 font-bold text-foreground">{l.account_name}</td>
                        <td className="py-3 px-4 text-muted-foreground">{l.lender_borrower_name}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            l.loan_type === 'BORROWED' ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-500'
                          }`}>
                            {l.loan_type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium">₹{Number(l.principal_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-4 text-right font-mono">{l.interest_rate}% p.a.</td>
                        <td className="py-3 px-4 text-right font-bold font-mono text-sm text-foreground">
                          ₹{Number(l.remaining_balance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            l.is_closed === 1 ? 'bg-secondary text-muted-foreground' : 'bg-emerald-500/10 text-emerald-600'
                          }`}>
                            {l.is_closed === 1 ? 'CLOSED' : 'ACTIVE'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          {l.is_closed !== 1 && (
                            <button
                              onClick={() => {
                                setSelectedLoan(l);
                                setIsRepaymentOpen(true);
                              }}
                              className="px-2.5 py-1 text-xs rounded bg-primary/10 text-primary hover:bg-primary/20 font-semibold transition"
                            >
                              Repay / EMI
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteLoan(l.loan_id)}
                            className="p-1 rounded text-muted-foreground hover:text-rose-500 transition"
                            title="Delete Loan"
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
          </div>
        )}

        {/* TAB 6: FIXED ASSETS */}
        {activeTab === 'assets' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">Fixed Assets & Equipment</h3>
                <p className="text-xs text-muted-foreground">Property, machinery, vehicles, and long-term business assets</p>
              </div>
              <button
                onClick={() => setIsAddAssetOpen(true)}
                className="px-3.5 py-2 text-xs font-bold rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground flex items-center gap-1.5 shadow-sm transition"
              >
                <Plus className="w-3.5 h-3.5" />
                + Add Fixed Asset
              </button>
            </div>

            <div className="rounded-xl border border-border overflow-hidden bg-card/40">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground uppercase border-b border-border">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Asset Name</th>
                    <th className="py-3 px-4 font-semibold">Purchase Date</th>
                    <th className="py-3 px-4 font-semibold text-right">Purchase Cost</th>
                    <th className="py-3 px-4 font-semibold text-right">Current Book Value</th>
                    <th className="py-3 px-4 font-semibold text-right">Depreciation</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {fixedAssets.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-muted-foreground">
                        No fixed assets recorded. Click <strong>+ Add Fixed Asset</strong> above.
                      </td>
                    </tr>
                  ) : (
                    fixedAssets.map((a) => (
                      <tr key={a.asset_id} className="hover:bg-secondary/20 transition">
                        <td className="py-3 px-4 font-bold text-foreground">{a.asset_name}</td>
                        <td className="py-3 px-4 font-mono">{a.purchase_date}</td>
                        <td className="py-3 px-4 text-right font-mono">₹{Number(a.purchase_cost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-4 text-right font-bold font-mono text-sm">₹{Number(a.current_value).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                        <td className="py-3 px-4 text-right font-mono">{a.depreciation_rate}% ({a.depreciation_method})</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleDeleteAsset(a.asset_id)}
                            className="p-1 rounded text-muted-foreground hover:text-rose-500 transition"
                            title="Delete Asset"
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
          </div>
        )}
      </div>

      {/* MODAL 1: ADD/EDIT BANK ACCOUNT */}
      {isAddAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-lg font-bold">
              {editingAccount ? 'Edit Bank Account' : 'Add Bank Account'}
            </h3>
            <form onSubmit={handleSaveAccount} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Account Display Name *</label>
                <input
                  type="text"
                  required
                  value={accountForm.account_name}
                  onChange={(e) => setAccountForm({ ...accountForm, account_name: e.target.value })}
                  placeholder="e.g. HDFC Current A/C"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={accountForm.bank_name}
                    onChange={(e) => setAccountForm({ ...accountForm, bank_name: e.target.value })}
                    placeholder="e.g. HDFC Bank"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Account Type</label>
                  <select
                    value={accountForm.account_type}
                    onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    <option value="BANK">Bank Account</option>
                    <option value="CASH">Cash Register</option>
                    <option value="OD_LOAN">OD / Loan Account</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Account Number</label>
                  <input
                    type="text"
                    value={accountForm.account_number}
                    onChange={(e) => setAccountForm({ ...accountForm, account_number: e.target.value })}
                    placeholder="e.g. 50200012345678"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">IFSC Code</label>
                  <input
                    type="text"
                    value={accountForm.ifsc_code}
                    onChange={(e) => setAccountForm({ ...accountForm, ifsc_code: e.target.value.toUpperCase() })}
                    placeholder="e.g. HDFC0001234"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">UPI ID (for instant QR billing)</label>
                <input
                  type="text"
                  value={accountForm.upi_id}
                  onChange={(e) => setAccountForm({ ...accountForm, upi_id: e.target.value })}
                  placeholder="e.g. company@hdfcbank"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              {!editingAccount && (
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Opening Balance (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={accountForm.opening_balance || ''}
                    onChange={(e) => setAccountForm({ ...accountForm, opening_balance: parseFloat(e.target.value) || 0 })}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="is_default"
                  checked={accountForm.is_default}
                  onChange={(e) => setAccountForm({ ...accountForm, is_default: e.target.checked })}
                  className="rounded text-primary focus:ring-primary"
                />
                <label htmlFor="is_default" className="text-muted-foreground cursor-pointer">
                  Set as default bank account
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsAddAccountOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
                >
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADJUST CASH */}
      {isAdjustCashOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Adjust Cash Drawer</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Add or remove cash from drawer with automatic balance audit
            </p>
            <form onSubmit={handleAdjustCash} className="space-y-3.5 mt-4 text-xs">
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Adjustment Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustCashForm({ ...adjustCashForm, adj_type: 19 })}
                    className={`py-2 rounded-lg font-bold border transition ${
                      adjustCashForm.adj_type === 19
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-secondary text-muted-foreground border-border'
                    }`}
                  >
                    + Add Cash (19)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustCashForm({ ...adjustCashForm, adj_type: 20 })}
                    className={`py-2 rounded-lg font-bold border transition ${
                      adjustCashForm.adj_type === 20
                        ? 'bg-rose-600 text-white border-rose-500'
                        : 'bg-secondary text-muted-foreground border-border'
                    }`}
                  >
                    - Reduce Cash (20)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Date</label>
                <CalendarDatePicker
                  value={adjustCashForm.adj_date}
                  onChange={(d) => setAdjustCashForm({ ...adjustCashForm, adj_date: d })}
                  variant="form"
                  title="Select Adjustment Date"
                />
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  step="any"
                  required
                  min="0.01"
                  value={adjustCashForm.amount || ''}
                  onChange={(e) => setAdjustCashForm({ ...adjustCashForm, amount: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Reason / Description</label>
                <input
                  type="text"
                  value={adjustCashForm.description}
                  onChange={(e) => setAdjustCashForm({ ...adjustCashForm, description: e.target.value })}
                  placeholder="e.g. Petty cash refill, owner cash withdrawal"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsAdjustCashOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  Confirm Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CONTRA TRANSFER (BANK TO BANK / CASH) */}
      {isTransferOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Contra / Fund Transfer</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Move funds between Bank Accounts and Cash Drawer atomically
            </p>
            <form onSubmit={handleTransfer} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">From Account (Credit)</label>
                  <select
                    value={transferForm.from_account_id}
                    onChange={(e) => setTransferForm({ ...transferForm, from_account_id: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    {accounts.map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.account_name} (₹{a.current_balance})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">To Account (Debit)</label>
                  <select
                    value={transferForm.to_account_id}
                    onChange={(e) => setTransferForm({ ...transferForm, to_account_id: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    {accounts.map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.account_name} (₹{a.current_balance})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Transfer Date</label>
                  <CalendarDatePicker
                    value={transferForm.transfer_date}
                    onChange={(d) => setTransferForm({ ...transferForm, transfer_date: d })}
                    variant="form"
                    title="Select Transfer Date"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min="0.01"
                    value={transferForm.amount || ''}
                    onChange={(e) => setTransferForm({ ...transferForm, amount: parseFloat(e.target.value) || 0 })}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Reference / Cheque #</label>
                <input
                  type="text"
                  value={transferForm.reference_number}
                  onChange={(e) => setTransferForm({ ...transferForm, reference_number: e.target.value })}
                  placeholder="e.g. UTR12345678"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Description</label>
                <input
                  type="text"
                  value={transferForm.description}
                  onChange={(e) => setTransferForm({ ...transferForm, description: e.target.value })}
                  placeholder="e.g. Cash withdrawal from HDFC for petty expenses"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsTransferOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  Execute Contra Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: RECORD PAYMENT (WITH BILL-BY-BILL SETTLEMENT) */}
      {isPaymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="text-lg font-bold">
                  {paymentType === TXN_TYPE_PAYMENT_IN ? 'Record Payment-In (Receipt)' : 'Record Payment-Out (Payout)'}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {paymentType === TXN_TYPE_PAYMENT_IN
                    ? 'Receive money from customer & settle open invoices'
                    : 'Pay supplier & settle open purchase bills'}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  paymentType === TXN_TYPE_PAYMENT_IN
                    ? 'bg-emerald-500/10 text-emerald-500'
                    : 'bg-rose-500/10 text-rose-500'
                }`}
              >
                {paymentType === TXN_TYPE_PAYMENT_IN ? 'RECEIPT' : 'PAYMENT'}
              </span>
            </div>

            <form onSubmit={handleSavePayment} className="space-y-4 mt-4 text-xs overflow-y-auto flex-1 pr-1">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">
                    {paymentType === TXN_TYPE_PAYMENT_IN ? 'Customer *' : 'Supplier *'}
                  </label>
                  <select
                    required
                    value={paymentForm.party_id}
                    onChange={(e) => handlePartyChangeInPayment(parseInt(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground text-sm font-medium"
                  >
                    <option value="">-- Select Party --</option>
                    {parties.map((p) => (
                      <option key={p.name_id} value={p.name_id}>
                        {p.full_name} ({p.phone_number || 'No phone'}) - Balance: ₹{p.amount}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Payment Date *</label>
                  <CalendarDatePicker
                    value={paymentForm.payment_date}
                    onChange={(d) => setPaymentForm({ ...paymentForm, payment_date: d })}
                    variant="form"
                    title="Select Payment Date"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Total Amount (₹) *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min="0.01"
                    value={paymentForm.total_amount || ''}
                    onChange={(e) => setPaymentForm({ ...paymentForm, total_amount: parseFloat(e.target.value) || 0 })}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Payment Mode</label>
                  <select
                    value={paymentForm.payment_mode}
                    onChange={(e) => setPaymentForm({ ...paymentForm, payment_mode: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK">Bank Transfer (NEFT/RTGS/IMPS)</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Deposit To / Paid From</label>
                  <select
                    value={paymentForm.bank_account_id}
                    onChange={(e) => setPaymentForm({ ...paymentForm, bank_account_id: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    {accounts.map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.account_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {paymentForm.payment_mode === 'CHEQUE' && (
                <div className="p-3 rounded-xl bg-secondary/30 border border-border grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-muted-foreground font-semibold mb-1">Cheque Number *</label>
                    <input
                      type="text"
                      required
                      value={paymentForm.cheque_number}
                      onChange={(e) => setPaymentForm({ ...paymentForm, cheque_number: e.target.value })}
                      placeholder="e.g. 000123"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-background border border-border"
                    />
                  </div>
                  <div>
                    <label className="block text-muted-foreground font-semibold mb-1">Cheque Date</label>
                    <CalendarDatePicker
                      value={paymentForm.cheque_date}
                      onChange={(d) => setPaymentForm({ ...paymentForm, cheque_date: d })}
                      variant="form"
                      title="Select Cheque Date"
                    />
                  </div>
                  <div>
                    <label className="block text-muted-foreground font-semibold mb-1">Issuing Bank Name</label>
                    <input
                      type="text"
                      value={paymentForm.cheque_bank_name}
                      onChange={(e) => setPaymentForm({ ...paymentForm, cheque_bank_name: e.target.value })}
                      placeholder="e.g. State Bank of India"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-background border border-border"
                    />
                  </div>
                </div>
              )}

              {/* Bill-by-Bill Settlement Table */}
              <div className="mt-4 pt-4 border-t border-border">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                    Bill-by-Bill Settlement Allocation
                  </h4>
                  {unpaidInvoices.length > 0 && paymentForm.total_amount > 0 && (
                    <button
                      type="button"
                      onClick={handleAutoAllocateFIFO}
                      className="px-2.5 py-1 rounded bg-primary/10 text-primary hover:bg-primary/20 font-bold text-[11px] border border-primary/20"
                    >
                      ⚡ Auto-Allocate (FIFO)
                    </button>
                  )}
                </div>

                {unpaidInvoices.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-border text-center text-muted-foreground">
                    No open unpaid invoices for this party. Payment will be credited on account / advance.
                  </div>
                ) : (
                  <div className="rounded-xl border border-border overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-secondary/40 text-muted-foreground uppercase border-b border-border">
                        <tr>
                          <th className="py-2 px-3">Reference ID</th>
                          <th className="py-2 px-3">Date</th>
                          <th className="py-2 px-3 text-right">Bill Total</th>
                          <th className="py-2 px-3 text-right">Balance Due</th>
                          <th className="py-2 px-3 text-right">Allocated Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {unpaidInvoices.map((inv) => (
                          <tr key={inv.txn_id} className="hover:bg-secondary/10">
                            <td className="py-2 px-3 font-mono font-bold text-primary">{inv.txn_ref_number_char}</td>
                            <td className="py-2 px-3 font-mono text-muted-foreground">{inv.txn_date}</td>
                            <td className="py-2 px-3 text-right font-medium">₹{inv.txn_total_amount}</td>
                            <td className="py-2 px-3 text-right font-bold text-rose-500">₹{inv.txn_balance_amount}</td>
                            <td className="py-2 px-3 text-right">
                              <input
                                type="number"
                                step="any"
                                min="0"
                                max={inv.txn_balance_amount}
                                value={manualAllocations[inv.txn_id] || ''}
                                onChange={(e) =>
                                  setManualAllocations({
                                    ...manualAllocations,
                                    [inv.txn_id]: parseFloat(e.target.value) || 0,
                                  })
                                }
                                placeholder="0.00"
                                className="w-24 px-2 py-1 text-right rounded border border-border bg-background font-mono font-bold"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Notes / Narration</label>
                <input
                  type="text"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  placeholder="e.g. Cleared pending dues for invoice batch #1"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-6 py-2 rounded-lg text-white font-bold shadow-md ${
                    paymentType === TXN_TYPE_PAYMENT_IN ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: RECORD EXPENSE */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Record Business Expense</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Track direct and indirect operating expenditures</p>

            <form onSubmit={handleSaveExpense} className="space-y-3.5 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Expense Date *</label>
                  <CalendarDatePicker
                    value={expenseForm.expense_date}
                    onChange={(d) => setExpenseForm({ ...expenseForm, expense_date: d })}
                    variant="form"
                    title="Select Expense Date"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min="0.01"
                    value={expenseForm.amount || ''}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: parseFloat(e.target.value) || 0 })}
                    placeholder="0.00"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-bold"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-muted-foreground font-semibold">Expense Category *</label>
                  <button
                    type="button"
                    onClick={() => setIsCreatingCategory(!isCreatingCategory)}
                    className="text-[11px] text-primary hover:underline font-bold"
                  >
                    {isCreatingCategory ? 'Select Existing' : '+ New Category'}
                  </button>
                </div>

                {isCreatingCategory ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Category Name"
                      className="flex-1 px-3 py-2 rounded-lg bg-background border border-border"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (!newCategoryName.trim()) return;
                        await createExpenseCategory(newCategoryName);
                        setIsCreatingCategory(false);
                      }}
                      className="px-3 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <select
                    value={expenseForm.category_id}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category_id: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.category_id} value={c.category_id}>
                        {c.category_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Paid Through</label>
                  <select
                    value={expenseForm.bank_account_id}
                    onChange={(e) => setExpenseForm({ ...expenseForm, bank_account_id: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    {accounts.map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.account_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Payment Mode</label>
                  <select
                    value={expenseForm.payment_mode}
                    onChange={(e) => setExpenseForm({ ...expenseForm, payment_mode: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Vendor / Payee Name</label>
                <input
                  type="text"
                  value={expenseForm.vendor_name}
                  onChange={(e) => setExpenseForm({ ...expenseForm, vendor_name: e.target.value })}
                  placeholder="e.g. Landlord, Power Supply Co."
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Notes</label>
                <input
                  type="text"
                  value={expenseForm.notes}
                  onChange={(e) => setExpenseForm({ ...expenseForm, notes: e.target.value })}
                  placeholder="e.g. Monthly electricity bill for warehouse"
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: CHEQUE ACTION (DEPOSIT / CLEAR / BOUNCE) */}
      {activeChequeAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-6 shadow-2xl">
            <h3 className="text-lg font-bold">
              {activeChequeAction.action === 'DEPOSIT' && 'Deposit Cheque'}
              {activeChequeAction.action === 'CLEAR' && 'Clear Cheque'}
              {activeChequeAction.action === 'BOUNCE' && 'Mark Cheque as Bounced'}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Cheque #{activeChequeAction.cheque.cheque_number} - ₹{activeChequeAction.cheque.amount}
            </p>

            <div className="space-y-3.5 mt-4 text-xs">
              {activeChequeAction.action !== 'BOUNCE' && (
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Target Bank Account</label>
                  <select
                    value={chequeActionForm.target_bank_id}
                    onChange={(e) => setChequeActionForm({ ...chequeActionForm, target_bank_id: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    {accounts.map((a) => (
                      <option key={a.account_id} value={a.account_id}>
                        {a.account_name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeChequeAction.action === 'CLEAR' && (
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Cleared Date</label>
                  <CalendarDatePicker
                    value={chequeActionForm.cleared_date}
                    onChange={(d) => setChequeActionForm({ ...chequeActionForm, cleared_date: d })}
                    variant="form"
                    title="Select Cleared Date"
                  />
                </div>
              )}

              {activeChequeAction.action === 'BOUNCE' && (
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Bounce Reason *</label>
                  <input
                    type="text"
                    required
                    value={chequeActionForm.bounce_reason}
                    onChange={(e) => setChequeActionForm({ ...chequeActionForm, bounce_reason: e.target.value })}
                    placeholder="e.g. Funds Insufficient, Signature Mismatch"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  />
                  <p className="text-[11px] text-rose-500 mt-1">
                    Warning: Bouncing will automatically reverse customer/supplier balance and re-open settled invoices!
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-border mt-4">
                <button
                  type="button"
                  onClick={() => setActiveChequeAction(null)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExecuteChequeAction}
                  className={`px-5 py-2 rounded-lg text-white font-bold ${
                    activeChequeAction.action === 'BOUNCE'
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-primary hover:bg-primary/90'
                  }`}
                >
                  Confirm Action
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 7: UPI QR CODE PREVIEW */}
      {selectedUpiAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-xs p-6 shadow-2xl flex flex-col items-center">
            <h3 className="text-base font-bold mb-3">{selectedUpiAccount.account_name}</h3>
            <UpiQrCode
              upiId={selectedUpiAccount.upi_id || ''}
              payeeName={selectedUpiAccount.account_name}
              size={200}
            />
            <button
              onClick={() => setSelectedUpiAccount(null)}
              className="mt-4 px-5 py-1.5 rounded-lg bg-secondary text-secondary-foreground font-semibold text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* MODAL 8: ADD LOAN ACCOUNT */}
      {isAddLoanOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Add Loan Account</h3>
            <form onSubmit={handleSaveLoan} className="space-y-3 mt-4 text-xs">
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Loan Account Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SBI Business Term Loan"
                  value={loanForm.account_name}
                  onChange={(e) => setLoanForm({ ...loanForm, account_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Lender / Borrower Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. State Bank of India / Director Loan"
                  value={loanForm.lender_borrower_name}
                  onChange={(e) => setLoanForm({ ...loanForm, lender_borrower_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Loan Type</label>
                  <select
                    value={loanForm.loan_type}
                    onChange={(e) => setLoanForm({ ...loanForm, loan_type: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    <option value="BORROWED">Borrowed (Liability)</option>
                    <option value="LENT">Lent (Asset)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Principal Amount (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="0.00"
                    value={loanForm.principal_amount || ''}
                    onChange={(e) => setLoanForm({ ...loanForm, principal_amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Interest Rate (% p.a.)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 9.5"
                    value={loanForm.interest_rate || ''}
                    onChange={(e) => setLoanForm({ ...loanForm, interest_rate: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Term (Months)</label>
                  <input
                    type="number"
                    value={loanForm.term_months || ''}
                    onChange={(e) => setLoanForm({ ...loanForm, term_months: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsAddLoanOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  Save Loan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 9: RECORD LOAN REPAYMENT */}
      {isRepaymentOpen && selectedLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Record Loan Repayment / EMI</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Account: <strong>{selectedLoan.account_name}</strong> | Balance: <strong>₹{Number(selectedLoan.remaining_balance).toFixed(2)}</strong>
            </p>

            <form onSubmit={handleSaveRepayment} className="space-y-3 mt-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Payment Date</label>
                  <CalendarDatePicker
                    value={repaymentForm.payment_date}
                    onChange={(d) => setRepaymentForm({ ...repaymentForm, payment_date: d })}
                    variant="form"
                    title="Select Payment Date"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Payment Mode</label>
                  <select
                    value={repaymentForm.payment_mode}
                    onChange={(e) => setRepaymentForm({ ...repaymentForm, payment_mode: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    <option value="BANK">Bank Transfer</option>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Principal Paid (₹) *</label>
                  <input
                    type="number"
                    required
                    placeholder="0.00"
                    value={repaymentForm.principal_paid || ''}
                    onChange={(e) => setRepaymentForm({ ...repaymentForm, principal_paid: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Interest Paid (₹)</label>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={repaymentForm.interest_paid || ''}
                    onChange={(e) => setRepaymentForm({ ...repaymentForm, interest_paid: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Reference / Cheque #</label>
                <input
                  type="text"
                  placeholder="e.g. UTR / Ref No"
                  value={repaymentForm.ref_no}
                  onChange={(e) => setRepaymentForm({ ...repaymentForm, ref_no: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsRepaymentOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  Save Repayment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 10: ADD FIXED ASSET */}
      {isAddAssetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h3 className="text-lg font-bold">Add Fixed Asset</h3>
            <form onSubmit={handleSaveAsset} className="space-y-3 mt-4 text-xs">
              <div>
                <label className="block text-muted-foreground font-semibold mb-1">Asset Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dell XPS Server / Office Furniture"
                  value={assetForm.asset_name}
                  onChange={(e) => setAssetForm({ ...assetForm, asset_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Purchase Date</label>
                  <CalendarDatePicker
                    value={assetForm.purchase_date}
                    onChange={(d) => setAssetForm({ ...assetForm, purchase_date: d })}
                    variant="form"
                    title="Select Purchase Date"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Purchase Cost (₹) *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="0.00"
                    value={assetForm.purchase_cost || ''}
                    onChange={(e) => setAssetForm({ ...assetForm, purchase_cost: Number(e.target.value), current_value: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Depreciation Rate (%)</label>
                  <input
                    type="number"
                    placeholder="e.g. 15"
                    value={assetForm.depreciation_rate || ''}
                    onChange={(e) => setAssetForm({ ...assetForm, depreciation_rate: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
                <div>
                  <label className="block text-muted-foreground font-semibold mb-1">Depreciation Method</label>
                  <select
                    value={assetForm.depreciation_method}
                    onChange={(e) => setAssetForm({ ...assetForm, depreciation_method: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  >
                    <option value="SLM">Straight Line (SLM)</option>
                    <option value="WDV">Written Down Value (WDV)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsAddAssetOpen(false)}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-primary-foreground font-bold"
                >
                  Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 8: BUSINESS UPI ID SETUP (Synced with Invoice QR Printing) */}
      {isBusinessUpiOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-muted/40">
              <div className="flex items-center gap-2.5">
                <QrCode className="w-5 h-5 text-indigo-500" />
                <div>
                  <h3 className="font-bold text-base">Business UPI ID Setup</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Used to generate dynamic scannable UPI QR codes for unpaid invoice balances
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsBusinessUpiOpen(false);
                  if (currentRoute === 'banking-upi') setCurrentRoute('banking-banks');
                }}
                className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">
                    Primary Business UPI ID *
                  </label>
                  <input
                    type="text"
                    value={businessUpiInput}
                    onChange={(e) => setBusinessUpiInput(e.target.value)}
                    placeholder="e.g. yourshop@okaxis"
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-muted-foreground mb-1">
                    Payee Display Name
                  </label>
                  <input
                    type="text"
                    value={businessUpiPayeeInput}
                    onChange={(e) => setBusinessUpiPayeeInput(e.target.value)}
                    placeholder={activeCompany?.name || 'Business Name'}
                    className="w-full px-3 py-2 rounded-lg bg-background border border-border text-foreground"
                  />
                </div>
              </div>

              {accounts.some((a) => a.upi_id && a.upi_id.trim()) && (
                <div>
                  <span className="block text-[11px] font-semibold text-muted-foreground mb-1.5">
                    Quick-pick from existing Bank Accounts:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {accounts
                      .filter((a) => a.upi_id && a.upi_id.trim())
                      .map((a) => (
                        <button
                          key={a.account_id}
                          type="button"
                          onClick={() => {
                            setBusinessUpiInput(a.upi_id || '');
                            setBusinessUpiPayeeInput(activeCompany?.name || a.account_name);
                          }}
                          className="px-2.5 py-1 rounded-md border border-border bg-secondary/50 hover:bg-secondary text-[11px] font-mono"
                        >
                          {a.account_name}: {a.upi_id}
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex justify-center pt-2">
                <UpiQrCode
                  upiId={businessUpiInput.trim()}
                  payeeName={businessUpiPayeeInput.trim() || activeCompany?.name || 'Merchant'}
                  size={150}
                  showDetails
                />
              </div>

              {upiSaveSuccess && (
                <div className="flex items-center gap-2 text-emerald-500 font-semibold justify-center">
                  <Check className="w-4 h-4" />
                  Business UPI ID saved! All printed &amp; thermal bills will use this QR code.
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => {
                    setIsBusinessUpiOpen(false);
                    if (currentRoute === 'banking-upi') setCurrentRoute('banking-banks');
                  }}
                  className="px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-semibold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await setBusinessUpi(businessUpiInput, businessUpiPayeeInput);
                    const defaultBank = accounts.find((a) => a.account_id > 1 && a.is_default === 1);
                    if (defaultBank && businessUpiInput.trim() && !defaultBank.upi_id) {
                      await updateAccount(defaultBank.account_id, { upi_id: businessUpiInput.trim() });
                    }
                    setUpiSaveSuccess(true);
                    setTimeout(() => setUpiSaveSuccess(false), 3000);
                  }}
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                >
                  Save Business UPI ID
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <UniversalPrintPreviewModal
        target={printPreviewTarget}
        isOpen={Boolean(printPreviewTarget)}
        onClose={() => setPrintPreviewTarget(null)}
      />
    </div>
  );
};
