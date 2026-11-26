import { create } from 'zustand';
import {
  BatchFilter,
  ItemBatch,
  SerialDetail,
  SerialFilter,
  Store,
  StoreInput,
  StoreStockSummary,
  StoreTransfer,
  StoreTransferInput,
} from '../types/inventory';

interface InventoryState {
  stores: Store[];
  selectedStore: Store | null;
  stockSummaries: StoreStockSummary[];
  transfers: StoreTransfer[];
  batches: ItemBatch[];
  batchFilter: BatchFilter;
  serials: SerialDetail[];
  serialFilter: SerialFilter;
  activeTab: 'warehouses' | 'transfers' | 'batches' | 'serials';
  isTransferModalOpen: boolean;
  isStoreModalOpen: boolean;
  editingStore: Store | null;
  isLoading: boolean;
  error: string | null;

  loadStores: () => Promise<void>;
  loadStockSummaries: (storeId?: number) => Promise<void>;
  loadTransfers: () => Promise<void>;
  loadBatches: (filter?: BatchFilter) => Promise<void>;
  loadSerials: (filter?: SerialFilter) => Promise<void>;
  createStore: (data: StoreInput) => Promise<boolean>;
  updateStore: (id: number, data: Partial<StoreInput>) => Promise<boolean>;
  transferStock: (data: StoreTransferInput) => Promise<boolean>;
  lookupSerial: (serialNumber: string) => Promise<SerialDetail | null>;
  setActiveTab: (tab: 'warehouses' | 'transfers' | 'batches' | 'serials') => void;
  openStoreModal: (store?: Store) => void;
  closeStoreModal: () => void;
  openTransferModal: () => void;
  closeTransferModal: () => void;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  stores: [],
  selectedStore: null,
  stockSummaries: [],
  transfers: [],
  batches: [],
  batchFilter: {},
  serials: [],
  serialFilter: {},
  activeTab: 'warehouses',
  isTransferModalOpen: false,
  isStoreModalOpen: false,
  editingStore: null,
  isLoading: false,
  error: null,

  loadStores: async () => {
    set({ isLoading: true, error: null });
    try {
      const stores = await window.api.listStores();
      set({
        stores,
        selectedStore: get().selectedStore || (stores.length > 0 ? stores[0] : null),
        isLoading: false,
      });
    } catch (err: any) {
      console.error('[InventoryStore] loadStores error:', err);
      set({ isLoading: false, error: err.message || 'Failed to load warehouses' });
    }
  },

  loadStockSummaries: async (storeId?: number) => {
    try {
      const summaries = await window.api.getStoreStockSummary(storeId);
      set({ stockSummaries: summaries });
    } catch (err: any) {
      console.error('[InventoryStore] loadStockSummaries error:', err);
    }
  },

  loadTransfers: async () => {
    try {
      const transfers = await window.api.listStoreTransfers();
      set({ transfers });
    } catch (err: any) {
      console.error('[InventoryStore] loadTransfers error:', err);
    }
  },

  loadBatches: async (filter?: BatchFilter) => {
    set({ isLoading: true, error: null });
    try {
      const f = filter !== undefined ? filter : get().batchFilter;
      const batches = await window.api.listBatches(f);
      set({ batches, batchFilter: f, isLoading: false });
    } catch (err: any) {
      console.error('[InventoryStore] loadBatches error:', err);
      set({ isLoading: false, error: err.message || 'Failed to load batches' });
    }
  },

  loadSerials: async (filter?: SerialFilter) => {
    set({ isLoading: true, error: null });
    try {
      const f = filter !== undefined ? filter : get().serialFilter;
      const serials = await window.api.listSerials(f);
      set({ serials, serialFilter: f, isLoading: false });
    } catch (err: any) {
      console.error('[InventoryStore] loadSerials error:', err);
      set({ isLoading: false, error: err.message || 'Failed to load serials' });
    }
  },

  createStore: async (data: StoreInput) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.createStore(data);
      if (!res.success) throw new Error(res.error || 'Failed to create store');
      await get().loadStores();
      await get().loadStockSummaries();
      set({ isLoading: false, isStoreModalOpen: false, editingStore: null });
      return true;
    } catch (err: any) {
      console.error('[InventoryStore] createStore error:', err);
      set({ isLoading: false, error: err.message || 'Failed to create warehouse' });
      return false;
    }
  },

  updateStore: async (id: number, data: Partial<StoreInput>) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.updateStore(id, data);
      if (!res.success) throw new Error(res.error || 'Failed to update store');
      await get().loadStores();
      await get().loadStockSummaries();
      set({ isLoading: false, isStoreModalOpen: false, editingStore: null });
      return true;
    } catch (err: any) {
      console.error('[InventoryStore] updateStore error:', err);
      set({ isLoading: false, error: err.message || 'Failed to update warehouse' });
      return false;
    }
  },

  transferStock: async (data: StoreTransferInput) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.transferStock(data);
      if (!res.success) throw new Error(res.error || 'Stock transfer failed');
      await get().loadTransfers();
      await get().loadStockSummaries();
      set({ isLoading: false, isTransferModalOpen: false });
      return true;
    } catch (err: any) {
      console.error('[InventoryStore] transferStock error:', err);
      set({ isLoading: false, error: err.message || 'Stock transfer failed' });
      return false;
    }
  },

  lookupSerial: async (serialNumber: string) => {
    try {
      return await window.api.lookupSerial(serialNumber);
    } catch (err: any) {
      console.error('[InventoryStore] lookupSerial error:', err);
      return null;
    }
  },

  setActiveTab: (tab: 'warehouses' | 'transfers' | 'batches' | 'serials') => {
    set({ activeTab: tab });
    if (tab === 'warehouses') {
      get().loadStores();
      get().loadStockSummaries();
    } else if (tab === 'transfers') {
      get().loadTransfers();
    } else if (tab === 'batches') {
      get().loadBatches();
    } else if (tab === 'serials') {
      get().loadSerials();
    }
  },

  openStoreModal: (store?: Store) => {
    set({ isStoreModalOpen: true, editingStore: store || null });
  },

  closeStoreModal: () => {
    set({ isStoreModalOpen: false, editingStore: null });
  },

  openTransferModal: () => {
    set({ isTransferModalOpen: true });
  },

  closeTransferModal: () => {
    set({ isTransferModalOpen: false });
  },
}));
