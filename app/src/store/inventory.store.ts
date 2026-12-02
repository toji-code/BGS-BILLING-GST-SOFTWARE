import { create } from 'zustand';
import {
  BatchFilter,
  ItemBatch,
  SerialDetail,
  SerialFilter,
  StockMovement,
  StockMovementFilter,
  Store,
  StoreInput,
  StoreStockSummary,
  StoreTransfer,
  StoreTransferInput,
  UpsertBatchInput,
  WarehouseInventoryRow,
} from '../types/inventory';

interface TransferPrefill {
  fromStoreId?: number;
  itemId?: number;
}

interface InventoryState {
  stores: Store[];
  selectedStore: Store | null;
  stockSummaries: StoreStockSummary[];
  warehouseInventory: WarehouseInventoryRow[];
  stockMovements: StockMovement[];
  transfers: StoreTransfer[];
  batches: ItemBatch[];
  batchFilter: BatchFilter;
  serials: SerialDetail[];
  serialFilter: SerialFilter;
  activeTab: 'warehouses' | 'transfers' | 'batches' | 'serials';
  isTransferModalOpen: boolean;
  transferPrefill: TransferPrefill | null;
  isStoreModalOpen: boolean;
  editingStore: Store | null;
  isLoading: boolean;
  error: string | null;

  loadStores: () => Promise<void>;
  loadStockSummaries: (storeId?: number) => Promise<void>;
  loadWarehouseInventory: (storeId?: number) => Promise<void>;
  loadStockMovements: (filter?: StockMovementFilter) => Promise<void>;
  loadTransfers: () => Promise<void>;
  loadBatches: (filter?: BatchFilter) => Promise<void>;
  loadSerials: (filter?: SerialFilter) => Promise<void>;
  createStore: (data: StoreInput) => Promise<boolean>;
  updateStore: (id: number, data: Partial<StoreInput>) => Promise<boolean>;
  updateStoreRackBin: (storeId: number, itemId: number, rackBin: string, minStock?: number) => Promise<boolean>;
  reconcileStock: () => Promise<{ reconciledItems: number; totalDeltaAllocated: number } | null>;
  transferStock: (data: StoreTransferInput) => Promise<StoreTransfer | null>;
  upsertBatch: (data: UpsertBatchInput) => Promise<ItemBatch | null>;
  deleteBatch: (batchId: number) => Promise<boolean>;
  lookupSerial: (serialNumber: string) => Promise<SerialDetail | null>;
  setSelectedStore: (store: Store | null) => void;
  setActiveTab: (tab: 'warehouses' | 'transfers' | 'batches' | 'serials') => void;
  openStoreModal: (store?: Store) => void;
  closeStoreModal: () => void;
  openTransferModal: (prefill?: TransferPrefill) => void;
  closeTransferModal: () => void;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  stores: [],
  selectedStore: null,
  stockSummaries: [],
  warehouseInventory: [],
  stockMovements: [],
  transfers: [],
  batches: [],
  batchFilter: {},
  serials: [],
  serialFilter: {},
  activeTab: 'warehouses',
  isTransferModalOpen: false,
  transferPrefill: null,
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

  loadWarehouseInventory: async (storeId?: number) => {
    try {
      const rows = await window.api.getWarehouseInventory(storeId);
      set({ warehouseInventory: rows });
    } catch (err: any) {
      console.error('[InventoryStore] loadWarehouseInventory error:', err);
    }
  },

  loadStockMovements: async (filter?: StockMovementFilter) => {
    try {
      const movements = await window.api.listStockMovements(filter);
      set({ stockMovements: movements });
    } catch (err: any) {
      console.error('[InventoryStore] loadStockMovements error:', err);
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

  updateStoreRackBin: async (storeId: number, itemId: number, rackBin: string, minStock?: number) => {
    try {
      const res = await window.api.updateStoreRackBin(storeId, itemId, rackBin, minStock);
      if (!res.success) throw new Error(res.error || 'Failed to update rack/bin');
      await get().loadWarehouseInventory(get().selectedStore?.store_id);
      return true;
    } catch (err: any) {
      console.error('[InventoryStore] updateStoreRackBin error:', err);
      return false;
    }
  },

  reconcileStock: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.reconcileWarehouseStock();
      if (!res.success) throw new Error(res.error || 'Reconciliation failed');
      await Promise.all([
        get().loadStockSummaries(),
        get().loadWarehouseInventory(get().selectedStore?.store_id),
        get().loadStockMovements(),
      ]);
      set({ isLoading: false });
      return {
        reconciledItems: res.reconciledItems || 0,
        totalDeltaAllocated: res.totalDeltaAllocated || 0,
      };
    } catch (err: any) {
      console.error('[InventoryStore] reconcileStock error:', err);
      set({ isLoading: false, error: err.message || 'Reconciliation failed' });
      return null;
    }
  },

  transferStock: async (data: StoreTransferInput) => {
    set({ isLoading: true, error: null });
    try {
      const res = await window.api.transferStock(data);
      if (!res.success || !res.transfer) throw new Error(res.error || 'Stock transfer failed');
      await Promise.all([
        get().loadTransfers(),
        get().loadStockSummaries(),
        get().loadWarehouseInventory(get().selectedStore?.store_id),
        get().loadStockMovements(),
      ]);
      set({ isLoading: false, isTransferModalOpen: false, transferPrefill: null });
      return res.transfer;
    } catch (err: any) {
      console.error('[InventoryStore] transferStock error:', err);
      set({ isLoading: false, error: err.message || 'Stock transfer failed' });
      return null;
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

  upsertBatch: async (data: UpsertBatchInput) => {
    try {
      const res = await window.api.upsertBatch(data);
      if (!res.success || !res.batch) throw new Error(res.error || 'Failed to save batch');
      await get().loadBatches();
      return res.batch;
    } catch (err: any) {
      console.error('[InventoryStore] upsertBatch error:', err);
      set({ error: err.message || 'Failed to save batch' });
      return null;
    }
  },

  deleteBatch: async (batchId: number) => {
    try {
      const res = await window.api.deleteBatch(batchId);
      if (!res.success) return false;
      await get().loadBatches();
      return true;
    } catch (err: any) {
      console.error('[InventoryStore] deleteBatch error:', err);
      return false;
    }
  },

  setSelectedStore: (store: Store | null) => {
    set({ selectedStore: store });
  },

  setActiveTab: (tab: 'warehouses' | 'transfers' | 'batches' | 'serials') => {
    set({ activeTab: tab });
    if (tab === 'warehouses') {
      get().loadStores();
      get().loadStockSummaries();
      get().loadWarehouseInventory(get().selectedStore?.store_id);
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

  openTransferModal: (prefill?: TransferPrefill) => {
    set({ isTransferModalOpen: true, transferPrefill: prefill || null });
  },

  closeTransferModal: () => {
    set({ isTransferModalOpen: false, transferPrefill: null });
  },
}));
