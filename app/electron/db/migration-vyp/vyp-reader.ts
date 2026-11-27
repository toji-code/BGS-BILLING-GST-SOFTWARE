import fs from 'fs';
import path from 'path';
import { VypPreviewSummary } from '../../../src/types/migration';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const initSqlJs = require('sql.js');

/**
 * Reads and inspects a Vyapar .vyp database file in strictly read-only mode in memory.
 * NEVER writes to or locks the source file.
 */
export class VypReader {
  public static async inspect(vypFilePath: string): Promise<VypPreviewSummary> {
    const fileName = path.basename(vypFilePath);

    if (!fs.existsSync(vypFilePath)) {
      return {
        fileName,
        fileSizeBytes: 0,
        companyName: '',
        gstin: '',
        state: '',
        phone: '',
        address: '',
        financialYear: '',
        totalParties: 0,
        totalCustomers: 0,
        totalSuppliers: 0,
        totalItems: 0,
        totalTransactions: 0,
        totalInvoices: 0,
        totalBankAccounts: 0,
        totalSettings: 0,
        isValidVyp: false,
        error: `File does not exist: ${vypFilePath}`,
      };
    }

    const stats = fs.statSync(vypFilePath);
    const fileSizeBytes = stats.size;

    // Validate SQLite 3 magic header ("SQLite format 3\0")
    const headerBuffer = Buffer.alloc(16);
    const fd = fs.openSync(vypFilePath, 'r');
    fs.readSync(fd, headerBuffer, 0, 16, 0);
    fs.closeSync(fd);

    const magic = headerBuffer.toString('utf-8', 0, 15);
    if (!magic.startsWith('SQLite format 3')) {
      return {
        fileName,
        fileSizeBytes,
        companyName: '',
        gstin: '',
        state: '',
        phone: '',
        address: '',
        financialYear: '',
        totalParties: 0,
        totalCustomers: 0,
        totalSuppliers: 0,
        totalItems: 0,
        totalTransactions: 0,
        totalInvoices: 0,
        totalBankAccounts: 0,
        totalSettings: 0,
        isValidVyp: false,
        error: 'Invalid file format: Not a valid SQLite 3 database (.vyp)',
      };
    }

    try {
      const SQL = await initSqlJs();
      const fileBuffer = fs.readFileSync(vypFilePath);
      const db = new SQL.Database(fileBuffer);

      try {
        // Query firm details
        let companyName = 'Migrated Company';
        let gstin = '';
        let state = '';
        let phone = '';
        let address = '';

        try {
          const firmStmt = db.prepare('SELECT firm_name, firm_gstin_number, firm_state, firm_phone, firm_address FROM kb_firms LIMIT 1');
          if (firmStmt.step()) {
            const firm = firmStmt.getAsObject();
            companyName = (firm.firm_name as string) || companyName;
            gstin = (firm.firm_gstin_number as string) || '';
            state = (firm.firm_state as string) || '';
            phone = (firm.firm_phone as string) || '';
            address = (firm.firm_address as string) || '';
          }
          firmStmt.free();
        } catch {
          // Table might not exist or empty
        }

        // Query party stats
        let totalParties = 0;
        let totalCustomers = 0;
        let totalSuppliers = 0;
        try {
          const partyStmt = db.prepare('SELECT COUNT(*) as cnt, name_type FROM kb_names WHERE name_is_active = 1 GROUP BY name_type');
          while (partyStmt.step()) {
            const row = partyStmt.getAsObject();
            const count = Number(row.cnt) || 0;
            totalParties += count;
            if (row.name_type === 1) totalCustomers += count;
            if (row.name_type === 2) totalSuppliers += count;
          }
          partyStmt.free();
        } catch {
          // fallback if name_is_active not present
          try {
            const partyStmt = db.prepare('SELECT COUNT(*) as cnt, name_type FROM kb_names GROUP BY name_type');
            while (partyStmt.step()) {
              const row = partyStmt.getAsObject();
              const count = Number(row.cnt) || 0;
              totalParties += count;
              if (row.name_type === 1) totalCustomers += count;
              if (row.name_type === 2) totalSuppliers += count;
            }
            partyStmt.free();
          } catch {
            // ignore
          }
        }

        // Query items
        let totalItems = 0;
        try {
          const itemStmt = db.prepare('SELECT COUNT(*) as cnt FROM kb_items');
          if (itemStmt.step()) {
            totalItems = Number(itemStmt.getAsObject().cnt) || 0;
          }
          itemStmt.free();
        } catch {
          // ignore
        }

        // Query transactions & invoices (sale invoices: txn_type = 1)
        let totalTransactions = 0;
        let totalInvoices = 0;
        try {
          const txnStmt = db.prepare('SELECT COUNT(*) as cnt, txn_type FROM kb_transactions GROUP BY txn_type');
          while (txnStmt.step()) {
            const row = txnStmt.getAsObject();
            const count = Number(row.cnt) || 0;
            totalTransactions += count;
            if (row.txn_type === 1) totalInvoices += count;
          }
          txnStmt.free();
        } catch {
          // ignore
        }

        // Query bank accounts
        let totalBankAccounts = 0;
        try {
          const bankStmt = db.prepare('SELECT COUNT(*) as cnt FROM kb_bank_accounts');
          if (bankStmt.step()) {
            totalBankAccounts = Number(bankStmt.getAsObject().cnt) || 0;
          }
          bankStmt.free();
        } catch {
          // ignore
        }

        // Query settings
        let totalSettings = 0;
        try {
          const setStmt = db.prepare('SELECT COUNT(*) as cnt FROM kb_settings');
          if (setStmt.step()) {
            totalSettings = Number(setStmt.getAsObject().cnt) || 0;
          }
          setStmt.free();
        } catch {
          // ignore
        }

        return {
          fileName,
          fileSizeBytes,
          companyName,
          gstin,
          state,
          phone,
          address,
          financialYear: `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
          totalParties,
          totalCustomers,
          totalSuppliers,
          totalItems,
          totalTransactions,
          totalInvoices,
          totalBankAccounts,
          totalSettings,
          isValidVyp: true,
        };
      } finally {
        db.close();
      }
    } catch (err: any) {
      return {
        fileName,
        fileSizeBytes,
        companyName: '',
        gstin: '',
        state: '',
        phone: '',
        address: '',
        financialYear: '',
        totalParties: 0,
        totalCustomers: 0,
        totalSuppliers: 0,
        totalItems: 0,
        totalTransactions: 0,
        totalInvoices: 0,
        totalBankAccounts: 0,
        totalSettings: 0,
        isValidVyp: false,
        error: `Failed to inspect .vyp file: ${err.message}`,
      };
    }
  }
}
