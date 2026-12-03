import QRCode from 'qrcode';
import { numberToWordsINR } from '../../utils/gst-calculator';
import { PaymentReceiptDispatchRow } from '../../types/marketing';

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatINR(val: number): string {
  return (Number(val) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export async function buildInvoiceAttachmentHtml(params: {
  transaction: any;
  companyName: string;
  companyPhone?: string;
  companyGstin?: string;
  companyAddress?: string;
  companyState?: string;
  upiId?: string;
  logoDataUrl?: string | null;
}): Promise<string> {
  const txn = params.transaction;
  const lineItems: any[] = Array.isArray(txn.line_items) ? txn.line_items : [];
  let upiQrDataUrl = '';
  const balanceDue = Number(txn.txn_balance_amount ?? txn.balance_due ?? 0);
  const totalAmt = Number(txn.txn_total_amount ?? txn.total_amount ?? 0);
  const receivedAmt = Number(txn.txn_cash_amount ?? txn.received_amount ?? 0);

  if (params.upiId) {
    try {
      const amtToPay = balanceDue > 0.01 ? balanceDue : totalAmt;
      const uri = `upi://pay?pa=${encodeURIComponent(params.upiId)}&pn=${encodeURIComponent(
        params.companyName || 'Merchant'
      )}${amtToPay > 0 ? `&am=${amtToPay.toFixed(2)}` : ''}&tn=${encodeURIComponent(
        txn.txn_ref_number_char || 'Invoice'
      )}&cu=INR`;
      upiQrDataUrl = await QRCode.toDataURL(uri, { width: 120, margin: 1 });
    } catch {
      upiQrDataUrl = '';
    }
  }

  const rowsHtml = lineItems
    .map((li, idx) => {
      const qty = Number(li.quantity ?? li.lineitem_qty ?? 0);
      const rate = Number(li.priceperunit ?? li.lineitem_price_per_unit ?? 0);
      const disc = Number(li.discount_amount ?? li.lineitem_discount_amount ?? 0);
      const taxAmt = Number(li.lineitem_tax_amount ?? 0);
      const total = Number(li.total_amount ?? li.lineitem_total_amount ?? 0);
      return `
        <tr>
          <td style="text-align:center;">${idx + 1}</td>
          <td>
            <strong>${escapeHtml(li.item_name || li.lineitem_name || 'Item')}</strong>
            ${li.hsn_sac_code ? `<div style="font-size:10px;color:#64748b;">HSN: ${escapeHtml(li.hsn_sac_code)}</div>` : ''}
          </td>
          <td style="text-align:right;">${qty} ${escapeHtml(li.unit_name || '')}</td>
          <td style="text-align:right;">₹${formatINR(rate)}</td>
          <td style="text-align:right;">₹${formatINR(disc)}</td>
          <td style="text-align:right;">₹${formatINR(taxAmt)}</td>
          <td style="text-align:right;font-weight:700;">₹${formatINR(total)}</td>
        </tr>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(txn.txn_ref_number_char || 'Invoice')}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 0; font-size: 12px; }
    .box { border: 1.5px solid #1e293b; border-radius: 6px; padding: 18px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #1d4ed8; padding-bottom: 12px; margin-bottom: 14px; }
    .grid2 { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 14px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px 12px; border-radius: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th { background: #1e293b; color: #ffffff; padding: 7px 8px; text-align: left; font-size: 11px; text-transform: uppercase; }
    td { border-bottom: 1px solid #e2e8f0; padding: 7px 8px; font-size: 11.5px; }
    .totals { display: flex; justify-content: space-between; gap: 16px; margin-top: 8px; }
    .summary { width: 280px; border: 1px solid #cbd5e1; border-radius: 4px; padding: 10px; background: #f8fafc; }
    .summary-row { display: flex; justify-content: space-between; padding: 3px 0; }
    .grand { font-size: 15px; font-weight: 800; color: #1d4ed8; border-top: 1.5px solid #94a3b8; margin-top: 6px; padding-top: 6px; }
  </style>
</head>
<body>
  <div class="box">
    <div class="header">
      <div style="display:flex;gap:12px;align-items:flex-start;">
        ${params.logoDataUrl ? `<img src="${params.logoDataUrl}" style="max-height:54px;max-width:96px;object-fit:contain;" />` : ''}
        <div>
          <div style="font-size:18px;font-weight:900;color:#1d4ed8;text-transform:uppercase;">${escapeHtml(params.companyName)}</div>
          ${params.companyAddress ? `<div style="color:#475569;margin-top:2px;">${escapeHtml(params.companyAddress)}</div>` : ''}
          <div style="color:#334155;font-size:11px;margin-top:3px;">
            ${params.companyGstin ? `<span>GSTIN: <strong>${escapeHtml(params.companyGstin)}</strong></span> &nbsp;|&nbsp; ` : ''}
            ${params.companyPhone ? `<span>Phone: ${escapeHtml(params.companyPhone)}</span>` : ''}
          </div>
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:16px;font-weight:900;color:#1e293b;letter-spacing:0.5px;">TAX INVOICE</div>
        <div style="font-family:monospace;font-weight:700;margin-top:4px;">Invoice #: ${escapeHtml(txn.txn_ref_number_char || '')}</div>
        <div style="color:#475569;font-size:11px;margin-top:2px;">Date: ${escapeHtml(String(txn.txn_date || '').slice(0, 10))}</div>
      </div>
    </div>

    <div class="grid2">
      <div>
        <div style="font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700;">Bill To</div>
        <div style="font-size:14px;font-weight:800;margin-top:2px;">${escapeHtml(txn.party_name || 'Customer')}</div>
        ${txn.party_phone ? `<div style="font-size:11px;color:#334155;">Phone: ${escapeHtml(txn.party_phone)}</div>` : ''}
        ${txn.party_gstin ? `<div style="font-size:11px;color:#334155;">GSTIN: ${escapeHtml(txn.party_gstin)}</div>` : ''}
      </div>
      <div style="text-align:right;">
        <div style="font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700;">Place of Supply</div>
        <div style="font-weight:600;margin-top:2px;">${escapeHtml(txn.place_of_supply || params.companyState || '')}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:36px;text-align:center;">#</th>
          <th>Item Description</th>
          <th style="text-align:right;">Qty</th>
          <th style="text-align:right;">Rate</th>
          <th style="text-align:right;">Disc</th>
          <th style="text-align:right;">GST Tax</th>
          <th style="text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="7" style="text-align:center;color:#64748b;">No line items recorded</td></tr>'}
      </tbody>
    </table>

    <div class="totals">
      <div style="flex:1;display:flex;gap:14px;align-items:flex-start;">
        ${
          upiQrDataUrl
            ? `<div style="text-align:center;border:1px solid #cbd5e1;padding:6px;border-radius:6px;background:#fff;">
                <img src="${upiQrDataUrl}" style="width:94px;height:94px;" />
                <div style="font-size:9px;font-weight:700;color:#1d4ed8;">SCAN TO PAY UPI</div>
              </div>`
            : ''
        }
        <div>
          <div style="font-size:10px;text-transform:uppercase;color:#64748b;font-weight:700;">Amount in Words</div>
          <div style="font-weight:600;margin-top:2px;">${escapeHtml(numberToWordsINR(totalAmt))}</div>
        </div>
      </div>
      <div class="summary">
        <div class="summary-row"><span>Taxable Value</span><span>₹${formatINR(Number(txn.txn_sub_total || totalAmt - Number(txn.txn_tax_amount || 0)))}</span></div>
        <div class="summary-row"><span>Total GST Tax</span><span>₹${formatINR(Number(txn.txn_tax_amount || 0))}</span></div>
        <div class="summary-row grand"><span>Grand Total</span><span>₹${formatINR(totalAmt)}</span></div>
        <div class="summary-row" style="margin-top:4px;color:#059669;"><span>Received</span><span>₹${formatINR(receivedAmt)}</span></div>
        <div class="summary-row" style="color:${balanceDue > 0 ? '#dc2626' : '#059669'};font-weight:700;"><span>Balance Due</span><span>₹${formatINR(balanceDue)}</span></div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function buildPaymentReceiptAttachmentHtml(params: {
  payment: PaymentReceiptDispatchRow;
  companyName: string;
  companyPhone?: string;
  companyGstin?: string;
  companyAddress?: string;
}): string {
  const p = params.payment;
  const isIn = p.txn_type === 3;
  const title = isIn ? 'PAYMENT RECEIPT' : 'PAYMENT VOUCHER';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(p.txn_ref_number_char)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 0; font-size: 13px; }
    .card { border: 1.5px solid #1e293b; border-radius: 8px; padding: 22px; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #059669; padding-bottom: 12px; margin-bottom: 16px; }
    .info { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; margin-bottom: 16px; }
    .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <div>
        <div style="font-size:18px;font-weight:900;color:#059669;">${escapeHtml(params.companyName)}</div>
        ${params.companyAddress ? `<div style="color:#475569;font-size:11px;">${escapeHtml(params.companyAddress)}</div>` : ''}
        <div style="font-size:11px;color:#334155;">
          ${params.companyGstin ? `GSTIN: ${escapeHtml(params.companyGstin)} | ` : ''}
          ${params.companyPhone ? `Ph: ${escapeHtml(params.companyPhone)}` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:16px;font-weight:900;color:#059669;">${title}</div>
        <div style="font-family:monospace;font-weight:700;margin-top:4px;">No: ${escapeHtml(p.txn_ref_number_char)}</div>
        <div style="font-size:11px;color:#475569;">Date: ${escapeHtml(String(p.txn_date || '').slice(0, 10))}</div>
      </div>
    </div>

    <div class="info">
      <div class="row"><span>${isIn ? 'Received From' : 'Paid To'}</span><strong>${escapeHtml(p.party_name)}</strong></div>
      <div class="row"><span>Payment Mode</span><strong>${escapeHtml(p.payment_mode)}</strong></div>
      ${p.reference_number ? `<div class="row"><span>Reference / Cheque #</span><strong>${escapeHtml(p.reference_number)}</strong></div>` : ''}
      <div class="row" style="border-bottom:none;font-size:16px;color:#059669;padding-top:10px;">
        <span><strong>Amount</strong></span>
        <strong>₹${formatINR(p.total_amount)}</strong>
      </div>
    </div>

    <div>
      <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Amount in Words</div>
      <div style="font-weight:600;margin-top:3px;">${escapeHtml(numberToWordsINR(p.total_amount))}</div>
    </div>
  </div>
</body>
</html>`;
}

export function buildExpenseAttachmentHtml(params: {
  expense: {
    txn_ref_number_char: string;
    txn_date: string;
    category_name: string;
    amount: number;
    tax_amount?: number;
    payment_mode: string;
    bank_account_name?: string;
    vendor_name?: string;
    notes?: string;
    reference_number?: string;
  };
  companyName: string;
  companyPhone?: string;
  companyGstin?: string;
}): string {
  const e = params.expense;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(e.txn_ref_number_char || 'Expense')}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 0; font-size: 13px; }
    .card { border: 1.5px solid #1e293b; border-radius: 8px; padding: 22px; }
    .hdr { display: flex; justify-content: space-between; border-bottom: 2px solid #dc2626; padding-bottom: 12px; margin-bottom: 16px; }
    .info { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 14px; margin-bottom: 16px; }
    .row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="hdr">
      <div>
        <div style="font-size:18px;font-weight:900;color:#dc2626;">${escapeHtml(params.companyName)}</div>
        <div style="font-size:11px;color:#334155;">
          ${params.companyGstin ? `GSTIN: ${escapeHtml(params.companyGstin)} | ` : ''}
          ${params.companyPhone ? `Ph: ${escapeHtml(params.companyPhone)}` : ''}
        </div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:16px;font-weight:900;color:#dc2626;">EXPENSE VOUCHER</div>
        <div style="font-family:monospace;font-weight:700;margin-top:4px;">No: ${escapeHtml(e.txn_ref_number_char)}</div>
        <div style="font-size:11px;color:#475569;">Date: ${escapeHtml(String(e.txn_date || '').slice(0, 10))}</div>
      </div>
    </div>
    <div class="info">
      <div class="row"><span>Expense Category</span><strong>${escapeHtml(e.category_name)}</strong></div>
      ${e.vendor_name ? `<div class="row"><span>Paid To / Vendor</span><strong>${escapeHtml(e.vendor_name)}</strong></div>` : ''}
      <div class="row"><span>Payment Mode</span><strong>${escapeHtml(e.payment_mode)}${e.bank_account_name ? ` (${escapeHtml(e.bank_account_name)})` : ''}</strong></div>
      ${e.reference_number ? `<div class="row"><span>Reference #</span><strong>${escapeHtml(e.reference_number)}</strong></div>` : ''}
      ${e.notes ? `<div class="row"><span>Notes</span><span>${escapeHtml(e.notes)}</span></div>` : ''}
      <div class="row" style="border-bottom:none;font-size:16px;color:#dc2626;padding-top:10px;">
        <span><strong>Total Expense</strong></span>
        <strong>₹${formatINR(e.amount)}</strong>
      </div>
    </div>
    <div>
      <div style="font-size:11px;color:#64748b;text-transform:uppercase;font-weight:700;">Amount in Words</div>
      <div style="font-weight:600;margin-top:3px;">${escapeHtml(numberToWordsINR(e.amount))}</div>
    </div>
  </div>
</body>
</html>`;
}

export function buildGenericReportAttachmentHtml(params: {
  title: string;
  subtitle?: string;
  companyName: string;
  companyGstin?: string;
  companyPhone?: string;
  summaryPairs?: Array<{ label: string; value: string }>;
  columns: Array<{ key: string; label: string; align?: 'left' | 'right' | 'center' }>;
  rows: Array<Record<string, string | number>>;
  totalsRow?: Record<string, string | number>;
}): string {
  const thCells = params.columns
    .map(
      (c) =>
        `<th style="text-align:${c.align || 'left'};padding:7px 8px;background:#1e293b;color:#fff;font-size:11px;text-transform:uppercase;">${escapeHtml(c.label)}</th>`
    )
    .join('');

  const bodyRows = params.rows
    .slice(0, 300)
    .map((r) => {
      const tds = params.columns
        .map(
          (c) =>
            `<td style="text-align:${c.align || 'left'};padding:6px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;">${escapeHtml(r[c.key] ?? '')}</td>`
        )
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  const summaryHtml =
    params.summaryPairs && params.summaryPairs.length > 0
      ? `<div style="display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          ${params.summaryPairs
            .map(
              (s) =>
                `<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:4px;padding:6px 10px;">
                  <div style="font-size:10px;color:#64748b;text-transform:uppercase;font-weight:700;">${escapeHtml(s.label)}</div>
                  <div style="font-size:13px;font-weight:800;color:#0f172a;">${escapeHtml(s.value)}</div>
                </div>`
            )
            .join('')}
        </div>`
      : '';

  const footerHtml = params.totalsRow
    ? `<tfoot><tr style="background:#f1f5f9;font-weight:800;border-top:2px solid #94a3b8;">${params.columns
        .map(
          (c) =>
            `<td style="text-align:${c.align || 'left'};padding:7px 8px;font-size:11px;">${escapeHtml(
              params.totalsRow?.[c.key] ?? ''
            )}</td>`
        )
        .join('')}</tr></tfoot>`
    : '';

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; margin: 0; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;border-bottom:2px solid #1d4ed8;padding-bottom:10px;margin-bottom:12px;">
    <div>
      <div style="font-size:17px;font-weight:900;color:#1d4ed8;">${escapeHtml(params.companyName)}</div>
      <div style="font-size:11px;color:#475569;">
        ${params.companyGstin ? `GSTIN: ${escapeHtml(params.companyGstin)} | ` : ''}
        ${params.companyPhone ? `Ph: ${escapeHtml(params.companyPhone)}` : ''}
      </div>
    </div>
    <div style="text-align:right;">
      <div style="font-size:15px;font-weight:900;">${escapeHtml(params.title)}</div>
      ${params.subtitle ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml(params.subtitle)}</div>` : ''}
    </div>
  </div>
  ${summaryHtml}
  <table>
    <thead><tr>${thCells}</tr></thead>
    <tbody>${bodyRows || `<tr><td colspan="${Math.max(1, params.columns.length)}" style="text-align:center;padding:12px;color:#64748b;">No records found</td></tr>`}</tbody>
    ${footerHtml}
  </table>
</body>
</html>`;
}
