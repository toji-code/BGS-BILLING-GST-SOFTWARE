import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Upload,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import { Card } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { InteractiveQrCode } from '../../components/shared/InteractiveQrCode';
import { CentralSecuritySummary, CredentialType, User } from '../../types/user';
import { SyncMode, SyncStatusSnapshot } from '../../types/sync';
import { useUIStore } from '../../store/ui.store';
import { evaluateUserSwitchPermission, normalizeRole, ROLE_METADATA_MAP } from '../../utils/role-permissions';

interface AccountSecurityTabProps {
  currentUser: User | null;
  users: User[];
  isOwner: boolean;
  googleStatus: any;
  googleBusy: boolean;
  syncStatus: SyncStatusSnapshot | null;
  syncBusy: boolean;
  onGoogleConnectOrSwitch: (switchFirst?: boolean) => Promise<void>;
  onGoogleBackupNow: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onChangeSyncMode: (mode: SyncMode) => Promise<void>;
  onRefreshState: () => Promise<void>;
  onSwitchOperator: (user: User) => Promise<void>;
  onOpenAddStaff: () => void;
  onEditStaffUser: (user: User) => void;
  onOpenCredModal: () => void;
  onUpdateCurrentUser: (user: User) => void;
  onUpdateUserPin: (userId: number, pin: string | null, ownerPassword?: string) => Promise<boolean>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const ROLE_DOT_COLOR: Record<string, string> = {
  OWNER: 'bg-red-500',
  MANAGER: 'bg-blue-500',
  ACCOUNTANT: 'bg-emerald-500',
  COUNTER_BILLER: 'bg-amber-400',
};

const CRED_LABEL: Record<string, string> = {
  PIN_4: '4-Digit PIN',
  PIN_6: '6-Digit PIN',
  PASSWORD: 'Password',
  NONE: 'Quick Tap',
};

export const AccountSecurityTab: React.FC<AccountSecurityTabProps> = ({
  currentUser,
  users,
  isOwner,
  googleStatus,
  googleBusy,
  syncStatus,
  syncBusy,
  onGoogleConnectOrSwitch,
  onGoogleBackupNow,
  onGoogleSignOut,
  onChangeSyncMode,
  onRefreshState,
  onSwitchOperator,
  onOpenAddStaff,
  onEditStaffUser,
  onOpenCredModal,
  onUpdateCurrentUser,
  onUpdateUserPin,
  onNotify,
}) => {
  const { setCurrentRoute } = useUIStore();
  const [summary, setSummary] = useState<CentralSecuritySummary | null>(null);

  // TOTP enrollment state
  const [totpQrDataUrl, setTotpQrDataUrl] = useState<string | null>(null);
  const [totpOtpAuthUri, setTotpOtpAuthUri] = useState<string | undefined>(undefined);
  const [totpManualSecret, setTotpManualSecret] = useState<string | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');

  // Email 2FA verification state
  const [email2faInput, setEmail2faInput] = useState(currentUser?.email || '');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [googleAvatarFailed, setGoogleAvatarFailed] = useState(false);

  useEffect(() => {
    setGoogleAvatarFailed(false);
  }, [googleStatus?.user?.picture]);

  // Independent 2FA disable state
  const [disableChannel, setDisableChannel] = useState<'TOTP' | 'EMAIL' | null>(null);
  const [disableVerifyCode, setDisableVerifyCode] = useState('');

  // Dedicated Recovery Email + Master Recovery Key + Credential Reset via OTP
  const [recoveryEmailInput, setRecoveryEmailInput] = useState('');
  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);

  const [showOtpResetForm, setShowOtpResetForm] = useState(false);
  const [resetTargetEmail, setResetTargetEmail] = useState('');
  const [resetOtpSentMsg, setResetOtpSentMsg] = useState<string | null>(null);
  const [resetOtpOrKey, setResetOtpOrKey] = useState('');
  const [resetCredType, setResetCredType] = useState<'PASSWORD' | 'PIN_4' | 'PIN_6'>('PASSWORD');
  const [resetNewSecret, setResetNewSecret] = useState('');

  // Custom SMTP collapsible fallback
  const [showSmtpPanel, setShowSmtpPanel] = useState(false);
  const [smtpForm, setSmtpForm] = useState({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    user: '',
    pass: '',
    fromName: 'BGS Billing Security',
  });

