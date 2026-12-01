import { ipcMain } from 'electron';
import { CompanyManager } from '../main/company-manager';
import { CloseFiscalYearInput, CompanyProfile } from '../../src/types/company';
import { CompanyRepository } from '../db/repositories/company.repo';

export function registerCompanyIPC(companyManager: CompanyManager): void {
  ipcMain.handle('company:list', async () => {
    return companyManager.listCompanies();
  });

  ipcMain.handle('company:getActive', async () => {
    return companyManager.getActiveCompany();
  });

  ipcMain.handle('company:getProfile', async () => {
    try {
      const repo = new CompanyRepository();
      const profile = repo.getProfile();
      return { success: true, profile };
    } catch (err: any) {
      console.error('[IPC] company:getProfile error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('company:updateProfile', async (_, profile: CompanyProfile) => {
    try {
      const repo = new CompanyRepository();
      const saved = repo.saveProfile(profile);
      return { success: true, profile: saved };
    } catch (err: any) {
      console.error('[IPC] company:updateProfile error:', err);
      return { success: false, error: err.message || String(err) };
    }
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

  ipcMain.handle('company:closeFiscalYear', async (_, input: CloseFiscalYearInput) => {
    try {
      return await companyManager.closeFiscalYearAndRollover(input);
    } catch (err: any) {
      console.error('[IPC] company:closeFiscalYear error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('company:renameFiscalYear', async (_, companyId: string, newLabel: string) => {
    try {
      const company = companyManager.renameFiscalYear(companyId, newLabel);
      return { success: true, company };
    } catch (err: any) {
      console.error('[IPC] company:renameFiscalYear error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('company:setFiscalYearArchived', async (_, companyId: string, archived: boolean) => {
    try {
      const company = companyManager.setFiscalYearArchived(companyId, archived);
      return { success: true, company };
    } catch (err: any) {
      console.error('[IPC] company:setFiscalYearArchived error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('company:deleteFiscalYear', async (_, companyId: string) => {
    try {
      const res = await companyManager.deleteFiscalYear(companyId);
      return { success: true, ...res };
    } catch (err: any) {
      console.error('[IPC] company:deleteFiscalYear error:', err);
      return { success: false, error: err.message || String(err) };
    }
  });
}
