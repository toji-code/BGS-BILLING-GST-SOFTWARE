import fs from 'fs';
import nodemailer from 'nodemailer';
import { getDatabaseConnection } from '../db/connection';
import { SecureVaultService } from './secure-vault.service';
import { GmailAttachment, GoogleOAuthService } from './google-oauth.service';
import { ActivityLoggerService } from './activity-logger.service';
import { SyncEngineService } from './sync-engine.service';

export interface EmailAttachmentInput {
  filename: string;
  content?: Buffer;
  contentBase64?: string;
  path?: string;
  contentType?: string;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
  attachments?: EmailAttachmentInput[];
  allowGmailApi?: boolean;
  fromName?: string;
}

export interface SendEmailResult {
  success: boolean;
  provider?: 'gmail' | 'smtp';
  messageId?: string;
  error?: string;
}

export interface SendInvoiceEmailInput {
  toEmail: string;
  customerName?: string;
  partyId?: number | null;
  saveEmailToParty?: boolean;
  invoiceNumber: string;
  docLabel?: string;
  companyName?: string;
  invoiceDate?: string;
  totalAmount?: number;
  balanceDue?: number;
  htmlContent: string;
  pdfFileName?: string;
  paperSize?: 'A4' | 'A5' | 'Letter' | '2inch' | '3inch' | '4inch';
  isThermal?: boolean;
  customSubject?: string;
  customMessage?: string;
  pdfBuffer?: Buffer;
}

