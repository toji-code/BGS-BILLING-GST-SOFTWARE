import { ipcMain } from 'electron';
import { SearchRepository } from '../db/repositories/search.repo';

export function registerSearchIPC(): void {
  const repo = new SearchRepository();

  ipcMain.handle('search:query', async (_, query: string) => {
    try {
      const results = repo.search(query);
      return { success: true, results };
    } catch (err: any) {
      return { success: false, results: [], error: err.message };
    }
  });
}
