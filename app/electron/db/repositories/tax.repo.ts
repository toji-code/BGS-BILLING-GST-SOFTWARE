import { getDatabaseConnection, SQLiteConnection } from '../connection';
import { TaxBreakdown, TaxCode, TaxMapping } from '../../../src/types/tax';

export class TaxRepository {
  private db?: SQLiteConnection;

  constructor(db?: SQLiteConnection) {
    this.db = db;
  }

  private getConn(): SQLiteConnection {
    return this.db || getDatabaseConnection();
  }

  public listTaxCodes(): TaxCode[] {
    const conn = this.getConn();
    return conn.prepare('SELECT * FROM kb_tax_code ORDER BY tax_rate ASC, tax_code_name ASC').all() as TaxCode[];
  }

  public listTaxMappings(): TaxMapping[] {
    const conn = this.getConn();
    return conn.prepare('SELECT * FROM kb_tax_mapping ORDER BY tax_mapping_group_id ASC').all() as TaxMapping[];
  }

  public getTaxBreakdown(taxId: number, isInterState = false): TaxBreakdown {
    const conn = this.getConn();
    const tax = conn.prepare('SELECT * FROM kb_tax_code WHERE tax_code_id = ?').get(taxId) as TaxCode | undefined;

    if (!tax) {
      return {
        taxId: 1,
        name: 'Exempt',
        totalRate: 0,
        cgstRate: 0,
        sgstRate: 0,
        igstRate: 0,
        cessRate: 0,
        isInterState,
      };
    }

    // 0 = Single Slab, 1 = Composite Group (e.g. GST@18% = CGST@9% + SGST@9%)
    if (tax.tax_code_type === 1) {
      // Find component tax codes from mapping
      const mappings = conn.prepare(`
        SELECT m.*, t.tax_code_name, t.tax_rate, t.tax_rate_type
        FROM kb_tax_mapping m
        JOIN kb_tax_code t ON m.tax_mapping_code_id = t.tax_code_id
        WHERE m.tax_mapping_group_id = ?
      `).all(taxId) as any[];

      let cgstRate = 0;
      let sgstRate = 0;
      let cessRate = 0;

      for (const m of mappings) {
        // tax_rate_type: 1=SGST, 2=CGST, 3=IGST, 4=CESS
        if (m.tax_rate_type === 1) sgstRate = m.tax_rate;
        else if (m.tax_rate_type === 2) cgstRate = m.tax_rate;
        else if (m.tax_rate_type === 4) cessRate = m.tax_rate;
      }

      if (isInterState) {
        // Inter-state sales charge IGST instead of CGST + SGST
        return {
          taxId: tax.tax_code_id,
          name: tax.tax_code_name,
          totalRate: tax.tax_rate,
          cgstRate: 0,
          sgstRate: 0,
          igstRate: cgstRate + sgstRate,
          cessRate,
          isInterState: true,
        };
      }

      return {
        taxId: tax.tax_code_id,
        name: tax.tax_code_name,
        totalRate: tax.tax_rate,
        cgstRate,
        sgstRate,
        igstRate: 0,
        cessRate,
        isInterState: false,
      };
    }

    // Single slab breakdown
    let cgstRate = 0;
    let sgstRate = 0;
    let igstRate = 0;
    let cessRate = 0;

    if (tax.tax_rate_type === 1) sgstRate = tax.tax_rate;
    else if (tax.tax_rate_type === 2) cgstRate = tax.tax_rate;
    else if (tax.tax_rate_type === 3) igstRate = tax.tax_rate;
    else if (tax.tax_rate_type === 4) cessRate = tax.tax_rate;
    else {
      // If neither specified, standard split
      if (isInterState) {
        igstRate = tax.tax_rate;
      } else {
        cgstRate = tax.tax_rate / 2;
        sgstRate = tax.tax_rate / 2;
      }
    }

    return {
      taxId: tax.tax_code_id,
      name: tax.tax_code_name,
      totalRate: tax.tax_rate,
      cgstRate,
      sgstRate,
      igstRate,
      cessRate,
      isInterState,
    };
  }
}
