import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Shield,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { CanonicalUserRole, User } from '../../types/user';
import { ROLE_METADATA_MAP } from '../../utils/role-permissions';

interface AddEditStaffUserModalProps {
  isOpen: boolean;
  editingUser: User | null;
  defaultRole?: CanonicalUserRole;
  actorRole: CanonicalUserRole;
  onClose: () => void;
  onSaved: (savedUser: User) => void;
}

const ASSIGNABLE_ROLES: CanonicalUserRole[] = ['COUNTER_BILLER', 'ACCOUNTANT', 'MANAGER'];

export const AddEditStaffUserModal: React.FC<AddEditStaffUserModalProps> = ({
  isOpen,
  editingUser,
  defaultRole = 'COUNTER_BILLER',
  actorRole,
  onClose,
  onSaved,
}) => {
  const isEditingOwner = editingUser?.role === 'OWNER';

  const [role, setRole] = useState<CanonicalUserRole>(defaultRole);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [counterTerminalName, setCounterTerminalName] = useState('');
  const [requirePassword, setRequirePassword] = useState<boolean>(defaultRole !== 'COUNTER_BILLER');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [pin, setPin] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setPassword('');
    setPin('');
    setShowPwd(false);

    if (editingUser) {
      setRole(editingUser.role);
      setUsername(editingUser.username);
      setEmail(editingUser.email || '');
      setCounterTerminalName(editingUser.counter_terminal_name || '');
      setRequirePassword(editingUser.role === 'COUNTER_BILLER' ? Boolean(editingUser.require_password) : true);
      setIsActive(editingUser.is_active !== 0);
    } else {
      const startRole =
        actorRole === 'MANAGER' && defaultRole === 'MANAGER' ? 'COUNTER_BILLER' : defaultRole;
      setRole(startRole === 'OWNER' ? 'MANAGER' : startRole);
      setUsername('');
      setEmail('');
      setCounterTerminalName('');
      setRequirePassword(startRole !== 'COUNTER_BILLER');
      setIsActive(true);
    }
  }, [isOpen, editingUser, defaultRole, actorRole]);

  if (!isOpen) return null;

  const availableRoles =
    actorRole === 'OWNER'
      ? ASSIGNABLE_ROLES
      : ASSIGNABLE_ROLES.filter((r) => r !== 'MANAGER');

  const handleSelectRole = (nextRole: CanonicalUserRole) => {
    setRole(nextRole);
    if (nextRole !== 'COUNTER_BILLER') {
      setRequirePassword(true);
    } else if (!editingUser || editingUser.role !== 'COUNTER_BILLER') {
      setRequirePassword(false);
      setPassword('');
    }
  };

  const roleMeta = ROLE_METADATA_MAP[role];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (username.trim().length < 2) {
      setError('Full name / username must be at least 2 characters.');
      return;
    }

    const effectiveReqPwd = role === 'COUNTER_BILLER' ? requirePassword : true;
    const minLen = role === 'COUNTER_BILLER' ? 4 : 6;
    if (!editingUser && effectiveReqPwd && password.trim().length < minLen) {
      setError(`Password (minimum ${minLen} characters) is required for ${roleMeta.label}.`);
      return;
    }
    if (editingUser && effectiveReqPwd && !editingUser.has_password && password.trim().length < minLen) {
      setError(`Set a password (minimum ${minLen} characters) when enabling password protection.`);
      return;
    }
    if (password.trim().length > 0 && password.trim().length < minLen) {
      setError(`Password must be at least ${minLen} characters.`);
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        username: username.trim(),
        email: email.trim() || undefined,
        role: isEditingOwner ? 'OWNER' : role,
        require_password: effectiveReqPwd,
        counter_terminal_name: counterTerminalName.trim(),
        is_active: isEditingOwner ? 1 : isActive ? 1 : 0,
      };
      if (password.trim().length > 0) {
        payload.password = password.trim();
      }
      if (pin.trim().length > 0) {
        payload.pin = pin.trim();
      }

      const res = editingUser
        ? await window.api.updateUser(editingUser.user_id, payload)
        : await window.api.createUser(payload);

      if (!res.success || !res.user) {
        setError(res.error || 'Failed to save staff account.');
        return;
      }

      onSaved(res.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error saving user account.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-card border border-border rounded-2xl shadow-2xl overflow-hidden text-foreground max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-border bg-secondary/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {editingUser ? `Edit User: ${editingUser.username}` : 'Create Staff Account & Role'}
              </h3>
              <p className="text-[11px] text-muted-foreground">
                Role permissions are enforced identically across Sidebar, Router, POS, and IPC database endpoints
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 font-medium">
              {error}
            </div>
          )}

          {/* Role Selector Cards */}
          {!isEditingOwner ? (
            <div className="space-y-2">
              <label className="block font-bold text-foreground">1. Select Role Tier *</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {availableRoles.map((rKey) => {
                  const meta = ROLE_METADATA_MAP[rKey];
                  const active = role === rKey;
                  return (
                    <button
                      key={rKey}
                      type="button"
                      onClick={() => handleSelectRole(rKey)}
                      className={`p-3 rounded-xl border text-left transition-all flex flex-col gap-1 ${
                        active
                          ? 'border-primary bg-primary/10 ring-1 ring-primary shadow-xs'
                          : 'border-border bg-secondary/20 hover:bg-secondary/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground">{meta.label}</span>
                        {rKey === 'COUNTER_BILLER' ? (
                          <Zap className="w-3.5 h-3.5 text-amber-500" />
                        ) : (
                          <Shield className="w-3.5 h-3.5 text-primary" />
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground leading-snug">{meta.passwordPolicy}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-red-600" />
                <div>
                  <div className="font-bold text-foreground">Master Owner Account (Singleton)</div>
                  <div className="text-[11px] text-muted-foreground">Unrestricted proprietor access across all modules &amp; forensic logs</div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white">OWNER</span>
            </div>
          )}

          {/* Live Role Permission Checklist */}
          <div className="p-3.5 rounded-xl border border-border bg-secondary/25 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Allowed Modules
              </div>
              {roleMeta.allowedModules.map((item) => (
                <div key={item} className="flex items-start gap-1.5 text-[11px] text-foreground">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Strictly Locked
              </div>
              {roleMeta.lockedModules.length === 0 ? (
                <div className="text-[11px] text-muted-foreground">None — full master access</div>
              ) : (
                roleMeta.lockedModules.map((item) => (
                  <div key={item} className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                    <Lock className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Account Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Full Name / Username *</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={
                  role === 'COUNTER_BILLER'
                    ? 'e.g. Counter Biller 1'
                    : role === 'ACCOUNTANT'
                      ? 'e.g. Accountant Priya'
                      : 'e.g. Store Manager Ravi'
                }
                className="w-full px-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">
                Email / Login ID {role === 'COUNTER_BILLER' ? '(Optional)' : '(Recommended)'}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@company.com"
                className="w-full px-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">Counter / Desk Terminal Label</label>
              <input
                type="text"
                value={counterTerminalName}
                onChange={(e) => setCounterTerminalName(e.target.value)}
                placeholder="e.g. Counter 1 - Ground Floor"
                className="w-full px-3 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {!isEditingOwner && (
              <div className="flex items-center justify-between p-2.5 rounded-xl border border-border bg-background mt-4 sm:mt-0">
                <div>
                  <div className="font-semibold">Account Status</div>
                  <div className="text-[10px] text-muted-foreground">
                    {isActive ? 'Active & able to sign in' : 'Suspended (blocked from login)'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-primary cursor-pointer"
                />
              </div>
            )}
          </div>

          {/* Smart Password Policy */}
          <div className="p-3.5 rounded-xl border border-border bg-secondary/20 space-y-3">
            {role === 'COUNTER_BILLER' && (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-foreground flex items-center gap-2">
                    <span>Require Password on Login</span>
                    {!requirePassword && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                        1-Click Passwordless Counter Login Enabled
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Leave OFF for fastest 1-click counter handover, or turn ON to assign an optional password.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={requirePassword}
                  onChange={(e) => setRequirePassword(e.target.checked)}
                  className="w-4 h-4 accent-primary cursor-pointer shrink-0"
                />
              </div>
            )}

            {(role !== 'COUNTER_BILLER' || requirePassword) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    {editingUser?.has_password ? 'New Password (leave blank to keep current)' : 'Login Password *'}
                  </label>
                  <div className="relative">
                    <input
                      type={showPwd ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={role === 'COUNTER_BILLER' ? 'Min 4 chars' : 'Min 6 chars'}
                      className="w-full pl-3 pr-9 py-2 rounded-xl bg-background border border-border focus:outline-none focus:ring-2 focus:ring-primary"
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

                {isEditingOwner && (
                  <div>
                    <label className="block font-semibold mb-1 flex items-center gap-1">
                      <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                      <span>Quick Master PIN (4-6 digits, optional)</span>
                    </label>
                    <input
                      type="password"
                      maxLength={6}
                      inputMode="numeric"
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                      placeholder={editingUser?.has_pin ? '•••• (keep or enter new)' : 'e.g. 1234'}
                      className="w-full px-3 py-2 rounded-xl bg-background border border-border font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={saving} className="font-bold bg-primary text-primary-foreground">
              {saving ? 'Saving...' : editingUser ? 'Save Account Changes' : `Create ${roleMeta.label}`}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