export interface SendInvoiceEmailResult extends SendEmailResult {
  toEmail?: string;
  partyUpdated?: boolean;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeAttachments(attachments?: EmailAttachmentInput[]): GmailAttachment[] {
  const out: GmailAttachment[] = [];
  for (const att of attachments || []) {
    if (!att || !att.filename) continue;
    let buf: Buffer | null = null;
    if (att.content && Buffer.isBuffer(att.content)) {
      buf = att.content;
    } else if (att.contentBase64) {
      buf = Buffer.from(att.contentBase64, 'base64');
    } else if (att.path && fs.existsSync(att.path)) {
      buf = fs.readFileSync(att.path);
    }
    if (buf && buf.length > 0) {
      out.push({
        filename: att.filename,
        content: buf,
        contentType: att.contentType || (att.filename.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'),
      });
    }
  }
  return out;
}

/**
 * Resolves Gmail/SMTP transport permissions consistently across OTP & invoice emails.
 */
export function resolveGmailSendEligibility(): {
  hasGoogleTokens: boolean;
  gmailEnabledSetting: boolean;
  otpEnabledSetting: boolean;
  smtpConfigured: boolean;
} {
  const tokens = SecureVaultService.getGoogleTokens();
  const hasGoogleTokens = Boolean(tokens && (tokens.access_token || tokens.refresh_token));
  const smtpConfigured = Boolean(SecureVaultService.getSmtpConfig());

  let gmailEnabledSetting = true;
  let otpEnabledSetting = true;
  try {
    const conn = getDatabaseConnection();
    const readFlag = (key: string): boolean => {
      const row = conn.prepare('SELECT setting_value FROM kb_settings WHERE setting_key = ?').get(key) as
        | { setting_value?: string }
        | undefined;
      if (!row || row.setting_value === undefined || row.setting_value === null) return true;
      return row.setting_value !== '0' && row.setting_value.toLowerCase() !== 'false';
    };
    gmailEnabledSetting = readFlag('google_gmail_enabled');
    otpEnabledSetting = readFlag('google_otp_enabled');
  } catch {
    // DB may not be open in standalone CLI/unit-test checks
  }

  return { hasGoogleTokens, gmailEnabledSetting, otpEnabledSetting, smtpConfigured };
}

export class EmailDispatchService {
  /**
   * Unified email transport:
   * 1. Connected Google OAuth Gmail API (auto-refreshes access token prior to dispatch + retries once on 401).
   * 2. Configured Custom SMTP (nodemailer) fallback when Gmail OAuth is disconnected or fails.
   */
  public static async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const cleanTo = String(input.to || '').trim();
    if (!isValidEmailAddress(cleanTo)) {
      return { success: false, error: 'Please enter a valid recipient email address.' };
    }

    const attachments = normalizeAttachments(input.attachments);
    const eligibility = resolveGmailSendEligibility();
    const allowGmail =
      input.allowGmailApi !== undefined
        ? input.allowGmailApi
        : eligibility.gmailEnabledSetting || !eligibility.smtpConfigured;

    const errors: string[] = [];

    if (allowGmail && eligibility.hasGoogleTokens) {
      try {
        const res = await GoogleOAuthService.sendGmailMessage(
          cleanTo,
          input.subject,
          input.text,
          input.html,
          attachments
        );
        return {
          success: true,
          provider: 'gmail',
          messageId: res.messageId,
        };
      } catch (err: any) {
        errors.push(`Gmail: ${err?.message || String(err)}`);
      }
    }

    const smtp = SecureVaultService.getSmtpConfig();
    if (smtp) {
      try {
        const mailer = nodemailer.createTransport({
          host: smtp.host,
          port: smtp.port,
          secure: smtp.secure,
          auth: { user: smtp.user, pass: smtp.pass },
        });
        const info = await mailer.sendMail({
          from: `"${input.fromName || smtp.fromName || 'BGS Billing'}" <${smtp.user}>`,
          to: cleanTo,
          subject: input.subject,
          text: input.text,
          html: input.html,
          attachments: attachments.map((att) => ({
            filename: att.filename,
            content: att.content,
            contentType: att.contentType,
          })),
        });
        return {
          success: true,
          provider: 'smtp',
          messageId: info.messageId,
        };
      } catch (err: any) {
        errors.push(`SMTP: ${err?.message || String(err)}`);
      }
    }

    if (errors.length > 0) {
      return { success: false, error: `Email dispatch failed (${errors.join('; ')})` };
    }

    return {
      success: false,
      error:
        'No email sender is connected. Connect your Google Account (Gmail Send) or configure Custom SMTP in Sync & Accounts / Security Setup.',
    };
  }

  /**
   * Renders an invoice/document HTML layout directly to a PDF buffer in Electron and
   * dispatches it in 1 click via connected Gmail OAuth or Custom SMTP.
   */
  public static async sendInvoiceEmail(input: SendInvoiceEmailInput): Promise<SendInvoiceEmailResult> {
    const cleanEmail = String(input.toEmail || '').trim();
    if (!isValidEmailAddress(cleanEmail)) {
      return { success: false, error: 'Please enter a valid customer email address.' };
    }

    if (!input.pdfBuffer && (!input.htmlContent || !input.htmlContent.trim())) {
      return { success: false, error: 'Invoice print layout is empty; cannot generate PDF attachment.' };
    }

    let pdfBuffer = input.pdfBuffer;
    if (!pdfBuffer) {
      // Dynamic import keeps PrintService (and BrowserWindow) decoupled during pure Node tests
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { PrintService } = require('./print.service');
      pdfBuffer = await PrintService.renderHtmlToPdfBuffer(input.htmlContent, {
        paperSize: input.paperSize || 'A4',
        isThermal: Boolean(input.isThermal),
      });
    }

    if (!pdfBuffer || pdfBuffer.length === 0) {
      return { success: false, error: 'Failed to generate invoice PDF buffer.' };
    }

    const docLabel = input.docLabel || 'Invoice';
    const invNo = input.invoiceNumber || 'Document';
    const compName = input.companyName || 'Our Business';
    const custName = input.customerName || 'Customer';
    const totalAmt = Number(input.totalAmount ?? 0);
    const balDue = Number(input.balanceDue ?? 0);
    const rawDate = String(input.invoiceDate || '').slice(0, 10);

    const subject =
      input.customSubject?.trim() || `${docLabel} ${invNo} from ${compName}`;

    const textBody =
      input.customMessage?.trim() ||
      `Hello ${custName},\n\n` +
        `Please find attached your ${docLabel} (${invNo}) from ${compName}.\n\n` +
        `${rawDate ? `Date: ${rawDate}\n` : ''}` +
        `Total Amount: INR ${totalAmt.toFixed(2)}\n` +
        `${balDue > 0 ? `Balance Due: INR ${balDue.toFixed(2)}\n` : ''}\n` +
        `Thank you for your business!\n${compName}`;

    const htmlBody = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; color: #0f172a; background: #ffffff;">
        <div style="background: #b91c1c; color: #ffffff; padding: 18px 24px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; opacity: 0.9;">${escapeHtml(compName)}</div>
          <h2 style="margin: 4px 0 0; font-size: 18px;">${escapeHtml(docLabel)} #${escapeHtml(invNo)}</h2>
        </div>
        <div style="padding: 22px 24px; font-size: 13px; line-height: 1.6;">
          <p style="margin: 0 0 12px;">Hello <strong>${escapeHtml(custName)}</strong>,</p>
          <p style="margin: 0 0 16px; color: #475569;">Please find attached the PDF copy of your <strong>${escapeHtml(docLabel)}</strong>.</p>
          <table style="width: 100%; border-collapse: collapse; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 16px;">
            <tr>
              <td style="padding: 9px 12px; color: #64748b;">Document #</td>
              <td style="padding: 9px 12px; text-align: right; font-weight: 700;">${escapeHtml(invNo)}</td>
            </tr>
            ${rawDate ? `<tr><td style="padding: 9px 12px; color: #64748b; border-top: 1px solid #e2e8f0;">Date</td><td style="padding: 9px 12px; text-align: right; border-top: 1px solid #e2e8f0;">${escapeHtml(rawDate)}</td></tr>` : ''}
            <tr>
              <td style="padding: 9px 12px; color: #64748b; border-top: 1px solid #e2e8f0;">Total Amount</td>
              <td style="padding: 9px 12px; text-align: right; font-weight: 700; border-top: 1px solid #e2e8f0;">&#8377;${totalAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
            ${balDue > 0 ? `<tr><td style="padding: 9px 12px; color: #b91c1c; border-top: 1px solid #e2e8f0;">Balance Due</td><td style="padding: 9px 12px; text-align: right; font-weight: 700; color: #b91c1c; border-top: 1px solid #e2e8f0;">&#8377;${balDue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>` : ''}
          </table>
          <p style="margin: 0; font-size: 12px; color: #64748b;">Thank you for choosing ${escapeHtml(compName)}.</p>
        </div>
      </div>
    `;

    const safeFileName = `${(input.pdfFileName || invNo || 'Invoice').replace(/[<>:"/\\|?*\r\n]+/g, '_')}.pdf`;

    const sendRes = await this.sendEmail({
      to: cleanEmail,
      subject,
      text: textBody,
      html: htmlBody,
      fromName: compName,
      attachments: [
        {
          filename: safeFileName,
          content: pdfBuffer,
          contentType: 'application/pdf',
        },
      ],
    });

    if (!sendRes.success) {
      return {
        ...sendRes,
        toEmail: cleanEmail,
      };
    }

    let partyUpdated = false;
    if (input.saveEmailToParty && input.partyId) {
      try {
        const conn = getDatabaseConnection();
        conn
          .prepare('UPDATE kb_names SET email = ?, name_date_modified = CURRENT_TIMESTAMP WHERE name_id = ?')
          .run(cleanEmail, input.partyId);
        SyncEngineService.recordSyncMutation(
          { tableName: 'kb_names', pkValue: input.partyId, operation: 'UPSERT' },
          conn
        );
        partyUpdated = true;
      } catch (err) {
        console.warn('[EmailDispatchService] Failed to persist email to party profile:', err);
      }
    }

    try {
      ActivityLoggerService.log({
        actionType: 'EXPORT',
        moduleName: 'Sales & Billing',
        description: `Emailed ${docLabel} ${invNo} PDF to ${cleanEmail} via ${sendRes.provider?.toUpperCase()}`,
        entityType: 'email_invoice',
        entityId: cleanEmail,
      });
    } catch {
      // Ignore activity logger errors outside active app session
    }

    return {
      ...sendRes,
      toEmail: cleanEmail,
      partyUpdated,
    };
  }
}
