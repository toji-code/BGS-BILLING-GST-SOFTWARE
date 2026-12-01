import React, { useEffect } from 'react';
import { TopHeader } from './TopHeader';
import { LeftSidebar } from './LeftSidebar';
import { TopQuickActions } from './TopQuickActions';
import { BottomStatusBar } from './BottomStatusBar';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { useSalesStore } from '../../store/sales.store';
import { usePurchaseStore } from '../../store/purchase.store';
import { usePartyStore } from '../../store/party.store';
import { useItemStore } from '../../store/item.store';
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
import { CreateCompanyModal } from '../../features/company/CreateCompanyModal';
import { CompanyProfileModal } from '../../features/company/CompanyProfileModal';
import { FiscalYearManagerModal } from '../../features/company/FiscalYearManagerModal';
import { GlobalSearchModal } from './GlobalSearchModal';
import { LockScreenOverlay } from './LockScreenOverlay';
import { AddEditPartyModal } from '../../features/parties/AddEditPartyModal';
import { AddEditItemModal } from '../../features/items/AddEditItemModal';
import { GlobalTransactionEditorModal } from '../common/GlobalTransactionEditorModal';

interface AppShellProps {
  children: React.ReactNode;
}

const isEditableElement = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return false;
};

const dispatchShortcutAction = (action: string) => {
  (window as any).__bgsPendingShortcutAction = action;
  window.dispatchEvent(new CustomEvent('bgs:shortcut-action', { detail: { action } }));
};

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { companies, activeCompany, fetchCompanies, switchCompany, setCreateModalOpen, setFiscalYearModalOpen } = useCompanyStore();
  const { fetchDbHealth, setSearchOpen, setCurrentRoute } = useUIStore();
  const currentRootId = activeCompany?.parentCompanyId || activeCompany?.id;
  const primaryActiveBook = companies.find(
    (c) => !c.isFiscalArchive && (c.parentCompanyId || c.id) === currentRootId
  );

  useEffect(() => {
    fetchCompanies();
    fetchDbHealth();

    // Global keyboard shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      // 1. Ctrl/Cmd + K or Ctrl/Cmd + F -> Global Search / Open Anything
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (key === 'k' || key === 'f')) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }

      // 2. Alt + Key -> Voucher & Master Creation Actions (direct open)
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        switch (key) {
          case 's':
            e.preventDefault();
            setCurrentRoute('sales-invoices');
            useSalesStore.getState().openCreateEditor(TXN_TYPE_SALE_INVOICE);
            return;
          case 'z':
            e.preventDefault();
            setCurrentRoute('pos');
            return;
          case 'm':
            e.preventDefault();
            setCurrentRoute('sales-estimates');
            useSalesStore.getState().openCreateEditor(TXN_TYPE_ESTIMATE);
            return;
          case 'f':
            e.preventDefault();
            setCurrentRoute('sales-proforma');
            useSalesStore.getState().openCreateEditor(TXN_TYPE_PROFORMA_INVOICE);
            return;
          case 'g':
            e.preventDefault();
            setCurrentRoute('sales-orders');
            useSalesStore.getState().openCreateEditor(TXN_TYPE_SALE_ORDER);
            return;
          case 'd':
            e.preventDefault();
            setCurrentRoute('sales-challans');
            useSalesStore.getState().openCreateEditor(TXN_TYPE_DELIVERY_CHALLAN);
            return;
          case 'r':
            e.preventDefault();
            setCurrentRoute('sales-returns');
            useSalesStore.getState().openCreateEditor(TXN_TYPE_SALE_RETURN);
            return;
          case 'i':
            e.preventDefault();
            setCurrentRoute('sales-payment-in');
            dispatchShortcutAction('new-payment-in');
            return;
          case 'p':
            e.preventDefault();
            setCurrentRoute('purchase-bills');
            usePurchaseStore.getState().openCreateEditor(TXN_TYPE_PURCHASE_BILL);
            return;
          case 'k':
            e.preventDefault();
            setCurrentRoute('purchase-orders');
            usePurchaseStore.getState().openCreateEditor(TXN_TYPE_PURCHASE_ORDER);
            return;
          case 'l':
            e.preventDefault();
            setCurrentRoute('purchase-returns');
            usePurchaseStore.getState().openCreateEditor(TXN_TYPE_PURCHASE_RETURN);
            return;
          case 'o':
            e.preventDefault();
            setCurrentRoute('purchase-payment-out');
            dispatchShortcutAction('new-payment-out');
            return;
          case 'e':
            e.preventDefault();
            setCurrentRoute('purchase-expenses');
            dispatchShortcutAction('new-expense');
            return;
          case 'b':
            e.preventDefault();
            setCurrentRoute('banking-banks');
            dispatchShortcutAction('new-bank-account');
            return;
          case 'n':
            e.preventDefault();
            usePartyStore.getState().openCreateModal();
            return;
          case 'a':
            e.preventDefault();
            useItemStore.getState().openCreateModal();
            return;
          case 'c':
            e.preventDefault();
            setCreateModalOpen(true);
            return;
          default:
            break;
        }
      }

      // 3. Shift + Key -> Screen Navigation (only when NOT typing in an input)
      if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !isEditableElement(e.target)) {
        if (e.key === '!') {
          e.preventDefault();
          setCurrentRoute('settings');
          return;
        }
        if (e.key === '?') {
          e.preventDefault();
          window.dispatchEvent(new CustomEvent('bgs:open-shortcuts'));
          return;
        }
        switch (key) {
          case 'h':
            e.preventDefault();
            setCurrentRoute('dashboard');
            return;
          case 'p':
            e.preventDefault();
            setCurrentRoute('parties');
            return;
          case 'i':
            e.preventDefault();
            setCurrentRoute('items');
            return;
          case 's':
            e.preventDefault();
            setCurrentRoute('sales-invoices');
            return;
          case 'u':
            e.preventDefault();
            setCurrentRoute('purchase-bills');
            return;
          case 'r':
            e.preventDefault();
            setCurrentRoute('reports');
            return;
          case 'b':
            e.preventDefault();
            setCurrentRoute('banking-banks');
            return;
          case 'c':
            e.preventDefault();
            setCurrentRoute('accounting');
            return;
          case 'e':
            e.preventDefault();
            setCurrentRoute('purchase-expenses');
            return;
          default:
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fetchCompanies, fetchDbHealth, setSearchOpen, setCreateModalOpen, setCurrentRoute]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-background text-foreground">
      {/* 1. Header Bar */}
      <TopHeader />

      {/* 2. Middle Row: Left Sidebar + Viewport */}
      <div className="flex flex-1 overflow-hidden relative">
        <LeftSidebar />

        <div className="flex-1 flex flex-col overflow-hidden bg-background">
          {activeCompany?.isFiscalArchive && (
            <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                Viewing Archived Fiscal Year: <strong>{activeCompany.fiscalYearLabel || activeCompany.name}</strong> (Historical Data Archive)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFiscalYearModalOpen(true)}
                  className="px-2.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-800 dark:text-amber-300 font-medium"
                >
                  Fiscal Year Manager
                </button>
                {primaryActiveBook && (
                  <button
                    type="button"
                    onClick={() => switchCompany(primaryActiveBook.id)}
                    className="px-2.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Return to Live Year
                  </button>
                )}
              </div>
            </div>
          )}
          <TopQuickActions />
          <main className="flex-1 overflow-y-auto p-6 bg-secondary/15">{children}</main>
        </div>
      </div>

      {/* 3. Bottom Status Bar */}
      <BottomStatusBar />

      {/* Modals & Overlays */}
      <CreateCompanyModal />
      <CompanyProfileModal />
      <FiscalYearManagerModal />
      <GlobalSearchModal />
      <LockScreenOverlay />
      <AddEditPartyModal />
      <AddEditItemModal />
      <GlobalTransactionEditorModal />
    </div>
  );
};
