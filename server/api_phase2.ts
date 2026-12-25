import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { parse as parseCsv } from 'csv-parse/sync';
import type { DatabaseSync } from 'node:sqlite';
import {
  ANATOMY_UPLOADS_DIR,
  MAX_IMAGE_UPLOAD_BYTES,
  MAX_UPLOAD_BYTES,
} from './config.ts';
import {
  type AuthedRequest,
  requirePermission,
  writeAuditLog,
} from './auth.ts';
import { syncDiseaseFts } from './db.ts';
import { safeJsonParse, slugify } from './schemas.ts';

function isSafeHttpUrl(val?: string | null): boolean {
  if (!val) return false;
  try {
    const parsed = new URL(val.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeAssetUrl(val?: string | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (trimmed.startsWith('/api/anatomy/media/') || trimmed.startsWith('/src/assets/')) {
    return !trimmed.includes('..');
  }
  return isSafeHttpUrl(trimmed);
}

function detectImageTypeByMagic(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

const VALID_ORIGINS = new Set([
  'real_deidentified',
  'synthetic',
  'clinical_trial',
  'biomarker_lab',
]);

const VALID_ASSET_KINDS = new Set([
  'full_body',
  'system',
  'organ',
  'tissue',
  'cell',
  'pathology',
]);

const VALID_CHANGE_ROLES = new Set(['reference', 'primary', 'secondary']);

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

function mergeJsonArrayField(aRaw: unknown, bRaw: unknown): string {
  const a = safeJsonParse<string[]>(aRaw, []);
  const b = safeJsonParse<string[]>(bRaw, []);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...a, ...b]) {
    const k = String(item || '').trim().toLowerCase();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(String(item).trim());
  }
  return JSON.stringify(out);
}

function parseClinicalUploadRows(buffer: Buffer, originalName: string): Record<string, unknown>[] {
  const ext = path.extname(originalName).toLowerCase();
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  if (ext === '.jsonl' || ext === '.ndjson') {
    const rows: Record<string, unknown>[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const obj = JSON.parse(trimmed);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        rows.push(obj as Record<string, unknown>);
      }
    }
    return rows;
  }

  if (ext === '.json') {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed.filter((x) => x && typeof x === 'object') as Record<string, unknown>[];
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      for (const k of ['patients', 'records', 'items', 'data']) {
        if (Array.isArray(obj[k])) {
          return (obj[k] as unknown[]).filter((x) => x && typeof x === 'object') as Record<string, unknown>[];
        }
      }
      return [obj];
    }
    return [];
  }

  if (ext === '.csv') {
    return parseCsv(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as Record<string, unknown>[];
  }

  throw new Error('Unsupported clinical dataset format. Allowed: CSV, JSON, JSONL.');
}

function pickField(row: Record<string, unknown>, keys: string[]): unknown {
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

export function registerPhase2Routes(
  router: express.Router,
  db: DatabaseSync,
  requireAuth: express.RequestHandler
) {
  const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_IMAGE_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      const allowed = ['image/png', 'image/jpeg', 'image/webp'];
      if (!allowed.includes(file.mimetype)) {
        cb(new Error('Only PNG, JPEG, and WEBP images are allowed (SVG is rejected for security).'));
        return;
      }
      cb(null, true);
    },
  });

  const clinicalUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!['.csv', '.json', '.jsonl', '.ndjson'].includes(ext)) {
        cb(new Error('Allowed clinical dataset formats: CSV, JSON, JSONL.'));
        return;
      }
      cb(null, true);
    },
  });

  // ------------------------------------------------------------------
  // 2D REAL ANATOMY MAPPER (PUBLIC READ + ADMIN UPLOAD WITH PROVENANCE)
  // ------------------------------------------------------------------
  router.get('/anatomy/assets', (req, res) => {
    const kind = cleanStr(req.query.kind);
    const entityId = cleanStr(req.query.entity_id);
    const diseaseId = cleanStr(req.query.disease_id);
    const viewSide = cleanStr(req.query.view_side);

    const clauses: string[] = [];
    const params: (string | number)[] = [];
    if (kind) {
      clauses.push('a.asset_kind = ?');
      params.push(kind);
    }
    if (entityId) {
      clauses.push('a.entity_id = ?');
      params.push(entityId);
    }
    if (diseaseId) {
      clauses.push('a.disease_id = ?');
      params.push(diseaseId);
    }
    if (viewSide) {
      clauses.push('a.view_side = ?');
      params.push(viewSide);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const items = db
      .prepare(
        `SELECT a.*,
                e.name as entity_name, e.name_uz as entity_name_uz, e.entity_type,
                d.official_name as disease_name, d.official_name_uz as disease_name_uz
         FROM anatomy_assets a
         LEFT JOIN biological_entities e ON e.id = a.entity_id
         LEFT JOIN diseases d ON d.id = a.disease_id
         ${where}
         ORDER BY a.created_at DESC`
      )
      .all(...params);
    res.json({ items });
  });

  router.get('/anatomy/media/:filename', (req, res) => {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolved = path.resolve(ANATOMY_UPLOADS_DIR, filename);
    if (!resolved.startsWith(ANATOMY_UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Anatomy image not found' });
      return;
    }
    const ext = path.extname(filename).toLowerCase();
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', mime);
    res.sendFile(resolved);
  });

  router.post(
    '/admin/anatomy/assets',
    requireAuth,
    requirePermission('anatomy:write'),
    imageUpload.single('image'),
    (req: AuthedRequest, res) => {
      const title = cleanStr(req.body?.title);
      const sourceName = cleanStr(req.body?.source_name);
      const authorOrg = cleanStr(req.body?.author_org);
      const license = cleanStr(req.body?.license);
      if (!title || !sourceName || !authorOrg || !license) {
        res.status(400).json({
          error: 'Required fields missing: title, source_name, author_org, and license are mandatory for scientific provenance.',
        });
        return;
      }

      const rawKind = cleanStr(req.body?.asset_kind) || 'organ';
      const assetKind = VALID_ASSET_KINDS.has(rawKind) ? rawKind : 'organ';
      const rawRole = cleanStr(req.body?.change_role) || 'reference';
      const changeRole = VALID_CHANGE_ROLES.has(rawRole) ? rawRole : 'reference';
      const viewSide = cleanStr(req.body?.view_side) || 'front';
      const entityId = cleanStr(req.body?.entity_id);
      const diseaseId = cleanStr(req.body?.disease_id);
      const attributionUrl = cleanStr(req.body?.attribution_url);
      if (attributionUrl && !isSafeHttpUrl(attributionUrl)) {
        res.status(400).json({ error: 'attribution_url must start with http:// or https://' });
        return;
      }

      let imageUrl = '';
      let isUploaded = 0;

      if (req.file) {
        const magic = detectImageTypeByMagic(req.file.buffer);
        if (!magic) {
          res.status(400).json({
            error: 'File content failed image signature validation. Only genuine PNG, JPEG, or WEBP files are accepted.',
          });
          return;
        }
        if (!fs.existsSync(ANATOMY_UPLOADS_DIR)) {
          fs.mkdirSync(ANATOMY_UPLOADS_DIR, { recursive: true });
        }
        const safeName = `anat-${crypto.randomUUID()}${magic.ext}`;
        fs.writeFileSync(path.join(ANATOMY_UPLOADS_DIR, safeName), req.file.buffer);
        imageUrl = `/api/anatomy/media/${safeName}`;
        isUploaded = 1;
      } else {
        const providedUrl = cleanStr(req.body?.image_url);
        if (!providedUrl || !isSafeAssetUrl(providedUrl)) {
          res.status(400).json({
            error: 'Provide either an uploaded PNG/JPEG/WEBP image file or a valid http(s) image_url.',
          });
          return;
        }
        imageUrl = providedUrl;
      }

      const id = `anat-${crypto.randomUUID().slice(0, 10)}`;
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO anatomy_assets (
           id, entity_id, disease_id, title, title_uz, asset_kind, view_side, change_role,
           image_url, source_name, author_org, license, attribution_url,
           scientific_note_uz, scientific_note_en, is_uploaded, created_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        entityId,
        diseaseId,
        title,
        cleanStr(req.body?.title_uz),
        assetKind,
        viewSide,
        changeRole,
        imageUrl,
        sourceName,
        authorOrg,
        license,
        attributionUrl,
        cleanStr(req.body?.scientific_note_uz),
        cleanStr(req.body?.scientific_note_en),
        isUploaded,
        req.user?.id || null,
        now,
        now
      );

      writeAuditLog(db, {
        actor: req.user,
        action: 'anatomy.create',
        entityType: 'anatomy_asset',
        entityId: id,
        summary: `Added 2D anatomy asset "${title}" (${sourceName}, ${license}).`,
      });

      const created = db.prepare('SELECT * FROM anatomy_assets WHERE id = ?').get(id);
      res.status(201).json({ item: created });
    }
  );

  router.delete(
    '/admin/anatomy/assets/:id',
    requireAuth,
    requirePermission('anatomy:write'),
    (req: AuthedRequest, res) => {
      const id = String(req.params.id);
      const existing = db
        .prepare('SELECT id, title, image_url, is_uploaded FROM anatomy_assets WHERE id = ?')
        .get(id) as { id: string; title: string; image_url: string; is_uploaded: number } | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Anatomy asset not found' });
        return;
      }

      db.prepare('DELETE FROM anatomy_assets WHERE id = ?').run(id);
      if (existing.is_uploaded === 1 && existing.image_url.startsWith('/api/anatomy/media/')) {
        const fname = path.basename(existing.image_url);
        const resolved = path.resolve(ANATOMY_UPLOADS_DIR, fname);
        if (resolved.startsWith(ANATOMY_UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
      }

      writeAuditLog(db, {
        actor: req.user,
        action: 'anatomy.delete',
        entityType: 'anatomy_asset',
        entityId: id,
        summary: `Deleted 2D anatomy asset "${existing.title}".`,
      });
      res.json({ ok: true });
    }
  );

  // ------------------------------------------------------------------
  // LARGE-SCALE CLINICAL DATA SYSTEM (HONEST ORIGIN SEPARATION)
  // ------------------------------------------------------------------
  router.get('/clinical/summary', (_req, res) => {
    const byOriginRows = db
      .prepare(
        `SELECT data_origin_type, COUNT(*) as patient_count
         FROM clinical_patients
         GROUP BY data_origin_type`
      )
      .all() as { data_origin_type: string; patient_count: number }[];

    const countsByOrigin: Record<string, number> = {
      real_deidentified: 0,
      synthetic: 0,
      clinical_trial: 0,
      biomarker_lab: 0,
    };
    for (const r of byOriginRows) {
      if (r.data_origin_type in countsByOrigin) {
        countsByOrigin[r.data_origin_type] = Number(r.patient_count);
      }
    }

    const totalObservations = (
      db.prepare('SELECT COUNT(*) as c FROM clinical_observations').get() as { c: number }
    ).c;
    const totalDatasets = (
      db.prepare('SELECT COUNT(*) as c FROM clinical_datasets').get() as { c: number }
    ).c;
    const activeDatasets = (
      db.prepare('SELECT COUNT(*) as c FROM clinical_datasets WHERE imported_record_count > 0').get() as { c: number }
    ).c;

    const datasets = db
      .prepare('SELECT * FROM clinical_datasets ORDER BY imported_record_count DESC, name ASC')
      .all();

    res.json({
      targetCapacity: 4000000,
      storageEngine: 'SQLite WAL (indexed batched transactions; PostgreSQL migration recommended for concurrent 4M+ production scale)',
      totals: {
        real_deidentified: countsByOrigin.real_deidentified,
        synthetic: countsByOrigin.synthetic,
        clinical_trial: countsByOrigin.clinical_trial,
        biomarker_lab: countsByOrigin.biomarker_lab,
        allPatients:
          countsByOrigin.real_deidentified +
          countsByOrigin.synthetic +
          countsByOrigin.clinical_trial +
          countsByOrigin.biomarker_lab,
        allObservations: Number(totalObservations),
        totalDatasets: Number(totalDatasets),
        activeDatasets: Number(activeDatasets),
      },
      datasets,
    });
  });

  router.get('/clinical/datasets', (_req, res) => {
    const items = db
      .prepare('SELECT * FROM clinical_datasets ORDER BY imported_record_count DESC, name ASC')
      .all();
    res.json({ items });
  });

  router.post(
    '/admin/clinical/datasets',
    requireAuth,
    requirePermission('clinical:write'),
    (req: AuthedRequest, res) => {
      const name = cleanStr(req.body?.name);
      const sourceName = cleanStr(req.body?.source_name);
      const license = cleanStr(req.body?.license);
      const deidStatus = cleanStr(req.body?.deidentification_status);
      const originType = cleanStr(req.body?.data_origin_type) || 'synthetic';

      if (!name || !sourceName || !license || !deidStatus) {
        res.status(400).json({
          error: 'name, source_name, license, and deidentification_status are required.',
        });
        return;
      }
      if (!VALID_ORIGINS.has(originType)) {
        res.status(400).json({
          error: 'Invalid data_origin_type. Must be real_deidentified, synthetic, clinical_trial, or biomarker_lab.',
        });
        return;
      }
      const sourceUrl = cleanStr(req.body?.source_url);
      if (sourceUrl && !isSafeHttpUrl(sourceUrl)) {
        res.status(400).json({ error: 'source_url must start with http:// or https://' });
        return;
      }

      const id = `ds-${slugify(name).slice(0, 24)}-${crypto.randomUUID().slice(0, 4)}`;
      const slug = slugify(cleanStr(req.body?.slug) || name);
      const now = new Date().toISOString();
      try {
        db.prepare(
          `INSERT INTO clinical_datasets (
             id, slug, name, data_origin_type, source_name, source_url, license, terms_summary,
             dataset_version, access_status, deidentification_status, estimated_available_records,
             imported_record_count, imported_observation_count, notes_uz, notes_en, created_by, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)`
        ).run(
          id,
          `${slug}-${crypto.randomUUID().slice(0, 4)}`,
          name,
          originType,
          sourceName,
          sourceUrl,
          license,
          cleanStr(req.body?.terms_summary),
          cleanStr(req.body?.dataset_version),
          cleanStr(req.body?.access_status) || 'ready_for_import',
          deidStatus,
          cleanNum(req.body?.estimated_available_records),
          cleanStr(req.body?.notes_uz),
          cleanStr(req.body?.notes_en),
          req.user?.id || null,
          now,
          now
        );
      } catch (err) {
        res.status(409).json({ error: 'Dataset slug already exists or invalid payload', detail: String(err) });
        return;
      }

      writeAuditLog(db, {
        actor: req.user,
        action: 'clinical_dataset.create',
        entityType: 'clinical_dataset',
        entityId: id,
        summary: `Registered clinical dataset "${name}" [${originType}].`,
      });
      res.status(201).json({
        item: db.prepare('SELECT * FROM clinical_datasets WHERE id = ?').get(id),
      });
    }
  );

  router.get(
    '/admin/clinical/patients',
    requireAuth,
    requirePermission('clinical:write'),
    (req, res) => {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
      const offset = (page - 1) * limit;
      const datasetId = cleanStr(req.query.dataset_id);
      const originType = cleanStr(req.query.data_origin_type);
      const q = cleanStr(req.query.q);

      const clauses: string[] = [];
      const params: (string | number)[] = [];
      if (datasetId) {
        clauses.push('p.dataset_id = ?');
        params.push(datasetId);
      }
      if (originType && VALID_ORIGINS.has(originType)) {
        clauses.push('p.data_origin_type = ?');
        params.push(originType);
      }
      if (q) {
        clauses.push('(p.anonymized_patient_code LIKE ? OR p.region_code LIKE ?)');
        params.push(`%${q}%`, `%${q}%`);
      }

      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const total = (
        db.prepare(`SELECT COUNT(*) as c FROM clinical_patients p ${where}`).get(...params) as { c: number }
      ).c;

      const items = db
        .prepare(
          `SELECT p.*, d.name as dataset_name,
                  (SELECT COUNT(*) FROM clinical_observations o WHERE o.patient_id = p.id) as observation_count
           FROM clinical_patients p
           JOIN clinical_datasets d ON d.id = p.dataset_id
           ${where}
           ORDER BY p.created_at DESC
           LIMIT ? OFFSET ?`
        )
        .all(...params, limit, offset)
        .map((r) => ({
          ...(r as Record<string, unknown>),
          summary_json: safeJsonParse<Record<string, unknown>>((r as Record<string, unknown>).summary_json, {}),
        }));

      res.json({ items, total: Number(total), page, limit });
    }
  );

  router.post(
    '/admin/clinical/datasets/:id/import-patients',
    requireAuth,
    requirePermission('clinical:write'),
    clinicalUpload.single('file'),
    (req: AuthedRequest, res) => {
      const datasetId = String(req.params.id);
      const dataset = db
        .prepare('SELECT * FROM clinical_datasets WHERE id = ?')
        .get(datasetId) as { id: string; name: string; data_origin_type: string } | undefined;

      if (!dataset) {
        res.status(404).json({ error: 'Clinical dataset not found' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Upload a CSV, JSON, or JSONL file under field "file".' });
        return;
      }

      let rows: Record<string, unknown>[] = [];
      try {
        rows = parseClinicalUploadRows(req.file.buffer, req.file.originalname);
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to parse clinical file' });
        return;
      }

      if (rows.length === 0) {
        res.status(400).json({ error: 'No patient records found in uploaded file.' });
        return;
      }

      const now = new Date().toISOString();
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

      let insertedOrUpdatedPatients = 0;
      let insertedObservations = 0;
      let skipped = 0;
      const BATCH_SIZE = 500;

      for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const chunk = rows.slice(i, i + BATCH_SIZE);
        db.exec('BEGIN TRANSACTION;');
        try {
          for (const row of chunk) {
            const rawCode = cleanStr(
              pickField(row, ['anonymized_patient_code', 'patient_id', 'subject_id', 'id', 'code'])
            );
            if (!rawCode) {
              skipped++;
              continue;
            }
            const birthYear = cleanNum(pickField(row, ['birth_year', 'year_of_birth', 'birthyear']));
            const sex = cleanStr(pickField(row, ['biological_sex', 'sex', 'gender']));
            const region = cleanStr(pickField(row, ['region_code', 'region', 'state', 'country']));
            const summaryObj: Record<string, unknown> = {};
            const diagCode = cleanStr(pickField(row, ['icd10_code', 'icd10', 'diagnosis_code', 'condition_code']));
            if (diagCode) summaryObj.diagnosis_code = diagCode;
            const diagLabel = cleanStr(pickField(row, ['diagnosis', 'condition', 'disease']));
            if (diagLabel) summaryObj.diagnosis = diagLabel;
            summaryObj.source_file = path.basename(req.file.originalname);

            upsertPatient.run(
              `pat-${crypto.randomUUID().slice(0, 12)}`,
              dataset.id,
              rawCode,
              dataset.data_origin_type,
              birthYear ? Math.trunc(birthYear) : null,
              sex,
              region,
              JSON.stringify(summaryObj),
              now
            );
            insertedOrUpdatedPatients++;

            const obsList = Array.isArray(row.observations) ? row.observations : null;
            const singleObsLabel = cleanStr(pickField(row, ['observation_label', 'biomarker', 'lab_name', 'test_name']));
            const singleObsValue = pickField(row, ['numeric_value', 'lab_value', 'value']);

            if (obsList || singleObsLabel) {
              const patRow = findPatientId.get(dataset.id, rawCode) as { id: string } | undefined;
              if (patRow) {
                if (obsList) {
                  for (const o of obsList) {
                    if (!o || typeof o !== 'object') continue;
                    const rec = o as Record<string, unknown>;
                    const label = cleanStr(rec.label) || cleanStr(rec.name) || 'Observation';
                    insertObs.run(
                      `obs-${crypto.randomUUID().slice(0, 12)}`,
                      patRow.id,
                      dataset.id,
                      cleanStr(rec.observation_type) || 'lab',
                      cleanStr(rec.code_system),
                      cleanStr(rec.code_value),
                      label,
                      cleanNum(rec.numeric_value),
                      cleanStr(rec.value_text),
                      cleanStr(rec.unit),
                      cleanStr(rec.reference_range),
                      cleanStr(rec.observed_at),
                      '{}',
                      now
                    );
                    insertedObservations++;
                  }
                } else if (singleObsLabel) {
                  insertObs.run(
                    `obs-${crypto.randomUUID().slice(0, 12)}`,
                    patRow.id,
                    dataset.id,
                    cleanStr(pickField(row, ['observation_type'])) || 'lab',
                    cleanStr(pickField(row, ['code_system', 'loinc_system'])) || null,
                    cleanStr(pickField(row, ['code_value', 'loinc_code', 'icd10_code'])),
                    singleObsLabel,
                    cleanNum(singleObsValue),
                    cleanNum(singleObsValue) === null ? cleanStr(singleObsValue) : null,
                    cleanStr(pickField(row, ['unit'])),
                    cleanStr(pickField(row, ['reference_range'])),
                    cleanStr(pickField(row, ['observed_at', 'date'])),
                    '{}',
                    now
                  );
                  insertedObservations++;
                }
              }
            }
          }
          db.exec('COMMIT;');
        } catch (err) {
          db.exec('ROLLBACK;');
          console.error('Clinical batch import failed:', err);
          res.status(500).json({ error: 'Clinical batch import failed during transaction' });
          return;
        }
      }

      const patientTotal = (
        db.prepare('SELECT COUNT(*) as c FROM clinical_patients WHERE dataset_id = ?').get(dataset.id) as { c: number }
      ).c;
      const obsTotal = (
        db.prepare('SELECT COUNT(*) as c FROM clinical_observations WHERE dataset_id = ?').get(dataset.id) as { c: number }
      ).c;

      db.prepare(
        `UPDATE clinical_datasets
         SET imported_record_count = ?,
             imported_observation_count = ?,
             access_status = 'imported_partial',
             last_import_at = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(patientTotal, obsTotal, now, now, dataset.id);

      writeAuditLog(db, {
        actor: req.user,
        action: 'clinical_dataset.import',
        entityType: 'clinical_dataset',
        entityId: dataset.id,
        summary: `Imported ${insertedOrUpdatedPatients} patients & ${insertedObservations} observations into "${dataset.name}" [${dataset.data_origin_type}] (skipped: ${skipped}).`,
      });

      res.json({
        ok: true,
        dataset_id: dataset.id,
        data_origin_type: dataset.data_origin_type,
        processed: rows.length,
        imported_or_updated_patients: insertedOrUpdatedPatients,
        imported_observations: insertedObservations,
        skipped,
        total_dataset_patients: Number(patientTotal),
        total_dataset_observations: Number(obsTotal),
      });
    }
  );

  // ------------------------------------------------------------------
  // PERSONAL HUMAN TWIN (AUTHENTICATED, OWNER-ISOLATED FROM PUBLIC KB)
  // ------------------------------------------------------------------
  router.get('/twin/profiles', requireAuth, (req: AuthedRequest, res) => {
    const items = db
      .prepare(
        `SELECT t.*,
                (SELECT COUNT(*) FROM human_twin_records r WHERE r.twin_id = t.id) as record_count
         FROM human_twins t
         WHERE t.owner_user_id = ?
         ORDER BY t.updated_at DESC`
      )
      .all(req.user!.id)
      .map((r) => ({
        ...(r as Record<string, unknown>),
        lifestyle_json: safeJsonParse<Record<string, unknown>>((r as Record<string, unknown>).lifestyle_json, {}),
      }));
    res.json({ items });
  });

  router.post('/twin/profiles', requireAuth, (req: AuthedRequest, res) => {
    const displayLabel = cleanStr(req.body?.display_label);
    if (!displayLabel) {
      res.status(400).json({ error: 'display_label is required' });
      return;
    }
    const id = `twin-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const lifestyle =
      req.body?.lifestyle_json && typeof req.body.lifestyle_json === 'object'
        ? JSON.stringify(req.body.lifestyle_json)
        : '{}';

    db.prepare(
      `INSERT INTO human_twins (
         id, owner_user_id, display_label, birth_year, biological_sex,
         height_cm, weight_kg, genetic_notes, lifestyle_json, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.user!.id,
      displayLabel,
      cleanNum(req.body?.birth_year),
      cleanStr(req.body?.biological_sex),
      cleanNum(req.body?.height_cm),
      cleanNum(req.body?.weight_kg),
      cleanStr(req.body?.genetic_notes),
      lifestyle,
      now,
      now
    );

    const created = db.prepare('SELECT * FROM human_twins WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({
      item: { ...created, lifestyle_json: safeJsonParse(created.lifestyle_json, {}) },
    });
  });

  router.delete('/twin/profiles/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const owned = db
      .prepare('SELECT id FROM human_twins WHERE id = ? AND owner_user_id = ?')
      .get(id, req.user!.id);
    if (!owned) {
      res.status(404).json({ error: 'Human Twin profile not found' });
      return;
    }
    db.prepare('DELETE FROM human_twins WHERE id = ? AND owner_user_id = ?').run(id, req.user!.id);
    res.json({ ok: true });
  });

  router.get('/twin/profiles/:id/records', requireAuth, (req: AuthedRequest, res) => {
    const twinId = String(req.params.id);
    const owned = db
      .prepare('SELECT id FROM human_twins WHERE id = ? AND owner_user_id = ?')
      .get(twinId, req.user!.id);
    if (!owned) {
      res.status(404).json({ error: 'Human Twin profile not found' });
      return;
    }
    const items = db
      .prepare('SELECT * FROM human_twin_records WHERE twin_id = ? ORDER BY recorded_at DESC')
      .all(twinId);
    res.json({ items });
  });

  router.post('/twin/profiles/:id/records', requireAuth, (req: AuthedRequest, res) => {
    const twinId = String(req.params.id);
    const owned = db
      .prepare('SELECT id FROM human_twins WHERE id = ? AND owner_user_id = ?')
      .get(twinId, req.user!.id);
    if (!owned) {
      res.status(404).json({ error: 'Human Twin profile not found' });
      return;
    }
    const label = cleanStr(req.body?.label);
    const recordType = cleanStr(req.body?.record_type) || 'biomarker';
    if (!label) {
      res.status(400).json({ error: 'label is required' });
      return;
    }
    const id = `twr-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    const recordedAt = cleanStr(req.body?.recorded_at) || now.slice(0, 10);
    db.prepare(
      `INSERT INTO human_twin_records (
         id, twin_id, record_type, label, code_value, numeric_value, value_text, unit, recorded_at, notes, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      twinId,
      recordType,
      label,
      cleanStr(req.body?.code_value),
      cleanNum(req.body?.numeric_value),
      cleanStr(req.body?.value_text),
      cleanStr(req.body?.unit),
      recordedAt,
      cleanStr(req.body?.notes),
      now
    );
    db.prepare('UPDATE human_twins SET updated_at = ? WHERE id = ?').run(now, twinId);
    res.status(201).json({
      item: db.prepare('SELECT * FROM human_twin_records WHERE id = ?').get(id),
    });
  });

  router.delete('/twin/profiles/:id/records/:recordId', requireAuth, (req: AuthedRequest, res) => {
    const twinId = String(req.params.id);
    const recordId = String(req.params.recordId);
    const owned = db
      .prepare('SELECT id FROM human_twins WHERE id = ? AND owner_user_id = ?')
      .get(twinId, req.user!.id);
    if (!owned) {
      res.status(404).json({ error: 'Human Twin profile not found' });
      return;
    }
    const info = db
      .prepare('DELETE FROM human_twin_records WHERE id = ? AND twin_id = ?')
      .run(recordId, twinId);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Record not found' });
      return;
    }
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------
  // BIOLOGICAL SIMULATION MODELS (EXPLICIT SCALE CHAIN)
  // ------------------------------------------------------------------
  router.get('/simulations/models', (_req, res) => {
    const items = db
      .prepare(
        `SELECT m.*, d.official_name as disease_name, d.official_name_uz as disease_name_uz
         FROM simulation_models m
         LEFT JOIN diseases d ON d.id = m.disease_id
         ORDER BY m.created_at ASC`
      )
      .all()
      .map((r) => ({
        ...(r as Record<string, unknown>),
        scale_chain: safeJsonParse<string[]>((r as Record<string, unknown>).scale_chain, []),
        parameters_json: safeJsonParse<Array<Record<string, unknown>>>(
          (r as Record<string, unknown>).parameters_json,
          []
        ),
      }));
    res.json({ items });
  });

  // ------------------------------------------------------------------
  // AI VIRTUAL PATIENT RESEARCH (LOCAL DETERMINISTIC — ZERO PAID APIS)
  // ------------------------------------------------------------------
  router.post('/research/analyze', (req, res) => {
    const query = cleanStr(req.body?.query) || '';
    const diseaseId = cleanStr(req.body?.disease_id);
    if (!query && !diseaseId) {
      res.status(400).json({ error: 'Provide a research query or select a disease_id.' });
      return;
    }

    const qLike = `%${query.replace(/[%_]/g, '')}%`;

    const matchedDiseases = diseaseId
      ? (db
          .prepare(
            `SELECT id, official_name, official_name_uz, icd10_code, mondo_id, definition, pathogenesis,
                    molecular_mechanisms, cellular_changes, laboratory_biomarkers, verification_status, publication_status
             FROM diseases
             WHERE id = ? AND is_deleted = 0 AND publication_status = 'published'`
          )
          .all(diseaseId) as Record<string, unknown>[])
      : (db
          .prepare(
            `SELECT id, official_name, official_name_uz, icd10_code, mondo_id, definition, pathogenesis,
                    molecular_mechanisms, cellular_changes, laboratory_biomarkers, verification_status, publication_status
             FROM diseases
             WHERE is_deleted = 0 AND publication_status = 'published'
               AND (official_name LIKE ? OR official_name_uz LIKE ? OR definition LIKE ? OR pathogenesis LIKE ? OR laboratory_biomarkers LIKE ?)
             LIMIT 6`
          )
          .all(qLike, qLike, qLike, qLike, qLike) as Record<string, unknown>[]);

    const diseaseIds = matchedDiseases.map((d) => String(d.id));

    const relationships =
      diseaseIds.length > 0
        ? (db
            .prepare(
              `SELECT r.*, s.title as source_title, s.journal_or_source, s.identifier_value, s.publication_year, s.verification_status as source_verif
               FROM biological_relationships r
               LEFT JOIN scientific_sources s ON s.id = r.scientific_source_id
               WHERE r.is_deleted = 0
                 AND (r.source_id IN (${diseaseIds.map(() => '?').join(',')}) OR r.target_id IN (${diseaseIds.map(() => '?').join(',')}))
               ORDER BY COALESCE(r.confidence_score, 0) DESC
               LIMIT 40`
            )
            .all(...diseaseIds, ...diseaseIds) as Record<string, unknown>[])
        : (db
            .prepare(
              `SELECT r.*, s.title as source_title, s.journal_or_source, s.identifier_value, s.publication_year, s.verification_status as source_verif
               FROM biological_relationships r
               LEFT JOIN scientific_sources s ON s.id = r.scientific_source_id
               WHERE r.is_deleted = 0
                 AND (r.evidence_note LIKE ? OR r.relationship_type LIKE ?)
               LIMIT 25`
            )
            .all(qLike, qLike) as Record<string, unknown>[]);

    const simModels = db
      .prepare('SELECT id, slug, name_uz, name_en, disease_id, evidence_status, scale_chain, limitations_uz FROM simulation_models')
      .all()
      .filter((m) => {
        const rec = m as Record<string, unknown>;
        if (diseaseIds.length && rec.disease_id && diseaseIds.includes(String(rec.disease_id))) return true;
        return query && (String(rec.name_uz).toLowerCase().includes(query.toLowerCase()) || String(rec.name_en).toLowerCase().includes(query.toLowerCase()));
      });

    const established_evidence: Array<Record<string, unknown>> = [];
    const supporting_evidence: Array<Record<string, unknown>> = [];
    const conflicting_evidence: Array<Record<string, unknown>> = [];
    const hypothesis: Array<Record<string, unknown>> = [];
    const insufficient_evidence: Array<Record<string, unknown>> = [];
    const model_simulations: Array<Record<string, unknown>> = [];

    for (const d of matchedDiseases) {
      if (d.definition) {
        const entry = {
          type: 'disease_record',
          id: d.id,
          title: d.official_name_uz || d.official_name,
          code: d.icd10_code || d.mondo_id || null,
          summary: String(d.definition),
          verification_status: d.verification_status,
        };
        if (d.verification_status === 'verified') {
          established_evidence.push(entry);
        } else {
          supporting_evidence.push(entry);
        }
      }
      if (!d.molecular_mechanisms && !d.cellular_changes) {
        insufficient_evidence.push({
          title: `${d.official_name_uz || d.official_name} — molekulyar / hujayraviy daraja`,
          summary: 'Hozircha yetarli ilmiy ma’lumot mavjud emas.',
        });
      }
    }

    for (const r of relationships) {
      const entry = {
        id: r.id,
        relationship_type: r.relationship_type,
        source_id: r.source_id,
        target_id: r.target_id,
        evidence_class: r.evidence_class,
        confidence_score: r.confidence_score,
        summary: r.evidence_note || `${r.source_id} → ${r.target_id} (${r.relationship_type})`,
        citation: r.source_title
          ? `${r.source_title}${r.identifier_value ? ` [${r.identifier_value}]` : ''}${r.publication_year ? ` (${r.publication_year})` : ''}`
          : null,
      };
      const cls = String(r.evidence_class || '');
      if (cls === 'confirmed') {
        if (r.source_verif === 'verified' && Number(r.confidence_score || 0) >= 85) {
          established_evidence.push(entry);
        } else {
          supporting_evidence.push(entry);
        }
      } else if (cls === 'contradictory') {
        conflicting_evidence.push(entry);
      } else if (cls === 'experimental') {
        supporting_evidence.push(entry);
      } else if (cls === 'alternative' || cls === 'hypothesis') {
        hypothesis.push(entry);
      } else {
        insufficient_evidence.push(entry);
      }
    }

    for (const m of simModels) {
      const rec = m as Record<string, unknown>;
      model_simulations.push({
        id: rec.id,
        title: rec.name_uz,
        status: rec.evidence_status,
        scale_chain: safeJsonParse<string[]>(rec.scale_chain, []),
        summary: rec.limitations_uz || 'Bu model faqat ilmiy-ta’limiy simulyatsiya bo‘lib, klinik tashxis o‘rnini bosmaydi.',
      });
    }

    if (
      established_evidence.length === 0 &&
      supporting_evidence.length === 0 &&
      conflicting_evidence.length === 0 &&
      hypothesis.length === 0 &&
      model_simulations.length === 0
    ) {
      insufficient_evidence.push({
        title: query || diseaseId || 'So‘rov',
        summary:
          'Hozircha yetarli ilmiy ma’lumot mavjud emas. Yangi tasdiqlangan ilmiy dataset yoki manba import qiling.',
      });
    }

    res.json({
      engine: 'local_deterministic_sqlite_graph',
      usesPaidApi: false,
      diagnosticDisclaimerUz:
        'Bu tizim tashxis qo‘yuvchi dastur emas. Natijalar faqat mahalliy ilmiy bilimlar grafigi va dalillar darajasini ajratish uchun taqdim etiladi.',
      correlationDisclaimerUz:
        'Korrelyatsiya sababiy bog‘lanishni anglatmaydi (Correlation ≠ Causation).',
      query: query || diseaseId,
      matchedDiseases: matchedDiseases.map((d) => ({
        id: d.id,
        official_name: d.official_name,
        official_name_uz: d.official_name_uz,
        icd10_code: d.icd10_code,
      })),
      buckets: {
        established_evidence,
        supporting_evidence,
        conflicting_evidence,
        hypothesis,
        insufficient_evidence,
      },
      model_simulations,
    });
  });

  router.get('/research/hypotheses', requireAuth, (req: AuthedRequest, res) => {
    const items = db
      .prepare('SELECT * FROM research_hypotheses WHERE created_by = ? ORDER BY created_at DESC LIMIT 50')
      .all(req.user!.id)
      .map((r) => ({
        ...(r as Record<string, unknown>),
        supporting_refs_json: safeJsonParse((r as Record<string, unknown>).supporting_refs_json, []),
        contradictory_refs_json: safeJsonParse((r as Record<string, unknown>).contradictory_refs_json, []),
      }));
    res.json({ items });
  });

  router.post('/research/hypotheses', requireAuth, (req: AuthedRequest, res) => {
    const queryText = cleanStr(req.body?.query_text);
    const summaryUz = cleanStr(req.body?.summary_uz);
    const tier = cleanStr(req.body?.evidence_tier) || 'scientific_hypothesis';
    const validTiers = new Set([
      'confirmed_knowledge',
      'experimental_result',
      'scientific_hypothesis',
      'model_simulation',
      'insufficient_evidence',
    ]);
    if (!queryText || !summaryUz || !validTiers.has(tier)) {
      res.status(400).json({ error: 'query_text, summary_uz, and valid evidence_tier are required.' });
      return;
    }

    const id = `hyp-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO research_hypotheses (
         id, query_text, disease_id, twin_id, evidence_tier, summary_uz,
         supporting_refs_json, contradictory_refs_json, limitations_uz, created_by, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      queryText,
      cleanStr(req.body?.disease_id),
      cleanStr(req.body?.twin_id),
      tier,
      summaryUz,
      JSON.stringify(Array.isArray(req.body?.supporting_refs) ? req.body.supporting_refs : []),
      JSON.stringify(Array.isArray(req.body?.contradictory_refs) ? req.body.contradictory_refs : []),
      cleanStr(req.body?.limitations_uz),
      req.user!.id,
      now
    );

    res.status(201).json({
      item: db.prepare('SELECT * FROM research_hypotheses WHERE id = ?').get(id),
    });
  });

  // ------------------------------------------------------------------
  // OPEN-SOURCE SUPPORT & TIRIKCHILIK.UZ TRANSPARENCY LEDGER
  // ------------------------------------------------------------------
  router.get('/support/info', (_req, res) => {
    const settingsRows = db
      .prepare('SELECT key, value FROM site_settings')
      .all() as { key: string; value: string }[];
    const settings: Record<string, string> = {};
    for (const r of settingsRows) settings[r.key] = r.value;

    const url = settings.donation_url || '';
    const isVerified =
      settings.donation_verified === 'true' && isSafeHttpUrl(url);

    const ledger = db
      .prepare('SELECT * FROM funding_ledger ORDER BY recorded_date DESC, created_at DESC LIMIT 100')
      .all() as { entry_type: string; amount: number; currency: string }[];

    const totalsByCurrency: Record<string, { income: number; expense: number; balance: number }> = {};
    for (const row of ledger) {
      const cur = row.currency || 'UZS';
      if (!totalsByCurrency[cur]) {
        totalsByCurrency[cur] = { income: 0, expense: 0, balance: 0 };
      }
      if (row.entry_type === 'income') totalsByCurrency[cur].income += Number(row.amount);
      else totalsByCurrency[cur].expense += Number(row.amount);
      totalsByCurrency[cur].balance = totalsByCurrency[cur].income - totalsByCurrency[cur].expense;
    }

    res.json({
      freeAccessCommitment: true,
      donation: {
        provider: 'Tirikchilik.uz',
        url: isVerified ? url : null,
        verified: isVerified,
        note_uz:
          settings.donation_note_uz ||
          "AVITSENNA II barcha foydalanuvchilar uchun mutlaqo bepul va ochiq. Tirikchilik.uz havolasi faqat rasmiy manzil admin tomonidan tasdiqlanganda faollashadi.",
      },
      totalsByCurrency,
      ledger,
    });
  });

  router.put(
    '/admin/support/settings',
    requireAuth,
    requirePermission('settings:manage'),
    (req: AuthedRequest, res) => {
      const donationUrl = cleanStr(req.body?.donation_url) || '';
      const donationVerified = Boolean(req.body?.donation_verified) && Boolean(donationUrl);
      const donationNoteUz = cleanStr(req.body?.donation_note_uz) || '';

      if (donationUrl && !isSafeHttpUrl(donationUrl)) {
        res.status(400).json({ error: 'donation_url must be a valid http:// or https:// URL.' });
        return;
      }

      const now = new Date().toISOString();
      const upsert = db.prepare(
        `INSERT INTO site_settings (key, value, updated_by, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
      );
      db.exec('BEGIN TRANSACTION;');
      try {
        upsert.run('donation_url', donationUrl, req.user!.id, now);
        upsert.run('donation_verified', donationVerified ? 'true' : 'false', req.user!.id, now);
        if (donationNoteUz) {
          upsert.run('donation_note_uz', donationNoteUz, req.user!.id, now);
        }
        writeAuditLog(db, {
          actor: req.user,
          action: 'support_settings.update',
          entityType: 'site_settings',
          entityId: 'donation',
          summary: `Updated Tirikchilik.uz settings (verified=${donationVerified}, url=${donationUrl ? 'configured' : 'empty'}).`,
        });
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      res.json({
        ok: true,
        donation_url: donationUrl,
        donation_verified: donationVerified,
        donation_note_uz: donationNoteUz,
      });
    }
  );

  router.post(
    '/admin/support/ledger',
    requireAuth,
    requirePermission('settings:manage'),
    (req: AuthedRequest, res) => {
      const entryType = cleanStr(req.body?.entry_type);
      const amount = cleanNum(req.body?.amount);
      const currency = (cleanStr(req.body?.currency) || 'UZS').toUpperCase();
      const category = cleanStr(req.body?.category);
      const descriptionUz = cleanStr(req.body?.description_uz);
      const recordedDate = cleanStr(req.body?.recorded_date) || new Date().toISOString().slice(0, 10);

      if (
        (entryType !== 'income' && entryType !== 'expense') ||
        amount === null ||
        amount <= 0 ||
        !category ||
        !descriptionUz
      ) {
        res.status(400).json({
          error: 'Valid entry_type (income|expense), positive amount, category, and description_uz are required.',
        });
        return;
      }

      const id = `led-${crypto.randomUUID().slice(0, 10)}`;
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO funding_ledger (
           id, entry_type, amount, currency, category, description_uz, recorded_date, reference_note, created_by, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        entryType,
        amount,
        currency.slice(0, 8),
        category,
        descriptionUz,
        recordedDate,
        cleanStr(req.body?.reference_note),
        req.user!.id,
        now
      );

      writeAuditLog(db, {
        actor: req.user,
        action: 'funding_ledger.create',
        entityType: 'funding_ledger',
        entityId: id,
        summary: `Recorded ${entryType} entry: ${amount} ${currency} (${category}).`,
      });

      res.status(201).json({
        item: db.prepare('SELECT * FROM funding_ledger WHERE id = ?').get(id),
      });
    }
  );

  // ------------------------------------------------------------------
  // DUPLICATE DISEASE MERGE (ATOMIC TRANSACTION)
  // ------------------------------------------------------------------
  router.post(
    '/admin/diseases/merge',
    requireAuth,
    requirePermission('diseases:write'),
    requirePermission('diseases:delete'),
    (req: AuthedRequest, res) => {
      const primaryId = cleanStr(req.body?.primary_id);
      const secondaryId = cleanStr(req.body?.secondary_id);
      if (!primaryId || !secondaryId || primaryId === secondaryId) {
        res.status(400).json({ error: 'Provide two distinct disease IDs: primary_id and secondary_id.' });
        return;
      }

      const primary = db
        .prepare('SELECT * FROM diseases WHERE id = ? AND is_deleted = 0')
        .get(primaryId) as Record<string, unknown> | undefined;
      const secondary = db
        .prepare('SELECT * FROM diseases WHERE id = ? AND is_deleted = 0')
        .get(secondaryId) as Record<string, unknown> | undefined;

      if (!primary || !secondary) {
        res.status(404).json({ error: 'One or both diseases were not found.' });
        return;
      }

      const scalarFields = [
        'official_name_uz',
        'latin_name',
        'icd10_code',
        'icd11_code',
        'mondo_id',
        'doid',
        'definition',
        'classification',
        'etiology',
        'risk_factors',
        'pathogenesis',
        'pathophysiology',
        'genetics',
        'molecular_mechanisms',
        'cellular_changes',
        'tissue_changes',
        'organ_effects',
        'clinical_manifestations',
        'complications',
        'prevention',
        'prognosis',
        'primary_organ_id',
      ];
      const arrayFields = [
        'alternative_names',
        'medical_terminology',
        'symptoms',
        'diagnostic_methods',
        'laboratory_biomarkers',
        'disease_stages',
        'treatment_approaches',
      ];

      const mergedScalars: Record<string, unknown> = {};
      const changedFields: string[] = [];
      for (const f of scalarFields) {
        if ((!primary[f] || String(primary[f]).trim() === '') && secondary[f]) {
          mergedScalars[f] = secondary[f];
          changedFields.push(f);
        }
      }

      const mergedArrays: Record<string, string> = {};
      for (const f of arrayFields) {
        const merged = mergeJsonArrayField(primary[f], secondary[f]);
        if (merged !== String(primary[f] || '[]')) {
          mergedArrays[f] = merged;
          changedFields.push(f);
        }
      }

      const now = new Date().toISOString();
      db.exec('BEGIN TRANSACTION;');
      try {
        const setParts: string[] = ['updated_at = ?', 'updated_by = ?', 'version = version + 1'];
        const vals: unknown[] = [now, req.user!.id];
        for (const [k, v] of Object.entries({ ...mergedScalars, ...mergedArrays })) {
          setParts.push(`${k} = ?`);
          vals.push(v);
        }
        vals.push(primaryId);
        db.prepare(`UPDATE diseases SET ${setParts.join(', ')} WHERE id = ?`).run(...(vals as string[]));

        // Move source citations without duplicates
        db.prepare(
          `INSERT OR IGNORE INTO disease_sources (disease_id, source_id, note)
           SELECT ?, source_id, note FROM disease_sources WHERE disease_id = ?`
        ).run(primaryId, secondaryId);
        db.prepare('DELETE FROM disease_sources WHERE disease_id = ?').run(secondaryId);

        // Reparent biological relationships
        db.prepare(
          `UPDATE biological_relationships
           SET source_id = ?, updated_at = ?
           WHERE source_kind = 'disease' AND source_id = ?`
        ).run(primaryId, now, secondaryId);
        db.prepare(
          `UPDATE biological_relationships
           SET target_id = ?, updated_at = ?
           WHERE target_kind = 'disease' AND target_id = ?`
        ).run(primaryId, now, secondaryId);

        // Reparent anatomy assets linked to secondary
        db.prepare('UPDATE anatomy_assets SET disease_id = ?, updated_at = ? WHERE disease_id = ?').run(
          primaryId,
          now,
          secondaryId
        );

        // Soft-delete secondary
        db.prepare(
          `UPDATE diseases SET is_deleted = 1, publication_status = 'archived', updated_at = ?, updated_by = ? WHERE id = ?`
        ).run(now, req.user!.id, secondaryId);

        syncDiseaseFts(db, primaryId);
        syncDiseaseFts(db, secondaryId);

        writeAuditLog(db, {
          actor: req.user,
          action: 'disease.merge',
          entityType: 'disease',
          entityId: primaryId,
          changedFields,
          summary: `Merged duplicate "${secondary.official_name}" (${secondaryId}) into "${primary.official_name}" (${primaryId}).`,
        });

        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        console.error('Merge failed:', err);
        res.status(500).json({ error: 'Disease merge failed' });
        return;
      }

      res.json({
        ok: true,
        primary_id: primaryId,
        archived_secondary_id: secondaryId,
        merged_fields: changedFields,
      });
    }
  );
}
