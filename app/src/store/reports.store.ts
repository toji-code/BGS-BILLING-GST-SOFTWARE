import { create } from 'zustand';
import {
  ProfitAndLossReport,
  BalanceSheetReport,
  CashFlowStatement,
  BillWiseProfitItem,
  StockSummaryItem,
  ItemStockDetailLedger,
  PartyStatement,
  PartyAgingReport,
  GSTR1Report,
  GSTR2Report,
  GSTR3BSummary,
  EWayBillPayload,
  EInvoicePayload,
} from '../types/reports';

export type ReportCategory =
  | 'TRANSACTION'
  | 'PARTY'
  | 'INVENTORY'
  | 'GST'
  | 'FINANCIALS'
  | 'EXPENSE'
  | 'LOAN_ASSET'
  | 'TAX_DEDUCTION'
  | 'AUDIT';

export type ReportType =
  // 1. Transaction
  | 'sale_register'
  | 'purchase_register'
  | 'day_book'
  | 'all_transactions'
  | 'bill_wise_profit'
  | 'cash_flow'
  // 2. Party
  | 'party_statement'
  | 'party_outstanding'
  | 'all_parties_ledger'
  | 'party_item_rate'
  | 'receivables_aging'
  | 'payables_aging'
  // 3. Inventory
  | 'stock_summary'
  | 'low_stock'
  | 'stock_ledger'
  | 'item_sales'
  | 'item_pnl'
  | 'batch_serial'
  // 4. GST
  | 'gstr1'
  | 'gstr2'
  | 'gstr3b'
  | 'hsn_summary'
  | 'eway_bill'
  | 'einvoice'
  // 5. Financials
  | 'pnl'
  | 'balance_sheet'
  | 'trial_balance'
  // 6. Expense
  | 'expense_category'
  | 'expense_item'
  // 7. Loan & Asset
  | 'loan_accounts'
  | 'fixed_assets'
  // 8. Tax Deduction
  | 'tds_summary'
  | 'tcs_summary'
  // 9. Audit
  | 'recycle_bin'
  | 'audit_log';

export type DatePreset =
  | 'today'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_fy'
  | 'custom';

export function getDateRangeFromPreset(preset: DatePreset): { startDate: string; endDate: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed

  const pad = (n: number) => n.toString().padStart(2, '0');
  const formatDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  switch (preset) {
    case 'today': {
      const todayStr = formatDate(now);
      return { startDate: todayStr, endDate: todayStr };
    }
    case 'this_month': {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      return { startDate: formatDate(start), endDate: formatDate(end) };
    }
    case 'last_month': {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0);
      return { startDate: formatDate(start), endDate: formatDate(end) };
    }
    case 'this_quarter': {
      const qStartMonth = Math.floor(month / 3) * 3;
      const start = new Date(year, qStartMonth, 1);
      const end = new Date(year, qStartMonth + 3, 0);
      return { startDate: formatDate(start), endDate: formatDate(end) };
    }
    case 'this_fy': {
      // Indian Financial Year: Apr 1 - Mar 31
      const fyStartYear = month >= 3 ? year : year - 1;
      const start = new Date(fyStartYear, 3, 1);
      const end = new Date(fyStartYear + 1, 2, 31);
      return { startDate: formatDate(start), endDate: formatDate(end) };
    }
    case 'custom':
    default: {
      const start = new Date(year, month, 1);
      const end = formatDate(now);
      return { startDate: formatDate(start), endDate: end };
    }
  }
}

interface ReportsState {
  category: ReportCategory;
  report: ReportType;
  preset: DatePreset;
  startDate: string;
  endDate: string;
  selectedPartyId?: number;
  selectedItemId?: number;
  selectedTxnId?: number;
  loading: boolean;
  error?: string;

  // Cached Reports
  pnl: ProfitAndLossReport | null;
  balanceSheet: BalanceSheetReport | null;
  cashFlow: CashFlowStatement | null;
  billWiseProfit: BillWiseProfitItem[];
  stockSummary: StockSummaryItem[];
  stockLedger: ItemStockDetailLedger | null;
  partyStatement: PartyStatement | null;
  partyAging: PartyAgingReport | null;
  gstr1: GSTR1Report | null;
  gstr2: GSTR2Report | null;
  gstr3b: GSTR3BSummary | null;
  ewayPayload: EWayBillPayload | null;
  einvoicePayload: EInvoicePayload | null;

  // Navigation & Filter Actions
  setCategory: (cat: ReportCategory) => void;
  setReport: (rep: ReportType) => void;
  setDatePreset: (preset: DatePreset) => void;
  setDateRange: (start: string, end: string) => void;
  setSelectedPartyId: (id?: number) => void;
  setSelectedItemId: (id?: number) => void;
  setSelectedTxnId: (id?: number) => void;

  // Fetch Actions
  loadActiveReport: () => Promise<void>;
  loadProfitAndLoss: () => Promise<void>;
  loadBalanceSheet: () => Promise<void>;
  loadCashFlow: () => Promise<void>;
  loadBillWiseProfit: () => Promise<void>;
  loadStockSummary: () => Promise<void>;
  loadStockLedger: (itemId: number) => Promise<void>;
  loadPartyStatement: (partyId: number) => Promise<void>;
  loadPartyAging: (type: 'RECEIVABLE' | 'PAYABLE') => Promise<void>;
  loadGSTR1: () => Promise<void>;
  loadGSTR2: () => Promise<void>;
  loadGSTR3B: () => Promise<void>;
  generateEWayBill: (txnId: number) => Promise<void>;
  generateEInvoice: (txnId: number) => Promise<void>;
}

