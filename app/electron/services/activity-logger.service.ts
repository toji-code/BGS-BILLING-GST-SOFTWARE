import { getDatabaseConnection, SQLiteConnection } from '../db/connection';
import {
  ActivityActionType,
  ActivityLogFilter,
  ActivityLogRecord,
  CanonicalUserRole,
} from '../../src/types/user';
import { normalizeRole } from '../../src/utils/role-permissions';

export interface ActivityActor {
  userId: number | null;
  userName: string;
  userRole: CanonicalUserRole;
}

export interface LogActivityInput {
  actionType: ActivityActionType;
  moduleName: string;
  description: string;
  entityType?: string | null;
  entityId?: string | number | null;
  metadata?: Record<string, any> | null;
  actor?: ActivityActor;
}

export class ActivityLoggerService {
  private static currentActor: ActivityActor | null = null;
  private static recentKeys: Map<string, number> = new Map();

  public static setCurrentActor(actor: {
    userId?: number | null;
    userName: string;
    userRole: string;
  } | null): void {
    if (!actor) {
      this.currentActor = null;
      return;
    }
    this.currentActor = {
      userId: actor.userId ?? null,
      userName: actor.userName || 'System',
      userRole: normalizeRole(actor.userRole),
    };
  }

  public static getCurrentActor(conn?: SQLiteConnection): ActivityActor {
    if (this.currentActor) {
      return this.currentActor;
    }
    try {
      const db = conn || getDatabaseConnection();
      const ownerRow = db
        .prepare(
          `SELECT user_id, username, role FROM urp_users
           WHERE is_active = 1 AND UPPER(role) IN ('OWNER', 'ADMIN')
           ORDER BY user_id ASC LIMIT 1`
        )
        .get() as any;
      if (ownerRow) {
        return {
          userId: ownerRow.user_id,
          userName: ownerRow.username,
          userRole: normalizeRole(ownerRow.role),
        };
      }
    } catch {
      // Fall back if DB isn't initialized yet
    }
    return { userId: 1, userName: 'System Owner', userRole: 'OWNER' };
  }

  private static hasLogsTable(db: SQLiteConnection): boolean {
    try {
      const row = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'app_activity_logs'")
        .get() as any;
      return Boolean(row?.name);
    } catch {
      return false;
    }
  }

