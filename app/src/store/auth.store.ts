import { create } from 'zustand';
import { TwoFactorMethod, User, UserRole } from '../types/user';
import { AppRoute } from './ui.store';

interface Pending2FAChallenge {
  challengeToken: string;
  method: TwoFactorMethod;
  maskedEmail?: string;
}

interface AuthState {
  authInitialized: boolean;
  needsOnboarding: boolean;
  isAuthenticated: boolean;
  hasGoogleOAuthConfigured: boolean;
  smtpConfigured: boolean;
  pending2FA: Pending2FAChallenge | null;

  currentUser: User | null;
  users: User[];
  isLocked: boolean;
  isLoading: boolean;
  error: string | null;

  checkAuthStatus: () => Promise<void>;
  completeOnboarding: (input: {
    username: string;
    email: string;
    password: string;
    rememberDevice?: boolean;
  }) => Promise<boolean>;
  loginWithPassword: (input: {
    identifier: string;
    password: string;
    rememberDevice?: boolean;
  }) => Promise<boolean>;
  loginWithGoogle: (rememberDevice?: boolean) => Promise<boolean>;
  verify2FALogin: (code: string) => Promise<boolean>;
  resend2FAEmailOtp: () => Promise<boolean>;
  cancel2FAChallenge: () => void;
  logout: () => Promise<void>;

  loadUsers: () => Promise<void>;
  switchUser: (user: User, pin?: string) => Promise<boolean>;
  lockScreen: () => void;
  unlockScreen: (pin: string) => Promise<boolean>;
  setUserPin: (userId: number, pin: string | null) => Promise<boolean>;
  setCurrentUser: (user: User) => void;
  canAccessRoute: (route: AppRoute) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  authInitialized: false,
  needsOnboarding: false,
  isAuthenticated: false,
  hasGoogleOAuthConfigured: false,
  smtpConfigured: false,
  pending2FA: null,

  currentUser: null,
  users: [],
  isLocked: false,
  isLoading: false,
  error: null,

  checkAuthStatus: async () => {
    set({ isLoading: true, error: null });
    try {
      const status = await window.api.getAuthStatus();
      const listRes = await window.api.listUsers();
      const users = listRes.success && listRes.users ? listRes.users : [];

      if (status.hasRememberedSession && status.rememberedUser) {
        set({
          authInitialized: true,
          needsOnboarding: false,
          isAuthenticated: true,
          currentUser: status.rememberedUser,
          users,
          hasGoogleOAuthConfigured: status.hasGoogleOAuthConfigured,
          smtpConfigured: status.smtpConfigured,
          isLoading: false,
        });
        return;
      }

      set({
        authInitialized: true,
        needsOnboarding: status.needsOnboarding,
        isAuthenticated: false,
        currentUser: null,
        users,
        hasGoogleOAuthConfigured: status.hasGoogleOAuthConfigured,
        smtpConfigured: status.smtpConfigured,
        isLoading: false,
      });
    } catch (err: any) {
      set({
        authInitialized: true,
        isAuthenticated: false,
        isLoading: false,
        error: err.message || 'Failed to inspect security status.',
      });
    }
  },

