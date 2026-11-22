import { getDatabaseConnection } from '../connection';
import { CompanyProfile } from '../../../src/types/company';

export class CompanyRepository {
  public getProfile(): CompanyProfile | null {
    const db = getDatabaseConnection();
    const row = db.prepare('SELECT * FROM kb_firms ORDER BY firm_id ASC LIMIT 1').get();
    return (row as CompanyProfile) || null;
  }

  public saveProfile(profile: CompanyProfile): CompanyProfile {
    const db = getDatabaseConnection();
    const existing = this.getProfile();

    if (existing && existing.firm_id) {
      db.prepare(`
        UPDATE kb_firms SET
          firm_name = ?,
          firm_gstin_number = ?,
          firm_state = ?,
          firm_phone = ?,
          firm_email = ?,
          firm_address = ?,
          firm_pincode = ?,
          firm_invoice_prefix = ?,
          firm_bank_name = ?,
          firm_bank_account_number = ?,
          firm_bank_ifsc_code = ?,
          firm_upi_bank_account_number = ?,
          firm_business_type = ?,
          firm_business_category = ?,
          firm_date_modified = CURRENT_TIMESTAMP
        WHERE firm_id = ?
      `).run(
        profile.firm_name,
        profile.firm_gstin_number || '',
        profile.firm_state,
        profile.firm_phone || '',
        profile.firm_email || '',
        profile.firm_address || '',
        profile.firm_pincode || '',
        profile.firm_invoice_prefix || 'INV',
        profile.firm_bank_name || '',
        profile.firm_bank_account_number || '',
        profile.firm_bank_ifsc_code || '',
        profile.firm_upi_bank_account_number || '',
        profile.firm_business_type ?? 1,
        profile.firm_business_category || '',
        existing.firm_id
      );
      return { ...existing, ...profile };
    } else {
      const res = db.prepare(`
        INSERT INTO kb_firms (
          firm_name, firm_gstin_number, firm_state, firm_phone, firm_email,
          firm_address, firm_pincode, firm_invoice_prefix, firm_bank_name,
          firm_bank_account_number, firm_bank_ifsc_code, firm_upi_bank_account_number,
          firm_business_type, firm_business_category
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        profile.firm_name,
        profile.firm_gstin_number || '',
        profile.firm_state,
        profile.firm_phone || '',
        profile.firm_email || '',
        profile.firm_address || '',
        profile.firm_pincode || '',
        profile.firm_invoice_prefix || 'INV',
        profile.firm_bank_name || '',
        profile.firm_bank_account_number || '',
        profile.firm_bank_ifsc_code || '',
        profile.firm_upi_bank_account_number || '',
        profile.firm_business_type ?? 1,
        profile.firm_business_category || ''
      );
      return { ...profile, firm_id: res.lastInsertRowid };
    }
  }
}
