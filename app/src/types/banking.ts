import { z } from 'zod';

export const ACCOUNT_TYPE_BANK = 'BANK';
export const ACCOUNT_TYPE_CASH = 'CASH';
export const ACCOUNT_TYPE_OD_LOAN = 'OD_LOAN';

export interface BankAccount {
  account_id: number;
  account_name: string;
  account_display_name: string;
  bank_name?: string;
  account_number?: string;
  ifsc_code?: string;
  upi_id?: string;
  opening_balance: number;
  current_balance: number;
  account_type: 'BANK' | 'CASH' | 'OD_LOAN' | number | string;
  is_default: number;
  is_active: number;
}

export const CreateBankAccountSchema = z.object({
  account_name: z.string().min(1, 'Account name is required'),
  bank_name: z.string().optional().default(''),
  account_number: z.string().optional().default(''),
  ifsc_code: z.string().optional().default(''),
  upi_id: z.string().optional().default(''),
  opening_balance: z.number().default(0),
  account_type: z.enum(['BANK', 'CASH', 'OD_LOAN']).default('BANK'),
  is_default: z.boolean().optional().default(false),
});

export type CreateBankAccountInput = z.infer<typeof CreateBankAccountSchema>;

export const UpdateBankAccountSchema = CreateBankAccountSchema.partial();
export type UpdateBankAccountInput = z.infer<typeof UpdateBankAccountSchema>;

export interface CashAdjustment {
  adj_id: number;
  adj_date: string;
  adj_type: number; // 19 = Cash Add, 20 = Cash Reduce
  amount: number;
  description: string;
  created_at: string;
}

export const AdjustCashSchema = z.object({
  adj_date: z.string().min(1, 'Date is required'),
  adj_type: z.union([z.literal(19), z.literal(20)]), // 19=Add, 20=Reduce
  amount: z.number().positive('Amount must be positive'),
  description: z.string().optional().default(''),
});

export type AdjustCashInput = z.infer<typeof AdjustCashSchema>;

export const BankTransferSchema = z.object({
  from_account_id: z.number({ required_error: 'Source account is required' }),
  to_account_id: z.number({ required_error: 'Destination account is required' }),
  amount: z.number().positive('Transfer amount must be positive'),
  transfer_date: z.string().min(1, 'Transfer date is required'),
  reference_number: z.string().optional().default(''),
  description: z.string().optional().default(''),
});

export type BankTransferInput = z.infer<typeof BankTransferSchema>;

export const CHEQUE_STATUS_PENDING = 1;
export const CHEQUE_STATUS_DEPOSITED = 2;
export const CHEQUE_STATUS_CLEARED = 3;
export const CHEQUE_STATUS_BOUNCED = 4;

export interface ChequeRecord {
  cheque_id: number;
  txn_id?: number | null;
  party_id?: number | null;
  party_name?: string;
  cheque_number: string;
  cheque_date: string;
  bank_name?: string;
  direction: 'INWARD' | 'OUTWARD';
  amount: number;
  status: 1 | 2 | 3 | 4;
  target_bank_id?: number | null;
  target_bank_name?: string;
  cleared_date?: string | null;
  bounce_reason?: string | null;
  created_at: string;
}

export const UpdateChequeStatusSchema = z.object({
  cheque_id: z.number(),
  new_status: z.union([
    z.literal(CHEQUE_STATUS_PENDING),
    z.literal(CHEQUE_STATUS_DEPOSITED),
    z.literal(CHEQUE_STATUS_CLEARED),
    z.literal(CHEQUE_STATUS_BOUNCED),
  ]),
  target_bank_id: z.number().optional().nullable(),
  cleared_date: z.string().optional().nullable(),
  bounce_reason: z.string().optional().nullable(),
});

export type UpdateChequeStatusInput = z.infer<typeof UpdateChequeStatusSchema>;

export interface CashRegisterSummary {
  cashInHandBalance: number;
  totalBankBalance: number;
  pendingChequesInwardCount: number;
  pendingChequesInwardAmount: number;
  pendingChequesOutwardCount: number;
  pendingChequesOutwardAmount: number;
  recentAdjustments: CashAdjustment[];
}
