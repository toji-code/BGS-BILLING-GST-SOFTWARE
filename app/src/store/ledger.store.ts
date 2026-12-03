import { create } from 'zustand';
import {
  AccountingAuditLogItem,
  AccountLedgerLine,
  AccountingVoucherKind,
  BankReconciliationResult,
  ChartOfAccount,
  CreateAccountInput,
  CreateJournalEntryInput,
  DayBookItem,
  FinancialStatementsResult,
  JournalEntry,
  TrialBalanceResult,
} from '../types/ledger';

interface LedgerState {
  accounts: ChartOfAccount[];
  trialBalance: TrialBalanceResult | null;
  dayBook: DayBookItem[];
  financialStatements: FinancialStatementsResult | null;
  bankReconciliation: BankReconciliationResult | null;
  auditLogs: AccountingAuditLogItem[];
  currentLedger: {
    account: ChartOfAccount;
    openingBalance: number;
    lines: AccountLedgerLine[];
    closingBalance: number;
  } | null;
  loading: boolean;
  error: string | null;

  // Modals & Voucher drawer state
  isJournalModalOpen: boolean;
  voucherModalKind: AccountingVoucherKind;
  editingVoucher: JournalEntry | null;
  isCreateAccountOpen: boolean;
  editingAccount: ChartOfAccount | null;
  selectedAccountId: number | null;
  lastTrialParams?: { asOfDate?: string; startDate?: string };
  lastDayBookRange?: any;
  lastLedgerRange?: any;
  lastStatementRange?: { startDate?: string; endDate?: string };
  lastAuditFilter?: { search?: string; action?: string; startDate?: string; endDate?: string };

  // Actions
  setIsJournalModalOpen: (open: boolean, kind?: AccountingVoucherKind, editEntry?: JournalEntry | null) => void;
  setIsCreateAccountOpen: (open: boolean, editAcc?: ChartOfAccount | null) => void;
  setSelectedAccountId: (id: number | null) => void;

  loadAccounts: () => Promise<void>;
  loadTrialBalance: (asOfDate?: string, startDate?: string) => Promise<void>;
  loadDayBook: (dateRange?: any) => Promise<void>;
  loadAccountLedger: (accountId: number, dateRange?: any) => Promise<void>;
  loadFinancialStatements: (startDate?: string, endDate?: string) => Promise<void>;
  loadBankReconciliation: (accountId: number, asOfDate?: string) => Promise<void>;
  reconcileBankLines: (updates: Array<{ line_id: number; reconciled_date: string | null; bank_ref_no?: string }>) => Promise<boolean>;
  loadAuditLogs: (filter?: { search?: string; action?: string; startDate?: string; endDate?: string }) => Promise<void>;

  createAccount: (data: CreateAccountInput) => Promise<boolean>;
  updateAccount: (id: number, updates: Partial<CreateAccountInput>) => Promise<boolean>;
  createJournalEntry: (data: CreateJournalEntryInput) => Promise<JournalEntry | null>;
  updateJournalEntry: (entryId: number, data: CreateJournalEntryInput) => Promise<JournalEntry | null>;
  deleteJournalEntry: (entryId: number) => Promise<boolean>;
  getJournalEntry: (entryId: number) => Promise<JournalEntry | null>;
}

