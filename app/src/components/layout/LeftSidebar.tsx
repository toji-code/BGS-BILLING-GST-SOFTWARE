import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  ShoppingBag,
  Landmark,
  BookOpen,
  FileBarChart2,
  Settings,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Zap,
  Lock,
  Plus,
  Warehouse,
  Boxes,
  Factory,
  Crown,
  Building2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useUIStore, AppRoute } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';
import { useCompanyStore } from '../../store/company.store';
import { cn } from '../ui/button';

export const LeftSidebar: React.FC = () => {
  const { currentRoute, setCurrentRoute, sidebarCollapsed, toggleSidebar } = useUIStore();
  const { canAccessRoute } = useAuthStore();
  const { activeCompany, setCreateModalOpen } = useCompanyStore();

  const [saleExpanded, setSaleExpanded] = useState(true);
  const [purchaseExpanded, setPurchaseExpanded] = useState(true);
  const [bankingExpanded, setBankingExpanded] = useState(false);
  const [inventoryExpanded, setInventoryExpanded] = useState(false);

  const navigate = (route: AppRoute) => {
    if (canAccessRoute(route)) {
      setCurrentRoute(route);
    }
  };

  return (
    <aside
      className={cn(
        'h-full border-r border-border bg-slate-900 text-slate-100 flex flex-col justify-between transition-all duration-200 select-none z-20 shrink-0',
        sidebarCollapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Top: Navigation Links */}
      <div className="flex flex-col py-2 px-2 gap-0.5 overflow-y-auto flex-1">
        {/* 1. Home / Dashboard */}
        <button
          onClick={() => navigate('dashboard')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left group',
            currentRoute === 'dashboard'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Dashboard' : undefined}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Home</span>}
        </button>

        {/* 2. Parties */}
        <div className="flex items-center group relative">
          <button
            onClick={() => navigate('parties')}
            className={cn(
              'flex-1 flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
              currentRoute === 'parties'
                ? 'bg-red-600 text-white font-bold shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Parties' : undefined}
          >
            <Users className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Parties</span>}
          </button>
          {!sidebarCollapsed && (
            <button
              onClick={() => navigate('parties')}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded opacity-0 group-hover:opacity-100 transition-opacity"
              title="Add Party"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 3. Items */}
        <div className="flex items-center group relative">
          <button
            onClick={() => navigate('items')}
            className={cn(
              'flex-1 flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
              currentRoute === 'items'
                ? 'bg-red-600 text-white font-bold shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Items & Stock' : undefined}
          >
            <Package className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span className="truncate">Items</span>}
          </button>
          {!sidebarCollapsed && (
            <button
              onClick={() => navigate('items')}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded opacity-0 group-hover:opacity-100 transition-opacity"
              title="Add Item"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 4. Sale Group (Expandable) */}
        <div>
          <button
            onClick={() => {
              if (sidebarCollapsed) {
                navigate('sales');
              } else {
                setSaleExpanded(!saleExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
              currentRoute === 'sales' || currentRoute === 'pos'
                ? 'text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Sale Hub' : undefined}
          >
            <div className="flex items-center gap-3">
              <ShoppingCart className="w-4 h-4 shrink-0 text-red-400" />
              {!sidebarCollapsed && <span>Sale</span>}
            </div>
            {!sidebarCollapsed && (
              <ChevronDown
                className={cn('w-3.5 h-3.5 transition-transform text-slate-400', !saleExpanded && '-rotate-90')}
              />
            )}
          </button>

          {!sidebarCollapsed && saleExpanded && (
            <div className="pl-7 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <button
                onClick={() => navigate('sales')}
                className={cn(
                  'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors text-left',
                  currentRoute === 'sales'
                    ? 'bg-red-600/90 text-white font-bold'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
                )}
              >
                <span>Sale Invoices</span>
                <span className="text-[10px] text-slate-500 hover:text-white">+</span>
              </button>

              <button
                onClick={() => navigate('pos')}
                className={cn(
                  'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors text-left',
                  currentRoute === 'pos'
                    ? 'bg-emerald-600 text-white font-bold'
                    : 'text-emerald-400 hover:bg-slate-800/80 hover:text-emerald-300'
                )}
              >
                <div className="flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>Vyapar POS</span>
                </div>
                <span className="text-[9px] px-1 bg-amber-400/20 text-amber-300 rounded font-bold">FAST</span>
              </button>
            </div>
          )}
        </div>

        {/* 5. Purchase & Expense (Expandable) */}
        <div>
          <button
            onClick={() => {
              if (sidebarCollapsed) {
                navigate('purchases');
              } else {
                setPurchaseExpanded(!purchaseExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
              currentRoute === 'purchases'
                ? 'text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Purchases' : undefined}
          >
            <div className="flex items-center gap-3">
              <ShoppingBag className="w-4 h-4 shrink-0 text-blue-400" />
              {!sidebarCollapsed && <span>Purchase & Expense</span>}
            </div>
            {!sidebarCollapsed && (
              <ChevronDown
                className={cn('w-3.5 h-3.5 transition-transform text-slate-400', !purchaseExpanded && '-rotate-90')}
              />
            )}
          </button>

          {!sidebarCollapsed && purchaseExpanded && (
            <div className="pl-7 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <button
                onClick={() => navigate('purchases')}
                className={cn(
                  'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors text-left',
                  currentRoute === 'purchases'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
                )}
              >
                <span>Purchase Bills</span>
                <span className="text-[10px] text-slate-500 hover:text-white">+</span>
              </button>
            </div>
          )}
        </div>

        {/* 6. Cash & Bank (Expandable) */}
        <div>
          <button
            onClick={() => {
              if (sidebarCollapsed) {
                navigate('banking');
              } else {
                setBankingExpanded(!bankingExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
              currentRoute === 'banking'
                ? 'bg-red-600 text-white font-bold shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Cash & Bank' : undefined}
          >
            <div className="flex items-center gap-3">
              <Landmark className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Cash & Bank</span>}
            </div>
            {!sidebarCollapsed && (
              <ChevronDown
                className={cn('w-3.5 h-3.5 transition-transform text-slate-400', !bankingExpanded && '-rotate-90')}
              />
            )}
          </button>

          {!sidebarCollapsed && bankingExpanded && (
            <div className="pl-7 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <button
                onClick={() => navigate('banking')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 text-left"
              >
                <span>Bank Accounts</span>
                <span className="text-[10px] text-slate-500">+</span>
              </button>
              <button
                onClick={() => navigate('banking')}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 text-left"
              >
                <span>Cash in Hand</span>
                <span className="text-[10px] text-slate-500">+</span>
              </button>
            </div>
          )}
        </div>

        {/* 7. Inventory & Manufacturing */}
        <div>
          <button
            onClick={() => {
              if (sidebarCollapsed) {
                navigate('warehouses');
              } else {
                setInventoryExpanded(!inventoryExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
              currentRoute === 'warehouses' || currentRoute === 'batch-serial' || currentRoute === 'manufacturing'
                ? 'text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Inventory' : undefined}
          >
            <div className="flex items-center gap-3">
              <Warehouse className="w-4 h-4 shrink-0 text-amber-400" />
              {!sidebarCollapsed && <span>Inventory & BOM</span>}
            </div>
            {!sidebarCollapsed && (
              <ChevronDown
                className={cn('w-3.5 h-3.5 transition-transform text-slate-400', !inventoryExpanded && '-rotate-90')}
              />
            )}
          </button>

          {!sidebarCollapsed && inventoryExpanded && (
            <div className="pl-7 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <button
                onClick={() => navigate('warehouses')}
                className={cn(
                  'w-full px-2.5 py-1.5 rounded-md text-[11px] text-left transition-colors',
                  currentRoute === 'warehouses' ? 'bg-amber-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Godowns & Stores
              </button>
              <button
                onClick={() => navigate('batch-serial')}
                className={cn(
                  'w-full px-2.5 py-1.5 rounded-md text-[11px] text-left transition-colors',
                  currentRoute === 'batch-serial' ? 'bg-amber-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Batch & Serial
              </button>
              <button
                onClick={() => navigate('manufacturing')}
                className={cn(
                  'w-full px-2.5 py-1.5 rounded-md text-[11px] text-left transition-colors',
                  currentRoute === 'manufacturing' ? 'bg-amber-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Manufacturing (BOM)
              </button>
            </div>
          )}
        </div>

        {/* 8. Accounting & Ledger */}
        <button
          onClick={() => navigate('accounting')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
            currentRoute === 'accounting'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Accounting & Ledger' : undefined}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Accounting</span>}
        </button>

        {/* 9. Reports */}
        <button
          onClick={() => navigate('reports')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
            currentRoute === 'reports'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Reports' : undefined}
        >
          <FileBarChart2 className="w-4 h-4 shrink-0 text-emerald-400" />
          {!sidebarCollapsed && <span className="truncate">Reports (51)</span>}
        </button>

        {/* 10. Grow Your Business */}
        <button
          onClick={() => navigate('marketing')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
            currentRoute === 'marketing'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'WhatsApp Marketing & Store' : undefined}
        >
          <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
          {!sidebarCollapsed && <span className="truncate">Marketing & Store</span>}
        </button>

        {/* 11. Utilities */}
        <button
          onClick={() => navigate('utilities')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
            currentRoute === 'utilities'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Utilities, Verify & Recycle Bin' : undefined}
        >
          <Wrench className="w-4 h-4 shrink-0 text-emerald-400" />
          {!sidebarCollapsed && <span className="truncate">Utilities</span>}
        </button>

        {/* 12. Sync, Share & Backup */}
        <button
          onClick={() => navigate('data-portability')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
            currentRoute === 'data-portability'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Sync, Share & Backup' : undefined}
        >
          <ArrowLeftRight className="w-4 h-4 shrink-0 text-cyan-400" />
          {!sidebarCollapsed && <span className="truncate">Sync & Backup</span>}
        </button>

        {/* 13. Settings */}
        <button
          onClick={() => navigate('settings')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
            currentRoute === 'settings'
              ? 'bg-blue-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Settings' : undefined}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Settings</span>}
        </button>
      </div>

      {/* Bottom Footer Area */}
      <div className="p-2 border-t border-slate-800 space-y-2">
        {/* Trial / Premium Badge */}
        {!sidebarCollapsed && (
          <div className="bg-amber-500/15 border border-amber-500/30 rounded-lg p-2.5 text-xs text-amber-200">
            <div className="flex items-center justify-between mb-1">
              <span className="font-semibold text-[11px]">Free Trial</span>
              <Crown className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
              <div className="bg-red-500 h-full w-4/5 rounded-full" />
            </div>
          </div>
        )}

        {/* Active Company Switcher Pill */}
        <button
          onClick={() => setCreateModalOpen(true)}
          className="w-full flex items-center justify-between p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors text-left text-xs"
          title="Switch Company"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="w-6 h-6 rounded bg-primary/20 text-primary flex items-center justify-center font-bold text-xs shrink-0">
              {activeCompany?.name ? activeCompany.name.charAt(0).toUpperCase() : 'M'}
            </div>
            {!sidebarCollapsed && (
              <span className="font-semibold truncate">{activeCompany?.name || 'My Company'}</span>
            )}
          </div>
          {!sidebarCollapsed && <ChevronRight className="w-3.5 h-3.5 text-slate-500" />}
        </button>

        {/* Collapse Toggle */}
        <button
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-xs"
          title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          {!sidebarCollapsed && <span className="ml-2 font-medium">Collapse Menu</span>}
        </button>
      </div>
    </aside>
  );
};
