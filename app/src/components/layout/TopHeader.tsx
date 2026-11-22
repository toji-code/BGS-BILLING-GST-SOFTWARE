import React, { useState } from 'react';
import {
  Building2,
  ChevronDown,
  Plus,
  Save,
  Search,
  Moon,
  Sun,
  Settings,
  Check,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';

export const TopHeader: React.FC = () => {
  const { companies, activeCompany, switchCompany, setCreateModalOpen, backupCompany } =
    useCompanyStore();
  const { theme, toggleTheme, setCurrentRoute, setSearchOpen } = useUIStore();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const handleSwitch = async (id: string) => {
    setIsDropdownOpen(false);
    await switchCompany(id);
  };

  const handleBackup = async () => {
    setIsDropdownOpen(false);
    setBackupStatus('Creating backup...');
    const path = await backupCompany();
    if (path) {
      setBackupStatus('Backup complete!');
      setTimeout(() => setBackupStatus(null), 3000);
    } else {
      setBackupStatus('Backup failed');
      setTimeout(() => setBackupStatus(null), 3000);
    }
  };

  return (
    <header className="h-14 border-b border-border bg-card/50 backdrop-blur-md px-4 flex items-center justify-between gap-4 select-none z-30">
      {/* Left: Company Switcher Dropdown */}
      <div className="relative">
        <button
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-border bg-background/80 hover:bg-secondary/70 transition-all text-left group shadow-sm"
        >
          <div className="w-8 h-8 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-foreground tracking-tight max-w-[180px] truncate">
                {activeCompany?.name || 'Select Company'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-transform duration-200" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground uppercase font-medium">
                {activeCompany?.state || 'GST Ready'}
              </span>
              {activeCompany?.gstin && (
                <Badge variant="default" className="text-[9px] px-1 py-0 h-3.5 leading-none font-mono">
                  {activeCompany.gstin.substring(0, 7)}...
                </Badge>
              )}
            </div>
          </div>
        </button>

        {/* Dropdown Menu */}
        {isDropdownOpen && (
          <div
            className="absolute left-0 top-full mt-1.5 w-72 rounded-xl border border-border bg-card shadow-xl p-1.5 flex flex-col gap-1 z-50 animate-in fade-in zoom-in-95 duration-100"
            onMouseLeave={() => setIsDropdownOpen(false)}
          >
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Your Companies
            </div>

            <div className="max-h-56 overflow-y-auto flex flex-col gap-0.5">
              {companies.map((c) => {
                const isActive = c.id === activeCompany?.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => handleSwitch(c.id)}
                    className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors text-left ${
                      isActive
                        ? 'bg-primary/10 text-primary font-medium'
                        : 'hover:bg-secondary text-foreground'
                    }`}
                  >
                    <div className="flex flex-col overflow-hidden">
                      <span className="truncate">{c.name}</span>
                      <span className="text-[10px] text-muted-foreground font-mono truncate">
                        {c.gstin || c.state}
                      </span>
                    </div>
                    {isActive && <Check className="w-4 h-4 text-primary shrink-0 ml-2" />}
                  </button>
                );
              })}
            </div>

            <div className="border-t border-border mt-1 pt-1 flex flex-col gap-1">
              <button
                onClick={() => {
                  setIsDropdownOpen(false);
                  setCreateModalOpen(true);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-foreground hover:bg-secondary transition-colors"
              >
                <Plus className="w-4 h-4 text-primary" />
                <span className="font-medium">+ Create New Company</span>
              </button>

              <button
                onClick={handleBackup}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-foreground hover:bg-secondary transition-colors"
              >
                <Save className="w-4 h-4 text-emerald-500" />
                <span className="font-medium">Backup Company Now</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Center: Global Search Bar (Ctrl+K) */}
      <div className="flex-1 max-w-lg">
        <button
          onClick={() => setSearchOpen(true)}
          className="w-full h-9 rounded-lg border border-input bg-background/60 hover:bg-background px-3 flex items-center justify-between text-muted-foreground text-xs shadow-inner transition-colors group"
        >
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
            <span>Search parties, items, bills...</span>
          </div>
          <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Right: Actions, Theme Toggle, Settings */}
      <div className="flex items-center gap-2">
        {backupStatus && (
          <span className="text-xs text-emerald-500 font-medium px-2 py-0.5 bg-emerald-500/10 rounded-md">
            {backupStatus}
          </span>
        )}

        <Button
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="w-9 h-9 p-0"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCurrentRoute('settings')}
          title="Settings"
          className="w-9 h-9 p-0"
        >
          <Settings className="w-4 h-4" />
        </Button>
      </div>
    </header>
  );
};