export const useLedgerStore = create<LedgerState>((set, get) => ({
  accounts: [],
  trialBalance: null,
  dayBook: [],
  financialStatements: null,
  bankReconciliation: null,
  auditLogs: [],
  currentLedger: null,
  loading: false,
  error: null,

  isJournalModalOpen: false,
  voucherModalKind: 'JV',
  editingVoucher: null,
  isCreateAccountOpen: false,
  editingAccount: null,
  selectedAccountId: null,

  setIsJournalModalOpen: (open, kind = 'JV', editEntry = null) =>
    set({
      isJournalModalOpen: open,
      voucherModalKind: editEntry?.voucher_type || kind,
      editingVoucher: editEntry,
    }),

  setIsCreateAccountOpen: (open, editAcc = null) =>
    set({ isCreateAccountOpen: open, editingAccount: editAcc }),

  setSelectedAccountId: (id) => set({ selectedAccountId: id }),

  loadAccounts: async () => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.listChartOfAccounts();
      if (res.success && res.accounts) {
        set({ accounts: res.accounts, loading: false });
      } else {
        set({ error: res.error || 'Failed to load accounts', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadTrialBalance: async (asOfDate?: string, startDate?: string) => {
    set({ loading: true, error: null, lastTrialParams: { asOfDate, startDate } });
    try {
      const res = await window.api.getTrialBalance(asOfDate, startDate);
      if (res.success && res.trialBalance) {
        set({ trialBalance: res.trialBalance, loading: false });
      } else {
        set({ error: res.error || 'Failed to load trial balance', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadDayBook: async (dateRange?: any) => {
    set({ loading: true, error: null, lastDayBookRange: dateRange });
    try {
      const res = await window.api.getDayBook(dateRange);
      if (res.success && res.items) {
        set({ dayBook: res.items, loading: false });
      } else {
        set({ error: res.error || 'Failed to load Day Book', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadAccountLedger: async (accountId: number, dateRange?: any) => {
    set({ loading: true, error: null, lastLedgerRange: dateRange });
    try {
      const res = await window.api.getAccountLedger(accountId, dateRange);
      if (res.success && res.ledger) {
        set({ currentLedger: res.ledger, selectedAccountId: accountId, loading: false });
      } else {
        set({ error: res.error || 'Failed to load ledger', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadFinancialStatements: async (startDate?: string, endDate?: string) => {
    set({ loading: true, error: null, lastStatementRange: { startDate, endDate } });
    try {
      const res = await window.api.getFinancialStatements(startDate, endDate);
      if (res.success && res.statements) {
        set({ financialStatements: res.statements, loading: false });
      } else {
        set({ error: res.error || 'Failed to compute statements', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadBankReconciliation: async (accountId: number, asOfDate?: string) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.getBankReconciliation(accountId, asOfDate);
      if (res.success && res.reconciliation) {
        set({ bankReconciliation: res.reconciliation, loading: false });
      } else {
        set({ error: res.error || 'Failed to load BRS', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  reconcileBankLines: async (updates) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.reconcileBankLines(updates);
      set({ loading: false });
      return Boolean(res.success);
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  loadAuditLogs: async (filter) => {
    set({ loading: true, error: null, lastAuditFilter: filter });
    try {
      const res = await window.api.listAccountingAuditLogs(filter);
      if (res.success && res.logs) {
        set({ auditLogs: res.logs, loading: false });
      } else {
        set({ error: res.error || 'Failed to load audit trail', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  createAccount: async (data: CreateAccountInput) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.createAccount(data);
      if (res.success) {
        const s = get();
        await Promise.all([
          s.loadAccounts(),
          s.loadTrialBalance(s.lastTrialParams?.asOfDate, s.lastTrialParams?.startDate),
          s.loadFinancialStatements(s.lastStatementRange?.startDate, s.lastStatementRange?.endDate),
        ]);
        set({ isCreateAccountOpen: false, editingAccount: null, loading: false });
        return true;
      }
      set({ error: res.error || 'Failed to create account', loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  updateAccount: async (id: number, updates: Partial<CreateAccountInput>) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.updateAccount(id, updates);
      if (res.success) {
        const s = get();
        await Promise.all([
          s.loadAccounts(),
          s.loadTrialBalance(s.lastTrialParams?.asOfDate, s.lastTrialParams?.startDate),
          s.loadFinancialStatements(s.lastStatementRange?.startDate, s.lastStatementRange?.endDate),
        ]);
        set({ isCreateAccountOpen: false, editingAccount: null, loading: false });
        return true;
      }
      set({ error: res.error || 'Failed to update account', loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  createJournalEntry: async (data: CreateJournalEntryInput) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.createManualJournalEntry(data);
      if (res.success && res.entry) {
        const s = get();
        await Promise.all([
          s.loadAccounts(),
          s.loadDayBook(s.lastDayBookRange),
          s.loadTrialBalance(s.lastTrialParams?.asOfDate, s.lastTrialParams?.startDate),
          s.loadFinancialStatements(s.lastStatementRange?.startDate, s.lastStatementRange?.endDate),
          s.loadAuditLogs(s.lastAuditFilter),
          s.selectedAccountId ? s.loadAccountLedger(s.selectedAccountId, s.lastLedgerRange) : Promise.resolve(),
        ]);
        set({ isJournalModalOpen: false, editingVoucher: null, loading: false });
        return res.entry;
      }
      set({ error: res.error || 'Failed to create voucher', loading: false });
      return null;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return null;
    }
  },

  updateJournalEntry: async (entryId: number, data: CreateJournalEntryInput) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.updateJournalEntry(entryId, data);
      if (res.success && res.entry) {
        const s = get();
        await Promise.all([
          s.loadAccounts(),
          s.loadDayBook(s.lastDayBookRange),
          s.loadTrialBalance(s.lastTrialParams?.asOfDate, s.lastTrialParams?.startDate),
          s.loadFinancialStatements(s.lastStatementRange?.startDate, s.lastStatementRange?.endDate),
          s.loadAuditLogs(s.lastAuditFilter),
          s.selectedAccountId ? s.loadAccountLedger(s.selectedAccountId, s.lastLedgerRange) : Promise.resolve(),
        ]);
        set({ isJournalModalOpen: false, editingVoucher: null, loading: false });
        return res.entry;
      }
      set({ error: res.error || 'Failed to update voucher', loading: false });
      return null;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return null;
    }
  },

  deleteJournalEntry: async (entryId: number) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.deleteJournalEntry(entryId);
      if (res.success) {
        const s = get();
        await Promise.all([
          s.loadAccounts(),
          s.loadDayBook(s.lastDayBookRange),
          s.loadTrialBalance(s.lastTrialParams?.asOfDate, s.lastTrialParams?.startDate),
          s.loadFinancialStatements(s.lastStatementRange?.startDate, s.lastStatementRange?.endDate),
          s.loadAuditLogs(s.lastAuditFilter),
          s.selectedAccountId ? s.loadAccountLedger(s.selectedAccountId, s.lastLedgerRange) : Promise.resolve(),
        ]);
        set({ loading: false });
        return true;
      }
      set({ error: res.error || 'Failed to delete voucher', loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  getJournalEntry: async (entryId: number) => {
    try {
      const res = await window.api.getJournalEntry(entryId);
      return res.success && res.entry ? res.entry : null;
    } catch {
      return null;
    }
  },
}));
