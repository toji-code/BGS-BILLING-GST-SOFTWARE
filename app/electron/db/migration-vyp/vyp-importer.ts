import fs from 'fs';
import { CompanyManager } from '../../main/company-manager';
import { getDatabaseConnection } from '../connection';
import { VypReconciler } from './vyp-reconciler';
import { VypImportOptions, VypImportResult } from '../../../src/types/migration';
import { CompanyProfile } from '../../../src/types/company';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const initSqlJs = require('sql.js');

function getAll(db: any, query: string): any[] {
  try {
    const stmt = db.prepare(query);
    const rows: any[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    stmt.free();
    return rows;
  } catch {
    return [];
  }
}

export class VypImporter {
  public static async importVyp(options: VypImportOptions, companyManager: CompanyManager): Promise<VypImportResult> {
    const { vypFilePath, targetCompanyName } = options;

    if (!fs.existsSync(vypFilePath)) {
      throw new Error(`Vyapar file not found at: ${vypFilePath}`);
    }

    // Step 1: Open source .vyp in strictly read-only memory buffer
    const SQL = await initSqlJs();
    const sourceBuffer = fs.readFileSync(vypFilePath);
    const sourceDb = new SQL.Database(sourceBuffer);

    let createdCompanyId = '';
    let createdCompanyName = '';

    try {
      // Step 2: Read firm details from source DB
      let firmProfile: CompanyProfile = {
        firm_name: targetCompanyName || 'Imported Company',
        firm_state: '29-Karnataka',
        firm_phone: '9876543210',
        firm_invoice_prefix: 'INV',
        firm_invoice_number: 0,
        firm_tax_invoice_prefix: 'TAX',
        firm_business_type: 1,
      };

      const firmRows = getAll(sourceDb, 'SELECT * FROM kb_firms LIMIT 1');
      if (firmRows.length > 0) {
        const f = firmRows[0];
        firmProfile = {
          firm_name: targetCompanyName || f.firm_name || 'Imported Company',
          firm_gstin_number: f.firm_gstin_number || undefined,
          firm_state: f.firm_state || '29-Karnataka',
          firm_phone: f.firm_phone || undefined,
          firm_email: f.firm_email || undefined,
          firm_address: f.firm_address || undefined,
          firm_invoice_prefix: f.firm_invoice_prefix || 'INV',
          firm_invoice_number: Number(f.firm_invoice_number) || 0,
          firm_tax_invoice_prefix: f.firm_tax_invoice_prefix || 'TAX',
          firm_business_type: Number(f.firm_business_type) || 1,
          firm_business_category: f.firm_business_category || undefined,
          firm_pincode: f.firm_pincode || undefined,
        };
      }

      // Step 3: Create isolated target company
      const companyMeta = await companyManager.createCompany(firmProfile);
      createdCompanyId = companyMeta.id;
      createdCompanyName = companyMeta.name;

      const targetConn = getDatabaseConnection();

      // Step 4: Ingest entities inside atomic transaction
      const stats = {
        parties: 0,
        items: 0,
        units: 0,
        transactions: 0,
        lineitems: 0,
        payments: 0,
        bankAccounts: 0,
        settings: 0,
      };

      targetConn.transaction(() => {
        // Temporarily disable foreign keys during bulk migration
        targetConn.exec('PRAGMA foreign_keys = OFF;');

        // A. Import Item Units (kb_item_units)
        const units = getAll(sourceDb, 'SELECT * FROM kb_item_units');
        const insertUnit = targetConn.prepare(`
          INSERT OR REPLACE INTO kb_item_units (unit_id, unit_name, unit_short_name, unit_full_name_editable, unit_deletable)
          VALUES (?, ?, ?, ?, ?)
        `);
        for (const u of units) {
          insertUnit.run(
            u.unit_id,
            u.unit_name || 'Unit',
            u.unit_short_name || u.unit_name || 'UNT',
            u.unit_full_name_editable ?? 0,
            u.unit_deletable ?? 0
          );
          stats.units++;
        }

        // B. Import Tax Codes (kb_tax_code)
        const taxes = getAll(sourceDb, 'SELECT * FROM kb_tax_code');
        const insertTax = targetConn.prepare(`
          INSERT OR REPLACE INTO kb_tax_code (tax_code_id, tax_code_name, tax_rate, tax_code_type, tax_rate_type)
          VALUES (?, ?, ?, ?, ?)
        `);
        for (const t of taxes) {
          insertTax.run(
            t.tax_code_id,
            t.tax_code_name || 'Tax',
            Number(t.tax_rate) || 0,
            t.tax_code_type ?? 0,
            t.tax_rate_type ?? null
          );
        }

        // C. Import Parties (kb_names)
        // Clear default seeded parties if any in fresh company to prevent duplicates
        targetConn.exec('DELETE FROM kb_names WHERE name_id > 0;');
        const parties = getAll(sourceDb, 'SELECT * FROM kb_names');
        const insertParty = targetConn.prepare(`
          INSERT INTO kb_names (
            name_id, full_name, phone_number, email, amount, name_gstin_number,
            name_state, address, pincode, name_type, name_is_active, credit_limit, opening_balance
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const p of parties) {
          insertParty.run(
            p.name_id,
            p.full_name || 'Unnamed Party',
            p.phone_number || null,
            p.email || null,
            Number(p.amount) || 0,
            p.name_gstin_number || null,
            p.name_state || null,
            p.address || null,
            p.pincode || null,
            p.name_type ?? 1,
            p.name_is_active ?? 1,
            Number(p.credit_limit) || 0,
            Number(p.opening_balance) || 0
          );
          stats.parties++;
        }

        // D. Import Items (kb_items)
        targetConn.exec('DELETE FROM kb_items WHERE item_id > 0;');
        const items = getAll(sourceDb, 'SELECT * FROM kb_items');
        const insertItem = targetConn.prepare(`
          INSERT INTO kb_items (
            item_id, item_name, item_type, item_code, item_hsn_sac_code,
            item_sale_unit_price, item_purchase_unit_price, item_stock_quantity,
            item_min_stock_quantity, item_stock_value, base_unit_id, item_tax_id,
            item_tax_type, item_mrp, item_wholesale_price, item_is_active, opening_stock_quantity
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const item of items) {
          insertItem.run(
            item.item_id,
            item.item_name || 'Unnamed Item',
            item.item_type ?? 1,
            item.item_code || null,
            item.item_hsn_sac_code || null,
            Number(item.item_sale_unit_price) || 0,
            Number(item.item_purchase_unit_price) || 0,
            Number(item.item_stock_quantity) || 0,
            Number(item.item_min_stock_quantity) || 0,
            Number(item.item_stock_value) || 0,
            item.base_unit_id ?? 1,
            item.item_tax_id ?? 1,
            item.item_tax_type ?? 1,
            Number(item.item_mrp) || 0,
            Number(item.item_wholesale_price) || 0,
            item.item_is_active ?? 1,
            Number(item.opening_stock_quantity) || 0
          );
          stats.items++;
        }

        // E. Import Bank Accounts (kb_bank_accounts)
        const banks = getAll(sourceDb, 'SELECT * FROM kb_bank_accounts');
        const insertBank = targetConn.prepare(`
          INSERT OR REPLACE INTO kb_bank_accounts (
            account_id, account_display_name, bank_name, account_number,
            ifsc_code, opening_balance, current_balance, account_type, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const b of banks) {
          insertBank.run(
            b.account_id,
            b.account_display_name || 'Bank Account',
            b.bank_name || null,
            b.account_number || null,
            b.ifsc_code || null,
            Number(b.opening_balance) || 0,
            Number(b.current_balance) || 0,
            b.account_type ?? 1,
            b.is_active ?? 1
          );
          stats.bankAccounts++;
        }

        // F. Import Transactions (kb_transactions)
        targetConn.exec('DELETE FROM kb_transactions WHERE txn_id > 0;');
        const txns = getAll(sourceDb, 'SELECT * FROM kb_transactions');
        const insertTxn = targetConn.prepare(`
          INSERT INTO kb_transactions (
            txn_id, txn_date_created, txn_date_modified, txn_name_id, txn_firm_id,
            txn_cash_amount, txn_balance_amount, txn_type, txn_date, txn_due_date,
            txn_discount_percent, txn_discount_amount, txn_tax_amount, txn_ref_number_char,
            txn_status, txn_reverse_charge, txn_place_of_supply, txn_round_off_amount,
            txn_itc_applicable, txn_eway_bill_number, txn_irn_number, txn_einvoice_qr,
            txn_payment_type_id, store_id, txn_description
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const t of txns) {
          insertTxn.run(
            t.txn_id,
            t.txn_date_created || new Date().toISOString(),
            t.txn_date_modified || new Date().toISOString(),
            t.txn_name_id || null,
            t.txn_firm_id ?? 1,
            Number(t.txn_cash_amount) || 0,
            Number(t.txn_balance_amount) || 0,
            t.txn_type ?? 1,
            t.txn_date || new Date().toISOString().split('T')[0],
            t.txn_due_date || null,
            Number(t.txn_discount_percent) || 0,
            Number(t.txn_discount_amount) || 0,
            Number(t.txn_tax_amount) || 0,
            t.txn_ref_number_char || '',
            t.txn_status ?? 1,
            t.txn_reverse_charge ?? 0,
            t.txn_place_of_supply || null,
            Number(t.txn_round_off_amount) || 0,
            t.txn_itc_applicable ?? 1,
            t.txn_eway_bill_number || null,
            t.txn_irn_number || null,
            t.txn_einvoice_qr || null,
            t.txn_payment_type_id ?? 1,
            t.store_id ?? 1,
            t.txn_description || null
          );
          stats.transactions++;
        }

        // G. Import Lineitems (kb_lineitems)
        targetConn.exec('DELETE FROM kb_lineitems WHERE lineitem_id > 0;');
        const lineitems = getAll(sourceDb, 'SELECT * FROM kb_lineitems');
        const insertLine = targetConn.prepare(`
          INSERT INTO kb_lineitems (
            lineitem_id, lineitem_txn_id, item_id, item_name, quantity, priceperunit,
            total_amount, lineitem_tax_amount, lineitem_discount_amount, lineitem_discount_percent,
            lineitem_unit_id, lineitem_tax_id, lineitem_mrp, lineitem_batch_number,
            lineitem_expiry_date, lineitem_manufacturing_date, lineitem_serial_number,
            lineitem_free_quantity, lineitem_additional_cess
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (const l of lineitems) {
          insertLine.run(
            l.lineitem_id,
            l.lineitem_txn_id,
            l.item_id || null,
            l.item_name || 'Item',
            Number(l.quantity) || 1,
            Number(l.priceperunit) || 0,
            Number(l.total_amount) || 0,
            Number(l.lineitem_tax_amount) || 0,
            Number(l.lineitem_discount_amount) || 0,
            Number(l.lineitem_discount_percent) || 0,
            l.lineitem_unit_id ?? 1,
            l.lineitem_tax_id ?? 1,
            Number(l.lineitem_mrp) || 0,
            l.lineitem_batch_number || null,
            l.lineitem_expiry_date || null,
            l.lineitem_manufacturing_date || null,
            l.lineitem_serial_number || null,
            Number(l.lineitem_free_quantity) || 0,
            Number(l.lineitem_additional_cess) || 0
          );
          stats.lineitems++;
        }

        // H. Import Linked Transactions (kb_linked_transactions)
        targetConn.exec('DELETE FROM kb_linked_transactions WHERE link_id > 0;');
        const linked = getAll(sourceDb, 'SELECT * FROM kb_linked_transactions');
        const insertLinked = targetConn.prepare(`
          INSERT INTO kb_linked_transactions (link_id, source_txn_id, target_txn_id, linked_amount, link_date)
          VALUES (?, ?, ?, ?, ?)
        `);
        for (const lk of linked) {
          insertLinked.run(
            lk.link_id,
            lk.source_txn_id,
            lk.target_txn_id,
            Number(lk.linked_amount) || 0,
            lk.link_date || new Date().toISOString()
          );
          stats.payments++;
        }

        // I. Import Safe Settings (kb_settings)
        const settings = getAll(sourceDb, 'SELECT * FROM kb_settings');
        const insertSetting = targetConn.prepare(`
          INSERT OR REPLACE INTO kb_settings (setting_key, setting_value)
          VALUES (?, ?)
        `);
        const unsafeKeywords = ['printer_device', 'hardware', 'access_token', 'auth_token', 'device_id', 'cloud_sync'];
        for (const s of settings) {
          const key = (s.setting_key as string) || '';
          const isUnsafe = unsafeKeywords.some((k) => key.toLowerCase().includes(k));
          if (!isUnsafe && key.trim().length > 0) {
            insertSetting.run(key, s.setting_value || '');
            stats.settings++;
          }
        }

        // Re-enable foreign keys
        targetConn.exec('PRAGMA foreign_keys = ON;');
      });

      // Step 5: Run 4-point zero-data-loss reconciliation audit
      const reconciliation = VypReconciler.runAudit(sourceDb, targetConn);

      return {
        success: true,
        companyId: createdCompanyId,
        companyName: createdCompanyName,
        importedStats: stats,
        reconciliation,
      };
    } catch (err: any) {
      console.error('[VypImporter] Migration error:', err);
      return {
        success: false,
        companyId: createdCompanyId,
        companyName: createdCompanyName,
        importedStats: {
          parties: 0,
          items: 0,
          units: 0,
          transactions: 0,
          lineitems: 0,
          payments: 0,
          bankAccounts: 0,
          settings: 0,
        },
        reconciliation: {
          overallPassed: false,
          audits: {
            partyBalance: { name: 'Party Balance', passed: false, sourceValue: 0, targetValue: 0, message: err.message },
            stockQuantity: { name: 'Stock Qty', passed: false, sourceValue: 0, targetValue: 0, message: err.message },
            stockValuation: { name: 'Stock Valuation', passed: false, sourceValue: 0, targetValue: 0, message: err.message },
            transactionTurnover: { name: 'Turnover', passed: false, sourceValue: 0, targetValue: 0, message: err.message },
            sequenceContinuity: { name: 'Sequence', passed: false, sourceValue: 0, targetValue: 0, message: err.message },
          },
        },
        error: err.message || 'Unknown migration error',
      };
    } finally {
      sourceDb.close();
    }
  }
}
