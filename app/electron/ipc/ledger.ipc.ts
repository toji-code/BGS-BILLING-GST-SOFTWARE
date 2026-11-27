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

  ipcMain.handle('ledger:create-journal', async (_event, input: CreateJournalEntryInput) => {
    try {
      const entry = ledgerRepo.createManualJournalEntry(input);
      return { success: true, entry };
    } catch (err: any) {
      console.error('[IPC] ledger:create-journal error:', err);
      return { success: false, error: err.message || 'Failed to create journal entry' };
    }
  });

  ipcMain.handle('ledger:get-trial-balance', async (_event, asOfDate?: string) => {
    try {
      const trialBalance = ledgerRepo.getTrialBalance(asOfDate);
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
}
