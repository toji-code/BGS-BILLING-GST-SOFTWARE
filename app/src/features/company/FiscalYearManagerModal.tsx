import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  FolderClock,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';
import { toLocalYMD } from '../../utils/date';
import { CloseFiscalYearResult } from '../../types/company';

function suggestFyPair(closingDateStr: string): { current: string; next: string } {
  const m = closingDateStr.match(/^(\d{4})-(\d{2})-/);
  const year = m ? Number(m[1]) : new Date().getFullYear();
  const month = m ? Number(m[2]) : new Date().getMonth() + 1;
  // For closing dates in Jan-Mar (e.g. 2026-03-31): closing FY 2025-26 -> opening FY 2026-27
  // For closing dates in Apr-Dec (e.g. 2026-12-01): closing FY 2026-27 -> opening FY 2027-28
  const startYr = month <= 3 ? year - 1 : year;
  return {
    current: `FY ${startYr}-${String(startYr + 1).slice(-2)}`,
    next: `FY ${startYr + 1}-${String(startYr + 2).slice(-2)}`,
  };
}

export const FiscalYearManagerModal: React.FC = () => {
  const {
    companies,
    activeCompany,
    isFiscalYearModalOpen,
    setFiscalYearModalOpen,
    closeFiscalYearAndRollover,
    switchCompany,
    isLoading,
  } = useCompanyStore();

  const defaultClosingDate = useMemo(() => toLocalYMD(new Date()), []);
  const [closingDate, setClosingDate] = useState(defaultClosingDate);
  const initialPair = useMemo(() => suggestFyPair(defaultClosingDate), [defaultClosingDate]);
  const [closedLabel, setClosedLabel] = useState(activeCompany?.fiscalYearLabel || initialPair.current);
  const [nextLabel, setNextLabel] = useState(initialPair.next);
  const [carryForwardBalances, setCarryForwardBalances] = useState(true);
  const [confirmReady, setConfirmReady] = useState(false);
  const [result, setResult] = useState<CloseFiscalYearResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isFiscalYearModalOpen) return null;

  const archivedYears = companies.filter((c) => c.isFiscalArchive);
  const activePrimaryBooks = companies.filter((c) => !c.isFiscalArchive);

  const handleClosingDateChange = (d: string) => {
    setClosingDate(d);
    const pair = suggestFyPair(d);
    setClosedLabel(activeCompany?.fiscalYearLabel || pair.current);
    setNextLabel(pair.next);
    setConfirmReady(false);
  };

  const handleCloseYear = async () => {
    setErrorMsg(null);
    setResult(null);
    const res = await closeFiscalYearAndRollover({
      closingDate,
      closedFiscalYearLabel: closedLabel.trim() || initialPair.current,
      newFiscalYearLabel: nextLabel.trim() || initialPair.next,
      carryForwardBalances,
    });
    if (res.success) {
      setResult(res);
      setConfirmReady(false);
    } else {
      setErrorMsg(res.error || 'Failed to close fiscal year.');
    }
  };

  const handleSwitchBook = async (id: string) => {
    await switchCompany(id);
    setConfirmReady(false);
    setResult(null);
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setFiscalYearModalOpen(false)}
    >
      <div
        className="bg-card border border-border rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-secondary/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
              <CalendarRange className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-foreground flex items-center gap-2">
                <span>Fiscal Year & Archive Manager</span>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {activeCompany?.fiscalYearLabel || initialPair.current}
                </Badge>
              </h2>
              <p className="text-xs text-muted-foreground">
                Close a financial year safely, start clean for the next year, and jump back to any closed year in 1 click.
              </p>
            </div>
          </div>
          <button
            onClick={() => setFiscalYearModalOpen(false)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {/* Plain-English 3-Step Visual Guide */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-blue-500/5 border border-blue-500/20 space-y-1">
              <div className="font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                <Archive className="w-3.5 h-3.5" />
                <span>1. Old Year Frozen Safely</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Every invoice, purchase bill, expense & GST report stays saved forever in a named Fiscal Year Archive.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 space-y-1">
              <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>2. Clean Next Fiscal Year</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Starts fresh with <strong>all Parties, Items, Stock & Settings kept</strong>, while clearing Sales, Purchases & Expenses.
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20 space-y-1">
              <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <FolderClock className="w-3.5 h-3.5" />
                <span>3. Easy Switching Anytime</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Open any closed year anytime right from the top-left company menu or this list, and return back in 1 click.
              </p>
            </div>
          </div>

          {/* Viewing an Archived Year Banner */}
          {activeCompany?.isFiscalArchive && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <Archive className="w-4 h-4" />
                  <span>Currently Viewing Archived Fiscal Year: {activeCompany.fiscalYearLabel}</span>
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Closed on {activeCompany.closingDate || activeCompany.closedAt?.slice(0, 10)}. Switch to your active ledger to close a new year or continue live billing.
                </p>
              </div>
              {activePrimaryBooks[0] && (
                <Button
                  type="button"
                  onClick={() => handleSwitchBook(activePrimaryBooks[0].id)}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                  Return to {activePrimaryBooks[0].fiscalYearLabel || 'Active FY'}
                </Button>
              )}
            </div>
          )}

          {/* Close & Rollover Wizard (Available when in Active Company Book) */}
          {!activeCompany?.isFiscalArchive && (
            <div className="border border-border rounded-xl p-4 bg-secondary/15 space-y-4">
              <div className="flex items-center justify-between border-b border-border/70 pb-2.5">
                <div className="font-bold text-sm text-foreground flex items-center gap-2">
                  <Lock className="w-4 h-4 text-primary" />
                  <span>Close Current Fiscal Year & Open Next Year</span>
                </div>
                <span className="text-[11px] font-mono text-muted-foreground">
                  Company: {activeCompany?.name}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-[11px]">Closing Cutoff Date</label>
                  <CalendarDatePicker
                    value={closingDate}
                    onChange={handleClosingDateChange}
                    variant="form"
                    title="Select Fiscal Year Closing Date"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[11px]">Archive Current Year As</label>
                  <input
                    type="text"
                    value={closedLabel}
                    onChange={(e) => setClosedLabel(e.target.value)}
                    placeholder="e.g. FY 2025-26"
                    className="w-full h-9 px-3 rounded-lg border border-border bg-card font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-[11px]">Open New Year As</label>
                  <input
                    type="text"
                    value={nextLabel}
                    onChange={(e) => setNextLabel(e.target.value)}
                    placeholder="e.g. FY 2026-27"
                    className="w-full h-9 px-3 rounded-lg border border-border bg-card font-mono text-xs"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-border bg-card cursor-pointer">
                <input
                  type="checkbox"
                  checked={carryForwardBalances}
                  onChange={(e) => setCarryForwardBalances(e.target.checked)}
                  className="mt-0.5 rounded border-border accent-primary"
                />
                <div>
                  <div className="font-semibold text-foreground">
                    Carry forward Customer Receivables, Supplier Payables & Bank/Cash Balances
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    Checked (Recommended): Keeps unpaid party balances & closing bank cash going into {nextLabel}. Unchecked: Starts all party & bank balances at ₹ 0 (Parties, Items, Stock & Settings are always preserved).
                  </div>
                </div>
              </label>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400">
                  {errorMsg}
                </div>
              )}

              {result?.success && (
                <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Fiscal Year Closed & Rolled Over to {result.activeCompany?.fiscalYearLabel}!</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Archived snapshot: <strong>{result.archivedCompany?.name}</strong> • Sales ₹{(result.totalSales || 0).toLocaleString('en-IN')} • Net Profit ₹{(result.netProfit || 0).toLocaleString('en-IN')}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Master data preserved automatically: Parties, Items, Units, Taxes & Company Settings.</span>
                </div>

                {!confirmReady ? (
                  <Button
                    type="button"
                    onClick={() => setConfirmReady(true)}
                    disabled={isLoading}
                    className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold"
                  >
                    <span>Archive {closedLabel} & Start {nextLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setConfirmReady(false)}
                      disabled={isLoading}
                      className="text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      onClick={handleCloseYear}
                      disabled={isLoading}
                      className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                    >
                      {isLoading ? 'Closing & Archiving...' : `Confirm: Archive ${closedLabel} Now`}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Switch Between Active & Archived Fiscal Years */}
          <div className="space-y-2">
            <div className="font-bold text-foreground uppercase tracking-wider text-[11px] flex items-center justify-between">
              <span>All Fiscal Years & Saved Company Books ({companies.length})</span>
              <span className="font-normal normal-case text-muted-foreground">Click any year to open it immediately</span>
            </div>

            <div className="border border-border rounded-xl divide-y divide-border overflow-hidden">
              {companies.map((c) => {
                const isActive = c.id === activeCompany?.id;
                return (
                  <div
                    key={c.id}
                    className={`p-3 flex items-center justify-between gap-3 ${
                      isActive ? 'bg-primary/5' : 'bg-card hover:bg-secondary/30'
                    } transition-colors`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground truncate">{c.name}</span>
                        {c.fiscalYearLabel && (
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {c.fiscalYearLabel}
                          </Badge>
                        )}
                        {c.isFiscalArchive ? (
                          <Badge variant="secondary" className="text-[10px] bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                            Archived FY
                          </Badge>
                        ) : (
                          <Badge variant="default" className="text-[10px] bg-emerald-600 text-white">
                            Live Year
                          </Badge>
                        )}
                        {isActive && (
                          <Badge variant="outline" className="text-[10px] border-primary text-primary">
                            Currently Open
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono mt-0.5 truncate">
                        {c.isFiscalArchive && c.closingDate
                          ? `Closed up to ${c.closingDate} • Net Profit ₹${(c.netProfitClosed || 0).toLocaleString('en-IN')}`
                          : `${c.state} • DB: ${c.dbFileName}`}
                      </div>
                    </div>

                    {!isActive && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleSwitchBook(c.id)}
                        disabled={isLoading}
                        className="text-xs shrink-0"
                      >
                        {c.isFiscalArchive ? 'View Closed Year' : 'Open Live Year'}
                      </Button>
                    )}
                  </div>
                );
              })}

              {archivedYears.length === 0 && (
                <div className="p-3 bg-secondary/10 text-[11px] text-muted-foreground">
                  No archived fiscal years yet. Once you close your current year above, its frozen archive will appear here and in the Top Bar menu.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
