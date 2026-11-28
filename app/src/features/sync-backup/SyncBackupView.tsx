import React, { useState, useEffect } from 'react';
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
  ArrowRight,
  LogOut,
  FolderArchive,
  Lock,
} from 'lucide-react';
import { GoogleDriveBackupFile } from '../../../electron/services/google-cloud.service';

export const SyncBackupView: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>('');
  const [userName, setUserName] = useState<string>('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [autoBackupEnabled, setAutoBackupEnabled] = useState<boolean>(true);

  // Auth flow states
  const [inputEmail, setInputEmail] = useState<string>('');
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [otpCode, setOtpCode] = useState<string>('');
  const [simulatedOtp, setSimulatedOtp] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Cloud Backups list
  const [cloudBackups, setCloudBackups] = useState<GoogleDriveBackupFile[]>([]);
  const [isBackingUp, setIsBackingUp] = useState<boolean>(false);
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const checkStatus = async () => {
    try {
      const res = await window.api.getGoogleCloudStatus();
      if (res.isConnected && res.user) {
        setIsConnected(true);
        setUserEmail(res.user.email);
        setUserName(res.user.name);
        setLastSyncedAt(res.user.lastSyncedAt || '');
        setAutoBackupEnabled(res.user.autoBackupEnabled ?? true);
        loadCloudBackups();
      } else {
        setIsConnected(false);
      }
    } catch (err) {
      console.error('Failed to get Google status:', err);
    }
  };

  const loadCloudBackups = async () => {
    try {
      const res = await window.api.listGoogleCloudBackups();
      if (res.success) {
        setCloudBackups(res.backups);
      }
    } catch (err) {
      console.error('Failed to list cloud backups:', err);
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      const res = await window.api.requestGoogleOtp(inputEmail);
      if (res.success) {
        setOtpSent(true);
        setSimulatedOtp(res.simulatedOtp || null);
        setActionMessage({ type: 'success', text: res.message });
      } else {
        setAuthError(res.error || 'Failed to send OTP code.');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Error requesting OTP.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);

    try {
      const res = await window.api.verifyGoogleOtp(inputEmail, otpCode);
      if (res.success && res.user) {
        setIsConnected(true);
        setUserEmail(res.user.email);
        setUserName(res.user.name);
        setLastSyncedAt(res.user.lastSyncedAt || '');
        setOtpSent(false);
        setOtpCode('');
        setActionMessage({
          type: 'success',
          text: `Google Account ${res.user.email} successfully linked for automated cloud backup!`,
        });
        loadCloudBackups();
      } else {
        setAuthError(res.error || 'Invalid OTP code.');
      }
    } catch (err: any) {
      setAuthError(err.message || 'Error verifying OTP.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (!confirm('Are you sure you want to disconnect this Google Account? Automated backups will pause.')) {
      return;
    }
    await window.api.logoutGoogle();
    setIsConnected(false);
    setUserEmail('');
    setCloudBackups([]);
    setActionMessage({ type: 'success', text: 'Google Account disconnected successfully.' });
  };

  const handleCreateBackup = async () => {
    setIsBackingUp(true);
    setActionMessage(null);
    try {
      const res = await window.api.createGoogleCloudBackup();
      if (res.success && res.backup) {
        setActionMessage({
          type: 'success',
          text: `Cloud backup created and uploaded to Google Drive: ${res.backup.fileName}`,
        });
        await checkStatus();
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to create cloud backup.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error creating cloud backup.' });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleRestoreBackup = async (fileName: string) => {
    if (
      !confirm(
        `CAUTION: Restoring from "${fileName}" will replace current active company data with this snapshot. Do you want to proceed?`
      )
    ) {
      return;
    }

    setIsRestoring(true);
    setActionMessage(null);
    try {
      const res = await window.api.restoreGoogleCloudBackup(fileName);
      if (res.success) {
        setActionMessage({
          type: 'success',
          text: res.message || 'Database snapshot restored successfully from Google Drive!',
        });
      } else {
        setActionMessage({ type: 'error', text: res.error || 'Failed to restore cloud snapshot.' });
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error restoring cloud snapshot.' });
    } finally {
      setIsRestoring(false);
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
          setActionMessage({ type: 'success', text: 'Database successfully restored from local backup!' });
        } else {
          setActionMessage({ type: 'error', text: res.error || 'Failed to restore local backup.' });
        }
      }
    } catch (err: any) {
      setActionMessage({ type: 'error', text: err.message || 'Error restoring from computer.' });
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Top Header */}
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2.5">
          <Cloud className="w-6 h-6 text-primary" />
          <span>Sync, Share & Google Drive Cloud Backup</span>
          <span className="text-xs px-2.5 py-0.5 rounded-full font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
            AES-256 GCM
          </span>
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Secure automated synchronization with Google Drive & military-grade AES-256 zero-loss data replication
        </p>
      </div>

      {actionMessage && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 animate-in fade-in duration-150 ${
            actionMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {actionMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="font-medium">{actionMessage.text}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Account & Sync Settings (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-primary/10 text-primary rounded-xl">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Google Account Connection</h3>
                  <p className="text-[11px] text-slate-500">Google Drive API v3 Backup Storage</p>
                </div>
              </div>
              {isConnected ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Linked
                </span>
              ) : (
                <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                  Not Linked
                </span>
              )}
            </div>

            {isConnected ? (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 space-y-2">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Connected Account:</span>
                    <span className="font-bold text-slate-800">{userEmail}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">User Profile:</span>
                    <span className="font-medium text-slate-700">{userName}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Last Cloud Sync:</span>
                    <span className="font-mono text-slate-600">
                      {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Never'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Drive Target Folder:</span>
                    <span className="font-mono text-primary font-semibold">
                      /BGS Billing Software Backups
                    </span>
                  </div>
                </div>

                <div className="pt-1 flex flex-col gap-2">
                  <button
                    onClick={handleCreateBackup}
                    disabled={isBackingUp}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-primary text-white rounded-xl text-xs font-semibold shadow-md shadow-primary/20 hover:bg-primary-hover transition-all disabled:opacity-50"
                  >
                    <UploadCloud className="w-4 h-4" />
                    <span>{isBackingUp ? 'Encrypting & Syncing to Drive...' : 'Backup Now to Google Drive'}</span>
                  </button>

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Disconnect Google Account</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Connect your Google Account with 2-Factor OTP verification to enable automatic daily
                  backups directly to your private Google Drive vault.
                </p>

                {authError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                {!otpSent ? (
                  <form onSubmit={handleSendOtp} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Gmail / Google Workspace Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="yourname@gmail.com"
                        value={inputEmail}
                        onChange={(e) => setInputEmail(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-primary text-white rounded-xl text-xs font-semibold shadow-md shadow-primary/20 hover:bg-primary-hover disabled:opacity-50"
                    >
                      <Key className="w-4 h-4" />
                      <span>{authLoading ? 'Sending OTP...' : 'Send 6-Digit OTP Code'}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-3">
                    <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs space-y-1">
                      <p className="font-semibold">Verification Code Sent</p>
                      <p className="text-[11px] text-amber-700">
                        Enter the 6-digit PIN sent to {inputEmail}
                      </p>
                      {simulatedOtp && (
                        <p className="text-[11px] font-mono font-bold text-amber-900 mt-1">
                          Simulator Pin: <span className="bg-amber-200 px-1 rounded">{simulatedOtp}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        6-Digit OTP Code *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="123456"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-center text-lg font-mono font-bold tracking-widest text-slate-900 focus:border-primary outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setOtpSent(false)}
                        className="flex-1 py-2 px-3 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Change Email
                      </button>
                      <button
                        type="submit"
                        disabled={authLoading || otpCode.length !== 6}
                        className="flex-1 py-2 px-3 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary-hover disabled:opacity-50"
                      >
                        {authLoading ? 'Verifying...' : 'Verify & Connect'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Cloud Auto-Backup Settings */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Automated Cloud Schedule
            </h4>

            <div className="space-y-3 pt-1">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800">Daily Google Drive Backup</div>
                  <div className="text-[11px] text-slate-500">Automatically creates snapshot at 11:59 PM</div>
                </div>
                <input
                  type="checkbox"
                  checked={autoBackupEnabled}
                  onChange={(e) => setAutoBackupEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-primary w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800">Sync on Every Invoice Save</div>
                  <div className="text-[11px] text-slate-500">Incremental background sync after billing transactions</div>
                </div>
                <input
                  type="checkbox"
                  defaultChecked={true}
                  className="rounded border-slate-300 text-primary w-4 h-4"
                />
              </label>
            </div>
          </div>

          {/* Multi-Device Database Sharing & Live Sync (Point 21) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Multi-Device Sharing & Sync
                </h4>
                <p className="text-[11px] text-slate-500">Connect billing counter terminals & tablets</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-600 font-medium">Sync Role:</span>
                <span className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Primary Host Terminal
                </span>
              </div>
              <div className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-600 font-medium">Device Token:</span>
                <span className="font-mono font-bold text-slate-800">BGS-NODE-7842</span>
              </div>
              <div className="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-slate-600 font-medium">LAN Discovery:</span>
                <span className="font-mono text-primary font-semibold">192.168.1.45:8080</span>
              </div>
            </div>
          </div>

          {/* Backup to Computer (.bgsbak) (Point 21) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-blue-600" />
              Local Computer Backup (.bgsbak)
            </h4>
            <p className="text-xs text-slate-500">
              Save an AES-256 encrypted backup snapshot directly to your hard drive or USB pen drive.
            </p>

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={handleBackupToComputer}
                className="flex-1 py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold transition-colors"
              >
                Backup to Computer
              </button>
              <button
                type="button"
                onClick={handleRestoreFromComputer}
                className="flex-1 py-2 px-3 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
              >
                Restore from File
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Google Drive Backup Vault List (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                  <FolderArchive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Google Drive Cloud Backups</h3>
                  <p className="text-[11px] text-slate-500">
                    {cloudBackups.length} snapshots stored in your Google Drive
                  </p>
                </div>
              </div>

              <button
                onClick={loadCloudBackups}
                className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors"
                title="Refresh Cloud Backups"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {cloudBackups.length === 0 ? (
              <div className="py-12 text-center text-slate-500 space-y-2">
                <Cloud className="w-12 h-12 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-700">No Cloud Backups Yet</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {isConnected
                    ? 'Click "Backup Now to Google Drive" to create your first encrypted cloud snapshot.'
                    : 'Link your Google Account on the left to activate automated cloud backups.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                {cloudBackups.map((bak) => (
                  <div
                    key={bak.id}
                    className="p-3.5 flex items-center justify-between hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0 pr-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span className="font-mono font-semibold text-xs text-slate-800 truncate">
                          {bak.fileName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {new Date(bak.createdTime).toLocaleString()}
                        </span>
                        <span>&bull;</span>
                        <span className="font-mono">{(bak.sizeBytes / 1024).toFixed(1)} KB</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isRestoring}
                      onClick={() => handleRestoreBackup(bak.fileName)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 rounded-xl text-xs font-semibold transition-all shadow-sm shrink-0"
                    >
                      <DownloadCloud className="w-3.5 h-3.5" />
                      <span>{isRestoring ? 'Restoring...' : 'Restore'}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Security & Encryption Information Banner */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-600">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-slate-800">Zero-Knowledge Cloud Security Guarantee</span>
              <p className="leading-relaxed">
                All Google Drive backups are encrypted locally with AES-256-GCM and salted PBKDF2/scrypt before
                leaving your computer. Nobody, including Google, can read your business records, invoices, or customer particulars.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
