import { z } from 'zod';

export type AccountCategory = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export type AccountingVoucherKind =
  | 'JV'     // Journal Voucher
  | 'CNTR'   // Contra Voucher (Cash <-> Bank)
  | 'RCPT'   // Receipt Voucher
  | 'PYMT'   // Payment Voucher
  | 'DN'     // Debit Note Voucher
  | 'CN'     // Credit Note Voucher
  | 'S-JV'   // Accounting Sales / Service Voucher
  | 'P-JV';  // Accounting Purchase / Expense Voucher

export const ACCOUNTING_VOUCHER_META: Record<
  AccountingVoucherKind,
  { code: AccountingVoucherKind; label: string; shortLabel: string; prefixVoucherType: number; prefix: string; badgeClass: string; helper: string }
> = {
  JV: {
    code: 'JV',
    label: 'Journal (JV)',
    shortLabel: 'Journal',
    prefixVoucherType: 40,
    prefix: 'JV-',
    badgeClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
    helper: 'Adjustments, depreciation, accruals, provisions, year-end closing',
  },
  CNTR: {
    code: 'CNTR',
    label: 'Contra (CNTR)',
    shortLabel: 'Contra',
    prefixVoucherType: 41,
    prefix: 'CNTR-',
    badgeClass: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
    helper: 'Cash deposit to Bank, Cash withdrawal, Bank-to-Bank transfers',
  },
  RCPT: {
    code: 'RCPT',
    label: 'Receipt (RCPT)',
    shortLabel: 'Receipt',
    prefixVoucherType: 42,
    prefix: 'RCPT-',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    helper: 'Direct ledger receipts via Cash, Bank, Cheque, or UPI',
  },
  PYMT: {
    code: 'PYMT',
    label: 'Payment (PYMT)',
    shortLabel: 'Payment',
    prefixVoucherType: 43,
    prefix: 'PYMT-',
    badgeClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    helper: 'Direct ledger payments via Cash, Bank, Cheque, or UPI',
  },
  DN: {
    code: 'DN',
    label: 'Debit Note (DN)',
    shortLabel: 'Debit Note',
    prefixVoucherType: 44,
    prefix: 'DN-',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    helper: 'Financial debit adjustments, supplier claims, ITC reversals',
  },
  CN: {
    code: 'CN',
    label: 'Credit Note (CN)',
    shortLabel: 'Credit Note',
    prefixVoucherType: 46,
    prefix: 'CN-',
    badgeClass: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20',
    helper: 'Financial credit adjustments, post-sale rebates, output tax adjustments',
  },
  'S-JV': {
    code: 'S-JV',
    label: 'Accounting Sale (S-JV)',
    shortLabel: 'Acct. Sale',
    prefixVoucherType: 47,
    prefix: 'SJV-',
    badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    helper: 'Direct non-inventory service / commission / rent revenue booking',
  },
  'P-JV': {
    code: 'P-JV',
    label: 'Accounting Purchase (P-JV)',
    shortLabel: 'Acct. Purchase',
    prefixVoucherType: 48,
    prefix: 'PJV-',
    badgeClass: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
    helper: 'Direct non-inventory expense, asset acquisition, or vendor bill booking',
  },
};

export interface ChartOfAccount {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: AccountCategory;
  account_group?: string;
  sub_group?: string;
  schedule_iii_head?: string;
  parent_account_id?: number | null;
  opening_balance?: number;
  opening_balance_type?: 'DEBIT' | 'CREDIT';
  current_balance: number;
  bank_account_id?: number | null;
  description?: string;
  is_system: number;
  is_active: number;
}

export const CreateAccountSchema = z.object({
  account_code: z.string().min(1, 'Account code is required'),
  account_name: z.string().min(1, 'Account name is required'),
  account_type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']),
  account_group: z.string().optional().default(''),
  sub_group: z.string().optional().default(''),
  schedule_iii_head: z.string().optional().default(''),
  parent_account_id: z.number().optional().nullable(),
  opening_balance: z.number().default(0),
  opening_balance_type: z.enum(['DEBIT', 'CREDIT']).optional().default('DEBIT'),
  description: z.string().optional().default(''),
});

export type CreateAccountInput = z.input<typeof CreateAccountSchema>;

export interface JournalEntryLine {
  line_id?: number;
  entry_id?: number;
  account_id: number;
  account_code?: string;
  account_name?: string;
  account_type?: AccountCategory;
  debit_amount: number;
  credit_amount: number;
  narration?: string;
  cost_center?: string;
  party_bill_ref?: string;
  reconciled_date?: string | null;
  bank_ref_no?: string;
}

export const JournalLineInputSchema = z.object({
  account_id: z.number({ required_error: 'Account is required' }),
  debit_amount: z.number().min(0).default(0),
  credit_amount: z.number().min(0).default(0),
  narration: z.string().optional().default(''),
  cost_center: z.string().optional().default(''),
  party_bill_ref: z.string().optional().default(''),
});

