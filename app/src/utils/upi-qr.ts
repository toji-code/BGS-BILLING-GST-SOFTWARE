import QRCode from 'qrcode';

export interface UpiParams {
  upiId: string;
  payeeName: string;
  amount?: number;
  transactionNote?: string;
  currency?: string;
}

/**
 * Builds standard NPCI UPI Deep Link format:
 * upi://pay?pa=<upiId>&pn=<payeeName>&am=<amount>&cu=INR&tn=<note>
 */
export function generateUpiUrl(params: UpiParams): string {
  const url = new URL('upi://pay');
  url.searchParams.set('pa', params.upiId.trim());
  url.searchParams.set('pn', params.payeeName.trim());
  url.searchParams.set('cu', params.currency || 'INR');

  if (params.amount !== undefined && params.amount > 0) {
    url.searchParams.set('am', params.amount.toFixed(2));
  }

  if (params.transactionNote) {
    url.searchParams.set('tn', params.transactionNote.trim());
  }

  return url.toString();
}

/**
 * Generates Base64 Data URL for QR Code display in <img> tags
 */
export async function generateQrDataUrl(text: string, options?: QRCode.QRCodeToDataURLOptions): Promise<string> {
  try {
    return await QRCode.toDataURL(text, {
      width: 240,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
      ...options,
    });
  } catch (err) {
    console.error('[UpiQR] Failed to generate QR data URL:', err);
    return '';
  }
}

/**
 * Generates raw SVG string for embedding in printable A4 / thermal invoice receipts
 */
export async function generateQrSvg(text: string, options?: QRCode.QRCodeToStringOptions): Promise<string> {
  try {
    return await QRCode.toString(text, {
      type: 'svg',
      margin: 1,
      width: 160,
      ...options,
    });
  } catch (err) {
    console.error('[UpiQR] Failed to generate QR SVG:', err);
    return '';
  }
}
