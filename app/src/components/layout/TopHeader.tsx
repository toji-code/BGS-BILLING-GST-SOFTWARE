import React, { useState, useEffect } from 'react';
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
  Shield,
  Lock,
  UserCheck,
  KeyRound,
  Keyboard,
  CalendarRange,
  LogOut,
  MessageSquare,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';
import { useWhatsAppShareStore } from '../../store/whatsapp-share.store';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { User } from '../../types/user';
import { SyncStatusSnapshot } from '../../types/sync';
import { ShortcutsModal } from './ShortcutsModal';
import { canRoleManageCompanies } from '../../utils/role-permissions';

export const TopHeader: React.FC = () => {
  const { companies, activeCompany, switchCompany, setCreateModalOpen, setFiscalYearModalOpen, backupCompany } =
    useCompanyStore();
  const { theme, toggleTheme, setCurrentRoute, setSearchOpen } = useUIStore();
  const { currentUser, users, loadUsers, switchUser, lockScreen, logout, setUserPin, canAccessRoute } = useAuthStore();
  const { waStatus } = useWhatsAppShareStore();
  const canManageCompanies = canRoleManageCompanies(currentUser?.role);

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const [promptPinUser, setPromptPinUser] = useState<User | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const [isSettingPin, setIsSettingPin] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');
  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot | null>(null);

  useEffect(() => {
    loadUsers();
    window.api?.getSyncStatus?.().then((res) => {
      if (res.success && res.status) setSyncStatus(res.status);
    });
    const unsubSync = window.api?.onSyncStatusChanged?.((st) => setSyncStatus(st));
    return () => unsubSync?.();
  }, [loadUsers]);

  useEffect(() => {
    const handleOpenShortcuts = () => setIsShortcutsOpen(true);
    window.addEventListener('bgs:open-shortcuts', handleOpenShortcuts);
    return () => window.removeEventListener('bgs:open-shortcuts', handleOpenShortcuts);
  }, []);

  const handleSwitchUser = async (targetUser: User) => {
    const needsSecret =
      targetUser.role !== 'COUNTER_BILLER' || targetUser.require_password || targetUser.has_pin;
    if (needsSecret) {
      setPromptPinUser(targetUser);
      setPinInput('');
      setPinError(false);
    } else {
      const ok = await switchUser(targetUser);
      if (ok) {
        setIsUserDropdownOpen(false);
      }
    }
  };

  const handleConfirmPinSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptPinUser) return;
    const ok = await switchUser(promptPinUser, pinInput);
    if (ok) {
      setPromptPinUser(null);
      setIsUserDropdownOpen(false);
      setPinInput('');
      setPinError(false);
    } else {
      setPinError(true);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    await setUserPin(currentUser.user_id, newPinInput.trim() || null);
    setIsSettingPin(false);
    setNewPinInput('');
    setIsUserDropdownOpen(false);
  };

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
    <header className="h-14 border-b border-slate-800/80 bg-gradient-to-r from-[#0B132B] to-[#050816] px-4 flex items-center justify-between gap-4 select-none z-30 shadow-md">
      {/* Left: Company Switcher Dropdown (Owner interactive; locked display for Staff) */}
      <div className="relative">
        <button
          onClick={() => {
            if (canManageCompanies) setIsDropdownOpen(!isDropdownOpen);
          }}
          title={canManageCompanies ? 'Switch or Manage Companies' : 'Active Company (Owner only can switch)'}
          className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 transition-all text-left group shadow-xs ${
            canManageCompanies ? 'hover:bg-white/20 cursor-pointer' : 'cursor-default opacity-90'
          }`}
        >
          <div className="w-8 h-8 rounded-md bg-blue-500/30 text-white flex items-center justify-center font-bold text-sm">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-white tracking-tight max-w-[180px] truncate">
                {activeCompany?.name || 'Select Company'}
              </span>
              {canManageCompanies ? (
                <ChevronDown className="w-3.5 h-3.5 text-white/80 group-hover:text-white transition-transform duration-200" />
              ) : (
                <Lock className="w-3 h-3 text-white/60" />
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-white/70 uppercase font-medium">
                {activeCompany?.state || 'GST Ready'}
              </span>
              {activeCompany?.fiscalYearLabel && (
                <Badge
                  variant="default"
                  className={`text-[9px] px-1.5 py-0 h-3.5 leading-none font-mono border-none ${
                    activeCompany?.isFiscalArchive
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'bg-emerald-500/90 text-white'
                  }`}
                >
                  {activeCompany.isFiscalArchive ? `${activeCompany.fiscalYearLabel} Archive` : activeCompany.fiscalYearLabel}
                </Badge>
              )}
              {activeCompany?.gstin && (
                <Badge variant="default" className="text-[9px] px-1 py-0 h-3.5 leading-none font-mono bg-blue-600 text-white border-none">
                  {activeCompany.gstin.substring(0, 7)}...
                </Badge>
              )}
            </div>
          </div>
        </button>

        {/* Dropdown Menu (Owner Only) */}
        {isDropdownOpen && canManageCompanies && (
          <div
            className="absolute left-0 top-full mt-1.5 w-80 rounded-xl border border-border bg-card shadow-xl p-1.5 flex flex-col gap-1 z-50 animate-in fade-in zoom-in-95 duration-100"
            onMouseLeave={() => setIsDropdownOpen(false)}
          >
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
              <span>My Companies</span>
              <span className="text-[10px] font-mono text-primary font-bold">
                {activeCompany?.fiscalYearLabel || 'Active FY'}
              </span>
            </div>

            <div className="max-h-60 overflow-y-auto flex flex-col gap-0.5">
              {companies
                .filter((c) => !c.parentCompanyId)
                .map((c) => {
                  const activeRootId = activeCompany?.parentCompanyId || activeCompany?.id;
                  const isActiveCompanyGroup = c.id === activeRootId;
                  const shownFy = isActiveCompanyGroup ? activeCompany?.fiscalYearLabel : c.fiscalYearLabel;
                  return (
                    <button
                      key={c.id}
                      onClick={() => handleSwitch(c.id)}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-lg text-sm transition-colors text-left ${
                        isActiveCompanyGroup
                          ? 'bg-primary/10 text-primary font-medium'
                          : 'hover:bg-secondary text-foreground'
                      }`}
                    >
                      <div className="flex flex-col overflow-hidden">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate">{c.name}</span>
                          {isActiveCompanyGroup && activeCompany?.isFiscalArchive && (
                            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                              Archive Open
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono truncate">
                          {shownFy ? `${shownFy} • ` : ''}
                          {c.gstin || c.state}
                        </span>
                      </div>
                      {isActiveCompanyGroup && <Check className="w-4 h-4 text-primary shrink-0 ml-2" />}
                    </button>
                  );
                })}
            </div>

            <div className="border-t border-border mt-1 pt-1 flex flex-col gap-1">
              <button
                onClick={() => {
                  setIsDropdownOpen(false);
                  setFiscalYearModalOpen(true);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-foreground hover:bg-secondary transition-colors"
              >
                <CalendarRange className="w-4 h-4 text-amber-500" />
                <div className="flex flex-col text-left">
                  <span className="font-medium leading-tight">Manage Fiscal Years</span>
                  <span className="text-[10px] text-muted-foreground">Close, open, rename, unarchive or delete FY</span>
                </div>
              </button>

              <button
                onClick={() => {
                  setIsDropdownOpen(false);
                  setCreateModalOpen(true);
                }}
                className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-foreground hover:bg-secondary transition-colors"
              >
                <Plus className="w-4 h-4 text-primary" />
                <span className="font-medium">Create New Company</span>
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
          className="w-full h-9 rounded-lg border border-white/20 bg-white/15 hover:bg-white/25 px-3 flex items-center justify-between text-white/90 placeholder-white/70 text-xs shadow-inner transition-colors group"
        >
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-white/80 group-hover:text-white" />
            <span className="text-white/80 group-hover:text-white">Search parties, items, bills...</span>
          </div>
          <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border border-white/25 bg-white/20 px-1.5 font-mono text-[10px] font-medium text-white">
            Ctrl+K
          </kbd>
        </button>
      </div>

      {/* Right: Live Sync Status Pill, User Switcher, Actions, Theme Toggle, Settings */}
      <div className="flex items-center gap-2">
        {backupStatus && (
          <span className="text-xs text-emerald-400 font-medium px-2 py-0.5 bg-emerald-500/20 rounded-md">
            {backupStatus}
          </span>
        )}

        {/* Phase 25 Live Sync Status Pill */}
        {(() => {
          const cfg = syncStatus?.config;
          const mode = cfg?.syncMode || 'OFFLINE';
          let pillLabel = 'Standalone Offline';
          let pillCls = 'border-white/15 bg-white/5 text-slate-300';
          let dotCls = 'bg-slate-400';

          if (mode === 'LAN_ONLY') {
            if (cfg?.lanRole === 'HOST') {
              pillLabel = `LAN Host (${syncStatus?.lanConnectedClientsCount || 0} Terminals)`;
              pillCls = 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200';
              dotCls = 'bg-emerald-400 animate-pulse';
            } else if (syncStatus?.lanClientConnected) {
              pillLabel = `LAN Connected (${cfg?.pairedHostIp || 'Host'})`;
              pillCls = 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200';
              dotCls = 'bg-emerald-400';
            } else {
              pillLabel = 'LAN Disconnected';
              pillCls = 'border-amber-400/40 bg-amber-500/20 text-amber-200';
              dotCls = 'bg-amber-400';
            }
          } else if (mode === 'DRIVE_DELTA') {
            pillLabel = 'Drive Live Sync';
            pillCls = 'border-sky-400/40 bg-sky-500/20 text-sky-200';
            dotCls = 'bg-sky-400';
          } else if (mode === 'HYBRID') {
            pillLabel = 'Dual Sync (LAN + Drive)';
            pillCls = 'border-indigo-400/40 bg-indigo-500/25 text-indigo-100';
            dotCls = 'bg-emerald-400 animate-pulse';
          }

          return (
            <button
              type="button"
              onClick={() => {
                if (canAccessRoute('sync-backup')) setCurrentRoute('sync-backup');
              }}
              title="Multi-PC Sync Status (Click to open Sync, Backup & Manage Accounts)"
              className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all ${
                canAccessRoute('sync-backup') ? 'hover:opacity-90 cursor-pointer' : 'cursor-default'
              } ${pillCls}`}
            >
              <span className={`w-2 h-2 rounded-full ${dotCls}`} />
              <span>{pillLabel}</span>
            </button>
          );
        })()}

        {/* Phase 26 Live WhatsApp Status Pill */}
        {canAccessRoute('marketing') && (
          <button
            type="button"
            onClick={() => {
              (window as any).__bgsPendingMarketingTab = 'connect';
              window.dispatchEvent(new CustomEvent('bgs:open-marketing-tab', { detail: { tab: 'connect' } }));
              setCurrentRoute('marketing');
            }}
            title={
              waStatus.status === 'CONNECTED'
                ? `WhatsApp Connected: +${waStatus.phoneNumber} (Click to manage)`
                : 'WhatsApp Not Linked — Click to scan QR code'
            }
            className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all hover:opacity-90 ${
              waStatus.status === 'CONNECTED'
                ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100'
                : waStatus.status === 'QR_READY' || waStatus.status === 'CONNECTING'
                  ? 'border-amber-400/40 bg-amber-500/20 text-amber-100'
                  : 'border-white/15 bg-white/5 text-slate-300'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
            <span>
              {waStatus.status === 'CONNECTED'
                ? `WA +${waStatus.phoneNumber || 'Linked'}`
                : waStatus.status === 'QR_READY'
                  ? 'Scan WA QR'
                  : waStatus.status === 'CONNECTING'
                    ? 'WA Connecting'
                    : 'WA Offline'}
            </span>
          </button>
        )}

        {/* User Role Switcher Dropdown */}
        <div className="relative">
          <button
            onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 transition-all text-left shadow-xs group"
          >
            <div className="w-6 h-6 rounded-md bg-blue-500/30 text-white flex items-center justify-center text-xs font-bold">
              <Shield className="w-3.5 h-3.5" />
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-white leading-none">
                {currentUser?.username || 'User'}
              </span>
              <span className="text-[10px] text-white/70 font-mono leading-none mt-0.5">
                {currentUser?.role || 'ADMIN'}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-white/80 group-hover:text-white" />
          </button>

          {isUserDropdownOpen && (
            <div
              className="absolute right-0 top-full mt-1.5 w-64 rounded-xl border border-border bg-card shadow-xl p-1.5 flex flex-col gap-1 z-50 animate-in fade-in zoom-in-95 duration-100"
              onMouseLeave={() => {
                if (!promptPinUser && !isSettingPin) setIsUserDropdownOpen(false);
              }}
            >
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                <span>Switch User Role</span>
                <span className="text-[10px] font-mono text-primary font-bold">RBAC</span>
              </div>

              {promptPinUser ? (
                <form onSubmit={handleConfirmPinSwitch} className="p-2 space-y-2">
                  <p className="text-xs font-semibold text-foreground">
                    {promptPinUser.role === 'OWNER'
                      ? `Password or Owner PIN for ${promptPinUser.username}:`
                      : `Enter Password for ${promptPinUser.username}:`}
                  </p>
                  <input
                    type="password"
                    autoFocus
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder={promptPinUser.role === 'OWNER' ? 'Password or PIN' : 'Password'}
                    className="w-full h-8 px-2 text-xs font-mono bg-secondary/50 border border-border rounded-lg text-foreground focus:outline-none"
                  />
                  {pinError && <p className="text-[10px] text-destructive">Incorrect credentials!</p>}
                  <div className="flex justify-end gap-1.5 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPromptPinUser(null)}
                      className="text-xs h-7"
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" className="text-xs h-7">
                      Unlock
                    </Button>
                  </div>
                </form>
              ) : isSettingPin ? (
                <form onSubmit={handleSavePin} className="p-2 space-y-2">
                  <p className="text-xs font-semibold text-foreground">Set PIN for current session:</p>
                  <input
                    type="password"
                    maxLength={8}
                    autoFocus
                    value={newPinInput}
                    onChange={(e) => setNewPinInput(e.target.value)}
                    placeholder="4-digit PIN (leave empty to remove)"
                    className="w-full h-8 px-2 text-xs font-mono bg-secondary/50 border border-border rounded-lg text-foreground focus:outline-none"
                  />
                  <div className="flex justify-end gap-1.5 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsSettingPin(false)}
                      className="text-xs h-7"
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" className="text-xs h-7">
                      Save PIN
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="max-h-48 overflow-y-auto flex flex-col gap-0.5">
                    {users.map((u) => {
                      const isActive = u.user_id === currentUser?.user_id;
                      return (
                        <button
                          key={u.user_id}
                          onClick={() => handleSwitchUser(u)}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left ${
                            isActive
                              ? 'bg-primary/10 text-primary font-medium'
                              : 'hover:bg-secondary text-foreground'
                          }`}
                        >
                          <div className="flex flex-col">
                            <span className="font-semibold">{u.username}</span>
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {u.role}
                              {u.role === 'COUNTER_BILLER' && !u.require_password ? ' • 1-Click' : ' 🔒'}
                            </span>
                          </div>
                          {isActive && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-border mt-1 pt-1 flex flex-col gap-0.5">
                    {canAccessRoute('sync-backup') && (
                      <button
                        onClick={() => {
                          setIsUserDropdownOpen(false);
                          setCurrentRoute('sync-backup');
                        }}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-secondary transition-colors"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Manage Accounts &amp; Roles</span>
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setIsSettingPin(true);
                        setNewPinInput('');
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-secondary transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                      <span>{currentUser?.has_pin ? 'Change / Remove PIN' : 'Set User PIN'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsUserDropdownOpen(false);
                        lockScreen();
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-foreground hover:bg-secondary transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5 text-primary" />
                      <span>Lock Terminal Now</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsUserDropdownOpen(false);
                        logout();
                      }}
                      className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-500/10 transition-colors font-semibold"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsShortcutsOpen(true)}
          title="Keyboard Shortcuts Reference"
          className="w-9 h-9 p-0 text-white hover:bg-white/20 hover:text-white transition-colors"
        >
          <Keyboard className="w-4 h-4" />
        </Button>

        <Button
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="w-9 h-9 p-0 text-white hover:bg-white/20 hover:text-white transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-white" />}
        </Button>

        {canAccessRoute('settings') && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentRoute('settings')}
            title="Settings"
            className="w-9 h-9 p-0 text-white hover:bg-white/20 hover:text-white transition-colors"
          >
            <Settings className="w-4 h-4" />
          </Button>
        )}
      </div>

      <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
    </header>
  );
};
