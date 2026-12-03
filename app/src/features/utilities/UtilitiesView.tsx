import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Barcode,
  Calendar,
  CheckCircle2,
  Database,
  FileCode,
  FileSpreadsheet,
  KeyRound,
  LayoutGrid,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wrench,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { useUIStore } from '../../store/ui.store';
import { useItemStore } from '../../store/item.store';
import { usePartyStore } from '../../store/party.store';
import { AppRoute } from '../../types/route';
import {
  ExportMastersAndDataWorkspace,
  ImportItemsWorkspace,
  ImportPartiesWorkspace,
  TallyXmlWorkspace,
} from './UtilitiesImportersWorkspace';
import {
  AccountantAccessWorkspace,
  BarcodeLabelStudioWorkspace,
  BulkUpdateItemsWorkspace,
  SalesmenTrackerWorkspace,
  SetupBusinessWorkspace,
} from './UtilitiesOperationsWorkspace';
import {
  CloseFinancialYearWorkspace,
  RecycleBinWorkspace,
  VerifyHealDataWorkspace,
} from './UtilitiesDiagnosticsWorkspace';
import { VyaparMigrationWorkspace } from './VyaparMigrationWorkspace';

interface UtilityToolMeta {
  route: AppRoute;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.FC<{ className?: string }>;
  tone: string;
}

const UTILITY_TOOLS: UtilityToolMeta[] = [
  {
    route: 'utilities-import-items',
    title: '1. Import Items',
    subtitle: 'Excel/CSV mapper, Rapid Barcode Scanner & .vyp backup reader.',
    badge: '3-Mode Wizard',
    icon: Package,
    tone: 'bg-emerald-500/10 text-emerald-600',
  },
  {
    route: 'utilities-import-vyapar',
    title: '2. Import From Vyapar (.vyp)',
    subtitle: '4-step read-only company, party, stock, account & balance migration wizard.',
    badge: '4-Step Wizard',
    icon: Database,
    tone: 'bg-teal-500/10 text-teal-600',
  },
  {
    route: 'utilities-setup-business',
    title: '3. Set Up My Business',
    subtitle: 'Interactive 7-step company profile, GSTIN, UPI & master checklist.',
    badge: 'Checklist',
    icon: Sparkles,
    tone: 'bg-indigo-500/10 text-indigo-600',
  },
  {
    route: 'utilities-ca-access',
    title: '3. Accountant / CA Access',
    subtitle: 'Read-only CA account credentials & 1-click CA Audit Package.',
    badge: 'CA Ready',
    icon: KeyRound,
    tone: 'bg-sky-500/10 text-sky-600',
  },
  {
    route: 'utilities-barcode',
    title: '4. Barcode Generator',
    subtitle: 'Thermal roll & A4 sticker label designer with live PDF/Print.',
    badge: 'Label Studio',
    icon: Barcode,
    tone: 'bg-purple-500/10 text-purple-600',
  },
  {
    route: 'utilities-bulk-items',
    title: '5. Update Items in Bulk',
    subtitle: '3-Tab inline spreadsheet (Pricing, Stock, Info) & Excel round-trip.',
    badge: 'Spreadsheet',
    icon: SlidersHorizontal,
    tone: 'bg-amber-500/10 text-amber-600',
  },
  {
    route: 'utilities-import-tally',
    title: '6. Import From Tally',
    subtitle: 'Parse TallyPrime/ERP9 XML Ledgers, Stock Items & Vouchers.',
    badge: 'XML Importer',
    icon: FileCode,
    tone: 'bg-orange-500/10 text-orange-600',
  },
  {
    route: 'utilities-import-parties',
    title: '7. Import Parties',
    subtitle: 'Bulk import customers & suppliers with GSTIN validation.',
    badge: 'Contacts',
    icon: Users,
    tone: 'bg-blue-500/10 text-blue-600',
  },
  {
    route: 'utilities-salesmen',
    title: '8. Track Your Salesmen',
    subtitle: 'Staff commission %, monthly targets & bill-wise leaderboard.',
    badge: 'Commissions',
    icon: Award,
    tone: 'bg-yellow-500/10 text-yellow-600',
  },
  {
    route: 'utilities-export-tally',
    title: '9. Exports To Tally',
    subtitle: 'Date-filtered TallyPrime <ENVELOPE> XML generator.',
    badge: 'XML Exporter',
    icon: Upload,
    tone: 'bg-cyan-500/10 text-cyan-600',
  },
  {
    route: 'utilities-export-masters',
    title: '10. Export Items & Parties',
    subtitle: 'Excel (.xlsx) & CSV downloads with live store_stock valuations.',
    badge: 'Excel / CSV',
    icon: FileSpreadsheet,
    tone: 'bg-teal-500/10 text-teal-600',
  },
  {
    route: 'utilities-export-data',
    title: '11. Export Full Data',
    subtitle: 'Download complete JSON company snapshot or SQLite backup.',
    badge: 'Snapshot',
    icon: Database,
    tone: 'bg-violet-500/10 text-violet-600',
  },
  {
    route: 'utilities-verify-data',
    title: '12. Verify & Heal My Data',
    subtitle: '8-point SQLite integrity & stock parity scan with 1-click Auto-Fix.',
    badge: 'Auto-Healer',
    icon: ShieldCheck,
    tone: 'bg-emerald-500/10 text-emerald-600',
  },
  {
    route: 'utilities-recycle-bin',
    title: '13. Recycle Bin',
    subtitle: 'Restore or permanently purge cancelled bills, items & parties.',
    badge: 'Recovery',
    icon: Trash2,
    tone: 'bg-slate-500/10 text-slate-600',
  },
  {
    route: 'utilities-close-fy',
    title: '14. Close Financial Year',
    subtitle: '4-step statutory year-end rollover, P&L close & sequence reset.',
    badge: 'FY Rollover',
    icon: Calendar,
    tone: 'bg-rose-500/10 text-rose-600',
  },
];

