import { ipcMain } from 'electron';
import { SettingsRepository } from '../db/repositories/settings.repo';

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
}
