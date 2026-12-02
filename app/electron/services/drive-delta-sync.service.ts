import crypto from 'crypto';
import { getDatabaseConnection, SQLiteConnection } from '../db/connection';
import { buildDriveMultipartBody } from './google-drive-backup.service';
import { SecureVaultService } from './secure-vault.service';
import { SyncEngineService, syncEventBus } from './sync-engine.service';
import { SyncOutboxEvent } from '../../src/types/sync';

const LIVE_SYNC_ROOT_FOLDER = 'BGS_Live_Sync';

export interface DriveDeltaPacket {
  schemaVersion: number;
  deviceId: string;
  deviceName: string;
  companySlug: string;
  generatedAtUtc: string;
  checksumSha256: string;
  events: SyncOutboxEvent[];
}

export class DriveDeltaSyncService {
  private static pollTimer: NodeJS.Timeout | null = null;
  private static isSyncing = false;
  private static lastError: string | null = null;
  private static cachedCompanyFolderMap: Map<string, string> = new Map();

  public static buildCompanySlug(companyName: string): string {
    return (
      String(companyName || 'company')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 48) || 'default_company'
    );
  }

  public static serializeDeltaPacket(
    events: SyncOutboxEvent[],
    companySlug: string
  ): DriveDeltaPacket {
    const cfg = SecureVaultService.getSyncConfig();
    const eventsStr = JSON.stringify(events);
    const checksumSha256 = crypto.createHash('sha256').update(eventsStr).digest('hex');
    return {
      schemaVersion: 1,
      deviceId: cfg.deviceId,
      deviceName: cfg.deviceName,
      companySlug,
      generatedAtUtc: new Date().toISOString(),
      checksumSha256,
      events,
    };
  }

  private static async findOrCreateDriveFolder(
    token: string,
    name: string,
    parentId?: string
  ): Promise<string> {
    const parentCond = parentId ? `'${parentId}' in parents and ` : '';
    const q = `${parentCond}name = '${name.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
    const listRes = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const listJson = (await listRes.json()) as any;
    if (!listRes.ok) {
      throw new Error(listJson?.error?.message || `Drive folder query failed (HTTP ${listRes.status})`);
    }
    if (Array.isArray(listJson.files) && listJson.files.length > 0) {
      return String(listJson.files[0].id);
    }

    const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        mimeType: 'application/vnd.google-apps.folder',
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    });
    const createJson = (await createRes.json()) as any;
    if (!createRes.ok || !createJson.id) {
      throw new Error(createJson?.error?.message || `Failed to create Drive folder ${name}`);
    }
    return String(createJson.id);
  }

  private static async ensureLiveSyncFolder(token: string, companySlug: string): Promise<string> {
    const cached = this.cachedCompanyFolderMap.get(companySlug);
    if (cached) return cached;

    const rootId = await this.findOrCreateDriveFolder(token, LIVE_SYNC_ROOT_FOLDER);
    const subId = await this.findOrCreateDriveFolder(token, companySlug, rootId);
    this.cachedCompanyFolderMap.set(companySlug, subId);
    return subId;
  }

  public static async syncDeltaCycle(conn?: SQLiteConnection): Promise<{
    pushedCount: number;
    pulledCount: number;
    error?: string;
  }> {
    if (this.isSyncing) return { pushedCount: 0, pulledCount: 0 };
    this.isSyncing = true;
    try {
      const db = conn || getDatabaseConnection();
      const cfg = SecureVaultService.getSyncConfig();
      const tokens = SecureVaultService.getGoogleTokens();
      if (!tokens?.access_token) {
        this.lastError = 'Google Account is not signed in yet.';
        return { pushedCount: 0, pulledCount: 0, error: this.lastError };
      }

      const token = await SecureVaultService.getValidGoogleAccessToken();
      const firm = db.prepare('SELECT firm_name FROM kb_firms WHERE firm_id = 1').get() as any;
      const companySlug = this.buildCompanySlug(firm?.firm_name || 'company');
      const folderId = await this.ensureLiveSyncFolder(token, companySlug);

      // 1. Push unsynced local mutations (drive_synced = 0)
      let pushedCount = 0;
      const pending = SyncEngineService.getPendingOutboxEvents('drive', 200, db);
      if (pending.length > 0) {
        const packet = this.serializeDeltaPacket(pending, companySlug);
        const fileName = `delta_${cfg.deviceId.slice(0, 8)}_${Date.now()}_${pending.length}.json`;
        const buffer = Buffer.from(JSON.stringify(packet), 'utf-8');
        const metadata = {
          name: fileName,
          parents: [folderId],
          mimeType: 'application/json',
          appProperties: {
            deviceId: cfg.deviceId,
            deviceName: cfg.deviceName.slice(0, 64),
            checksumSha256: packet.checksumSha256,
            generatedAtUtc: packet.generatedAtUtc,
          },
        };
        const { boundary, body } = buildDriveMultipartBody(metadata, buffer, 'application/json');
        const upRes = await fetch(
          'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': `multipart/related; boundary=${boundary}`,
            },
            body: new Uint8Array(body),
          }
        );
        if (!upRes.ok) {
          const errJson = (await upRes.json().catch(() => ({}))) as any;
          throw new Error(errJson?.error?.message || `Drive delta upload failed (HTTP ${upRes.status})`);
        }
        SyncEngineService.markOutboxSynced(
          'drive',
          pending.map((p) => p.event_uuid),
          db
        );
        pushedCount = pending.length;
      }

      // 2. Pull delta packets from other devices created after cursor
      let pulledCount = 0;
      const cursor = cfg.lastDriveDeltaCursorUtc || '';
      const q = `'${folderId}' in parents and trashed = false`;
      const listUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=createdTime%20asc&fields=files(id,name,createdTime,appProperties)&pageSize=100`;
      const listRes = await fetch(listUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const listJson = (await listRes.json()) as any;
      if (!listRes.ok) {
        throw new Error(listJson?.error?.message || `Failed listing Drive delta files (HTTP ${listRes.status})`);
      }

      const files = Array.isArray(listJson.files) ? listJson.files : [];
      let latestCursor = cursor;
      const compactionThresholdMs = Date.now() - 7 * 24 * 60 * 60 * 1000;

      for (const f of files) {
        const fName = String(f.name || '');
        if (!fName.startsWith('delta_')) continue;

        const createdTime = String(f.createdTime || '');
        const createdMs = Date.parse(createdTime);
        if (!Number.isNaN(createdMs) && createdMs < compactionThresholdMs) {
          // Prune expired delta packet >7 days old cleanly
          await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => undefined);
          continue;
        }

        if (f.appProperties?.deviceId === cfg.deviceId) continue;
        if (cursor && createdTime && createdTime <= cursor) continue;

        const dlRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}?alt=media`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!dlRes.ok) continue;

        const packet = (await dlRes.json()) as DriveDeltaPacket;
        if (!Array.isArray(packet?.events)) continue;

        const expectedHash = crypto.createHash('sha256').update(JSON.stringify(packet.events)).digest('hex');
        if (packet.checksumSha256 && packet.checksumSha256 !== expectedHash) {
          continue;
        }

        const res = SyncEngineService.applyRemoteSyncBatch(
          packet.events,
          {
            deviceId: packet.deviceId || f.appProperties?.deviceId || 'drive-peer',
            deviceName: packet.deviceName || f.appProperties?.deviceName || 'Remote PC',
            transport: 'DRIVE',
          },
          db
        );
        pulledCount += res.applied;
        if (createdTime && (!latestCursor || createdTime > latestCursor)) {
          latestCursor = createdTime;
        }
      }

      SecureVaultService.updateSyncConfig({
        ...(latestCursor ? { lastDriveDeltaCursorUtc: latestCursor } : {}),
        lastSuccessfulSyncUtc: new Date().toISOString(),
      });

      this.lastError = null;
      syncEventBus.emit('status-changed');
      return { pushedCount, pulledCount };
    } catch (err: any) {
      this.lastError = err?.message || 'Google Drive delta sync error';
      syncEventBus.emit('status-changed');
      return { pushedCount: 0, pulledCount: 0, error: this.lastError ?? undefined };
    } finally {
      this.isSyncing = false;
    }
  }

  public static startPolling(): void {
    this.stopPolling();
    const cfg = SecureVaultService.getSyncConfig();
    if (cfg.syncMode !== 'DRIVE_DELTA' && cfg.syncMode !== 'HYBRID') return;

    const intervalMs = Math.max(5, Number(cfg.drivePollIntervalSec || 10)) * 1000;
    void this.syncDeltaCycle();
    this.pollTimer = setInterval(() => {
      void this.syncDeltaCycle();
    }, intervalMs);
    syncEventBus.emit('status-changed');
  }

  public static stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    syncEventBus.emit('status-changed');
  }

  public static getRuntimeState(): {
    pollingActive: boolean;
    lastSyncUtc: string | null;
    lastError: string | null;
  } {
    const cfg = SecureVaultService.getSyncConfig();
    return {
      pollingActive: Boolean(this.pollTimer),
      lastSyncUtc: cfg.lastSuccessfulSyncUtc || null,
      lastError: this.lastError,
    };
  }
}
