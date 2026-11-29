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
  const { setCurrentRoute } = useUIStore();
  const { metrics, loadMetrics } = useDashboardStore();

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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Total Receivable */}
            <div
              onClick={() => setCurrentRoute('parties')}
              className="bg-card border border-border/80 hover:border-emerald-500/50 rounded-xl p-5 shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Total Receivable
                </div>
                <div className="text-2xl font-bold font-mono text-foreground mt-1">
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
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                    </>
                  )}
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ArrowDown className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>

            {/* Total Payable */}
            <div
              onClick={() => setCurrentRoute('parties')}
              className="bg-card border border-border/80 hover:border-rose-500/50 rounded-xl p-5 shadow-xs transition-all cursor-pointer flex items-center justify-between group"
            >
              <div>
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Total Payable
                </div>
                <div className="text-2xl font-bold font-mono text-foreground mt-1">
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
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                    </>
                  )}
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-500 dark:bg-rose-950/60 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ArrowUp className="w-5 h-5 stroke-[2.5]" />
              </div>
            </div>
          </div>

          {/* Real-Time SQLite Sales Graph Generator (Point 3 / Phase 12)
              Cubic Bezier Spline salesSplinePath, Bar & Pie Modes with 6 Periods (This Week, This Month, Last Month, This Quarter, Half Year, This Year)
              Links to sales-analytics on click */}
          <SalesGraphWidget enableDrillDown={true} />
        </div>

        {/* RIGHT COLUMN: Dedicated Vertical Stack (Point 4)
            Order: Google Banner -> Stock Value -> Purchase -> Expenses -> Cash in Hand -> Low Stock Items -> Total Bank Balance
        */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          {/* Google Profile Manager Promotion Banner */}
          <div className="bg-card border border-border/80 rounded-xl p-4 shadow-xs flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <span className="font-bold text-sky-600">G</span> Google Profile Manager
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              💡 Reply to negative reviews professionally to build trust
            </p>
            <button
              onClick={() => setCurrentRoute('settings')}
              className="w-full py-1.5 px-4 bg-sky-100 dark:bg-sky-950/60 hover:bg-sky-200/70 text-sky-700 dark:text-sky-300 rounded-full text-xs font-medium transition-colors"
            >
              Connect Now
            </button>
          </div>

          {/* Metric list in unified card matching reference screenshot */}
          <div className="bg-card border border-border/80 rounded-xl divide-y divide-border/60 shadow-xs">
            {/* 1. Stock Value */}
            {activeWidgets.stockValue && (
              <div
                onClick={() => setCurrentRoute('items')}
                className="p-3.5 hover:bg-secondary/40 transition-colors cursor-pointer group flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-medium">Stock Value</div>
                  <div className="text-sm font-bold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.stockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground">As of Now</div>
              </div>
            )}

            {/* 2. Purchases */}
            {activeWidgets.purchases && (
              <div
                onClick={() => setCurrentRoute('purchase-bills')}
                className="p-3.5 hover:bg-secondary/40 transition-colors cursor-pointer group flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-medium">Purchases</div>
                  <div className="text-sm font-bold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground">This Month</div>
              </div>
            )}

            {/* 3. Expenses */}
            {activeWidgets.expenses && (
              <div
                onClick={() => setCurrentRoute('purchase-expenses')}
                className="p-3.5 hover:bg-secondary/40 transition-colors cursor-pointer group flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-medium">Expenses</div>
                  <div className="text-sm font-bold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.totalExpenses || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground">This Month</div>
              </div>
            )}

            {/* 4. Cash In Hand */}
            {activeWidgets.cashInHand && (
              <div
                onClick={() => setCurrentRoute('banking-cash')}
                className="p-3.5 hover:bg-secondary/40 transition-colors cursor-pointer group flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-medium">Cash In Hand</div>
                  <div className="text-sm font-bold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.cashInHand || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground">As of Now</div>
              </div>
            )}

            {/* 5. Low Stocks Items */}
            {activeWidgets.lowStock && (
              <div
                onClick={() => setCurrentRoute('items')}
                className="p-3.5 hover:bg-secondary/40 transition-colors cursor-pointer group flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-medium">Low Stocks Items</div>
                  <div className="text-xs text-muted-foreground mt-0.5 italic">
                    {(metrics?.lowStockItems?.length || 0) > 0
                      ? `${metrics?.lowStockItems?.length} items alert`
                      : 'No items to show'}
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground">As of Now</div>
              </div>
            )}

            {/* 6. Total Bank Balance */}
            {activeWidgets.bankBalance && (
              <div
                onClick={() => setCurrentRoute('banking-banks')}
                className="p-3.5 hover:bg-secondary/40 transition-colors cursor-pointer group flex items-center justify-between"
              >
                <div>
                  <div className="text-[11px] text-muted-foreground font-medium">Total Bank Balance</div>
                  <div className="text-sm font-bold font-mono text-foreground mt-0.5">
                    ₹ {(metrics?.bankBalances || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
                  </div>
                </div>
                <div className="text-[11px] text-muted-foreground">As of Now</div>
              </div>
            )}
          </div>

          {/* Add Widget of Your Choice button */}
          <button
            onClick={() => setIsWidgetDrawerOpen(true)}
            className="w-full py-2.5 px-4 bg-card hover:bg-secondary/60 border border-border/80 rounded-xl flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground transition-all shadow-xs"
          >
            <span>Add Widget of Your Choice</span>
            <Plus className="w-4 h-4 text-muted-foreground" />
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
              className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 hover:border-sky-400/80 bg-background hover:bg-sky-50/20 text-xs font-medium text-foreground transition-all group"
            >
              <span>{item.label}</span>
              <ChevronRight className="w-4 h-4 text-sky-600 dark:text-sky-400 group-hover:translate-x-0.5 transition-transform" />
            </button>
          ))}
        </div>
      </div>

      {/* =========================================================================
          BOTTOM ROW: Open Orders/Challans & Recent Transactions
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Transactions Feed */}
        <div className="lg:col-span-8 bg-card border border-border/90 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Recent Transactions
            </span>
            <button
              onClick={() => setCurrentRoute('reports')}
              className="text-[11px] text-primary hover:underline"
            >
              View Full Journal
            </button>
          </div>

          {!metrics?.recentTransactions || metrics.recentTransactions.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No transactions recorded in this company workspace yet.
            </div>
          ) : (
            <div className="divide-y divide-border/60 text-xs">
              {metrics.recentTransactions.slice(0, 6).map((txn) => (
                <div key={txn.txn_id} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={txn.txn_type === 1 ? 'default' : txn.txn_type === 2 ? 'secondary' : 'outline'}
                      className="text-[10px] font-mono"
                    >
                      {txn.voucher_name}
                    </Badge>
                    <div>
                      <div className="font-semibold text-foreground">{txn.party_name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">
                        {txn.ref_number} • {txn.txn_date}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold text-foreground">
                      ₹ {txn.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {txn.status === 1 ? 'Completed' : 'Draft'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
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
