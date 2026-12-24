import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { BACKUPS_DIR, DB_PATH, ensureDataDirs } from './config.ts';

let dbInstance: DatabaseSync | null = null;

export function getDb(customPath?: string): DatabaseSync {
  if (customPath) {
    const dir = path.dirname(customPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const db = new DatabaseSync(customPath);
    configureDb(db);
    runMigrations(db);
    return db;
  }

  if (!dbInstance) {
    ensureDataDirs();
    dbInstance = new DatabaseSync(DB_PATH);
    configureDb(dbInstance);
    runMigrations(dbInstance);
  }
  return dbInstance;
}

export function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function configureDb(db: DatabaseSync) {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
}

export function runMigrations(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const applied = new Set<number>(
    (db.prepare('SELECT version FROM schema_migrations').all() as { version: number }[]).map(
      (r) => r.version
    )
  );

  const migrations: { version: number; name: string; sql: string }[] = [
    {
      version: 1,
      name: 'initial_biomedical_knowledge_base',
      sql: `
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          full_name TEXT NOT NULL,
          role TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          token_hash TEXT NOT NULL UNIQUE,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
        CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

        CREATE TABLE IF NOT EXISTS disease_categories (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          name_en TEXT NOT NULL,
          name_uz TEXT NOT NULL,
          description TEXT,
          sort_order INTEGER NOT NULL DEFAULT 100
        );

        CREATE TABLE IF NOT EXISTS diseases (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          official_name TEXT NOT NULL,
          official_name_uz TEXT,
          latin_name TEXT,
          alternative_names TEXT NOT NULL DEFAULT '[]',
          medical_terminology TEXT NOT NULL DEFAULT '[]',
          icd10_code TEXT,
          icd11_code TEXT,
          mondo_id TEXT,
          doid TEXT,
          category_id TEXT NOT NULL,

          definition TEXT,
          definition_uz TEXT,
          classification TEXT,
          etiology TEXT,
          risk_factors TEXT,
          pathogenesis TEXT,
          pathophysiology TEXT,
          genetics TEXT,
          molecular_mechanisms TEXT,
          cellular_changes TEXT,
          tissue_changes TEXT,
          organ_effects TEXT,
          symptoms TEXT NOT NULL DEFAULT '[]',
          clinical_manifestations TEXT,
          diagnostic_methods TEXT NOT NULL DEFAULT '[]',
          laboratory_biomarkers TEXT NOT NULL DEFAULT '[]',
          disease_stages TEXT NOT NULL DEFAULT '[]',
          complications TEXT,
          treatment_approaches TEXT NOT NULL DEFAULT '[]',
          prevention TEXT,
          prognosis TEXT,

          publication_status TEXT NOT NULL DEFAULT 'draft',
          verification_status TEXT NOT NULL DEFAULT 'unreviewed',
          badge_label TEXT,
          badge_variant TEXT NOT NULL DEFAULT 'caution',
          primary_organ_id TEXT,
          impact_percent INTEGER,
          primary_marker_label TEXT,
          primary_marker_value TEXT,
          source_metadata TEXT NOT NULL DEFAULT '{}',
          import_job_id TEXT,
          is_deleted INTEGER NOT NULL DEFAULT 0,
          deleted_at TEXT,
          deleted_by TEXT,
          version INTEGER NOT NULL DEFAULT 1,
          created_by TEXT,
          updated_by TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (category_id) REFERENCES disease_categories(id)
        );
        CREATE INDEX IF NOT EXISTS idx_diseases_name ON diseases(official_name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_diseases_category ON diseases(category_id);
        CREATE INDEX IF NOT EXISTS idx_diseases_status ON diseases(publication_status, is_deleted);
        CREATE INDEX IF NOT EXISTS idx_diseases_verif ON diseases(verification_status);
        CREATE INDEX IF NOT EXISTS idx_diseases_icd10 ON diseases(icd10_code);
        CREATE INDEX IF NOT EXISTS idx_diseases_icd11 ON diseases(icd11_code);
        CREATE INDEX IF NOT EXISTS idx_diseases_mondo ON diseases(mondo_id);
        CREATE INDEX IF NOT EXISTS idx_diseases_doid ON diseases(doid);
        CREATE INDEX IF NOT EXISTS idx_diseases_import ON diseases(import_job_id);

        CREATE VIRTUAL TABLE IF NOT EXISTS diseases_fts USING fts5(
          disease_id UNINDEXED,
          official_name,
          official_name_uz,
          latin_name,
          codes,
          definition,
          symptoms
        );

        CREATE TABLE IF NOT EXISTS biological_entities (
          id TEXT PRIMARY KEY,
          entity_type TEXT NOT NULL,
          name TEXT NOT NULL,
          name_uz TEXT,
          external_id TEXT,
          description TEXT,
          status TEXT NOT NULL DEFAULT 'active',
          verification_status TEXT NOT NULL DEFAULT 'unreviewed',
          metadata TEXT NOT NULL DEFAULT '{}',
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_by TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_bio_type ON biological_entities(entity_type, is_deleted);
        CREATE INDEX IF NOT EXISTS idx_bio_name ON biological_entities(name COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_bio_ext ON biological_entities(external_id);

        CREATE TABLE IF NOT EXISTS scientific_sources (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          authors TEXT,
          journal_or_source TEXT NOT NULL,
          identifier_type TEXT NOT NULL DEFAULT 'OTHER',
          identifier_value TEXT,
          publication_year INTEGER,
          study_type TEXT,
          population TEXT,
          sample_size INTEGER,
          evidence_quality TEXT NOT NULL DEFAULT 'unassessed',
          limitations TEXT,
          url TEXT,
          license_info TEXT,
          attribution TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unreviewed',
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_by TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_sources_ident ON scientific_sources(identifier_value);
        CREATE INDEX IF NOT EXISTS idx_sources_verif ON scientific_sources(verification_status);

        CREATE TABLE IF NOT EXISTS disease_sources (
          disease_id TEXT NOT NULL,
          source_id TEXT NOT NULL,
          note TEXT,
          PRIMARY KEY (disease_id, source_id),
          FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE CASCADE,
          FOREIGN KEY (source_id) REFERENCES scientific_sources(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS biological_relationships (
          id TEXT PRIMARY KEY,
          source_kind TEXT NOT NULL,
          source_id TEXT NOT NULL,
          target_kind TEXT NOT NULL,
          target_id TEXT NOT NULL,
          relationship_type TEXT NOT NULL,
          effect_mode TEXT NOT NULL DEFAULT 'direct',
          confidence_score INTEGER,
          evidence_class TEXT NOT NULL DEFAULT 'unreviewed',
          scientific_source_id TEXT,
          evidence_note TEXT,
          verification_status TEXT NOT NULL DEFAULT 'unreviewed',
          is_deleted INTEGER NOT NULL DEFAULT 0,
          created_by TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (scientific_source_id) REFERENCES scientific_sources(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_rel_source ON biological_relationships(source_kind, source_id, is_deleted);
        CREATE INDEX IF NOT EXISTS idx_rel_target ON biological_relationships(target_kind, target_id, is_deleted);
        CREATE INDEX IF NOT EXISTS idx_rel_type ON biological_relationships(relationship_type);

        CREATE TABLE IF NOT EXISTS import_jobs (
          id TEXT PRIMARY KEY,
          filename TEXT NOT NULL,
          file_format TEXT NOT NULL,
          file_size INTEGER NOT NULL,
          adapter_name TEXT NOT NULL DEFAULT 'generic',
          status TEXT NOT NULL DEFAULT 'preview',
          total_records INTEGER NOT NULL DEFAULT 0,
          valid_records INTEGER NOT NULL DEFAULT 0,
          duplicate_records INTEGER NOT NULL DEFAULT 0,
          conflict_records INTEGER NOT NULL DEFAULT 0,
          imported_count INTEGER NOT NULL DEFAULT 0,
          skipped_count INTEGER NOT NULL DEFAULT 0,
          missing_field_summary TEXT NOT NULL DEFAULT '{}',
          validation_errors TEXT NOT NULL DEFAULT '[]',
          preview_records TEXT NOT NULL DEFAULT '[]',
          source_metadata TEXT NOT NULL DEFAULT '{}',
          imported_disease_ids TEXT NOT NULL DEFAULT '[]',
          created_by TEXT,
          approved_by TEXT,
          created_at TEXT NOT NULL,
          completed_at TEXT
        );

        CREATE TABLE IF NOT EXISTS review_history (
          id TEXT PRIMARY KEY,
          disease_id TEXT NOT NULL,
          from_status TEXT,
          to_status TEXT NOT NULL,
          verification_from TEXT,
          verification_to TEXT,
          actor_id TEXT,
          actor_email TEXT,
          comment TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_review_disease ON review_history(disease_id);

        CREATE TABLE IF NOT EXISTS audit_logs (
          id TEXT PRIMARY KEY,
          actor_id TEXT,
          actor_email TEXT,
          actor_role TEXT,
          action TEXT NOT NULL,
          entity_type TEXT NOT NULL,
          entity_id TEXT,
          changed_fields TEXT NOT NULL DEFAULT '[]',
          summary TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);

        -- Enforce append-only immutability on audit_logs at the database level
        CREATE TRIGGER IF NOT EXISTS trg_audit_no_update
        BEFORE UPDATE ON audit_logs
        BEGIN
          SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be modified');
        END;

        CREATE TRIGGER IF NOT EXISTS trg_audit_no_delete
        BEFORE DELETE ON audit_logs
        BEGIN
          SELECT RAISE(ABORT, 'Audit logs are append-only and cannot be deleted');
        END;
      `,
    },
  ];

  for (const m of migrations) {
    if (!applied.has(m.version)) {
      db.exec('BEGIN TRANSACTION;');
      try {
        db.exec(m.sql);
        db.prepare(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
        ).run(m.version, m.name, new Date().toISOString());
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    }
  }
}

export function syncDiseaseFts(db: DatabaseSync, diseaseId: string) {
  db.prepare('DELETE FROM diseases_fts WHERE disease_id = ?').run(diseaseId);
  const row = db
    .prepare(
      `SELECT id, official_name, official_name_uz, latin_name, icd10_code, icd11_code, mondo_id, doid, definition, symptoms, is_deleted
       FROM diseases WHERE id = ?`
    )
    .get(diseaseId) as Record<string, string | number | null> | undefined;

  if (!row || Number(row.is_deleted) === 1) return;

  const codes = [row.icd10_code, row.icd11_code, row.mondo_id, row.doid]
    .filter(Boolean)
    .join(' ');
  db.prepare(
    `INSERT INTO diseases_fts (disease_id, official_name, official_name_uz, latin_name, codes, definition, symptoms)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    String(row.id),
    String(row.official_name || ''),
    String(row.official_name_uz || ''),
    String(row.latin_name || ''),
    codes,
    String(row.definition || ''),
    String(row.symptoms || '')
  );
}

export function rebuildAllFts(db: DatabaseSync) {
  db.exec('DELETE FROM diseases_fts;');
  const ids = db
    .prepare('SELECT id FROM diseases WHERE is_deleted = 0')
    .all() as { id: string }[];
  for (const r of ids) syncDiseaseFts(db, r.id);
}

export function createDatabaseBackup(): { filename: string; path: string; size: number } {
  ensureDataDirs();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `avitsenna-backup-${stamp}.sqlite`;
  const target = path.join(BACKUPS_DIR, filename);
  const db = getDb();
  // SQLite VACUUM INTO produces a clean, consistent online snapshot even under WAL mode
  const escaped = target.replace(/'/g, "''");
  db.exec(`VACUUM INTO '${escaped}';`);
  const stat = fs.statSync(target);
  return { filename, path: target, size: stat.size };
}
