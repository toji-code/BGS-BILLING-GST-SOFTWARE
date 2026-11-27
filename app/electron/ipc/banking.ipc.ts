import { ipcMain } from 'electron';
import { BankingRepository } from '../db/repositories/banking.repo';
import {
  CreateBankAccountInput,
  UpdateBankAccountInput,
  AdjustCashInput,
  BankTransferInput,
  UpdateChequeStatusInput,
} from '../../src/types/banking';

export function registerBankingIPC(): void {
  const bankingRepo = new BankingRepository();

  ipcMain.handle('banking:list-accounts', async () => {
    try {
      const accounts = bankingRepo.listBankAccounts();
      return { success: true, accounts };
    } catch (err: any) {
      console.error('[IPC] banking:list-accounts error:', err);
      return { success: false, error: err.message || 'Failed to list bank accounts' };
    }
  });

  ipcMain.handle('banking:create-account', async (_event, input: CreateBankAccountInput) => {
    try {
      const account = bankingRepo.createBankAccount(input);
      return { success: true, account };
    } catch (err: any) {
      console.error('[IPC] banking:create-account error:', err);
      return { success: false, error: err.message || 'Failed to create bank account' };
    }
  });

  ipcMain.handle('banking:update-account', async (_event, id: number, input: UpdateBankAccountInput) => {
    try {
      const account = bankingRepo.updateBankAccount(id, input);
      return { success: true, account };
    } catch (err: any) {
      console.error('[IPC] banking:update-account error:', err);
      return { success: false, error: err.message || 'Failed to update bank account' };
    }
  });

  ipcMain.handle('banking:get-cash-summary', async () => {
    try {
      const summary = bankingRepo.getCashRegisterSummary();
      return { success: true, summary };
    } catch (err: any) {
      console.error('[IPC] banking:get-cash-summary error:', err);
      return { success: false, error: err.message || 'Failed to get cash summary' };
    }
  });

  ipcMain.handle('banking:adjust-cash', async (_event, input: AdjustCashInput) => {
    try {
      const adjustment = bankingRepo.adjustCash(input);
      return { success: true, adjustment };
    } catch (err: any) {
      console.error('[IPC] banking:adjust-cash error:', err);
      return { success: false, error: err.message || 'Failed to adjust cash' };
    }
  });

  ipcMain.handle('banking:transfer', async (_event, input: BankTransferInput) => {
    try {
      const result = bankingRepo.transferBankToBank(input);
      return { ...result };
    } catch (err: any) {
      console.error('[IPC] banking:transfer error:', err);
      return { success: false, error: err.message || 'Failed to transfer funds' };
    }
  });

  ipcMain.handle('banking:list-cheques', async (_event, filter?: any) => {
    try {
      const cheques = bankingRepo.listCheques(filter);
      return { success: true, cheques };
    } catch (err: any) {
      console.error('[IPC] banking:list-cheques error:', err);
      return { success: false, error: err.message || 'Failed to list cheques' };
    }
  });

  ipcMain.handle('banking:update-cheque-status', async (_event, input: UpdateChequeStatusInput) => {
    try {
      const ok = bankingRepo.updateChequeStatus(input);
      return { success: ok };
    } catch (err: any) {
      console.error('[IPC] banking:update-cheque-status error:', err);
      return { success: false, error: err.message || 'Failed to update cheque status' };
    }
  });
}
