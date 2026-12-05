import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Mail, Send, X } from 'lucide-react';
import { Button } from '../ui/button';
import { useEmailShareStore } from '../../store/email-share.store';

export const UniversalEmailInvoiceModal: React.FC = () => {
  const {
    isPromptOpen,
    pendingPayload,
    isSending,
    toast,
    confirmPromptAndSend,
    closePrompt,
    dismissToast,
  } = useEmailShareStore();

  const [emailInput, setEmailInput] = useState('');
  const [saveToParty, setSaveToParty] = useState(true);

  useEffect(() => {
    if (isPromptOpen && pendingPayload) {
      setEmailInput(pendingPayload.defaultEmail || '');
      setSaveToParty(Boolean(pendingPayload.partyId));
    }
  }, [isPromptOpen, pendingPayload]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await confirmPromptAndSend(emailInput, saveToParty);
  };

  return (
    <>
      {/* 1-Field Customer Email Prompt (only shown when customer has no email saved) */}
      {isPromptOpen && pendingPayload && (
        <div
          className="fixed inset-0 z-[150] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSending) closePrompt();
          }}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="px-5 py-3.5 border-b border-border bg-muted/40 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Send {pendingPayload.docLabel || 'Invoice'} PDF by Email
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    {pendingPayload.invoiceNumber} &bull; {pendingPayload.customerName || 'Customer'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closePrompt}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-foreground mb-1.5">
                  Customer Email Address *
                </label>
                <input
                  type="email"
                  autoFocus
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="customer@gmail.com"
                  className="w-full px-3 py-2.5 rounded-xl bg-background border border-border text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Attaches generated PDF directly and sends via your connected Gmail or SMTP account.
                </p>
              </div>

              {pendingPayload.partyId && (
                <label className="flex items-center gap-2 cursor-pointer text-muted-foreground hover:text-foreground">
                  <input
                    type="checkbox"
                    checked={saveToParty}
                    onChange={(e) => setSaveToParty(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-primary"
                  />
                  <span>Save this email to {pendingPayload.customerName || 'customer'}&apos;s party profile for 1-click future emails</span>
                </label>
              )}
            </div>

            <div className="px-5 py-3 border-t border-border bg-muted/30 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={closePrompt} disabled={isSending}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSending || !emailInput.trim()}
                className="bg-rose-600 hover:bg-rose-700 text-white gap-1.5 font-semibold"
              >
                {isSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>{isSending ? 'Sending PDF...' : 'Send Invoice PDF'}</span>
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Global Floating Dispatch Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[160] max-w-md px-4 py-3 rounded-xl shadow-2xl border flex items-center gap-2.5 text-xs font-semibold animate-in fade-in slide-in-from-bottom-2 duration-150 ${
            toast.kind === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
              : toast.kind === 'error'
              ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
              : 'bg-slate-900/95 border-slate-700 text-slate-100'
          }`}
        >
          {toast.kind === 'loading' ? (
            <Loader2 className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
          ) : toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span className="flex-1 leading-snug">{toast.text}</span>
          {toast.kind !== 'loading' && (
            <button
              type="button"
              onClick={dismissToast}
              className="p-0.5 rounded hover:bg-white/10 text-current opacity-75 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </>
  );
};
