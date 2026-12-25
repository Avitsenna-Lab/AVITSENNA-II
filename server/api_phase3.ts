import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import { MAX_UPLOAD_BYTES, UPLOADS_DIR } from './config.ts';
import { type AuthedRequest, requirePermission, writeAuditLog } from './auth.ts';
import { safeJsonParse } from './schemas.ts';
import { ingestOntologyRelease } from './importers/mondo.ts';
import { OPEN_SOURCE_ADAPTERS, queryOpenScientificSource } from './importers/adapters.ts';
import { createRateLimiter } from './security.ts';

const VALID_ORIGINS = new Set([
  'real_deidentified',
  'synthetic',
  'clinical_trial',
  'biomarker_lab',
]);

function cleanStr(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s === '' ? null : s;
}

function cleanNum(val: unknown): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

/**
 * Simple RFC-4180 aware CSV line splitter for streaming large files without
 * loading entire multi-hundred-MB datasets into memory.
 */
function parseCsvLine(line: string, delimiter = ','): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function rowObjectFromKeys(row: Record<string, unknown>, keys: string[]): unknown {
  const lower = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    lower.set(k.toLowerCase().trim(), v);
  }
  for (const key of keys) {
    const v = lower.get(key.toLowerCase());
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  }
  return undefined;
}

