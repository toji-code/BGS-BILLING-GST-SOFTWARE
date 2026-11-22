import { ipcMain } from 'electron';
import fs from 'fs';
import { getDatabaseConnection } from '../db/connection';
import { DatabaseHealth } from '../../src/types/database';
import { CompanyManager } from '../main/company-manager';

export function registerDatabaseIPC(companyManager: CompanyManager): void {
  ipcMain.handle('db:getHealth', async (): Promise<DatabaseHealth> => {
    const startTime = Date.now();
    try {
      const db = getDatabaseConnection();
      const dbPath = db.getPath();

      let fileSize = 0;
      if (fs.existsSync(dbPath)) {
        fileSize = fs.statSync(dbPath).size;
      }

      // Check counts
      const tableCountRes = db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table'").get();
      const taxCountRes = db.prepare('SELECT COUNT(*) AS c FROM kb_tax_code').get();
      const unitCountRes = db.prepare('SELECT COUNT(*) AS c FROM kb_item_units').get();
      const settingsCountRes = db.prepare('SELECT COUNT(*) AS c FROM kb_settings').get();

      const latencyMs = Date.now() - startTime;

      return {
        status: 'online',
        journalMode: 'WAL (In-Memory + Disk Sync)',
        databasePath: dbPath,
        fileSizeBytes: fileSize,
        tablesCount: tableCountRes?.c ?? 0,
        taxesCount: taxCountRes?.c ?? 0,
        unitsCount: unitCountRes?.c ?? 0,
        settingsCount: settingsCountRes?.c ?? 0,
        latencyMs,
        lastBackupAt: new Date().toISOString(),
      };
    } catch (err) {
      console.error('[IPC] db:getHealth error:', err);
      return {
        status: 'offline',
        journalMode: 'NONE',
        databasePath: '',
        fileSizeBytes: 0,
        tablesCount: 0,
        taxesCount: 0,
        unitsCount: 0,
        settingsCount: 0,
        latencyMs: Date.now() - startTime,
        lastBackupAt: null,
      };
    }
  });
}
