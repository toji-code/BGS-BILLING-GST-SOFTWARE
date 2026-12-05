import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import fs from 'fs';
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
import { registerWhatsAppIPC } from '../ipc/whatsapp.ipc';
import { registerOnlineStoreIPC } from '../ipc/online-store.ipc';
import { registerActivityLogsIPC } from '../ipc/logs.ipc';
import { registerSyncIPC, applySyncRuntimeFromConfig, buildSyncStatusSnapshot } from '../ipc/sync.ipc';
import { registerCompanyHubIPC } from '../ipc/company-hub.ipc';
import { SecureVaultService } from '../services/secure-vault.service';
import { GoogleDriveBackupService } from '../services/google-drive-backup.service';
import { BackupVaultService } from '../services/backup-vault.service';
import { shouldRunScheduledBackup } from '../services/google-cloud.service';
import { syncEventBus } from '../services/sync-engine.service';
import { LanSyncService } from '../services/lan-sync.service';
import { DriveDeltaSyncService } from '../services/drive-delta-sync.service';
import { StoreOrderSyncService } from '../services/store-order-sync.service';
import { WhatsAppService } from '../services/whatsapp.service';

let mainWindow: BrowserWindow | null = null;
let companyManager: CompanyManager | null = null;
let autoBackupTimer: NodeJS.Timeout | null = null;
let fullScreenTimer: NodeJS.Timeout | null = null;
let closeBackupDone = false;
let windowControlsRegistered = false;

function notifyWindowState(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('window:state-changed', {
    isMaximized: mainWindow.isMaximized(),
    isFullScreen: mainWindow.isFullScreen(),
  });
}

function registerWindowControlIPC(): void {
  if (windowControlsRegistered) return;
  windowControlsRegistered = true;

  ipcMain.handle('window:minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize();
    }
  });

  ipcMain.handle('window:toggleMaximize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { isMaximized: false, isFullScreen: false };
    }
    const nextFullScreen = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(nextFullScreen);
    if (!nextFullScreen && !mainWindow.isMaximized()) {
      mainWindow.maximize();
    }
    return {
      isMaximized: mainWindow.isMaximized(),
      isFullScreen: mainWindow.isFullScreen(),
    };
  });

  ipcMain.handle('window:close', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
  });

  ipcMain.handle('window:isMaximized', () => {
    return Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isMaximized());
  });

  ipcMain.handle('window:isFullScreen', () => {
    return Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen());
  });

  ipcMain.handle('window:revealTaskbar', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { isMaximized: false, isFullScreen: false };
    }
    if (fullScreenTimer) {
      clearTimeout(fullScreenTimer);
      fullScreenTimer = null;
    }
    if (mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(false);
    }
    if (!mainWindow.isMaximized()) {
      mainWindow.maximize();
    }
    notifyWindowState();
    return {
      isMaximized: mainWindow.isMaximized(),
      isFullScreen: mainWindow.isFullScreen(),
    };
  });

  ipcMain.handle('window:enterFullScreen', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return { isMaximized: false, isFullScreen: false };
    }
    if (!mainWindow.isFullScreen()) {
      mainWindow.setFullScreen(true);
    }
    notifyWindowState();
    return {
      isMaximized: mainWindow.isMaximized(),
      isFullScreen: mainWindow.isFullScreen(),
    };
  });
}

