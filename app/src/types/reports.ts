import { z } from 'zod';

export interface DateRangeFilter {
  startDate?: string;
  endDate?: string;
}

// -------------------------------------------------------------
// 1. FINANCIAL STATEMENTS
// -------------------------------------------------------------

export interface ProfitAndLossReport {
  startDate: string;
  endDate: string;
  tradingAccount: {
    grossSales: number;
    saleReturns: number;
    salesRevenue: number;
    directIncomes: number;
    openingStockValue: number;
    grossPurchases: number;
    purchaseReturns: number;
    purchasesCost: number;
    directExpenses: number;
    closingStockValue: number;
    costOfGoodsSold: number;
    grossProfit: number;
    grossProfitMargin: number;
  };
  pnlAccount: {
    indirectExpenses: {
      category_id: number;
      category_name: string;
      amount: number;
    }[];
    totalIndirectExpenses: number;
    otherIncomes: number;
    netProfit: number;
    netProfitMargin: number;
  };
}

export interface BalanceSheetReport {
  asOfDate: string;
  assets: {
    fixedAssets: number;
    currentAssets: {
      closingStockValue: number;
      sundryDebtors: number;
      cashInHand: number;
      bankBalances: number;
      itcReceivable: number;
      otherCurrentAssets: number;
      totalCurrentAssets: number;
    };
    totalAssets: number;
  };
  liabilitiesAndEquity: {
    currentLiabilities: {
      sundryCreditors: number;
      outputGstPayable: number;
      loansAndBorrowings: number;
      otherCurrentLiabilities: number;
      totalCurrentLiabilities: number;
    };
    equity: {
      ownersCapital: number;
      retainedEarnings: number;
      totalEquity: number;
    };
    totalLiabilitiesAndEquity: number;
  };
  difference: number;
  isBalanced: boolean;
}

export interface CashFlowStatement {
  startDate: string;
  endDate: string;
  openingCashAndBank: number;
  operatingActivities: {
    receiptsFromCustomers: number;
    paymentsToSuppliers: number;
    operatingExpensesPaid: number;
    netOperatingCashFlow: number;
  };
  investingActivities: {
    fixedAssetPurchases: number;
    netInvestingCashFlow: number;
  };
  financingActivities: {
    capitalIntroduced: number;
    drawingsOrDividends: number;
    netFinancingCashFlow: number;
  };
  netCashFlow: number;
  closingCashAndBank: number;
}

export interface BillWiseProfitItem {
  txn_id: number;
  invoice_number: string;
  invoice_date: string;
  customer_name: string;
  revenueExclTax: number;
  cogs: number;
  grossProfit: number;
  profitMarginPercent: number;
}

// -------------------------------------------------------------
// 2. STATUTORY GST REPORTS
// -------------------------------------------------------------

