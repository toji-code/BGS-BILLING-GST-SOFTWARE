import { BrowserWindow, Notification } from 'electron';
import { getDatabaseConnection } from '../db/connection';
import {
  DEFAULT_ORDER_RELAY_URL,
  OnlineStoreRepository,
} from '../db/repositories/online-store.repo';
import { OnlineStoreOrder } from '../../src/types/marketing';

export interface WebsiteOrderSyncResult {
  success: boolean;
  importedCount: number;
  importedOrders: OnlineStoreOrder[];
  lastCheckedAt: string;
  relayStatus: 'ACTIVE' | 'OFFLINE' | 'DISABLED' | 'UNCONFIGURED';
  error?: string;
}

export class StoreOrderSyncService {
  private static pollTimer: NodeJS.Timeout | null = null;
  private static initialTimer: NodeJS.Timeout | null = null;
  private static isPolling = false;
  private static lastResult: WebsiteOrderSyncResult = {
    success: true,
    importedCount: 0,
    importedOrders: [],
    lastCheckedAt: '',
    relayStatus: 'ACTIVE',
  };

  public static getLastSyncStatus(): WebsiteOrderSyncResult {
    return this.lastResult;
  }

  public static async syncPendingWebsiteOrders(force = false): Promise<WebsiteOrderSyncResult> {
    const nowIso = new Date().toISOString();
    if (this.isPolling) {
      return this.lastResult;
    }

    this.isPolling = true;
    try {
      try {
        getDatabaseConnection();
      } catch {
        this.lastResult = {
          success: false,
          importedCount: 0,
          importedOrders: [],
          lastCheckedAt: nowIso,
          relayStatus: 'UNCONFIGURED',
        };
        return this.lastResult;
      }

      const repo = new OnlineStoreRepository();
      const cfg = repo.getConfig();
      const relayUrl = String(cfg.order_relay_url || DEFAULT_ORDER_RELAY_URL)
        .trim()
        .replace(/\/+$/, '');

      if (!cfg.is_live || cfg.enable_direct_web_orders === false) {
        if (!force) {
          this.lastResult = {
            success: true,
            importedCount: 0,
            importedOrders: [],
            lastCheckedAt: nowIso,
            relayStatus: 'DISABLED',
          };
          return this.lastResult;
        }
      }

      if (!relayUrl || !cfg.store_uid || !cfg.store_api_secret) {
        this.lastResult = {
          success: false,
          importedCount: 0,
          importedOrders: [],
          lastCheckedAt: nowIso,
          relayStatus: 'UNCONFIGURED',
          error: 'Store relay identity not initialized.',
        };
        return this.lastResult;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      let res: Response;
      try {
        res = await fetch(
          `${relayUrl}/orders?storeId=${encodeURIComponent(cfg.store_uid)}`,
          {
            method: 'GET',
            headers: {
              'X-Store-Secret': cfg.store_api_secret,
              Accept: 'application/json',
            },
            signal: controller.signal,
          }
        );
      } finally {
        clearTimeout(timeout);
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        this.lastResult = {
          success: false,
          importedCount: 0,
          importedOrders: [],
          lastCheckedAt: nowIso,
          relayStatus: 'OFFLINE',
          error: `Relay HTTP ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ''}`,
        };
        return this.lastResult;
      }

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        orders?: Array<{ id?: string | number; payload_json?: string; created_at?: string }>;
      };

      const rawOrders = Array.isArray(json?.orders) ? json.orders : [];
      let importedCount = 0;
      let importedOrders: OnlineStoreOrder[] = [];

      if (rawOrders.length > 0) {
        const ingested = repo.ingestWebsiteOrders(rawOrders);
        importedCount = ingested.importedCount;
        importedOrders = ingested.importedOrders;

        if (ingested.ackIds.length > 0) {
          const ackCtrl = new AbortController();
          const ackTimeout = setTimeout(() => ackCtrl.abort(), 8000);
          try {
            await fetch(`${relayUrl}/ack`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                storeId: cfg.store_uid,
                storeSecret: cfg.store_api_secret,
                ids: ingested.ackIds,
              }),
              signal: ackCtrl.signal,
            });
          } finally {
            clearTimeout(ackTimeout);
          }
        }

        if (importedCount > 0) {
          const payload = { importedCount, orders: importedOrders };
          try {
            BrowserWindow.getAllWindows().forEach((w) => {
              if (!w.isDestroyed()) {
                w.webContents.send('store:new-orders', payload);
              }
            });
          } catch {
            // ignore headless/test environment without BrowserWindow
          }

          try {
            if (Notification && typeof Notification.isSupported === 'function' && Notification.isSupported()) {
              const latest = importedOrders[0];
              new Notification({
                title: `${importedCount} New Online Store Order${importedCount > 1 ? 's' : ''}!`,
                body: latest
                  ? `${latest.order_code} from ${latest.customer_name} • ₹${Number(latest.total_amount || 0).toFixed(2)}`
                  : 'Click Customer Orders to review and convert to a GST invoice.',
              }).show();
            }
          } catch {
            // ignore notification errors on unsupported shells
          }
        }
      }

      this.lastResult = {
        success: true,
        importedCount,
        importedOrders,
        lastCheckedAt: nowIso,
        relayStatus: 'ACTIVE',
      };
      return this.lastResult;
    } catch (err: any) {
      this.lastResult = {
        success: false,
        importedCount: 0,
        importedOrders: [],
        lastCheckedAt: nowIso,
        relayStatus: 'OFFLINE',
        error: err?.name === 'AbortError' ? 'Relay timeout (8s) — offline billing unaffected' : err?.message || 'Relay unreachable',
      };
      return this.lastResult;
    } finally {
      this.isPolling = false;
    }
  }

  public static startBackgroundPolling(): void {
    this.stopBackgroundPolling();
    this.initialTimer = setTimeout(() => {
      void this.syncPendingWebsiteOrders(false);
    }, 4000);
    this.pollTimer = setInterval(() => {
      void this.syncPendingWebsiteOrders(false);
    }, 15_000);
  }

  public static stopBackgroundPolling(): void {
    if (this.initialTimer) {
      clearTimeout(this.initialTimer);
      this.initialTimer = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
}
