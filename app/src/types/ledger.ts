import { z } from 'zod';

export type AccountCategory = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';

export interface ChartOfAccount {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type: AccountCategory;
  parent_account_id?: number | null;
  current_balance: number;
  is_system: number;
  is_active: number;
}

export const CreateAccountSchema = z.object({
  account_code: z.string().min(1, 'Account code is required'),
  account_name: z.string().min(1, 'Account name is required'),
  account_type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']),
  parent_account_id: z.number().optional().nullable(),
  opening_balance: z.number().default(0),
});

export type CreateAccountInput = z.infer<typeof CreateAccountSchema>;

export interface JournalEntryLine {
  line_id?: number;
  entry_id?: number;
  account_id: number;
  account_code?: string;
  account_name?: string;
  debit_amount: number;
  credit_amount: number;
  narration?: string;
}

export const JournalLineInputSchema = z.object({
  account_id: z.number({ required_error: 'Account is required' }),
  debit_amount: z.number().min(0).default(0),
  credit_amount: z.number().min(0).default(0),
  narration: z.string().optional().default(''),
});

export const CreateJournalEntrySchema = z
  .object({
    entry_date: z.string().min(1, 'Date is required'),
    reference_number: z.string().optional().default(''),
    notes: z.string().optional().default(''),
    lines: z.array(JournalLineInputSchema).min(2, 'Journal entry must have at least 2 lines'),
  })
  .refine(
    (data) => {
      const totalDebit = data.lines.reduce((sum, l) => sum + (l.debit_amount || 0), 0);
      const totalCredit = data.lines.reduce((sum, l) => sum + (l.credit_amount || 0), 0);
      return Math.abs(totalDebit - totalCredit) < 0.01;
    },
    {
      message: 'Total debits must equal total credits',
      path: ['lines'],
    }
  );

export type CreateJournalEntryInput = z.infer<typeof CreateJournalEntrySchema>;

export interface JournalEntry {
  entry_id: number;
  entry_number: string;
  entry_date: string;
  reference_number?: string;
  txn_id?: number | null;
  notes?: string;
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
  debit_balance: number;
  credit_balance: number;
}

export interface TrialBalanceResult {
  asOfDate: string;
  items: TrialBalanceItem[];
  total_debits: number;
  total_credits: number;
  is_balanced: boolean;
}

export interface DayBookItem {
  id: string | number;
  txn_id?: number | null;
  entry_date: string;
  voucher_type: number;
  voucher_type_name: string;
  voucher_number: string;
  party_name?: string;
  account_name?: string;
  debit_amount: number;
  credit_amount: number;
  notes?: string;
}
