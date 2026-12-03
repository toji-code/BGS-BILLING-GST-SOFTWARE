import { getDatabaseConnection, SQLiteConnection } from '../connection';
import { BankingRepository } from './banking.repo';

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
  bank_account_id?: number;
  notes?: string;
}

export interface LoanPaymentInput {
  loan_id: number;
  payment_date: string;
  principal_paid: number;
  interest_paid: number;
  payment_mode: 'BANK' | 'CASH' | 'UPI';
  bank_account_id?: number;
  ref_no?: string;
  notes?: string;
}

export interface LoanTopUpInput {
  loan_id: number;
  amount: number;
  payment_date: string;
  payment_mode?: 'BANK' | 'CASH' | 'UPI';
  bank_account_id?: number;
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

  private getOrCreateCoaId(
    conn: SQLiteConnection,
    accountCode: string,
    accountName: string,
    accountType: 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE'
  ): number {
    const existing = conn
      .prepare('SELECT account_id FROM chart_of_accounts WHERE account_code = ?')
      .get(accountCode) as { account_id?: number } | undefined;
    if (existing?.account_id) return Number(existing.account_id);

    const res = conn
      .prepare(
        `INSERT INTO chart_of_accounts (account_code, account_name, account_type, is_system, is_active)
         VALUES (?, ?, ?, 1, 1)`
      )
      .run(accountCode, accountName, accountType);
    return Number(res.lastInsertRowid);
  }

  public listLoans(): any[] {
    const conn = this.getConn();
    return conn.prepare(`
      SELECT 
        l.*,
        COALESCE(SUM(CASE WHEN COALESCE(lt.txn_kind, 'EMI') = 'EMI' THEN lt.principal_paid ELSE 0 END), 0) AS total_principal_paid,
        COALESCE(SUM(CASE WHEN COALESCE(lt.txn_kind, 'EMI') = 'EMI' THEN lt.interest_paid ELSE 0 END), 0) AS total_interest_paid,
        MAX(l.current_balance, 0) AS remaining_balance,
        COUNT(lt.txn_id) AS payment_count
      FROM kb_loans l
      LEFT JOIN kb_loan_transactions lt ON l.loan_id = lt.loan_id
      GROUP BY l.loan_id
      ORDER BY l.created_at DESC, l.loan_id DESC
    `).all();
  }

  public getLoan(loanId: number): any {
    const conn = this.getConn();
    const loan = conn.prepare('SELECT * FROM kb_loans WHERE loan_id = ?').get(loanId) as any;
    if (!loan) return null;

    const payments = conn.prepare(`
      SELECT lt.*, b.account_name as bank_account_name
      FROM kb_loan_transactions lt
      LEFT JOIN kb_bank_accounts b ON lt.bank_account_id = b.account_id
      WHERE lt.loan_id = ?
      ORDER BY lt.payment_date DESC, lt.txn_id DESC
    `).all(loanId);

    return { ...loan, payments };
  }

  public createLoan(data: LoanInput): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const startDate = data.start_date || new Date().toISOString().split('T')[0];
      const bankAccountId = data.bank_account_id || 1;

      const loanCols = conn.prepare('PRAGMA table_info(kb_loans)').all() as any[];
      const hasBankCol = loanCols.some((c) => c.name === 'bank_account_id');