export const UtilitiesView: React.FC = () => {
  const { currentRoute, setCurrentRoute } = useUIStore();
  const { loadItems, loadCategories } = useItemStore();
  const { loadParties } = usePartyStore();

  const [toast, setToast] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  const showToast = (kind: 'success' | 'error' | 'info', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 4200);
  };

  useEffect(() => {
    void loadItems();
    void loadCategories();
    void loadParties();
  }, [loadItems, loadCategories, loadParties]);

  const activeTool = UTILITY_TOOLS.find((t) => t.route === currentRoute) || null;

  const renderToolWorkspace = () => {
    switch (currentRoute) {
      case 'utilities-import-items':
        return <ImportItemsWorkspace onFeedback={showToast} />;
      case 'utilities-import-vyapar':
        return <VyaparMigrationWorkspace onFeedback={showToast} />;
      case 'utilities-setup-business':
        return <SetupBusinessWorkspace />;
      case 'utilities-ca-access':
        return <AccountantAccessWorkspace onFeedback={showToast} />;
      case 'utilities-barcode':
        return <BarcodeLabelStudioWorkspace onFeedback={showToast} />;
      case 'utilities-bulk-items':
        return <BulkUpdateItemsWorkspace onFeedback={showToast} />;
      case 'utilities-import-tally':
        return <TallyXmlWorkspace mode="import" onFeedback={showToast} />;
      case 'utilities-import-parties':
        return <ImportPartiesWorkspace onFeedback={showToast} />;
      case 'utilities-salesmen':
        return <SalesmenTrackerWorkspace onFeedback={showToast} />;
      case 'utilities-export-tally':
        return <TallyXmlWorkspace mode="export" onFeedback={showToast} />;
      case 'utilities-export-masters':
        return <ExportMastersAndDataWorkspace mode="masters" onFeedback={showToast} />;
      case 'utilities-export-data':
        return <ExportMastersAndDataWorkspace mode="full_data" onFeedback={showToast} />;
      case 'utilities-verify-data':
        return <VerifyHealDataWorkspace onFeedback={showToast} />;
      case 'utilities-recycle-bin':
        return <RecycleBinWorkspace onFeedback={showToast} />;
      case 'utilities-close-fy':
        return <CloseFinancialYearWorkspace onFeedback={showToast} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col min-h-full bg-background text-foreground p-5 space-y-5">
      {/* Feedback Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2.5 text-sm font-medium ${
            toast.kind === 'success'
              ? 'bg-emerald-950 text-emerald-100 border-emerald-700'
              : toast.kind === 'error'
                ? 'bg-rose-950 text-rose-100 border-rose-700'
                : 'bg-slate-900 text-slate-100 border-slate-700'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : toast.kind === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Utilities Command Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 flex items-center justify-center">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <button
                onClick={() => setCurrentRoute('utilities')}
                className="hover:text-foreground font-semibold"
              >
                Utilities & Data Operations
              </button>
              {activeTool && (
                <>
                  <span>/</span>
                  <span className="text-foreground font-bold">{activeTool.title}</span>
                </>
              )}
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {activeTool ? activeTool.title : 'Business Utilities, Migration & Data Operations Suite'}
            </h1>
            <p className="text-xs text-muted-foreground">
              {activeTool
                ? activeTool.subtitle
                : '14 SQLite-backed operational tools for imports, bulk edits, barcode labels, salesman commissions, CA access, data healing & year-end rollover.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeTool && (
            <Button variant="outline" size="sm" onClick={() => setCurrentRoute('utilities')}>
              <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
              All 14 Tools Overview
            </Button>
          )}
        </div>
      </div>

      {/* Quick Switcher Pill Bar */}
      <div className="flex flex-wrap gap-1.5 bg-secondary/60 p-1.5 rounded-xl border border-border">
        <button
          onClick={() => setCurrentRoute('utilities')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
            !activeTool
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-muted-foreground hover:text-foreground hover:bg-background/70'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          Overview (14)
        </button>
        {UTILITY_TOOLS.map((t) => {
          const Icon = t.icon;
          const active = currentRoute === t.route;
          return (
            <button
              key={t.route}
              onClick={() => setCurrentRoute(t.route)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-background/70'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{t.title.replace(/^\d+\.\s*/, '')}</span>
            </button>
          );
        })}
      </div>

      {/* Render Either Overview Grid or Active Tool Full-Screen Workspace */}
      {activeTool ? (
        <div>{renderToolWorkspace()}</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {UTILITY_TOOLS.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.route}
                onClick={() => setCurrentRoute(tool.route)}
                className="bg-card border border-border hover:border-indigo-500 rounded-2xl p-4 flex flex-col justify-between gap-4 cursor-pointer transition-all hover:shadow-md group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${tool.tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-secondary border border-border text-muted-foreground">
                      {tool.badge}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground group-hover:text-indigo-600 transition-colors">
                      {tool.title}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      {tool.subtitle}
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  className="w-full justify-between group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600"
                >
                  <span>Open Tool</span>
                  <span>→</span>
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
