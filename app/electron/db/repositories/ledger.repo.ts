import { getDatabaseConnection, SQLiteConnection } from '../connection';
import {
  ChartOfAccount,
  CreateAccountInput,
  CreateAccountSchema,
  CreateJournalEntryInput,
  CreateJournalEntrySchema,
  JournalEntry,
  TrialBalanceResult,
  TrialBalanceItem,
  DayBookItem,
  AccountCategory,
} from '../../../src/types/ledger';
import {
  TXN_TYPE_SALE_INVOICE,
  TXN_TYPE_PURCHASE_BILL,
  TXN_TYPE_PAYMENT_IN,
  TXN_TYPE_PAYMENT_OUT,
  TXN_TYPE_EXPENSE,
  TXN_TYPE_SALE_RETURN,
  TXN_TYPE_PURCHASE_RETURN,
  TXN_TYPE_BANK_TO_BANK,
  TXN_TYPE_JOURNAL_ENTRY,
  TXN_TYPE_POS_SALE,
} from '../../../src/types/transaction';

export class LedgerRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  public listChartOfAccounts(): ChartOfAccount[] {
    const conn = this.getConn();
    const rows = conn
      .prepare(`
        SELECT account_id, account_code, account_name, account_type, 
               parent_account_id, current_balance, is_system, is_active
        FROM chart_of_accounts
        WHERE is_active = 1
        ORDER BY account_code ASC
      `)
      .all() as any[];

