import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  MessageSquare,
  Palette,
  Pause,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
  AlertCircle,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Button } from '../../components/ui/button';
import { useCompanyStore } from '../../store/company.store';
import { usePartyStore } from '../../store/party.store';
import { useItemStore } from '../../store/item.store';
import { useBankingStore } from '../../store/banking.store';
import { usePrintStore } from '../../store/print.store';
import { resolveEffectiveUpi } from '../../utils/print-calculations';
import {
  InvoiceDispatchRow,
  MarketingCampaignLogRecord,
  MarketingCampaignRecord,
  MarketingSavedDesign,
  OfferFormulaType,
  PaymentReceiptDispatchRow,
  PosterAspectRatio,
  PosterBadgeShape,
  PosterCategory,
  PosterDesignState,
  PosterFeaturedItem,
  PosterFontStyle,
  PosterPreset,
  WhatsAppBulkProgressEvent,
  WhatsAppSessionState,
} from '../../types/marketing';
import {
  buildOfferFormulaSummary,
  DESIGNER_PALETTES,
  POSTER_CATEGORIES,
  POSTER_PRESETS,
  renderTemplateVariables,
} from './poster-presets';
import {
  PosterStudioCanvas,
  renderPosterToPngBase64,
} from './PosterStudioCanvas';
import {
  buildInvoiceAttachmentHtml,
  buildPaymentReceiptAttachmentHtml,
} from './whatsapp-doc-pdf';

type MarketingTab = 'connect' | 'studio' | 'broadcaster' | 'billing-desk' | 'history';
type DeskSubMode = 'invoices' | 'reminders' | 'payments';
type RecipientFilterMode = 'all' | 'customers' | 'suppliers' | 'with_phone' | 'receivables';

const FORMULA_OPTIONS: { value: OfferFormulaType; label: string }[] = [
  { value: 'NONE', label: 'Standard Announcement (No Formula)' },
  { value: 'B1G1', label: 'Buy 1 Get 1 Free (B1G1)' },
  { value: 'B2G1', label: 'Buy 2 Get 1 Free (B2G1)' },
  { value: 'BUY_A_GET_B', label: 'Buy Item A & Get Item B FREE' },
  { value: 'FLAT_OFF', label: 'Flat ₹ OFF Selected Items' },
  { value: 'PERCENT_OFF', label: 'Up to % OFF (MRP vs Offer Price)' },
  { value: 'COMBO_DEAL', label: 'Multi-Item Combo Deal' },
  { value: 'CASHBACK_SLAB', label: 'Spend ₹X & Get ₹Y Cashback' },
  { value: 'FREE_DELIVERY', label: 'Free Home Delivery Above ₹X' },
  { value: 'WHOLESALE_PACK', label: 'Wholesale Bulk Carton Offer' },
];

