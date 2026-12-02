export type WhatsAppConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'QR_READY'
  | 'AUTHENTICATED'
  | 'CONNECTED'
  | 'ERROR';

export interface WhatsAppSessionState {
  status: WhatsAppConnectionStatus;
  phoneNumber: string;
  pushName: string;
  qrDataUrl: string | null;
  lastError: string | null;
  browserDetected: string | null;
  connectedAt: string | null;
}

export type MarketingMessageType =
  | 'PROMO_POSTER'
  | 'INVOICE_PDF'
  | 'PAYMENT_REMINDER'
  | 'PAYMENT_RECEIPT'
  | 'LEDGER_STATEMENT'
  | 'REPORT_PDF'
  | 'TRANSFER_CHALLAN';

export interface WhatsAppMediaPayload {
  base64Data: string; // Base64 without data URL prefix (or full data URL, sanitized in service)
  mimeType: string; // e.g. 'image/png' | 'application/pdf'
  filename: string;
}

export interface WhatsAppSendSingleRequest {
  partyId?: number | null;
  partyName: string;
  phoneNumber: string;
  message: string;
  messageType?: MarketingMessageType;
  refNumber?: string;
  campaignId?: number | null;
  media?: WhatsAppMediaPayload | null;
}

export interface WhatsAppBulkRecipient {
  partyId?: number | null;
  partyName: string;
  phoneNumber: string;
  balance?: number;
  renderedMessage: string;
  refNumber?: string;
}

export interface WhatsAppSendBulkRequest {
  campaignTitle: string;
  category?: string;
  messageType?: MarketingMessageType;
  refNumber?: string;
  messageTemplate: string;
  posterConfigJson?: string;
  recipients: WhatsAppBulkRecipient[];
  media?: WhatsAppMediaPayload | null;
  minDelayMs?: number; // Default 3000ms anti-ban
  maxDelayMs?: number; // Default 7000ms anti-ban
}

export interface WhatsAppBulkProgressEvent {
  jobId: string;
  campaignId: number;
  status: 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'CANCELLED' | 'ERROR';
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  remaining: number;
  currentPartyName: string;
  currentPhone: string;
  lastLog?: {
    partyId?: number | null;
    partyName: string;
    phoneNumber: string;
    status: 'SENT' | 'FAILED' | 'SKIPPED';
    errorMessage?: string;
  };
}

export interface MarketingCampaignRecord {
  campaign_id: number;
  title: string;
  category: string;
  message_text: string;
  poster_config_json: string;
  poster_image_path: string;
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  status: string;
  created_at: string;
}

export interface MarketingCampaignLogRecord {
  log_id: number;
  campaign_id: number | null;
  party_id: number | null;
  party_name: string;
  phone_number: string;
  message_type: MarketingMessageType;
  ref_number: string;
  attachment_name: string;
  message_preview: string;
  status: 'SENT' | 'FAILED' | 'SKIPPED' | 'WA_FALLBACK';
  error_message: string;
  sent_at: string;
}

export interface MarketingSavedDesign {
  design_id: number;
  name: string;
  category: string;
  design_json: string;
  thumbnail_data_url: string;
  created_at: string;
}

// Poster Studio Types
export type PosterCategory =
  | 'All'
  | 'Festivals'
  | 'Item Offers & B1G1'
  | 'Cashback & Coupons'
  | 'New Arrivals'
  | 'Congratulations'
  | 'Notices'
  | 'Suvichar'
  | 'Custom';

export type OfferFormulaType =
  | 'NONE'
  | 'B1G1'
  | 'B2G1'
  | 'BUY_A_GET_B'
  | 'FLAT_OFF'
  | 'PERCENT_OFF'
  | 'COMBO_DEAL'
  | 'CASHBACK_SLAB'
  | 'FREE_DELIVERY'
  | 'WHOLESALE_PACK';

export type PosterAspectRatio = '1080x1080' | '1080x1350';
export type PosterFontStyle = 'modern-sans' | 'editorial-serif' | 'bold-display' | 'impact-promo';
export type PosterBadgeShape = 'pill' | 'starburst' | 'ribbon' | 'stamp';

export interface DesignerPalette {
  id: string;
  name: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
  accentText: string;
  textPrimary: string;
  textMuted: string;
  cardBg: string;
  isLight?: boolean;
}

export interface PosterPreset {
  id: string;
  category: Exclude<PosterCategory, 'All'>;
  title: string;
  headline: string;
  subHeadline: string;
  badgeText: string;
  ctaText: string;
  formulaType: OfferFormulaType;
  paletteId: string;
  badgeShape: PosterBadgeShape;
  fontStyle: PosterFontStyle;
  couponCode?: string;
  minSpendAmount?: number;
  cashbackAmount?: number;
  flatDiscountAmount?: number;
  percentOff?: number;
  decorativeMotif?: string;
}

export interface PosterFeaturedItem {
  item_id: number;
  item_name: string;
  mrp: number;
  sale_price: number;
  unit_short_name: string;
}

export interface PosterDesignState {
  presetId: string;
  category: Exclude<PosterCategory, 'All'>;
  aspectRatio: PosterAspectRatio;
  paletteId: string;
  fontStyle: PosterFontStyle;
  badgeShape: PosterBadgeShape;
  badgeText: string;
  headline: string;
  subHeadline: string;
  offerBannerText: string;
  formulaType: OfferFormulaType;
  couponCode: string;
  validityText: string;
  ctaText: string;
  customBgDataUrl: string | null;
  // Catalog links
  featuredItems: PosterFeaturedItem[];
  giftItem: PosterFeaturedItem | null;
  minSpendAmount: number;
  cashbackAmount: number;
  flatDiscountAmount: number;
  percentOff: number;
  // Business footer toggles synced with kb_firms / PrintConfig
  showLogo: boolean;
  showBusinessName: boolean;
  showPhone: boolean;
  showAddress: boolean;
  showGstin: boolean;
  showUpiQr: boolean;
  businessNameOverride: string;
  phoneOverride: string;
  addressOverride: string;
  gstinOverride: string;
  upiIdOverride: string;
  logoDataUrl: string | null;
}

export interface InvoiceDispatchRow {
  txn_id: number;
  txn_ref_number_char: string;
  txn_type: number;
  txn_date: string;
  txn_total_amount: number;
  txn_cash_amount: number;
  txn_balance_amount: number;
  txn_status: number;
  party_id: number | null;
  party_name: string;
  party_phone: string;
  party_gstin: string;
}

export interface PaymentReceiptDispatchRow {
  txn_id: number;
  txn_ref_number_char: string;
  txn_type: number; // 3 = Payment-In, 4 = Payment-Out
  txn_date: string;
  total_amount: number;
  payment_mode: string;
  reference_number: string;
  party_id: number | null;
  party_name: string;
  party_phone: string;
  party_balance: number;
}
