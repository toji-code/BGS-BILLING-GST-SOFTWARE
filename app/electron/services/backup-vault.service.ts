import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { CompanyManager } from '../main/company-manager';
import { getDatabaseConnection } from '../db/connection';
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
   * Creates an AES-256-GCM encrypted backup package (.bgsbak) of the active company.
   */
  public static async createEncryptedBackup(
    options: CreateBackupOptions,
    companyManager: CompanyManager
  ): Promise<BackupVersionMeta> {
    const active = companyManager.getActiveCompany();
    if (!active) {
      throw new Error('No active company selected for backup.');
    }

    if (!options.passphrase || options.passphrase.length < 4) {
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

    // Key derivation via scrypt
    const salt = crypto.randomBytes(SALT_LENGTH);
    const key = crypto.scryptSync(options.passphrase, salt, 32);
    const iv = crypto.randomBytes(IV_LENGTH);

    // Encrypt with AES-256-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(dbBuffer), cipher.final()]);
    const tag = cipher.getAuthTag();

    // Assemble package: [MAGIC_HEADER(8)] + [SALT(16)] + [IV(12)] + [TAG(16)] + [CIPHERTEXT]
    const backupPackage = Buffer.concat([MAGIC_HEADER, salt, iv, tag, encrypted]);

    // Destination path
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sanitizedName = active.name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 24);
    const fileName = `BACKUP_${sanitizedName}_${timestamp}.bgsbak`;
    const targetDir = options.customDestDir || companyManager.getBackupsDir();

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const filePath = path.join(targetDir, fileName);
    fs.writeFileSync(filePath, backupPackage);

    const manifest = this.loadManifest(companyManager);
    const nextVersion = manifest.versions.length + 1;

    const versionMeta: BackupVersionMeta = {
      id: 'BAK_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      version: nextVersion,
      companyId: active.id,
      companyName: active.name,
      fileName,
      filePath,
      sizeBytes: backupPackage.length,
      checksumSha256: sha256,
      encrypted: true,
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
    console.log(`[BackupVaultService] Encrypted backup created: ${filePath} (${backupPackage.length} bytes)`);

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
}
