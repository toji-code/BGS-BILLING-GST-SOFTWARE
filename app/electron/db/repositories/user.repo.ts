import crypto from 'crypto';
import { getDatabaseConnection, SQLiteConnection } from '../connection';
import { CreateUserInput, TwoFactorMethod, User, UserRole } from '../../../src/types/user';
import { SecureVaultService } from '../../services/secure-vault.service';
import { TwoFactorService } from '../../services/two-factor.service';
import { GoogleOAuthService } from '../../services/google-oauth.service';

interface PendingChallenge {
  userId: number;
  method: TwoFactorMethod;
  rememberDevice: boolean;
  expiresAt: number;
}

function hashLegacyPinSha256(pin: string): string {
  return crypto.createHash('sha256').update(pin).digest('hex');
}

function maskEmail(email?: string | null): string {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
}

export class UserRepository {
  private db?: SQLiteConnection;
  private static pendingTotpSecrets: Map<number, { secret: string; expiresAt: number }> = new Map();
  private static pending2FAChallenges: Map<string, PendingChallenge> = new Map();

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  private mapUserRow(r: any): User {
    return {
      user_id: r.user_id,
      username: r.username,
      email: r.email || undefined,
      role: (r.role || 'ADMIN') as UserRole,
      has_pin: Boolean(r.pin_hash && String(r.pin_hash).length > 0),
      has_password: Boolean(r.password_hash && String(r.password_hash).length > 0),
      two_factor_enabled: Boolean(r.two_factor_enabled),
      two_factor_method: (r.two_factor_method as TwoFactorMethod) || 'TOTP',
      email_verified: Boolean(r.email_verified),
      last_login_at: r.last_login_at || undefined,
      is_active: r.is_active,
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  }

  public listUsers(): User[] {
    const conn = this.getConn();
    const rows = conn
      .prepare(
        `SELECT user_id, username, email, role, pin_hash, password_hash, two_factor_enabled, two_factor_method,
                email_verified, last_login_at, is_active, created_at, updated_at
         FROM urp_users WHERE is_active = 1 ORDER BY user_id ASC`
      )
      .all() as any[];

    return rows.map((r) => this.mapUserRow(r));
  }

  public getUser(userId: number): User | null {
    const conn = this.getConn();
    const r = conn
      .prepare(
        `SELECT user_id, username, email, role, pin_hash, password_hash, two_factor_enabled, two_factor_method,
                email_verified, last_login_at, is_active, created_at, updated_at
         FROM urp_users WHERE user_id = ?`
      )
      .get(userId) as any;

    if (!r) return null;
    return this.mapUserRow(r);
  }

  public verifyPin(userId: number, pin: string): boolean {
    const conn = this.getConn();
    const r = conn.prepare('SELECT pin_hash FROM urp_users WHERE user_id = ?').get(userId) as any;
    if (!r) return false;
    if (!r.pin_hash) return true; // No PIN configured

    const stored = String(r.pin_hash);
    if (stored.startsWith('scrypt:')) {
      const parts = stored.split(':');
      if (parts.length !== 3) return false;
      return SecureVaultService.verifySecret(pin, parts[2], parts[1]);
    }

    // Legacy SHA-256 fallback (auto-upgrade to scrypt upon verification)
    const legacyMatch = stored === hashLegacyPinSha256(pin);
    if (legacyMatch) {
      this.setPin(userId, pin);
    }
    return legacyMatch;
  }

  public setPin(userId: number, pin: string | null): boolean {
    const conn = this.getConn();
    let storedHash: string | null = null;
    if (pin && pin.trim().length > 0) {
      const { hash, salt } = SecureVaultService.hashSecret(pin.trim());
      storedHash = `scrypt:${salt}:${hash}`;
    }
    const res = conn
      .prepare('UPDATE urp_users SET pin_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
      .run(storedHash, userId);
    return res.changes > 0;
  }

  public createUser(input: CreateUserInput): User {
    const conn = this.getConn();
    let pinStored: string | null = null;
    if (input.pin && input.pin.trim().length > 0) {
      const { hash, salt } = SecureVaultService.hashSecret(input.pin.trim());
      pinStored = `scrypt:${salt}:${hash}`;
    }
    let passwordHash: string | null = null;
    let passwordSalt: string | null = null;
    if (input.password && input.password.trim().length >= 6) {
      const hashed = SecureVaultService.hashSecret(input.password);
      passwordHash = hashed.hash;
      passwordSalt = hashed.salt;
    }

    const cleanEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null;
    const res = conn
      .prepare(
        `INSERT INTO urp_users (username, email, role, pin_hash, password_hash, password_salt, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(input.username.trim(), cleanEmail, input.role, pinStored, passwordHash, passwordSalt);

    return this.getUser(res.lastInsertRowid)!;
  }

  public updateUser(userId: number, input: Partial<CreateUserInput>): User {
    const conn = this.getConn();
    if (input.username) {
      conn
        .prepare('UPDATE urp_users SET username = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(input.username.trim(), userId);
    }
    if (input.email !== undefined) {
      const cleanEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null;
      conn
        .prepare('UPDATE urp_users SET email = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(cleanEmail, userId);
    }
    if (input.role) {
      conn
        .prepare('UPDATE urp_users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(input.role, userId);
    }
    if (input.password && input.password.trim().length >= 6) {
      const { hash, salt } = SecureVaultService.hashSecret(input.password);
      conn
        .prepare(
          'UPDATE urp_users SET password_hash = ?, password_salt = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?'
        )
        .run(hash, salt, userId);
    }
    if (input.pin !== undefined) {
      this.setPin(userId, input.pin);
    }
    return this.getUser(userId)!;
  }

  // =========================================================================
  // Live Authentication, Onboarding, Lockout & 2FA Flows
  // =========================================================================

  public getAuthBootstrapStatus(): {
    needsOnboarding: boolean;
    hasRememberedSession: boolean;
    rememberedUser: User | null;
    hasGoogleOAuthConfigured: boolean;
    smtpConfigured: boolean;
  } {
    const conn = this.getConn();
    const adminWithPwd = conn
      .prepare(
        `SELECT user_id FROM urp_users
         WHERE is_active = 1 AND role IN ('OWNER', 'ADMIN') AND password_hash IS NOT NULL AND password_hash != ''
         LIMIT 1`
      )
      .get() as any;

    const needsOnboarding = !adminWithPwd;
    let rememberedUser: User | null = null;

    if (!needsOnboarding) {
      const sess = SecureVaultService.getValidRememberedSession();
      if (sess?.userId) {
        const u = this.getUser(sess.userId);
        if (u && u.is_active === 1) {
          rememberedUser = u;
        }
      }
    }

    return {
      needsOnboarding,
      hasRememberedSession: Boolean(rememberedUser),
      rememberedUser,
      hasGoogleOAuthConfigured: Boolean(SecureVaultService.getGoogleOAuthClient()?.clientId),
      smtpConfigured: Boolean(SecureVaultService.getSmtpConfig()),
    };
  }

  public completeOnboarding(input: {
    username: string;
    email: string;
    password: string;
    rememberDevice?: boolean;
  }): { user: User } {
    const conn = this.getConn();
    const cleanName = input.username.trim();
    const cleanEmail = input.email.trim().toLowerCase();

    if (cleanName.length < 2) {
      throw new Error('Full Name / Admin Username must be at least 2 characters.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid Admin Email address.');
    }
    if (!input.password || input.password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }

    const { hash, salt } = SecureVaultService.hashSecret(input.password);
    const existingAdmin = conn
      .prepare(`SELECT user_id FROM urp_users WHERE user_id = 1`)
      .get() as any;

    let adminId = 1;
    if (existingAdmin) {
      conn
        .prepare(
          `UPDATE urp_users
           SET username = ?, email = ?, role = 'OWNER', password_hash = ?, password_salt = ?,
               failed_attempts = 0, locked_until = NULL, last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE user_id = 1`
        )
        .run(cleanName, cleanEmail, hash, salt);
    } else {
      const ins = conn
        .prepare(
          `INSERT INTO urp_users (username, email, role, password_hash, password_salt, is_active, last_login_at)
           VALUES (?, ?, 'OWNER', ?, ?, 1, CURRENT_TIMESTAMP)`
        )
        .run(cleanName, cleanEmail, hash, salt);
      adminId = ins.lastInsertRowid;
    }

    const user = this.getUser(adminId)!;
    if (input.rememberDevice !== false) {
      SecureVaultService.createRememberedSession(user);
    }
    return { user };
  }

  public async loginWithPassword(input: {
    identifier: string;
    password: string;
    rememberDevice?: boolean;
  }): Promise<{
    success: boolean;
    requires2FA?: boolean;
    twoFactorMethod?: TwoFactorMethod;
    challengeToken?: string;
    maskedEmail?: string;
    user?: User;
    error?: string;
  }> {
    const conn = this.getConn();
    const ident = input.identifier.trim().toLowerCase();
    if (!ident || !input.password) {
      return { success: false, error: 'Username/Email and password are required.' };
    }

    const row = conn
      .prepare(
        `SELECT * FROM urp_users
         WHERE is_active = 1 AND (LOWER(email) = ? OR LOWER(username) = ?)
         LIMIT 1`
      )
      .get(ident, ident) as any;

    if (!row || !row.password_hash || !row.password_salt) {
      return { success: false, error: 'Invalid credentials. Check your email/username and password.' };
    }

    // Check rate-limit lockout
    if (row.locked_until) {
      const lockExpiry = new Date(row.locked_until).getTime();
      if (!Number.isNaN(lockExpiry) && lockExpiry > Date.now()) {
        const minsLeft = Math.ceil((lockExpiry - Date.now()) / 60000);
        return {
          success: false,
          error: `Account temporarily locked due to too many failed attempts. Try again in ${minsLeft} minute(s).`,
        };
      }
    }

    const validPwd = SecureVaultService.verifySecret(input.password, row.password_hash, row.password_salt);
    if (!validPwd) {
      const nextAttempts = Number(row.failed_attempts || 0) + 1;
      const shouldLock = nextAttempts >= 5;
      const lockedUntil = shouldLock ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
      conn
        .prepare('UPDATE urp_users SET failed_attempts = ?, locked_until = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(nextAttempts, lockedUntil, row.user_id);

      if (shouldLock) {
        return {
          success: false,
          error: '5 failed login attempts detected. Account locked for 15 minutes (use Email OTP reset to unlock).',
        };
      }
      return {
        success: false,
        error: `Invalid password (${5 - nextAttempts} attempt${5 - nextAttempts === 1 ? '' : 's'} remaining before lockout).`,
      };
    }

    // Reset failure counter
    conn
      .prepare('UPDATE urp_users SET failed_attempts = 0, locked_until = NULL WHERE user_id = ?')
      .run(row.user_id);

    return this.finalizePrimaryLogin(row, Boolean(input.rememberDevice));
  }

  private async finalizePrimaryLogin(row: any, rememberDevice: boolean): Promise<{
    success: boolean;
    requires2FA: boolean;
    twoFactorMethod?: TwoFactorMethod;
    challengeToken?: string;
    maskedEmail?: string;
    user?: User;
    error?: string;
  }> {
    const conn = this.getConn();

    if (row.two_factor_enabled) {
      const method: TwoFactorMethod = row.two_factor_method === 'EMAIL' ? 'EMAIL' : 'TOTP';
      const challengeToken = crypto.randomBytes(24).toString('hex');
      UserRepository.pending2FAChallenges.set(challengeToken, {
        userId: row.user_id,
        method,
        rememberDevice,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });

      if (method === 'EMAIL') {
        if (!row.email) {
          return {
            success: false,
            requires2FA: true,
            error: 'Email 2FA is enabled, but no email address is linked to this account.',
          };
        }
        await TwoFactorService.sendLiveEmailOtp('LOGIN_2FA', row.email, row.username);
      }

      return {
        success: true,
        requires2FA: true,
        twoFactorMethod: method,
        challengeToken,
        maskedEmail: maskEmail(row.email),
      };
    }

    conn
      .prepare('UPDATE urp_users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
      .run(row.user_id);

    const user = this.getUser(row.user_id)!;
    if (rememberDevice) {
      SecureVaultService.createRememberedSession(user);
    } else {
      SecureVaultService.clearRememberedSession();
    }
    return { success: true, requires2FA: false, user };
  }

  public async verify2FALogin(input: { challengeToken: string; code: string }): Promise<{
    success: boolean;
    user?: User;
    error?: string;
  }> {
    const conn = this.getConn();
    const challenge = UserRepository.pending2FAChallenges.get(input.challengeToken);
    if (!challenge || Date.now() > challenge.expiresAt) {
      UserRepository.pending2FAChallenges.delete(input.challengeToken);
      return { success: false, error: '2FA challenge expired. Please sign in again.' };
    }

    const row = conn.prepare('SELECT * FROM urp_users WHERE user_id = ? AND is_active = 1').get(challenge.userId) as any;
    if (!row) {
      return { success: false, error: 'User account not found.' };
    }

    if (challenge.method === 'TOTP') {
      if (!row.totp_secret_enc) {
        return { success: false, error: 'TOTP secret missing on user account.' };
      }
      const secret = SecureVaultService.decryptSecret(row.totp_secret_enc);
      const ok = TwoFactorService.verifyTotp(secret, input.code);
      if (!ok) {
        return { success: false, error: 'Invalid 6-digit Authenticator code. Please check device clock & try again.' };
      }
    } else {
      const emailCheck = TwoFactorService.verifyLiveEmailOtp('LOGIN_2FA', row.email || '', input.code);
      if (!emailCheck.valid) {
        return { success: false, error: emailCheck.error || 'Invalid Email OTP code.' };
      }
    }

    UserRepository.pending2FAChallenges.delete(input.challengeToken);
    conn
      .prepare('UPDATE urp_users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
      .run(row.user_id);

    const user = this.getUser(row.user_id)!;
    if (challenge.rememberDevice) {
      SecureVaultService.createRememberedSession(user);
    } else {
      SecureVaultService.clearRememberedSession();
    }
    return { success: true, user };
  }

  public async resend2FAEmailOtp(challengeToken: string): Promise<{ success: boolean; error?: string }> {
    const conn = this.getConn();
    const challenge = UserRepository.pending2FAChallenges.get(challengeToken);
    if (!challenge || Date.now() > challenge.expiresAt) {
      return { success: false, error: '2FA session expired. Please sign in again.' };
    }
    if (challenge.method !== 'EMAIL') {
      return { success: false, error: 'Resend is only supported for Email 2FA challenges.' };
    }
    const row = conn.prepare('SELECT email, username FROM urp_users WHERE user_id = ?').get(challenge.userId) as any;
    if (!row?.email) {
      return { success: false, error: 'No verified email found for user.' };
    }
    await TwoFactorService.sendLiveEmailOtp('LOGIN_2FA', row.email, row.username);
    return { success: true };
  }

  public async loginWithGoogle(rememberDevice = true): Promise<{
    success: boolean;
    requires2FA?: boolean;
    twoFactorMethod?: TwoFactorMethod;
    challengeToken?: string;
    maskedEmail?: string;
    user?: User;
    error?: string;
  }> {
    const conn = this.getConn();
    const bundle = await GoogleOAuthService.startGoogleOAuthFlow();
    const googleEmail = bundle.email.trim().toLowerCase();

    let row = conn
      .prepare('SELECT * FROM urp_users WHERE is_active = 1 AND LOWER(email) = ? LIMIT 1')
      .get(googleEmail) as any;

    if (!row) {
      const bootstrap = this.getAuthBootstrapStatus();
      if (bootstrap.needsOnboarding) {
        // First-run owner provisioning via verified Google account
        const randomPwd = crypto.randomBytes(24).toString('hex');
        const { hash, salt } = SecureVaultService.hashSecret(randomPwd);
        conn
          .prepare(
            `UPDATE urp_users
             SET username = ?, email = ?, role = 'OWNER', password_hash = ?, password_salt = ?, email_verified = 1,
                 failed_attempts = 0, locked_until = NULL, updated_at = CURRENT_TIMESTAMP
             WHERE user_id = 1`
          )
          .run(bundle.name || 'Owner', googleEmail, hash, salt);
        row = conn.prepare('SELECT * FROM urp_users WHERE user_id = 1').get() as any;
      } else {
        return {
          success: false,
          error: `Google account "${googleEmail}" does not match any authorized user in this company. Add this email in Privacy & RBAC first.`,
        };
      }
    } else if (!row.email_verified) {
      conn.prepare('UPDATE urp_users SET email_verified = 1 WHERE user_id = ?').run(row.user_id);
      row.email_verified = 1;
    }

    return this.finalizePrimaryLogin(row, rememberDevice);
  }

  public async sendPasswordResetOtp(email: string): Promise<{ success: boolean; error?: string }> {
    const conn = this.getConn();
    const cleanEmail = email.trim().toLowerCase();
    const row = conn
      .prepare('SELECT user_id, username, email FROM urp_users WHERE is_active = 1 AND LOWER(email) = ? LIMIT 1')
      .get(cleanEmail) as any;

    if (!row) {
      return { success: false, error: `No active user registered with email "${cleanEmail}".` };
    }

    await TwoFactorService.sendLiveEmailOtp('PASSWORD_RESET', cleanEmail, row.username);
    return { success: true };
  }

  public resetPasswordWithOtp(input: { email: string; otp: string; newPassword: string }): {
    success: boolean;
    error?: string;
  } {
    const conn = this.getConn();
    const cleanEmail = input.email.trim().toLowerCase();
    if (!input.newPassword || input.newPassword.length < 8) {
      return { success: false, error: 'New password must be at least 8 characters long.' };
    }

    const row = conn
      .prepare('SELECT user_id FROM urp_users WHERE is_active = 1 AND LOWER(email) = ? LIMIT 1')
      .get(cleanEmail) as any;
    if (!row) {
      return { success: false, error: 'Account not found.' };
    }

    const otpRes = TwoFactorService.verifyLiveEmailOtp('PASSWORD_RESET', cleanEmail, input.otp);
    if (!otpRes.valid) {
      return { success: false, error: otpRes.error || 'Invalid or expired OTP.' };
    }

    const { hash, salt } = SecureVaultService.hashSecret(input.newPassword);
    conn
      .prepare(
        `UPDATE urp_users
         SET password_hash = ?, password_salt = ?, email_verified = 1, failed_attempts = 0, locked_until = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`
      )
      .run(hash, salt, row.user_id);

    return { success: true };
  }

  // =========================================================================
  // 2FA Configuration Management (TOTP & Email OTP)
  // =========================================================================

  public async startTotpSetup(userId: number): Promise<{
    qrDataUrl: string;
    manualSecret: string;
    otpAuthUri: string;
  }> {
    const user = this.getUser(userId);
    if (!user) throw new Error('User not found.');
    const label = user.email || user.username;
    const { secret, otpAuthUri, qrDataUrl } = await TwoFactorService.createTotpEnrollment(label);
    UserRepository.pendingTotpSecrets.set(userId, {
      secret,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });
    return { qrDataUrl, manualSecret: secret, otpAuthUri };
  }

  public verifyAndEnableTotp(userId: number, code: string): { success: boolean; user?: User; error?: string } {
    const conn = this.getConn();
    const pending = UserRepository.pendingTotpSecrets.get(userId);
    if (!pending || Date.now() > pending.expiresAt) {
      UserRepository.pendingTotpSecrets.delete(userId);
      return { success: false, error: 'TOTP setup expired. Generate a new QR code and try again.' };
    }

    const valid = TwoFactorService.verifyTotp(pending.secret, code);
    if (!valid) {
      return { success: false, error: 'Invalid 6-digit verification code from your authenticator app.' };
    }

    const encryptedSecret = SecureVaultService.encryptSecret(pending.secret);
    conn
      .prepare(
        `UPDATE urp_users
         SET totp_secret_enc = ?, two_factor_enabled = 1, two_factor_method = 'TOTP', updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`
      )
      .run(encryptedSecret, userId);

    UserRepository.pendingTotpSecrets.delete(userId);
    return { success: true, user: this.getUser(userId)! };
  }

  public async sendEmailVerificationOtp(userId: number, email: string): Promise<{ success: boolean; error?: string }> {
    const user = this.getUser(userId);
    if (!user) return { success: false, error: 'User not found.' };
    await TwoFactorService.sendLiveEmailOtp('VERIFY_EMAIL', email.trim().toLowerCase(), user.username);
    return { success: true };
  }

  public confirmEmailAndEnable2FA(userId: number, email: string, otp: string, enableAs2FA = true): {
    success: boolean;
    user?: User;
    error?: string;
  } {
    const conn = this.getConn();
    const cleanEmail = email.trim().toLowerCase();
    const check = TwoFactorService.verifyLiveEmailOtp('VERIFY_EMAIL', cleanEmail, otp);
    if (!check.valid) {
      return { success: false, error: check.error || 'Invalid OTP code.' };
    }

    if (enableAs2FA) {
      conn
        .prepare(
          `UPDATE urp_users
           SET email = ?, email_verified = 1, two_factor_enabled = 1, two_factor_method = 'EMAIL', updated_at = CURRENT_TIMESTAMP
           WHERE user_id = ?`
        )
        .run(cleanEmail, userId);
    } else {
      conn
        .prepare(
          `UPDATE urp_users SET email = ?, email_verified = 1, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`
        )
        .run(cleanEmail, userId);
    }

    return { success: true, user: this.getUser(userId)! };
  }

  public disableTwoFactor(userId: number, passwordOrCode: string): { success: boolean; user?: User; error?: string } {
    const conn = this.getConn();
    const row = conn.prepare('SELECT * FROM urp_users WHERE user_id = ?').get(userId) as any;
    if (!row) return { success: false, error: 'User not found.' };

    let authorized = false;
    if (row.password_hash && row.password_salt) {
      authorized = SecureVaultService.verifySecret(passwordOrCode, row.password_hash, row.password_salt);
    }
    if (!authorized && row.totp_secret_enc) {
      const secret = SecureVaultService.decryptSecret(row.totp_secret_enc);
      authorized = TwoFactorService.verifyTotp(secret, passwordOrCode);
    }

    if (!authorized) {
      return { success: false, error: 'Enter your current account password (or 6-digit TOTP code) to disable 2FA.' };
    }

    conn
      .prepare(
        `UPDATE urp_users
         SET two_factor_enabled = 0, totp_secret_enc = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?`
      )
      .run(userId);

    return { success: true, user: this.getUser(userId)! };
  }

  public logoutSession(): void {
    SecureVaultService.clearRememberedSession();
  }
}
