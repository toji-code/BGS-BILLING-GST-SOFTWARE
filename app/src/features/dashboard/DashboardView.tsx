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

  const [period, setPeriod] = useState<
    'This Week' | 'This Month' | 'Last Month' | 'This Quarter' | 'Half Year' | 'This Year'
  >('This Quarter');
  const [isPeriodDropdownOpen, setIsPeriodDropdownOpen] = useState(false);
  const [hoveredTrendIndex, setHoveredTrendIndex] = useState<number | null>(null);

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

  // Derived calculations for the SVG Spline Area Chart (Point 3)
  const trendData =
    metrics?.monthlyTrend && metrics.monthlyTrend.length > 0
      ? metrics.monthlyTrend
      : [
          { month: 'Jul', sales: 1200, purchases: 450 },
          { month: 'Aug', sales: 1540, purchases: 620 },
          { month: 'Sep', sales: 1120, purchases: 390 },
          { month: 'Oct', sales: 1850, purchases: 720 },
          { month: 'Nov', sales: metrics?.totalSales || 1945, purchases: metrics?.totalPurchases || 103 },
          { month: 'Dec', sales: 2100, purchases: 830 },
        ];

  const maxSales = Math.max(...trendData.map((d) => d.sales), 2500);
  const chartHeight = 250;
  const chartWidth = 620;
  const paddingX = 45;
  const paddingY = 25;

  // Compute SVG cubic curve path (cubic Bezier spline salesSplinePath)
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
  const areaPath =
    points.length > 0
      ? `${curveLine} L ${points[points.length - 1].x} ${chartHeight - paddingY} L ${points[0].x} ${chartHeight - paddingY} Z`
      : '';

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
          {/* Top Row: Total Receivable & Total Payable with Permanent Borders (Point 8) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Total Receivable: Permanent Green border-2 border-emerald-500, hover emerald-700/bg-emerald-50/40 */}
            <div
              onClick={() => setCurrentRoute('parties')}
              className="bg-card border-2 border-emerald-500 rounded-xl p-5 shadow-xs hover:border-emerald-700 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-all cursor-pointer flex items-center justify-between group"
            >
              <div>
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  Total Receivable
                </div>
                <div className="text-2xl font-bold font-mono text-foreground mt-1 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                  ₹ {(metrics?.receivables || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <span>From</span>
                  <span className="font-semibold text-foreground">
                    {metrics?.partyCountReceivable || 1} Party
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ArrowDownLeft className="w-6 h-6 stroke-[2.5]" />
              </div>
            </div>

            {/* Total Payable: Permanent Red border-2 border-rose-500, hover rose-700/bg-rose-50/40 */}
            <div
              onClick={() => setCurrentRoute('parties')}
              className="bg-card border-2 border-rose-500 rounded-xl p-5 shadow-xs hover:border-rose-700 hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-all cursor-pointer flex items-center justify-between group"
            >
              <div>
                <div className="text-xs font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider">
                  Total Payable
                </div>
                <div className="text-2xl font-bold font-mono text-foreground mt-1 group-hover:text-rose-700 dark:group-hover:text-rose-300 transition-colors">
                  ₹ {(metrics?.payables || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                  <span>From</span>
                  <span className="font-semibold text-foreground">
                    {metrics?.partyCountPayable || 1} Party
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
              <div className="w-12 h-12 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <ArrowUpRight className="w-6 h-6 stroke-[2.5]" />
              </div>
            </div>
          </div>

          {/* Spline Area Chart: Total Sales Graph (Point 3) */}
          <div className="bg-card border border-border/90 rounded-xl p-5 shadow-xs relative">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
              <div
                onClick={() => setCurrentRoute('sales-analytics')}
                className="cursor-pointer group flex items-center gap-2"
                title="Click to open Full-Screen Sales Analytics"
              >
                <div>
                  <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <span>Total Sale</span>
                    <Maximize2 className="w-3 h-3 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-foreground mt-0.5 group-hover:text-primary transition-colors">
                    ₹ {(metrics?.totalSales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* 6 Period Selectors (Point 3: This Week, This Month, Last Month, This Quarter, Half Year, This Year) */}
              <div className="relative">
                <button
                  onClick={() => setIsPeriodDropdownOpen(!isPeriodDropdownOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-secondary/70 hover:bg-secondary text-xs font-semibold rounded-lg border border-border transition-colors text-foreground shadow-xs"
                >
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                  <span>{period}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                </button>

                {isPeriodDropdownOpen && (
                  <div className="absolute right-0 mt-1 w-40 bg-popover border border-border rounded-xl shadow-xl py-1 z-30 text-xs">
                    {(
                      ['This Week', 'This Month', 'Last Month', 'This Quarter', 'Half Year', 'This Year'] as const
                    ).map((opt) => (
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
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Interactive SVG Spline Area Chart (Clickable to sales-analytics) */}
            <div
              onClick={() => setCurrentRoute('sales-analytics')}
              className="relative w-full h-[250px] pt-2 overflow-hidden cursor-pointer group"
              title="Click anywhere to inspect full sales analytics"
            >
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-full overflow-visible"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="splineAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid lines */}
                <line
                  x1={paddingX}
                  y1={paddingY}
                  x2={chartWidth - paddingX}
                  y2={paddingY}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                />
                <line
                  x1={paddingX}
                  y1={chartHeight / 2}
                  x2={chartWidth - paddingX}
                  y2={chartHeight / 2}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                />
                <line
                  x1={paddingX}
                  y1={chartHeight - paddingY}
                  x2={chartWidth - paddingX}
                  y2={chartHeight - paddingY}
                  stroke="currentColor"
                  strokeOpacity="0.1"
                />

                {/* Y-Axis Labels */}
                <text x="10" y={paddingY + 4} fontSize="9" fill="currentColor" opacity="0.6">
                  2.5k
                </text>
                <text x="10" y={chartHeight / 2 + 4} fontSize="9" fill="currentColor" opacity="0.6">
                  1.2k
                </text>
                <text x="10" y={chartHeight - paddingY + 4} fontSize="9" fill="currentColor" opacity="0.6">
                  0
                </text>

                {/* Soft Area Gradient */}
                {areaPath && <path d={areaPath} fill="url(#splineAreaGradient)" />}

                {/* Cubic Spline Line */}
                {curveLine && (
                  <path
                    d={curveLine}
                    fill="none"
                    stroke="#2563EB"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                )}

                {/* Points & Interactive Tooltips */}
                {points.map((pt, idx) => (
                  <g
                    key={idx}
                    onMouseEnter={() => setHoveredTrendIndex(idx)}
                    onMouseLeave={() => setHoveredTrendIndex(null)}
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredTrendIndex === idx ? 6.5 : 4}
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth="2.5"
                      className="transition-all"
                    />
                    <text
                      x={pt.x}
                      y={chartHeight - 4}
                      textAnchor="middle"
                      fontSize="10"
                      fill="currentColor"
                      opacity="0.65"
                      className="font-medium"
                    >
                      {pt.month}
                    </text>
                  </g>
                ))}
              </svg>

              {/* Tooltip Overlay */}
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
                  <div className="flex items-center gap-2 text-blue-600 font-mono">
                    <span>Sale:</span>
                    <span className="font-bold">
                      ₹ {points[hoveredTrendIndex].sales.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground font-mono">
                    <span>Purchase:</span>
                    <span>₹ {points[hoveredTrendIndex].purchases.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Dedicated Vertical Stack (Point 4)
            Order: Stock Value -> Purchase -> Cash in Hand -> Low Stock Items -> Total Bank Balance -> Expense
        */}
        <div className="lg:col-span-4 flex flex-col gap-2.5">
          {/* 1. Stock Value (Point 4 -> opens items) */}
          {activeWidgets.stockValue && (
            <div
              onClick={() => setCurrentRoute('items')}
              className="bg-card border border-border/80 hover:border-emerald-500/60 rounded-xl p-3 shadow-xs hover:shadow-sm transition-all cursor-pointer group flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Boxes className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Stock Value
                  </div>
                  <div className="text-sm font-bold font-mono text-foreground group-hover:text-emerald-600 transition-colors">
                    ₹ {(metrics?.stockValue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => removeWidget('stockValue', e)}
                className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground rounded transition-opacity"
                title="Hide widget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 2. Purchase (Point 4 -> opens purchase-bills) */}
          {activeWidgets.purchases && (
            <div
              onClick={() => setCurrentRoute('purchase-bills')}
              className="bg-card border border-border/80 hover:border-blue-500/60 rounded-xl p-3 shadow-xs hover:shadow-sm transition-all cursor-pointer group flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <TrendingDown className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Purchase
                  </div>
                  <div className="text-sm font-bold font-mono text-foreground group-hover:text-blue-600 transition-colors">
                    ₹ {(metrics?.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => removeWidget('purchases', e)}
                className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground rounded transition-opacity"
                title="Hide widget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 3. Cash in Hand (Point 4 -> opens banking-cash) */}
          {activeWidgets.cashInHand && (
            <div
              onClick={() => setCurrentRoute('banking-cash')}
              className="bg-card border border-border/80 hover:border-teal-500/60 rounded-xl p-3 shadow-xs hover:shadow-sm transition-all cursor-pointer group flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Cash in Hand
                  </div>
                  <div className="text-sm font-bold font-mono text-foreground group-hover:text-teal-600 transition-colors">
                    ₹ {(metrics?.cashInHand || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => removeWidget('cashInHand', e)}
                className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground rounded transition-opacity"
                title="Hide widget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 4. Low Stock Items (Point 4 -> opens items) */}
          {activeWidgets.lowStock && (
            <div
              onClick={() => setCurrentRoute('items')}
              className="bg-card border border-border/80 hover:border-rose-500/60 rounded-xl p-3 shadow-xs hover:shadow-sm transition-all cursor-pointer group flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Low Stock Items
                  </div>
                  <div className="text-sm font-bold font-mono text-rose-600 dark:text-rose-400">
                    {metrics?.lowStockItems?.length || 0} Items Alert
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => removeWidget('lowStock', e)}
                className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground rounded transition-opacity"
                title="Hide widget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 5. Total Bank Balance (Point 4 -> opens banking-banks) */}
          {activeWidgets.bankBalance && (
            <div
              onClick={() => setCurrentRoute('banking-banks')}
              className="bg-card border border-border/80 hover:border-purple-500/60 rounded-xl p-3 shadow-xs hover:shadow-sm transition-all cursor-pointer group flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                  <Landmark className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Total Bank Balance
                  </div>
                  <div className="text-sm font-bold font-mono text-foreground group-hover:text-purple-600 transition-colors">
                    ₹ {(metrics?.bankBalances || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => removeWidget('bankBalance', e)}
                className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground rounded transition-opacity"
                title="Hide widget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* 6. Expense (Point 4 -> opens purchase-expenses) */}
          {activeWidgets.expenses && (
            <div
              onClick={() => setCurrentRoute('purchase-expenses')}
              className="bg-card border border-border/80 hover:border-amber-500/60 rounded-xl p-3 shadow-xs hover:shadow-sm transition-all cursor-pointer group flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Expense
                  </div>
                  <div className="text-sm font-bold font-mono text-foreground group-hover:text-amber-600 transition-colors">
                    ₹ 0.00
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => removeWidget('expenses', e)}
                className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground rounded transition-opacity"
                title="Hide widget"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Add Widget Button (Point 6) */}
          <button
            onClick={() => setIsWidgetDrawerOpen(true)}
            className="w-full py-2.5 px-3 bg-card hover:bg-secondary/60 border border-dashed border-border rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all shadow-xs mt-1"
          >
            <Plus className="w-4 h-4 text-primary" />
            <span>+ Add Widget</span>
          </button>
        </div>
      </div>

      {/* =========================================================================
          POINT 5: MOST USED REPORTS QUICK BAR
          Pills: Sale, Purchase, Day Book, Profit & Loss, Stock Summary + View All
      ========================================================================= */}
      <div className="bg-card border border-border/90 rounded-xl p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              Most Used Reports
            </h3>
          </div>
          <button
            onClick={() => setCurrentRoute('reports')}
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
          >
            <span>View All Reports</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {[
            { label: 'Sale', route: 'reports' as AppRoute, icon: TrendingUp },
            { label: 'Purchase', route: 'reports' as AppRoute, icon: TrendingDown },
            { label: 'Day Book', route: 'reports' as AppRoute, icon: Wallet },
            { label: 'Profit & Loss', route: 'reports' as AppRoute, icon: Landmark },
            { label: 'Stock Summary', route: 'reports' as AppRoute, icon: Boxes },
          ].map((pill) => (
            <button
              key={pill.label}
              onClick={() => setCurrentRoute(pill.route)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-secondary/50 hover:bg-primary/10 hover:text-primary border border-border/80 text-xs font-semibold text-foreground transition-all group"
            >
              <pill.icon className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-colors" />
              <span>{pill.label}</span>
              <ChevronRight className="w-3 h-3 opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
            </button>
          ))}
          <button
            onClick={() => setCurrentRoute('reports')}
            className="px-3 py-2 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
          >
            View All →
          </button>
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
              Save Widget Layout
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
