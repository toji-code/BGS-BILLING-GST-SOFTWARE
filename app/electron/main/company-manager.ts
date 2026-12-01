import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { CloseFiscalYearInput, CloseFiscalYearResult, CompanyMeta, CompanyProfile, CompanyRegistry } from '../../src/types/company';
import { openDatabase, getDatabaseConnection } from '../db/connection';
import { MigrationRunner } from '../db/migrations/runner';
import { CompanyRepository } from '../db/repositories/company.repo';

function computeDefaultFiscalYearLabel(refDate = new Date()): string {
  const year = refDate.getFullYear();
  const month = refDate.getMonth() + 1; // 1-12
  const fyStart = month >= 4 ? year : year - 1;
  return `FY ${fyStart}-${String(fyStart + 1).slice(-2)}`;
}

export class CompanyManager {
  private baseDir: string;
  private companiesDir: string;
  private registryFile: string;
  private backupsDir: string;
  private registry: CompanyRegistry = { activeCompanyId: null, companies: [] };

  constructor() {
    // Isolated application directory in local app data: %APPDATA%/BillingApp
    try {
      this.baseDir = path.join(app.getPath('userData'), 'BillingApp');
    } catch {
      this.baseDir = path.join(process.cwd(), '.data');
    }

    this.companiesDir = path.join(this.baseDir, 'companies');
    this.backupsDir = path.join(this.baseDir, 'backups');
    this.registryFile = path.join(this.baseDir, 'companies.json');

    this.ensureDirectories();
    this.loadRegistry();
  }

