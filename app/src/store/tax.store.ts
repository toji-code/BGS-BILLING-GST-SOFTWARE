import { create } from 'zustand';
import { TaxBreakdown, TaxCode, TaxMapping } from '../types/tax';

interface TaxState {
  taxCodes: TaxCode[];
  taxMappings: TaxMapping[];
  isLoading: boolean;
  error: string | null;

  loadTaxCodes: () => Promise<void>;
  fetchTaxCodes: () => Promise<void>;
  loadTaxMappings: () => Promise<void>;
  fetchTaxMappings: () => Promise<void>;
  getBreakdown: (taxId: number, isInterState?: boolean) => Promise<TaxBreakdown | null>;
  createCustomSlab: (payload: { name: string; rate: number; isCess?: boolean }) => Promise<boolean>;
  toggleSlabStatus: (taxCodeId: number, isActive: boolean) => Promise<boolean>;
}

export const useTaxStore = create<TaxState>((set, get) => ({
  taxCodes: [],
  taxMappings: [],
  isLoading: false,
  error: null,

  loadTaxCodes: async () => {
    set({ isLoading: true, error: null });
    try {
      const codes = await window.api.listTaxCodes();
      // map convenient aliases
      const mapped = codes.map((c: any) => ({
        ...c,
        id: c.tax_code_id,
        tax_name: c.tax_code_name,
        rate_percent: c.tax_rate,
        tax_type: c.tax_code_type,
        description: c.tax_code_name,
      }));
      set({ taxCodes: mapped, isLoading: false });
    } catch (err: any) {
      console.error('[TaxStore] loadTaxCodes error:', err);
      set({ isLoading: false, error: err.message || 'Failed to load tax codes' });
    }
  },

  fetchTaxCodes: async () => {
    await get().loadTaxCodes();
  },

  loadTaxMappings: async () => {
    try {
      const mappings = await window.api.listTaxMappings();
      set({ taxMappings: mappings });
    } catch (err) {
      console.error('[TaxStore] loadTaxMappings error:', err);
    }
  },

  fetchTaxMappings: async () => {
    await get().loadTaxMappings();
  },

  getBreakdown: async (taxId: number, isInterState = false) => {
    try {
      return await window.api.getTaxBreakdown(taxId, isInterState);
    } catch (err) {
      console.error('[TaxStore] getBreakdown error:', err);
      return null;
    }
  },

  createCustomSlab: async (payload) => {
    try {
      const res = await window.api.createTaxCode(payload);
      if (res.success) {
        await get().loadTaxCodes();
        await get().loadTaxMappings();
        return true;
      }
      set({ error: res.error || 'Failed creating tax slab' });
      return false;
    } catch (err: any) {
      set({ error: err?.message || 'Failed creating tax slab' });
      return false;
    }
  },

  toggleSlabStatus: async (taxCodeId, isActive) => {
    try {
      const res = await window.api.toggleTaxCode(taxCodeId, isActive);
      if (res.success) {
        await get().loadTaxCodes();
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },
}));
