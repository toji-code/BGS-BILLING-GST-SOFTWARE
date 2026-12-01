import React, { useEffect } from 'react';
import { TopHeader } from './TopHeader';
import { LeftSidebar } from './LeftSidebar';
import { TopQuickActions } from './TopQuickActions';
import { BottomStatusBar } from './BottomStatusBar';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { CreateCompanyModal } from '../../features/company/CreateCompanyModal';
import { CompanyProfileModal } from '../../features/company/CompanyProfileModal';
import { GlobalSearchModal } from './GlobalSearchModal';
import { LockScreenOverlay } from './LockScreenOverlay';
import { AddEditPartyModal } from '../../features/parties/AddEditPartyModal';
import { AddEditItemModal } from '../../features/items/AddEditItemModal';
import { GlobalTransactionEditorModal } from '../common/GlobalTransactionEditorModal';

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const { fetchCompanies, setCreateModalOpen } = useCompanyStore();
  const { fetchDbHealth, setSearchOpen, setCurrentRoute } = useUIStore();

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
          <TopQuickActions />
          <main className="flex-1 overflow-y-auto p-6 bg-secondary/15">{children}</main>
        </div>
      </div>

      {/* 3. Bottom Status Bar */}
      <BottomStatusBar />

      {/* Modals & Overlays */}
      <CreateCompanyModal />
      <CompanyProfileModal />
      <GlobalSearchModal />
      <LockScreenOverlay />
      <AddEditPartyModal />
      <AddEditItemModal />
      <GlobalTransactionEditorModal />
    </div>
  );
};
