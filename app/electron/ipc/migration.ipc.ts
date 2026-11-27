import { ipcMain, dialog } from 'electron';
import fs from 'fs';
import { CompanyManager } from '../main/company-manager';
import { VypReader } from '../db/migration-vyp/vyp-reader';
import { VypImporter } from '../db/migration-vyp/vyp-importer';
import { TallyXmlService } from '../services/tally-xml.service';
import { ExcelImportService } from '../services/excel-import.service';
import { BackupVaultService } from '../services/backup-vault.service';
import {
  VypImportOptions,
  TallyExportOptions,
  CreateBackupOptions,
  RestoreBackupOptions,
  ExcelRowValidation,
} from '../../src/types/migration';

export function registerMigrationIPC(companyManager: CompanyManager): void {
  // 1. File Dialog Handlers
  ipcMain.handle('migration:openFileDialog', async (_, filterType: 'vyp' | 'xml' | 'xlsx' | 'bgsbak') => {
    let filters: { name: string; extensions: string[] }[] = [];
    if (filterType === 'vyp') {
      filters = [{ name: 'Vyapar Backup Database', extensions: ['vyp', 'sqlite', 'db'] }];
    } else if (filterType === 'xml') {
      filters = [{ name: 'Tally XML File', extensions: ['xml'] }];
    } else if (filterType === 'xlsx') {
      filters = [{ name: 'Excel Workbook', extensions: ['xlsx', 'xls'] }];
    } else if (filterType === 'bgsbak') {
      filters = [{ name: 'Encrypted Backup Package', extensions: ['bgsbak'] }];
    }

    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters,
    });
    return result;
  });

  ipcMain.handle('migration:saveFileDialog', async (_, defaultName: string, ext: string) => {
    const result = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [{ name: ext.toUpperCase(), extensions: [ext] }],
    });
    return result;
  });

  // 2. Vyapar .vyp Handlers
  ipcMain.handle('migration:inspectVyp', async (_, filePath: string) => {
    return await VypReader.inspect(filePath);
  });

  ipcMain.handle('migration:importVyp', async (_, options: VypImportOptions) => {
    return await VypImporter.importVyp(options, companyManager);
  });

  // 3. Tally XML Handlers
  ipcMain.handle('migration:exportTallyXml', async (_, options: TallyExportOptions) => {
    try {
      const xml = TallyXmlService.exportTallyXml(options);
      return { success: true, xml };
    } catch (err: any) {
      return { success: false, xml: '', error: err.message };
    }
  });

  ipcMain.handle('migration:importTallyXml', async (_, xmlContent: string) => {
    return TallyXmlService.importTallyXml(xmlContent);
  });

  ipcMain.handle('migration:importTallyXmlFile', async (_, filePath: string) => {
    try {
      const xmlContent = fs.readFileSync(filePath, 'utf-8');
      return TallyXmlService.importTallyXml(xmlContent);
    } catch (err: any) {
      return { success: false, importedLedgers: 0, importedItems: 0, errors: [err.message] };
    }
  });

  ipcMain.handle('migration:saveTallyExportToFile', async (_, filePath: string, xmlContent: string) => {
    try {
      fs.writeFileSync(filePath, xmlContent, 'utf-8');
      return { success: true, filePath };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // 4. Excel Import & Template Handlers
  ipcMain.handle('migration:downloadExcelTemplate', async (_, entityType: 'items' | 'parties', savePath: string) => {
    try {
      const buffer =
        entityType === 'items'
          ? ExcelImportService.generateItemTemplate()
          : ExcelImportService.generatePartyTemplate();
      fs.writeFileSync(savePath, buffer);
      return { success: true, filePath: savePath };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('migration:previewExcel', async (_, filePath: string, entityType: 'items' | 'parties') => {
    try {
      const preview = ExcelImportService.validateAndPreview(filePath, entityType);
      return { success: true, preview };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle(
    'migration:commitExcel',
    async (_, validRows: ExcelRowValidation[], entityType: 'items' | 'parties') => {
      return ExcelImportService.commitImport(validRows, entityType);
    }
  );

  // 5. Encrypted Backup Vault Handlers
  ipcMain.handle('migration:createBackup', async (_, options: CreateBackupOptions) => {
    try {
      const backup = await BackupVaultService.createEncryptedBackup(options, companyManager);
      return { success: true, backup };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('migration:restoreBackup', async (_, options: RestoreBackupOptions) => {
    return await BackupVaultService.restoreEncryptedBackup(options, companyManager);
  });

  ipcMain.handle('migration:listBackups', async (_, companyId?: string) => {
    try {
      const backups = BackupVaultService.listBackupVersions(companyManager, companyId);
      return { success: true, backups };
    } catch (err: any) {
      return { success: false, backups: [], error: err.message };
    }
  });

  ipcMain.handle('migration:exportBackup', async (_, backupId: string, destPath: string) => {
    try {
      const exportedPath = BackupVaultService.exportBackupPackage(backupId, destPath, companyManager);
      return { success: true, destPath: exportedPath };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });
}
