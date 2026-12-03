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

  ipcMain.handle(
    'tax:createCode',
    async (_, payload: { name: string; rate: number; isCess?: boolean }) => {
      try {
        const taxCode = repo.createCustomTaxCode(payload);
        return { success: true, taxCode };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
  );

  ipcMain.handle('tax:toggleCode', async (_, taxCodeId: number, isActive: boolean) => {
    try {
      const updated = repo.toggleTaxCodeStatus(taxCodeId, isActive);
      return { success: updated };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    }
  });
}
