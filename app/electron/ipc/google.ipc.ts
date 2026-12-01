import { ipcMain } from 'electron';
import { GoogleCloudService } from '../services/google-cloud.service';
import { SecureVaultService, SmtpConfig } from '../services/secure-vault.service';
import { CompanyManager } from '../main/company-manager';

export function registerGoogleIPC(companyManager: CompanyManager): void {
  ipcMain.handle('google:getStatus', async () => {
    try {
      return GoogleCloudService.getUserStatus();
    } catch (err: any) {
      console.error('[IPC] google:getStatus error:', err);
      return { isConnected: false, hasOAuthClient: false, smtpConfigured: false, error: err.message };
    }
  });

  ipcMain.handle('google:setOAuthConfig', async (_event, config: { clientId: string; clientSecret?: string } | null) => {
    try {
      SecureVaultService.setGoogleOAuthClient(config);
      return { success: true, status: GoogleCloudService.getUserStatus() };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('google:getOAuthConfig', async () => {
    try {
      const client = SecureVaultService.getGoogleOAuthClient();
      return {
        success: true,
        clientId: client?.clientId || '',
        hasClientSecret: Boolean(client?.clientSecret),
      };
    } catch (err: any) {
      return { success: false, clientId: '', hasClientSecret: false, error: err.message };
    }
  });

  ipcMain.handle('google:setSmtpConfig', async (_event, config: SmtpConfig | null) => {
    try {
      SecureVaultService.setSmtpConfig(config);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('google:getSmtpConfig', async () => {
    try {
      const smtp = SecureVaultService.getSmtpConfig();
      if (!smtp) return { success: true, configured: false };
      return {
        success: true,
        configured: true,
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        user: smtp.user,
        fromName: smtp.fromName || 'BGS Billing Security',
      };
    } catch (err: any) {
      return { success: false, configured: false, error: err.message };
    }
  });

  ipcMain.handle('google:connectOAuth', async () => {
    try {
      return await GoogleCloudService.connectWithOAuth();
    } catch (err: any) {
      console.error('[IPC] google:connectOAuth error:', err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('google:getQuota', async () => {
    try {
      const quota = await GoogleCloudService.getQuota();
      return { success: true, quota };
    } catch (err: any) {
      return { success: false, quota: null, error: err.message };
    }
  });

  ipcMain.handle(
    'google:updateBackupSettings',
    async (
      _event,
      partial: { autoBackupEnabled?: boolean; backupOnClose?: boolean; backupFrequency?: 'DAILY' | 'HOURLY' | 'ON_SAVE' }
    ) => {
      try {
        const settings = SecureVaultService.updateDriveBackupSettings(partial);
        return { success: true, settings };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }
  );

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
      const backups = await GoogleCloudService.listCloudBackups();
      return { success: true, backups };
    } catch (err: any) {
      console.error('[IPC] google:listBackups error:', err);
      return { success: false, backups: [], error: err.message };
    }
  });

  ipcMain.handle('google:restoreBackup', async (_event, fileIdOrName: string, passphrase?: string) => {
    try {
      return await GoogleCloudService.restoreCloudBackup(fileIdOrName, companyManager, passphrase);
    } catch (err: any) {
      console.error('[IPC] google:restoreBackup error:', err);
      return { success: false, error: err.message };
    }
  });
}
