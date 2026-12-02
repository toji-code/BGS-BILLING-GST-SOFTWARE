import * as XLSX from 'xlsx';

export interface ExcelSheet {
  name: string;
  data: Record<string, any>[];
}

/**
 * Exports data into a structured Excel (.xlsx) workbook with multiple sheets
 */
export function exportReportToExcel(filename: string, sheets: ExcelSheet[]): void {
  const wb = XLSX.utils.book_new();

  for (const s of sheets) {
    const ws = XLSX.utils.json_to_sheet(s.data.length > 0 ? s.data : [{ Message: 'No records found' }]);
    // Sanitise sheet name (max 31 chars, no invalid chars)
    const safeName = s.name.replace(/[/\\?*[\]]/g, '').substring(0, 31) || 'Sheet1';
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }

  const finalName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, finalName);
}

/**
 * Downloads payload as a formatted JSON file (for GSTR-1, E-Way Bill, E-Invoice)
 */
export function exportJsonFile(filename: string, payload: any): void {
  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

import { buildPrintableHtmlDocument } from './print-calculations';

/**
 * Prints the active report container (or falls back to window.print) via native Electron print engine
 */
export async function printReportView(title = 'Financial & GST Report'): Promise<void> {
  const container = document.getElementById('reports-printable-area');
  if (container && window.api?.printHtml) {
    const html = buildPrintableHtmlDocument({
      bodyHtml: `<div style="padding:8px;background:#fff;color:#0f172a;">${container.innerHTML}</div>`,
      title,
      paperSize: 'A4',
      orientation: 'portrait',
      marginTopMm: 8,
      marginBottomMm: 8,
      marginLeftMm: 8,
      marginRightMm: 8,
    });
    await window.api.printHtml(html, { silent: false, paperSize: 'A4' });
    return;
  }
  window.print();
}

/**
 * Exports the active report container directly as a native Chromium PDF
 */
export async function exportReportToPdf(defaultFileName = 'Financial_Report'): Promise<void> {
  const container = document.getElementById('reports-printable-area');
  if (container && window.api?.exportPdf) {
    const html = buildPrintableHtmlDocument({
      bodyHtml: `<div style="padding:8px;background:#fff;color:#0f172a;">${container.innerHTML}</div>`,
      title: defaultFileName,
      paperSize: 'A4',
      orientation: 'portrait',
      marginTopMm: 8,
      marginBottomMm: 8,
      marginLeftMm: 8,
      marginRightMm: 8,
    });
    await window.api.exportPdf(html, {
      defaultFileName,
      paperSize: 'A4',
      orientation: 'portrait',
    });
    return;
  }
  window.print();
}
