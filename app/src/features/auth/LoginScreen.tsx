import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  User as UserIcon,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Settings2,
  Eye,
  EyeOff,
  Smartphone,
  Zap,
  Shield,
  Users,
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { Button } from '../../components/ui/button';
import { CloudCredentialsModal } from '../sync-backup/CloudCredentialsModal';
import { User } from '../../types/user';
import { ROLE_METADATA_MAP } from '../../utils/role-permissions';

type ScreenMode = 'login' | 'forgot' | 'reset';

export const LoginScreen: React.FC = () => {
  const {
    needsOnboarding,
    pending2FA,
    users,
    startupSuggestedUser,
    isLoading,
    error,
    checkAuthStatus,
    completeOnboarding,
    loginWithPassword,
    loginWithQuickUser,
    loginWithGoogle,
    verify2FALogin,
    resend2FAEmailOtp,
    cancel2FAChallenge,
  } = useAuthStore();

  const [mode, setMode] = useState<ScreenMode>('login');
  const [isCredModalOpen, setIsCredModalOpen] = useState(false);
  const [selectedQuickUser, setSelectedQuickUser] = useState<User | null>(null);
  const [quickSecret, setQuickSecret] = useState('');

  useEffect(() => {
    if (
      startupSuggestedUser &&
      !selectedQuickUser &&
      (startupSuggestedUser.role !== 'COUNTER_BILLER' || startupSuggestedUser.require_password || startupSuggestedUser.has_pin)
    ) {
      setSelectedQuickUser(startupSuggestedUser);
    }
  }, [startupSuggestedUser, selectedQuickUser]);

  // Onboarding state
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirm, setAdminConfirm] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [showPwd, setShowPwd] = useState(false);

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberDevice, setRememberDevice] = useState(true);

  // 2FA state
  const [twoFaCode, setTwoFaCode] = useState('');
  const [resendInfo, setResendInfo] = useState<string | null>(null);

  // Password recovery state
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetCredType, setResetCredType] = useState<'PASSWORD' | 'PIN_4' | 'PIN_6'>('PASSWORD');
  const [resetNewPwd, setResetNewPwd] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const getPasswordStrength = (pwd: string) => {
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
    if (/\d/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
  };

  const pwdStrength = getPasswordStrength(adminPassword);

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (adminPassword !== adminConfirm) {
      setLocalError('Passwords do not match.');
      return;
    }
    if (adminPassword.length < 8) {
      setLocalError('Master password must be at least 8 characters long.');
      return;
    }
    await completeOnboarding({
      username: adminName,
      email: adminEmail,
      password: adminPassword,
      rememberDevice,
    });
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    await loginWithPassword({ identifier, password, rememberDevice });
  };

  const handleQuickCardClick = async (u: User) => {
    setLocalError(null);
    if (u.role === 'COUNTER_BILLER' && !u.require_password) {
      setSelectedQuickUser(null);
      setQuickSecret('');
      await loginWithQuickUser({ userId: u.user_id, rememberDevice });
      return;
    }
    setSelectedQuickUser(u);
    setQuickSecret('');
  };

  const handleQuickSecretSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuickUser) return;
    setLocalError(null);
    await loginWithQuickUser({
      userId: selectedQuickUser.user_id,
      passwordOrPin: quickSecret,
      rememberDevice,
    });
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    await verify2FALogin(twoFaCode);
  };

  const handleSendResetOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetMessage(null);
    setResetLoading(true);
    try {
      const targetEmail = resetEmail.trim();
      const res = await window.api.sendPasswordResetOtp(targetEmail);
      if (res.success) {
        const dest = res.maskedEmail || targetEmail;
        const via = res.provider ? ` via ${res.provider === 'gmail' ? 'Gmail' : 'SMTP'}` : '';
        setResetMessage(`✓ 6-digit OTP sent to ${dest}${via}. Expires in 10 minutes.`);
        setMode('reset');
      } else {
        setLocalError(res.error || 'Failed to dispatch password reset OTP.');
      }
    } catch (err: any) {
      setLocalError(err.message || 'Error sending password reset OTP.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetLoading(true);
    try {
      const res = await window.api.resetPasswordWithOtp({
        email: resetEmail.trim(),
        otp: resetOtp.replace(/[\s]+/g, '').trim(),
        newPassword: resetNewPwd,
        credentialType: resetCredType,
      });
      if (res.success) {
        setResetMessage('Login credential updated successfully! Sign in with your new credential.');
        setMode('login');
        if (resetEmail.trim()) setIdentifier(resetEmail.trim());
        setPassword('');
        setResetOtp('');
        setResetNewPwd('');
      } else {
        setLocalError(res.error || 'Password reset failed.');
      }
    } catch (err: any) {
      setLocalError(err.message || 'Password reset failed.');
    } finally {
      setResetLoading(false);
    }
  };

  const activeError = localError || error;
  const showQuickStaffGrid = !pending2FA && !needsOnboarding && mode === 'login' && users.length > 0;

  return (
    <div className="min-h-screen w-screen bg-gradient-to-br from-[#0B132B] via-[#0F172A] to-[#050816] flex items-center justify-center p-4 text-foreground select-none">
      <div
        className={`w-full ${
          showQuickStaffGrid ? 'max-w-4xl' : 'max-w-md'
        } bg-card border border-border rounded-3xl shadow-2xl overflow-hidden transition-all`}
      >
        {/* Top Brand Header */}
        <div className="px-7 pt-7 pb-5 border-b border-border bg-secondary/20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-600 text-white flex items-center justify-center shadow-lg shadow-red-600/25">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-foreground">BGS Billing &amp; Accounting</h1>
              <p className="text-[11px] text-muted-foreground">
                {pending2FA
                  ? 'Two-Factor Security Verification'
                  : needsOnboarding
                  ? 'Initial Master Admin Setup'
                  : mode === 'forgot' || mode === 'reset'
                  ? 'Account Recovery via Gmail OTP'
                  : 'Encrypted Workspace Sign-In'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCredModalOpen(true)}
            title="Configure Google OAuth 2.0 & SMTP Mailer"
            className="p-2 rounded-xl border border-border bg-background hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>

        <div className="p-7 space-y-5">
          {activeError && (
            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{activeError}</span>
            </div>
          )}

          {resetMessage && (
            <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resetMessage}</span>
            </div>
          )}

          {/* STATE 1: 2FA VERIFICATION GATE */}
          {pending2FA ? (
            <form onSubmit={handleVerify2FA} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border flex items-start gap-3 text-xs">
                {pending2FA.method === 'TOTP' ? (
                  <Smartphone className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                ) : (
                  <Mail className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold text-foreground">
                    {pending2FA.method === 'BOTH'
                      ? '2FA Verification Required (Authenticator or Email OTP)'
                      : pending2FA.method === 'TOTP'
                      ? 'Authenticator App Code Required'
                      : 'Email Verification Code Sent'}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {pending2FA.method === 'BOTH'
                      ? `Enter EITHER your 6-digit Authenticator App code OR the Email OTP sent to ${pending2FA.maskedEmail || 'your inbox'}.`
                      : pending2FA.method === 'TOTP'
                      ? 'Open Google Authenticator / Microsoft Authenticator / Authy and enter your 6-digit rolling code.'
                      : `Enter the live 6-digit OTP emailed to ${pending2FA.maskedEmail || 'your inbox'}.`}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">6-Digit Security Code</label>
                <input
                  type="text"
                  autoFocus
                  required
                  maxLength={6}
                  inputMode="numeric"
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full py-3 px-4 text-center text-2xl font-mono font-bold tracking-[0.5em] rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {resendInfo && (
                <p className="text-[11px] text-emerald-600 text-center font-medium">{resendInfo}</p>
              )}

              <Button type="submit" disabled={isLoading || twoFaCode.length !== 6} className="w-full h-11 font-bold">
                {isLoading ? 'Verifying...' : 'Verify & Unlock Workspace'}
              </Button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    cancel2FAChallenge();
                    setTwoFaCode('');
                    setResendInfo(null);
                  }}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Login</span>
                </button>

                {(pending2FA.method === 'EMAIL' || pending2FA.method === 'BOTH') && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={async () => {
                      const ok = await resend2FAEmailOtp();
                      if (ok) setResendInfo('Fresh 6-digit OTP dispatched to your inbox.');
                    }}
                    className="text-primary font-semibold hover:underline"
                  >
                    Resend Email OTP
                  </button>
                )}
              </div>
            </form>
          ) : needsOnboarding ? (
            /* STATE 2: FIRST-RUN ADMIN ONBOARDING */
            <div className="space-y-4">
              <form onSubmit={handleOnboardingSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Owner / Admin Full Name *</label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="e.g. Aditya Sharma"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Admin / Recovery Email *</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      placeholder="owner@gmail.com"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Master Password (min 8 characters) *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Strong password"
                      className="w-full pl-9 pr-9 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(!showPwd)}
                      className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                    >
                      {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1 mt-1.5">
                    {[1, 2, 3, 4].map((lvl) => (
                      <div
                        key={lvl}
                        className={`h-1 rounded-full transition-colors ${
                          pwdStrength >= lvl
                            ? pwdStrength <= 1
                              ? 'bg-rose-500'
                              : pwdStrength === 2
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                            : 'bg-border'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Confirm Password *</label>
                  <input
                    type={showPwd ? 'text' : 'password'}
                    required
                    value={adminConfirm}
                    onChange={(e) => setAdminConfirm(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-1 text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={rememberDevice}
                    onChange={(e) => setRememberDevice(e.target.checked)}
                    className="rounded border-border"
                  />
                  <span>Remember this device for 7 days (OS DPAPI vault)</span>
                </label>

                <Button type="submit" disabled={isLoading} className="w-full h-10 font-bold bg-red-600 hover:bg-red-700 text-white">
                  {isLoading ? 'Securing Vault...' : 'Create Master Admin Account'}
                </Button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-border" />
                <span className="shrink mx-3 text-[10px] uppercase font-bold text-muted-foreground">OR</span>
                <div className="flex-grow border-t border-border" />
              </div>

              <button
                type="button"
                disabled={isLoading}
                onClick={() => loginWithGoogle(rememberDevice)}
                className="w-full h-10 px-4 rounded-xl border border-border bg-background hover:bg-secondary text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <KeyRound className="w-4 h-4 text-blue-600" />
                <span>Continue with Google (OAuth 2.0)</span>
              </button>
            </div>
          ) : mode === 'forgot' ? (
            /* STATE 3A: FORGOT PASSWORD REQUEST OTP */
            <form onSubmit={handleSendResetOtp} className="space-y-4 text-xs">
              <p className="text-muted-foreground leading-relaxed">
                Enter your registered account email or configured Security Recovery Email to receive a 6-digit OTP (or proceed directly if using your offline Master Recovery Key).
              </p>
              <div>
                <label className="block font-semibold mb-1">Registered / Recovery Email *</label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="owner@gmail.com"
                  className="w-full px-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={resetLoading} className="flex-1 h-10 font-bold">
                  {resetLoading ? 'Sending OTP...' : 'Send 6-Digit Recovery OTP'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMode('reset')}
                  className="h-10 text-xs font-semibold"
                >
                  Use Recovery Key
                </Button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  setMode('login');
                }}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </form>
          ) : mode === 'reset' ? (
            /* STATE 3B: VERIFY OTP & SET NEW PASSWORD */
            <form onSubmit={handleConfirmReset} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">6-Digit Email OTP or Master Recovery Key *</label>
                <input
                  type="text"
                  required
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value)}
                  placeholder="000000 or BGS-XXXX-XXXX-XXXX"
                  className="w-full py-2 px-3 rounded-xl bg-background border border-border text-center font-mono text-sm font-bold tracking-wider"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">New Credential Format</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['PASSWORD', 'Password'],
                      ['PIN_4', '4-Digit PIN'],
                      ['PIN_6', '6-Digit PIN'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setResetCredType(val);
                        setResetNewPwd('');
                      }}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold ${
                        resetCredType === val
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-secondary/40 text-muted-foreground border-border'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">
                  {resetCredType === 'PIN_4'
                    ? 'New 4-Digit PIN *'
                    : resetCredType === 'PIN_6'
                    ? 'New 6-Digit PIN *'
                    : 'New Custom Password (min 4 chars) *'}
                </label>
                <input
                  type={resetCredType === 'PASSWORD' ? 'password' : 'text'}
                  inputMode={resetCredType === 'PASSWORD' ? 'text' : 'numeric'}
                  maxLength={resetCredType === 'PIN_4' ? 4 : resetCredType === 'PIN_6' ? 6 : undefined}
                  required
                  value={resetNewPwd}
                  onChange={(e) =>
                    setResetNewPwd(
                      resetCredType === 'PASSWORD' ? e.target.value : e.target.value.replace(/\D/g, '')
                    )
                  }
                  placeholder={
                    resetCredType === 'PIN_4'
                      ? '••••'
                      : resetCredType === 'PIN_6'
                      ? '••••••'
                      : 'Enter new password'
                  }
                  className="w-full py-2 px-3 rounded-xl bg-background border border-border"
                />
              </div>
              <Button type="submit" disabled={resetLoading || !resetOtp.trim() || !resetNewPwd.trim()} className="w-full h-10 font-bold">
                {resetLoading ? 'Updating...' : 'Verify & Reset Login Credential'}
              </Button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            </form>
          ) : (
            /* STATE 4: RETURNING USER SIGN IN + QUICK COUNTER & STAFF GRID */
            <div className={showQuickStaffGrid ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start' : 'space-y-4'}>
              {showQuickStaffGrid && (
                <div className="lg:col-span-6 space-y-3 lg:border-r lg:border-border lg:pr-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-primary" />
                        <span>Quick Counter &amp; Staff Sign-In</span>
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        1-click instant counter access or passworded staff login
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                      {users.length} Users
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
                    {users.map((u) => {
                      const meta = ROLE_METADATA_MAP[u.role] || ROLE_METADATA_MAP.COUNTER_BILLER;
                      const isPasswordlessBiller = u.role === 'COUNTER_BILLER' && !u.require_password;
                      const isSelected = selectedQuickUser?.user_id === u.user_id;
                      return (
                        <button
                          key={u.user_id}
                          type="button"
                          disabled={isLoading}
                          onClick={() => handleQuickCardClick(u)}
                          className={`p-3 rounded-2xl border text-left transition-all flex flex-col gap-1.5 ${
                            isSelected
                              ? 'border-primary bg-primary/10 ring-1 ring-primary'
                              : 'border-border bg-secondary/30 hover:bg-secondary/70 hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-xs text-foreground truncate">{u.username}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              {startupSuggestedUser?.user_id === u.user_id && (
                                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-primary/15 text-primary">
                                  Startup
                                </span>
                              )}
                              {isPasswordlessBiller ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/15 px-1.5 py-0.5 rounded-full shrink-0">
                                  <Zap className="w-2.5 h-2.5" /> 1-Click
                                </span>
                              ) : (
                                <Lock className="w-3 h-3 text-muted-foreground shrink-0" />
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeColor}`}>
                              {meta.label}
                            </span>
                            {u.counter_terminal_name && (
                              <span className="text-[10px] text-muted-foreground truncate">
                                {u.counter_terminal_name}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedQuickUser && (
                    <form
                      onSubmit={handleQuickSecretSubmit}
                      className="p-3 rounded-2xl border border-primary/40 bg-primary/5 space-y-2.5 text-xs animate-in fade-in duration-100"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground flex items-center gap-1.5">
                          <Shield className="w-3.5 h-3.5 text-primary" />
                          Sign in as {selectedQuickUser.username}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedQuickUser(null)}
                          className="text-[11px] text-muted-foreground hover:text-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                      <input
                        type="password"
                        autoFocus
                        required
                        value={quickSecret}
                        onChange={(e) => setQuickSecret(e.target.value)}
                        placeholder={
                          selectedQuickUser.role === 'OWNER'
                            ? 'Enter Master Password or Owner PIN'
                            : 'Enter staff password'
                        }
                        className="w-full px-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <Button type="submit" disabled={isLoading || !quickSecret} className="w-full h-9 text-xs font-bold">
                        {isLoading ? 'Verifying...' : `Unlock ${selectedQuickUser.username}`}
                      </Button>
                    </form>
                  )}
                </div>
              )}

              <div className={showQuickStaffGrid ? 'lg:col-span-6 space-y-4' : 'space-y-4'}>
                <form onSubmit={handleLoginSubmit} className="space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Email or Username *</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        autoFocus={!showQuickStaffGrid}
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="owner@gmail.com or Manager"
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold">Password or Master PIN *</label>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalError(null);
                          setResetMessage(null);
                          setMode('forgot');
                        }}
                        className="text-[11px] text-primary hover:underline font-medium"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5" />
                      <input
                        type={showPwd ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password (or Owner PIN)"
                        className="w-full pl-9 pr-9 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd(!showPwd)}
                        className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                      >
                        {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer pt-1 text-muted-foreground">
                    <input
                      type="checkbox"
                      checked={rememberDevice}
                      onChange={(e) => setRememberDevice(e.target.checked)}
                      className="rounded border-border"
                    />
                    <span>Remember this device for 7 days</span>
                  </label>

                  <Button type="submit" disabled={isLoading} className="w-full h-10 font-bold bg-red-600 hover:bg-red-700 text-white">
                    {isLoading ? 'Authenticating...' : 'Sign In'}
                  </Button>
                </form>

                <div className="relative flex items-center py-0.5">
                  <div className="flex-grow border-t border-border" />
                  <span className="shrink mx-3 text-[10px] uppercase font-bold text-muted-foreground">OR</span>
                  <div className="flex-grow border-t border-border" />
                </div>

                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => loginWithGoogle(rememberDevice)}
                  className="w-full h-10 px-4 rounded-xl border border-border bg-background hover:bg-secondary text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <KeyRound className="w-4 h-4 text-blue-600" />
                  <span>Continue with Google</span>
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setIsCredModalOpen(true)}
                    className="text-[11px] text-muted-foreground hover:text-foreground underline"
                  >
                    Configure Google OAuth Client / SMTP Settings
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <CloudCredentialsModal
        isOpen={isCredModalOpen}
        onClose={() => setIsCredModalOpen(false)}
        onSaved={() => checkAuthStatus()}
      />
    </div>
  );
};
