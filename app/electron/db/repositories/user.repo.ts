import crypto from 'crypto';
import { getDatabaseConnection } from '../connection';
import { User, CreateUserInput } from '../../../src/types/user';

function hashPin(pin: string): string {
  return crypto.createHash('sha256').update(pin).digest('hex');
}

export class UserRepository {
  public listUsers(): User[] {
    const conn = getDatabaseConnection();
    const rows = conn
      .prepare('SELECT user_id, username, role, pin_hash, is_active, created_at, updated_at FROM urp_users WHERE is_active = 1 ORDER BY user_id ASC')
      .all() as any[];

    return rows.map((r) => ({
      user_id: r.user_id,
      username: r.username,
      role: r.role,
      has_pin: Boolean(r.pin_hash && r.pin_hash.length > 0),
      is_active: r.is_active,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
  }

  public getUser(userId: number): User | null {
    const conn = getDatabaseConnection();
    const r = conn
      .prepare('SELECT user_id, username, role, pin_hash, is_active, created_at, updated_at FROM urp_users WHERE user_id = ?')
      .get(userId) as any;

    if (!r) return null;
    return {
      user_id: r.user_id,
      username: r.username,
      role: r.role,
      has_pin: Boolean(r.pin_hash && r.pin_hash.length > 0),
      is_active: r.is_active,
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  }

  public verifyPin(userId: number, pin: string): boolean {
    const conn = getDatabaseConnection();
    const r = conn.prepare('SELECT pin_hash FROM urp_users WHERE user_id = ?').get(userId) as any;
    if (!r) return false;
    if (!r.pin_hash) return true; // No PIN configured

    const hashed = hashPin(pin);
    return r.pin_hash === hashed;
  }

  public setPin(userId: number, pin: string | null): boolean {
    const conn = getDatabaseConnection();
    const hashed = pin && pin.trim().length > 0 ? hashPin(pin.trim()) : null;
    const res = conn
      .prepare('UPDATE urp_users SET pin_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?')
      .run(hashed, userId);
    return res.changes > 0;
  }

  public createUser(input: CreateUserInput): User {
    const conn = getDatabaseConnection();
    const hashed = input.pin && input.pin.trim().length > 0 ? hashPin(input.pin.trim()) : null;
    const res = conn
      .prepare('INSERT INTO urp_users (username, role, pin_hash, is_active) VALUES (?, ?, ?, 1)')
      .run(input.username, input.role, hashed);

    return this.getUser(res.lastInsertRowid)!;
  }

  public updateUser(userId: number, input: Partial<CreateUserInput>): User {
    const conn = getDatabaseConnection();
    if (input.username) {
      conn.prepare('UPDATE urp_users SET username = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?').run(input.username, userId);
    }
    if (input.role) {
      conn.prepare('UPDATE urp_users SET role = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?').run(input.role, userId);
    }
    if (input.pin !== undefined) {
      this.setPin(userId, input.pin);
    }
    return this.getUser(userId)!;
  }
}
