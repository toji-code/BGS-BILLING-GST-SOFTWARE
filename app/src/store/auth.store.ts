import { create } from 'zustand';
import { User, UserRole } from '../types/user';
import { AppRoute } from './ui.store';

interface AuthState {
  currentUser: User | null;
  users: User[];
  isLocked: boolean;
  isLoading: boolean;
  error: string | null;

  loadUsers: () => Promise<void>;
  switchUser: (user: User, pin?: string) => Promise<boolean>;
  lockScreen: () => void;
  unlockScreen: (pin: string) => Promise<boolean>;
  setUserPin: (userId: number, pin: string | null) => Promise<boolean>;
  canAccessRoute: (route: AppRoute) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  currentUser: {
    user_id: 1,
    username: 'Administrator',
    role: 'ADMIN',
    has_pin: false,
    is_active: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  users: [],
  isLocked: false,
  isLoading: false,
  error: null,

  loadUsers: async () => {
    set({ isLoading: true });
    try {
      const res = await window.api.listUsers();
      if (res.success && res.users) {
        set({
          users: res.users,
          currentUser: get().currentUser || res.users[0] || null,
          isLoading: false,
        });
      } else {
        set({ isLoading: false });
      }
    } catch (err: any) {
      set({ isLoading: false, error: err.message });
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

  canAccessRoute: (route: AppRoute) => {
    const { currentUser } = get();
    if (!currentUser) return false;

    const role: UserRole = currentUser.role;

    if (role === 'ADMIN') return true;

    if (role === 'ACCOUNTANT') {
      // Accountant can access accounting, reports, sales, purchases, banking, parties, items, etc.
      // But not administrative settings or firm profile/RBAC configuration
      return route !== 'settings' && route !== 'my-company';
    }

    if (role === 'BILLER') {
      // Biller is restricted to retail / POS billing and catalog operations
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
