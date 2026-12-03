import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  CreditCard,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  PenTool,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';
import { usePrintStore } from '../../store/print.store';
import { useBankingStore } from '../../store/banking.store';
import { CloudCredentialsModal } from '../sync-backup/CloudCredentialsModal';
import { AddEditStaffUserModal } from '../sync-backup/AddEditStaffUserModal';
import { CompanyAnalyticsEngine } from './CompanyAnalyticsEngine';
import { CompanySocialHub } from './CompanySocialHub';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { CompanyProfile } from '../../types/company';
import { User } from '../../types/user';
import { SyncMode, SyncStatusSnapshot } from '../../types/sync';
import { generateQrDataUrl, generateUpiUrl } from '../../utils/upi-qr';
import { normalizeRole, ROLE_METADATA_MAP } from '../../utils/role-permissions';

type CompanyTab = 'profile' | 'health' | 'security' | 'social';

const BUSINESS_TYPES: Record<number, string> = {
  1: 'Retail',
  2: 'Wholesale',
  3: 'Service',
  4: 'Manufacturing',
};

const INDIAN_STATES = [
  '29-Karnataka',
  '27-Maharashtra',
  '33-Tamil Nadu',
  '07-Delhi',
  '24-Gujarat',
  '36-Telangana',
  '37-Andhra Pradesh',
  '32-Kerala',
  '19-West Bengal',
  '08-Rajasthan',
  '09-Uttar Pradesh',
  '06-Haryana',
  '03-Punjab',
  '21-Odisha',
  '10-Bihar',
  '23-Madhya Pradesh',
  '18-Assam',
];

const SYNC_MODE_OPTIONS: Array<{ id: SyncMode; label: string; desc: string }> = [
  { id: 'OFFLINE', label: 'Standalone', desc: 'Local SQLite only' },
  { id: 'LAN_ONLY', label: 'LAN Sync', desc: 'Wi-Fi / Ethernet Peer Sync' },
  { id: 'DRIVE_DELTA', label: 'Drive Delta', desc: 'Cloud Event Relay' },
  { id: 'HYBRID', label: 'Hybrid Mesh', desc: 'LAN + Cloud Combined' },
];

