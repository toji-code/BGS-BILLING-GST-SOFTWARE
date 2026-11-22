import React from 'react';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './features/dashboard/DashboardView';
import { SettingsView } from './features/settings/SettingsView';
import { useUIStore } from './store/ui.store';
import { Users, Package, ShoppingCart, ShoppingBag, Landmark, FileBarChart2 } from 'lucide-react';
import { Card, CardContent } from './components/ui/card';

export const App: React.FC = () => {
  const { currentRoute } = useUIStore();

  const renderContent = () => {
    switch (currentRoute) {
      case 'dashboard':
        return <DashboardView />;
      case 'settings':
        return <SettingsView />;
      case 'parties':
        return (
          <PlaceholderView
            icon={Users}
            title="Parties Management (Customers & Suppliers)"
            phase="Phase 2: Master Data Management"
            description="Manage customers and suppliers directory, GSTIN validator, dual billing/shipping addresses, credit limits, and outstanding ledger balances."
          />
        );
      case 'items':
        return (
          <PlaceholderView
            icon={Package}
            title="Items & Inventory Catalog"
            phase="Phase 2: Master Data Management"
            description="Product & service directory, base/secondary unit converters, HSN/SAC codes, stock tracking, and wholesale pricing tiers."
          />
        );
      case 'sales':
        return (
          <PlaceholderView
            icon={ShoppingCart}
            title="Sales Invoicing & POS Terminal"
            phase="Phase 3: Sales Engine & Rapid POS Checkout"
            description="High-speed barcode checkout, tax calculation parity (inclusive/exclusive), discounts, cess, additional charges, and thermal printing."
          />
        );
      case 'purchases':
        return (
          <PlaceholderView
            icon={ShoppingBag}
            title="Purchases & Procurement"
            phase="Phase 4: Purchase, Inventory & Manufacturing"
            description="Purchase bills, purchase orders, debit notes, batch numbers, serial/IMEI tracking, and multi-warehouse stock management."
          />
        );
      case 'banking':
        return (
          <PlaceholderView
            icon={Landmark}
            title="Cash & Banking Ledger"
            phase="Phase 5: Banking, Cash & Payment Settlement"
            description="Payment-in/out vouchers, bill-by-bill FIFO allocation, bank-to-bank transfers, cheque clearing, and dynamic UPI QR codes."
          />
        );
      case 'reports':
        return (
          <PlaceholderView
            icon={FileBarChart2}
            title="Business & Statutory Reports (51 Reports)"
            phase="Phase 6: GST Compliance & Reports Suite"
            description="GSTR-1, GSTR-2, GSTR-3B, Profit & Loss, Balance Sheet, Day Book, Stock Summary, and Excel/PDF export engine."
          />
        );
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
            <span>Database Table Ready:</span>
            <span className="text-emerald-500">Connected</span>
          </div>
          <p className="text-[11px]">All required schema tables and indexes have been initialized in Phase 1.</p>
        </div>
      </CardContent>
    </Card>
  </div>
);
