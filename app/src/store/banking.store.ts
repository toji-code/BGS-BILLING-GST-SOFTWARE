import { create } from 'zustand';
import {
  BankAccount,
  CreateBankAccountInput,
  UpdateBankAccountInput,
  CashAdjustment,
  AdjustCashInput,
  BankTransferInput,
  ChequeRecord,
  UpdateChequeStatusInput,
  CashRegisterSummary,
} from '../types/banking';

interface BankingState {
  accounts: BankAccount[];
  cashSummary: CashRegisterSummary | null;
  cheques: ChequeRecord[];
  loading: boolean;
  error: string | null;

  // Modals
  isAddAccountOpen: boolean;
  editingAccount: BankAccount | null;
  isAdjustCashOpen: boolean;
  isTransferOpen: boolean;

  // Actions
  setIsAddAccountOpen: (open: boolean) => void;
  setEditingAccount: (account: BankAccount | null) => void;
  setIsAdjustCashOpen: (open: boolean) => void;
  setIsTransferOpen: (open: boolean) => void;

  loadAccounts: () => Promise<void>;
  loadCashSummary: () => Promise<void>;
  loadCheques: (filter?: any) => Promise<void>;
  createAccount: (data: CreateBankAccountInput) => Promise<boolean>;
  updateAccount: (id: number, data: UpdateBankAccountInput) => Promise<boolean>;
  adjustCash: (data: AdjustCashInput) => Promise<boolean>;
  transferBankToBank: (data: BankTransferInput) => Promise<boolean>;
  updateChequeStatus: (data: UpdateChequeStatusInput) => Promise<boolean>;
}

export const useBankingStore = create<BankingState>((set, get) => ({
  accounts: [],
  cashSummary: null,
  cheques: [],
  loading: false,
  error: null,

  isAddAccountOpen: false,
  editingAccount: null,
  isAdjustCashOpen: false,
  isTransferOpen: false,

  setIsAddAccountOpen: (open) => set({ isAddAccountOpen: open, editingAccount: null }),
  setEditingAccount: (account) => set({ editingAccount: account, isAddAccountOpen: true }),
  setIsAdjustCashOpen: (open) => set({ isAdjustCashOpen: open }),
  setIsTransferOpen: (open) => set({ isTransferOpen: open }),

  loadAccounts: async () => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.listBankAccounts();
      if (res.success && res.accounts) {
        set({ accounts: res.accounts, loading: false });
      } else {
        set({ error: res.error || 'Failed to load accounts', loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadCashSummary: async () => {
    try {
      const res = await window.api.getCashRegisterSummary();
      if (res.success && res.summary) {
        set({ cashSummary: res.summary });
      }
    } catch (err: any) {
      console.error('[BankingStore] loadCashSummary error:', err);
    }
  },

  loadCheques: async (filter?: any) => {
    try {
      const res = await window.api.listCheques(filter);
      if (res.success && res.cheques) {
        set({ cheques: res.cheques });
      }
    } catch (err: any) {
      console.error('[BankingStore] loadCheques error:', err);
    }
  },

  createAccount: async (data: CreateBankAccountInput) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.createBankAccount(data);
      if (res.success) {
        await get().loadAccounts();
        await get().loadCashSummary();
        set({ isAddAccountOpen: false, loading: false });
        return true;
      }
      set({ error: res.error, loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  updateAccount: async (id: number, data: UpdateBankAccountInput) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.updateBankAccount(id, data);
      if (res.success) {
        await get().loadAccounts();
        await get().loadCashSummary();
        set({ isAddAccountOpen: false, editingAccount: null, loading: false });
        return true;
      }
      set({ error: res.error, loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  adjustCash: async (data: AdjustCashInput) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.adjustCash(data);
      if (res.success) {
        await get().loadAccounts();
        await get().loadCashSummary();
        set({ isAdjustCashOpen: false, loading: false });
        return true;
      }
      set({ error: res.error, loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  transferBankToBank: async (data: BankTransferInput) => {
    set({ loading: true, error: null });
    try {
      const res = await window.api.transferBankToBank(data);
      if (res.success) {
        await get().loadAccounts();
        await get().loadCashSummary();
        set({ isTransferOpen: false, loading: false });
        return true;
      }
      set({ error: res.error, loading: false });
      return false;
    } catch (err: any) {
      set({ error: err.message, loading: false });
      return false;
    }
  },

  updateChequeStatus: async (data: UpdateChequeStatusInput) => {
    try {
      const res = await window.api.updateChequeStatus(data);
      if (res.success) {
        await get().loadCheques();
        await get().loadAccounts();
        await get().loadCashSummary();
        return true;
      }
      return false;
    } catch (err: any) {
      console.error('[BankingStore] updateChequeStatus error:', err);
      return false;
    }
  },
}));