export const MyCompanyView: React.FC = () => {
  const { setCurrentRoute } = useUIStore();
  const {
    companies,
    activeCompany,
    fetchCompanies,
    switchCompany,
    setCreateModalOpen,
  } = useCompanyStore();
  const {
    currentUser,
    logout,
    setCurrentUser,
    loadUsers: reloadAuthUsers,
    switchUser,
    setUserPin,
    lockScreen,
  } = useAuthStore();
  const { config: printConfig, loadConfig: loadPrintConfig, setBusinessUpi } = usePrintStore();
  const { accounts: bankAccounts, loadAccounts: loadBankAccounts } = useBankingStore();

  const isOwner = normalizeRole(currentUser?.role) === 'OWNER';

  const [activeTab, setActiveTab] = useState<CompanyTab>('profile');
  const [isEditMode, setIsEditMode] = useState(false);

  const [formData, setFormData] = useState<CompanyProfile>({
    firm_name: '',
    firm_gstin_number: '',
    firm_state: '29-Karnataka',
    firm_phone: '',
    firm_email: '',
    firm_address: '',
    firm_pincode: '',
    firm_invoice_prefix: 'INV',
    firm_invoice_number: 1,
    firm_tax_invoice_prefix: 'TAX',
    firm_bank_name: '',
    firm_bank_account_number: '',
    firm_bank_ifsc_code: '',
    firm_upi_bank_account_number: '',
    firm_business_type: 1,
    firm_business_category: 'Retail & Wholesale',
    extended: {
      legal_name: '',
      pan_number: '',
      secondary_phone: '',
      website: '',
      city: '',
      logo_data_url: '',
      signature_data_url: '',
    },
  });

  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
  const [upiQrDataUrl, setUpiQrDataUrl] = useState<string>('');
  const [showFullAccountNo, setShowFullAccountNo] = useState(false);
  const [copiedGstin, setCopiedGstin] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError?: boolean } | null>(null);

  // Tab 3: Google, Sync, RBAC, 2FA, PIN
  const [googleStatus, setGoogleStatus] = useState<any>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatusSnapshot | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  const [users, setUsers] = useState<User[]>([]);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaffUser, setEditingStaffUser] = useState<User | null>(null);
  const [switchPinPromptUser, setSwitchPinPromptUser] = useState<User | null>(null);
  const [switchSecretInput, setSwitchSecretInput] = useState('');
  const [switchBusy, setSwitchBusy] = useState(false);

  const [totpQrDataUrl, setTotpQrDataUrl] = useState<string | null>(null);
  const [totpManualSecret, setTotpManualSecret] = useState<string | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState(currentUser?.email || '');
  const [otpSent, setOtpSent] = useState(false);
  const [enteredOtp, setEnteredOtp] = useState('');
  const [disableSecretInput, setDisableSecretInput] = useState('');
  const [masterPinInput, setMasterPinInput] = useState('');
  const [secMessage, setSecMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [secBusy, setSecBusy] = useState(false);
  const [isCredModalOpen, setIsCredModalOpen] = useState(false);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 3800);
  }, []);

  const loadCompanyProfile = useCallback(async () => {
    if (!window.api) return;
    try {
      const res = await window.api.getCompanyProfile();
      if (res.success && res.profile) {
        const p = res.profile;
        const ext = p.extended || {};
        const compKey = activeCompany?.id || 'default';
        const lsLogo = ext.logo_data_url || localStorage.getItem(`company_logo_${compKey}`) || '';
        const lsSig = ext.signature_data_url || localStorage.getItem(`company_sig_${compKey}`) || '';
        const derivedPan =
          ext.pan_number ||
          (p.firm_gstin_number && p.firm_gstin_number.length >= 12
            ? p.firm_gstin_number.slice(2, 12)
            : '');

        setFormData({
          firm_id: p.firm_id,
          firm_name: p.firm_name || activeCompany?.name || '',
          firm_gstin_number: p.firm_gstin_number || activeCompany?.gstin || '',
          firm_state: p.firm_state || activeCompany?.state || '29-Karnataka',
          firm_phone: p.firm_phone || activeCompany?.phone || '',
          firm_email: p.firm_email || '',
          firm_address: p.firm_address || '',
          firm_pincode: p.firm_pincode || '',
          firm_invoice_prefix: p.firm_invoice_prefix || 'INV',
          firm_invoice_number: p.firm_invoice_number ?? 1,
          firm_tax_invoice_prefix: p.firm_tax_invoice_prefix || 'TAX',
          firm_bank_name: p.firm_bank_name || '',
          firm_bank_account_number: p.firm_bank_account_number || '',
          firm_bank_ifsc_code: p.firm_bank_ifsc_code || '',
          firm_upi_bank_account_number: p.firm_upi_bank_account_number || printConfig.upiId || '',
          firm_business_type: p.firm_business_type ?? 1,
          firm_business_category: p.firm_business_category || 'Retail & Wholesale',
          extended: {
            legal_name: ext.legal_name || '',
            pan_number: derivedPan,
            secondary_phone: ext.secondary_phone || p.firm_phone_secondary || '',
            website: ext.website || '',
            city: ext.city || '',
            logo_data_url: lsLogo,
            signature_data_url: lsSig,
          },
        });
        setLogoPreview(lsLogo || null);
        setSignaturePreview(lsSig || null);
      } else if (activeCompany) {
        setFormData((prev) => ({
          ...prev,
          firm_name: activeCompany.name,
          firm_gstin_number: activeCompany.gstin || '',
          firm_state: activeCompany.state,
          firm_phone: activeCompany.phone || '',
        }));
      }
    } catch (err) {
      console.error('[MyCompanyView] loadCompanyProfile error:', err);
    }
  }, [activeCompany, printConfig.upiId]);

  const loadAccountAndSyncState = useCallback(async () => {
    if (!window.api) return;
    try {
      const [gRes, sRes, uRes] = await Promise.all([
        window.api.getGoogleCloudStatus?.(),
        window.api.getSyncStatus?.(),
        window.api.listUsers?.(true),
      ]);
      if (gRes) setGoogleStatus(gRes);
      if (sRes?.success && sRes.status) setSyncStatus(sRes.status);
      if (uRes?.success && uRes.users) setUsers(uRes.users);
    } catch (err) {
      console.error('[MyCompanyView] account/sync load error:', err);
    }
  }, []);

  useEffect(() => {
    void loadPrintConfig();
    void loadBankAccounts();
    void loadCompanyProfile();
    void loadAccountAndSyncState();
  }, [loadPrintConfig, loadBankAccounts, loadCompanyProfile, loadAccountAndSyncState]);

  useEffect(() => {
    if (currentUser?.email) {
      setRecoveryEmail(currentUser.email);
    }
  }, [currentUser?.email]);

  const effectiveUpiId = (
    formData.firm_upi_bank_account_number ||
    printConfig.upiId ||
    ''
  ).trim();

  useEffect(() => {
    if (!effectiveUpiId) {
      setUpiQrDataUrl('');
      return;
    }
    const url = generateUpiUrl({
      upiId: effectiveUpiId,
      payeeName: formData.firm_name || activeCompany?.name || 'Business',
      transactionNote: 'Invoice Payment',
    });
    void generateQrDataUrl(url, { width: 160 }).then((qr) => setUpiQrDataUrl(qr));
  }, [effectiveUpiId, formData.firm_name, activeCompany?.name]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setLogoPreview(result);
      setFormData((prev) => ({
        ...prev,
        extended: { ...(prev.extended || {}), logo_data_url: result },
      }));
      localStorage.setItem(`company_logo_${activeCompany?.id || 'default'}`, result);
    };
    reader.readAsDataURL(file);
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setSignaturePreview(result);
      setFormData((prev) => ({
        ...prev,
        extended: { ...(prev.extended || {}), signature_data_url: result },
      }));
      localStorage.setItem(`company_sig_${activeCompany?.id || 'default'}`, result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload: CompanyProfile = {
        ...formData,
        extended: {
          ...(formData.extended || {}),
          logo_data_url: logoPreview || formData.extended?.logo_data_url || '',
          signature_data_url: signaturePreview || formData.extended?.signature_data_url || '',
        },
      };
      const res = await window.api?.updateCompanyProfile?.(payload);
      if (res?.success) {
        if (payload.firm_upi_bank_account_number !== undefined) {
          await setBusinessUpi(
            payload.firm_upi_bank_account_number || '',
            payload.firm_name
          );
        }
        await fetchCompanies();
        await loadCompanyProfile();
        setIsEditMode(false);
        notify('Company profile & branding updated in SQLite!');
      } else {
        notify(res?.error || 'Failed to save company profile', true);
      }
    } catch (err: any) {
      notify(err?.message || 'Error saving company profile', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyGstin = () => {
    if (!formData.firm_gstin_number) return;
    navigator.clipboard?.writeText(formData.firm_gstin_number);
    setCopiedGstin(true);
    setTimeout(() => setCopiedGstin(false), 1800);
  };

  // Tab 3 Handlers: Google, Sync Mode, RBAC Switch/Delete, 2FA, PIN
  const handleGoogleConnectOrSwitch = async (switchFirst = false) => {
    setGoogleBusy(true);
    try {
      if (switchFirst) {
        await window.api?.logoutGoogle?.();
      }
      const res = await window.api?.connectGoogleOAuth?.();
      if (res?.success) {
        notify(`Connected Google account: ${res.user?.email || res.user?.name || 'Authorized'}`);
      } else {
        notify(res?.error || 'Google sign-in did not complete', true);
      }
      await loadAccountAndSyncState();
    } catch (err: any) {
      notify(err?.message || 'Google OAuth error', true);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleBackupNow = async () => {
    setGoogleBusy(true);
    try {
      const res = await window.api?.createGoogleCloudBackup?.();
      if (res?.success) {
        notify('Encrypted SQLite backup uploaded to Google Drive!');
        await loadAccountAndSyncState();
      } else {
        notify(res?.error || 'Drive backup failed', true);
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setGoogleBusy(true);
    try {
      await window.api?.logoutGoogle?.();
      notify('Signed out of Google Cloud account.');
      await loadAccountAndSyncState();
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleChangeSyncMode = async (mode: SyncMode) => {
    setSyncBusy(true);
    try {
      const res = await window.api?.updateSyncConfig?.({ syncMode: mode });
      if (res?.success && res.status) {
        setSyncStatus(res.status);
        notify(`Multi-PC Sync mode switched to ${mode}`);
      } else {
        notify(res?.error || 'Could not update sync mode', true);
      }
    } finally {
      setSyncBusy(false);
    }
  };

  const handleSwitchOperator = async (user: User, secretOrPin?: string) => {
    setSwitchBusy(true);
    try {
      const ok = await switchUser(user, secretOrPin);
      if (ok) {
        setSwitchPinPromptUser(null);
        setSwitchSecretInput('');
        notify(`Active operator switched to ${user.username} (${user.role})`);
      } else if (!switchPinPromptUser) {
        setSwitchPinPromptUser(user);
      } else {
        notify('Invalid PIN or password for selected operator.', true);
      }
    } finally {
      setSwitchBusy(false);
    }
  };

  const handleDeleteStaffUser = async (user: User) => {
    if (user.role === 'OWNER') return;
    if (!window.confirm(`Remove staff account "${user.username}"? Historical audit logs remain preserved.`)) {
      return;
    }
    const res = await window.api?.deleteUser?.(user.user_id);
    if (res?.success) {
      notify(`Staff user "${user.username}" removed.`);
      await loadAccountAndSyncState();
      await reloadAuthUsers();
    } else {
      notify(res?.error || 'Failed to delete user', true);
    }
  };

  // Preserved 2FA Handlers
  const handleStartTotp = async () => {
    if (!currentUser) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.startTotpSetup(currentUser.user_id);
      if (res.success && res.qrDataUrl) {
        setTotpQrDataUrl(res.qrDataUrl);
        setTotpManualSecret(res.manualSecret || null);
        setTotpVerifyCode('');
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Could not initialize TOTP setup.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err.message });
    } finally {
      setSecBusy(false);
    }
  };

  const handleVerifyEnableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.verifyAndEnableTotp(currentUser.user_id, totpVerifyCode);
      if (res.success && res.user) {
        setCurrentUser(res.user);
        setTotpQrDataUrl(null);
        setTotpManualSecret(null);
        setTotpVerifyCode('');
        setSecMessage({
          type: 'success',
          text: 'Authenticator App (TOTP) 2FA is now active on your account!',
        });
        await loadAccountAndSyncState();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Invalid 6-digit authenticator code.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err.message });
    } finally {
      setSecBusy(false);
    }
  };

  const handleSendEmailVerifyOtp = async () => {
    if (!currentUser || !recoveryEmail.trim()) {
      setSecMessage({ type: 'error', text: 'Enter a valid email address first.' });
      return;
    }
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.sendEmailVerifyOtp(currentUser.user_id, recoveryEmail);
      if (res.success) {
        setOtpSent(true);
        setSecMessage({
          type: 'success',
          text: `Live 6-digit OTP emailed to ${recoveryEmail.trim()}. Expires in 5 minutes.`,
        });
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Failed to send verification email.' });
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
        recoveryEmail,
        enteredOtp,
        enableAs2FA
      );
      if (res.success && res.user) {
        setCurrentUser(res.user);
        setOtpSent(false);
        setEnteredOtp('');
        setSecMessage({
          type: 'success',
          text: enableAs2FA
            ? 'Email verified and Email OTP 2FA enabled for sign-in!'
            : 'Verified email recovery channel updated.',
        });
        await loadAccountAndSyncState();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Invalid or expired OTP code.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err.message });
    } finally {
      setSecBusy(false);
    }
  };

  const handleDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !disableSecretInput.trim()) return;
    setSecBusy(true);
    setSecMessage(null);
    try {
      const res = await window.api.disableTwoFactor(currentUser.user_id, disableSecretInput);
      if (res.success && res.user) {
        setCurrentUser(res.user);
        setDisableSecretInput('');
        setSecMessage({ type: 'success', text: 'Two-Factor Authentication disabled for this account.' });
        await loadAccountAndSyncState();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Verification failed.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err.message });
    } finally {
      setSecBusy(false);
    }
  };

  const handleSaveMasterPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const clean = masterPinInput.replace(/\D/g, '').slice(0, 6);
    if (clean.length < 4) {
      setSecMessage({ type: 'error', text: 'Quick Lock PIN must be 4 to 6 digits.' });
      return;
    }
    const ok = await setUserPin(currentUser.user_id, clean);
    if (ok) {
      setMasterPinInput('');
      setSecMessage({ type: 'success', text: 'Quick Lock PIN updated cleanly in SQLite!' });
      await loadAccountAndSyncState();
    } else {
      setSecMessage({ type: 'error', text: 'Could not update Quick Lock PIN.' });
    }
  };

  const maskedAccount = (acc?: string) => {
    const raw = (acc || '').trim();
    if (!raw) return 'Not configured';
    if (showFullAccountNo || raw.length <= 4) return raw;
    return `${'•'.repeat(Math.max(4, raw.length - 4))}${raw.slice(-4)}`;
  };

  const companyDisplayName = formData.firm_name || activeCompany?.name || 'My Business';
  const companyInitials = companyDisplayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-20 text-foreground select-none">
      {/* Page Header & 4-Tab Rail */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            <span>My Company &amp; Business Hub</span>
            <Badge variant="outline" className="text-[10px] font-mono bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
              {activeCompany?.fiscalYearLabel || 'FY 2026-27'}
            </Badge>
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Executive company profile, live SQLite analytics &amp; internal workings, Google/Sync/RBAC center, and omnichannel social publishing for {companyDisplayName}
          </p>
        </div>

        <div className="inline-flex flex-wrap items-center bg-secondary/70 p-1 rounded-xl border border-border text-xs font-medium gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'profile'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>Profile &amp; Overview</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('health')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'health'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Analytics &amp; App Workings</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'security'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Accounts, Sync &amp; RBAC</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('social')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'social'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Social &amp; Publisher</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            toast.isError
              ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {toast.isError ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* =========================================================================
          TAB 1: EXECUTIVE COMPANY PROFILE SHOWCASE (READ-FIRST) + CLEAN EDIT MODE
      ========================================================================= */}
      {activeTab === 'profile' && !isEditMode && (
        <div className="space-y-6">
          {/* Executive Hero Card */}
          <Card className="p-6 bg-card border-border shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div className="w-20 h-20 rounded-2xl border border-border bg-secondary/40 flex items-center justify-center overflow-hidden shrink-0">
                  {logoPreview ? (
                    <img
                      src={logoPreview}
                      alt={companyDisplayName}
                      className="w-full h-full object-contain p-1.5"
                    />
                  ) : (
                    <span className="text-2xl font-black text-primary">
                      {companyInitials || 'BG'}
                    </span>
                  )}
                </div>

                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-black text-foreground truncate">
                      {companyDisplayName}
                    </h2>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold bg-blue-500/10 text-blue-600 border-blue-500/30"
                    >
                      {BUSINESS_TYPES[formData.firm_business_type ?? 1] || 'Retail'}
                      {formData.firm_business_category ? ` • ${formData.firm_business_category}` : ''}
                    </Badge>
                  </div>

                  {formData.extended?.legal_name && (
                    <div className="text-xs text-muted-foreground">
                      Legal Entity: <span className="font-semibold text-foreground">{formData.extended.legal_name}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 text-[11px] pt-0.5">
                    {formData.firm_gstin_number ? (
                      <button
                        type="button"
                        onClick={handleCopyGstin}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 font-mono font-bold hover:bg-emerald-500/15"
                        title="Click to copy GSTIN"
                      >
                        <span>GSTIN: {formData.firm_gstin_number}</span>
                        {copiedGstin ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-semibold">
                        Unregistered / Composition
                      </span>
                    )}

                    {formData.extended?.pan_number && (
                      <span className="px-2.5 py-1 rounded-md bg-secondary border border-border font-mono font-semibold text-foreground">
                        PAN: {formData.extended.pan_number}
                      </span>
                    )}

                    <span className="px-2.5 py-1 rounded-md bg-secondary border border-border font-semibold text-foreground">
                      State: {formData.firm_state}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button
                  type="button"
                  onClick={() => setIsEditMode(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Company Details</span>
                </Button>

                {isOwner && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCreateModalOpen(true)}
                    className="text-xs font-semibold gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-primary" />
                    <span>New Company</span>
                  </Button>
                )}
              </div>
            </div>
          </Card>

          {/* Row 1: Contact & Address + Default Bank & Live UPI QR */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-600" />
                <span>Contact &amp; Registered Office</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Primary Phone
                  </div>
                  <div className="font-mono font-semibold text-foreground">
                    {formData.firm_phone || 'Not set'}
                  </div>
                  {formData.extended?.secondary_phone && (
                    <div className="text-[11px] font-mono text-muted-foreground">
                      Alt: {formData.extended.secondary_phone}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Mail className="w-3 h-3" /> Official Email
                  </div>
                  <div className="font-semibold text-foreground break-all">
                    {formData.firm_email || 'Not set'}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1">
                    <Globe className="w-3 h-3" /> Website
                  </div>
                  <div className="font-semibold text-foreground break-all">
                    {formData.extended?.website || 'Not configured'}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-muted-foreground">
                    City &amp; PIN Code
                  </div>
                  <div className="font-semibold text-foreground">
                    {[formData.extended?.city, formData.firm_pincode].filter(Boolean).join(' — ') ||
                      'Not set'}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-secondary/30 border border-border text-xs">
                <div className="text-[10px] font-bold uppercase text-muted-foreground mb-1">
                  Registered Address
                </div>
                <div className="text-foreground whitespace-pre-line">
                  {formData.firm_address || 'Add your registered business address in Edit mode.'}
                </div>
              </div>
            </Card>

            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>Default Bank &amp; Business UPI QR</span>
                </h3>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {bankAccounts.filter((b) => b.account_type === 1).length} Bank Ledger(s)
                </Badge>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-2.5 text-xs flex-1 min-w-0">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">Bank Name</div>
                    <div className="font-semibold text-foreground">
                      {formData.firm_bank_name || 'Not set'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold uppercase text-muted-foreground">Account Number</div>
                    <div className="flex items-center gap-2 font-mono font-semibold text-foreground">
                      <span>{maskedAccount(formData.firm_bank_account_number)}</span>
                      {formData.firm_bank_account_number && (
                        <button
                          type="button"
                          onClick={() => setShowFullAccountNo((v) => !v)}
                          className="text-muted-foreground hover:text-foreground"
                          title={showFullAccountNo ? 'Mask' : 'Reveal'}
                        >
                          {showFullAccountNo ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-muted-foreground">IFSC</div>
                      <div className="font-mono font-semibold text-foreground">
                        {formData.firm_bank_ifsc_code || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-muted-foreground">UPI ID</div>
                      <div className="font-mono font-semibold text-blue-600 truncate">
                        {effectiveUpiId || 'Not set'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Scannable UPI QR Box */}
                <div className="p-3 rounded-xl bg-secondary/40 border border-border flex flex-col items-center justify-center shrink-0 min-w-[140px]">
                  {upiQrDataUrl ? (
                    <>
                      <img
                        src={upiQrDataUrl}
                        alt="Business UPI QR"
                        className="w-28 h-28 rounded-lg bg-white p-1 border border-border"
                      />
                      <span className="text-[10px] font-semibold text-emerald-600 mt-1.5">
                        Scan to Pay via UPI
                      </span>
                    </>
                  ) : (
                    <div className="py-5 px-3 text-center space-y-1">
                      <QrCode className="w-8 h-8 mx-auto text-muted-foreground/60" />
                      <div className="text-[10px] text-muted-foreground">Add UPI ID to generate QR</div>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Row 2: Authorized Signatory & Prefixes + Quick Company Switcher */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <h3 className="text-sm font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-purple-600" />
                <span>Voucher Prefixes &amp; Authorized Signatory</span>
              </h3>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-3 text-xs flex-1">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                      <div className="text-[10px] font-bold uppercase text-muted-foreground">
                        Invoice Prefix
                      </div>
                      <div className="font-mono font-bold text-foreground mt-0.5">
                        {formData.firm_invoice_prefix || 'INV'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-secondary/40 border border-border">
                      <div className="text-[10px] font-bold uppercase text-muted-foreground">
                        Tax Invoice Prefix
                      </div>
                      <div className="font-mono font-bold text-foreground mt-0.5">
                        {formData.firm_tax_invoice_prefix || 'TAX'}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Logo, UPI QR &amp; Authorized Signature automatically sync into your 15 Invoice &amp; Thermal Print templates.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-secondary/30 border border-border flex flex-col items-center justify-center min-w-[160px] min-h-[100px]">
                  {signaturePreview ? (
                    <img
                      src={signaturePreview}
                      alt="Authorized Signature"
                      className="max-h-16 max-w-[140px] object-contain"
                    />
                  ) : (
                    <div className="text-center text-muted-foreground">
                      <PenTool className="w-6 h-6 mx-auto mb-1 opacity-60" />
                      <div className="text-[10px]">No signature uploaded</div>
                    </div>
                  )}
                </div>
              </div>
            </Card>

            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-blue-600" />
                  <span>Registered Companies ({companies.length})</span>
                </h3>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    + Create Company
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {companies.map((c) => {
                  const isActive = c.id === activeCompany?.id;
                  return (
                    <div
                      key={c.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                        isActive
                          ? 'bg-blue-500/10 border-blue-500/40'
                          : 'bg-secondary/30 border-border'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-foreground truncate flex items-center gap-1.5">
                          <span>{c.name}</span>
                          {c.fiscalYearLabel && (
                            <span className="text-[10px] font-mono text-muted-foreground">
                              ({c.fiscalYearLabel})
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {c.state} {c.gstin ? `• ${c.gstin}` : ''}
                        </div>
                      </div>
                      {isActive ? (
                        <Badge className="bg-blue-600 text-white text-[10px]">Active</Badge>
                      ) : isOwner ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void switchCompany(c.id)}
                          className="h-7 text-[11px]"
                        >
                          Switch
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {activeTab === 'profile' && isEditMode && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="flex items-center justify-between bg-card border border-border rounded-xl p-3 px-4">
            <div className="text-xs font-semibold text-foreground">
              Editing Company Profile &amp; Branding for <span className="font-bold">{companyDisplayName}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsEditMode(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSaving}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Saving...' : 'Save Profile & Branding'}</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-4">
              <Card className="p-5 bg-card border-border shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                  General Business Identity &amp; Tax Registration
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Company / Trade Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.firm_name}
                      onChange={(e) => setFormData({ ...formData, firm_name: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Registered Legal Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Acme Retail Pvt Ltd"
                      value={formData.extended?.legal_name || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          extended: { ...(formData.extended || {}), legal_name: e.target.value },
                        })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">GSTIN Number</label>
                    <input
                      type="text"
                      placeholder="e.g. 29ABCDE1234F1Z5"
                      value={formData.firm_gstin_number || ''}
                      onChange={(e) => {
                        const gst = e.target.value.toUpperCase();
                        setFormData((prev) => ({
                          ...prev,
                          firm_gstin_number: gst,
                          extended: {
                            ...(prev.extended || {}),
                            pan_number:
                              prev.extended?.pan_number ||
                              (gst.length >= 12 ? gst.slice(2, 12) : ''),
                          },
                        }));
                      }}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono uppercase focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">PAN Number</label>
                    <input
                      type="text"
                      placeholder="e.g. ABCDE1234F"
                      value={formData.extended?.pan_number || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          extended: {
                            ...(formData.extended || {}),
                            pan_number: e.target.value.toUpperCase(),
                          },
                        })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono uppercase focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">State of Supply *</label>
                    <select
                      value={formData.firm_state}
                      onChange={(e) => setFormData({ ...formData, firm_state: e.target.value })}
                      required
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Business Type &amp; Category</label>
                    <div className="flex gap-2">
                      <select
                        value={formData.firm_business_type ?? 1}
                        onChange={(e) =>
                          setFormData({ ...formData, firm_business_type: Number(e.target.value) })
                        }
                        className="w-1/2 bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                      >
                        <option value={1}>Retail</option>
                        <option value={2}>Wholesale</option>
                        <option value={3}>Service</option>
                        <option value={4}>Manufacturing</option>
                      </select>
                      <input
                        type="text"
                        placeholder="Category"
                        value={formData.firm_business_category || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, firm_business_category: e.target.value })
                        }
                        className="w-1/2 bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Primary Business Phone</label>
                    <input
                      type="text"
                      placeholder="+91 XXXXX XXXXX"
                      value={formData.firm_phone || ''}
                      onChange={(e) => setFormData({ ...formData, firm_phone: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Secondary Phone</label>
                    <input
                      type="text"
                      placeholder="Optional"
                      value={formData.extended?.secondary_phone || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          extended: {
                            ...(formData.extended || {}),
                            secondary_phone: e.target.value,
                          },
                        })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Official Email</label>
                    <input
                      type="email"
                      placeholder="billing@company.com"
                      value={formData.firm_email || ''}
                      onChange={(e) => setFormData({ ...formData, firm_email: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Website URL</label>
                    <input
                      type="text"
                      placeholder="https://mybusiness.in"
                      value={formData.extended?.website || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          extended: { ...(formData.extended || {}), website: e.target.value },
                        })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">City</label>
                    <input
                      type="text"
                      placeholder="e.g. Bengaluru"
                      value={formData.extended?.city || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          extended: { ...(formData.extended || {}), city: e.target.value },
                        })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">PIN Code</label>
                    <input
                      type="text"
                      placeholder="e.g. 560001"
                      value={formData.firm_pincode || ''}
                      onChange={(e) => setFormData({ ...formData, firm_pincode: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1 text-xs">Registered Business Address</label>
                  <textarea
                    rows={2}
                    value={formData.firm_address || ''}
                    onChange={(e) => setFormData({ ...formData, firm_address: e.target.value })}
                    placeholder="Shop / Unit #, Street, Area..."
                    className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-xs text-foreground focus:outline-none"
                  />
                </div>
              </Card>

              <Card className="p-5 bg-card border-border shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>Bank Details, UPI QR &amp; Invoice Prefixes</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Bank Name</label>
                    <input
                      type="text"
                      value={formData.firm_bank_name || ''}
                      onChange={(e) => setFormData({ ...formData, firm_bank_name: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Account Number</label>
                    <input
                      type="text"
                      value={formData.firm_bank_account_number || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, firm_bank_account_number: e.target.value })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">IFSC Code</label>
                    <input
                      type="text"
                      value={formData.firm_bank_ifsc_code || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          firm_bank_ifsc_code: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono uppercase focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">UPI ID (Auto-syncs Invoice QR)</label>
                    <input
                      type="text"
                      placeholder="business@upi"
                      value={formData.firm_upi_bank_account_number || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          firm_upi_bank_account_number: e.target.value,
                        })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Sale Invoice Prefix</label>
                    <input
                      type="text"
                      value={formData.firm_invoice_prefix || 'INV'}
                      onChange={(e) =>
                        setFormData({ ...formData, firm_invoice_prefix: e.target.value })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Tax Invoice Prefix</label>
                    <input
                      type="text"
                      value={formData.firm_tax_invoice_prefix || 'TAX'}
                      onChange={(e) =>
                        setFormData({ ...formData, firm_tax_invoice_prefix: e.target.value })
                      }
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none"
                    />
                  </div>
                </div>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="p-5 bg-card border-border shadow-xs space-y-4 text-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Business Logo
                </h3>
                <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-border rounded-xl bg-secondary/20 min-h-[140px]">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo" className="max-h-24 max-w-full object-contain mb-2" />
                  ) : (
                    <ImageIcon className="w-10 h-10 text-muted-foreground/60 mb-2" />
                  )}
                  <label className="cursor-pointer text-xs font-semibold text-primary hover:underline">
                    <span>{logoPreview ? 'Change Logo' : 'Upload Logo'}</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                </div>
              </Card>

              <Card className="p-5 bg-card border-border shadow-xs space-y-4 text-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Authorized Signature
                </h3>
                <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-border rounded-xl bg-secondary/20 min-h-[120px]">
                  {signaturePreview ? (
                    <img
                      src={signaturePreview}
                      alt="Signature"
                      className="max-h-16 max-w-full object-contain mb-2"
                    />
                  ) : (
                    <PenTool className="w-8 h-8 text-muted-foreground/60 mb-2" />
                  )}
                  <label className="cursor-pointer text-xs font-semibold text-primary hover:underline">
                    <span>{signaturePreview ? 'Change Signature' : 'Upload Signature'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSignatureUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </Card>
            </div>
          </div>
        </form>
      )}

      {/* =========================================================================
          TAB 2: DEEP BUSINESS & APP WORKINGS ANALYTICS ENGINE
      ========================================================================= */}
      {activeTab === 'health' && (
        <CompanyAnalyticsEngine companyName={companyDisplayName} onNotify={notify} />
      )}

      {/* =========================================================================
          TAB 3: ACCOUNTS, CLOUD SYNC & STAFF RBAC
      ========================================================================= */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {secMessage && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                secMessage.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
              }`}
            >
              {secMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{secMessage.text}</span>
            </div>
          )}

          {/* Row 1: Google Cloud Account + Multi-PC Sync Quick Switcher */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-blue-600" />
                  <span>Connected Google Account &amp; Drive Backup</span>
                </h3>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => setIsCredModalOpen(true)}
                    className="text-[11px] font-semibold text-primary hover:underline"
                  >
                    Configure OAuth / SMTP
                  </button>
                )}
              </div>

              {googleStatus?.isConnected ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/5 border border-emerald-500/30 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {googleStatus.user?.picture || googleStatus.picture ? (
                      <img
                        src={googleStatus.user?.picture || googleStatus.picture}
                        alt={googleStatus.user?.name || googleStatus.name || 'Google'}
                        className="w-10 h-10 rounded-full border border-border shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0">
                        {(googleStatus.user?.email || googleStatus.email || 'G')[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 text-xs">
                      <div className="font-bold text-foreground truncate">
                        {googleStatus.user?.name || googleStatus.name || 'Google Cloud User'}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {googleStatus.user?.email || googleStatus.email}
                      </div>
                    </div>
                  </div>
                  <Badge className="bg-emerald-600 text-white text-[10px]">Connected</Badge>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-secondary/40 border border-border text-xs text-muted-foreground">
                  Sign in with Google to enable encrypted Drive backups &amp; cloud Multi-PC delta sync.
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {googleStatus?.isConnected ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      disabled={googleBusy}
                      onClick={handleGoogleBackupNow}
                      className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold"
                    >
                      Backup to Drive Now
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={googleBusy}
                      onClick={() => handleGoogleConnectOrSwitch(true)}
                      className="text-xs"
                    >
                      Switch Google Account
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={googleBusy}
                      onClick={handleGoogleSignOut}
                      className="text-xs"
                    >
                      Sign Out Google
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    disabled={googleBusy}
                    onClick={() => handleGoogleConnectOrSwitch(false)}
                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold"
                  >
                    Sign In with Google
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setCurrentRoute('sync-backup')}
                  className="text-xs text-primary ml-auto"
                >
                  Open Sync &amp; Backups &rarr;
                </Button>
              </div>
            </Card>

            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Wifi className="w-4 h-4 text-emerald-600" />
                  <span>Multi-PC Live Sync Mode</span>
                </h3>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {syncStatus?.config?.deviceName || 'This PC'}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {SYNC_MODE_OPTIONS.map((opt) => {
                  const active = (syncStatus?.config?.syncMode || 'OFFLINE') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={syncBusy || !isOwner}
                      onClick={() => handleChangeSyncMode(opt.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-blue-600/10 border-blue-600 text-foreground'
                          : 'bg-secondary/30 border-border text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-blue-600" />}
                      </div>
                      <div className="text-[10px] mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                <span>
                  Pending outbox:{' '}
                  <strong className="text-foreground">
                    {(syncStatus?.pendingLanCount || 0) + (syncStatus?.pendingDriveCount || 0)}
                  </strong>{' '}
                  • Connected LAN clients:{' '}
                  <strong className="text-foreground">{syncStatus?.lanConnectedClientsCount || 0}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentRoute('sync-backup')}
                  className="text-primary font-semibold hover:underline"
                >
                  LAN PIN Pairing &rarr;
                </button>
              </div>
            </Card>
          </div>

          {/* Row 2: Active Security (2FA + Lock PIN) & Full Staff RBAC Manager */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>2FA &amp; Quick Lock Security</span>
                </h3>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className={`text-[10px] font-bold ${
                      currentUser?.two_factor_enabled
                        ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                    }`}
                  >
                    {currentUser?.two_factor_enabled
                      ? `2FA: ${currentUser.two_factor_method || 'TOTP'}`
                      : '2FA Disabled'}
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => logout()}
                    className="h-7 text-[11px] gap-1 text-rose-600 border-rose-500/30 hover:bg-rose-500/10"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>Sign Out</span>
                  </Button>
                </div>
              </div>

              {/* Active Session + Lock PIN */}
              <div className="p-3 rounded-xl bg-secondary/40 border border-border text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-foreground">
                    Signed in as {currentUser?.username || 'Owner'}{' '}
                    <span className="text-[10px] text-primary font-bold">({currentUser?.role})</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {currentUser?.email || 'No verified recovery email linked'}
                    {currentUser?.email_verified && (
                      <span className="ml-1.5 text-emerald-600 font-semibold">(Verified)</span>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => lockScreen()}
                  className="h-7 text-[11px] gap-1"
                >
                  <Lock className="w-3 h-3" />
                  <span>Lock Screen</span>
                </Button>
              </div>

              <form onSubmit={handleSaveMasterPin} className="flex items-center gap-2 text-xs">
                <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
                <input
                  type="password"
                  maxLength={6}
                  placeholder="Set 4-6 digit Quick Lock PIN"
                  value={masterPinInput}
                  onChange={(e) => setMasterPinInput(e.target.value.replace(/\D/g, ''))}
                  className="flex-1 bg-secondary/40 border border-border rounded-lg p-2 font-mono text-xs"
                />
                <Button type="submit" size="sm" variant="outline" className="text-xs h-8">
                  Update PIN
                </Button>
              </form>

              {/* Authenticator TOTP */}
              <div className="space-y-3 pt-2 border-t border-border/60 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Smartphone className="w-4 h-4 text-primary" />
                    <span>Authenticator App (Google / Microsoft / Authy)</span>
                  </div>
                  {!totpQrDataUrl && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={secBusy}
                      onClick={handleStartTotp}
                      className="text-xs h-7"
                    >
                      {currentUser?.two_factor_enabled && currentUser.two_factor_method === 'TOTP'
                        ? 'Reconfigure QR'
                        : 'Setup TOTP QR'}
                    </Button>
                  )}
                </div>

                {totpQrDataUrl && (
                  <form
                    onSubmit={handleVerifyEnableTotp}
                    className="p-3.5 rounded-xl bg-secondary/30 border border-border space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      <img
                        src={totpQrDataUrl}
                        alt="TOTP QR Code"
                        className="w-32 h-32 rounded-xl border border-border bg-white p-1.5 shrink-0"
                      />
                      <div className="space-y-1.5 text-[11px] text-muted-foreground">
                        <p className="font-semibold text-foreground">Scan QR or enter secret manually:</p>
                        <div className="p-2 rounded bg-background border border-border font-mono text-[10px] text-foreground break-all select-all">
                          {totpManualSecret}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="6-digit code"
                        value={totpVerifyCode}
                        onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ''))}
                        className="w-36 bg-background border border-border rounded-lg p-2 font-mono text-center tracking-widest text-sm"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={secBusy || totpVerifyCode.length !== 6}
                        className="bg-emerald-600 text-white"
                      >
                        Activate TOTP
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setTotpQrDataUrl(null);
                          setTotpManualSecret(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </div>

              {/* Email OTP Recovery */}
              <div className="space-y-2.5 text-xs pt-2 border-t border-border/60">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Mail className="w-4 h-4 text-primary" />
                  <span>Live Email OTP &amp; Recovery</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="owner@gmail.com"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    className="flex-1 bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={secBusy}
                    onClick={handleSendEmailVerifyOtp}
                    className="text-xs shrink-0"
                  >
                    Send OTP
                  </Button>
                </div>

                {otpSent && (
                  <div className="p-3 bg-secondary/30 border border-border rounded-lg space-y-2">
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        type="text"
                        maxLength={6}
                        placeholder="000000"
                        value={enteredOtp}
                        onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ''))}
                        className="w-32 bg-background border border-border rounded p-1.5 font-mono text-center tracking-widest text-sm"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={secBusy || enteredOtp.length !== 6}
                        onClick={() => handleConfirmEmail2FA(true)}
                        className="bg-emerald-600 text-white text-xs"
                      >
                        Enable Email 2FA
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={secBusy || enteredOtp.length !== 6}
                        onClick={() => handleConfirmEmail2FA(false)}
                        className="text-xs"
                      >
                        Verify Only
                      </Button>
                    </div>
                  </div>
                )}

                {currentUser?.two_factor_enabled && (
                  <form onSubmit={handleDisable2FA} className="pt-2 flex items-center gap-2">
                    <input
                      type="password"
                      placeholder="Current password or 6-digit TOTP"
                      value={disableSecretInput}
                      onChange={(e) => setDisableSecretInput(e.target.value)}
                      className="flex-1 bg-secondary/40 border border-border rounded-lg p-2 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="danger"
                      disabled={secBusy || !disableSecretInput.trim()}
                    >
                      Disable 2FA
                    </Button>
                  </form>
                )}
              </div>
            </Card>

            {/* Full RBAC Staff & Instant Operator Switcher */}
            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <div>
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Users className="w-4 h-4 text-purple-600" />
                    <span>Authorized Staff &amp; 4-Tier RBAC ({users.length})</span>
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Switch active counter operator in 1 click or edit credentials &amp; role limits.
                  </p>
                </div>
                {isOwner && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setEditingStaffUser(null);
                      setStaffModalOpen(true);
                    }}
                    className="text-xs h-7 gap-1 bg-blue-600 hover:bg-blue-700 text-white font-bold"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Staff</span>
                  </Button>
                )}
              </div>

              <div className="divide-y divide-border/60 max-h-[430px] overflow-y-auto pr-1">
                {users.map((u) => {
                  const isCurrent = u.user_id === currentUser?.user_id;
                  const meta = ROLE_METADATA_MAP[normalizeRole(u.role)];
                  return (
                    <div
                      key={u.user_id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-foreground flex items-center gap-1.5">
                          <span className="truncate">{u.username}</span>
                          {isCurrent && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-600 text-white font-bold">
                              ACTIVE
                            </span>
                          )}
                          {u.two_factor_enabled && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 font-semibold">
                              2FA
                            </span>
                          )}
                          {!u.is_active && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 font-semibold">
                              Inactive
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5 truncate">
                          {meta?.label || u.role} •{' '}
                          {u.counter_terminal_name ? `${u.counter_terminal_name} • ` : ''}
                          {u.has_password ? 'Password' : 'Fast Tap'} &bull;{' '}
                          {u.has_pin ? 'PIN Protected' : 'No PIN'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isCurrent && u.is_active && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={switchBusy}
                            onClick={() => void handleSwitchOperator(u)}
                            className="h-7 text-[11px] gap-1"
                          >
                            <UserCheck className="w-3 h-3 text-emerald-600" />
                            <span>Switch</span>
                          </Button>
                        )}
                        {isOwner && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingStaffUser(u);
                              setStaffModalOpen(true);
                            }}
                            className="h-7 text-[11px] px-2"
                            title="Edit / Reset Password"
                          >
                            <Edit3 className="w-3 h-3" />
                          </Button>
                        )}
                        {isOwner && u.role !== 'OWNER' && !isCurrent && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => void handleDeleteStaffUser(u)}
                            className="h-7 px-2 text-rose-600 hover:text-rose-700"
                            title="Delete Staff User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: OMNICHANNEL SOCIAL CONNECTIONS & PUBLISHER
      ========================================================================= */}
      {activeTab === 'social' && (
        <CompanySocialHub companyName={companyDisplayName} onNotify={notify} />
      )}

      {/* Staff Add / Edit Modal (shared enterprise RBAC modal) */}
      <AddEditStaffUserModal
        isOpen={staffModalOpen}
        editingUser={editingStaffUser}
        actorRole={normalizeRole(currentUser?.role)}
        onClose={() => {
          setStaffModalOpen(false);
          setEditingStaffUser(null);
        }}
        onSaved={() => {
          setStaffModalOpen(false);
          setEditingStaffUser(null);
          void loadAccountAndSyncState();
          void reloadAuthUsers();
          notify('Staff user account saved to SQLite!');
        }}
      />

      {/* PIN / Password prompt when switching operators */}
      {switchPinPromptUser && (
        <div
          onClick={() => setSwitchPinPromptUser(null)}
          className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-xl shadow-2xl max-w-sm w-full p-5 space-y-3 text-foreground"
          >
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="font-bold text-sm">
                Authenticate Switch to {switchPinPromptUser.username}
              </h3>
              <button
                type="button"
                onClick={() => setSwitchPinPromptUser(null)}
                className="text-muted-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              Enter this operator&apos;s PIN or login password to switch active session.
            </p>
            <input
              type="password"
              autoFocus
              value={switchSecretInput}
              onChange={(e) => setSwitchSecretInput(e.target.value)}
              placeholder="PIN or Password"
              className="w-full bg-secondary/40 border border-border rounded-lg p-2.5 text-sm font-mono"
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSwitchPinPromptUser(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={switchBusy || !switchSecretInput.trim()}
                onClick={() => void handleSwitchOperator(switchPinPromptUser, switchSecretInput)}
                className="bg-blue-600 text-white font-bold"
              >
                Confirm Switch
              </Button>
            </div>
          </div>
        </div>
      )}

      <CloudCredentialsModal isOpen={isCredModalOpen} onClose={() => setIsCredModalOpen(false)} />
    </div>
  );
};
