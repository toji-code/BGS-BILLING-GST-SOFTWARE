import { ipcMain } from 'electron';
import { UtilitiesRepository } from '../db/repositories/utilities.repo';

export function registerUtilitiesIPC(): void {
  const repo = new UtilitiesRepository();

  ipcMain.handle('utilities:getRecycleBin', async () => {
    try {
      const data = repo.getRecycleBin();
      return { success: true, data };
    } catch (err: any) {
      console.error('[IPC] utilities:getRecycleBin error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('utilities:restore', async (_, entityType: 'transaction' | 'item' | 'party', id: number) => {
    try {
      const ok = repo.restoreFromRecycleBin(entityType, id);
      return { success: ok };
    } catch (err: any) {
      console.error('[IPC] utilities:restore error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('utilities:purge', async (_, entityType: 'transaction' | 'item' | 'party', id: number) => {
    try {
      const ok = repo.purgeFromRecycleBin(entityType, id);
      return { success: ok };
    } catch (err: any) {
      console.error('[IPC] utilities:purge error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('utilities:verifyData', async () => {
    try {
      const report = repo.verifyData();
      return { success: true, report };
    } catch (err: any) {
      console.error('[IPC] utilities:verifyData error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('utilities:autoFix', async () => {
    try {
      const result = repo.autoFixDataIssues();
      return { success: true, ...result };
    } catch (err: any) {
      console.error('[IPC] utilities:autoFix error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('utilities:closeYear', async (_, closingDate: string) => {
    try {
      const result = repo.closeFinancialYear(closingDate);
      return { success: true, ...result };
    } catch (err: any) {
      console.error('[IPC] utilities:closeYear error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });
}
