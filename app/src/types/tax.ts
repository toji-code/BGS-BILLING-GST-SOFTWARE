export interface TaxCode {
  tax_code_id: number;
  id?: number;
  tax_code_name: string;
  tax_name?: string;
  tax_rate: number;
  rate_percent?: number;
  tax_code_type: number; // 0=Single Slab, 1=Composite Group
  tax_type?: number;
  tax_rate_type: number | null; // 1=SGST, 2=CGST, 3=IGST, 4=CESS
  description?: string;
  is_active?: number;
  tax_code_date_created?: string;
  tax_code_date_modified?: string;
}

export interface TaxMapping {
  tax_mapping_id: number;
  tax_mapping_group_id: number;
  tax_mapping_code_id: number;
  tax_mapping_date_created?: string;
  tax_mapping_date_modified?: string;
}

export interface TaxBreakdown {
  taxId: number;
  name: string;
  totalRate: number;
  cgstRate: number;
  sgstRate: number;
  igstRate: number;
  cessRate: number;
  isInterState: boolean;
}
