import { create } from 'zustand';
import {
  BOMHeaderDetail,
  CreateBOMInput,
  ExecuteProductionInput,
  ManufacturingOrder,
} from '../types/manufacturing';

interface ManufacturingState {
  boms: BOMHeaderDetail[];
  selectedBOM: BOMHeaderDetail | null;
  orders: ManufacturingOrder[];
  activeTab: 'recipes' | 'production_runs';
  isBOMModalOpen: boolean;
  editingBOM: BOMHeaderDetail | null;
  isProduceModalOpen: boolean;
  producingBOM: BOMHeaderDetail | null;
  isLoading: boolean;
  error: string | null;

  loadBOMs: () => Promise<void>;
  loadOrders: () => Promise<void>;
  selectBOM: (bom: BOMHeaderDetail | null) => void;
  createBOM: (data: CreateBOMInput) => Promise<boolean>;
  updateBOM: (id: number, data: Partial<CreateBOMInput>) => Promise<boolean>;
  deleteBOM: (id: number) => Promise<boolean>;
  executeProduction: (data: ExecuteProductionInput) => Promise<boolean>;
  setActiveTab: (tab: 'recipes' | 'production_runs') => void;
  openBOMModal: (bom?: BOMHeaderDetail) => void;
  closeBOMModal: () => void;
  openProduceModal: (bom: BOMHeaderDetail) => void;
  closeProduceModal: () => void;
}

export const useManufacturingStore = create<ManufacturingState>((set, get) => ({
  boms: [],
  selectedBOM: null,
  orders: [],
  activeTab: 'recipes',
  isBOMModalOpen: false,
  editingBOM: null,
  isProduceModalOpen: false,
  producingBOM: null,
  isLoading: false,
  error: null,

  loadBOMs: async () => {
    set({ isLoading: true, error: null });
    try {
      const boms = await window.api.listBOMs();
      set({
        boms,
        selectedBOM: get().selectedBOM || (boms.length > 0 ? boms[0] : null),
        isLoading: false,
      });
    } catch (err: any) {
      console.error('[ManufacturingStore] loadBOMs error:', err);
      set({ isLoading: false, error: err.message || 'Failed to load BOM recipes' });
    }
  },

  loadOrders: async () => {
    set({ isLoading: true, error: null });
    try {
      const orders = await window.api.listManufacturingOrders();
      set({ orders, isLoading: false });
    } catch (err: any) {
      console.error('[ManufacturingStore] loadOrders error:', err);
      set({ isLoading: false, error: err.message || 'Failed to load production orders' });
    }
  },

  selectBOM: (bom: BOMHeaderDetail | null) => {
    set({ selectedBOM: bom });
  },

  createBOM: async (data: CreateBOMInput) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.createBOM(data);
      if (!res.success) throw new Error(res.error || 'Failed to create BOM');
      await get().loadBOMs();
      set({ isLoading: false, isBOMModalOpen: false, editingBOM: null });
      return true;
    } catch (err: any) {
      console.error('[ManufacturingStore] createBOM error:', err);
      set({ isLoading: false, error: err.message || 'Failed to create BOM' });
      return false;
    }
  },

  updateBOM: async (id: number, data: Partial<CreateBOMInput>) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.updateBOM(id, data);
      if (!res.success) throw new Error(res.error || 'Failed to update BOM');
      await get().loadBOMs();
      set({ isLoading: false, isBOMModalOpen: false, editingBOM: null });
      return true;
    } catch (err: any) {
      console.error('[ManufacturingStore] updateBOM error:', err);
      set({ isLoading: false, error: err.message || 'Failed to update BOM' });
      return false;
    }
  },

  deleteBOM: async (id: number) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.deleteBOM(id);
      if (!res.success) throw new Error(res.error || 'Failed to delete BOM');
      await get().loadBOMs();
      set({ isLoading: false, selectedBOM: null });
      return true;
    } catch (err: any) {
      console.error('[ManufacturingStore] deleteBOM error:', err);
      set({ isLoading: false, error: err.message || 'Failed to delete BOM' });
      return false;
    }
  },

  executeProduction: async (data: ExecuteProductionInput) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.executeProduction(data);
      if (!res.success) throw new Error(res.error || 'Production run failed');
      await get().loadOrders();
      await get().loadBOMs();
      set({ isLoading: false, isProduceModalOpen: false, producingBOM: null });
      return true;
    } catch (err: any) {
      console.error('[ManufacturingStore] executeProduction error:', err);
      set({ isLoading: false, error: err.message || 'Production run failed' });
      return false;
    }
  },

  setActiveTab: (tab: 'recipes' | 'production_runs') => {
    set({ activeTab: tab });
    if (tab === 'recipes') {
      get().loadBOMs();
    } else {
      get().loadOrders();
    }
  },

  openBOMModal: (bom?: BOMHeaderDetail) => {
    set({ isBOMModalOpen: true, editingBOM: bom || null });
  },

  closeBOMModal: () => {
    set({ isBOMModalOpen: false, editingBOM: null });
  },

  openProduceModal: (bom: BOMHeaderDetail) => {
    set({ isProduceModalOpen: true, producingBOM: bom });
  },

  closeProduceModal: () => {
    set({ isProduceModalOpen: false, producingBOM: null });
  },
}));
