import { getDatabaseConnection, SQLiteConnection } from '../connection';
import {
  ProfitAndLossReport,
  BalanceSheetReport,
  CashFlowStatement,
  BillWiseProfitItem,
  StockSummaryItem,
  ItemStockDetailLedger,
  PartyStatement,
  PartyAgingReport,
  DashboardMetrics,
  SalesGraphPeriod,
  SalesGraphResponse,
  DeepBusinessAnalytics,
} from '../../../src/types/reports';

export class ReportsRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  // -------------------------------------------------------------
  // 1. FINANCIAL STATEMENTS
  // -------------------------------------------------------------

  public getProfitAndLoss(startDate?: string, endDate?: string): ProfitAndLossReport {
    const conn = this.getConn();
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';

    // 1. Sales Revenue (Gross Sales txn_type=1, Sale Returns txn_type=21)
    const salesRow = conn
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN t.txn_type = 1 THEN (t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount) ELSE 0 END), 0.0) as gross_sales,
          COALESCE(SUM(CASE WHEN t.txn_type = 21 THEN (t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount) ELSE 0 END), 0.0) as sale_returns
        FROM kb_transactions t
        WHERE t.txn_type IN (1, 21) AND t.txn_status != 4
          AND t.txn_date >= ? AND t.txn_date <= ?
      `)
      .get(sDate, eDate) as any;

    const grossSales = Math.round((salesRow?.gross_sales || 0) * 100) / 100;
    const saleReturns = Math.round((salesRow?.sale_returns || 0) * 100) / 100;
    const salesRevenue = Math.round((grossSales - saleReturns) * 100) / 100;

    // 2. Purchases Cost (Gross Purchases txn_type=2, Purchase Returns txn_type=23)
    const purchaseRow = conn
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN t.txn_type = 2 THEN (t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount) ELSE 0 END), 0.0) as gross_purchases,
          COALESCE(SUM(CASE WHEN t.txn_type = 23 THEN (t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount) ELSE 0 END), 0.0) as purchase_returns
        FROM kb_transactions t
        WHERE t.txn_type IN (2, 23) AND t.txn_status != 4
          AND t.txn_date >= ? AND t.txn_date <= ?
      `)
      .get(sDate, eDate) as any;

    const grossPurchases = Math.round((purchaseRow?.gross_purchases || 0) * 100) / 100;
    const purchaseReturns = Math.round((purchaseRow?.purchase_returns || 0) * 100) / 100;
    const purchasesCost = Math.round((grossPurchases - purchaseReturns) * 100) / 100;

    // 3. Opening & Closing Stock Valuations
    const stockRow = conn
      .prepare(`
        SELECT 
          COALESCE(SUM(opening_stock_quantity * item_purchase_unit_price), 0.0) as opening_stock,
          COALESCE(SUM(item_stock_quantity * item_purchase_unit_price), 0.0) as closing_stock
        FROM kb_items
        WHERE item_is_active = 1
      `)
      .get() as any;

    const openingStockValue = Math.round((stockRow?.opening_stock || 0) * 100) / 100;
    const closingStockValue = Math.round((stockRow?.closing_stock || 0) * 100) / 100;

    const directIncomes = 0.0;
    const directExpenses = 0.0;

    // Cost of Goods Sold = Opening Stock + Purchases Cost + Direct Expenses - Closing Stock
    const costOfGoodsSold = Math.max(
      0,
      Math.round((openingStockValue + purchasesCost + directExpenses - closingStockValue) * 100) / 100
    );

    // Gross Profit = Sales Revenue + Direct Incomes - COGS
    const grossProfit = Math.round((salesRevenue + directIncomes - costOfGoodsSold) * 100) / 100;
    const grossProfitMargin =
      salesRevenue > 0 ? Math.round((grossProfit / salesRevenue) * 10000) / 100 : 0.0;

    // 4. Indirect Expenses (grouped by expense categories)
    const expenseRows = conn
      .prepare(`
        SELECT 
          c.category_id,
          c.category_name,
          COALESCE(SUM(t.txn_cash_amount + t.txn_balance_amount), 0.0) as amount
        FROM kb_expense_categories c
        LEFT JOIN kb_transactions t ON t.expense_category_id = c.category_id 
          AND t.txn_type = 7 AND t.txn_status != 4
          AND t.txn_date >= ? AND t.txn_date <= ?
        GROUP BY c.category_id, c.category_name
        HAVING amount > 0
        ORDER BY amount DESC
      `)
      .all(sDate, eDate) as any[];

    const indirectExpenses = expenseRows.map((r) => ({
      category_id: r.category_id,
      category_name: r.category_name,
      amount: Math.round(r.amount * 100) / 100,
    }));

    const totalIndirectExpenses = indirectExpenses.reduce((sum, item) => sum + item.amount, 0);
    const otherIncomes = 0.0;

    // Net Profit = Gross Profit + Other Incomes - Total Indirect Expenses
    const netProfit = Math.round((grossProfit + otherIncomes - totalIndirectExpenses) * 100) / 100;
    const netProfitMargin =
      salesRevenue > 0 ? Math.round((netProfit / salesRevenue) * 10000) / 100 : 0.0;

    return {
      startDate: sDate,
      endDate: eDate,
      tradingAccount: {
        grossSales,
        saleReturns,
        salesRevenue,
        directIncomes,
        openingStockValue,
        grossPurchases,
        purchaseReturns,
        purchasesCost,
        directExpenses,
        closingStockValue,
        costOfGoodsSold,
        grossProfit,
        grossProfitMargin,
      },
      pnlAccount: {
        indirectExpenses,
        totalIndirectExpenses: Math.round(totalIndirectExpenses * 100) / 100,
        otherIncomes,
        netProfit,
        netProfitMargin,
      },
    };
  }

  public getBalanceSheet(asOfDate?: string): BalanceSheetReport {
    const aDate = asOfDate || new Date().toISOString().split('T')[0];

    // 1. Fixed Assets (Chart of Accounts)
    const faRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(current_balance), 0.0) as fa
        FROM chart_of_accounts
        WHERE account_type = 'ASSET' AND account_code LIKE 'FA%'
      `)
      .get() as any;
    const fixedAssets = Math.round((faRow?.fa || 0) * 100) / 100;

    // 2. Closing Inventory Valuation
    const stockRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(item_stock_quantity * item_purchase_unit_price), 0.0) as stock_val
        FROM kb_items
        WHERE item_is_active = 1
      `)
      .get() as any;
    const closingStockValue = Math.round((stockRow?.stock_val || 0) * 100) / 100;

    // 3. Sundry Debtors (Customer Receivables: positive amount)
    const debtorsRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(amount), 0.0) as debtors
        FROM kb_names
        WHERE amount > 0 AND name_is_active = 1
      `)
      .get() as any;
    const sundryDebtors = Math.round((debtorsRow?.debtors || 0) * 100) / 100;

    // 4. Cash-in-Hand (account_id = 1)
    const cashRow = this.getConn()
      .prepare(`
        SELECT COALESCE(current_balance, 0.0) as cash
        FROM kb_bank_accounts
        WHERE account_id = 1
      `)
      .get() as any;
    const cashInHand = Math.round((cashRow?.cash || 0) * 100) / 100;

    // 5. Bank Balances (account_id != 1)
    const bankRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(current_balance), 0.0) as bank_total
        FROM kb_bank_accounts
        WHERE account_id != 1
      `)
      .get() as any;
    const bankBalances = Math.round((bankRow?.bank_total || 0) * 100) / 100;

    // 6. ITC Receivable (Input Tax from purchases minus returns)
    const itcRow = this.getConn()
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN t.txn_type = 2 THEN t.txn_tax_amount ELSE 0 END), 0.0) -
          COALESCE(SUM(CASE WHEN t.txn_type = 23 THEN t.txn_tax_amount ELSE 0 END), 0.0) as itc
        FROM kb_transactions t
        WHERE t.txn_type IN (2, 23) AND t.txn_status != 4 AND t.txn_itc_applicable = 1
          AND t.txn_date <= ?
      `)
      .get(aDate) as any;
    const itcReceivable = Math.max(0, Math.round((itcRow?.itc || 0) * 100) / 100);

    const otherCurrentAssets = 0.0;
    const totalCurrentAssets = Math.round(
      (closingStockValue + sundryDebtors + cashInHand + bankBalances + itcReceivable + otherCurrentAssets) * 100
    ) / 100;
    const totalAssets = Math.round((fixedAssets + totalCurrentAssets) * 100) / 100;

    // 7. Sundry Creditors (Supplier Payables: negative amount stored as absolute)
    const creditorsRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(ABS(amount)), 0.0) as creditors
        FROM kb_names
        WHERE amount < 0 AND name_is_active = 1
      `)
      .get() as any;
    const sundryCreditors = Math.round((creditorsRow?.creditors || 0) * 100) / 100;

    // 8. Output GST Payable (Output tax from sales minus returns)
    const outGstRow = this.getConn()
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN t.txn_type = 1 THEN t.txn_tax_amount ELSE 0 END), 0.0) -
          COALESCE(SUM(CASE WHEN t.txn_type = 21 THEN t.txn_tax_amount ELSE 0 END), 0.0) as out_tax
        FROM kb_transactions t
        WHERE t.txn_type IN (1, 21) AND t.txn_status != 4
          AND t.txn_date <= ?
      `)
      .get(aDate) as any;
    const outputGstPayable = Math.max(0, Math.round((outGstRow?.out_tax || 0) * 100) / 100);

    const loansAndBorrowings = 0.0;
    const otherCurrentLiabilities = 0.0;
    const totalCurrentLiabilities = Math.round(
      (sundryCreditors + outputGstPayable + loansAndBorrowings + otherCurrentLiabilities) * 100
    ) / 100;

    // 9. Equity & Retained Earnings
    // In standard accounting, Retained Earnings balances the balance sheet:
    // Retained Earnings = Total Assets - Total Liabilities - Owners Capital
    const capitalRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(current_balance), 0.0) as cap
        FROM chart_of_accounts
        WHERE account_type = 'EQUITY' AND account_code != 'RE01'
      `)
      .get() as any;
    const ownersCapital = Math.round((capitalRow?.cap || 0) * 100) / 100;

    // Calculate P&L net profit up to asOfDate
    const pnl = this.getProfitAndLoss('1970-01-01', aDate);
    const calculatedRetainedEarnings = pnl.pnlAccount.netProfit;

    // Enforce double-entry equilibrium
    const totalEquity = Math.round((totalAssets - totalCurrentLiabilities) * 100) / 100;
    const retainedEarnings = Math.round((totalEquity - ownersCapital) * 100) / 100;

    const totalLiabilitiesAndEquity = Math.round((totalCurrentLiabilities + totalEquity) * 100) / 100;
    const difference = Math.round((totalAssets - totalLiabilitiesAndEquity) * 100) / 100;

    return {
      asOfDate: aDate,
      assets: {
        fixedAssets,
        currentAssets: {
          closingStockValue,
          sundryDebtors,
          cashInHand,
          bankBalances,
          itcReceivable,
          otherCurrentAssets,
          totalCurrentAssets,
        },
        totalAssets,
      },
      liabilitiesAndEquity: {
        currentLiabilities: {
          sundryCreditors,
          outputGstPayable,
          loansAndBorrowings,
          otherCurrentLiabilities,
          totalCurrentLiabilities,
        },
        equity: {
          ownersCapital,
          retainedEarnings,
          totalEquity,
        },
        totalLiabilitiesAndEquity,
      },
      difference,
      isBalanced: Math.abs(difference) < 0.01,
    };
  }

  public getCashFlowStatement(startDate?: string, endDate?: string): CashFlowStatement {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';

    // Current Cash + Bank
    const currentCashBankRow = this.getConn()
      .prepare(`SELECT COALESCE(SUM(current_balance), 0.0) as total FROM kb_bank_accounts`)
      .get() as any;
    const closingCashAndBank = Math.round((currentCashBankRow?.total || 0) * 100) / 100;

    // Customer receipts: payments in + cash sales
    const custReceiptsRow = this.getConn()
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN txn_type = 3 THEN txn_cash_amount ELSE 0 END), 0.0) +
          COALESCE(SUM(CASE WHEN txn_type = 1 THEN txn_cash_amount ELSE 0 END), 0.0) as receipts
        FROM kb_transactions
        WHERE txn_status != 4 AND txn_date >= ? AND txn_date <= ?
      `)
      .get(sDate, eDate) as any;
    const receiptsFromCustomers = Math.round((custReceiptsRow?.receipts || 0) * 100) / 100;

    // Supplier payments: payments out + cash purchases
    const suppPaymentsRow = this.getConn()
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN txn_type = 4 THEN txn_cash_amount ELSE 0 END), 0.0) +
          COALESCE(SUM(CASE WHEN txn_type = 2 THEN txn_cash_amount ELSE 0 END), 0.0) as payments
        FROM kb_transactions
        WHERE txn_status != 4 AND txn_date >= ? AND txn_date <= ?
      `)
      .get(sDate, eDate) as any;
    const paymentsToSuppliers = Math.round((suppPaymentsRow?.payments || 0) * 100) / 100;

    // Operating expenses: txn_type = 7
    const expRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(txn_cash_amount), 0.0) as expenses
        FROM kb_transactions
        WHERE txn_type = 7 AND txn_status != 4 AND txn_date >= ? AND txn_date <= ?
      `)
      .get(sDate, eDate) as any;
    const operatingExpensesPaid = Math.round((expRow?.expenses || 0) * 100) / 100;

    const netOperatingCashFlow = Math.round(
      (receiptsFromCustomers - paymentsToSuppliers - operatingExpensesPaid) * 100
    ) / 100;

    const fixedAssetPurchases = 0.0;
    const netInvestingCashFlow = 0.0;

    const capitalIntroduced = 0.0;
    const drawingsOrDividends = 0.0;
    const netFinancingCashFlow = 0.0;

    const netCashFlow = Math.round(
      (netOperatingCashFlow + netInvestingCashFlow + netFinancingCashFlow) * 100
    ) / 100;

    const openingCashAndBank = Math.round((closingCashAndBank - netCashFlow) * 100) / 100;

    return {
      startDate: sDate,
      endDate: eDate,
      openingCashAndBank,
      operatingActivities: {
        receiptsFromCustomers,
        paymentsToSuppliers,
        operatingExpensesPaid,
        netOperatingCashFlow,
      },
      investingActivities: {
        fixedAssetPurchases,
        netInvestingCashFlow,
      },
      financingActivities: {
        capitalIntroduced,
        drawingsOrDividends,
        netFinancingCashFlow,
      },
      netCashFlow,
      closingCashAndBank,
    };
  }

  public getBillWiseProfit(startDate?: string, endDate?: string): BillWiseProfitItem[] {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';

    const invoices = this.getConn()
      .prepare(`
        SELECT 
          t.txn_id,
          t.txn_ref_number_char as invoice_number,
          t.txn_date as invoice_date,
          COALESCE(n.full_name, 'Cash Customer') as customer_name,
          (t.txn_cash_amount + t.txn_balance_amount - t.txn_tax_amount) as revenueExclTax,
          COALESCE(SUM(l.quantity * COALESCE(i.item_purchase_unit_price, 0.0)), 0.0) as cogs
        FROM kb_transactions t
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        LEFT JOIN kb_lineitems l ON l.lineitem_txn_id = t.txn_id
        LEFT JOIN kb_items i ON l.item_id = i.item_id
        WHERE t.txn_type = 1 AND t.txn_status != 4
          AND t.txn_date >= ? AND t.txn_date <= ?
        GROUP BY t.txn_id
        ORDER BY t.txn_date DESC, t.txn_id DESC
      `)
      .all(sDate, eDate) as any[];

    return invoices.map((inv) => {
      const rev = Math.round(inv.revenueExclTax * 100) / 100;
      const cogs = Math.round(inv.cogs * 100) / 100;
      const grossProfit = Math.round((rev - cogs) * 100) / 100;
      const profitMarginPercent = rev > 0 ? Math.round((grossProfit / rev) * 10000) / 100 : 0.0;

      return {
        txn_id: inv.txn_id,
        invoice_number: inv.invoice_number || `INV-${inv.txn_id}`,
        invoice_date: inv.invoice_date,
        customer_name: inv.customer_name,
        revenueExclTax: rev,
        cogs,
        grossProfit,
        profitMarginPercent,
      };
    });
  }

  // -------------------------------------------------------------
  // 2. INVENTORY & PARTY REPORTS
  // -------------------------------------------------------------

  public getStockSummaryReport(startDate?: string, endDate?: string, categoryId?: number): StockSummaryItem[] {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';

    let sql = `
      SELECT 
        i.item_id,
        i.item_name,
        COALESCE(i.item_hsn_sac_code, '') as item_hsn,
        i.category_id,
        COALESCE(c.category_name, 'Uncategorized') as category_name,
        COALESCE(u.unit_short_name, 'PCS') as unit_name,
        i.item_stock_quantity as closing_qty,
        i.item_purchase_unit_price as purchase_price,
        i.item_min_stock_quantity as min_stock_alert,
        -- Inward quantity during period (Purchases txn_type=2, Sale returns txn_type=21)
        COALESCE(SUM(CASE WHEN t.txn_type IN (2, 21) AND t.txn_date >= ? AND t.txn_date <= ? THEN l.quantity ELSE 0 END), 0.0) as inward_qty,
        -- Outward quantity during period (Sales txn_type=1, Purchase returns txn_type=23)
        COALESCE(SUM(CASE WHEN t.txn_type IN (1, 23) AND t.txn_date >= ? AND t.txn_date <= ? THEN l.quantity ELSE 0 END), 0.0) as outward_qty
      FROM kb_items i
      LEFT JOIN kb_item_categories c ON i.category_id = c.category_id
      LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
      LEFT JOIN kb_lineitems l ON l.item_id = i.item_id
      LEFT JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id AND t.txn_status != 4
      WHERE i.item_is_active = 1
    `;

    const params: any[] = [sDate, eDate, sDate, eDate];

    if (categoryId) {
      sql += ` AND i.category_id = ?`;
      params.push(categoryId);
    }

    sql += ` GROUP BY i.item_id ORDER BY i.item_name ASC`;

    const rows = this.getConn().prepare(sql).all(...params) as any[];

    return rows.map((r) => {
      const closing = Math.round(r.closing_qty * 100) / 100;
      const inward = Math.round(r.inward_qty * 100) / 100;
      const outward = Math.round(r.outward_qty * 100) / 100;
      const opening = Math.round((closing - inward + outward) * 100) / 100;
      const price = Math.round(r.purchase_price * 100) / 100;
      const stock_value = Math.round(closing * price * 100) / 100;

      return {
        item_id: r.item_id,
        item_name: r.item_name,
        item_hsn: r.item_hsn,
        category_id: r.category_id,
        category_name: r.category_name,
        unit_name: r.unit_name,
        opening_qty: opening,
        inward_qty: inward,
        outward_qty: outward,
        closing_qty: closing,
        purchase_price: price,
        stock_value,
        is_low_stock: closing <= r.min_stock_alert,
        min_stock_alert: r.min_stock_alert,
      };
    });
  }

  public getItemStockDetailLedger(itemId: number, startDate?: string, endDate?: string): ItemStockDetailLedger {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';

    const item = this.getConn()
      .prepare(`SELECT item_id, item_name, item_stock_quantity FROM kb_items WHERE item_id = ?`)
      .get(itemId) as any;

    if (!item) {
      throw new Error(`Item ${itemId} not found.`);
    }

    const rows = this.getConn()
      .prepare(`
        SELECT 
          t.txn_date as date,
          t.txn_type,
          t.txn_ref_number_char as voucher_number,
          COALESCE(n.full_name, 'Direct') as party_name,
          CASE WHEN t.txn_type IN (2, 21) THEN l.quantity ELSE 0 END as in_qty,
          CASE WHEN t.txn_type IN (1, 23) THEN l.quantity ELSE 0 END as out_qty
        FROM kb_lineitems l
        JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        WHERE l.item_id = ? AND t.txn_status != 4
          AND t.txn_date >= ? AND t.txn_date <= ?
        ORDER BY t.txn_date ASC, t.txn_id ASC
      `)
      .all(itemId, sDate, eDate) as any[];

    let running = 0.0;
    const movements = rows.map((r) => {
      const in_qty = Math.round(r.in_qty * 100) / 100;
      const out_qty = Math.round(r.out_qty * 100) / 100;
      running = Math.round((running + in_qty - out_qty) * 100) / 100;

      let voucher_type = 'Transaction';
      if (r.txn_type === 1) voucher_type = 'Sale Invoice';
      else if (r.txn_type === 2) voucher_type = 'Purchase Bill';
      else if (r.txn_type === 21) voucher_type = 'Sale Return';
      else if (r.txn_type === 23) voucher_type = 'Purchase Return';

      return {
        date: r.date,
        voucher_type,
        voucher_number: r.voucher_number || '-',
        party_name: r.party_name,
        in_qty,
        out_qty,
        running_qty: running,
      };
    });

    return {
      item_id: item.item_id,
      item_name: item.item_name,
      openingStock: movements.length > 0 ? movements[0].running_qty - movements[0].in_qty + movements[0].out_qty : item.item_stock_quantity,
      closingStock: item.item_stock_quantity,
      movements,
    };
  }

  public getPartyStatement(partyId: number, startDate?: string, endDate?: string): PartyStatement {
    const sDate = startDate || '1970-01-01';
    const eDate = endDate || '2099-12-31';

    const party = this.getConn()
      .prepare(`
        SELECT name_id, full_name, name_gstin_number, phone_number, amount
        FROM kb_names
        WHERE name_id = ?
      `)
      .get(partyId) as any;

    if (!party) {
      throw new Error(`Party ${partyId} not found.`);
    }

    // Opening balance before sDate
    const opRow = this.getConn()
      .prepare(`
        SELECT 
          COALESCE(SUM(
            CASE 
              WHEN txn_type = 1 THEN (txn_cash_amount + txn_balance_amount)
              WHEN txn_type = 4 THEN txn_cash_amount
              WHEN txn_type = 23 THEN (txn_cash_amount + txn_balance_amount)
              WHEN txn_type = 2 THEN -(txn_cash_amount + txn_balance_amount)
              WHEN txn_type = 3 THEN -txn_cash_amount
              WHEN txn_type = 21 THEN -(txn_cash_amount + txn_balance_amount)
              ELSE 0 
            END
          ), 0.0) as op_bal
        FROM kb_transactions
        WHERE txn_name_id = ? AND txn_status != 4 AND SUBSTR(txn_date, 1, 10) < ?
      `)
      .get(partyId, sDate) as any;

    const opening_balance = Math.round((opRow?.op_bal || 0) * 100) / 100;

    const txns = this.getConn()
      .prepare(`
        SELECT 
          txn_id,
          SUBSTR(txn_date, 1, 10) as date,
          txn_type,
          txn_ref_number_char as voucher_number,
          txn_description as description,
          (txn_cash_amount + txn_balance_amount) as total_amount,
          txn_cash_amount as cash_amount
        FROM kb_transactions
        WHERE txn_name_id = ? AND txn_status != 4
          AND SUBSTR(txn_date, 1, 10) >= ? AND SUBSTR(txn_date, 1, 10) <= ?
        ORDER BY txn_date ASC, txn_id ASC
      `)
      .all(partyId, sDate, eDate) as any[];

    let running = opening_balance;
    const transactions = txns.map((t) => {
      let debit = 0.0;
      let credit = 0.0;
      let voucher_type = 'Voucher';

      if (t.txn_type === 1) {
        voucher_type = 'Sale Invoice';
        debit = t.total_amount;
      } else if (t.txn_type === 2) {
        voucher_type = 'Purchase Bill';
        credit = t.total_amount;
      } else if (t.txn_type === 3) {
        voucher_type = 'Payment In';
        credit = t.cash_amount;
      } else if (t.txn_type === 4) {
        voucher_type = 'Payment Out';
        debit = t.cash_amount;
      } else if (t.txn_type === 21) {
        voucher_type = 'Credit Note (Return)';
        credit = t.total_amount;
      } else if (t.txn_type === 23) {
        voucher_type = 'Debit Note (Return)';
        debit = t.total_amount;
      } else if (t.txn_type === 24) {
        voucher_type = 'Sale Order';
      } else if (t.txn_type === 27) {
        voucher_type = 'Estimate / Quotation';
      } else if (t.txn_type === 28) {
        voucher_type = 'Purchase Order';
      } else if (t.txn_type === 30) {
        voucher_type = 'Delivery Challan';
      } else if (t.txn_type === 31) {
        voucher_type = 'Proforma Invoice';
      }

      running = Math.round((running + debit - credit) * 100) / 100;

      return {
        txn_id: t.txn_id,
        txn_type: t.txn_type,
        date: t.date,
        voucher_type,
        voucher_number: t.voucher_number || `TXN-${t.txn_id}`,
        description: t.description || '',
        debit: Math.round(debit * 100) / 100,
        credit: Math.round(credit * 100) / 100,
        running_balance: running,
      };
    });

    return {
      party_id: party.name_id,
      party_name: party.full_name,
      party_gstin: party.name_gstin_number || '',
      party_phone: party.phone_number || '',
      opening_balance,
      closing_balance: running,
      transactions,
    };
  }

  public getPartyAgingReport(type: 'RECEIVABLE' | 'PAYABLE', asOfDate?: string): PartyAgingReport {
    const aDate = asOfDate || new Date().toISOString().split('T')[0];
    const targetTxnType = type === 'RECEIVABLE' ? 1 : 2; // 1=Sale, 2=Purchase

    const unpaidInvoices = this.getConn()
      .prepare(`
        SELECT 
          t.txn_id,
          t.txn_name_id,
          COALESCE(n.full_name, 'Unknown') as party_name,
          COALESCE(n.phone_number, '') as phone,
          t.txn_balance_amount as balance_due,
          COALESCE(t.txn_due_date, t.txn_date) as due_date
        FROM kb_transactions t
        JOIN kb_names n ON t.txn_name_id = n.name_id
        WHERE t.txn_type = ? AND t.txn_status IN (1, 2) AND t.txn_balance_amount > 0
          AND t.txn_date <= ?
        ORDER BY due_date ASC
      `)
      .all(targetTxnType, aDate) as any[];

    const partyMap = new Map<number, any>();
    const aDateTime = new Date(aDate).getTime();

    for (const inv of unpaidInvoices) {
      const pId = inv.txn_name_id;
      if (!partyMap.has(pId)) {
        partyMap.set(pId, {
          party_id: pId,
          party_name: inv.party_name,
          phone: inv.phone,
          current: 0.0,
          bucket_1_30: 0.0,
          bucket_31_60: 0.0,
          bucket_61_90: 0.0,
          bucket_90_plus: 0.0,
          total_due: 0.0,
        });
      }

      const pObj = partyMap.get(pId)!;
      const dueDateTime = new Date(inv.due_date).getTime();
      const diffDays = Math.floor((aDateTime - dueDateTime) / (1000 * 60 * 60 * 24));
      const bal = inv.balance_due;

      pObj.total_due += bal;

      if (diffDays <= 0) {
        pObj.current += bal;
      } else if (diffDays <= 30) {
        pObj.bucket_1_30 += bal;
      } else if (diffDays <= 60) {
        pObj.bucket_31_60 += bal;
      } else if (diffDays <= 90) {
        pObj.bucket_61_90 += bal;
      } else {
        pObj.bucket_90_plus += bal;
      }
    }

    const parties = Array.from(partyMap.values()).map((p) => ({
      ...p,
      current: Math.round(p.current * 100) / 100,
      bucket_1_30: Math.round(p.bucket_1_30 * 100) / 100,
      bucket_31_60: Math.round(p.bucket_31_60 * 100) / 100,
      bucket_61_90: Math.round(p.bucket_61_90 * 100) / 100,
      bucket_90_plus: Math.round(p.bucket_90_plus * 100) / 100,
      total_due: Math.round(p.total_due * 100) / 100,
    }));

    const summary = parties.reduce(
      (acc, p) => {
        acc.current += p.current;
        acc.bucket_1_30 += p.bucket_1_30;
        acc.bucket_31_60 += p.bucket_31_60;
        acc.bucket_61_90 += p.bucket_61_90;
        acc.bucket_90_plus += p.bucket_90_plus;
        acc.total += p.total_due;
        return acc;
      },
      { current: 0, bucket_1_30: 0, bucket_31_60: 0, bucket_61_90: 0, bucket_90_plus: 0, total: 0 }
    );

    return {
      type,
      asOfDate: aDate,
      summary: {
        current: Math.round(summary.current * 100) / 100,
        bucket_1_30: Math.round(summary.bucket_1_30 * 100) / 100,
        bucket_31_60: Math.round(summary.bucket_31_60 * 100) / 100,
        bucket_61_90: Math.round(summary.bucket_61_90 * 100) / 100,
        bucket_90_plus: Math.round(summary.bucket_90_plus * 100) / 100,
        total: Math.round(summary.total * 100) / 100,
      },
      parties,
    };
  }

  // -------------------------------------------------------------
  // 3. EXECUTIVE DASHBOARD METRICS
  // -------------------------------------------------------------

  public getDashboardMetrics(): DashboardMetrics {
    const conn = this.getConn();
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    // 1. Total Sales (As of Now / Active FY)
    const salesRow = conn
      .prepare(`
        SELECT 
          COALESCE(SUM(txn_cash_amount + txn_balance_amount), 0.0) as total_sales,
          COUNT(*) as sales_cnt,
          COALESCE(SUM(txn_tax_amount), 0.0) as sales_tax,
          COALESCE(SUM(CASE WHEN SUBSTR(txn_date, 1, 10) = ? THEN (txn_cash_amount + txn_balance_amount) ELSE 0 END), 0.0) as today_sales,
          COUNT(CASE WHEN SUBSTR(txn_date, 1, 10) = ? THEN 1 END) as today_cnt
        FROM kb_transactions
        WHERE txn_type IN (1, 101) AND txn_status != 4
      `)
      .get(todayStr, todayStr) as any;
    const totalSales = Math.round((salesRow?.total_sales || 0) * 100) / 100;
    const salesInvoicesCount = Number(salesRow?.sales_cnt || 0);
    const todaySales = Math.round((salesRow?.today_sales || 0) * 100) / 100;
    const todayInvoicesCount = Number(salesRow?.today_cnt || 0);

    // 2. Total Purchases (As of Now / Active FY)
    const purchaseRow = conn
      .prepare(`
        SELECT 
          COALESCE(SUM(txn_cash_amount + txn_balance_amount), 0.0) as total_purchases,
          COUNT(*) as purch_cnt,
          COALESCE(SUM(txn_tax_amount), 0.0) as purch_tax
        FROM kb_transactions
        WHERE txn_type = 2 AND txn_status != 4
      `)
      .get() as any;
    const totalPurchases = Math.round((purchaseRow?.total_purchases || 0) * 100) / 100;
    const purchaseBillsCount = Number(purchaseRow?.purch_cnt || 0);

    // 2b. Total Expenses (As of Now / Active FY)
    const expenseRow = conn
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN txn_total_amount > 0 THEN txn_total_amount ELSE (txn_cash_amount + txn_balance_amount) END), 0.0) as total_expenses,
          COUNT(*) as exp_cnt
        FROM kb_transactions
        WHERE txn_type = 7 AND txn_status != 4
      `)
      .get() as any;
    const totalExpenses = Math.round((expenseRow?.total_expenses || 0) * 100) / 100;
    const expensesCount = Number(expenseRow?.exp_cnt || 0);

    // 2c. Returns, GST, Cashflow, Profit & Parties (As of Now / Active FY)
    const returnsRow = conn
      .prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN txn_type = 21 THEN (txn_cash_amount + txn_balance_amount) ELSE 0 END), 0.0) as sale_returns,
          COALESCE(SUM(CASE WHEN txn_type = 21 THEN txn_tax_amount ELSE 0 END), 0.0) as sale_returns_tax,
          COALESCE(SUM(CASE WHEN txn_type = 23 THEN (txn_cash_amount + txn_balance_amount) ELSE 0 END), 0.0) as purchase_returns,
          COALESCE(SUM(CASE WHEN txn_type = 23 THEN txn_tax_amount ELSE 0 END), 0.0) as purchase_returns_tax,
          COALESCE(SUM(CASE WHEN txn_type = 3 THEN (txn_cash_amount + txn_balance_amount) ELSE 0 END), 0.0) as payment_in,
          COALESCE(SUM(CASE WHEN txn_type = 4 THEN (txn_cash_amount + txn_balance_amount) ELSE 0 END), 0.0) as payment_out
        FROM kb_transactions
        WHERE txn_type IN (21, 23, 3, 4) AND txn_status != 4
      `)
      .get() as any;
    const totalSaleReturns = Math.round((returnsRow?.sale_returns || 0) * 100) / 100;
    const totalPurchaseReturns = Math.round((returnsRow?.purchase_returns || 0) * 100) / 100;
    const totalPaymentIn = Math.round((returnsRow?.payment_in || 0) * 100) / 100;
    const totalPaymentOut = Math.round((returnsRow?.payment_out || 0) * 100) / 100;
    const netCashFlow = Math.round((totalPaymentIn - totalPaymentOut) * 100) / 100;

    const outputGstTotal = Math.max(0, Math.round(((salesRow?.sales_tax || 0) - (returnsRow?.sale_returns_tax || 0)) * 100) / 100);
    const inputGstTotal = Math.max(0, Math.round(((purchaseRow?.purch_tax || 0) - (returnsRow?.purchase_returns_tax || 0)) * 100) / 100);
    const netGstPayable = Math.round((outputGstTotal - inputGstTotal) * 100) / 100;

    const cogsRow = conn
      .prepare(`
        SELECT COALESCE(SUM(l.quantity * COALESCE(i.item_purchase_unit_price, 0)), 0.0) as cogs
        FROM kb_lineitems l
        JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
        LEFT JOIN kb_items i ON l.item_id = i.item_id
        WHERE t.txn_type IN (1, 101) AND t.txn_status != 4
      `)
      .get() as any;
    const netRevenue = Math.max(0, totalSales - totalSaleReturns);
    const estimatedNetProfit = Math.round((netRevenue - Number(cogsRow?.cogs || 0) - totalExpenses) * 100) / 100;
    const estimatedMarginPercent = netRevenue > 0 ? Math.round((estimatedNetProfit / netRevenue) * 1000) / 10 : 0;

    // 3. Receivables & Payables + Counts
    const partyBalances = conn
      .prepare(`
        SELECT 
          COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0.0) as receivables,
          COALESCE(SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END), 0.0) as payables,
          COUNT(CASE WHEN amount > 0 THEN 1 END) as party_count_rec,
          COUNT(CASE WHEN amount < 0 THEN 1 END) as party_count_pay,
          COUNT(CASE WHEN name_type IN (1, 3) THEN 1 END) as cust_cnt,
          COUNT(CASE WHEN name_type IN (2, 3) THEN 1 END) as supp_cnt
        FROM kb_names
        WHERE name_is_active = 1
      `)
      .get() as any;
    const receivables = Math.round((partyBalances?.receivables || 0) * 100) / 100;
    const payables = Math.round((partyBalances?.payables || 0) * 100) / 100;
    const partyCountReceivable = Number(partyBalances?.party_count_rec || 0);
    const partyCountPayable = Number(partyBalances?.party_count_pay || 0);
    const activeCustomersCount = Number(partyBalances?.cust_cnt || 0);
    const activeSuppliersCount = Number(partyBalances?.supp_cnt || 0);

    // 4. Cash & Bank
    const bankRows = this.getConn()
      .prepare(`SELECT account_id, account_display_name, current_balance, bank_name FROM kb_bank_accounts`)
      .all() as any[];
    let cashInHand = 0.0;
    let bankBalances = 0.0;
    const bankAccountsList: any[] = [];
    for (const b of bankRows) {
      if (b.account_id === 1) {
        cashInHand += b.current_balance;
      } else {
        bankBalances += b.current_balance;
        bankAccountsList.push({
          account_id: b.account_id,
          account_display_name: b.account_display_name,
          current_balance: Math.round(b.current_balance * 100) / 100,
          bank_name: b.bank_name,
        });
      }
    }
    cashInHand = Math.round(cashInHand * 100) / 100;
    bankBalances = Math.round(bankBalances * 100) / 100;

    // Stock Valuation
    const stockRow = this.getConn()
      .prepare(`
        SELECT COALESCE(SUM(item_stock_quantity * item_purchase_unit_price), 0.0) as stock_val
        FROM kb_items
        WHERE item_is_active = 1
      `)
      .get() as any;
    const stockValue = Math.round((stockRow?.stock_val || 0) * 100) / 100;

    // Open Orders, Estimates, POs, Challans & Pending Cheques
    const openOrdersRow = conn
      .prepare(`
        SELECT COUNT(*) as cnt, COALESCE(SUM(txn_cash_amount + txn_balance_amount), 0.0) as val
        FROM kb_transactions
        WHERE txn_type IN (6, 24) AND txn_status != 4
      `)
      .get() as any;
    const openSaleOrdersCount = Number(openOrdersRow?.cnt || 0);
    const openSaleOrdersValue = Math.round((openOrdersRow?.val || 0) * 100) / 100;

    const openChallansRow = conn
      .prepare(`
        SELECT COUNT(*) as cnt, COALESCE(SUM(txn_cash_amount + txn_balance_amount), 0.0) as val
        FROM kb_transactions
        WHERE txn_type IN (8, 30) AND txn_status != 4
      `)
      .get() as any;
    const openChallansCount = Number(openChallansRow?.cnt || 0);
    const openChallansValue = Math.round((openChallansRow?.val || 0) * 100) / 100;

    const openEstimatesRow = conn
      .prepare(`
        SELECT COUNT(*) as cnt, COALESCE(SUM(txn_cash_amount + txn_balance_amount), 0.0) as val
        FROM kb_transactions
        WHERE txn_type = 27 AND txn_status != 4
      `)
      .get() as any;
    const openEstimatesCount = Number(openEstimatesRow?.cnt || 0);
    const openEstimatesValue = Math.round((openEstimatesRow?.val || 0) * 100) / 100;

    const openPORow = conn
      .prepare(`
        SELECT COUNT(*) as cnt, COALESCE(SUM(txn_cash_amount + txn_balance_amount), 0.0) as val
        FROM kb_transactions
        WHERE txn_type = 28 AND txn_status != 4
      `)
      .get() as any;
    const openPurchaseOrdersCount = Number(openPORow?.cnt || 0);
    const openPurchaseOrdersValue = Math.round((openPORow?.val || 0) * 100) / 100;

    const chequesRow = conn
      .prepare(`
        SELECT COUNT(*) as cnt, COALESCE(SUM(amount), 0.0) as val
        FROM kb_cheque_register
        WHERE status IN (1, 2)
      `)
      .get() as any;
    const pendingChequesCount = Number(chequesRow?.cnt || 0);
    const pendingChequesValue = Math.round((chequesRow?.val || 0) * 100) / 100;

    // 5. Monthly Trend (last 6 months)
    const trendRows = this.getConn()
      .prepare(`
        SELECT 
          SUBSTR(txn_date, 1, 7) as month,
          COALESCE(SUM(CASE WHEN txn_type = 1 THEN (txn_cash_amount + txn_balance_amount) ELSE 0 END), 0.0) as sales,
          COALESCE(SUM(CASE WHEN txn_type = 2 THEN (txn_cash_amount + txn_balance_amount) ELSE 0 END), 0.0) as purchases
        FROM kb_transactions
        WHERE txn_type IN (1, 2) AND txn_status != 4
        GROUP BY SUBSTR(txn_date, 1, 7)
        ORDER BY month DESC
        LIMIT 6
      `)
      .all() as any[];
    const monthlyTrend = trendRows.reverse().map((r) => ({
      month: r.month,
      sales: Math.round(r.sales * 100) / 100,
      purchases: Math.round(r.purchases * 100) / 100,
    }));

    let salesGrowthPercentage = 0;
    if (monthlyTrend.length >= 2) {
      const currentMonthSales = monthlyTrend[monthlyTrend.length - 1].sales;
      const prevMonthSales = monthlyTrend[monthlyTrend.length - 2].sales;
      if (prevMonthSales > 0) {
        salesGrowthPercentage = Math.round(((currentMonthSales - prevMonthSales) / prevMonthSales) * 100);
      } else if (currentMonthSales > 0) {
        salesGrowthPercentage = 100;
      }
    }

    // 6. Low stock items
    const lowStockRows = this.getConn()
      .prepare(`
        SELECT 
          i.item_id,
          i.item_name,
          i.item_stock_quantity as stock,
          i.item_min_stock_quantity as min_stock_alert,
          COALESCE(u.unit_short_name, 'PCS') as unit_name
        FROM kb_items i
        LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
        WHERE i.item_is_active = 1 AND i.item_stock_quantity <= i.item_min_stock_quantity
        ORDER BY i.item_stock_quantity ASC
        LIMIT 5
      `)
      .all() as any[];
    const lowStockItems = lowStockRows.map((r) => ({
      item_id: r.item_id,
      item_name: r.item_name,
      stock: r.stock,
      min_stock_alert: r.min_stock_alert,
      unit_name: r.unit_name,
    }));

    // 7. Recent Transactions (overall top 40 + recent expenses so Expenses category never starves)
    const generalRecentTxns = conn
      .prepare(`
        SELECT 
          t.txn_id,
          t.txn_date,
          t.txn_type,
          t.txn_ref_number_char as ref_number,
          CASE
            WHEN t.txn_type = 7 THEN COALESCE(ec.category_name, 'General Expense')
            ELSE COALESCE(n.full_name, 'Cash / Direct')
          END as party_name,
          CASE
            WHEN t.txn_type = 7 AND t.txn_total_amount > 0 THEN t.txn_total_amount
            ELSE (t.txn_cash_amount + t.txn_balance_amount)
          END as amount,
          t.txn_status as status
        FROM kb_transactions t
        LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
        LEFT JOIN kb_expense_categories ec ON t.expense_category_id = ec.category_id
        WHERE t.txn_status != 4
        ORDER BY t.txn_date DESC, t.txn_id DESC
        LIMIT 40
      `)
      .all() as any[];

    const recentExpenseTxns = conn
      .prepare(`
        SELECT 
          t.txn_id,
          t.txn_date,
          t.txn_type,
          t.txn_ref_number_char as ref_number,
          COALESCE(ec.category_name, 'General Expense') as party_name,
          CASE
            WHEN t.txn_total_amount > 0 THEN t.txn_total_amount
            ELSE (t.txn_cash_amount + t.txn_balance_amount)
          END as amount,
          t.txn_status as status
        FROM kb_transactions t
        LEFT JOIN kb_expense_categories ec ON t.expense_category_id = ec.category_id
        WHERE t.txn_type = 7 AND t.txn_status != 4
        ORDER BY t.txn_date DESC, t.txn_id DESC
        LIMIT 15
      `)
      .all() as any[];

    const seenTxnIds = new Set<number>();
    const recentTxns: any[] = [];
    for (const row of [...generalRecentTxns, ...recentExpenseTxns]) {
      if (!seenTxnIds.has(row.txn_id)) {
        seenTxnIds.add(row.txn_id);
        recentTxns.push(row);
      }
    }
    recentTxns.sort((a, b) => {
      const dateCmp = String(b.txn_date || '').localeCompare(String(a.txn_date || ''));
      if (dateCmp !== 0) return dateCmp;
      return Number(b.txn_id || 0) - Number(a.txn_id || 0);
    });

    const recentTransactions = recentTxns.map((t) => {
      let voucher_name = 'Voucher';
      if (t.txn_type === 1) voucher_name = 'Sale Invoice';
      else if (t.txn_type === 101) voucher_name = 'POS Sale';
      else if (t.txn_type === 2) voucher_name = 'Purchase Bill';
      else if (t.txn_type === 3) voucher_name = 'Payment In';
      else if (t.txn_type === 4) voucher_name = 'Payment Out';
      else if (t.txn_type === 7) voucher_name = 'Expense';
      else if (t.txn_type === 21) voucher_name = 'Credit Note';
      else if (t.txn_type === 23) voucher_name = 'Debit Note';
      else if (t.txn_type === 24) voucher_name = 'Sale Order';
      else if (t.txn_type === 25) voucher_name = 'Contra Transfer';
      else if (t.txn_type === 27) voucher_name = 'Estimate';
      else if (t.txn_type === 28) voucher_name = 'Purchase Order';
      else if (t.txn_type === 30) voucher_name = 'Delivery Challan';
      else if (t.txn_type === 83) voucher_name = 'Proforma Invoice';

      return {
        txn_id: t.txn_id,
        txn_date: t.txn_date,
        txn_type: t.txn_type,
        voucher_name,
        ref_number: t.ref_number || `TXN-${t.txn_id}`,
        party_name: t.party_name,
        amount: Math.round(t.amount * 100) / 100,
        status: t.status,
      };
    });

    return {
      totalSales,
      salesInvoicesCount,
      totalPurchases,
      purchaseBillsCount,
      totalExpenses,
      expensesCount,
      totalSaleReturns,
      totalPurchaseReturns,
      receivables,
      payables,
      partyCountReceivable,
      partyCountPayable,
      cashInHand,
      bankBalances,
      stockValue,
      openSaleOrdersCount,
      openSaleOrdersValue,
      openChallansCount,
      openChallansValue,
      openEstimatesCount,
      openEstimatesValue,
      openPurchaseOrdersCount,
      openPurchaseOrdersValue,
      outputGstTotal,
      inputGstTotal,
      netGstPayable,
      totalPaymentIn,
      totalPaymentOut,
      netCashFlow,
      estimatedNetProfit,
      estimatedMarginPercent,
      todaySales,
      todayInvoicesCount,
      pendingChequesCount,
      pendingChequesValue,
      activeCustomersCount,
      activeSuppliersCount,
      salesGrowthPercentage,
      bankAccountsList,
      monthlyTrend,
      lowStockItems,
      recentTransactions,
    };
  }

  // -------------------------------------------------------------
  // 5. REAL-TIME SQLITE SALES GRAPH AGGREGATOR ENGINE
  // -------------------------------------------------------------

  public getSalesGraphData(period: SalesGraphPeriod = 'this_month'): SalesGraphResponse {
    const conn = this.getConn();
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-indexed: 0=Jan, 10=Nov, 11=Dec
    const currentDate = now.getDate();

    let startDate = '';
    let endDate = '';
    let prevStartDate = '';
    let prevEndDate = '';
    let comparisonBase = '';
    let periodLabel = '';
    let isDaily = false;
    const buckets: { key: string; label: string; revenue: number; invoiceCount: number }[] = [];

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const formatISODate = (d: Date): string => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    switch (period) {
      case 'today': {
        periodLabel = 'Today';
        comparisonBase = 'than yesterday';
        isDaily = true;
        startDate = formatISODate(now);
        endDate = startDate;
        const yesterday = new Date(currentYear, currentMonth, currentDate - 1);
        prevStartDate = formatISODate(yesterday);
        prevEndDate = prevStartDate;
        buckets.push({
          key: startDate,
          label: `${currentDate} ${monthNames[currentMonth]}`,
          revenue: 0,
          invoiceCount: 0,
        });
        break;
      }

      case 'this_week': {
        periodLabel = 'This Week';
        comparisonBase = 'than last week';
        isDaily = true;
        // Monday to Sunday of current week
        const dayOfWeek = now.getDay();
        const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        const monday = new Date(currentYear, currentMonth, currentDate + diffToMon);
        const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

        startDate = formatISODate(monday);
        const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
        endDate = formatISODate(sunday);

        const prevMonday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7);
        const prevSunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 1);
        prevStartDate = formatISODate(prevMonday);
        prevEndDate = formatISODate(prevSunday);

        for (let i = 0; i < 7; i++) {
          const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
          const key = formatISODate(d);
          buckets.push({ key, label: dayNames[i], revenue: 0, invoiceCount: 0 });
        }
        break;
      }

      case 'this_month': {
        periodLabel = 'This Month';
        comparisonBase = 'than last month';
        isDaily = true;
        const firstDay = new Date(currentYear, currentMonth, 1);
        const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
        const lastDay = new Date(currentYear, currentMonth, daysInMonth);

        startDate = formatISODate(firstDay);
        endDate = formatISODate(lastDay);

        const prevFirstDay = new Date(currentYear, currentMonth - 1, 1);
        const prevDaysInMonth = new Date(currentYear, currentMonth, 0).getDate();
        const prevLastDay = new Date(currentYear, currentMonth - 1, prevDaysInMonth);
        prevStartDate = formatISODate(prevFirstDay);
        prevEndDate = formatISODate(prevLastDay);

        const shortMonth = monthNames[currentMonth];
        for (let day = 1; day <= daysInMonth; day++) {
          const d = new Date(currentYear, currentMonth, day);
          const key = formatISODate(d);
          buckets.push({ key, label: `${day} ${shortMonth}`, revenue: 0, invoiceCount: 0 });
        }
        break;
      }

      case 'last_month': {
        periodLabel = 'Last Month';
        comparisonBase = 'than last month';
        isDaily = true;
        const firstDay = new Date(currentYear, currentMonth - 1, 1);
        const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();
        const lastDay = new Date(currentYear, currentMonth - 1, daysInPrevMonth);

        startDate = formatISODate(firstDay);
        endDate = formatISODate(lastDay);

        const twoMonthsAgoFirstDay = new Date(currentYear, currentMonth - 2, 1);
        const twoMonthsAgoDays = new Date(currentYear, currentMonth - 1, 0).getDate();
        const twoMonthsAgoLastDay = new Date(currentYear, currentMonth - 2, twoMonthsAgoDays);
        prevStartDate = formatISODate(twoMonthsAgoFirstDay);
        prevEndDate = formatISODate(twoMonthsAgoLastDay);

        const prevMonthIdx = firstDay.getMonth();
        const shortMonth = monthNames[prevMonthIdx];
        for (let day = 1; day <= daysInPrevMonth; day++) {
          const d = new Date(firstDay.getFullYear(), prevMonthIdx, day);
          const key = formatISODate(d);
          buckets.push({ key, label: `${day} ${shortMonth}`, revenue: 0, invoiceCount: 0 });
        }
        break;
      }

      case 'this_quarter': {
        periodLabel = 'This Quarter';
        comparisonBase = 'than last quarter';
        isDaily = false;
        const qIndex = Math.floor(currentMonth / 3); // 0=Q1, 1=Q2, 2=Q3, 3=Q4
        const qStartMonth = qIndex * 3;
        const qEndMonth = qStartMonth + 2;

        const firstDay = new Date(currentYear, qStartMonth, 1);
        const lastDay = new Date(currentYear, qEndMonth + 1, 0);
        startDate = formatISODate(firstDay);
        endDate = formatISODate(lastDay);

        const prevQFirstDay = new Date(currentYear, qStartMonth - 3, 1);
        const prevQLastDay = new Date(currentYear, qStartMonth, 0);
        prevStartDate = formatISODate(prevQFirstDay);
        prevEndDate = formatISODate(prevQLastDay);

        for (let m = qStartMonth; m <= qEndMonth; m++) {
          const d = new Date(currentYear, m, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          buckets.push({ key, label: monthNames[d.getMonth()], revenue: 0, invoiceCount: 0 });
        }
        break;
      }

      case 'half_year': {
        periodLabel = 'Half Year';
        comparisonBase = 'than last half year';
        isDaily = false;
        // Last 6 months up to current month (e.g. Jun, Jul, Aug, Sep, Oct, Nov)
        const firstDay = new Date(currentYear, currentMonth - 5, 1);
        const lastDay = new Date(currentYear, currentMonth + 1, 0);
        startDate = formatISODate(firstDay);
        endDate = formatISODate(lastDay);

        const prevFirstDay = new Date(currentYear, currentMonth - 11, 1);
        const prevLastDay = new Date(currentYear, currentMonth - 5, 0);
        prevStartDate = formatISODate(prevFirstDay);
        prevEndDate = formatISODate(prevLastDay);

        for (let offset = -5; offset <= 0; offset++) {
          const d = new Date(currentYear, currentMonth + offset, 1);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          buckets.push({ key, label: monthNames[d.getMonth()], revenue: 0, invoiceCount: 0 });
        }
        break;
      }

      case 'this_year':
      default: {
        periodLabel = 'This Year';
        comparisonBase = 'than last year';
        isDaily = false;
        startDate = `${currentYear}-01-01`;
        endDate = `${currentYear}-12-31`;

        prevStartDate = `${currentYear - 1}-01-01`;
        prevEndDate = `${currentYear - 1}-12-31`;

        for (let m = 0; m < 12; m++) {
          const key = `${currentYear}-${String(m + 1).padStart(2, '0')}`;
          buckets.push({ key, label: monthNames[m], revenue: 0, invoiceCount: 0 });
        }
        break;
      }
    }

    // Query current period transactions (excluding cancelled txn_status = 4)
    const rows = conn.prepare(`
      SELECT 
        SUBSTR(t.txn_date, 1, 10) as date_key,
        SUBSTR(t.txn_date, 1, 7) as month_key,
        t.txn_type,
        (t.txn_cash_amount + t.txn_balance_amount) as amount,
        COALESCE(n.full_name, 'Cash Customer') as customer_name,
        t.txn_payment_type_id,
        COALESCE(p.payment_type_name, CASE 
          WHEN t.txn_payment_type_id = 1 THEN 'Cash'
          WHEN t.txn_payment_type_id = 2 THEN 'Bank Account'
          WHEN t.txn_payment_type_id = 3 THEN 'Cheque'
          WHEN t.txn_payment_type_id = 4 THEN 'UPI'
          ELSE 'Credit / Other'
        END) as payment_name
      FROM kb_transactions t
      LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
      LEFT JOIN kb_paymentTypes p ON t.txn_payment_type_id = p.payment_type_id
      WHERE t.txn_type IN (1, 21) AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
      ORDER BY t.txn_date ASC
    `).all(startDate, endDate) as any[];

    // Index buckets for instant lookup
    const bucketMap = new Map<string, { key: string; label: string; revenue: number; invoiceCount: number }>();
    buckets.forEach((b) => bucketMap.set(b.key, b));

    const partyMap = new Map<string, number>();
    const paymentMap = new Map<string, number>();

    for (const r of rows) {
      const key = isDaily ? r.date_key : r.month_key;
      const bucket = bucketMap.get(key);
      const netAmount = r.txn_type === 1 ? r.amount : -r.amount;

      if (bucket) {
        bucket.revenue = Math.max(0, Math.round((bucket.revenue + netAmount) * 100) / 100);
        if (r.txn_type === 1) {
          bucket.invoiceCount += 1;
        }
      }

      if (r.txn_type === 1 && r.amount > 0) {
        // Party breakdown
        const party = r.customer_name || 'Cash Customer';
        partyMap.set(party, (partyMap.get(party) || 0) + r.amount);

        // Payment breakdown
        const payment = r.payment_name || 'Cash';
        paymentMap.set(payment, (paymentMap.get(payment) || 0) + r.amount);
      }
    }

    const totalRevenue = Math.max(0, Math.round(buckets.reduce((acc, b) => acc + b.revenue, 0) * 100) / 100);

    // Query previous period total revenue
    const prevRow = conn.prepare(`
      SELECT 
        COALESCE(SUM(CASE WHEN t.txn_type = 1 THEN (t.txn_cash_amount + t.txn_balance_amount) WHEN t.txn_type = 21 THEN -(t.txn_cash_amount + t.txn_balance_amount) ELSE 0 END), 0.0) as prev_revenue
      FROM kb_transactions t
      WHERE t.txn_type IN (1, 21) AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
    `).get(prevStartDate, prevEndDate) as any;

    const previousPeriodRevenue = Math.max(0, Math.round((prevRow?.prev_revenue || 0) * 100) / 100);

    let growthPercent = 0;
    if (previousPeriodRevenue > 0) {
      growthPercent = Math.round(((totalRevenue - previousPeriodRevenue) / previousPeriodRevenue) * 100);
    } else if (totalRevenue > 0) {
      growthPercent = 100;
    }

    const absGrowth = Math.abs(growthPercent);
    const comparisonText =
      growthPercent >= 0
        ? `${absGrowth}% more ${comparisonBase}`
        : `${absGrowth}% less ${comparisonBase}`;

    // Format breakdownByParty (Top 5 + Others)
    const sortedParties = Array.from(partyMap.entries())
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);

    let breakdownByParty: { name: string; value: number }[] = [];
    if (sortedParties.length <= 5) {
      breakdownByParty = sortedParties;
    } else {
      const top4 = sortedParties.slice(0, 4);
      const othersVal = sortedParties.slice(4).reduce((sum, p) => sum + p.value, 0);
      breakdownByParty = [...top4, { name: 'Others', value: Math.round(othersVal * 100) / 100 }];
    }

    // Format breakdownByPayment
    const breakdownByPayment = Array.from(paymentMap.entries())
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);

    return {
      period,
      periodLabel,
      totalRevenue,
      previousPeriodRevenue,
      growthPercent,
      comparisonText,
      buckets,
      breakdownByParty,
      breakdownByPayment,
    };
  }

  // -------------------------------------------------------------
  // 5. DEEP BUSINESS ANALYTICS & EXECUTIVE INTELLIGENCE
  // -------------------------------------------------------------

  public getDeepBusinessAnalytics(startDate?: string, endDate?: string, mode: 'sales' | 'purchase' = 'sales'): DeepBusinessAnalytics {
    const conn = this.getConn();
    const isPurchase = mode === 'purchase';
    const primaryType = isPurchase ? 2 : 1;
    const returnType = isPurchase ? 23 : 21;

    const pad = (n: number) => String(n).padStart(2, '0');
    const formatLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parseYMDParts = (ymd: string) => {
      const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return { y: new Date().getFullYear(), m: new Date().getMonth(), d: new Date().getDate() };
      return { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) };
    };

    const now = new Date();
    const today = formatLocal(now);
    const sDate = startDate || formatLocal(new Date(now.getFullYear(), now.getMonth(), 1));
    const eDate = endDate || today;

    // Current Year boundaries (Calendar Year / FY)
    const currentYear = now.getFullYear();
    const yearStart = `${currentYear}-01-01`;
    const yearEnd = `${currentYear}-12-31`;

    // 1. Annual KPIs
    const annualRow = conn.prepare(`
      SELECT 
        COALESCE(SUM(CASE WHEN t.txn_type = ? THEN (t.txn_cash_amount + t.txn_balance_amount) WHEN t.txn_type = ? THEN -(t.txn_cash_amount + t.txn_balance_amount) ELSE 0 END), 0.0) as primary_this_year,
        COALESCE(SUM(CASE WHEN t.txn_type = ? THEN t.txn_tax_amount ELSE 0 END), 0.0) as tax_this_year,
        COALESCE(SUM(CASE WHEN t.txn_type = ? THEN t.txn_cash_amount ELSE 0 END), 0.0) as cash_this_year,
        COUNT(CASE WHEN t.txn_type = ? THEN 1 END) as total_invoices
      FROM kb_transactions t
      WHERE t.txn_type IN (?, ?) AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
    `).get(primaryType, returnType, primaryType, primaryType, primaryType, primaryType, returnType, yearStart, yearEnd) as any;

    const salesThisYear = Math.max(0, Math.round((annualRow?.primary_this_year || 0) * 100) / 100);
    const totalInvoices = annualRow?.total_invoices || 0;
    const averageOrderValueAnnual = totalInvoices > 0 ? Math.round(salesThisYear / totalInvoices) : 0;

    let costThisYear = 0;
    let profitsThisYear = 0;
    let marginPercentThisYear = 0;

    if (isPurchase) {
      // For purchases: costThisYear = Input GST / Tax; profitsThisYear = Amount Paid to Suppliers
      costThisYear = Math.max(0, Math.round((annualRow?.tax_this_year || 0) * 100) / 100);
      profitsThisYear = Math.max(0, Math.round((annualRow?.cash_this_year || 0) * 100) / 100);
      marginPercentThisYear = salesThisYear > 0 ? Math.round((profitsThisYear / salesThisYear) * 10000) / 100 : 0;
    } else {
      const annualCostRow = conn.prepare(`
        SELECT 
          COALESCE(SUM(l.quantity * COALESCE(i.item_purchase_unit_price, 0)), 0.0) as cost_this_year
        FROM kb_lineitems l
        JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
        LEFT JOIN kb_items i ON l.item_id = i.item_id
        WHERE t.txn_type = 1 AND t.txn_status != 4
          AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
      `).get(yearStart, yearEnd) as any;

      costThisYear = Math.max(0, Math.round((annualCostRow?.cost_this_year || 0) * 100) / 100);
      profitsThisYear = Math.round((salesThisYear - costThisYear) * 100) / 100;
      marginPercentThisYear = salesThisYear > 0 ? Math.round((profitsThisYear / salesThisYear) * 10000) / 100 : 0;
    }

    // 2. Selected Period KPIs
    const periodRow = conn.prepare(`
      SELECT 
        COALESCE(SUM(CASE WHEN t.txn_type = ? THEN (t.txn_cash_amount + t.txn_balance_amount) WHEN t.txn_type = ? THEN -(t.txn_cash_amount + t.txn_balance_amount) ELSE 0 END), 0.0) as period_primary,
        COALESCE(SUM(CASE WHEN t.txn_type = ? THEN t.txn_tax_amount ELSE 0 END), 0.0) as period_tax,
        COALESCE(SUM(CASE WHEN t.txn_type = ? THEN t.txn_cash_amount ELSE 0 END), 0.0) as period_cash,
        COUNT(CASE WHEN t.txn_type = ? THEN 1 END) as period_invoices
      FROM kb_transactions t
      WHERE t.txn_type IN (?, ?) AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
    `).get(primaryType, returnType, primaryType, primaryType, primaryType, primaryType, returnType, sDate, eDate) as any;

    const periodSales = Math.max(0, Math.round((periodRow?.period_primary || 0) * 100) / 100);
    const periodInvoiceCount = periodRow?.period_invoices || 0;
    const periodAOV = periodInvoiceCount > 0 ? Math.round(periodSales / periodInvoiceCount) : 0;

    let periodCost = 0;
    let periodProfits = 0;
    let periodMargin = 0;

    if (isPurchase) {
      periodCost = Math.max(0, Math.round((periodRow?.period_tax || 0) * 100) / 100);
      periodProfits = Math.max(0, Math.round((periodRow?.period_cash || 0) * 100) / 100);
      periodMargin = periodSales > 0 ? Math.round((periodProfits / periodSales) * 10000) / 100 : 0;
    } else {
      const periodCostRow = conn.prepare(`
        SELECT 
          COALESCE(SUM(l.quantity * COALESCE(i.item_purchase_unit_price, 0)), 0.0) as period_cost
        FROM kb_lineitems l
        JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
        LEFT JOIN kb_items i ON l.item_id = i.item_id
        WHERE t.txn_type = 1 AND t.txn_status != 4
          AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
      `).get(sDate, eDate) as any;

      periodCost = Math.max(0, Math.round((periodCostRow?.period_cost || 0) * 100) / 100);
      periodProfits = Math.round((periodSales - periodCost) * 100) / 100;
      periodMargin = periodSales > 0 ? Math.round((periodProfits / periodSales) * 10000) / 100 : 0;
    }

    // Previous period for comparison (local dates, no UTC shift)
    const sParts = parseYMDParts(sDate);
    const eParts = parseYMDParts(eDate);
    const sUtcMs = Date.UTC(sParts.y, sParts.m, sParts.d);
    const eUtcMs = Date.UTC(eParts.y, eParts.m, eParts.d);
    const diffDays = Math.max(1, Math.round((eUtcMs - sUtcMs) / (1000 * 60 * 60 * 24)) + 1);
    const prevStartDate = new Date(sUtcMs - diffDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const prevEndDate = new Date(sUtcMs - 1 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const prevRow = conn.prepare(`
      SELECT 
        COALESCE(SUM(CASE WHEN t.txn_type = ? THEN (t.txn_cash_amount + t.txn_balance_amount) WHEN t.txn_type = ? THEN -(t.txn_cash_amount + t.txn_balance_amount) ELSE 0 END), 0.0) as prev_val
      FROM kb_transactions t
      WHERE t.txn_type IN (?, ?) AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
    `).get(primaryType, returnType, primaryType, returnType, prevStartDate, prevEndDate) as any;

    const prevSales = Math.max(0, Math.round((prevRow?.prev_val || 0) * 100) / 100);
    let growthPercent = 0;
    if (prevSales > 0) {
      growthPercent = Math.round(((periodSales - prevSales) / prevSales) * 100);
    } else if (periodSales > 0) {
      growthPercent = 100;
    }
    const comparisonText = `${Math.abs(growthPercent)}% ${growthPercent >= 0 ? 'more' : 'less'} than previous period`;

    // 3. Trend Buckets
    const isDaily = diffDays <= 45;
    const trendBuckets: { key: string; label: string; sales: number; cost: number; profit: number; invoiceCount: number }[] = [];
    const trendMap = new Map<string, { key: string; label: string; sales: number; cost: number; profit: number; invoiceCount: number }>();

    if (isDaily) {
      let curMs = sUtcMs;
      while (curMs <= eUtcMs) {
        const d = new Date(curMs);
        const k = d.toISOString().slice(0, 10);
        const dayNum = d.getUTCDate();
        const monthShort = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
        const entry = { key: k, label: `${dayNum} ${monthShort}`, sales: 0, cost: 0, profit: 0, invoiceCount: 0 };
        trendBuckets.push(entry);
        trendMap.set(k, entry);
        curMs += 24 * 60 * 60 * 1000;
      }
    } else {
      let curY = sParts.y;
      let curM = sParts.m;
      const endYM = eParts.y * 12 + eParts.m;
      while (curY * 12 + curM <= endYM) {
        const mStr = String(curM + 1).padStart(2, '0');
        const k = `${curY}-${mStr}`;
        const label = new Date(Date.UTC(curY, curM, 1)).toLocaleString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
        const entry = { key: k, label, sales: 0, cost: 0, profit: 0, invoiceCount: 0 };
        trendBuckets.push(entry);
        trendMap.set(k, entry);
        curM += 1;
        if (curM > 11) {
          curM = 0;
          curY += 1;
        }
      }
    }

    // Populate trend buckets from transactions
    const txnRows = conn.prepare(`
      SELECT 
        SUBSTR(t.txn_date, 1, 10) as date_key,
        SUBSTR(t.txn_date, 1, 7) as month_key,
        t.txn_type,
        (t.txn_cash_amount + t.txn_balance_amount) as amount,
        t.txn_tax_amount as tax_amt,
        t.txn_cash_amount as cash_amt
      FROM kb_transactions t
      WHERE t.txn_type IN (?, ?) AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
    `).all(primaryType, returnType, sDate, eDate) as any[];

    for (const r of txnRows) {
      const k = isDaily ? r.date_key : r.month_key;
      const b = trendMap.get(k);
      if (b) {
        const netAmt = r.txn_type === primaryType ? r.amount : -r.amount;
        b.sales = Math.max(0, Math.round((b.sales + netAmt) * 100) / 100);
        if (r.txn_type === primaryType) {
          b.invoiceCount += 1;
          if (isPurchase) {
            b.cost = Math.round((b.cost + (r.tax_amt || 0)) * 100) / 100;
            b.profit = Math.round((b.profit + (r.cash_amt || 0)) * 100) / 100;
          }
        }
      }
    }

    if (!isPurchase) {
      // Populate COGS in trend buckets from lineitems
      const costLineRows = conn.prepare(`
        SELECT 
          SUBSTR(t.txn_date, 1, 10) as date_key,
          SUBSTR(t.txn_date, 1, 7) as month_key,
          COALESCE(SUM(l.quantity * COALESCE(i.item_purchase_unit_price, 0)), 0.0) as cost_amt
        FROM kb_lineitems l
        JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
        LEFT JOIN kb_items i ON l.item_id = i.item_id
        WHERE t.txn_type = 1 AND t.txn_status != 4
          AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
        GROUP BY ${isDaily ? "SUBSTR(t.txn_date, 1, 10)" : "SUBSTR(t.txn_date, 1, 7)"}
      `).all(sDate, eDate) as any[];

      for (const r of costLineRows) {
        const k = isDaily ? r.date_key : r.month_key;
        const b = trendMap.get(k);
        if (b) {
          b.cost = Math.round(r.cost_amt * 100) / 100;
          b.profit = Math.round((b.sales - b.cost) * 100) / 100;
        }
      }
    }

    // 4. Breakdown by Product (Donut/Pie)
    const productRows = conn.prepare(`
      SELECT 
        COALESCE(i.item_name, l.item_name, 'Unknown') as item_name,
        COALESCE(c.category_name, 'General') as category_name,
        COALESCE(SUM(l.total_amount), 0.0) as revenue
      FROM kb_lineitems l
      JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
      LEFT JOIN kb_items i ON l.item_id = i.item_id
      LEFT JOIN kb_item_categories c ON i.category_id = c.category_id
      WHERE t.txn_type = ? AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
      GROUP BY 1, 2
      ORDER BY revenue DESC
    `).all(primaryType, sDate, eDate) as any[];

    const totalProductRev = productRows.reduce((sum, p) => sum + (p.revenue || 0), 0);
    let salesByProduct: { name: string; category: string; value: number; percentage: number }[] = [];
    if (productRows.length <= 5) {
      salesByProduct = productRows.map(p => ({
        name: p.item_name,
        category: p.category_name,
        value: Math.round(p.revenue * 100) / 100,
        percentage: totalProductRev > 0 ? Math.round((p.revenue / totalProductRev) * 1000) / 10 : 0
      }));
    } else {
      const top4 = productRows.slice(0, 4).map(p => ({
        name: p.item_name,
        category: p.category_name,
        value: Math.round(p.revenue * 100) / 100,
        percentage: totalProductRev > 0 ? Math.round((p.revenue / totalProductRev) * 1000) / 10 : 0
      }));
      const othersVal = productRows.slice(4).reduce((sum, p) => sum + p.revenue, 0);
      salesByProduct = [
        ...top4,
        {
          name: 'Others',
          category: 'Various',
          value: Math.round(othersVal * 100) / 100,
          percentage: totalProductRev > 0 ? Math.round((othersVal / totalProductRev) * 1000) / 10 : 0
        }
      ];
    }

    // 5. Top Performing / Top Purchased Items
    const topItemRows = conn.prepare(`
      SELECT 
        l.item_id as itemId,
        COALESCE(i.item_name, l.item_name, 'Item') as itemName,
        COALESCE(c.category_name, 'General') as categoryName,
        COALESCE(SUM(l.quantity), 0) as qtySold,
        COALESCE(SUM(l.total_amount), 0.0) as revenue,
        ${isPurchase
          ? 'COALESCE(SUM(l.lineitem_tax_amount), 0.0) as profit'
          : 'COALESCE(SUM(l.total_amount - (l.quantity * COALESCE(i.item_purchase_unit_price, 0))), 0.0) as profit'
        }
      FROM kb_lineitems l
      JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
      LEFT JOIN kb_items i ON l.item_id = i.item_id
      LEFT JOIN kb_item_categories c ON i.category_id = c.category_id
      WHERE t.txn_type = ? AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
      GROUP BY 1, 2, 3
      ORDER BY revenue DESC
      LIMIT 10
    `).all(primaryType, sDate, eDate) as any[];

    const topPerformingItems = topItemRows.map(r => ({
      itemId: r.itemId || 0,
      itemName: r.itemName,
      categoryName: r.categoryName,
      qtySold: r.qtySold,
      revenue: Math.round(r.revenue * 100) / 100,
      profit: Math.round(r.profit * 100) / 100
    }));

    // 6. Most Profitable Items (Sales) / Highest Spend & Tax Items (Purchase)
    const profitItemRows = conn.prepare(`
      SELECT 
        l.item_id as itemId,
        COALESCE(i.item_name, l.item_name, 'Item') as itemName,
        COALESCE(SUM(l.total_amount), 0.0) as revenue,
        ${isPurchase
          ? 'COALESCE(SUM(l.total_amount - COALESCE(l.lineitem_tax_amount, 0)), 0.0) as cost, COALESCE(SUM(l.lineitem_tax_amount), 0.0) as profit'
          : 'COALESCE(SUM(l.quantity * COALESCE(i.item_purchase_unit_price, 0)), 0.0) as cost, COALESCE(SUM(l.total_amount - (l.quantity * COALESCE(i.item_purchase_unit_price, 0))), 0.0) as profit'
        }
      FROM kb_lineitems l
      JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
      LEFT JOIN kb_items i ON l.item_id = i.item_id
      WHERE t.txn_type = ? AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
      GROUP BY 1, 2
      HAVING revenue > 0
      ORDER BY ${isPurchase ? 'revenue DESC' : 'profit DESC'}
      LIMIT 10
    `).all(primaryType, sDate, eDate) as any[];

    const mostProfitableItems = profitItemRows.map(r => ({
      itemId: r.itemId || 0,
      itemName: r.itemName,
      revenue: Math.round(r.revenue * 100) / 100,
      cost: Math.round(r.cost * 100) / 100,
      profit: Math.round(r.profit * 100) / 100,
      marginPercent: r.revenue > 0 ? Math.round((r.profit / r.revenue) * 10000) / 100 : 0
    }));

    // 7. Slow-Moving Items (Sales) / Low Stock Reorder Candidates (Purchase)
    const slowRows = conn.prepare(`
      SELECT 
        i.item_id as itemId,
        i.item_name as itemName,
        COALESCE(c.category_name, 'General') as categoryName,
        i.item_stock_quantity as currentStock,
        (i.item_stock_quantity * COALESCE(i.item_purchase_unit_price, 0)) as stockValue,
        COALESCE(s.moved_qty, 0) as qtySoldInPeriod
      FROM kb_items i
      LEFT JOIN kb_item_categories c ON i.category_id = c.category_id
      LEFT JOIN (
        SELECT l.item_id, SUM(l.quantity) as moved_qty
        FROM kb_lineitems l
        JOIN kb_transactions t ON l.lineitem_txn_id = t.txn_id
        WHERE t.txn_type = ? AND t.txn_status != 4
          AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
        GROUP BY l.item_id
      ) s ON i.item_id = s.item_id
      WHERE i.item_is_active = 1 ${isPurchase ? '' : 'AND i.item_stock_quantity > 0'}
      ORDER BY ${isPurchase ? 'i.item_stock_quantity ASC, qtySoldInPeriod DESC' : 'qtySoldInPeriod ASC, stockValue DESC'}
      LIMIT 10
    `).all(primaryType, sDate, eDate) as any[];

    const slowMovingItems = slowRows.map(r => ({
      itemId: r.itemId,
      itemName: r.itemName,
      categoryName: r.categoryName,
      currentStock: r.currentStock,
      stockValue: Math.round((r.stockValue || 0) * 100) / 100,
      qtySoldInPeriod: r.qtySoldInPeriod
    }));

    // 8. Top 10 Customers / Suppliers
    const topCustomerRows = conn.prepare(`
      SELECT 
        n.name_id as partyId,
        n.full_name as partyName,
        COALESCE(n.phone_number, '') as phone,
        COALESCE(SUM(t.txn_cash_amount + t.txn_balance_amount), 0.0) as totalSales,
        COUNT(t.txn_id) as invoiceCount,
        ${isPurchase ? 'ABS(MIN(0, COALESCE(n.amount, 0.0)))' : 'MAX(0, COALESCE(n.amount, 0.0))'} as receivableBalance
      FROM kb_names n
      JOIN kb_transactions t ON n.name_id = t.txn_name_id
      WHERE t.txn_type = ? AND t.txn_status != 4
        AND SUBSTR(t.txn_date, 1, 10) >= ? AND SUBSTR(t.txn_date, 1, 10) <= ?
      GROUP BY n.name_id
      ORDER BY totalSales DESC
      LIMIT 10
    `).all(primaryType, sDate, eDate) as any[];

    const topCustomers = topCustomerRows.map(r => ({
      partyId: r.partyId,
      partyName: r.partyName,
      phone: r.phone,
      totalSales: Math.round(r.totalSales * 100) / 100,
      invoiceCount: r.invoiceCount,
      receivableBalance: Math.round((r.receivableBalance || 0) * 100) / 100
    }));

    // 9. Inactive Customers / Suppliers (Zero transactions in period)
    const inactivePartyTypes = isPurchase ? '(2, 3)' : '(1, 3)';
    const inactiveRows = conn.prepare(`
      SELECT 
        n.name_id as partyId,
        n.full_name as partyName,
        COALESCE(n.phone_number, '') as phone,
        COALESCE(MAX(t.txn_date), '${isPurchase ? 'No Purchases' : 'No Sales'}') as lastTxnDate,
        ${isPurchase ? 'ABS(MIN(0, COALESCE(n.amount, 0.0)))' : 'MAX(0, COALESCE(n.amount, 0.0))'} as receivableBalance
      FROM kb_names n
      LEFT JOIN kb_transactions t ON n.name_id = t.txn_name_id AND t.txn_type = ? AND t.txn_status != 4
      WHERE n.name_is_active = 1
        AND n.name_type IN ${inactivePartyTypes}
        AND n.name_id NOT IN (
          SELECT DISTINCT t2.txn_name_id 
          FROM kb_transactions t2 
          WHERE t2.txn_type = ? AND t2.txn_status != 4 
            AND SUBSTR(t2.txn_date, 1, 10) >= ? AND SUBSTR(t2.txn_date, 1, 10) <= ?
            AND t2.txn_name_id IS NOT NULL
        )
      GROUP BY n.name_id
      ORDER BY receivableBalance DESC, n.full_name ASC
      LIMIT 10
    `).all(primaryType, primaryType, sDate, eDate) as any[];

    const inactiveCustomers = inactiveRows.map(r => ({
      partyId: r.partyId,
      partyName: r.partyName,
      phone: r.phone,
      lastTxnDate: r.lastTxnDate,
      receivableBalance: Math.round((r.receivableBalance || 0) * 100) / 100
    }));

    // 10. Receivables (Sales) or Payables (Purchase) by Party
    const recRows = conn.prepare(`
      SELECT 
        n.name_id as partyId,
        n.full_name as partyName,
        COALESCE(n.phone_number, '') as phone,
        ABS(COALESCE(n.amount, 0.0)) as receivableBalance,
        COUNT(CASE WHEN t.txn_type = ? AND t.txn_status IN (1, 2) THEN 1 END) as pendingInvoicesCount
      FROM kb_names n
      LEFT JOIN kb_transactions t ON n.name_id = t.txn_name_id
      WHERE n.name_is_active = 1 AND ${isPurchase ? 'n.amount < 0' : 'n.amount > 0'}
      GROUP BY n.name_id
      ORDER BY receivableBalance DESC
      LIMIT 10
    `).all(primaryType) as any[];

    const receivablesByCustomer = recRows.map(r => ({
      partyId: r.partyId,
      partyName: r.partyName,
      phone: r.phone,
      receivableBalance: Math.round(r.receivableBalance * 100) / 100,
      pendingInvoicesCount: r.pendingInvoicesCount || 0
    }));

    return {
      mode,
      startDate: sDate,
      endDate: eDate,
      annualKPIs: {
        salesThisYear,
        costThisYear,
        profitsThisYear,
        marginPercentThisYear,
        averageOrderValue: averageOrderValueAnnual,
        totalInvoices,
      },
      periodKPIs: {
        sales: periodSales,
        cost: periodCost,
        profits: periodProfits,
        marginPercent: periodMargin,
        invoiceCount: periodInvoiceCount,
        averageOrderValue: periodAOV,
        growthPercent,
        comparisonText,
      },
      trendBuckets,
      salesByProduct,
      topPerformingItems,
      mostProfitableItems,
      slowMovingItems,
      topCustomers,
      inactiveCustomers,
      receivablesByCustomer,
    };
  }
}
