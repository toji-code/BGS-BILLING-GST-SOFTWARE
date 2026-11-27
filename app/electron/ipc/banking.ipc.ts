import { ipcMain } from 'electron';
import { BankingRepository } from '../db/repositories/banking.repo';
import { LoanRepository } from '../db/repositories/loan.repo';
import {
  CreateBankAccountInput,
  UpdateBankAccountInput,
  AdjustCashInput,
  BankTransferInput,
  UpdateChequeStatusInput,
} from '../../src/types/banking';

export function registerBankingIPC(): void {
  const bankingRepo = new BankingRepository();
  const loanRepo = new LoanRepository();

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
      return { success: true, result };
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

  // --- LOAN ACCOUNTS ---
  ipcMain.handle('banking:list-loans', async () => {
    try {
      const loans = loanRepo.listLoans();
      return { success: true, loans };
    } catch (err: any) {
      console.error('[IPC] banking:list-loans error:', err);
      return { success: false, error: err.message || 'Failed to list loans' };
    }
  });

  ipcMain.handle('banking:get-loan', async (_event, loanId: number) => {
    try {
      const loan = loanRepo.getLoan(loanId);
      return { success: true, loan };
    } catch (err: any) {
      console.error('[IPC] banking:get-loan error:', err);
      return { success: false, error: err.message || 'Failed to get loan' };
    }
  });

  ipcMain.handle('banking:create-loan', async (_event, input: any) => {
    try {
      const loan = loanRepo.createLoan(input);
      return { success: true, loan };
    } catch (err: any) {
      console.error('[IPC] banking:create-loan error:', err);
      return { success: false, error: err.message || 'Failed to create loan' };
    }
  });

  ipcMain.handle('banking:record-loan-payment', async (_event, input: any) => {
    try {
      const loan = loanRepo.recordPayment(input);
      return { success: true, loan };
    } catch (err: any) {
      console.error('[IPC] banking:record-loan-payment error:', err);
      return { success: false, error: err.message || 'Failed to record loan payment' };
    }
  });

  ipcMain.handle('banking:delete-loan', async (_event, loanId: number) => {
    try {
      const ok = loanRepo.deleteLoan(loanId);
      return { success: ok };
    } catch (err: any) {
      console.error('[IPC] banking:delete-loan error:', err);
      return { success: false, error: err.message || 'Failed to delete loan' };
    }
  });

  // --- FIXED ASSETS ---
  ipcMain.handle('banking:list-fixed-assets', async () => {
    try {
      const assets = loanRepo.listFixedAssets();
      return { success: true, assets };
    } catch (err: any) {
      console.error('[IPC] banking:list-fixed-assets error:', err);
      return { success: false, error: err.message || 'Failed to list fixed assets' };
    }
  });

  ipcMain.handle('banking:create-fixed-asset', async (_event, input: any) => {
    try {
      const asset = loanRepo.createFixedAsset(input);
      return { success: true, asset };
    } catch (err: any) {
      console.error('[IPC] banking:create-fixed-asset error:', err);
      return { success: false, error: err.message || 'Failed to create fixed asset' };
    }
  });

  ipcMain.handle('banking:delete-fixed-asset', async (_event, assetId: number) => {
    try {
      const ok = loanRepo.deleteFixedAsset(assetId);
      return { success: ok };
    } catch (err: any) {
      console.error('[IPC] banking:delete-fixed-asset error:', err);
      return { success: false, error: err.message || 'Failed to delete fixed asset' };
    }
  });
}
