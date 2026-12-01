import React, { useEffect, useMemo, useState } from 'react';
import { Link2, X, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { PaymentTransaction, UnpaidInvoice } from '../../types/payment';
import { usePaymentStore } from '../../store/payment.store';
import { Button } from '../ui/button';

interface LinkPaymentModalProps {
  isOpen: boolean;
  payment: PaymentTransaction | null;
  availablePayments?: PaymentTransaction[];
  defaultDirection: 'SALE' | 'PURCHASE';
  accentColor?: 'emerald' | 'rose';
  onClose: () => void;
  onLinked?: () => void;
}

export const LinkPaymentModal: React.FC<LinkPaymentModalProps> = ({
  isOpen,
  payment: initialPayment,
  availablePayments = [],
  defaultDirection,
  accentColor = 'emerald',
  onClose,
  onLinked,
}) => {
  const { linkPaymentToBills } = usePaymentStore();
  const [selectedPaymentId, setSelectedPaymentId] = useState<number>(initialPayment?.txn_id || 0);
  const [billScope, setBillScope] = useState<'SALE' | 'PURCHASE' | 'ALL'>(defaultDirection);
  const [openBills, setOpenBills] = useState<UnpaidInvoice[]>([]);
  const [loadingBills, setLoadingBills] = useState(false);
  const [allocations, setAllocations] = useState<Record<number, number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activePayment = useMemo(() => {
    if (initialPayment) return initialPayment;
    return availablePayments.find((p) => p.txn_id === selectedPaymentId) || null;
  }, [initialPayment, availablePayments, selectedPaymentId]);

  useEffect(() => {
    if (isOpen) {
      setBillScope(defaultDirection);
      setAllocations({});
      setErrorMsg(null);
      if (initialPayment) {
        setSelectedPaymentId(initialPayment.txn_id);
      } else if (availablePayments.length > 0) {
        const firstUnlinked = availablePayments.find((p) => {
          const linked = (p.allocated_invoices || []).reduce((s, a) => s + Number(a.allocated_amount || 0), 0);
          return p.total_amount - linked > 0.01;
        });
        setSelectedPaymentId((firstUnlinked || availablePayments[0]).txn_id);
      } else {
        setSelectedPaymentId(0);
      }
    }
  }, [isOpen, initialPayment, availablePayments, defaultDirection]);

  useEffect(() => {
    if (!isOpen || !activePayment?.party_id || !window.api) {
      setOpenBills([]);
      return;
    }
    setLoadingBills(true);
    setAllocations({});
    setErrorMsg(null);
    window.api
      .getUnpaidInvoicesForParty(activePayment.party_id, billScope)
      .then((res) => {
        if (res.success && res.invoices) {
          setOpenBills(res.invoices);
        } else {
          setOpenBills([]);
        }
      })
      .catch(() => setOpenBills([]))
      .finally(() => setLoadingBills(false));
  }, [isOpen, activePayment?.party_id, activePayment?.txn_id, billScope]);

  if (!isOpen) return null;

  const alreadyLinked = (activePayment?.allocated_invoices || []).reduce(
    (sum, a) => sum + Number(a.allocated_amount || 0),
    0
  );
  const remainingUnlinked = Math.max(0, (activePayment?.total_amount || 0) - alreadyLinked);
  const totalSelected = Object.values(allocations).reduce((sum, v) => sum + (Number(v) || 0), 0);

  const handleToggleBill = (bill: UnpaidInvoice, checked: boolean) => {
    if (!checked) {
      const next = { ...allocations };
      delete next[bill.txn_id];
      setAllocations(next);
      return;
    }
    const usedElsewhere = Object.entries(allocations)
      .filter(([id]) => Number(id) !== bill.txn_id)
      .reduce((s, [, v]) => s + (Number(v) || 0), 0);
    const avail = Math.max(0, remainingUnlinked - usedElsewhere);
    const fill = Math.min(bill.txn_balance_amount, avail > 0 ? avail : bill.txn_balance_amount);
    setAllocations((prev) => ({ ...prev, [bill.txn_id]: Math.round(fill * 100) / 100 }));
  };

  const handleAutoFill = () => {
    let rem = remainingUnlinked;
    const next: Record<number, number> = {};
    for (const bill of openBills) {
      if (rem <= 0.001) break;
      const alloc = Math.min(rem, bill.txn_balance_amount);
      if (alloc > 0) {
        next[bill.txn_id] = Math.round(alloc * 100) / 100;
        rem -= alloc;
      }
    }
    setAllocations(next);
  };

  const handleConfirmLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePayment) return;
    const payload = Object.entries(allocations)
      .filter(([, amt]) => Number(amt) > 0.001)
      .map(([id, amt]) => ({ invoice_txn_id: Number(id), allocated_amount: Number(amt) }));

    if (payload.length === 0) {
      setErrorMsg('Select at least one bill and specify an allocation amount.');
      return;
    }
    if (totalSelected > remainingUnlinked + 0.01) {
      setErrorMsg(
        `Total allocated (₹${totalSelected.toFixed(2)}) exceeds remaining unlinked voucher balance (₹${remainingUnlinked.toFixed(2)}).`
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    const res = await linkPaymentToBills(activePayment.txn_id, payload);
    setIsSubmitting(false);
    if (res.success) {
      onLinked?.();
      onClose();
    } else {
      setErrorMsg(res.error || 'Failed to link payment.');
    }
  };

  const accentBtnClass =
    accentColor === 'rose' ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-emerald-600 hover:bg-emerald-700 text-white';

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-card border border-border rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden text-foreground">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-secondary/30">
          <div className="flex items-center gap-2">
            <Link2 className="w-5 h-5 text-primary" />
            <div>
              <h3 className="font-bold text-base">Link Payment to Party Bills</h3>
              <p className="text-[11px] text-muted-foreground">
                Settle unpaid Sale Invoices or Purchase Bills against this payment voucher
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirmLink} className="p-6 space-y-4 text-xs">
          {/* Voucher Selector when opened from Header */}
          {!initialPayment && (
            <div>
              <label className="block font-semibold mb-1">Select Payment Voucher *</label>
              <select
                value={selectedPaymentId}
                onChange={(e) => setSelectedPaymentId(Number(e.target.value))}
                className="w-full bg-secondary/40 border border-border rounded-xl p-2.5 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                {availablePayments.length === 0 ? (
                  <option value={0}>No payment vouchers available</option>
                ) : (
                  availablePayments.map((p) => {
                    const linked = (p.allocated_invoices || []).reduce((s, a) => s + Number(a.allocated_amount || 0), 0);
                    const rem = Math.max(0, p.total_amount - linked);
                    return (
                      <option key={p.txn_id} value={p.txn_id}>
                        {p.txn_ref_number_char} — {p.party_name} | Total: ₹{p.total_amount.toFixed(2)} (Unlinked: ₹{rem.toFixed(2)})
                      </option>
                    );
                  })
                )}
              </select>
            </div>
          )}

          {activePayment && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-secondary/30 border border-border">
              <div>
                <div className="text-[10px] text-muted-foreground uppercase font-semibold">Voucher #</div>
                <div className="font-mono font-bold text-foreground mt-0.5">{activePayment.txn_ref_number_char}</div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase font-semibold">Party</div>
                <div className="font-semibold text-foreground mt-0.5 truncate">{activePayment.party_name}</div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase font-semibold">Voucher Total</div>
                <div className="font-mono font-bold text-foreground mt-0.5">
                  ₹{activePayment.total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase font-semibold">Available to Link</div>
                <div className="font-mono font-bold text-primary mt-0.5">
                  ₹{remainingUnlinked.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
            </div>
          )}

          {/* Bill Scope Toggle & Auto-Fill */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center bg-secondary/40 p-1 rounded-xl border border-border text-[11px] font-medium">
              {(['SALE', 'PURCHASE', 'ALL'] as const).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => setBillScope(scope)}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    billScope === scope
                      ? 'bg-card text-primary font-bold shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {scope === 'SALE' ? 'Sale Invoices' : scope === 'PURCHASE' ? 'Purchase Bills' : 'All Open Bills'}
                </button>
              ))}
            </div>

            {openBills.length > 0 && remainingUnlinked > 0 && (
              <button
                type="button"
                onClick={handleAutoFill}
                className="px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-[11px] transition-colors"
              >
                Auto-Fill Remaining FIFO
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Open Bills List */}
          <div className="border border-border rounded-xl overflow-hidden max-h-60 overflow-y-auto">
            {loadingBills ? (
              <div className="py-10 text-center text-muted-foreground">
                <RefreshCw className="w-4 h-4 animate-spin inline mr-2" />
                Loading open bills...
              </div>
            ) : !activePayment ? (
              <div className="py-10 text-center text-muted-foreground">Select a payment voucher above.</div>
            ) : openBills.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground space-y-1">
                <CheckCircle2 className="w-6 h-6 mx-auto opacity-40" />
                <p className="font-medium">No unpaid {billScope === 'SALE' ? 'Sale Invoices' : billScope === 'PURCHASE' ? 'Purchase Bills' : 'bills'} found for {activePayment.party_name}.</p>
                <p className="text-[11px]">Try switching to &quot;All Open Bills&quot; above if needed.</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-secondary/50 text-muted-foreground text-[10px] uppercase font-semibold border-b border-border">
                  <tr>
                    <th className="py-2 px-3 w-8"></th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Bill / Invoice #</th>
                    <th className="py-2 px-3 text-right">Bill Total</th>
                    <th className="py-2 px-3 text-right">Balance Due</th>
                    <th className="py-2 px-3 text-right">Link Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {openBills.map((bill) => {
                    const amt = allocations[bill.txn_id] || 0;
                    const checked = amt > 0;
                    return (
                      <tr key={bill.txn_id} className={checked ? 'bg-primary/5' : 'hover:bg-secondary/20'}>
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => handleToggleBill(bill, e.target.checked)}
                            className="rounded"
                          />
                        </td>
                        <td className="py-2 px-3 font-mono text-muted-foreground">{bill.txn_date}</td>
                        <td className="py-2 px-3 font-mono font-bold text-foreground">
                          <span>{bill.txn_ref_number_char}</span>
                          <span className="ml-1.5 text-[10px] font-sans font-normal px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                            {bill.txn_type === 2 ? 'Purchase' : 'Sale'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-muted-foreground">
                          ₹{bill.txn_total_amount.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-rose-500">
                          ₹{bill.txn_balance_amount.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={Math.min(bill.txn_balance_amount, remainingUnlinked)}
                            value={allocations[bill.txn_id] ?? ''}
                            placeholder="0.00"
                            onChange={(e) => {
                              const val = Math.max(0, parseFloat(e.target.value) || 0);
                              setAllocations((prev) => ({ ...prev, [bill.txn_id]: val }));
                            }}
                            className="w-24 bg-background border border-border rounded-lg px-2 py-1 text-right font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <div className="text-xs text-muted-foreground">
              Selected to Link:{' '}
              <span className="font-mono font-bold text-foreground">
                ₹{totalSelected.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>{' '}
              / ₹{remainingUnlinked.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>

            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !activePayment || totalSelected <= 0.001 || remainingUnlinked <= 0.001}
                className={`gap-1.5 font-bold ${accentBtnClass}`}
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Linking...' : 'Link Payment'}</span>
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