  // Quick Lock PIN
  const [masterPinOwnerPwd, setMasterPinOwnerPwd] = useState('');
  const [masterPinInput, setMasterPinInput] = useState('');
  const [secBusy, setSecBusy] = useState(false);
  const [secMessage, setSecMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadCentralSummary = useCallback(async () => {
    try {
      const [sRes, smtpRes] = await Promise.all([
        window.api?.getCentralSecuritySummary?.(currentUser?.user_id),
        window.api?.getSmtpConfig?.(),
      ]);
      if (sRes?.success && sRes.summary) {
        setSummary(sRes.summary);
        setRecoveryEmailInput(sRes.summary.recoveryEmail || currentUser?.email || '');
        if (!resetTargetEmail && sRes.summary.recoveryEmail) {
          setResetTargetEmail(sRes.summary.recoveryEmail);
        }
      }
      if (smtpRes?.configured) {
        setSmtpForm((prev) => ({
          ...prev,
          host: smtpRes.host || prev.host,
          port: smtpRes.port || prev.port,
          secure: Boolean(smtpRes.secure),
          user: smtpRes.user || '',
          fromName: smtpRes.fromName || prev.fromName,
        }));
      }
    } catch (err) {
      console.error('[AccountSecurityTab] load summary error:', err);
    }
  }, [currentUser?.user_id, currentUser?.email, resetTargetEmail]);

  useEffect(() => {
    void loadCentralSummary();
  }, [loadCentralSummary]);

  useEffect(() => {
    if (currentUser?.email && !email2faInput) {
      setEmail2faInput(currentUser.email);
    }
  }, [currentUser?.email, email2faInput]);

  const handleToggleGoogleService = async (
    key: 'googleGmailEnabled' | 'googleDriveEnabled' | 'googleOtpEnabled',
    nextVal: boolean
  ) => {
    setSecBusy(true);
    try {
      const res = await window.api?.saveGoogleServiceToggles?.({ [key]: nextVal });
      if (res?.success && res.summary) {
        setSummary(res.summary);
        onNotify('Google Workspace capability setting saved!');
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smtpForm.host.trim() || !smtpForm.user.trim()) {
      onNotify('Enter SMTP host and email username.', true);
      return;
    }
    setSecBusy(true);
    try {
      const res = await window.api?.setSmtpConfig?.({
        host: smtpForm.host.trim(),
        port: Number(smtpForm.port) || 465,
        secure: smtpForm.secure,
        user: smtpForm.user.trim(),
        pass: smtpForm.pass,
        fromName: smtpForm.fromName.trim() || 'BGS Billing Security',
      });
      if (res?.success) {
        onNotify('Custom SMTP email relay saved cleanly!');
        setShowSmtpPanel(false);
        await loadCentralSummary();
        await onRefreshState();
      } else {
        onNotify(res?.error || 'Could not save SMTP config', true);
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleStartTotp = async () => {
    if (!currentUser) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.startTotpSetup(currentUser.user_id);
      if (res.success && res.qrDataUrl) {
        setTotpQrDataUrl(res.qrDataUrl);
        setTotpOtpAuthUri(res.otpAuthUri);
        setTotpManualSecret(res.manualSecret || null);
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Could not start TOTP setup.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err.message });
    } finally {
      setSecBusy(false);
    }
  };

  const handleConfirmTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.verifyAndEnableTotp(currentUser.user_id, totpVerifyCode);
      if (res.success && res.user) {
        onUpdateCurrentUser(res.user);
        setTotpQrDataUrl(null);
        setTotpOtpAuthUri(undefined);
        setTotpManualSecret(null);
        setTotpVerifyCode('');
        setSecMessage({
          type: 'success',
          text:
            res.user.two_factor_method === 'BOTH'
              ? 'Authenticator TOTP enabled alongside Email 2FA (BOTH channels active)!'
              : 'Authenticator App (TOTP) 2FA is now ACTIVE!',
        });
        await loadCentralSummary();
        await onRefreshState();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Invalid 6-digit TOTP code.' });
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleSendEmailVerifyOtp = async () => {
    if (!currentUser || !email2faInput.trim()) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.sendEmailVerifyOtp(currentUser.user_id, email2faInput.trim());
      if (res.success) {
        setEmailOtpSent(true);
        setSecMessage({
          type: 'success',
          text: `Sent a 6-digit OTP to ${email2faInput.trim()} (valid for 10 minutes).`,
        });
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Failed to send verification OTP.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err.message });
    } finally {
      setSecBusy(false);
    }
  };

  const handleConfirmEmail2FA = async (enableAs2FA: boolean) => {
    if (!currentUser) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.confirmEmailVerifyOtp(
        currentUser.user_id,
        email2faInput.trim(),
        emailOtpCode.replace(/\s+/g, '').trim(),
        enableAs2FA
      );
      if (res.success && res.user) {
        onUpdateCurrentUser(res.user);
        setEmailOtpSent(false);
        setEmailOtpCode('');
        setSecMessage({
          type: 'success',
          text: enableAs2FA
            ? res.user.two_factor_method === 'BOTH'
              ? 'Email OTP 2FA enabled alongside Authenticator TOTP (BOTH channels active)!'
              : 'Email OTP 2FA verified and enabled!'
            : 'Email address verified cleanly!',
        });
        await loadCentralSummary();
        await onRefreshState();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Invalid or expired OTP code.' });
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleDisableChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !disableChannel || !disableVerifyCode.trim()) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.disableTwoFactor(
        currentUser.user_id,
        disableVerifyCode.trim(),
        disableChannel
      );
      if (res.success && res.user) {
        onUpdateCurrentUser(res.user);
        setDisableChannel(null);
        setDisableVerifyCode('');
        setSecMessage({
          type: 'success',
          text: `${disableChannel === 'TOTP' ? 'Authenticator App TOTP' : 'Email OTP'} 2FA disabled without disturbing your other security settings.`,
        });
        await loadCentralSummary();
        await onRefreshState();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Verification failed.' });
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleSaveRecoveryEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.saveSecurityRecoveryEmail(recoveryEmailInput);
      if (res.success && res.summary) {
        setSummary(res.summary);
        setResetTargetEmail(res.summary.recoveryEmail || '');
        setSecMessage({ type: 'success', text: 'Dedicated Security Recovery Email saved cleanly!' });
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Could not save recovery email.' });
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleGenerateRecoveryKey = async () => {
    setSecBusy(true);
    try {
      const res = await window.api.generateMasterRecoveryKey();
      if (res.success && res.recoveryKey) {
        setGeneratedRecoveryKey(res.recoveryKey);
        await loadCentralSummary();
        onNotify('New Master Offline Recovery Key generated! Store it safely.');
      } else {
        onNotify(res.error || 'Could not generate recovery key.', true);
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleSendResetOtpInApp = async () => {
    if (!resetTargetEmail.trim()) {
      setSecMessage({ type: 'error', text: 'Enter your Registered Email or Recovery Email first.' });
      return;
    }
    setSecBusy(true);
    setSecMessage(null);
    try {
      const target = resetTargetEmail.trim();
      const res = await window.api.sendPasswordResetOtp(target);
      if (res.success) {
        const dest = res.maskedEmail || target;
        const via = res.provider ? ` via ${res.provider === 'gmail' ? 'Gmail' : 'SMTP'}` : '';
        setResetOtpSentMsg(
          `✓ 6-digit OTP sent to ${dest}${via} (expires in 10 minutes).`
        );
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Failed to send recovery OTP.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err?.message || 'Failed to send recovery OTP.' });
    } finally {
      setSecBusy(false);
    }
  };

  const handleConfirmResetInApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.resetPasswordWithOtp({
        email: resetTargetEmail.trim(),
        otp: resetOtpOrKey.replace(/\s+/g, '').trim(),
        newPassword: resetNewSecret,
        credentialType: resetCredType as CredentialType,
      });
      if (res.success) {
        setSecMessage({
          type: 'success',
          text: `Owner login ${CRED_LABEL[resetCredType]} updated successfully!`,
        });
        setResetOtpOrKey('');
        setResetNewSecret('');
        setResetOtpSentMsg(null);
        setShowOtpResetForm(false);
        await onRefreshState();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Reset verification failed.' });
      }
    } finally {
      setSecBusy(false);
    }
  };

  const handleSaveMasterPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!masterPinOwnerPwd.trim()) {
      setSecMessage({ type: 'error', text: 'Enter Master Owner Password first before setting/changing Quick Lock PIN.' });
      return;
    }
    const clean = masterPinInput.replace(/\D/g, '').slice(0, 6);
    if (clean.length < 4) {
      setSecMessage({ type: 'error', text: 'Quick Lock PIN must be 4 to 6 digits.' });
      return;
    }
    const ok = await onUpdateUserPin(currentUser.user_id, clean, masterPinOwnerPwd);
    if (ok) {
      setMasterPinInput('');
      setMasterPinOwnerPwd('');
      setSecMessage({ type: 'success', text: 'Quick Lock PIN updated cleanly in SQLite!' });
      await onRefreshState();
    } else {
      setSecMessage({ type: 'error', text: 'Incorrect Master Owner Password or invalid Quick Lock PIN.' });
    }
  };

  const totpActive = Boolean(currentUser?.totp_enabled ?? summary?.totpEnabled);
  const email2faActive = Boolean(currentUser?.email_2fa_enabled ?? summary?.email2faEnabled);
  const bothActive = totpActive && email2faActive;

  return (
    <div className="space-y-6">
      {secMessage && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            secMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {secMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          )}
          <span>{secMessage.text}</span>
        </div>
      )}

      {/* TOP 2-COLUMN GRID: CENTRAL GOOGLE WORKSPACE + NON-COLLIDING 2FA ENGINE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. UNIFIED GOOGLE WORKSPACE & SMTP EMAIL TRANSPORT */}
        <Card className="p-5 bg-card border-border shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center shrink-0">
                <Cloud className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Central Google Account &amp; Cloud Services
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Independent workspace OAuth for Gmail, Drive Backup &amp; OTP Delivery
                </p>
              </div>
            </div>
            <span
              className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                googleStatus?.isConnected
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {googleStatus?.isConnected ? 'Google Connected' : 'Not Connected'}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-secondary/30 border border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {googleStatus?.user?.picture && !googleAvatarFailed ? (
                <img
                  src={googleStatus.user.picture}
                  alt={googleStatus?.user?.name || 'Google Profile'}
                  referrerPolicy="no-referrer"
                  onError={() => setGoogleAvatarFailed(true)}
                  className="w-9 h-9 rounded-full border border-border object-cover shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  {googleStatus?.user?.email
                    ? String(googleStatus.user.email)[0].toUpperCase()
                    : 'G'}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate">
                  {googleStatus?.user?.name ||
                    (googleStatus?.isConnected ? 'Google Account Active' : 'No Google Workspace Signed In')}
                </div>
                <div className="text-[11px] text-muted-foreground truncate">
                  {googleStatus?.user?.email || 'Connect once to power Gmail, Drive & Online Store Sync'}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={googleBusy}
                onClick={() => void onGoogleConnectOrSwitch(Boolean(googleStatus?.isConnected))}
                className="text-xs h-8"
              >
                {googleBusy
                  ? 'Wait...'
                  : googleStatus?.isConnected
                    ? 'Switch Google'
                    : 'Connect Google'}
              </Button>
              {googleStatus?.isConnected && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    disabled={googleBusy}
                    onClick={() => void onGoogleBackupNow()}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8 gap-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>Drive Backup</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={googleBusy}
                    onClick={() => void onGoogleSignOut()}
                    className="text-xs h-8 text-rose-600 border-rose-500/30"
                  >
                    Sign Out
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Independent Google Service Toggles */}
          <div className="space-y-2 text-xs">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Workspace Capability Toggles (Non-Colliding with Login 2FA)
            </div>
            {(
              [
                [
                  'googleGmailEnabled',
                  'Gmail Dispatch',
                  'Send invoice PDFs, payment reminders & customer statements via Gmail API',
                  summary?.googleGmailEnabled ?? true,
                ],
                [
                  'googleDriveEnabled',
                  'Google Drive Cloud Backup & Online Store Catalog',
                  'Encrypted SQLite snapshots + instant static store catalog JSON hosting',
                  summary?.googleDriveEnabled ?? true,
                ],
                [
                  'googleOtpEnabled',
                  'Email OTP Delivery via Gmail API',
                  'Use Gmail API to deliver 10-min Login 2FA & Password Reset OTPs (falls back to SMTP if OFF)',
                  summary?.googleOtpEnabled ?? true,
                ],
              ] as const
            ).map(([key, title, desc, checked]) => (
              <label
                key={key}
                className="flex items-start justify-between gap-3 p-2.5 rounded-xl border border-border bg-secondary/15 cursor-pointer hover:bg-secondary/30"
              >
                <div>
                  <div className="font-semibold text-foreground">{title}</div>
                  <div className="text-[10px] text-muted-foreground">{desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={secBusy}
                  onChange={(e) => void handleToggleGoogleService(key, e.target.checked)}
                  className="mt-0.5 rounded accent-blue-600 w-4 h-4 shrink-0"
                />
              </label>
            ))}
          </div>

          {/* Optional Custom SMTP Collapsible */}
          <div className="pt-2 border-t border-border/60">
            <button
              type="button"
              onClick={() => setShowSmtpPanel((p) => !p)}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>
                {showSmtpPanel ? 'Hide Custom SMTP Fallback' : 'Configure Custom SMTP Fallback'} (
                {summary?.smtpConfigured ? `Configured: ${summary.smtpUser}` : 'Optional'})
              </span>
            </button>

            {showSmtpPanel && (
              <form
                onSubmit={handleSaveSmtp}
                className="mt-3 p-3 rounded-xl bg-secondary/30 border border-border grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs"
              >
                <input
                  type="text"
                  placeholder="SMTP Host (smtp.gmail.com)"
                  value={smtpForm.host}
                  onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                  className="bg-background border border-border rounded-lg p-2"
                />
                <input
                  type="number"
                  placeholder="Port (465 or 587)"
                  value={smtpForm.port}
                  onChange={(e) => setSmtpForm({ ...smtpForm, port: Number(e.target.value) })}
                  className="bg-background border border-border rounded-lg p-2"
                />
                <input
                  type="email"
                  placeholder="SMTP Username / Email"
                  value={smtpForm.user}
                  onChange={(e) => setSmtpForm({ ...smtpForm, user: e.target.value })}
                  className="bg-background border border-border rounded-lg p-2"
                />
                <input
                  type="password"
                  placeholder="App Password"
                  value={smtpForm.pass}
                  onChange={(e) => setSmtpForm({ ...smtpForm, pass: e.target.value })}
                  className="bg-background border border-border rounded-lg p-2"
                />
                <div className="sm:col-span-2 flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px]">
                    <input
                      type="checkbox"
                      checked={smtpForm.secure}
                      onChange={(e) => setSmtpForm({ ...smtpForm, secure: e.target.checked })}
                      className="rounded accent-blue-600"
                    />
                    <span>Use TLS / SSL (Port 465)</span>
                  </label>
                  <Button type="submit" size="sm" disabled={secBusy} className="text-xs h-8">
                    Save SMTP Relay
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Card>

        {/* 2. NON-COLLIDING 2FA SECURITY ENGINE (TOTP + EMAIL OTP SIMULTANEOUS) */}
        <Card className="p-5 bg-card border-border shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Two-Factor Authentication (TOTP + Email OTP)
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Both channels work together — enabling one never overwrites the other
                </p>
              </div>
            </div>
            {bothActive ? (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold">
                BOTH CHANNELS ACTIVE
              </span>
            ) : totpActive || email2faActive ? (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                2FA ACTIVE ({totpActive ? 'TOTP' : 'EMAIL'})
              </span>
            ) : (
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                OPTIONAL / OFF
              </span>
            )}
          </div>

          {/* Method A: Authenticator TOTP */}
          <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Smartphone className="w-4 h-4 text-primary" />
                <span>Method A — Authenticator App (RFC-6238 TOTP)</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                    totpActive
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {totpActive ? 'ACTIVE' : 'OFF'}
                </span>
                {!totpQrDataUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={secBusy}
                    onClick={handleStartTotp}
                    className="h-7 text-[11px]"
                  >
                    {totpActive ? 'Rotate TOTP QR' : 'Setup Authenticator'}
                  </Button>
                )}
                {totpActive && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setDisableChannel('TOTP')}
                    className="h-7 text-[11px] text-rose-600 border-rose-500/30"
                  >
                    Disable TOTP
                  </Button>
                )}
              </div>
            </div>

            {totpQrDataUrl && (
              <div className="p-3.5 bg-background border border-border rounded-xl flex flex-col sm:flex-row items-center gap-4">
                <InteractiveQrCode
                  value={totpOtpAuthUri}
                  src={totpQrDataUrl}
                  title="Authenticator App TOTP Setup QR"
                  subtitle="Scan with Google Authenticator, Microsoft Authenticator, or Authy (click to enlarge)"
                  captionText={totpManualSecret ? `Manual Key: ${totpManualSecret}` : undefined}
                  fileName="bgs-totp-authenticator-qr.png"
                  size={128}
                />
                <form onSubmit={handleConfirmTotp} className="flex-1 space-y-2 w-full">
                  <div className="text-[11px] font-semibold text-foreground">
                    1. Scan QR (click to enlarge) or copy manual key:
                  </div>
                  {totpManualSecret && (
                    <div className="font-mono text-[10px] bg-secondary/50 px-2.5 py-1.5 rounded border border-border break-all select-all">
                      {totpManualSecret}
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={6}
                      placeholder="6-digit code"
                      value={totpVerifyCode}
                      onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ''))}
                      className="w-32 bg-secondary/40 border border-border rounded-lg p-1.5 font-mono text-center tracking-widest text-sm"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={secBusy || totpVerifyCode.length !== 6}
                      className="bg-emerald-600 text-white text-xs"
                    >
                      Verify &amp; Enable
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setTotpQrDataUrl(null);
                        setTotpManualSecret(null);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* Method B: Email OTP 2FA */}
          <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Mail className="w-4 h-4 text-primary" />
                <span>Method B — Email OTP Verification (10-Min Window)</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] px-2 py-0.5 rounded font-bold ${
                    email2faActive
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {email2faActive ? 'ACTIVE' : 'OFF'}
                </span>
                {email2faActive && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setDisableChannel('EMAIL')}
                    className="h-7 text-[11px] text-rose-600 border-rose-500/30"
                  >
                    Disable Email 2FA
                  </Button>
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="email"
                placeholder="owner@gmail.com"
                value={email2faInput}
                onChange={(e) => setEmail2faInput(e.target.value)}
                className="flex-1 bg-background border border-border rounded-lg p-2 text-foreground focus:outline-none"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={secBusy || !email2faInput.trim()}
                onClick={handleSendEmailVerifyOtp}
                className="text-xs shrink-0"
              >
                Send 6-Digit OTP
              </Button>
            </div>

            {emailOtpSent && (
              <div className="p-2.5 bg-background border border-border rounded-lg flex flex-wrap gap-2 items-center">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  value={emailOtpCode}
                  onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, ''))}
                  className="w-32 bg-secondary/40 border border-border rounded p-1.5 font-mono text-center tracking-widest text-sm"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={secBusy || emailOtpCode.length !== 6}
                  onClick={() => void handleConfirmEmail2FA(true)}
                  className="bg-emerald-600 text-white text-xs"
                >
                  Verify &amp; Enable Email 2FA
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={secBusy || emailOtpCode.length !== 6}
                  onClick={() => void handleConfirmEmail2FA(false)}
                  className="text-xs"
                >
                  Verify Email Only
                </Button>
              </div>
            )}
          </div>

