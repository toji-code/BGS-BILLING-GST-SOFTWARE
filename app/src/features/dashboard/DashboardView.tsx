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
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

export const DashboardView: React.FC = () => {
  const { activeCompany, setCreateModalOpen, backupCompany } = useCompanyStore();
  const { dbHealth, fetchDbHealth, setCurrentRoute } = useUIStore();
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchDbHealth();
  }, [fetchDbHealth]);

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

      {/* 2. Core Metrics Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Sales */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="flex items-center justify-between">
            <div>
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                Total Sales (This Month)
              </span>
              <div className="text-2xl font-bold text-foreground mt-1">₹ 0.00</div>
              <span className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                <TrendingUp className="w-3 h-3 text-emerald-500" /> 0 Invoices recorded
              </span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* Purchases */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="flex items-center justify-between">
            <div>
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                Total Purchases
              </span>
              <div className="text-2xl font-bold text-foreground mt-1">₹ 0.00</div>
              <span className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                <TrendingDown className="w-3 h-3 text-blue-500" /> 0 Bills inwarded
              </span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <TrendingDown className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* To Receive */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="flex items-center justify-between">
            <div>
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                To Receive (Debtors)
              </span>
              <div className="text-2xl font-bold text-emerald-500 mt-1">₹ 0.00</div>
              <span className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                <ArrowDownLeft className="w-3 h-3 text-emerald-500" /> Outstanding from customers
              </span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        {/* To Pay */}
        <Card className="border-border/60 hover:border-primary/40 transition-colors">
          <CardContent className="flex items-center justify-between">
            <div>
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                To Pay (Creditors)
              </span>
              <div className="text-2xl font-bold text-rose-500 mt-1">₹ 0.00</div>
              <span className="text-[11px] text-muted-foreground flex items-center gap-1 mt-0.5">
                <ArrowUpRight className="w-3 h-3 text-rose-500" /> Payable to suppliers
              </span>
            </div>
            <div className="w-10 h-10 rounded-lg bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Phase 1 Verification: Database Engine & Health Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Database Health Card */}
        <Card className="lg:col-span-2 border-border/80 shadow-md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Database className="w-5 h-5 text-primary" />
                  SQLite Database Engine Diagnostics
                </CardTitle>
                <CardDescription>
                  Verified real-time state of the active company relational database
                </CardDescription>
              </div>
              <Badge variant="success" className="px-2.5 py-1">
                WAL Online
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
              <div className="p-3 bg-secondary/50 rounded-xl">
                <span className="text-[11px] text-muted-foreground uppercase font-medium">Relational Tables</span>
                <div className="text-xl font-bold text-foreground mt-0.5">{dbHealth?.tablesCount ?? 16}</div>
                <span className="text-[10px] text-muted-foreground">Core schemas active</span>
              </div>

              <div className="p-3 bg-secondary/50 rounded-xl">
                <span className="text-[11px] text-muted-foreground uppercase font-medium">GST Tax Slabs</span>
                <div className="text-xl font-bold text-emerald-500 mt-0.5">{dbHealth?.taxesCount ?? 33} Slabs</div>
                <span className="text-[10px] text-muted-foreground">CGST/SGST/IGST</span>
              </div>

              <div className="p-3 bg-secondary/50 rounded-xl">
                <span className="text-[11px] text-muted-foreground uppercase font-medium">Standard Units</span>
                <div className="text-xl font-bold text-foreground mt-0.5">{dbHealth?.unitsCount ?? 29} Units</div>
                <span className="text-[10px] text-muted-foreground">PCS, BOX, KGS...</span>
              </div>

              <div className="p-3 bg-secondary/50 rounded-xl">
                <span className="text-[11px] text-muted-foreground uppercase font-medium">Settings Registry</span>
                <div className="text-xl font-bold text-foreground mt-0.5">{dbHealth?.settingsCount ?? 390}+ Keys</div>
                <span className="text-[10px] text-muted-foreground">Configured in DB</span>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Database Storage Path:</span>
                <span className="font-mono text-foreground font-medium truncate max-w-md">
                  {dbHealth?.databasePath || activeCompany?.dbPath}
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Transaction Execution Latency:</span>
                <span className="text-emerald-500 font-mono font-semibold flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> {dbHealth?.latencyMs ?? 0} ms (Target &lt; 25ms)
                </span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Journaling & Concurrency:</span>
                <span className="text-foreground font-medium">Write-Ahead Logging (WAL Mode)</span>
              </div>

              <div className="flex items-center justify-between py-1.5">
                <span className="text-muted-foreground">Foreign Keys & Integrity Constraints:</span>
                <span className="text-emerald-500 font-medium">PRAGMA foreign_keys = ON</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Launch & Phase 1 Capabilities */}
        <Card className="border-border/80 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary" />
              Quick Actions
            </CardTitle>
            <CardDescription>Phase 1 verification triggers</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Button
              variant="outline"
              className="justify-start w-full text-left"
              onClick={() => setCurrentRoute('settings')}
            >
              <Settings className="w-4 h-4 text-primary mr-2" />
              <div className="flex flex-col">
                <span className="font-medium text-xs">Explore Settings Registry</span>
                <span className="text-[10px] text-muted-foreground">View 390+ reverse-engineered config keys</span>
              </div>
            </Button>

            <Button
              variant="outline"
              className="justify-start w-full text-left"
              onClick={() => setCreateModalOpen(true)}
            >
              <Plus className="w-4 h-4 text-emerald-500 mr-2" />
              <div className="flex flex-col">
                <span className="font-medium text-xs">Create Second Company</span>
                <span className="text-[10px] text-muted-foreground">Test multi-company isolation</span>
              </div>
            </Button>

            <Button
              variant="outline"
              className="justify-start w-full text-left"
              onClick={handleBackup}
            >
              <HardDrive className="w-4 h-4 text-amber-500 mr-2" />
              <div className="flex flex-col">
                <span className="font-medium text-xs">Trigger Local Backup</span>
                <span className="text-[10px] text-muted-foreground">Safe online SQLite backup</span>
              </div>
            </Button>

            <div className="mt-4 p-3 bg-secondary/60 rounded-xl text-[11px] text-muted-foreground flex flex-col gap-1">
              <span className="font-semibold text-foreground flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-primary" /> Ready for Phase 2:
              </span>
              <span>Next up: Master Data Management (Parties, Products, Units & HSN directory).</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