export async function streamImportClinicalFile(
  db: DatabaseSync,
  params: {
    filePath: string;
    originalName: string;
    dataset: { id: string; name: string; data_origin_type: string };
    actor: AuthedRequest['user'];
    batchSize?: number;
  }
) {
  const ext = path.extname(params.originalName).toLowerCase();
  const batchSize = Math.min(2000, Math.max(50, params.batchSize || 500));
  const now = new Date().toISOString();

  // Compute SHA-256 stream hash for duplicate detection/audit
  const fileHash = crypto.createHash('sha256');
  await new Promise<void>((resolve, reject) => {
    const rs = fs.createReadStream(params.filePath);
    rs.on('data', (chunk) => fileHash.update(chunk));
    rs.on('end', () => resolve());
    rs.on('error', reject);
  });
  const sha256 = fileHash.digest('hex');

  const upsertPatient = db.prepare(
    `INSERT INTO clinical_patients (
       id, dataset_id, anonymized_patient_code, data_origin_type,
       birth_year, biological_sex, region_code, summary_json, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(dataset_id, anonymized_patient_code) DO UPDATE SET
       birth_year = COALESCE(excluded.birth_year, clinical_patients.birth_year),
       biological_sex = COALESCE(excluded.biological_sex, clinical_patients.biological_sex),
       region_code = COALESCE(excluded.region_code, clinical_patients.region_code),
       summary_json = excluded.summary_json`
  );
  const findPatientId = db.prepare(
    'SELECT id FROM clinical_patients WHERE dataset_id = ? AND anonymized_patient_code = ?'
  );
  const insertObs = db.prepare(
    `INSERT INTO clinical_observations (
       id, patient_id, dataset_id, observation_type, code_system, code_value,
       label, numeric_value, value_text, unit, reference_range, observed_at, metadata_json, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertLog = db.prepare(
    'INSERT INTO import_logs (import_job_id, severity, row_ref, message, created_at) VALUES (?, ?, ?, ?, ?)'
  );

  let processed = 0;
  let importedPatients = 0;
  let importedObs = 0;
  let skipped = 0;
  let headers: string[] | null = null;
  let chunk: Array<Record<string, unknown>> = [];

  const flushBatch = (rows: Array<Record<string, unknown>>) => {
    if (rows.length === 0) return;
    db.exec('BEGIN TRANSACTION;');
    try {
      for (const row of rows) {
        processed++;
        // Supports both AVITSENNA schema and official Synthea CSV columns (Id, BIRTHDATE, GENDER, STATE, CODE, DESCRIPTION, VALUE, UNITS, DATE)
        const rawCode = cleanStr(
          rowObjectFromKeys(row, [
            'anonymized_patient_code',
            'patient_id',
            'subject_id',
            'patient',
            'id',
            'code',
          ])
        );
        if (!rawCode) {
          skipped++;
          if (skipped <= 25) {
            insertLog.run(null, 'warning', `${params.originalName}#${processed}`, 'Missing patient identifier', now);
          }
          continue;
        }
        const rawBirth = cleanStr(rowObjectFromKeys(row, ['birth_year', 'year_of_birth', 'birthdate', 'birthyear']));
        const birthYear = rawBirth ? Number(rawBirth.slice(0, 4)) : null;
        const sex = cleanStr(rowObjectFromKeys(row, ['biological_sex', 'sex', 'gender']));
        const region = cleanStr(rowObjectFromKeys(row, ['region_code', 'region', 'state', 'county', 'country']));
        const diagCode = cleanStr(rowObjectFromKeys(row, ['icd10_code', 'icd10', 'diagnosis_code', 'condition_code', 'code']));
        const diagDesc = cleanStr(rowObjectFromKeys(row, ['diagnosis', 'condition', 'disease', 'description']));
        const summaryObj: Record<string, unknown> = {
          source_file: path.basename(params.originalName),
          file_sha256: sha256.slice(0, 16),
          ...(diagCode ? { diagnosis_code: diagCode } : {}),
          ...(diagDesc ? { diagnosis: diagDesc } : {}),
        };

        upsertPatient.run(
          `pat-${crypto.randomUUID().slice(0, 12)}`,
          params.dataset.id,
          rawCode,
          params.dataset.data_origin_type,
          birthYear && Number.isFinite(birthYear) ? Math.trunc(birthYear) : null,
          sex,
          region,
          JSON.stringify(summaryObj),
          now
        );
        importedPatients++;

        const singleObsLabel = cleanStr(
          rowObjectFromKeys(row, ['observation_label', 'biomarker', 'lab_name', 'test_name', 'description'])
        );
        const obsVal = rowObjectFromKeys(row, ['numeric_value', 'lab_value', 'value']);
        if (singleObsLabel && obsVal !== undefined && obsVal !== null && String(obsVal).trim() !== '') {
          const patRow = findPatientId.get(params.dataset.id, rawCode) as { id: string } | undefined;
          if (patRow) {
            const num = cleanNum(obsVal);
            insertObs.run(
              `obs-${crypto.randomUUID().slice(0, 12)}`,
              patRow.id,
              params.dataset.id,
              cleanStr(rowObjectFromKeys(row, ['observation_type', 'category'])) || 'lab',
              cleanStr(rowObjectFromKeys(row, ['code_system', 'loinc_system'])) || null,
              cleanStr(rowObjectFromKeys(row, ['code_value', 'loinc_code', 'code'])),
              singleObsLabel,
              num,
              num === null ? cleanStr(obsVal) : null,
              cleanStr(rowObjectFromKeys(row, ['unit', 'units'])),
              cleanStr(rowObjectFromKeys(row, ['reference_range'])),
              cleanStr(rowObjectFromKeys(row, ['observed_at', 'date', 'start'])),
              '{}',
              now
            );
            importedObs++;
          }
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  };

  if (ext === '.jsonl' || ext === '.ndjson' || ext === '.csv' || ext === '.tsv') {
    const delim = ext === '.tsv' ? '\t' : ',';
    const rl = readline.createInterface({
      input: fs.createReadStream(params.filePath, { encoding: 'utf8' }),
      crlfDelay: Infinity,
    });
    for await (const rawLine of rl) {
      const line = rawLine.replace(/^\uFEFF/, '').trim();
      if (!line) continue;
      if (ext === '.jsonl' || ext === '.ndjson') {
        try {
          const obj = JSON.parse(line);
          if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
            chunk.push(obj as Record<string, unknown>);
          }
        } catch {
          skipped++;
        }
      } else {
        const cols = parseCsvLine(line, delim);
        if (!headers) {
          headers = cols.map((h) => h.trim());
          continue;
        }
        const obj: Record<string, unknown> = {};
        headers.forEach((h, i) => {
          if (h) obj[h] = cols[i] ?? '';
        });
        chunk.push(obj);
      }

      if (chunk.length >= batchSize) {
        flushBatch(chunk);
        chunk = [];
      }
    }
    flushBatch(chunk);
  } else {
    throw new Error('Streaming clinical import supports CSV, TSV, and JSONL/NDJSON.');
  }

  const patientTotal = (
    db.prepare('SELECT COUNT(*) as c FROM clinical_patients WHERE dataset_id = ?').get(params.dataset.id) as { c: number }
  ).c;
  const obsTotal = (
    db.prepare('SELECT COUNT(*) as c FROM clinical_observations WHERE dataset_id = ?').get(params.dataset.id) as { c: number }
  ).c;

  db.prepare(
    `UPDATE clinical_datasets
     SET imported_record_count = ?, imported_observation_count = ?, access_status = 'imported_partial', last_import_at = ?, updated_at = ?
     WHERE id = ?`
  ).run(patientTotal, obsTotal, now, now, params.dataset.id);

  writeAuditLog(db, {
    actor: params.actor,
    action: 'clinical_dataset.stream_import',
    entityType: 'clinical_dataset',
    entityId: params.dataset.id,
    summary: `Stream-imported ${importedPatients} patients & ${importedObs} observations into "${params.dataset.name}" [${params.dataset.data_origin_type}] (sha256=${sha256.slice(0, 12)}, skipped=${skipped}).`,
  });

  return {
    ok: true,
    dataset_id: params.dataset.id,
    data_origin_type: params.dataset.data_origin_type,
    file_sha256: sha256,
    processed,
    imported_or_updated_patients: importedPatients,
    imported_observations: importedObs,
    skipped,
    total_dataset_patients: Number(patientTotal),
    total_dataset_observations: Number(obsTotal),
  };
}

