import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cloud,
  Crown,
  DownloadCloud,
  FolderArchive,
  FolderOpen,
  HardDrive,
  Key,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Trash2,
  UploadCloud,
  UserCheck,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';
import { GoogleDriveBackupFile } from '../../../electron/services/google-cloud.service';
import { useAuthStore } from '../../store/auth.store';
import { BackupVersionMeta } from '../../types/migration';
import { CanonicalUserRole, User } from '../../types/user';
import {
  canRoleCreateStaff,
  canRoleEditUser,
  canRoleManageOAuthKeys,
  normalizeRole,
  ROLE_METADATA_MAP,
} from '../../utils/role-permissions';
import { Button } from '../../components/ui/button';
import { CloudCredentialsModal } from './CloudCredentialsModal';
import { AddEditStaffUserModal } from './AddEditStaffUserModal';
import { LiveSyncControlCenter } from './LiveSyncControlCenter';

type SyncAccountTab = 'live-sync' | 'accounts' | 'google' | 'local';
type DriveInterval = 'EVERY_6_HOURS' | 'DAILY' | 'WEEKLY' | 'HOURLY' | 'ON_SAVE';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const SyncBackupView: React.FC = () => {
  const { currentUser, users, loadUsers, switchUser, logout } = useAuthStore();
  const actorRole = normalizeRole(currentUser?.role);
  const isOwner = canRoleManageOAuthKeys(currentUser?.role);
  const canCreateStaff = canRoleCreateStaff(currentUser?.role);

  const [activeTab, setActiveTab] = useState<SyncAccountTab>('live-sync');
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Staff Accounts Tab State
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffUser, setEditingStaffUser] = useState<User | null>(null);
  const [defaultModalRole, setDefaultModalRole] = useState<CanonicalUserRole>('COUNTER_BILLER');
  const [switchPromptUser, setSwitchPromptUser] = useState<User | null>(null);
  const [switchSecret, setSwitchSecret] = useState('');

  // Google Cloud Tab State
  const [isConnected, setIsConnected] = useState(false);
  const [hasOAuthClient, setHasOAuthClient] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [userPicture, setUserPicture] = useState<string | undefined>(undefined);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(true);
  const [backupOnClose, setBackupOnClose] = useState(false);
  const [backupFrequency, setBackupFrequency] = useState<DriveInterval>('DAILY');
  const [retentionLimit, setRetentionLimit] = useState<number>(10);
  const [driveQuota, setDriveQuota] = useState<{ limitBytes: number; usageBytes: number } | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [isCredModalOpen, setIsCredModalOpen] = useState(false);
  const [cloudBackups, setCloudBackups] = useState<GoogleDriveBackupFile[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoringId, setIsRestoringId] = useState<string | null>(null);
  const [deletingDriveId, setDeletingDriveId] = useState<string | null>(null);

  // Local Backups Tab State
  const [localBackups, setLocalBackups] = useState<BackupVersionMeta[]>([]);
  const [backupsDir, setBackupsDir] = useState('');
  const [localFormat, setLocalFormat] = useState<'bgsbak' | 'sqlite'>('bgsbak');
  const [customBackupFolder, setCustomBackupFolder] = useState('');
  const [localBusy, setLocalBusy] = useState(false);
  const [verifyStatusMap, setVerifyStatusMap] = useState<Record<string, { valid: boolean; msg: string }>>({});

  const refreshUsers = useCallback(async () => {
    await loadUsers(true);
  }, [loadUsers]);

  const loadCloudBackups = useCallback(async () => {
    setLoadingBackups(true);
    try {
      const [listRes, quotaRes] = await Promise.all([
        window.api.listGoogleCloudBackups(),
        window.api.getGoogleDriveQuota?.(),
      ]);
      if (listRes.success) {
        setCloudBackups(listRes.backups || []);
      } else if (listRes.error) {
        setActionMessage({ type: 'error', text: listRes.error });
      }
      if (quotaRes?.success && quotaRes.quota) {
        setDriveQuota({
          limitBytes: quotaRes.quota.limitBytes,
          usageBytes: quotaRes.quota.usageBytes,
        });
      }
    } catch (err: any) {
      console.error('Failed to list cloud backups:', err);
    } finally {
      setLoadingBackups(false);
    }
  }, []);

  const checkGoogleStatus = useCallback(async () => {
    try {
      const res = await window.api.getGoogleCloudStatus();
      setHasOAuthClient(Boolean(res.hasOAuthClient));
      if (res.isConnected && res.user) {
        setIsConnected(true);
        setUserEmail(res.user.email);
        setUserName(res.user.name);
        setUserPicture(res.user.picture);
        setLastSyncedAt(res.user.lastSyncedAt || '');
        setAutoBackupEnabled(res.user.autoBackupEnabled ?? true);
        setBackupOnClose(res.user.backupOnClose ?? false);
        setBackupFrequency(res.user.backupFrequency || 'DAILY');
        setRetentionLimit(res.user.retentionLimit ?? 10);
        loadCloudBackups();
      } else {
        setIsConnected(false);
        setCloudBackups([]);
        setDriveQuota(null);
      }
    } catch (err) {
      console.error('Failed to get Google status:', err);
    }
  }, [loadCloudBackups]);

  const loadLocalBackups = useCallback(async () => {
    try {
      const res = await window.api.listBackupVersions();
      if (res.success) {
        setLocalBackups(res.backups || []);
        if (res.backupsDir) setBackupsDir(res.backupsDir);
      }
    } catch (err) {
      console.error('Failed to list local backups:', err);
    }
  }, []);

  useEffect(() => {
    void refreshUsers();
    void checkGoogleStatus();
    void loadLocalBackups();
  }, [refreshUsers, checkGoogleStatus, loadLocalBackups]);

  // Staff Grouping
  const groupedCounts = useMemo(() => {
    const owners = users.filter((u) => u.role === 'OWNER');
    const managers = users.filter((u) => u.role === 'MANAGER' && u.is_active !== 0);
    const accountants = users.filter((u) => u.role === 'ACCOUNTANT' && u.is_active !== 0);
    const billers = users.filter((u) => u.role === 'COUNTER_BILLER' && u.is_active !== 0);
    return { owner: owners[0] || null, managers, accountants, billers };
  }, [users]);

  const openAddStaffModal = (role: CanonicalUserRole) => {
    setEditingStaffUser(null);
    setDefaultModalRole(role);
    setStaffModalOpen(true);
  };

  const openEditStaffModal = (u: User) => {
    setEditingStaffUser(u);
    setDefaultModalRole(u.role);
    setStaffModalOpen(true);
  };

  const handleDeleteStaff = async (u: User) => {
    if (u.role === 'OWNER') return;
    if (!confirm(`Delete staff user "${u.username}" (${u.role})? Existing invoices remain intact.`)) {
      return;
    }
    const res = await window.api.deleteUser(u.user_id);
    if (res.success) {
      setActionMessage({ type: 'success', text: `Deleted user "${u.username}".` });
      await refreshUsers();
    } else {
      setActionMessage({ type: 'error', text: res.error || 'Failed to delete user.' });
    }
  };

  const handleQuickSwitchAttempt = async (target: User) => {
    const needsSecret =
      target.role !== 'COUNTER_BILLER' || target.require_password || target.has_pin;
    if (!needsSecret) {
      const ok = await switchUser(target);
      if (ok) {
        setActionMessage({ type: 'success', text: `Switched active operator to ${target.username} [${target.role}].` });
      }
      return;
    }
    setSwitchPromptUser(target);
    setSwitchSecret('');
  };

  const handleConfirmSwitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!switchPromptUser) return;
    const ok = await switchUser(switchPromptUser, switchSecret);
    if (ok) {
      setActionMessage({
        type: 'success',
        text: `Switched active operator to ${switchPromptUser.username} [${switchPromptUser.role}].`,
      });
      setSwitchPromptUser(null);
      setSwitchSecret('');
    } else {
      setActionMessage({ type: 'error', text: 'Incorrect password or PIN for selected user.' });
    }
  };

  // Google Handlers
  const handleConnectGoogleOAuth = async () => {
    setAuthError(null);
    setActionMessage(null);
    setAuthLoading(true);
    try {
      const res = await window.api.connectGoogleOAuth();
      if (res.success && res.user) {
        setActionMessage({
          type: 'success',
          text: `Connected Google Account ${res.user.email} via OAuth 2.0 PKCE!`,
        });
        await checkGoogleStatus();
      } else {
        setAuthError(res.error || 'Google OAuth authorization failed.');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Error launching Google OAuth browser login.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogout = async () => {
    if (!confirm('Sign out / disconnect this Google Account? Cloud backups will pause until reconnected.')) {
      return;
    }
    await window.api.logoutGoogle();
    setIsConnected(false);
    setUserEmail('');
    setUserName('');
    setUserPicture(undefined);
    setCloudBackups([]);
    setDriveQuota(null);
    setActionMessage({ type: 'success', text: 'Google Account disconnected and OAuth tokens removed.' });
  };

  const handleUpdateSchedule = async (partial: {
    autoBackupEnabled?: boolean;
    backupOnClose?: boolean;
    backupFrequency?: DriveInterval;
    retentionLimit?: number;
  }) => {
    if (partial.autoBackupEnabled !== undefined) setAutoBackupEnabled(partial.autoBackupEnabled);
    if (partial.backupOnClose !== undefined) setBackupOnClose(partial.backupOnClose);
    if (partial.backupFrequency !== undefined) setBackupFrequency(partial.backupFrequency);
    if (partial.retentionLimit !== undefined) setRetentionLimit(partial.retentionLimit);
    await window.api.updateGoogleBackupSettings?.(partial);
  };

  const handleCreateDriveBackup = async () => {
    setIsBackingUp(true);
    setActionMessage(null);
    try {
      const res = await window.api.createGoogleCloudBackup();
      if (res.success && res.backup) {
        setActionMessage({
          type: 'success',
          text: `Encrypted snapshot uploaded to Google Drive (/BGS_Billing_Backups): ${res.backup.fileName}`,
        });
        await checkGoogleStatus();
        await loadLocalBackups();
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to upload backup to Google Drive.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error creating cloud backup.' });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreDriveBackup = async (bak: GoogleDriveBackupFile) => {
    if (
      !confirm(
        `CAUTION: Restoring "${bak.fileName}" will replace current active company data (a local safety snapshot will be saved automatically first). Continue?`
      )
    ) {
      return;
    }
    setIsRestoringId(bak.id);
    setActionMessage(null);
    try {
      const res = await window.api.restoreGoogleCloudBackup(bak.id);
      if (res.success) {
        setActionMessage({
          type: 'success',
          text: res.message || 'Database restored successfully from Google Drive!',
        });
        window.dispatchEvent(new CustomEvent('bgs:data-changed'));
        await loadLocalBackups();
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to restore Google Drive backup.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error restoring cloud snapshot.' });
    } finally {
      setIsRestoringId(null);
    }
  };

  const handleDeleteDriveBackup = async (bak: GoogleDriveBackupFile) => {
    if (!confirm(`Permanently delete cloud snapshot "${bak.fileName}" from Google Drive?`)) return;
    setDeletingDriveId(bak.id);
    try {
      const res = await window.api.deleteGoogleCloudBackup(bak.id);
      if (res.success) {
        setActionMessage({ type: 'success', text: `Deleted cloud backup "${bak.fileName}".` });
        await loadCloudBackups();
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to delete cloud backup.' });
      }
    } finally {
      setDeletingDriveId(null);
    }
  };

  // Local Backup Handlers
  const handlePickCustomFolder = async () => {
    const dirRes = await window.api.openDirDialog();
    if (!dirRes.canceled && dirRes.filePaths[0]) {
      setCustomBackupFolder(dirRes.filePaths[0]);
    }
  };

  const handleCreateLocalSnapshot = async () => {
    setLocalBusy(true);
    setActionMessage(null);
    try {
      const res = await window.api.createEncryptedBackup({
        passphrase: 'DefaultBGSBackupPassword2026',
        format: localFormat,
        customDestDir: customBackupFolder || undefined,
        notes: `Manual ${localFormat.toUpperCase()} Local Snapshot`,
      });
      if (res.success && res.backup) {
        setActionMessage({
          type: 'success',
          text: `Saved ${localFormat.toUpperCase()} snapshot "${res.backup.fileName}" (SHA-256: ${res.backup.checksumSha256.slice(0, 12)}...)`,
        });
        await loadLocalBackups();
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to create local backup.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Local backup error.' });
    } finally {
      setLocalBusy(false);
    }
  };

  const handleRestoreFromAnyFile = async () => {
    const openRes = await window.api.openFileDialog('backup_any');
    if (openRes.canceled || !openRes.filePaths[0]) return;
    const filePath = openRes.filePaths[0];
    if (!confirm(`Restore database from "${filePath}"? A pre-restore safety snapshot will be created first.`)) {
      return;
    }
    setLocalBusy(true);
    try {
      const res = await window.api.restoreEncryptedBackup({
        backupFilePath: filePath,
        passphrase: 'DefaultBGSBackupPassword2026',
      });
      if (res.success) {
        setActionMessage({
          type: 'success',
          text: `Restored "${res.companyName}" cleanly! (Checksum: ${(res.checksumSha256 || '').slice(0, 14)})`,
        });
        window.dispatchEvent(new CustomEvent('bgs:data-changed'));
        await loadLocalBackups();
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to restore selected file.' });
      }
    } finally {
      setLocalBusy(false);
    }
  };

  const handleVerifyLocalBackup = async (bak: BackupVersionMeta) => {
    const res = await window.api.verifyBackupIntegrity(bak.id, 'DefaultBGSBackupPassword2026');
    setVerifyStatusMap((prev) => ({
      ...prev,
      [bak.id]: {
        valid: res.valid,
        msg: res.valid ? `Verified ✓ (${res.checksumSha256.slice(0, 10)})` : res.error || 'Checksum Failed',
      },
    }));
  };

  const handleRestoreLocalHistoryItem = async (bak: BackupVersionMeta) => {
    if (!confirm(`Restore company from local snapshot "${bak.fileName}"?`)) return;
    setLocalBusy(true);
    try {
      const res = await window.api.restoreEncryptedBackup({
        backupId: bak.id,
        backupFilePath: bak.filePath,
        passphrase: 'DefaultBGSBackupPassword2026',
      });
      if (res.success) {
        setActionMessage({ type: 'success', text: `Restored "${bak.fileName}" cleanly!` });
        window.dispatchEvent(new CustomEvent('bgs:data-changed'));
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Restore failed.' });
      }
    } finally {
      setLocalBusy(false);
    }
  };

  const quotaPct =
    driveQuota && driveQuota.limitBytes > 0
      ? Math.min(100, Math.round((driveQuota.usageBytes / driveQuota.limitBytes) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Top Header & Live Status Strip */}
      <div className="border-b border-border pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2.5 flex-wrap">
            <Cloud className="w-6 h-6 text-primary" />
            <span>Sync, Backup &amp; Manage Accounts</span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold">
              RBAC + AES-256 Vault
            </span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Manage Google Cloud OAuth &amp; Drive disaster recovery, local encrypted snapshots, and 4-tier staff user accounts
          </p>
        </div>

        {/* Top-Right Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-secondary/40 text-xs">
            <UserCheck className="w-4 h-4 text-primary" />
            <span>
              Signed in as <strong>{currentUser?.username || 'Operator'}</strong>
            </span>
            <span className="px-1.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-primary/15 text-primary">
              {actorRole}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => logout()}
            className="text-xs font-semibold gap-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-500/10"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch User / Sign Out</span>
          </Button>

          {isOwner && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCredModalOpen(true)}
              className="text-xs font-semibold gap-1.5"
            >
              <Settings2 className="w-3.5 h-3.5 text-primary" />
              <span>Configure OAuth &amp; SMTP</span>
            </Button>
          )}
        </div>
      </div>

      {/* Sub-navigation 4-Tab Layout */}
      <div className="flex flex-wrap items-center gap-2 bg-secondary/35 p-1.5 rounded-2xl border border-border w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('live-sync')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'live-sync'
              ? 'bg-card text-foreground shadow-sm border border-border'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Wifi className="w-4 h-4 text-emerald-500" />
          <span>1. Live Multi-PC Sync</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('accounts')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'accounts'
              ? 'bg-card text-foreground shadow-sm border border-border'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="w-4 h-4 text-primary" />
          <span>2. Manage Users &amp; Role Access</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary font-mono">
            {users.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('google')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'google'
              ? 'bg-card text-foreground shadow-sm border border-border'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Cloud className="w-4 h-4 text-cyan-500" />
          <span>3. Google Account &amp; Cloud Drive Backups</span>
          {isConnected && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('local')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'local'
              ? 'bg-card text-foreground shadow-sm border border-border'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <HardDrive className="w-4 h-4 text-amber-500" />
          <span>4. Local Encrypted Backups &amp; Recovery</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-secondary text-muted-foreground font-mono">
            {localBackups.length}
          </span>
        </button>
      </div>

      {actionMessage && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-2.5 animate-in fade-in duration-150 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {actionMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium break-all">{actionMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-[11px] font-bold opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ========================================================================
          TAB 1: LIVE MULTI-PC SYNC (LAN + GOOGLE DRIVE DELTA)
      ======================================================================== */}
      {activeTab === 'live-sync' && (
        <LiveSyncControlCenter
          isOwner={isOwner}
          isGoogleConnected={isConnected}
          googleEmail={userEmail}
          onConnectGoogle={handleConnectGoogleOAuth}
          onFeedback={(type, text) => setActionMessage({ type, text })}
        />
      )}

      {/* ========================================================================
          TAB 2: MANAGE USERS & ROLE ACCESS (4-TIER RBAC)
      ======================================================================== */}
      {activeTab === 'accounts' && (
        <div className="space-y-6">
          {/* 4 Role Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Card 1: Singleton Owner */}
            <div className="bg-card border border-red-500/30 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-600 dark:text-red-400 flex items-center gap-1.5">
                    <Crown className="w-4 h-4" /> Owner (1 / 1)
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 font-bold">
                    Singleton Master
                  </span>
                </div>
                <div className="text-sm font-bold text-foreground truncate">
                  {groupedCounts.owner?.username || 'Master Owner'}
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  {groupedCounts.owner?.email || 'No email linked'}
                </div>
                <div className="text-[10px] font-semibold">
                  {groupedCounts.owner?.two_factor_enabled ? (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      ✓ {groupedCounts.owner.two_factor_method || 'TOTP'} 2FA Active
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400">
                      Password / PIN Protected
                    </span>
                  )}
                </div>
              </div>
              {isOwner && groupedCounts.owner && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openEditStaffModal(groupedCounts.owner!)}
                  className="w-full text-xs font-semibold h-8"
                >
                  <KeyRound className="w-3.5 h-3.5 mr-1.5 text-amber-500" />
                  Change Owner Password / PIN
                </Button>
              )}
            </div>

            {/* Card 2: Managers */}
            <div className="bg-card border border-indigo-500/30 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">Managers</span>
                  <span className="text-sm font-extrabold font-mono text-foreground">
                    {groupedCounts.managers.length} Active
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Mandatory password required • Full operations except Company switcher, FY Close &amp; Activity Logs.
                </p>
              </div>
              {isOwner ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openAddStaffModal('MANAGER')}
                  className="w-full text-xs font-bold h-8 bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Manager
                </Button>
              ) : (
                <div className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Owner manages Managers
                </div>
              )}
            </div>

            {/* Card 3: Accountants */}
            <div className="bg-card border border-emerald-500/30 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Accountants</span>
                  <span className="text-sm font-extrabold font-mono text-foreground">
                    {groupedCounts.accountants.length} Active
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Mandatory password required • Accounting, General Ledger, Reports &amp; GST compliance only.
                </p>
              </div>
              {canCreateStaff && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openAddStaffModal('ACCOUNTANT')}
                  className="w-full text-xs font-bold h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Accountant
                </Button>
              )}
            </div>

            {/* Card 4: Counter Billers */}
            <div className="bg-card border border-amber-500/30 rounded-2xl p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" /> Counter Billers
                  </span>
                  <span className="text-sm font-extrabold font-mono text-foreground">
                    {groupedCounts.billers.length} Active
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Passwordless 1-click login by default (optional password) • Sale &amp; High-Speed POS billing only.
                </p>
              </div>
              {canCreateStaff && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openAddStaffModal('COUNTER_BILLER')}
                  className="w-full text-xs font-bold h-8 bg-amber-600 hover:bg-amber-700 text-white"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Counter Biller
                </Button>
              )}
            </div>
          </div>

          {/* Instant Switch Password Prompt Bar (when switching to protected account) */}
          {switchPromptUser && (
            <form
              onSubmit={handleConfirmSwitch}
              className="p-4 rounded-2xl border border-primary/40 bg-primary/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="text-xs">
                <span className="font-bold text-foreground">
                  Authenticate to switch operator to {switchPromptUser.username} [{switchPromptUser.role}]
                </span>
                <p className="text-[11px] text-muted-foreground">
                  {switchPromptUser.role === 'OWNER'
                    ? 'Enter Master Password or Owner PIN'
                    : 'Enter assigned staff password'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  autoFocus
                  required
                  value={switchSecret}
                  onChange={(e) => setSwitchSecret(e.target.value)}
                  placeholder={switchPromptUser.role === 'OWNER' ? 'Password or PIN' : 'Password'}
                  className="px-3 py-1.5 rounded-xl bg-background border border-border text-xs w-52 focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <Button type="submit" size="sm" className="text-xs font-bold">
                  Unlock &amp; Switch
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setSwitchPromptUser(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}

          {/* Role-Grouped Staff Directory Table */}
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between bg-secondary/20">
              <div>
                <h3 className="text-sm font-bold text-foreground">Staff Directory &amp; Instant Role Switcher</h3>
                <p className="text-[11px] text-muted-foreground">
                  Hand over billing counters or audit permissions cleanly with 1-click user switching
                </p>
              </div>
              {canCreateStaff && (
                <Button type="button" size="sm" onClick={() => openAddStaffModal('COUNTER_BILLER')} className="text-xs font-bold">
                  <Plus className="w-3.5 h-3.5 mr-1" /> New Staff User
                </Button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-secondary/50 text-[11px] uppercase text-muted-foreground border-b border-border">
                  <tr>
                    <th className="p-3">User / Counter</th>
                    <th className="p-3">Role Tier</th>
                    <th className="p-3">Auth Protection</th>
                    <th className="p-3">Last Login</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Instant Switch &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {users.map((u) => {
                    const meta = ROLE_METADATA_MAP[u.role] || ROLE_METADATA_MAP.COUNTER_BILLER;
                    const isSelf = u.user_id === currentUser?.user_id;
                    const editable = canRoleEditUser(actorRole, u.role);
                    const isPasswordless = u.role === 'COUNTER_BILLER' && !u.require_password;
                    return (
                      <tr key={u.user_id} className={isSelf ? 'bg-primary/5' : 'hover:bg-secondary/25'}>
                        <td className="p-3">
                          <div className="font-bold text-foreground flex items-center gap-2">
                            <span>{u.username}</span>
                            {isSelf && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-primary text-primary-foreground">
                                ACTIVE NOW
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {u.email || u.counter_terminal_name || `User ID #${u.user_id}`}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeColor}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="p-3">
                          {isPasswordless ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                              <Zap className="w-3 h-3" /> No Password — 1-Click Login
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-500/10 text-foreground border border-border">
                              <Lock className="w-3 h-3 text-primary" />
                              Password Protected {u.has_pin ? '+ PIN' : ''}
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono text-[11px] text-muted-foreground">
                          {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never logged in'}
                        </td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.is_active !== 0
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/15 text-rose-600'
                            }`}
                          >
                            {u.is_active !== 0 ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {!isSelf && u.is_active !== 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleQuickSwitchAttempt(u)}
                                className="h-7 px-2.5 text-[11px] font-semibold text-primary border-primary/30 hover:bg-primary/10"
                              >
                                Switch Now
                              </Button>
                            )}
                            {editable && (
                              <button
                                type="button"
                                onClick={() => openEditStaffModal(u)}
                                className="p-1.5 rounded-lg border border-border hover:bg-secondary text-foreground"
                                title="Edit / Reset Password"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!editable || u.role === 'OWNER'}
                              onClick={() => handleDeleteStaff(u)}
                              className="p-1.5 rounded-lg border border-border hover:bg-rose-500/10 text-rose-600 disabled:opacity-30 disabled:pointer-events-none"
                              title={u.role === 'OWNER' ? 'Owner cannot be deleted' : 'Delete Staff User'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 2: GOOGLE ACCOUNT & CLOUD DRIVE SYNC
      ======================================================================== */}
      {activeTab === 'google' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Account & Scheduler (5 Cols) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border/60">
                <div className="flex items-center gap-2.5">
                  {userPicture ? (
                    <img src={userPicture} alt={userName} className="w-10 h-10 rounded-xl border border-border object-cover" />
                  ) : (
                    <div className="p-2.5 bg-primary/10 text-primary rounded-xl">
                      <Mail className="w-5 h-5" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Google Account Manager</h3>
                    <p className="text-[11px] text-muted-foreground">Live OAuth 2.0 PKCE + Drive API v3</p>
                  </div>
                </div>
                {isConnected ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Token Active
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-muted-foreground bg-secondary px-2.5 py-0.5 rounded-full">
                    Disconnected
                  </span>
                )}
              </div>

              {isConnected ? (
                <div className="space-y-4">
                  <div className="bg-secondary/40 border border-border rounded-xl p-3.5 space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Verified Gmail:</span>
                      <span className="font-bold text-foreground">{userEmail}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Full Name:</span>
                      <span className="font-medium text-foreground">{userName}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">OAuth Token Status:</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Production • Auto-Refresh Active
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Last Cloud Sync:</span>
                      <span className="font-mono text-foreground">
                        {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Never'}
                      </span>
                    </div>

                    {driveQuota && driveQuota.limitBytes > 0 && (
                      <div className="pt-2 border-t border-border/60 space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-muted-foreground">Google Drive Storage Quota:</span>
                          <span className="font-mono font-semibold text-foreground">
                            {formatBytes(driveQuota.usageBytes)} / {formatBytes(driveQuota.limitBytes)} ({quotaPct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-secondary overflow-hidden">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${quotaPct}%` }} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      onClick={handleCreateDriveBackup}
                      disabled={isBackingUp}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-primary text-primary-foreground rounded-xl text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50"
                    >
                      <UploadCloud className="w-4 h-4" />
                      <span>{isBackingUp ? 'Encrypting & Uploading...' : 'Backup to Google Drive Now'}</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleConnectGoogleOAuth}
                        disabled={authLoading}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 border border-border rounded-xl text-xs font-semibold hover:bg-secondary"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Switch Google Account</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleGoogleLogout}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 border border-border rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-500/10"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out Google</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Connect a Google Account via official OAuth 2.0 PKCE in your system browser. Tokens are sealed in Windows DPAPI.
                  </p>
                  {!hasOAuthClient && isOwner && (
                    <div className="p-3 bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs rounded-xl space-y-1.5">
                      <div className="font-bold">Step 1: Google OAuth Client ID Required</div>
                      <button
                        type="button"
                        onClick={() => setIsCredModalOpen(true)}
                        className="underline font-semibold"
                      >
                        Open Configure OAuth &amp; SMTP Modal
                      </button>
                    </div>
                  )}
                  {authError && (
                    <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-600 text-xs rounded-xl">
                      {authError}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleConnectGoogleOAuth}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-primary text-primary-foreground rounded-xl text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50"
                  >
                    <Key className="w-4 h-4" />
                    <span>{authLoading ? 'Waiting for Browser Sign-In...' : 'Sign in with Google'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Automated Cloud Backup Scheduler */}
            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Automated Cloud Backup Scheduler
              </h4>
              <div className="space-y-3 pt-1 text-xs">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-semibold">Scheduled Google Drive Backup</div>
                    <div className="text-[11px] text-muted-foreground">Encrypted background upload</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoBackupEnabled}
                    onChange={(e) => handleUpdateSchedule({ autoBackupEnabled: e.target.checked })}
                    className="w-4 h-4 accent-primary"
                  />
                </label>

                {autoBackupEnabled && (
                  <div className="flex items-center justify-between pl-2 border-l-2 border-primary/40">
                    <span className="text-[11px] text-muted-foreground">Upload Interval</span>
                    <select
                      value={backupFrequency}
                      onChange={(e) => handleUpdateSchedule({ backupFrequency: e.target.value as DriveInterval })}
                      className="px-2 py-1 rounded-lg bg-background border border-border text-xs font-medium"
                    >
                      <option value="EVERY_6_HOURS">Every 6 Hours</option>
                      <option value="DAILY">Daily (24 Hours)</option>
                      <option value="WEEKLY">Weekly</option>
                    </select>
                  </div>
                )}

                <div className="flex items-center justify-between pl-2 border-l-2 border-primary/40">
                  <span className="text-[11px] text-muted-foreground">Retention Policy</span>
                  <select
                    value={retentionLimit}
                    onChange={(e) => handleUpdateSchedule({ retentionLimit: Number(e.target.value) })}
                    className="px-2 py-1 rounded-lg bg-background border border-border text-xs font-medium"
                  >
                    <option value={5}>Keep Last 5 Cloud Backups</option>
                    <option value={10}>Keep Last 10 Cloud Backups</option>
                    <option value={25}>Keep Last 25 Cloud Backups</option>
                    <option value={0}>Keep All Backups</option>
                  </select>
                </div>

                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <div className="font-semibold">Auto-Backup on App Exit</div>
                    <div className="text-[11px] text-muted-foreground">Upload snapshot cleanly before app closes</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={backupOnClose}
                    onChange={(e) => handleUpdateSchedule({ backupOnClose: e.target.checked })}
                    className="w-4 h-4 accent-primary"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Right Column: Live Google Drive Snapshots (7 Cols) */}
          <div className="lg:col-span-7">
            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border/60">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-emerald-500/10 text-emerald-600 rounded-xl">
                    <FolderArchive className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Live Google Drive Snapshots (BGS_Billing_Backups)</h3>
                    <p className="text-[11px] text-muted-foreground">
                      {isConnected
                        ? `${cloudBackups.length} encrypted file(s) synced`
                        : 'Sign in with Google to inspect & restore cloud backups'}
                    </p>
                  </div>
                </div>
                {isConnected && (
                  <button
                    onClick={loadCloudBackups}
                    disabled={loadingBackups}
                    className="p-2 hover:bg-secondary rounded-xl"
                    title="Refresh Cloud List"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingBackups ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>

              {cloudBackups.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground space-y-2 text-xs">
                  <Cloud className="w-12 h-12 opacity-30 mx-auto" />
                  <p className="font-semibold text-foreground">
                    {loadingBackups ? 'Querying Google Drive API v3...' : 'No Cloud Backups Found'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/60 border border-border rounded-xl overflow-hidden">
                  {cloudBackups.map((bak) => (
                    <div
                      key={bak.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-secondary/30"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-mono font-semibold text-xs truncate">{bak.fileName}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1 font-mono">
                            <Clock className="w-3 h-3" />
                            {new Date(bak.createdTime).toLocaleString()}
                          </span>
                          <span>&bull;</span>
                          <span className="font-mono">{formatBytes(bak.sizeBytes)}</span>
                          <span>&bull;</span>
                          <span className="font-semibold text-foreground">{bak.companyName}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isRestoringId !== null}
                          onClick={() => handleRestoreDriveBackup(bak)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-emerald-500/10 text-foreground hover:text-emerald-600 border border-border rounded-xl text-xs font-semibold disabled:opacity-50"
                        >
                          <DownloadCloud className="w-3.5 h-3.5" />
                          <span>{isRestoringId === bak.id ? 'Restoring...' : 'Restore'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingDriveId === bak.id}
                          onClick={() => handleDeleteDriveBackup(bak)}
                          className="p-2 rounded-xl border border-border hover:bg-rose-500/10 text-rose-600 disabled:opacity-50"
                          title="Delete Cloud Backup"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================
          TAB 3: LOCAL ENCRYPTED BACKUPS & DISASTER RECOVERY
      ======================================================================== */}
      {activeTab === 'local' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Create & Restore Actions */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4 text-xs">
              <div className="flex items-center gap-2.5 pb-3 border-b border-border/60">
                <div className="p-2 bg-blue-500/10 text-blue-600 rounded-xl">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Create Local Backup Snapshot</h3>
                  <p className="text-[11px] text-muted-foreground">AES-256-GCM encrypted .bgsbak or raw .sqlite + SHA-256</p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">Snapshot Format</label>
                  <select
                    value={localFormat}
                    onChange={(e) => setLocalFormat(e.target.value as 'bgsbak' | 'sqlite')}
                    className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs font-medium"
                  >
                    <option value="bgsbak">AES-256 Encrypted Archive (.bgsbak) — Recommended</option>
                    <option value="sqlite">Raw SQLite Database Copy (.sqlite)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Destination Directory</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={customBackupFolder || backupsDir || 'Default App Backups Folder'}
                      className="flex-1 px-3 py-2 rounded-xl bg-secondary/40 border border-border text-[11px] font-mono truncate"
                    />
                    <Button type="button" variant="outline" size="sm" onClick={handlePickCustomFolder}>
                      Choose Folder
                    </Button>
                  </div>
                </div>

                <Button
                  type="button"
                  disabled={localBusy}
                  onClick={handleCreateLocalSnapshot}
                  className="w-full font-bold gap-2"
                >
                  <HardDrive className="w-4 h-4" />
                  <span>{localBusy ? 'Creating Snapshot...' : `Create Local .${localFormat} Backup Now`}</span>
                </Button>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3 text-xs">
              <h4 className="font-bold text-foreground">Restore from File (.bgsbak / .sqlite / Vyapar .vyp)</h4>
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Import a local encrypted backup, SQLite snapshot, or Vyapar <code>.vyp</code> archive using the native file picker. An automatic safety snapshot is always saved first.
              </p>
              <Button
                type="button"
                variant="outline"
                disabled={localBusy}
                onClick={handleRestoreFromAnyFile}
                className="w-full font-bold gap-2"
              >
                <DownloadCloud className="w-4 h-4 text-emerald-600" />
                <span>Browse &amp; Restore Backup File</span>
              </Button>
            </div>
          </div>

          {/* Right: Local Backup History List */}
          <div className="lg:col-span-7">
            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-border/60">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Local Backup History ({localBackups.length})</h3>
                  <p className="text-[11px] text-muted-foreground truncate max-w-md">{backupsDir}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => window.api.openBackupFolder()}
                    className="text-xs gap-1.5"
                  >
                    <FolderOpen className="w-3.5 h-3.5" /> Open Folder
                  </Button>
                  <button
                    type="button"
                    onClick={loadLocalBackups}
                    className="p-2 rounded-xl hover:bg-secondary"
                    title="Refresh Local Backups"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {localBackups.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground text-xs space-y-2">
                  <FolderArchive className="w-10 h-10 opacity-30 mx-auto" />
                  <p>No local backup snapshots created yet.</p>
                </div>
              ) : (
                <div className="divide-y divide-border/60 border border-border rounded-xl overflow-hidden">
                  {localBackups.map((bak) => {
                    const verify = verifyStatusMap[bak.id];
                    return (
                      <div key={bak.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-secondary/25">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <Lock className={`w-3.5 h-3.5 shrink-0 ${bak.encrypted ? 'text-emerald-600' : 'text-amber-500'}`} />
                            <span className="font-mono font-semibold text-xs truncate">{bak.fileName}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="font-mono">{new Date(bak.createdAt).toLocaleString()}</span>
                            <span>&bull;</span>
                            <span className="font-mono">{formatBytes(bak.sizeBytes)}</span>
                            <span>&bull;</span>
                            <span className="font-mono">SHA256: {bak.checksumSha256.slice(0, 10)}</span>
                          </div>
                          {verify && (
                            <div
                              className={`text-[11px] font-semibold ${
                                verify.valid ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {verify.msg}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleVerifyLocalBackup(bak)}
                            className="h-7 px-2.5 text-[11px]"
                          >
                            Verify Checksum
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={localBusy}
                            onClick={() => handleRestoreLocalHistoryItem(bak)}
                            className="h-7 px-2.5 text-[11px] text-emerald-600 hover:bg-emerald-500/10"
                          >
                            Restore
                          </Button>
                          <button
                            type="button"
                            onClick={() => window.api.openBackupFolder(bak.filePath)}
                            className="p-1.5 rounded-lg border border-border hover:bg-secondary"
                            title="Open Containing Folder in Explorer"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <AddEditStaffUserModal
        isOpen={staffModalOpen}
        editingUser={editingStaffUser}
        defaultRole={defaultModalRole}
        actorRole={actorRole}
        onClose={() => setStaffModalOpen(false)}
        onSaved={(saved) => {
          setActionMessage({
            type: 'success',
            text: `Saved user "${saved.username}" [${saved.role}].`,
          });
          void refreshUsers();
        }}
      />

      <CloudCredentialsModal
        isOpen={isCredModalOpen}
        onClose={() => setIsCredModalOpen(false)}
        onSaved={() => checkGoogleStatus()}
      />
    </div>
  );
};
