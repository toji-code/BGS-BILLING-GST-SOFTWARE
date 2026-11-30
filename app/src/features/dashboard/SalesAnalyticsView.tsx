import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
  Package,
  Layers,
  ArrowUpRight,
  Filter,
  RefreshCw,
  Sparkles,
  PieChart as PieChartIcon,
  BarChart2,
  LineChart,
  DollarSign,
  AlertTriangle,
} from 'lucide-react';
import { useUIStore } from '../../store/ui.store';
import { useCompanyStore } from '../../store/company.store';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
import { DeepBusinessAnalytics } from '../../types/reports';

type ChartMode = 'spline' | 'bar' | 'pie';
type ItemTab = 'top' | 'profit' | 'slow';

export const SalesAnalyticsView: React.FC = () => {
  const { setCurrentRoute } = useUIStore();
  const { activeCompany } = useCompanyStore();

  // Date Range state
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const monthStartStr = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
  }, []);

  const [startDate, setStartDate] = useState(monthStartStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [activeChip, setActiveChip] = useState<'this_week' | 'this_month' | 'last_month' | 'this_quarter' | 'half_year' | 'this_year' | 'custom'>('this_month');

  // View state
  const [analytics, setAnalytics] = useState<DeepBusinessAnalytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [chartMode, setChartMode] = useState<ChartMode>('spline');
  const [activeItemTab, setActiveItemTab] = useState<ItemTab>('top');
  const [itemSearchQuery, setItemSearchQuery] = useState('');

  // Load analytics from SQLite via IPC
  const fetchAnalytics = async (s: string, e: string) => {
    if (!window.api?.getDeepBusinessAnalytics) return;
    setLoading(true);
    try {
      const res = await window.api.getDeepBusinessAnalytics({ startDate: s, endDate: e });
      if (res.success && res.data) {
        setAnalytics(res.data);
      }
    } catch (err) {
      console.error('Failed to load deep business analytics:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(startDate, endDate);
  }, [startDate, endDate]);

  // Quick Date Filter Handlers
  const handleQuickFilter = (type: 'this_week' | 'this_month' | 'last_month' | 'this_quarter' | 'half_year' | 'this_year') => {
    const now = new Date();
    setActiveChip(type);
    let s = '';
    let e = todayStr;

    if (type === 'this_week') {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(now.getDate() - 7);
      s = oneWeekAgo.toISOString().slice(0, 10);
      e = todayStr;
    } else if (type === 'this_month') {
      s = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      e = todayStr;
    } else if (type === 'last_month') {
      s = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 10);
      e = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().slice(0, 10);
    } else if (type === 'this_quarter') {
      const currentQuarter = Math.floor(now.getMonth() / 3);
      s = new Date(now.getFullYear(), currentQuarter * 3, 1).toISOString().slice(0, 10);
      e = todayStr;
    } else if (type === 'half_year') {
      const halfYearAgo = new Date();
      halfYearAgo.setMonth(now.getMonth() - 6);
      s = halfYearAgo.toISOString().slice(0, 10);
      e = todayStr;
    } else if (type === 'this_year') {
      s = `${now.getFullYear()}-01-01`;
      e = todayStr;
    }

    setStartDate(s);
    setEndDate(e);
  };

  // Excel Export Handler (Generates clean CSV / Excel-ready file)
  const handleExportExcel = () => {
    if (!analytics) return;
    let csv = `EXECUTIVE SALES & REVENUE ANALYTICS REPORT\n`;
    csv += `Company: ${activeCompany?.name || 'Company'}\n`;
    csv += `Period: ${startDate} to ${endDate}\n\n`;

    csv += `EXECUTIVE ANNUAL KPIS\n`;
    csv += `Sales This Year,Cost This Year,Profits This Year,Margin %,Total Invoices,Average Order Value\n`;
    csv += `${analytics.annualKPIs.salesThisYear},${analytics.annualKPIs.costThisYear},${analytics.annualKPIs.profitsThisYear},${analytics.annualKPIs.marginPercentThisYear}%,${analytics.annualKPIs.totalInvoices},${analytics.annualKPIs.averageOrderValue}\n\n`;

    csv += `SELECTED PERIOD KPIS\n`;
    csv += `Period Sales,Period Cost,Period Profit,Margin %,Invoice Count,AOV,Growth vs Prev\n`;
    csv += `${analytics.periodKPIs.sales},${analytics.periodKPIs.cost},${analytics.periodKPIs.profits},${analytics.periodKPIs.marginPercent}%,${analytics.periodKPIs.invoiceCount},${analytics.periodKPIs.averageOrderValue},${analytics.periodKPIs.growthPercent}%\n\n`;

    csv += `TOP PERFORMING ITEMS\n`;
    csv += `Item Name,Category,Quantity Sold,Revenue,Profit\n`;
    analytics.topPerformingItems.forEach((i) => {
      csv += `"${i.itemName}","${i.categoryName}",${i.qtySold},${i.revenue},${i.profit}\n`;
    });
    csv += `\n`;

    csv += `MOST PROFITABLE ITEMS\n`;
    csv += `Item Name,Revenue,Cost,Profit,Margin %\n`;
    analytics.mostProfitableItems.forEach((i) => {
      csv += `"${i.itemName}",${i.revenue},${i.cost},${i.profit},${i.marginPercent}%\n`;
    });
    csv += `\n`;

    csv += `TOP CUSTOMERS\n`;
    csv += `Customer Name,Phone,Total Sales,Invoices,Receivable Balance\n`;
    analytics.topCustomers.forEach((c) => {
      csv += `"${c.partyName}","${c.phone}",${c.totalSales},${c.invoiceCount},${c.receivableBalance}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Sales_Analytics_${startDate}_to_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Graph Calculations for Spline / Bar
  const buckets = analytics?.trendBuckets || [];
  const maxRevenue = Math.max(...buckets.map((b) => b.sales), 100);

  // Cubic spline SVG path generator
  const splinePaths = useMemo(() => {
    if (buckets.length === 0) return { linePath: '', areaPath: '' };
    const width = 800;
    const height = 240;
    const paddingX = 40;
    const paddingY = 25;
    const graphW = width - paddingX * 2;
    const graphH = height - paddingY * 2;

    const points = buckets.map((b, idx) => {
      const x = paddingX + (idx / Math.max(buckets.length - 1, 1)) * graphW;
      const y = height - paddingY - (b.sales / maxRevenue) * graphH;
      return { x, y };
    });

    if (points.length === 1) {
      const p = points[0];
      return {
        linePath: `M ${p.x - 20} ${p.y} L ${p.x + 20} ${p.y}`,
        areaPath: `M ${p.x - 20} ${height - paddingY} L ${p.x - 20} ${p.y} L ${p.x + 20} ${p.y} L ${p.x + 20} ${height - paddingY} Z`,
      };
    }

    // Monotone cubic spline path construction
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }

    const last = points[points.length - 1];
    const first = points[0];
    const areaD = `${d} L ${last.x.toFixed(1)} ${height - paddingY} L ${first.x.toFixed(1)} ${height - paddingY} Z`;

    return { linePath: d, areaPath: areaD };
  }, [buckets, maxRevenue]);

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-20 text-foreground select-none">
      {/* =========================================================================
          TOP EXECUTIVE HEADER & DATE SELECTOR
      ========================================================================= */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentRoute('dashboard')}
            className="gap-2 text-muted-foreground hover:text-foreground font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Dashboard</span>
          </Button>

          <div className="h-4 w-px bg-border" />

          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>Deep Business Analytics & Executive Intelligence</span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Real-time SQLite transaction telemetry, profit margins, product velocity & receivables
            </p>
          </div>
        </div>

        {/* Action Controls & Date Picker Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Filter Chips */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-border text-xs font-medium">
            <button
              onClick={() => handleQuickFilter('this_week')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                activeChip === 'this_week' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              This Week
            </button>
            <button
              onClick={() => handleQuickFilter('this_month')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                activeChip === 'this_month' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              This Month
            </button>
            <button
              onClick={() => handleQuickFilter('last_month')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                activeChip === 'last_month' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Last Month
            </button>
            <button
              onClick={() => handleQuickFilter('this_quarter')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                activeChip === 'this_quarter' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              This Quarter
            </button>
            <button
              onClick={() => handleQuickFilter('half_year')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                activeChip === 'half_year' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Half Year
            </button>
            <button
              onClick={() => handleQuickFilter('this_year')}
              className={`px-2.5 py-1 rounded-md transition-all ${
                activeChip === 'this_year' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              This Year
            </button>
          </div>

          {/* Custom Date Range Selector */}
          <div className="flex items-center gap-1.5 bg-card border border-border rounded-lg px-2.5 py-1 text-xs">
            <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setActiveChip('custom');
              }}
              className="bg-transparent border-0 text-foreground font-mono text-xs focus:outline-none cursor-pointer"
            />
            <span className="text-muted-foreground">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setActiveChip('custom');
              }}
              className="bg-transparent border-0 text-foreground font-mono text-xs focus:outline-none cursor-pointer"
            />
          </div>

          {/* Export Toolbar */}
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportExcel}
            className="gap-1.5 text-xs font-semibold"
            title="Export full analytics to Excel / CSV"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export Excel</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
            className="gap-1.5 text-xs font-semibold"
            title="Print or Save as PDF"
          >
            <Printer className="w-3.5 h-3.5 text-blue-600" />
            <span>PDF / Print</span>
          </Button>
        </div>
      </div>

      {/* =========================================================================
          EXECUTIVE ANNUAL PERFORMANCE STRIP (Point 4)
      ========================================================================= */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-indigo-700/50 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
              Annual Cumulative Pace ({new Date().getFullYear()})
            </span>
            <Badge variant="outline" className="text-[10px] bg-blue-500/20 text-blue-200 border-blue-400/30">
              Calendar Year
            </Badge>
          </div>
          <span className="text-[11px] text-blue-300 font-mono">
            Direct SQLite Database Synthesis
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div>
            <div className="text-[11px] text-blue-300 font-medium">Sales This Year</div>
            <div className="text-lg font-bold font-mono mt-0.5 text-white">
              ₹ {(analytics?.annualKPIs.salesThisYear || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-blue-300 font-medium">Cost This Year</div>
            <div className="text-lg font-bold font-mono mt-0.5 text-blue-100">
              ₹ {(analytics?.annualKPIs.costThisYear || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-blue-300 font-medium">Profits This Year</div>
            <div className="text-lg font-bold font-mono mt-0.5 text-emerald-300">
              ₹ {(analytics?.annualKPIs.profitsThisYear || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              <span className="text-xs font-normal text-emerald-400 ml-1.5">
                ({analytics?.annualKPIs.marginPercentThisYear || 0}%)
              </span>
            </div>
          </div>
          <div>
            <div className="text-[11px] text-blue-300 font-medium">Average Order Value</div>
            <div className="text-lg font-bold font-mono mt-0.5 text-white">
              ₹ {(analytics?.annualKPIs.averageOrderValue || 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-blue-300 font-medium">Total Invoices</div>
            <div className="text-lg font-bold font-mono mt-0.5 text-white">
              {analytics?.annualKPIs.totalInvoices || 0}
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          SELECTED PERIOD KPIS (5 Cards)
      ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Period Revenue
          </div>
          <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
            ₹ {(analytics?.periodKPIs.sales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1 font-medium">
            <span>Billed in period</span>
          </div>
        </Card>

        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Cost of Goods
          </div>
          <div className="text-2xl font-bold font-mono text-slate-700 dark:text-slate-300 mt-1">
            ₹ {(analytics?.periodKPIs.cost || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Item purchase baseline
          </div>
        </Card>

        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Gross Profit
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            ₹ {(analytics?.periodKPIs.profits || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold mt-1">
            {analytics?.periodKPIs.marginPercent || 0}% Gross Margin
          </div>
        </Card>

        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Invoices & AOV
          </div>
          <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1">
            {analytics?.periodKPIs.invoiceCount || 0}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            AOV: ₹ {(analytics?.periodKPIs.averageOrderValue || 0).toLocaleString('en-IN')}
          </div>
        </Card>

        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Velocity Growth
          </div>
          <div
            className={`text-2xl font-bold font-mono mt-1 flex items-center gap-1 ${
              (analytics?.periodKPIs.growthPercent || 0) >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {(analytics?.periodKPIs.growthPercent || 0) >= 0 ? (
              <TrendingUp className="w-5 h-5 stroke-[2.5]" />
            ) : (
              <TrendingDown className="w-5 h-5 stroke-[2.5]" />
            )}
            <span>{Math.abs(analytics?.periodKPIs.growthPercent || 0)}%</span>
          </div>
          <div className="text-xs text-muted-foreground mt-1 truncate">
            {analytics?.periodKPIs.comparisonText || 'vs previous period'}
          </div>
        </Card>
      </div>

      {/* =========================================================================
          REAL-TIME TREND CHART (Spline Area, Bar, Pie Modes)
      ========================================================================= */}
      <Card className="p-5 bg-card border-border shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-border mb-4">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <LineChart className="w-4 h-4 text-primary" />
              <span>Revenue Trend & Velocity Distribution</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Period breakdown over {buckets.length} timeline data points ({startDate} to {endDate})
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-border text-xs font-medium">
            <button
              onClick={() => setChartMode('spline')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all ${
                chartMode === 'spline' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LineChart className="w-3.5 h-3.5" />
              <span>Spline</span>
            </button>
            <button
              onClick={() => setChartMode('bar')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all ${
                chartMode === 'bar' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Bar</span>
            </button>
            <button
              onClick={() => setChartMode('pie')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition-all ${
                chartMode === 'pie' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5" />
              <span>Pie</span>
            </button>
          </div>
        </div>

        {/* Chart Render Area */}
        {loading ? (
          <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
            <RefreshCw className="w-5 h-5 animate-spin mr-2" />
            Synthesizing SQLite data...
          </div>
        ) : buckets.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
            No sales transactions found in selected period.
          </div>
        ) : chartMode === 'spline' ? (
          /* Spline Mode */
          <div className="w-full overflow-hidden">
            <svg viewBox="0 0 800 240" className="w-full h-64 overflow-visible">
              <defs>
                <linearGradient id="analyticsGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Y Axis Gridlines */}
              <line x1="40" y1="25" x2="760" y2="25" stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1="40" y1="80" x2="760" y2="80" stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1="40" y1="135" x2="760" y2="135" stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1="40" y1="190" x2="760" y2="190" stroke="#e2e8f0" strokeDasharray="3 3" />
              <line x1="40" y1="215" x2="760" y2="215" stroke="#cbd5e1" strokeWidth="1" />

              {/* Spline Area and Stroke */}
              <path d={splinePaths.areaPath} fill="url(#analyticsGradient)" />
              <path d={splinePaths.linePath} fill="none" stroke="#2563eb" strokeWidth="2.5" />

              {/* Data points */}
              {buckets.map((b, idx) => {
                const x = 40 + (idx / Math.max(buckets.length - 1, 1)) * 720;
                const y = 240 - 25 - (b.sales / maxRevenue) * 190;
                return (
                  <g key={b.key} className="group cursor-pointer">
                    <circle cx={x} y={y} r="3.5" fill="#2563eb" stroke="#ffffff" strokeWidth="1.5" />
                    {/* Tooltip on hover */}
                    <title>{`${b.label}: ₹ ${b.sales.toLocaleString('en-IN')} (${b.invoiceCount} invoices)`}</title>
                  </g>
                );
              })}

              {/* X Axis Labels */}
              {buckets.map((b, idx) => {
                if (buckets.length > 15 && idx % Math.ceil(buckets.length / 10) !== 0) return null;
                const x = 40 + (idx / Math.max(buckets.length - 1, 1)) * 720;
                return (
                  <text key={b.key} x={x} y="232" textAnchor="middle" fontSize="10" fill="#94a3b8" fontFamily="sans-serif">
                    {b.label}
                  </text>
                );
              })}
            </svg>
          </div>
        ) : chartMode === 'bar' ? (
          /* Bar Mode */
          <div className="w-full h-64 flex items-end gap-1.5 px-4 pt-4 pb-6 border-b border-border">
            {buckets.map((b) => {
              const heightPct = maxRevenue > 0 ? (b.sales / maxRevenue) * 100 : 0;
              return (
                <div key={b.key} className="flex-1 flex flex-col items-center h-full justify-end group relative">
                  <div
                    className="w-full bg-blue-500 hover:bg-blue-600 rounded-t transition-all"
                    style={{ height: `${Math.max(heightPct, 3)}%` }}
                    title={`${b.label}: ₹ ${b.sales.toLocaleString('en-IN')}`}
                  />
                  <span className="text-[9px] text-muted-foreground truncate w-full text-center mt-1">
                    {b.label}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          /* Pie / Donut Mode */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-4">
            <div className="flex flex-col justify-center space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Revenue Share by Product
              </h4>
              {(analytics?.salesByProduct || []).map((p, idx) => {
                const colors = ['bg-blue-600', 'bg-indigo-600', 'bg-emerald-600', 'bg-amber-500', 'bg-purple-600'];
                const color = colors[idx % colors.length];
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground truncate pr-2">{p.name} ({p.category})</span>
                      <div className="flex items-center gap-2 font-mono shrink-0">
                        <span className="text-muted-foreground text-[10px]">{p.percentage}%</span>
                        <span className="font-bold text-foreground">₹ {p.value.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                    <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                      <div className={`${color} h-full rounded-full transition-all`} style={{ width: `${p.percentage}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col justify-center space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Top Customers Share
              </h4>
              {(analytics?.topCustomers || []).slice(0, 5).map((c, idx) => {
                const tot = analytics?.periodKPIs.sales || 1;
                const pct = Math.round((c.totalSales / tot) * 100);
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground truncate pr-2">{c.partyName}</span>
                      <div className="flex items-center gap-2 font-mono shrink-0">
                        <span className="text-muted-foreground text-[10px]">{pct}%</span>
                        <span className="font-bold text-foreground">₹ {c.totalSales.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                    <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>

      {/* =========================================================================
          ITEM INTELLIGENCE (Top Performing, Most Profitable, Slow-Moving)
      ========================================================================= */}
      <Card className="p-5 bg-card border-border shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-border mb-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-foreground">Item Performance & Inventory Intelligence</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Tabs */}
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-border text-xs font-medium">
              <button
                onClick={() => setActiveItemTab('top')}
                className={`px-3 py-1 rounded-md transition-all ${
                  activeItemTab === 'top' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Top Performing ({analytics?.topPerformingItems.length || 0})
              </button>
              <button
                onClick={() => setActiveItemTab('profit')}
                className={`px-3 py-1 rounded-md transition-all ${
                  activeItemTab === 'profit' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Most Profitable ({analytics?.mostProfitableItems.length || 0})
              </button>
              <button
                onClick={() => setActiveItemTab('slow')}
                className={`px-3 py-1 rounded-md transition-all ${
                  activeItemTab === 'slow' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Slow-Moving ({analytics?.slowMovingItems.length || 0})
              </button>
            </div>

            <div className="relative w-44">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Filter items..."
                value={itemSearchQuery}
                onChange={(e) => setItemSearchQuery(e.target.value)}
                className="w-full bg-secondary/40 border border-border rounded-lg pl-7 pr-2 py-1 text-xs text-foreground focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Tab Content Table */}
        <div className="overflow-x-auto">
          {activeItemTab === 'top' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-[11px] font-semibold uppercase">
                  <th className="py-2.5 px-3">Item Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Qty Sold</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                  <th className="py-2.5 px-3 text-right">Gross Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {(analytics?.topPerformingItems || [])
                  .filter((i) => !itemSearchQuery || i.itemName.toLowerCase().includes(itemSearchQuery.toLowerCase()))
                  .map((item, idx) => (
                    <tr key={idx} className="hover:bg-secondary/40 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-foreground">{item.itemName}</td>
                      <td className="py-2.5 px-3 text-muted-foreground">{item.categoryName}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">{item.qtySold}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                        ₹ {item.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ₹ {item.profit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeItemTab === 'profit' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-[11px] font-semibold uppercase">
                  <th className="py-2.5 px-3">Item Name</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                  <th className="py-2.5 px-3 text-right">Cost</th>
                  <th className="py-2.5 px-3 text-right">Profit</th>
                  <th className="py-2.5 px-3 text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {(analytics?.mostProfitableItems || [])
                  .filter((i) => !itemSearchQuery || i.itemName.toLowerCase().includes(itemSearchQuery.toLowerCase()))
                  .map((item, idx) => (
                    <tr key={idx} className="hover:bg-secondary/40 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-foreground">{item.itemName}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                        ₹ {item.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted-foreground">
                        ₹ {item.cost.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        ₹ {item.profit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                          {item.marginPercent}%
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}

          {activeItemTab === 'slow' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground text-[11px] font-semibold uppercase">
                  <th className="py-2.5 px-3">Item Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3 text-right">Current Stock</th>
                  <th className="py-2.5 px-3 text-right">Stock Value</th>
                  <th className="py-2.5 px-3 text-right">Qty Sold in Period</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {(analytics?.slowMovingItems || [])
                  .filter((i) => !itemSearchQuery || i.itemName.toLowerCase().includes(itemSearchQuery.toLowerCase()))
                  .map((item, idx) => (
                    <tr key={idx} className="hover:bg-secondary/40 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-foreground flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>{item.itemName}</span>
                      </td>
                      <td className="py-2.5 px-3 text-muted-foreground">{item.categoryName}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">{item.currentStock}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                        ₹ {item.stockValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-rose-600 dark:text-rose-400">
                        {item.qtySoldInPeriod} sold
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* =========================================================================
          CUSTOMER INTELLIGENCE (Top 10 Customers, Inactive Customers & Credit Receivables)
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top 10 Customers */}
        <Card className="p-5 bg-card border-border shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Top Customers</span>
            </h3>
            <span className="text-[11px] text-muted-foreground font-mono">
              {analytics?.topCustomers.length || 0} Listed
            </span>
          </div>

          <div className="space-y-3">
            {(!analytics?.topCustomers || analytics.topCustomers.length === 0) ? (
              <div className="text-xs text-muted-foreground py-6 text-center">
                No customer transactions in period.
              </div>
            ) : (
              analytics.topCustomers.map((c) => (
                <div key={c.partyId} className="flex items-center justify-between text-xs py-1 border-b border-border/40 last:border-0">
                  <div className="overflow-hidden pr-2">
                    <div className="font-semibold text-foreground truncate">{c.partyName}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">{c.phone || 'No Phone'}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold font-mono text-blue-600 dark:text-blue-400">
                      ₹ {c.totalSales.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono">
                      {c.invoiceCount} bills
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Inactive Customers */}
        <Card className="p-5 bg-card border-border shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span>Inactive Customers</span>
            </h3>
            <span className="text-[11px] text-muted-foreground font-mono">
              0 Sales in Period
            </span>
          </div>

          <div className="space-y-3">
            {(!analytics?.inactiveCustomers || analytics.inactiveCustomers.length === 0) ? (
              <div className="text-xs text-muted-foreground py-6 text-center">
                All customers actively purchased!
              </div>
            ) : (
              analytics.inactiveCustomers.map((c) => (
                <div key={c.partyId} className="flex items-center justify-between text-xs py-1 border-b border-border/40 last:border-0">
                  <div className="overflow-hidden pr-2">
                    <div className="font-semibold text-foreground truncate">{c.partyName}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">Last: {c.lastTxnDate}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs text-muted-foreground">
                      Bal: ₹ {c.receivableBalance.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Credit by Customers (Receivables) */}
        <Card className="p-5 bg-card border-border shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-rose-600" />
              <span>Receivables Ledger</span>
            </h3>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setCurrentRoute('parties')}
              className="text-[11px] text-blue-600 hover:text-blue-700 h-6 px-1.5"
            >
              All Parties &rarr;
            </Button>
          </div>

          <div className="space-y-3">
            {(!analytics?.receivablesByCustomer || analytics.receivablesByCustomer.length === 0) ? (
              <div className="text-xs text-muted-foreground py-6 text-center">
                Zero outstanding receivables!
              </div>
            ) : (
              analytics.receivablesByCustomer.map((c) => (
                <div key={c.partyId} className="flex items-center justify-between text-xs py-1 border-b border-border/40 last:border-0">
                  <div className="overflow-hidden pr-2">
                    <div className="font-semibold text-foreground truncate">{c.partyName}</div>
                    <div className="text-[10px] text-muted-foreground font-mono">
                      {c.pendingInvoicesCount} pending bills
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold font-mono text-rose-600 dark:text-rose-400">
                      ₹ {c.receivableBalance.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};
