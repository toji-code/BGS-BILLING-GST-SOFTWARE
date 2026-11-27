import { getDatabaseConnection, SQLiteConnection } from '../connection';
import {
  BankAccount,
  CreateBankAccountInput,
  CreateBankAccountSchema,
  UpdateBankAccountInput,
  UpdateBankAccountSchema,
  CashAdjustment,
  AdjustCashInput,
  AdjustCashSchema,
  BankTransferInput,
  BankTransferSchema,
  ChequeRecord,
  UpdateChequeStatusInput,
  UpdateChequeStatusSchema,
  CashRegisterSummary,
  CHEQUE_STATUS_PENDING,
  CHEQUE_STATUS_DEPOSITED,
  CHEQUE_STATUS_CLEARED,
  CHEQUE_STATUS_BOUNCED,
} from '../../../src/types/banking';
import {
  TXN_TYPE_BANK_TO_BANK,
  TXN_TYPE_CASH_ADD,
  TXN_TYPE_CASH_REDUCE,
  TXN_STATUS_PAID,
  TXN_STATUS_UNPAID,
  TXN_STATUS_PARTIAL,
} from '../../../src/types/transaction';

export class BankingRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  public listBankAccounts(): BankAccount[] {
    const conn = this.getConn();
    const rows = conn
      .prepare(`
        SELECT 
          account_id,
          COALESCE(NULLIF(account_name, ''), account_display_name) as account_name,
          account_display_name,
          bank_name,
          account_number,
          ifsc_code,
          upi_id,
          opening_balance,
          current_balance,
          account_type,
          is_default,
          is_active
        FROM kb_bank_accounts
        WHERE is_active = 1
        ORDER BY is_default DESC, account_id ASC
      `)
      .all() as any[];

