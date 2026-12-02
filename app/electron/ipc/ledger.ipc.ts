import { ipcMain } from 'electron';
import { LedgerRepository } from '../db/repositories/ledger.repo';
import { CreateAccountInput, CreateJournalEntryInput } from '../../src/types/ledger';

export function registerLedgerIPC(): void {
  const ledgerRepo = new LedgerRepository();

  ipcMain.handle('ledger:list-accounts', async () => {
    try {
      const accounts = ledgerRepo.listChartOfAccounts();
      return { success: true, accounts };
    } catch (err: any) {
      console.error('[IPC] ledger:list-accounts error:', err);
      return { success: false, error: err.message || 'Failed to list accounts' };
    }
  });

  ipcMain.handle('ledger:create-account', async (_event, input: CreateAccountInput) => {
    try {
      const account = ledgerRepo.createAccount(input);
      return { success: true, account };
    } catch (err: any) {
      console.error('[IPC] ledger:create-account error:', err);
      return { success: false, error: err.message || 'Failed to create account' };
    }
  });

  ipcMain.handle('ledger:update-account', async (_event, id: number, updates: Partial<CreateAccountInput>) => {
    try {
      const account = ledgerRepo.updateAccount(id, updates);
      return { success: true, account };
    } catch (err: any) {
      console.error('[IPC] ledger:update-account error:', err);
      return { success: false, error: err.message || 'Failed to update account' };
    }
  });

  ipcMain.handle('ledger:create-journal', async (_event, input: CreateJournalEntryInput) => {
    try {
      const entry = ledgerRepo.createManualJournalEntry(input);
      return { success: true, entry };
    } catch (err: any) {
      console.error('[IPC] ledger:create-journal error:', err);
      return { success: false, error: err.message || 'Failed to create journal entry' };
    }
  });

  ipcMain.handle('ledger:get-journal', async (_event, entryId: number) => {
    try {
      const entry = ledgerRepo.getJournalEntryById(entryId);
      return { success: true, entry };
    } catch (err: any) {
      console.error('[IPC] ledger:get-journal error:', err);
      return { success: false, error: err.message || 'Failed to fetch voucher' };
    }
  });

  ipcMain.handle('ledger:update-journal', async (_event, entryId: number, input: CreateJournalEntryInput) => {
    try {
      const entry = ledgerRepo.updateJournalEntry(entryId, input);
      return { success: true, entry };
    } catch (err: any) {
      console.error('[IPC] ledger:update-journal error:', err);
      return { success: false, error: err.message || 'Failed to update voucher' };
    }
  });

  ipcMain.handle('ledger:delete-journal', async (_event, entryId: number) => {
    try {
      const deleted = ledgerRepo.deleteJournalEntry(entryId);
      return { success: deleted };
    } catch (err: any) {
      console.error('[IPC] ledger:delete-journal error:', err);
      return { success: false, error: err.message || 'Failed to delete voucher' };
    }
  });

  ipcMain.handle('ledger:get-trial-balance', async (_event, asOfDate?: string, startDate?: string) => {
    try {
      const trialBalance = ledgerRepo.getTrialBalance(asOfDate, startDate);
      return { success: true, trialBalance };
    } catch (err: any) {
      console.error('[IPC] ledger:get-trial-balance error:', err);
      return { success: false, error: err.message || 'Failed to get trial balance' };
    }
  });

  ipcMain.handle('ledger:get-day-book', async (_event, dateRange?: any) => {
    try {
      const items = ledgerRepo.getDayBook(dateRange);
      return { success: true, items };
    } catch (err: any) {
      console.error('[IPC] ledger:get-day-book error:', err);
      return { success: false, error: err.message || 'Failed to get day book' };
    }
  });

  ipcMain.handle('ledger:get-account-ledger', async (_event, accountId: number, dateRange?: any) => {
    try {
      const ledger = ledgerRepo.getAccountLedger(accountId, dateRange);
      return { success: true, ledger };
    } catch (err: any) {
      console.error('[IPC] ledger:get-account-ledger error:', err);
      return { success: false, error: err.message || 'Failed to get account ledger' };
    }
  });

  ipcMain.handle('ledger:get-financial-statements', async (_event, startDate?: string, endDate?: string) => {
    try {
      const statements = ledgerRepo.getFinancialStatements(startDate, endDate);
      return { success: true, statements };
    } catch (err: any) {
      console.error('[IPC] ledger:get-financial-statements error:', err);
      return { success: false, error: err.message || 'Failed to load financial statements' };
    }
  });

  ipcMain.handle('ledger:get-bank-reconciliation', async (_event, accountId: number, asOfDate?: string) => {
    try {
      const reconciliation = ledgerRepo.getBankReconciliation(accountId, asOfDate);
      return { success: true, reconciliation };
    } catch (err: any) {
      console.error('[IPC] ledger:get-bank-reconciliation error:', err);
      return { success: false, error: err.message || 'Failed to load bank reconciliation' };
    }
  });

  ipcMain.handle(
    'ledger:reconcile-bank-lines',
    async (_event, updates: Array<{ line_id: number; reconciled_date: string | null; bank_ref_no?: string }>) => {
      try {
        const count = ledgerRepo.reconcileBankLines(updates);
        return { success: true, count };
      } catch (err: any) {
        console.error('[IPC] ledger:reconcile-bank-lines error:', err);
        return { success: false, error: err.message || 'Failed to reconcile lines' };
      }
    }
  );

  ipcMain.handle('ledger:list-audit-logs', async (_event, filter?: any) => {
    try {
      const logs = ledgerRepo.listAuditLogs(filter);
      return { success: true, logs };
    } catch (err: any) {
      console.error('[IPC] ledger:list-audit-logs error:', err);
      return { success: false, error: err.message || 'Failed to load audit logs' };
    }
  });
}
