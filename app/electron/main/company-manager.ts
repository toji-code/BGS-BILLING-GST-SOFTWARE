import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import { CompanyMeta, CompanyProfile, CompanyRegistry } from '../../src/types/company';
import { openDatabase, getDatabaseConnection } from '../db/connection';
import { MigrationRunner } from '../db/migrations/runner';
import { CompanyRepository } from '../db/repositories/company.repo';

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
}
