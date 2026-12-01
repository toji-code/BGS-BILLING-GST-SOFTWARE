import React, { useEffect } from 'react';
import { TopHeader } from './TopHeader';
import { LeftSidebar } from './LeftSidebar';
import { TopQuickActions } from './TopQuickActions';
import { BottomStatusBar } from './BottomStatusBar';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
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
      // Ctrl+K -> Search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      // Alt+S -> Sale
      if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setCurrentRoute('sales');
      }
      // Alt+P -> Purchase
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setCurrentRoute('purchases');
      }
      // Alt+Z -> POS
      if (e.altKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setCurrentRoute('pos');
      }
      // Shift+1 -> Settings
      if (e.shiftKey && e.key === '!') {
        e.preventDefault();
        setCurrentRoute('settings');
      }
      // Alt+N -> Create Company
      if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setCreateModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fetchCompanies, fetchDbHealth, setSearchOpen, setCreateModalOpen]);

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
