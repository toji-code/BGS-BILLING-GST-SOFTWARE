import { ipcMain, BrowserWindow } from 'electron';

export interface PrintHtmlOptions {
  silent?: boolean;
  deviceName?: string;
  isThermal?: boolean; // 80mm or 58mm thermal receipt
  copies?: number;
}

export function registerPrintIPC(): void {
  // 1. List installed Windows Printers
  ipcMain.handle('print:listPrinters', async (event) => {
    try {
      const printers = await event.sender.getPrintersAsync();
      return { success: true, printers };
    } catch (err: any) {
      return { success: false, printers: [], error: err.message };
    }
  });

  // 2. Print HTML directly (Thermal ESC/POS receipt or standard A4 invoice)
  ipcMain.handle(
    'print:html',
    async (_, htmlContent: string, options: PrintHtmlOptions = {}) => {
      return new Promise((resolve) => {
        try {
          const printWin = new BrowserWindow({
            show: false,
            webPreferences: {
              nodeIntegration: false,
              contextIsolation: true,
            },
          });

          printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);

          printWin.webContents.on('did-finish-load', () => {
            const printOptions: any = {
              silent: Boolean(options.silent),
              printBackground: true,
              copies: options.copies || 1,
            };

            if (options.deviceName && options.deviceName.trim().length > 0) {
              printOptions.deviceName = options.deviceName.trim();
            }

            if (options.isThermal) {
              // 80mm roll width: 80000 microns, custom continuous roll height
              printOptions.pageSize = {
                width: 80000,
                height: 297000,
              };
              printOptions.margins = {
                marginType: 'none',
              };
            } else {
              printOptions.pageSize = 'A4';
              printOptions.margins = {
                marginType: 'default',
              };
            }

            printWin.webContents.print(printOptions, (success, failureReason) => {
              printWin.close();
              if (success) {
                resolve({ success: true });
              } else {
                resolve({ success: false, error: failureReason || 'Print failed or canceled' });
              }
            });
          });

          printWin.webContents.on('did-fail-load', (_, errorCode, errorDescription) => {
            printWin.close();
            resolve({ success: false, error: `Failed to load HTML content: ${errorDescription}` });
          });
        } catch (err: any) {
          resolve({ success: false, error: err.message });
        }
      });
    }
  );
}
