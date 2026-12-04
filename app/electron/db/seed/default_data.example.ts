// Public zero-private-data seed template for clean clones and CI builds.
// Copy to `default_data.ts` locally if you wish to customize initial database defaults.

export interface TaxCodeSeed {
  tax_code_id: number;
  tax_code_name: string;
  tax_rate: number;
  tax_code_type: number;
  tax_rate_type: number | null;
  tax_code_date_created?: string;
  tax_code_date_modified?: string;
}

export interface TaxMappingSeed {
  tax_mapping_id: number;
  tax_mapping_group_id: number;
  tax_mapping_code_id: number;
  tax_mapping_date_created?: string;
  tax_mapping_date_modified?: string;
}

export interface UnitSeed {
  unit_id: number;
  unit_name: string;
  unit_short_name: string;
  unit_full_name_editable: number;
  unit_deletable: number;
}

export interface PaymentTypeSeed {
  payment_type_id: number;
  payment_type_name: string;
  is_active: number;
}

export interface SettingSeed {
  setting_key: string;
  setting_value: string;
}

export const DEFAULT_TAXES: TaxCodeSeed[] = [
  { tax_code_id: 1, tax_code_name: 'IGST@0%', tax_rate: 0.0, tax_code_type: 0, tax_rate_type: 3 },
  { tax_code_id: 2, tax_code_name: 'SGST@0%', tax_rate: 0.0, tax_code_type: 0, tax_rate_type: 1 },
  { tax_code_id: 3, tax_code_name: 'CGST@0%', tax_rate: 0.0, tax_code_type: 0, tax_rate_type: 2 },
  { tax_code_id: 4, tax_code_name: 'GST@0%', tax_rate: 0.0, tax_code_type: 1, tax_rate_type: null },
  { tax_code_id: 5, tax_code_name: 'IGST@5%', tax_rate: 5.0, tax_code_type: 0, tax_rate_type: 3 },
  { tax_code_id: 6, tax_code_name: 'SGST@2.5%', tax_rate: 2.5, tax_code_type: 0, tax_rate_type: 1 },
  { tax_code_id: 7, tax_code_name: 'CGST@2.5%', tax_rate: 2.5, tax_code_type: 0, tax_rate_type: 2 },
  { tax_code_id: 8, tax_code_name: 'GST@5%', tax_rate: 5.0, tax_code_type: 1, tax_rate_type: null },
  { tax_code_id: 9, tax_code_name: 'IGST@12%', tax_rate: 12.0, tax_code_type: 0, tax_rate_type: 3 },
  { tax_code_id: 10, tax_code_name: 'SGST@6%', tax_rate: 6.0, tax_code_type: 0, tax_rate_type: 1 },
  { tax_code_id: 11, tax_code_name: 'CGST@6%', tax_rate: 6.0, tax_code_type: 0, tax_rate_type: 2 },
  { tax_code_id: 12, tax_code_name: 'GST@12%', tax_rate: 12.0, tax_code_type: 1, tax_rate_type: null },
  { tax_code_id: 13, tax_code_name: 'IGST@18%', tax_rate: 18.0, tax_code_type: 0, tax_rate_type: 3 },
  { tax_code_id: 14, tax_code_name: 'SGST@9%', tax_rate: 9.0, tax_code_type: 0, tax_rate_type: 1 },
  { tax_code_id: 15, tax_code_name: 'CGST@9%', tax_rate: 9.0, tax_code_type: 0, tax_rate_type: 2 },
  { tax_code_id: 16, tax_code_name: 'GST@18%', tax_rate: 18.0, tax_code_type: 1, tax_rate_type: null },
  { tax_code_id: 17, tax_code_name: 'IGST@28%', tax_rate: 28.0, tax_code_type: 0, tax_rate_type: 3 },
  { tax_code_id: 18, tax_code_name: 'SGST@14%', tax_rate: 14.0, tax_code_type: 0, tax_rate_type: 1 },
  { tax_code_id: 19, tax_code_name: 'CGST@14%', tax_rate: 14.0, tax_code_type: 0, tax_rate_type: 2 },
  { tax_code_id: 20, tax_code_name: 'GST@28%', tax_rate: 28.0, tax_code_type: 1, tax_rate_type: null },
];

export const DEFAULT_TAX_MAPPINGS: TaxMappingSeed[] = [
  { tax_mapping_id: 1, tax_mapping_group_id: 4, tax_mapping_code_id: 2 },
  { tax_mapping_id: 2, tax_mapping_group_id: 4, tax_mapping_code_id: 3 },
  { tax_mapping_id: 3, tax_mapping_group_id: 8, tax_mapping_code_id: 6 },
  { tax_mapping_id: 4, tax_mapping_group_id: 8, tax_mapping_code_id: 7 },
  { tax_mapping_id: 5, tax_mapping_group_id: 12, tax_mapping_code_id: 10 },
  { tax_mapping_id: 6, tax_mapping_group_id: 12, tax_mapping_code_id: 11 },
  { tax_mapping_id: 7, tax_mapping_group_id: 16, tax_mapping_code_id: 14 },
  { tax_mapping_id: 8, tax_mapping_group_id: 16, tax_mapping_code_id: 15 },
  { tax_mapping_id: 9, tax_mapping_group_id: 20, tax_mapping_code_id: 18 },
  { tax_mapping_id: 10, tax_mapping_group_id: 20, tax_mapping_code_id: 19 },
];

export const DEFAULT_UNITS: UnitSeed[] = [
  { unit_id: 1, unit_name: 'PIECES', unit_short_name: 'PCS', unit_full_name_editable: 0, unit_deletable: 0 },
  { unit_id: 2, unit_name: 'NUMBERS', unit_short_name: 'NOS', unit_full_name_editable: 0, unit_deletable: 1 },
  { unit_id: 3, unit_name: 'BOX', unit_short_name: 'BOX', unit_full_name_editable: 0, unit_deletable: 1 },
  { unit_id: 4, unit_name: 'KILOGRAMS', unit_short_name: 'KG', unit_full_name_editable: 0, unit_deletable: 1 },
  { unit_id: 5, unit_name: 'LITRES', unit_short_name: 'LTR', unit_full_name_editable: 0, unit_deletable: 1 },
  { unit_id: 6, unit_name: 'METERS', unit_short_name: 'MTR', unit_full_name_editable: 0, unit_deletable: 1 },
];

export const DEFAULT_PAYMENT_TYPES: PaymentTypeSeed[] = [
  { payment_type_id: 1, payment_type_name: 'Cash', is_active: 1 },
  { payment_type_id: 2, payment_type_name: 'Cheque', is_active: 1 },
  { payment_type_id: 3, payment_type_name: 'Bank Transfer / UPI', is_active: 1 },
];

export const DEFAULT_SETTINGS: SettingSeed[] = [
  { setting_key: 'app_currency_symbol', setting_value: '₹' },
  { setting_key: 'app_amount_decimals', setting_value: '2' },
  { setting_key: 'tax_gst_enabled', setting_value: '1' },
];
