import { create } from 'zustand';
import {
  ChartOfAccount,
  CreateAccountInput,
  JournalEntry,
  CreateJournalEntryInput,
  TrialBalanceResult,
  DayBookItem,
} from '../types/ledger';

interface LedgerState {
  accounts: ChartOfAccount[];
  trialBalance: TrialBalanceResult | null;
  dayBook: DayBookItem[];
  currentLedger: {
    account: ChartOfAccount;
    openingBalance: number;
    lines: any[];
    closingBalance: number;
  } | null;
  loading: boolean;
  error: string | null;

  // Modals
  isJournalModalOpen: boolean;
  isCreateAccountOpen: boolean;
  selectedAccountId: number | null;

  // Actions
  setIsJournalModalOpen: (open: boolean) => void;
  setIsCreateAccountOpen: (open: boolean) => void;
  setSelectedAccountId: (id: number | null) => void;

  loadAccounts: () => Promise<void>;
  loadTrialBalance: (asOfDate?: string) => Promise<void>;
  loadDayBook: (dateRange?: any) => Promise<void>;
  loadAccountLedger: (accountId: number, dateRange?: any) => Promise<void>;
  createAccount: (data: CreateAccountInput) => Promise<boolean>;
  createJournalEntry: (data: CreateJournalEntryInput) => Promise<boolean>;
}

export const useLedgerStore = create<LedgerState>((set, get) => ({
  accounts: [],
  trialBalance: null,
  dayBook: [],
  currentLedger: null,
  loading: false,
  error: null,

  isJournalModalOpen: false,
  isCreateAccountOpen: false,
  selectedAccountId: null,

  setIsJournalModalOpen: (open) => set({ isJournalModalOpen: open }),
  setIsCreateAccountOpen: (open) => set({ isCreateAccountOpen: open }),
  setSelectedAccountId: (id) => set({ selectedAccountId: id }),

  loadAccounts: async () => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.listChartOfAccounts();
      if (res.success && res.accounts) {
        set({ accounts: res.accounts, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadTrialBalance: async (asOfDate?: string) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.getTrialBalance(asOfDate);
      if (res.success && res.trialBalance) {
        set({ trialBalance: res.trialBalance, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadDayBook: async (dateRange?: any) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.getDayBook(dateRange);
      if (res.success && res.items) {
        set({ dayBook: res.items, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadAccountLedger: async (accountId: number, dateRange?: any) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.getAccountLedger(accountId, dateRange);
      if (res.success && res.ledger) {
        set({ currentLedger: res.ledger, selectedAccountId: accountId, loading: false });
      } else {
        set({ error: res.error, loading: false });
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
        await get().loadAccounts();
        set({ isCreateAccountOpen: false, loading: false });
        return true;
      }
      set({ error: res.error, loading: false });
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
      if (res.success) {
        await get().loadAccounts();
        await get().loadDayBook();
        set({ isJournalModalOpen: false, loading: false });
        return true;
      }
      set({ error: res.error, loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },
}));
