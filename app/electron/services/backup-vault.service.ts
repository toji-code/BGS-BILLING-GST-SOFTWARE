import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { CompanyManager } from '../main/company-manager';
import { getDatabaseConnection } from '../db/connection';
import { ActivityLoggerService } from './activity-logger.service';
import {
  BackupVersionMeta,
  BackupManifest,
  CreateBackupOptions,
  RestoreBackupOptions,
  RestoreBackupResult,
} from '../../src/types/migration';

const MAGIC_HEADER = Buffer.from('BGSBAK01', 'utf-8'); // 8 bytes
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const MAX_BACKUP_VERSIONS = 10;

export class BackupVaultService {
  private static getManifestPath(companyManager: CompanyManager): string {
    return path.join(companyManager.getBackupsDir(), 'backups_manifest.json');
  }

  private static loadManifest(companyManager: CompanyManager): BackupManifest {
    const manifestPath = this.getManifestPath(companyManager);
    if (fs.existsSync(manifestPath)) {
      try {
        const raw = fs.readFileSync(manifestPath, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          lastBackupAt: parsed.lastBackupAt || '',
          totalVersions: parsed.totalVersions || parsed.versions?.length || 0,
          versions: parsed.versions || [],
        };
      } catch (err) {
        console.error('[BackupVaultService] Error loading manifest:', err);
      }
    }
    return { versions: [], lastBackupAt: '', totalVersions: 0 };
  }

  private static saveManifest(manifest: BackupManifest, companyManager: CompanyManager): void {
    const manifestPath = this.getManifestPath(companyManager);
    manifest.totalVersions = manifest.versions.length;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
  }

