import { CompanyMeta, CompanyProfile } from './company';
import { DatabaseHealth } from './database';
import { SettingsMap } from './settings';
import { Party, PartyFilter, PartyGroup, PartyInput, PartySummaryStats } from './party';
import {
  InventorySummaryStats,
  Item,
  ItemCategory,
  ItemFilter,
  ItemInput,
  ItemUnit,
  StockAdjustment,
  StockAdjustmentInput,
  UnitConversion,
} from './item';
import { TaxBreakdown, TaxCode, TaxMapping } from './tax';
import {
  CreateSalesTransactionInput,
  SalesFilter,
  SalesSummaryStats,
  SalesTransaction,
} from './transaction';

export interface ElectronAPI {
  // Company IPC
  listCompanies: () => Promise<CompanyMeta[]>;
  getActiveCompany: () => Promise<CompanyMeta | null>;
  createCompany: (profile: CompanyProfile) => Promise<{ success: boolean; company: CompanyMeta; error?: string }>;
  switchCompany: (companyId: string) => Promise<{ success: boolean; company: CompanyMeta; error?: string }>;
  backupCompany: (companyId?: string) => Promise<{ success: boolean; backupPath: string; error?: string }>;

  // Settings IPC
  getSettings: () => Promise<SettingsMap>;
  getSetting: (key: string, defaultValue?: string) => Promise<string>;
  setSetting: (key: string, value: string) => Promise<boolean>;

  // Database IPC
  getDbHealth: () => Promise<DatabaseHealth>;

  // Party IPC
  listParties: (filter?: PartyFilter) => Promise<Party[]>;
  getParty: (id: number) => Promise<Party | null>;
  createParty: (data: PartyInput) => Promise<{ success: boolean; party?: Party; error?: string }>;
  updateParty: (id: number, data: PartyInput) => Promise<{ success: boolean; party?: Party; error?: string }>;
  archiveParty: (id: number) => Promise<{ success: boolean; error?: string }>;
  getPartyStats: () => Promise<PartySummaryStats>;
  listPartyGroups: () => Promise<PartyGroup[]>;
  createPartyGroup: (name: string, description?: string) => Promise<{ success: boolean; group?: PartyGroup; error?: string }>;

  // Item IPC
  listItems: (filter?: ItemFilter) => Promise<Item[]>;
  getItem: (id: number) => Promise<Item | null>;
  createItem: (data: ItemInput) => Promise<{ success: boolean; item?: Item; error?: string }>;
  updateItem: (id: number, data: ItemInput) => Promise<{ success: boolean; item?: Item; error?: string }>;
  archiveItem: (id: number) => Promise<{ success: boolean; error?: string }>;
  adjustStock: (data: StockAdjustmentInput) => Promise<{ success: boolean; item?: Item; adjustment?: StockAdjustment; error?: string }>;
  listUnits: () => Promise<ItemUnit[]>;
  createUnit: (data: { name: string; short_name: string }) => Promise<{ success: boolean; unit?: ItemUnit; error?: string }>;
  listUnitConversions: (itemId?: number) => Promise<UnitConversion[]>;
  listCategories: () => Promise<ItemCategory[]>;
  createCategory: (name: string, description?: string) => Promise<{ success: boolean; category?: ItemCategory; error?: string }>;
  getItemStats: () => Promise<InventorySummaryStats>;

  // Tax IPC
  listTaxCodes: () => Promise<TaxCode[]>;
  listTaxMappings: () => Promise<TaxMapping[]>;
  getTaxBreakdown: (taxId: number, isInterState?: boolean) => Promise<TaxBreakdown | null>;

  // Sales IPC
  createSalesTransaction: (data: CreateSalesTransactionInput) => Promise<{ success: boolean; transaction?: SalesTransaction; error?: string }>;
  listSalesTransactions: (filter?: SalesFilter) => Promise<SalesTransaction[]>;
  getSalesTransaction: (id: number) => Promise<SalesTransaction | null>;
  convertSalesTransaction: (sourceId: number, targetType: number) => Promise<{ success: boolean; transaction?: SalesTransaction; error?: string }>;
  cancelSalesTransaction: (id: number) => Promise<{ success: boolean; error?: string }>;
  getSalesStats: () => Promise<SalesSummaryStats>;
  listPaymentTypes: () => Promise<{ payment_type_id: number; payment_type_name: string }[]>;
  getNextVoucherNumber: (txnType: number) => Promise<{ refNumber: string; prefixVal: string }>;
}

declare global {
  interface Window {
    api: ElectronAPI;
  }
}
