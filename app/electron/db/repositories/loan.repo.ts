import { getDatabaseConnection, SQLiteConnection } from '../connection';

export interface LoanInput {
  account_name: string;
  lender_borrower_name: string;
  loan_type: 'BORROWED' | 'LENT';
  principal_amount: number;
  interest_rate: number;
  term_months: number;
  account_number?: string;
  processing_fee?: number;
  start_date?: string;
  notes?: string;
}

export interface LoanPaymentInput {
  loan_id: number;
  payment_date: string;
  principal_paid: number;
  interest_paid: number;
  payment_mode: 'BANK' | 'CASH' | 'UPI';
  ref_no?: string;
  notes?: string;
}

export class LoanRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  public listLoans(): any[] {
    return this.getConn().prepare(`
      SELECT 
        l.*,
        COALESCE(SUM(lt.principal_paid), 0) AS total_principal_paid,
        COALESCE(SUM(lt.interest_paid), 0) AS total_interest_paid,
        (l.principal_amount - COALESCE(SUM(lt.principal_paid), 0)) AS remaining_balance,
        COUNT(lt.txn_id) AS payment_count
      FROM kb_loans l
      LEFT JOIN kb_loan_transactions lt ON l.loan_id = lt.loan_id
      GROUP BY l.loan_id
      ORDER BY l.created_at DESC
    `).all();
  }

  public getLoan(loanId: number): any {
    const loan = this.getConn().prepare('SELECT * FROM kb_loans WHERE loan_id = ?').get(loanId);
    if (!loan) return null;
    const payments = this.getConn().prepare('SELECT * FROM kb_loan_transactions WHERE loan_id = ? ORDER BY payment_date DESC').all(loanId);
    return { ...loan, payments };
  }

  public createLoan(data: LoanInput): any {
    return this.getConn().transaction(() => {
      const stmt = this.getConn().prepare(`
        INSERT INTO kb_loans (
          account_name, lender_borrower_name, loan_type, principal_amount,
          interest_rate, term_months, current_balance, account_number,
          processing_fee, start_date, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const result = stmt.run(
        data.account_name,
        data.lender_borrower_name,
        data.loan_type,
        data.principal_amount,
        data.interest_rate,
        data.term_months,
        data.principal_amount,
        data.account_number || '',
        data.processing_fee || 0,
        data.start_date || new Date().toISOString().split('T')[0],
        data.notes || ''
      );

      return this.getLoan(Number(result.lastInsertRowid));
    });
  }

  public recordPayment(data: LoanPaymentInput): any {
    return this.getConn().transaction(() => {
      this.getConn().prepare(`
        INSERT INTO kb_loan_transactions (
          loan_id, payment_date, principal_paid, interest_paid, payment_mode, ref_no, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(
        data.loan_id,
        data.payment_date,
        data.principal_paid,
        data.interest_paid,
        data.payment_mode,
        data.ref_no || '',
        data.notes || ''
      );

      // Re-calculate remaining balance
      const row = this.getConn().prepare(`
        SELECT (l.principal_amount - COALESCE(SUM(lt.principal_paid), 0)) AS remaining
        FROM kb_loans l
        LEFT JOIN kb_loan_transactions lt ON l.loan_id = lt.loan_id
        WHERE l.loan_id = ?
        GROUP BY l.loan_id
      `).get(data.loan_id);

      const remaining = row ? row.remaining : 0;
      const isClosed = remaining <= 0 ? 1 : 0;

      this.getConn().prepare(`
        UPDATE kb_loans 
        SET current_balance = ?, is_closed = ?
        WHERE loan_id = ?
      `).run(remaining, isClosed, data.loan_id);

      return this.getLoan(data.loan_id);
    });
  }

  public deleteLoan(loanId: number): boolean {
    return this.getConn().transaction(() => {
      this.getConn().prepare('DELETE FROM kb_loan_transactions WHERE loan_id = ?').run(loanId);
      this.getConn().prepare('DELETE FROM kb_loans WHERE loan_id = ?').run(loanId);
      return true;
    });
  }

  // Fixed Assets
  public listFixedAssets(): any[] {
    return this.getConn().prepare('SELECT * FROM kb_fixed_assets ORDER BY purchase_date DESC').all();
  }

  public createFixedAsset(data: any): any {
    const stmt = this.getConn().prepare(`
      INSERT INTO kb_fixed_assets (
        asset_name, purchase_date, purchase_cost, current_value,
        depreciation_rate, depreciation_method, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const res = stmt.run(
      data.asset_name,
      data.purchase_date || new Date().toISOString().split('T')[0],
      data.purchase_cost || 0,
      data.current_value || data.purchase_cost || 0,
      data.depreciation_rate || 0,
      data.depreciation_method || 'SLM',
      data.notes || ''
    );
    return this.getConn().prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(res.lastInsertRowid);
  }

  public deleteFixedAsset(assetId: number): boolean {
    this.getConn().prepare('DELETE FROM kb_fixed_assets WHERE asset_id = ?').run(assetId);
    return true;
  }
}