function resolveAppIconPath(): string | undefined {
  const candidates = [
    path.join(app.getAppPath(), 'dist/icon.png'),
    path.join(app.getAppPath(), 'public/icon.png'),
    path.join(app.getAppPath(), 'build/icon.png'),
    path.join(process.cwd(), 'public/icon.png'),
    path.join(process.cwd(), 'build/icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

async function createWindow(): Promise<BrowserWindow> {
  Menu.setApplicationMenu(null);
  const iconPath = resolveAppIconPath();
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    frame: false,
    autoHideMenuBar: true,
    title: 'BGS-BILLING-GST-SOFTWARE',
    backgroundColor: '#09090b',
    ...(iconPath ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.on('maximize', notifyWindowState);
  mainWindow.on('unmaximize', notifyWindowState);
  mainWindow.on('enter-full-screen', notifyWindowState);
  mainWindow.on('leave-full-screen', notifyWindowState);

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.maximize();
    mainWindow.show();
    notifyWindowState();
    if (fullScreenTimer) clearTimeout(fullScreenTimer);
    fullScreenTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isFullScreen()) {
        mainWindow.setFullScreen(true);
      }
    }, 2500);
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
    if (fullScreenTimer) {
      clearTimeout(fullScreenTimer);
      fullScreenTimer = null;
    }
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
  registerWindowControlIPC();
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
  registerWhatsAppIPC();
  registerOnlineStoreIPC();
  registerActivityLogsIPC();
  registerSyncIPC();
  registerCompanyHubIPC();

  await createWindow();

  // Start lightweight 15s background polling for Direct Website Checkout orders via Cloudflare Relay
  StoreOrderSyncService.startBackgroundPolling();

  // Phase 38: Automatically reconnect saved WhatsApp session on startup if paired
  setTimeout(() => {
    void WhatsAppService.autoReconnectOnStartup();
  }, 2200);

  // Initialize Multi-PC Sync runtime + relay status/data-changed events to Renderer windows
  await applySyncRuntimeFromConfig().catch((err) =>
    console.warn('[Sync] Failed initializing Multi-PC sync runtime:', err)
  );
  syncEventBus.on('status-changed', () => {
    const snap = buildSyncStatusSnapshot(false);
    BrowserWindow.getAllWindows().forEach((w) => {
      if (!w.isDestroyed()) w.webContents.send('sync:status-changed', snap);
    });
  });
  syncEventBus.on('remote-applied', (detail) => {
    BrowserWindow.getAllWindows().forEach((w) => {
      if (!w.isDestroyed()) w.webContents.send('sync:remote-applied', detail);
    });
  });

  // Periodic automatic cloud & local backup check (every 5 minutes against custom scheduler slot)
  autoBackupTimer = setInterval(async () => {
    try {
      if (!companyManager || !companyManager.getActiveCompany()) return;
      const now = new Date();
      const tokens = SecureVaultService.getGoogleTokens();
      const settings = SecureVaultService.getDriveBackupSettings();

      if (
        tokens?.access_token &&
        settings.autoBackupEnabled &&
        shouldRunScheduledBackup(settings, now, 'drive')
      ) {
        console.log('[AutoBackup] Running scheduled Google Drive backup...');
        await GoogleDriveBackupService.uploadBackupToDrive(companyManager);
      }

      if (
        settings.localAutoBackupEnabled &&
        shouldRunScheduledBackup(settings, now, 'local')
      ) {
        console.log('[AutoBackup] Running scheduled Local encrypted backup...');
        await BackupVaultService.createEncryptedBackup(
          {
            passphrase: 'bgs-auto-local-vault',
            customDestDir: settings.localBackupDir || undefined,
            notes: `Scheduled Auto Backup (${settings.backupFrequency})`,
          },
          companyManager
        );
        SecureVaultService.updateDriveBackupSettings({
          lastLocalBackupAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      console.warn('[AutoBackup] Scheduled backup skipped:', err);
    }
  }, 300_000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', async (event) => {
  if (fullScreenTimer) {
    clearTimeout(fullScreenTimer);
    fullScreenTimer = null;
  }
  if (autoBackupTimer) {
    clearInterval(autoBackupTimer);
    autoBackupTimer = null;
  }
  DriveDeltaSyncService.stopPolling();
  StoreOrderSyncService.stopBackgroundPolling();
  void WhatsAppService.shutdownAll().catch(() => undefined);
  LanSyncService.disconnectClient();
  LanSyncService.stopLanDiscoveryListener();
  void LanSyncService.stopHost().catch(() => undefined);
  if (closeBackupDone || !companyManager) return;
  const tokens = SecureVaultService.getGoogleTokens();
  const settings = SecureVaultService.getDriveBackupSettings();
  if (tokens?.access_token && settings.backupOnClose) {
    event.preventDefault();
    closeBackupDone = true;
    try {
      console.log('[AutoBackup] Performing backup-on-close to Google Drive...');
      await GoogleDriveBackupService.uploadBackupToDrive(companyManager);
    } catch (err) {
      console.warn('[AutoBackup] Backup-on-close failed:', err);
    } finally {
      app.quit();
    }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
