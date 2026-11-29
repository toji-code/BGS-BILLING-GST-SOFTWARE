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
  Edit2,
  Search,
} from 'lucide-react';
import { useUIStore, AppRoute } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';
import { useCompanyStore } from '../../store/company.store';
import { useSalesStore } from '../../store/sales.store';
import { usePurchaseStore } from '../../store/purchase.store';
import { usePartyStore } from '../../store/party.store';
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
  const {
    currentRoute,
    setCurrentRoute,
    sidebarCollapsed,
    toggleSidebar,
    sidebarSize,
    setCompanyProfileModalOpen,
    setSearchOpen,
  } = useUIStore();
  const { canAccessRoute } = useAuthStore();
  const { activeCompany, setCreateModalOpen } = useCompanyStore();
  const { openCreateEditor: openSaleEditor } = useSalesStore();
  const { openCreateEditor: openPurchaseEditor } = usePurchaseStore();
  const { openCreateModal: openPartyModal } = usePartyStore();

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

  const sidebarWidthClass = sidebarCollapsed
    ? 'w-16'
    : sidebarSize === 'standard'
    ? 'w-56'
    : sidebarSize === 'extra-large'
    ? 'w-72'
    : 'w-64'; // Default Large (Point 9 & 10)

  return (
    <aside
      onClick={(e) => {
        if (sidebarCollapsed) {
          // Whole-sidebar clickable expand: when collapsed, clicking anywhere on the sidebar opens it
          toggleSidebar();
        } else if (e.target === e.currentTarget) {
          // Blank-space clickable collapse: when expanded, clicking any empty/blank space collapses it back
          toggleSidebar();
        }
      }}
      className={cn(
        'h-full border-r border-border bg-slate-900 text-slate-100 flex flex-col justify-between transition-all duration-200 select-none z-20 shrink-0',
        sidebarCollapsed ? 'cursor-pointer' : 'cursor-default',
        sidebarWidthClass
      )}
    >
      {/* Navigation Links */}
      <div
        onClick={(e) => {
          if (sidebarCollapsed) {
            toggleSidebar();
          } else if (e.target === e.currentTarget) {
            toggleSidebar();
          }
        }}
        className="flex flex-col py-2 px-2 gap-0.5 overflow-y-auto flex-1"
      >
        {/* Open Anything Search Box (Ctrl+F / Ctrl+K) */}
        {!sidebarCollapsed ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setSearchOpen(true);
            }}
            className="w-full mb-1.5 px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-800 border border-slate-700/60 text-slate-400 hover:text-slate-200 text-xs flex items-center gap-2 transition-all shadow-inner text-left"
            title="Open Anything (Ctrl+F / Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">Open Anything (Ctrl+F)</span>
          </button>
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setSearchOpen(true);
            }}
            className="w-full mb-1.5 p-2 rounded-lg bg-slate-800/90 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors"
            title="Open Anything (Ctrl+F / Ctrl+K)"
          >
            <Search className="w-4 h-4" />
          </button>
        )}

        {/* 1. Home / Dashboard */}
        <button
          onClick={() => navigate('dashboard')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left group',
            currentRoute === 'dashboard'
              ? 'bg-red-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Dashboard' : undefined}
        >
          <LayoutDashboard className="w-4 h-4 shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Home</span>}
        </button>

        {/* 2. Parties (Point 10: bold font, hover + opens Add Party modal immediately) */}
        <div className="flex items-center group relative">
          <button
            onClick={() => navigate('parties')}
            className={cn(
              'flex-1 flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
              onClick={(e) => {
                e.stopPropagation();
                openPartyModal();
                navigate('parties');
              }}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded opacity-0 group-hover:opacity-100 transition-opacity"
              title="Add Party Now (+)"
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
              'flex-1 flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
              title="Items Catalog"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 4. Sale Group (Expandable - Point 18 & 19) */}
        <div>
          <button
            onClick={() => {
              navigate('sales-invoices');
              if (!sidebarCollapsed) {
                setSaleExpanded(!saleExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
                  onClick={() => navigate('sales-invoices')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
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
                  onClick={() => navigate('sales-estimates')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'sales-estimates' ? 'text-red-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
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
                  onClick={() => navigate('sales-payment-in')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'sales-payment-in' ? 'text-red-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Payment-In
                </button>
                <button
                  onClick={() => navigate('sales-payment-in')}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Record Payment-In"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('sales-orders')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'sales-orders' ? 'text-red-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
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
                  onClick={() => navigate('sales-challans')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'sales-challans' ? 'text-red-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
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
                  onClick={() => navigate('sales-returns')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'sales-returns' ? 'text-red-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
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
            </div>
          )}
        </div>

        {/* 5. Purchase Group (Expandable - Point 18 & 19) */}
        <div>
          <button
            onClick={() => {
              navigate('purchase-bills');
              if (!sidebarCollapsed) {
                setPurchaseExpanded(!purchaseExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
              currentRoute === 'purchases' ||
                currentRoute === 'purchase-bills' ||
                currentRoute === 'purchase-orders' ||
                currentRoute === 'purchase-returns' ||
                currentRoute === 'purchase-payment-out' ||
                currentRoute === 'purchase-expenses'
                ? 'text-white font-bold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Purchase Hub' : undefined}
          >
            <div className="flex items-center gap-3">
              <ShoppingBag className="w-4 h-4 shrink-0 text-blue-400" />
              {!sidebarCollapsed && <span>Purchase</span>}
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
                  onClick={() => navigate('purchase-bills')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'purchases' || currentRoute === 'purchase-bills'
                      ? 'text-blue-400 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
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
                  onClick={() => navigate('purchase-payment-out')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'purchase-payment-out' ? 'text-blue-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Payment-Out
                </button>
                <button
                  onClick={() => navigate('purchase-payment-out')}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Record Payment-Out"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center group/item justify-between rounded-md px-2 py-1 hover:bg-slate-800/80 transition-colors">
                <button
                  onClick={() => navigate('purchase-orders')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'purchase-orders' ? 'text-blue-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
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
                  onClick={() => navigate('purchase-returns')}
                  className={cn(
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'purchase-returns' ? 'text-blue-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Purchase Return (Debit Note)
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
                    'flex-1 text-xs text-left font-medium truncate',
                    currentRoute === 'purchase-expenses' ? 'text-blue-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                  )}
                >
                  Expenses
                </button>
                <button
                  onClick={() => navigate('purchase-expenses')}
                  className="p-0.5 text-slate-400 hover:text-white rounded opacity-0 group-hover/item:opacity-100"
                  title="Add Expense"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 6. Cash & Bank */}
        <div>
          <button
            onClick={() => {
              navigate('banking');
              if (!sidebarCollapsed) {
                setBankingExpanded(!bankingExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
              currentRoute.startsWith('banking')
                ? 'text-white font-bold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Cash & Bank' : undefined}
          >
            <div className="flex items-center gap-3">
              <Landmark className="w-4 h-4 shrink-0 text-purple-400" />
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
                onClick={() => navigate('banking-banks')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'banking-banks' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Bank Accounts
              </button>
              <button
                onClick={() => navigate('banking-cash')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'banking-cash' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Cash in Hand
              </button>
              <button
                onClick={() => navigate('banking-cheques')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'banking-cheques' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Cheques & Settlements
              </button>
              <button
                onClick={() => navigate('banking-loans')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'banking-loans' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Loan Accounts
              </button>
              <button
                onClick={() => navigate('banking-assets')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'banking-assets' ? 'text-purple-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Fixed Assets
              </button>
            </div>
          )}
        </div>

        {/* 7. Inventory & Manufacturing */}
        <div>
          <button
            onClick={() => {
              navigate('warehouses');
              if (!sidebarCollapsed) {
                setInventoryExpanded(!inventoryExpanded);
              }
            }}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
              currentRoute === 'warehouses' || currentRoute === 'batch-serial' || currentRoute === 'manufacturing'
                ? 'text-white font-bold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            )}
            title={sidebarCollapsed ? 'Inventory' : undefined}
          >
            <div className="flex items-center gap-3">
              <Boxes className="w-4 h-4 shrink-0 text-amber-400" />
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
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'warehouses' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Godowns & Stores
              </button>
              <button
                onClick={() => navigate('batch-serial')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'batch-serial' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                Batch & Serial
              </button>
              <button
                onClick={() => navigate('manufacturing')}
                className={cn(
                  'w-full px-2.5 py-1 rounded-md text-xs text-left transition-colors',
                  currentRoute === 'manufacturing' ? 'text-amber-400 font-bold' : 'text-slate-400 hover:text-slate-200'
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
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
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
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left',
            currentRoute === 'settings'
              ? 'bg-blue-600 text-white font-bold shadow-sm'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Settings' : undefined}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!sidebarCollapsed && <span className="truncate">Settings</span>}
        </button>

        {/* 14. Plans & Pricing */}
        <button
          onClick={() => navigate('settings')}
          className={cn(
            'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-bold tracking-tight transition-all text-left text-slate-300 hover:bg-slate-800 hover:text-white'
          )}
          title={sidebarCollapsed ? 'Plans & Pricing' : undefined}
        >
          <Crown className="w-4 h-4 shrink-0 text-amber-400" />
          {!sidebarCollapsed && <span className="truncate">Plans & Pricing</span>}
        </button>

        {/* Premium Banner */}
        {!sidebarCollapsed && (
          <div className="mt-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs flex flex-col gap-1">
            <div className="text-[12px] font-bold text-white">463 users</div>
            <div className="text-[10px] text-slate-400 leading-tight">got Vyapar Premium in last 24hrs!</div>
            <button
              onClick={() => navigate('settings')}
              className="mt-1 py-1.5 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-[11px] flex items-center justify-between transition-colors shadow-xs"
            >
              <span className="flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 fill-slate-950" /> Get Vyapar Premium
              </span>
              <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Footer Area: My Company strictly at the very bottom (Point 23 / Step 2) */}
      <div className="p-2 border-t border-slate-800 space-y-1.5 mt-auto">
        {/* Active Company Switcher & Profile Button */}
        <div
          onClick={(e) => {
            e.stopPropagation();
            setCompanyProfileModalOpen(true);
          }}
          className="w-full flex items-center justify-between p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/90 transition-colors cursor-pointer text-left text-xs group"
          title="Company Profile (Click to View/Edit)"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCreateModalOpen(true);
              }}
              title="Add New Company"
              className="w-5 h-5 rounded hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <div className="w-6 h-6 rounded bg-primary/25 text-primary flex items-center justify-center font-bold text-xs shrink-0">
              {activeCompany?.name ? activeCompany.name.charAt(0).toUpperCase() : 'B'}
            </div>
            {!sidebarCollapsed && (
              <span className="font-semibold text-white truncate">{activeCompany?.name || 'My Company'}</span>
            )}
          </div>
          {!sidebarCollapsed && (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors" />
          )}
        </div>

        {/* Collapse Toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleSidebar();
          }}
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
