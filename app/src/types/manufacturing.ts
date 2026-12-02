import { z } from 'zod';

// ====================================================================
// Manufacturing & Bill of Materials (BOM)
// ====================================================================

export const BOMComponentSchema = z.object({
  id: z.number().optional(),
  bom_id: z.number().optional(),
  raw_item_id: z.number().positive('Raw material item is required'),
  quantity_per_batch: z.number().positive('Quantity per batch must be greater than 0'),
  unit_id: z.number().optional().default(1),
});

export const BOMHeaderSchema = z.object({
  bom_id: z.number().optional(),
  finished_item_id: z.number().positive('Finished product is required'),
  bom_name: z.string().min(1, 'Recipe / BOM name is required'),
  output_quantity: z.number().positive('Output quantity must be greater than 0').default(1.0),
  additional_cost: z.number().min(0, 'Additional cost must be non-negative').default(0.0),
  notes: z.string().optional().default(''),
  is_active: z.number().optional().default(1),
  components: z.array(BOMComponentSchema).min(1, 'At least one raw material component is required'),
});

export type CreateBOMInput = z.input<typeof BOMHeaderSchema>;

export interface BOMComponentDetail {
  id: number;
  bom_id: number;
  raw_item_id: number;
  raw_item_name: string;
  raw_item_code?: string;
  quantity_per_batch: number;
  unit_id: number;
  unit_name?: string;
  current_stock: number;
  purchase_price: number;
  component_cost: number;
}

export interface BOMHeaderDetail {
  bom_id: number;
  finished_item_id: number;
  finished_item_name: string;
  finished_item_code?: string;
  bom_name: string;
  output_quantity: number;
  additional_cost: number;
  notes?: string;
  is_active: number;
  created_at: string;
  components_count: number;
  raw_material_cost: number;
  total_batch_cost: number;
  estimated_unit_cost: number;
  components: BOMComponentDetail[];
}

export const ExecuteProductionSchema = z.object({
  bom_id: z.number().positive('BOM recipe is required'),
  batch_multiplier: z.number().positive('Batch multiplier must be greater than 0').default(1.0),
  store_id: z.number().positive('Store/Warehouse is required').default(1),
  raw_store_id: z.number().positive().optional(),
  finished_store_id: z.number().positive().optional(),
  mfg_date: z.string().min(1, 'Production date is required'),
  additional_cost: z.number().min(0).optional(),
  notes: z.string().optional().default(''),
});

export type ExecuteProductionInput = z.input<typeof ExecuteProductionSchema>;

export interface ManufacturingOrder {
  mfg_id: number;
  mfg_number: string;
  mfg_date: string;
  bom_id: number;
  bom_name: string;
  finished_item_id: number;
  finished_item_name: string;
  finished_item_code?: string;
  store_id: number;
  store_name?: string;
  batch_multiplier: number;
  produced_qty: number;
  raw_material_cost: number;
  additional_cost: number;
  total_production_cost: number;
  unit_cost: number;
  notes?: string;
  created_at: string;
}
