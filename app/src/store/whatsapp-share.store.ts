import { create } from 'zustand';
import {
  MarketingMessageType,
  WhatsAppSessionState,
} from '../types/marketing';

export type WhatsAppShareDocumentType =
  | 'SALE_INVOICE'
  | 'ESTIMATE'
  | 'PROFORMA'
  | 'SALE_ORDER'
  | 'DELIVERY_CHALLAN'
  | 'CREDIT_NOTE'
  | 'POS_RECEIPT'
  | 'PURCHASE_BILL'
  | 'PURCHASE_ORDER'
  | 'DEBIT_NOTE'
  | 'PAYMENT_IN'
  | 'PAYMENT_OUT'
  | 'EXPENSE'
  | 'PARTY_REMINDER'
  | 'PARTY_STATEMENT'
  | 'REPORT'
  | 'ACCOUNTING_VOUCHER'
  | 'STOCK_TRANSFER';

export interface WhatsAppSharePayload {
  documentType: WhatsAppShareDocumentType;
  title: string;
  refNumber?: string;
  date?: string;
  amount?: number;
  balanceDue?: number;
  messageType?: MarketingMessageType;
  defaultPartyId?: number | null;
  defaultPartyName?: string;
  defaultPhone?: string;
  defaultMessage: string;
  pdfHtml?: string;
  pdfHtmlBuilder?: () => Promise<string> | string;
  pdfFileName?: string;
  paperSize?: 'A4' | 'A5' | 'Letter' | '2inch' | '3inch' | '4inch';
  isThermal?: boolean;
  includeUpiQrOption?: boolean;
  upiAmount?: number;
}

const DEFAULT_WA_STATUS: WhatsAppSessionState = {
  status: 'DISCONNECTED',
  phoneNumber: '',
  pushName: '',
  qrDataUrl: null,
  lastError: null,
  browserDetected: null,
  connectedAt: null,
};

let statusUnsubscribe: (() => void) | null = null;

export function sanitizeClientPhoneForWhatsApp(raw: string): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return '';
}

export function mapDocumentTypeToMessageType(docType: WhatsAppShareDocumentType): MarketingMessageType {
  switch (docType) {
    case 'PAYMENT_IN':
    case 'PAYMENT_OUT':
      return 'PAYMENT_RECEIPT';
    case 'PARTY_REMINDER':
      return 'PAYMENT_REMINDER';
    case 'PARTY_STATEMENT':
      return 'LEDGER_STATEMENT';
    case 'REPORT':
      return 'REPORT_PDF';
    case 'STOCK_TRANSFER':
      return 'TRANSFER_CHALLAN';
    default:
      return 'INVOICE_PDF';
  }
}

interface WhatsAppShareStoreState {
  isOpen: boolean;
  payload: WhatsAppSharePayload | null;
  waStatus: WhatsAppSessionState;
  openWhatsAppShare: (payload: WhatsAppSharePayload) => void;
  closeWhatsAppShare: () => void;
  setWaStatus: (next: WhatsAppSessionState) => void;
  refreshWaStatus: () => Promise<void>;
  initWaStatusTracking: () => () => void;
}

export const useWhatsAppShareStore = create<WhatsAppShareStoreState>((set) => ({
  isOpen: false,
  payload: null,
  waStatus: DEFAULT_WA_STATUS,

  openWhatsAppShare: (payload) => {
    set({ isOpen: true, payload });
  },

  closeWhatsAppShare: () => {
    set({ isOpen: false, payload: null });
  },

  setWaStatus: (next) => {
    set({ waStatus: next });
  },

  refreshWaStatus: async () => {
    try {
      const status = await window.api?.getWhatsAppStatus?.();
      if (status) set({ waStatus: status });
    } catch {
      // Ignore if WhatsApp IPC unavailable yet
    }
  },

  initWaStatusTracking: () => {
    window.api
      ?.getWhatsAppStatus?.()
      .then((status) => {
        if (status) set({ waStatus: status });
      })
      .catch(() => {});

    if (statusUnsubscribe) {
      statusUnsubscribe();
      statusUnsubscribe = null;
    }

    const unsub = window.api?.onWhatsAppStatusChanged?.((next: WhatsAppSessionState) => {
      if (next) set({ waStatus: next });
    });
    if (unsub) statusUnsubscribe = unsub;

    return () => {
      if (statusUnsubscribe) {
        statusUnsubscribe();
        statusUnsubscribe = null;
      }
    };
  },
}));
