import { app, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import {
  MarketingCampaignLogRecord,
  OnlineStoreOrder,
  WhatsAppAutomationSettings,
  WhatsAppBulkProgressEvent,
  WhatsAppMediaPayload,
  WhatsAppSendBulkRequest,
  WhatsAppSendSingleRequest,
  WhatsAppSessionState,
} from '../../src/types/marketing';
import {
  buildWhatsAppChatId,
  MarketingRepository,
  sanitizePhoneForWhatsApp,
} from '../db/repositories/marketing.repo';
import { OnlineStoreRepository } from '../db/repositories/online-store.repo';
import { SettingsRepository } from '../db/repositories/settings.repo';
import { PrintService } from './print.service';
import { ActivityLoggerService } from './activity-logger.service';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');

export function detectChromiumExecutablePath(): string | undefined {
  const envPath = process.env.CHROME_PATH || process.env.PUPPETEER_EXECUTABLE_PATH;
  const candidates = [
    envPath,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA
      ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe')
      : undefined,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore unreachable candidate paths
    }
  }
  return undefined;
}

export function randomHumanDelayMs(minMs = 3000, maxMs = 7000): number {
  const safeMin = Math.max(500, Number(minMs) || 3000);
  const safeMax = Math.max(safeMin, Number(maxMs) || 7000);
  return Math.floor(Math.random() * (safeMax - safeMin + 1)) + safeMin;
}

function stripBase64Prefix(raw: string): string {
  const idx = raw.indexOf('base64,');
  return idx >= 0 ? raw.slice(idx + 7) : raw;
}

function getSessionStorageDir(): string {
  try {
    return path.join(app.getPath('userData'), 'whatsapp-session');
  } catch {
    return path.join(process.cwd(), '.wwebjs_auth');
  }
}

class WhatsAppServiceImpl {
  private client: any | null = null;
  private initPromise: Promise<WhatsAppSessionState> | null = null;
  private state: WhatsAppSessionState = {
    status: 'DISCONNECTED',
    phoneNumber: '',
    pushName: '',
    qrDataUrl: null,
    lastError: null,
    browserDetected: detectChromiumExecutablePath() || null,
    connectedAt: null,
    profilePicUrl: null,
    battery: null,
    platform: null,
    listeningForOrders: true,
  };

  private activeJob: {
    jobId: string;
    campaignId: number;
    paused: boolean;
    cancelled: boolean;
  } | null = null;

