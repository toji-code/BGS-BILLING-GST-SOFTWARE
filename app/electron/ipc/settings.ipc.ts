import { ipcMain } from 'electron';
import { SettingsRepository } from '../db/repositories/settings.repo';
import { ActivityLoggerService } from '../services/activity-logger.service';

export function registerSettingsIPC(): void {
  const repo = new SettingsRepository();

  ipcMain.handle('settings:getAll', async () => {
    try {
      return repo.getAll();
    } catch (err: any) {
      console.error('[IPC] settings:getAll error:', err);
      return {};
    }
  });

  ipcMain.handle('settings:get', async (_, key: string, defaultValue?: string) => {
    try {
      return repo.get(key, defaultValue);
    } catch (err: any) {
      console.error(`[IPC] settings:get(${key}) error:`, err);
      return defaultValue || '';
    }
  });

  ipcMain.handle('settings:set', async (_, key: string, value: string) => {
    try {
      repo.set(key, value);
      return true;
    } catch (err: any) {
      console.error(`[IPC] settings:set(${key}) error:`, err);
      return false;
    }
  });

  ipcMain.handle('settings:setMany', async (_, entries: Record<string, string>) => {
    try {
      const updated = repo.setMany(entries || {});
      try {
        ActivityLoggerService.log({
          actionType: 'UPDATE',
          moduleName: 'Settings',
          description: `Saved ${updated} configuration setting(s)`,
          entityType: 'settings',
        });
      } catch {
        // Ignore if logger unavailable
      }
      return { success: true, count: updated };
    } catch (err: any) {
      console.error('[IPC] settings:setMany error:', err);
      return { success: false, count: 0, error: err?.message || String(err) };
    }
  });

  ipcMain.handle('settings:listPrefixes', async () => {
    try {
      return repo.listPrefixes();
    } catch (err: any) {
      console.error('[IPC] settings:listPrefixes error:', err);
      return [];
    }
  });

  ipcMain.handle(
    'settings:updatePrefix',
    async (_, voucherType: number, prefixVal: string, sequenceNum?: number) => {
      try {
        const prefixes = repo.updatePrefix(voucherType, prefixVal, sequenceNum);
        return { success: true, prefixes };
      } catch (err: any) {
        console.error('[IPC] settings:updatePrefix error:', err);
        return { success: false, error: err?.message || String(err) };
      }
    }
  );
}
