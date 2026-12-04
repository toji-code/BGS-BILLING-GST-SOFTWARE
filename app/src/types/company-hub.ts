export type CompanyHubAnalyticsPeriod =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_fy'
  | 'all_time'
  | 'custom';

export interface CompanyMonthlyTrendPoint {
  monthKey: string; // YYYY-MM
  label: string; // e.g., Apr 26
  revenue: number;
  purchaseAndExpense: number;
  netProfit: number;
}

export interface CompanyPaymentMixItem {
  mode: string;
  amount: number;
  count: number;
  percent: number;
}

export interface CompanyTopPartyItem {
  partyId: number;
  partyName: string;
  phone: string;
  gstin: string;
  totalSales: number;
  invoiceCount: number;
  outstandingBalance: number;
}

export interface CompanyTopProductItem {
  itemId: number;
  itemName: string;
  qtySold: number;
  revenue: number;
  estimatedProfit: number;
  marginPercent: number;
}

export interface CompanyWarehouseStockItem {
  storeId: number;
  storeName: string;
  skuCount: number;
  totalQty: number;
  lowStockCount: number;
  stockValue: number;
}

export interface CompanyTableRowStat {
  tableName: string;
  label: string;
  rowCount: number;
}

export interface CompanyHubAnalytics {
  period: CompanyHubAnalyticsPeriod;
  periodLabel: string;
  startDate: string;
  endDate: string;
  kpis: {
    grossRevenue: number;
    posRevenue: number;
    saleReturns: number;
    netRevenue: number;
    cogs: number;
    purchases: number;
    expenses: number;
    netProfit: number;
    netMarginPercent: number;
    grossMarginPercent: number;
    opexRatioPercent: number;
    netWorkingCapital: number;
    averageOrderValue: number;
    dsoDays: number;
    dpoDays: number;
    cashRunwayDays: number | null;
    receivables: number;
    payables: number;
    cashInHand: number;
    bankBalance: number;
    totalLiquidity: number;
    inventoryValuation: number;
    activeSkus: number;
    lowStockItems: number;
    outputGst: number;
    inputGst: number;
    netGstLiability: number;
    invoiceCount: number;
    posCount: number;
  };
  monthlyTrend: CompanyMonthlyTrendPoint[];
  paymentMix: CompanyPaymentMixItem[];
  topCustomers: CompanyTopPartyItem[];
  topProducts: CompanyTopProductItem[];
  warehouseHealth: CompanyWarehouseStockItem[];
  salesDynamics: {
    peakHours: Array<{ hour: number; hourLabel: string; count: number; amount: number }>;
    peakDays: Array<{ dayLabel: string; count: number; amount: number }>;
    discountLeakageAmount: number;
    discountRatePercent: number;
    returnRatePercent: number;
  };
  inventoryIntelligence: {
    abcCounts: {
      aCount: number;
      bCount: number;
      cCount: number;
      aRevenue: number;
      bRevenue: number;
      cRevenue: number;
    };
    deadStockCount: number;
    deadStockValue: number;
    deadStockItems: Array<{
      itemId: number;
      itemName: string;
      qty: number;
      stockValue: number;
      lastSoldDate: string | null;
    }>;
    fastMovingItems: Array<{
      itemId: number;
      itemName: string;
      qtySold: number;
      revenue: number;
      estimatedProfit: number;
      abcClass: 'A' | 'B' | 'C';
    }>;
  };
  customerRfm: {
    championsCount: number;
    loyalCount: number;
    atRiskCount: number;
    newCustomersCount: number;
    top5ConcentrationPercent: number;
    atRiskCustomers: Array<{
      partyId: number;
      partyName: string;
      phone: string;
      totalSales: number;
      lastOrderDate: string;
      daysSinceLastOrder: number;
      outstandingBalance: number;
    }>;
  };
  ageingIntelligence: {
    dsoDays: number;
    dpoDays: number;
    receivablesBuckets: Array<{ bucket: string; amount: number; partyCount: number }>;
    payablesBuckets: Array<{ bucket: string; amount: number; partyCount: number }>;
    topOverdueReceivables: Array<{
      partyId: number;
      partyName: string;
      phone: string;
      amount: number;
      ageDays: number;
      bucket: string;
    }>;
  };
  cashFlowIntelligence: {
    operatingInflow: number;
    operatingOutflow: number;
    netOperatingCashFlow: number;
    dailyBurnRate: number;
    estimatedRunwayDays: number | null;
    expenseCategories: Array<{ category: string; amount: number; percent: number }>;
  };
  taxCompliance: {
    b2bRevenue: number;
    b2bCount: number;
    b2cRevenue: number;
    b2cCount: number;
    cgstOutput: number;
    sgstOutput: number;
    igstOutput: number;
    hsnSummaryCount: number;
  };
  systemWorkings: {
    journalMode: string;
    latencyMs: number;
    fileSizeBytes: number;
    databasePath: string;
    tablesCount: number;
    taxesCount: number;
    trialBalanceDebit: number;
    trialBalanceCredit: number;
    doubleEntryBalanced: boolean;
    doubleEntryDiff: number;
    syncMode: string;
    syncPendingCount: number;
    whatsappStatus: string;
    googleConnectedEmail: string | null;
    lastBackupAt: string | null;
    tableRowCounts: CompanyTableRowStat[];
    totalIndexedRecords: number;
  };
}

