import { create } from 'zustand';
import { DatabaseHealth } from '../types/database';

export type AppRoute =
  | 'dashboard'
  | 'parties'
  | 'items'
  | 'sales'
  | 'pos'
  | 'purchases'
  | 'warehouses'
  | 'batch-serial'
  | 'manufacturing'
  | 'banking'
  | 'accounting'
  | 'reports'
  | 'data-portability'
  | 'settings';

interface UIState {
  theme: 'dark' | 'light';
  sidebarCollapsed: boolean;
  currentRoute: AppRoute;
  isSearchOpen: boolean;
  dbHealth: DatabaseHealth | null;

  toggleTheme: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  toggleSidebar: () => void;
  setCurrentRoute: (route: AppRoute) => void;
  setSearchOpen: (open: boolean) => void;
  fetchDbHealth: () => Promise<void>;
}

export const useUIStore = create<UIState>((set) => ({
  theme: (localStorage.getItem('billing_theme') as 'dark' | 'light') || 'dark',
  sidebarCollapsed: false,
  currentRoute: 'dashboard',
  isSearchOpen: false,
  dbHealth: null,

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('billing_theme', next);
      if (next === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return { theme: next };
    }),

  setTheme: (theme: 'dark' | 'light') => {
    localStorage.setItem('billing_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    set({ theme });
  },

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setCurrentRoute: (route: AppRoute) => set({ currentRoute: route }),
  setSearchOpen: (open: boolean) => set({ isSearchOpen: open }),

  fetchDbHealth: async () => {
    try {
      if (window.api) {
        const health = await window.api.getDbHealth();
        set({ dbHealth: health });
      }
    } catch (err) {
      console.error('Failed to get DB health:', err);
    }
  },
}));
