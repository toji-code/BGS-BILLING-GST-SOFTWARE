import { CompanyMeta, CompanyProfile } from './company';
import { DatabaseHealth } from './database';
import { SettingsMap } from './settings';

export interface ElectronAPI {
  // Company IPC
  listCompanies: () => Promise<CompanyMeta[]>;
  getActiveCompany: () => Promise<CompanyMeta | null>;
  createCompany: (profile: CompanyProfile) => Promise<{ success: boolean; company: CompanyMeta; error?: string }>;
  switchCompany: (companyId: string) => Promise<{ success: boolean; company: CompanyMeta; error?: string }>;
  backupCompany: (companyId?: string) => Promise<{ success: boolean; backupPath: string; error?: string }>;

  // Settings IPC
  getSettings: () => Promise<SettingsMap>;
  getSetting: (key: string, defaultValue?: string) => Promise<string>;
  setSetting: (key: string, value: string) => Promise<boolean>;

  // Database IPC
  getDbHealth: () => Promise<DatabaseHealth>;
}

declare global {
  interface Window {
    api: ElectronAPI;
  }
}
