import React from 'react';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './features/dashboard/DashboardView';
import { SettingsView } from './features/settings/SettingsView';
import { PartiesView } from './features/parties/PartiesView';
import { ItemsView } from './features/items/ItemsView';
import { SalesListView } from './features/sales/SalesListView';
import { POSBillingView } from './features/pos/POSBillingView';
import { PurchasesListView } from './features/purchases/PurchasesListView';
import { WarehousesView } from './features/inventory/WarehousesView';
import { BatchSerialTrackerView } from './features/inventory/BatchSerialTrackerView';
import { ManufacturingView } from './features/manufacturing/ManufacturingView';
import { CashBankView } from './features/banking/CashBankView';
import { AccountingView } from './features/accounting/AccountingView';
import { ReportsView } from './features/reports/ReportsView';
import { DataPortabilityView } from './features/data-portability/DataPortabilityView';
import { UtilitiesView } from './features/utilities/UtilitiesView';
import { MarketingView } from './features/marketing/MarketingView';
import { useUIStore } from './store/ui.store';
import { Landmark, FileBarChart2 } from 'lucide-react';
import { Card, CardContent } from './components/ui/card';

export const App: React.FC = () => {
  const { currentRoute } = useUIStore();

  const renderContent = () => {
    switch (currentRoute) {
      case 'dashboard':
        return <DashboardView />;
      case 'parties':
        return <PartiesView />;
      case 'items':
        return <ItemsView />;
      case 'settings':
        return <SettingsView />;
      case 'sales':
        return <SalesListView />;
      case 'pos':
        return <POSBillingView />;
      case 'purchases':
        return <PurchasesListView />;
      case 'warehouses':
        return <WarehousesView />;
      case 'batch-serial':
        return <BatchSerialTrackerView />;
      case 'manufacturing':
        return <ManufacturingView />;
      case 'banking':
        return <CashBankView />;
      case 'accounting':
        return <AccountingView />;
      case 'reports':
        return <ReportsView />;
      case 'data-portability':
        return <DataPortabilityView />;
      case 'utilities':
        return <UtilitiesView />;
      case 'marketing':
        return <MarketingView />;
      default:
        return <DashboardView />;
    }
  };

  return <AppShell>{renderContent()}</AppShell>;
};

interface PlaceholderViewProps {
  icon: React.FC<{ className?: string }>;
  title: string;
  phase: string;
  description: string;
}

const PlaceholderView: React.FC<PlaceholderViewProps> = ({ icon: Icon, title, phase, description }) => (
  <div className="flex flex-col items-center justify-center min-h-[60vh] max-w-xl mx-auto text-center px-4">
    <Card className="border-border/80 shadow-lg p-8 w-full bg-card/80 backdrop-blur-sm">
      <CardContent className="flex flex-col items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shadow-inner">
          <Icon className="w-8 h-8" />
        </div>
        <div>
          <span className="text-xs font-semibold text-primary uppercase tracking-wider">{phase}</span>
          <h2 className="text-xl font-bold text-foreground mt-1">{title}</h2>
          <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{description}</p>
        </div>
        <div className="w-full bg-secondary/50 rounded-xl p-3 mt-2 text-left text-xs font-mono text-muted-foreground">
          <div className="flex items-center justify-between text-foreground font-semibold mb-1">
            <span>Roadmap Target</span>
            <span className="text-emerald-500">Upcoming</span>
          </div>
          <div className="text-[11px] space-y-1">
            <p>&bull; Modular TypeScript architecture</p>
            <p>&bull; Offline-first SQLite database</p>
            <p>&bull; 100% calculation parity with Vyapar specifications</p>
          </div>
        </div>
      </CardContent>
    </Card>
  </div>
);
