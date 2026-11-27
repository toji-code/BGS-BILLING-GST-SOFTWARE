import React from 'react';
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingCart,
  Barcode,
  ShoppingBag,
  Warehouse,
  Boxes,
  Factory,
  Landmark,
  BookOpen,
  FileBarChart2,
  Settings,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Zap,
  Lock,
} from 'lucide-react';
import { useUIStore, AppRoute } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';
import { cn } from '../ui/button';

interface NavItem {
  route: AppRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
  badge?: string;
}

const navItems: NavItem[] = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'parties', label: 'Parties', icon: Users },
  { route: 'items', label: 'Items & Stock', icon: Package },
  { route: 'sales', label: 'Sales Hub', icon: ShoppingCart },
  { route: 'pos', label: 'POS Billing', icon: Zap, badge: 'POS' },
  { route: 'purchases', label: 'Purchases', icon: ShoppingBag },
  { route: 'warehouses', label: 'Warehouses', icon: Warehouse },
  { route: 'batch-serial', label: 'Batch / Serial', icon: Boxes },
  { route: 'manufacturing', label: 'Manufacturing', icon: Factory },
  { route: 'banking', label: 'Cash & Bank', icon: Landmark },
  { route: 'accounting', label: 'Accounting & Ledger', icon: BookOpen },
  { route: 'reports', label: 'Reports (51)', icon: FileBarChart2 },
  { route: 'data-portability', label: 'Data & Migration', icon: ArrowLeftRight },
  { route: 'settings', label: 'Settings', icon: Settings },
];

export const LeftSidebar: React.FC = () => {
  const { currentRoute, setCurrentRoute, sidebarCollapsed, toggleSidebar } = useUIStore();
  const { canAccessRoute } = useAuthStore();

  return (
    <aside
      className={cn(
        'h-full border-r border-border bg-card/60 backdrop-blur-sm flex flex-col justify-between transition-all duration-200 select-none z-20',
        sidebarCollapsed ? 'w-16' : 'w-56'
      )}
    >
      {/* Top: Navigation Links */}
      <div className="flex flex-col py-3 px-2 gap-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = currentRoute === item.route;
          const hasAccess = canAccessRoute(item.route);
          const Icon = item.icon;

          return (
            <button
              key={item.route}
              disabled={!hasAccess}
              onClick={() => hasAccess && setCurrentRoute(item.route)}
              title={
                !hasAccess
                  ? `${item.label} (Access restricted for role)`
                  : sidebarCollapsed
                  ? item.label
                  : undefined
              }
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group relative text-left',
                !hasAccess && 'opacity-40 cursor-not-allowed hover:bg-transparent',
                hasAccess && isActive && 'bg-primary text-primary-foreground shadow-sm shadow-primary/20',
                hasAccess && !isActive && 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              <Icon className={cn('w-4 h-4 shrink-0 transition-transform group-hover:scale-110', isActive && 'scale-105')} />
              {!sidebarCollapsed && (
                <span className="truncate tracking-tight flex-1">{item.label}</span>
              )}
              {!sidebarCollapsed && !hasAccess && (
                <Lock className="w-3 h-3 text-muted-foreground shrink-0" />
              )}
              {!sidebarCollapsed && hasAccess && item.badge && (
                <span
                  className={cn(
                    'text-[10px] px-1.5 py-0.2 rounded-full font-mono',
                    isActive ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom: Collapse Toggle */}
      <div className="p-2 border-t border-border">
        <button
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          {!sidebarCollapsed && <span className="text-xs ml-2 font-medium">Collapse Menu</span>}
        </button>
      </div>
    </aside>
  );
};