  private emitState(): void {
    const snapshot = this.getStatus();
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send('whatsapp:status-changed', snapshot);
      }
    }
  }

  private emitBulkProgress(progress: WhatsAppBulkProgressEvent): void {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send('whatsapp:bulk-progress', progress);
      }
    }
  }

  private emitStoreOrderReceived(order: OnlineStoreOrder): void {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send('whatsapp:store-order-received', order);
      }
    }
  }

  public getAutomationSettings(): WhatsAppAutomationSettings {
    try {
      const settingsRepo = new SettingsRepository();
      const minDelayMs = Number(settingsRepo.get('wa_min_delay_ms', '3500')) || 3500;
      const maxDelayMs = Math.max(
        minDelayMs,
        Number(settingsRepo.get('wa_max_delay_ms', '7500')) || 7500
      );
      return {
        minDelayMs,
        maxDelayMs,
        defaultSignature: settingsRepo.get('wa_default_signature', ''),
        autoAttachUpiQr: settingsRepo.get('wa_auto_attach_upi_qr', '1') !== '0',
        autoListenStoreOrders: settingsRepo.get('wa_auto_listen_store_orders', '1') !== '0',
      };
    } catch {
      return {
        minDelayMs: 3500,
        maxDelayMs: 7500,
        defaultSignature: '',
        autoAttachUpiQr: true,
        autoListenStoreOrders: true,
      };
    }
  }

  public saveAutomationSettings(
    partial: Partial<WhatsAppAutomationSettings>
  ): WhatsAppAutomationSettings {
    const current = this.getAutomationSettings();
    const next: WhatsAppAutomationSettings = {
      ...current,
      ...partial,
      minDelayMs: Math.max(500, Number(partial.minDelayMs ?? current.minDelayMs) || 3500),
      maxDelayMs: Math.max(
        Math.max(500, Number(partial.minDelayMs ?? current.minDelayMs) || 3500),
        Number(partial.maxDelayMs ?? current.maxDelayMs) || 7500
      ),
    };

    try {
      const settingsRepo = new SettingsRepository();
      settingsRepo.setMany({
        wa_min_delay_ms: String(next.minDelayMs),
        wa_max_delay_ms: String(next.maxDelayMs),
        wa_default_signature: String(next.defaultSignature || ''),
        wa_auto_attach_upi_qr: next.autoAttachUpiQr ? '1' : '0',
        wa_auto_listen_store_orders: next.autoListenStoreOrders ? '1' : '0',
      });
      new MarketingRepository().recordSessionLog({
        eventType: 'SETTINGS_SAVED',
        status: 'SUCCESS',
        phoneNumber: this.state.phoneNumber,
        pushName: this.state.pushName,
        details: `Delay ${next.minDelayMs}-${next.maxDelayMs}ms | Order Listener: ${next.autoListenStoreOrders ? 'ON' : 'OFF'}`,
      });
    } catch {
      // Ignore if DB not initialized
    }

    this.state = {
      ...this.state,
      listeningForOrders: next.autoListenStoreOrders,
    };
    this.emitState();
    return next;
  }

  private safeRecordSessionLog(input: {
    eventType: string;
    status?: 'SUCCESS' | 'WARNING' | 'ERROR' | 'INFO';
    phoneNumber?: string;
    pushName?: string;
    details?: string;
  }): void {
    try {
      new MarketingRepository().recordSessionLog(input);
    } catch {
      // Ignore if DB not active yet
    }
  }

  public getStatus(): WhatsAppSessionState {
    return { ...this.state };
  }

  public async initSession(): Promise<WhatsAppSessionState> {
    if (this.state.status === 'CONNECTED' && this.client) {
      return this.getStatus();
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this._startClientInternal().finally(() => {
      this.initPromise = null;
    });
    return this.initPromise;
  }

  private async _startClientInternal(): Promise<WhatsAppSessionState> {
    const browserPath = detectChromiumExecutablePath();
    this.state = {
      ...this.state,
      status: 'CONNECTING',
      qrDataUrl: null,
      lastError: null,
      browserDetected: browserPath || null,
    };
    this.emitState();

    if (!browserPath) {
      this.state = {
        ...this.state,
        status: 'ERROR',
        lastError:
          'Chrome or Microsoft Edge browser binary not found on this PC. Install Edge/Chrome to enable QR linking.',
      };
      this.emitState();
      return this.getStatus();
    }

    if (this.client) {
      try {
        await this.client.destroy();
      } catch {
        // Ignore stale client cleanup failure
      }
      this.client = null;
    }

    const sessionDir = getSessionStorageDir();
    fs.mkdirSync(sessionDir, { recursive: true });

    const client = new Client({
      authStrategy: new LocalAuth({
        clientId: 'bgs-billing-session',
        dataPath: sessionDir,
      }),
      puppeteer: {
        executablePath: browserPath,
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--no-first-run',
          '--disable-extensions',
        ],
      },
    });

    client.on('qr', async (qrString: string) => {
      try {
        const dataUrl = await QRCode.toDataURL(qrString, {
          width: 300,
          margin: 2,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
        this.state = {
          ...this.state,
          status: 'QR_READY',
          qrDataUrl: dataUrl,
          lastError: null,
        };
        this.safeRecordSessionLog({
          eventType: 'QR_READY',
          status: 'INFO',
          details: 'WhatsApp multi-device pairing QR code generated.',
        });
        this.emitState();
      } catch (err: any) {
        this.state = {
          ...this.state,
          status: 'ERROR',
          lastError: `Failed to render WhatsApp QR: ${err?.message || String(err)}`,
        };
        this.safeRecordSessionLog({
          eventType: 'QR_ERROR',
          status: 'ERROR',
          details: this.state.lastError || 'QR render failed',
        });
        this.emitState();
      }
    });

    client.on('authenticated', () => {
      this.state = {
        ...this.state,
        status: 'AUTHENTICATED',
        qrDataUrl: null,
        lastError: null,
      };
      this.emitState();
    });

    client.on('ready', async () => {
      const info = client.info || {};
      const phone = info?.wid?.user ? String(info.wid.user) : '';
      const push = info?.pushname ? String(info.pushname) : 'WhatsApp Business';
      const platform = info?.platform ? String(info.platform) : 'WhatsApp Web';
      let profilePicUrl: string | null = null;
      let battery: number | null = null;

      try {
        if (info?.wid?._serialized) {
          profilePicUrl = (await client.getProfilePicUrl(info.wid._serialized)) || null;
        }
      } catch {
        profilePicUrl = null;
      }

      try {
        if (typeof info?.getBatteryStatus === 'function') {
          const bat = await info.getBatteryStatus();
          if (bat && typeof bat.battery === 'number') battery = bat.battery;
        }
      } catch {
        battery = null;
      }

      const autoCfg = this.getAutomationSettings();
      this.state = {
        ...this.state,
        status: 'CONNECTED',
        phoneNumber: phone,
        pushName: push,
        qrDataUrl: null,
        lastError: null,
        connectedAt: new Date().toISOString(),
        profilePicUrl,
        battery,
        platform,
        listeningForOrders: autoCfg.autoListenStoreOrders,
      };
      this.safeRecordSessionLog({
        eventType: 'CONNECTED',
        status: 'SUCCESS',
        phoneNumber: phone,
        pushName: push,
        details: `Connected (${platform})`,
      });
      this.emitState();
    });

    client.on('auth_failure', (msg: string) => {
      this.state = {
        ...this.state,
        status: 'ERROR',
        qrDataUrl: null,
        lastError: `WhatsApp authentication failed: ${msg || 'Session rejected'}`,
      };
      this.safeRecordSessionLog({
        eventType: 'AUTH_FAILURE',
        status: 'ERROR',
        details: this.state.lastError || 'Auth failed',
      });
      this.emitState();
    });

    client.on('disconnected', (reason: string) => {
      this.state = {
        ...this.state,
        status: 'DISCONNECTED',
        phoneNumber: '',
        pushName: '',
        qrDataUrl: null,
        connectedAt: null,
        profilePicUrl: null,
        battery: null,
        platform: null,
        lastError: reason ? `Disconnected: ${reason}` : null,
      };
      this.client = null;
      this.safeRecordSessionLog({
        eventType: 'DISCONNECTED',
        status: 'WARNING',
        details: reason ? `Disconnected: ${reason}` : 'Disconnected',
      });
      this.emitState();
    });

    // Listen for incoming Online Store orders on WhatsApp
    client.on('message', async (msg: any) => {
      try {
        if (!msg || msg.fromMe) return;
        const body = String(msg.body || '');
        if (!body) return;

        const autoCfg = this.getAutomationSettings();
        if (!autoCfg.autoListenStoreOrders) return;

        const storeRepo = new OnlineStoreRepository();
        const senderRaw = String(msg.from || '').replace(/@c\.us$/i, '');
        let contactName = '';
        try {
          const contact = await msg.getContact();
          contactName = contact?.pushname || contact?.name || '';
        } catch {
          contactName = '';
        }

        const parsed = storeRepo.parseIncomingWhatsAppOrder(body, senderRaw, contactName);
        if (!parsed) return;

        const savedOrder = storeRepo.createOrImportOrder({
          orderCode: parsed.orderCode,
          customerName: parsed.customerName,
          customerPhone: parsed.customerPhone || senderRaw,
          customerAddress: parsed.customerAddress,
          customerNotes: parsed.customerNotes,
          paymentMode: parsed.paymentMode,
          items: parsed.items,
          deliveryCharge: parsed.deliveryCharge,
          source: 'WHATSAPP',
          rawMessage: body,
        });

        try {
          new MarketingRepository().createCampaignLog({
            partyName: savedOrder.customer_name,
            phoneNumber: savedOrder.customer_phone,
            messageType: 'STORE_ORDER',
            refNumber: savedOrder.order_code,
            messagePreview: `Incoming order: ${savedOrder.items.length} items — ₹${savedOrder.total_amount.toFixed(2)}`,
            status: 'SENT',
          });
        } catch {
          // ignore log failure
        }

        this.safeRecordSessionLog({
          eventType: 'ORDER_DETECTED',
          status: 'SUCCESS',
          phoneNumber: savedOrder.customer_phone,
          pushName: savedOrder.customer_name,
          details: `Auto-imported WhatsApp Store Order ${savedOrder.order_code} (₹${savedOrder.total_amount.toFixed(2)})`,
        });

        this.emitStoreOrderReceived(savedOrder);
      } catch (err) {
        console.warn('[WhatsApp] Incoming order parse warning:', err);
      }
    });

    this.client = client;

    try {
      // Kick off initialization without blocking IPC indefinitely until QR fires
      client.initialize().catch((err: any) => {
        console.error('[WhatsApp] Client initialize error:', err);
        this.state = {
          ...this.state,
          status: 'ERROR',
          qrDataUrl: null,
          lastError: err?.message || String(err),
        };
        this.emitState();
      });
    } catch (err: any) {
      this.state = {
        ...this.state,
        status: 'ERROR',
        lastError: err?.message || String(err),
      };
      this.emitState();
    }

    return this.getStatus();
  }

  public async logout(): Promise<WhatsAppSessionState> {
    if (this.activeJob) {
      this.activeJob.cancelled = true;
    }

    if (this.client) {
      try {
        await this.client.logout();
      } catch {
        // Continue to destroy if session already expired
      }
      try {
        await this.client.destroy();
      } catch {
        // Ignore cleanup errors
      }
      this.client = null;
    }

    const sessionDir = getSessionStorageDir();
    try {
      if (fs.existsSync(sessionDir)) {
        fs.rmSync(sessionDir, { recursive: true, force: true });
      }
    } catch (err) {
      console.warn('[WhatsApp] Session folder cleanup warning:', err);
    }

    this.state = {
      status: 'DISCONNECTED',
      phoneNumber: '',
      pushName: '',
      qrDataUrl: null,
      lastError: null,
      browserDetected: detectChromiumExecutablePath() || null,
      connectedAt: null,
      profilePicUrl: null,
      battery: null,
      platform: null,
      listeningForOrders: this.getAutomationSettings().autoListenStoreOrders,
    };
    this.safeRecordSessionLog({
      eventType: 'LOGOUT',
      status: 'INFO',
      details: 'Disconnected and cleared WhatsApp session folder.',
    });
    this.emitState();
    return this.getStatus();
  }

  public async resetSession(): Promise<WhatsAppSessionState> {
    if (this.activeJob) {
      this.activeJob.cancelled = true;
    }
    this.initPromise = null;
    if (this.client) {
      try {
        await this.client.destroy();
      } catch {
        // Ignore cleanup failure
      }
      this.client = null;
    }
    const sessionDir = getSessionStorageDir();
    try {
      if (fs.existsSync(sessionDir)) {
        fs.rmSync(sessionDir, { recursive: true, force: true });
      }
    } catch (err) {
      console.warn('[WhatsApp] Reset session cleanup warning:', err);
    }

    this.state = {
      status: 'DISCONNECTED',
      phoneNumber: '',
      pushName: '',
      qrDataUrl: null,
      lastError: null,
      browserDetected: detectChromiumExecutablePath() || null,
      connectedAt: null,
      profilePicUrl: null,
      battery: null,
      platform: null,
      listeningForOrders: this.getAutomationSettings().autoListenStoreOrders,
    };
    this.safeRecordSessionLog({
      eventType: 'SESSION_RESET',
      status: 'WARNING',
      details: 'Cleared stuck WhatsApp session cache for fresh pairing.',
    });
    this.emitState();
    return this.getStatus();
  }

  public async sendSelfTestMessage(): Promise<{ success: boolean; error?: string }> {
    if (!this.client || this.state.status !== 'CONNECTED' || !this.state.phoneNumber) {
      return { success: false, error: 'Connect WhatsApp via QR scan before sending a test ping.' };
    }
    const msg = `✅ *WhatsApp Connection Test Passed!*\nConnected Device: ${this.state.pushName || 'Business Account'} (+${this.state.phoneNumber})\nTimestamp: ${new Date().toLocaleString('en-IN')}\n\nYour BGS Billing Software Marketing & Online Store dispatcher is ready.`;
    const res = await this.sendMessage({
      partyName: this.state.pushName || 'Self Test',
      phoneNumber: this.state.phoneNumber,
      message: msg,
      messageType: 'CUSTOM_BROADCAST',
      refNumber: 'SELF-TEST',
    });
    this.safeRecordSessionLog({
      eventType: 'SELF_TEST',
      status: res.success ? 'SUCCESS' : 'ERROR',
      phoneNumber: this.state.phoneNumber,
      pushName: this.state.pushName,
      details: res.success ? 'Sent self-test verification message.' : res.error || 'Self-test failed',
    });
    return { success: res.success, error: res.error };
  }

  private buildMessageMedia(media?: WhatsAppMediaPayload | null): any | null {
    if (!media || !media.base64Data) return null;
    const cleanBase64 = stripBase64Prefix(media.base64Data);
    return new MessageMedia(
      media.mimeType || 'application/octet-stream',
      cleanBase64,
      media.filename || 'attachment'
    );
  }

  public async sendMessage(
    req: WhatsAppSendSingleRequest
  ): Promise<{ success: boolean; logId?: number; error?: string; sanitizedPhone?: string }> {
    const repo = new MarketingRepository();
    const sanitized = sanitizePhoneForWhatsApp(req.phoneNumber);
    const chatId = buildWhatsAppChatId(req.phoneNumber);

    if (!sanitized || !chatId) {
      const logId = repo.createCampaignLog({
        campaignId: req.campaignId ?? null,
        partyId: req.partyId ?? null,
        partyName: req.partyName,
        phoneNumber: req.phoneNumber,
        messageType: req.messageType || 'PROMO_POSTER',
        refNumber: req.refNumber,
        attachmentName: req.media?.filename || '',
        messagePreview: req.message,
        status: 'FAILED',
        errorMessage: 'Invalid phone number (must have 10–15 digits)',
      });
      return { success: false, logId, error: 'Invalid phone number for WhatsApp.' };
    }

    if (!this.client || this.state.status !== 'CONNECTED') {
      const logId = repo.createCampaignLog({
        campaignId: req.campaignId ?? null,
        partyId: req.partyId ?? null,
        partyName: req.partyName,
        phoneNumber: sanitized,
        messageType: req.messageType || 'PROMO_POSTER',
        refNumber: req.refNumber,
        attachmentName: req.media?.filename || '',
        messagePreview: req.message,
        status: 'FAILED',
        errorMessage: 'WhatsApp Web session is not linked',
      });
      return {
        success: false,
        logId,
        sanitizedPhone: sanitized,
        error: 'WhatsApp Web is not connected. Scan QR code in Tab 1 or use wa.me fallback.',
      };
    }

    try {
      const mediaObj = this.buildMessageMedia(req.media);
      if (mediaObj) {
        const isDoc =
          req.media?.mimeType === 'application/pdf' ||
          !String(req.media?.mimeType || '').startsWith('image/');
        await this.client.sendMessage(chatId, mediaObj, {
          caption: req.message || '',
          sendMediaAsDocument: isDoc,
        });
      } else {
        await this.client.sendMessage(chatId, req.message || '');
      }

      const logId = repo.createCampaignLog({
        campaignId: req.campaignId ?? null,
        partyId: req.partyId ?? null,
        partyName: req.partyName,
        phoneNumber: sanitized,
        messageType: req.messageType || 'PROMO_POSTER',
        refNumber: req.refNumber,
        attachmentName: req.media?.filename || '',
        messagePreview: req.message,
        status: 'SENT',
      });

      try {
        ActivityLoggerService.log({
          actionType: 'EXPORT',
          moduleName: 'WhatsApp',
          description: `Sent WhatsApp ${req.media?.filename ? `with ${req.media.filename}` : 'message'} to ${req.partyName} (+${sanitized})${req.refNumber ? ` [${req.refNumber}]` : ''}`,
          entityType: 'whatsapp',
          entityId: logId,
        });
      } catch {
        // Ignore audit failure if no active DB yet
      }

      return { success: true, logId, sanitizedPhone: sanitized };
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      const logId = repo.createCampaignLog({
        campaignId: req.campaignId ?? null,
        partyId: req.partyId ?? null,
        partyName: req.partyName,
        phoneNumber: sanitized,
        messageType: req.messageType || 'PROMO_POSTER',
        refNumber: req.refNumber,
        attachmentName: req.media?.filename || '',
        messagePreview: req.message,
        status: 'FAILED',
        errorMessage: errMsg,
      });
      return { success: false, logId, sanitizedPhone: sanitized, error: errMsg };
    }
  }

  public async renderHtmlPdfBase64(params: {
    htmlContent: string;
    fileName: string;
    paperSize?: 'A4' | 'A5' | 'Letter' | '2inch' | '3inch' | '4inch';
    isThermal?: boolean;
  }): Promise<{
    success: boolean;
    base64Data?: string;
    mimeType: 'application/pdf';
    filename: string;
    sizeBytes?: number;
    error?: string;
  }> {
    const tempDir = path.join(app.getPath('temp'), 'bgs-wa-pdfs');
    fs.mkdirSync(tempDir, { recursive: true });
    const safeName = (params.fileName || 'Document').replace(/[<>:"/\\|?*]+/g, '_');
    const outPath = path.join(tempDir, `${safeName}-${Date.now()}.pdf`);

    try {
      const pdfRes = await PrintService.exportPdf(params.htmlContent, {
        outputPath: outPath,
        paperSize: params.paperSize || 'A4',
        isThermal: Boolean(params.isThermal),
      });

      if (!pdfRes.success || !pdfRes.filePath || !fs.existsSync(pdfRes.filePath)) {
        return {
          success: false,
          mimeType: 'application/pdf',
          filename: `${safeName}.pdf`,
          error: pdfRes.error || 'Failed to render PDF attachment.',
        };
      }

      const pdfBuffer = fs.readFileSync(pdfRes.filePath);
      return {
        success: true,
        base64Data: pdfBuffer.toString('base64'),
        mimeType: 'application/pdf',
        filename: `${safeName}.pdf`,
        sizeBytes: pdfBuffer.length,
      };
    } catch (err: any) {
      return {
        success: false,
        mimeType: 'application/pdf',
        filename: `${safeName}.pdf`,
        error: err?.message || String(err),
      };
    } finally {
      try {
        if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
      } catch {
        // Ignore temp file cleanup errors
      }
    }
  }

  public async sendInvoicePdf(params: {
    htmlContent: string;
    fileName: string;
    paperSize?: 'A4' | 'A5' | 'Letter' | '2inch' | '3inch' | '4inch';
    isThermal?: boolean;
    partyId?: number | null;
    partyName: string;
    phoneNumber: string;
    message: string;
    refNumber: string;
    messageType?: WhatsAppSendSingleRequest['messageType'];
  }): Promise<{ success: boolean; error?: string; pdfPath?: string }> {
    const tempDir = path.join(app.getPath('temp'), 'bgs-wa-pdfs');
    fs.mkdirSync(tempDir, { recursive: true });
    const safeName = params.fileName.replace(/[<>:"/\\|?*]+/g, '_');
    const outPath = path.join(tempDir, `${safeName}-${Date.now()}.pdf`);

    try {
      const pdfRes = await PrintService.exportPdf(params.htmlContent, {
        outputPath: outPath,
        paperSize: params.paperSize || 'A4',
        isThermal: Boolean(params.isThermal),
      });

      if (!pdfRes.success || !pdfRes.filePath || !fs.existsSync(pdfRes.filePath)) {
        return { success: false, error: pdfRes.error || 'Failed to render invoice PDF' };
      }

      const pdfBuffer = fs.readFileSync(pdfRes.filePath);
      const sendRes = await this.sendMessage({
        partyId: params.partyId,
        partyName: params.partyName,
        phoneNumber: params.phoneNumber,
        message: params.message,
        messageType: params.messageType || 'INVOICE_PDF',
        refNumber: params.refNumber,
        media: {
          base64Data: pdfBuffer.toString('base64'),
          mimeType: 'application/pdf',
          filename: `${safeName}.pdf`,
        },
      });

      return {
        success: sendRes.success,
        error: sendRes.error,
        pdfPath: pdfRes.filePath,
      };
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) };
    } finally {
      try {
        if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
      } catch {
        // Ignore temp file cleanup errors
      }
    }
  }

  public async startBulkCampaign(req: WhatsAppSendBulkRequest): Promise<{
    success: boolean;
    jobId?: string;
    campaignId?: number;
    error?: string;
  }> {
    if (!this.client || this.state.status !== 'CONNECTED') {
      return {
        success: false,
        error: 'WhatsApp Web is not connected. Link a device via QR code first.',
      };
    }

    if (this.activeJob) {
      return {
        success: false,
        error: 'Another bulk WhatsApp campaign is currently running.',
      };
    }

    if (!req.recipients || req.recipients.length === 0) {
      return { success: false, error: 'Select at least one recipient.' };
    }

    const repo = new MarketingRepository();
    const campaignId = repo.createCampaign({
      title: req.campaignTitle || 'WhatsApp Bulk Broadcast',
      category: req.category || 'PROMO_POSTER',
      messageText: req.messageTemplate,
      posterConfigJson: req.posterConfigJson || '{}',
      totalRecipients: req.recipients.length,
      status: 'RUNNING',
    });

    const jobId = `wa-job-${campaignId}-${Date.now()}`;
    this.activeJob = {
      jobId,
      campaignId,
      paused: false,
      cancelled: false,
    };

    // Run async loop without blocking IPC return
    void this._runBulkQueue(jobId, campaignId, req);

    return { success: true, jobId, campaignId };
  }

  private async _runBulkQueue(
    jobId: string,
    campaignId: number,
    req: WhatsAppSendBulkRequest
  ): Promise<void> {
    const repo = new MarketingRepository();
    const total = req.recipients.length;
    let sent = 0;
    let failed = 0;
    let skipped = 0;

    try {
      for (let i = 0; i < total; i++) {
        if (!this.activeJob || this.activeJob.cancelled) {
          break;
        }

        while (this.activeJob && this.activeJob.paused && !this.activeJob.cancelled) {
          this.emitBulkProgress({
            jobId,
            campaignId,
            status: 'PAUSED',
            total,
            sent,
            failed,
            skipped,
            remaining: total - (sent + failed + skipped),
            currentPartyName: req.recipients[i]?.partyName || '',
            currentPhone: req.recipients[i]?.phoneNumber || '',
          });
          await new Promise((r) => setTimeout(r, 400));
        }

        if (!this.activeJob || this.activeJob.cancelled) {
          break;
        }

        const recipient = req.recipients[i];
        const sanitized = sanitizePhoneForWhatsApp(recipient.phoneNumber);

        if (!sanitized) {
          skipped += 1;
          repo.createCampaignLog({
            campaignId,
            partyId: recipient.partyId ?? null,
            partyName: recipient.partyName,
            phoneNumber: recipient.phoneNumber || '',
            messageType:
              req.category === 'PAYMENT_REMINDER' ? 'PAYMENT_REMINDER' : 'PROMO_POSTER',
            attachmentName: req.media?.filename || '',
            messagePreview: recipient.renderedMessage,
            status: 'SKIPPED',
            errorMessage: 'Missing or invalid phone number',
          });

          this.emitBulkProgress({
            jobId,
            campaignId,
            status: 'RUNNING',
            total,
            sent,
            failed,
            skipped,
            remaining: total - (sent + failed + skipped),
            currentPartyName: recipient.partyName,
            currentPhone: recipient.phoneNumber || '',
            lastLog: {
              partyId: recipient.partyId,
              partyName: recipient.partyName,
              phoneNumber: recipient.phoneNumber || '',
              status: 'SKIPPED',
              errorMessage: 'Invalid phone number',
            },
          });
          continue;
        }

        const effectiveMsgType =
          req.messageType ||
          (req.category === 'PAYMENT_REMINDER' ? 'PAYMENT_REMINDER' : 'PROMO_POSTER');

        const res = await this.sendMessage({
          campaignId,
          partyId: recipient.partyId ?? null,
          partyName: recipient.partyName,
          phoneNumber: sanitized,
          message: recipient.renderedMessage,
          messageType: effectiveMsgType,
          refNumber: recipient.refNumber || req.refNumber,
          media: req.media || null,
        });

        if (res.success) {
          sent += 1;
        } else {
          failed += 1;
        }

        repo.updateCampaignCounts(campaignId, {
          sentCount: sent,
          failedCount: failed,
          status: 'RUNNING',
        });

        this.emitBulkProgress({
          jobId,
          campaignId,
          status: 'RUNNING',
          total,
          sent,
          failed,
          skipped,
          remaining: total - (sent + failed + skipped),
          currentPartyName: recipient.partyName,
          currentPhone: sanitized,
          lastLog: {
            partyId: recipient.partyId,
            partyName: recipient.partyName,
            phoneNumber: sanitized,
            status: res.success ? 'SENT' : 'FAILED',
            errorMessage: res.error,
          },
        });

        // Human-like anti-ban delay between recipients (persisted defaults or caller overrides)
        if (i < total - 1 && this.activeJob && !this.activeJob.cancelled) {
          const autoCfg = this.getAutomationSettings();
          const minD = req.minDelayMs ?? autoCfg.minDelayMs;
          const maxD = req.maxDelayMs ?? autoCfg.maxDelayMs;
          const delay = randomHumanDelayMs(minD, maxD);
          await new Promise((r) => setTimeout(r, delay));
        }
      }

      const finalStatus = this.activeJob?.cancelled ? 'CANCELLED' : 'COMPLETED';
      repo.updateCampaignCounts(campaignId, {
        sentCount: sent,
        failedCount: failed,
        status: finalStatus,
      });

      this.emitBulkProgress({
        jobId,
        campaignId,
        status: finalStatus,
        total,
        sent,
        failed,
        skipped,
        remaining: Math.max(0, total - (sent + failed + skipped)),
        currentPartyName: '',
        currentPhone: '',
      });
    } catch (err: any) {
      repo.updateCampaignCounts(campaignId, {
        sentCount: sent,
        failedCount: failed,
        status: 'ERROR',
      });
      this.emitBulkProgress({
        jobId,
        campaignId,
        status: 'ERROR',
        total,
        sent,
        failed,
        skipped,
        remaining: Math.max(0, total - (sent + failed + skipped)),
        currentPartyName: '',
        currentPhone: err?.message || '',
      });
    } finally {
      this.activeJob = null;
    }
  }

  public pauseBulkJob(): boolean {
    if (!this.activeJob) return false;
    this.activeJob.paused = true;
    return true;
  }

  public resumeBulkJob(): boolean {
    if (!this.activeJob) return false;
    this.activeJob.paused = false;
    return true;
  }

  public cancelBulkJob(): boolean {
    if (!this.activeJob) return false;
    this.activeJob.cancelled = true;
    this.activeJob.paused = false;
    return true;
  }
}

export const WhatsAppService = new WhatsAppServiceImpl();

export type { MarketingCampaignLogRecord };
