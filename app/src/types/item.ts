import { z } from 'zod';

export const OpeningBatchSplitSchema = z.object({
  store_id: z.number().min(1),
  quantity: z.number().min(0).default(0),
  rack_bin_location: z.string().optional().default(''),
  batch_number: z.string().optional().default(''),
  mfg_date: z.string().optional().default(''),
  expiry_date: z.string().optional().default(''),
  mrp: z.number().optional(),
});

export type OpeningBatchSplit = z.infer<typeof OpeningBatchSplitSchema>;

export const ItemSchema = z.object({
  item_id: z.number().optional(),
  id: z.number().optional(),
  item_name: z.string().min(1, 'Item name is required'),
  item_type: z.number().default(1), // 1=Physical Product (Goods), 2=Service
  item_code: z.string().optional(), // Barcode / SKU
  item_hsn_sac_code: z.string().optional(),
  category_id: z.number().default(1),
  base_unit_id: z.number().default(1),
  secondary_unit_id: z.number().nullable().optional(),
  conversion_rate: z.number().default(1.0), // 1 secondary unit = X base units
  item_sale_unit_price: z.number().default(0.0),
  item_purchase_unit_price: z.number().default(0.0),
  item_tax_id: z.number().default(1), // references kb_tax_code.tax_code_id
  item_tax_type: z.number().default(1), // 1=Exclusive, 2=Inclusive
  item_mrp: z.number().default(0.0),
  item_wholesale_price: z.number().default(0.0),
  item_min_wholesale_qty: z.number().default(0.0),
  item_stock_quantity: z.number().default(0.0),
  item_min_stock_quantity: z.number().default(0.0),
  item_stock_value: z.number().default(0.0),
  opening_stock_quantity: z.number().default(0.0),
  opening_stock_price: z.number().default(0.0),
  item_location: z.string().optional(), // Rack/Shelf/Bin or Primary Warehouse summary
  opening_store_id: z.number().optional(), // Target Godown for initial/primary warehouse assignment
  primary_rack_bin: z.string().optional(), // Rack/Bin inside primary/selected warehouse
  opening_batch_number: z.string().optional(),
  opening_mfg_date: z.string().optional(),
  opening_expiry_date: z.string().optional(),
  opening_batches: z.array(OpeningBatchSplitSchema).optional(),
  item_is_active: z.number().default(1),
  item_date_created: z.string().optional(),
  item_date_modified: z.string().optional(),

  // Joined presentation fields
  base_unit_name: z.string().optional(),
  base_unit_short_name: z.string().optional(),
  secondary_unit_name: z.string().optional(),
  secondary_unit_short_name: z.string().optional(),
  category_name: z.string().optional(),
  tax_code_name: z.string().optional(),
  tax_rate: z.number().optional(),
  godown_name: z.string().optional(),
  purchased_from: z.string().optional(),
  warehouse_breakdown: z.array(z.object({
    store_id: z.number(),
    store_name: z.string(),
    store_code: z.string(),
    is_default: z.number().optional(),
    quantity: z.number(),
    rack_bin_location: z.string().optional(),
    min_stock_level: z.number().optional(),
  })).optional(),
});

export type Item = z.infer<typeof ItemSchema>;
export type ItemInput = z.input<typeof ItemSchema>;

export interface ItemCategory {
  category_id: number;
  id?: number;
  category_name: string;
  category_description?: string;
  created_at?: string;
}

export interface ItemUnit {
  unit_id: number;
  id?: number;
  unit_name: string;
  unit_short_name: string;
  short_name?: string;
  unit_full_name_editable?: number;
  unit_deletable?: number;
}

export interface UnitConversion {
  unit_mapping_id?: number;
  item_id?: number;
  base_unit_id: number;
  secondary_unit_id: number;
  conversion_rate: number;
  base_unit_name?: string;
  secondary_unit_name?: string;
}

export const StockAdjustmentSchema = z.object({
  adjustment_id: z.number().optional(),
  item_id: z.number().min(1, 'Item is required'),
  store_id: z.number().optional().default(1),
  adjustment_type: z.enum(['add', 'reduce']),
  quantity: z.number().positive('Quantity must be greater than 0'),
  unit_id: z.number().default(1),
  unit_price: z.number().default(0.0),
  total_value: z.number().default(0.0),
  adjustment_reason: z.string().optional(),
  reason: z.string().optional(),
  adjustment_date: z.string().optional(),
  notes: z.string().optional(),
  batch_number: z.string().optional(),
  mfg_date: z.string().optional(),
  expiry_date: z.string().optional(),
  created_at: z.string().optional(),
});

export type StockAdjustment = z.infer<typeof StockAdjustmentSchema>;
export type StockAdjustmentInput = z.input<typeof StockAdjustmentSchema>;

export interface InventorySummaryStats {
  totalStockValue: number;
  lowStockCount: number;
  totalItems: number;
  goodsCount: number;
  servicesCount: number;
}

export interface ItemFilter {
  search?: string;
  type?: number; // 0=All, 1=Goods, 2=Services
  category_id?: number;
  low_stock?: boolean;
}
