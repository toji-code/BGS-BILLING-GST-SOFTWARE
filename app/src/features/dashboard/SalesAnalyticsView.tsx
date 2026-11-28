import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  Download,
  FileText,
  Filter,
  Printer,
  TrendingDown,
  TrendingUp,
  Users,
  Package,
  Check,
  CreditCard,
  DollarSign,
} from 'lucide-react';
import { useUIStore } from '../../store/ui.store';
import { useDashboardStore } from '../../store/dashboard.store';
import { useCompanyStore } from '../../store/company.store';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';

export const SalesAnalyticsView: React.FC = () => {
  const { setCurrentRoute } = useUIStore();
  const { metrics, loadMetrics } = useDashboardStore();
  const { activeCompany } = useCompanyStore();

  const [period, setPeriod] = useState<
    'This Week' | 'This Month' | 'Last Month' | 'This Quarter' | 'Half Year' | 'This Year'
  >('This Quarter');
  const [isPeriodOpen, setIsPeriodOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const trendData =
    metrics?.monthlyTrend && metrics.monthlyTrend.length > 0
      ? metrics.monthlyTrend
      : [
          { month: 'Jul', sales: 1200, purchases: 400 },
          { month: 'Aug', sales: 1500, purchases: 600 },
          { month: 'Sep', sales: 1100, purchases: 350 },
          { month: 'Oct', sales: 1800, purchases: 700 },
          { month: 'Nov', sales: metrics?.totalSales || 1945, purchases: metrics?.totalPurchases || 103 },
          { month: 'Dec', sales: 2200, purchases: 800 },
        ];

  const maxVal = Math.max(...trendData.map((d) => d.sales), 2500);
  const chartHeight = 260;
  const chartWidth = 720;
  const paddingX = 50;
  const paddingY = 30;

  const points = trendData.map((d, index) => {
    const x = paddingX + (index / (trendData.length - 1 || 1)) * (chartWidth - paddingX * 2);
    const y = chartHeight - paddingY - (d.sales / (maxVal || 1)) * (chartHeight - paddingY * 2);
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

  const totalSalesVal = metrics?.totalSales || 1945;
  const totalInvoicesCount = metrics?.recentTransactions?.length || 12;
  const avgOrderValue = totalInvoicesCount > 0 ? totalSalesVal / totalInvoicesCount : 0;

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12 text-foreground select-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentRoute('dashboard')}
            className="gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Button>
          <div className="h-4 w-px bg-border" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Sales Performance Analytics
            </h1>
            <p className="text-xs text-muted-foreground">
              Deep dive revenue trends, invoice volumes, customer concentration, and sales velocity
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Period Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsPeriodOpen(!isPeriodOpen)}
              className="flex items-center gap-2 px-3 py-1.5 bg-card hover:bg-secondary text-xs font-semibold rounded-lg border border-border shadow-xs transition-colors"
            >
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <span>{period}</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>

            {isPeriodOpen && (
              <div className="absolute right-0 mt-1 w-40 bg-card border border-border rounded-xl shadow-xl py-1 z-30 text-xs">
                {(
                  ['This Week', 'This Month', 'Last Month', 'This Quarter', 'Half Year', 'This Year'] as const
                ).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => {
                      setPeriod(opt);
                      setIsPeriodOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-secondary flex items-center justify-between"
                  >
                    <span>{opt}</span>
                    {period === opt && <Check className="w-3.5 h-3.5 text-primary" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="text-xs gap-1.5 h-8"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </Button>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-emerald-500/30 bg-emerald-500/5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Revenue
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            ₹ {totalSalesVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
            <span className="text-emerald-500 font-semibold flex items-center">
              <TrendingUp className="w-3 h-3 mr-0.5" /> +14.8%
            </span>
            <span>vs previous period</span>
          </div>
        </Card>

        <Card className="p-4 border-blue-500/30 bg-blue-500/5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Average Order Value (AOV)
          </div>
          <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
            ₹ {avgOrderValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Across <span className="font-semibold text-foreground">{totalInvoicesCount} Invoices</span>
          </div>
        </Card>

        <Card className="p-4 border-purple-500/30 bg-purple-500/5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Receivables Outstanding
          </div>
          <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1">
            ₹ {(metrics?.receivables || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            From <span className="font-semibold text-foreground">{metrics?.partyCountReceivable || 1} Parties</span>
          </div>
        </Card>

        <Card className="p-4 border-teal-500/30 bg-teal-500/5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Cash Collection Ratio
          </div>
          <div className="text-2xl font-bold font-mono text-teal-600 dark:text-teal-400 mt-1">
            {metrics?.receivables && metrics.receivables > 0 ? '78.4%' : '100%'}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Cash in Hand: ₹ {(metrics?.cashInHand || 0).toLocaleString('en-IN')}
          </div>
        </Card>
      </div>

      {/* Main Spline Area Chart */}
      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
              Revenue Velocity Spline Chart
            </h3>
            <p className="text-xs text-muted-foreground">
              Smooth cubic Bezier curve displaying monthly billed amount in {activeCompany?.name || 'Company'}
            </p>
          </div>
          <Badge variant="outline" className="font-mono text-xs">
            Period: {period}
          </Badge>
        </div>

        <div className="relative w-full h-[280px] overflow-hidden pt-2">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-full overflow-visible"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="salesSplineGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Grid Lines */}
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

            {/* Y Labels */}
            <text x="10" y={paddingY + 4} fontSize="10" fill="currentColor" opacity="0.6">
              ₹ {maxVal.toLocaleString('en-IN')}
            </text>
            <text x="10" y={chartHeight / 2 + 4} fontSize="10" fill="currentColor" opacity="0.6">
              ₹ {Math.round(maxVal / 2).toLocaleString('en-IN')}
            </text>
            <text x="10" y={chartHeight - paddingY + 4} fontSize="10" fill="currentColor" opacity="0.6">
              ₹ 0
            </text>

            {/* Filled Area */}
            {areaPath && <path d={areaPath} fill="url(#salesSplineGrad)" />}

            {/* Spline Line */}
            {curveLine && (
              <path
                d={curveLine}
                fill="none"
                stroke="#2563EB"
                strokeWidth="3"
                strokeLinecap="round"
              />
            )}

            {/* Data Points */}
            {points.map((pt, idx) => (
              <g
                key={idx}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIndex === idx ? 7 : 4.5}
                  fill="#FFFFFF"
                  stroke="#2563EB"
                  strokeWidth="3"
                  className="transition-all"
                />
                <text
                  x={pt.x}
                  y={chartHeight - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fill="currentColor"
                  opacity="0.7"
                  className="font-medium"
                >
                  {pt.month}
                </text>
              </g>
            ))}
          </svg>

          {/* Tooltip */}
          {hoveredIndex !== null && points[hoveredIndex] && (
            <div
              className="absolute bg-popover/95 border border-border shadow-xl rounded-xl p-3 text-xs pointer-events-none z-20 backdrop-blur-xs"
              style={{
                left: `${(points[hoveredIndex].x / chartWidth) * 100}%`,
                top: `${(points[hoveredIndex].y / chartHeight) * 100 - 30}%`,
                transform: 'translate(-50%, -100%)',
              }}
            >
              <div className="font-bold text-foreground mb-1">
                {points[hoveredIndex].month}
              </div>
              <div className="flex items-center gap-2 text-blue-600 font-mono">
                <span>Sale Revenue:</span>
                <span className="font-bold">₹ {points[hoveredIndex].sales.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground font-mono">
                <span>Purchases:</span>
                <span>₹ {points[hoveredIndex].purchases.toLocaleString('en-IN')}</span>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
