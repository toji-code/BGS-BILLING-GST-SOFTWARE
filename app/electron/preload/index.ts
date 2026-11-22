import { contextBridge, ipcRenderer } from 'electron';
import { CompanyProfile } from '../../src/types/company';

contextBridge.exposeInMainWorld('api', {
  // Company APIs
  listCompanies: () => ipcRenderer.invoke('company:list'),
  getActiveCompany: () => ipcRenderer.invoke('company:getActive'),
  createCompany: (profile: CompanyProfile) => ipcRenderer.invoke('company:create', profile),
  switchCompany: (companyId: string) => ipcRenderer.invoke('company:switch', companyId),
  backupCompany: (companyId?: string) => ipcRenderer.invoke('company:backup', companyId),

  // Settings APIs
  getSettings: () => ipcRenderer.invoke('settings:getAll'),
  getSetting: (key: string, defaultValue?: string) => ipcRenderer.invoke('settings:get', key, defaultValue),
  setSetting: (key: string, value: string) => ipcRenderer.invoke('settings:set', key, value),

  // Database APIs
  getDbHealth: () => ipcRenderer.invoke('db:getHealth'),
});
