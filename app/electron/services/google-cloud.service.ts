import { CompanyManager } from '../main/company-manager';
import { SecureVaultService } from './secure-vault.service';
import { GoogleOAuthService } from './google-oauth.service';
import { ActivityLoggerService } from './activity-logger.service';
import {
  GoogleDriveBackupService,
  DriveBackupItem,
  DriveAccountQuota,
  DRIVE_BACKUP_FOLDER_NAME,
} from './google-drive-backup.service';

export interface GoogleCloudUser {
  email: string;
  name: string;
  picture?: string;
  connectedAt: string;
  autoBackupEnabled: boolean;
  backupOnClose: boolean;
  backupFrequency: 'EVERY_6_HOURS' | 'DAILY' | 'WEEKLY' | 'HOURLY' | 'ON_SAVE';
  retentionLimit?: number;
  lastSyncedAt?: string;
  driveFolderId?: string;
}

export type GoogleDriveBackupFile = DriveBackupItem;

export class GoogleCloudService {
  public static getUserStatus(): {
    isConnected: boolean;
    hasOAuthClient: boolean;
    oauthClientId?: string;
    smtpConfigured: boolean;
    user?: GoogleCloudUser;
  } {
    const client = SecureVaultService.getGoogleOAuthClient();
    const tokens = SecureVaultService.getGoogleTokens();
    const settings = SecureVaultService.getDriveBackupSettings();
    const smtp = SecureVaultService.getSmtpConfig();

    if (!tokens || !tokens.email) {
      return {
        isConnected: false,
        hasOAuthClient: Boolean(client?.clientId),
        oauthClientId: client?.clientId,
        smtpConfigured: Boolean(smtp),
      };
    }

    return {
      isConnected: true,
      hasOAuthClient: Boolean(client?.clientId),
      oauthClientId: client?.clientId,
      smtpConfigured: Boolean(smtp),
      user: {
        email: tokens.email,
        name: tokens.name,
        picture: tokens.picture,
        connectedAt: tokens.connectedAt,
        autoBackupEnabled: settings.autoBackupEnabled,
        backupOnClose: settings.backupOnClose,
        backupFrequency: settings.backupFrequency,
        retentionLimit: settings.retentionLimit ?? 10,
        lastSyncedAt: settings.lastSyncedAt,
        driveFolderId: settings.driveFolderId || DRIVE_BACKUP_FOLDER_NAME,
      },
    };
  }

  public static async connectWithOAuth(): Promise<{ success: boolean; user?: GoogleCloudUser; error?: string }> {
    const bundle = await GoogleOAuthService.startGoogleOAuthFlow();
    await GoogleDriveBackupService.ensureBackupFolder(bundle.access_token).catch(() => undefined);
    const status = this.getUserStatus();
    ActivityLoggerService.log({
      actionType: 'AUTH',
      moduleName: 'Sync & Accounts',
      description: `Connected Google Account (${bundle.email}) for Google Drive Sync`,
      entityType: 'google_account',
      entityId: bundle.email,
    });
    return { success: true, user: status.user };
  }

  public static logout(): { success: boolean } {
    const tokens = SecureVaultService.getGoogleTokens();
    GoogleOAuthService.logoutGoogle();
    ActivityLoggerService.log({
      actionType: 'AUTH',
      moduleName: 'Sync & Accounts',
      description: `Disconnected Google Account (${tokens?.email || 'Unknown'})`,
      entityType: 'google_account',
      entityId: tokens?.email || '',
    });
    return { success: true };
  }

  public static async deleteCloudBackup(fileId: string): Promise<{ success: boolean }> {
    return GoogleDriveBackupService.deleteDriveBackup(fileId);
  }

  public static async getQuota(): Promise<DriveAccountQuota | null> {
    return GoogleDriveBackupService.getDriveQuota();
  }

  public static async createCloudBackup(
    companyManager: CompanyManager,
    passphrase = 'bgs-cloud-vault'
  ): Promise<GoogleDriveBackupFile> {
    return GoogleDriveBackupService.uploadBackupToDrive(companyManager, passphrase);
  }

  public static async listCloudBackups(): Promise<GoogleDriveBackupFile[]> {
    return GoogleDriveBackupService.listDriveBackups();
  }

  public static async restoreCloudBackup(
    fileIdOrName: string,
    companyManager: CompanyManager,
    passphrase = 'bgs-cloud-vault'
  ): Promise<{ success: boolean; message: string }> {
    return GoogleDriveBackupService.restoreFromDriveBackup(fileIdOrName, companyManager, passphrase);
  }
}