  /**
   * Creates an AES-256-GCM encrypted backup package (.bgsbak) or raw .sqlite snapshot of the active company.
   */
  public static async createEncryptedBackup(
    options: CreateBackupOptions & { format?: 'bgsbak' | 'sqlite' },
    companyManager: CompanyManager
  ): Promise<BackupVersionMeta> {
    const active = companyManager.getActiveCompany();
    if (!active) {
      throw new Error('No active company selected for backup.');
    }

    const format = options.format === 'sqlite' ? 'sqlite' : 'bgsbak';
    if (format === 'bgsbak' && (!options.passphrase || options.passphrase.length < 4)) {
      throw new Error('Passphrase must be at least 4 characters long.');
    }

    // Persist current active DB connection
    const conn = getDatabaseConnection();
    conn.persist();

    // Read active DB file buffer
    const dbPath = active.dbPath;
    if (!fs.existsSync(dbPath)) {
      throw new Error(`Database file not found at: ${dbPath}`);
    }
    const dbBuffer = fs.readFileSync(dbPath);

    // Compute SHA-256 of plain database buffer
    const sha256 = crypto.createHash('sha256').update(dbBuffer).digest('hex');

    let outputBuffer: Buffer;
    if (format === 'sqlite') {
      outputBuffer = dbBuffer;
    } else {
      const salt = crypto.randomBytes(SALT_LENGTH);
      const key = crypto.scryptSync(options.passphrase, salt, 32);
      const iv = crypto.randomBytes(IV_LENGTH);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(dbBuffer), cipher.final()]);
      const tag = cipher.getAuthTag();
      outputBuffer = Buffer.concat([MAGIC_HEADER, salt, iv, tag, encrypted]);
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sanitizedName = active.name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 24);
    const ext = format === 'sqlite' ? 'sqlite' : 'bgsbak';
    const defaultFileName = `BACKUP_${sanitizedName}_${timestamp}.${ext}`;

    let filePath = '';
    let fileName = defaultFileName;
    if (options.customDestDir) {
      const lower = options.customDestDir.toLowerCase();
      if (lower.endsWith('.bgsbak') || lower.endsWith('.sqlite') || lower.endsWith('.db')) {
        filePath = options.customDestDir;
        fileName = path.basename(filePath);
        const parentDir = path.dirname(filePath);
        if (!fs.existsSync(parentDir)) fs.mkdirSync(parentDir, { recursive: true });
      } else {
        if (!fs.existsSync(options.customDestDir)) {
          fs.mkdirSync(options.customDestDir, { recursive: true });
        }
        filePath = path.join(options.customDestDir, defaultFileName);
      }
    } else {
      const targetDir = companyManager.getBackupsDir();
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      filePath = path.join(targetDir, defaultFileName);
    }

    fs.writeFileSync(filePath, outputBuffer);

    const manifest = this.loadManifest(companyManager);
    const nextVersion = manifest.versions.length + 1;

    const versionMeta: BackupVersionMeta = {
      id: 'BAK_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      version: nextVersion,
      companyId: active.id,
      companyName: active.name,
      fileName,
      filePath,
      sizeBytes: outputBuffer.length,
      checksumSha256: sha256,
      encrypted: format === 'bgsbak',
      createdAt: new Date().toISOString(),
      notes: options.notes,
    };

    // Update manifest and enforce version retention
    manifest.versions.unshift(versionMeta);
    manifest.lastBackupAt = versionMeta.createdAt;

    // Prune old backups for this company beyond MAX_BACKUP_VERSIONS
    const companyVersions = manifest.versions.filter((v) => v.companyId === active.id);
    if (companyVersions.length > MAX_BACKUP_VERSIONS) {
      const toRemove = companyVersions.slice(MAX_BACKUP_VERSIONS);
      toRemove.forEach((rem) => {
        if (fs.existsSync(rem.filePath) && rem.filePath.startsWith(companyManager.getBackupsDir())) {
          try {
            fs.unlinkSync(rem.filePath);
            console.log(`[BackupVaultService] Pruned old backup: ${rem.fileName}`);
          } catch (e) {
            console.warn('[BackupVaultService] Could not remove pruned backup file:', e);
          }
        }
      });
      manifest.versions = manifest.versions.filter((v) => !toRemove.some((r) => r.id === v.id));
    }

    this.saveManifest(manifest, companyManager);
    console.log(`[BackupVaultService] Local backup created: ${filePath} (${outputBuffer.length} bytes)`);
    ActivityLoggerService.log({
      actionType: 'BACKUP',
      moduleName: 'Sync & Accounts',
      description: `Created local ${format.toUpperCase()} backup "${fileName}" (${outputBuffer.length} bytes)`,
      entityType: 'backup',
      entityId: versionMeta.id,
    });

    return versionMeta;
  }

  /**
   * Restores an AES-256-GCM encrypted backup package.
   */
  public static async restoreEncryptedBackup(
    options: RestoreBackupOptions,
    companyManager: CompanyManager
  ): Promise<RestoreBackupResult> {
    let backupFilePath = options.backupFilePath;
    if (!backupFilePath && options.backupId) {
      const manifest = this.loadManifest(companyManager);
      const found = manifest.versions.find((v) => v.id === options.backupId);
      if (found) backupFilePath = found.filePath;
    }

    if (!backupFilePath || !fs.existsSync(backupFilePath)) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: `Backup file does not exist: ${backupFilePath || 'Unknown'}`,
      };
    }

    const rawPackage = fs.readFileSync(backupFilePath);
    const minLength = MAGIC_HEADER.length + SALT_LENGTH + IV_LENGTH + TAG_LENGTH + 1;
    if (rawPackage.length < minLength) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: 'File is not a valid encrypted backup package (truncated).',
      };
    }

    // Verify magic header
    const fileHeader = rawPackage.subarray(0, MAGIC_HEADER.length);
    if (!fileHeader.equals(MAGIC_HEADER)) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: 'Invalid backup package format: missing BGSBAK01 header.',
      };
    }

    let offset = MAGIC_HEADER.length;
    const salt = rawPackage.subarray(offset, offset + SALT_LENGTH);
    offset += SALT_LENGTH;
    const iv = rawPackage.subarray(offset, offset + IV_LENGTH);
    offset += IV_LENGTH;
    const tag = rawPackage.subarray(offset, offset + TAG_LENGTH);
    offset += TAG_LENGTH;
    const ciphertext = rawPackage.subarray(offset);

    // Derive key
    let decryptedBuffer: Buffer;
    try {
      const key = crypto.scryptSync(options.passphrase, salt, 32);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      decryptedBuffer = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: 'Decryption failed: Incorrect passphrase or corrupted backup archive.',
      };
    }

    // Validate decrypted buffer is SQLite 3 format
    const magic = decryptedBuffer.toString('utf-8', 0, 15);
    if (!magic.startsWith('SQLite format 3')) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: 'Decrypted data is not a valid SQLite database.',
      };
    }

    // Determine target company DB path
    let companyId = '';
    let companyName = options.targetCompanyName || 'Restored Company';
    let destDbPath = '';

    const active = companyManager.getActiveCompany();
    if (active) {
      destDbPath = active.dbPath;
      companyId = active.id;
      companyName = active.name;
    } else {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: 'No active company found to restore into.',
      };
    }

    // Write decrypted buffer to destination DB
    try {
      fs.writeFileSync(destDbPath, decryptedBuffer);
      // Reload active company DB
      if (companyId) {
        await companyManager.switchCompany(companyId);
      }
      const checksumSha256 = crypto.createHash('sha256').update(decryptedBuffer).digest('hex');
      ActivityLoggerService.log({
        actionType: 'BACKUP',
        moduleName: 'Sync & Accounts',
        description: `Restored active company from backup "${path.basename(backupFilePath)}"`,
        entityType: 'backup',
        entityId: options.backupId || path.basename(backupFilePath),
      });
      return {
        success: true,
        companyId,
        companyName,
        checksumSha256,
        restoredAt: new Date().toISOString(),
      };
    } catch (err: any) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: `Failed to restore database to file: ${err.message}`,
      };
    }
  }

  /**
   * Lists available backup snapshots recorded in manifest.
   */
  public static listBackupVersions(companyManager: CompanyManager, companyId?: string): BackupVersionMeta[] {
    const manifest = this.loadManifest(companyManager);
    // Filter out missing files
    const valid = manifest.versions.filter((v) => fs.existsSync(v.filePath));
    if (companyId) {
      return valid.filter((v) => v.companyId === companyId);
    }
    return valid;
  }

  /**
   * Exports an existing backup snapshot to an external destination folder or file.
   */
  public static exportBackupPackage(backupId: string, destPath: string, companyManager: CompanyManager): string {
    const manifest = this.loadManifest(companyManager);
    const version = manifest.versions.find((v) => v.id === backupId);
    if (!version) {
      throw new Error(`Backup version id "${backupId}" not found.`);
    }

    if (!fs.existsSync(version.filePath)) {
      throw new Error(`Backup file does not exist on disk: ${version.filePath}`);
    }

    fs.copyFileSync(version.filePath, destPath);
    return destPath;
  }

  public static verifyBackupIntegrity(
    backupIdOrPath: string,
    companyManager: CompanyManager,
    passphrase = 'DefaultBGSBackupPassword2026'
  ): {
    valid: boolean;
    checksumSha256: string;
    expectedSha256?: string;
    encrypted: boolean;
    fileName: string;
    sizeBytes: number;
    error?: string;
  } {
    const manifest = this.loadManifest(companyManager);
    const meta = manifest.versions.find((v) => v.id === backupIdOrPath || v.filePath === backupIdOrPath);
    const targetPath = meta ? meta.filePath : backupIdOrPath;
    if (!targetPath || !fs.existsSync(targetPath)) {
      return {
        valid: false,
        checksumSha256: '',
        expectedSha256: meta?.checksumSha256,
        encrypted: false,
        fileName: meta?.fileName || 'Unknown',
        sizeBytes: 0,
        error: 'Backup file missing on disk.',
      };
    }

    const raw = fs.readFileSync(targetPath);
    const isEncrypted = raw.length >= MAGIC_HEADER.length && raw.subarray(0, MAGIC_HEADER.length).equals(MAGIC_HEADER);

    if (!isEncrypted) {
      const magic = raw.toString('utf-8', 0, 15);
      if (!magic.startsWith('SQLite format 3')) {
        return {
          valid: false,
          checksumSha256: '',
          expectedSha256: meta?.checksumSha256,
          encrypted: false,
          fileName: path.basename(targetPath),
          sizeBytes: raw.length,
          error: 'File is not a valid SQLite 3 database snapshot.',
        };
      }
      const checksumSha256 = crypto.createHash('sha256').update(raw).digest('hex');
      const matches = !meta?.checksumSha256 || meta.checksumSha256 === checksumSha256;
      return {
        valid: matches,
        checksumSha256,
        expectedSha256: meta?.checksumSha256,
        encrypted: false,
        fileName: path.basename(targetPath),
        sizeBytes: raw.length,
        error: matches ? undefined : 'SHA-256 checksum mismatch.',
      };
    }

    let offset = MAGIC_HEADER.length;
    const salt = raw.subarray(offset, offset + SALT_LENGTH);
    offset += SALT_LENGTH;
    const iv = raw.subarray(offset, offset + IV_LENGTH);
    offset += IV_LENGTH;
    const tag = raw.subarray(offset, offset + TAG_LENGTH);
    offset += TAG_LENGTH;
    const ciphertext = raw.subarray(offset);

    const tryPassphrases = Array.from(
      new Set([passphrase, 'DefaultBGSBackupPassword2026', 'bgs-cloud-vault'].filter(Boolean))
    );
    for (const pass of tryPassphrases) {
      try {
        const key = crypto.scryptSync(pass, salt, 32);
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(tag);
        const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
        if (!decrypted.toString('utf-8', 0, 15).startsWith('SQLite format 3')) continue;
        const checksumSha256 = crypto.createHash('sha256').update(decrypted).digest('hex');
        const matches = !meta?.checksumSha256 || meta.checksumSha256 === checksumSha256;
        return {
          valid: matches,
          checksumSha256,
          expectedSha256: meta?.checksumSha256,
          encrypted: true,
          fileName: path.basename(targetPath),
          sizeBytes: raw.length,
          error: matches ? undefined : 'SHA-256 checksum mismatch against manifest.',
        };
      } catch {
        // Try next passphrase
      }
    }

    return {
      valid: false,
      checksumSha256: '',
      expectedSha256: meta?.checksumSha256,
      encrypted: true,
      fileName: path.basename(targetPath),
      sizeBytes: raw.length,
      error: 'Unable to decrypt backup package (wrong passphrase or corrupted auth tag).',
    };
  }

  public static async restoreSqliteSnapshot(
    sqlitePath: string,
    companyManager: CompanyManager
  ): Promise<RestoreBackupResult> {
    if (!fs.existsSync(sqlitePath)) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: `SQLite file not found: ${sqlitePath}`,
      };
    }

    const buf = fs.readFileSync(sqlitePath);
    if (!buf.toString('utf-8', 0, 15).startsWith('SQLite format 3')) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: 'Selected file is not a valid SQLite 3 database.',
      };
    }

    const active = companyManager.getActiveCompany();
    if (!active) {
      return {
        success: false,
        companyId: '',
        companyName: '',
        checksumSha256: '',
        restoredAt: new Date().toISOString(),
        error: 'No active company selected.',
      };
    }

    // Create pre-restore safety snapshot
    await this.createEncryptedBackup(
      { passphrase: 'DefaultBGSBackupPassword2026', notes: 'Pre-Local Restore Safety Snapshot' },
      companyManager
    ).catch(() => undefined);

    fs.writeFileSync(active.dbPath, buf);
    await companyManager.switchCompany(active.id);
    const checksumSha256 = crypto.createHash('sha256').update(buf).digest('hex');

    ActivityLoggerService.log({
      actionType: 'BACKUP',
      moduleName: 'Sync & Accounts',
      description: `Restored active company from SQLite snapshot "${path.basename(sqlitePath)}"`,
      entityType: 'backup',
      entityId: path.basename(sqlitePath),
    });

    return {
      success: true,
      companyId: active.id,
      companyName: active.name,
      checksumSha256,
      restoredAt: new Date().toISOString(),
    };
  }
}
