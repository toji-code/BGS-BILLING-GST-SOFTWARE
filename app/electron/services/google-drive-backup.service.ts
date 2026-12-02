import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { CompanyManager } from '../main/company-manager';
import { BackupVaultService } from './backup-vault.service';
import { SecureVaultService } from './secure-vault.service';
import { ActivityLoggerService } from './activity-logger.service';

export const DRIVE_BACKUP_FOLDER_NAME = 'BGS_Billing_Backups';

export interface DriveBackupItem {
  id: string;
  fileName: string;
  createdTime: string;
  sizeBytes: number;
  companyName: string;
  sha256?: string;
}

export interface DriveAccountQuota {
  limitBytes: number;
  usageBytes: number;
  usageInDriveBytes: number;
  emailAddress?: string;
  displayName?: string;
}

/**
 * Constructs an RFC 2387 multipart/related payload for Google Drive v3 uploads.
 */
export function buildDriveMultipartBody(
  metadata: Record<string, any>,
  fileBuffer: Buffer,
  contentType = 'application/octet-stream',
  boundary = `bgs_boundary_${crypto.randomBytes(12).toString('hex')}`
): { boundary: string; body: Buffer } {
  const part1 = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\nContent-Type: ${contentType}\r\n\r\n`,
    'utf-8'
  );
  const closing = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
  return {
    boundary,
    body: Buffer.concat([part1, fileBuffer, closing]),
  };
}

export class GoogleDriveBackupService {
  /**
   * Finds or creates the dedicated BGS_Billing_Backups folder in Google Drive.
   */
  public static async ensureBackupFolder(accessToken?: string): Promise<string> {
    const token = accessToken || (await SecureVaultService.getValidGoogleAccessToken());
    const settings = SecureVaultService.getDriveBackupSettings();

    if (settings.driveFolderId) {
      try {
        const verifyRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(settings.driveFolderId)}?fields=id,trashed`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (verifyRes.ok) {
          const verified = (await verifyRes.json()) as any;
          if (verified?.id && !verified.trashed) {
            return verified.id;
          }
        }
      } catch {
        // Re-query folder below
      }
    }

    const q = `name = '${DRIVE_BACKUP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
    const listUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`;
    const listRes = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listJson = (await listRes.json()) as any;
    if (!listRes.ok) {
      throw new Error(listJson?.error?.message || `Failed to query Google Drive folder (HTTP ${listRes.status})`);
    }

    if (Array.isArray(listJson.files) && listJson.files.length > 0) {
      const folderId = listJson.files[0].id as string;
      SecureVaultService.updateDriveBackupSettings({ driveFolderId: folderId });
      return folderId;
    }

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: DRIVE_BACKUP_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    });
    const createJson = (await createRes.json()) as any;
    if (!createRes.ok || !createJson.id) {
      throw new Error(createJson?.error?.message || 'Failed to create BGS_Billing_Backups folder in Google Drive.');
    }

    SecureVaultService.updateDriveBackupSettings({ driveFolderId: createJson.id });
    return createJson.id as string;
  }

  /**
   * Fetches Google Drive user info & live quota telemetry.
   */
  public static async getDriveQuota(): Promise<DriveAccountQuota | null> {
    const token = await SecureVaultService.getValidGoogleAccessToken();
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress),storageQuota(limit,usage,usageInDrive)',
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    return {
      limitBytes: Number(json?.storageQuota?.limit || 0),
      usageBytes: Number(json?.storageQuota?.usage || 0),
      usageInDriveBytes: Number(json?.storageQuota?.usageInDrive || 0),
      emailAddress: json?.user?.emailAddress,
      displayName: json?.user?.displayName,
    };
  }

  /**
   * Creates an AES-256-GCM .bgsbak snapshot of the active company SQLite database
   * and uploads it directly to Google Drive via multipart/related API v3.
   */
  public static async uploadBackupToDrive(
    companyManager: CompanyManager,
    passphrase = 'bgs-cloud-vault'
  ): Promise<DriveBackupItem> {
    const token = await SecureVaultService.getValidGoogleAccessToken();
    const folderId = await this.ensureBackupFolder(token);

    const meta = await BackupVaultService.createEncryptedBackup(
      { passphrase, notes: 'Live Google Drive Cloud Backup' },
      companyManager
    );

    const fileBuffer = fs.readFileSync(meta.filePath);
    const driveMetadata = {
      name: meta.fileName,
      parents: [folderId],
      mimeType: 'application/octet-stream',
      appProperties: {
        companyName: meta.companyName.slice(0, 64),
        companyId: meta.companyId,
        sha256: meta.checksumSha256,
        appVersion: '1.0.0',
        createdAt: meta.createdAt,
      },
    };

    const { boundary, body } = buildDriveMultipartBody(driveMetadata, fileBuffer);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,size,createdTime,appProperties',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: new Uint8Array(body),
      }
    );

    const uploaded = (await uploadRes.json()) as any;
    if (!uploadRes.ok || !uploaded.id) {
      throw new Error(uploaded?.error?.message || `Google Drive upload failed (HTTP ${uploadRes.status})`);
    }

    const syncedAt = new Date().toISOString();
    const settings = SecureVaultService.updateDriveBackupSettings({ lastSyncedAt: syncedAt });

    // Retention cleanup on Google Drive
    const retention = Number(settings.retentionLimit || 10);
    if (retention > 0) {
      try {
        const allDriveBackups = await this.listDriveBackups();
        if (allDriveBackups.length > retention) {
          const extras = allDriveBackups.slice(retention);
          for (const extra of extras) {
            await this.deleteDriveBackup(extra.id, token).catch(() => undefined);
          }
        }
      } catch {
        // Ignore retention pruning error
      }
    }

    ActivityLoggerService.log({
      actionType: 'BACKUP',
      moduleName: 'Sync & Accounts',
      description: `Uploaded encrypted backup "${uploaded.name || meta.fileName}" to Google Drive`,
      entityType: 'backup',
      entityId: uploaded.id,
    });

    return {
      id: uploaded.id,
      fileName: uploaded.name || meta.fileName,
      createdTime: uploaded.createdTime || meta.createdAt,
      sizeBytes: Number(uploaded.size || fileBuffer.length),
      companyName: uploaded.appProperties?.companyName || meta.companyName,
      sha256: uploaded.appProperties?.sha256 || meta.checksumSha256,
    };
  }

  public static async deleteDriveBackup(fileId: string, accessToken?: string): Promise<{ success: boolean }> {
    const token = accessToken || (await SecureVaultService.getValidGoogleAccessToken());
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok && res.status !== 204) {
      const json = (await res.json().catch(() => ({}))) as any;
      throw new Error(json?.error?.message || `Failed to delete Drive backup (HTTP ${res.status})`);
    }
    ActivityLoggerService.log({
      actionType: 'DELETE',
      moduleName: 'Sync & Accounts',
      description: `Deleted cloud backup snapshot (Drive ID: ${fileId}) from Google Drive`,
      entityType: 'backup',
      entityId: fileId,
    });
    return { success: true };
  }

  /**
   * Lists live backup files stored inside BGS_Billing_Backups on Google Drive.
   */
  public static async listDriveBackups(): Promise<DriveBackupItem[]> {
    const token = await SecureVaultService.getValidGoogleAccessToken();
    const folderId = await this.ensureBackupFolder(token);

    const q = `'${folderId}' in parents and trashed = false`;
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=createdTime%20desc&fields=files(id,name,size,createdTime,appProperties)&pageSize=50`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = (await res.json()) as any;
    if (!res.ok) {
      throw new Error(json?.error?.message || `Failed to list Google Drive backups (HTTP ${res.status})`);
    }

    const files = Array.isArray(json.files) ? json.files : [];
    return files.map((f: any) => ({
      id: f.id,
      fileName: f.name,
      createdTime: f.createdTime,
      sizeBytes: Number(f.size || 0),
      companyName: f.appProperties?.companyName || 'Company Snapshot',
      sha256: f.appProperties?.sha256,
    }));
  }

  /**
   * Downloads a backup file from Google Drive, verifies AES-256-GCM integrity + SHA-256,
   * takes a pre-restore local safety snapshot, and restores the company SQLite database.
   */
  public static async restoreFromDriveBackup(
    fileIdOrName: string,
    companyManager: CompanyManager,
    passphrase = 'bgs-cloud-vault'
  ): Promise<{ success: boolean; message: string; checksumSha256?: string }> {
    const token = await SecureVaultService.getValidGoogleAccessToken();
    const backups = await this.listDriveBackups();
    const target = backups.find((b) => b.id === fileIdOrName || b.fileName === fileIdOrName);
    const fileId = target?.id || fileIdOrName;

    // Download binary .bgsbak from Drive
    const downloadRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!downloadRes.ok) {
      throw new Error(`Failed to download backup from Google Drive (HTTP ${downloadRes.status})`);
    }

    const downloadedBuffer = Buffer.from(await downloadRes.arrayBuffer());
    const tempPath = path.join(companyManager.getBackupsDir(), `_tmp_drive_restore_${Date.now()}.bgsbak`);

    try {
      // Take automatic local pre-restore safety snapshot first
      await BackupVaultService.createEncryptedBackup(
        { passphrase, notes: 'Pre-Google Drive Restore Safety Snapshot' },
        companyManager
      );

      fs.writeFileSync(tempPath, downloadedBuffer);

      const restoreRes = await BackupVaultService.restoreEncryptedBackup(
        { backupFilePath: tempPath, passphrase },
        companyManager
      );

      if (!restoreRes.success) {
        throw new Error(restoreRes.error || 'Backup decryption or SQLite integrity verification failed.');
      }

      if (target?.sha256 && restoreRes.checksumSha256 && target.sha256 !== restoreRes.checksumSha256) {
        throw new Error('SHA-256 checksum mismatch between Drive metadata and restored database.');
      }

      ActivityLoggerService.log({
        actionType: 'BACKUP',
        moduleName: 'Sync & Accounts',
        description: `Restored company database from Google Drive snapshot "${target?.fileName || fileId}"`,
        entityType: 'backup',
        entityId: fileId,
      });

      return {
        success: true,
        checksumSha256: restoreRes.checksumSha256,
        message: `Successfully restored database from Google Drive file "${target?.fileName || fileId}" (Safety snapshot created).`,
      };
    } finally {
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath);
        } catch {
          // ignore cleanup failure
        }
      }
    }
  }
}
