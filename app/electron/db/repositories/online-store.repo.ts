import * as fs from 'fs';
import * as path from 'path';
import { getDatabaseConnection, SQLiteConnection } from '../connection';
import { SalesRepository } from './sales.repo';
import { PartyRepository } from './party.repo';
import {
  OnlineStoreConfig,
  OnlineStoreItemRow,
  OnlineStoreOrder,
  OnlineStoreOrderItem,
  OnlineStoreOrderStatus,
  OnlineStoreSyncLog,
} from '../../../src/types/marketing';
import { TXN_TYPE_SALE_INVOICE } from '../../../src/types/transaction';

export function resolveDefaultGitHubPagesUrl(): string {
  const candidates = [
    path.resolve(process.cwd(), '.git', 'config'),
    path.resolve(process.cwd(), '..', '.git', 'config'),
    path.resolve(__dirname, '../../../../.git/config'),
    path.resolve(__dirname, '../../../../../.git/config'),
  ];
  for (const cfgPath of candidates) {
    try {
      if (!fs.existsSync(cfgPath)) continue;
      const raw = fs.readFileSync(cfgPath, 'utf-8');
      const m = raw.match(/url\s*=\s*.*github\.com[:/]([^/\r\n]+)\/([^/.\r\n]+)/i);
      if (m && m[1] && m[2]) {
        return `https://${m[1].toLowerCase()}.github.io/${m[2].replace(/\.git$/i, '')}/`;
      }
    } catch {
      // ignore unreadable .git/config
    }
  }
  return 'https://toji-code.github.io/BGS-BILLING-SOFTWARE/';
}

export function sanitizePublicBaseUrl(raw?: string | null): string {
  const val = String(raw || '').trim();
  if (!val || /127\.0\.0\.1|localhost/i.test(val)) {
    return resolveDefaultGitHubPagesUrl();
  }
  const normalized = /^https?:\/\//i.test(val) ? val : `https://${val}`;
  return normalized.endsWith('/') ? normalized : `${normalized}/`;
}

export interface ParsedWhatsAppOrder {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  customerNotes: string;
  paymentMode: 'COD' | 'UPI' | 'PAY_LATER';
  items: OnlineStoreOrderItem[];
  subtotalAmount: number;
  deliveryCharge: number;
  totalAmount: number;
}

export class OnlineStoreRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  private ensureDefaultConfigRow(conn: SQLiteConnection): void {
    const existing = conn
      .prepare('SELECT config_id FROM online_store_config WHERE config_id = 1')
      .get();
    if (existing) return;

    const firm = conn.prepare('SELECT * FROM kb_firms WHERE firm_id = 1').get() as any;
    let primaryUpi = '';
    try {
      const upiRow = conn
        .prepare(
          'SELECT upi_id FROM business_upi_ids WHERE is_active = 1 ORDER BY is_primary DESC, id ASC LIMIT 1'
        )
        .get() as any;
      primaryUpi = String(upiRow?.upi_id || '');
    } catch {
      primaryUpi = '';
    }
    if (!primaryUpi) {
      const setRow = conn
        .prepare("SELECT setting_value FROM kb_settings WHERE setting_key = 'business_upi_id'")
        .get() as any;
      primaryUpi = String(setRow?.setting_value || '');
    }

    const storeName = String(firm?.firm_name || 'My Online Store').trim() || 'My Online Store';
    const waNumber = String(firm?.firm_phone || '').replace(/\D/g, '');
    const logoUrl =
      firm?.firm_logo_base64 && String(firm.firm_logo_base64).length > 0
        ? String(firm.firm_logo_base64).startsWith('data:')
          ? String(firm.firm_logo_base64)
          : `data:image/png;base64,${firm.firm_logo_base64}`
        : '';