export const CreateJournalEntrySchema = z
  .object({
    voucher_type: z.enum(['JV', 'CNTR', 'RCPT', 'PYMT', 'DN', 'CN', 'S-JV', 'P-JV']).optional().default('JV'),
    entry_date: z.string().min(1, 'Date is required'),
    reference_number: z.string().optional().default(''),
    party_id: z.number().nullable().optional(),
    party_name: z.string().optional().default(''),
    notes: z.string().optional().default(''),
    lines: z.array(JournalLineInputSchema).min(2, 'Voucher must have at least 2 lines'),
  })
  .refine(
    (data) => {
      const totalDebit = data.lines.reduce((sum, l) => sum + (l.debit_amount || 0), 0);
      const totalCredit = data.lines.reduce((sum, l) => sum + (l.credit_amount || 0), 0);
      return totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.01;
    },
    {
      message: 'Total debits must equal total credits and be greater than zero',
      path: ['lines'],
    }
  );

export type CreateJournalEntryInput = z.input<typeof CreateJournalEntrySchema>;

export interface JournalEntry {
  entry_id: number;
  entry_number: string;
  voucher_type: AccountingVoucherKind;
  entry_date: string;
  reference_number?: string;
  txn_id?: number | null;
  party_id?: number | null;
  party_name?: string;
  notes?: string;
  is_cancelled?: number;
  total_debit: number;
  total_credit: number;
  lines: JournalEntryLine[];
  created_at: string;
}

export interface TrialBalanceItem {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: AccountCategory;
  account_group?: string;
  schedule_iii_head?: string;
  opening_debit: number;
  opening_credit: number;
  period_debit: number;
  period_credit: number;
  debit_balance: number;
  credit_balance: number;
}

export interface TrialBalanceResult {
  asOfDate: string;
  startDate?: string;
  items: TrialBalanceItem[];
  total_debits: number;
  total_credits: number;
  total_period_debits: number;
  total_period_credits: number;
  is_balanced: boolean;
}

export interface DayBookItem {
  id: string | number;
  entry_id?: number | null;
  txn_id?: number | null;
  entry_date: string;
  voucher_type: number;
  voucher_kind: string; // 'JV' | 'CNTR' | 'RCPT' | 'PYMT' | 'DN' | 'CN' | 'S-JV' | 'P-JV' | 'SALE' | 'PURCHASE' | etc.
  voucher_type_name: string;
  voucher_number: string;
  party_name?: string;
  account_name?: string;
  particulars_summary?: string;
  debit_amount: number;
  credit_amount: number;
  notes?: string;
  is_manual_voucher?: boolean;
}

export interface AccountLedgerLine {
  line_id: number;
  entry_id: number;
  entry_number: string;
  voucher_type: string;
  entry_date: string;
  reference_number: string;
  contra_particulars: string;
  cost_center: string;
  reconciled_date: string | null;
  bank_ref_no: string;
  debit_amount: number;
  credit_amount: number;
  balance: number;
  balance_side: 'Dr' | 'Cr';
  narration: string;
}

export interface FinancialLineItem {
  account_id?: number;
  label: string;
  group: string;
  schedule_head?: string;
  amount: number;
}

export interface FinancialStatementsResult {
  startDate: string;
  endDate: string;
  tradingAccount: {
    openingStock: number;
    purchasesNet: number;
    directExpenses: number;
    salesNet: number;
    directIncomes: number;
    closingStock: number;
    cogs: number;
    grossProfit: number;
    grossMarginPercent: number;
  };
  profitAndLoss: {
    indirectIncomes: FinancialLineItem[];
    indirectExpenses: FinancialLineItem[];
    totalIndirectIncome: number;
    totalIndirectExpense: number;
    netProfit: number;
    netMarginPercent: number;
  };
  balanceSheet: {
    liabilitiesAndEquity: {
      capitalAndReserves: FinancialLineItem[];
      nonCurrentLiabilities: FinancialLineItem[];
      currentLiabilities: FinancialLineItem[];
      netProfitTransfer: number;
      totalLiabilitiesAndEquity: number;
    };
    assets: {
      fixedAssets: FinancialLineItem[];
      currentAssets: FinancialLineItem[];
      totalAssets: number;
    };
    difference: number;
    isBalanced: boolean;
  };
  taxSummary: {
    outputCgst: number;
    outputSgst: number;
    outputIgst: number;
    totalOutputGst: number;
    inputCgst: number;
    inputSgst: number;
    inputIgst: number;
    totalInputGst: number;
    netGstPayable: number;
    tdsPayable: number;
    tdsReceivable: number;
  };
}

export interface BankReconciliationLine {
  line_id: number;
  entry_id: number;
  entry_number: string;
  voucher_type: string;
  entry_date: string;
  reference_number: string;
  contra_particulars: string;
  narration: string;
  debit_amount: number;
  credit_amount: number;
  reconciled_date: string | null;
  bank_ref_no: string;
}

export interface BankReconciliationResult {
  account: ChartOfAccount;
  asOfDate: string;
  bookBalance: number;
  unclearedDeposits: number;
  unclearedWithdrawals: number;
  bankStatementBalance: number;
  reconciledCount: number;
  unreconciledCount: number;
  lines: BankReconciliationLine[];
}

export interface AccountingAuditLogItem {
  audit_id: number;
  entity_type: string;
  entity_id: number;
  voucher_number: string;
  action: string;
  before_state_json: string;
  after_state_json: string;
  user_id: number;
  user_name: string;
  created_at: string;
}