    return rows.map((r) => ({
      account_id: r.account_id,
      account_code: r.account_code,
      account_name: r.account_name,
      account_type: r.account_type as AccountCategory,
      parent_account_id: r.parent_account_id,
      current_balance: Number(r.current_balance || 0),
      is_system: Number(r.is_system || 0),
      is_active: Number(r.is_active || 1),
    }));
  }

  public createAccount(rawInput: CreateAccountInput): ChartOfAccount {
    const input = CreateAccountSchema.parse(rawInput);
    const conn = this.getConn();

    const res = conn
      .prepare(`
        INSERT INTO chart_of_accounts (
          account_code, account_name, account_type, parent_account_id, 
          current_balance, is_system, is_active
        ) VALUES (?, ?, ?, ?, ?, 0, 1)
      `)
      .run(
        input.account_code.trim(),
        input.account_name.trim(),
        input.account_type,
        input.parent_account_id || null,
        input.opening_balance || 0
      );

    const newId = Number(res.lastInsertRowid);
    const row = conn.prepare('SELECT * FROM chart_of_accounts WHERE account_id = ?').get(newId) as any;

    return {
      account_id: row.account_id,
      account_code: row.account_code,
      account_name: row.account_name,
      account_type: row.account_type as AccountCategory,
      parent_account_id: row.parent_account_id,
      current_balance: Number(row.current_balance || 0),
      is_system: 0,
      is_active: 1,
    };
  }

  public createManualJournalEntry(rawInput: CreateJournalEntryInput): JournalEntry {
    const input = CreateJournalEntrySchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      // 1. Prefix sequence for JV- (40)
      let prefixRow = conn
        .prepare('SELECT prefix_val, sequence_num FROM kb_prefix WHERE voucher_type = 40')
        .get() as any;

      if (!prefixRow) {
        conn.prepare('INSERT INTO kb_prefix (voucher_type, prefix_val, sequence_num) VALUES (40, ?, 1)').run('JV-');
        prefixRow = { prefix_val: 'JV-', sequence_num: 1 };
      }

      const entryNumber = `${prefixRow.prefix_val}${String(prefixRow.sequence_num || 1).padStart(4, '0')}`;
      conn.prepare('UPDATE kb_prefix SET sequence_num = sequence_num + 1 WHERE voucher_type = 40').run();

      // 2. Insert into journal_entries
      const res = conn
        .prepare(`
          INSERT INTO journal_entries (entry_number, entry_date, reference_number, notes)
          VALUES (?, ?, ?, ?)
        `)
        .run(entryNumber, input.entry_date, input.reference_number || '', input.notes || '');

      const entryId = Number(res.lastInsertRowid);

      let totalDebit = 0;
      let totalCredit = 0;

      // 3. Insert lines and update account balances
      const insertLineStmt = conn.prepare(`
        INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration)
        VALUES (?, ?, ?, ?, ?)
      `);

      for (const line of input.lines) {
        const debit = Number(line.debit_amount || 0);
        const credit = Number(line.credit_amount || 0);
        totalDebit += debit;
        totalCredit += credit;

        insertLineStmt.run(entryId, line.account_id, debit, credit, line.narration || '');

        // Update chart_of_accounts balance based on normal balance rule:
        // Asset & Expense normal balance: DEBIT (+ debit - credit)
        // Liability, Equity, Income normal balance: CREDIT (+ credit - debit)
        const acc = conn
          .prepare('SELECT account_type FROM chart_of_accounts WHERE account_id = ?')
          .get(line.account_id) as any;

        if (acc) {
          if (acc.account_type === 'ASSET' || acc.account_type === 'EXPENSE') {
            conn
              .prepare('UPDATE chart_of_accounts SET current_balance = current_balance + ? - ? WHERE account_id = ?')
              .run(debit, credit, line.account_id);
          } else {
            conn
              .prepare('UPDATE chart_of_accounts SET current_balance = current_balance + ? - ? WHERE account_id = ?')
              .run(credit, debit, line.account_id);
          }
        }
      }

      // Fetch saved lines
      const savedLines = conn
        .prepare(`
          SELECT l.line_id, l.entry_id, l.account_id, a.account_code, a.account_name,
                 l.debit_amount, l.credit_amount, l.narration
          FROM journal_entry_lines l
          LEFT JOIN chart_of_accounts a ON l.account_id = a.account_id
          WHERE l.entry_id = ?
          ORDER BY l.line_id ASC
        `)
        .all(entryId) as any[];

      return {
        entry_id: entryId,
        entry_number: entryNumber,
        entry_date: input.entry_date,
        reference_number: input.reference_number,
        notes: input.notes,
        total_debit: totalDebit,
        total_credit: totalCredit,
        lines: savedLines.map((sl) => ({
          line_id: sl.line_id,
          entry_id: sl.entry_id,
          account_id: sl.account_id,
          account_code: sl.account_code,
          account_name: sl.account_name,
          debit_amount: Number(sl.debit_amount || 0),
          credit_amount: Number(sl.credit_amount || 0),
          narration: sl.narration || '',
        })),
        created_at: new Date().toISOString(),
      };
    });
  }

  public getTrialBalance(asOfDate?: string): TrialBalanceResult {
    const conn = this.getConn();
    const dateLimit = asOfDate || new Date().toISOString().split('T')[0];

    // Compute aggregate debit & credit per account from journal_entry_lines
    const query = `
      SELECT 
        a.account_id,
        a.account_code,
        a.account_name,
        a.account_type,
        a.current_balance as base_balance,
        COALESCE(SUM(l.debit_amount), 0) as total_debit,
        COALESCE(SUM(l.credit_amount), 0) as total_credit
      FROM chart_of_accounts a
      LEFT JOIN journal_entry_lines l ON a.account_id = l.account_id
      LEFT JOIN journal_entries e ON l.entry_id = e.entry_id AND e.entry_date <= ?
      WHERE a.is_active = 1
      GROUP BY a.account_id
      ORDER BY a.account_code ASC
    `;

    const rows = conn.prepare(query).all(dateLimit) as any[];

    let grandDebit = 0;
    let grandCredit = 0;

    const items: TrialBalanceItem[] = rows.map((r) => {
      const d = Number(r.total_debit || 0);
      const c = Number(r.total_credit || 0);
      const accType = r.account_type as AccountCategory;

      let debitBal = 0;
      let creditBal = 0;

      if (accType === 'ASSET' || accType === 'EXPENSE') {
        const net = d - c;
        if (net >= 0) {
          debitBal = Math.round(net * 100) / 100;
        } else {
          creditBal = Math.round(-net * 100) / 100;
        }
      } else {
        const net = c - d;
        if (net >= 0) {
          creditBal = Math.round(net * 100) / 100;
        } else {
          debitBal = Math.round(-net * 100) / 100;
        }
      }

      grandDebit += debitBal;
      grandCredit += creditBal;

      return {
        account_id: r.account_id,
        account_code: r.account_code,
        account_name: r.account_name,
        account_type: accType,
        debit_balance: debitBal,
        credit_balance: creditBal,
      };
    });

    const isBalanced = Math.abs(grandDebit - grandCredit) < 0.01;

    return {
      asOfDate: dateLimit,
      items,
      total_debits: Math.round(grandDebit * 100) / 100,
      total_credits: Math.round(grandCredit * 100) / 100,
      is_balanced: isBalanced,
    };
  }

  public getDayBook(dateRange?: { startDate?: string; endDate?: string }): DayBookItem[] {
    const conn = this.getConn();
    const where: string[] = ['t.txn_status != 4'];
    const params: any[] = [];

    if (dateRange?.startDate) {
      where.push('t.txn_date >= ?');
      params.push(dateRange.startDate);
    }
    if (dateRange?.endDate) {
      where.push('t.txn_date <= ?');
      params.push(dateRange.endDate);
    }

    // 1. Transactions DayBook
    const txnQuery = `
      SELECT 
        t.txn_id,
        t.txn_date,
        t.txn_type,
        t.txn_ref_number_char,
        n.full_name as party_name,
        b.account_name as bank_account_name,
        t.txn_total_amount as amount,
        t.txn_description as notes
      FROM kb_transactions t
      LEFT JOIN kb_names n ON t.txn_name_id = n.name_id
      LEFT JOIN kb_bank_accounts b ON t.bank_account_id = b.account_id
      WHERE ${where.join(' AND ')}
      ORDER BY t.txn_date DESC, t.txn_id DESC
    `;

    const txnRows = conn.prepare(txnQuery).all(...params) as any[];

    const voucherNames: Record<number, string> = {
      [TXN_TYPE_SALE_INVOICE]: 'Sale Invoice',
      [TXN_TYPE_PURCHASE_BILL]: 'Purchase Bill',
      [TXN_TYPE_PAYMENT_IN]: 'Payment-In',
      [TXN_TYPE_PAYMENT_OUT]: 'Payment-Out',
      [TXN_TYPE_EXPENSE]: 'Expense',
      [TXN_TYPE_SALE_RETURN]: 'Sale Return (Credit Note)',
      [TXN_TYPE_PURCHASE_RETURN]: 'Purchase Return (Debit Note)',
      [TXN_TYPE_BANK_TO_BANK]: 'Contra / Bank Transfer',
      [TXN_TYPE_POS_SALE]: 'POS Sale',
    };

    const items: DayBookItem[] = txnRows.map((r) => {
      const type = Number(r.txn_type);
      const isCreditType = type === TXN_TYPE_SALE_INVOICE || type === TXN_TYPE_POS_SALE || type === TXN_TYPE_PAYMENT_IN;
      const amt = Number(r.amount || 0);

      return {
        id: `TXN-${r.txn_id}`,
        txn_id: r.txn_id,
        entry_date: r.txn_date,
        voucher_type: type,
        voucher_type_name: voucherNames[type] || 'Transaction',
        voucher_number: r.txn_ref_number_char || `TXN-${r.txn_id}`,
        party_name: r.party_name || (type === TXN_TYPE_BANK_TO_BANK ? 'Contra Transfer' : 'Counter Party'),
        account_name: r.bank_account_name || 'Cash-in-Hand',
        debit_amount: isCreditType ? 0 : amt,
        credit_amount: isCreditType ? amt : 0,
        notes: r.notes || '',
      };
    });

    // 2. Manual Journal Vouchers
    const jvWhere: string[] = ['e.txn_id IS NULL'];
    const jvParams: any[] = [];
    if (dateRange?.startDate) {
      jvWhere.push('e.entry_date >= ?');
      jvParams.push(dateRange.startDate);
    }
    if (dateRange?.endDate) {
      jvWhere.push('e.entry_date <= ?');
      jvParams.push(dateRange.endDate);
    }

    const jvQuery = `
      SELECT e.entry_id, e.entry_number, e.entry_date, e.notes,
             COALESCE(SUM(l.debit_amount), 0) as total_amount
      FROM journal_entries e
      LEFT JOIN journal_entry_lines l ON e.entry_id = l.entry_id
      WHERE ${jvWhere.join(' AND ')}
      GROUP BY e.entry_id
      ORDER BY e.entry_date DESC, e.entry_id DESC
    `;

    const jvRows = conn.prepare(jvQuery).all(...jvParams) as any[];
    for (const j of jvRows) {
      const amt = Number(j.total_amount || 0);
      items.push({
        id: `JV-${j.entry_id}`,
        txn_id: null,
        entry_date: j.entry_date,
        voucher_type: TXN_TYPE_JOURNAL_ENTRY,
        voucher_type_name: 'Journal Entry',
        voucher_number: j.entry_number,
        party_name: 'General Ledger',
        account_name: 'Multiple Accounts',
        debit_amount: amt,
        credit_amount: amt,
        notes: j.notes || '',
      });
    }

    // Sort combined feed chronologically descending
    return items.sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  }

  public getAccountLedger(
    accountId: number,
    dateRange?: { startDate?: string; endDate?: string }
  ): { account: ChartOfAccount; openingBalance: number; lines: any[]; closingBalance: number } {
    const conn = this.getConn();

    const accRow = conn
      .prepare('SELECT * FROM chart_of_accounts WHERE account_id = ?')
      .get(accountId) as any;
    if (!accRow) throw new Error(`Account ${accountId} not found`);

    const account: ChartOfAccount = {
      account_id: accRow.account_id,
      account_code: accRow.account_code,
      account_name: accRow.account_name,
      account_type: accRow.account_type as AccountCategory,
      parent_account_id: accRow.parent_account_id,
      current_balance: Number(accRow.current_balance || 0),
      is_system: Number(accRow.is_system || 0),
      is_active: Number(accRow.is_active || 1),
    };

    // Calculate opening balance before startDate
    let openingBalance = 0;
    if (dateRange?.startDate) {
      const opQuery = `
        SELECT COALESCE(SUM(l.debit_amount), 0) as d, COALESCE(SUM(l.credit_amount), 0) as c
        FROM journal_entry_lines l
        JOIN journal_entries e ON l.entry_id = e.entry_id
        WHERE l.account_id = ? AND e.entry_date < ?
      `;
      const opRes = conn.prepare(opQuery).get(accountId, dateRange.startDate) as any;
      const d = Number(opRes?.d || 0);
      const c = Number(opRes?.c || 0);

      if (account.account_type === 'ASSET' || account.account_type === 'EXPENSE') {
        openingBalance = d - c;
      } else {
        openingBalance = c - d;
      }
    }

    // Fetch lines within range
    const where: string[] = ['l.account_id = ?'];
    const params: any[] = [accountId];

    if (dateRange?.startDate) {
      where.push('e.entry_date >= ?');
      params.push(dateRange.startDate);
    }
    if (dateRange?.endDate) {
      where.push('e.entry_date <= ?');
      params.push(dateRange.endDate);
    }

    const query = `
      SELECT 
        l.line_id,
        e.entry_id,
        e.entry_number,
        e.entry_date,
        e.reference_number,
        l.debit_amount,
        l.credit_amount,
        COALESCE(l.narration, e.notes) as narration
      FROM journal_entry_lines l
      JOIN journal_entries e ON l.entry_id = e.entry_id
      WHERE ${where.join(' AND ')}
      ORDER BY e.entry_date ASC, l.line_id ASC
    `;

    const rows = conn.prepare(query).all(...params) as any[];

    let runningBalance = openingBalance;
    const lines = rows.map((r) => {
      const d = Number(r.debit_amount || 0);
      const c = Number(r.credit_amount || 0);

      if (account.account_type === 'ASSET' || account.account_type === 'EXPENSE') {
        runningBalance += d - c;
      } else {
        runningBalance += c - d;
      }

      return {
        line_id: r.line_id,
        entry_id: r.entry_id,
        entry_number: r.entry_number,
        entry_date: r.entry_date,
        reference_number: r.reference_number || '',
        debit_amount: d,
        credit_amount: c,
        balance: Math.round(runningBalance * 100) / 100,
        narration: r.narration || '',
      };
    });

    return {
      account,
      openingBalance,
      lines,
      closingBalance: Math.round(runningBalance * 100) / 100,
    };
  }
}
