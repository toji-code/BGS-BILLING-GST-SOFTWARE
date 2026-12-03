import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  History,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Pause,
  Play,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Send,
  Square,
  Trash2,
  Upload,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Button } from '../../components/ui/button';
import { usePartyStore } from '../../store/party.store';
import { useMarketingSharedStore } from '../../store/marketing.store';
import {
  InvoiceDispatchRow,
  MarketingCampaignRecord,
  PaymentReceiptDispatchRow,
  WhatsAppBulkProgressEvent,
  WhatsAppMediaPayload,
} from '../../types/marketing';
import { renderTemplateVariables } from './poster-presets';
import {
  buildInvoiceAttachmentHtml,
  buildPaymentReceiptAttachmentHtml,
} from './whatsapp-doc-pdf';
import {
  MarketingPageHeader,
  ScopedHistoryLogsPanel,
  useBusinessBranding,
  useMarketingToast,
  useWhatsAppLiveStatus,
} from './marketing-shared';

type BroadcastTab = 'bulk' | 'reminders' | 'documents' | 'logs';
type RecipientFilterMode = 'all' | 'customers' | 'suppliers' | 'with_phone' | 'receivables';
type DocumentFilterKind = 'invoices' | 'estimates' | 'payments';

interface CustomRecipientRow {
  tempId: string;
  name: string;
  phone: string;
}