      const result = hasBankCol
        ? conn.prepare(`
            INSERT INTO kb_loans (
              account_name, lender_borrower_name, loan_type, principal_amount,
              interest_rate, term_months, current_balance, account_number,
              processing_fee, start_date, bank_account_id, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            data.account_name,
            data.lender_borrower_name,
            data.loan_type,
            data.principal_amount,
            data.interest_rate,
            data.term_months,
            data.principal_amount,
            data.account_number || '',
            data.processing_fee || 0,
            startDate,
            bankAccountId,
            data.notes || ''
          )
        : conn.prepare(`
            INSERT INTO kb_loans (
              account_name, lender_borrower_name, loan_type, principal_amount,
              interest_rate, term_months, current_balance, account_number,
              processing_fee, start_date, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            data.account_name,
            data.lender_borrower_name,
            data.loan_type,
            data.principal_amount,
            data.interest_rate,
            data.term_months,
            data.principal_amount,
            data.account_number || '',
            data.processing_fee || 0,
            startDate,
            data.notes || ''
          );

      const loanId = Number(result.lastInsertRowid);

      // Record initial disbursal log row
      const ltCols = conn.prepare('PRAGMA table_info(kb_loan_transactions)').all() as any[];
      const hasKind = ltCols.some((c) => c.name === 'txn_kind');
      const hasLtBank = ltCols.some((c) => c.name === 'bank_account_id');

      if (hasKind && hasLtBank) {
        conn.prepare(`
          INSERT INTO kb_loan_transactions (
            loan_id, payment_date, txn_kind, principal_paid, interest_paid, payment_mode, bank_account_id, ref_no, notes
          ) VALUES (?, ?, 'DISBURSAL', ?, 0, ?, ?, ?, ?)
        `).run(
          loanId,
          startDate,
          data.principal_amount,
          bankAccountId === 1 ? 'CASH' : 'BANK',
          bankAccountId,
          `DISB-${loanId}`,
          data.notes || 'Initial Loan Disbursal'
        );
      }

      // Adjust cash/bank if principal > 0
      if (data.principal_amount > 0) {
        if (data.loan_type === 'BORROWED') {
          conn
            .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance + ? WHERE account_id = ?')
            .run(data.principal_amount, bankAccountId);
        } else {
          conn
            .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance - ? WHERE account_id = ?')
            .run(data.principal_amount, bankAccountId);
        }

        // Double-entry journal
        const bankCoaId =
          bankAccountId === 1
            ? this.getOrCreateCoaId(conn, '1010', 'Cash-in-Hand', 'ASSET')
            : this.getOrCreateCoaId(conn, '1020', 'Bank Accounts', 'ASSET');
        const loanCoaId =
          data.loan_type === 'BORROWED'
            ? this.getOrCreateCoaId(conn, '2030', 'Business Loans Payable', 'LIABILITY')
            : this.getOrCreateCoaId(conn, '1070', 'Loans & Advances Given', 'ASSET');

        const jvRes = conn.prepare(`
          INSERT INTO journal_entries (entry_number, entry_date, reference_number, notes)
          VALUES (?, ?, ?, ?)
        `).run(`JV-LN-${loanId}`, startDate, `LN-${loanId}`, `Loan ${data.loan_type}: ${data.account_name}`);
        const entryId = Number(jvRes.lastInsertRowid);

        const debitId = data.loan_type === 'BORROWED' ? bankCoaId : loanCoaId;
        const creditId = data.loan_type === 'BORROWED' ? loanCoaId : bankCoaId;
        conn
          .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, ?, 0, ?)')
          .run(entryId, debitId, data.principal_amount, `Loan Disbursal - ${data.account_name}`);
        conn
          .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, 0, ?, ?)')
          .run(entryId, creditId, data.principal_amount, `Loan Liability/Asset - ${data.account_name}`);
      }

      return this.getLoan(loanId);
    });
  }

  public updateLoan(loanId: number, data: Partial<LoanInput>): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const existing = conn.prepare('SELECT * FROM kb_loans WHERE loan_id = ?').get(loanId) as any;
      if (!existing) throw new Error(`Loan ${loanId} not found`);

      conn.prepare(`
        UPDATE kb_loans SET
          account_name = ?,
          lender_borrower_name = ?,
          interest_rate = ?,
          term_months = ?,
          account_number = ?,
          processing_fee = ?,
          notes = ?
        WHERE loan_id = ?
      `).run(
        data.account_name ?? existing.account_name,
        data.lender_borrower_name ?? existing.lender_borrower_name,
        data.interest_rate ?? existing.interest_rate,
        data.term_months ?? existing.term_months,
        data.account_number ?? existing.account_number,
        data.processing_fee ?? existing.processing_fee,
        data.notes ?? existing.notes,
        loanId
      );

      return this.getLoan(loanId);
    });
  }

  public topUpLoan(data: LoanTopUpInput): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const existing = conn.prepare('SELECT * FROM kb_loans WHERE loan_id = ?').get(data.loan_id) as any;
      if (!existing) throw new Error(`Loan ${data.loan_id} not found`);

      const bankAccountId = data.bank_account_id || (data.payment_mode === 'CASH' ? 1 : existing.bank_account_id || 1);
      const newPrincipal = Number(existing.principal_amount || 0) + Number(data.amount || 0);
      const newBalance = Number(existing.current_balance || 0) + Number(data.amount || 0);

      conn.prepare(`
        UPDATE kb_loans SET principal_amount = ?, current_balance = ?, is_closed = 0 WHERE loan_id = ?
      `).run(newPrincipal, newBalance, data.loan_id);

      const ltCols = conn.prepare('PRAGMA table_info(kb_loan_transactions)').all() as any[];
      const hasKind = ltCols.some((c) => c.name === 'txn_kind');
      const hasLtBank = ltCols.some((c) => c.name === 'bank_account_id');

      if (hasKind && hasLtBank) {
        conn.prepare(`
          INSERT INTO kb_loan_transactions (
            loan_id, payment_date, txn_kind, principal_paid, interest_paid, payment_mode, bank_account_id, ref_no, notes
          ) VALUES (?, ?, 'TOP_UP', ?, 0, ?, ?, ?, ?)
        `).run(
          data.loan_id,
          data.payment_date,
          data.amount,
          data.payment_mode || (bankAccountId === 1 ? 'CASH' : 'BANK'),
          bankAccountId,
          data.ref_no || `TOPUP-${Date.now().toString(36).slice(-4)}`,
          data.notes || 'Additional Loan Top-Up'
        );
      }

      if (existing.loan_type === 'BORROWED') {
        conn
          .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance + ? WHERE account_id = ?')
          .run(data.amount, bankAccountId);
      } else {
        conn
          .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance - ? WHERE account_id = ?')
          .run(data.amount, bankAccountId);
      }

      const bankCoaId =
        bankAccountId === 1
          ? this.getOrCreateCoaId(conn, '1010', 'Cash-in-Hand', 'ASSET')
          : this.getOrCreateCoaId(conn, '1020', 'Bank Accounts', 'ASSET');
      const loanCoaId =
        existing.loan_type === 'BORROWED'
          ? this.getOrCreateCoaId(conn, '2030', 'Business Loans Payable', 'LIABILITY')
          : this.getOrCreateCoaId(conn, '1070', 'Loans & Advances Given', 'ASSET');

      const jvRes = conn.prepare(`
        INSERT INTO journal_entries (entry_number, entry_date, reference_number, notes)
        VALUES (?, ?, ?, ?)
      `).run(`JV-LNTOP-${data.loan_id}-${Date.now().toString(36).slice(-4)}`, data.payment_date, `TOPUP-${data.loan_id}`, data.notes || 'Loan Top-Up');
      const entryId = Number(jvRes.lastInsertRowid);

      conn
        .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, ?, 0, ?)')
        .run(entryId, existing.loan_type === 'BORROWED' ? bankCoaId : loanCoaId, data.amount, 'Loan Top-Up');
      conn
        .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, 0, ?, ?)')
        .run(entryId, existing.loan_type === 'BORROWED' ? loanCoaId : bankCoaId, data.amount, 'Loan Top-Up');

      return this.getLoan(data.loan_id);
    });
  }

  public recordPayment(data: LoanPaymentInput): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const loan = conn.prepare('SELECT * FROM kb_loans WHERE loan_id = ?').get(data.loan_id) as any;
      if (!loan) throw new Error(`Loan ${data.loan_id} not found`);

      const bankAccountId = data.bank_account_id || (data.payment_mode === 'CASH' ? 1 : 2);
      const effectiveBankId = conn.prepare('SELECT account_id FROM kb_bank_accounts WHERE account_id = ?').get(bankAccountId)
        ? bankAccountId
        : 1;

      const ltCols = conn.prepare('PRAGMA table_info(kb_loan_transactions)').all() as any[];
      const hasKind = ltCols.some((c) => c.name === 'txn_kind');
      const hasLtBank = ltCols.some((c) => c.name === 'bank_account_id');

      if (hasKind && hasLtBank) {
        conn.prepare(`
          INSERT INTO kb_loan_transactions (
            loan_id, payment_date, txn_kind, principal_paid, interest_paid, payment_mode, bank_account_id, ref_no, notes
          ) VALUES (?, ?, 'EMI', ?, ?, ?, ?, ?, ?)
        `).run(
          data.loan_id,
          data.payment_date,
          data.principal_paid,
          data.interest_paid,
          data.payment_mode,
          effectiveBankId,
          data.ref_no || '',
          data.notes || ''
        );
      } else {
        conn.prepare(`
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
      }

      const remaining = Math.max(0, Number(loan.current_balance || 0) - Number(data.principal_paid || 0));
      const isClosed = remaining <= 0.001 ? 1 : 0;

      conn.prepare(`
        UPDATE kb_loans 
        SET current_balance = ?, is_closed = ?
        WHERE loan_id = ?
      `).run(remaining, isClosed, data.loan_id);

      // Update Cash/Bank Balance
      const totalEmi = Number(data.principal_paid || 0) + Number(data.interest_paid || 0);
      if (totalEmi > 0) {
        if (loan.loan_type === 'BORROWED') {
          conn
            .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance - ? WHERE account_id = ?')
            .run(totalEmi, effectiveBankId);
        } else {
          conn
            .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance + ? WHERE account_id = ?')
            .run(totalEmi, effectiveBankId);
        }

        // Balanced Double-Entry Journal: Debit Loan Liability (Principal) + Debit Interest Expense (Interest), Credit Bank/Cash (Total EMI)
        const bankCoaId =
          effectiveBankId === 1
            ? this.getOrCreateCoaId(conn, '1010', 'Cash-in-Hand', 'ASSET')
            : this.getOrCreateCoaId(conn, '1020', 'Bank Accounts', 'ASSET');
        const loanCoaId =
          loan.loan_type === 'BORROWED'
            ? this.getOrCreateCoaId(conn, '2030', 'Business Loans Payable', 'LIABILITY')
            : this.getOrCreateCoaId(conn, '1070', 'Loans & Advances Given', 'ASSET');
        const interestCoaId =
          loan.loan_type === 'BORROWED'
            ? this.getOrCreateCoaId(conn, '5030', 'Loan Interest Expense', 'EXPENSE')
            : this.getOrCreateCoaId(conn, '4030', 'Bank Interest & Other Income', 'INCOME');

        const ref = data.ref_no || `EMI-${data.loan_id}-${Date.now().toString(36).slice(-4)}`;
        const jvRes = conn.prepare(`
          INSERT INTO journal_entries (entry_number, entry_date, reference_number, notes)
          VALUES (?, ?, ?, ?)
        `).run(`JV-${ref}`, data.payment_date, ref, `Loan EMI (${loan.account_name}): Principal ₹${data.principal_paid}, Interest ₹${data.interest_paid}`);
        const entryId = Number(jvRes.lastInsertRowid);

        if (loan.loan_type === 'BORROWED') {
          if (data.principal_paid > 0) {
            conn
              .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, ?, 0, ?)')
              .run(entryId, loanCoaId, data.principal_paid, `Principal Repaid - ${loan.account_name}`);
          }
          if (data.interest_paid > 0) {
            conn
              .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, ?, 0, ?)')
              .run(entryId, interestCoaId, data.interest_paid, `Interest Paid - ${loan.account_name}`);
          }
          conn
            .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, 0, ?, ?)')
            .run(entryId, bankCoaId, totalEmi, `EMI Paid via ${data.payment_mode}`);
        } else {
          conn
            .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, ?, 0, ?)')
            .run(entryId, bankCoaId, totalEmi, `Loan Repayment Received via ${data.payment_mode}`);
          if (data.principal_paid > 0) {
            conn
              .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, 0, ?, ?)')
              .run(entryId, loanCoaId, data.principal_paid, `Principal Recovered - ${loan.account_name}`);
          }
          if (data.interest_paid > 0) {
            conn
              .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, 0, ?, ?)')
              .run(entryId, interestCoaId, data.interest_paid, `Interest Income - ${loan.account_name}`);
          }
        }
      }

      return this.getLoan(data.loan_id);
    });
  }

  public deleteLoan(loanId: number): boolean {
    const conn = this.getConn();
    return conn.transaction(() => {
      conn.prepare('DELETE FROM kb_loan_transactions WHERE loan_id = ?').run(loanId);
      conn.prepare('DELETE FROM kb_loans WHERE loan_id = ?').run(loanId);
      return true;
    });
  }

  public deleteLoanTransaction(txnId: number): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const row = conn
        .prepare('SELECT * FROM kb_loan_transactions WHERE txn_id = ?')
        .get(txnId) as any;
      if (!row) throw new Error(`Loan entry #${txnId} not found`);

      const loan = conn
        .prepare('SELECT * FROM kb_loans WHERE loan_id = ?')
        .get(row.loan_id) as any;
      if (!loan) throw new Error('Parent loan not found');

      const principal = Number(row.principal_paid || 0);
      const curBal = Number(loan.current_balance || 0);
      const nextBal =
        row.txn_kind === 'TOP_UP' || row.txn_kind === 'DISBURSAL'
          ? Math.max(0, curBal - principal)
          : curBal + principal;

      conn
        .prepare('UPDATE kb_loans SET current_balance = ?, is_closed = 0 WHERE loan_id = ?')
        .run(nextBal, row.loan_id);

      conn.prepare('DELETE FROM kb_loan_transactions WHERE txn_id = ?').run(txnId);

      if (row.bank_account_id) {
        const bankingRepo = new BankingRepository(conn);
        bankingRepo.syncAccountBalanceFromLedger(Number(row.bank_account_id));
      }

      return this.getLoan(row.loan_id);
    });
  }

  // Fixed Assets
  public listFixedAssets(): any[] {
    const conn = this.getConn();
    const rows = conn.prepare('SELECT * FROM kb_fixed_assets ORDER BY purchase_date DESC, asset_id DESC').all() as any[];
    return rows.map((r) => ({
      ...r,
      category: r.category || 'Machinery & Equipment',
      serial_number: r.serial_number || '',
      accumulated_depreciation:
        r.accumulated_depreciation !== undefined
          ? Number(r.accumulated_depreciation)
          : Math.max(0, Number(r.purchase_cost || 0) - Number(r.current_value || 0)),
      status: r.status || 'ACTIVE',
      disposal_amount: Number(r.disposal_amount || 0),
    }));
  }

  public createFixedAsset(data: any): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const cols = conn.prepare('PRAGMA table_info(kb_fixed_assets)').all() as any[];
      const hasCategory = cols.some((c) => c.name === 'category');
      const cost = Number(data.purchase_cost || 0);
      const current = data.current_value !== undefined ? Number(data.current_value) : cost;
      const accumDep = Math.max(0, cost - current);

      const res = hasCategory
        ? conn.prepare(`
            INSERT INTO kb_fixed_assets (
              asset_name, category, serial_number, purchase_date, purchase_cost, current_value,
              accumulated_depreciation, depreciation_rate, depreciation_method, status, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)
          `).run(
            data.asset_name,
            data.category || 'Machinery & Equipment',
            data.serial_number || '',
            data.purchase_date || new Date().toISOString().split('T')[0],
            cost,
            current,
            accumDep,
            Number(data.depreciation_rate || 0),
            data.depreciation_method || 'SLM',
            data.notes || ''
          )
        : conn.prepare(`
            INSERT INTO kb_fixed_assets (
              asset_name, purchase_date, purchase_cost, current_value,
              depreciation_rate, depreciation_method, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(
            data.asset_name,
            data.purchase_date || new Date().toISOString().split('T')[0],
            cost,
            current,
            Number(data.depreciation_rate || 0),
            data.depreciation_method || 'SLM',
            data.notes || ''
          );

      const assetId = Number(res.lastInsertRowid);
      return conn.prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(assetId);
    });
  }

  public updateFixedAsset(assetId: number, data: any): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const existing = conn.prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(assetId) as any;
      if (!existing) throw new Error(`Fixed asset ${assetId} not found`);

      const cols = conn.prepare('PRAGMA table_info(kb_fixed_assets)').all() as any[];
      const hasCategory = cols.some((c) => c.name === 'category');

      if (hasCategory) {
        conn.prepare(`
          UPDATE kb_fixed_assets SET
            asset_name = ?,
            category = ?,
            serial_number = ?,
            purchase_date = ?,
            purchase_cost = ?,
            current_value = ?,
            depreciation_rate = ?,
            depreciation_method = ?,
            notes = ?
          WHERE asset_id = ?
        `).run(
          data.asset_name ?? existing.asset_name,
          data.category ?? existing.category ?? 'Machinery & Equipment',
          data.serial_number ?? existing.serial_number ?? '',
          data.purchase_date ?? existing.purchase_date,
          data.purchase_cost ?? existing.purchase_cost,
          data.current_value ?? existing.current_value,
          data.depreciation_rate ?? existing.depreciation_rate,
          data.depreciation_method ?? existing.depreciation_method,
          data.notes ?? existing.notes,
          assetId
        );
      } else {
        conn.prepare(`
          UPDATE kb_fixed_assets SET
            asset_name = ?, purchase_date = ?, purchase_cost = ?, current_value = ?,
            depreciation_rate = ?, depreciation_method = ?, notes = ?
          WHERE asset_id = ?
        `).run(
          data.asset_name ?? existing.asset_name,
          data.purchase_date ?? existing.purchase_date,
          data.purchase_cost ?? existing.purchase_cost,
          data.current_value ?? existing.current_value,
          data.depreciation_rate ?? existing.depreciation_rate,
          data.depreciation_method ?? existing.depreciation_method,
          data.notes ?? existing.notes,
          assetId
        );
      }

      return conn.prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(assetId);
    });
  }

  private recordAssetDepreciationTx(
    conn: SQLiteConnection,
    input: {
      asset_id: number;
      amount?: number;
      dep_date?: string;
      notes?: string;
    }
  ): any {
    const asset = conn.prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(input.asset_id) as any;
    if (!asset) throw new Error(`Fixed asset ${input.asset_id} not found`);

    const currentVal = Number(asset.current_value || 0);
    const purchaseCost = Number(asset.purchase_cost || 0);
    const rate = Number(asset.depreciation_rate || 0) / 100;
    const computed =
      input.amount !== undefined
        ? Number(input.amount)
        : asset.depreciation_method === 'WDV'
          ? currentVal * rate
          : purchaseCost * rate;

    const depAmount = Math.min(currentVal, Math.max(0, Math.round(computed * 100) / 100));
    if (depAmount <= 0) return asset;

    const newValue = Math.max(0, Math.round((currentVal - depAmount) * 100) / 100);
    const newAccum = Math.round((purchaseCost - newValue) * 100) / 100;
    const depDate = input.dep_date || new Date().toISOString().split('T')[0];

    const cols = conn.prepare('PRAGMA table_info(kb_fixed_assets)').all() as any[];
    const hasAccum = cols.some((c) => c.name === 'accumulated_depreciation');

    if (hasAccum) {
      conn.prepare(`
        UPDATE kb_fixed_assets SET current_value = ?, accumulated_depreciation = ? WHERE asset_id = ?
      `).run(newValue, newAccum, input.asset_id);
    } else {
      conn.prepare('UPDATE kb_fixed_assets SET current_value = ? WHERE asset_id = ?').run(newValue, input.asset_id);
    }

    const depExpId = this.getOrCreateCoaId(conn, '5040', 'Depreciation Expense', 'EXPENSE');
    const assetCoaId = this.getOrCreateCoaId(conn, '1060', 'Fixed Assets', 'ASSET');

    const ref = `DEP-${input.asset_id}-${Date.now().toString(36).slice(-4)}`;
    const jvRes = conn.prepare(`
      INSERT INTO journal_entries (entry_number, entry_date, reference_number, notes)
      VALUES (?, ?, ?, ?)
    `).run(`JV-${ref}`, depDate, ref, input.notes || `Depreciation on ${asset.asset_name}`);
    const entryId = Number(jvRes.lastInsertRowid);

    conn
      .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, ?, 0, ?)')
      .run(entryId, depExpId, depAmount, `Depreciation - ${asset.asset_name}`);
    conn
      .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, 0, ?, ?)')
      .run(entryId, assetCoaId, depAmount, `Accumulated Depreciation - ${asset.asset_name}`);

    return conn.prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(input.asset_id);
  }

  public recordAssetDepreciation(input: {
    asset_id: number;
    amount?: number;
    dep_date?: string;
    notes?: string;
  }): any {
    const conn = this.getConn();
    return conn.transaction(() => this.recordAssetDepreciationTx(conn, input));
  }

  public runAnnualDepreciation(depDate?: string): { updatedCount: number; totalDepreciation: number } {
    const conn = this.getConn();
    return conn.transaction(() => {
      const assets = this.listFixedAssets().filter(
        (a) => a.status !== 'DISPOSED' && Number(a.current_value || 0) > 0 && Number(a.depreciation_rate || 0) > 0
      );
      let updatedCount = 0;
      let totalDepreciation = 0;

      for (const a of assets) {
        const before = Number(a.current_value || 0);
        const updated = this.recordAssetDepreciationTx(conn, {
          asset_id: a.asset_id,
          dep_date: depDate,
          notes: `Annual Depreciation Run (${a.depreciation_method} ${a.depreciation_rate}%)`,
        });
        const after = Number(updated?.current_value ?? before);
        const diff = Math.max(0, before - after);
        if (diff > 0) {
          updatedCount++;
          totalDepreciation += diff;
        }
      }

      return { updatedCount, totalDepreciation: Math.round(totalDepreciation * 100) / 100 };
    });
  }

  public disposeFixedAsset(input: {
    asset_id: number;
    disposal_amount: number;
    disposed_date?: string;
    bank_account_id?: number;
    notes?: string;
  }): any {
    const conn = this.getConn();
    return conn.transaction(() => {
      const asset = conn.prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(input.asset_id) as any;
      if (!asset) throw new Error(`Fixed asset ${input.asset_id} not found`);

      const disposedDate = input.disposed_date || new Date().toISOString().split('T')[0];
      const saleProceeds = Math.max(0, Number(input.disposal_amount || 0));
      const bankAccountId = input.bank_account_id || 1;

      const cols = conn.prepare('PRAGMA table_info(kb_fixed_assets)').all() as any[];
      const hasStatus = cols.some((c) => c.name === 'status');

      if (hasStatus) {
        conn.prepare(`
          UPDATE kb_fixed_assets SET status = 'DISPOSED', disposed_date = ?, disposal_amount = ?, notes = COALESCE(notes, '') || ?
          WHERE asset_id = ?
        `).run(disposedDate, saleProceeds, input.notes ? ` | Disposed: ${input.notes}` : '', input.asset_id);
      }

      if (saleProceeds > 0) {
        conn
          .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance + ? WHERE account_id = ?')
          .run(saleProceeds, bankAccountId);

        const bankCoaId =
          bankAccountId === 1
            ? this.getOrCreateCoaId(conn, '1010', 'Cash-in-Hand', 'ASSET')
            : this.getOrCreateCoaId(conn, '1020', 'Bank Accounts', 'ASSET');
        const assetCoaId = this.getOrCreateCoaId(conn, '1060', 'Fixed Assets', 'ASSET');

        const ref = `DISP-${input.asset_id}`;
        const jvRes = conn.prepare(`
          INSERT INTO journal_entries (entry_number, entry_date, reference_number, notes)
          VALUES (?, ?, ?, ?)
        `).run(`JV-${ref}-${Date.now().toString(36).slice(-4)}`, disposedDate, ref, `Asset Disposal: ${asset.asset_name}`);
        const entryId = Number(jvRes.lastInsertRowid);

        conn
          .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, ?, 0, ?)')
          .run(entryId, bankCoaId, saleProceeds, `Proceeds from selling ${asset.asset_name}`);
        conn
          .prepare('INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration) VALUES (?, ?, 0, ?, ?)')
          .run(entryId, assetCoaId, saleProceeds, `Disposal of ${asset.asset_name}`);
      }

      return conn.prepare('SELECT * FROM kb_fixed_assets WHERE asset_id = ?').get(input.asset_id);
    });
  }

  public deleteFixedAsset(assetId: number): boolean {
    const conn = this.getConn();
    conn.prepare('DELETE FROM kb_fixed_assets WHERE asset_id = ?').run(assetId);
    return true;
  }
}
