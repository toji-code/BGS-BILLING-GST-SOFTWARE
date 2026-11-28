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
  Receipt,
  FileText,
  Truck,
  RotateCcw,
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  DollarSign,
  Cloud,
} from 'lucide-react';
import { useUIStore, AppRoute } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';
import { useCompanyStore } from '../../store/company.store';
import { useSalesStore } from '../../store/sales.store';
import { usePurchaseStore } from '../../store/purchase.store';
import { cn } from '../ui/button';
import {
  TXN_TYPE_DELIVERY_CHALLAN,
  TXN_TYPE_ESTIMATE,
  TXN_TYPE_PROFORMA_INVOICE,
  TXN_TYPE_SALE_INVOICE,
  TXN_TYPE_SALE_ORDER,
  TXN_TYPE_SALE_RETURN,
} from '../../types/transaction';
import {
  TXN_TYPE_PURCHASE_BILL,
  TXN_TYPE_PURCHASE_ORDER,
  TXN_TYPE_PURCHASE_RETURN,
} from '../../types/purchase';

export const LeftSidebar: React.FC = () => {
  const { currentRoute, setCurrentRoute, sidebarCollapsed, toggleSidebar } = useUIStore();
  const { canAccessRoute } = useAuthStore();
  const { activeCompany, setCreateModalOpen } = useCompanyStore();
  const { openCreateEditor: openSaleEditor } = useSalesStore();
  const { openCreateEditor: openPurchaseEditor } = usePurchaseStore();

  const [saleExpanded, setSaleExpanded] = useState(true);
  const [purchaseExpanded, setPurchaseExpanded] = useState(true);
  const [bankingExpanded, setBankingExpanded] = useState(false);
  const [inventoryExpanded, setInventoryExpanded] = useState(false);

  const navigate = (route: AppRoute) => {
    if (canAccessRoute(route)) {
      setCurrentRoute(route);
    }
  };

  const handleQuickSale = (docType: number, e: React.MouseEvent) => {
    e.stopPropagation();
    openSaleEditor(docType);
    setCurrentRoute('sales');
  };

  const handleQuickPurchase = (docType: number, e: React.MouseEvent) => {
    e.stopPropagation();
    openPurchaseEditor(docType);
    setCurrentRoute('purchases');
  };

  return (
    <aside
      className={cn(
        'h-full border-r border-border bg-slate-900 text-slate-100 flex flex-col justify-between transition-all duration-200 select-none z-20 shrink-0',
        sidebarCollapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Navigation Links */}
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
              currentRoute === 'sales' ||
                currentRoute === 'sales-invoices' ||
                currentRoute === 'sales-estimates' ||
                currentRoute === 'sales-proforma' ||
                currentRoute === 'sales-payment-in' ||
                currentRoute === 'sales-orders' ||
                currentRoute === 'sales-challans' ||
                currentRoute === 'sales-returns' ||
                currentRoute === 'pos'
                ? 'text-white font-bold'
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
            <div className="pl-6 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('sales')}
                  className={cn(
                    'flex-1 text-[11px] text-left font-medium truncate',
                    currentRoute === 'sales' || currentRoute === 'sales-invoices'
                      ? 'text-red-400 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Sale Invoices
                </button>
                <button
                  onClick={(e) => handleQuickSale(TXN_TYPE_SALE_INVOICE, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Sale Invoice"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('sales')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Estimate / Quotation
                </button>
                <button
                  onClick={(e) => handleQuickSale(TXN_TYPE_ESTIMATE, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Estimate"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('banking')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Payment-In
                </button>
                <button
                  onClick={() => navigate('banking')}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Record Payment-In"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('sales')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Sale Order
                </button>
                <button
                  onClick={(e) => handleQuickSale(TXN_TYPE_SALE_ORDER, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Sale Order"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('sales')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Delivery Challan
                </button>
                <button
                  onClick={(e) => handleQuickSale(TXN_TYPE_DELIVERY_CHALLAN, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Delivery Challan"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('sales')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Sale Return (Credit Note)
                </button>
                <button
                  onClick={(e) => handleQuickSale(TXN_TYPE_SALE_RETURN, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Sale Return"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {/* POS */}
              <button
                onClick={() => navigate('pos')}
                className={cn(
                  'w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-colors text-left mt-1',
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
              currentRoute === 'purchases' ||
                currentRoute === 'purchase-bills' ||
                currentRoute === 'purchase-orders' ||
                currentRoute === 'purchase-returns' ||
                currentRoute === 'purchase-expenses'
                ? 'text-white font-bold'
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
            <div className="pl-6 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('purchases')}
                  className={cn(
                    'flex-1 text-[11px] text-left font-medium truncate',
                    currentRoute === 'purchases' ? 'text-blue-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Purchase Bills
                </button>
                <button
                  onClick={(e) => handleQuickPurchase(TXN_TYPE_PURCHASE_BILL, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Purchase Bill"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('banking')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Payment-Out
                </button>
                <button
                  onClick={() => navigate('banking')}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Record Payment-Out"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('purchases')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Purchase Orders
                </button>
                <button
                  onClick={(e) => handleQuickPurchase(TXN_TYPE_PURCHASE_ORDER, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Purchase Order"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('purchases')}
                  className="flex-1 text-[11px] text-left font-medium text-slate-400 hover:text-slate-200 truncate"
                >
                  Purchase Return
                </button>
                <button
                  onClick={(e) => handleQuickPurchase(TXN_TYPE_PURCHASE_RETURN, e)}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Create Purchase Return"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('purchase-expenses')}
                  className={cn(
                    'flex-1 text-[11px] text-left font-medium truncate',
                    currentRoute === 'purchase-expenses' ? 'text-rose-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Expenses
                </button>
                <button
                  onClick={() => navigate('purchase-expenses')}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Record Expense"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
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
              currentRoute === 'banking' ||
                currentRoute === 'banking-banks' ||
                currentRoute === 'banking-cash' ||
                currentRoute === 'banking-cheques' ||
                currentRoute === 'banking-loans' ||
                currentRoute === 'banking-assets'
                ? 'bg-red-600 text-white font-bold shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Cash & Bank' : undefined}
          >
            <div className="flex items-center gap-3">
              <Landmark className="w-4 h-4 shrink-0 text-emerald-400" />
              {!sidebarCollapsed && <span>Cash & Bank</span>}
            </div>
            {!sidebarCollapsed && (
              <ChevronDown
                className={cn('w-3.5 h-3.5 transition-transform text-slate-400', !bankingExpanded && '-rotate-90')}
              />
            )}
          </button>

          {!sidebarCollapsed && bankingExpanded && (
            <div className="pl-6 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <button
                onClick={() => navigate('banking')}
                className="w-full flex items-center justify-between px-2.5 py-1 rounded-md text-[11px] text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 text-left"
              >
                <span>Bank Accounts</span>
                <span className="text-[10px] text-slate-500">+</span>
              </button>
              <button
                onClick={() => navigate('banking')}
                className="w-full flex items-center justify-between px-2.5 py-1 rounded-md text-[11px] text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 text-left"
              >
                <span>Cash in Hand</span>
                <span className="text-[10px] text-slate-500">+</span>
              </button>
              <button
                onClick={() => navigate('banking')}
                className="w-full flex items-center justify-between px-2.5 py-1 rounded-md text-[11px] text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 text-left"
              >
                <span>Cheques</span>
                <span className="text-[10px] text-slate-500">+</span>
              </button>
              <button
                onClick={() => navigate('banking')}
                className="w-full flex items-center justify-between px-2.5 py-1 rounded-md text-[11px] text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 text-left"
              >
                <span>Loan Accounts</span>
                <span className="text-[10px] text-slate-500">+</span>
              </button>
              <button
                onClick={() => navigate('banking')}
                className="w-full flex items-center justify-between px-2.5 py-1 rounded-md text-[11px] text-slate-400 hover:bg-slate-800/80 hover:text-slate-200 text-left"
              >
                <span>Fixed Assets</span>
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
                ? 'text-white font-bold'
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
            <div className="pl-6 pr-1 py-1 space-y-0.5 border-l border-slate-800 ml-5 my-0.5">
              <button
                onClick={() => navigate('warehouses')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-[11px] text-left transition-colors',
                  currentRoute === 'warehouses' ? 'bg-amber-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Godowns & Stores
              </button>
              <button
                onClick={() => navigate('batch-serial')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-[11px] text-left transition-colors',
                  currentRoute === 'batch-serial' ? 'bg-amber-600 text-white font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Batch & Serial
              </button>
              <button
                onClick={() => navigate('manufacturing')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-[11px] text-left transition-colors',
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
          title={sidebarCollapsed ? 'Marketing & Store' : undefined}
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

        {/* 12. Sync & Google Cloud Backup */}
        <button
          onClick={() => navigate('sync-backup')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold transition-all text-left',
            currentRoute === 'sync-backup'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Sync & Cloud Backup' : undefined}
        >
          <Cloud className="w-4 h-4 shrink-0 text-cyan-400" />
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