export function registerPhase3Routes(
  router: express.Router,
  db: DatabaseSync,
  requireAuth: express.RequestHandler
) {
  const ontologyUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!['.json', '.obograph', '.tsv', '.obo'].includes(ext)) {
        cb(new Error('Supported ontology formats: JSON (mondo-base.json), TSV (mondo_nodes.tsv / mondo_edges.tsv), OBO.'));
        return;
      }
      cb(null, true);
    },
  });

  const streamUpload = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        cb(null, UPLOADS_DIR);
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `clin-${crypto.randomUUID()}${['.csv', '.tsv', '.jsonl', '.ndjson'].includes(ext) ? ext : '.csv'}`);
      },
    }),
    limits: { fileSize: MAX_UPLOAD_BYTES * 2, files: 1 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!['.csv', '.tsv', '.jsonl', '.ndjson'].includes(ext)) {
        cb(new Error('Streaming clinical import accepts CSV, TSV, JSONL, or NDJSON files.'));
        return;
      }
      cb(null, true);
    },
  });

  const adapterLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    message: 'External scientific adapter rate limit reached. Try again in a minute.',
  });

  // ------------------------------------------------------------------
  // MONDO & ONTOLOGY VERSIONED IMPORT + TERM BROWSER
  // ------------------------------------------------------------------
  router.get('/ontologies/versions', (_req, res) => {
    const items = db
      .prepare('SELECT * FROM ontology_versions ORDER BY imported_at DESC')
      .all()
      .map((r) => ({
        ...(r as Record<string, unknown>),
        notes_json: safeJsonParse<string[]>((r as Record<string, unknown>).notes_json, []),
      }));
    const termCount = (db.prepare('SELECT COUNT(*) as c FROM ontology_terms').get() as { c: number }).c;
    const obsoleteCount = (db.prepare('SELECT COUNT(*) as c FROM ontology_terms WHERE is_obsolete = 1').get() as { c: number }).c;
    const edgeCount = (db.prepare('SELECT COUNT(*) as c FROM ontology_edges').get() as { c: number }).c;
    res.json({
      items,
      totals: {
        terms: Number(termCount),
        obsolete: Number(obsoleteCount),
        edges: Number(edgeCount),
      },
    });
  });

  router.get('/ontologies/terms', (req, res) => {
    const q = cleanStr(req.query.q);
    const source = cleanStr(req.query.source);
    const includeObsolete = req.query.includeObsolete !== 'false';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
    const page = Math.max(1, Number(req.query.page || 1));
    const offset = (page - 1) * limit;

    const clauses: string[] = [];
    const params: (string | number)[] = [];
    if (source) {
      clauses.push('ontology_source = ?');
      params.push(source.toUpperCase());
    }
    if (!includeObsolete) {
      clauses.push('is_obsolete = 0');
    }
    if (q) {
      clauses.push('(id LIKE ? OR label LIKE ? OR synonyms_json LIKE ? OR xrefs_json LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like, like);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const total = (db.prepare(`SELECT COUNT(*) as c FROM ontology_terms ${where}`).get(...params) as { c: number }).c;
    const items = db
      .prepare(`SELECT * FROM ontology_terms ${where} ORDER BY is_obsolete ASC, id ASC LIMIT ? OFFSET ?`)
      .all(...params, limit, offset)
      .map((r) => {
        const rec = r as Record<string, unknown>;
        const parents = db
          .prepare('SELECT predicate, object_id FROM ontology_edges WHERE subject_id = ? LIMIT 10')
          .all(String(rec.id));
        const children = db
          .prepare('SELECT predicate, subject_id FROM ontology_edges WHERE object_id = ? LIMIT 10')
          .all(String(rec.id));
        return {
          ...rec,
          is_obsolete: Boolean(rec.is_obsolete),
          synonyms_json: safeJsonParse<string[]>(rec.synonyms_json, []),
          xrefs_json: safeJsonParse<string[]>(rec.xrefs_json, []),
          consider_ids_json: safeJsonParse<string[]>(rec.consider_ids_json, []),
          metadata_json: safeJsonParse<Record<string, unknown>>(rec.metadata_json, {}),
          parents,
          children,
        };
      });

    res.json({ items, total: Number(total), page, limit });
  });

  router.post(
    '/admin/ontologies/mondo/import',
    requireAuth,
    requirePermission('imports:manage'),
    ontologyUpload.single('file'),
    (req: AuthedRequest, res) => {
      if (!req.file) {
        res.status(400).json({ error: 'Upload mondo-base.json, mondo_nodes.tsv, mondo_edges.tsv, or .obo under field "file".' });
        return;
      }
      try {
        const result = ingestOntologyRelease(db, {
          buffer: req.file.buffer,
          filename: req.file.originalname,
          ontologySource: cleanStr(req.body?.ontology_source) || 'MONDO',
          version: cleanStr(req.body?.version) || undefined,
          actor: req.user!,
          allowDuplicateHash: req.body?.allowDuplicateHash === 'true',
        });
        if (result.skippedDuplicate) {
          res.status(409).json(result);
          return;
        }
        res.status(201).json(result);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Ontology import failed' });
      }
    }
  );

  // ------------------------------------------------------------------
  // STREAMING CLINICAL IMPORT (500-ROW CHUNKS, SYNTHEA-COMPATIBLE)
  // ------------------------------------------------------------------
  router.post(
    '/admin/clinical/datasets/:id/stream-import',
    requireAuth,
    requirePermission('clinical:write'),
    streamUpload.single('file'),
    async (req: AuthedRequest, res) => {
      const datasetId = String(req.params.id);
      const tempPath = req.file?.path;
      try {
        const dataset = db
          .prepare('SELECT id, name, data_origin_type FROM clinical_datasets WHERE id = ?')
          .get(datasetId) as { id: string; name: string; data_origin_type: string } | undefined;
        if (!dataset) {
          res.status(404).json({ error: 'Clinical dataset not found' });
          return;
        }
        if (!VALID_ORIGINS.has(dataset.data_origin_type)) {
          res.status(400).json({ error: 'Invalid dataset data_origin_type' });
          return;
        }
        if (!req.file || !tempPath) {
          res.status(400).json({ error: 'Upload a CSV, TSV, or JSONL file under field "file".' });
          return;
        }
        const result = await streamImportClinicalFile(db, {
          filePath: tempPath,
          originalName: req.file.originalname,
          dataset,
          actor: req.user,
          batchSize: 500,
        });
        res.json(result);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Streaming import failed' });
      } finally {
        if (tempPath && fs.existsSync(tempPath)) {
          fs.unlinkSync(tempPath);
        }
      }
    }
  );

  // ------------------------------------------------------------------
  // ALL 11 OPEN SCIENTIFIC SOURCE ADAPTERS (SSRF-SAFE + OFFLINE FALLBACK)
  // ------------------------------------------------------------------
  router.get(
    '/admin/adapters/search',
    requireAuth,
    requirePermission('sources:write'),
    adapterLimiter,
    async (req, res) => {
      const adapterId = cleanStr(req.query.adapter) || 'europe_pmc';
      const q = cleanStr(req.query.q) || '';
      const limit = Number(req.query.limit || 6);
      try {
        const data = await queryOpenScientificSource(adapterId, q, limit);
        res.json(data);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Adapter query failed' });
      }
    }
  );

  router.get('/adapters/registry', (_req, res) => {
    res.json({ items: OPEN_SOURCE_ADAPTERS });
  });

  // ------------------------------------------------------------------
  // GRANULAR IMPORT LOGS
  // ------------------------------------------------------------------
  router.get('/admin/imports/:id/logs', requireAuth, requirePermission('imports:manage'), (req, res) => {
    const id = String(req.params.id);
    const items = db
      .prepare('SELECT * FROM import_logs WHERE import_job_id = ? OR ontology_version_id = ? ORDER BY id DESC LIMIT 200')
      .all(id, id);
    res.json({ items });
  });
}
