import fs from 'fs';
import path from 'path';
import nodemailer from 'nodemailer';
import { dialog, ipcMain } from 'electron';
import { UtilitiesRepository } from '../db/repositories/utilities.repo';
import { ActivityLoggerService } from '../services/activity-logger.service';
import { SecureVaultService } from '../services/secure-vault.service';
import {
  BulkSpreadsheetItemUpdate,
  DuplicateImportPolicy,
  ItemBatchImportRow,
  PartyBatchImportRow,
} from '../../src/types/utilities';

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

  ipcMain.handle(
    'utilities:restore',
    async (_, entityType: 'transaction' | 'item' | 'party', id: number) => {
      try {
        const ok = repo.restoreFromRecycleBin(entityType, id);
        return { success: ok };
      } catch (err: any) {
        console.error('[IPC] utilities:restore error:', err);
        return { success: false, error: err.message || String(err) };
      }
    }
  );

  ipcMain.handle(
    'utilities:purge',
    async (_, entityType: 'transaction' | 'item' | 'party', id: number) => {
      try {
        const actor = ActivityLoggerService.getCurrentActor();
        if (actor.userRole !== 'OWNER') {
          return { success: false, error: 'Access denied: Only OWNER can permanently purge records.' };
        }
        const ok = repo.purgeFromRecycleBin(entityType, id);
        return { success: ok };
      } catch (err: any) {
        console.error('[IPC] utilities:purge error:', err);
        return { success: false, error: err.message || String(err) };
      }
    }
  );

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

  ipcMain.handle(
    'utilities:closeYear',
    async (
      _,
      closingDate: string,
      options?: { resetVoucherSequences?: boolean; lockClosedBooks?: boolean; nextFyLabel?: string }
    ) => {
      try {
        const actor = ActivityLoggerService.getCurrentActor();
        if (actor.userRole !== 'OWNER') {
          return { success: false, error: 'Access denied: Only OWNER can close the financial year.' };
        }
        const result = repo.closeFinancialYear(closingDate, options);
        return { success: true, ...result };
      } catch (err: any) {
        console.error('[IPC] utilities:closeYear error:', err);
        return { success: false, error: err.message || String(err) };
      }
    }
  );

  ipcMain.handle('utilities:getYearEndPreview', async (_, closingDate: string) => {
    try {
      const preview = repo.getYearEndPreview(closingDate);
      return { success: true, preview };
    } catch (err: any) {
      return { success: false, error: err.message || String(err) };
    }
  });

  // Multi-Mode Importers & Bulk Spreadsheet Editor
  ipcMain.handle(
    'utilities:importItemsBatch',
    async (_, rows: ItemBatchImportRow[], duplicateMode: DuplicateImportPolicy = 'skip') => {
      try {
        return repo.importItemsBatch(rows, duplicateMode);
      } catch (err: any) {
        return {
          success: false,
          insertedCount: 0,
          updatedCount: 0,
          skippedCount: 0,
          errors: [err.message || String(err)],
        };
      }
    }
  );

  ipcMain.handle(
    'utilities:importPartiesBatch',
    async (_, rows: PartyBatchImportRow[], duplicateMode: DuplicateImportPolicy = 'skip') => {
      try {
        return repo.importPartiesBatch(rows, duplicateMode);
      } catch (err: any) {
        return {
          success: false,
          insertedCount: 0,
          updatedCount: 0,
          skippedCount: 0,
          errors: [err.message || String(err)],
        };
      }
    }
  );

  ipcMain.handle('utilities:previewVypItems', async (_, vypFilePath: string) => {
    return repo.previewVypItems(vypFilePath);
  });

  ipcMain.handle(
    'utilities:saveBulkSpreadsheet',
    async (_, updates: BulkSpreadsheetItemUpdate[]) => {
      try {
        return repo.saveBulkItemSpreadsheetEdits(updates);
      } catch (err: any) {
        return { success: false, updatedCount: 0, error: err.message || String(err) };
      }
    }
  );

  // Salesman Tracker
  ipcMain.handle('utilities:listSalesmen', async () => {
    try {
      return repo.listSalesmen();
    } catch (err) {
      console.error('[IPC] utilities:listSalesmen error:', err);
      return [];
    }
  });

  ipcMain.handle('utilities:upsertSalesman', async (_, input: any) => {
    try {
      const salesman = repo.upsertSalesman(input);
      return { success: true, salesman };
    } catch (err: any) {
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('utilities:deleteSalesman', async (_, salesmanId: number) => {
    try {
      return { success: repo.deleteSalesman(salesmanId) };
    } catch (err: any) {
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle(
    'utilities:getSalesmanPerformance',
    async (_, filter?: { startDate?: string; endDate?: string }) => {
      try {
        return repo.getSalesmanPerformance(filter);
      } catch (err) {
        console.error('[IPC] utilities:getSalesmanPerformance error:', err);
        return [];
      }
    }
  );

  // Setup Business Checklist, Full JSON Export & CA Audit Package
  ipcMain.handle('utilities:getBusinessSetupStatus', async () => {
    try {
      return { success: true, checklist: repo.getBusinessSetupStatus() };
    } catch (err: any) {
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('utilities:exportFullJson', async () => {
    try {
      return { success: true, data: repo.exportFullBusinessJson() };
    } catch (err: any) {
      return { success: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle(
    'utilities:generateCaAuditPackage',
    async (_, filter?: { startDate?: string; endDate?: string }) => {
      try {
        const dirRes = await dialog.showOpenDialog({
          title: 'Choose Destination Folder For CA Statutory Audit Package',
          properties: ['openDirectory', 'createDirectory'],
        });
        if (dirRes.canceled || !dirRes.filePaths?.[0]) {
          return { success: false, canceled: true };
        }
        return repo.generateCaAuditPackage(dirRes.filePaths[0], filter);
      } catch (err: any) {
        return { success: false, error: err.message || String(err) };
      }
    }
  );

  ipcMain.handle(
    'utilities:sendCaAuditPackageEmail',
    async (
      _,
      input: {
        toEmail: string;
        caName?: string;
        packageDir: string;
        filesCreated?: string[];
        periodLabel?: string;
      }
    ) => {
      try {
        const cleanEmail = (input.toEmail || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return { success: false, error: 'Please enter a valid CA email address.' };
        }
        const smtp = SecureVaultService.getSmtpConfig();
        if (!smtp) {
          return {
            success: false,
            needsConfig: true,
            error: 'SMTP mailer is not configured yet. Opening default email client instead.',
          };
        }

        const attachments = (input.filesCreated || [])
          .filter((fp) => fp && fs.existsSync(fp))
          .map((fp) => ({
            filename: path.basename(fp),
            path: fp,
          }));

        const mailer = nodemailer.createTransport({
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          auth: { user: smtp.user, pass: smtp.pass },
        });

        await mailer.sendMail({
          from: `"${smtp.fromName || 'BGS Billing Accounting'}" <${smtp.user}>`,
          to: cleanEmail,
          subject: `CA Statutory Audit & GST Compliance Package${input.periodLabel ? ` (${input.periodLabel})` : ''}`,
          text:
            `Hello ${input.caName || 'Chartered Accountant'},\n\n` +
            `Please find attached the statutory audit & GST compliance bundle (${attachments.length} files).\n` +
            `Generated by BGS Billing Software.\n`,
          attachments,
        });

        ActivityLoggerService.log({
          actionType: 'EXPORT',
          moduleName: 'Utilities',
          description: `Emailed CA Audit Package (${attachments.length} files) to ${cleanEmail}`,
          entityType: 'ca_audit_package',
          entityId: cleanEmail,
        });

        return { success: true, attachedCount: attachments.length };
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) };
      }
    }
  );
}
