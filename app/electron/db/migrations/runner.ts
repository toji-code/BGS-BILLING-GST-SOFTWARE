import fs from 'fs';
import path from 'path';
import { SQLiteConnection } from '../connection';
import {
  DEFAULT_TAXES,
  DEFAULT_TAX_MAPPINGS,
  DEFAULT_UNITS,
  DEFAULT_PAYMENT_TYPES,
  DEFAULT_SETTINGS,
} from '../seed/default_data';

export class MigrationRunner {
  private db: SQLiteConnection;

  constructor(db: SQLiteConnection) {
    this.db = db;
  }

  public runMigrations(): void {
    // 1. Ensure migrations ledger exists
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(64) PRIMARY KEY,
        applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Check if 001_initial_schema is applied
    const applied = this.db
      .prepare('SELECT version FROM schema_migrations WHERE version = ?')
      .get('001_initial_schema');

    if (!applied) {
      console.log('[Migration] Applying 001_initial_schema.sql...');
      this.applyInitialSchema();
      this.seedInitialData();
      this.db
        .prepare('INSERT INTO schema_migrations (version) VALUES (?)')
        .run('001_initial_schema');
      console.log('[Migration] 001_initial_schema applied successfully.');
    } else {
      console.log('[Migration] 001_initial_schema is already applied.');
    }
  }

  private applyInitialSchema(): void {
    // Read 001_initial_schema.sql
    const sqlPath = path.join(__dirname, '001_initial_schema.sql');
    let sqlContent = '';
    if (fs.existsSync(sqlPath)) {
      sqlContent = fs.readFileSync(sqlPath, 'utf-8');
    } else {
      // Fallback relative to project root or compiled path
      const altPath = path.resolve(__dirname, '../../electron/db/migrations/001_initial_schema.sql');
      if (fs.existsSync(altPath)) {
        sqlContent = fs.readFileSync(altPath, 'utf-8');
      } else {
        throw new Error(`Cannot locate 001_initial_schema.sql at ${sqlPath} or ${altPath}`);
      }
    }

    // Execute schema statements in a transaction
    this.db.transaction(() => {
      // Split on semicolon statements that are non-empty
      const statements = sqlContent
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.startsWith('--'));

      for (const stmt of statements) {
        this.db.exec(stmt + ';');
      }
    });
  }

  private seedInitialData(): void {
    console.log('[Seed] Seeding default GST tax slabs, units, settings, and payment types...');

    this.db.transaction(() => {
      // 1. Seed Tax Codes (33 codes)
      const taxStmt = this.db.prepare(`
        INSERT OR IGNORE INTO kb_tax_code 
        (tax_code_id, tax_code_name, tax_rate, tax_code_type, tax_rate_type) 
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const t of DEFAULT_TAXES) {
        taxStmt.run(t.tax_code_id, t.tax_code_name, t.tax_rate, t.tax_code_type, t.tax_rate_type);
      }

      // 2. Seed Tax Mappings (16 mappings)
      const mapStmt = this.db.prepare(`
        INSERT OR IGNORE INTO kb_tax_mapping
        (tax_mapping_id, tax_mapping_group_id, tax_mapping_code_id)
        VALUES (?, ?, ?)
      `);
      for (const m of DEFAULT_TAX_MAPPINGS) {
        mapStmt.run(m.tax_mapping_id, m.tax_mapping_group_id, m.tax_mapping_code_id);
      }

      // 3. Seed Units (29 units)
      const unitStmt = this.db.prepare(`
        INSERT OR IGNORE INTO kb_item_units
        (unit_id, unit_name, unit_short_name, unit_full_name_editable, unit_deletable)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const u of DEFAULT_UNITS) {
        unitStmt.run(u.unit_id, u.unit_name, u.unit_short_name, u.unit_full_name_editable, u.unit_deletable);
      }

      // 4. Seed Payment Types
      const paymentStmt = this.db.prepare(`
        INSERT OR IGNORE INTO kb_paymentTypes
        (payment_type_id, payment_type_name, is_active)
        VALUES (?, ?, ?)
      `);
      for (const p of DEFAULT_PAYMENT_TYPES) {
        paymentStmt.run(p.payment_type_id, p.payment_type_name, p.is_active);
      }

      // 5. Seed Default Settings (390+ configuration values)
      const settingStmt = this.db.prepare(`
        INSERT OR IGNORE INTO kb_settings
        (setting_key, setting_value)
        VALUES (?, ?)
      `);
      for (const s of DEFAULT_SETTINGS) {
        settingStmt.run(s.setting_key, s.setting_value);
      }
    });

    console.log('[Seed] Seeding completed.');
  }
}
