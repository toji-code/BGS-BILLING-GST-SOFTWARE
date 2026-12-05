import { create } from 'zustand';
import { usePartyStore } from './party.store';

export interface DirectInvoiceEmailPayload {
  invoiceNumber: string;
  docLabel?: string;
  companyName?: string;
  invoiceDate?: string;
  totalAmount?: number;
  balanceDue?: number;
  partyId?: number | null;
  customerName?: string;
  defaultEmail?: string;
  pdfHtml?: string;
  pdfHtmlBuilder?: () => Promise<string> | string;
  pdfFileName?: string;
  paperSize?: 'A4' | 'A5' | 'Letter' | '2inch' | '3inch' | '4inch';
  isThermal?: boolean;
  customSubject?: string;
  customMessage?: string;
  onDispatched?: (info: { toEmail: string; provider?: string }) => void;
  onFailed?: (error: string) => void;
}

export interface EmailToastState {
  id: number;
  kind: 'loading' | 'success' | 'error';
  text: string;
}

interface EmailShareStoreState {
  isPromptOpen: boolean;
  pendingPayload: DirectInvoiceEmailPayload | null;
  isSending: boolean;
  toast: EmailToastState | null;
  sendOrPromptInvoiceEmail: (payload: DirectInvoiceEmailPayload) => Promise<void>;
  confirmPromptAndSend: (email: string, saveToParty: boolean) => Promise<void>;
  closePrompt: () => void;
  dismissToast: () => void;
}

function isValidEmail(val?: string | null): boolean {
  const s = String(val || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

function resolvePartyEmail(payload: DirectInvoiceEmailPayload): string {
  if (isValidEmail(payload.defaultEmail)) {
    return payload.defaultEmail!.trim();
  }
  const parties = usePartyStore.getState().parties || [];
  if (payload.partyId) {
    const byId = parties.find((p) => p.name_id === payload.partyId);
    if (isValidEmail(byId?.email)) return byId!.email!.trim();
  }
  if (payload.customerName) {
    const clean = payload.customerName.trim().toLowerCase();
    const byName = parties.find((p) => p.full_name.trim().toLowerCase() === clean);
    if (isValidEmail(byName?.email)) return byName!.email!.trim();
  }
  return '';
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function setTimedToast(
  set: (partial: Partial<EmailShareStoreState>) => void,
  kind: EmailToastState['kind'],
  text: string,
  autoHideMs = 4800
) {
  if (toastTimer) clearTimeout(toastTimer);
  const id = Date.now();
  set({ toast: { id, kind, text } });
  if (kind !== 'loading' && autoHideMs > 0) {
    toastTimer = setTimeout(() => {
      set({ toast: null });
    }, autoHideMs);
  }
}

async function executeDirectEmailSend(
  payload: DirectInvoiceEmailPayload,
  targetEmail: string,
  saveEmailToParty: boolean,
  set: (partial: Partial<EmailShareStoreState>) => void
): Promise<boolean> {
  set({ isSending: true });
  setTimedToast(set, 'loading', `Generating PDF & sending to ${targetEmail}...`, 0);

  try {
    const htmlContent = payload.pdfHtmlBuilder
      ? await payload.pdfHtmlBuilder()
      : payload.pdfHtml || '';

    if (!htmlContent || !htmlContent.trim()) {
      const msg = 'Could not generate invoice layout for PDF email attachment.';
      setTimedToast(set, 'error', msg, 6000);
      payload.onFailed?.(msg);
      return false;
    }

    const res = await window.api.sendInvoiceEmail({
      toEmail: targetEmail.trim(),
      customerName: payload.customerName || 'Customer',
      partyId: payload.partyId || null,
      saveEmailToParty: Boolean(saveEmailToParty && payload.partyId),
      invoiceNumber: payload.invoiceNumber || 'Document',
      docLabel: payload.docLabel || 'Invoice',
      companyName: payload.companyName || 'Our Business',
      invoiceDate: payload.invoiceDate,
      totalAmount: payload.totalAmount,
      balanceDue: payload.balanceDue,
      htmlContent,
      pdfFileName: payload.pdfFileName || payload.invoiceNumber || 'Invoice',
      paperSize: payload.paperSize || 'A4',
      isThermal: Boolean(payload.isThermal),
      customSubject: payload.customSubject,
      customMessage: payload.customMessage,
    });

    if (res?.success) {
      if (res.partyUpdated) {
        void usePartyStore.getState().loadParties();
      }
      setTimedToast(set, 'success', `✓ Invoice emailed to ${targetEmail.trim()}`, 5000);
      payload.onDispatched?.({ toEmail: targetEmail.trim(), provider: res.provider });
      return true;
    }

    const errMsg = res?.error || 'Failed to email invoice PDF.';
    setTimedToast(set, 'error', errMsg, 7000);
    payload.onFailed?.(errMsg);
    return false;
  } catch (err: any) {
    const errMsg = err?.message || 'Unexpected error while emailing invoice PDF.';
    setTimedToast(set, 'error', errMsg, 7000);
    payload.onFailed?.(errMsg);
    return false;
  } finally {
    set({ isSending: false });
  }
}

export const useEmailShareStore = create<EmailShareStoreState>((set, get) => ({
  isPromptOpen: false,
  pendingPayload: null,
  isSending: false,
  toast: null,

  sendOrPromptInvoiceEmail: async (payload) => {
    if (usePartyStore.getState().parties.length === 0) {
      await usePartyStore.getState().loadParties().catch(() => undefined);
    }

    const existingEmail = resolvePartyEmail(payload);
    if (existingEmail) {
      await executeDirectEmailSend(payload, existingEmail, false, set);
      return;
    }

    set({
      isPromptOpen: true,
      pendingPayload: payload,
    });
  },

  confirmPromptAndSend: async (email, saveToParty) => {
    const payload = get().pendingPayload;
    if (!payload) return;
    const cleanEmail = email.trim();
    if (!isValidEmail(cleanEmail)) {
      setTimedToast(set, 'error', 'Please enter a valid customer email address.', 4500);
      return;
    }
    set({ isPromptOpen: false, pendingPayload: null });
    await executeDirectEmailSend(payload, cleanEmail, saveToParty, set);
  },

  closePrompt: () => {
    if (get().isSending) return;
    set({ isPromptOpen: false, pendingPayload: null });
  },

  dismissToast: () => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: null });
  },
}));
