import React, { useState, useEffect, useCallback } from 'react';
import {
  Cloud,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  UploadCloud,
  DownloadCloud,
  Key,
  Mail,
  ShieldCheck,
  HardDrive,
  Clock,
  LogOut,
  FolderArchive,
  Lock,
  Settings2,
  ExternalLink,
} from 'lucide-react';
import { GoogleDriveBackupFile } from '../../../electron/services/google-cloud.service';
import { CloudCredentialsModal } from './CloudCredentialsModal';

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export const SyncBackupView: React.FC = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [hasOAuthClient, setHasOAuthClient] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [userPicture, setUserPicture] = useState<string | undefined>(undefined);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(true);
  const [backupOnClose, setBackupOnClose] = useState(false);
  const [backupFrequency, setBackupFrequency] = useState<'DAILY' | 'HOURLY' | 'ON_SAVE'>('DAILY');
  const [driveQuota, setDriveQuota] = useState<{ limitBytes: number; usageBytes: number } | null>(null);

  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [isCredModalOpen, setIsCredModalOpen] = useState(false);

  // Cloud Backups list
  const [cloudBackups, setCloudBackups] = useState<GoogleDriveBackupFile[]>([]);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isRestoringId, setIsRestoringId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  const checkStatus = useCallback(async () => {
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

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const handleConnectGoogleOAuth = async () => {
    setAuthError(null);
    setActionMessage(null);
    setAuthLoading(true);
    try {
      const res = await window.api.connectGoogleOAuth();
      if (res.success && res.user) {
        setActionMessage({
          type: 'success',
          text: `Connected live Google Account ${res.user.email} via OAuth 2.0 PKCE!`,
        });
        await checkStatus();
      } else {
        setAuthError(res.error || 'Google OAuth authorization failed.');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Error launching Google OAuth browser login.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!confirm('Disconnect this Google Account? Scheduled Google Drive backups will pause until reconnected.')) {
      return;
    }
    await window.api.logoutGoogle();
    setIsConnected(false);
    setUserEmail('');
    setUserPicture(undefined);
    setCloudBackups([]);
    setDriveQuota(null);
    setActionMessage({ type: 'success', text: 'Google Account disconnected and OAuth tokens removed.' });
  };

  const handleUpdateSchedule = async (partial: {
    autoBackupEnabled?: boolean;
    backupOnClose?: boolean;
    backupFrequency?: 'DAILY' | 'HOURLY' | 'ON_SAVE';
  }) => {
    if (partial.autoBackupEnabled !== undefined) setAutoBackupEnabled(partial.autoBackupEnabled);
    if (partial.backupOnClose !== undefined) setBackupOnClose(partial.backupOnClose);
    if (partial.backupFrequency !== undefined) setBackupFrequency(partial.backupFrequency);
    await window.api.updateGoogleBackupSettings?.(partial);
  };

  const handleCreateBackup = async () => {
    setIsBackingUp(true);
    setActionMessage(null);
    try {
      const res = await window.api.createGoogleCloudBackup();
      if (res.success && res.backup) {
        setActionMessage({
          type: 'success',
          text: `Encrypted snapshot uploaded to Google Drive (/BGS_Billing_Backups): ${res.backup.fileName} (Drive ID: ${res.backup.id})`,
        });
        await checkStatus();
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to upload backup to Google Drive.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error creating cloud backup.' });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreBackup = async (bak: GoogleDriveBackupFile) => {
    if (
      !confirm(
        `CAUTION: Restoring from "${bak.fileName}" will replace current active company data with this Google Drive snapshot (a local pre-restore safety backup will be created first). Proceed?`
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
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to restore Google Drive backup.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error restoring cloud snapshot.' });
    } finally {
      setIsRestoringId(null);
    }
  };

  const handleBackupToComputer = async () => {
    try {
      const saveRes = await window.api.saveFileDialog(`BGS_Backup_${new Date().toISOString().split('T')[0]}`, 'bgsbak');
      if (saveRes && !saveRes.canceled && saveRes.filePath) {
        const res = await window.api.createEncryptedBackup({
          passphrase: 'DefaultBGSBackupPassword2026',
          customDestDir: saveRes.filePath,
        });
        if (res.success) {
          setActionMessage({ type: 'success', text: `Encrypted backup saved to ${saveRes.filePath}` });
        } else {
          setActionMessage({ type: 'error', text: res.error || 'Failed to save local backup.' });
        }
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error backing up to computer.' });
    }
  };

  const handleRestoreFromComputer = async () => {
    try {
      const openRes = await window.api.openFileDialog('bgsbak');
      if (openRes && !openRes.canceled && openRes.filePaths.length > 0) {
        const filePath = openRes.filePaths[0];
        const res = await window.api.restoreEncryptedBackup({
          backupFilePath: filePath,
          passphrase: 'DefaultBGSBackupPassword2026',
        });
        if (res.success) {
          setActionMessage({ type: 'success', text: 'Database successfully restored from local encrypted backup!' });
          window.dispatchEvent(new CustomEvent('bgs:data-changed'));
        } else {
          setActionMessage({ type: 'error', text: res.error || 'Failed to restore local backup.' });
        }
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error restoring from computer.' });
    }
  };

  const quotaPct =
    driveQuota && driveQuota.limitBytes > 0
      ? Math.min(100, Math.round((driveQuota.usageBytes / driveQuota.limitBytes) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="border-b border-border pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <Cloud className="w-6 h-6 text-primary" />
            <span>Sync, Share &amp; Live Google Drive Cloud Backup</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 font-bold">
              AES-256 GCM + OAuth 2.0
            </span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Live Google Drive API v3 synchronization, OS DPAPI encrypted token storage &amp; SHA-256 verified disaster recovery
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCredModalOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-xs font-semibold text-foreground transition-colors shadow-xs"
        >
          <Settings2 className="w-4 h-4 text-primary" />
          <span>Configure OAuth &amp; SMTP</span>
        </button>
      </div>

      {actionMessage && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 animate-in fade-in duration-150 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="font-medium break-all">{actionMessage.text}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Account & Sync Settings (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border/60">
              <div className="flex items-center gap-2.5">
                {userPicture ? (
                  <img src={userPicture} alt={userName} className="w-9 h-9 rounded-xl border border-border object-cover" />
                ) : (
                  <div className="p-2 bg-primary/10 text-primary rounded-xl">
                    <Mail className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <h3 className="text-sm font-bold text-foreground">Google Account Connection</h3>
                  <p className="text-[11px] text-muted-foreground">Live OAuth 2.0 PKCE + Drive API v3</p>
                </div>
              </div>
              {isConnected ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected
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
                    <span className="text-muted-foreground">Verified Account:</span>
                    <span className="font-bold text-foreground">{userEmail}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Account Name:</span>
                    <span className="font-medium text-foreground">{userName}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Last Cloud Sync:</span>
                    <span className="font-mono text-foreground">
                      {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Never'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Drive Target Folder:</span>
                    <span className="font-mono text-primary font-semibold">/BGS_Billing_Backups</span>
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

                <div className="pt-1 flex flex-col gap-2">
                  <button
                    onClick={handleCreateBackup}
                    disabled={isBackingUp}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-primary text-primary-foreground rounded-xl text-xs font-bold shadow-md hover:opacity-95 transition-all disabled:opacity-50"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>{isBackingUp ? 'Encrypting & Uploading to Drive...' : 'Backup to Google Drive Now'}</span>
                  </button>

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 border border-border rounded-xl text-xs font-semibold text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Disconnect Google Account</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Connect your Google Account using official OAuth 2.0 Authorization Code Flow + PKCE in your system browser. Tokens are encrypted with Windows DPAPI.
                </p>

                {!hasOAuthClient && (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs rounded-xl space-y-2">
                    <p className="font-semibold">Google Cloud OAuth Client ID Required</p>
                    <p className="text-[11px] leading-relaxed">
                      Paste your Google Cloud Desktop App OAuth Client ID once via <strong>Configure Google OAuth Credentials</strong> before signing in.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCredModalOpen(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold underline"
                    >
                      <span>Configure Google OAuth Credentials Now</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {authError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs rounded-xl flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={handleConnectGoogleOAuth}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-primary text-primary-foreground rounded-xl text-xs font-bold shadow-md hover:opacity-95 disabled:opacity-50"
                  >
                    <Key className="w-4 h-4" />
                    <span>{authLoading ? 'Waiting for Browser Sign-In...' : 'Sign in with Google (OAuth 2.0)'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsCredModalOpen(true)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 border border-border rounded-xl text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
                  >
                    <Settings2 className="w-3.5 h-3.5 text-primary" />
                    <span>Configure Google OAuth Credentials</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Cloud Auto-Backup Settings */}
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Automated Cloud Backup Scheduler
            </h4>

            <div className="space-y-3 pt-1 text-xs">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="font-semibold text-foreground">Scheduled Google Drive Backup</div>
                  <div className="text-[11px] text-muted-foreground">Background encrypted upload when connected</div>
                </div>
                <input
                  type="checkbox"
                  checked={autoBackupEnabled}
                  onChange={(e) => handleUpdateSchedule({ autoBackupEnabled: e.target.checked })}
                  className="rounded border-border text-primary w-4 h-4"
                />
              </label>

              {autoBackupEnabled && (
                <div className="flex items-center justify-between pl-2 border-l-2 border-primary/40">
                  <span className="text-[11px] text-muted-foreground">Upload Interval</span>
                  <select
                    value={backupFrequency}
                    onChange={(e) =>
                      handleUpdateSchedule({ backupFrequency: e.target.value as 'DAILY' | 'HOURLY' | 'ON_SAVE' })
                    }
                    className="px-2 py-1 rounded-lg bg-background border border-border text-xs font-medium"
                  >
                    <option value="DAILY">Daily (Every 24 hours)</option>
                    <option value="HOURLY">Hourly</option>
                  </select>
                </div>
              )}

              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="font-semibold text-foreground">Auto-Backup on App Exit</div>
                  <div className="text-[11px] text-muted-foreground">Uploads fresh snapshot automatically before closing</div>
                </div>
                <input
                  type="checkbox"
                  checked={backupOnClose}
                  onChange={(e) => handleUpdateSchedule({ backupOnClose: e.target.checked })}
                  className="rounded border-border text-primary w-4 h-4"
                />
              </label>
            </div>
          </div>

          {/* Backup to Computer (.bgsbak) */}
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-3">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-blue-600" />
              Local Computer Backup (.bgsbak)
            </h4>
            <p className="text-xs text-muted-foreground">
              Save an AES-256-GCM encrypted backup snapshot directly to your local disk or external USB drive.
            </p>

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={handleBackupToComputer}
                className="flex-1 py-2 px-3 bg-secondary hover:bg-secondary/80 text-foreground rounded-xl text-xs font-semibold transition-colors"
              >
                Backup to Computer
              </button>
              <button
                type="button"
                onClick={handleRestoreFromComputer}
                className="flex-1 py-2 px-3 border border-border hover:bg-secondary text-foreground rounded-xl text-xs font-semibold transition-colors"
              >
                Restore from File
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Live Google Drive Backup Vault List (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <FolderArchive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Live Google Drive Snapshots</h3>
                  <p className="text-[11px] text-muted-foreground">
                    {isConnected
                      ? `${cloudBackups.length} encrypted file(s) in BGS_Billing_Backups`
                      : 'Sign in with Google to view and restore cloud backups'}
                  </p>
                </div>
              </div>

              {isConnected && (
                <button
                  onClick={loadCloudBackups}
                  disabled={loadingBackups}
                  className="p-2 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-xl transition-colors disabled:opacity-40"
                  title="Refresh Google Drive List"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingBackups ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>

            {cloudBackups.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground space-y-2">
                <Cloud className="w-12 h-12 opacity-30 mx-auto" />
                <p className="font-semibold text-foreground">
                  {loadingBackups ? 'Querying Google Drive API v3...' : 'No Cloud Backups Found'}
                </p>
                <p className="text-xs max-w-sm mx-auto">
                  {isConnected
                    ? 'Click "Backup to Google Drive Now" to encrypt and upload your first live snapshot.'
                    : 'Connect your Google Account on the left using OAuth 2.0 to activate cloud backup.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/60 border border-border rounded-xl overflow-hidden">
                {cloudBackups.map((bak) => (
                  <div
                    key={bak.id}
                    className="p-3.5 flex items-center justify-between hover:bg-secondary/30 transition-colors"
                  >
                    <div className="min-w-0 pr-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="font-mono font-semibold text-xs text-foreground truncate">
                          {bak.fileName}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3" />
                          {new Date(bak.createdTime).toLocaleString()}
                        </span>
                        <span>&bull;</span>
                        <span className="font-mono">{formatBytes(bak.sizeBytes)}</span>
                        <span>&bull;</span>
                        <span className="font-medium text-foreground">{bak.companyName}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isRestoringId !== null}
                      onClick={() => handleRestoreBackup(bak)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-emerald-500/10 text-foreground hover:text-emerald-600 border border-border hover:border-emerald-500/30 rounded-xl text-xs font-semibold transition-all shadow-xs shrink-0 disabled:opacity-50"
                    >
                      <DownloadCloud className="w-3.5 h-3.5" />
                      <span>{isRestoringId === bak.id ? 'Restoring...' : 'Restore from Drive'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-2xl p-4 flex items-start gap-3 text-xs text-muted-foreground">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-foreground">Zero-Knowledge AES-256-GCM Backup Integrity</span>
              <p className="leading-relaxed">
                Every snapshot is encrypted locally using AES-256-GCM + salted scrypt with SHA-256 checksum verification prior to multipart upload. Restoring automatically saves a pre-restore local safety snapshot before applying any cloud data.
              </p>
            </div>
          </div>
        </div>
      </div>

      <CloudCredentialsModal
        isOpen={isCredModalOpen}
        onClose={() => setIsCredModalOpen(false)}
        onSaved={() => checkStatus()}
      />
    </div>
  );
};
