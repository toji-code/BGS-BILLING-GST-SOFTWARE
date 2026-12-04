import { create } from 'zustand';
import { TwoFactorMethod, User } from '../types/user';
import { AppRoute } from './ui.store';
import { canRoleAccessRoute, getDefaultRouteForRole } from '../utils/role-permissions';
import { useUIStore } from './ui.store';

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
  startupSuggestedUser: User | null;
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
  loginWithQuickUser: (input: {
    userId: number;
    passwordOrPin?: string;
    rememberDevice?: boolean;
  }) => Promise<boolean>;
  loginWithGoogle: (rememberDevice?: boolean) => Promise<boolean>;
  verify2FALogin: (code: string) => Promise<boolean>;
  resend2FAEmailOtp: () => Promise<boolean>;
  cancel2FAChallenge: () => void;
  logout: () => Promise<void>;

  loadUsers: (includeInactive?: boolean) => Promise<void>;
  switchUser: (user: User, secretOrPin?: string) => Promise<boolean>;
  lockScreen: () => void;
  unlockScreen: (pin: string) => Promise<boolean>;
  setUserPin: (userId: number, pin: string | null, ownerPassword?: string) => Promise<boolean>;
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
  startupSuggestedUser: null,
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
        const remembered = status.rememberedUser;
        set({
          authInitialized: true,
          needsOnboarding: false,
          isAuthenticated: true,
          currentUser: remembered,
          startupSuggestedUser: status.startupSuggestedUser || remembered,
          users,
          hasGoogleOAuthConfigured: status.hasGoogleOAuthConfigured,
          smtpConfigured: status.smtpConfigured,
          isLoading: false,
        });
        const ui = useUIStore.getState();
        if (!canRoleAccessRoute(remembered.role, ui.currentRoute)) {
          ui.setCurrentRoute(getDefaultRouteForRole(remembered.role));
        }
        return;
      }

      set({
        authInitialized: true,
        needsOnboarding: status.needsOnboarding,
        isAuthenticated: false,
        currentUser: null,
        startupSuggestedUser: status.startupSuggestedUser || null,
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
        const ui = useUIStore.getState();
        if (!canRoleAccessRoute(res.user.role, ui.currentRoute)) {
          ui.setCurrentRoute(getDefaultRouteForRole(res.user.role));
        }
        return true;
      }
      set({ isLoading: false, error: res.error || 'Login failed.' });
      return false;
    } catch (err: any) {
      set({ isLoading: false, error: err.message || 'Login failed.' });
      return false;
    }
  },

  loginWithQuickUser: async (input) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.loginWithQuickUser(input);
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
        const ui = useUIStore.getState();
        if (!canRoleAccessRoute(res.user.role, ui.currentRoute)) {
          ui.setCurrentRoute(getDefaultRouteForRole(res.user.role));
        }
        return true;
      }
      set({ isLoading: false, error: res.error || 'Quick sign-in failed.' });
      return false;
    } catch (err: any) {
      set({ isLoading: false, error: err.message || 'Quick sign-in failed.' });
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
        const ui = useUIStore.getState();
        if (!canRoleAccessRoute(res.user.role, ui.currentRoute)) {
          ui.setCurrentRoute(getDefaultRouteForRole(res.user.role));
        }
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

  loadUsers: async (includeInactive = false) => {
    try {
      const res = await window.api.listUsers(includeInactive);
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

  switchUser: async (user: User, secretOrPin?: string) => {
    try {
      const res = await window.api.switchActiveUser({
        userId: user.user_id,
        secretOrPin,
      });
      if (!res.success || !res.user) {
        set({ error: res.error || 'Unable to switch user.' });
        return false;
      }
      const nextUser = res.user;
      set({ currentUser: nextUser, isLocked: false, error: null });
      const ui = useUIStore.getState();
      if (!canRoleAccessRoute(nextUser.role, ui.currentRoute)) {
        ui.setCurrentRoute(getDefaultRouteForRole(nextUser.role));
      }
      return true;
    } catch (err: any) {
      set({ error: err.message || 'Unable to switch user.' });
      return false;
    }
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

  setUserPin: async (userId: number, pin: string | null, ownerPassword?: string) => {
    const res = await window.api.setUserPin(userId, pin, ownerPassword);
    if (res.success) {
      await get().loadUsers();
      set({ error: null });
      return true;
    }
    set({ error: res.error || 'Could not update user PIN.' });
    return false;
  },

  setCurrentUser: (user: User) => set({ currentUser: user }),

  canAccessRoute: (route: AppRoute) => {
    const { currentUser } = get();
    if (!currentUser) return false;
    return canRoleAccessRoute(currentUser.role, route);
  },
}));
