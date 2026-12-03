import crypto from 'crypto';
import { getDatabaseConnection, SQLiteConnection } from '../connection';
import {
  CreateUserInput,
  CredentialType,
  CustomUserPermissions,
  TwoFactorMethod,
  User,
  UserRole,
} from '../../../src/types/user';
import { SecureVaultService } from '../../services/secure-vault.service';
import { TwoFactorService } from '../../services/two-factor.service';
import { GoogleOAuthService } from '../../services/google-oauth.service';
import { ActivityLoggerService } from '../../services/activity-logger.service';
import { SyncEngineService } from '../../services/sync-engine.service';
import { canRoleEditUser, normalizeRole } from '../../../src/utils/role-permissions';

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

  private ensureCredentialColumns(conn: SQLiteConnection): void {
    try {
      const cols = conn.prepare('PRAGMA table_info(urp_users)').all() as Array<{ name: string }>;
      const names = new Set(cols.map((c) => c.name));
      if (!names.has('credential_type')) {
        conn.exec("ALTER TABLE urp_users ADD COLUMN credential_type TEXT NOT NULL DEFAULT 'PASSWORD';");
      }
      if (!names.has('credential_plain_enc')) {
        conn.exec('ALTER TABLE urp_users ADD COLUMN credential_plain_enc TEXT;');
      }
      if (!names.has('custom_permissions_json')) {
        conn.exec('ALTER TABLE urp_users ADD COLUMN custom_permissions_json TEXT;');
      }
      if (!names.has('require_auth_on_switch')) {
        conn.exec('ALTER TABLE urp_users ADD COLUMN require_auth_on_switch INTEGER NOT NULL DEFAULT 1;');
      }
    } catch {
      // ignore if table does not exist yet
    }
  }

  private parseCustomPermissions(raw?: string | null): CustomUserPermissions {
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private validateAndPrepareCredential(
    role: string,
    credType: CredentialType,
    rawSecret: string,
    isUpdateWithExistingHash = false
  ): {
    effectiveType: CredentialType;
    plainEnc: string | null;
    passwordHash: string | null;
    passwordSalt: string | null;
    pinHash: string | null;
    pinSalt: string | null;
    requirePassword: boolean;
    preserveExistingHashes: boolean;
  } {
    if (credType === 'NONE') {
      if (role !== 'COUNTER_BILLER') {
        throw new Error(`${role} accounts require a PIN or Custom Password.`);
      }
      return {
        effectiveType: 'NONE',
        plainEnc: null,
        passwordHash: null,
        passwordSalt: null,
        pinHash: null,
        pinSalt: null,
        requirePassword: false,
        preserveExistingHashes: false,
      };
    }

    if (!rawSecret && isUpdateWithExistingHash) {
      return {
        effectiveType: credType,
        plainEnc: null,
        passwordHash: null,
        passwordSalt: null,
        pinHash: null,
        pinSalt: null,
        requirePassword: true,
        preserveExistingHashes: true,
      };
    }

    if (credType === 'PIN_4') {
      if (!/^\d{4}$/.test(rawSecret)) {
        throw new Error('4-Digit PIN must consist of exactly 4 numeric digits (0-9).');
      }
      const hashed = SecureVaultService.hashSecret(rawSecret);
      return {
        effectiveType: 'PIN_4',
        plainEnc: SecureVaultService.encryptSecret(rawSecret),
        passwordHash: hashed.hash,
        passwordSalt: hashed.salt,
        pinHash: `scrypt:${hashed.salt}:${hashed.hash}`,
        pinSalt: hashed.salt,
        requirePassword: true,
        preserveExistingHashes: false,
      };
    }

    if (credType === 'PIN_6') {
      if (!/^\d{6}$/.test(rawSecret)) {
        throw new Error('6-Digit PIN must consist of exactly 6 numeric digits (0-9).');
      }
      const hashed = SecureVaultService.hashSecret(rawSecret);
      return {
        effectiveType: 'PIN_6',
        plainEnc: SecureVaultService.encryptSecret(rawSecret),
        passwordHash: hashed.hash,
        passwordSalt: hashed.salt,
        pinHash: `scrypt:${hashed.salt}:${hashed.hash}`,
        pinSalt: hashed.salt,
        requirePassword: true,
        preserveExistingHashes: false,
      };
    }

    // Custom Password: any characters (letters, numbers, special symbols, spaces), minimum 4 chars
    if (!rawSecret || rawSecret.trim().length === 0 || rawSecret.length < 4) {
      throw new Error('Custom Password must be at least 4 characters long (supports letters, numbers, symbols, and spaces).');
    }
    const hashed = SecureVaultService.hashSecret(rawSecret);
    return {
      effectiveType: 'PASSWORD',
      plainEnc: SecureVaultService.encryptSecret(rawSecret),
      passwordHash: hashed.hash,
      passwordSalt: hashed.salt,
      pinHash: null,
      pinSalt: null,
      requirePassword: true,
      preserveExistingHashes: false,
    };
  }

  private mapUserRow(r: any): User {
    const role = normalizeRole(r.role || 'OWNER');
    const hasPassword = Boolean(r.password_hash && String(r.password_hash).length > 0);
    const hasPin = Boolean(r.pin_hash && String(r.pin_hash).length > 0);
    const rawRequirePwd =
      r.require_password === undefined || r.require_password === null
        ? role === 'COUNTER_BILLER'
          ? hasPassword || hasPin
          : true
        : Boolean(r.require_password);

    const rawCredType = String(r.credential_type || '').toUpperCase();
    const credential_type: CredentialType =
      rawCredType === 'PIN_4' || rawCredType === 'PIN_6' || rawCredType === 'PASSWORD' || rawCredType === 'NONE'
        ? (rawCredType as CredentialType)
        : !rawRequirePwd && role === 'COUNTER_BILLER'
          ? 'NONE'
          : 'PASSWORD';

    return {
      user_id: r.user_id,
      username: r.username,
      email: r.email || undefined,
      role,
      require_password: role === 'COUNTER_BILLER' ? rawRequirePwd : true,
      has_pin: hasPin,
      has_password: hasPassword,
      credential_type,
      custom_permissions: this.parseCustomPermissions(r.custom_permissions_json),
      require_auth_on_switch:
        r.require_auth_on_switch === undefined || r.require_auth_on_switch === null
          ? true
          : Boolean(r.require_auth_on_switch),
      has_saved_credential: Boolean(r.credential_plain_enc || hasPassword || hasPin),
      counter_terminal_name: r.counter_terminal_name || '',
      created_by_user_id: r.created_by_user_id ?? null,
      two_factor_enabled: Boolean(r.two_factor_enabled),
      two_factor_method: (r.two_factor_method as TwoFactorMethod) || 'TOTP',
      email_verified: Boolean(r.email_verified),
      last_login_at: r.last_login_at || undefined,
      is_active: r.is_active ?? 1,
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  }

  public getEditableCredential(userId: number): {
    credential_type: CredentialType;
    credential_value: string;
    custom_permissions: CustomUserPermissions;
    require_auth_on_switch: boolean;
    has_legacy_hash_only: boolean;
  } {
    const conn = this.getConn();
    this.ensureCredentialColumns(conn);
    const r = conn.prepare('SELECT * FROM urp_users WHERE user_id = ?').get(userId) as any;
    if (!r) {
      throw new Error('User account not found.');
    }
    const mapped = this.mapUserRow(r);
    let decrypted = '';
    if (r.credential_plain_enc) {
      try {
        decrypted = SecureVaultService.decryptSecret(String(r.credential_plain_enc));
      } catch {
        decrypted = '';
      }
    }
    return {
      credential_type: mapped.credential_type || 'PASSWORD',
      credential_value: decrypted,
      custom_permissions: mapped.custom_permissions || {},
      require_auth_on_switch: mapped.require_auth_on_switch ?? true,
      has_legacy_hash_only: !decrypted && Boolean(r.password_hash || r.pin_hash),
    };
  }

  public listUsers(includeInactive = false): User[] {
    const conn = this.getConn();
    const whereClause = includeInactive ? '' : 'WHERE is_active = 1';
    const rows = conn
      .prepare(
        `SELECT *
         FROM urp_users
         ${whereClause}
         ORDER BY
           CASE UPPER(role)
             WHEN 'OWNER' THEN 1
             WHEN 'ADMIN' THEN 1
             WHEN 'MANAGER' THEN 2
             WHEN 'ACCOUNTANT' THEN 3
             ELSE 4
           END,
           user_id ASC`
      )
      .all() as any[];

    return rows.map((r) => this.mapUserRow(r));
  }

  public getUser(userId: number): User | null {
    const conn = this.getConn();
    const r = conn.prepare(`SELECT * FROM urp_users WHERE user_id = ?`).get(userId) as any;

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
    let storedSalt: string | null = null;
    if (pin && pin.trim().length > 0) {
      const { hash, salt } = SecureVaultService.hashSecret(pin.trim());
      storedHash = `scrypt:${salt}:${hash}`;
      storedSalt = salt;
    }
    try {
      const res = conn
        .prepare('UPDATE urp_users SET pin_hash = ?, pin_salt = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(storedHash, storedSalt, userId);
      ActivityLoggerService.log(
        {
          actionType: 'UPDATE',
          moduleName: 'Sync & Accounts',
          description: storedHash
            ? `Updated Quick PIN for user #${userId}`
            : `Removed Quick PIN for user #${userId}`,
          entityType: 'user',
          entityId: userId,
        },
        conn
      );
      return res.changes > 0;
    } catch {
      const res = conn
        .prepare('UPDATE urp_users SET pin_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(storedHash, userId);
      return res.changes > 0;
    }
  }

  public createUser(input: CreateUserInput): User {
    const conn = this.getConn();
    this.ensureCredentialColumns(conn);
    const role = normalizeRole(input.role);
    const username = (input.username || '').trim();
    if (username.length < 2) {
      throw new Error('Staff name / username must be at least 2 characters.');
    }

    // Singleton OWNER invariant
    if (role === 'OWNER') {
      const existingOwner = conn
        .prepare(`SELECT user_id FROM urp_users WHERE UPPER(role) IN ('OWNER', 'ADMIN') LIMIT 1`)
        .get() as any;
      if (existingOwner) {
        throw new Error(
          'Only one Master Owner account is allowed per company. Create a Manager, Accountant, or Counter Biller instead.'
        );
      }
    }

    const explicitMode = input.credential_type;
    const rawSecret =
      input.credential_value !== undefined
        ? input.credential_value
        : input.password !== undefined
          ? input.password
          : input.pin !== undefined
            ? input.pin.trim()
            : '';

    const resolvedMode: CredentialType =
      explicitMode ||
      (role === 'COUNTER_BILLER' && input.require_password === false && !rawSecret ? 'NONE' : 'PASSWORD');

    const cred = this.validateAndPrepareCredential(role, resolvedMode, rawSecret, false);

    // Optional separate legacy PIN support when PASSWORD mode also passes pin
    let pinHash = cred.pinHash;
    let pinSalt = cred.pinSalt;
    if (!pinHash && input.pin && input.pin.trim().length > 0) {
      const { hash, salt } = SecureVaultService.hashSecret(input.pin.trim());
      pinHash = `scrypt:${salt}:${hash}`;
      pinSalt = salt;
    }

    const cleanEmail = input.email?.trim() ? input.email.trim().toLowerCase() : null;
    const counterName = (input.counter_terminal_name || '').trim();
    const isActive = input.is_active === 0 ? 0 : 1;
    const createdBy = input.created_by_user_id ?? ActivityLoggerService.getCurrentActor(conn).userId ?? null;
    const customPermsJson = input.custom_permissions ? JSON.stringify(input.custom_permissions) : null;
    const reqAuthOnSwitch = input.require_auth_on_switch === false ? 0 : 1;

    const res = conn
      .prepare(
        `INSERT INTO urp_users
         (username, email, role, require_password, pin_hash, pin_salt, password_hash, password_salt,
          credential_type, credential_plain_enc, custom_permissions_json, require_auth_on_switch,
          counter_terminal_name, created_by_user_id, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        username,
        cleanEmail,
        role,
        cred.requirePassword ? 1 : 0,
        pinHash,
        pinSalt,
        cred.passwordHash,
        cred.passwordSalt,
        cred.effectiveType,
        cred.plainEnc,
        customPermsJson,
        reqAuthOnSwitch,
        counterName,
        createdBy,
        isActive
      );

    const newUserId = Number(res.lastInsertRowid);
    SyncEngineService.recordSyncMutation({ tableName: 'urp_users', pkValue: newUserId, operation: 'UPSERT' }, conn);
    const created = this.getUser(newUserId)!;
    ActivityLoggerService.log(
      {
        actionType: 'CREATE',
        moduleName: 'Sync & Accounts',
        description: `Created ${role} user "${created.username}" (${cred.effectiveType})`,
        entityType: 'user',
        entityId: created.user_id,
      },
      conn
    );
    return created;
  }

  public updateUser(userId: number, input: Partial<CreateUserInput>, actorRole?: UserRole): User {
    const conn = this.getConn();
    this.ensureCredentialColumns(conn);
    const existingRow = conn.prepare('SELECT * FROM urp_users WHERE user_id = ?').get(userId) as any;
    if (!existingRow) {
      throw new Error('User account not found.');
    }

    const existingRole = normalizeRole(existingRow.role);
    if (actorRole && !canRoleEditUser(actorRole, existingRole)) {
      throw new Error(`Permission denied: ${normalizeRole(actorRole)} cannot modify ${existingRole} accounts.`);
    }

    const nextRole = input.role ? normalizeRole(input.role) : existingRole;

    // Protect singleton OWNER invariant
    if (existingRole === 'OWNER' && nextRole !== 'OWNER') {
      throw new Error('The Master Owner account cannot be reassigned to a lower role.');
    }
    if (existingRole !== 'OWNER' && nextRole === 'OWNER') {
      throw new Error('Only one Master Owner account is allowed per company.');
    }
    if (existingRole === 'OWNER' && input.is_active === 0) {
      throw new Error('The Master Owner account cannot be suspended or deactivated.');
    }

    if (input.username && input.username.trim().length >= 2) {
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
    if (input.counter_terminal_name !== undefined) {
      conn
        .prepare('UPDATE urp_users SET counter_terminal_name = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(input.counter_terminal_name.trim(), userId);
    }
    if (input.role && existingRole !== 'OWNER') {
      conn
        .prepare('UPDATE urp_users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(nextRole, userId);
    }

    const existingType = (String(existingRow.credential_type || '').toUpperCase() || 'PASSWORD') as CredentialType;
    const rawSecret =
      input.credential_value !== undefined
        ? input.credential_value
        : input.password !== undefined
          ? input.password
          : '';
    const hasCredentialPayload =
      input.credential_type !== undefined ||
      input.credential_value !== undefined ||
      input.password !== undefined ||
      input.require_password !== undefined;

    if (hasCredentialPayload) {
      let targetMode: CredentialType = input.credential_type || existingType;
      if (input.credential_type === undefined && input.require_password === false && nextRole === 'COUNTER_BILLER' && !rawSecret) {
        targetMode = 'NONE';
      } else if (input.credential_type === undefined && rawSecret) {
        targetMode = 'PASSWORD';
      }

      const hasExistingHash = Boolean(existingRow.password_hash || existingRow.pin_hash);
      const canPreserve = targetMode === existingType && hasExistingHash;
      const cred = this.validateAndPrepareCredential(nextRole, targetMode, rawSecret, canPreserve);

      if (cred.preserveExistingHashes) {
        conn
          .prepare('UPDATE urp_users SET credential_type = ?, require_password = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
          .run(cred.effectiveType, cred.requirePassword ? 1 : 0, userId);
      } else if (cred.effectiveType === 'NONE') {
        conn
          .prepare(
            `UPDATE urp_users SET credential_type = 'NONE', require_password = 0, credential_plain_enc = NULL,
             password_hash = NULL, password_salt = NULL, pin_hash = NULL, pin_salt = NULL, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`
          )
          .run(userId);
      } else {
        conn
          .prepare(
            `UPDATE urp_users SET credential_type = ?, require_password = 1, credential_plain_enc = ?,
             password_hash = ?, password_salt = ?, pin_hash = ?, pin_salt = ?, failed_attempts = 0, locked_until = NULL,
             updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`
          )
          .run(cred.effectiveType, cred.plainEnc, cred.passwordHash, cred.passwordSalt, cred.pinHash, cred.pinSalt, userId);
      }
    }

    if (input.custom_permissions !== undefined) {
      conn
        .prepare('UPDATE urp_users SET custom_permissions_json = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(JSON.stringify(input.custom_permissions || {}), userId);
    }

    if (input.require_auth_on_switch !== undefined) {
      conn
        .prepare('UPDATE urp_users SET require_auth_on_switch = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(input.require_auth_on_switch ? 1 : 0, userId);
    }

    if (input.is_active !== undefined && existingRole !== 'OWNER') {
      conn
        .prepare('UPDATE urp_users SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(input.is_active ? 1 : 0, userId);
    }

    if (input.pin !== undefined && input.credential_type === undefined) {
      this.setPin(userId, input.pin);
    }

    SyncEngineService.recordSyncMutation({ tableName: 'urp_users', pkValue: userId, operation: 'UPSERT' }, conn);
    const updated = this.getUser(userId)!;
    ActivityLoggerService.log(
      {
        actionType: 'UPDATE',
        moduleName: 'Sync & Accounts',
        description: `Updated staff account "${updated.username}" [${updated.role}]`,
        entityType: 'user',
        entityId: updated.user_id,
      },
      conn
    );
    return updated;
  }

  public deleteUser(userId: number, actorRole?: UserRole): boolean {
    const conn = this.getConn();
    const row = conn.prepare('SELECT user_id, username, role, sync_uuid FROM urp_users WHERE user_id = ?').get(userId) as any;
    if (!row) {
      throw new Error('User account not found.');
    }
    const targetRole = normalizeRole(row.role);
    if (targetRole === 'OWNER') {
      throw new Error('The Master Owner account cannot be deleted.');
    }
    if (actorRole && !canRoleEditUser(actorRole, targetRole)) {
      throw new Error(`Permission denied: ${normalizeRole(actorRole)} cannot delete ${targetRole} accounts.`);
    }

    const res = conn.prepare('DELETE FROM urp_users WHERE user_id = ?').run(userId);
    if (res.changes > 0) {
      if (row.sync_uuid) {
        SyncEngineService.recordSyncMutation(
          { tableName: 'urp_users', recordUuid: row.sync_uuid, operation: 'DELETE' },
          conn
        );
      }
      ActivityLoggerService.log(
        {
          actionType: 'DELETE',
          moduleName: 'Sync & Accounts',
          description: `Deleted ${targetRole} user "${row.username}" (ID #${userId})`,
          entityType: 'user',
          entityId: userId,
        },
        conn
      );
    }
    return res.changes > 0;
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
          ActivityLoggerService.setCurrentActor({
            userId: u.user_id,
            userName: u.username,
            userRole: u.role,
          });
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
    const encPlain = SecureVaultService.encryptSecret(input.password);
    const existingAdmin = conn
      .prepare(`SELECT user_id FROM urp_users WHERE user_id = 1`)
      .get() as any;

    let adminId = 1;
    if (existingAdmin) {
      this.ensureCredentialColumns(conn);
      conn
        .prepare(
          `UPDATE urp_users
           SET username = ?, email = ?, role = 'OWNER', password_hash = ?, password_salt = ?,
               credential_type = 'PASSWORD', credential_plain_enc = ?,
               failed_attempts = 0, locked_until = NULL, last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
           WHERE user_id = 1`
        )
        .run(cleanName, cleanEmail, hash, salt, encPlain);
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
    ActivityLoggerService.setCurrentActor({
      userId: user.user_id,
      userName: user.username,
      userRole: user.role,
    });
    ActivityLoggerService.log(
      {
        actionType: 'AUTH',
        moduleName: 'Sync & Accounts',
        description: `Completed Owner onboarding for "${user.username}"`,
        entityType: 'user',
        entityId: user.user_id,
      },
      conn
    );
    return { user };
  }

  public async loginWithQuickUser(input: {
    userId: number;
    passwordOrPin?: string;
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
    const row = conn
      .prepare('SELECT * FROM urp_users WHERE user_id = ? AND is_active = 1 LIMIT 1')
      .get(input.userId) as any;

    if (!row) {
      return { success: false, error: 'Selected user account is inactive or no longer exists.' };
    }

    const mapped = this.mapUserRow(row);
    const rememberDevice = input.rememberDevice !== false;

    // Counter Biller with require_password = false signs in immediately with 1 click
    if (mapped.role === 'COUNTER_BILLER' && !mapped.require_password) {
      conn
        .prepare('UPDATE urp_users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(row.user_id);
      const user = this.getUser(row.user_id)!;
      if (rememberDevice) {
        SecureVaultService.createRememberedSession(user);
      } else {
        SecureVaultService.clearRememberedSession();
      }
      ActivityLoggerService.setCurrentActor({
        userId: user.user_id,
        userName: user.username,
        userRole: user.role,
      });
      ActivityLoggerService.log(
        {
          actionType: 'AUTH',
          moduleName: 'Sync & Accounts',
          description: `1-Click passwordless login as ${user.username} [COUNTER_BILLER]`,
          entityType: 'user',
          entityId: user.user_id,
        },
        conn
      );
      return { success: true, requires2FA: false, user };
    }

    const secret = (input.passwordOrPin || '').trim();
    if (!secret) {
      return {
        success: false,
        error:
          mapped.role === 'OWNER'
            ? 'Enter Master Password or Owner PIN to sign in.'
            : `Password is required for ${mapped.username} (${mapped.role}).`,
      };
    }

    if (row.locked_until) {
      const lockExpiry = new Date(row.locked_until).getTime();
      if (!Number.isNaN(lockExpiry) && lockExpiry > Date.now()) {
        const minsLeft = Math.ceil((lockExpiry - Date.now()) / 60000);
        return {
          success: false,
          error: `Account temporarily locked. Try again in ${minsLeft} minute(s).`,
        };
      }
    }

    const pwdValid =
      Boolean(row.password_hash && row.password_salt) &&
      SecureVaultService.verifySecret(secret, row.password_hash, row.password_salt);
    const userPinValid =
      Boolean(row.pin_hash) && this.verifyPin(row.user_id, secret);

    if (!pwdValid && !userPinValid) {
      const nextAttempts = Number(row.failed_attempts || 0) + 1;
      const shouldLock = nextAttempts >= 5;
      const lockedUntil = shouldLock ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
      conn
        .prepare('UPDATE urp_users SET failed_attempts = ?, locked_until = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
        .run(nextAttempts, lockedUntil, row.user_id);
      return {
        success: false,
        error: shouldLock
          ? '5 failed login attempts. Account locked for 15 minutes.'
          : `Incorrect credentials (${5 - nextAttempts} attempt${5 - nextAttempts === 1 ? '' : 's'} remaining).`,
      };
    }

    conn
      .prepare('UPDATE urp_users SET failed_attempts = 0, locked_until = NULL WHERE user_id = ?')
      .run(row.user_id);

    return this.finalizePrimaryLogin(row, rememberDevice);
  }

  public switchActiveUser(
    userId: number,
    secretOrPin?: string
  ): { success: boolean; user?: User; error?: string } {
    const conn = this.getConn();
    const row = conn
      .prepare('SELECT * FROM urp_users WHERE user_id = ? AND is_active = 1 LIMIT 1')
      .get(userId) as any;
    if (!row) {
      return { success: false, error: 'Target user not found or suspended.' };
    }
    const target = this.mapUserRow(row);
    const secret = (secretOrPin || '').trim();

    if (target.role === 'COUNTER_BILLER' && !target.require_password && !target.has_pin) {
      // 1-Click switch allowed
    } else if (target.role === 'OWNER' && target.has_pin && this.verifyPin(target.user_id, secret)) {
      // Valid Owner PIN switch
    } else if (
      row.password_hash &&
      row.password_salt &&
      secret &&
      SecureVaultService.verifySecret(secret, row.password_hash, row.password_salt)
    ) {
      // Valid Password switch
    } else if (target.has_pin && secret && this.verifyPin(target.user_id, secret)) {
      // Valid User PIN switch
    } else {
      return {
        success: false,
        error: `Enter valid ${target.role === 'OWNER' ? 'Password or PIN' : 'Password'} to switch to ${target.username}.`,
      };
    }

    conn
      .prepare('UPDATE urp_users SET last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
      .run(row.user_id);

    const switchedUser = this.getUser(row.user_id)!;
    if (SecureVaultService.getValidRememberedSession()) {
      SecureVaultService.createRememberedSession(switchedUser);
    }
    ActivityLoggerService.setCurrentActor({
      userId: switchedUser.user_id,
      userName: switchedUser.username,
      userRole: switchedUser.role,
    });
    ActivityLoggerService.log(
      {
        actionType: 'AUTH',
        moduleName: 'Sync & Accounts',
        description: `Switched active user session to "${switchedUser.username}" [${switchedUser.role}]`,
        entityType: 'user',
        entityId: switchedUser.user_id,
      },
      conn
    );
    return { success: true, user: switchedUser };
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
    if (!ident) {
      return { success: false, error: 'Username or Email is required.' };
    }

    const row = conn
      .prepare(
        `SELECT * FROM urp_users
         WHERE is_active = 1 AND (LOWER(email) = ? OR LOWER(username) = ?)
         LIMIT 1`
      )
      .get(ident, ident) as any;

    if (!row) {
      return { success: false, error: 'Invalid credentials. Check your email/username and password.' };
    }

    const mapped = this.mapUserRow(row);
    // Allow passwordless Counter Biller login even via standard login form
    if (mapped.role === 'COUNTER_BILLER' && !mapped.require_password && !input.password) {
      return this.loginWithQuickUser({ userId: row.user_id, rememberDevice: input.rememberDevice });
    }

    if (!input.password) {
      return { success: false, error: 'Password is required.' };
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

    const validPwd =
      Boolean(row.password_hash && row.password_salt) &&
      SecureVaultService.verifySecret(input.password, row.password_hash, row.password_salt);
    const validOwnerPin =
      mapped.role === 'OWNER' && Boolean(row.pin_hash) && this.verifyPin(row.user_id, input.password);

    if (!validPwd && !validOwnerPin) {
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
    ActivityLoggerService.setCurrentActor({
      userId: user.user_id,
      userName: user.username,
      userRole: user.role,
    });
    ActivityLoggerService.log(
      {
        actionType: 'AUTH',
        moduleName: 'Sync & Accounts',
        description: `Signed in as "${user.username}" [${user.role}]`,
        entityType: 'user',
        entityId: user.user_id,
      },
      conn
    );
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
    ActivityLoggerService.setCurrentActor({
      userId: user.user_id,
      userName: user.username,
      userRole: user.role,
    });
    ActivityLoggerService.log(
      {
        actionType: 'AUTH',
        moduleName: 'Sync & Accounts',
        description: `Completed 2FA (${challenge.method}) sign-in for "${user.username}" [${user.role}]`,
        entityType: 'user',
        entityId: user.user_id,
      },
      conn
    );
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
    const actor = ActivityLoggerService.getCurrentActor();
    ActivityLoggerService.log({
      actionType: 'AUTH',
      moduleName: 'Sync & Accounts',
      description: `Signed out "${actor.userName}" [${actor.userRole}]`,
      entityType: 'user',
      entityId: actor.userId,
    });
    SecureVaultService.clearRememberedSession();
    ActivityLoggerService.setCurrentActor(null);
  }
}
