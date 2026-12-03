import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  History,
  Loader2,
  MessageSquare,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  X,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import {
  OnlineStoreConfig,
  OnlineStoreItemRow,
  OnlineStoreOrder,
  OnlineStoreOrderItem,
  OnlineStoreOrderStatus,
  OnlineStoreSyncLog,
} from '../../types/marketing';
import {
  MarketingPageHeader,
  useBusinessBranding,
  useMarketingToast,
  useWhatsAppLiveStatus,
} from './marketing-shared';

type StoreTab = 'catalog' | 'orders' | 'logs';

export const OnlineStoreView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<StoreTab>('catalog');
  const waState = useWhatsAppLiveStatus();
  const { toast, showToast } = useMarketingToast();
  const branding = useBusinessBranding();

  // Config & Share URLs
  const [config, setConfig] = useState<OnlineStoreConfig | null>(null);
  const [shareUrls, setShareUrls] = useState<{
    previewUrl: string;
    hostedUrl: string;
    compactLinkUrl: string;
    driveDirectUrl: string;
    qrDataUrl: string;
  }>({
    previewUrl: '',
    hostedUrl: '',
    compactLinkUrl: '',
    driveDirectUrl: '',
    qrDataUrl: '',
  });
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Catalog Items
  const [items, setItems] = useState<OnlineStoreItemRow[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [itemCategory, setItemCategory] = useState('ALL');
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);
  const [itemEdits, setItemEdits] = useState<
    Record<number, { priceOverride: string; badgeText: string }>
  >({});

  // Orders Inbox
  const [orders, setOrders] = useState<OnlineStoreOrder[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [orderSearch, setOrderSearch] = useState('');
  const [showImportTextModal, setShowImportTextModal] = useState(false);
  const [pasteOrderText, setPasteOrderText] = useState('');
  const [showManualOrderModal, setShowManualOrderModal] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualAddress, setManualAddress] = useState('');
  const [manualPayMode, setManualPayMode] = useState<'COD' | 'UPI' | 'PAY_LATER'>('COD');
  const [manualItems, setManualItems] = useState<OnlineStoreOrderItem[]>([
    { item_id: null, item_name: '', qty: 1, rate: 0, amount: 0 },
  ]);

  // Scoped Store Sync Logs
  const [syncLogs, setSyncLogs] = useState<OnlineStoreSyncLog[]>([]);

  const loadAllStoreData = useCallback(async () => {
    const [cfgRes, itemRows, urlRes, orderRows, logRows] = await Promise.all([
      window.api.getOnlineStoreConfig(),
      window.api.listOnlineStoreItems(),
      window.api.getOnlineStoreShareUrls(),
      window.api.listOnlineStoreOrders(),
      window.api.listOnlineStoreSyncLogs(150),
    ]);

    if (cfgRes?.success && cfgRes.config) setConfig(cfgRes.config);
    if (Array.isArray(itemRows)) setItems(itemRows);
    if (urlRes?.success) {
      setShareUrls({
        previewUrl: urlRes.previewUrl || '',
        hostedUrl: urlRes.hostedUrl || '',
        compactLinkUrl: urlRes.compactLinkUrl || '',
        driveDirectUrl: urlRes.driveDirectUrl || '',
        qrDataUrl: urlRes.qrDataUrl || '',
      });
    }
    if (Array.isArray(orderRows)) setOrders(orderRows);
    if (Array.isArray(logRows)) setSyncLogs(logRows);
  }, []);

  useEffect(() => {
    void loadAllStoreData();
    const unsub = window.api.onWhatsAppStoreOrderReceived((newOrder) => {
      setOrders((prev) => [newOrder, ...prev.filter((o) => o.order_id !== newOrder.order_id)]);
      showToast(
        'success',
        `New WhatsApp Store Order ${newOrder.order_code} from ${newOrder.customer_name} (₹${newOrder.total_amount.toFixed(2)})!`
      );
      void window.api.listOnlineStoreSyncLogs(150).then((rows) => {
        if (Array.isArray(rows)) setSyncLogs(rows);
      });
    });
    return () => unsub();
  }, [loadAllStoreData, showToast]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((it) => set.add(it.category_name || 'General'));
    return ['ALL', ...Array.from(set).sort()];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((it) => {
      if (itemCategory !== 'ALL' && it.category_name !== itemCategory) return false;
      if (!q) return true;
      return (
        it.item_name.toLowerCase().includes(q) ||
        it.item_code.toLowerCase().includes(q) ||
        it.category_name.toLowerCase().includes(q)
      );
    });
  }, [items, itemSearch, itemCategory]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.order_code.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.includes(q) ||
        o.customer_address.toLowerCase().includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const visibleCatalogCount = useMemo(
    () => items.filter((it) => it.is_visible).length,
    [items]
  );

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'NEW').length,
    [orders]
  );

  const handleSaveConfig = async () => {
    if (!config) return;
    setBusyAction('saveConfig');
    try {
      const res = await window.api.saveOnlineStoreConfig(config);
      if (res.success && res.config) {
        setConfig(res.config);
        const urlRes = await window.api.getOnlineStoreShareUrls();
        if (urlRes?.success) {
          setShareUrls({
            previewUrl: urlRes.previewUrl || '',
            hostedUrl: urlRes.hostedUrl || '',
            compactLinkUrl: urlRes.compactLinkUrl || '',
            driveDirectUrl: urlRes.driveDirectUrl || '',
            qrDataUrl: urlRes.qrDataUrl || '',
          });
        }
        showToast('success', 'Online Store branding & delivery rules saved.');
      } else {
        showToast('error', res.error || 'Could not save store configuration.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublishToDrive = async () => {
    setBusyAction('publish');
    try {
      const res = await window.api.publishOnlineStoreToDrive();
      if (res.success) {
        showToast(
          'success',
          `Published ${res.itemsCount ?? visibleCatalogCount} live items to Google Drive!`
        );
        await loadAllStoreData();
      } else {
        showToast('error', res.error || 'Publish to Google Drive failed.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenPreview = async () => {
    setBusyAction('preview');
    try {
      const res = await window.api.openOnlineStorePreview();
      if (!res.success) {
        showToast('error', res.error || 'Could not launch preview browser.');
      } else {
        showToast('info', `Opened live storefront preview at ${res.url}`);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyText = async (text: string, label: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    showToast('success', `${label} copied to clipboard!`);
  };

  const handleToggleItemVisibility = async (item: OnlineStoreItemRow) => {
    const res = await window.api.updateOnlineStoreItemConfig({
      itemId: item.item_id,
      isVisible: !item.is_visible,
    });
    if (res.success) {
      setItems((prev) =>
        prev.map((row) =>
          row.item_id === item.item_id ? { ...row, is_visible: !row.is_visible } : row
        )
      );
    }
  };

  const handleSaveItemRow = async (item: OnlineStoreItemRow) => {
    const draft = itemEdits[item.item_id];
    const overrideVal =
      draft && draft.priceOverride.trim() !== '' ? Number(draft.priceOverride) : null;
    const badgeVal = draft ? draft.badgeText : item.badge_text;
    const res = await window.api.updateOnlineStoreItemConfig({
      itemId: item.item_id,
      storePriceOverride: Number.isFinite(overrideVal) && Number(overrideVal) > 0 ? overrideVal : null,
      badgeText: badgeVal,
    });
    if (res.success && res.item) {
      setItems((prev) => prev.map((r) => (r.item_id === item.item_id ? res.item! : r)));
      showToast('success', `Saved storefront settings for ${item.item_name}`);
    }
  };

  const handleBulkVisibility = async (isVisible: boolean) => {
    if (selectedItemIds.length === 0) return;
    const res = await window.api.bulkOnlineStoreVisibility({
      itemIds: selectedItemIds,
      isVisible,
    });
    if (res.success) {
      setItems((prev) =>
        prev.map((row) =>
          selectedItemIds.includes(row.item_id) ? { ...row, is_visible: isVisible } : row
        )
      );
      showToast(
        'success',
        `${res.updated} catalog items marked ${isVisible ? 'visible' : 'hidden'} in Online Store.`
      );
    }
  };

  const handleImportOrderText = async () => {
    if (!pasteOrderText.trim()) return;
    setBusyAction('importOrder');
    try {
      const res = await window.api.importOnlineStoreOrderText({
        rawMessage: pasteOrderText,
      });
      if (res.success && res.order) {
        setShowImportTextModal(false);
        setPasteOrderText('');
        await loadAllStoreData();
        showToast('success', `Imported order ${res.order.order_code}!`);
      } else {
        showToast('error', res.error || 'Could not parse order message.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateManualOrder = async () => {
    const validItems = manualItems.filter((it) => it.item_name.trim() && Number(it.qty) > 0);
    if (!manualName.trim() || validItems.length === 0) {
      showToast('error', 'Enter customer name and at least one item.');
      return;
    }
    setBusyAction('manualOrder');
    try {
      const res = await window.api.createManualOnlineStoreOrder({
        customerName: manualName,
        customerPhone: manualPhone,
        customerAddress: manualAddress,
        paymentMode: manualPayMode,
        items: validItems.map((it) => ({
          ...it,
          amount: Math.round(Number(it.qty) * Number(it.rate) * 100) / 100,
        })),
      });
      if (res.success && res.order) {
        setShowManualOrderModal(false);
        setManualName('');
        setManualPhone('');
        setManualAddress('');
        setManualItems([{ item_id: null, item_name: '', qty: 1, rate: 0, amount: 0 }]);
        await loadAllStoreData();
        showToast('success', `Created order ${res.order.order_code}!`);
      } else {
        showToast('error', res.error || 'Failed to save manual order.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleOrderStatusChange = async (
    order: OnlineStoreOrder,
    status: OnlineStoreOrderStatus,
    sendConfirmation = false
  ) => {
    const res = await window.api.updateOnlineStoreOrderStatus({
      orderId: order.order_id,
      status,
    });
    if (res.success && res.order) {
      setOrders((prev) => prev.map((o) => (o.order_id === order.order_id ? res.order! : o)));
      showToast('success', `Order ${order.order_code} marked ${status}.`);

      if (sendConfirmation && order.customer_phone) {
        const msg = `Hello *${order.customer_name}*,\n\nYour Online Store Order *${order.order_code}* with *${config?.store_name || branding.businessName}* has been *${status}*!\nOrder Total: ₹${order.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}\n\nThank you for shopping with us!`;
        if (waState.status === 'CONNECTED') {
          await window.api.sendWhatsAppMessage({
            partyName: order.customer_name,
            phoneNumber: order.customer_phone,
            message: msg,
            messageType: 'STORE_CONFIRMATION',
            refNumber: order.order_code,
          });
        } else {
          await window.api.openWhatsAppFallback({
            partyName: order.customer_name,
            phoneNumber: order.customer_phone,
            message: msg,
            messageType: 'STORE_CONFIRMATION',
            refNumber: order.order_code,
          });
        }
      }
    }
  };

  const handleConvertToInvoice = async (order: OnlineStoreOrder, markPaid: boolean) => {
    setBusyAction(`convert-${order.order_id}`);
    try {
      const res = await window.api.convertOnlineStoreOrderToInvoice({
        orderId: order.order_id,
        markPaid,
        paymentTypeId: order.payment_mode === 'UPI' ? 2 : 1,
      });
      if (res.success && res.order) {
        setOrders((prev) =>
          prev.map((o) => (o.order_id === order.order_id ? res.order! : o))
        );
        showToast(
          'success',
          `Converted Order ${order.order_code} into GST Sale Invoice ${res.refNumber} (Stock & GL updated)!`
        );
        void window.api.listOnlineStoreSyncLogs(150).then((rows) => {
          if (Array.isArray(rows)) setSyncLogs(rows);
        });
      } else {
        showToast('error', res.error || 'Could not convert order.');
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="p-5 max-w-[1600px] mx-auto space-y-4">
      <MarketingPageHeader
        title="1-Click Online Store & WhatsApp Auto-Order Receiver"
        subtitle="Publish your live catalog to Google Drive (`store_catalog.json`) or instant compressed URL, receive WhatsApp carts automatically, and convert into GST invoices in 1 click."
        icon={<Store className="w-5 h-5" />}
        waState={waState}
        toast={toast}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          {
            id: 'catalog',
            label: 'Storefront & Catalog Control',
            badge: visibleCatalogCount,
            icon: <Globe className="w-3.5 h-3.5" />,
          },
          {
            id: 'orders',
            label: 'Customer Orders & Invoice Conversion',
            badge: newOrdersCount || orders.length,
            icon: <ShoppingBag className="w-3.5 h-3.5" />,
          },
          {
            id: 'logs',
            label: 'Store Sync & Order Logs',
            icon: <History className="w-3.5 h-3.5" />,
          },
        ]}
      />

      {/* =====================================================================
          TAB 4A: Storefront & Catalog Control
      ===================================================================== */}
      {activeTab === 'catalog' && config && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Store Branding & Rules */}
            <div className="lg:col-span-7 bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h2 className="text-sm font-extrabold text-foreground">
                    Store Profile, Payment Modes & Delivery Rules
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    Synced cleanly into your mobile storefront JSON whenever you publish.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.is_live}
                    onChange={(e) => setConfig({ ...config, is_live: e.target.checked })}
                    className="accent-emerald-600"
                  />
                  <span className={config.is_live ? 'text-emerald-600' : 'text-muted-foreground'}>
                    {config.is_live ? 'Store LIVE' : 'Store Paused'}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Store Display Name
                  </label>
                  <input
                    type="text"
                    value={config.store_name}
                    onChange={(e) => setConfig({ ...config, store_name: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-background border border-input rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Order Receiver WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={config.whatsapp_number}
                    onChange={(e) => setConfig({ ...config, whatsapp_number: e.target.value })}
                    placeholder="919876543210"
                    className="w-full px-3 py-1.5 text-xs bg-background border border-input rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Storefront Tagline
                  </label>
                  <input
                    type="text"
                    value={config.tagline}
                    onChange={(e) => setConfig({ ...config, tagline: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-background border border-input rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Checkout UPI VPA
                  </label>
                  <input
                    type="text"
                    value={config.upi_id}
                    onChange={(e) => setConfig({ ...config, upi_id: e.target.value })}
                    placeholder="merchant@ybl"
                    className="w-full px-3 py-1.5 text-xs bg-background border border-input rounded-lg font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Top Store Banner Announcement
                  </label>
                  <input
                    type="text"
                    value={config.banner_message}
                    onChange={(e) => setConfig({ ...config, banner_message: e.target.value })}
                    className="w-full px-3 py-1.5 text-xs bg-background border border-input rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Min Order (₹)
                    </label>
                    <input
                      type="number"
                      value={config.min_order_amount}
                      onChange={(e) =>
                        setConfig({ ...config, min_order_amount: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Delivery Fee (₹)
                    </label>
                    <input
                      type="number"
                      value={config.delivery_charge}
                      onChange={(e) =>
                        setConfig({ ...config, delivery_charge: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      Free Delivery ≥ ₹
                    </label>
                    <input
                      type="number"
                      value={config.free_delivery_above}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          free_delivery_above: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                    Hosted Static Store URL (Cloudflare Pages / GitHub Pages URL for `storefront-web/`)
                  </label>
                  <input
                    type="text"
                    value={config.custom_store_base_url}
                    onChange={(e) =>
                      setConfig({ ...config, custom_store_base_url: e.target.value })
                    }
                    placeholder="https://your-shop.pages.dev"
                    className="w-full px-3 py-1.5 text-xs bg-background border border-input rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.accept_cod}
                      onChange={(e) => setConfig({ ...config, accept_cod: e.target.checked })}
                    />
                    Cash on Delivery (COD)
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.accept_upi}
                      onChange={(e) => setConfig({ ...config, accept_upi: e.target.checked })}
                    />
                    UPI QR Checkout
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <span>Accent:</span>
                    <input
                      type="color"
                      value={config.theme_color || '#2563EB'}
                      onChange={(e) => setConfig({ ...config, theme_color: e.target.value })}
                      className="w-7 h-6 rounded border border-border cursor-pointer"
                    />
                  </label>
                </div>

                <Button
                  onClick={() => void handleSaveConfig()}
                  disabled={busyAction !== null}
                >
                  {busyAction === 'saveConfig' ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  ) : (
                    <Save className="w-4 h-4 mr-1.5" />
                  )}
                  Save Store Profile
                </Button>
              </div>
            </div>

            {/* Right: 1-Click Publish & Share Links / QR */}
            <div className="lg:col-span-5 bg-card border border-border rounded-xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  <h2 className="text-sm font-extrabold text-foreground">
                    Publish & Share Storefront
                  </h2>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-500">
                  {visibleCatalogCount} Items Live
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Button
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  onClick={() => void handlePublishToDrive()}
                  disabled={busyAction !== null}
                >
                  {busyAction === 'publish' ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  ) : (
                    <CloudUpload className="w-4 h-4 mr-1.5" />
                  )}
                  Publish to Google Drive
                </Button>

                <Button
                  variant="outline"
                  onClick={() => void handleOpenPreview()}
                  disabled={busyAction !== null}
                >
                  <ExternalLink className="w-4 h-4 mr-1.5" />
                  Preview Storefront Now
                </Button>
              </div>

              {shareUrls.qrDataUrl && (
                <div className="flex items-center gap-4 p-3 rounded-xl bg-background border border-input">
                  <img
                    src={shareUrls.qrDataUrl}
                    alt="Online Store QR"
                    className="w-28 h-28 rounded-lg bg-white p-1.5 border border-slate-200 shrink-0"
                  />
                  <div className="space-y-1.5 min-w-0 text-xs">
                    <div className="font-extrabold text-foreground flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-primary" /> Storefront QR Code
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Print on counter standees or turn on "Store QR" inside Poster Studio Pro.
                    </p>
                    <a
                      href={shareUrls.qrDataUrl}
                      download="online-store-qr.png"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline"
                    >
                      Download QR PNG
                    </a>
                  </div>
                </div>
              )}

              <div className="space-y-2 text-xs">
                {config.drive_file_id && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase text-emerald-600">
                        Google Drive File Published
                      </div>
                      <div className="font-mono text-[11px] truncate text-foreground">
                        ID: {config.drive_file_id} • {config.last_published_at || 'Just now'}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void handleCopyText(config.drive_file_id, 'Google Drive File ID')
                      }
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                )}

                {shareUrls.hostedUrl && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrls.hostedUrl}
                      className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-background border border-input rounded-lg"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCopyText(shareUrls.hostedUrl, 'Store Link')}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrls.compactLinkUrl || shareUrls.previewUrl}
                    className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-background border border-input rounded-lg"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void handleCopyText(
                        shareUrls.compactLinkUrl || shareUrls.previewUrl,
                        'Instant Compact Store Link'
                      )
                    }
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copy Instant Link
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Catalog Visibility & Pricing Table */}
          <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                  <Package className="w-4 h-4 text-primary" /> Storefront Catalog Manager (`kb_items`)
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Toggle visibility, set online special pricing, or add promotional item badges.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={itemCategory}
                  onChange={(e) => setItemCategory(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-background border border-input rounded-lg"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c === 'ALL' ? 'All Categories' : c}
                    </option>
                  ))}
                </select>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Search catalog item..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-background border border-input rounded-lg w-52"
                  />
                </div>
                {selectedItemIds.length > 0 && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleBulkVisibility(true)}
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" /> Show ({selectedItemIds.length})
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleBulkVisibility(false)}
                    >
                      <EyeOff className="w-3.5 h-3.5 mr-1" /> Hide ({selectedItemIds.length})
                    </Button>
                  </>
                )}
              </div>
            </div>

            <div className="overflow-x-auto max-h-[480px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 dark:bg-slate-800 border-b border-border text-[11px] uppercase text-muted-foreground sticky top-0 z-20">
                  <tr>
                    <th className="py-2.5 px-4 w-8">
                      <input
                        type="checkbox"
                        checked={
                          filteredItems.length > 0 &&
                          selectedItemIds.length === filteredItems.length
                        }
                        onChange={(e) =>
                          setSelectedItemIds(
                            e.target.checked ? filteredItems.map((it) => it.item_id) : []
                          )
                        }
                      />
                    </th>
                    <th className="py-2.5 px-3 font-bold">Visible</th>
                    <th className="py-2.5 px-3 font-bold">Item & Category</th>
                    <th className="py-2.5 px-3 font-bold text-right">Stock</th>
                    <th className="py-2.5 px-3 font-bold text-right">ERP Price</th>
                    <th className="py-2.5 px-3 font-bold">Online Price Override</th>
                    <th className="py-2.5 px-3 font-bold">Badge</th>
                    <th className="py-2.5 px-4 font-bold text-right">Save</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredItems.map((it) => {
                    const checked = selectedItemIds.includes(it.item_id);
                    const draft = itemEdits[it.item_id];
                    const priceVal =
                      draft?.priceOverride ??
                      (it.store_price_override != null ? String(it.store_price_override) : '');
                    const badgeVal = draft?.badgeText ?? it.badge_text;
                    return (
                      <tr key={it.item_id} className="hover:bg-muted/40">
                        <td className="py-2 px-4">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedItemIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== it.item_id)
                                  : [...prev, it.item_id]
                              )
                            }
                          />
                        </td>
                        <td className="py-2 px-3">
                          <button
                            type="button"
                            onClick={() => void handleToggleItemVisibility(it)}
                            className={`px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                              it.is_visible
                                ? 'bg-emerald-500/15 text-emerald-600'
                                : 'bg-slate-500/15 text-muted-foreground'
                            }`}
                          >
                            {it.is_visible ? (
                              <>
                                <Eye className="w-3 h-3" /> Visible
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" /> Hidden
                              </>
                            )}
                          </button>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-bold text-foreground">{it.item_name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {it.category_name} {it.item_code ? `• ${it.item_code}` : ''}
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          <span
                            className={
                              it.stock_qty > 0 ? 'text-emerald-600 font-bold' : 'text-rose-500'
                            }
                          >
                            {it.stock_qty} {it.unit_short_name}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-semibold">
                          ₹{it.sale_price.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            value={priceVal}
                            onChange={(e) =>
                              setItemEdits((m) => ({
                                ...m,
                                [it.item_id]: {
                                  priceOverride: e.target.value,
                                  badgeText: badgeVal,
                                },
                              }))
                            }
                            placeholder={String(it.sale_price)}
                            className="w-24 px-2 py-1 text-xs bg-background border border-input rounded"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={badgeVal}
                            onChange={(e) =>
                              setItemEdits((m) => ({
                                ...m,
                                [it.item_id]: {
                                  priceOverride: priceVal,
                                  badgeText: e.target.value,
                                },
                              }))
                            }
                            placeholder="e.g. HOT DEAL"
                            className="w-28 px-2 py-1 text-xs bg-background border border-input rounded"
                          />
                        </td>
                        <td className="py-2 px-4 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleSaveItemRow(it)}
                          >
                            Save
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4B: Customer Orders & 1-Click GST Invoice Conversion
      ===================================================================== */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['ALL', 'NEW', 'CONFIRMED', 'CONVERTED', 'DISPATCHED', 'CANCELLED'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      orderStatusFilter === st
                        ? 'bg-primary text-white'
                        : 'bg-background border border-input text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order #, customer, phone..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-background border border-input rounded-lg w-52"
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowImportTextModal(true)}
              >
                <MessageSquare className="w-3.5 h-3.5 mr-1.5" /> Paste WhatsApp Order
              </Button>
              <Button size="sm" onClick={() => setShowManualOrderModal(true)}>
                <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Manual Order
              </Button>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-12 text-center space-y-2">
              <ShoppingBag className="w-10 h-10 text-muted-foreground/50 mx-auto" />
              <div className="text-sm font-bold text-foreground">No Online Store Orders Yet</div>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                When customers place orders from your storefront on WhatsApp (`🛍️ NEW ONLINE
                ORDER`), they appear here automatically, or use Paste WhatsApp Order / Add Manual
                Order above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.order_id}
                  className="bg-card border border-border rounded-xl p-5 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold font-mono text-foreground">
                          {order.order_code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            order.status === 'CONVERTED'
                              ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                              : order.status === 'NEW'
                                ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                                : order.status === 'CANCELLED'
                                  ? 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                                  : 'bg-blue-500/15 text-blue-600 border-blue-500/30'
                          }`}
                        >
                          {order.status}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-background border border-input text-[10px] font-bold text-muted-foreground">
                          {order.source} • {order.payment_mode}
                        </span>
                        {order.converted_ref_number && (
                          <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-extrabold flex items-center gap-1">
                            <FileCheck2 className="w-3 h-3" /> Invoice {order.converted_ref_number}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold text-foreground">
                        {order.customer_name} •{' '}
                        <span className="font-mono text-slate-600 dark:text-slate-300">
                          {order.customer_phone || 'No phone'}
                        </span>
                      </div>
                      {order.customer_address && (
                        <div className="text-[11px] text-muted-foreground">
                          Delivery Address: {order.customer_address}
                        </div>
                      )}
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-extrabold text-primary">
                        ₹{order.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                      <div className="text-[10px] text-muted-foreground">{order.created_at}</div>
                    </div>
                  </div>

                  {/* Ordered Items */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="text-[10px] uppercase text-muted-foreground border-b border-border">
                          <th className="py-1.5">Item</th>
                          <th className="py-1.5 text-right">Qty</th>
                          <th className="py-1.5 text-right">Rate</th>
                          <th className="py-1.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {order.items.map((it, idx) => (
                          <tr key={idx}>
                            <td className="py-1.5 font-semibold text-foreground">
                              {it.item_name}
                              {it.item_id ? (
                                <span className="ml-1.5 text-[10px] text-emerald-600">
                                  (Catalog #{it.item_id})
                                </span>
                              ) : (
                                <span className="ml-1.5 text-[10px] text-amber-600">
                                  (Custom Item)
                                </span>
                              )}
                            </td>
                            <td className="py-1.5 text-right font-mono">{it.qty}</td>
                            <td className="py-1.5 text-right font-mono">
                              ₹{Number(it.rate || 0).toLocaleString('en-IN')}
                            </td>
                            <td className="py-1.5 text-right font-bold">
                              ₹{Number(it.amount || 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
                    {order.status === 'NEW' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleOrderStatusChange(order, 'CONFIRMED', true)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                        Confirm & Reply WhatsApp
                      </Button>
                    )}

                    {!order.converted_txn_id && order.status !== 'CANCELLED' && (
                      <Button
                        size="sm"
                        className="bg-primary text-white"
                        disabled={busyAction === `convert-${order.order_id}`}
                        onClick={() => void handleConvertToInvoice(order, order.payment_mode === 'UPI')}
                      >
                        {busyAction === `convert-${order.order_id}` ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                        ) : (
                          <Send className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Convert to GST Sale Invoice
                      </Button>
                    )}

                    {order.status !== 'DISPATCHED' && order.status !== 'CANCELLED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleOrderStatusChange(order, 'DISPATCHED', true)}
                      >
                        <Truck className="w-3.5 h-3.5 mr-1" /> Mark Dispatched
                      </Button>
                    )}

                    {order.status !== 'CANCELLED' && !order.converted_txn_id && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleOrderStatusChange(order, 'CANCELLED', false)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          TAB 4C: Store Sync & Order Logs
      ===================================================================== */}
      {activeTab === 'logs' && (
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-primary" />
              <div>
                <h2 className="text-sm font-extrabold text-foreground">
                  Online Store Publish, Sync & Conversion History (`online_store_sync_logs`)
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Tracks Google Drive catalog uploads, store profile updates, imported carts &
                  invoice conversions.
                </p>
              </div>
            </div>
            <Button size="sm" variant="outline" onClick={() => void loadAllStoreData()}>
              <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Refresh Logs
            </Button>
          </div>

          <div className="overflow-x-auto max-h-[540px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 border-b border-border text-[11px] uppercase text-muted-foreground sticky top-0 z-20">
                <tr>
                  <th className="py-3 px-4 font-bold">Time</th>
                  <th className="py-2.5 px-3 font-bold">Action</th>
                  <th className="py-2.5 px-3 font-bold">Items / Drive ID</th>
                  <th className="py-2.5 px-3 font-bold">Details</th>
                  <th className="py-2.5 px-4 font-bold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {syncLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-muted-foreground">
                      No store publish or order activity recorded yet.
                    </td>
                  </tr>
                ) : (
                  syncLogs.map((log) => (
                    <tr key={log.sync_log_id} className="hover:bg-muted/40">
                      <td className="py-2.5 px-4 whitespace-nowrap text-[11px] text-muted-foreground">
                        {log.created_at}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono font-bold text-primary">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {log.items_count > 0 ? `${log.items_count} items` : '—'}
                        {log.drive_file_id && (
                          <div className="text-[10px] font-mono text-muted-foreground">
                            {log.drive_file_id}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{log.details}</td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            log.status === 'SUCCESS'
                              ? 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
                              : 'bg-rose-500/15 text-rose-600 border-rose-500/30'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Paste WhatsApp Order */}
      {showImportTextModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-lg p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-foreground">
                Paste Incoming WhatsApp Order Message
              </h3>
              <button
                type="button"
                onClick={() => setShowImportTextModal(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Paste the formatted message sent from your storefront (`🛍️ NEW ONLINE ORDER ...`).
              Customer details & catalog line items will be extracted automatically.
            </p>
            <textarea
              rows={8}
              value={pasteOrderText}
              onChange={(e) => setPasteOrderText(e.target.value)}
              placeholder={`🛍️ NEW ONLINE ORDER\nOrder ID: WEB-20261203-1024\nCustomer: Rahul Sharma\nPhone: 9876543210\nAddress: MG Road, Bengaluru\nPayment: UPI\n1. Basmati Rice 5kg × 2 = ₹950\nGrand Total: ₹950`}
              className="w-full px-3 py-2 text-xs bg-background border border-input rounded-xl font-mono"
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowImportTextModal(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => void handleImportOrderText()}
                disabled={busyAction === 'importOrder'}
              >
                Parse & Import Order
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Manual Order */}
      {showManualOrderModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl w-full max-w-xl p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-foreground">
                Record Storefront / Phone Order
              </h3>
              <button
                type="button"
                onClick={() => setShowManualOrderModal(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="Customer Name *"
                className="px-3 py-1.5 bg-background border border-input rounded-lg"
              />
              <input
                type="text"
                value={manualPhone}
                onChange={(e) => setManualPhone(e.target.value)}
                placeholder="WhatsApp Phone"
                className="px-3 py-1.5 bg-background border border-input rounded-lg"
              />
              <input
                type="text"
                value={manualAddress}
                onChange={(e) => setManualAddress(e.target.value)}
                placeholder="Delivery Address"
                className="px-3 py-1.5 bg-background border border-input rounded-lg"
              />
              <select
                value={manualPayMode}
                onChange={(e) => setManualPayMode(e.target.value as 'COD' | 'UPI' | 'PAY_LATER')}
                className="px-3 py-1.5 bg-background border border-input rounded-lg"
              >
                <option value="COD">Cash on Delivery (COD)</option>
                <option value="UPI">UPI Payment</option>
                <option value="PAY_LATER">Pay Later / Credit</option>
              </select>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {manualItems.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                  <select
                    value={row.item_id ?? ''}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      const found = items.find((it) => it.item_id === id);
                      setManualItems((prev) =>
                        prev.map((m, i) =>
                          i === idx
                            ? {
                                ...m,
                                item_id: found ? found.item_id : null,
                                item_name: found ? found.item_name : m.item_name,
                                rate: found ? found.effective_price : m.rate,
                              }
                            : m
                        )
                      );
                    }}
                    className="col-span-6 px-2 py-1.5 bg-background border border-input rounded-lg"
                  >
                    <option value="">-- Select Catalog Item --</option>
                    {items.map((it) => (
                      <option key={it.item_id} value={it.item_id}>
                        {it.item_name} (₹{it.effective_price})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={row.qty}
                    onChange={(e) =>
                      setManualItems((prev) =>
                        prev.map((m, i) =>
                          i === idx ? { ...m, qty: Number(e.target.value) || 1 } : m
                        )
                      )
                    }
                    placeholder="Qty"
                    className="col-span-2 px-2 py-1.5 bg-background border border-input rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    value={row.rate}
                    onChange={(e) =>
                      setManualItems((prev) =>
                        prev.map((m, i) =>
                          i === idx ? { ...m, rate: Number(e.target.value) || 0 } : m
                        )
                      )
                    }
                    placeholder="Rate ₹"
                    className="col-span-3 px-2 py-1.5 bg-background border border-input rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setManualItems((prev) =>
                        prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                      )
                    }
                    className="col-span-1 text-rose-500 text-center"
                  >
                    ×
                  </button>
                </div>
              ))}
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setManualItems((prev) => [
                    ...prev,
                    { item_id: null, item_name: '', qty: 1, rate: 0, amount: 0 },
                  ])
                }
              >
                + Add Line
              </Button>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowManualOrderModal(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => void handleCreateManualOrder()}
                disabled={busyAction === 'manualOrder'}
              >
                Save Store Order
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
