export interface DatabaseHealth {
  status: 'online' | 'degraded' | 'offline';
  journalMode: string;
  databasePath: string;
  fileSizeBytes: number;
  tablesCount: number;
  taxesCount: number;
  unitsCount: number;
  settingsCount: number;
  latencyMs: number;
  lastBackupAt: string | null;
}
