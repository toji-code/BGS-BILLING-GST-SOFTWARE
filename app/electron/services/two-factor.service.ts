import crypto from 'crypto';
import QRCode from 'qrcode';
import nodemailer from 'nodemailer';
import { SecureVaultService } from './secure-vault.service';
import { GoogleOAuthService } from './google-oauth.service';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export type OtpPurpose = 'LOGIN_2FA' | 'PASSWORD_RESET' | 'VERIFY_EMAIL';

export interface EmailOtpRecord {
  hash: string;
  salt: string;
  expiresAt: number;
  attemptsLeft: number;
}

export function encodeBase32(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/=+$/g, '').replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * RFC 6238 HOTP/TOTP generator (HMAC-SHA1, 30s period, 6 digits).
 */
export function generateTotpCode(base32Secret: string, timestampMs = Date.now(), periodSec = 30, digits = 6): string {
  const key = decodeBase32(base32Secret);
  if (key.length === 0) {
    throw new Error('Invalid TOTP Base32 secret.');
  }
  const counter = Math.floor(timestampMs / 1000 / periodSec);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const mod = Math.pow(10, digits);
  return String(binary % mod).padStart(digits, '0');
}

export function generateTotpSecret(numBytes = 20): string {
  return encodeBase32(crypto.randomBytes(numBytes));
}

