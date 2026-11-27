import { create } from 'zustand';
import { DashboardMetrics } from '../types/reports';

interface DashboardState {
  metrics: DashboardMetrics | null;
  loading: boolean;
  error?: string;
  loadMetrics: () => Promise<void>;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  metrics: null,
  loading: false,

  loadMetrics: async () => {
    set({ loading: true, error: undefined });
    try {
      const res = await window.api.getDashboardMetrics();
      if (res.success && res.data) {
        set({ metrics: res.data, loading: false });
      } else {
        set({ error: res.error, loading: false });
      }
    } catch (err: any) {
      set({ error: err.message, loading: false });
    }
  },
}));
