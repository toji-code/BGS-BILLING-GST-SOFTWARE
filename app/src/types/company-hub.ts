export type CompanyHubAnalyticsPeriod =
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_fy'
  | 'all_time';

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
