import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Calendar,
  RefreshCw,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Wrench,
  Layers,
  ArrowRight,
  Database,
  Lock,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

export const UtilitiesView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'verify' | 'recycle' | 'close_year'>('verify');

  // Verify Data State
  const [verifying, setVerifying] = useState(false);
  const [verificationReport, setVerificationReport] = useState<any>(null);
  const [fixing, setFixing] = useState(false);

  // Recycle Bin State
  const [recycleData, setRecycleData] = useState<{ transactions: any[]; items: any[]; parties: any[] }>({
    transactions: [],
    items: [],
    parties: [],
  });
  const [recycleType, setRecycleType] = useState<'transactions' | 'items' | 'parties'>('transactions');
  const [recycleLoading, setRecycleLoading] = useState(false);

  // Close Financial Year State
  const [closingDate, setClosingDate] = useState('2026-03-31');
  const [closingResult, setClosingResult] = useState<any>(null);
  const [closingInProgress, setClosingInProgress] = useState(false);

  // Loaders
  const runVerification = async () => {
    setVerifying(true);
    try {
      const res = await window.api.verifyData();
      if (res.success && res.report) {
        setVerificationReport(res.report);
      }
    } catch (err) {
      console.error('Data verification error:', err);
    } finally {
      setVerifying(false);
    }
  };

  const runAutoFix = async () => {
    if (!window.confirm('Run automated database reconciliation? This will correct negative inventory and assign standard fallback HSN codes.')) return;
    setFixing(true);
    try {
      await window.api.autoFixDataIssues();
      await runVerification();
    } catch (err) {
      console.error('Auto fix error:', err);
    } finally {
      setFixing(false);
    }
  };

  const loadRecycleBin = async () => {
    setRecycleLoading(true);
    try {
      const res = await window.api.getRecycleBin();
      if (res.success && res.data) {
        setRecycleData(res.data);
      }
    } catch (err) {
      console.error('Recycle bin error:', err);
    } finally {
      setRecycleLoading(false);
    }
  };

  const handleRestore = async (entityType: 'transaction' | 'item' | 'party', id: number) => {
    if (!window.confirm(`Restore this ${entityType}?`)) return;
    try {
      await window.api.restoreFromRecycleBin(entityType, id);
      await loadRecycleBin();
    } catch (err) {
      console.error('Restore error:', err);
    }
  };

  const handlePurge = async (entityType: 'transaction' | 'item' | 'party', id: number) => {
    if (!window.confirm(`PERMANENTLY delete this ${entityType}? This action cannot be undone.`)) return;
    try {
      await window.api.purgeFromRecycleBin(entityType, id);
      await loadRecycleBin();
    } catch (err) {
      console.error('Purge error:', err);
    }
  };

  const handleCloseYear = async () => {
    if (!window.confirm(`Are you sure you want to CLOSE the financial year up to ${closingDate}? Net profit/loss will be transferred to Reserves & Surplus balance sheet equity.`)) return;
    setClosingInProgress(true);
    try {
      const res = await window.api.closeFinancialYear(closingDate);
      if (res.success) {
        setClosingResult(res);
      }
    } catch (err) {
      console.error('Close year error:', err);
    } finally {
      setClosingInProgress(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'verify') runVerification();
    if (activeTab === 'recycle') loadRecycleBin();
  }, [activeTab]);

  return (
    <div className="flex flex-col h-full bg-background text-foreground select-none p-4 overflow-y-auto">
      {/* Top Banner & Sub-Tabs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2">
            <Wrench className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-bold text-foreground">Business Utilities & Diagnostics</h1>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Diagnostic verification, soft-deleted recycle bin recovery, and statutory financial year closing.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-secondary/80 p-1 rounded-lg border border-border">
          <button
            onClick={() => setActiveTab('verify')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'verify'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Verify My Data
          </button>
          <button
            onClick={() => setActiveTab('recycle')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'recycle'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Recycle Bin
          </button>
          <button
            onClick={() => setActiveTab('close_year')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'close_year'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Close Financial Year
          </button>
        </div>
      </div>

      {/* --- TAB 1: VERIFY MY DATA --- */}
      {activeTab === 'verify' && (
        <div className="space-y-6 pt-4">
          {/* Health Score Overview */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Database Health</span>
                  <div className="text-2xl font-black mt-1 text-foreground flex items-center gap-2">
                    {verificationReport ? `${verificationReport.health_score}/100` : '--'}
                    {verificationReport?.is_healthy ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    ) : (
                      <AlertTriangle className="w-5 h-5 text-amber-500" />
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {verificationReport?.is_healthy ? 'All Core Integrity Tests Passed' : 'Issues Detected'}
                  </span>
                </div>
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  verificationReport?.is_healthy ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'
                }`}>
                  <ShieldCheck className="w-6 h-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Double-Entry Equilibrium</span>
                  <div className="text-lg font-bold mt-1 text-foreground flex items-center gap-1.5">
                    {verificationReport?.ledger_balanced ? (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Balanced
                      </span>
                    ) : (
                      <span className="text-red-600 flex items-center gap-1">
                        <XCircle className="w-4 h-4" /> Discrepancy (₹{verificationReport?.difference?.toFixed(2) || '0.00'})
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    Debits: ₹{verificationReport?.total_debits?.toLocaleString('en-IN') || '0'} | Credits: ₹{verificationReport?.total_credits?.toLocaleString('en-IN') || '0'}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Negative Stock Items</span>
                  <div className="text-2xl font-bold mt-1 text-foreground">
                    {verificationReport?.negative_stock_items?.length || 0}
                  </div>
                  <span className="text-[11px] text-muted-foreground">Stock below 0 inventory</span>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-border bg-card">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-muted-foreground">Missing HSN Codes</span>
                  <div className="text-2xl font-bold mt-1 text-foreground">
                    {verificationReport?.missing_hsn_items?.length || 0}
                  </div>
                  <span className="text-[11px] text-muted-foreground">Taxable items missing HSN</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center justify-between bg-card p-3 rounded-lg border border-border">
            <div className="text-xs text-muted-foreground">
              Last integrity scan: {verificationReport?.scanned_at ? new Date(verificationReport.scanned_at).toLocaleString() : 'Not scanned yet'}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={runVerification}
                disabled={verifying}
                className="text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${verifying ? 'animate-spin' : ''}`} />
                Re-Scan Database
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={runAutoFix}
                disabled={fixing}
                className="text-xs bg-emerald-600 hover:bg-emerald-700"
              >
                <Wrench className="w-3.5 h-3.5 mr-1.5" />
                1-Click Auto-Reconcile
              </Button>
            </div>
          </div>

          {/* Issue Details Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Negative Stock Items */}
            <Card className="border border-border bg-card">
              <CardHeader className="py-3 px-4 border-b border-border">
                <CardTitle className="text-xs font-bold text-foreground flex items-center justify-between">
                  <span>Negative Stock Items ({verificationReport?.negative_stock_items?.length || 0})</span>
                  <Badge variant="outline" className="text-[10px]">Stock Alert</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 max-h-60 overflow-y-auto">
                {verificationReport?.negative_stock_items?.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    No negative inventory detected. Stock records are healthy.
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/40 text-muted-foreground">
                      <tr>
                        <th className="py-2 px-3">Item Name</th>
                        <th className="py-2 px-3">Item Code</th>
                        <th className="py-2 px-3 text-right">Current Stock</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {verificationReport?.negative_stock_items?.map((item: any) => (
                        <tr key={item.item_id} className="hover:bg-muted/50">
                          <td className="py-2 px-3 font-medium">{item.item_name}</td>
                          <td className="py-2 px-3 text-muted-foreground">{item.item_code || '-'}</td>
                          <td className="py-2 px-3 text-right font-bold text-red-600">
                            {item.item_stock_quantity}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>

            {/* Missing HSN Code Items */}
            <Card className="border border-border bg-card">
              <CardHeader className="py-3 px-4 border-b border-border">
                <CardTitle className="text-xs font-bold text-foreground flex items-center justify-between">
                  <span>Taxable Items Missing HSN ({verificationReport?.missing_hsn_items?.length || 0})</span>
                  <Badge variant="outline" className="text-[10px]">GST Statutory</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0 max-h-60 overflow-y-auto">
                {verificationReport?.missing_hsn_items?.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    All taxable items have valid HSN/SAC codes.
                  </div>
                ) : (
                  <table className="w-full text-xs text-left">
                    <thead className="bg-secondary/40 text-muted-foreground">
                      <tr>
                        <th className="py-2 px-3">Item Name</th>
                        <th className="py-2 px-3">Tax Slab</th>
                        <th className="py-2 px-3 text-right">Action Needed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {verificationReport?.missing_hsn_items?.map((item: any) => (
                        <tr key={item.item_id} className="hover:bg-muted/50">
                          <td className="py-2 px-3 font-medium">{item.item_name}</td>
                          <td className="py-2 px-3">{item.tax_rate}% GST</td>
                          <td className="py-2 px-3 text-right text-amber-600 font-semibold">
                            Missing HSN
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* --- TAB 2: RECYCLE BIN --- */}
      {activeTab === 'recycle' && (
        <div className="space-y-4 pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setRecycleType('transactions')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  recycleType === 'transactions' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                }`}
              >
                Cancelled Invoices ({recycleData.transactions.length})
              </button>
              <button
                onClick={() => setRecycleType('items')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  recycleType === 'items' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                }`}
              >
                Archived Items ({recycleData.items.length})
              </button>
              <button
                onClick={() => setRecycleType('parties')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  recycleType === 'parties' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                }`}
              >
                Archived Parties ({recycleData.parties.length})
              </button>
            </div>

            <Button variant="outline" size="sm" onClick={loadRecycleBin} className="text-xs">
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${recycleLoading ? 'animate-spin' : ''}`} />
              Refresh Bin
            </Button>
          </div>

          <Card className="border border-border bg-card">
            <CardContent className="p-0">
              {recycleType === 'transactions' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/40 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Invoice No</th>
                      <th className="py-2.5 px-3">Party Name</th>
                      <th className="py-2.5 px-3 text-right">Total Amount</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recycleData.transactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          No cancelled transactions found in Recycle Bin.
                        </td>
                      </tr>
                    ) : (
                      recycleData.transactions.map((t) => (
                        <tr key={t.txn_id} className="hover:bg-muted/50">
                          <td className="py-2.5 px-3">{t.txn_date}</td>
                          <td className="py-2.5 px-3 font-semibold text-primary">{t.invoice_number}</td>
                          <td className="py-2.5 px-3">{t.party_name || 'Cash Customer'}</td>
                          <td className="py-2.5 px-3 text-right font-bold">₹{Number(t.total_amount).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-center">
                            <Badge variant="destructive" className="text-[10px]">Cancelled</Badge>
                          </td>
                          <td className="py-2.5 px-3 text-right space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRestore('transaction', t.txn_id)}
                              className="h-7 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                            >
                              <RotateCcw className="w-3 h-3 mr-1" /> Restore
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePurge('transaction', t.txn_id)}
                              className="h-7 text-xs text-red-600 border-red-500/30 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3 h-3 mr-1" /> Purge
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {recycleType === 'items' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/40 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="py-2.5 px-3">Item Name</th>
                      <th className="py-2.5 px-3">Item Code</th>
                      <th className="py-2.5 px-3 text-right">Sales Price</th>
                      <th className="py-2.5 px-3 text-right">Stock</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recycleData.items.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-muted-foreground">
                          No archived items found in Recycle Bin.
                        </td>
                      </tr>
                    ) : (
                      recycleData.items.map((i) => (
                        <tr key={i.item_id} className="hover:bg-muted/50">
                          <td className="py-2.5 px-3 font-semibold">{i.item_name}</td>
                          <td className="py-2.5 px-3 text-muted-foreground">{i.item_code || '-'}</td>
                          <td className="py-2.5 px-3 text-right font-bold">₹{Number(i.sales_price).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right">{i.item_stock_quantity}</td>
                          <td className="py-2.5 px-3 text-right space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRestore('item', i.item_id)}
                              className="h-7 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                            >
                              <RotateCcw className="w-3 h-3 mr-1" /> Restore
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePurge('item', i.item_id)}
                              className="h-7 text-xs text-red-600 border-red-500/30 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3 h-3 mr-1" /> Purge
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {recycleType === 'parties' && (
                <table className="w-full text-xs text-left">
                  <thead className="bg-secondary/40 text-muted-foreground border-b border-border">
                    <tr>
                      <th className="py-2.5 px-3">Party Name</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3 text-right">Closing Balance</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recycleData.parties.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-muted-foreground">
                          No archived parties found in Recycle Bin.
                        </td>
                      </tr>
                    ) : (
                      recycleData.parties.map((p) => (
                        <tr key={p.name_id} className="hover:bg-muted/50">
                          <td className="py-2.5 px-3 font-semibold">{p.name}</td>
                          <td className="py-2.5 px-3 text-muted-foreground">{p.mobile_number || '-'}</td>
                          <td className="py-2.5 px-3 text-right font-bold">₹{Number(p.balance).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRestore('party', p.name_id)}
                              className="h-7 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10"
                            >
                              <RotateCcw className="w-3 h-3 mr-1" /> Restore
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handlePurge('party', p.name_id)}
                              className="h-7 text-xs text-red-600 border-red-500/30 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3 h-3 mr-1" /> Purge
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* --- TAB 3: CLOSE FINANCIAL YEAR --- */}
      {activeTab === 'close_year' && (
        <div className="space-y-6 pt-4 max-w-2xl">
          <Card className="border border-border bg-card">
            <CardHeader className="py-4 px-6 border-b border-border">
              <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                <Lock className="w-5 h-5 text-primary" />
                Year-End Accounting Closing Wizard
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 text-xs text-foreground space-y-2">
                <p className="font-semibold text-primary">How Financial Year Closing Works:</p>
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>Calculates Net Business Income (Sales - Purchases - Expenses) up to the closing date.</li>
                  <li>Generates an automated Year-End Closing Journal Entry in the double-entry accounting ledger.</li>
                  <li>Transfers net earnings into <strong>Reserves & Surplus</strong> on the Balance Sheet.</li>
                  <li>Maintains customer receivable and supplier payable continuity for the upcoming year.</li>
                </ul>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  Financial Year Closing Date
                </label>
                <input
                  type="date"
                  value={closingDate}
                  onChange={(e) => setClosingDate(e.target.value)}
                  className="w-full sm:w-64 px-3 py-2 text-xs border border-border rounded-md bg-background text-foreground"
                />
              </div>

              {closingResult && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4 text-xs">
                  <div className="font-bold text-emerald-600 flex items-center gap-1.5 mb-1">
                    <CheckCircle2 className="w-4 h-4" /> Financial Year Closed Successfully!
                  </div>
                  <p className="text-muted-foreground">
                    Closing Date: <strong>{closingResult.closing_date}</strong> | Net Profit Transferred: <strong>₹{closingResult.net_profit?.toFixed(2)}</strong> (Voucher Entry #{closingResult.closing_entry_id})
                  </p>
                </div>
              )}

              <div className="pt-2">
                <Button
                  variant="primary"
                  onClick={handleCloseYear}
                  disabled={closingInProgress}
                  className="bg-primary hover:bg-primary/90 text-xs px-6"
                >
                  <Lock className="w-4 h-4 mr-2" />
                  {closingInProgress ? 'Closing Year...' : 'Confirm & Close Financial Year'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
