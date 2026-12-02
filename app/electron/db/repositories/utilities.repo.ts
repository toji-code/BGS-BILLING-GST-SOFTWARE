import { getDatabaseConnection, SQLiteConnection } from '../connection';
import { reconcileAllWarehouseStock } from './stock-sync';

export interface DataVerificationReport {
  health_score: number;
  is_healthy: boolean;
  ledger_balanced: boolean;
  total_debits: number;
  total_credits: number;
  difference: number;
  negative_stock_items: any[];
  warehouse_stock_mismatches: any[];
  missing_hsn_items: any[];
  missing_gstin_parties: any[];
  orphan_transaction_items: number;
  scanned_at: string;
}

export class UtilitiesRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  // --- RECYCLE BIN ---
  public getRecycleBin(): {
    transactions: any[];
    items: any[];
    parties: any[];
  } {
    // 1. Cancelled Transactions
    const transactions = this.getConn().prepare(`
      SELECT 
        t.txn_id, t.txn_type, t.invoice_number, t.txn_date, t.total_amount,
        n.name AS party_name,
        'transaction' AS entity_type
      FROM kb_transactions t
      LEFT JOIN kb_names n ON t.party_id = n.name_id
      WHERE t.is_cancelled = 1
      ORDER BY t.created_at DESC
      LIMIT 100
    `).all();

    // 2. Archived / Inactive Items
    const items = this.getConn().prepare(`
      SELECT 
        item_id, item_name, item_code, sales_price, item_stock_quantity,
        'item' AS entity_type
      FROM kb_items
      WHERE is_active = 0
      ORDER BY item_name ASC
      LIMIT 100
    `).all();

    // 3. Archived / Inactive Parties
    const parties = this.getConn().prepare(`
      SELECT 
        name_id, name, mobile_number, amount AS balance,
        'party' AS entity_type
      FROM kb_names
      WHERE is_active = 0
      ORDER BY name ASC
      LIMIT 100
    `).all();

    return { transactions, items, parties };
  }

  public restoreFromRecycleBin(entityType: 'transaction' | 'item' | 'party', id: number): boolean {
    if (entityType === 'transaction') {
      this.getConn().prepare('UPDATE kb_transactions SET is_cancelled = 0 WHERE txn_id = ?').run(id);
      return true;
    } else if (entityType === 'item') {
      this.getConn().prepare('UPDATE kb_items SET is_active = 1 WHERE item_id = ?').run(id);
      return true;
    } else if (entityType === 'party') {
      this.getConn().prepare('UPDATE kb_names SET is_active = 1 WHERE name_id = ?').run(id);
      return true;
    }
    return false;
  }

  public purgeFromRecycleBin(entityType: 'transaction' | 'item' | 'party', id: number): boolean {
    return this.getConn().transaction(() => {
      if (entityType === 'transaction') {
        this.getConn().prepare('DELETE FROM kb_transaction_items WHERE txn_id = ?').run(id);
        this.getConn().prepare('DELETE FROM kb_ledger_entries WHERE voucher_id = ?').run(id);
        this.getConn().prepare('DELETE FROM kb_transactions WHERE txn_id = ?').run(id);
        return true;
      } else if (entityType === 'item') {
        this.getConn().prepare('DELETE FROM kb_party_rates WHERE item_id = ?').run(id);
        this.getConn().prepare('DELETE FROM kb_items WHERE item_id = ?').run(id);
        return true;
      } else if (entityType === 'party') {
        this.getConn().prepare('DELETE FROM kb_party_rates WHERE party_id = ?').run(id);
        this.getConn().prepare('DELETE FROM kb_names WHERE name_id = ?').run(id);
        return true;
      }
      return false;
    });
  }

  // --- VERIFY MY DATA ---
  public verifyData(): DataVerificationReport {
    // 1. Ledger Balance Equality Check
    const ledgerTotals = this.getConn().prepare(`
      SELECT 
        COALESCE(SUM(debit), 0.0) AS total_debits,
        COALESCE(SUM(credit), 0.0) AS total_credits
      FROM kb_ledger_entries
    `).get() || { total_debits: 0, total_credits: 0 };

    const totalDebits = Math.round(Number(ledgerTotals.total_debits) * 100) / 100;
    const totalCredits = Math.round(Number(ledgerTotals.total_credits) * 100) / 100;
    const diff = Math.abs(Math.round((totalDebits - totalCredits) * 100) / 100);
    const ledgerBalanced = diff === 0;

    // 2. Negative stock items
    const negativeStockItems = this.getConn().prepare(`
      SELECT item_id, item_name, item_code, item_stock_quantity
      FROM kb_items
      WHERE item_stock_quantity < 0
    `).all();

    // 3. Taxable items missing HSN
    const missingHsnItems = this.getConn().prepare(`
      SELECT item_id, item_name, item_code, tax_rate
      FROM kb_items
      WHERE (hsn_code IS NULL OR TRIM(hsn_code) = '') AND tax_rate > 0
    `).all();

    // 4. Large transactions with missing GSTIN
    const missingGstinParties = this.getConn().prepare(`
      SELECT DISTINCT n.name_id, n.name, n.mobile_number
      FROM kb_transactions t
      JOIN kb_names n ON t.party_id = n.name_id
      WHERE t.total_amount > 250000 
        AND (n.gstin IS NULL OR TRIM(n.gstin) = '' OR LENGTH(TRIM(n.gstin)) != 15)
        AND t.is_cancelled = 0
    `).all();

    // 5. Orphan transaction items (items referenced in txn_items that do not exist)
    const orphanCountRow = this.getConn().prepare(`
      SELECT COUNT(*) AS count
      FROM kb_transaction_items ti
      LEFT JOIN kb_items i ON ti.item_id = i.item_id
      WHERE i.item_id IS NULL AND ti.item_id > 0
    `).get() || { count: 0 };

    const orphanTransactionItems = Number(orphanCountRow.count);

    // 5b. Warehouse stock vs global stock invariant check
    const warehouseStockMismatches = this.getConn().prepare(`
      SELECT
        i.item_id,
        i.item_name,
        i.item_stock_quantity AS global_qty,
        COALESCE((
          SELECT SUM(ss.quantity)
          FROM store_stock ss
          JOIN stores s ON ss.store_id = s.store_id
          WHERE ss.item_id = i.item_id AND s.is_active = 1
        ), 0) AS store_sum
      FROM kb_items i
      WHERE i.item_type = 1 AND i.item_is_active = 1
        AND ABS(i.item_stock_quantity - COALESCE((
          SELECT SUM(ss.quantity)
          FROM store_stock ss
          JOIN stores s ON ss.store_id = s.store_id
          WHERE ss.item_id = i.item_id AND s.is_active = 1
        ), 0)) > 0.001
    `).all();

    // Calculate health score (100 minus penalty deductions)
    let score = 100;
    if (!ledgerBalanced) score -= 40;
    if (negativeStockItems.length > 0) score -= Math.min(20, negativeStockItems.length * 5);
    if (warehouseStockMismatches.length > 0) score -= Math.min(15, warehouseStockMismatches.length * 3);
    if (missingHsnItems.length > 0) score -= Math.min(15, missingHsnItems.length * 2);
    if (missingGstinParties.length > 0) score -= Math.min(15, missingGstinParties.length * 3);
    if (orphanTransactionItems > 0) score -= 10;
    score = Math.max(0, score);

    return {
      health_score: score,
      is_healthy: score >= 90 && ledgerBalanced,
      ledger_balanced: ledgerBalanced,
      total_debits: totalDebits,
      total_credits: totalCredits,
      difference: diff,
      negative_stock_items: negativeStockItems,
      warehouse_stock_mismatches: warehouseStockMismatches,
      missing_hsn_items: missingHsnItems,
      missing_gstin_parties: missingGstinParties,
      orphan_transaction_items: orphanTransactionItems,
      scanned_at: new Date().toISOString(),
    };
  }

  public autoFixDataIssues(): { fixed_negative_stock: number; fixed_hsn: number; reconciled_warehouse_items: number } {
    return this.getConn().transaction(() => {
      // 1. Reset negative stocks to 0
      const negItems = this.getConn().prepare('SELECT item_id FROM kb_items WHERE item_stock_quantity < 0').all();
      let fixedStock = 0;
      for (const item of negItems) {
        this.getConn().prepare('UPDATE kb_items SET item_stock_quantity = 0 WHERE item_id = ?').run(item.item_id);
        fixedStock++;
      }

      // 2. Reconcile warehouse sum === global stock
      const reconcileRes = reconcileAllWarehouseStock(this.getConn(), false);

      // 3. Assign default general HSN (998311 for service / 847130 for goods) for items missing HSN
      const hsnItems = this.getConn().prepare(`
        SELECT item_id, item_type FROM kb_items 
        WHERE (hsn_code IS NULL OR TRIM(hsn_code) = '') AND tax_rate > 0
      `).all();
      let fixedHsn = 0;
      for (const item of hsnItems) {
        const defaultCode = item.item_type === 'SERVICE' ? '998311' : '847130';
        this.getConn().prepare('UPDATE kb_items SET hsn_code = ? WHERE item_id = ?').run(defaultCode, item.item_id);
        fixedHsn++;
      }

      return {
        fixed_negative_stock: fixedStock,
        fixed_hsn: fixedHsn,
        reconciled_warehouse_items: reconcileRes.reconciledItems,
      };
    });
  }

  // --- CLOSE FINANCIAL YEAR ---
  public closeFinancialYear(closingDate: string): {
    status: string;
    net_profit: number;
    closing_entry_id?: number;
    closing_date: string;
  } {
    return this.getConn().transaction(() => {
      const salesRow = this.getConn().prepare(`
        SELECT COALESCE(SUM(
          CASE WHEN txn_type IN (1, 101) THEN (txn_cash_amount + txn_balance_amount)
               WHEN txn_type = 21 THEN -(txn_cash_amount + txn_balance_amount)
               ELSE 0 END
        ), 0.0) AS total_sales
        FROM kb_transactions
        WHERE txn_type IN (1, 101, 21) AND txn_status != 4 AND SUBSTR(txn_date, 1, 10) <= ?
      `).get(closingDate) || { total_sales: 0 };

      const purchasesRow = this.getConn().prepare(`
        SELECT COALESCE(SUM(
          CASE WHEN txn_type = 2 THEN (txn_cash_amount + txn_balance_amount)
               WHEN txn_type = 23 THEN -(txn_cash_amount + txn_balance_amount)
               ELSE 0 END
        ), 0.0) AS total_purchases
        FROM kb_transactions
        WHERE txn_type IN (2, 23) AND txn_status != 4 AND SUBSTR(txn_date, 1, 10) <= ?
      `).get(closingDate) || { total_purchases: 0 };

      const expensesRow = this.getConn().prepare(`
        SELECT COALESCE(SUM(CASE WHEN txn_total_amount > 0 THEN txn_total_amount ELSE (txn_cash_amount + txn_balance_amount) END), 0.0) AS total_expenses
        FROM kb_transactions
        WHERE txn_type = 7 AND txn_status != 4 AND SUBSTR(txn_date, 1, 10) <= ?
      `).get(closingDate) || { total_expenses: 0 };

      const netProfit = Math.round(
        (Number(salesRow.total_sales) - Number(purchasesRow.total_purchases) - Number(expensesRow.total_expenses)) * 100
      ) / 100;

      // Record Year-End Closing Journal Entry in journal_entries + journal_entry_lines
      let closingEntryId = 0;
      if (netProfit !== 0) {
        const refNo = `FY-CLOSE-${closingDate}`;
        const jvRes = this.getConn().prepare(`
          INSERT OR REPLACE INTO journal_entries (entry_number, entry_date, reference_number, notes)
          VALUES (?, ?, ?, ?)
        `).run(refNo, closingDate, refNo, `Fiscal Year Closing Net ${netProfit >= 0 ? 'Profit' : 'Loss'} transfer`);
        closingEntryId = Number(jvRes.lastInsertRowid);

        const lineStmt = this.getConn().prepare(`
          INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration)
          VALUES (?, ?, ?, ?, ?)
        `);
        if (netProfit > 0) {
          lineStmt.run(closingEntryId, 4, netProfit, 0, 'Year-End Close: Net Profit transferred to Reserves');
          lineStmt.run(closingEntryId, 3, 0, netProfit, 'Year-End Close: Net Profit credit to Reserves');
        } else {
          const absLoss = Math.abs(netProfit);
          lineStmt.run(closingEntryId, 3, absLoss, 0, 'Year-End Close: Net Loss debit from Reserves');
          lineStmt.run(closingEntryId, 4, 0, absLoss, 'Year-End Close: Net Loss credit to P&L');
        }
      }

      return {
        status: 'SUCCESS',
        net_profit: netProfit,
        closing_entry_id: closingEntryId,
        closing_date: closingDate,
      };
    });
  }
}
