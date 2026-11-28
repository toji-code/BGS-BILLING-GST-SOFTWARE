import { app, BrowserWindow } from 'electron';
import path from 'path';
import { CompanyManager } from './company-manager';
import { registerCompanyIPC } from '../ipc/company.ipc';
import { registerSettingsIPC } from '../ipc/settings.ipc';
import { registerDatabaseIPC } from '../ipc/db.ipc';
import { registerPartyIPC } from '../ipc/party.ipc';
import { registerItemIPC } from '../ipc/item.ipc';
import { registerTaxIPC } from '../ipc/tax.ipc';
import { registerSalesIPC } from '../ipc/sales.ipc';
import { registerPurchaseIPC } from '../ipc/purchase.ipc';
import { registerInventoryIPC } from '../ipc/inventory.ipc';
import { registerManufacturingIPC } from '../ipc/manufacturing.ipc';
import { registerBankingIPC } from '../ipc/banking.ipc';
import { registerPaymentIPC } from '../ipc/payment.ipc';
import { registerLedgerIPC } from '../ipc/ledger.ipc';
import { registerReportsIPC } from '../ipc/reports.ipc';
import { registerMigrationIPC } from '../ipc/migration.ipc';
import { registerUserIPC } from '../ipc/user.ipc';
import { registerSearchIPC } from '../ipc/search.ipc';
import { registerPrintIPC } from '../ipc/print.ipc';
import { registerUtilitiesIPC } from '../ipc/utilities.ipc';
import { registerGoogleIPC } from '../ipc/google.ipc';

let mainWindow: BrowserWindow | null = null;
let companyManager: CompanyManager | null = null;

async function createWindow(): Promise<BrowserWindow> {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 640,
    title: 'Billing & Accounting System',
    backgroundColor: '#09090b',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // If in dev mode, load Vite dev server; otherwise load built dist/index.html
  const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

  if (isDev) {
    const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
    console.log(`[Main] Loading dev server: ${devServerUrl}`);
    mainWindow.loadURL(devServerUrl).catch((err) => {
      console.warn('[Main] Dev server not ready yet, retrying in 1s...', err);
      setTimeout(() => {
        mainWindow?.loadURL(devServerUrl);
      }, 1000);
    });
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

app.whenReady().then(async () => {
  console.log('[Main] App is ready. Initializing Company Manager...');
  companyManager = new CompanyManager();

  // Initialize active company and database
  await companyManager.initialize();

  // Register domain-separated IPC handlers
  registerCompanyIPC(companyManager);
  registerSettingsIPC();
  registerDatabaseIPC(companyManager);
  registerPartyIPC();
  registerItemIPC();
  registerTaxIPC();
  registerSalesIPC();
  registerPurchaseIPC();
  registerInventoryIPC();
  registerManufacturingIPC();
  registerBankingIPC();
  registerPaymentIPC();
  registerLedgerIPC();
  registerReportsIPC();
  registerMigrationIPC(companyManager);
  registerUserIPC();
  registerSearchIPC();
  registerPrintIPC();
  registerUtilitiesIPC();
  registerGoogleIPC(companyManager);

  await createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