  private ensureDirectories(): void {
    [this.baseDir, this.companiesDir, this.backupsDir].forEach((dir) => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    });
  }

  private loadRegistry(): void {
    if (fs.existsSync(this.registryFile)) {
      try {
        const raw = fs.readFileSync(this.registryFile, 'utf-8');
        this.registry = JSON.parse(raw);
      } catch (err) {
        console.error('[CompanyManager] Error parsing companies.json, creating new:', err);
        this.registry = { activeCompanyId: null, companies: [] };
      }
    } else {
      this.registry = { activeCompanyId: null, companies: [] };
      this.saveRegistry();
    }
  }

  private saveRegistry(): void {
    fs.writeFileSync(this.registryFile, JSON.stringify(this.registry, null, 2), 'utf-8');
  }

  public getRegistry(): CompanyRegistry {
    return this.registry;
  }

  public getBackupsDir(): string {
    return this.backupsDir;
  }

  public getCompaniesDir(): string {
    return this.companiesDir;
  }

  public getBaseDir(): string {
    return this.baseDir;
  }

  public listCompanies(): CompanyMeta[] {
    return this.registry.companies;
  }

  public getActiveCompany(): CompanyMeta | null {
    if (!this.registry.activeCompanyId) return null;
    return this.registry.companies.find((c) => c.id === this.registry.activeCompanyId) || null;
  }

  public async initialize(): Promise<CompanyMeta> {
    if (this.registry.companies.length === 0) {
      console.log('[CompanyManager] No companies found. Creating default company...');
      return await this.createCompany({
        firm_name: 'My Business Enterprise',
        firm_state: '29-Karnataka',
        firm_phone: '9876543210',
        firm_invoice_prefix: 'INV',
        firm_invoice_number: 0,
        firm_tax_invoice_prefix: 'TAX',
        firm_business_type: 1,
      });
    }

    let active = this.getActiveCompany();
    if (!active) {
      active = this.registry.companies[0];
      this.registry.activeCompanyId = active.id;
      this.saveRegistry();
    }

    let changed = false;
    for (const c of this.registry.companies) {
      if (!c.fiscalYearLabel && !c.isFiscalArchive) {
        c.fiscalYearLabel = computeDefaultFiscalYearLabel();
        changed = true;
      }
    }
    if (changed) this.saveRegistry();

    await this.openCompanyDatabase(active);
    return active;
  }

  public async createCompany(profile: CompanyProfile): Promise<CompanyMeta> {
    const id = 'COMP_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const sanitizedName = profile.firm_name.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 24);
    const dbFileName = `${sanitizedName}_${id}.sqlite`;
    const dbPath = path.join(this.companiesDir, dbFileName);

    const meta: CompanyMeta = {
      id,
      name: profile.firm_name,
      gstin: profile.firm_gstin_number || undefined,
      state: profile.firm_state,
      phone: profile.firm_phone || undefined,
      dbFileName,
      dbPath,
      createdAt: new Date().toISOString(),
      lastOpenedAt: new Date().toISOString(),
      fiscalYearLabel: computeDefaultFiscalYearLabel(),
    };

    // Open DB, run migrations and seed data
    const conn = await openDatabase(dbPath);
    const runner = new MigrationRunner(conn);
    runner.runMigrations();

    // Save profile to kb_firms
    const companyRepo = new CompanyRepository();
    companyRepo.saveProfile(profile);

    this.registry.companies.push(meta);
    this.registry.activeCompanyId = id;
    this.saveRegistry();

    console.log(`[CompanyManager] Company "${profile.firm_name}" created at ${dbPath}`);
    return meta;
  }

  public async switchCompany(companyId: string): Promise<CompanyMeta> {
    const target = this.registry.companies.find((c) => c.id === companyId);
    if (!target) {
      throw new Error(`Company with id "${companyId}" not found in registry.`);
    }

    if (this.registry.activeCompanyId === companyId) {
      return target;
    }

    console.log(`[CompanyManager] Switching from active to company "${target.name}" (${target.id})...`);
    await this.openCompanyDatabase(target);

    this.registry.activeCompanyId = companyId;
    target.lastOpenedAt = new Date().toISOString();
    this.saveRegistry();

    return target;
  }

  private async openCompanyDatabase(meta: CompanyMeta): Promise<void> {
    const conn = await openDatabase(meta.dbPath);
    const runner = new MigrationRunner(conn);
    runner.runMigrations();
  }

  public async backupActiveCompany(customDestDir?: string): Promise<string> {
    const active = this.getActiveCompany();
    if (!active) {
      throw new Error('No active company to backup.');
    }

    const conn = getDatabaseConnection();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupName = `BACKUP_${active.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_${timestamp}.sqlite`;
    const targetDir = customDestDir || this.backupsDir;
    const backupPath = path.join(targetDir, backupName);

    conn.backup(backupPath);
    console.log(`[CompanyManager] Backup created at: ${backupPath}`);
    return backupPath;
  }

  public async closeFiscalYearAndRollover(input: CloseFiscalYearInput): Promise<CloseFiscalYearResult> {
    const active = this.getActiveCompany();
    if (!active) {
      throw new Error('No active company found to close fiscal year.');
    }
    if (active.isFiscalArchive) {
      throw new Error('Cannot close an archived fiscal year. Please switch to your active fiscal year first.');
    }

    const conn = getDatabaseConnection();
    const closingDate = input.closingDate || new Date().toISOString().slice(0, 10);

    // 1. Compute Fiscal Year financial summary before archiving
    const salesRow = conn
      .prepare(`
        SELECT COALESCE(SUM(
          CASE WHEN txn_type IN (1, 101) THEN (txn_cash_amount + txn_balance_amount)
               WHEN txn_type = 21 THEN -(txn_cash_amount + txn_balance_amount)
               ELSE 0 END
        ), 0.0) AS total_sales
        FROM kb_transactions
        WHERE txn_type IN (1, 101, 21) AND txn_status != 4 AND SUBSTR(txn_date, 1, 10) <= ?
      `)
      .get(closingDate) as any;

    const purchasesRow = conn
      .prepare(`
        SELECT COALESCE(SUM(
          CASE WHEN txn_type = 2 THEN (txn_cash_amount + txn_balance_amount)
               WHEN txn_type = 23 THEN -(txn_cash_amount + txn_balance_amount)
               ELSE 0 END
        ), 0.0) AS total_purchases
        FROM kb_transactions
        WHERE txn_type IN (2, 23) AND txn_status != 4 AND SUBSTR(txn_date, 1, 10) <= ?
      `)
      .get(closingDate) as any;

    const expensesRow = conn
      .prepare(`
        SELECT COALESCE(SUM(CASE WHEN txn_total_amount > 0 THEN txn_total_amount ELSE (txn_cash_amount + txn_balance_amount) END), 0.0) AS total_expenses
        FROM kb_transactions
        WHERE txn_type = 7 AND txn_status != 4 AND SUBSTR(txn_date, 1, 10) <= ?
      `)
      .get(closingDate) as any;

    const totalSales = Math.round((Number(salesRow?.total_sales || 0)) * 100) / 100;
    const totalPurchases = Math.round((Number(purchasesRow?.total_purchases || 0)) * 100) / 100;
    const totalExpenses = Math.round((Number(expensesRow?.total_expenses || 0)) * 100) / 100;
    const netProfit = Math.round((totalSales - totalPurchases - totalExpenses) * 100) / 100;

    // 2. Freeze a complete copy of the closed fiscal year SQLite database
    const archiveId = 'FY_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);
    const baseName = active.name.replace(/\s*\(FY.*?\)$/i, '').trim() || active.name;
    const sanitizedName = baseName.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 20);
    const sanitizedFy = input.closedFiscalYearLabel.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 16);
    const archiveFileName = `${sanitizedName}_${sanitizedFy}_${archiveId}.sqlite`;
    const archiveDbPath = path.join(this.companiesDir, archiveFileName);

    conn.backup(archiveDbPath);

    const archivedMeta: CompanyMeta = {
      id: archiveId,
      name: `${baseName} (${input.closedFiscalYearLabel})`,
      gstin: active.gstin,
      state: active.state,
      phone: active.phone,
      dbFileName: archiveFileName,
      dbPath: archiveDbPath,
      createdAt: active.createdAt,
      lastOpenedAt: new Date().toISOString(),
      fiscalYearLabel: input.closedFiscalYearLabel,
      isFiscalArchive: true,
      closedAt: new Date().toISOString(),
      closingDate,
      parentCompanyId: active.parentCompanyId || active.id,
      netProfitClosed: netProfit,
    };

    // 3. Roll over the active workspace cleanly:
    // Preserve Parties, Items/Stock/Units/Tax/Categories, Bank Accounts, Stores & Settings.
    // Clear Sales, Purchases, Expenses, Payments, Orders, Challans & Journal Entries for the fresh Fiscal Year.
    const safeDelete = (table: string) => {
      try {
        conn.prepare(`DELETE FROM ${table}`).run();
      } catch {
        // Optional table may not exist in older schemas
      }
    };

    conn.transaction(() => {
      safeDelete('kb_linked_transactions');
      safeDelete('kb_lineitems');
      safeDelete('kb_cheque_register');
      safeDelete('kb_cash_adjustments');
      safeDelete('journal_entry_lines');
      safeDelete('journal_entries');
      safeDelete('kb_item_adjustments');
      safeDelete('store_transfer_items');
      safeDelete('store_transfers');
      safeDelete('manufacturing_orders');
      safeDelete('kb_loan_transactions');
      safeDelete('kb_transactions');

      conn.prepare('UPDATE kb_prefix SET sequence_num = 1').run();
      conn.prepare('UPDATE kb_firms SET firm_invoice_number = 0').run();

      if (input.carryForwardBalances === false) {
        conn.prepare('UPDATE kb_names SET amount = 0.0').run();
        conn.prepare('UPDATE kb_bank_accounts SET opening_balance = 0.0, current_balance = 0.0').run();
        conn.prepare('UPDATE chart_of_accounts SET current_balance = 0.0').run();
      } else {
        conn.prepare('UPDATE kb_bank_accounts SET opening_balance = current_balance').run();
      }
    });

    // 4. Update Registry with new active FY label and archived previous FY entry
    active.fiscalYearLabel = input.newFiscalYearLabel;
    active.lastOpenedAt = new Date().toISOString();
    this.registry.companies.push(archivedMeta);
    this.saveRegistry();

    return {
      success: true,
      archivedCompany: archivedMeta,
      activeCompany: active,
      netProfit,
      totalSales,
      totalPurchases,
      totalExpenses,
      closingDate,
    };
  }

  public renameFiscalYear(companyId: string, newLabel: string): CompanyMeta {
    const clean = (newLabel || '').trim();
    if (!clean) {
      throw new Error('Fiscal year name cannot be empty.');
    }
    const target = this.registry.companies.find((c) => c.id === companyId);
    if (!target) {
      throw new Error(`Fiscal year entry "${companyId}" not found.`);
    }

    target.fiscalYearLabel = clean;
    if (target.isFiscalArchive) {
      const baseName = target.name.replace(/\s*\([^)]*\)\s*$/, '').trim() || target.name;
      target.name = `${baseName} (${clean})`;
    }
    this.saveRegistry();
    return target;
  }

  public setFiscalYearArchived(companyId: string, archived: boolean): CompanyMeta {
    const target = this.registry.companies.find((c) => c.id === companyId);
    if (!target) {
      throw new Error(`Fiscal year entry "${companyId}" not found.`);
    }

    target.isFiscalArchive = archived;
    const baseName = target.name.replace(/\s*\([^)]*\)\s*$/, '').trim() || target.name;
    if (archived && target.fiscalYearLabel) {
      target.name = `${baseName} (${target.fiscalYearLabel})`;
      if (!target.closedAt) target.closedAt = new Date().toISOString();
    } else if (!archived) {
      target.name = baseName;
    }

    this.saveRegistry();
    return target;
  }

  public async deleteFiscalYear(companyId: string): Promise<{ switchedToCompanyId?: string }> {
    const target = this.registry.companies.find((c) => c.id === companyId);
    if (!target) {
      throw new Error(`Fiscal year entry "${companyId}" not found.`);
    }

    const rootId = target.parentCompanyId || target.id;
    const companyBooks = this.registry.companies.filter((c) => (c.parentCompanyId || c.id) === rootId);
    if (companyBooks.length <= 1) {
      throw new Error('Cannot delete the only remaining fiscal year book for this company.');
    }

    const remaining = companyBooks.filter((c) => c.id !== companyId);
    const fallback = remaining.find((c) => !c.isFiscalArchive) || remaining[0];

    // If the deleted book was the root ID for sibling books, re-anchor siblings cleanly to the fallback ID
    if (target.id === rootId && fallback) {
      const newRootId = fallback.id;
      for (const c of remaining) {
        if (c.id === newRootId) {
          delete c.parentCompanyId;
        } else {
          c.parentCompanyId = newRootId;
        }
      }
    }

    let switchedToCompanyId: string | undefined;
    if (this.registry.activeCompanyId === companyId && fallback) {
      await this.switchCompany(fallback.id);
      switchedToCompanyId = fallback.id;
    }

    this.registry.companies = this.registry.companies.filter((c) => c.id !== companyId);
    this.saveRegistry();

    // Remove the isolated SQLite file if inside companiesDir
    try {
      const resolvedDb = path.resolve(target.dbPath);
      const resolvedCompaniesDir = path.resolve(this.companiesDir);
      if (resolvedDb.startsWith(resolvedCompaniesDir) && fs.existsSync(resolvedDb)) {
        fs.unlinkSync(resolvedDb);
      }
    } catch (err) {
      console.warn('[CompanyManager] Could not remove deleted fiscal year DB file:', err);
    }

    return { switchedToCompanyId };
  }
}