export interface Gstr1B2bItem {
  gstin: string;
  partyName: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceValue: number;
  placeOfSupply: string;
  reverseCharge: boolean;
  taxRate: number;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

export interface Gstr1B2clItem {
  invoiceNumber: string;
  invoiceDate: string;
  invoiceValue: number;
  placeOfSupply: string;
  taxRate: number;
  taxableValue: number;
  igst: number;
  cess: number;
}

export interface Gstr1B2csItem {
  placeOfSupply: string;
  taxRate: number;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

export interface Gstr1CdnrItem {
  gstin: string;
  partyName: string;
  noteType: 'C' | 'D';
  noteNumber: string;
  noteDate: string;
  origInvoiceNumber: string;
  origInvoiceDate: string;
  noteValue: number;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

export interface Gstr1HsnItem {
  hsnCode: string;
  description: string;
  uqc: string;
  totalQty: number;
  totalValue: number;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
}

export interface GSTR1Report {
  startDate: string;
  endDate: string;
  summary: {
    totalInvoices: number;
    totalTaxableValue: number;
    totalIgst: number;
    totalCgst: number;
    totalSgst: number;
    totalCess: number;
    totalTax: number;
    totalInvoiceValue: number;
  };
  b2b: Gstr1B2bItem[];
  b2cl: Gstr1B2clItem[];
  b2cs: Gstr1B2csItem[];
  cdnr: Gstr1CdnrItem[];
  hsnSummary: Gstr1HsnItem[];
}

export interface Gstr2B2bItem {
  supplierGstin: string;
  supplierName: string;
  billNumber: string;
  billDate: string;
  billValue: number;
  taxableValue: number;
  igst: number;
  cgst: number;
  sgst: number;
  cess: number;
  itcEligibility: 'ELIGIBLE' | 'INELIGIBLE';
}

export interface GSTR2Report {
  startDate: string;
  endDate: string;
  summary: {
    totalBills: number;
    totalTaxableValue: number;
    totalIgst: number;
    totalCgst: number;
    totalSgst: number;
    totalCess: number;
    totalTax: number;
    totalBillValue: number;
    totalEligibleItc: number;
    totalIneligibleItc: number;
  };
  b2bPurchases: Gstr2B2bItem[];
}

export interface GSTR3BSummary {
  startDate: string;
  endDate: string;
  table31_outwardSupplies: {
    taxableOutward: { taxableValue: number; igst: number; cgst: number; sgst: number; cess: number };
    zeroRated: { taxableValue: number; igst: number; cess: number };
    nilRatedExempt: { taxableValue: number };
    inwardRcm: { taxableValue: number; igst: number; cgst: number; sgst: number; cess: number };
  };
  table4_eligibleItc: {
    itcAvailable: {
      allOtherItc: { igst: number; cgst: number; sgst: number; cess: number };
      inwardRcmItc: { igst: number; cgst: number; sgst: number; cess: number };
    };
    itcReversedOrBlocked: { igst: number; cgst: number; sgst: number; cess: number };
    netItcAvailable: { igst: number; cgst: number; sgst: number; cess: number };
  };
  table61_paymentOfTax: {
    totalTaxPayable: { igst: number; cgst: number; sgst: number; cess: number };
    paidThroughItc: { igst: number; cgst: number; sgst: number; cess: number };
    taxPayableInCash: { igst: number; cgst: number; sgst: number; cess: number };
  };
}

export interface EWayBillPayload {
  supplyType: string;
  subSupplyType: string;
  docType: string;
  docNo: string;
  docDate: string;
  fromGstin: string;
  fromTrdName: string;
  fromAddr1: string;
  fromPlace: string;
  fromPincode: number;
  fromStateCode: number;
  toGstin: string;
  toTrdName: string;
  toAddr1: string;
  toPlace: string;
  toPincode: number;
  toStateCode: number;
  totalValue: number;
  cgstValue: number;
  sgstValue: number;
  igstValue: number;
  cessValue: number;
  totInvValue: number;
  transporterId?: string;
  transporterName?: string;
  transDocNo?: string;
  transMode?: string;
  distance: number;
  transDocDate?: string;
  vehicleNo?: string;
  itemList: {
    itemNo: number;
    productName: string;
    productDesc: string;
    hsnCode: number;
    quantity: number;
    qtyUnit: string;
    taxableAmount: number;
    cgstRate: number;
    sgstRate: number;
    igstRate: number;
    cessRate: number;
  }[];
}

export interface EInvoicePayload {
  Version: string;
  TranDtls: {
    TaxSch: string;
    SupTyp: string;
    RegRev?: string;
    EcmGstin?: string | null;
    IgstOnIntra?: string;
  };
  DocDtls: {
    Typ: string;
    No: string;
    Dt: string;
  };
  SellerDtls: {
    Gstin: string;
    LglNm: string;
    TrdNm: string;
    Addr1: string;
    Loc: string;
    Pin: number;
    Stcd: string;
  };
  BuyerDtls: {
    Gstin: string;
    LglNm: string;
    TrdNm: string;
    Pos: string;
    Addr1: string;
    Loc: string;
    Pin: number;
    Stcd: string;
  };
  ValDtls: {
    AssVal: number;
    CgstVal: number;
    SgstVal: number;
    IgstVal: number;
    CesVal: number;
    RndOffAmt: number;
    TotInvVal: number;
  };
  ItemList: {
    SlNo: string;
    PrdDesc: string;
    IsServc: string;
    HsnCd: string;
    Qty: number;
    Unit: string;
    UnitPrice: number;
    TotAmt: number;
    Discount: number;
    AssAmt: number;
    GstRt: number;
    IgstAmt: number;
    CgstAmt: number;
    SgstAmt: number;
    CesAmt: number;
    TotItemVal: number;
  }[];
}

// -------------------------------------------------------------
// 3. INVENTORY & PARTY REPORTS
// -------------------------------------------------------------

export interface StockSummaryItem {
  item_id: number;
  item_name: string;
  item_hsn: string;
  category_id?: number;
  category_name?: string;
  unit_name: string;
  opening_qty: number;
  inward_qty: number;
  outward_qty: number;
  closing_qty: number;
  purchase_price: number;
  stock_value: number;
  is_low_stock: boolean;
  min_stock_alert: number;
}

export interface ItemStockMovement {
  date: string;
  voucher_type: string;
  voucher_number: string;
  party_name: string;
  in_qty: number;
  out_qty: number;
  running_qty: number;
}

export interface ItemStockDetailLedger {
  item_id: number;
  item_name: string;
  openingStock: number;
  closingStock: number;
  movements: ItemStockMovement[];
}

export interface PartyStatementItem {
  txn_id?: number;
  txn_type?: number;
  date: string;
  voucher_type: string;
  voucher_number: string;
  description: string;
  debit: number;
  credit: number;
  running_balance: number;
}

export interface PartyStatement {
  party_id: number;
  party_name: string;
  party_gstin: string;
  party_phone: string;
  opening_balance: number;
  closing_balance: number;
  transactions: PartyStatementItem[];
}

export interface AgingPartyItem {
  party_id: number;
  party_name: string;
  phone: string;
  current: number;
  bucket_1_30: number;
  bucket_31_60: number;
  bucket_61_90: number;
  bucket_90_plus: number;
  total_due: number;
}

export interface PartyAgingReport {
  type: 'RECEIVABLE' | 'PAYABLE';
  asOfDate: string;
  summary: {
    current: number;
    bucket_1_30: number;
    bucket_31_60: number;
    bucket_61_90: number;
    bucket_90_plus: number;
    total: number;
  };
  parties: AgingPartyItem[];
}

// -------------------------------------------------------------
// 4. EXECUTIVE DASHBOARD METRICS & SALES GRAPH
// -------------------------------------------------------------

export type SalesGraphPeriod =
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'half_year'
  | 'this_year';

export interface SalesGraphBucket {
  key: string;       // ISO date '2026-11-28' or month '2026-11'
  label: string;     // Display tick e.g. '28 Nov' or 'Nov'
  revenue: number;   // Exact sum from kb_transactions
  invoiceCount: number;
}

export interface SalesGraphResponse {
  period: SalesGraphPeriod;
  periodLabel: string;
  totalRevenue: number;
  previousPeriodRevenue: number;
  growthPercent: number; // e.g. +3694 or -66
  comparisonText: string; // e.g. '3694% more than last month'
  buckets: SalesGraphBucket[];
  breakdownByParty: { name: string; value: number }[];
  breakdownByPayment: { name: string; value: number }[];
}

export interface DashboardMetrics {
  totalSales: number;
  salesInvoicesCount?: number;
  totalPurchases: number;
  purchaseBillsCount?: number;
  totalExpenses?: number;
  expensesCount?: number;
  totalSaleReturns?: number;
  totalPurchaseReturns?: number;
  receivables: number;
  payables: number;
  partyCountReceivable?: number;
  partyCountPayable?: number;
  cashInHand: number;
  bankBalances: number;
  stockValue?: number;
  openSaleOrdersCount?: number;
  openSaleOrdersValue?: number;
  openChallansCount?: number;
  openChallansValue?: number;
  openEstimatesCount?: number;
  openEstimatesValue?: number;
  openPurchaseOrdersCount?: number;
  openPurchaseOrdersValue?: number;
  outputGstTotal?: number;
  inputGstTotal?: number;
  netGstPayable?: number;
  totalPaymentIn?: number;
  totalPaymentOut?: number;
  netCashFlow?: number;
  estimatedNetProfit?: number;
  estimatedMarginPercent?: number;
  todaySales?: number;
  todayInvoicesCount?: number;
  pendingChequesCount?: number;
  pendingChequesValue?: number;
  activeCustomersCount?: number;
  activeSuppliersCount?: number;
  salesGrowthPercentage?: number;
  bankAccountsList?: {
    account_id: number;
    account_display_name: string;
    current_balance: number;
    bank_name?: string;
  }[];
  monthlyTrend: {
    month: string;
    sales: number;
    purchases: number;
  }[];
  lowStockItems: {
    item_id: number;
    item_name: string;
    stock: number;
    min_stock_alert: number;
    unit_name: string;
  }[];
  recentTransactions: {
    txn_id: number;
    txn_date: string;
    txn_type: number;
    voucher_name: string;
    ref_number: string;
    party_name: string;
    amount: number;
    status: number;
  }[];
}

// -------------------------------------------------------------
// 5. DEEP BUSINESS ANALYTICS & EXECUTIVE INTELLIGENCE
// -------------------------------------------------------------

export interface DeepBusinessAnalytics {
  mode?: 'sales' | 'purchase';
  startDate: string;
  endDate: string;
  annualKPIs: {
    salesThisYear: number;
    costThisYear: number;
    profitsThisYear: number;
    marginPercentThisYear: number;
    averageOrderValue: number;
    totalInvoices: number;
  };
  periodKPIs: {
    sales: number;
    cost: number;
    profits: number;
    marginPercent: number;
    invoiceCount: number;
    averageOrderValue: number;
    growthPercent: number;
    comparisonText: string;
  };
  trendBuckets: {
    key: string;
    label: string;
    sales: number;
    cost: number;
    profit: number;
    invoiceCount: number;
  }[];
  salesByProduct: {
    name: string;
    category: string;
    value: number;
    percentage: number;
  }[];
  topPerformingItems: {
    itemId: number;
    itemName: string;
    categoryName: string;
    qtySold: number;
    revenue: number;
    profit: number;
  }[];
  mostProfitableItems: {
    itemId: number;
    itemName: string;
    revenue: number;
    cost: number;
    profit: number;
    marginPercent: number;
  }[];
  slowMovingItems: {
    itemId: number;
    itemName: string;
    categoryName: string;
    currentStock: number;
    stockValue: number;
    qtySoldInPeriod: number;
  }[];
  topCustomers: {
    partyId: number;
    partyName: string;
    phone: string;
    totalSales: number;
    invoiceCount: number;
    receivableBalance: number;
  }[];
  inactiveCustomers: {
    partyId: number;
    partyName: string;
    phone: string;
    lastTxnDate: string;
    receivableBalance: number;
  }[];
  receivablesByCustomer: {
    partyId: number;
    partyName: string;
    phone: string;
    receivableBalance: number;
    pendingInvoicesCount: number;
  }[];
}