  public static log(input: LogActivityInput, conn?: SQLiteConnection): number | null {
    try {
      const db = conn || getDatabaseConnection();
      if (!this.hasLogsTable(db)) return null;

      const actor = input.actor || this.getCurrentActor(db);

      // Deduplicate rapid accidental identical clicks/views within 800ms
      const dedupeKey = `${actor.userId ?? 0}:${input.actionType}:${input.moduleName}:${input.description}`;
      const now = Date.now();
      const prevTime = this.recentKeys.get(dedupeKey);
      if (prevTime && now - prevTime < 800) {
        return null;
      }
      this.recentKeys.set(dedupeKey, now);
      if (this.recentKeys.size > 200) {
        const cutoff = now - 5000;
        for (const [k, ts] of this.recentKeys.entries()) {
          if (ts < cutoff) this.recentKeys.delete(k);
        }
      }

      const metadataJson = input.metadata ? JSON.stringify(input.metadata) : null;
      const entityIdStr =
        input.entityId === undefined || input.entityId === null ? null : String(input.entityId);

      const res = db
        .prepare(
          `INSERT INTO app_activity_logs
           (user_id, user_name, user_role, action_type, module_name, description, entity_type, entity_id, metadata_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          actor.userId,
          actor.userName,
          actor.userRole,
          input.actionType,
          input.moduleName,
          input.description,
          input.entityType ?? null,
          entityIdStr,
          metadataJson
        );
      return Number(res.lastInsertRowid || 0);
    } catch {
      // Never break business operations due to audit logging
      return null;
    }
  }

  public static listLogs(
    filter: ActivityLogFilter = {},
    conn?: SQLiteConnection
  ): {
    logs: ActivityLogRecord[];
    total: number;
    summary: {
      totalToday: number;
      createdOrUpdated: number;
      deletionsAndCancellations: number;
      activeUsersCount: number;
      uniqueUsers: Array<{ user_id: number | null; user_name: string; user_role: string }>;
    };
  } {
    const db = conn || getDatabaseConnection();
    if (!this.hasLogsTable(db)) {
      return {
        logs: [],
        total: 0,
        summary: {
          totalToday: 0,
          createdOrUpdated: 0,
          deletionsAndCancellations: 0,
          activeUsersCount: 0,
          uniqueUsers: [],
        },
      };
    }

    const where: string[] = ['1=1'];
    const params: any[] = [];

    if (filter.search && filter.search.trim()) {
      const q = `%${filter.search.trim().toLowerCase()}%`;
      where.push(
        '(LOWER(user_name) LIKE ? OR LOWER(description) LIKE ? OR LOWER(module_name) LIKE ? OR LOWER(COALESCE(entity_id, "")) LIKE ?)'
      );
      params.push(q, q, q, q);
    }

    if (filter.userId !== undefined && filter.userId !== null) {
      where.push('user_id = ?');
      params.push(filter.userId);
    }

    if (filter.role && filter.role !== 'ALL') {
      where.push('UPPER(user_role) = ?');
      params.push(normalizeRole(filter.role));
    }

    if (filter.actionType && filter.actionType !== 'ALL') {
      if (filter.actionType === 'CREATES_UPDATES') {
        where.push("action_type IN ('CREATE', 'UPDATE')");
      } else if (filter.actionType === 'AUTH_BACKUP') {
        where.push("action_type IN ('AUTH', 'BACKUP')");
      } else {
        where.push('action_type = ?');
        params.push(filter.actionType);
      }
    }

    if (filter.moduleName && filter.moduleName !== 'ALL') {
      where.push('module_name = ?');
      params.push(filter.moduleName);
    }

    if (filter.startDate && filter.startDate.trim()) {
      where.push('date(created_at) >= date(?)');
      params.push(filter.startDate.trim().slice(0, 10));
    }

    if (filter.endDate && filter.endDate.trim()) {
      where.push('date(created_at) <= date(?)');
      params.push(filter.endDate.trim().slice(0, 10));
    }

    const whereSql = where.join(' AND ');
    const limit = Math.min(Math.max(Number(filter.limit || 250), 1), 1000);
    const offset = Math.max(Number(filter.offset || 0), 0);

    const totalRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM app_activity_logs WHERE ${whereSql}`)
      .get(...params) as any;

    const logs = db
      .prepare(
        `SELECT log_id, user_id, user_name, user_role, action_type, module_name,
                description, entity_type, entity_id, metadata_json, created_at
         FROM app_activity_logs
         WHERE ${whereSql}
         ORDER BY datetime(created_at) DESC, log_id DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as ActivityLogRecord[];

    const kpiRow = db
      .prepare(
        `SELECT
           SUM(CASE WHEN date(created_at) = date('now', 'localtime') THEN 1 ELSE 0 END) AS totalToday,
           SUM(CASE WHEN action_type IN ('CREATE', 'UPDATE') THEN 1 ELSE 0 END) AS createdOrUpdated,
           SUM(CASE WHEN action_type = 'DELETE' THEN 1 ELSE 0 END) AS deletionsAndCancellations
         FROM app_activity_logs
         WHERE ${whereSql}`
      )
      .get(...params) as any;

    const activeUsersRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM urp_users WHERE is_active = 1')
      .get() as any;

    const uniqueUsers = db
      .prepare(
        `SELECT DISTINCT user_id, user_name, user_role
         FROM app_activity_logs
         ORDER BY user_name ASC`
      )
      .all() as Array<{ user_id: number | null; user_name: string; user_role: string }>;

    return {
      logs,
      total: Number(totalRow?.cnt || 0),
      summary: {
        totalToday: Number(kpiRow?.totalToday || 0),
        createdOrUpdated: Number(kpiRow?.createdOrUpdated || 0),
        deletionsAndCancellations: Number(kpiRow?.deletionsAndCancellations || 0),
        activeUsersCount: Number(activeUsersRow?.cnt || 0),
        uniqueUsers,
      },
    };
  }
}