export const BroadcastingDeskView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<BroadcastTab>('bulk');
  const waState = useWhatsAppLiveStatus();
  const { toast, showToast } = useMarketingToast();
  const branding = useBusinessBranding();
  const { parties, loadParties } = usePartyStore();

  const activePosterPngDataUrl = useMarketingSharedStore((s) => s.activePosterPngDataUrl);
  const activePosterCaption = useMarketingSharedStore((s) => s.activePosterCaption);

  // =========================================================================
  // Tab 3A: Custom & Bulk Message Broadcaster
  // =========================================================================
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const [recipientFilter, setRecipientFilter] = useState<RecipientFilterMode>('with_phone');
  const [partySearch, setPartySearch] = useState('');
  const [selectedPartyIds, setSelectedPartyIds] = useState<number[]>([]);
  const [customRecipients, setCustomRecipients] = useState<CustomRecipientRow[]>([]);
  const [newCustomName, setNewCustomName] = useState('');
  const [newCustomPhone, setNewCustomPhone] = useState('');
  const [campaignTitle, setCampaignTitle] = useState('Promotional WhatsApp Broadcast');
  const [messageTemplate, setMessageTemplate] = useState(
    'Hello {{party_name}},\n\nSpecial update from *{{company_name}}*! Reply or call {{phone}} to place an order.'
  );
  const [attachedMedia, setAttachedMedia] = useState<WhatsAppMediaPayload | null>(null);
  const [attachedPreviewUrl, setAttachedPreviewUrl] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<WhatsAppBulkProgressEvent | null>(null);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);

  // =========================================================================
  // Tab 3B & 3C: Receivables & Dispatch Documents
  // =========================================================================
  const [docKind, setDocKind] = useState<DocumentFilterKind>('invoices');
  const [docSearch, setDocSearch] = useState('');
  const [dispatchInvoices, setDispatchInvoices] = useState<InvoiceDispatchRow[]>([]);
  const [dispatchPayments, setDispatchPayments] = useState<PaymentReceiptDispatchRow[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDebtorIds, setSelectedDebtorIds] = useState<number[]>([]);
  const [phoneOverrideMap, setPhoneOverrideMap] = useState<Record<number, string>>({});

  // =========================================================================
  // Tab 3D: Campaigns Summary
  // =========================================================================
  const [campaigns, setCampaigns] = useState<MarketingCampaignRecord[]>([]);

  const loadDispatchData = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const [invRows, estRows, payRows, campRows] = await Promise.all([
        window.api.listMarketingDispatchInvoices({ txnTypes: [1, 101], limit: 200 }),
        window.api.listMarketingDispatchInvoices({ txnTypes: [27], limit: 150 }),
        window.api.listMarketingDispatchPayments({ limit: 200 }),
        window.api.listMarketingCampaigns(50),
      ]);
      const combined = [
        ...(Array.isArray(invRows) ? invRows : []),
        ...(Array.isArray(estRows) ? estRows : []),
      ];
      setDispatchInvoices(combined);
      setDispatchPayments(Array.isArray(payRows) ? payRows : []);
      setCampaigns(Array.isArray(campRows) ? campRows : []);
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    void loadParties();
    void loadDispatchData();
    const unsub = window.api.onWhatsAppBulkProgress((prog) => {
      setBulkProgress(prog);
      if (prog.status === 'COMPLETED' || prog.status === 'CANCELLED') {
        void loadDispatchData();
      }
    });
    return () => unsub();
  }, [loadParties, loadDispatchData]);

  // Preload active poster from shared store on first mount if available & nothing attached yet
  useEffect(() => {
    if (activePosterPngDataUrl && !attachedMedia) {
      setAttachedMedia({
        base64Data: activePosterPngDataUrl,
        mimeType: 'image/png',
        filename: 'poster-studio-design.png',
      });
      setAttachedPreviewUrl(activePosterPngDataUrl);
      if (activePosterCaption) setMessageTemplate(activePosterCaption);
    }
  }, [activePosterPngDataUrl, activePosterCaption, attachedMedia]);

  const filteredParties = useMemo(() => {
    const q = partySearch.trim().toLowerCase();
    return parties.filter((p) => {
      if (recipientFilter === 'customers' && p.name_type !== 1 && p.name_type !== 3) return false;
      if (recipientFilter === 'suppliers' && p.name_type !== 2 && p.name_type !== 3) return false;
      if (recipientFilter === 'with_phone' && !String(p.phone_number || '').trim()) return false;
      if (recipientFilter === 'receivables' && Number(p.amount || 0) <= 0.01) return false;
      if (!q) return true;
      return (
        String(p.full_name || '')
          .toLowerCase()
          .includes(q) || String(p.phone_number || '').includes(q)
      );
    });
  }, [parties, recipientFilter, partySearch]);

  const debtorsList = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return parties
      .filter((p) => Number(p.amount || 0) > 0.01)
      .filter(
        (p) =>
          !q ||
          String(p.full_name || '')
            .toLowerCase()
            .includes(q) ||
          String(p.phone_number || '').includes(q)
      )
      .sort((a, b) => Number(b.amount || 0) - Number(a.amount || 0));
  }, [parties, docSearch]);

  const visibleDocuments = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (docKind === 'payments') {
      return dispatchPayments.filter(
        (r) =>
          !q ||
          r.txn_ref_number_char.toLowerCase().includes(q) ||
          r.party_name.toLowerCase().includes(q) ||
          r.party_phone.includes(q)
      );
    }
    const targetTypes = docKind === 'estimates' ? [27] : [1, 101];
    return dispatchInvoices
      .filter((r) => targetTypes.includes(Number(r.txn_type)))
      .filter(
        (r) =>
          !q ||
          r.txn_ref_number_char.toLowerCase().includes(q) ||
          r.party_name.toLowerCase().includes(q) ||
          r.party_phone.includes(q)
      );
  }, [dispatchInvoices, dispatchPayments, docKind, docSearch]);

  const renderForRecipient = useCallback(
    (name: string, balance = 0) =>
      renderTemplateVariables(messageTemplate, {
        partyName: name,
        companyName: branding.businessName,
        phone: branding.businessPhone,
        balanceDue: balance,
        offerHeadline: campaignTitle,
        couponCode: '',
      }),
    [messageTemplate, branding.businessName, branding.businessPhone, campaignTitle]
  );

  const handlePullActivePoster = () => {
    if (!activePosterPngDataUrl) {
      showToast(
        'info',
        'Design or preview a poster on the Poster Studio page first, then pull it here.'
      );
      return;
    }
    setAttachedMedia({
      base64Data: activePosterPngDataUrl,
      mimeType: 'image/png',
      filename: 'poster-studio.png',
    });
    setAttachedPreviewUrl(activePosterPngDataUrl);
    if (activePosterCaption) setMessageTemplate(activePosterCaption);
    showToast('success', 'Pulled latest poster & caption from Poster Studio!');
  };

  const handleAttachUpiQr = async () => {
    const upi = branding.effectiveUpi.upiId;
    if (!upi) {
      showToast('error', 'Configure a Business UPI ID under Cash & Bank → Business UPI ID first.');
      return;
    }
    const uri = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(
      branding.businessName
    )}&cu=INR`;
    const qrUrl = await QRCode.toDataURL(uri, {
      width: 480,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    });
    setAttachedMedia({
      base64Data: qrUrl,
      mimeType: 'image/png',
      filename: `upi-qr-${upi}.png`,
    });
    setAttachedPreviewUrl(qrUrl);
    showToast('success', `Attached Business UPI QR (${upi})`);
  };

  const handleUploadAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const mime = file.type || 'application/octet-stream';
        setAttachedMedia({
          base64Data: reader.result,
          mimeType: mime,
          filename: file.name,
        });
        setAttachedPreviewUrl(mime.startsWith('image/') ? reader.result : null);
        showToast('success', `Attached ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCustomPhone = () => {
    const digits = newCustomPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      showToast('error', 'Enter a valid 10+ digit WhatsApp number.');
      return;
    }
    setCustomRecipients((prev) => [
      ...prev,
      {
        tempId: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: newCustomName.trim() || `Customer (${digits.slice(-4)})`,
        phone: newCustomPhone.trim(),
      },
    ]);
    setNewCustomName('');
    setNewCustomPhone('');
  };

  const handleSendSingleBroadcaster = async (
    partyId: number | null,
    name: string,
    phone: string,
    balance = 0
  ) => {
    if (!phone || phone.replace(/\D/g, '').length < 10) {
      showToast('error', `Invalid phone number for ${name}`);
      return;
    }
    setRowBusyId(`single-${partyId || phone}`);
    try {
      const rendered = renderForRecipient(name, balance);
      if (waState.status === 'CONNECTED') {
        const res = await window.api.sendWhatsAppMessage({
          partyId,
          partyName: name,
          phoneNumber: phone,
          message: rendered,
          messageType: attachedMedia ? 'PROMO_POSTER' : 'CUSTOM_BROADCAST',
          refNumber: campaignTitle.slice(0, 30),
          media: attachedMedia,
        });
        showToast(
          res.success ? 'success' : 'error',
          res.success ? `Sent to ${name}` : res.error || 'Send failed'
        );
      } else {
        const res = await window.api.openWhatsAppFallback({
          partyId,
          partyName: name,
          phoneNumber: phone,
          message: rendered,
          messageType: 'CUSTOM_BROADCAST',
        });
        showToast(
          res.success ? 'info' : 'error',
          res.success ? `Opened wa.me for ${name}` : res.error || 'Invalid phone'
        );
      }
    } finally {
      setRowBusyId(null);
    }
  };

  const handleStartBulkCampaign = async () => {
    if (waState.status !== 'CONNECTED') {
      showToast('error', 'Pair WhatsApp on WhatsApp Connect before launching bulk queues.');
      return;
    }

    const partyRecips = parties
      .filter((p) => selectedPartyIds.includes(Number(p.name_id)))
      .map((p) => ({
        partyId: Number(p.name_id || 0),
        partyName: p.full_name,
        phoneNumber: p.phone_number || '',
        balance: Number(p.amount || 0),
        renderedMessage: renderForRecipient(p.full_name, Number(p.amount || 0)),
      }));

    const customRecips = customRecipients.map((c) => ({
      partyId: null,
      partyName: c.name,
      phoneNumber: c.phone,
      balance: 0,
      renderedMessage: renderForRecipient(c.name, 0),
    }));

    const combined = [...partyRecips, ...customRecips];
    if (combined.length === 0) {
      showToast('error', 'Select at least 1 party or add a custom phone number.');
      return;
    }

    const res = await window.api.sendWhatsAppBulk({
      campaignTitle: campaignTitle.trim() || 'WhatsApp Broadcast',
      category: attachedMedia ? 'PROMO_POSTER' : 'CUSTOM_BROADCAST',
      messageType: attachedMedia ? 'PROMO_POSTER' : 'CUSTOM_BROADCAST',
      messageTemplate,
      recipients: combined,
      media: attachedMedia,
    });

    if (res.success) {
      showToast(
        'success',
        `Started bulk queue for ${combined.length} recipients with human anti-ban pacing.`
      );
    } else {
      showToast('error', res.error || 'Could not launch campaign.');
    }
  };

  // =========================================================================
  // Payment Reminder Dispatch (+ Prefilled UPI QR)
  // =========================================================================
  const handleSendPaymentReminder = async (party: any, viaFallback = false) => {
    const phone = party.phone_number || '';
    const due = Number(party.amount || 0);
    if (!phone || phone.replace(/\D/g, '').length < 10) {
      showToast('error', `${party.full_name} has no valid phone number saved.`);
      return;
    }

    const upiId = branding.effectiveUpi.upiId;
    const msg = `Dear *${party.full_name}*,\n\nGentle payment reminder from *${branding.businessName}*.\nOutstanding Receivable Balance: *₹${due.toLocaleString('en-IN', { minimumFractionDigits: 2 })}*\n${
      upiId
        ? `\nPay effortlessly via UPI ID: *${upiId}* (or scan the attached exact-amount QR code).`
        : ''
    }\nFor billing queries, call ${branding.businessPhone || 'us'}. Thank you!`;

    setRowBusyId(`rem-${party.name_id}`);
    try {
      if (viaFallback || waState.status !== 'CONNECTED') {
        const res = await window.api.openWhatsAppFallback({
          partyId: party.name_id,
          partyName: party.full_name,
          phoneNumber: phone,
          message: msg,
          messageType: 'PAYMENT_REMINDER',
          refNumber: `DUE-${due.toFixed(0)}`,
        });
        showToast(
          res.success ? 'info' : 'error',
          res.success ? `Opened wa.me payment reminder for ${party.full_name}` : res.error || 'Error'
        );
        return;
      }

      let media: WhatsAppMediaPayload | null = null;
      if (upiId) {
        const uri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
          branding.businessName
        )}&am=${due.toFixed(2)}&tn=${encodeURIComponent(
          `Payment ${party.full_name.slice(0, 20)}`
        )}&cu=INR`;
        const qrDataUrl = await QRCode.toDataURL(uri, { width: 420, margin: 2 });
        media = {
          base64Data: qrDataUrl,
          mimeType: 'image/png',
          filename: `pay-upi-${due.toFixed(0)}.png`,
        };
      }

      const res = await window.api.sendWhatsAppMessage({
        partyId: party.name_id,
        partyName: party.full_name,
        phoneNumber: phone,
        message: msg,
        messageType: 'PAYMENT_REMINDER',
        refNumber: `DUE-${due.toFixed(0)}`,
        media,
      });
      showToast(
        res.success ? 'success' : 'error',
        res.success
          ? `Sent reminder${media ? ' + UPI QR' : ''} to ${party.full_name}`
          : res.error || 'Send failed'
      );
    } finally {
      setRowBusyId(null);
    }
  };

  const handleBulkRemindDebtors = async () => {
    const targets = debtorsList.filter(
      (d) =>
        (selectedDebtorIds.length === 0 || selectedDebtorIds.includes(Number(d.name_id))) &&
        String(d.phone_number || '').replace(/\D/g, '').length >= 10
    );
    if (targets.length === 0) {
      showToast('error', 'No selected debtors have valid 10-digit WhatsApp numbers.');
      return;
    }
    if (waState.status !== 'CONNECTED') {
      showToast('error', 'Connect WhatsApp via QR first for automated bulk payment reminders.');
      return;
    }

    const upiId = branding.effectiveUpi.upiId;
    const res = await window.api.sendWhatsAppBulk({
      campaignTitle: 'Receivable Payment Reminders',
      category: 'PAYMENT_REMINDER',
      messageType: 'PAYMENT_REMINDER',
      messageTemplate:
        'Reminder: ₹{{balance_due}} receivable balance at {{company_name}}.',
      recipients: targets.map((p) => {
        const due = Number(p.amount || 0);
        return {
          partyId: p.name_id,
          partyName: p.full_name,
          phoneNumber: p.phone_number || '',
          balance: due,
          renderedMessage: `Dear *${p.full_name}*,\n\nFriendly payment reminder from *${branding.businessName}*.\nPending Receivable: *₹${due.toLocaleString('en-IN', { minimumFractionDigits: 2 })}*\n${
            upiId ? `Pay via UPI: *${upiId}*\n` : ''
          }Thank you for your business!`,
          refNumber: `DUE-${due.toFixed(0)}`,
        };
      }),
    });

    if (res.success) {
      showToast(
        'success',
        `Queued ${targets.length} automated payment reminders with anti-ban spacing.`
      );
      setActiveTab('bulk');
    } else {
      showToast('error', res.error || 'Could not queue reminders.');
    }
  };

  // =========================================================================
  // Dispatch Invoice / Estimate / Payment Receipt PDF
  // =========================================================================
  const handleSendInvoicePdf = async (row: InvoiceDispatchRow, viaFallback = false) => {
    const targetPhone = phoneOverrideMap[row.txn_id] ?? row.party_phone;
    if (!targetPhone || targetPhone.replace(/\D/g, '').length < 10) {
      showToast('error', `Enter a 10-digit phone number for ${row.txn_ref_number_char}.`);
      return;
    }

    const docLabel =
      Number(row.txn_type) === 27
        ? 'Estimate / Quotation'
        : Number(row.txn_type) === 101
          ? 'POS Bill'
          : 'Tax Invoice';

    const caption = `Hello *${row.party_name}*,\n\nPlease find attached *${docLabel} ${row.txn_ref_number_char}* dated ${row.txn_date} from *${branding.businessName}*.\nTotal Amount: *₹${row.txn_total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}*${
      row.txn_balance_amount > 0.01
        ? `\nBalance Due: ₹${row.txn_balance_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
        : '\nStatus: Paid ✓'
    }\n\nThank you for your business!`;

    setRowBusyId(`inv-${row.txn_id}`);
    try {
      if (viaFallback || waState.status !== 'CONNECTED') {
        const res = await window.api.openWhatsAppFallback({
          partyId: row.party_id,
          partyName: row.party_name,
          phoneNumber: targetPhone,
          message: caption,
          messageType: 'INVOICE_PDF',
          refNumber: row.txn_ref_number_char,
        });
        showToast(
          res.success ? 'info' : 'error',
          res.success ? `Opened wa.me for ${row.txn_ref_number_char}` : res.error || 'Error'
        );
        return;
      }

      const fullTxnRes = await window.api.getSalesTransaction(row.txn_id);
      const html = await buildInvoiceAttachmentHtml({
        transaction: fullTxnRes || row,
        companyName: branding.businessName,
        companyPhone: branding.businessPhone,
        companyGstin: branding.businessGstin,
        companyAddress: branding.businessAddress,
        companyState: branding.businessState,
        upiId: branding.effectiveUpi.upiId,
        logoDataUrl: branding.logoDataUrl,
      });

      const res = await window.api.sendWhatsAppInvoicePdf({
        htmlContent: html,
        fileName: row.txn_ref_number_char,
        partyId: row.party_id,
        partyName: row.party_name,
        phoneNumber: targetPhone,
        message: caption,
        refNumber: row.txn_ref_number_char,
        messageType: 'INVOICE_PDF',
      });
      showToast(
        res.success ? 'success' : 'error',
        res.success
          ? `Sent ${row.txn_ref_number_char}.pdf to ${row.party_name}!`
          : res.error || 'PDF dispatch failed.'
      );
    } finally {
      setRowBusyId(null);
    }
  };

  const handleSendPaymentReceiptPdf = async (
    row: PaymentReceiptDispatchRow,
    viaFallback = false
  ) => {
    const targetPhone = phoneOverrideMap[row.txn_id] ?? row.party_phone;
    if (!targetPhone || targetPhone.replace(/\D/g, '').length < 10) {
      showToast('error', `Enter a 10-digit phone number for ${row.txn_ref_number_char}.`);
      return;
    }

    const voucherLabel = row.txn_type === 3 ? 'Payment Receipt' : 'Payment Advice';
    const caption = `Dear *${row.party_name}*,\n\n*${voucherLabel} (${row.txn_ref_number_char})* from *${branding.businessName}*.\nDate: ${row.txn_date}\nAmount: *₹${row.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}* (${row.payment_mode})\n\nThank you!`;

    setRowBusyId(`pay-${row.txn_id}`);
    try {
      if (viaFallback || waState.status !== 'CONNECTED') {
        const res = await window.api.openWhatsAppFallback({
          partyId: row.party_id,
          partyName: row.party_name,
          phoneNumber: targetPhone,
          message: caption,
          messageType: 'PAYMENT_RECEIPT',
          refNumber: row.txn_ref_number_char,
        });
        showToast(
          res.success ? 'info' : 'error',
          res.success ? `Opened wa.me for ${row.txn_ref_number_char}` : res.error || 'Error'
        );
        return;
      }

      const html = await buildPaymentReceiptAttachmentHtml({
        payment: row,
        companyName: branding.businessName,
        companyPhone: branding.businessPhone,
        companyGstin: branding.businessGstin,
        companyAddress: branding.businessAddress,
      });

      const res = await window.api.sendWhatsAppInvoicePdf({
        htmlContent: html,
        fileName: row.txn_ref_number_char,
        partyId: row.party_id,
        partyName: row.party_name,
        phoneNumber: targetPhone,
        message: caption,
        refNumber: row.txn_ref_number_char,
        messageType: 'PAYMENT_RECEIPT',
      });
      showToast(
        res.success ? 'success' : 'error',
        res.success
          ? `Sent ${row.txn_ref_number_char}.pdf to ${row.party_name}`
          : res.error || 'Receipt PDF failed.'
      );
    } finally {
      setRowBusyId(null);
    }
  };

  const totalSelectedCount = selectedPartyIds.length + customRecipients.length;
  const firstPreviewName =
    parties.find((p) => selectedPartyIds.includes(Number(p.name_id)))?.full_name ||
    customRecipients[0]?.name ||
    filteredParties[0]?.full_name ||
    'Sample Customer';
  const firstPreviewBalance =
    Number(
      parties.find((p) => selectedPartyIds.includes(Number(p.name_id)))?.amount ??
        filteredParties[0]?.amount ??
        0
    ) || 0;

  return (
    <div className="p-5 max-w-[1600px] mx-auto space-y-4">
      <MarketingPageHeader
        title="Broadcasting, Invoices & Payment Desk"
        subtitle="Send personalized WhatsApp bulk campaigns with anti-ban spacing, prefilled UPI receivable reminders, GST Invoice PDFs & Payment Receipts."
        icon={<Megaphone className="w-5 h-5" />}
        waState={waState}
        toast={toast}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        tabs={[
          {
            id: 'bulk',
            label: 'Custom & Bulk Broadcaster',
            icon: <Users className="w-3.5 h-3.5" />,
          },
          {
            id: 'reminders',
            label: 'Receivable Reminders (+ UPI QR)',
            badge: debtorsList.length,
            icon: <Wallet className="w-3.5 h-3.5" />,
          },
          {
            id: 'documents',
            label: 'Invoices, Estimates & Receipts',
            badge: dispatchInvoices.length + dispatchPayments.length,
            icon: <FileText className="w-3.5 h-3.5" />,
          },
          {
            id: 'logs',
            label: 'Broadcast & Dispatch Logs',
            icon: <History className="w-3.5 h-3.5" />,
          },
        ]}
      />

      {/* =====================================================================
          TAB 3A: Custom & Bulk Message Broadcaster
      ===================================================================== */}
      {activeTab === 'bulk' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Party & Custom Phone Selector */}
          <div className="lg:col-span-6 bg-surface-card border border-border rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-text-primary">
                  Step 1 — Select Recipients ({totalSelectedCount} selected)
                </h2>
                <p className="text-[11px] text-text-muted">
                  Pick from SQLite ledger (`kb_names`) or add one-off custom phone numbers below.
                </p>
              </div>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setSelectedPartyIds(
                      filteredParties
                        .filter((p) => String(p.phone_number || '').trim().length > 0 && p.name_id != null)
                        .map((p) => Number(p.name_id))
                    )
                  }
                >
                  Select Filtered ({filteredParties.length})
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedPartyIds([]);
                    setCustomRecipients([]);
                  }}
                >
                  Clear
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'All Parties'],
                  ['customers', 'Customers Only'],
                  ['suppliers', 'Suppliers Only'],
                  ['with_phone', 'With Phone #'],
                  ['receivables', 'Receivables Due > ₹0'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setRecipientFilter(mode)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    recipientFilter === mode
                      ? 'bg-primary text-white'
                      : 'bg-surface border border-border text-text-secondary'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={partySearch}
                onChange={(e) => setPartySearch(e.target.value)}
                placeholder="Search party name or phone number..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-surface border border-border rounded-lg"
              />
            </div>

            <div className="border border-border rounded-lg overflow-hidden max-h-72 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-surface border-b border-border text-[10px] uppercase text-text-muted sticky top-0">
                  <tr>
                    <th className="py-2 px-3 w-8" />
                    <th className="py-2 px-2">Party Name</th>
                    <th className="py-2 px-2">Phone</th>
                    <th className="py-2 px-2 text-right">Balance</th>
                    <th className="py-2 px-3 text-right">Quick</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredParties.map((p) => {
                    const pid = Number(p.name_id || 0);
                    const checked = selectedPartyIds.includes(pid);
                    const bal = Number(p.amount || 0);
                    return (
                      <tr key={pid} className="hover:bg-surface-hover/50">
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedPartyIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== pid)
                                  : [...prev, pid]
                              )
                            }
                          />
                        </td>
                        <td className="py-2 px-2 font-semibold text-text-primary">{p.full_name}</td>
                        <td className="py-2 px-2 font-mono text-[11px] text-text-secondary">
                          {p.phone_number || <span className="text-rose-500">No Phone</span>}
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-semibold ${
                            bal > 0 ? 'text-emerald-600' : 'text-text-muted'
                          }`}
                        >
                          ₹{Math.abs(bal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}{' '}
                          {bal > 0 ? 'Dr' : bal < 0 ? 'Cr' : ''}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={rowBusyId === `single-${pid}`}
                            onClick={() =>
                              void handleSendSingleBroadcaster(
                                pid || null,
                                p.full_name,
                                p.phone_number || '',
                                bal
                              )
                            }
                          >
                            Send
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Arbitrary Custom Numbers Input */}
            <div className="border-t border-border pt-3 space-y-2">
              <div className="text-xs font-bold text-text-primary flex items-center gap-1.5">
                <UserPlus className="w-3.5 h-3.5 text-primary" /> Add Non-Ledger / Custom Phone
                Numbers
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCustomName}
                  onChange={(e) => setNewCustomName(e.target.value)}
                  placeholder="Name (optional)"
                  className="w-40 px-2.5 py-1.5 text-xs bg-surface border border-border rounded-lg"
                />
                <input
                  type="text"
                  value={newCustomPhone}
                  onChange={(e) => setNewCustomPhone(e.target.value)}
                  placeholder="10-digit WhatsApp number"
                  className="flex-1 px-2.5 py-1.5 text-xs bg-surface border border-border rounded-lg"
                />
                <Button size="sm" variant="outline" onClick={handleAddCustomPhone}>
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add
                </Button>
              </div>
              {customRecipients.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {customRecipients.map((cr) => (
                    <span
                      key={cr.tempId}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-bold"
                    >
                      {cr.name} ({cr.phone})
                      <button
                        type="button"
                        onClick={() =>
                          setCustomRecipients((prev) => prev.filter((x) => x.tempId !== cr.tempId))
                        }
                        className="hover:text-rose-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Compose Message, Media Attachment & Queue Control */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-surface-card border border-border rounded-xl p-4 shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold text-text-primary">
                Step 2 — Compose Message & Media Attachment
              </h2>

              <input
                type="text"
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                placeholder="Campaign Title"
                className="w-full px-3 py-1.5 text-xs bg-surface border border-border rounded-lg font-semibold"
              />

              <div className="flex flex-wrap gap-1.5">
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
                    type="button"
                    onClick={() => setMessageTemplate((t) => `${t} ${token}`)}
                    className="px-2 py-0.5 rounded-md bg-primary/10 text-primary font-mono text-[11px] font-bold hover:bg-primary/20"
                  >
                    +{token}
                  </button>
                ))}
              </div>

              <textarea
                rows={4}
                value={messageTemplate}
                onChange={(e) => setMessageTemplate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-surface border border-border rounded-lg"
              />

              {/* Live Personalized Preview */}
              <div className="rounded-lg bg-emerald-500/5 border border-emerald-500/20 p-3 text-xs space-y-1">
                <div className="text-[10px] font-extrabold uppercase text-emerald-600">
                  Live Preview For: {firstPreviewName}
                </div>
                <div className="whitespace-pre-wrap text-text-secondary">
                  {renderForRecipient(firstPreviewName, firstPreviewBalance)}
                </div>
              </div>

              {/* Attachment Bar */}
              <div className="border-t border-border pt-3 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={handlePullActivePoster}>
                    <ImageIcon className="w-3.5 h-3.5 mr-1.5" /> Pull Active Poster
                  </Button>
                  <input
                    ref={mediaInputRef}
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={handleUploadAttachment}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => mediaInputRef.current?.click()}
                  >
                    <Upload className="w-3.5 h-3.5 mr-1.5" /> Upload Image / PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => void handleAttachUpiQr()}>
                    <QrCode className="w-3.5 h-3.5 mr-1.5" /> Attach UPI QR
                  </Button>
                  {attachedMedia && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setAttachedMedia(null);
                        setAttachedPreviewUrl(null);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1 text-rose-500" /> Remove
                    </Button>
                  )}
                </div>

                {attachedMedia && (
                  <div className="flex items-center gap-3 p-2.5 rounded-lg bg-surface border border-border">
                    {attachedPreviewUrl && (
                      <img
                        src={attachedPreviewUrl}
                        alt="Attached preview"
                        className="w-14 h-14 object-cover rounded border border-border"
                      />
                    )}
                    <div className="min-w-0 text-xs">
                      <div className="font-bold text-text-primary truncate">
                        {attachedMedia.filename}
                      </div>
                      <div className="text-[11px] text-text-muted">{attachedMedia.mimeType}</div>
                    </div>
                  </div>
                )}
              </div>

              <Button
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => void handleStartBulkCampaign()}
                disabled={totalSelectedCount === 0}
              >
                <Send className="w-4 h-4 mr-2" />
                Launch Bulk WhatsApp Broadcast ({totalSelectedCount} Recipients)
              </Button>
            </div>

            {/* Live Bulk Queue Progress Monitor */}
            {bulkProgress && (
              <div className="bg-surface-card border border-border rounded-xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-extrabold text-text-primary flex items-center gap-2">
                    {bulkProgress.status === 'RUNNING' && (
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    )}
                    Campaign Queue: {bulkProgress.status}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {bulkProgress.status === 'RUNNING' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void window.api.pauseWhatsAppBulk()}
                      >
                        <Pause className="w-3.5 h-3.5 mr-1" /> Pause
                      </Button>
                    )}
                    {bulkProgress.status === 'PAUSED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void window.api.resumeWhatsAppBulk()}
                      >
                        <Play className="w-3.5 h-3.5 mr-1" /> Resume
                      </Button>
                    )}
                    {(bulkProgress.status === 'RUNNING' || bulkProgress.status === 'PAUSED') && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void window.api.cancelWhatsAppBulk()}
                      >
                        <Square className="w-3.5 h-3.5 mr-1" /> Stop
                      </Button>
                    )}
                  </div>
                </div>

                <div className="w-full h-2.5 bg-surface rounded-full overflow-hidden border border-border">
                  <div
                    className="h-full bg-emerald-500 transition-all"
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

                <div className="grid grid-cols-4 gap-2 text-center text-xs">
                  <div className="p-2 rounded bg-emerald-500/10 text-emerald-600 font-bold">
                    Sent: {bulkProgress.sent}
                  </div>
                  <div className="p-2 rounded bg-rose-500/10 text-rose-600 font-bold">
                    Failed: {bulkProgress.failed}
                  </div>
                  <div className="p-2 rounded bg-amber-500/10 text-amber-600 font-bold">
                    Skipped: {bulkProgress.skipped}
                  </div>
                  <div className="p-2 rounded bg-surface border border-border font-bold">
                    Left: {bulkProgress.remaining}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3B: Receivable Payment Reminders (+ Exact Amount UPI QR)
      ===================================================================== */}
      {activeTab === 'reminders' && (
        <div className="bg-surface-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-text-primary">
                Receivable Debtors Ledger (`kb_names` Balance &gt; ₹0)
              </h2>
              <p className="text-[11px] text-text-muted">
                Active Business UPI:{' '}
                <strong className="text-primary">
                  {branding.effectiveUpi.upiId || 'Not configured yet (add under Business UPI ID)'}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="Search debtor or phone..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-surface border border-border rounded-lg w-56"
                />
              </div>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => void handleBulkRemindDebtors()}
              >
                <Send className="w-3.5 h-3.5 mr-1.5" />
                Bulk Remind ({selectedDebtorIds.length || debtorsList.length})
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-surface border-b border-border text-[11px] uppercase text-text-muted sticky top-0">
                <tr>
                  <th className="py-2.5 px-4 w-10">
                    <input
                      type="checkbox"
                      checked={
                        debtorsList.length > 0 && selectedDebtorIds.length === debtorsList.length
                      }
                      onChange={(e) =>
                        setSelectedDebtorIds(
                          e.target.checked
                            ? debtorsList.map((d) => Number(d.name_id)).filter((id) => id > 0)
                            : []
                        )
                      }
                    />
                  </th>
                  <th className="py-2.5 px-3 font-bold">Customer Name</th>
                  <th className="py-2.5 px-3 font-bold">Phone</th>
                  <th className="py-2.5 px-3 font-bold">State / City</th>
                  <th className="py-2.5 px-3 font-bold text-right">Receivable Due (₹)</th>
                  <th className="py-2.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {debtorsList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-text-muted">
                      No pending customer receivables found in SQLite.
                    </td>
                  </tr>
                ) : (
                  debtorsList.map((p) => {
                    const pid = Number(p.name_id || 0);
                    const checked = selectedDebtorIds.includes(pid);
                    return (
                      <tr key={pid} className="hover:bg-surface-hover/50">
                        <td className="py-2.5 px-4">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedDebtorIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== pid)
                                  : [...prev, pid]
                              )
                            }
                          />
                        </td>
                        <td className="py-2.5 px-3 font-bold text-text-primary">{p.full_name}</td>
                        <td className="py-2.5 px-3 font-mono text-text-secondary">
                          {p.phone_number || <span className="text-rose-500">No Phone</span>}
                        </td>
                        <td className="py-2.5 px-3 text-text-muted">{p.name_state || '—'}</td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-rose-600">
                          ₹
                          {Number(p.amount || 0).toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            disabled={rowBusyId === `rem-${p.name_id}`}
                            onClick={() => void handleSendPaymentReminder(p, false)}
                          >
                            {rowBusyId === `rem-${p.name_id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            ) : (
                              <QrCode className="w-3.5 h-3.5 mr-1" />
                            )}
                            Send Reminder + UPI QR
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleSendPaymentReminder(p, true)}
                          >
                            <ExternalLink className="w-3.5 h-3.5 mr-1" /> wa.me
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3C: Invoices, Estimates & Payment Receipts Desk
      ===================================================================== */}
      {activeTab === 'documents' && (
        <div className="bg-surface-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setDocKind('invoices')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                  docKind === 'invoices'
                    ? 'bg-primary text-white'
                    : 'bg-surface border border-border text-text-secondary'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Sale Invoices & POS Bills (
                {dispatchInvoices.filter((d) => d.txn_type === 1 || d.txn_type === 101).length})
              </button>
              <button
                type="button"
                onClick={() => setDocKind('estimates')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                  docKind === 'estimates'
                    ? 'bg-primary text-white'
                    : 'bg-surface border border-border text-text-secondary'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Estimates / Quotations (
                {dispatchInvoices.filter((d) => d.txn_type === 27).length})
              </button>
              <button
                type="button"
                onClick={() => setDocKind('payments')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                  docKind === 'payments'
                    ? 'bg-primary text-white'
                    : 'bg-surface border border-border text-text-secondary'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" />
                Payment Receipts ({dispatchPayments.length})
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="Search bill #, customer, phone..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-surface border border-border rounded-lg w-56"
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void loadDispatchData()}
                disabled={loadingDocs}
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1 ${loadingDocs ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-surface border-b border-border text-[11px] uppercase text-text-muted sticky top-0">
                <tr>
                  <th className="py-2.5 px-4 font-bold">Doc # & Type</th>
                  <th className="py-2.5 px-3 font-bold">Date</th>
                  <th className="py-2.5 px-3 font-bold">Party</th>
                  <th className="py-2.5 px-3 font-bold">WhatsApp Phone</th>
                  <th className="py-2.5 px-3 font-bold text-right">Amount</th>
                  <th className="py-2.5 px-4 font-bold text-right">Dispatch PDF / WA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleDocuments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-text-muted">
                      No matching vouchers recorded in SQLite.
                    </td>
                  </tr>
                ) : docKind === 'payments' ? (
                  (visibleDocuments as PaymentReceiptDispatchRow[]).map((pay) => {
                    const effectivePhone = phoneOverrideMap[pay.txn_id] ?? pay.party_phone;
                    return (
                      <tr key={pay.txn_id} className="hover:bg-surface-hover/50">
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-text-primary">
                            {pay.txn_ref_number_char}
                          </div>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600">
                            {pay.txn_type === 3 ? 'PAYMENT-IN' : 'PAYMENT-OUT'} ({pay.payment_mode})
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-text-muted">
                          {pay.txn_date}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-text-primary">
                          {pay.party_name}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={effectivePhone}
                            onChange={(e) =>
                              setPhoneOverrideMap((m) => ({
                                ...m,
                                [pay.txn_id]: e.target.value,
                              }))
                            }
                            placeholder="Enter 10-digit phone"
                            className="px-2 py-1 text-xs bg-surface border border-border rounded font-mono w-36"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-text-primary">
                          ₹
                          {pay.total_amount.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            disabled={rowBusyId === `pay-${pay.txn_id}`}
                            onClick={() => void handleSendPaymentReceiptPdf(pay, false)}
                          >
                            {rowBusyId === `pay-${pay.txn_id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            ) : (
                              <Send className="w-3.5 h-3.5 mr-1" />
                            )}
                            Send Receipt PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleSendPaymentReceiptPdf(pay, true)}
                          >
                            wa.me
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  (visibleDocuments as InvoiceDispatchRow[]).map((inv) => {
                    const effectivePhone = phoneOverrideMap[inv.txn_id] ?? inv.party_phone;
                    return (
                      <tr key={inv.txn_id} className="hover:bg-surface-hover/50">
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="font-bold text-text-primary">
                            {inv.txn_ref_number_char}
                          </div>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              inv.txn_type === 101
                                ? 'bg-amber-500/15 text-amber-600'
                                : inv.txn_type === 27
                                  ? 'bg-indigo-500/15 text-indigo-600'
                                  : 'bg-blue-500/15 text-blue-600'
                            }`}
                          >
                            {inv.txn_type === 101
                              ? 'POS BILL'
                              : inv.txn_type === 27
                                ? 'ESTIMATE'
                                : 'SALE INVOICE'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-text-muted">
                          {inv.txn_date}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-text-primary">
                          {inv.party_name}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={effectivePhone}
                            onChange={(e) =>
                              setPhoneOverrideMap((m) => ({
                                ...m,
                                [inv.txn_id]: e.target.value,
                              }))
                            }
                            placeholder="Enter 10-digit phone"
                            className="px-2 py-1 text-xs bg-surface border border-border rounded font-mono w-36"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="font-extrabold text-text-primary">
                            ₹
                            {inv.txn_total_amount.toLocaleString('en-IN', {
                              minimumFractionDigits: 2,
                            })}
                          </div>
                          {inv.txn_balance_amount > 0.01 && (
                            <div className="text-[10px] text-rose-500 font-semibold">
                              Due: ₹{inv.txn_balance_amount.toLocaleString('en-IN')}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-2">
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            disabled={rowBusyId === `inv-${inv.txn_id}`}
                            onClick={() => void handleSendInvoicePdf(inv, false)}
                          >
                            {rowBusyId === `inv-${inv.txn_id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                            ) : (
                              <Send className="w-3.5 h-3.5 mr-1" />
                            )}
                            Send PDF
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleSendInvoicePdf(inv, true)}
                          >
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
        </div>
      )}

      {/* =====================================================================
          TAB 3D: Broadcast & Dispatch Logs (Scoped)
      ===================================================================== */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          {campaigns.length > 0 && (
            <div className="bg-surface-card border border-border rounded-xl p-4 shadow-sm space-y-2.5">
              <div className="text-xs font-extrabold text-text-primary">
                Recent Bulk Campaigns ({campaigns.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {campaigns.slice(0, 6).map((c) => (
                  <div
                    key={c.campaign_id}
                    className="p-3 rounded-lg bg-surface border border-border text-xs space-y-1"
                  >
                    <div className="font-bold text-text-primary truncate">{c.title}</div>
                    <div className="text-[10px] text-text-muted">{c.created_at}</div>
                    <div className="flex items-center justify-between text-[11px] font-bold pt-1">
                      <span className="text-emerald-600">
                        Sent: {c.sent_count}/{c.total_recipients}
                      </span>
                      <span className="text-text-secondary">{c.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <ScopedHistoryLogsPanel
            title="Broadcasting & Document Dispatch History"
            subtitle="Scoped strictly to Bulk Broadcasts, Payment Reminders, GST Invoice PDFs & Payment Receipts."
            messageTypes={[
              'PROMO_POSTER',
              'CUSTOM_BROADCAST',
              'INVOICE_PDF',
              'PAYMENT_REMINDER',
              'PAYMENT_RECEIPT',
              'STORE_CONFIRMATION',
            ]}
            typeLabels={{
              PROMO_POSTER: 'Poster Broadcast',
              CUSTOM_BROADCAST: 'Custom Broadcast',
              INVOICE_PDF: 'Invoice / Estimate PDF',
              PAYMENT_REMINDER: 'Payment Reminder',
              PAYMENT_RECEIPT: 'Payment Receipt PDF',
              STORE_CONFIRMATION: 'Order Confirmation',
            }}
          />
        </div>
      )}
    </div>
  );
};