          {/* Selective Disable Confirmation Box */}
          {disableChannel && (
            <form
              onSubmit={handleDisableChannel}
              className="p-3 rounded-xl bg-rose-500/5 border border-rose-500/30 flex flex-wrap items-center gap-2 text-xs"
            >
              <span className="font-semibold text-rose-700 dark:text-rose-300">
                Confirm Disable {disableChannel}:
              </span>
              <input
                type="password"
                placeholder="Current Password / PIN / TOTP"
                value={disableVerifyCode}
                onChange={(e) => setDisableVerifyCode(e.target.value)}
                className="flex-1 min-w-[160px] bg-background border border-border rounded-lg p-1.5 text-xs"
              />
              <Button type="submit" size="sm" variant="danger" disabled={secBusy || !disableVerifyCode.trim()}>
                Confirm
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setDisableChannel(null)}>
                Cancel
              </Button>
            </form>
          )}
        </Card>
      </div>

      {/* MIDDLE ROW: RECOVERY EMAIL + PASSWORD/PIN OTP RESET + MULTI-PC SYNC + QUICK LOCK PIN */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 3. DEDICATED RECOVERY EMAIL, MASTER RECOVERY KEY & OTP RESET DESK */}
        <Card className="p-5 bg-card border-border shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Account Recovery Email &amp; Password / PIN Reset
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Supports 10-minute OTP via Gmail/SMTP plus offline Master Recovery Key fallback
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant={showOtpResetForm ? 'secondary' : 'outline'}
              onClick={() => setShowOtpResetForm((p) => !p)}
              className="text-xs h-8 font-semibold"
            >
              Reset Login via OTP
            </Button>
          </div>

          <form onSubmit={handleSaveRecoveryEmail} className="space-y-1.5 text-xs">
            <label className="block font-semibold text-foreground">
              Dedicated Security Recovery Email
            </label>
            <div className="flex gap-2">
              <input
                type="email"
                placeholder="recovery-owner@gmail.com"
                value={recoveryEmailInput}
                onChange={(e) => setRecoveryEmailInput(e.target.value)}
                className="flex-1 bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
              />
              <Button type="submit" size="sm" disabled={secBusy} className="text-xs shrink-0">
                Save Email
              </Button>
            </div>
          </form>

          {/* Offline Master Recovery Key */}
          <div className="p-3.5 rounded-xl bg-secondary/25 border border-border space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-foreground">Offline Master Recovery Key</div>
                <div className="text-[10px] text-muted-foreground">
                  {summary?.hasMasterRecoveryKey
                    ? `Active & hashed with scrypt${summary.lastRecoveryKeyCreatedAt ? ` (${summary.lastRecoveryKeyCreatedAt.slice(0, 10)})` : ''}`
                    : 'Not generated yet — generate once as offline failsafe when email is unreachable'}
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={secBusy}
                onClick={handleGenerateRecoveryKey}
                className="text-xs h-8 shrink-0"
              >
                {summary?.hasMasterRecoveryKey ? 'Regenerate Key' : 'Generate Key'}
              </Button>
            </div>

            {generatedRecoveryKey && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-sm text-amber-800 dark:text-amber-300 select-all">
                  {generatedRecoveryKey}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard?.writeText(generatedRecoveryKey);
                    setCopiedKey(true);
                    setTimeout(() => setCopiedKey(false), 1800);
                  }}
                  className="h-7 text-[11px] gap-1"
                >
                  {copiedKey ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                </Button>
              </div>
            )}
          </div>

          {showOtpResetForm && (
            <form
              onSubmit={handleConfirmResetInApp}
              className="p-3.5 rounded-xl bg-background border border-primary/30 space-y-3 text-xs"
            >
              <div className="font-bold text-foreground">
                Reset Owner Password or Quick PIN (OTP / Recovery Key)
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="Registered or Recovery Email"
                  value={resetTargetEmail}
                  onChange={(e) => setResetTargetEmail(e.target.value)}
                  className="flex-1 bg-secondary/40 border border-border rounded-lg p-2"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={secBusy}
                  onClick={handleSendResetOtpInApp}
                  className="shrink-0 text-xs"
                >
                  Send 10-Min OTP
                </Button>
              </div>
              {resetOtpSentMsg && (
                <div className="text-[11px] font-medium text-emerald-600">{resetOtpSentMsg}</div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="6-Digit OTP or BGS-XXXX..."
                  value={resetOtpOrKey}
                  onChange={(e) => setResetOtpOrKey(e.target.value)}
                  className="bg-secondary/40 border border-border rounded-lg p-2 font-mono"
                />
                <select
                  value={resetCredType}
                  onChange={(e) => {
                    setResetCredType(e.target.value as 'PASSWORD' | 'PIN_4' | 'PIN_6');
                    setResetNewSecret('');
                  }}
                  className="bg-secondary/40 border border-border rounded-lg p-2 font-semibold"
                >
                  <option value="PASSWORD">New Custom Password</option>
                  <option value="PIN_4">New 4-Digit PIN</option>
                  <option value="PIN_6">New 6-Digit PIN</option>
                </select>
              </div>

              <div className="flex gap-2">
                <input
                  type={resetCredType === 'PASSWORD' ? 'password' : 'text'}
                  required
                  maxLength={resetCredType === 'PIN_4' ? 4 : resetCredType === 'PIN_6' ? 6 : undefined}
                  placeholder={
                    resetCredType === 'PIN_4'
                      ? 'Enter 4-digit PIN'
                      : resetCredType === 'PIN_6'
                        ? 'Enter 6-digit PIN'
                        : 'Enter new password (min 4 chars)'
                  }
                  value={resetNewSecret}
                  onChange={(e) =>
                    setResetNewSecret(
                      resetCredType === 'PASSWORD' ? e.target.value : e.target.value.replace(/\D/g, '')
                    )
                  }
                  className="flex-1 bg-secondary/40 border border-border rounded-lg p-2"
                />
                <Button type="submit" size="sm" disabled={secBusy} className="bg-primary text-white">
                  Verify &amp; Update
                </Button>
              </div>
            </form>
          )}
        </Card>

        {/* 4. MULTI-PC SYNC MODE & QUICK LOCK PIN */}
        <Card className="p-5 bg-card border-border shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center shrink-0">
                <Wifi className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Multi-PC Live Sync &amp; Quick Lock
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Pending Sync Queue: {(syncStatus?.pendingLanCount || 0) + (syncStatus?.pendingDriveCount || 0)} ops • Mode:{' '}
                  {syncStatus?.config?.syncMode || 'OFFLINE'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCurrentRoute('sync-multi-pc')}
                className="h-7 text-[11px]"
              >
                Sync Center →
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={syncBusy}
                onClick={async () => {
                  const res = await window.api?.syncNow?.();
                  if (res?.success) onNotify('Live Multi-PC Sync triggered cleanly!');
                  await onRefreshState();
                }}
                className="h-7 text-[11px] gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${syncBusy ? 'animate-spin' : ''}`} />
                <span>Sync Now</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {(
              [
                ['OFFLINE', 'Standalone Offline', Lock],
                ['LAN_ONLY', 'LAN Sync', Server],
                ['DRIVE_DELTA', 'Drive Delta', Cloud],
                ['HYBRID', 'Hybrid Mesh', Wifi],
              ] as const
            ).map(([mode, label, Icon]) => {
              const active = (syncStatus?.config?.syncMode || 'OFFLINE') === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={syncBusy}
                  onClick={() => void onChangeSyncMode(mode)}
                  className={`p-2.5 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-primary text-primary-foreground border-primary shadow-xs font-bold'
                      : 'bg-secondary/30 text-foreground border-border hover:bg-secondary/50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 mb-1" />
                  <div className="text-[11px] leading-tight">{label}</div>
                </button>
              );
            })}
          </div>

          {/* Quick Lock PIN & Password Modal Trigger */}
          <div className="pt-3 border-t border-border/60 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                Quick Lock PIN ({currentUser?.username})
              </span>
              <button
                type="button"
                onClick={onOpenCredModal}
                className="text-primary font-semibold hover:underline"
              >
                Change Password / Credential Format →
              </button>
            </div>
            <form onSubmit={handleSaveMasterPin} className="space-y-2">
              <input
                type="password"
                placeholder="Master Owner Password (required first)"
                value={masterPinOwnerPwd}
                onChange={(e) => setMasterPinOwnerPwd(e.target.value)}
                className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-xs font-mono focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="password"
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="New 4-6 digit Quick Lock PIN"
                  value={masterPinInput}
                  onChange={(e) => setMasterPinInput(e.target.value.replace(/\D/g, ''))}
                  className="flex-1 bg-secondary/40 border border-border rounded-lg p-2 text-xs font-mono tracking-widest focus:outline-none"
                />
                <Button type="submit" size="sm" variant="outline" className="text-xs shrink-0">
                  Verify Owner &amp; Save PIN
                </Button>
              </div>
            </form>
          </div>
        </Card>
      </div>

      {/* BOTTOM CARD: UNIFORM CLEAN STAFF USERS & RBAC DIRECTORY */}
      <Card className="p-5 bg-card border-border shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-500/10 text-foreground flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Authorized Staff &amp; Role Access ({users.length})
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Uniform directory for 1-click counter operator switching and credential edits
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setCurrentRoute('sync-manage-users')}
              className="text-xs h-8 font-semibold"
            >
              Manage All Users →
            </Button>
            {isOwner && (
              <Button
                type="button"
                size="sm"
                onClick={onOpenAddStaff}
                className="text-xs h-8 gap-1 bg-primary hover:bg-primary/90 text-white font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Staff</span>
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {users.map((u) => {
            const isCurrent = u.user_id === currentUser?.user_id;
            const normRole = normalizeRole(u.role);
            const meta = ROLE_METADATA_MAP[normRole];
            const dotColor = ROLE_DOT_COLOR[normRole] || 'bg-slate-400';
            const credLabel = CRED_LABEL[u.credential_type || 'PASSWORD'] || 'Password';

            return (
              <div
                key={u.user_id}
                className="p-3.5 rounded-xl bg-card border border-border hover:border-primary/40 transition-colors flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                      <span className="text-xs font-bold text-foreground truncate">
                        {u.username}
                      </span>
                      {isCurrent && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-bold">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-1 truncate">
                      {u.email || u.counter_terminal_name || 'Local Terminal User'}
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-foreground font-semibold shrink-0">
                    {meta?.label || normRole}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <span className="px-1.5 py-0.5 rounded bg-secondary/60 text-foreground font-medium">
                      {credLabel}
                    </span>
                    {u.two_factor_enabled && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold">
                        2FA
                      </span>
                    )}
                    {!u.is_active && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 font-semibold">
                        Inactive
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isOwner && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onEditStaffUser(u)}
                        className="h-7 text-[11px] px-2"
                      >
                        Edit Credentials
                      </Button>
                    )}
                    {!isCurrent && u.is_active === 1 && (() => {
                      const actorRole = normalizeRole(currentUser?.role);
                      const targetHasSecret = Boolean(u.require_password || u.has_pin || u.has_password);
                      const perm = evaluateUserSwitchPermission(actorRole, u.role, targetHasSecret);
                      return (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!perm.allowed}
                          title={!perm.allowed ? perm.reason : perm.needsTargetSecret ? 'Password/PIN required' : 'Direct 1-Click Switch'}
                          onClick={() => void onSwitchOperator(u)}
                          className={`h-7 text-[11px] px-2 gap-1 ${
                            !perm.allowed ? 'opacity-50 cursor-not-allowed' : 'text-primary border-primary/30'
                          }`}
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>{!perm.allowed ? 'Restricted' : perm.needsTargetSecret ? 'Switch 🔒' : 'Switch'}</span>
                        </Button>
                      );
                    })()}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
};