export function buildOtpAuthUri(accountLabel: string, base32Secret: string, issuer = 'BGS Billing'): string {
  const encodedIssuer = encodeURIComponent(issuer);
  const encodedLabel = encodeURIComponent(accountLabel);
  return `otpauth://totp/${encodedIssuer}:${encodedLabel}?secret=${base32Secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}

/**
 * Verifies a 6-digit RFC 6238 TOTP code across +/- window steps (default +/-1 = 90s drift tolerance).
 */
export function verifyTotpCode(
  base32Secret: string,
  code: string,
  window = 1,
  timestampMs = Date.now(),
  periodSec = 30
): boolean {
  const cleanCode = code.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;

  const candidateBuf = Buffer.from(cleanCode, 'utf-8');
  for (let step = -window; step <= window; step++) {
    const stepMs = timestampMs + step * periodSec * 1000;
    const expected = generateTotpCode(base32Secret, stepMs, periodSec, 6);
    const expectedBuf = Buffer.from(expected, 'utf-8');
    if (candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}

export class TwoFactorService {
  private static emailOtpStore: Map<string, EmailOtpRecord> = new Map();
  private static readonly OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
  private static readonly OTP_MAX_ATTEMPTS = 3;

  private static otpKey(purpose: OtpPurpose, email: string): string {
    return `${purpose}:${email.trim().toLowerCase()}`;
  }

  public static async createTotpEnrollment(accountLabel: string): Promise<{
    secret: string;
    otpAuthUri: string;
    qrDataUrl: string;
  }> {
    const secret = generateTotpSecret(20);
    const otpAuthUri = buildOtpAuthUri(accountLabel, secret, 'BGS Billing');
    const qrDataUrl = await QRCode.toDataURL(otpAuthUri, { width: 220, margin: 1 });
    return { secret, otpAuthUri, qrDataUrl };
  }

  public static verifyTotp(base32Secret: string, code: string, timestampMs = Date.now()): boolean {
    return verifyTotpCode(base32Secret, code, 1, timestampMs);
  }

  /**
   * Generates a cryptographically secure 6-digit OTP and returns salted scrypt record + plaintext.
   */
  public static generateEmailOtpPayload(ttlMs = TwoFactorService.OTP_TTL_MS, nowMs = Date.now()): {
    code: string;
    record: EmailOtpRecord;
  } {
    const code = String(crypto.randomInt(100000, 1000000));
    const { hash, salt } = SecureVaultService.hashSecret(code);
    return {
      code,
      record: {
        hash,
        salt,
        expiresAt: nowMs + ttlMs,
        attemptsLeft: TwoFactorService.OTP_MAX_ATTEMPTS,
      },
    };
  }

  public static verifyEmailOtpRecord(record: EmailOtpRecord, code: string, nowMs = Date.now()): {
    valid: boolean;
    expired?: boolean;
    exhausted?: boolean;
  } {
    if (nowMs > record.expiresAt) {
      return { valid: false, expired: true };
    }
    if (record.attemptsLeft <= 0) {
      return { valid: false, exhausted: true };
    }
    const cleanCode = code.trim();
    const ok = SecureVaultService.verifySecret(cleanCode, record.hash, record.salt);
    if (ok) {
      return { valid: true };
    }
    record.attemptsLeft -= 1;
    return { valid: false, exhausted: record.attemptsLeft <= 0 };
  }

  /**
   * Sends a real 6-digit OTP email via Gmail API (when OAuth connected) or SMTP (nodemailer).
   */
  public static async sendLiveEmailOtp(
    purpose: OtpPurpose,
    email: string,
    recipientName = 'User',
    options?: { allowGmailApi?: boolean }
  ): Promise<{ expiresAt: number; transport: 'GMAIL_API' | 'SMTP' }> {
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please provide a valid email address.');
    }

    const { code, record } = this.generateEmailOtpPayload();
    const key = this.otpKey(purpose, cleanEmail);
    this.emailOtpStore.set(key, record);

    const purposeLabel =
      purpose === 'LOGIN_2FA'
        ? 'Two-Factor Login Verification'
        : purpose === 'PASSWORD_RESET'
        ? 'Password / PIN Reset Verification'
        : 'Email Channel Verification';

    const subject = `[BGS Billing] ${purposeLabel} Code: ${code}`;
    const textBody =
      `Hello ${recipientName},\n\n` +
      `Your 6-digit ${purposeLabel} code is: ${code}\n\n` +
      `This code expires in 10 minutes and allows up to 3 attempts.\n` +
      `If you did not request this code, please secure your BGS Billing account immediately.\n`;

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; color: #0f172a;">
        <h2 style="margin: 0 0 8px; font-size: 18px; color: #1e293b;">BGS Billing Security Verification</h2>
        <p style="margin: 0 0 16px; font-size: 13px; color: #475569;">Hello ${recipientName}, use this verification code to complete <strong>${purposeLabel}</strong>:</p>
        <div style="background: #f1f5f9; border-radius: 10px; padding: 16px; text-align: center; font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f172a; margin-bottom: 16px;">
          ${code}
        </div>
        <p style="margin: 0; font-size: 12px; color: #64748b;">This code expires in <strong>10 minutes</strong> and allows a maximum of 3 verification attempts.</p>
      </div>
    `;

    let transport: 'GMAIL_API' | 'SMTP' | null = null;
    const errors: string[] = [];

    // 1. Try Gmail API OAuth transport first if connected and permitted for OTP dispatch
    const allowGmail = options?.allowGmailApi !== false;
    const googleTokens = allowGmail ? SecureVaultService.getGoogleTokens() : null;
    if (googleTokens?.access_token) {
      try {
        await GoogleOAuthService.sendGmailMessage(cleanEmail, subject, textBody, htmlBody);
        transport = 'GMAIL_API';
      } catch (err: any) {
        errors.push(`Gmail API: ${err.message}`);
      }
    }

    // 2. Fallback to SMTP via nodemailer if configured
    if (!transport) {
      const smtp = SecureVaultService.getSmtpConfig();
      if (smtp) {
        try {
          const mailer = nodemailer.createTransport({
            host: smtp.host,
            port: smtp.port,
            secure: smtp.secure,
            auth: { user: smtp.user, pass: smtp.pass },
          });
          await mailer.sendMail({
            from: `"${smtp.fromName || 'BGS Billing Security'}" <${smtp.user}>`,
            to: cleanEmail,
            subject,
            text: textBody,
            html: htmlBody,
          });
          transport = 'SMTP';
        } catch (err: any) {
          errors.push(`SMTP: ${err.message}`);
        }
      }
    }

    if (!transport) {
      this.emailOtpStore.delete(key);
      if (errors.length > 0) {
        throw new Error(`Failed to send verification email (${errors.join('; ')})`);
      }
      throw new Error(
        'No live email transport is configured. Connect your Google Account (with Gmail Send permission) or configure SMTP credentials in Cloud API / Security Setup.'
      );
    }

    return { expiresAt: record.expiresAt, transport };
  }

  public static verifyLiveEmailOtp(
    purpose: OtpPurpose,
    email: string,
    code: string
  ): { valid: boolean; error?: string } {
    const key = this.otpKey(purpose, email);
    const record = this.emailOtpStore.get(key);
    if (!record) {
      return { valid: false, error: 'No active OTP request found. Please request a new 6-digit code.' };
    }

    const res = this.verifyEmailOtpRecord(record, code);
    if (res.valid) {
      this.emailOtpStore.delete(key);
      return { valid: true };
    }
    if (res.expired) {
      this.emailOtpStore.delete(key);
      return { valid: false, error: 'OTP expired (10-minute limit). Please request a new code.' };
    }
    if (res.exhausted) {
      this.emailOtpStore.delete(key);
      return { valid: false, error: 'Maximum OTP attempts exceeded. Please request a new code.' };
    }
    return {
      valid: false,
      error: `Incorrect OTP code (${record.attemptsLeft} attempt${record.attemptsLeft === 1 ? '' : 's'} remaining).`,
    };
  }
}
