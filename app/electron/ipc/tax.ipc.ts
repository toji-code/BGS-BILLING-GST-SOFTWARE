import { ipcMain } from 'electron';
import { TaxRepository } from '../db/repositories/tax.repo';

export function registerTaxIPC(): void {
  const repo = new TaxRepository();

  ipcMain.handle('tax:listCodes', async () => {
    try {
      return repo.listTaxCodes();
    } catch (err: any) {
      console.error('[IPC] tax:listCodes error:', err);
      return [];
    }
  });

  ipcMain.handle('tax:listMappings', async () => {
    try {
      return repo.listTaxMappings();
    } catch (err: any) {
      console.error('[IPC] tax:listMappings error:', err);
      return [];
    }
  });

  ipcMain.handle('tax:getBreakdown', async (_, taxId: number, isInterState = false) => {
    try {
      return repo.getTaxBreakdown(taxId, isInterState);
    } catch (err: any) {
      console.error(`[IPC] tax:getBreakdown(${taxId}) error:`, err);
      return null;
    }
  });
}
