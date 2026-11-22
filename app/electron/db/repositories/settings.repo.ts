import { getDatabaseConnection } from '../connection';
import { SettingsMap } from '../../../src/types/settings';

export class SettingsRepository {
  public getAll(): SettingsMap {
    const db = getDatabaseConnection();
    const rows = db.prepare('SELECT setting_key, setting_value FROM kb_settings').all();
    const map: SettingsMap = {};
    for (const r of rows) {
      map[r.setting_key] = r.setting_value;
    }
    return map;
  }

  public get(key: string, defaultValue: string = ''): string {
    const db = getDatabaseConnection();
    const row = db.prepare('SELECT setting_value FROM kb_settings WHERE setting_key = ?').get(key);
    return row ? row.setting_value : defaultValue;
  }

  public set(key: string, value: string): void {
    const db = getDatabaseConnection();
    db.prepare(`
      INSERT INTO kb_settings (setting_key, setting_value)
      VALUES (?, ?)
      ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value
    `).run(key, value);
  }

  public getCount(): number {
    const db = getDatabaseConnection();
    const row = db.prepare('SELECT COUNT(*) AS total FROM kb_settings').get();
    return row ? row.total : 0;
  }
}
