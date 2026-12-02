import { ipcMain } from 'electron';
import { ExportPdfOptions, NativePrintHtmlOptions, PrintService } from '../services/print.service';

export type PrintHtmlOptions = NativePrintHtmlOptions;

export function registerPrintIPC(): void {
  // 1. List installed Windows Printers
  ipcMain.handle('print:listPrinters', async (event) => {
    try {
      const printers = await PrintService.listPrinters(event.sender);
      return { success: true, printers };
    } catch (err: any) {
      return { success: false, printers: [], error: err.message };
    }
  });

  // 2. Print HTML directly (Thermal ESC/POS receipt or standard A4/A5 invoice)
  ipcMain.handle(
    'print:html',
    async (_, htmlContent: string, options: NativePrintHtmlOptions = {}) => {
      return PrintService.printHtml(htmlContent, options);
    }
  );

  // 3. Export HTML natively to PDF using Chromium printToPDF()
  ipcMain.handle(
    'print:exportPdf',
    async (_, htmlContent: string, options: ExportPdfOptions = {}) => {
      return PrintService.exportPdf(htmlContent, options);
    }
  );
}
