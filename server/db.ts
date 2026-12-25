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
    {
      version: 2,
      name: 'phase1_anatomy_clinical_twin_research_support',
      sql: `
        CREATE TABLE IF NOT EXISTS anatomy_assets (
          id TEXT PRIMARY KEY,
          entity_id TEXT,
          disease_id TEXT,
          title TEXT NOT NULL,
          title_uz TEXT,
          asset_kind TEXT NOT NULL DEFAULT 'organ',
          view_side TEXT NOT NULL DEFAULT 'front',
          change_role TEXT NOT NULL DEFAULT 'reference',
          image_url TEXT NOT NULL,
          source_name TEXT NOT NULL,
          author_org TEXT NOT NULL,
          license TEXT NOT NULL,
          attribution_url TEXT,
          scientific_note_uz TEXT,
          scientific_note_en TEXT,
          is_uploaded INTEGER NOT NULL DEFAULT 0,
          created_by TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (entity_id) REFERENCES biological_entities(id) ON DELETE SET NULL,
          FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_anatomy_entity ON anatomy_assets(entity_id);
        CREATE INDEX IF NOT EXISTS idx_anatomy_disease ON anatomy_assets(disease_id);
        CREATE INDEX IF NOT EXISTS idx_anatomy_kind ON anatomy_assets(asset_kind);

        CREATE TABLE IF NOT EXISTS clinical_datasets (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          data_origin_type TEXT NOT NULL,
          source_name TEXT NOT NULL,
          source_url TEXT,
          license TEXT NOT NULL,
          terms_summary TEXT,
          dataset_version TEXT,
          access_status TEXT NOT NULL DEFAULT 'catalog_only',
          deidentification_status TEXT NOT NULL,
          estimated_available_records INTEGER,
          imported_record_count INTEGER NOT NULL DEFAULT 0,
          imported_observation_count INTEGER NOT NULL DEFAULT 0,
          last_import_at TEXT,
          notes_uz TEXT,
          notes_en TEXT,
          created_by TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_clinds_origin ON clinical_datasets(data_origin_type);

        CREATE TABLE IF NOT EXISTS clinical_patients (
          id TEXT PRIMARY KEY,
          dataset_id TEXT NOT NULL,
          anonymized_patient_code TEXT NOT NULL,
          data_origin_type TEXT NOT NULL,
          birth_year INTEGER,
          biological_sex TEXT,
          region_code TEXT,
          summary_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          UNIQUE (dataset_id, anonymized_patient_code),
          FOREIGN KEY (dataset_id) REFERENCES clinical_datasets(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_clinpat_dataset ON clinical_patients(dataset_id);
        CREATE INDEX IF NOT EXISTS idx_clinpat_origin ON clinical_patients(data_origin_type);

        CREATE TABLE IF NOT EXISTS clinical_observations (
          id TEXT PRIMARY KEY,
          patient_id TEXT NOT NULL,
          dataset_id TEXT NOT NULL,
          observation_type TEXT NOT NULL,
          code_system TEXT,
          code_value TEXT,
          label TEXT NOT NULL,
          numeric_value REAL,
          value_text TEXT,
          unit TEXT,
          reference_range TEXT,
          observed_at TEXT,
          metadata_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          FOREIGN KEY (patient_id) REFERENCES clinical_patients(id) ON DELETE CASCADE,
          FOREIGN KEY (dataset_id) REFERENCES clinical_datasets(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_clinobs_patient_time ON clinical_observations(patient_id, observed_at);
        CREATE INDEX IF NOT EXISTS idx_clinobs_dataset_type ON clinical_observations(dataset_id, observation_type);
        CREATE INDEX IF NOT EXISTS idx_clinobs_code ON clinical_observations(code_value);

        CREATE TABLE IF NOT EXISTS human_twins (
          id TEXT PRIMARY KEY,
          owner_user_id TEXT NOT NULL,
          display_label TEXT NOT NULL,
          birth_year INTEGER,
          biological_sex TEXT,
          height_cm REAL,
          weight_kg REAL,
          genetic_notes TEXT,
          lifestyle_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_twins_owner ON human_twins(owner_user_id);

        CREATE TABLE IF NOT EXISTS human_twin_records (
          id TEXT PRIMARY KEY,
          twin_id TEXT NOT NULL,
          record_type TEXT NOT NULL,
          label TEXT NOT NULL,
          code_value TEXT,
          numeric_value REAL,
          value_text TEXT,
          unit TEXT,
          recorded_at TEXT NOT NULL,
          notes TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (twin_id) REFERENCES human_twins(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_twinrec_twin_time ON human_twin_records(twin_id, recorded_at DESC);

        CREATE TABLE IF NOT EXISTS simulation_models (
          id TEXT PRIMARY KEY,
          slug TEXT NOT NULL UNIQUE,
          name_uz TEXT NOT NULL,
          name_en TEXT NOT NULL,
          scale_chain TEXT NOT NULL DEFAULT '[]',
          disease_id TEXT,
          evidence_status TEXT NOT NULL DEFAULT 'educational_model',
          scientific_basis_uz TEXT,
          scientific_basis_en TEXT,
          limitations_uz TEXT,
          limitations_en TEXT,
          parameters_json TEXT NOT NULL DEFAULT '[]',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS research_hypotheses (
          id TEXT PRIMARY KEY,
          query_text TEXT NOT NULL,
          disease_id TEXT,
          twin_id TEXT,
          evidence_tier TEXT NOT NULL,
          summary_uz TEXT NOT NULL,
          supporting_refs_json TEXT NOT NULL DEFAULT '[]',
          contradictory_refs_json TEXT NOT NULL DEFAULT '[]',
          limitations_uz TEXT,
          created_by TEXT,
          created_at TEXT NOT NULL,
          FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE SET NULL,
          FOREIGN KEY (twin_id) REFERENCES human_twins(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_res_tier ON research_hypotheses(evidence_tier);

        CREATE TABLE IF NOT EXISTS site_settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_by TEXT,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS funding_ledger (
          id TEXT PRIMARY KEY,
          entry_type TEXT NOT NULL,
          amount REAL NOT NULL,
          currency TEXT NOT NULL DEFAULT 'UZS',
          category TEXT NOT NULL,
          description_uz TEXT NOT NULL,
          recorded_date TEXT NOT NULL,
          reference_note TEXT,
          created_by TEXT,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_funding_date ON funding_ledger(recorded_date DESC);
      `,
    },
    {
      version: 3,
      name: 'ontology_releases_import_logs_universal_bio_model',
      sql: `
        CREATE TABLE IF NOT EXISTS ontology_versions (
          id TEXT PRIMARY KEY,
          source_id TEXT NOT NULL,
          version TEXT NOT NULL,
          release_date TEXT,
          license TEXT,
          filename TEXT NOT NULL,
          file_sha256 TEXT NOT NULL,
          terms_count INTEGER NOT NULL DEFAULT 0,
          obsolete_count INTEGER NOT NULL DEFAULT 0,
          edges_count INTEGER NOT NULL DEFAULT 0,
          duplicate_disease_matches INTEGER NOT NULL DEFAULT 0,
          notes_json TEXT NOT NULL DEFAULT '[]',
          imported_by TEXT,
          imported_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ontver_source ON ontology_versions(source_id, imported_at DESC);
        CREATE INDEX IF NOT EXISTS idx_ontver_hash ON ontology_versions(file_sha256);

        CREATE TABLE IF NOT EXISTS ontology_terms (
          id TEXT PRIMARY KEY,
          ontology_source TEXT NOT NULL,
          version_id TEXT NOT NULL,
          label TEXT NOT NULL,
          definition TEXT,
          synonyms_json TEXT NOT NULL DEFAULT '[]',
          xrefs_json TEXT NOT NULL DEFAULT '[]',
          is_obsolete INTEGER NOT NULL DEFAULT 0,
          replaced_by_id TEXT,
          consider_ids_json TEXT NOT NULL DEFAULT '[]',
          linked_disease_id TEXT,
          metadata_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL,
          FOREIGN KEY (version_id) REFERENCES ontology_versions(id) ON DELETE CASCADE,
          FOREIGN KEY (linked_disease_id) REFERENCES diseases(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_ontterm_label ON ontology_terms(label COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_ontterm_source ON ontology_terms(ontology_source, is_obsolete);
        CREATE INDEX IF NOT EXISTS idx_ontterm_disease ON ontology_terms(linked_disease_id);
        CREATE INDEX IF NOT EXISTS idx_ontterm_replaced ON ontology_terms(replaced_by_id);

        CREATE TABLE IF NOT EXISTS ontology_edges (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          version_id TEXT NOT NULL,
          subject_id TEXT NOT NULL,
          predicate TEXT NOT NULL,
          object_id TEXT NOT NULL,
          ontology_source TEXT NOT NULL,
          UNIQUE (version_id, subject_id, predicate, object_id),
          FOREIGN KEY (version_id) REFERENCES ontology_versions(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_ontedge_sub ON ontology_edges(subject_id);
        CREATE INDEX IF NOT EXISTS idx_ontedge_obj ON ontology_edges(object_id);

        CREATE TABLE IF NOT EXISTS import_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          import_job_id TEXT,
          ontology_version_id TEXT,
          severity TEXT NOT NULL DEFAULT 'warning',
          row_ref TEXT,
          message TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_implog_job ON import_logs(import_job_id);
        CREATE INDEX IF NOT EXISTS idx_implog_ont ON import_logs(ontology_version_id);
      `,
    },
    {
      version: 4,
      name: 'reconcile_scientific_source_verification',
      sql: `
        -- Downgrade unconfirmable or mismatched seeded citations identified during live audit (2026-12-25)
        UPDATE scientific_sources
        SET verification_status = 'unreviewed',
            evidence_quality = 'unassessed',
            attribution = 'Nature Reviews Endocrinology (unverified DOI)',
            limitations = 'AUDIT FLAG (2026-12-25): Crossref API returned HTTP 404 (Resource not found) for DOI 10.1038/s41574-025-01024. Manual bibliographic verification required. Original note: Heterogeneity across Type 2 diabetes subphenotypes.',
            updated_at = datetime('now')
        WHERE id = 'src-nature-beta-2025' AND identifier_value = '10.1038/s41574-025-01024';

        UPDATE scientific_sources
        SET verification_status = 'disputed',
            evidence_quality = 'unassessed',
            identifier_value = NULL,
            url = NULL,
            attribution = 'NLM PubMed (mismatched PMID cleared)',
            limitations = 'AUDIT FLAG (2026-12-25): Previously linked PMID 38491022 resolves to an unrelated chemistry article ("Mechanistic insight into the competition between interfacial and bulk reactions in microdroplets through N(2)O(5) ammonolysis and hydrolysis", Nat Commun 2024, Fang YG et al.). Identifier cleared pending valid biomedical citation. Original note: Observational cohort design; reverse causality cannot be fully excluded.',
            updated_at = datetime('now')
        WHERE id = 'src-pubmed-hyperinsulinemia' AND identifier_value = '38491022';

        UPDATE scientific_sources
        SET verification_status = 'unreviewed',
            evidence_quality = 'unassessed',
            attribution = 'StatPearls / NCBI Bookshelf (manual check pending)',
            limitations = 'AUDIT FLAG (2026-12-25): Automated check could not confirm NBK534294 (NCBI E-utilities db=books returned count=0; web page returned reCAPTCHA). Manual review required. Original note: Standard anatomical descriptions may differ in congenital variants.',
            updated_at = datetime('now')
        WHERE id = 'src-grays-statpearls' AND identifier_value = 'NBK534294';

        -- Record live HTTP 200 verification date on official guideline URLs
        UPDATE scientific_sources
        SET attribution = 'World Health Organization (HTTP 200 checked 2026-12-25)', updated_at = datetime('now')
        WHERE id = 'src-who-diabetes-2026' AND url = 'https://www.who.int/health-topics/diabetes';

        UPDATE scientific_sources
        SET attribution = 'KDIGO (HTTP 200 checked 2026-12-25)', updated_at = datetime('now')
        WHERE id = 'src-kdigo-ckd' AND url = 'https://kdigo.org/guidelines/ckd-evaluation-and-management/';

        UPDATE scientific_sources
        SET attribution = 'GINA (HTTP 200 checked 2026-12-25)', updated_at = datetime('now')
        WHERE id = 'src-gina-asthma' AND url = 'https://ginasthma.org/';

        UPDATE scientific_sources
        SET attribution = 'ESC (HTTP 200 checked 2026-12-25)', updated_at = datetime('now')
        WHERE id = 'src-esc-htn' AND url = 'https://www.escardio.org/';

        -- Relationships citing unconfirmed or disputed sources must not remain labeled verified/confirmed
        UPDATE biological_relationships
        SET verification_status = 'disputed',
            updated_at = datetime('now')
        WHERE scientific_source_id = 'src-pubmed-hyperinsulinemia';

        UPDATE biological_relationships
        SET verification_status = 'unreviewed',
            evidence_class = CASE WHEN evidence_class = 'confirmed' THEN 'moderate' ELSE evidence_class END,
            updated_at = datetime('now')
        WHERE scientific_source_id IN ('src-nature-beta-2025', 'src-grays-statpearls')
          AND verification_status = 'verified';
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

  // Safely add new columns to pre-existing v1/v2 tables (idempotent)
  const ensureColumn = (table: string, col: string, defSql: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${defSql};`);
    }
  };
  ensureColumn('import_jobs', 'file_sha256', 'TEXT');
  ensureColumn('import_jobs', 'source_version', 'TEXT');
  ensureColumn('import_jobs', 'resume_cursor', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('biological_entities', 'synonyms_json', "TEXT NOT NULL DEFAULT '[]'");
  ensureColumn('biological_entities', 'biological_function', 'TEXT');
  ensureColumn('biological_entities', 'evidence_level', "TEXT NOT NULL DEFAULT 'established'");
  ensureColumn('biological_entities', 'version', 'INTEGER NOT NULL DEFAULT 1');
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