const initialDates = getDateRangeFromPreset('this_month');

export const useReportsStore = create<ReportsState>((set, get) => ({
  category: 'FINANCIALS',
  report: 'pnl',
  preset: 'this_month',
  startDate: initialDates.startDate,
  endDate: initialDates.endDate,
  loading: false,

  pnl: null,
  balanceSheet: null,
  cashFlow: null,
  billWiseProfit: [],
  stockSummary: [],
  stockLedger: null,
  partyStatement: null,
  partyAging: null,
  gstr1: null,
  gstr2: null,
  gstr3b: null,
  ewayPayload: null,
  einvoicePayload: null,

  setCategory: (category) => {
    let report: ReportType = 'pnl';
    if (category === 'TRANSACTION') report = 'bill_wise_profit';
    else if (category === 'PARTY') report = 'party_statement';
    else if (category === 'INVENTORY') report = 'stock_summary';
    else if (category === 'GST') report = 'gstr1';
    else if (category === 'FINANCIALS') report = 'pnl';
    else if (category === 'EXPENSE') report = 'expense_category';
    else if (category === 'LOAN_ASSET') report = 'loan_accounts';
    else if (category === 'TAX_DEDUCTION') report = 'tds_summary';
    else if (category === 'AUDIT') report = 'audit_log';

    set({ category, report });
    get().loadActiveReport();
  },

  setReport: (report) => {
    set({ report });
    get().loadActiveReport();
  },

  setDatePreset: (preset) => {
    const dates = getDateRangeFromPreset(preset);
    set({ preset, startDate: dates.startDate, endDate: dates.endDate });
    get().loadActiveReport();
  },

  setDateRange: (startDate, endDate) => {
    set({ preset: 'custom', startDate, endDate });
    get().loadActiveReport();
  },

  setSelectedPartyId: (selectedPartyId) => {
    set({ selectedPartyId });
    if (get().report === 'party_statement' && selectedPartyId) {
      get().loadPartyStatement(selectedPartyId);
    }
  },

  setSelectedItemId: (selectedItemId) => {
    set({ selectedItemId });
    if (get().report === 'stock_ledger' && selectedItemId) {
      get().loadStockLedger(selectedItemId);
    }
  },

  setSelectedTxnId: (selectedTxnId) => {
    set({ selectedTxnId });
    if (selectedTxnId) {
      if (get().report === 'eway_bill') get().generateEWayBill(selectedTxnId);
      if (get().report === 'einvoice') get().generateEInvoice(selectedTxnId);
    }
  },

  loadActiveReport: async () => {
    const rep = get().report;
    if (rep === 'pnl') await get().loadProfitAndLoss();
    else if (rep === 'balance_sheet') await get().loadBalanceSheet();
    else if (rep === 'cash_flow') await get().loadCashFlow();
    else if (rep === 'bill_wise_profit') await get().loadBillWiseProfit();
    else if (rep === 'gstr1') await get().loadGSTR1();
    else if (rep === 'gstr2') await get().loadGSTR2();
    else if (rep === 'gstr3b') await get().loadGSTR3B();
    else if (rep === 'stock_summary') await get().loadStockSummary();
    else if (rep === 'receivables_aging') await get().loadPartyAging('RECEIVABLE');
    else if (rep === 'payables_aging') await get().loadPartyAging('PAYABLE');
    else if (rep === 'stock_ledger' && get().selectedItemId) {
      await get().loadStockLedger(get().selectedItemId!);
    } else if (rep === 'party_statement' && get().selectedPartyId) {
      await get().loadPartyStatement(get().selectedPartyId!);
    }
  },

  loadProfitAndLoss: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getProfitAndLoss({
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ pnl: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadBalanceSheet: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getBalanceSheet(get().endDate);
      if (res.success && res.data) {
        set({ balanceSheet: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadCashFlow: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getCashFlowStatement({
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ cashFlow: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadBillWiseProfit: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getBillWiseProfit({
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ billWiseProfit: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadStockSummary: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getStockSummaryReport({
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ stockSummary: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadStockLedger: async (itemId: number) => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getItemStockDetailLedger({
        itemId,
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ stockLedger: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadPartyStatement: async (partyId: number) => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getPartyStatement({
        partyId,
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ partyStatement: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadPartyAging: async (type: 'RECEIVABLE' | 'PAYABLE') => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getPartyAgingReport({
        type,
        asOfDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ partyAging: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadGSTR1: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getGSTR1Report({
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ gstr1: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadGSTR2: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getGSTR2Report({
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ gstr2: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  loadGSTR3B: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getGSTR3BSummary({
        startDate: get().startDate,
        endDate: get().endDate,
      });
      if (res.success && res.data) {
        set({ gstr3b: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  generateEWayBill: async (txnId: number) => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.generateEWayBillJson(txnId);
      if (res.success && res.data) {
        set({ ewayPayload: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },

  generateEInvoice: async (txnId: number) => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.generateEInvoicePayload(txnId);
      if (res.success && res.data) {
        set({ einvoicePayload: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },
}));