export const MarketingView: React.FC = () => {
  const { activeCompany, fetchCompanies } = useCompanyStore();
  const [companyProfile, setCompanyProfile] = useState<any>(null);
  const { parties, loadParties } = usePartyStore();
  const { items: catalogItems, loadItems } = useItemStore();
  const { accounts: bankAccounts, loadAccounts } = useBankingStore();
  const { config: printConfig, loadConfig: loadPrintConfig } = usePrintStore();

  const [activeTab, setActiveTab] = useState<MarketingTab>(() => {
    const pending = (window as any).__bgsPendingMarketingTab as MarketingTab | undefined;
    if (pending) {
      delete (window as any).__bgsPendingMarketingTab;
      return pending;
    }
    return 'studio';
  });
  const [toast, setToast] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  const showToast = useCallback((kind: 'success' | 'error' | 'info', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  // WhatsApp Multi-Device State
  const [waState, setWaState] = useState<WhatsAppSessionState>({
    status: 'DISCONNECTED',
    phoneNumber: '',
    pushName: '',
    qrDataUrl: null,
    lastError: null,
    browserDetected: null,
    connectedAt: null,
  });
  const [waActionBusy, setWaActionBusy] = useState(false);

  // Saved Studio Designs, Campaigns & Logs, Direct Desk Live Data
  const [savedDesigns, setSavedDesigns] = useState<MarketingSavedDesign[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaignRecord[]>([]);
  const [logs, setLogs] = useState<MarketingCampaignLogRecord[]>([]);
  const [dispatchInvoices, setDispatchInvoices] = useState<InvoiceDispatchRow[]>([]);
  const [dispatchPayments, setDispatchPayments] = useState<PaymentReceiptDispatchRow[]>([]);

  const effectiveUpi = useMemo(
    () => resolveEffectiveUpi(printConfig, activeCompany, bankAccounts),
    [printConfig, activeCompany, bankAccounts]
  );

  // Poster Studio State
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<PosterCategory>('All');
  const [presetSearch, setPresetSearch] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [designNameToSave, setDesignNameToSave] = useState('');
  const [posterDesign, setPosterDesign] = useState<PosterDesignState>(() => {
    const first = POSTER_PRESETS[0];
    return {
      presetId: first.id,
      category: first.category,
      aspectRatio: '1080x1080',
      paletteId: first.paletteId,
      fontStyle: first.fontStyle,
      badgeShape: first.badgeShape,
      badgeText: first.badgeText,
      headline: first.headline,
      subHeadline: first.subHeadline,
      offerBannerText: '',
      formulaType: first.formulaType,
      couponCode: first.couponCode || '',
      validityText: 'Limited Time Offer',
      ctaText: first.ctaText,
      customBgDataUrl: null,
      featuredItems: [],
      giftItem: null,
      minSpendAmount: first.minSpendAmount ?? 1999,
      cashbackAmount: first.cashbackAmount ?? 250,
      flatDiscountAmount: first.flatDiscountAmount ?? 100,
      percentOff: first.percentOff ?? 20,
      showLogo: true,
      showBusinessName: true,
      showPhone: true,
      showAddress: true,
      showGstin: false,
      showUpiQr: true,
      businessNameOverride: '',
      phoneOverride: '',
      addressOverride: '',
      gstinOverride: '',
      upiIdOverride: '',
      logoDataUrl: null,
    };
  });

  // Quick Single-Send Modal State
  const [singleSendOpen, setSingleSendOpen] = useState(false);
  const [singleSendPartyId, setSingleSendPartyId] = useState<number | ''>('');
  const [singleSendCustomPhone, setSingleSendCustomPhone] = useState('');
  const [singleSendCustomName, setSingleSendCustomName] = useState('');
  const [singleSendMessage, setSingleSendMessage] = useState('');
  const [singleSendBusy, setSingleSendBusy] = useState(false);

  // Broadcaster Tab State
  const [recipientFilter, setRecipientFilter] = useState<RecipientFilterMode>('with_phone');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [selectedPartyIds, setSelectedPartyIds] = useState<number[]>([]);
  const [campaignTitle, setCampaignTitle] = useState('Festive Promotional Broadcast');
  const [broadcastTemplate, setBroadcastTemplate] = useState(
    'Hello {{party_name}},\n\n*{{offer_headline}}*\nCheck out the attached offer flyer from *{{company_name}}*! Reply with your order or call {{phone}}.'
  );
  const [attachedPosterBase64, setAttachedPosterBase64] = useState<string | null>(null);
  const [attachedPosterName, setAttachedPosterName] = useState<string>('offer-poster.png');
  const [attachPosterEnabled, setAttachPosterEnabled] = useState(true);
  const [bulkProgress, setBulkProgress] = useState<WhatsAppBulkProgressEvent | null>(null);
  const [bulkRecipientStatuses, setBulkRecipientStatuses] = useState<
    Record<number, { status: 'SENT' | 'FAILED' | 'SKIPPED'; errorMessage?: string }>
  >({});
  const [bulkLiveFeed, setBulkLiveFeed] = useState<
    Array<{
      key: string;
      partyName: string;
      phoneNumber: string;
      status: 'SENT' | 'FAILED' | 'SKIPPED';
      errorMessage?: string;
    }>
  >([]);

  // Direct Billing & Payment Desk State
  const [deskMode, setDeskMode] = useState<DeskSubMode>('invoices');
  const [deskSearch, setDeskSearch] = useState('');
  const [sendingRowKey, setSendingRowKey] = useState<string | null>(null);
  const [selectedDebtorIds, setSelectedDebtorIds] = useState<number[]>([]);

  // History Filters
  const [historyTypeFilter, setHistoryTypeFilter] = useState<string>('ALL');
  const [historyStatusFilter, setHistoryStatusFilter] = useState<string>('ALL');
  const [historySearch, setHistorySearch] = useState('');

  // Load initial SQLite data + subscribe to WhatsApp IPC push events
  const refreshAllMarketingData = useCallback(async () => {
    try {
      const [status, designs, cmpList, logList, invList, payList] = await Promise.all([
        window.api.getWhatsAppStatus?.(),
        window.api.listMarketingSavedDesigns?.(),
        window.api.listMarketingCampaigns?.(50),
        window.api.listMarketingLogs?.({ limit: 300 }),
        window.api.listMarketingDispatchInvoices?.({ limit: 150 }),
        window.api.listMarketingDispatchPayments?.({ limit: 150 }),
      ]);
      if (status) setWaState(status);
      if (Array.isArray(designs)) setSavedDesigns(designs);
      if (Array.isArray(cmpList)) setCampaigns(cmpList);
      if (Array.isArray(logList)) setLogs(logList);
      if (Array.isArray(invList)) setDispatchInvoices(invList);
      if (Array.isArray(payList)) setDispatchPayments(payList);
    } catch (err) {
      console.error('[MarketingView] Failed loading marketing data:', err);
    }
  }, []);

  useEffect(() => {
    void fetchCompanies();
    void window.api.getCompanyProfile?.().then((prof) => {
      if (prof) setCompanyProfile(prof);
    });
    loadParties();
    loadItems();
    loadAccounts();
    loadPrintConfig();
    void refreshAllMarketingData();

    const unsubStatus = window.api.onWhatsAppStatusChanged?.((next) => {
      setWaState(next);
    });
    const onOpenMarketingTab = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: MarketingTab }>).detail;
      if (detail?.tab) {
        delete (window as any).__bgsPendingMarketingTab;
        setActiveTab(detail.tab);
      }
    };
    window.addEventListener('bgs:open-marketing-tab', onOpenMarketingTab);
    const unsubBulk = window.api.onWhatsAppBulkProgress?.((prog) => {
      setBulkProgress(prog);
      const lastLog = prog.lastLog;
      if (lastLog) {
        if (lastLog.partyId != null && Number(lastLog.partyId) > 0) {
          const pid = Number(lastLog.partyId);
          setBulkRecipientStatuses((prev) => ({
            ...prev,
            [pid]: {
              status: lastLog.status,
              errorMessage: lastLog.errorMessage,
            },
          }));
        }
        setBulkLiveFeed((prev) =>
          [
            {
              key: `${prog.jobId}-${lastLog.partyId ?? lastLog.phoneNumber}-${Date.now()}`,
              partyName: lastLog.partyName,
              phoneNumber: lastLog.phoneNumber,
              status: lastLog.status,
              errorMessage: lastLog.errorMessage,
            },
            ...prev,
          ].slice(0, 30)
        );
      }
      if (prog.status === 'COMPLETED' || prog.status === 'CANCELLED' || prog.status === 'ERROR') {
        void refreshAllMarketingData();
      }
    });

    return () => {
      unsubStatus?.();
      unsubBulk?.();
      window.removeEventListener('bgs:open-marketing-tab', onOpenMarketingTab);
    };
  }, [
    fetchCompanies,
    loadParties,
    loadItems,
    loadAccounts,
    loadPrintConfig,
    refreshAllMarketingData,
  ]);

  // Sync company profile + print logo + UPI into footer overrides once loaded
  useEffect(() => {
    const firmAddress = [companyProfile?.firm_address, activeCompany?.state, companyProfile?.firm_pincode]
      .filter(Boolean)
      .join(', ');
    setPosterDesign((prev) => ({
      ...prev,
      businessNameOverride: prev.businessNameOverride || activeCompany?.name || companyProfile?.firm_name || '',
      phoneOverride: prev.phoneOverride || companyProfile?.firm_phone || activeCompany?.phone || '',
      addressOverride: prev.addressOverride || firmAddress,
      gstinOverride: prev.gstinOverride || companyProfile?.firm_gstin_number || activeCompany?.gstin || '',
      upiIdOverride: prev.upiIdOverride || effectiveUpi.upiId || '',
      logoDataUrl: prev.logoDataUrl || printConfig.logoDataUrl || null,
    }));
  }, [activeCompany, companyProfile, effectiveUpi.upiId, printConfig.logoDataUrl]);

  const applyPreset = (preset: PosterPreset) => {
    setPosterDesign((prev) => ({
      ...prev,
      presetId: preset.id,
      category: preset.category,
      paletteId: preset.paletteId,
      fontStyle: preset.fontStyle,
      badgeShape: preset.badgeShape,
      badgeText: preset.badgeText,
      headline: preset.headline,
      subHeadline: preset.subHeadline,
      offerBannerText: '',
      formulaType: preset.formulaType,
      couponCode: preset.couponCode || '',
      ctaText: preset.ctaText,
      minSpendAmount: preset.minSpendAmount ?? prev.minSpendAmount,
      cashbackAmount: preset.cashbackAmount ?? prev.cashbackAmount,
      flatDiscountAmount: preset.flatDiscountAmount ?? prev.flatDiscountAmount,
      percentOff: preset.percentOff ?? prev.percentOff,
    }));
  };

  const toggleFeaturedCatalogItem = (item: any) => {
    const mapped: PosterFeaturedItem = {
      item_id: Number(item.item_id),
      item_name: String(item.item_name || ''),
      mrp: Number(item.item_mrp || 0),
      sale_price: Number(item.item_sale_unit_price || 0),
      unit_short_name: String(item.base_unit_short_name || item.base_unit_name || 'PCS'),
    };
    setPosterDesign((prev) => {
      const exists = prev.featuredItems.some((f) => f.item_id === mapped.item_id);
      if (exists) {
        return {
          ...prev,
          featuredItems: prev.featuredItems.filter((f) => f.item_id !== mapped.item_id),
        };
      }
      if (prev.featuredItems.length >= 4) {
        showToast('info', 'Maximum 4 featured items fit cleanly per poster.');
        return prev;
      }
      return {
        ...prev,
        featuredItems: [...prev.featuredItems, mapped],
      };
    });
  };

  const filteredPresets = useMemo(() => {
    const q = presetSearch.trim().toLowerCase();
    return POSTER_PRESETS.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.headline.toLowerCase().includes(q) ||
        p.badgeText.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, presetSearch]);

  const filteredCatalogItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return catalogItems
      .filter((it) => !q || it.item_name.toLowerCase().includes(q) || (it.item_code || '').toLowerCase().includes(q))
      .slice(0, 40);
  }, [catalogItems, itemSearch]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: POSTER_PRESETS.length };
    for (const p of POSTER_PRESETS) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, []);

  // Studio Actions
  const handleDownloadPosterPng = async () => {
    const dataUrl = await renderPosterToPngBase64(posterDesign);
    const link = document.createElement('a');
    link.download = `${posterDesign.category.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${Date.now()}.png`;
    link.href = dataUrl;
    link.click();
    showToast('success', 'High-resolution PNG poster downloaded.');
  };

  const handleCopyPosterImage = async () => {
    try {
      const dataUrl = await renderPosterToPngBase64(posterDesign);
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('success', 'Poster PNG copied to clipboard.');
    } catch {
      showToast('error', 'Clipboard image write not permitted; use Download PNG instead.');
    }
  };

  const handleSaveStudioDesign = async () => {
    const name =
      designNameToSave.trim() || posterDesign.headline.slice(0, 40) || 'Saved Offer Design';
    const thumb = await renderPosterToPngBase64(posterDesign);
    const res = await window.api.saveMarketingDesign({
      name,
      category: posterDesign.category,
      designJson: JSON.stringify(posterDesign),
      thumbnailDataUrl: thumb,
    });
    if (res.success) {
      setDesignNameToSave('');
      void refreshAllMarketingData();
      showToast('success', `Saved "${name}" to your design library.`);
    } else {
      showToast('error', res.error || 'Failed to save design.');
    }
  };

  const handleLoadSavedDesign = (saved: MarketingSavedDesign) => {
    try {
      const parsed = JSON.parse(saved.design_json);
      setPosterDesign((prev) => ({ ...prev, ...parsed }));
      showToast('info', `Loaded "${saved.name}" onto studio canvas.`);
    } catch {
      showToast('error', 'Could not parse saved design JSON.');
    }
  };

  const handleSendPosterToBroadcaster = async () => {
    const dataUrl = await renderPosterToPngBase64(posterDesign);
    setAttachedPosterBase64(dataUrl);
    setAttachedPosterName(
      `${posterDesign.category.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-offer.png`
    );
    setAttachPosterEnabled(true);
    setCampaignTitle(posterDesign.headline.slice(0, 60) || 'Offer Broadcast');
    const summaryLine = buildOfferFormulaSummary(posterDesign) || posterDesign.headline;
    setBroadcastTemplate(
      `Hello {{party_name}},\n\n*${summaryLine}*\n${posterDesign.subHeadline}${
        posterDesign.couponCode ? `\n\nUse Coupon Code: *${posterDesign.couponCode}*` : ''
      }\n\n*${posterDesign.businessNameOverride || activeCompany?.name || ''}*\n📞 ${
        posterDesign.phoneOverride || companyProfile?.firm_phone || ''
      }`
    );
    setActiveTab('broadcaster');
    showToast('info', 'Poster attached cleanly to Bulk Broadcaster.');
  };

  const handleOpenQuickSingleSend = async () => {
    const dataUrl = await renderPosterToPngBase64(posterDesign);
    setAttachedPosterBase64(dataUrl);
    const summaryLine = buildOfferFormulaSummary(posterDesign) || posterDesign.headline;
    setSingleSendMessage(
      `*${summaryLine}*\n${posterDesign.subHeadline}${
        posterDesign.couponCode ? `\nCoupon Code: *${posterDesign.couponCode}*` : ''
      }\n\nRegards,\n*${posterDesign.businessNameOverride || activeCompany?.name || ''}*\n📞 ${
        posterDesign.phoneOverride || ''
      }`
    );
    setSingleSendOpen(true);
  };

  const handleSendSingleQuick = async (useFallback: boolean) => {
    const pickedParty = parties.find((p) => p.name_id === Number(singleSendPartyId));
    const targetName = pickedParty?.full_name || singleSendCustomName.trim() || 'Customer';
    const targetPhone = pickedParty?.phone_number || singleSendCustomPhone.trim();

    if (!targetPhone) {
      showToast('error', 'Enter a valid WhatsApp phone number or pick a party.');
      return;
    }

    setSingleSendBusy(true);
    try {
      const rendered = renderTemplateVariables(singleSendMessage, {
        partyName: targetName,
        companyName: posterDesign.businessNameOverride || activeCompany?.name || '',
        balanceDue: pickedParty?.amount || 0,
        phone: posterDesign.phoneOverride || '',
        offerHeadline: posterDesign.headline,
        couponCode: posterDesign.couponCode,
      });

      if (useFallback || waState.status !== 'CONNECTED') {
        const res = await window.api.openWhatsAppFallback({
          partyId: pickedParty?.name_id ?? null,
          partyName: targetName,
          phoneNumber: targetPhone,
          message: rendered,
          messageType: 'PROMO_POSTER',
        });
        if (res.success) {
          showToast('success', `Opened WhatsApp chat for ${targetName}.`);
          setSingleSendOpen(false);
          void refreshAllMarketingData();
        } else {
          showToast('error', res.error || 'Invalid phone number.');
        }
        return;
      }

      const posterDataUrl = attachedPosterBase64 || (await renderPosterToPngBase64(posterDesign));
      const res = await window.api.sendWhatsAppMessage({
        partyId: pickedParty?.name_id ?? null,
        partyName: targetName,
        phoneNumber: targetPhone,
        message: rendered,
        messageType: 'PROMO_POSTER',
        media: {
          base64Data: posterDataUrl,
          mimeType: 'image/png',
          filename: attachedPosterName || 'poster.png',
        },
      });
      if (res.success) {
        showToast('success', `Poster & message sent to ${targetName} via WhatsApp!`);
        setSingleSendOpen(false);
        void refreshAllMarketingData();
      } else {
        showToast('error', res.error || 'WhatsApp send failed.');
      }
    } finally {
      setSingleSendBusy(false);
    }
  };

  // WhatsApp Connect Handlers
  const handleInitWhatsApp = async () => {
    setWaActionBusy(true);
    try {
      const res = await window.api.initWhatsAppSession();
      if (res.state) setWaState(res.state);
      if (!res.success && res.error) showToast('error', res.error);
    } finally {
      setWaActionBusy(false);
    }
  };

  const handleLogoutWhatsApp = async () => {
    setWaActionBusy(true);
    try {
      const res = await window.api.logoutWhatsApp();
      if (res.state) setWaState(res.state);
      showToast('info', 'WhatsApp device disconnected cleanly.');
    } finally {
      setWaActionBusy(false);
    }
  };

  // Broadcaster Recipients Filtering
  const filteredRecipients = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    return parties.filter((p) => {
      if (recipientFilter === 'customers' && ![1, 3].includes(p.name_type ?? 1)) return false;
      if (recipientFilter === 'suppliers' && ![2, 3].includes(p.name_type ?? 1)) return false;
      if (recipientFilter === 'with_phone' && !(p.phone_number || '').trim()) return false;
      if (recipientFilter === 'receivables' && Number(p.amount || 0) <= 0.01) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        (p.phone_number || '').toLowerCase().includes(q) ||
        (p.address || '').toLowerCase().includes(q)
      );
    });
  }, [parties, recipientFilter, recipientSearch]);

  const handleToggleRecipient = (partyId: number) => {
    setSelectedPartyIds((prev) =>
      prev.includes(partyId) ? prev.filter((id) => id !== partyId) : [...prev, partyId]
    );
  };

  const handleSelectAllFiltered = () => {
    const ids = filteredRecipients.map((p) => Number(p.name_id)).filter((id) => id > 0);
    setSelectedPartyIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const handleStartBulkCampaign = async () => {
    if (selectedPartyIds.length === 0) {
      showToast('error', 'Select at least one party recipient first.');
      return;
    }
    const selected = parties.filter((p) => p.name_id && selectedPartyIds.includes(p.name_id));
    const recipientsPayload = selected.map((p) => ({
      partyId: p.name_id ?? null,
      partyName: p.full_name,
      phoneNumber: p.phone_number || '',
      balance: Number(p.amount || 0),
      renderedMessage: renderTemplateVariables(broadcastTemplate, {
        partyName: p.full_name,
        companyName: posterDesign.businessNameOverride || activeCompany?.name || '',
        balanceDue: Number(p.amount || 0),
        phone: posterDesign.phoneOverride || companyProfile?.firm_phone || '',
        offerHeadline: buildOfferFormulaSummary(posterDesign) || posterDesign.headline,
        couponCode: posterDesign.couponCode,
      }),
    }));

    const inferImageMimeType = (dataUrl: string): string => {
      const match = /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(dataUrl);
      return match ? match[1] : 'image/png';
    };

    const mediaPayload =
      attachPosterEnabled && attachedPosterBase64
        ? {
            base64Data: attachedPosterBase64,
            mimeType: inferImageMimeType(attachedPosterBase64),
            filename: attachedPosterName || 'campaign-poster.png',
          }
        : null;

    setBulkRecipientStatuses({});
    setBulkLiveFeed([]);

    const res = await window.api.sendWhatsAppBulk({
      campaignTitle: campaignTitle.trim() || 'WhatsApp Bulk Broadcast',
      category: 'PROMO_POSTER',
      messageTemplate: broadcastTemplate,
      posterConfigJson: JSON.stringify(posterDesign),
      recipients: recipientsPayload,
      media: mediaPayload,
      minDelayMs: 3000,
      maxDelayMs: 7000,
    });

    if (res.success) {
      showToast('success', `Bulk campaign started for ${recipientsPayload.length} recipients.`);
    } else {
      showToast('error', res.error || 'Could not start bulk campaign.');
    }
  };

  // Direct Billing & Payment Desk Handlers
  const filteredDeskInvoices = useMemo(() => {
    const q = deskSearch.trim().toLowerCase();
    return dispatchInvoices.filter(
      (r) =>
        !q ||
        r.txn_ref_number_char.toLowerCase().includes(q) ||
        r.party_name.toLowerCase().includes(q) ||
        r.party_phone.toLowerCase().includes(q)
    );
  }, [dispatchInvoices, deskSearch]);

  const receivableDebtors = useMemo(() => {
    const q = deskSearch.trim().toLowerCase();
    return parties
      .filter((p) => Number(p.amount || 0) > 0.01)
      .filter(
        (p) =>
          !q ||
          p.full_name.toLowerCase().includes(q) ||
          (p.phone_number || '').toLowerCase().includes(q)
      )
      .sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0));
  }, [parties, deskSearch]);

  const filteredDeskPayments = useMemo(() => {
    const q = deskSearch.trim().toLowerCase();
    return dispatchPayments.filter(
      (r) =>
        !q ||
        r.txn_ref_number_char.toLowerCase().includes(q) ||
        r.party_name.toLowerCase().includes(q) ||
        r.party_phone.toLowerCase().includes(q)
    );
  }, [dispatchPayments, deskSearch]);

  const handleSendInvoiceWhatsApp = async (inv: InvoiceDispatchRow, useFallback: boolean) => {
    if (!inv.party_phone) {
      showToast('error', `Party "${inv.party_name}" has no phone number recorded.`);
      return;
    }
    const key = `inv-${inv.txn_id}`;
    setSendingRowKey(key);
    try {
      const compName = activeCompany?.name || companyProfile?.firm_name || 'Our Business';
      const summaryMsg =
        `Dear ${inv.party_name},\n\n` +
        `Please find attached your Tax Invoice *${inv.txn_ref_number_char}* dated ${String(
          inv.txn_date
        ).slice(0, 10)}.\n` +
        `• Invoice Total: *₹${inv.txn_total_amount.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
        })}*\n` +
        `• Balance Due: *₹${inv.txn_balance_amount.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
        })}*` +
        `${effectiveUpi.upiId ? `\n• Pay via UPI: ${effectiveUpi.upiId}` : ''}\n\n` +
        `Thank you for your business!\n*${compName}*`;

      if (useFallback || waState.status !== 'CONNECTED') {
        const res = await window.api.openWhatsAppFallback({
          partyId: inv.party_id,
          partyName: inv.party_name,
          phoneNumber: inv.party_phone,
          message: summaryMsg,
          messageType: 'INVOICE_PDF',
          refNumber: inv.txn_ref_number_char,
        });
        if (res.success) showToast('success', `Opened WhatsApp chat for ${inv.txn_ref_number_char}.`);
        else showToast('error', res.error || 'Failed opening WhatsApp.');
        void refreshAllMarketingData();
        return;
      }

      const fullTxn = await window.api.getSalesTransaction(inv.txn_id);
      const html = await buildInvoiceAttachmentHtml({
        transaction: fullTxn || inv,
        companyName: compName,
        companyPhone: companyProfile?.firm_phone || activeCompany?.phone,
        companyGstin: companyProfile?.firm_gstin_number || activeCompany?.gstin,
        companyAddress: companyProfile?.firm_address,
        companyState: companyProfile?.firm_state || activeCompany?.state,
        upiId: effectiveUpi.upiId,
        logoDataUrl: printConfig.logoDataUrl,
      });

      const res = await window.api.sendWhatsAppInvoicePdf({
        htmlContent: html,
        fileName: inv.txn_ref_number_char || `Invoice-${inv.txn_id}`,
        paperSize: 'A4',
        isThermal: false,
        partyId: inv.party_id,
        partyName: inv.party_name,
        phoneNumber: inv.party_phone,
        message: summaryMsg,
        refNumber: inv.txn_ref_number_char,
        messageType: 'INVOICE_PDF',
      });

      if (res.success) {
        showToast('success', `Invoice PDF ${inv.txn_ref_number_char} sent to ${inv.party_name}!`);
      } else {
        showToast('error', res.error || 'Failed to dispatch Invoice PDF.');
      }
      void refreshAllMarketingData();
    } finally {
      setSendingRowKey(null);
    }
  };

  const handleSendBalanceReminder = async (party: any, useFallback: boolean) => {
    if (!party.phone_number) {
      showToast('error', `${party.full_name} does not have a phone number.`);
      return;
    }
    const key = `rem-${party.name_id}`;
    setSendingRowKey(key);
    try {
      const compName = activeCompany?.name || companyProfile?.firm_name || 'Our Business';
      const dueStr = Number(party.amount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
      });
      const upiLine = effectiveUpi.upiId
        ? `\n\nPay quickly via UPI ID: *${effectiveUpi.upiId}*`
        : '';
      const msg =
        `Gentle Payment Reminder — *${compName}*\n\n` +
        `Dear ${party.full_name},\n` +
        `Your current outstanding receivable balance is *₹${dueStr}*.\n` +
        `Kindly arrange payment at your earliest convenience and share confirmation here.${upiLine}\n\n` +
        `Thank you for your continued support!`;

      if (useFallback || waState.status !== 'CONNECTED') {
        const res = await window.api.openWhatsAppFallback({
          partyId: party.name_id,
          partyName: party.full_name,
          phoneNumber: party.phone_number,
          message: msg,
          messageType: 'PAYMENT_REMINDER',
        });
        if (res.success) showToast('success', `Opened WhatsApp reminder for ${party.full_name}.`);
        else showToast('error', res.error || 'Invalid phone number.');
        void refreshAllMarketingData();
        return;
      }

      let mediaPayload = null;
      if (effectiveUpi.upiId) {
        const upiUri = `upi://pay?pa=${encodeURIComponent(effectiveUpi.upiId)}&pn=${encodeURIComponent(
          compName
        )}&am=${Number(party.amount || 0).toFixed(2)}&cu=INR`;
        const qrDataUrl = await QRCode.toDataURL(upiUri, { width: 320, margin: 2 });
        mediaPayload = {
          base64Data: qrDataUrl,
          mimeType: 'image/png',
          filename: `UPI-QR-${party.full_name.replace(/[^a-z0-9]+/gi, '_')}.png`,
        };
      }

      const res = await window.api.sendWhatsAppMessage({
        partyId: party.name_id,
        partyName: party.full_name,
        phoneNumber: party.phone_number,
        message: msg,
        messageType: 'PAYMENT_REMINDER',
        media: mediaPayload,
      });
      if (res.success) {
        showToast('success', `Balance reminder sent to ${party.full_name}!`);
      } else {
        showToast('error', res.error || 'Failed to send reminder.');
      }
      void refreshAllMarketingData();
    } finally {
      setSendingRowKey(null);
    }
  };

  const handleBulkRemindDebtors = async () => {
    const targets =
      selectedDebtorIds.length > 0
        ? receivableDebtors.filter((d) => d.name_id && selectedDebtorIds.includes(d.name_id))
        : receivableDebtors.filter((d) => Boolean((d.phone_number || '').trim()));

    if (targets.length === 0) {
      showToast('error', 'No receivable debtors with valid phone numbers selected.');
      return;
    }

    const compName = activeCompany?.name || companyProfile?.firm_name || 'Our Business';
    const upiNote = effectiveUpi.upiId ? `\nPay via UPI: *${effectiveUpi.upiId}*` : '';
    setBulkRecipientStatuses({});
    setBulkLiveFeed([]);
    const res = await window.api.sendWhatsAppBulk({
      campaignTitle: `Receivable Reminders (${targets.length} Parties)`,
      category: 'PAYMENT_REMINDER',
      messageTemplate: `Gentle Payment Reminder from ${compName}`,
      recipients: targets.map((p) => ({
        partyId: p.name_id ?? null,
        partyName: p.full_name,
        phoneNumber: p.phone_number || '',
        balance: Number(p.amount || 0),
        renderedMessage:
          `Gentle Payment Reminder — *${compName}*\n\nDear ${p.full_name},\n` +
          `Your current outstanding balance is *₹${Number(p.amount || 0).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
          })}*.` +
          `\nKindly remit at your earliest convenience.${upiNote}\nThank you!`,
      })),
      minDelayMs: 3000,
      maxDelayMs: 7000,
    });

    if (res.success) {
      showToast('success', `Bulk reminder queue started for ${targets.length} debtors.`);
      setActiveTab('broadcaster');
    } else {
      showToast('error', res.error || 'Connect WhatsApp QR first to run bulk reminders.');
    }
  };

  const handleSendPaymentWhatsApp = async (
    pay: PaymentReceiptDispatchRow,
    useFallback: boolean
  ) => {
    if (!pay.party_phone) {
      showToast('error', `Party "${pay.party_name}" has no phone number.`);
      return;
    }
    const key = `pay-${pay.txn_id}`;
    setSendingRowKey(key);
    try {
      const compName = activeCompany?.name || companyProfile?.firm_name || 'Our Business';
      const label = pay.txn_type === 3 ? 'Payment Receipt' : 'Payment Advice';
      const msg =
        `${label} *${pay.txn_ref_number_char}* — *${compName}*\n\n` +
        `Dear ${pay.party_name},\n` +
        `${pay.txn_type === 3 ? 'Thank you! We received' : 'We processed'} *₹${pay.total_amount.toLocaleString(
          'en-IN',
          { minimumFractionDigits: 2 }
        )}* via ${pay.payment_mode} on ${String(pay.txn_date).slice(0, 10)}.\n` +
        `Current Net Ledger Balance: ₹${Math.abs(pay.party_balance).toLocaleString('en-IN', {
          minimumFractionDigits: 2,
        })}\n\nRegards,\n*${compName}*`;

      if (useFallback || waState.status !== 'CONNECTED') {
        const res = await window.api.openWhatsAppFallback({
          partyId: pay.party_id,
          partyName: pay.party_name,
          phoneNumber: pay.party_phone,
          message: msg,
          messageType: 'PAYMENT_RECEIPT',
          refNumber: pay.txn_ref_number_char,
        });
        if (res.success) showToast('success', `Opened WhatsApp chat for ${pay.txn_ref_number_char}.`);
        else showToast('error', res.error || 'Invalid phone number.');
        void refreshAllMarketingData();
        return;
      }

      const html = buildPaymentReceiptAttachmentHtml({
        payment: pay,
        companyName: compName,
        companyPhone: companyProfile?.firm_phone || activeCompany?.phone,
        companyGstin: companyProfile?.firm_gstin_number || activeCompany?.gstin,
        companyAddress: companyProfile?.firm_address,
      });

      const res = await window.api.sendWhatsAppInvoicePdf({
        htmlContent: html,
        fileName: pay.txn_ref_number_char || `Receipt-${pay.txn_id}`,
        paperSize: 'A4',
        isThermal: false,
        partyId: pay.party_id,
        partyName: pay.party_name,
        phoneNumber: pay.party_phone,
        message: msg,
        refNumber: pay.txn_ref_number_char,
        messageType: 'PAYMENT_RECEIPT',
      });

      if (res.success) {
        showToast('success', `${label} PDF sent to ${pay.party_name}!`);
      } else {
        showToast('error', res.error || 'Failed to send payment receipt PDF.');
      }
      void refreshAllMarketingData();
    } finally {
      setSendingRowKey(null);
    }
  };

  // History Logs Filtering & Retry
  const filteredLogs = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return logs.filter((l) => {
      if (historyTypeFilter !== 'ALL' && l.message_type !== historyTypeFilter) return false;
      if (historyStatusFilter !== 'ALL' && l.status !== historyStatusFilter) return false;
      if (!q) return true;
      return (
        l.party_name.toLowerCase().includes(q) ||
        l.phone_number.toLowerCase().includes(q) ||
        l.ref_number.toLowerCase().includes(q) ||
        l.message_preview.toLowerCase().includes(q)
      );
    });
  }, [logs, historyTypeFilter, historyStatusFilter, historySearch]);

  const handleRetryLog = async (log: MarketingCampaignLogRecord) => {
    const res = await window.api.sendWhatsAppMessage({
      campaignId: log.campaign_id,
      partyId: log.party_id,
      partyName: log.party_name,
      phoneNumber: log.phone_number,
      message: log.message_preview || `Follow-up from ${activeCompany?.name || 'Our Store'}`,
      messageType: log.message_type,
      refNumber: log.ref_number,
    });
    if (res.success) {
      showToast('success', `Retried & delivered to ${log.party_name}.`);
    } else {
      showToast('error', res.error || 'Retry failed.');
    }
    void refreshAllMarketingData();
  };

  const historyStats = useMemo(() => {
    const sent = logs.filter((l) => l.status === 'SENT').length;
    const failed = logs.filter((l) => l.status === 'FAILED').length;
    const fallback = logs.filter((l) => l.status === 'WA_FALLBACK').length;
    return {
      totalCampaigns: campaigns.length,
      sent,
      failed,
      fallback,
    };
  }, [campaigns.length, logs]);

  const isConnected = waState.status === 'CONNECTED';

  return (
    <div className="flex flex-col min-h-full bg-background text-foreground p-5 space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2.5 text-sm font-medium ${
            toast.kind === 'success'
              ? 'bg-emerald-950 text-emerald-100 border-emerald-700'
              : toast.kind === 'error'
                ? 'bg-rose-950 text-rose-100 border-rose-700'
                : 'bg-slate-900 text-slate-100 border-slate-700'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Top Command Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground">
                Marketing & WhatsApp Business Suite
              </h1>
              <p className="text-xs text-muted-foreground">
                Live WhatsApp multi-device QR linking, 110+ Canva-style poster templates linked to your catalog, bulk party broadcaster & direct PDF/UPI desk.
              </p>
            </div>
          </div>
        </div>

        {/* Always-Visible WhatsApp Connection Status Pill */}
        <button
          onClick={() => setActiveTab('connect')}
          className={`px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-2 transition-all self-start lg:self-auto ${
            isConnected
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
              : waState.status === 'QR_READY' || waState.status === 'CONNECTING'
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20'
                : 'bg-slate-500/10 border-border text-muted-foreground hover:text-foreground hover:bg-secondary'
          }`}
          title="Open WhatsApp Device Link Settings"
        >
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isConnected
                ? 'bg-emerald-500 animate-pulse'
                : waState.status === 'QR_READY' || waState.status === 'CONNECTING'
                  ? 'bg-amber-500 animate-pulse'
                  : 'bg-slate-400'
            }`}
          />
          {isConnected ? (
            <span>
              Connected: +{waState.phoneNumber || 'WhatsApp'}
              {waState.pushName ? ` (${waState.pushName})` : ''}
            </span>
          ) : waState.status === 'QR_READY' ? (
            <span>Scan WhatsApp QR Code</span>
          ) : waState.status === 'CONNECTING' ? (
            <span>Connecting WhatsApp Web...</span>
          ) : (
            <span>Connect WhatsApp QR</span>
          )}
        </button>
      </div>

      {/* 5-Tab Workspace Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 bg-secondary/70 p-1.5 rounded-xl border border-border">
        {[
          { id: 'connect', label: '1. WhatsApp Connect (QR)', icon: QrCode },
          { id: 'studio', label: '2. Canva Offer & Poster Studio', icon: Palette },
          { id: 'broadcaster', label: '3. Bulk Party Broadcaster', icon: Users },
          { id: 'billing-desk', label: '4. Direct Invoice & Payment Desk', icon: Send },
          { id: 'history', label: '5. Campaign History & Logs', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as MarketingTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-background/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: WHATSAPP CONNECT (QR DEVICE LINKING)                        */}
      {/* =================================================================== */}
      {activeTab === 'connect' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
          {/* Left Explanation Pane */}
          <div className="lg:col-span-6 p-7 bg-gradient-to-br from-[#0B132B] via-[#111C3D] to-[#1E293B] text-white flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                End-to-End Encrypted Multi-Device Bridge
              </div>
              <h2 className="text-2xl font-bold tracking-tight">
                Link Your Business WhatsApp Directly To Your Billing Ledger
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Send real GST Tax Invoice PDFs, high-resolution Diwali & B1G1 promotional posters, automated UPI QR payment reminders, and receipts directly from your desktop without paying per-message SaaS fees.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-xs font-bold text-amber-300">Smart Anti-Ban Pacing</div>
                  <p className="text-xs text-slate-300">
                    Bulk campaigns automatically insert randomized 3s–7s human pauses between recipients.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-xs font-bold text-emerald-300">Local Session Vault</div>
                  <p className="text-xs text-slate-300">
                    Your linked WhatsApp credentials stay safely in your local Electron userData folder.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-xs font-bold text-sky-300">Auto-Attached PDF & UPI QR</div>
                  <p className="text-xs text-slate-300">
                    One click turns any invoice or payment voucher into an A4 PDF and dispatches it live.
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-xs font-bold text-violet-300">Always-Available Fallback</div>
                  <p className="text-xs text-slate-300">
                    Even without QR linking, single sends work instantly via WhatsApp Desktop / wa.me.
                  </p>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 border-t border-white/10 pt-3 flex items-center justify-between">
              <span>
                Detected Browser Engine:{' '}
                <strong className="text-slate-200">
                  {waState.browserDetected ? waState.browserDetected.split('\\').pop() : 'Edge/Chrome'}
                </strong>
              </span>
              <span>Status: {waState.status}</span>
            </div>
          </div>

          {/* Right QR Scanner / Linked Profile Pane */}
          <div className="lg:col-span-6 p-7 flex flex-col items-center justify-center text-center space-y-5 bg-card">
            {isConnected ? (
              <div className="max-w-md w-full space-y-5">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-600">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div>
                  <div className="text-xs uppercase font-bold tracking-wider text-emerald-600">
                    Active WhatsApp Link
                  </div>
                  <h3 className="text-2xl font-bold text-foreground mt-1">
                    {waState.pushName || 'WhatsApp Business'}
                  </h3>
                  <p className="text-sm font-mono text-muted-foreground mt-0.5">
                    +{waState.phoneNumber}
                  </p>
                  {waState.connectedAt && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Linked at {new Date(waState.connectedAt).toLocaleString()}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                  <Button
                    variant="primary"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white"
                    onClick={() => setActiveTab('studio')}
                  >
                    <Palette className="w-4 h-4 mr-1.5" />
                    Design & Broadcast Offer
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setActiveTab('billing-desk')}
                  >
                    <Send className="w-4 h-4 mr-1.5" />
                    Send Invoice PDF
                  </Button>
                </div>

                <div className="pt-4 border-t border-border">
                  <Button
                    variant="outline"
                    className="text-rose-600 border-rose-500/30 hover:bg-rose-500/10"
                    disabled={waActionBusy}
                    onClick={handleLogoutWhatsApp}
                  >
                    {waActionBusy ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4 mr-1.5" />
                    )}
                    Disconnect & Clear Device Session
                  </Button>
                </div>
              </div>
            ) : (
              <div className="max-w-md w-full space-y-5">
                <h3 className="text-lg font-bold text-foreground">Scan This QR Code To Link</h3>

                <div className="w-64 h-64 mx-auto rounded-2xl border-2 border-dashed border-border bg-white flex flex-col items-center justify-center p-3 shadow-inner">
                  {waState.status === 'QR_READY' && waState.qrDataUrl ? (
                    <img
                      src={waState.qrDataUrl}
                      alt="WhatsApp Link QR Code"
                      className="w-full h-full object-contain"
                    />
                  ) : waState.status === 'CONNECTING' || waState.status === 'AUTHENTICATED' ? (
                    <div className="space-y-2 text-slate-600">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-600" />
                      <div className="text-xs font-semibold">
                        {waState.status === 'AUTHENTICATED'
                          ? 'Syncing WhatsApp chats...'
                          : 'Booting WhatsApp Web QR...'}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 text-slate-500 px-4">
                      <QrCode className="w-12 h-12 mx-auto text-slate-400" />
                      <div className="text-xs">
                        Click <strong>Generate Live QR Code</strong> below to pair your phone.
                      </div>
                    </div>
                  )}
                </div>

                {waState.lastError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 text-left">
                    {waState.lastError}
                  </div>
                )}

                <ol className="text-left text-xs text-muted-foreground space-y-2 bg-secondary/60 p-4 rounded-xl border border-border">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <span>
                      Open <strong>WhatsApp</strong> on your mobile phone and tap <strong>⋮</strong> (Android) or <strong>Settings</strong> (iPhone).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <span>
                      Tap <strong>Linked Devices</strong> → <strong>Link a Device</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <span>Point your phone camera at the QR code above to finish pairing.</span>
                  </li>
                </ol>

                <div className="flex items-center justify-center gap-3">
                  <Button
                    onClick={handleInitWhatsApp}
                    disabled={waActionBusy || waState.status === 'CONNECTING'}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    {waActionBusy || waState.status === 'CONNECTING' ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4 mr-1.5" />
                    )}
                    {waState.status === 'QR_READY' ? 'Refresh QR Code' : 'Generate Live QR Code'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: CANVA-STYLE 100+ PRESET OFFER & POSTER STUDIO               */}
      {/* =================================================================== */}
      {activeTab === 'studio' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Inspector & Preset Browser (7 Columns) */}
          <div className="xl:col-span-7 space-y-5">
            {/* Presets Browser Card */}
            <div className="bg-card border border-border rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    {POSTER_PRESETS.length} Curated Offer & Business Templates
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Choose a festive greeting, B1G1 catalog offer, cashback coupon, stock alert, or notice.
                  </p>
                </div>
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={presetSearch}
                    onChange={(e) => setPresetSearch(e.target.value)}
                    placeholder="Search 110+ presets..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Category Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                {POSTER_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all border ${
                      selectedCategory === cat
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-secondary/60 text-muted-foreground border-border hover:text-foreground'
                    }`}
                  >
                    {cat} ({categoryCounts[cat] || 0})
                  </button>
                ))}
              </div>

              {/* Preset Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {filteredPresets.map((preset) => {
                  const pal =
                    DESIGNER_PALETTES.find((p) => p.id === preset.paletteId) ||
                    DESIGNER_PALETTES[0];
                  const isActive = posterDesign.presetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => applyPreset(preset)}
                      className={`text-left rounded-xl p-3 transition-all border relative overflow-hidden ${
                        isActive
                          ? 'ring-2 ring-indigo-500 border-indigo-500 shadow-md'
                          : 'border-border hover:border-indigo-400'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${pal.bgFrom}, ${pal.bgTo})`,
                        color: pal.textPrimary,
                      }}
                    >
                      <div
                        className="inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase mb-1.5"
                        style={{ backgroundColor: pal.accent, color: pal.accentText }}
                      >
                        {preset.badgeText}
                      </div>
                      <div className="text-xs font-bold leading-snug line-clamp-2">
                        {preset.title}
                      </div>
                      <div
                        className="text-[10px] mt-1 opacity-80 truncate"
                        style={{ color: pal.textMuted }}
                      >
                        {preset.category}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Saved User Designs Strip */}
              {savedDesigns.length > 0 && (
                <div className="pt-2 border-t border-border">
                  <div className="text-[11px] font-bold uppercase text-muted-foreground mb-1.5">
                    Saved Custom Designs ({savedDesigns.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {savedDesigns.map((sd) => (
                      <div
                        key={sd.design_id}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-secondary/50 text-xs"
                      >
                        <button
                          onClick={() => handleLoadSavedDesign(sd)}
                          className="font-semibold hover:text-indigo-600 truncate max-w-[160px]"
                        >
                          {sd.name}
                        </button>
                        <button
                          onClick={async () => {
                            await window.api.deleteMarketingSavedDesign(sd.design_id);
                            void refreshAllMarketingData();
                          }}
                          className="text-muted-foreground hover:text-rose-500"
                          title="Delete saved design"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Catalog Integration & Offer Formula Builder */}
            <div className="bg-card border border-border rounded-2xl p-4 space-y-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-foreground">
                  Offer Formula & Live Catalog Items (`kb_items`)
                </h3>
                <span className="text-[11px] text-muted-foreground">
                  {posterDesign.featuredItems.length}/4 items attached
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Offer Formula Mode
                  </label>
                  <select
                    value={posterDesign.formulaType}
                    onChange={(e) =>
                      setPosterDesign((p) => ({
                        ...p,
                        formulaType: e.target.value as OfferFormulaType,
                      }))
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  >
                    {FORMULA_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {posterDesign.formulaType === 'PERCENT_OFF' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                      Percentage Discount (% OFF)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={95}
                      value={posterDesign.percentOff}
                      onChange={(e) =>
                        setPosterDesign((p) => ({ ...p, percentOff: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                    />
                  </div>
                )}

                {posterDesign.formulaType === 'FLAT_OFF' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                      Flat Discount Amount (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={posterDesign.flatDiscountAmount}
                      onChange={(e) =>
                        setPosterDesign((p) => ({
                          ...p,
                          flatDiscountAmount: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                    />
                  </div>
                )}

                {(posterDesign.formulaType === 'CASHBACK_SLAB' ||
                  posterDesign.formulaType === 'FREE_DELIVERY') && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                        Minimum Bill / Cart Value (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={posterDesign.minSpendAmount}
                        onChange={(e) =>
                          setPosterDesign((p) => ({
                            ...p,
                            minSpendAmount: Number(e.target.value) || 0,
                          }))
                        }
                        className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                      />
                    </div>
                    {posterDesign.formulaType === 'CASHBACK_SLAB' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                          Cashback / Coupon Value (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={posterDesign.cashbackAmount}
                          onChange={(e) =>
                            setPosterDesign((p) => ({
                              ...p,
                              cashbackAmount: Number(e.target.value) || 0,
                            }))
                          }
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                        />
                      </div>
                    )}
                  </>
                )}

                {posterDesign.formulaType === 'BUY_A_GET_B' && (
                  <div>
                    <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                      Free Gift Item (Item B from Catalog)
                    </label>
                    <select
                      value={posterDesign.giftItem?.item_id || ''}
                      onChange={(e) => {
                        const found = catalogItems.find(
                          (it) => it.item_id === Number(e.target.value)
                        );
                        setPosterDesign((p) => ({
                          ...p,
                          giftItem: found
                            ? {
                                item_id: Number(found.item_id),
                                item_name: found.item_name,
                                mrp: Number(found.item_mrp || 0),
                                sale_price: Number(found.item_sale_unit_price || 0),
                                unit_short_name: found.base_unit_short_name || 'PCS',
                              }
                            : null,
                        }));
                      }}
                      className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                    >
                      <option value="">-- Choose Free Gift Item --</option>
                      {catalogItems.map((it) => (
                        <option key={it.item_id} value={it.item_id}>
                          {it.item_name} (₹{it.item_sale_unit_price})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Pick 1-4 Catalog Products */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Click Items To Feature On Poster (Auto-Pulls MRP, Sale Price & % Savings)
                  </label>
                  <input
                    type="text"
                    value={itemSearch}
                    onChange={(e) => setItemSearch(e.target.value)}
                    placeholder="Filter items..."
                    className="px-2.5 py-1 text-xs rounded-lg border border-border bg-background w-44"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl border border-border bg-secondary/30">
                  {filteredCatalogItems.length === 0 ? (
                    <span className="text-xs text-muted-foreground">
                      No catalog items matched. Add items in Items module first.
                    </span>
                  ) : (
                    filteredCatalogItems.map((it) => {
                      const active = posterDesign.featuredItems.some(
                        (f) => f.item_id === it.item_id
                      );
                      return (
                        <button
                          key={it.item_id}
                          onClick={() => toggleFeaturedCatalogItem(it)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5 ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                              : 'bg-background text-foreground border-border hover:border-indigo-400'
                          }`}
                        >
                          <span>{it.item_name}</span>
                          <span className="opacity-75 text-[10px]">
                            ₹{it.item_sale_unit_price}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Text, Theme & Business Footer Controls */}
            <div className="bg-card border border-border rounded-2xl p-4 space-y-4 shadow-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Poster Dimensions
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: '1080x1080', label: '1080×1080 Square' },
                        { id: '1080x1350', label: '1080×1350 Portrait' },
                      ] as { id: PosterAspectRatio; label: string }[]
                    ).map((r) => (
                      <button
                        key={r.id}
                        onClick={() => setPosterDesign((p) => ({ ...p, aspectRatio: r.id }))}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                          posterDesign.aspectRatio === r.id
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-background border-border text-muted-foreground'
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Font Style & Badge Shape
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={posterDesign.fontStyle}
                      onChange={(e) =>
                        setPosterDesign((p) => ({
                          ...p,
                          fontStyle: e.target.value as PosterFontStyle,
                        }))
                      }
                      className="px-2 py-1.5 text-xs rounded-lg border border-border bg-background"
                    >
                      <option value="modern-sans">Modern Sans</option>
                      <option value="editorial-serif">Editorial Serif</option>
                      <option value="bold-display">Bold Display</option>
                      <option value="impact-promo">Impact Promo</option>
                    </select>
                    <select
                      value={posterDesign.badgeShape}
                      onChange={(e) =>
                        setPosterDesign((p) => ({
                          ...p,
                          badgeShape: e.target.value as PosterBadgeShape,
                        }))
                      }
                      className="px-2 py-1.5 text-xs rounded-lg border border-border bg-background"
                    >
                      <option value="pill">Pill Badge</option>
                      <option value="starburst">Starburst</option>
                      <option value="ribbon">Corner Ribbon</option>
                      <option value="stamp">Stamp Seal</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 16 Designer Palettes + Custom Background Upload */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-semibold text-muted-foreground">
                    Designer Color Palettes ({DESIGNER_PALETTES.length}) & Custom Photo
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      ref={bgUploadRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          setPosterDesign((p) => ({
                            ...p,
                            customBgDataUrl: String(reader.result || ''),
                          }));
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                    <button
                      onClick={() => bgUploadRef.current?.click()}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1"
                    >
                      <Upload className="w-3 h-3" />
                      Upload Background
                    </button>
                    {posterDesign.customBgDataUrl && (
                      <button
                        onClick={() =>
                          setPosterDesign((p) => ({ ...p, customBgDataUrl: null }))
                        }
                        className="text-[11px] text-rose-600 hover:underline"
                      >
                        Clear Photo
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DESIGNER_PALETTES.map((pal) => (
                    <button
                      key={pal.id}
                      onClick={() => setPosterDesign((p) => ({ ...p, paletteId: pal.id }))}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        posterDesign.paletteId === pal.id
                          ? 'scale-110 ring-2 ring-indigo-500 border-white'
                          : 'border-border'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${pal.bgFrom} 55%, ${pal.accent} 45%)`,
                      }}
                      title={pal.name}
                    />
                  ))}
                </div>
              </div>

              {/* Headline / Subheadline / Badge / Coupon / CTA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Main Headline
                  </label>
                  <input
                    type="text"
                    value={posterDesign.headline}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, headline: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Supporting Slogan / Description
                  </label>
                  <textarea
                    rows={2}
                    value={posterDesign.subHeadline}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, subHeadline: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Top Badge Label
                  </label>
                  <input
                    type="text"
                    value={posterDesign.badgeText}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, badgeText: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Custom Offer Strip Override (Optional)
                  </label>
                  <input
                    type="text"
                    value={posterDesign.offerBannerText}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, offerBannerText: e.target.value }))
                    }
                    placeholder="Auto-generated from formula..."
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Coupon Code
                  </label>
                  <input
                    type="text"
                    value={posterDesign.couponCode}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, couponCode: e.target.value }))
                    }
                    placeholder="e.g. SAVE250"
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Validity / Call-To-Action
                  </label>
                  <input
                    type="text"
                    value={posterDesign.ctaText}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, ctaText: e.target.value }))
                    }
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>
              </div>

              {/* Business Footer Overrides & Toggles */}
              <div className="pt-3 border-t border-border space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">
                    Auto-Branded Business Footer (Synced With Company Profile)
                  </span>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {[
                      { key: 'showLogo', label: 'Logo' },
                      { key: 'showBusinessName', label: 'Name' },
                      { key: 'showPhone', label: 'Phone' },
                      { key: 'showAddress', label: 'Address' },
                      { key: 'showGstin', label: 'GSTIN' },
                      { key: 'showUpiQr', label: 'UPI QR' },
                    ].map((t) => (
                      <label key={t.key} className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean((posterDesign as any)[t.key])}
                          onChange={(e) =>
                            setPosterDesign((p) => ({ ...p, [t.key]: e.target.checked }))
                          }
                        />
                        <span>{t.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={posterDesign.businessNameOverride}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, businessNameOverride: e.target.value }))
                    }
                    placeholder="Business Name"
                    className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                  <input
                    type="text"
                    value={posterDesign.phoneOverride}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, phoneOverride: e.target.value }))
                    }
                    placeholder="Phone / WhatsApp Number"
                    className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                  <input
                    type="text"
                    value={posterDesign.addressOverride}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, addressOverride: e.target.value }))
                    }
                    placeholder="Store Address"
                    className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                  <input
                    type="text"
                    value={posterDesign.upiIdOverride}
                    onChange={(e) =>
                      setPosterDesign((p) => ({ ...p, upiIdOverride: e.target.value }))
                    }
                    placeholder="Business UPI ID (for QR code)"
                    className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Right Live Sticky High-Resolution Canvas Preview (5 Columns) */}
          <div className="xl:col-span-5 xl:sticky xl:top-4 space-y-4">
            <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Live {posterDesign.aspectRatio} Print & WhatsApp Preview
                </div>
                <span className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                  PNG 2x Crisp Render
                </span>
              </div>

              <PosterStudioCanvas design={posterDesign} canvasRef={canvasRef} />

              {/* Primary Export & Dispatch Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" onClick={handleDownloadPosterPng}>
                  <Download className="w-3.5 h-3.5 mr-1.5" />
                  Download PNG
                </Button>
                <Button variant="outline" size="sm" onClick={handleCopyPosterImage}>
                  <Copy className="w-3.5 h-3.5 mr-1.5" />
                  Copy Image
                </Button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={designNameToSave}
                  onChange={(e) => setDesignNameToSave(e.target.value)}
                  placeholder="Template name to save..."
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                />
                <Button variant="outline" size="sm" onClick={handleSaveStudioDesign}>
                  <Save className="w-3.5 h-3.5 mr-1.5" />
                  Save Template
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-border">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleOpenQuickSingleSend}
                  className="border-emerald-500/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10"
                >
                  <Smartphone className="w-3.5 h-3.5 mr-1.5" />
                  Send Single Party
                </Button>
                <Button
                  size="sm"
                  onClick={handleSendPosterToBroadcaster}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  Bulk Broadcast on WhatsApp
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: BULK CAMPAIGN & PARTY BROADCASTER                           */}
      {/* =================================================================== */}
      {activeTab === 'broadcaster' && (
        <div className="space-y-6">
          {/* Top Summary & Queue Status Card */}
          {bulkProgress && (
            <div className="bg-card border-2 border-indigo-500/40 rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {bulkProgress.status === 'RUNNING' ? (
                    <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
                  ) : bulkProgress.status === 'COMPLETED' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-600" />
                  )}
                  <div>
                    <div className="text-sm font-bold">
                      Campaign Status: {bulkProgress.status} ({bulkProgress.sent} / {bulkProgress.total} Sent)
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {bulkProgress.currentPartyName
                        ? `Current: ${bulkProgress.currentPartyName} (${bulkProgress.currentPhone})`
                        : `Failed: ${bulkProgress.failed} | Skipped: ${bulkProgress.skipped} | Remaining: ${bulkProgress.remaining}`}
                    </div>
                  </div>
                </div>
                {bulkProgress.status === 'RUNNING' || bulkProgress.status === 'PAUSED' ? (
                  <div className="flex items-center gap-2">
                    {bulkProgress.status === 'PAUSED' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.api.resumeWhatsAppBulk()}
                      >
                        <Play className="w-3.5 h-3.5 mr-1" />
                        Resume
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.api.pauseWhatsAppBulk()}
                      >
                        <Pause className="w-3.5 h-3.5 mr-1" />
                        Pause
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-rose-600"
                      onClick={() => window.api.cancelWhatsAppBulk()}
                    >
                      <Square className="w-3.5 h-3.5 mr-1" />
                      Stop
                    </Button>
                  </div>
                ) : null}
              </div>

              <div className="w-full h-2.5 rounded-full bg-secondary overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{
                    width: `${
                      bulkProgress.total > 0
                        ? Math.round(
                            ((bulkProgress.sent + bulkProgress.failed + bulkProgress.skipped) /
                              bulkProgress.total) *
                              100
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>

              {bulkLiveFeed.length > 0 && (
                <div className="mt-2 pt-2 border-t border-border/60 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {bulkLiveFeed.map((entry) => (
                    <span
                      key={entry.key}
                      title={entry.errorMessage || entry.phoneNumber}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                        entry.status === 'SENT'
                          ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                          : entry.status === 'FAILED'
                            ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                      }`}
                    >
                      <span>{entry.partyName}</span>
                      <span>
                        {entry.status === 'SENT'
                          ? 'Sent ✓'
                          : entry.status === 'FAILED'
                            ? 'Failed'
                            : 'Skipped'}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Step 1: Select Recipients From Live Party Catalog (kb_names) */}
            <div className="xl:col-span-7 bg-card border border-border rounded-2xl p-4 space-y-4 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold">
                    Step 1 — Select Recipients From Party Ledger (`kb_names`)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    {selectedPartyIds.length} parties selected • {filteredRecipients.length} shown
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="outline" onClick={handleSelectAllFiltered}>
                    Select Filtered ({filteredRecipients.length})
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedPartyIds([])}
                  >
                    Clear
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Parties' },
                      { id: 'customers', label: 'Customers Only' },
                      { id: 'suppliers', label: 'Suppliers Only' },
                      { id: 'with_phone', label: 'With Phone #' },
                      { id: 'receivables', label: 'Receivables Due > ₹0' },
                    ] as { id: RecipientFilterMode; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setRecipientFilter(f.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                        recipientFilter === f.id
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-secondary/60 border-border text-muted-foreground'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-52">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={recipientSearch}
                    onChange={(e) => setRecipientSearch(e.target.value)}
                    placeholder="Search party or phone..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>
              </div>

              {/* Clean Full-Flow Recipients Table */}
              <div className="overflow-x-auto border border-border rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/70 text-[11px] uppercase text-muted-foreground border-b border-border">
                    <tr>
                      <th className="p-2.5 w-8"></th>
                      <th className="p-2.5">Party Name</th>
                      <th className="p-2.5">Phone Number</th>
                      <th className="p-2.5">Type</th>
                      <th className="p-2.5 text-right">Ledger Balance</th>
                      <th className="p-2.5 text-right">Single Send</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRecipients.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-muted-foreground">
                          No parties match the active filter.
                        </td>
                      </tr>
                    ) : (
                      filteredRecipients.map((p) => {
                        const pid = Number(p.name_id);
                        const checked = selectedPartyIds.includes(pid);
                        const bal = Number(p.amount || 0);
                        const renderedPreview = renderTemplateVariables(broadcastTemplate, {
                          partyName: p.full_name,
                          companyName:
                            posterDesign.businessNameOverride || activeCompany?.name || '',
                          balanceDue: bal,
                          phone: posterDesign.phoneOverride || '',
                          offerHeadline:
                            buildOfferFormulaSummary(posterDesign) || posterDesign.headline,
                          couponCode: posterDesign.couponCode,
                        });
                        return (
                          <tr
                            key={pid}
                            className={`hover:bg-secondary/40 transition-colors ${
                              checked ? 'bg-indigo-500/5' : ''
                            }`}
                          >
                            <td className="p-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleRecipient(pid)}
                              />
                            </td>
                            <td
                              className="p-2.5 font-semibold text-foreground cursor-pointer"
                              onClick={() => handleToggleRecipient(pid)}
                            >
                              {p.full_name}
                            </td>
                            <td className="p-2.5 font-mono text-muted-foreground">
                              {p.phone_number || <span className="text-rose-500">Missing</span>}
                            </td>
                            <td className="p-2.5 text-muted-foreground">
                              {p.name_type === 2 ? 'Supplier' : p.name_type === 3 ? 'Both' : 'Customer'}
                            </td>
                            <td
                              className={`p-2.5 text-right font-mono font-semibold ${
                                bal > 0.01
                                  ? 'text-emerald-600'
                                  : bal < -0.01
                                    ? 'text-rose-600'
                                    : 'text-muted-foreground'
                              }`}
                            >
                              ₹{Math.abs(bal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              {bal > 0.01 ? ' Dr' : bal < -0.01 ? ' Cr' : ''}
                            </td>
                            <td className="p-2.5 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {(() => {
                                  const isCurrentlySending =
                                    bulkProgress?.status === 'RUNNING' &&
                                    checked &&
                                    bulkProgress.currentPartyName === p.full_name &&
                                    !bulkRecipientStatuses[pid];
                                  const recStatus = bulkRecipientStatuses[pid];
                                  if (isCurrentlySending) {
                                    return (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                                        Sending...
                                      </span>
                                    );
                                  }
                                  if (recStatus?.status === 'SENT') {
                                    return (
                                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                        Sent ✓
                                      </span>
                                    );
                                  }
                                  if (recStatus?.status === 'FAILED') {
                                    return (
                                      <span
                                        title={recStatus.errorMessage || 'Dispatch failed'}
                                        className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                      >
                                        Failed
                                      </span>
                                    );
                                  }
                                  if (recStatus?.status === 'SKIPPED') {
                                    return (
                                      <span
                                        title={recStatus.errorMessage || 'Skipped'}
                                        className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                      >
                                        Skipped
                                      </span>
                                    );
                                  }
                                  return null;
                                })()}
                                <button
                                  disabled={!p.phone_number}
                                  onClick={async () => {
                                    if (!p.phone_number) return;
                                    if (isConnected) {
                                      const mimeMatch = attachedPosterBase64
                                        ? /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(
                                            attachedPosterBase64
                                          )
                                        : null;
                                      const res = await window.api.sendWhatsAppMessage({
                                        partyId: pid,
                                        partyName: p.full_name,
                                        phoneNumber: p.phone_number,
                                        message: renderedPreview,
                                        messageType: 'PROMO_POSTER',
                                        media:
                                          attachPosterEnabled && attachedPosterBase64
                                            ? {
                                                base64Data: attachedPosterBase64,
                                                mimeType: mimeMatch ? mimeMatch[1] : 'image/png',
                                                filename: attachedPosterName || 'poster.png',
                                              }
                                            : null,
                                      });
                                      if (res.success) {
                                        setBulkRecipientStatuses((prev) => ({
                                          ...prev,
                                          [pid]: { status: 'SENT' },
                                        }));
                                        showToast('success', `Sent to ${p.full_name}!`);
                                      } else {
                                        setBulkRecipientStatuses((prev) => ({
                                          ...prev,
                                          [pid]: {
                                            status: 'FAILED',
                                            errorMessage: res.error || 'Failed sending.',
                                          },
                                        }));
                                        showToast('error', res.error || 'Failed sending.');
                                      }
                                    } else {
                                      await window.api.openWhatsAppFallback({
                                        partyId: pid,
                                        partyName: p.full_name,
                                        phoneNumber: p.phone_number,
                                        message: renderedPreview,
                                        messageType: 'PROMO_POSTER',
                                      });
                                    }
                                    void refreshAllMarketingData();
                                  }}
                                  className="px-2 py-1 rounded border border-border text-[11px] font-semibold hover:bg-secondary disabled:opacity-40"
                                >
                                  {isConnected ? 'Send' : 'wa.me'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Step 2 & 3: Compose Personalization Template, Attachment & Launch */}
            <div className="xl:col-span-5 space-y-4">
              <div className="bg-card border border-border rounded-2xl p-4 space-y-4 shadow-sm">
                <h2 className="text-sm font-bold">Step 2 — Compose Message & Media</h2>

                <div>
                  <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                    Campaign Title
                  </label>
                  <input
                    type="text"
                    value={campaignTitle}
                    onChange={(e) => setCampaignTitle(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-muted-foreground">
                      Message Body (Supports Dynamic Variables)
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {[
                      '{{party_name}}',
                      '{{company_name}}',
                      '{{balance_due}}',
                      '{{phone}}',
                      '{{offer_headline}}',
                      '{{coupon_code}}',
                    ].map((token) => (
                      <button
                        key={token}
                        onClick={() => setBroadcastTemplate((prev) => `${prev} ${token}`)}
                        className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 text-[10px] font-mono hover:bg-indigo-500/20"
                      >
                        +{token}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={5}
                    value={broadcastTemplate}
                    onChange={(e) => setBroadcastTemplate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background"
                  />
                </div>

                {/* Live Personalized Message Preview */}
                {(() => {
                  const sampleParty =
                    parties.find((p) => p.name_id && selectedPartyIds.includes(p.name_id)) ||
                    parties[0];
                  const rendered = renderTemplateVariables(broadcastTemplate, {
                    partyName: sampleParty?.full_name || 'Sample Customer',
                    companyName:
                      posterDesign.businessNameOverride || activeCompany?.name || 'My Business',
                    balanceDue: Number(sampleParty?.amount || 0),
                    phone: posterDesign.phoneOverride || '',
                    offerHeadline:
                      buildOfferFormulaSummary(posterDesign) || posterDesign.headline,
                    couponCode: posterDesign.couponCode,
                  });
                  return (
                    <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-1">
                      <div className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400">
                        Live Preview For: {sampleParty?.full_name || 'Valued Customer'}
                      </div>
                      <pre className="text-xs whitespace-pre-wrap font-sans text-foreground">
                        {rendered}
                      </pre>
                    </div>
                  );
                })()}

                {/* Poster / Media Attachment */}
                <div className="p-3 rounded-xl border border-border bg-secondary/40 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={attachPosterEnabled}
                        onChange={(e) => setAttachPosterEnabled(e.target.checked)}
                      />
                      <span>Attach Promotional Poster Image</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>Upload Custom Image</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setAttachedPosterBase64(reader.result);
                                setAttachedPosterName(file.name);
                                setAttachPosterEnabled(true);
                                showToast('info', `Attached custom image "${file.name}".`);
                              }
                            };
                            reader.readAsDataURL(file);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        onClick={async () => {
                          const png = await renderPosterToPngBase64(posterDesign);
                          setAttachedPosterBase64(png);
                          setAttachedPosterName(
                            `${(posterDesign.headline || 'offer-poster')
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')
                              .slice(0, 40)}.png`
                          );
                          setAttachPosterEnabled(true);
                          showToast('info', 'Refreshed attached poster from Canva Studio.');
                        }}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        Pull Current Studio Poster
                      </button>
                    </div>
                  </div>
                  {attachPosterEnabled && attachedPosterBase64 ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={attachedPosterBase64}
                        alt="Attached Poster"
                        className="w-16 h-16 rounded-lg object-cover border border-border"
                      />
                      <div className="flex-1 text-xs">
                        <div className="font-semibold truncate">{attachedPosterName}</div>
                        <div className="text-muted-foreground">High-Res Image ready for WhatsApp</div>
                      </div>
                      <button
                        onClick={() => setAttachedPosterBase64(null)}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs text-muted-foreground">
                      No image attached yet — click <strong>Pull Current Studio Poster</strong> or{' '}
                      <strong>Upload Custom Image</strong>.
                    </div>
                  )}
                </div>

                {!isConnected && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-between gap-2">
                    <span>Link WhatsApp via QR code in Tab 1 to enable unattended bulk broadcasts.</span>
                    <Button size="sm" variant="outline" onClick={() => setActiveTab('connect')}>
                      Link Now
                    </Button>
                  </div>
                )}

                <Button
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  disabled={!isConnected || selectedPartyIds.length === 0 || Boolean(bulkProgress?.status === 'RUNNING')}
                  onClick={handleStartBulkCampaign}
                >
                  <Send className="w-4 h-4 mr-2" />
                  Launch Bulk Campaign ({selectedPartyIds.length} Recipients • 3s–7s Anti-Ban)
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: DIRECT BILLING & PAYMENT WHATSAPP DESK                      */}
      {/* =================================================================== */}
      {activeTab === 'billing-desk' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'invoices', label: `Sale Invoice PDFs (${dispatchInvoices.length})`, icon: FileText },
                { id: 'reminders', label: `Receivable Reminders (${receivableDebtors.length})`, icon: Wallet },
                { id: 'payments', label: `Payment Receipts (${dispatchPayments.length})`, icon: CheckCircle2 },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => setDeskMode(m.id as DeskSubMode)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 border transition-all ${
                      deskMode === m.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-secondary/50 border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={deskSearch}
                  onChange={(e) => setDeskSearch(e.target.value)}
                  placeholder="Search invoice, party, or phone..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                />
              </div>
              {deskMode === 'reminders' && (
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={handleBulkRemindDebtors}
                >
                  <Send className="w-3.5 h-3.5 mr-1.5" />
                  Bulk Remind {selectedDebtorIds.length > 0 ? `(${selectedDebtorIds.length})` : 'All Debtors'}
                </Button>
              )}
            </div>
          </div>

          {/* Sub-mode 1: Sale Invoices PDF Dispatch */}
          {deskMode === 'invoices' && (
            <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/70 border-b border-border text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Invoice #</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3 text-right">Total (₹)</th>
                    <th className="p-3 text-right">Balance Due (₹)</th>
                    <th className="p-3 text-right">WhatsApp Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredDeskInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-muted-foreground">
                        No sale invoices recorded in SQLite yet.
                      </td>
                    </tr>
                  ) : (
                    filteredDeskInvoices.map((inv) => {
                      const busy = sendingRowKey === `inv-${inv.txn_id}`;
                      return (
                        <tr key={inv.txn_id} className="hover:bg-secondary/30">
                          <td className="p-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {inv.txn_ref_number_char}
                          </td>
                          <td className="p-3 font-mono text-muted-foreground">
                            {String(inv.txn_date).slice(0, 10)}
                          </td>
                          <td className="p-3 font-semibold">{inv.party_name}</td>
                          <td className="p-3 font-mono text-muted-foreground">
                            {inv.party_phone || <span className="text-rose-500">No Phone</span>}
                          </td>
                          <td className="p-3 text-right font-mono font-semibold">
                            ₹{inv.txn_total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td
                            className={`p-3 text-right font-mono font-semibold ${
                              inv.txn_balance_amount > 0.01 ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            ₹{inv.txn_balance_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            <Button
                              size="sm"
                              disabled={busy || !inv.party_phone || !isConnected}
                              onClick={() => handleSendInvoiceWhatsApp(inv, false)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 text-[11px]"
                              title={
                                isConnected
                                  ? 'Generate A4 PDF and send directly via WhatsApp'
                                  : 'Connect WhatsApp QR in Tab 1 for PDF attachment'
                              }
                            >
                              {busy ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <FileText className="w-3 h-3 mr-1" />
                              )}
                              Send PDF
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || !inv.party_phone}
                              onClick={() => handleSendInvoiceWhatsApp(inv, true)}
                              className="h-7 text-[11px]"
                            >
                              <ExternalLink className="w-3 h-3 mr-1" />
                              wa.me
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Sub-mode 2: Outstanding Balance Reminders */}
          {deskMode === 'reminders' && (
            <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/70 border-b border-border text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3 w-8">
                      <input
                        type="checkbox"
                        checked={
                          receivableDebtors.length > 0 &&
                          selectedDebtorIds.length === receivableDebtors.length
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedDebtorIds(
                              receivableDebtors
                                .map((d) => Number(d.name_id))
                                .filter((id) => id > 0)
                            );
                          } else {
                            setSelectedDebtorIds([]);
                          }
                        }}
                      />
                    </th>
                    <th className="p-3">Customer Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">State / City</th>
                    <th className="p-3 text-right">Receivable Due (₹)</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {receivableDebtors.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-muted-foreground">
                        All customer ledgers are settled! Zero pending receivables.
                      </td>
                    </tr>
                  ) : (
                    receivableDebtors.map((p) => {
                      const pid = Number(p.name_id);
                      const busy = sendingRowKey === `rem-${pid}`;
                      return (
                        <tr key={pid} className="hover:bg-secondary/30">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedDebtorIds.includes(pid)}
                              onChange={() =>
                                setSelectedDebtorIds((prev) =>
                                  prev.includes(pid)
                                    ? prev.filter((x) => x !== pid)
                                    : [...prev, pid]
                                )
                              }
                            />
                          </td>
                          <td className="p-3 font-semibold">{p.full_name}</td>
                          <td className="p-3 font-mono text-muted-foreground">
                            {p.phone_number || <span className="text-rose-500">No Phone</span>}
                          </td>
                          <td className="p-3 text-muted-foreground">{p.name_state || '—'}</td>
                          <td className="p-3 text-right font-mono font-bold text-rose-600">
                            ₹{Number(p.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            <Button
                              size="sm"
                              disabled={busy || !p.phone_number || !isConnected}
                              onClick={() => handleSendBalanceReminder(p, false)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 text-[11px]"
                            >
                              {busy ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <QrCode className="w-3 h-3 mr-1" />
                              )}
                              Send Reminder + UPI QR
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || !p.phone_number}
                              onClick={() => handleSendBalanceReminder(p, true)}
                              className="h-7 text-[11px]"
                            >
                              <ExternalLink className="w-3 h-3 mr-1" />
                              wa.me
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Sub-mode 3: Payment Receipts & Confirmations */}
          {deskMode === 'payments' && (
            <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/70 border-b border-border text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Voucher #</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Party Name</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Mode</th>
                    <th className="p-3 text-right">Amount (₹)</th>
                    <th className="p-3 text-right">WhatsApp Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredDeskPayments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-muted-foreground">
                        No Payment-In or Payment-Out vouchers recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredDeskPayments.map((pay) => {
                      const busy = sendingRowKey === `pay-${pay.txn_id}`;
                      return (
                        <tr key={pay.txn_id} className="hover:bg-secondary/30">
                          <td className="p-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {pay.txn_ref_number_char}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                pay.txn_type === 3
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {pay.txn_type === 3 ? 'Payment-In' : 'Payment-Out'}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-muted-foreground">
                            {String(pay.txn_date).slice(0, 10)}
                          </td>
                          <td className="p-3 font-semibold">{pay.party_name}</td>
                          <td className="p-3 font-mono text-muted-foreground">
                            {pay.party_phone || <span className="text-rose-500">No Phone</span>}
                          </td>
                          <td className="p-3 text-muted-foreground">{pay.payment_mode}</td>
                          <td className="p-3 text-right font-mono font-bold">
                            ₹{pay.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                            <Button
                              size="sm"
                              disabled={busy || !pay.party_phone || !isConnected}
                              onClick={() => handleSendPaymentWhatsApp(pay, false)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 text-[11px]"
                            >
                              {busy ? (
                                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                              ) : (
                                <Send className="w-3 h-3 mr-1" />
                              )}
                              Send Confirmation PDF
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy || !pay.party_phone}
                              onClick={() => handleSendPaymentWhatsApp(pay, true)}
                              className="h-7 text-[11px]"
                            >
                              <ExternalLink className="w-3 h-3 mr-1" />
                              wa.me
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: CAMPAIGN HISTORY & DELIVERY LOGS                            */}
      {/* =================================================================== */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Campaigns Run', value: historyStats.totalCampaigns, color: 'text-indigo-600' },
              { label: 'Delivered (WhatsApp Web)', value: historyStats.sent, color: 'text-emerald-600' },
              { label: 'Failed / Retriable', value: historyStats.failed, color: 'text-rose-600' },
              { label: 'wa.me Fallback Opens', value: historyStats.fallback, color: 'text-sky-600' },
            ].map((k) => (
              <div
                key={k.label}
                className="bg-card border border-border rounded-2xl p-4 shadow-sm"
              >
                <div className="text-xs text-muted-foreground">{k.label}</div>
                <div className={`text-2xl font-bold mt-1 ${k.color}`}>{k.value}</div>
              </div>
            ))}
          </div>

          {/* Campaign Summary Table */}
          {campaigns.length > 0 && (
            <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
              <div className="p-3.5 border-b border-border flex items-center justify-between">
                <h3 className="text-sm font-bold">Bulk Broadcast Campaigns</h3>
                <Button size="sm" variant="outline" onClick={() => void refreshAllMarketingData()}>
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  Refresh
                </Button>
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/70 border-b border-border text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Campaign Title</th>
                    <th className="p-3">Category</th>
                    <th className="p-3 text-right">Recipients</th>
                    <th className="p-3 text-right">Sent</th>
                    <th className="p-3 text-right">Failed</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {campaigns.map((c) => (
                    <tr key={c.campaign_id} className="hover:bg-secondary/30">
                      <td className="p-3 font-mono text-muted-foreground">
                        {String(c.created_at).slice(0, 16)}
                      </td>
                      <td className="p-3 font-semibold">{c.title}</td>
                      <td className="p-3 text-muted-foreground">{c.category}</td>
                      <td className="p-3 text-right font-mono">{c.total_recipients}</td>
                      <td className="p-3 text-right font-mono text-emerald-600 font-bold">
                        {c.sent_count}
                      </td>
                      <td className="p-3 text-right font-mono text-rose-600 font-bold">
                        {c.failed_count}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-secondary border border-border">
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Detailed Delivery Logs Table */}
          <div className="bg-card border border-border rounded-2xl overflow-x-auto shadow-sm">
            <div className="p-3.5 border-b border-border flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold">Recipient Delivery Audit Log</h3>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={historyTypeFilter}
                  onChange={(e) => setHistoryTypeFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background"
                >
                  <option value="ALL">All Types</option>
                  <option value="PROMO_POSTER">Promo Poster</option>
                  <option value="INVOICE_PDF">Invoice PDF</option>
                  <option value="PAYMENT_REMINDER">Payment Reminder</option>
                  <option value="PAYMENT_RECEIPT">Payment Receipt</option>
                </select>
                <select
                  value={historyStatusFilter}
                  onChange={(e) => setHistoryStatusFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-border bg-background"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SENT">SENT</option>
                  <option value="FAILED">FAILED</option>
                  <option value="SKIPPED">SKIPPED</option>
                  <option value="WA_FALLBACK">WA_FALLBACK</option>
                </select>
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search log..."
                  className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background w-48"
                />
              </div>
            </div>

            <table className="w-full text-xs text-left">
              <thead className="bg-secondary/70 border-b border-border text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="p-3">Sent At</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">Attachment / Ref</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Retry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      No WhatsApp dispatches logged yet. Send a poster, invoice PDF, or reminder to see delivery tracking here.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((l) => (
                    <tr key={l.log_id} className="hover:bg-secondary/30">
                      <td className="p-3 font-mono text-muted-foreground">
                        {String(l.sent_at).slice(0, 16)}
                      </td>
                      <td className="p-3 text-muted-foreground">{l.message_type}</td>
                      <td className="p-3 font-semibold">{l.party_name}</td>
                      <td className="p-3 font-mono text-muted-foreground">{l.phone_number}</td>
                      <td className="p-3 text-muted-foreground">
                        {[l.ref_number, l.attachment_name].filter(Boolean).join(' • ') || 'Text'}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            l.status === 'SENT'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : l.status === 'FAILED'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                          }`}
                          title={l.error_message || undefined}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        {l.status === 'FAILED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px]"
                            disabled={!isConnected}
                            onClick={() => handleRetryLog(l)}
                          >
                            <RotateCcw className="w-3 h-3 mr-1" />
                            Retry
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* QUICK SINGLE PARTY SEND MODAL (Click backdrop outside closes!)       */}
      {/* =================================================================== */}
      {singleSendOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSingleSendOpen(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                Send Poster To Single Party
              </h3>
              <button
                onClick={() => setSingleSendOpen(false)}
                className="p-1 rounded-lg hover:bg-secondary text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                  Pick Existing Party (`kb_names`)
                </label>
                <select
                  value={singleSendPartyId}
                  onChange={(e) =>
                    setSingleSendPartyId(e.target.value ? Number(e.target.value) : '')
                  }
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                >
                  <option value="">-- Enter Custom Phone Below --</option>
                  {parties
                    .filter((p) => Boolean((p.phone_number || '').trim()))
                    .map((p) => (
                      <option key={p.name_id} value={p.name_id}>
                        {p.full_name} ({p.phone_number})
                      </option>
                    ))}
                </select>
              </div>

              {!singleSendPartyId && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={singleSendCustomName}
                    onChange={(e) => setSingleSendCustomName(e.target.value)}
                    placeholder="Recipient Name"
                    className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                  <input
                    type="text"
                    value={singleSendCustomPhone}
                    onChange={(e) => setSingleSendCustomPhone(e.target.value)}
                    placeholder="10-digit Phone / +91..."
                    className="px-3 py-1.5 text-xs rounded-lg border border-border bg-background"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                  Caption / WhatsApp Message
                </label>
                <textarea
                  rows={4}
                  value={singleSendMessage}
                  onChange={(e) => setSingleSendMessage(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-border bg-background"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                disabled={singleSendBusy}
                onClick={() => handleSendSingleQuick(true)}
              >
                <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                Open in WhatsApp (wa.me)
              </Button>
              {isConnected && (
                <Button
                  size="sm"
                  disabled={singleSendBusy}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => handleSendSingleQuick(false)}
                >
                  {singleSendBusy ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Send Poster + Message
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
