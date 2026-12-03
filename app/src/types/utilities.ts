export type DuplicateImportPolicy = 'skip' | 'update' | 'create';

export interface Salesman {
  salesman_id: number;
  name: string;
  phone: string;
  email: string;
  commission_percent: number;
  monthly_target: number;
  is_active: number;
  created_at?: string;
}

export interface SalesmanPerformanceRow extends Salesman {
  total_bills: number;
  total_sales_revenue: number;
  amount_collected: number;
  pending_receivables: number;
  target_achievement_percent: number;
  earned_commission: number;
}

export interface BusinessSetupStepStatus {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  detailText: string;
  targetRoute: string;
}

export interface BusinessSetupChecklist {
  completedCount: number;
  totalSteps: number;
  percentComplete: number;
  steps: BusinessSetupStepStatus[];
}

export interface DiagnosticCheckCard {
  id: string;
  title: string;
  category: 'ACCOUNTING' | 'INVENTORY' | 'PARTIES' | 'COMPLIANCE' | 'DATABASE';
  status: 'PASS' | 'WARN' | 'FAIL';
  summary: string;
  repairable: boolean;
  issueCount: number;
  details: any[];
}

export interface DeepDataVerificationReport {
  health_score: number;
  is_healthy: boolean;
  ledger_balanced: boolean;
  total_debits: number;
  total_credits: number;
  difference: number;
  negative_stock_items: any[];
  negative_cash_accounts: any[];
  warehouse_stock_mismatches: any[];
  party_balance_mismatches: any[];
  orphan_transaction_items: number;
  duplicate_ref_numbers: any[];
  invalid_gstin_records: any[];
  sqlite_integrity_ok: boolean;
  sqlite_fk_violations: number;
  checks: DiagnosticCheckCard[];
  scanned_at: string;
}

export interface BulkSpreadsheetItemUpdate {
  item_id: number;
  // Pricing
  item_purchase_unit_price?: number;
  item_sale_unit_price?: number;
  item_mrp?: number;
  item_wholesale_price?: number;
  item_tax_type?: number; // 1 = Excluded, 2 = Included
  item_tax_id?: number;
  // Stock
  item_min_stock_quantity?: number;
  primary_rack_bin?: string;
  target_store_id?: number;
  stock_adjustment_delta?: number;
  // Item Information
  item_name?: string;
  category_id?: number;
  item_code?: string;
  item_hsn_sac_code?: string;
  base_unit_id?: number;
}

export interface ItemBatchImportRow {
  item_name: string;
  item_code?: string;
  category_name?: string;
  hsn_sac_code?: string;
  unit_short_name?: string;
  mrp?: number;
  sale_price: number;
  tax_inclusive?: boolean;
  purchase_price?: number;
  gst_rate?: number;
  opening_stock?: number;
  store_id?: number;
  store_name?: string;
  min_stock?: number;
  rack_bin?: string;
}

export interface PartyBatchImportRow {
  full_name: string;
  party_type?: 'Customer' | 'Supplier' | 'Both' | number;
  phone_number?: string;
  email?: string;
  gstin?: string;
  pan?: string;
  address?: string;
  state?: string;
  opening_balance?: number;
  opening_balance_type?: 'to_receive' | 'to_pay';
  credit_limit?: number;
}

export interface YearEndPreviewSummary {
  closingDate: string;
  fiscalYearLabel: string;
  nextFiscalYearLabel: string;
  trialBalanceBalanced: boolean;
  totalDebits: number;
  totalCredits: number;
  totalSales: number;
  totalPurchases: number;
  totalExpenses: number;
  netProfit: number;
  receivablePartiesCount: number;
  totalReceivables: number;
  payablePartiesCount: number;
  totalPayables: number;
  activeStockItemsCount: number;
  totalStockUnits: number;
  totalStockValue: number;
  totalBankAndCashBalance: number;
  activeLoansCount: number;
  totalLoansOutstanding: number;
  lockedBeforeDate?: string;
  alreadyClosedForDate?: boolean;
}