    const defaultBaseUrl = resolveDefaultGitHubPagesUrl();
    conn
      .prepare(
        `
        INSERT INTO online_store_config (
          config_id, store_name, tagline, whatsapp_number, upi_id, theme_color,
          logo_data_url, banner_message, accept_cod, accept_upi, accept_pickup, delivery_eta,
          min_order_amount, delivery_charge, free_delivery_above,
          custom_store_base_url, is_live
        ) VALUES (1, ?, 'Quality Products • Direct WhatsApp Ordering', ?, ?, '#2563EB', ?, 'Fast Dispatch & Direct GST Billing', 1, 1, 1, 'Same-Day Delivery', 0, 0, 0, ?, 1)
      `
      )
      .run(storeName, waNumber, primaryUpi, logoUrl, defaultBaseUrl);
  }

  public getConfig(): OnlineStoreConfig {
    const conn = this.getConn();
    this.ensureDefaultConfigRow(conn);
    const r = conn
      .prepare('SELECT * FROM online_store_config WHERE config_id = 1')
      .get() as any;

    return {
      config_id: 1,
      store_name: String(r?.store_name || 'My Online Store'),
      tagline: String(r?.tagline || ''),
      whatsapp_number: String(r?.whatsapp_number || ''),
      upi_id: String(r?.upi_id || ''),
      theme_color: String(r?.theme_color || '#2563EB'),
      logo_data_url: String(r?.logo_data_url || ''),
      banner_message: String(r?.banner_message || ''),
      accept_cod: Number(r?.accept_cod ?? 1) === 1,
      accept_upi: Number(r?.accept_upi ?? 1) === 1,
      accept_pickup: Number(r?.accept_pickup ?? 1) === 1,
      delivery_eta: String(r?.delivery_eta || 'Same-Day Delivery'),
      min_order_amount: Number(r?.min_order_amount || 0),
      delivery_charge: Number(r?.delivery_charge || 0),
      free_delivery_above: Number(r?.free_delivery_above || 0),
      custom_store_base_url: sanitizePublicBaseUrl(r?.custom_store_base_url),
      drive_file_id: String(r?.drive_file_id || ''),
      drive_folder_id: String(r?.drive_folder_id || ''),
      drive_public_url: String(r?.drive_public_url || ''),
      last_published_at: String(r?.last_published_at || ''),
      is_live: Number(r?.is_live ?? 1) === 1,
      updated_at: String(r?.updated_at || ''),
    };
  }

  public saveConfig(partial: Partial<OnlineStoreConfig>, logAction = true): OnlineStoreConfig {
    const conn = this.getConn();
    const cur = this.getConfig();
    const next: OnlineStoreConfig = {
      ...cur,
      ...partial,
      custom_store_base_url: sanitizePublicBaseUrl(
        partial.custom_store_base_url !== undefined
          ? partial.custom_store_base_url
          : cur.custom_store_base_url
      ),
      config_id: 1,
    };

    conn
      .prepare(
        `
        UPDATE online_store_config SET
          store_name = ?,
          tagline = ?,
          whatsapp_number = ?,
          upi_id = ?,
          theme_color = ?,
          logo_data_url = ?,
          banner_message = ?,
          accept_cod = ?,
          accept_upi = ?,
          accept_pickup = ?,
          delivery_eta = ?,
          min_order_amount = ?,
          delivery_charge = ?,
          free_delivery_above = ?,
          custom_store_base_url = ?,
          drive_file_id = ?,
          drive_folder_id = ?,
          drive_public_url = ?,
          last_published_at = ?,
          is_live = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE config_id = 1
      `
      )
      .run(
        next.store_name,
        next.tagline,
        next.whatsapp_number,
        next.upi_id,
        next.theme_color,
        next.logo_data_url,
        next.banner_message,
        next.accept_cod ? 1 : 0,
        next.accept_upi ? 1 : 0,
        next.accept_pickup ? 1 : 0,
        next.delivery_eta || 'Same-Day Delivery',
        Number(next.min_order_amount || 0),
        Number(next.delivery_charge || 0),
        Number(next.free_delivery_above || 0),
        next.custom_store_base_url,
        next.drive_file_id,
        next.drive_folder_id,
        next.drive_public_url,
        next.last_published_at,
        next.is_live ? 1 : 0
      );

    if (logAction) {
      this.addSyncLog({
        action: 'CONFIG_UPDATED',
        status: 'SUCCESS',
        itemsCount: 0,
        details: `Updated store profile "${next.store_name}" (WA: ${next.whatsapp_number || 'unset'})`,
      });
    }

    return this.getConfig();
  }

  public listCatalogItems(filter?: {
    search?: string;
    onlyVisible?: boolean;
    category?: string;
  }): OnlineStoreItemRow[] {
    const conn = this.getConn();
    let sql = `
      SELECT
        i.item_id,
        i.item_name,
        COALESCE(i.item_code, '') AS item_code,
        COALESCE(i.item_hsn_sac_code, '') AS item_hsn_sac_code,
        COALESCE(NULLIF(TRIM(c.category_name), ''), 'General') AS category_name,
        COALESCE(NULLIF(TRIM(u.unit_short_name), ''), NULLIF(TRIM(u.unit_name), ''), 'PCS') AS unit_short_name,
        COALESCE(i.item_mrp, 0) AS mrp,
        COALESCE(i.item_sale_unit_price, 0) AS sale_price,
        COALESCE(t.tax_rate, 0) AS tax_rate,
        COALESCE((SELECT SUM(ss.quantity) FROM store_stock ss JOIN stores s ON ss.store_id = s.store_id WHERE ss.item_id = i.item_id AND s.is_active = 1), i.item_stock_quantity, 0) AS stock_qty,
        COALESCE(osi.is_visible, 1) AS is_visible,
        COALESCE(osi.is_featured, 0) AS is_featured,
        osi.store_price_override,
        COALESCE(osi.store_description, '') AS store_description,
        COALESCE(osi.badge_text, '') AS badge_text,
        COALESCE(osi.sort_order, 0) AS sort_order
      FROM kb_items i
      LEFT JOIN kb_item_categories c ON i.category_id = c.category_id
      LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
      LEFT JOIN kb_tax_code t ON i.item_tax_id = t.tax_code_id
      LEFT JOIN online_store_items osi ON osi.item_id = i.item_id
      WHERE COALESCE(i.is_deleted, 0) = 0
        AND COALESCE(i.item_is_active, 1) = 1
    `;
    const params: any[] = [];

    if (filter?.onlyVisible) {
      sql += ' AND COALESCE(osi.is_visible, 1) = 1';
    }
    if (filter?.category && filter.category !== 'ALL') {
      sql += ' AND COALESCE(NULLIF(TRIM(c.category_name), \'\'), \'General\') = ?';
      params.push(filter.category);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      sql += ' AND (i.item_name LIKE ? OR i.item_code LIKE ? OR c.category_name LIKE ?)';
      const term = `%${filter.search.trim()}%`;
      params.push(term, term, term);
    }

    sql += ' ORDER BY COALESCE(osi.is_featured, 0) DESC, COALESCE(osi.sort_order, 0) ASC, i.item_name ASC';
    const rows = conn.prepare(sql).all(...params) as any[];

    return rows.map((r) => {
      const salePrice = Number(r.sale_price || 0);
      const override =
        r.store_price_override != null && Number(r.store_price_override) > 0
          ? Number(r.store_price_override)
          : null;
      return {
        item_id: Number(r.item_id),
        item_name: String(r.item_name || ''),
        item_code: String(r.item_code || ''),
        item_hsn_sac_code: String(r.item_hsn_sac_code || ''),
        category_name: String(r.category_name || 'General'),
        unit_short_name: String(r.unit_short_name || 'PCS'),
        mrp: Number(r.mrp || 0),
        sale_price: salePrice,
        effective_price: override ?? salePrice,
        stock_qty: Number(r.stock_qty || 0),
        tax_rate: Number(r.tax_rate || 0),
        is_visible: Number(r.is_visible ?? 1) === 1,
        is_featured: Number(r.is_featured ?? 0) === 1,
        store_price_override: override,
        store_description: String(r.store_description || ''),
        badge_text: String(r.badge_text || ''),
        sort_order: Number(r.sort_order || 0),
      };
    });
  }

  public updateItemConfig(input: {
    itemId: number;
    isVisible?: boolean;
    isFeatured?: boolean;
    storePriceOverride?: number | null;
    storeDescription?: string;
    badgeText?: string;
    sortOrder?: number;
  }): OnlineStoreItemRow | null {
    const conn = this.getConn();
    const cur = conn
      .prepare('SELECT * FROM online_store_items WHERE item_id = ?')
      .get(input.itemId) as any;

    const nextVisible =
      input.isVisible !== undefined ? (input.isVisible ? 1 : 0) : Number(cur?.is_visible ?? 1);
    const nextFeatured =
      input.isFeatured !== undefined ? (input.isFeatured ? 1 : 0) : Number(cur?.is_featured ?? 0);
    const nextOverride =
      input.storePriceOverride !== undefined
        ? input.storePriceOverride != null && Number(input.storePriceOverride) > 0
          ? Number(input.storePriceOverride)
          : null
        : cur?.store_price_override ?? null;
    const nextDesc =
      input.storeDescription !== undefined
        ? String(input.storeDescription)
        : String(cur?.store_description || '');
    const nextBadge =
      input.badgeText !== undefined ? String(input.badgeText) : String(cur?.badge_text || '');
    const nextSort =
      input.sortOrder !== undefined ? Number(input.sortOrder) : Number(cur?.sort_order || 0);

    conn
      .prepare(
        `
        INSERT INTO online_store_items (
          item_id, is_visible, is_featured, store_price_override, store_description, badge_text, sort_order, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(item_id) DO UPDATE SET
          is_visible = excluded.is_visible,
          is_featured = excluded.is_featured,
          store_price_override = excluded.store_price_override,
          store_description = excluded.store_description,
          badge_text = excluded.badge_text,
          sort_order = excluded.sort_order,
          updated_at = CURRENT_TIMESTAMP
      `
      )
      .run(input.itemId, nextVisible, nextFeatured, nextOverride, nextDesc, nextBadge, nextSort);

    const rows = this.listCatalogItems({});
    return rows.find((r) => r.item_id === Number(input.itemId)) || null;
  }

  public bulkUpdateVisibility(itemIds: number[], isVisible: boolean): number {
    const conn = this.getConn();
    const ids = (itemIds || []).map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0);
    if (ids.length === 0) return 0;

    conn.transaction(() => {
      const stmt = conn.prepare(`
        INSERT INTO online_store_items (item_id, is_visible, updated_at)
        VALUES (?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(item_id) DO UPDATE SET
          is_visible = excluded.is_visible,
          updated_at = CURRENT_TIMESTAMP
      `);
      for (const id of ids) {
        stmt.run(id, isVisible ? 1 : 0);
      }
    });

    return ids.length;
  }

  public buildStoreCatalogPayload(compact = false): Record<string, any> {
    const cfg = this.getConfig();
    const items = this.listCatalogItems({ onlyVisible: true });

    const mappedItems = (compact ? items.slice(0, 120) : items).map((it) => {
      const obj: Record<string, any> = {
        id: it.item_id,
        name: it.item_name,
        category: it.category_name,
        unit: it.unit_short_name,
        price: it.effective_price,
        inStock: it.stock_qty > 0,
      };
      if (it.mrp > it.effective_price) obj.mrp = it.mrp;
      if (it.is_featured) obj.featured = true;
      if (it.badge_text) obj.badge = it.badge_text;
      if (it.item_code) obj.code = it.item_code;
      if (!compact) {
        obj.stockQty = it.stock_qty;
        obj.taxRate = it.tax_rate;
        if (it.store_description) obj.description = it.store_description;
      }
      return obj;
    });

    return {
      version: 2,
      generatedAt: new Date().toISOString(),
      store: {
        name: cfg.store_name,
        tagline: cfg.tagline,
        whatsappNumber: cfg.whatsapp_number,
        upiId: cfg.upi_id,
        themeColor: cfg.theme_color,
        bannerMessage: cfg.banner_message,
        logoDataUrl: compact ? '' : cfg.logo_data_url,
        acceptCod: cfg.accept_cod,
        acceptUpi: cfg.accept_upi,
        acceptPickup: cfg.accept_pickup,
        deliveryEta: cfg.delivery_eta,
        minOrderAmount: cfg.min_order_amount,
        deliveryCharge: cfg.delivery_charge,
        freeDeliveryAbove: cfg.free_delivery_above,
        isLive: cfg.is_live,
      },
      items: mappedItems,
    };
  }

  public parseIncomingWhatsAppOrder(
    rawText: string,
    fallbackPhone = '',
    fallbackName = ''
  ): ParsedWhatsAppOrder | null {
    const text = String(rawText || '').trim();
    if (!text) return null;

    const looksLikeStoreOrder =
      /NEW ONLINE ORDER|STORE ORDER|🛍️|ORDER\s*ID:|ORDER\s*#/i.test(text);
    if (!looksLikeStoreOrder) return null;

    const orderCodeMatch = text.match(/ORDER\s*(?:ID|CODE|#)\s*[:\-]\s*([A-Z0-9\-_]+)/i);
    const customerMatch = text.match(/(?:Customer|Name)\s*[:\-]\s*(.+)/i);
    const phoneMatch = text.match(/(?:Phone|Mobile|WhatsApp)\s*[:\-]\s*([^\n\r]+)/i);
    const addressMatch = text.match(/(?:Address|Delivery Address|Location)\s*[:\-]\s*(.+)/i);
    const notesMatch = text.match(/(?:Notes|Instructions|Remarks)\s*[:\-]\s*(.+)/i);
    const paymentMatch = text.match(/(?:Payment|Pay Mode|Mode)\s*[:\-]\s*(.+)/i);
    const deliveryMatch = text.match(/(?:Delivery(?:\s*Charge)?|Shipping)\s*[:\-]\s*₹?\s*([\d,.]+)/i);
    const totalMatch = text.match(/(?:Grand\s*Total|Total(?:\s*Amount)?)\s*[:\-]\s*₹?\s*([\d,.]+)/i);

    const conn = this.getConn();
    const dbItems = conn
      .prepare(
        'SELECT item_id, item_name, COALESCE(item_sale_unit_price, 0) AS sale_price FROM kb_items WHERE COALESCE(is_deleted, 0) = 0'
      )
      .all() as Array<{ item_id: number; item_name: string; sale_price: number }>;

    const findMatchedItem = (name: string) => {
      const needle = name.trim().toLowerCase();
      return (
        dbItems.find((d) => d.item_name.trim().toLowerCase() === needle) ||
        dbItems.find(
          (d) =>
            needle.includes(d.item_name.trim().toLowerCase()) ||
            d.item_name.trim().toLowerCase().includes(needle)
        ) ||
        null
      );
    };

    const parsedItems: OnlineStoreOrderItem[] = [];
    const lines = text.split(/\r?\n/);

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      // Pattern 1: "1. Basmati Rice × 2 = ₹440" or "- Basmati Rice x 2 @ ₹220 = ₹440"
      const m1 = line.match(
        /^(?:\d+[.)]|[-*•])\s+(.+?)\s*[×x*]\s*(\d+(?:\.\d+)?)(?:\s*@\s*₹?\s*([\d,.]+))?(?:\s*=\s*₹?\s*([\d,.]+))?$/i
      );
      if (m1) {
        const itemName = m1[1].trim();
        const qty = Math.max(0.001, Number(m1[2]) || 1);
        const amountRaw = m1[4] ? Number(m1[4].replace(/,/g, '')) : NaN;
        const rateRaw = m1[3] ? Number(m1[3].replace(/,/g, '')) : NaN;
        const matched = findMatchedItem(itemName);
        const rate = Number.isFinite(rateRaw)
          ? rateRaw
          : Number.isFinite(amountRaw)
            ? Math.round((amountRaw / qty) * 100) / 100
            : Number(matched?.sale_price || 0);
        const amount = Number.isFinite(amountRaw) ? amountRaw : Math.round(qty * rate * 100) / 100;

        parsedItems.push({
          item_id: matched ? Number(matched.item_id) : null,
          item_name: matched ? matched.item_name : itemName,
          qty,
          rate,
          amount,
        });
      }
    }

    if (parsedItems.length === 0) {
      return null;
    }

    const subtotal = parsedItems.reduce((acc, it) => acc + Number(it.amount || 0), 0);
    const deliveryCharge = deliveryMatch ? Number(deliveryMatch[1].replace(/,/g, '')) || 0 : 0;
    const totalAmount = totalMatch
      ? Number(totalMatch[1].replace(/,/g, '')) || subtotal + deliveryCharge
      : subtotal + deliveryCharge;

    const rawPay = (paymentMatch?.[1] || '').toUpperCase();
    const paymentMode: 'COD' | 'UPI' | 'PAY_LATER' = rawPay.includes('UPI')
      ? 'UPI'
      : rawPay.includes('CREDIT') || rawPay.includes('LATER')
        ? 'PAY_LATER'
        : 'COD';

    const cleanPhone = (phoneMatch?.[1] || fallbackPhone || '').replace(/[^0-9+]/g, '');

    return {
      orderCode:
        orderCodeMatch?.[1]?.trim() ||
        `WEB-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: (customerMatch?.[1] || fallbackName || 'Online Customer').trim(),
      customerPhone: cleanPhone,
      customerAddress: (addressMatch?.[1] || '').trim(),
      customerNotes: (notesMatch?.[1] || '').trim(),
      paymentMode,
      items: parsedItems,
      subtotalAmount: Math.round(subtotal * 100) / 100,
      deliveryCharge: Math.round(deliveryCharge * 100) / 100,
      totalAmount: Math.round(totalAmount * 100) / 100,
    };
  }

  public createOrImportOrder(input: {
    orderCode?: string;
    customerName: string;
    customerPhone: string;
    customerAddress?: string;
    customerNotes?: string;
    paymentMode?: 'COD' | 'UPI' | 'PAY_LATER';
    items: OnlineStoreOrderItem[];
    deliveryCharge?: number;
    source?: 'WHATSAPP' | 'MANUAL' | 'STOREFRONT';
    rawMessage?: string;
  }): OnlineStoreOrder {
    const conn = this.getConn();
    const items = (input.items || []).filter((it) => it.item_name && Number(it.qty) > 0);
    if (items.length === 0) {
      throw new Error('Online order must contain at least one item.');
    }

    const subtotal = items.reduce((s, it) => {
      const amt = Number(it.amount) > 0 ? Number(it.amount) : Number(it.qty) * Number(it.rate || 0);
      return s + amt;
    }, 0);
    const delivery = Number(input.deliveryCharge || 0);
    const total = Math.round((subtotal + delivery) * 100) / 100;

    let orderCode =
      (input.orderCode || '').trim() ||
      `ORD-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const duplicate = conn
      .prepare('SELECT order_id FROM online_store_orders WHERE order_code = ?')
      .get(orderCode);
    if (duplicate) {
      orderCode = `${orderCode}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const res = conn
      .prepare(
        `
        INSERT INTO online_store_orders (
          order_code, customer_name, customer_phone, customer_address, customer_notes,
          payment_mode, items_json, subtotal_amount, delivery_charge, total_amount,
          status, source, raw_message
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW', ?, ?)
      `
      )
      .run(
        orderCode,
        input.customerName.trim() || 'Online Customer',
        input.customerPhone.trim(),
        (input.customerAddress || '').trim(),
        (input.customerNotes || '').trim(),
        input.paymentMode || 'COD',
        JSON.stringify(items),
        Math.round(subtotal * 100) / 100,
        Math.round(delivery * 100) / 100,
        total,
        input.source || 'MANUAL',
        input.rawMessage || ''
      );

    const newId = Number(res.lastInsertRowid);
    this.addSyncLog({
      action: 'ORDER_IMPORTED',
      status: 'SUCCESS',
      itemsCount: items.length,
      details: `Order ${orderCode} from ${input.customerName} (${input.customerPhone || 'No phone'}) — ₹${total.toFixed(2)}`,
    });

    const row = this.getOrderById(newId);
    if (!row) throw new Error('Failed to load saved order.');
    return row;
  }

  public getOrderById(orderId: number): OnlineStoreOrder | null {
    const conn = this.getConn();
    const r = conn
      .prepare('SELECT * FROM online_store_orders WHERE order_id = ?')
      .get(orderId) as any;
    if (!r) return null;
    return this.mapOrderRow(r);
  }

  public listOrders(filter?: {
    status?: string;
    search?: string;
    limit?: number;
  }): OnlineStoreOrder[] {
    const conn = this.getConn();
    let sql = 'SELECT * FROM online_store_orders WHERE 1=1';
    const params: any[] = [];

    if (filter?.status && filter.status !== 'ALL') {
      sql += ' AND status = ?';
      params.push(filter.status);
    }
    if (filter?.search && filter.search.trim().length > 0) {
      sql +=
        ' AND (order_code LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR customer_address LIKE ?)';
      const term = `%${filter.search.trim()}%`;
      params.push(term, term, term, term);
    }

    sql += ' ORDER BY datetime(created_at) DESC, order_id DESC LIMIT ?';
    params.push(filter?.limit || 150);

    const rows = conn.prepare(sql).all(...params) as any[];
    return rows.map((r) => this.mapOrderRow(r));
  }

  private mapOrderRow(r: any): OnlineStoreOrder {
    let items: OnlineStoreOrderItem[] = [];
    try {
      const parsed = JSON.parse(r.items_json || '[]');
      if (Array.isArray(parsed)) items = parsed;
    } catch {
      items = [];
    }
    return {
      order_id: Number(r.order_id),
      order_code: String(r.order_code || ''),
      customer_name: String(r.customer_name || ''),
      customer_phone: String(r.customer_phone || ''),
      customer_address: String(r.customer_address || ''),
      customer_notes: String(r.customer_notes || ''),
      payment_mode: (r.payment_mode || 'COD') as OnlineStoreOrder['payment_mode'],
      items,
      subtotal_amount: Number(r.subtotal_amount || 0),
      delivery_charge: Number(r.delivery_charge || 0),
      total_amount: Number(r.total_amount || 0),
      status: (r.status || 'NEW') as OnlineStoreOrderStatus,
      converted_txn_id: r.converted_txn_id != null ? Number(r.converted_txn_id) : null,
      converted_ref_number: String(r.converted_ref_number || ''),
      source: (r.source || 'WHATSAPP') as OnlineStoreOrder['source'],
      raw_message: String(r.raw_message || ''),
      created_at: String(r.created_at || ''),
      updated_at: String(r.updated_at || ''),
    };
  }

  public updateOrderStatus(orderId: number, status: OnlineStoreOrderStatus): OnlineStoreOrder | null {
    const conn = this.getConn();
    conn
      .prepare(
        'UPDATE online_store_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?'
      )
      .run(status, orderId);

    this.addSyncLog({
      action: status === 'CONFIRMED' ? 'ORDER_CONFIRMED' : 'ORDER_STATUS_UPDATED',
      status: 'SUCCESS',
      details: `Order #${orderId} marked ${status}`,
    });

    return this.getOrderById(orderId);
  }

  public convertOrderToSaleInvoice(
    orderId: number,
    options?: {
      markPaid?: boolean;
      paymentTypeId?: number; // 1 = Cash, 2 = Bank/UPI
      invoiceDate?: string;
    }
  ): { order: OnlineStoreOrder; txnId: number; refNumber: string } {
    const conn = this.getConn();
    const order = this.getOrderById(orderId);
    if (!order) {
      throw new Error(`Online order #${orderId} not found.`);
    }
    if (order.converted_txn_id) {
      throw new Error(
        `Order ${order.order_code} was already converted to Invoice ${order.converted_ref_number}.`
      );
    }

    const partyRepo = new PartyRepository(conn);
    const salesRepo = new SalesRepository(conn);

    // Resolve existing customer party by phone or exact name, or create one
    const phoneDigits = order.customer_phone.replace(/\D/g, '').slice(-10);
    let partyId: number | null = null;
    if (phoneDigits.length >= 6) {
      const existingPhone = conn
        .prepare(
          "SELECT name_id FROM kb_names WHERE name_is_active = 1 AND REPLACE(REPLACE(REPLACE(phone_number, ' ', ''), '-', ''), '+', '') LIKE ? LIMIT 1"
        )
        .get(`%${phoneDigits}`) as { name_id?: number } | undefined;
      if (existingPhone?.name_id) partyId = Number(existingPhone.name_id);
    }
    if (!partyId && order.customer_name.trim()) {
      const existingName = conn
        .prepare(
          'SELECT name_id FROM kb_names WHERE name_is_active = 1 AND LOWER(TRIM(full_name)) = LOWER(TRIM(?)) LIMIT 1'
        )
        .get(order.customer_name) as { name_id?: number } | undefined;
      if (existingName?.name_id) partyId = Number(existingName.name_id);
    }
    if (!partyId) {
      const created = partyRepo.createParty({
        full_name: order.customer_name || 'Online Store Customer',
        phone_number: order.customer_phone || '',
        address: order.customer_address || '',
        name_type: 1,
        gst_type: 'Unregistered',
      });
      partyId = created.name_id ?? null;
    }

    // Resolve line items cleanly against kb_items so stock & GST rates match live database
    const lineItems = order.items.map((it) => {
      let itemRow: any = null;
      if (it.item_id) {
        itemRow = conn
          .prepare(
            `SELECT i.item_id, i.item_name, i.base_unit_id, i.item_tax_id, i.item_tax_type,
                    i.item_hsn_sac_code, i.item_mrp, COALESCE(t.tax_rate, 0) AS tax_rate,
                    COALESCE(u.unit_short_name, 'PCS') AS unit_name
             FROM kb_items i
             LEFT JOIN kb_tax_code t ON i.item_tax_id = t.tax_code_id
             LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
             WHERE i.item_id = ? AND COALESCE(i.is_deleted, 0) = 0`
          )
          .get(it.item_id);
      }
      if (!itemRow && it.item_name) {
        itemRow = conn
          .prepare(
            `SELECT i.item_id, i.item_name, i.base_unit_id, i.item_tax_id, i.item_tax_type,
                    i.item_hsn_sac_code, i.item_mrp, COALESCE(t.tax_rate, 0) AS tax_rate,
                    COALESCE(u.unit_short_name, 'PCS') AS unit_name
             FROM kb_items i
             LEFT JOIN kb_tax_code t ON i.item_tax_id = t.tax_code_id
             LEFT JOIN kb_item_units u ON i.base_unit_id = u.unit_id
             WHERE LOWER(TRIM(i.item_name)) = LOWER(TRIM(?)) AND COALESCE(i.is_deleted, 0) = 0
             LIMIT 1`
          )
          .get(it.item_name);
      }

      const qty = Math.max(0.001, Number(it.qty) || 1);
      const price = Math.max(
        0,
        Number(it.rate) > 0 ? Number(it.rate) : Number(it.amount || 0) / qty
      );

      return {
        item_id: itemRow ? Number(itemRow.item_id) : null,
        item_name: itemRow ? String(itemRow.item_name) : String(it.item_name),
        quantity: qty,
        priceperunit: price,
        lineitem_unit_id: itemRow?.base_unit_id ? Number(itemRow.base_unit_id) : 1,
        unit_name: itemRow?.unit_name || it.unit_name || 'PCS',
        lineitem_tax_id: itemRow?.item_tax_id ? Number(itemRow.item_tax_id) : 1,
        tax_rate: itemRow ? Number(itemRow.tax_rate || 0) : Number(it.tax_rate || 0),
        lineitem_tax_type: (Number(itemRow?.item_tax_type) === 2 ? 2 : 1) as 1 | 2,
        hsn_sac_code: String(itemRow?.item_hsn_sac_code || ''),
        mrp: Number(itemRow?.item_mrp || 0),
      };
    });

    const payTypeId =
      options?.paymentTypeId ?? (order.payment_mode === 'UPI' ? 2 : 1);
    const markPaid = options?.markPaid ?? (order.payment_mode === 'UPI');
    const invoiceDate = options?.invoiceDate || new Date().toISOString().slice(0, 10);

    const additionalCharges =
      order.delivery_charge > 0
        ? [{ name: 'Delivery Charge', baseAmount: order.delivery_charge, taxRatePercent: 0 }]
        : [];

    const createdTxn = salesRepo.createSalesTransaction({
      txn_type: TXN_TYPE_SALE_INVOICE,
      txn_name_id: partyId,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      customer_address: order.customer_address,
      txn_date: invoiceDate,
      txn_payment_type_id: payTypeId,
      amount_received: markPaid ? order.total_amount : 0,
      auto_round_off: true,
      additional_charges: additionalCharges,
      txn_notes: `Converted from Online Store Order ${order.order_code}${order.customer_notes ? ` | ${order.customer_notes}` : ''}`,
      line_items: lineItems,
    });

    conn
      .prepare(
        `
        UPDATE online_store_orders SET
          status = 'CONVERTED',
          converted_txn_id = ?,
          converted_ref_number = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE order_id = ?
      `
      )
      .run(createdTxn.txn_id, createdTxn.txn_ref_number_char, orderId);

    this.addSyncLog({
      action: 'CONVERTED_TO_INVOICE',
      status: 'SUCCESS',
      itemsCount: lineItems.length,
      details: `Converted Order ${order.order_code} -> Sale Invoice ${createdTxn.txn_ref_number_char} (₹${createdTxn.txn_total_amount.toFixed(2)})`,
    });

    const updatedOrder = this.getOrderById(orderId)!;
    return {
      order: updatedOrder,
      txnId: createdTxn.txn_id,
      refNumber: createdTxn.txn_ref_number_char,
    };
  }

  public addSyncLog(input: {
    action: string;
    status?: 'SUCCESS' | 'FAILED';
    itemsCount?: number;
    driveFileId?: string;
    shareUrl?: string;
    details?: string;
  }): number {
    const conn = this.getConn();
    const res = conn
      .prepare(
        `
        INSERT INTO online_store_sync_logs (
          action, status, items_count, drive_file_id, share_url, details
        ) VALUES (?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        input.action,
        input.status || 'SUCCESS',
        Number(input.itemsCount || 0),
        input.driveFileId || '',
        input.shareUrl || '',
        input.details || ''
      );
    return Number(res.lastInsertRowid);
  }

  public listSyncLogs(limit = 120): OnlineStoreSyncLog[] {
    const conn = this.getConn();
    const rows = conn
      .prepare(
        'SELECT * FROM online_store_sync_logs ORDER BY datetime(created_at) DESC, sync_log_id DESC LIMIT ?'
      )
      .all(limit) as any[];

    return rows.map((r) => ({
      sync_log_id: Number(r.sync_log_id),
      action: String(r.action || ''),
      status: (r.status === 'FAILED' ? 'FAILED' : 'SUCCESS') as 'SUCCESS' | 'FAILED',
      items_count: Number(r.items_count || 0),
      drive_file_id: String(r.drive_file_id || ''),
      share_url: String(r.share_url || ''),
      details: String(r.details || ''),
      created_at: String(r.created_at || ''),
    }));
  }
}