export type SocialPlatformId =
  | 'whatsapp'
  | 'youtube'
  | 'instagram'
  | 'twitter'
  | 'facebook'
  | 'google_business';

export type SocialAuthMode = 'NONE' | 'BROWSER_SESSION' | 'API_TOKEN' | 'WHATSAPP_QR';

export interface SocialChannelRecord {
  platform: SocialPlatformId;
  is_connected: number;
  handle_or_url: string;
  account_name: string;
  followers_label: string;
  auth_mode: SocialAuthMode;
  has_token?: boolean;
  last_synced_at: string | null;
  updated_at: string;
}

export interface SaveSocialChannelInput {
  platform: SocialPlatformId;
  is_connected?: boolean;
  handle_or_url?: string;
  account_name?: string;
  followers_label?: string;
  auth_mode?: SocialAuthMode;
  api_token?: string | null;
  clear_token?: boolean;
}

export interface SocialPostDispatchResult {
  status: 'SENT' | 'OPENED' | 'FAILED' | 'PARTIAL';
  detail: string;
  url?: string;
  sentCount?: number;
  failedCount?: number;
}

export interface SocialPostRecord {
  post_id: number;
  title: string;
  message: string;
  media_path: string;
  media_type: 'NONE' | 'IMAGE' | 'VIDEO' | 'POSTER';
  target_platforms: SocialPlatformId[];
  results: Record<string, SocialPostDispatchResult>;
  created_by: string;
  created_at: string;
}

export interface PublishSocialPostInput {
  title?: string;
  message: string;
  mediaDataUrl?: string;
  mediaName?: string;
  mediaType?: 'NONE' | 'IMAGE' | 'VIDEO' | 'POSTER';
  targetPlatforms: SocialPlatformId[];
  whatsappPartyIds?: number[];
  whatsappBroadcastAllCustomers?: boolean;
}

export type CompanyAnalyticsDrilldownKey =
  | 'gross_revenue'
  | 'net_profit'
  | 'receivables_payables'
  | 'cash_bank_liquidity'
  | 'inventory_valuation'
  | 'gst_liability'
  | 'monthly_trend'
  | 'payment_mix'
  | 'top_customers'
  | 'top_products'
  | 'warehouse_stock'
  | 'sales_dynamics'
  | 'dead_stock'
  | 'customer_rfm'
  | 'ageing_overdue'
  | 'expenses_cashflow';

export interface CompanyAnalyticsDrilldownRow {
  id: string;
  primary: string;
  secondary?: string;
  cells: Array<string | number>;
  partyId?: number;
  partyName?: string;
  phone?: string;
  amountDue?: number;
  highlightTone?: 'positive' | 'negative' | 'warning' | 'neutral';
}

export interface CompanyAnalyticsDrilldownResult {
  metricKey: CompanyAnalyticsDrilldownKey;
  title: string;
  subtitle: string;
  columns: string[];
  rows: CompanyAnalyticsDrilldownRow[];
  totalSummaryLabel?: string;
  totalSummaryValue?: string;
  navigateRoute?: string;
  supportsWhatsAppReminder?: boolean;
}
