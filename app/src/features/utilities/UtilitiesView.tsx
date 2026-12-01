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
  Package,
  Barcode,
  Users,
  FileSpreadsheet,
  FileCode,
  Share2,
  SlidersHorizontal,
  KeyRound,
  FolderDown,
  LayoutGrid,
  AlertCircle,
  X,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { useItemStore } from '../../store/item.store';
import { usePartyStore } from '../../store/party.store';
import { useTaxStore } from '../../store/tax.store';
import { CalendarDatePicker } from '../../components/common/CalendarDatePicker';
import { BarcodeLabelModal } from '../items/BarcodeLabelModal';
import { BulkUpdateItemsModal } from '../items/BulkUpdateItemsModal';
import { exportReportToExcel, exportJsonFile } from '../../utils/export-utils';

export const UtilitiesView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'all_tools' | 'verify' | 'recycle' | 'close_year'>('all_tools');

  // Modals & Feedback State
  const [isBarcodeOpen, setIsBarcodeOpen] = useState(false);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isAccountantOpen, setIsAccountantOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { items, categories, loadItems, loadCategories } = useItemStore();
  const { parties, loadParties } = usePartyStore();
  const { taxCodes, loadTaxCodes } = useTaxStore();

  useEffect(() => {
    loadItems();
    loadCategories();
    loadParties();
    loadTaxCodes();
  }, [loadItems, loadCategories, loadParties, loadTaxCodes]);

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

  // 12 Tools Handlers (Point 22)
  const handleImportItems = async () => {
    try {
      const res = await window.api.openFileDialog('xlsx');
      if (res && !res.canceled && res.filePaths.length > 0) {
        const filePath = res.filePaths[0];
        const parsed = await window.api.previewExcel(filePath, 'items');
        if (parsed.success && parsed.preview) {
          const validRows = parsed.preview.rows.filter((r: any) => r.isValid);
          const importRes = await window.api.commitExcel(validRows, 'items');
          if (importRes.success) {
            setFeedback({ type: 'success', text: `Successfully imported ${importRes.committedCount} items!` });
            loadItems();
          } else {
            setFeedback({ type: 'error', text: importRes.error || 'Failed to import items.' });
          }
        }
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Import error.' });
    }
  };

  const handleImportParties = async () => {
    try {
      const res = await window.api.openFileDialog('xlsx');
      if (res && !res.canceled && res.filePaths.length > 0) {
        const filePath = res.filePaths[0];
        const parsed = await window.api.previewExcel(filePath, 'parties');
        if (parsed.success && parsed.preview) {
          const validRows = parsed.preview.rows.filter((r: any) => r.isValid);
          const importRes = await window.api.commitExcel(validRows, 'parties');
          if (importRes.success) {
            setFeedback({ type: 'success', text: `Successfully imported ${importRes.committedCount} parties!` });
            loadParties();
          } else {
            setFeedback({ type: 'error', text: importRes.error || 'Failed to import parties.' });
          }
        }
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Import error.' });
    }
  };

  const handleImportTally = async () => {
    try {
      const res = await window.api.openFileDialog('xml');
      if (res && !res.canceled && res.filePaths.length > 0) {
        const filePath = res.filePaths[0];
        const importRes = await window.api.importTallyXmlFile(filePath);
        if (importRes.success) {
          setFeedback({ type: 'success', text: `Imported ${importRes.importedLedgers} ledgers & ${importRes.importedItems} items from Tally XML!` });
          loadItems();
          loadParties();
        } else {
          setFeedback({ type: 'error', text: importRes.errors?.join(', ') || 'Failed to import Tally data.' });
        }
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Tally import error.' });
    }
  };

  const handleExportTally = async () => {
    try {
      const res = await window.api.exportTallyXml({
        exportMasters: true,
        exportVouchers: true,
      });
      if (res.success && res.xml) {
        const saveRes = await window.api.saveFileDialog('Tally_Export_Masters_Vouchers', 'xml');
        if (saveRes && !saveRes.canceled && saveRes.filePath) {
          await window.api.saveTallyExportToFile(saveRes.filePath, res.xml);
          setFeedback({ type: 'success', text: `Tally XML export saved to ${saveRes.filePath}` });
        }
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Tally export error.' });
    }
  };

  const handleExportItems = () => {
    exportReportToExcel(`Items_Catalog_${new Date().toISOString().split('T')[0]}`, [
      {
        name: 'Items',
        data: items.map((i) => ({
          'Item Name': i.item_name,
          Code: i.item_code || '',
          HSN: i.item_hsn_sac_code || '',
          'Sale Price': i.item_sale_unit_price || 0,
          'Purchase Price': i.item_purchase_unit_price || 0,
          'Current Stock': i.item_stock_quantity || 0,
          'Min Stock': i.item_min_stock_quantity || 0,
        })),
      },
    ]);
    setFeedback({ type: 'success', text: 'Exported items catalog to Excel!' });
  };

  const handleExportParties = () => {
    exportReportToExcel(`Parties_Directory_${new Date().toISOString().split('T')[0]}`, [
      {
        name: 'Parties',
        data: parties.map((p) => ({
          'Party Name': p.full_name,
          Type: p.name_type === 1 ? 'Customer' : p.name_type === 2 ? 'Supplier' : 'Both',
          Phone: p.phone_number || '',
          GSTIN: p.name_gstin_number || '',
          'Balance (₹)': p.amount || 0,
          Address: p.address || '',
        })),
      },
    ]);
    setFeedback({ type: 'success', text: 'Exported parties directory to Excel!' });
  };

  const handleExportMyData = () => {
    exportJsonFile(`Full_Business_Backup_${new Date().toISOString().split('T')[0]}`, {
      exportedAt: new Date().toISOString(),
      itemsCount: items.length,
      partiesCount: parties.length,
      items,
      parties,
    });
    setFeedback({ type: 'success', text: 'Downloaded complete business JSON data backup!' });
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

        {/* Tab Switcher (Point 22: All 12 Tools Hub) */}
        <div className="flex items-center bg-secondary/80 p-1 rounded-lg border border-border">
          <button
            onClick={() => setActiveTab('all_tools')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
              activeTab === 'all_tools'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            12 Utilities
          </button>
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

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`mt-3 p-3 rounded-xl border flex items-center justify-between text-xs animate-in fade-in ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* --- TAB 0: ALL 12 UTILITIES (Point 22) --- */}
      {activeTab === 'all_tools' && (
        <div className="pt-4 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {/* Tool 1: Import Items */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">1. Import Items</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Bulk import item catalog from Excel spreadsheet (.xlsx).
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleImportItems}
                  className="w-full text-xs font-semibold"
                >
                  Import Items
                </Button>
              </CardContent>
            </Card>

            {/* Tool 2: Accountant Access */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">2. Accountant Access</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Generate CA read-only credentials and financial audit export.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAccountantOpen(true)}
                  className="w-full text-xs font-semibold"
                >
                  View Credentials
                </Button>
              </CardContent>
            </Card>

            {/* Tool 3: Barcode Generator */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
                  <Barcode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">3. Barcode Generator</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Generate Code128 barcode labels for thermal & A4 sticker sheets.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsBarcodeOpen(true)}
                  className="w-full text-xs font-semibold"
                >
                  Generate Barcodes
                </Button>
              </CardContent>
            </Card>

            {/* Tool 4: Update Items Bulk */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">4. Update Items Bulk</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Batch update prices, tax rates, and categories across products.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsBulkOpen(true)}
                  className="w-full text-xs font-semibold"
                >
                  Bulk Edit Items
                </Button>
              </CardContent>
            </Card>

            {/* Tool 5: Import Tally Data */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
                  <FileCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">5. Import Tally</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Migrate XML masters and accounting ledgers from TallyPrime.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleImportTally}
                  className="w-full text-xs font-semibold"
                >
                  Import Tally XML
                </Button>
              </CardContent>
            </Card>

            {/* Tool 6: Import Parties */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">6. Import Parties</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Import customer and supplier contacts from Excel (.xlsx).
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleImportParties}
                  className="w-full text-xs font-semibold"
                >
                  Import Parties
                </Button>
              </CardContent>
            </Card>

            {/* Tool 7: Export to Tally */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">7. Export Tally</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Generate Tally XML file with vouchers and double-entry books.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportTally}
                  className="w-full text-xs font-semibold"
                >
                  Export Tally XML
                </Button>
              </CardContent>
            </Card>

            {/* Tool 8: Export Items */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">8. Export Items</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Download full product catalog and stock valuations to Excel.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportItems}
                  className="w-full text-xs font-semibold"
                >
                  Download Excel
                </Button>
              </CardContent>
            </Card>

            {/* Tool 9: Export Parties */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">9. Export Parties</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Export customer & supplier directory with balances to Excel.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportParties}
                  className="w-full text-xs font-semibold"
                >
                  Download Excel
                </Button>
              </CardContent>
            </Card>

            {/* Tool 10: Export My Data */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-violet-500/10 text-violet-600 flex items-center justify-center">
                  <FolderDown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">10. Export My Data</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Generate complete JSON business data backup package.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExportMyData}
                  className="w-full text-xs font-semibold"
                >
                  Export All Data
                </Button>
              </CardContent>
            </Card>

            {/* Tool 11: Verify My Data */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">11. Verify My Data</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Run database health diagnostics and 1-click ledger reconciliation.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setActiveTab('verify');
                    runVerification();
                  }}
                  className="w-full text-xs font-semibold"
                >
                  Run Diagnostics
                </Button>
              </CardContent>
            </Card>

            {/* Tool 12: Close Financial Year */}
            <Card className="border border-border bg-card hover:border-primary/50 transition-all hover:shadow-md flex flex-col justify-between">
              <CardContent className="p-4 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">12. Close Financial Year</h3>
                  <p className="text-xs text-muted-foreground mt-1">
                    Lock current year books and roll over balances to new financial year.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('close_year')}
                  className="w-full text-xs font-semibold"
                >
                  Close Year
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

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
                <div className="w-full sm:w-64">
                  <CalendarDatePicker
                    value={closingDate}
                    onChange={setClosingDate}
                    variant="form"
                    title="Select Financial Year Closing Date"
                  />
                </div>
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

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Button
                  variant="primary"
                  onClick={handleCloseYear}
                  disabled={closingInProgress}
                  className="bg-primary hover:bg-primary/90 text-xs px-6"
                >
                  <Lock className="w-4 h-4 mr-2" />
                  {closingInProgress ? 'Closing Year...' : 'Confirm & Close Financial Year'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    import('../../store/company.store').then(({ useCompanyStore }) => {
                      useCompanyStore.getState().setFiscalYearModalOpen(true);
                    });
                  }}
                  className="text-xs px-4"
                >
                  Open Archive & New FY Rollover Manager
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Barcode Generator Modal */}
      {isBarcodeOpen && (
        <BarcodeLabelModal
          item={items[0] || null}
          isOpen={isBarcodeOpen}
          onClose={() => setIsBarcodeOpen(false)}
        />
      )}

      {/* Bulk Update Items Modal */}
      {isBulkOpen && (
        <BulkUpdateItemsModal
          isOpen={isBulkOpen}
          onClose={() => setIsBulkOpen(false)}
          items={items}
          categories={categories}
          taxes={taxCodes}
          onUpdated={loadItems}
        />
      )}

      {/* Accountant Access Modal */}
      {isAccountantOpen && (
        <div
          onClick={() => setIsAccountantOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-foreground">Chartered Accountant Access</h3>
              </div>
              <button onClick={() => setIsAccountantOpen(false)} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground">
              Provide read-only audit access to your chartered accountant or tax practitioner. CA accounts can export Tally XML and GSTR returns without editing transactions.
            </p>

            <div className="bg-secondary/50 p-4 rounded-xl border border-border space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Access Role:</span>
                <span className="font-bold text-foreground">Statutory Auditor (Read-Only)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Portal URL:</span>
                <span className="font-mono text-primary font-semibold">https://audit.bgsbilling.local</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Firm Code:</span>
                <span className="font-mono font-bold text-foreground">BGS-8088224416</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">OTP Auth:</span>
                <span className="text-emerald-600 font-bold">Enabled via Email/SMS</span>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsAccountantOpen(false)} className="text-xs">
                Close
              </Button>
              <Button variant="primary" size="sm" onClick={() => { handleExportTally(); setIsAccountantOpen(false); }} className="text-xs">
                Export Audit Pack (Tally XML)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
