import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  DollarSign,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useUIStore } from '../../store/ui.store';
import { useDashboardStore } from '../../store/dashboard.store';
import { useCompanyStore } from '../../store/company.store';
import { SalesGraphWidget } from './SalesGraphWidget';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
import { SalesTransaction } from '../../types/transaction';

export const SalesAnalyticsView: React.FC = () => {
  const { setCurrentRoute } = useUIStore();
  const { salesGraphData, loadSalesGraphData } = useDashboardStore();
  const { activeCompany } = useCompanyStore();

  const [invoices, setInvoices] = useState<SalesTransaction[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  useEffect(() => {
    loadSalesGraphData();
    if (window.api?.listSalesTransactions) {
      setLoadingInvoices(true);
      window.api
        .listSalesTransactions({ txn_type: 1 })
        .then((txns) => {
          setInvoices(txns || []);
          setLoadingInvoices(false);
        })
        .catch(() => setLoadingInvoices(false));
    }
  }, [loadSalesGraphData]);

  const totalRev = salesGraphData?.totalRevenue ?? 0;
  const buckets = salesGraphData?.buckets || [];
  const totalInvoicesInPeriod = buckets.reduce((sum, b) => sum + b.invoiceCount, 0);
  const avgOrderValue = totalInvoicesInPeriod > 0 ? Math.round(totalRev / totalInvoicesInPeriod) : 0;
  const isPositiveGrowth = (salesGraphData?.growthPercent || 0) >= 0;

  // Filter invoices by search
  const filteredInvoices = invoices.filter((inv) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      inv.txn_ref_number_char?.toLowerCase().includes(q) ||
      inv.customer_name?.toLowerCase().includes(q) ||
      inv.customer_phone?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 text-foreground select-none">
      {/* =========================================================================
          TOP HEADER
      ========================================================================= */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentRoute('dashboard')}
            className="gap-2 text-muted-foreground hover:text-foreground font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </Button>

          <div className="h-4 w-px bg-border" />

          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-primary" />
              <span>Sales Velocity & Revenue Analytics</span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Deep-dive SQLite transaction telemetry & revenue distribution for {activeCompany?.name || 'Company'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs px-3 py-1">
            Period: {salesGraphData?.periodLabel || 'This Month'}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            onClick={() => window.print()}
            className="gap-1.5 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </Button>
        </div>
      </div>

      {/* =========================================================================
          4 KPI CARDS FOR SELECTED PERIOD
      ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Revenue */}
        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Billed Revenue
          </div>
          <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
            ₹ {totalRev.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1 font-medium">
            <span>Period Total:</span>
            <span className="text-foreground">{salesGraphData?.periodLabel || 'This Month'}</span>
          </div>
        </Card>

        {/* Card 2: Period Growth */}
        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Period Growth Rate
          </div>
          <div
            className={`text-2xl font-bold font-mono mt-1 flex items-center gap-1 ${
              isPositiveGrowth
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isPositiveGrowth ? (
              <TrendingUp className="w-6 h-6 stroke-[2.5]" />
            ) : (
              <TrendingDown className="w-6 h-6 stroke-[2.5]" />
            )}
            <span>{Math.abs(salesGraphData?.growthPercent || 0)}%</span>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {salesGraphData?.comparisonText || 'vs previous period'}
          </div>
        </Card>

        {/* Card 3: Average Order Value */}
        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Average Order Value (AOV)
          </div>
          <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1">
            ₹ {avgOrderValue.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            From {totalInvoicesInPeriod} invoices in period
          </div>
        </Card>

        {/* Card 4: Total Invoices */}
        <Card className="p-4 bg-card border-border shadow-xs">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Invoices Billed
          </div>
          <div className="text-2xl font-bold font-mono text-foreground mt-1">
            {totalInvoicesInPeriod}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            Prev Period: ₹ {(salesGraphData?.previousPeriodRevenue || 0).toLocaleString('en-IN')}
          </div>
        </Card>
      </div>

      {/* =========================================================================
          FULL-SCREEN INTERACTIVE SALES GRAPH WIDGET
      ========================================================================= */}
      <div>
        <SalesGraphWidget height={320} enableDrillDown={false} className="shadow-sm" />
      </div>

      {/* =========================================================================
          BREAKDOWN SECTION: CUSTOMERS & PAYMENT MODES
      ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Top Customers Breakdown */}
        <Card className="p-5 bg-card border-border shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <span>Top Customers Revenue Share</span>
            </h3>
            <span className="text-xs text-muted-foreground font-mono">
              {salesGraphData?.breakdownByParty.length || 0} Parties
            </span>
          </div>

          <div className="space-y-3">
            {(!salesGraphData?.breakdownByParty || salesGraphData.breakdownByParty.length === 0) ? (
              <div className="text-xs text-muted-foreground py-6 text-center">
                No customer transactions in this period.
              </div>
            ) : (
              salesGraphData.breakdownByParty.map((p, idx) => {
                const pct = totalRev > 0 ? Math.round((p.value / totalRev) * 100) : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground truncate pr-2">{p.name}</span>
                      <div className="flex items-center gap-2 font-mono shrink-0">
                        <span className="text-muted-foreground text-[10px]">{pct}%</span>
                        <span className="font-bold text-foreground">₹ {p.value.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                    <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-primary h-full rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Payment Modes Breakdown */}
        <Card className="p-5 bg-card border-border shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-border mb-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>Collections by Payment Mode</span>
            </h3>
            <span className="text-xs text-muted-foreground font-mono">
              {salesGraphData?.breakdownByPayment.length || 0} Modes
            </span>
          </div>

          <div className="space-y-3">
            {(!salesGraphData?.breakdownByPayment || salesGraphData.breakdownByPayment.length === 0) ? (
              <div className="text-xs text-muted-foreground py-6 text-center">
                No payment entries recorded in this period.
              </div>
            ) : (
              salesGraphData.breakdownByPayment.map((pm, idx) => {
                const pct = totalRev > 0 ? Math.round((pm.value / totalRev) * 100) : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground truncate pr-2">{pm.name}</span>
                      <div className="flex items-center gap-2 font-mono shrink-0">
                        <span className="text-muted-foreground text-[10px]">{pct}%</span>
                        <span className="font-bold text-foreground">₹ {pm.value.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                    <div className="w-full bg-secondary h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-emerald-500 h-full rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* =========================================================================
          RECENT SALE INVOICES TABLE
      ========================================================================= */}
      <Card className="p-5 bg-card border-border shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-border mb-3">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              <span>Sale Invoices Ledger ({filteredInvoices.length})</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Committed tax invoices and bill settlements recorded in SQLite
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by Invoice # or Customer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-secondary/40 border border-border rounded-xl pl-8 pr-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground text-[11px] font-semibold uppercase">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Invoice #</th>
                <th className="py-2.5 px-3">Party Name</th>
                <th className="py-2.5 px-3">Payment Mode</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loadingInvoices ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-muted-foreground">
                    Loading invoices...
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-muted-foreground">
                    No sale invoices recorded yet.
                  </td>
                </tr>
              ) : (
                filteredInvoices.slice(0, 50).map((inv) => (
                  <tr key={inv.txn_id} className="hover:bg-secondary/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-muted-foreground">{inv.txn_date}</td>
                    <td className="py-2.5 px-3 font-semibold text-foreground">
                      {inv.txn_ref_number_char}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-foreground">
                      {inv.customer_name || 'Cash Customer'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-secondary text-secondary-foreground">
                        {inv.payment_type_name || 'Cash'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                          inv.txn_status === 3
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : inv.txn_status === 2
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                        }`}
                      >
                        {inv.txn_status === 3 ? 'Paid' : inv.txn_status === 2 ? 'Partial' : 'Unpaid'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-foreground">
                      ₹ {inv.txn_total_amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
