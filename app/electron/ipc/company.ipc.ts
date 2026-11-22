import { ipcMain } from 'electron';
import { CompanyManager } from '../main/company-manager';
import { CompanyProfile } from '../../src/types/company';

export function registerCompanyIPC(companyManager: CompanyManager): void {
  ipcMain.handle('company:list', async () => {
    return companyManager.listCompanies();
  });

  ipcMain.handle('company:getActive', async () => {
    return companyManager.getActiveCompany();
  });

  ipcMain.handle('company:create', async (_, profile: CompanyProfile) => {
    try {
      const company = await companyManager.createCompany(profile);
      return { success: true, company };
    } catch (err: any) {
      console.error('[IPC] company:create error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('company:switch', async (_, companyId: string) => {
    try {
      const company = await companyManager.switchCompany(companyId);
      return { success: true, company };
    } catch (err: any) {
      console.error('[IPC] company:switch error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('company:backup', async () => {
    try {
      const backupPath = await companyManager.backupActiveCompany();
      return { success: true, backupPath };
    } catch (err: any) {
      console.error('[IPC] company:backup error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });
}
