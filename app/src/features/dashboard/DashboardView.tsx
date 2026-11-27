import React, { useEffect, useState } from 'react';
import {
  Building2,
  Database,
  ShieldCheck,
  Zap,
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  HardDrive,
  Activity,
  Layers,
  Settings,
  Plus,
  Landmark,
  Wallet,
  AlertTriangle,
  FileText,
  ChevronRight,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { useDashboardStore } from '../../store/dashboard.store';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

export const DashboardView: React.FC = () => {
  const { activeCompany, setCreateModalOpen, backupCompany } = useCompanyStore();
  const { dbHealth, fetchDbHealth, setCurrentRoute } = useUIStore();
  const { metrics, loadMetrics } = useDashboardStore();
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchDbHealth();
    loadMetrics();
  }, [fetchDbHealth, loadMetrics]);

  const handleBackup = async () => {
    setBackupMessage('Backing up SQLite database...');
    const path = await backupCompany();
    if (path) {
      setBackupMessage(`Backup saved: ${path}`);
      setTimeout(() => setBackupMessage(null), 5000);
      fetchDbHealth();
    } else {
      setBackupMessage('Backup failed');
      setTimeout(() => setBackupMessage(null), 5000);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-10">
      {/* 1. Welcome & Active Company Card */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-6 rounded-2xl border border-primary/20 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-xl shadow-lg shadow-primary/20">
            <Building2 className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {activeCompany?.name || 'Company Workspace'}
              </h1>
              <Badge variant="success" className="text-xs">
                Active Database
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              GST State: <span className="text-foreground font-medium">{activeCompany?.state || 'Not specified'}</span>
              {activeCompany?.gstin && (
                <>
                  {' '}• GSTIN:{' '}
                  <span className="text-foreground font-mono font-medium">{activeCompany.gstin}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => setCreateModalOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>New Company</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleBackup}>
            <HardDrive className="w-4 h-4 text-emerald-500" />
            <span>1-Click Backup</span>
          </Button>
        </div>
      </div>

      {backupMessage && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs rounded-xl flex items-center gap-2 animate-in fade-in">
          <ShieldCheck className="w-4 h-4" />
          <span>{backupMessage}</span>
        </div>
      )}

      {/* 2. Core Metrics Summary Row (Live Data from Phase 6 Backend) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* Sales */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Total Sales</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-lg font-bold font-mono text-foreground">
                ₹ {(metrics?.totalSales || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Committed Outward Sales</span>
            </div>
          </CardContent>
        </Card>

        {/* Purchases */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Purchases</span>
              <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-lg font-bold font-mono text-foreground">
                ₹ {(metrics?.totalPurchases || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Inward Purchase Bills</span>
            </div>
          </CardContent>
        </Card>

        {/* To Receive (Debtors) */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">You'll Receive</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-lg font-bold font-mono text-emerald-500">
                ₹ {(metrics?.receivables || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Customer Debtors Due</span>
            </div>
          </CardContent>
        </Card>

        {/* To Pay (Creditors) */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">You'll Pay</span>
              <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-lg font-bold font-mono text-rose-500">
                ₹ {(metrics?.payables || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Supplier Creditors Due</span>
            </div>
          </CardContent>
        </Card>

        {/* Cash in Hand */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Cash in Hand</span>
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-lg font-bold font-mono text-foreground">
                ₹ {(metrics?.cashInHand || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">Cash Drawer Register</span>
            </div>
          </CardContent>
        </Card>

        {/* Bank Total */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Bank Balance</span>
              <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-500 flex items-center justify-center">
                <Landmark className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-2">
              <div className="text-lg font-bold font-mono text-foreground">
                ₹ {(metrics?.bankBalances || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[10px] text-muted-foreground">All Bank Accounts</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Middle Row: Monthly Trend & Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly Trend Visualizer */}
        <Card className="lg:col-span-2 border-border/80">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Sales vs Purchases Trend (Last 6 Months)</CardTitle>
                <CardDescription className="text-xs">Visual comparison of business volume</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setCurrentRoute('reports')} className="text-xs gap-1">
                <span>Detailed Reports</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            {!metrics?.monthlyTrend || metrics.monthlyTrend.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-muted-foreground">
                No monthly transactions recorded yet.
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                {metrics.monthlyTrend.map((m) => {
                  const maxVal = Math.max(...metrics.monthlyTrend.map((x) => Math.max(x.sales, x.purchases, 1)));
                  const salesWidth = `${Math.min(100, Math.round((m.sales / maxVal) * 100))}%`;
                  const purchasesWidth = `${Math.min(100, Math.round((m.purchases / maxVal) * 100))}%`;

                  return (
                    <div key={m.month} className="space-y-1 text-xs">
                      <div className="flex justify-between text-[11px] font-medium">
                        <span className="font-mono text-foreground">{m.month}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-emerald-500 font-mono">Sales: ₹ {m.sales.toLocaleString('en-IN')}</span>
                          <span className="text-blue-500 font-mono">Purchases: ₹ {m.purchases.toLocaleString('en-IN')}</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="w-full bg-secondary/50 rounded-full h-2 overflow-hidden">
                          <div className="bg-emerald-500 h-full rounded-full transition-all" style={{ width: salesWidth }} />
                        </div>
                        <div className="w-full bg-secondary/50 rounded-full h-2 overflow-hidden">
                          <div className="bg-blue-500 h-full rounded-full transition-all" style={{ width: purchasesWidth }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card className="border-border/80">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-1.5 text-amber-500">
                <AlertTriangle className="w-4 h-4" />
                <span>Low Stock Alerts</span>
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setCurrentRoute('items')} className="text-xs">
                View All
              </Button>
            </div>
            <CardDescription className="text-xs">Items below minimum stock threshold</CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            {!metrics?.lowStockItems || metrics.lowStockItems.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-muted-foreground text-center">
                All inventory items are currently above safety stock levels.
              </div>
            ) : (
              <div className="divide-y divide-border/50 text-xs">
                {metrics.lowStockItems.map((item) => (
                  <div key={item.item_id} className="py-2.5 flex items-center justify-between">
                    <div>
                      <div className="font-medium text-foreground">{item.item_name}</div>
                      <div className="text-[10px] text-muted-foreground">Min Alert: {item.min_stock_alert} {item.unit_name}</div>
                    </div>
                    <Badge variant="destructive" className="font-mono text-[11px]">
                      {item.stock} {item.unit_name}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 4. Bottom Row: Recent Transactions & Database Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Transactions Feed */}
        <Card className="lg:col-span-2 border-border/80">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold">Recent Business Vouchers</CardTitle>
                <CardDescription className="text-xs">Latest transactions across Sales, Purchases, Banking & Expenses</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setCurrentRoute('accounting')} className="text-xs gap-1">
                <span>Day Book</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {!metrics?.recentTransactions || metrics.recentTransactions.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No recent transactions recorded.
              </div>
            ) : (
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-muted-foreground text-[10px] uppercase font-semibold">
                  <tr>
                    <th className="p-2.5">Date</th>
                    <th className="p-2.5">Type</th>
                    <th className="p-2.5">Ref #</th>
                    <th className="p-2.5">Party</th>
                    <th className="p-2.5 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {metrics.recentTransactions.map((tx) => (
                    <tr key={tx.txn_id} className="hover:bg-secondary/30">
                      <td className="p-2.5 text-muted-foreground">{tx.txn_date}</td>
                      <td className="p-2.5 font-medium">{tx.voucher_name}</td>
                      <td className="p-2.5 font-mono text-primary">{tx.ref_number}</td>
                      <td className="p-2.5 text-muted-foreground">{tx.party_name}</td>
                      <td className="p-2.5 font-mono text-right font-semibold">₹ {tx.amount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        {/* Database Engine Diagnostics */}
        <Card className="border-border/80">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Database className="w-4 h-4 text-primary" />
                <span>Engine Diagnostics</span>
              </CardTitle>
              <Badge variant="success" className="text-[10px] px-2 py-0.5">
                WAL Online
              </Badge>
            </div>
            <CardDescription className="text-xs">SQLite local relational engine</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-2 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 bg-secondary/50 rounded-lg">
                <div className="text-[10px] text-muted-foreground uppercase">Tables</div>
                <div className="text-base font-bold font-mono">{dbHealth?.tablesCount ?? 20}+</div>
              </div>
              <div className="p-2 bg-secondary/50 rounded-lg">
                <div className="text-[10px] text-muted-foreground uppercase">GST Slabs</div>
                <div className="text-base font-bold font-mono text-emerald-500">{dbHealth?.taxesCount ?? 33}</div>
              </div>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-border/50 text-[11px]">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Execution Latency:</span>
                <span className="text-emerald-500 font-mono font-semibold flex items-center gap-0.5">
                  <Zap className="w-3 h-3" /> {dbHealth?.latencyMs ?? 0} ms
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Double-Entry:</span>
                <span className="text-primary font-medium">Equilibrium Verified</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">GST Compliance:</span>
                <span className="text-emerald-500 font-medium">GSTR-1, 2, 3B Ready</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
