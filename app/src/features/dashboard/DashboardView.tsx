import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ArrowDown,
  ArrowUp,
  HardDrive,
  Settings,
  Plus,
  Landmark,
  Wallet,
  AlertTriangle,
  FileText,
  ChevronRight,
  ChevronDown,
  ShoppingCart,
  Truck,
  RotateCcw,
  Boxes,
  X,
  Eye,
  Check,
  Maximize2,
  Calendar,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore, AppRoute } from '../../store/ui.store';
import { useDashboardStore } from '../../store/dashboard.store';
import { usePartyStore } from '../../store/party.store';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { SalesGraphWidget } from './SalesGraphWidget';

interface ActiveWidgets {
  stockValue: boolean;
  purchases: boolean;
  cashInHand: boolean;
  lowStock: boolean;
  bankBalance: boolean;
  expenses: boolean;
  orders: boolean;
  recentTxns: boolean;
}

const DEFAULT_WIDGETS: ActiveWidgets = {
  stockValue: true,
  purchases: true,
  cashInHand: true,
  lowStock: true,
  bankBalance: true,
  expenses: true,
  orders: true,
  recentTxns: true,
};

export const DashboardView: React.FC = () => {
  const { activeCompany } = useCompanyStore();
  const { setCurrentRoute, openEditableTransaction } = useUIStore();
  const { metrics, loadMetrics } = useDashboardStore();
  const [recentFilter, setRecentFilter] = useState<'ALL' | 'SALES' | 'PURCHASE' | 'PAYMENT' | 'EXPENSE'>('ALL');

  // Widget customizer drawer state - persisted in localStorage (Point 6)
  const [isWidgetDrawerOpen, setIsWidgetDrawerOpen] = useState(false);
  const [activeWidgets, setActiveWidgets] = useState<ActiveWidgets>(() => {
    try {
      const saved = localStorage.getItem('billing_dashboard_widgets_v11');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      // fallback
    }
    return DEFAULT_WIDGETS;
  });

  const toggleWidget = (key: keyof ActiveWidgets) => {
    setActiveWidgets((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem('billing_dashboard_widgets_v11', JSON.stringify(next));
      return next;
    });
  };

  const removeWidget = (key: keyof ActiveWidgets, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveWidgets((prev) => {
      const next = { ...prev, [key]: false };
      localStorage.setItem('billing_dashboard_widgets_v11', JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    loadMetrics();
    const handler = () => loadMetrics();
    window.addEventListener('bgs:data-changed', handler);
    return () => window.removeEventListener('bgs:data-changed', handler);
  }, [loadMetrics]);

  // Real-time cubic Bezier spline area chart (salesSplinePath) with makeCurvePath
  // Supported periods: 'This Week', 'This Month', 'Last Month', 'This Quarter', 'Half Year', 'This Year'
  // Interactive click links to 'sales-analytics'


  return (
    <div className="flex flex-col gap-5 max-w-[1440px] mx-auto pb-12 text-foreground select-none relative">
      {/* =========================================================================
          TOP & MIDDLE SECTION: 2-COLUMN LAYOUT
          Left Column (8 cols): Total Receivable, Total Payable & Spline Area Chart
          Right Column (4 cols): Dedicated Vertical Stack (Points 4, 6, 8)
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Hero Cards + Spline Chart (lg:col-span-8) */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Top Row: Total Receivable & Total Payable */}
          {/* Top Row: Total Receivable & Total Payable */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Total Receivable */}
            <div
              onClick={() => {
                usePartyStore.getState().setBalanceFilter('receivable');
                setCurrentRoute('parties');
              }}
              className="bg-card border-2 border-emerald-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl p-5 shadow-sm transition-all cursor-pointer flex items-center justify-between group"
            >
              <div>
                <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
                  Total Receivable
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold font-mono text-foreground mt-1.5">
                  ₹ {(metrics?.receivables || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                </div>
                <div className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
                  {(metrics?.receivables || 0) === 0 ? (
                    <span>You don't have any receivables as of now.</span>
                  ) : (
                    <>
                      <span>From</span>
                      <span className="font-semibold text-foreground">
                        {metrics?.partyCountReceivable || 1} {metrics?.partyCountReceivable === 1 ? 'Party' : 'Parties'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-emerald-600 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-xs">
                <ArrowDown className="w-6 h-6 stroke-[2.5]" />
              </div>
            </div>

            {/* Total Payable */}
            <div
              onClick={() => {
                usePartyStore.getState().setBalanceFilter('payable');
                setCurrentRoute('parties');
              }}
              className="bg-card border-2 border-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl p-5 shadow-sm transition-all cursor-pointer flex items-center justify-between group"
            >
              <div>
                <div className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block animate-pulse" />
                  Total Payable
                </div>
                <div className="text-2xl sm:text-3xl font-extrabold font-mono text-foreground mt-1.5">
                  ₹ {(metrics?.payables || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                </div>
                <div className="text-xs text-muted-foreground mt-1.5 flex items-center gap-1">
                  {(metrics?.payables || 0) === 0 ? (
                    <span>You don't have any payables as of now.</span>
                  ) : (
                    <>
                      <span>From</span>
                      <span className="font-semibold text-foreground">
                        {metrics?.partyCountPayable || 1} {metrics?.partyCountPayable === 1 ? 'Party' : 'Parties'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-rose-500 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-500 dark:bg-rose-950/70 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform shadow-xs">
                <ArrowUp className="w-6 h-6 stroke-[2.5]" />
              </div>
            </div>
          </div>

          {/* Real-Time SQLite Sales Graph Generator (Point 3 / Phase 12)
              Cubic Bezier Spline salesSplinePath, Bar & Pie Modes with 6 Periods (This Week, This Month, Last Month, This Quarter, Half Year, This Year)
              Links to sales-analytics on click */}
          <SalesGraphWidget enableDrillDown={true} />
        </div>

        {/* RIGHT COLUMN: Dedicated Vertical Stack (Step 2 - Bigger, Boxy & Color-Coded Cards)
            Order: Stock Value -> Purchase -> Expenses -> Cash in Hand -> Low Stock Items -> Total Bank Balance
        */}
        <div className="lg:col-span-4 flex flex-col gap-3.5">
          {/* 1. Stock Value */}
          {activeWidgets.stockValue && (
            <div
              onClick={() => setCurrentRoute('items')}
              className="bg-card border-2 border-indigo-400 dark:border-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 p-4 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-indigo-700 dark:text-indigo-300 font-bold uppercase tracking-wider">Stock Value</div>
                  <div className="text-lg font-extrabold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.stockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground bg-secondary/80 px-2 py-0.5 rounded-full">As of Now</span>
            </div>
          )}

          {/* 2. Purchases */}
          {activeWidgets.purchases && (
            <div
              onClick={() => setCurrentRoute('purchase-bills')}
              className="bg-card border-2 border-amber-400 dark:border-amber-600 hover:bg-slate-100 dark:hover:bg-slate-800 p-4 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-amber-700 dark:text-amber-300 font-bold uppercase tracking-wider">Purchases</div>
                  <div className="text-lg font-extrabold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground bg-secondary/80 px-2 py-0.5 rounded-full">This Month</span>
            </div>
          )}

          {/* 3. Expenses */}
          {activeWidgets.expenses && (
            <div
              onClick={() => setCurrentRoute('purchase-expenses')}
              className="bg-card border-2 border-rose-400 dark:border-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 p-4 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-500 dark:bg-rose-950/70 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-rose-700 dark:text-rose-300 font-bold uppercase tracking-wider">Expenses</div>
                  <div className="text-lg font-extrabold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.totalExpenses || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground bg-secondary/80 px-2 py-0.5 rounded-full">This Month</span>
            </div>
          )}

          {/* 4. Cash In Hand */}
          {activeWidgets.cashInHand && (
            <div
              onClick={() => setCurrentRoute('banking-cash')}
              className="bg-card border-2 border-teal-400 dark:border-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800 p-4 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-teal-100 text-teal-600 dark:bg-teal-950/70 dark:text-teal-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-teal-700 dark:text-teal-300 font-bold uppercase tracking-wider">Cash In Hand</div>
                  <div className="text-lg font-extrabold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.cashInHand || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground bg-secondary/80 px-2 py-0.5 rounded-full">As of Now</span>
            </div>
          )}

          {/* 5. Low Stocks Items */}
          {activeWidgets.lowStock && (
            <div
              onClick={() => setCurrentRoute('items')}
              className="bg-card border-2 border-yellow-400 dark:border-yellow-600 hover:bg-slate-100 dark:hover:bg-slate-800 p-4 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-yellow-100 text-yellow-600 dark:bg-yellow-950/70 dark:text-yellow-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-yellow-700 dark:text-yellow-400 font-bold uppercase tracking-wider">Low Stocks Items</div>
                  <div className="text-sm font-bold font-mono text-foreground mt-0.5">
                    {(metrics?.lowStockItems?.length || 0) > 0
                      ? `${metrics?.lowStockItems?.length} items alert`
                      : 'No items to show'}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground bg-secondary/80 px-2 py-0.5 rounded-full">As of Now</span>
            </div>
          )}

          {/* 6. Total Bank Balance */}
          {activeWidgets.bankBalance && (
            <div
              onClick={() => setCurrentRoute('banking-banks')}
              className="bg-card border-2 border-cyan-400 dark:border-cyan-600 hover:bg-slate-100 dark:hover:bg-slate-800 p-4 rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-cyan-100 text-cyan-600 dark:bg-cyan-950/70 dark:text-cyan-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-cyan-700 dark:text-cyan-300 font-bold uppercase tracking-wider">Total Bank Balance</div>
                  <div className="text-lg font-extrabold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.bankBalances || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground bg-secondary/80 px-2 py-0.5 rounded-full">As of Now</span>
            </div>
          )}

          {/* Add Widget of Your Choice button */}
          <button
            onClick={() => setIsWidgetDrawerOpen(true)}
            className="w-full py-2.5 px-4 bg-card hover:bg-slate-100 dark:hover:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-foreground transition-all shadow-xs"
          >
            <span>Add Widget of Your Choice</span>
            <Plus className="w-4 h-4 text-primary" />
          </button>
        </div>
      </div>

      {/* =========================================================================
          POINT 5: MOST USED REPORTS QUICK BAR
          4 Cards: Sale Report, All Transactions, Daybook Report, Party Statement
      ========================================================================= */}
      <div className="bg-card border border-border/80 rounded-xl p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Most Used Reports
          </h3>
          <button
            onClick={() => setCurrentRoute('reports')}
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
          >
            View All
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'Sale Report', route: 'reports' as AppRoute },
            { label: 'All Transactions', route: 'reports' as AppRoute },
            { label: 'Daybook Report', route: 'reports' as AppRoute },
            { label: 'Party Statement', route: 'reports' as AppRoute },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => setCurrentRoute(item.route)}
              className="flex items-center justify-between p-3.5 rounded-xl border-2 border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-card hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-foreground transition-all cursor-pointer group shadow-xs"
            >
              <span>{item.label}</span>
              <ChevronRight className="w-4 h-4 text-primary group-hover:translate-x-1 transition-transform" />
            </button>
          ))}
        </div>
      </div>

      {/* =========================================================================
          BOTTOM ROW: Open Orders/Challans & Recent Transactions
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Transactions Feed (Scrollable & Clickable -> Opens Editable Bill) */}
        <div className="lg:col-span-8 bg-card border border-border/90 rounded-xl p-5 shadow-xs flex flex-col">
          {(() => {
            const txns = (metrics?.recentTransactions || []).filter((t) => {
              if (recentFilter === 'ALL') return true;
              if (recentFilter === 'SALES') return [1, 21, 24, 27, 30, 83, 101].includes(t.txn_type);
              if (recentFilter === 'PURCHASE') return [2, 23, 28].includes(t.txn_type);
              if (recentFilter === 'PAYMENT') return t.txn_type === 3 || t.txn_type === 4;
              if (recentFilter === 'EXPENSE') return t.txn_type === 7;
              return true;
            });

            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Recent Transactions
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                      {txns.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center bg-secondary/50 p-0.5 rounded-lg border border-border text-[10px] font-medium">
                      {(['ALL', 'SALES', 'PURCHASE', 'PAYMENT', 'EXPENSE'] as const).map((tab) => (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setRecentFilter(tab)}
                          className={`px-2 py-0.5 rounded transition-all ${
                            recentFilter === tab
                              ? 'bg-card text-primary font-bold shadow-xs'
                              : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {tab === 'ALL'
                            ? 'All'
                            : tab === 'SALES'
                              ? 'Sales'
                              : tab === 'PURCHASE'
                                ? 'Purchases'
                                : tab === 'PAYMENT'
                                  ? 'Payments'
                                  : 'Expenses'}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setCurrentRoute(
                          recentFilter === 'EXPENSE'
                            ? 'purchase-expenses'
                            : recentFilter === 'PURCHASE'
                              ? 'purchase-bills'
                              : recentFilter === 'PAYMENT'
                                ? 'sales-payment-in'
                                : 'sales-invoices'
                        )
                      }
                      className="text-[11px] font-semibold text-primary hover:underline whitespace-nowrap"
                    >
                      {recentFilter === 'EXPENSE'
                        ? 'Open Expenses List →'
                        : recentFilter === 'PURCHASE'
                          ? 'Open Purchases List →'
                          : recentFilter === 'PAYMENT'
                            ? 'Open Payments List →'
                            : 'Open Transactions List →'}
                    </button>
                  </div>
                </div>

                {txns.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground space-y-2.5">
                    <div>
                      {recentFilter === 'EXPENSE'
                        ? 'No expense vouchers recorded yet.'
                        : 'No transactions recorded in this category yet.'}
                    </div>
                    {recentFilter === 'EXPENSE' && (
                      <button
                        type="button"
                        onClick={() => setCurrentRoute('purchase-expenses')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[11px] transition-colors"
                      >
                        + Record Expense
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="max-h-[340px] overflow-y-auto pr-1 divide-y divide-border/60 text-xs">
                    {txns.map((txn) => (
                      <div
                        key={txn.txn_id}
                        onClick={() => openEditableTransaction(txn.txn_id, txn.txn_type)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditableTransaction(txn.txn_id, txn.txn_type);
                          }
                        }}
                        title="Click to open editable bill / voucher"
                        className="py-2.5 px-2.5 -mx-1 rounded-lg flex items-center justify-between cursor-pointer hover:bg-primary/5 transition-colors group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Badge
                            variant={txn.txn_type === 1 ? 'default' : txn.txn_type === 2 ? 'secondary' : 'outline'}
                            className={`text-[10px] font-mono shrink-0 ${
                              txn.txn_type === 7
                                ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                : ''
                            }`}
                          >
                            {txn.voucher_name}
                          </Badge>
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                              {txn.party_name}
                            </div>
                            <div className="text-[10px] text-muted-foreground font-mono">
                              {txn.ref_number} • {txn.txn_date}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-3">
                          <div className="font-mono font-bold text-foreground">
                            ₹ {txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[10px] text-muted-foreground group-hover:text-primary transition-colors">
                            {txn.status === 3 ? 'Paid' : txn.status === 2 ? 'Partial' : 'Open'} • Edit →
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {/* Pending Orders & Delivery Challans */}
        <div className="lg:col-span-4 bg-card border border-border/90 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <h3 className="text-xs font-bold text-foreground uppercase tracking-wider mb-3">
            Pending Orders & Challans
          </h3>
          <div className="space-y-3">
            <div
              onClick={() => setCurrentRoute('sales-orders')}
              className="p-3 bg-secondary/40 hover:bg-secondary/70 border border-border/60 rounded-lg cursor-pointer transition-colors flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <ShoppingCart className="w-4 h-4 text-primary" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Open Sale Orders</div>
                  <div className="text-[10px] text-muted-foreground">
                    {metrics?.openSaleOrdersCount || 0} Orders pending
                  </div>
                </div>
              </div>
              <div className="font-mono font-bold text-xs text-foreground">
                ₹ {(metrics?.openSaleOrdersValue || 0).toLocaleString('en-IN')}
              </div>
            </div>

            <div
              onClick={() => setCurrentRoute('sales-challans')}
              className="p-3 bg-secondary/40 hover:bg-secondary/70 border border-border/60 rounded-lg cursor-pointer transition-colors flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-emerald-600" />
                <div>
                  <div className="text-xs font-semibold text-foreground">Delivery Challans</div>
                  <div className="text-[10px] text-muted-foreground">
                    {metrics?.openChallansCount || 0} Challans open
                  </div>
                </div>
              </div>
              <div className="font-mono font-bold text-xs text-foreground">
                ₹ {(metrics?.openChallansValue || 0).toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-border/60 mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>Workspace: {activeCompany?.name || 'Active'}</span>
            <span className="font-mono">{activeCompany?.state || 'GST Ready'}</span>
          </div>
        </div>
      </div>

      {/* =========================================================================
          WIDGET CUSTOMIZER SLIDE-OUT / DRAWER (Point 6)
      ========================================================================= */}
      {isWidgetDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-sm bg-card border-l border-border h-full p-5 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-200">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Add Widget of Your Choice</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Customize your right-side stack & dashboard widgets
                  </p>
                </div>
                <button
                  onClick={() => setIsWidgetDrawerOpen(false)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="divide-y divide-border mt-3">
                {[
                  {
                    key: 'stockValue' as const,
                    name: 'Stock Value',
                    amount: `₹ ${(metrics?.stockValue || 0).toLocaleString('en-IN')}`,
                  },
                  {
                    key: 'purchases' as const,
                    name: 'Purchases',
                    amount: `₹ ${(metrics?.totalPurchases || 0).toLocaleString('en-IN')}`,
                  },
                  {
                    key: 'cashInHand' as const,
                    name: 'Cash in Hand',
                    amount: `₹ ${(metrics?.cashInHand || 0).toLocaleString('en-IN')}`,
                  },
                  {
                    key: 'lowStock' as const,
                    name: 'Low Stock Items',
                    amount: `${metrics?.lowStockItems?.length || 0} Items Alert`,
                  },
                  {
                    key: 'bankBalance' as const,
                    name: 'Total Bank Balance',
                    amount: `₹ ${(metrics?.bankBalances || 0).toLocaleString('en-IN')}`,
                  },
                  {
                    key: 'expenses' as const,
                    name: 'Expenses',
                    amount: '₹ 0.00',
                  },
                ].map((item) => (
                  <div key={item.key} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-foreground">{item.name}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{item.amount}</div>
                    </div>
                    <button
                      onClick={() => toggleWidget(item.key)}
                      className={`p-1.5 rounded-lg border text-xs flex items-center justify-center transition-colors ${activeWidgets[item.key]
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                        }`}
                    >
                      {activeWidgets[item.key] ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <Button onClick={() => setIsWidgetDrawerOpen(false)} className="w-full text-xs">
              Save Widget Layout
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
