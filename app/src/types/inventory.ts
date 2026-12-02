import { z } from 'zod';

// ====================================================================
// Warehouses / Stores
// ====================================================================

export const StoreSchema = z.object({
  store_id: z.number().optional(),
  store_name: z.string().min(1, 'Store name is required'),
  store_code: z.string().min(1, 'Store code is required'),
  address: z.string().optional().default(''),
  phone: z.string().optional().default(''),
  is_default: z.number().optional().default(0),
  is_active: z.number().optional().default(1),
  created_at: z.string().optional(),
});

export type Store = z.infer<typeof StoreSchema>;
export type StoreInput = z.input<typeof StoreSchema>;

export interface StoreStockSummary {
  store_id: number;
  store_name: string;
  store_code: string;
  is_default: number;
  totalItemsCount: number;
  totalQuantity: number;
  totalStockValue: number;
  lowStockItemsCount?: number;
}

export interface ItemStoreStock {
  id?: number;
  store_id: number;
  store_name: string;
  store_code: string;
  is_default?: number;
  quantity: number;
  min_stock_level?: number;
  rack_bin_location?: string;
}

export interface WarehouseInventoryRow {
  id: number;
  store_id: number;
  store_name: string;
  store_code: string;
  item_id: number;
  item_name: string;
  item_code: string;
  item_hsn_sac_code?: string;
  category_name?: string;
  unit_short_name: string;
  quantity: number;
  min_stock_level: number;
  rack_bin_location: string;
  purchase_price: number;
  sale_price: number;
  mrp: number;
  stock_value: number;
  updated_at?: string;
}

export interface StockMovement {
  movement_id: number;
  item_id: number;
  item_name: string;
  item_code?: string;
  unit_short_name?: string;
  store_id: number;
  store_name: string;
  store_code?: string;
  movement_type: string;
  quantity_delta: number;
  balance_after: number;
  reference_txn_id?: number | null;
  reference_transfer_id?: number | null;
  reference_mfg_id?: number | null;
  reference_number: string;
  notes: string;
  created_at: string;
}

export interface StockMovementFilter {
  store_id?: number;
  item_id?: number;
  movement_type?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
  limit?: number;
}

export const StoreTransferSchema = z.object({
  transfer_id: z.number().optional(),
  transfer_date: z.string().min(1, 'Transfer date is required'),
  from_store_id: z.number().positive('Origin store is required'),
  to_store_id: z.number().positive('Destination store is required'),
  reference_no: z.string().optional().default(''),
  status: z.enum(['COMPLETED', 'DRAFT', 'CANCELLED']).optional().default('COMPLETED'),
  notes: z.string().optional().default(''),
  items: z.array(
    z.object({
      item_id: z.number().positive('Item is required'),
      quantity: z.number().positive('Quantity must be greater than 0'),
      batch_number: z.string().optional(),
      serial_numbers: z.array(z.string()).optional().default([]),
    })
  ).min(1, 'At least one item is required to transfer'),
});

export type StoreTransferInput = z.input<typeof StoreTransferSchema>;

export interface StoreTransferItemDetail {
  id: number;
  transfer_id: number;
  item_id: number;
  item_name: string;
  item_code?: string;
  quantity: number;
  batch_number?: string;
  serial_numbers: string[];
}

export interface StoreTransfer {
  transfer_id: number;
  transfer_number: string;
  transfer_date: string;
  from_store_id: number;
  from_store_name: string;
  to_store_id: number;
  to_store_name: string;
  notes?: string;
  items_count: number;
  total_quantity: number;
  created_at: string;
  items?: StoreTransferItemDetail[];
}

// ====================================================================
// Batches & Expiry Tracking
// ====================================================================

export interface ItemBatch {
  batch_id: number;
  item_id: number;
  item_name?: string;
  item_code?: string;
  store_id: number;
  store_name?: string;
  batch_number: string;
  mfg_date?: string;
  expiry_date?: string;
  mrp: number;
  purchase_price: number;
  sale_price: number;
  available_qty: number;
  is_active: number;
  created_at?: string;
  days_to_expiry?: number | null;
  expiry_status?: 'expired' | 'expiring_soon' | 'healthy';
}

export interface BatchFilter {
  item_id?: number;
  store_id?: number;
  expiringSoonDays?: number; // e.g. 30, 60, 90
  includeExpired?: boolean;
  search?: string;
}

export const UpsertBatchSchema = z.object({
  batch_id: z.number().optional(),
  item_id: z.number().min(1, 'Item is required'),
  store_id: z.number().min(1, 'Warehouse is required'),
  batch_number: z.string().min(1, 'Batch number is required'),
  mfg_date: z.string().nullable().optional(),
  expiry_date: z.string().nullable().optional(),
  mrp: z.number().optional().default(0),
  purchase_price: z.number().optional().default(0),
  sale_price: z.number().optional().default(0),
  available_qty: z.number().min(0).default(0),
  sync_store_stock: z.boolean().optional().default(false),
});

export type UpsertBatchInput = z.input<typeof UpsertBatchSchema>;

// ====================================================================
// Serial & IMEI Tracking
// ====================================================================

export const SERIAL_STATUS_IN_STOCK = 1;
export const SERIAL_STATUS_SOLD = 2;
export const SERIAL_STATUS_RETURNED = 3;
export const SERIAL_STATUS_DEFECTIVE = 4;

export interface SerialDetail {
  serial_id: number;
  item_id: number;
  item_name?: string;
  item_code?: string;
  store_id: number;
  store_name?: string;
  serial_number: string;
  status: 1 | 2 | 3 | 4;
  purchase_txn_id?: number | null;
  purchase_ref_number?: string;
  sale_txn_id?: number | null;
  sale_ref_number?: string;
  notes?: string;
  created_at: string;
}

export interface SerialFilter {
  item_id?: number;
  store_id?: number;
  status?: number;
  search?: string;
}
