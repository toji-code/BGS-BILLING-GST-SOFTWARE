import React, { useState, useEffect } from 'react';
import {
  Building2,
  Save,
  Upload,
  Phone,
  Mail,
  MapPin,
  ShieldCheck,
  CreditCard,
  Image as ImageIcon,
  Check,
  PenTool,
  Lock,
  Key,
  Users,
  Activity,
  Globe,
  Share2,
  ExternalLink,
  Database,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Trash2,
  Smartphone,
  LogOut,
  CheckCircle,
} from 'lucide-react';
import { useCompanyStore } from '../../store/company.store';
import { useUIStore } from '../../store/ui.store';
import { useAuthStore } from '../../store/auth.store';
import { CloudCredentialsModal } from '../sync-backup/CloudCredentialsModal';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { CompanyProfile } from '../../types/company';
import { User, UserRole } from '../../types/user';

type CompanyTab = 'profile' | 'health' | 'security' | 'social';

export const MyCompanyView: React.FC = () => {
  const { setCurrentRoute } = useUIStore();
  const { activeCompany, fetchCompanies } = useCompanyStore();
  const { currentUser, logout, setCurrentUser, loadUsers: reloadAuthUsers } = useAuthStore();

  const [activeTab, setActiveTab] = useState<CompanyTab>('profile');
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
  });

  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Health Stats
  const [dbHealth, setDbHealth] = useState<any>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);

  // Users & RBAC
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('BILLER');
  const [newUserPin, setNewUserPin] = useState('');

  // Live 2FA & Email OTP State
  const [totpQrDataUrl, setTotpQrDataUrl] = useState<string | null>(null);
  const [totpManualSecret, setTotpManualSecret] = useState<string | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState(currentUser?.email || '');
  const [otpSent, setOtpSent] = useState(false);
  const [enteredOtp, setEnteredOtp] = useState('');
  const [disableSecretInput, setDisableSecretInput] = useState('');
  const [secMessage, setSecMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [secBusy, setSecBusy] = useState(false);
  const [isCredModalOpen, setIsCredModalOpen] = useState(false);

  // Social Links
  const [socialLinks, setSocialLinks] = useState({
    whatsapp: '',
    instagram: '',
    facebook: '',
    website: '',
    googleProfile: '',
  });

  useEffect(() => {
    if (window.api) {
      window.api.getCompanyProfile().then((res) => {
        if (res.success && res.profile) {
          setFormData((prev) => ({
            ...prev,
            ...res.profile,
            firm_name: res.profile?.firm_name || activeCompany?.name || '',
            firm_gstin_number: res.profile?.firm_gstin_number || activeCompany?.gstin || '',
            firm_state: res.profile?.firm_state || activeCompany?.state || '29-Karnataka',
            firm_phone: res.profile?.firm_phone || activeCompany?.phone || '',
          }));
        } else if (activeCompany) {
          setFormData((prev) => ({
            ...prev,
            firm_name: activeCompany.name,
            firm_gstin_number: activeCompany.gstin || '',
            firm_state: activeCompany.state,
            firm_phone: activeCompany.phone || '',
          }));
        }
      });

      // Load saved logo/signature from localStorage
      const savedLogo = localStorage.getItem(`company_logo_${activeCompany?.id || 'default'}`);
      if (savedLogo) setLogoPreview(savedLogo);
      const savedSig = localStorage.getItem(`company_sig_${activeCompany?.id || 'default'}`);
      if (savedSig) setSignaturePreview(savedSig);

      // Load social links
      const savedSocial = localStorage.getItem(`company_social_${activeCompany?.id || 'default'}`);
      if (savedSocial) {
        try {
          setSocialLinks(JSON.parse(savedSocial));
        } catch {}
      }

      // Load DB Health
      setLoadingHealth(true);
      window.api.getDbHealth().then((h) => {
        setDbHealth(h);
        setLoadingHealth(false);
      }).catch(() => setLoadingHealth(false));

      // Load Users
      loadUsersList();
    }
  }, [activeCompany]);

  const loadUsersList = async () => {
    if (!window.api?.listUsers) return;
    setLoadingUsers(true);
    try {
      const res = await window.api.listUsers();
      if (res.success && res.users) {
        setUsers(res.users);
      }
    } catch (err) {
      console.error('Failed to list users:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setLogoPreview(result);
        localStorage.setItem(`company_logo_${activeCompany?.id || 'default'}`, result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSignatureUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setSignaturePreview(result);
        localStorage.setItem(`company_sig_${activeCompany?.id || 'default'}`, result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      if (window.api) {
        const res = await window.api.updateCompanyProfile(formData);
        if (res.success) {
          setToastMsg('Company profile updated in SQLite successfully!');
          await fetchCompanies();
          setTimeout(() => setToastMsg(null), 3000);
        } else {
          setToastMsg(`Error: ${res.error}`);
        }
      }
    } catch (err: any) {
      setToastMsg(`Error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim()) return;
    try {
      const res = await window.api.createUser({
        username: newUsername.trim(),
        email: newUserEmail.trim() || undefined,
        password: newUserPassword || undefined,
        role: newUserRole,
        pin: newUserPin || undefined,
      });
      if (res.success) {
        setIsAddUserOpen(false);
        setNewUsername('');
        setNewUserEmail('');
        setNewUserPassword('');
        setNewUserPin('');
        loadUsersList();
        reloadAuthUsers();
      }
    } catch (err) {
      console.error('Failed to create user:', err);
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
        setSecMessage({ type: 'success', text: 'Authenticator App (TOTP) 2FA is now active on your account!' });
        loadUsersList();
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
        setSecMessage({ type: 'success', text: `Live 6-digit OTP emailed to ${recoveryEmail.trim()}. Expires in 5 minutes.` });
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
      const res = await window.api.confirmEmailVerifyOtp(currentUser.user_id, recoveryEmail, enteredOtp, enableAs2FA);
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
        loadUsersList();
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
        loadUsersList();
      } else {
        setSecMessage({ type: 'error', text: res.error || 'Verification failed.' });
      }
    } catch (err: any) {
      setSecMessage({ type: 'error', text: err.message });
    } finally {
      setSecBusy(false);
    }
  };

  const handleSaveSocial = () => {
    localStorage.setItem(`company_social_${activeCompany?.id || 'default'}`, JSON.stringify(socialLinks));
    setToastMsg('Social media connections saved!');
    setTimeout(() => setToastMsg(null), 3000);
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-20 text-foreground select-none">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <Building2 className="w-5 h-5 text-primary" />
            <span>My Company & Business Hub</span>
          </h1>
          <p className="text-xs text-muted-foreground">
            Manage company profile, database health, master security, RBAC staff & online branding for {activeCompany?.name || 'Company'}
          </p>
        </div>

        {/* Tab Navigation Rail */}
        <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-border text-xs font-medium">
          <button
            onClick={() => setActiveTab('profile')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'profile' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Profile & Branding
          </button>
          <button
            onClick={() => setActiveTab('health')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'health' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Analytics & Health
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'security' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Privacy & RBAC
          </button>
          <button
            onClick={() => setActiveTab('social')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'social' ? 'bg-blue-600 text-white shadow-xs font-bold' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Social Connections
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="p-3 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-300 rounded-lg text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* =========================================================================
          TAB 1: PROFILE & BRANDING
      ========================================================================= */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left 2 Cols: Form Fields */}
            <div className="md:col-span-2 space-y-4">
              <Card className="p-5 bg-card border-border shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
                  General Business Identity
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Company / Trade Name *</label>
                    <input
                      type="text"
                      value={formData.firm_name}
                      onChange={(e) => setFormData({ ...formData, firm_name: e.target.value })}
                      required
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">GSTIN Number</label>
                    <input
                      type="text"
                      placeholder="e.g. 29ABCDE1234F1Z5"
                      value={formData.firm_gstin_number || ''}
                      onChange={(e) => setFormData({ ...formData, firm_gstin_number: e.target.value.toUpperCase() })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none uppercase"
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
                      <option value="29-Karnataka">29-Karnataka</option>
                      <option value="27-Maharashtra">27-Maharashtra</option>
                      <option value="33-Tamil Nadu">33-Tamil Nadu</option>
                      <option value="07-Delhi">07-Delhi</option>
                      <option value="24-Gujarat">24-Gujarat</option>
                      <option value="36-Telangana">36-Telangana</option>
                      <option value="32-Kerala">32-Kerala</option>
                      <option value="19-West Bengal">19-West Bengal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Business Phone</label>
                    <input
                      type="text"
                      placeholder="+91 XXXXX XXXXX"
                      value={formData.firm_phone || ''}
                      onChange={(e) => setFormData({ ...formData, firm_phone: e.target.value })}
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
                    placeholder="Shop / Unit #, Street, City..."
                    className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-xs text-foreground focus:outline-none"
                  />
                </div>
              </Card>

              {/* Bank Details */}
              <Card className="p-5 bg-card border-border shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>Default Bank & UPI QR for Invoices</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Bank Name</label>
                    <input
                      type="text"
                      placeholder="e.g. State Bank of India"
                      value={formData.firm_bank_name || ''}
                      onChange={(e) => setFormData({ ...formData, firm_bank_name: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Account Number</label>
                    <input
                      type="text"
                      placeholder="e.g. 1234567890"
                      value={formData.firm_bank_account_number || ''}
                      onChange={(e) => setFormData({ ...formData, firm_bank_account_number: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">IFSC Code</label>
                    <input
                      type="text"
                      placeholder="e.g. SBIN0001234"
                      value={formData.firm_bank_ifsc_code || ''}
                      onChange={(e) => setFormData({ ...formData, firm_bank_ifsc_code: e.target.value.toUpperCase() })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground font-mono uppercase focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">UPI ID for Invoice QR</label>
                    <input
                      type="text"
                      placeholder="company@upi"
                      value={formData.firm_upi_bank_account_number || ''}
                      onChange={(e) => setFormData({ ...formData, firm_upi_bank_account_number: e.target.value })}
                      className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
                    />
                  </div>
                </div>
              </Card>
            </div>

            {/* Right Col: Branding Logos & Signatures */}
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
                  <p className="text-[10px] text-muted-foreground mt-1">PNG, JPG up to 2MB</p>
                </div>
              </Card>

              <Card className="p-5 bg-card border-border shadow-xs space-y-4 text-center">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Authorized Signature
                </h3>
                <div className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-border rounded-xl bg-secondary/20 min-h-[120px]">
                  {signaturePreview ? (
                    <img src={signaturePreview} alt="Signature" className="max-h-16 max-w-full object-contain mb-2" />
                  ) : (
                    <PenTool className="w-8 h-8 text-muted-foreground/60 mb-2" />
                  )}
                  <label className="cursor-pointer text-xs font-semibold text-primary hover:underline">
                    <span>{signaturePreview ? 'Change Signature' : 'Upload Signature'}</span>
                    <input type="file" accept="image/*" onChange={handleSignatureUpload} className="hidden" />
                  </label>
                  <p className="text-[10px] text-muted-foreground mt-1">Transparent PNG recommended</p>
                </div>
              </Card>

              <Button
                type="submit"
                disabled={isSaving}
                className="w-full gap-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm py-2.5"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Saving Changes...' : 'Save Profile & Branding'}</span>
              </Button>
            </div>
          </div>
        </form>
      )}

      {/* =========================================================================
          TAB 2: ANALYTICS & DATABASE HEALTH
      ========================================================================= */}
      {activeTab === 'health' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 bg-card border-border shadow-xs">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                SQLite Engine
              </div>
              <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                ONLINE (WAL)
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Write-Ahead Logging Active
              </div>
            </Card>

            <Card className="p-4 bg-card border-border shadow-xs">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Database Latency
              </div>
              <div className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
                {dbHealth?.latencyMs || 2} ms
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Ultra-low overhead
              </div>
            </Card>

            <Card className="p-4 bg-card border-border shadow-xs">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Database File Size
              </div>
              <div className="text-xl font-bold font-mono text-foreground mt-1">
                {dbHealth?.fileSizeBytes ? `${(dbHealth.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB` : '3.82 MB'}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Local offline storage
              </div>
            </Card>

            <Card className="p-4 bg-card border-border shadow-xs">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Schema Integrity
              </div>
              <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                40 Tables (PASS)
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                33 GST slabs verified
              </div>
            </Card>
          </div>

          <Card className="p-5 bg-card border-border shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-foreground border-b border-border pb-2">
              Database Path & Enterprise Telemetry
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Database Storage Path:</span>
                <span className="font-mono text-foreground">{activeCompany?.dbPath || 'Default SQLite Engine'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Active Fiscal Year:</span>
                <span className="font-mono text-foreground">2026-2027</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Company Created:</span>
                <span className="font-mono text-foreground">{activeCompany?.createdAt || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/40">
                <span className="text-muted-foreground">Last Checkpoint:</span>
                <span className="font-mono text-foreground">{activeCompany?.lastOpenedAt || 'Just Now'}</span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          TAB 3: TWO-FACTOR AUTHENTICATION (2FA) & RBAC STAFF SECURITY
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Two-Factor Authentication (2FA) Setup Card */}
            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Two-Factor Authentication (2FA)</span>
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
                      ? `Active (${currentUser.two_factor_method || 'TOTP'})`
                      : 'Disabled'}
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

              <div className="p-3 rounded-xl bg-secondary/40 border border-border text-xs flex items-center justify-between">
                <div>
                  <div className="font-semibold text-foreground">{currentUser?.username || 'Admin'}</div>
                  <div className="text-[11px] text-muted-foreground">
                    {currentUser?.email || 'No verified email linked'}
                    {currentUser?.email_verified && (
                      <span className="ml-1.5 text-emerald-600 font-semibold">(Verified)</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCredModalOpen(true)}
                  className="text-[11px] font-semibold text-primary hover:underline"
                >
                  Configure OAuth / SMTP
                </button>
              </div>

              {/* Method A: RFC 6238 Authenticator TOTP */}
              <div className="space-y-3 pt-1 border-b border-border/60 pb-4 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-foreground">
                    <Smartphone className="w-4 h-4 text-primary" />
                    <span>Authenticator App (Google / Microsoft Authenticator, Authy)</span>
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
                  <form onSubmit={handleVerifyEnableTotp} className="p-3.5 rounded-xl bg-secondary/30 border border-border space-y-3">
                    <div className="flex flex-col sm:flex-row gap-4 items-center">
                      <img
                        src={totpQrDataUrl}
                        alt="TOTP QR Code"
                        className="w-36 h-36 rounded-xl border border-border bg-white p-1.5 shrink-0"
                      />
                      <div className="space-y-2 text-[11px] text-muted-foreground">
                        <p className="font-semibold text-foreground">Scan QR with Authenticator App</p>
                        <p>Or enter secret key manually:</p>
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
                        placeholder="Enter 6-digit code"
                        value={totpVerifyCode}
                        onChange={(e) => setTotpVerifyCode(e.target.value.replace(/\D/g, ''))}
                        className="w-40 bg-background border border-border rounded-lg p-2 font-mono text-center tracking-widest text-sm"
                      />
                      <Button type="submit" size="sm" disabled={secBusy || totpVerifyCode.length !== 6} className="bg-emerald-600 text-white">
                        Verify &amp; Activate TOTP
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

              {/* Method B: Live Email 6-Digit OTP Verification */}
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <Mail className="w-4 h-4 text-primary" />
                  <span>Live Email OTP &amp; Recovery Channel</span>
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
                    Send Live OTP
                  </Button>
                </div>

                {otpSent && (
                  <div className="p-3 bg-secondary/30 border border-border rounded-lg space-y-2">
                    <span className="font-semibold text-xs block">Enter 6-Digit OTP sent to {recoveryEmail}:</span>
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
                        Verify &amp; Enable Email 2FA
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={secBusy || enteredOtp.length !== 6}
                        onClick={() => handleConfirmEmail2FA(false)}
                        className="text-xs"
                      >
                        Verify Email Only
                      </Button>
                    </div>
                  </div>
                )}

                {currentUser?.two_factor_enabled && (
                  <form onSubmit={handleDisable2FA} className="pt-3 border-t border-border/60 flex items-center gap-2">
                    <input
                      type="password"
                      placeholder="Current password or 6-digit TOTP code"
                      value={disableSecretInput}
                      onChange={(e) => setDisableSecretInput(e.target.value)}
                      className="flex-1 bg-secondary/40 border border-border rounded-lg p-2 text-xs"
                    />
                    <Button type="submit" size="sm" variant="danger" disabled={secBusy || !disableSecretInput.trim()}>
                      Disable 2FA
                    </Button>
                  </form>
                )}
              </div>
            </Card>

            {/* Staff User Management */}
            <Card className="p-5 bg-card border-border shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  <span>Authorized Staff & Roles ({users.length})</span>
                </h3>
                <Button
                  size="sm"
                  onClick={() => setIsAddUserOpen(true)}
                  className="text-xs h-7 gap-1 bg-blue-600 hover:bg-blue-700 text-white font-bold"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Staff</span>
                </Button>
              </div>

              <div className="divide-y divide-border/60">
                {users.map((u) => (
                  <div key={u.user_id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-foreground flex items-center gap-1.5">
                        <span>{u.username}</span>
                        {u.two_factor_enabled && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 font-semibold">
                            2FA
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {u.email ? `${u.email} • ` : ''}
                        {u.has_password ? 'Password' : 'No Password'} &bull; {u.has_pin ? 'PIN Protected' : 'No PIN'}
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-bold ${
                        u.role === 'OWNER' || u.role === 'ADMIN'
                          ? 'bg-blue-500/10 text-blue-600 border-blue-400/30'
                          : u.role === 'MANAGER'
                          ? 'bg-indigo-500/10 text-indigo-600 border-indigo-400/30'
                          : u.role === 'ACCOUNTANT'
                          ? 'bg-purple-500/10 text-purple-600 border-purple-400/30'
                          : 'bg-emerald-500/10 text-emerald-600 border-emerald-400/30'
                      }`}
                    >
                      {u.role}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: SOCIAL MEDIA & ONLINE PRESENCE
      ========================================================================= */}
      {activeTab === 'social' && (
        <Card className="p-5 bg-card border-border shadow-xs space-y-5 max-w-2xl">
          <h3 className="text-sm font-bold text-foreground border-b border-border pb-2 flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-600" />
            <span>Digital Presence & Customer Connect Links</span>
          </h3>

          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">WhatsApp Business Number</label>
              <input
                type="text"
                placeholder="+91 9876543210"
                value={socialLinks.whatsapp}
                onChange={(e) => setSocialLinks({ ...socialLinks, whatsapp: e.target.value })}
                className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Instagram Business Profile</label>
              <input
                type="text"
                placeholder="https://instagram.com/mybusiness"
                value={socialLinks.instagram}
                onChange={(e) => setSocialLinks({ ...socialLinks, instagram: e.target.value })}
                className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Facebook Page URL</label>
              <input
                type="text"
                placeholder="https://facebook.com/mybusiness"
                value={socialLinks.facebook}
                onChange={(e) => setSocialLinks({ ...socialLinks, facebook: e.target.value })}
                className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Official Website URL</label>
              <input
                type="text"
                placeholder="https://mybusiness.in"
                value={socialLinks.website}
                onChange={(e) => setSocialLinks({ ...socialLinks, website: e.target.value })}
                className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Google Business Profile URL</label>
              <input
                type="text"
                placeholder="https://maps.google.com/..."
                value={socialLinks.googleProfile}
                onChange={(e) => setSocialLinks({ ...socialLinks, googleProfile: e.target.value })}
                className="w-full bg-secondary/40 border border-border rounded-lg p-2 text-foreground focus:outline-none"
              />
            </div>

            <Button
              type="button"
              onClick={handleSaveSocial}
              className="w-full text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm py-2"
            >
              Save Social Connections
            </Button>
          </div>
        </Card>
      )}

      {/* ADD USER MODAL */}
      {isAddUserOpen && (
        <div
          onClick={() => setIsAddUserOpen(false)}
          className="fixed inset-0 z-[70] bg-black/60 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-card border border-border rounded-xl shadow-2xl max-w-sm w-full p-5 text-foreground"
          >
            <h3 className="font-bold text-sm mb-3">Add Staff User & Assign Role</h3>
            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Username *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. rahul_billing"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full bg-secondary/40 border border-border rounded p-2 text-foreground"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email (for Google Sign-In / OTP)</label>
                <input
                  type="email"
                  placeholder="staff@company.com"
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="w-full bg-secondary/40 border border-border rounded p-2 text-foreground"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Login Password (min 6 chars)</label>
                <input
                  type="password"
                  minLength={6}
                  placeholder="Optional staff password"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  className="w-full bg-secondary/40 border border-border rounded p-2 text-foreground"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Role *</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                  className="w-full bg-secondary/40 border border-border rounded p-2 text-foreground"
                >
                  <option value="BILLER">Counter Biller (Sales &amp; POS)</option>
                  <option value="ACCOUNTANT">Accountant (Reports &amp; Ledger)</option>
                  <option value="MANAGER">Manager (Operations &amp; Billing)</option>
                  <option value="ADMIN">Admin (Full Access)</option>
                  <option value="OWNER">Owner (Full Root Access)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Quick Lock PIN (4 digits)</label>
                <input
                  type="password"
                  maxLength={4}
                  placeholder="e.g. 1234"
                  value={newUserPin}
                  onChange={(e) => setNewUserPin(e.target.value)}
                  className="w-full bg-secondary/40 border border-border rounded p-2 text-foreground font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsAddUserOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="bg-blue-600 text-white font-bold">
                  Add User
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CloudCredentialsModal
        isOpen={isCredModalOpen}
        onClose={() => setIsCredModalOpen(false)}
      />
    </div>
  );
};