    return rows.map((r) => ({
      account_id: r.account_id,
      account_name: r.account_name,
      account_display_name: r.account_display_name || r.account_name,
      bank_name: r.bank_name || '',
      account_number: r.account_number || '',
      ifsc_code: r.ifsc_code || '',
      upi_id: r.upi_id || '',
      opening_balance: Number(r.opening_balance || 0),
      current_balance: Number(r.current_balance || 0),
      account_type: r.account_type === 2 ? 'CASH' : r.account_type === 3 ? 'OD_LOAN' : r.account_type || 'BANK',
      is_default: Number(r.is_default || 0),
      is_active: Number(r.is_active || 1),
    }));
  }

  public createBankAccount(rawInput: CreateBankAccountInput): BankAccount {
    const input = CreateBankAccountSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      if (input.is_default) {
        conn.prepare('UPDATE kb_bank_accounts SET is_default = 0').run();
      }

      const typeInt = input.account_type === 'CASH' ? 2 : input.account_type === 'OD_LOAN' ? 3 : 1;
      const res = conn
        .prepare(`
          INSERT INTO kb_bank_accounts (
            account_name, account_display_name, bank_name, account_number, 
            ifsc_code, upi_id, opening_balance, current_balance, 
            account_type, is_default, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `)
        .run(
          input.account_name,
          input.account_name,
          input.bank_name || '',
          input.account_number || '',
          input.ifsc_code || '',
          input.upi_id || '',
          input.opening_balance,
          input.opening_balance,
          typeInt,
          input.is_default ? 1 : 0
        );

      const newId = Number(res.lastInsertRowid);
      const created = conn
        .prepare('SELECT * FROM kb_bank_accounts WHERE account_id = ?')
        .get(newId) as any;

      return {
        account_id: created.account_id,
        account_name: created.account_name || created.account_display_name,
        account_display_name: created.account_display_name || created.account_name,
        bank_name: created.bank_name || '',
        account_number: created.account_number || '',
        ifsc_code: created.ifsc_code || '',
        upi_id: created.upi_id || '',
        opening_balance: Number(created.opening_balance || 0),
        current_balance: Number(created.current_balance || 0),
        account_type: input.account_type,
        is_default: Number(created.is_default || 0),
        is_active: Number(created.is_active || 1),
      };
    });
  }

  public updateBankAccount(accountId: number, rawInput: UpdateBankAccountInput): BankAccount {
    const input = UpdateBankAccountSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      const existing = conn
        .prepare('SELECT * FROM kb_bank_accounts WHERE account_id = ?')
        .get(accountId) as any;
      if (!existing) {
        throw new Error(`Bank account ${accountId} not found`);
      }

      if (input.is_default) {
        conn.prepare('UPDATE kb_bank_accounts SET is_default = 0').run();
      }

      const updatedName = input.account_name ?? existing.account_name;
      const updatedBank = input.bank_name ?? existing.bank_name;
      const updatedNumber = input.account_number ?? existing.account_number;
      const updatedIfsc = input.ifsc_code ?? existing.ifsc_code;
      const updatedUpi = input.upi_id ?? existing.upi_id;
      const updatedDefault = input.is_default !== undefined ? (input.is_default ? 1 : 0) : existing.is_default;

      conn
        .prepare(`
          UPDATE kb_bank_accounts SET
            account_name = ?,
            account_display_name = ?,
            bank_name = ?,
            account_number = ?,
            ifsc_code = ?,
            upi_id = ?,
            is_default = ?
          WHERE account_id = ?
        `)
        .run(
          updatedName,
          updatedName,
          updatedBank,
          updatedNumber,
          updatedIfsc,
          updatedUpi,
          updatedDefault,
          accountId
        );

      const row = conn.prepare('SELECT * FROM kb_bank_accounts WHERE account_id = ?').get(accountId) as any;
      return {
        account_id: row.account_id,
        account_name: row.account_name || row.account_display_name,
        account_display_name: row.account_display_name || row.account_name,
        bank_name: row.bank_name || '',
        account_number: row.account_number || '',
        ifsc_code: row.ifsc_code || '',
        upi_id: row.upi_id || '',
        opening_balance: Number(row.opening_balance || 0),
        current_balance: Number(row.current_balance || 0),
        account_type: row.account_type === 2 ? 'CASH' : row.account_type === 3 ? 'OD_LOAN' : 'BANK',
        is_default: Number(row.is_default || 0),
        is_active: Number(row.is_active || 1),
      };
    });
  }

  public getCashRegisterSummary(): CashRegisterSummary {
    const conn = this.getConn();

    // Cash-in-hand (account_id = 1 or account_type = 2 or account_name like '%Cash%')
    const cashRow = conn
      .prepare(`
        SELECT current_balance FROM kb_bank_accounts 
        WHERE account_id = 1 OR account_type = 2 OR account_name LIKE '%Cash%'
        ORDER BY account_id ASC LIMIT 1
      `)
      .get() as any;
    const cashInHandBalance = Number(cashRow?.current_balance || 0);

    // Total bank balance (excluding Cash)
    const bankRow = conn
      .prepare(`
        SELECT SUM(current_balance) as total FROM kb_bank_accounts
        WHERE account_id != 1 AND account_type != 2 AND is_active = 1
      `)
      .get() as any;
    const totalBankBalance = Number(bankRow?.total || 0);

    // Pending cheques inward
    const inCheques = conn
      .prepare(`
        SELECT COUNT(*) as count, SUM(amount) as total FROM kb_cheque_register
        WHERE direction = 'INWARD' AND status IN (1, 2)
      `)
      .get() as any;

    // Pending cheques outward
    const outCheques = conn
      .prepare(`
        SELECT COUNT(*) as count, SUM(amount) as total FROM kb_cheque_register
        WHERE direction = 'OUTWARD' AND status IN (1, 2)
      `)
      .get() as any;

    // Recent 10 cash adjustments
    const recentAdjustments = conn
      .prepare(`
        SELECT adj_id, adj_date, adj_type, amount, description, created_at
        FROM kb_cash_adjustments
        ORDER BY adj_date DESC, adj_id DESC LIMIT 10
      `)
      .all() as any[];

    return {
      cashInHandBalance,
      totalBankBalance,
      pendingChequesInwardCount: Number(inCheques?.count || 0),
      pendingChequesInwardAmount: Number(inCheques?.total || 0),
      pendingChequesOutwardCount: Number(outCheques?.count || 0),
      pendingChequesOutwardAmount: Number(outCheques?.total || 0),
      recentAdjustments: recentAdjustments.map((a) => ({
        adj_id: a.adj_id,
        adj_date: a.adj_date,
        adj_type: a.adj_type,
        amount: Number(a.amount || 0),
        description: a.description || '',
        created_at: a.created_at || '',
      })),
    };
  }

  public adjustCash(rawInput: AdjustCashInput): CashAdjustment {
    const input = AdjustCashSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      // 1. Insert into kb_cash_adjustments
      const res = conn
        .prepare(`
          INSERT INTO kb_cash_adjustments (adj_date, adj_type, amount, description)
          VALUES (?, ?, ?, ?)
        `)
        .run(input.adj_date, input.adj_type, input.amount, input.description || '');

      const adjId = Number(res.lastInsertRowid);

      // 2. Adjust Cash-in-Hand balance (account_id = 1 or account_type = 2)
      if (input.adj_type === TXN_TYPE_CASH_ADD) {
        conn
          .prepare(`
            UPDATE kb_bank_accounts 
            SET current_balance = current_balance + ? 
            WHERE account_id = 1 OR account_type = 2
          `)
          .run(input.amount);
      } else {
        conn
          .prepare(`
            UPDATE kb_bank_accounts 
            SET current_balance = current_balance - ? 
            WHERE account_id = 1 OR account_type = 2
          `)
          .run(input.amount);
      }

      const row = conn
        .prepare('SELECT * FROM kb_cash_adjustments WHERE adj_id = ?')
        .get(adjId) as any;

      return {
        adj_id: row.adj_id,
        adj_date: row.adj_date,
        adj_type: row.adj_type,
        amount: Number(row.amount || 0),
        description: row.description || '',
        created_at: row.created_at || '',
      };
    });
  }

  public transferBankToBank(rawInput: BankTransferInput): { success: boolean; txn_id: number; ref_number: string } {
    const input = BankTransferSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      if (input.from_account_id === input.to_account_id) {
        throw new Error('Source and destination accounts cannot be identical');
      }

      // Check source balance
      const fromRow = conn
        .prepare('SELECT current_balance, account_name FROM kb_bank_accounts WHERE account_id = ?')
        .get(input.from_account_id) as any;
      if (!fromRow) throw new Error(`Source account ${input.from_account_id} not found`);

      const toRow = conn
        .prepare('SELECT current_balance, account_name FROM kb_bank_accounts WHERE account_id = ?')
        .get(input.to_account_id) as any;
      if (!toRow) throw new Error(`Destination account ${input.to_account_id} not found`);

      // 1. Next sequence for Contra (25)
      let prefixRow = conn
        .prepare('SELECT prefix_val, sequence_num FROM kb_prefix WHERE voucher_type = 25')
        .get() as any;
      if (!prefixRow) {
        conn.prepare('INSERT INTO kb_prefix (voucher_type, prefix_val, sequence_num) VALUES (25, ?, 1)').run('CNT-');
        prefixRow = { prefix_val: 'CNT-', sequence_num: 1 };
      }
      const refNumber = `${prefixRow.prefix_val}${String(prefixRow.sequence_num || 1).padStart(4, '0')}`;
      conn.prepare('UPDATE kb_prefix SET sequence_num = sequence_num + 1 WHERE voucher_type = 25').run();

      // 2. Insert Contra Voucher into kb_transactions
      const desc = input.description || `Contra Transfer from ${fromRow.account_name} to ${toRow.account_name}`;
      const insTxn = conn
        .prepare(`
          INSERT INTO kb_transactions (
            txn_type, txn_date, txn_cash_amount, txn_total_amount, txn_balance_amount,
            txn_ref_number_char, txn_status, bank_account_id, txn_description, txn_firm_id
          ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, 1)
        `)
        .run(
          TXN_TYPE_BANK_TO_BANK,
          input.transfer_date,
          input.amount,
          input.amount,
          refNumber,
          TXN_STATUS_PAID,
          input.to_account_id,
          desc
        );

      const txnId = Number(insTxn.lastInsertRowid);

      // 3. Atomically update balances: Deduct from source, add to destination
      conn
        .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance - ? WHERE account_id = ?')
        .run(input.amount, input.from_account_id);
      conn
        .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance + ? WHERE account_id = ?')
        .run(input.amount, input.to_account_id);

      // 4. Double-Entry Posting (Contra Entry)
      const jvRes = conn
        .prepare(`
          INSERT INTO journal_entries (entry_number, entry_date, reference_number, txn_id, notes)
          VALUES (?, ?, ?, ?, ?)
        `)
        .run(`JV-${refNumber}`, input.transfer_date, refNumber, txnId, desc);

      const entryId = Number(jvRes.lastInsertRowid);

      // Map to chart of accounts
      const toAccId = input.to_account_id === 1 ? 1 : 2; // 1010 Cash or 1020 Bank
      const fromAccId = input.from_account_id === 1 ? 1 : 2;

      conn
        .prepare(`
          INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration)
          VALUES (?, ?, ?, 0, ?)
        `)
        .run(entryId, toAccId, input.amount, `Debit to ${toRow.account_name}`);

      conn
        .prepare(`
          INSERT INTO journal_entry_lines (entry_id, account_id, debit_amount, credit_amount, narration)
          VALUES (?, ?, 0, ?, ?)
        `)
        .run(entryId, fromAccId, input.amount, `Credit from ${fromRow.account_name}`);

      return { success: true, txn_id: txnId, ref_number: refNumber };
    });
  }

  public listCheques(filter?: { status?: number; direction?: 'INWARD' | 'OUTWARD'; party_id?: number }): ChequeRecord[] {
    const conn = this.getConn();
    const where: string[] = ['1=1'];
    const params: any[] = [];

    if (filter?.status) {
      where.push('c.status = ?');
      params.push(filter.status);
    }
    if (filter?.direction) {
      where.push('c.direction = ?');
      params.push(filter.direction);
    }
    if (filter?.party_id) {
      where.push('c.party_id = ?');
      params.push(filter.party_id);
    }

    const query = `
      SELECT 
        c.cheque_id,
        c.txn_id,
        c.party_id,
        n.full_name as party_name,
        c.cheque_number,
        c.cheque_date,
        c.bank_name,
        c.direction,
        c.amount,
        c.status,
        c.target_bank_id,
        b.account_name as target_bank_name,
        c.cleared_date,
        c.bounce_reason,
        c.created_at
      FROM kb_cheque_register c
      LEFT JOIN kb_names n ON c.party_id = n.name_id
      LEFT JOIN kb_bank_accounts b ON c.target_bank_id = b.account_id
      WHERE ${where.join(' AND ')}
      ORDER BY c.cheque_date DESC, c.cheque_id DESC
    `;

    const rows = conn.prepare(query).all(...params) as any[];
    return rows.map((r) => ({
      cheque_id: r.cheque_id,
      txn_id: r.txn_id,
      party_id: r.party_id,
      party_name: r.party_name || 'Counter Party',
      cheque_number: r.cheque_number,
      cheque_date: r.cheque_date,
      bank_name: r.bank_name || '',
      direction: r.direction,
      amount: Number(r.amount || 0),
      status: r.status as 1 | 2 | 3 | 4,
      target_bank_id: r.target_bank_id,
      target_bank_name: r.target_bank_name || '',
      cleared_date: r.cleared_date,
      bounce_reason: r.bounce_reason,
      created_at: r.created_at || '',
    }));
  }

  public updateChequeStatus(rawInput: UpdateChequeStatusInput): boolean {
    const input = UpdateChequeStatusSchema.parse(rawInput);
    const conn = this.getConn();

    return conn.transaction(() => {
      const cheque = conn
        .prepare('SELECT * FROM kb_cheque_register WHERE cheque_id = ?')
        .get(input.cheque_id) as any;
      if (!cheque) throw new Error(`Cheque ${input.cheque_id} not found`);

      const prevStatus = cheque.status;
      const newStatus = input.new_status;
      const targetBankId = input.target_bank_id || cheque.target_bank_id || 1;
      const clearedDate = input.cleared_date || new Date().toISOString().split('T')[0];

      // 1. Transitioning to CLEARED (3)
      if (newStatus === CHEQUE_STATUS_CLEARED && prevStatus !== CHEQUE_STATUS_CLEARED) {
        if (cheque.direction === 'INWARD') {
          // Increase target bank balance
          conn
            .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance + ? WHERE account_id = ?')
            .run(cheque.amount, targetBankId);
        } else {
          // Decrease target bank balance
          conn
            .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance - ? WHERE account_id = ?')
            .run(cheque.amount, targetBankId);
        }

        conn
          .prepare(`
            UPDATE kb_cheque_register 
            SET status = ?, target_bank_id = ?, cleared_date = ?, bounce_reason = NULL 
            WHERE cheque_id = ?
          `)
          .run(CHEQUE_STATUS_CLEARED, targetBankId, clearedDate, input.cheque_id);

        return true;
      }

      // 2. Transitioning to BOUNCED (4)
      if (newStatus === CHEQUE_STATUS_BOUNCED) {
        // If cheque was already cleared previously, reverse bank balance
        if (prevStatus === CHEQUE_STATUS_CLEARED) {
          if (cheque.direction === 'INWARD') {
            conn
              .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance - ? WHERE account_id = ?')
              .run(cheque.amount, targetBankId);
          } else {
            conn
              .prepare('UPDATE kb_bank_accounts SET current_balance = current_balance + ? WHERE account_id = ?')
              .run(cheque.amount, targetBankId);
          }
        }

        // Cheque bounced: Rollback party balance and linked invoices!
        if (cheque.direction === 'INWARD') {
          // Customer cheque bounced: Customer owes us again!
          if (cheque.party_id) {
            conn
              .prepare('UPDATE kb_names SET amount = amount + ? WHERE name_id = ?')
              .run(cheque.amount, cheque.party_id);
          }

          // Restore linked invoices if payment transaction exists
          if (cheque.txn_id) {
            const links = conn
              .prepare('SELECT invoice_txn_id, allocated_amount FROM kb_linked_transactions WHERE payment_txn_id = ?')
              .all(cheque.txn_id) as any[];

            for (const l of links) {
              const inv = conn
                .prepare('SELECT txn_balance_amount, txn_cash_amount, txn_total_amount FROM kb_transactions WHERE txn_id = ?')
                .get(l.invoice_txn_id) as any;

              if (inv) {
                const restoredBalance = Number(inv.txn_balance_amount || 0) + Number(l.allocated_amount || 0);
                const restoredPaid = Math.max(0, Number(inv.txn_cash_amount || 0) - Number(l.allocated_amount || 0));
                const restoredStatus = restoredBalance >= Number(inv.txn_total_amount || 0) ? TXN_STATUS_UNPAID : TXN_STATUS_PARTIAL;

                conn
                  .prepare('UPDATE kb_transactions SET txn_balance_amount = ?, txn_cash_amount = ?, txn_status = ? WHERE txn_id = ?')
                  .run(restoredBalance, restoredPaid, restoredStatus, l.invoice_txn_id);
              }
            }

            // Mark the payment transaction as cancelled
            conn
              .prepare('UPDATE kb_transactions SET txn_status = 4, txn_description = txn_description || " [CHEQUE BOUNCED]" WHERE txn_id = ?')
              .run(cheque.txn_id);
          }
        } else {
          // OUTWARD cheque bounced: We still owe supplier
          if (cheque.party_id) {
            conn
              .prepare('UPDATE kb_names SET amount = amount - ? WHERE name_id = ?')
              .run(cheque.amount, cheque.party_id);
          }

          if (cheque.txn_id) {
            const links = conn
              .prepare('SELECT invoice_txn_id, allocated_amount FROM kb_linked_transactions WHERE payment_txn_id = ?')
              .all(cheque.txn_id) as any[];

            for (const l of links) {
              const bill = conn
                .prepare('SELECT txn_balance_amount, txn_cash_amount, txn_total_amount FROM kb_transactions WHERE txn_id = ?')
                .get(l.invoice_txn_id) as any;

              if (bill) {
                const restoredBalance = Number(bill.txn_balance_amount || 0) + Number(l.allocated_amount || 0);
                const restoredPaid = Math.max(0, Number(bill.txn_cash_amount || 0) - Number(l.allocated_amount || 0));
                const restoredStatus = restoredBalance >= Number(bill.txn_total_amount || 0) ? TXN_STATUS_UNPAID : TXN_STATUS_PARTIAL;

                conn
                  .prepare('UPDATE kb_transactions SET txn_balance_amount = ?, txn_cash_amount = ?, txn_status = ? WHERE txn_id = ?')
                  .run(restoredBalance, restoredPaid, restoredStatus, l.invoice_txn_id);
              }
            }

            conn
              .prepare('UPDATE kb_transactions SET txn_status = 4, txn_description = txn_description || " [CHEQUE BOUNCED]" WHERE txn_id = ?')
              .run(cheque.txn_id);
          }
        }

        conn
          .prepare(`
            UPDATE kb_cheque_register 
            SET status = ?, bounce_reason = ? 
            WHERE cheque_id = ?
          `)
          .run(CHEQUE_STATUS_BOUNCED, input.bounce_reason || 'Cheque dishonored / funds insufficient', input.cheque_id);

        return true;
      }

      // 3. Mark as DEPOSITED or PENDING
      conn
        .prepare('UPDATE kb_cheque_register SET status = ?, target_bank_id = ? WHERE cheque_id = ?')
        .run(newStatus, targetBankId, input.cheque_id);

      return true;
    });
  }
}
