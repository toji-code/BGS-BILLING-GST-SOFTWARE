import { ipcMain } from 'electron';
import { GoogleCloudService } from '../services/google-cloud.service';
import { CompanyManager } from '../main/company-manager';

export function registerGoogleIPC(companyManager: CompanyManager): void {
  ipcMain.handle('google:getStatus', async () => {
    try {
      return GoogleCloudService.getUserStatus();
    } catch (err: any) {
      console.error('[IPC] google:getStatus error:', err);
      return { isConnected: false, error: err.message };
    }
  });

  ipcMain.handle('google:requestOtp', async (_event, email: string) => {
    try {
      return await GoogleCloudService.requestOtp(email);
    } catch (err: any) {
      console.error('[IPC] google:requestOtp error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('google:verifyOtp', async (_event, email: string, otp: string) => {
    try {
      return await GoogleCloudService.verifyOtp(email, otp, companyManager);
    } catch (err: any) {
      console.error('[IPC] google:verifyOtp error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('google:logout', async () => {
    try {
      return GoogleCloudService.logout();
    } catch (err: any) {
      console.error('[IPC] google:logout error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('google:createBackup', async (_event, passphrase?: string) => {
    try {
      const backup = await GoogleCloudService.createCloudBackup(companyManager, passphrase);
      return { success: true, backup };
    } catch (err: any) {
      console.error('[IPC] google:createBackup error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('google:listBackups', async () => {
    try {
      const backups = await GoogleCloudService.listCloudBackups(companyManager);
      return { success: true, backups };
    } catch (err: any) {
      console.error('[IPC] google:listBackups error:', err);
      return { success: false, backups: [], error: err.message };
    }
  });

  ipcMain.handle('google:restoreBackup', async (_event, fileName: string, passphrase?: string) => {
    try {
      return await GoogleCloudService.restoreCloudBackup(fileName, companyManager, passphrase);
    } catch (err: any) {
      console.error('[IPC] google:restoreBackup error:', err);
      return { success: false, error: err.message };
    }
  });
}