  completeOnboarding: async (input) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.completeOnboarding(input);
      if (res.success && res.user) {
        await get().loadUsers();
        set({
          needsOnboarding: false,
          isAuthenticated: true,
          currentUser: res.user,
          pending2FA: null,
          isLoading: false,
          error: null,
        });
        return true;
      }
      set({ isLoading: false, error: res.error || 'Failed to complete onboarding.' });
      return false;
    } catch (err: any) {
      set({ isLoading: false, error: err.message || 'Onboarding failed.' });
      return false;
    }
  },

  loginWithPassword: async (input) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.loginWithPassword(input);
      if (res.success && res.requires2FA && res.challengeToken) {
        set({
          pending2FA: {
            challengeToken: res.challengeToken,
            method: res.twoFactorMethod || 'TOTP',
            maskedEmail: res.maskedEmail,
          },
          isLoading: false,
          error: null,
        });
        return true;
      }
      if (res.success && res.user) {
        await get().loadUsers();
        set({
          isAuthenticated: true,
          needsOnboarding: false,
          currentUser: res.user,
          pending2FA: null,
          isLoading: false,
          error: null,
        });
        return true;
      }
      set({ isLoading: false, error: res.error || 'Login failed.' });
      return false;
    } catch (err: any) {
      set({ isLoading: false, error: err.message || 'Login failed.' });
      return false;
    }
  },

  loginWithGoogle: async (rememberDevice = true) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.loginWithGoogle(rememberDevice);
      if (res.success && res.requires2FA && res.challengeToken) {
        set({
          pending2FA: {
            challengeToken: res.challengeToken,
            method: res.twoFactorMethod || 'TOTP',
            maskedEmail: res.maskedEmail,
          },
          isLoading: false,
          error: null,
        });
        return true;
      }
      if (res.success && res.user) {
        await get().loadUsers();
        set({
          isAuthenticated: true,
          needsOnboarding: false,
          currentUser: res.user,
          pending2FA: null,
          isLoading: false,
          error: null,
        });
        return true;
      }
      set({ isLoading: false, error: res.error || 'Google Sign-In failed.' });
      return false;
    } catch (err: any) {
      set({ isLoading: false, error: err.message || 'Google Sign-In failed.' });
      return false;
    }
  },

  verify2FALogin: async (code) => {
    const challenge = get().pending2FA;
    if (!challenge) return false;
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.verify2FALogin({
        challengeToken: challenge.challengeToken,
        code,
      });
      if (res.success && res.user) {
        await get().loadUsers();
        set({
          isAuthenticated: true,
          currentUser: res.user,
          pending2FA: null,
          isLoading: false,
          error: null,
        });
        return true;
      }
      set({ isLoading: false, error: res.error || 'Invalid 2FA verification code.' });
      return false;
    } catch (err: any) {
      set({ isLoading: false, error: err.message || '2FA verification failed.' });
      return false;
    }
  },

  resend2FAEmailOtp: async () => {
    const challenge = get().pending2FA;
    if (!challenge) return false;
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.resend2FAEmailOtp(challenge.challengeToken);
      set({ isLoading: false, error: res.success ? null : res.error || 'Failed to resend OTP.' });
      return res.success;
    } catch (err: any) {
      set({ isLoading: false, error: err.message || 'Failed to resend OTP.' });
      return false;
    }
  },

  cancel2FAChallenge: () => set({ pending2FA: null, error: null }),

  logout: async () => {
    try {
      await window.api.logoutSession();
    } catch {
      // ignore
    }
    set({
      isAuthenticated: false,
      currentUser: null,
      pending2FA: null,
      isLocked: false,
      error: null,
    });
  },

  loadUsers: async () => {
    try {
      const res = await window.api.listUsers();
      if (res.success && res.users) {
        const current = get().currentUser;
        const refreshedCurrent = current
          ? res.users.find((u) => u.user_id === current.user_id) || current
          : null;
        set({
          users: res.users,
          currentUser: refreshedCurrent,
        });
      }
    } catch (err: any) {
      set({ error: err.message });
    }
  },

  switchUser: async (user: User, pin?: string) => {
    if (user.has_pin) {
      if (!pin) return false;
      const verifyRes = await window.api.verifyUserPin(user.user_id, pin);
      if (!verifyRes.isValid) return false;
    }
    set({ currentUser: user, isLocked: false });
    return true;
  },

  lockScreen: () => set({ isLocked: true }),

  unlockScreen: async (pin: string) => {
    const { currentUser } = get();
    if (!currentUser) return false;

    if (!currentUser.has_pin) {
      set({ isLocked: false });
      return true;
    }

    const verifyRes = await window.api.verifyUserPin(currentUser.user_id, pin);
    if (verifyRes.isValid) {
      set({ isLocked: false });
      return true;
    }
    return false;
  },

  setUserPin: async (userId: number, pin: string | null) => {
    const res = await window.api.setUserPin(userId, pin);
    if (res.success) {
      await get().loadUsers();
      return true;
    }
    return false;
  },

  setCurrentUser: (user: User) => set({ currentUser: user }),

  canAccessRoute: (route: AppRoute) => {
    const { currentUser } = get();
    if (!currentUser) return false;

    const role: UserRole = currentUser.role;
    if (role === 'OWNER' || role === 'ADMIN' || role === 'MANAGER') return true;

    if (role === 'ACCOUNTANT') {
      return route !== 'settings' && route !== 'my-company';
    }

    if (role === 'BILLER') {
      const allowedPrefixes = [
        'dashboard',
        'pos',
        'sales',
        'parties',
        'items',
        'purchases',
        'warehouses',
        'batch-serial',
      ];
      return allowedPrefixes.some((p) => route === p || route.startsWith(`${p}-`));
    }

    return false;
  },
}));
