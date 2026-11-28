import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  HardDrive,
  Settings,
  Plus,
  Landmark,
  Wallet,
  AlertTriangle,
  FileText,
  ChevronRight,
  ChevronDown,
  MessageCircle,
  Globe,
  ShoppingCart,
  Truck,
  RotateCcw,
  Boxes,
  X,
  Eye,
  Check,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { useDashboardStore } from '../../store/dashboard.store';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

export const DashboardView: React.FC = () => {
  const { activeCompany, backupCompany } = useCompanyStore();
  const { setCurrentRoute } = useUIStore();
  const { metrics, loadMetrics } = useDashboardStore();

  const [period, setPeriod] = useState<'This Week' | 'This Month' | 'This Quarter' | 'Last Month' | 'Half Year' | 'This year'>('This Quarter');
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);
  const [hoveredTrendIndex, setHoveredTrendIndex] = useState<number | null>(null);

  // Widget customizer drawer state (matching Screenshot 2026-11-28 174347.png)
  const [isWidgetDrawerOpen, setIsWidgetDrawerOpen] = useState(false);
  const [activeWidgets, setActiveWidgets] = useState<Record<string, boolean>>({
    purchases: true,
    expenses: true,
    stockValue: true,
    cashInHand: true,
    bankBalance: true,
    lowStock: true,
    orders: true,
    recentTxns: true,
  });

  const toggleWidget = (key: string) => {
    setActiveWidgets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  // Derived calculations for the SVG Area Chart
  const trendData = metrics?.monthlyTrend && metrics.monthlyTrend.length > 0
    ? metrics.monthlyTrend
    : [
        { month: 'Oct', sales: 0, purchases: 0 },
        { month: 'Nov', sales: metrics?.totalSales || 1945, purchases: metrics?.totalPurchases || 103 },
        { month: 'Dec', sales: 0, purchases: 0 },
      ];

  const maxSales = Math.max(...trendData.map((d) => d.sales), 2000);
  const chartHeight = 220;
  const chartWidth = 560;
  const paddingX = 40;
  const paddingY = 20;

  // Compute SVG cubic curve path
  const points = trendData.map((d, index) => {
    const x = paddingX + (index / (trendData.length - 1 || 1)) * (chartWidth - paddingX * 2);
    const y = chartHeight - paddingY - (d.sales / (maxSales || 1)) * (chartHeight - paddingY * 2);
    return { x, y, ...d };
  });

  const makeCurvePath = (pts: typeof points) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cpX = (p0.x + p1.x) / 2;
      d += ` C ${cpX} ${p0.y}, ${cpX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const curveLine = makeCurvePath(points);
  const areaPath = points.length > 0
    ? `${curveLine} L ${points[points.length - 1].x} ${chartHeight - paddingY} L ${points[0].x} ${chartHeight - paddingY} Z`
    : '';

  return (
    <div className="flex flex-col gap-5 max-w-[1400px] mx-auto pb-12 text-foreground select-none relative">
      {/* =========================================================================
          TOP ROW: Receivables & Payables Cards + WhatsApp/Google Connect Cards
          (Exact visual parity with Screenshot 2026-11-28 174033.png)
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Receivables & Payables (8 cols on desktop) */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Total Receivable */}
          <div
            onClick={() => setCurrentRoute('parties')}
            className="bg-card border border-border/80 rounded-xl p-5 shadow-xs hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer flex items-center justify-between group"
          >
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Total Receivable
              </div>
              <div className="text-2xl font-bold font-mono text-foreground mt-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                ₹ {(metrics?.receivables || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                From <span className="font-semibold text-foreground">{metrics?.partyCountReceivable || 1} Party</span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ArrowDownLeft className="w-6 h-6 stroke-[2.5]" />
            </div>
          </div>

          {/* Total Payable */}
          <div
            onClick={() => setCurrentRoute('parties')}
            className="bg-card border border-border/80 rounded-xl p-5 shadow-xs hover:border-rose-500/50 hover:shadow-md transition-all cursor-pointer flex items-center justify-between group"
          >
            <div>
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Total Payable
              </div>
              <div className="text-2xl font-bold font-mono text-foreground mt-1 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                ₹ {(metrics?.payables || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                From <span className="font-semibold text-foreground">{metrics?.partyCountPayable || 1} Party</span>
              </div>
            </div>
            <div className="w-12 h-12 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <ArrowUpRight className="w-6 h-6 stroke-[2.5]" />
            </div>
          </div>
        </div>

        {/* Right Column: WhatsApp Connect & Google Profile (4 cols on desktop) */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          {/* WhatsApp Connect Card */}
          <div className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span className="text-xs font-bold text-foreground">WhatsApp Connect</span>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                ACTIVE
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
              <span>💡</span>
              <span>UPI QR codes in WhatsApp = 60% faster payments</span>
            </p>
            <button
              onClick={() => setCurrentRoute('marketing')}
              className="mt-2.5 w-full py-1.5 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 text-sky-700 dark:text-sky-300 text-xs font-semibold rounded-lg border border-sky-200/60 dark:border-sky-800/40 transition-colors"
            >
              Connect WhatsApp
            </button>
          </div>

          {/* Google Profile Manager Card */}
          <div className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs flex flex-col justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <span className="text-xs font-bold text-foreground">Google Profile Manager</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1.5 flex items-center gap-1">
              <span>💡</span>
              <span>Complete profiles are 2.7x more likely to be reputable</span>
            </p>
            <button
              onClick={() => setCurrentRoute('marketing')}
              className="mt-2.5 w-full py-1.5 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 text-sky-700 dark:text-sky-300 text-xs font-semibold rounded-lg border border-sky-200/60 dark:border-sky-800/40 transition-colors"
            >
              Connect Now
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          MIDDLE ROW: Total Sale with Period Dropdown + Curved Interactive Graph
          (Exact visual parity with Screenshot 2026-11-28 174033.png)
      ========================================================================= */}
      <div className="bg-card border border-border/80 rounded-xl p-5 shadow-xs relative">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
          <div>
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Total Sale
            </div>
            <div className="text-2xl font-bold font-mono text-foreground mt-0.5">
              ₹ {(metrics?.totalSales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>

          {/* Period Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsPeriodDropdownOpen(!isPeriodDropdownOpen)}
              className="flex items-center gap-2 px-3 py-1.5 bg-secondary/60 hover:bg-secondary text-xs font-medium rounded-lg border border-border transition-colors text-foreground"
            >
              <span>{period}</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>

            {isPeriodDropdownOpen && (
              <div className="absolute right-0 mt-1 w-36 bg-popover border border-border rounded-lg shadow-xl py-1 z-30 text-xs">
                {(['This Week', 'This Month', 'This Quarter', 'Last Month', 'Half Year', 'This year'] as const).map(
                  (opt) => (
                    <button
                      key={opt}
                      onClick={() => {
                        setPeriod(opt);
                        setIsPeriodDropdownOpen(false);
                      }}
                      className="w-full text-left px-3 py-1.5 hover:bg-secondary flex items-center justify-between text-foreground"
                    >
                      <span>{opt}</span>
                      {period === opt && <Check className="w-3.5 h-3.5 text-primary" />}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Curved Area SVG Chart */}
        <div className="relative w-full h-[230px] pt-2 overflow-hidden">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-full overflow-visible"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="saleAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid lines */}
            <line x1={paddingX} y1={paddingY} x2={chartWidth - paddingX} y2={paddingY} stroke="currentColor" strokeOpacity="0.1" />
            <line x1={paddingX} y1={chartHeight / 2} x2={chartWidth - paddingX} y2={chartHeight / 2} stroke="currentColor" strokeOpacity="0.1" />
            <line x1={paddingX} y1={chartHeight - paddingY} x2={chartWidth - paddingX} y2={chartHeight - paddingY} stroke="currentColor" strokeOpacity="0.1" />

            {/* Y-Axis Labels */}
            <text x="10" y={paddingY + 4} fontSize="9" fill="currentColor" opacity="0.5">2k</text>
            <text x="10" y={chartHeight / 2 + 4} fontSize="9" fill="currentColor" opacity="0.5">1k</text>
            <text x="10" y={chartHeight - paddingY + 4} fontSize="9" fill="currentColor" opacity="0.5">0</text>

            {/* Area & Line */}
            {areaPath && <path d={areaPath} fill="url(#saleAreaGrad)" />}
            {curveLine && <path d={curveLine} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinecap="round" />}

            {/* Points & Interactive Tooltips */}
            {points.map((pt, idx) => (
              <g
                key={idx}
                onMouseEnter={() => setHoveredTrendIndex(idx)}
                onMouseLeave={() => setHoveredTrendIndex(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredTrendIndex === idx ? 6 : 4}
                  fill="#FFFFFF"
                  stroke="#2563EB"
                  strokeWidth="2.5"
                  className="transition-all"
                />
                {/* X-axis label */}
                <text
                  x={pt.x}
                  y={chartHeight - 4}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  opacity="0.6"
                >
                  {pt.month}
                </text>
              </g>
            ))}
          </svg>

          {/* Floating Hover Tooltip */}
          {hoveredTrendIndex !== null && points[hoveredTrendIndex] && (
            <div
              className="absolute bg-popover/95 border border-border shadow-xl rounded-lg p-2.5 text-xs pointer-events-none z-20 backdrop-blur-xs"
              style={{
                left: `${(points[hoveredTrendIndex].x / chartWidth) * 100}%`,
                top: `${(points[hoveredTrendIndex].y / chartHeight) * 100 - 30}%`,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="font-bold text-foreground mb-1">
                {points[hoveredTrendIndex].month}
              </div>
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-mono">
                <span>Sale:</span>
                <span className="font-bold">₹ {points[hoveredTrendIndex].sales.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-mono">
                <span>Purchase:</span>
                <span className="font-bold">₹ {points[hoveredTrendIndex].purchases.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================================
          SECONDARY BUSINESS WIDGETS GRID
          (Purchases, Expenses, Stock Value, Cash In Hand, Bank Balance, Low Stock)
      ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* 1. Purchases */}
        {activeWidgets.purchases && (
          <div
            onClick={() => setCurrentRoute('purchase-bills')}
            className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs hover:border-blue-500/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Purchases</span>
              <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-base font-bold font-mono text-foreground group-hover:text-blue-600 transition-colors">
                ₹ {(metrics?.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Inward Bills</span>
            </div>
          </div>
        )}

        {/* 2. Expenses */}
        {activeWidgets.expenses && (
          <div
            onClick={() => setCurrentRoute('purchase-expenses')}
            className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs hover:border-amber-500/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Expenses</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-base font-bold font-mono text-foreground group-hover:text-amber-600 transition-colors">
                ₹ 0.00
              </div>
              <span className="text-[10px] text-muted-foreground">Direct & Indirect</span>
            </div>
          </div>
        )}

        {/* 3. Stock Value */}
        {activeWidgets.stockValue && (
          <div
            onClick={() => setCurrentRoute('items')}
            className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs hover:border-emerald-500/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Stock Value</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Boxes className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-base font-bold font-mono text-foreground group-hover:text-emerald-600 transition-colors">
                ₹ {(metrics?.stockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Current Inventory</span>
            </div>
          </div>
        )}

        {/* 4. Cash In Hand */}
        {activeWidgets.cashInHand && (
          <div
            onClick={() => setCurrentRoute('banking-cash')}
            className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs hover:border-teal-500/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Cash In Hand</span>
              <div className="w-7 h-7 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-base font-bold font-mono text-foreground group-hover:text-teal-600 transition-colors">
                ₹ {(metrics?.cashInHand || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Counter Register</span>
            </div>
          </div>
        )}

        {/* 5. Bank Balance */}
        {activeWidgets.bankBalance && (
          <div
            onClick={() => setCurrentRoute('banking-banks')}
            className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs hover:border-purple-500/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Bank Balance</span>
              <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Landmark className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-base font-bold font-mono text-foreground group-hover:text-purple-600 transition-colors">
                ₹ {(metrics?.bankBalances || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">All Linked Banks</span>
            </div>
          </div>
        )}

        {/* 6. Low Stock Summary */}
        {activeWidgets.lowStock && (
          <div
            onClick={() => setCurrentRoute('items')}
            className="bg-card border border-border/80 rounded-xl p-3.5 shadow-xs hover:border-rose-500/50 transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Low Stock</span>
              <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-base font-bold font-mono text-rose-600 dark:text-rose-400">
                {metrics?.lowStockItems?.length || 0} Items
              </div>
              <span className="text-[10px] text-muted-foreground">Below Safety Alert</span>
            </div>
          </div>
        )}
      </div>

      {/* =========================================================================
          OPEN ORDERS & RECENT TRANSACTIONS + MOST USED REPORTS
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Most Used Reports Row (matching Screenshot 2026-11-28 174033.png) */}
        <div className="lg:col-span-8 bg-card border border-border/80 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              Most Used Reports
            </h3>
            <button
              onClick={() => setCurrentRoute('reports')}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { title: 'Sale Report', route: 'reports', icon: TrendingUp },
              { title: 'All Transactions', route: 'reports', icon: FileText },
              { title: 'Daybook Report', route: 'reports', icon: Wallet },
              { title: 'Party Statement', route: 'reports', icon: ArrowDownLeft },
            ].map((rep) => (
              <button
                key={rep.title}
                onClick={() => setCurrentRoute('reports')}
                className="flex items-center justify-between p-3.5 rounded-lg border border-border/70 hover:border-primary/50 hover:bg-secondary/40 transition-all text-left group"
              >
                <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                  {rep.title}
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
              </button>
            ))}
          </div>

          {/* Recent Transactions Feed */}
          {activeWidgets.recentTxns && (
            <div className="mt-6 pt-5 border-t border-border">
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
                <div className="py-6 text-center text-xs text-muted-foreground">
                  No transactions recorded in this company workspace yet.
                </div>
              ) : (
                <div className="divide-y divide-border/60 text-xs">
                  {metrics.recentTransactions.slice(0, 5).map((txn) => (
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
          )}
        </div>

        {/* Right Section: Add Widget Panel Button & Open Orders summary */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Open Orders & Challans Card */}
          <div className="bg-card border border-border/80 rounded-xl p-5 shadow-xs flex flex-col justify-between">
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
          </div>

          {/* Add Widget of Your Choice Launcher Button (matching Screenshot 174033.png & 174347.png) */}
          <button
            onClick={() => setIsWidgetDrawerOpen(true)}
            className="w-full py-3.5 px-4 bg-card hover:bg-secondary/60 border border-dashed border-border rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-xs"
          >
            <Plus className="w-4 h-4 text-primary" />
            <span>Add Widget of Your Choice</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          WIDGET CUSTOMIZER SLIDE-OUT / DRAWER
          (Exact parity with Screenshot 2026-11-28 174347.png)
      ========================================================================= */}
      {isWidgetDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-sm bg-card border-l border-border h-full p-5 flex flex-col justify-between shadow-2xl animate-in slide-in-from-right duration-200">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <h3 className="text-sm font-bold text-foreground">Add Widget of Your Choice</h3>
                <button
                  onClick={() => setIsWidgetDrawerOpen(false)}
                  className="p-1 text-muted-foreground hover:text-foreground rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="divide-y divide-border mt-3">
                {[
                  { key: 'purchases', name: 'Purchases', amount: `₹ ${(metrics?.totalPurchases || 0).toLocaleString('en-IN')}` },
                  { key: 'expenses', name: 'Expenses', amount: '₹ 0' },
                  { key: 'stockValue', name: 'Stock Value', amount: `₹ ${(metrics?.stockValue || 0).toLocaleString('en-IN')}` },
                  { key: 'cashInHand', name: 'Cash In Hand', amount: `₹ ${(metrics?.cashInHand || 0).toLocaleString('en-IN')}` },
                  { key: 'bankBalance', name: 'Total Bank Balance', amount: `₹ ${(metrics?.bankBalances || 0).toLocaleString('en-IN')}` },
                  { key: 'lowStock', name: 'Low Stocks Items', amount: `${metrics?.lowStockItems?.length || 0} Items Low on Stock` },
                  { key: 'orders', name: 'Pending Orders & Challans', amount: 'Active' },
                  { key: 'recentTxns', name: 'Recent Transactions Feed', amount: 'Active' },
                ].map((item) => (
                  <div key={item.key} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-foreground">{item.name}</div>
                      <div className="text-[11px] font-mono text-muted-foreground">{item.amount}</div>
                    </div>
                    <button
                      onClick={() => toggleWidget(item.key)}
                      className={`p-1.5 rounded-lg border text-xs flex items-center justify-center transition-colors ${
                        activeWidgets[item.key]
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
              Done Customizing
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
