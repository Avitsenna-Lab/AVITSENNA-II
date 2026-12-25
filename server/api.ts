import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import {
  BACKUPS_DIR,
  ENV_ADMIN_PASSCODE,
  MAX_UPLOAD_BYTES,
  ROLE_PERMISSIONS,
  type UserRole,
} from './config.ts';
import {
  type AuthedRequest,
  createSession,
  hashPassword,
  makeAuthMiddleware,
  requirePermission,
  revokeSession,
  verifyPassword,
  writeAuditLog,
} from './auth.ts';
import { createDatabaseBackup, syncDiseaseFts } from './db.ts';
import {
  bootstrapAdminSchema,
  createUserSchema,
  diseaseInputSchema,
  entityInputSchema,
  loginSchema,
  relationshipInputSchema,
  reviewActionSchema,
  safeJsonParse,
  slugify,
  sourceInputSchema,
} from './schemas.ts';
import {
  applyImportJob,
  detectFormat,
  rollbackImportJob,
  stageImportJob,
} from './importers/engine.ts';
import { OPEN_SOURCE_ADAPTERS, searchEuropePmc } from './importers/adapters.ts';
import { registerPhase2Routes } from './api_phase2.ts';
import { registerPhase3Routes } from './api_phase3.ts';
import { createRateLimiter, sameOriginGuard } from './security.ts';

function formatDiseaseRow(row: Record<string, unknown>) {
  return {
    ...row,
    alternative_names: safeJsonParse<string[]>(row.alternative_names, []),
    medical_terminology: safeJsonParse<string[]>(row.medical_terminology, []),
    symptoms: safeJsonParse<string[]>(row.symptoms, []),
    diagnostic_methods: safeJsonParse<string[]>(row.diagnostic_methods, []),
    laboratory_biomarkers: safeJsonParse<string[]>(row.laboratory_biomarkers, []),
    disease_stages: safeJsonParse<string[]>(row.disease_stages, []),
    treatment_approaches: safeJsonParse<string[]>(row.treatment_approaches, []),
    source_metadata: safeJsonParse<Record<string, unknown>>(row.source_metadata, {}),
    is_deleted: Boolean(row.is_deleted),
  };
}

function sanitizeFtsQuery(input: string): string {
  const cleaned = input.replace(/[^a-zA-Z0-9\s\-]/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .slice(0, 6)
    .map((tok) => `${tok}*`)
    .join(' ');
}

function csvCell(val: unknown): string {
  const s = val === null || val === undefined ? '' : Array.isArray(val) ? val.join('; ') : String(val);
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function createApiRouter(db: DatabaseSync) {
  const router = express.Router();
  const requireAuth = makeAuthMiddleware(db);
  const authLimiter = createRateLimiter({
    windowMs: 15 * 60_000,
    maxRequests: 30,
    message: 'Too many authentication attempts. Please wait a few minutes.',
  });

  // Defense-in-depth CSRF / cross-origin guard for state-changing requests
  router.use(sameOriginGuard);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (!detectFormat(file.originalname)) {
        cb(new Error('Unsupported file format. Allowed: JSON, CSV, TSV, XLSX, XML, OBO, PDF, ZIP.'));
        return;
      }
      cb(null, true);
    },
  });

  // ------------------------------------------------------------------
  // HEALTH & AUTH
  // ------------------------------------------------------------------
  router.get('/health', (_req, res) => {
    const count = (db.prepare('SELECT COUNT(*) as c FROM diseases WHERE is_deleted = 0').get() as { c: number }).c;
    res.json({ ok: true, diseases: count });
  });

  router.get('/auth/bootstrap-status', (_req, res) => {
    const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
    const needsSetup = userCount === 0;
    const isProd = process.env.NODE_ENV === 'production';
    const allowProdBootstrap = process.env.AVITSENNA_ALLOW_BOOTSTRAP === 'true';
    const requiresPasscode = Boolean(ENV_ADMIN_PASSCODE);
    const productionBootstrapLocked =
      needsSetup && isProd && !ENV_ADMIN_PASSCODE && !allowProdBootstrap;
    res.json({
      needsSetup,
      requiresPasscode,
      envPasscodeConfigured: requiresPasscode,
      productionBootstrapLocked,
    });
  });

  router.post('/auth/bootstrap', authLimiter, (req, res) => {
    const parsed = bootstrapAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
      return;
    }

    const { email, full_name, password, setup_passcode } = parsed.data;
    const isProd = process.env.NODE_ENV === 'production';
    const allowProdBootstrap = process.env.AVITSENNA_ALLOW_BOOTSTRAP === 'true';

    // If AVITSENNA_ADMIN_PASSCODE is configured, bootstrap strictly requires matching setup_passcode.
    if (ENV_ADMIN_PASSCODE) {
      const provided = Buffer.from(setup_passcode || '');
      const expected = Buffer.from(ENV_ADMIN_PASSCODE);
      if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
        res.status(403).json({
          error: 'Valid setup passcode is required to initialize the first administrator.',
        });
        return;
      }
    } else if (isProd && !allowProdBootstrap) {
      res.status(403).json({
        error:
          'Production first-admin bootstrap is locked. Configure AVITSENNA_ADMIN_PASSCODE (or AVITSENNA_ALLOW_BOOTSTRAP=true temporarily) before claiming the first super_admin.',
      });
      return;
    }

    db.exec('BEGIN IMMEDIATE;');
    try {
      const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
      if (userCount > 0) {
        db.exec('ROLLBACK;');
        res.status(409).json({ error: 'Initial administrator account has already been created.' });
        return;
      }

      const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
      const { salt, hash } = hashPassword(password);
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO users (id, email, full_name, role, password_hash, password_salt, is_active, created_at, updated_at)
         VALUES (?, ?, ?, 'super_admin', ?, ?, 1, ?, ?)`
      ).run(id, email.toLowerCase(), full_name, hash, salt, now, now);

      const session = createSession(db, id);
      const actor = {
        id,
        email: email.toLowerCase(),
        full_name,
        role: 'super_admin' as UserRole,
        is_active: true,
      };
      writeAuditLog(db, {
        actor,
        action: 'user.bootstrap_super_admin',
        entityType: 'user',
        entityId: id,
        summary: `Initialized first Super Administrator (${email.toLowerCase()}).`,
      });
      db.exec('COMMIT;');

      res.status(201).json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: actor,
        permissions: ROLE_PERMISSIONS.super_admin,
      });
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Bootstrap error:', err);
      res.status(500).json({ error: 'Failed to create initial administrator' });
    }
  });

  router.post('/auth/login', authLimiter, (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid credentials payload' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const row = db
      .prepare('SELECT id, email, full_name, role, password_hash, password_salt, is_active FROM users WHERE email = ?')
      .get(email) as {
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      password_hash: string;
      password_salt: string;
      is_active: number;
    } | undefined;

    // Optional env-configured passcode override for super_admin access
    let authenticated = false;
    if (row && Number(row.is_active) === 1) {
      authenticated = verifyPassword(parsed.data.password, row.password_salt, row.password_hash);
      if (!authenticated && ENV_ADMIN_PASSCODE && row.role === 'super_admin') {
        const a = Buffer.from(parsed.data.password);
        const b = Buffer.from(ENV_ADMIN_PASSCODE);
        if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
          authenticated = true;
        }
      }
    }

    if (!row || !authenticated) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const session = createSession(db, row.id);
    const user = {
      id: row.id,
      email: row.email,
      full_name: row.full_name,
      role: row.role,
      is_active: true,
    };

    writeAuditLog(db, {
      actor: user,
      action: 'auth.login',
      entityType: 'user',
      entityId: user.id,
      summary: `User signed in (${user.email}).`,
    });

    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user,
      permissions: ROLE_PERMISSIONS[user.role] || [],
    });
  });

  router.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionTokenHash) {
      revokeSession(db, req.sessionTokenHash);
    }
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      user: req.user,
      permissions: req.user ? ROLE_PERMISSIONS[req.user.role] : [],
    });
  });

  // ------------------------------------------------------------------
  // PUBLIC KNOWLEDGE BASE ENDPOINTS (Published Records Only)
  // ------------------------------------------------------------------
  router.get('/categories', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT c.*,
           (SELECT COUNT(*) FROM diseases d WHERE d.category_id = c.id AND d.publication_status = 'published' AND d.is_deleted = 0) as published_count
         FROM disease_categories c
         ORDER BY c.sort_order ASC`
      )
      .all();
    res.json({ categories: rows });
  });

  router.get('/diseases', (req, res) => {
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 25)));
    const offset = (page - 1) * limit;

    const conditions: string[] = ["d.publication_status = 'published'", 'd.is_deleted = 0'];
    const params: (string | number)[] = [];

    if (category && category !== 'all') {
      conditions.push('d.category_id = ?');
      params.push(category);
    }

    const fts = sanitizeFtsQuery(q);
    if (q && fts) {
      conditions.push(
        '(d.id IN (SELECT disease_id FROM diseases_fts WHERE diseases_fts MATCH ?) OR d.official_name LIKE ? OR d.official_name_uz LIKE ? OR d.icd10_code LIKE ?)'
      );
      const like = `%${q}%`;
      params.push(fts, like, like, like);
    } else if (q) {
      conditions.push(
        '(d.official_name LIKE ? OR d.official_name_uz LIKE ? OR d.latin_name LIKE ? OR d.icd10_code LIKE ? OR d.mondo_id LIKE ?)'
      );
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const total = (
      db.prepare(`SELECT COUNT(*) as c FROM diseases d ${where}`).get(...params) as { c: number }
    ).c;

    const rows = db
      .prepare(
        `SELECT d.*, c.name_en as category_name_en, c.name_uz as category_name_uz
         FROM diseases d
         LEFT JOIN disease_categories c ON c.id = d.category_id
         ${where}
         ORDER BY d.updated_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Record<string, unknown>[];

    res.json({
      items: rows.map(formatDiseaseRow),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  });

  router.get('/diseases/:idOrSlug', (req, res) => {
    const key = String(req.params.idOrSlug || '');
    const row = db
      .prepare(
        `SELECT d.*, c.name_en as category_name_en, c.name_uz as category_name_uz
         FROM diseases d
         LEFT JOIN disease_categories c ON c.id = d.category_id
         WHERE (d.id = ? OR d.slug = ?) AND d.publication_status = 'published' AND d.is_deleted = 0`
      )
      .get(key, key) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Published disease not found' });
      return;
    }

    const id = String(row.id);
    const sources = db
      .prepare(
        `SELECT s.*, ds.note
         FROM disease_sources ds
         JOIN scientific_sources s ON s.id = ds.source_id
         WHERE ds.disease_id = ? AND s.is_deleted = 0
         ORDER BY s.publication_year DESC`
      )
      .all(id);

    const relationships = db
      .prepare(
        `SELECT r.*,
           COALESCE(e1.name, d1.official_name) as source_name,
           COALESCE(e1.name_uz, d1.official_name_uz) as source_name_uz,
           e1.entity_type as source_entity_type,
           COALESCE(e2.name, d2.official_name) as target_name,
           COALESCE(e2.name_uz, d2.official_name_uz) as target_name_uz,
           e2.entity_type as target_entity_type,
           s.journal_or_source, s.identifier_type, s.identifier_value, s.publication_year
         FROM biological_relationships r
         LEFT JOIN biological_entities e1 ON r.source_kind = 'entity' AND e1.id = r.source_id
         LEFT JOIN diseases d1 ON r.source_kind = 'disease' AND d1.id = r.source_id
         LEFT JOIN biological_entities e2 ON r.target_kind = 'entity' AND e2.id = r.target_id
         LEFT JOIN diseases d2 ON r.target_kind = 'disease' AND d2.id = r.target_id
         LEFT JOIN scientific_sources s ON s.id = r.scientific_source_id
         WHERE r.is_deleted = 0 AND ((r.source_kind = 'disease' AND r.source_id = ?) OR (r.target_kind = 'disease' AND r.target_id = ?))`
      )
      .all(id, id);

    res.json({
      disease: formatDiseaseRow(row),
      sources,
      relationships,
    });
  });

  router.get('/sources', (req, res) => {
    const q = String(req.query.q || '').trim();
    const verif = String(req.query.verification || '').trim();
    const conditions: string[] = ['is_deleted = 0'];
    const params: string[] = [];

    if (verif && verif !== 'all') {
      conditions.push('verification_status = ?');
      params.push(verif);
    }
    if (q) {
      conditions.push('(title LIKE ? OR journal_or_source LIKE ? OR identifier_value LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const rows = db
      .prepare(
        `SELECT * FROM scientific_sources
         WHERE ${conditions.join(' AND ')}
         ORDER BY publication_year DESC, created_at DESC
         LIMIT 200`
      )
      .all(...params);
    res.json({ items: rows });
  });

  router.get('/biology/entities', (req, res) => {
    const type = String(req.query.type || '').trim();
    const q = String(req.query.q || '').trim();
    const conditions: string[] = ['is_deleted = 0', "status != 'archived'"];
    const params: string[] = [];
    if (type && type !== 'all') {
      conditions.push('entity_type = ?');
      params.push(type);
    }
    if (q) {
      conditions.push('(name LIKE ? OR name_uz LIKE ? OR external_id LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    const rows = db
      .prepare(`SELECT * FROM biological_entities WHERE ${conditions.join(' AND ')} ORDER BY name ASC LIMIT 300`)
      .all(...params);
    res.json({ items: rows });
  });

  // Live Biological Search Tree traversal endpoint
  router.get('/biology/graph', (req, res) => {
    const seedKey = String(req.query.seed || 'bm-glucose').trim();
    const maxDepth = Math.min(7, Math.max(1, Number(req.query.depth || 4)));
    const effectMode = String(req.query.effectMode || 'all').trim(); // all|direct|indirect
    const includeContradictory = String(req.query.contradictory || 'true') === 'true';

    // Collect seed options for UI selector
    const seeds = db
      .prepare(
        `SELECT id, 'entity' as kind, name, name_uz, entity_type as subtype, external_id
         FROM biological_entities
         WHERE is_deleted = 0 AND entity_type IN ('biomarker', 'biological_process', 'gene', 'protein', 'organ')
         UNION ALL
         SELECT id, 'disease' as kind, official_name as name, official_name_uz as name_uz, 'disease' as subtype, icd10_code as external_id
         FROM diseases
         WHERE is_deleted = 0 AND publication_status = 'published'
         LIMIT 60`
      )
      .all();

    const visited = new Map<string, { kind: 'entity' | 'disease'; id: string; depth: number }>();
    const relMap = new Map<string, Record<string, unknown>>();

    // Determine seed kind
    const entCheck = db.prepare('SELECT id FROM biological_entities WHERE id = ? AND is_deleted = 0').get(seedKey);
    const disCheck = db.prepare('SELECT id FROM diseases WHERE id = ? AND is_deleted = 0').get(seedKey);
    const startKind: 'entity' | 'disease' = entCheck ? 'entity' : disCheck ? 'disease' : 'entity';
    const startId = entCheck || disCheck ? seedKey : 'bm-glucose';

    let frontier: { kind: 'entity' | 'disease'; id: string; depth: number }[] = [
      { kind: startKind, id: startId, depth: 0 },
    ];
    visited.set(`${startKind}:${startId}`, { kind: startKind, id: startId, depth: 0 });

    const edgeConditions: string[] = ['r.is_deleted = 0'];
    if (effectMode === 'direct' || effectMode === 'indirect') {
      edgeConditions.push(`r.effect_mode = '${effectMode}'`);
    }
    if (!includeContradictory) {
      edgeConditions.push("r.evidence_class != 'contradictory'");
    }

    const edgeStmt = db.prepare(
      `SELECT r.*,
         s.title as source_title, s.journal_or_source, s.identifier_type,
         s.identifier_value, s.publication_year, s.evidence_quality, s.limitations, s.verification_status as source_verif
       FROM biological_relationships r
       LEFT JOIN scientific_sources s ON s.id = r.scientific_source_id
       WHERE ${edgeConditions.join(' AND ')}
         AND ((r.source_kind = ? AND r.source_id = ?) OR (r.target_kind = ? AND r.target_id = ?))`
    );

    for (let d = 0; d < maxDepth && frontier.length > 0 && visited.size < 80; d++) {
      const nextFrontier: { kind: 'entity' | 'disease'; id: string; depth: number }[] = [];
      for (const node of frontier) {
        const rows = edgeStmt.all(node.kind, node.id, node.kind, node.id) as Record<string, unknown>[];
        for (const r of rows) {
          relMap.set(String(r.id), r);
          const neighbors: { kind: 'entity' | 'disease'; id: string }[] = [
            { kind: r.source_kind as 'entity' | 'disease', id: String(r.source_id) },
            { kind: r.target_kind as 'entity' | 'disease', id: String(r.target_id) },
          ];
          for (const nb of neighbors) {
            const key = `${nb.kind}:${nb.id}`;
            if (!visited.has(key) && visited.size < 80) {
              const info = { ...nb, depth: d + 1 };
              visited.set(key, info);
              nextFrontier.push(info);
            }
          }
        }
      }
      frontier = nextFrontier;
    }

    // Hydrate nodes
    const nodes: Record<string, unknown>[] = [];
    const getEnt = db.prepare('SELECT id, name, name_uz, entity_type, external_id, description, verification_status FROM biological_entities WHERE id = ? AND is_deleted = 0');
    const getDis = db.prepare('SELECT id, official_name, official_name_uz, icd10_code, definition, definition_uz, verification_status, primary_marker_value, publication_status FROM diseases WHERE id = ? AND is_deleted = 0');

    for (const v of visited.values()) {
      if (v.kind === 'entity') {
        const e = getEnt.get(v.id) as Record<string, unknown> | undefined;
        if (e) {
          nodes.push({
            key: `entity:${v.id}`,
            id: v.id,
            kind: 'entity',
            subtype: e.entity_type,
            name: e.name,
            name_uz: e.name_uz || e.name,
            code: e.external_id,
            description: e.description || '',
            verification_status: e.verification_status,
            depth: v.depth,
          });
        }
      } else {
        const dis = getDis.get(v.id) as Record<string, unknown> | undefined;
        if (dis) {
          nodes.push({
            key: `disease:${v.id}`,
            id: v.id,
            kind: 'disease',
            subtype: 'disease',
            name: dis.official_name,
            name_uz: dis.official_name_uz || dis.official_name,
            code: dis.icd10_code,
            description: dis.definition_uz || dis.definition || '',
            verification_status: dis.verification_status,
            metric: dis.primary_marker_value,
            depth: v.depth,
          });
        }
      }
    }

    const validKeys = new Set(nodes.map((n) => String(n.key)));
    const edges = Array.from(relMap.values()).filter(
      (r) => validKeys.has(`${r.source_kind}:${r.source_id}`) && validKeys.has(`${r.target_kind}:${r.target_id}`)
    );

    res.json({
      seed: `${startKind}:${startId}`,
      nodes,
      edges,
      seeds,
    });
  });

  // ------------------------------------------------------------------
  // ADMIN CMS ROUTES (Authenticated + Role-Based Authorization)
  // ------------------------------------------------------------------
  router.get('/admin/dashboard', requireAuth, requirePermission('dashboard:read'), (_req, res) => {
    const stats = db
      .prepare(
        `SELECT
           COUNT(*) as total,
           SUM(CASE WHEN publication_status = 'published' AND is_deleted = 0 THEN 1 ELSE 0 END) as published,
           SUM(CASE WHEN publication_status = 'draft' AND is_deleted = 0 THEN 1 ELSE 0 END) as draft,
           SUM(CASE WHEN publication_status IN ('submitted', 'under_review') AND is_deleted = 0 THEN 1 ELSE 0 END) as pending_review,
           SUM(CASE WHEN publication_status = 'rejected' AND is_deleted = 0 THEN 1 ELSE 0 END) as rejected,
           SUM(CASE WHEN publication_status = 'archived' OR is_deleted = 1 THEN 1 ELSE 0 END) as archived,
           SUM(CASE WHEN verification_status = 'verified' AND is_deleted = 0 THEN 1 ELSE 0 END) as verified,
           SUM(CASE WHEN verification_status IN ('imported', 'unreviewed') AND is_deleted = 0 THEN 1 ELSE 0 END) as unreviewed,
           SUM(CASE WHEN definition IS NOT NULL AND definition != '' AND is_deleted = 0 THEN 1 ELSE 0 END) as with_definition,
           SUM(CASE WHEN icd10_code IS NOT NULL AND icd10_code != '' AND is_deleted = 0 THEN 1 ELSE 0 END) as with_icd10,
           SUM(CASE WHEN mondo_id IS NOT NULL AND mondo_id != '' AND is_deleted = 0 THEN 1 ELSE 0 END) as with_mondo
         FROM diseases`
      )
      .get() as Record<string, number>;

    const entities = (db.prepare('SELECT COUNT(*) as c FROM biological_entities WHERE is_deleted = 0').get() as { c: number }).c;
    const relationships = (db.prepare('SELECT COUNT(*) as c FROM biological_relationships WHERE is_deleted = 0').get() as { c: number }).c;
    const sources = (db.prepare('SELECT COUNT(*) as c FROM scientific_sources WHERE is_deleted = 0').get() as { c: number }).c;
    const imports = (db.prepare('SELECT COUNT(*) as c FROM import_jobs').get() as { c: number }).c;
    const users = (db.prepare('SELECT COUNT(*) as c FROM users WHERE is_active = 1').get() as { c: number }).c;
    const recentAudit = db
      .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 12')
      .all()
      .map((r) => ({
        ...(r as Record<string, unknown>),
        changed_fields: safeJsonParse<string[]>((r as Record<string, unknown>).changed_fields, []),
      }));

    const activeTotal = Math.max(
      1,
      Number(stats.total || 0) - Number(stats.archived || 0)
    );
    const dataQuality = {
      definitionCoverage: stats.total ? Math.round((Number(stats.with_definition || 0) / activeTotal) * 100) : 0,
      icd10Coverage: stats.total ? Math.round((Number(stats.with_icd10 || 0) / activeTotal) * 100) : 0,
      mondoCoverage: stats.total ? Math.round((Number(stats.with_mondo || 0) / activeTotal) * 100) : 0,
    };

    res.json({
      counts: {
        totalDiseases: Number(stats.total || 0),
        publishedDiseases: Number(stats.published || 0),
        draftDiseases: Number(stats.draft || 0),
        pendingReview: Number(stats.pending_review || 0),
        rejectedDiseases: Number(stats.rejected || 0),
        archivedDiseases: Number(stats.archived || 0),
        verifiedDiseases: Number(stats.verified || 0),
        unreviewedDiseases: Number(stats.unreviewed || 0),
        totalEntities: entities,
        totalRelationships: relationships,
        totalSources: sources,
        importedDatasets: imports,
        activeUsers: users,
      },
      dataQuality,
      recentAudit,
    });
  });

  // Bulk Export (placed before /:id)
  router.get('/admin/diseases/export', requireAuth, requirePermission('diseases:read_internal'), (req, res) => {
    const format = String(req.query.format || 'json').toLowerCase();
    const rows = db
      .prepare('SELECT * FROM diseases WHERE is_deleted = 0 ORDER BY official_name ASC')
      .all() as Record<string, unknown>[];
    const formatted = rows.map(formatDiseaseRow);

    if (format === 'csv') {
      const headers = [
        'id', 'official_name', 'official_name_uz', 'latin_name', 'icd10_code', 'icd11_code',
        'mondo_id', 'doid', 'category_id', 'publication_status', 'verification_status',
        'definition', 'etiology', 'pathogenesis', 'symptoms', 'diagnostic_methods',
        'laboratory_biomarkers', 'complications', 'treatment_approaches',
      ];
      const lines = [
        headers.join(','),
        ...formatted.map((d) =>
          headers.map((h) => csvCell((d as Record<string, unknown>)[h])).join(',')
        ),
      ];
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="avitsenna-diseases.csv"');
      res.send(lines.join('\n'));
      return;
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="avitsenna-diseases.json"');
    res.send(JSON.stringify({ exportedAt: new Date().toISOString(), count: formatted.length, diseases: formatted }, null, 2));
  });

  // Admin Disease List
  router.get('/admin/diseases', requireAuth, requirePermission('diseases:read_internal'), (req, res) => {
    const q = String(req.query.q || '').trim();
    const category = String(req.query.category || '').trim();
    const pubStatus = String(req.query.publication_status || '').trim();
    const verStatus = String(req.query.verification_status || '').trim();
    const includeDeleted = String(req.query.includeDeleted || 'false') === 'true';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const params: (string | number)[] = [];
    if (!includeDeleted) conditions.push('d.is_deleted = 0');
    if (category && category !== 'all') {
      conditions.push('d.category_id = ?');
      params.push(category);
    }
    if (pubStatus && pubStatus !== 'all') {
      conditions.push('d.publication_status = ?');
      params.push(pubStatus);
    }
    if (verStatus && verStatus !== 'all') {
      conditions.push('d.verification_status = ?');
      params.push(verStatus);
    }
    if (q) {
      conditions.push(
        '(d.official_name LIKE ? OR d.official_name_uz LIKE ? OR d.latin_name LIKE ? OR d.icd10_code LIKE ? OR d.mondo_id LIKE ?)'
      );
      const like = `%${q}%`;
      params.push(like, like, like, like, like);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (db.prepare(`SELECT COUNT(*) as c FROM diseases d ${where}`).get(...params) as { c: number }).c;
    const rows = db
      .prepare(
        `SELECT d.*, c.name_en as category_name_en, c.name_uz as category_name_uz
         FROM diseases d
         LEFT JOIN disease_categories c ON c.id = d.category_id
         ${where}
         ORDER BY d.updated_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as Record<string, unknown>[];

    res.json({
      items: rows.map(formatDiseaseRow),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  });

  router.get('/admin/diseases/:id', requireAuth, requirePermission('diseases:read_internal'), (req, res) => {
    const id = String(req.params.id);
    const row = db.prepare('SELECT * FROM diseases WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Disease not found' });
      return;
    }
    const sources = db
      .prepare(
        `SELECT s.*, ds.note FROM disease_sources ds JOIN scientific_sources s ON s.id = ds.source_id WHERE ds.disease_id = ? AND s.is_deleted = 0`
      )
      .all(id);
    const reviews = db
      .prepare('SELECT * FROM review_history WHERE disease_id = ? ORDER BY created_at DESC')
      .all(id);
    const linkedEntities = db
      .prepare(
        `SELECT r.id as rel_id, r.relationship_type, r.effect_mode, e.id as entity_id, e.name, e.entity_type
         FROM biological_relationships r
         JOIN biological_entities e ON e.id = r.target_id
         WHERE r.source_kind = 'disease' AND r.source_id = ? AND r.target_kind = 'entity' AND r.is_deleted = 0`
      )
      .all(id);

    res.json({
      disease: formatDiseaseRow(row),
      sources,
      reviews,
      linkedEntities,
    });
  });

  router.post('/admin/diseases', requireAuth, requirePermission('diseases:write'), (req: AuthedRequest, res) => {
    const parsed = diseaseInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const data = parsed.data;
    const id = `dis-${crypto.randomUUID().slice(0, 10)}`;
    const slug = `${slugify(data.official_name)}-${id.slice(-4)}`;
    const now = new Date().toISOString();

    // Non-publishers always save as draft/unreviewed on creation
    const canPublish = req.user?.role === 'super_admin' || req.user?.role === 'admin' || req.user?.role === 'scientific_reviewer';
    const pubStatus = canPublish ? data.publication_status : 'draft';
    const verStatus = canPublish ? data.verification_status : 'unreviewed';

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(
        `INSERT INTO diseases (
          id, slug, official_name, official_name_uz, latin_name, alternative_names, medical_terminology,
          icd10_code, icd11_code, mondo_id, doid, category_id,
          definition, definition_uz, classification, etiology, risk_factors, pathogenesis, pathophysiology,
          genetics, molecular_mechanisms, cellular_changes, tissue_changes, organ_effects,
          symptoms, clinical_manifestations, diagnostic_methods, laboratory_biomarkers, disease_stages,
          complications, treatment_approaches, prevention, prognosis,
          publication_status, verification_status, badge_label, badge_variant,
          primary_organ_id, impact_percent, primary_marker_label, primary_marker_value,
          source_metadata, created_by, updated_by, created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?,
          ?, ?, ?, ?, ?
        )`
      ).run(
        id, slug, data.official_name, data.official_name_uz, data.latin_name,
        JSON.stringify(data.alternative_names), JSON.stringify(data.medical_terminology),
        data.icd10_code, data.icd11_code, data.mondo_id, data.doid, data.category_id,
        data.definition, data.definition_uz, data.classification, data.etiology, data.risk_factors,
        data.pathogenesis, data.pathophysiology, data.genetics, data.molecular_mechanisms,
        data.cellular_changes, data.tissue_changes, data.organ_effects,
        JSON.stringify(data.symptoms), data.clinical_manifestations,
        JSON.stringify(data.diagnostic_methods), JSON.stringify(data.laboratory_biomarkers),
        JSON.stringify(data.disease_stages), data.complications,
        JSON.stringify(data.treatment_approaches), data.prevention, data.prognosis,
        pubStatus, verStatus, data.badge_label, data.badge_variant,
        data.primary_organ_id, data.impact_percent, data.primary_marker_label, data.primary_marker_value,
        JSON.stringify(data.source_metadata || {}), req.user?.email || null, req.user?.email || null, now, now
      );

      if (data.source_ids?.length) {
        const dsStmt = db.prepare('INSERT OR IGNORE INTO disease_sources (disease_id, source_id) VALUES (?, ?)');
        for (const sid of data.source_ids) dsStmt.run(id, sid);
      }

      if (data.linked_entity_ids?.length) {
        const relStmt = db.prepare(
          `INSERT INTO biological_relationships (
            id, source_kind, source_id, target_kind, target_id, relationship_type, effect_mode,
            evidence_class, verification_status, created_by, created_at, updated_at
          ) VALUES (?, 'disease', ?, 'entity', ?, ?, ?, 'unreviewed', 'unreviewed', ?, ?, ?)`
        );
        for (const link of data.linked_entity_ids) {
          relStmt.run(
            `rel-${crypto.randomUUID().slice(0, 10)}`,
            id, link.entity_id, link.relationship_type, link.effect_mode,
            req.user?.email || null, now, now
          );
        }
      }

      syncDiseaseFts(db, id);
      writeAuditLog(db, {
        actor: req.user,
        action: 'disease.create',
        entityType: 'disease',
        entityId: id,
        changedFields: ['official_name', 'category_id'],
        summary: `Created disease "${data.official_name}" (${pubStatus}).`,
      });
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Create disease error:', err);
      res.status(500).json({ error: 'Failed to create disease record' });
      return;
    }

    const created = db.prepare('SELECT * FROM diseases WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ disease: formatDiseaseRow(created) });
  });

  router.put('/admin/diseases/:id', requireAuth, requirePermission('diseases:write'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM diseases WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Disease not found' });
      return;
    }
    const parsed = diseaseInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const patch = parsed.data;
    const jsonFields = new Set([
      'alternative_names', 'medical_terminology', 'symptoms', 'diagnostic_methods',
      'laboratory_biomarkers', 'disease_stages', 'treatment_approaches', 'source_metadata',
    ]);
    const allowedCols = [
      'official_name', 'official_name_uz', 'latin_name', 'alternative_names', 'medical_terminology',
      'icd10_code', 'icd11_code', 'mondo_id', 'doid', 'category_id',
      'definition', 'definition_uz', 'classification', 'etiology', 'risk_factors', 'pathogenesis', 'pathophysiology',
      'genetics', 'molecular_mechanisms', 'cellular_changes', 'tissue_changes', 'organ_effects',
      'symptoms', 'clinical_manifestations', 'diagnostic_methods', 'laboratory_biomarkers', 'disease_stages',
      'complications', 'treatment_approaches', 'prevention', 'prognosis',
      'badge_label', 'badge_variant', 'primary_organ_id', 'impact_percent', 'primary_marker_label', 'primary_marker_value',
      'source_metadata',
    ];

    const sets: string[] = [];
    const params: (string | number | null)[] = [];
    const changedFields: string[] = [];

    for (const col of allowedCols) {
      if (Object.prototype.hasOwnProperty.call(patch, col)) {
        const rawVal = (patch as Record<string, unknown>)[col];
        const nextVal = jsonFields.has(col) ? JSON.stringify(rawVal ?? []) : (rawVal as string | number | null);
        if (String(existing[col] ?? '') !== String(nextVal ?? '')) {
          changedFields.push(col);
        }
        sets.push(`${col} = ?`);
        params.push(nextVal);
      }
    }

    const now = new Date().toISOString();
    sets.push('version = version + 1', 'updated_by = ?', 'updated_at = ?');
    params.push(req.user?.email || null, now, id);

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(`UPDATE diseases SET ${sets.join(', ')} WHERE id = ?`).run(...params);

      if (patch.source_ids) {
        db.prepare('DELETE FROM disease_sources WHERE disease_id = ?').run(id);
        const dsStmt = db.prepare('INSERT OR IGNORE INTO disease_sources (disease_id, source_id) VALUES (?, ?)');
        for (const sid of patch.source_ids) dsStmt.run(id, sid);
        changedFields.push('source_ids');
      }

      if (Array.isArray(patch.linked_entity_ids)) {
        const existingLinks = db
          .prepare(
            `SELECT id, target_id, relationship_type FROM biological_relationships
             WHERE source_kind = 'disease' AND source_id = ? AND target_kind = 'entity' AND is_deleted = 0`
          )
          .all(id) as { id: string; target_id: string; relationship_type: string }[];
        const desiredIds = new Set(patch.linked_entity_ids.map((l) => l.entity_id));
        const existingIds = new Set(existingLinks.map((l) => l.target_id));

        const delStmt = db.prepare('UPDATE biological_relationships SET is_deleted = 1, updated_at = ? WHERE id = ?');
        for (const row of existingLinks) {
          if (!desiredIds.has(row.target_id) && row.relationship_type === 'affects') {
            delStmt.run(now, row.id);
          }
        }

        const insStmt = db.prepare(
          `INSERT INTO biological_relationships (
            id, source_kind, source_id, target_kind, target_id, relationship_type, effect_mode,
            evidence_class, verification_status, created_by, created_at, updated_at
          ) VALUES (?, 'disease', ?, 'entity', ?, ?, ?, 'unreviewed', 'unreviewed', ?, ?, ?)`
        );
        for (const link of patch.linked_entity_ids) {
          if (!existingIds.has(link.entity_id)) {
            insStmt.run(
              `rel-${crypto.randomUUID().slice(0, 10)}`,
              id,
              link.entity_id,
              link.relationship_type,
              link.effect_mode,
              req.user?.email || null,
              now,
              now
            );
          }
        }
        changedFields.push('linked_entity_ids');
      }

      syncDiseaseFts(db, id);
      writeAuditLog(db, {
        actor: req.user,
        action: 'disease.update',
        entityType: 'disease',
        entityId: id,
        changedFields,
        summary: `Updated "${existing.official_name}" (${changedFields.length} fields changed).`,
      });
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Update disease error:', err);
      res.status(500).json({ error: 'Failed to update disease' });
      return;
    }

    const updated = db.prepare('SELECT * FROM diseases WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ disease: formatDiseaseRow(updated) });
  });

  router.post('/admin/diseases/:id/duplicate', requireAuth, requirePermission('diseases:write'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM diseases WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Disease not found' });
      return;
    }
    const newId = `dis-${crypto.randomUUID().slice(0, 10)}`;
    const newName = `${existing.official_name} (Copy)`;
    const newSlug = `${slugify(newName)}-${newId.slice(-4)}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO diseases (
        id, slug, official_name, official_name_uz, latin_name, alternative_names, medical_terminology,
        icd10_code, icd11_code, mondo_id, doid, category_id,
        definition, definition_uz, classification, etiology, risk_factors, pathogenesis, pathophysiology,
        genetics, molecular_mechanisms, cellular_changes, tissue_changes, organ_effects,
        symptoms, clinical_manifestations, diagnostic_methods, laboratory_biomarkers, disease_stages,
        complications, treatment_approaches, prevention, prognosis,
        publication_status, verification_status, badge_label, badge_variant,
        primary_organ_id, impact_percent, primary_marker_label, primary_marker_value,
        source_metadata, created_by, updated_by, created_at, updated_at
      )
      SELECT ?, ?, ?, official_name_uz, latin_name, alternative_names, medical_terminology,
        icd10_code, icd11_code, mondo_id, doid, category_id,
        definition, definition_uz, classification, etiology, risk_factors, pathogenesis, pathophysiology,
        genetics, molecular_mechanisms, cellular_changes, tissue_changes, organ_effects,
        symptoms, clinical_manifestations, diagnostic_methods, laboratory_biomarkers, disease_stages,
        complications, treatment_approaches, prevention, prognosis,
        'draft', 'unreviewed', badge_label, badge_variant,
        primary_organ_id, impact_percent, primary_marker_label, primary_marker_value,
        source_metadata, ?, ?, ?, ?
      FROM diseases WHERE id = ?`
    ).run(newId, newSlug, newName, req.user?.email || null, req.user?.email || null, now, now, id);

    syncDiseaseFts(db, newId);
    writeAuditLog(db, {
      actor: req.user,
      action: 'disease.duplicate',
      entityType: 'disease',
      entityId: newId,
      summary: `Duplicated "${existing.official_name}" to new draft "${newName}".`,
    });

    const dup = db.prepare('SELECT * FROM diseases WHERE id = ?').get(newId) as Record<string, unknown>;
    res.status(201).json({ disease: formatDiseaseRow(dup) });
  });

  // Soft Delete
  router.delete('/admin/diseases/:id', requireAuth, requirePermission('diseases:delete'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT id, official_name FROM diseases WHERE id = ?').get(id) as { id: string; official_name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Disease not found' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE diseases SET is_deleted = 1, deleted_at = ?, deleted_by = ?, publication_status = 'archived', updated_at = ? WHERE id = ?`
    ).run(now, req.user?.email || null, now, id);
    syncDiseaseFts(db, id);
    writeAuditLog(db, {
      actor: req.user,
      action: 'disease.soft_delete',
      entityType: 'disease',
      entityId: id,
      summary: `Soft-deleted (archived) disease "${existing.official_name}".`,
    });
    res.json({ ok: true, id });
  });

  // Restore Soft-Deleted
  router.post('/admin/diseases/:id/restore', requireAuth, requirePermission('diseases:delete'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT id, official_name FROM diseases WHERE id = ?').get(id) as { id: string; official_name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Disease not found' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE diseases SET is_deleted = 0, deleted_at = NULL, deleted_by = NULL, publication_status = 'draft', updated_at = ? WHERE id = ?`
    ).run(now, id);
    syncDiseaseFts(db, id);
    writeAuditLog(db, {
      actor: req.user,
      action: 'disease.restore',
      entityType: 'disease',
      entityId: id,
      summary: `Restored disease "${existing.official_name}" as Draft.`,
    });
    res.json({ ok: true, id });
  });

  // Scientific Review Workflow
  router.post('/admin/diseases/:id/review', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const parsed = reviewActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid review action' });
      return;
    }
    const { action, comment } = parsed.data;

    // Permission check per transition
    const needsPublish = action === 'publish';
    const needsReview = ['start_review', 'approve', 'reject', 'return_for_correction', 'mark_disputed', 'mark_outdated'].includes(action);
    const needsWrite = action === 'submit' || action === 'archive';

    if (needsPublish && !ROLE_PERMISSIONS[req.user!.role].includes('diseases:publish')) {
      res.status(403).json({ error: 'Insufficient permissions to publish disease records.' });
      return;
    }
    if (needsReview && !ROLE_PERMISSIONS[req.user!.role].includes('diseases:review')) {
      res.status(403).json({ error: 'Insufficient permissions to perform scientific review.' });
      return;
    }
    if (needsWrite && !ROLE_PERMISSIONS[req.user!.role].includes('diseases:write') && !ROLE_PERMISSIONS[req.user!.role].includes('diseases:review')) {
      res.status(403).json({ error: 'Insufficient permissions to submit or archive.' });
      return;
    }

    const existing = db
      .prepare('SELECT id, official_name, publication_status, verification_status FROM diseases WHERE id = ?')
      .get(id) as { id: string; official_name: string; publication_status: string; verification_status: string } | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Disease not found' });
      return;
    }

    let nextPub = existing.publication_status;
    let nextVer = existing.verification_status;

    switch (action) {
      case 'submit':
        nextPub = 'submitted';
        nextVer = 'unreviewed';
        break;
      case 'start_review':
        nextPub = 'under_review';
        nextVer = 'unreviewed';
        break;
      case 'approve':
        nextPub = 'approved';
        nextVer = 'verified';
        break;
      case 'publish':
        nextPub = 'published';
        nextVer = 'published';
        break;
      case 'reject':
        nextPub = 'rejected';
        nextVer = 'disputed';
        break;
      case 'return_for_correction':
        nextPub = 'returned';
        nextVer = 'reviewed';
        break;
      case 'archive':
        nextPub = 'archived';
        break;
      case 'mark_disputed':
        nextVer = 'disputed';
        break;
      case 'mark_outdated':
        nextVer = 'outdated';
        break;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(
        `UPDATE diseases SET publication_status = ?, verification_status = ?, updated_by = ?, updated_at = ? WHERE id = ?`
      ).run(nextPub, nextVer, req.user?.email || null, now, id);

      db.prepare(
        `INSERT INTO review_history (id, disease_id, from_status, to_status, verification_from, verification_to, actor_id, actor_email, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(), id, existing.publication_status, nextPub,
        existing.verification_status, nextVer, req.user?.id || null, req.user?.email || null, comment || null, now
      );

      syncDiseaseFts(db, id);
      writeAuditLog(db, {
        actor: req.user,
        action: `disease.review.${action}`,
        entityType: 'disease',
        entityId: id,
        changedFields: ['publication_status', 'verification_status'],
        summary: `${action} on "${existing.official_name}" (${existing.publication_status} → ${nextPub}). ${comment || ''}`.trim(),
      });
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      console.error('Review error:', err);
      res.status(500).json({ error: 'Review transition failed' });
      return;
    }

    const updated = db.prepare('SELECT * FROM diseases WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ disease: formatDiseaseRow(updated) });
  });

  // ------------------------------------------------------------------
  // BIOLOGICAL ENTITIES CRUD
  // ------------------------------------------------------------------
  router.get('/admin/biology', requireAuth, requirePermission('diseases:read_internal'), (req, res) => {
    const type = String(req.query.type || '').trim();
    const q = String(req.query.q || '').trim();
    const conds: string[] = ['is_deleted = 0'];
    const params: string[] = [];
    if (type && type !== 'all') {
      conds.push('entity_type = ?');
      params.push(type);
    }
    if (q) {
      conds.push('(name LIKE ? OR name_uz LIKE ? OR external_id LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }
    const items = db
      .prepare(`SELECT * FROM biological_entities WHERE ${conds.join(' AND ')} ORDER BY entity_type, name ASC`)
      .all(...params);
    res.json({ items });
  });

  router.post('/admin/biology', requireAuth, requirePermission('biology:write'), (req: AuthedRequest, res) => {
    const parsed = entityInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    const id = `${d.entity_type.slice(0, 3)}-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO biological_entities (id, entity_type, name, name_uz, external_id, description, status, verification_status, metadata, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, d.entity_type, d.name, d.name_uz, d.external_id, d.description, d.status, d.verification_status, JSON.stringify(d.metadata || {}), req.user?.email || null, now, now);

    writeAuditLog(db, {
      actor: req.user,
      action: 'entity.create',
      entityType: 'biological_entity',
      entityId: id,
      summary: `Created ${d.entity_type} "${d.name}".`,
    });
    res.status(201).json({ entity: db.prepare('SELECT * FROM biological_entities WHERE id = ?').get(id) });
  });

  router.put('/admin/biology/:id', requireAuth, requirePermission('biology:write'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM biological_entities WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Entity not found' });
      return;
    }
    const parsed = entityInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    const now = new Date().toISOString();
    const sets: string[] = [];
    const params: (string | null)[] = [];
    for (const key of ['entity_type', 'name', 'name_uz', 'external_id', 'description', 'status', 'verification_status'] as const) {
      if (Object.prototype.hasOwnProperty.call(d, key)) {
        sets.push(`${key} = ?`);
        params.push((d[key] as string | null) ?? null);
      }
    }
    sets.push('updated_at = ?');
    params.push(now, id);
    db.prepare(`UPDATE biological_entities SET ${sets.join(', ')} WHERE id = ?`).run(...params);
    writeAuditLog(db, {
      actor: req.user,
      action: 'entity.update',
      entityType: 'biological_entity',
      entityId: id,
      summary: `Updated biological entity "${id}".`,
    });
    res.json({ entity: db.prepare('SELECT * FROM biological_entities WHERE id = ?').get(id) });
  });

  router.delete('/admin/biology/:id', requireAuth, requirePermission('biology:write'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    db.prepare("UPDATE biological_entities SET is_deleted = 1, status = 'archived', updated_at = ? WHERE id = ?").run(
      new Date().toISOString(), id
    );
    writeAuditLog(db, {
      actor: req.user,
      action: 'entity.archive',
      entityType: 'biological_entity',
      entityId: id,
      summary: `Archived biological entity "${id}".`,
    });
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------
  // BIOLOGICAL RELATIONSHIPS CRUD
  // ------------------------------------------------------------------
  router.get('/admin/relationships', requireAuth, requirePermission('diseases:read_internal'), (_req, res) => {
    const items = db
      .prepare(
        `SELECT r.*,
           COALESCE(e1.name, d1.official_name, r.source_id) as source_name,
           COALESCE(e2.name, d2.official_name, r.target_id) as target_name,
           s.journal_or_source, s.identifier_value
         FROM biological_relationships r
         LEFT JOIN biological_entities e1 ON r.source_kind = 'entity' AND e1.id = r.source_id
         LEFT JOIN diseases d1 ON r.source_kind = 'disease' AND d1.id = r.source_id
         LEFT JOIN biological_entities e2 ON r.target_kind = 'entity' AND e2.id = r.target_id
         LEFT JOIN diseases d2 ON r.target_kind = 'disease' AND d2.id = r.target_id
         LEFT JOIN scientific_sources s ON s.id = r.scientific_source_id
         WHERE r.is_deleted = 0
         ORDER BY r.created_at DESC`
      )
      .all();
    res.json({ items });
  });

  router.post('/admin/relationships', requireAuth, requirePermission('relationships:write'), (req: AuthedRequest, res) => {
    const parsed = relationshipInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const r = parsed.data;
    const id = `rel-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO biological_relationships (
        id, source_kind, source_id, target_kind, target_id, relationship_type,
        effect_mode, confidence_score, evidence_class, scientific_source_id,
        evidence_note, verification_status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id, r.source_kind, r.source_id, r.target_kind, r.target_id, r.relationship_type,
      r.effect_mode, r.confidence_score, r.evidence_class, r.scientific_source_id,
      r.evidence_note, r.verification_status, req.user?.email || null, now, now
    );
    writeAuditLog(db, {
      actor: req.user,
      action: 'relationship.create',
      entityType: 'relationship',
      entityId: id,
      summary: `Linked ${r.source_id} → ${r.relationship_type} → ${r.target_id}.`,
    });
    res.status(201).json({ relationship: db.prepare('SELECT * FROM biological_relationships WHERE id = ?').get(id) });
  });

  router.delete('/admin/relationships/:id', requireAuth, requirePermission('relationships:write'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    db.prepare('UPDATE biological_relationships SET is_deleted = 1, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(), id
    );
    writeAuditLog(db, {
      actor: req.user,
      action: 'relationship.delete',
      entityType: 'relationship',
      entityId: id,
      summary: `Soft-deleted relationship "${id}".`,
    });
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------
  // SCIENTIFIC SOURCES CRUD
  // ------------------------------------------------------------------
  router.get('/admin/sources', requireAuth, requirePermission('diseases:read_internal'), (_req, res) => {
    const items = db
      .prepare('SELECT * FROM scientific_sources WHERE is_deleted = 0 ORDER BY publication_year DESC, created_at DESC')
      .all();
    res.json({ items });
  });

  router.post('/admin/sources', requireAuth, requirePermission('sources:write'), (req: AuthedRequest, res) => {
    const parsed = sourceInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const s = parsed.data;
    const id = `src-${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO scientific_sources (
        id, title, authors, journal_or_source, identifier_type, identifier_value,
        publication_year, study_type, population, sample_size, evidence_quality,
        limitations, url, license_info, attribution, verification_status, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id, s.title, s.authors, s.journal_or_source, s.identifier_type, s.identifier_value,
      s.publication_year, s.study_type, s.population, s.sample_size, s.evidence_quality,
      s.limitations, s.url, s.license_info, s.attribution, s.verification_status,
      req.user?.email || null, now, now
    );
    writeAuditLog(db, {
      actor: req.user,
      action: 'source.create',
      entityType: 'scientific_source',
      entityId: id,
      summary: `Added scientific source "${s.title.slice(0, 80)}".`,
    });
    res.status(201).json({ source: db.prepare('SELECT * FROM scientific_sources WHERE id = ?').get(id) });
  });

  router.post('/admin/sources/:id/verify', requireAuth, requirePermission('sources:verify'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const status = String(req.body?.verification_status || 'verified');
    if (!['verified', 'disputed', 'outdated', 'unreviewed'].includes(status)) {
      res.status(400).json({ error: 'Invalid verification status' });
      return;
    }
    db.prepare('UPDATE scientific_sources SET verification_status = ?, updated_at = ? WHERE id = ?').run(
      status, new Date().toISOString(), id
    );
    writeAuditLog(db, {
      actor: req.user,
      action: 'source.verify',
      entityType: 'scientific_source',
      entityId: id,
      summary: `Marked source "${id}" as ${status}.`,
    });
    res.json({ source: db.prepare('SELECT * FROM scientific_sources WHERE id = ?').get(id) });
  });

  // ------------------------------------------------------------------
  // IMPORT ENGINE & OPEN SOURCE ADAPTERS
  // ------------------------------------------------------------------
  router.get('/admin/imports/adapters', requireAuth, requirePermission('dashboard:read'), (_req, res) => {
    res.json({ adapters: OPEN_SOURCE_ADAPTERS });
  });

  router.get('/admin/imports/europe-pmc', requireAuth, requirePermission('sources:write'), async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      res.status(400).json({ error: 'Search query must be at least 2 characters' });
      return;
    }
    try {
      const data = await searchEuropePmc(q, 8);
      res.json(data);
    } catch (err) {
      console.error('Europe PMC lookup error:', err);
      res.status(502).json({ error: 'Europe PMC service unreachable or timed out.' });
    }
  });

  router.get('/admin/imports', requireAuth, requirePermission('dashboard:read'), (_req, res) => {
    const rows = db
      .prepare(
        `SELECT id, filename, file_format, file_size, adapter_name, status,
           total_records, valid_records, duplicate_records, conflict_records,
           imported_count, skipped_count, missing_field_summary, validation_errors,
           source_metadata, created_by, approved_by, created_at, completed_at
         FROM import_jobs
         ORDER BY created_at DESC
         LIMIT 50`
      )
      .all()
      .map((r) => ({
        ...(r as Record<string, unknown>),
        missing_field_summary: safeJsonParse((r as Record<string, unknown>).missing_field_summary, {}),
        validation_errors: safeJsonParse((r as Record<string, unknown>).validation_errors, []),
        source_metadata: safeJsonParse((r as Record<string, unknown>).source_metadata, {}),
      }));
    res.json({ items: rows });
  });

  router.get('/admin/imports/:id', requireAuth, requirePermission('dashboard:read'), (req, res) => {
    const row = db.prepare('SELECT * FROM import_jobs WHERE id = ?').get(String(req.params.id)) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Import job not found' });
      return;
    }
    res.json({
      job: {
        ...row,
        missing_field_summary: safeJsonParse(row.missing_field_summary, {}),
        validation_errors: safeJsonParse(row.validation_errors, []),
        preview_records: safeJsonParse(row.preview_records, []),
        source_metadata: safeJsonParse(row.source_metadata, {}),
        imported_disease_ids: safeJsonParse(row.imported_disease_ids, []),
      },
    });
  });

  router.post(
    '/admin/imports/upload',
    requireAuth,
    requirePermission('imports:manage'),
    upload.single('file'),
    async (req: AuthedRequest, res) => {
      if (!req.file) {
        res.status(400).json({ error: 'No dataset file uploaded' });
        return;
      }
      try {
        const job = await stageImportJob(db, {
          buffer: req.file.buffer,
          filename: req.file.originalname,
          adapterName: String(req.body?.adapter_name || 'generic'),
          actor: req.user!,
        }) as Record<string, unknown>;
        res.status(201).json({
          job: {
            ...job,
            missing_field_summary: safeJsonParse(job.missing_field_summary, {}),
            validation_errors: safeJsonParse(job.validation_errors, []),
            preview_records: safeJsonParse(job.preview_records, []),
            source_metadata: safeJsonParse(job.source_metadata, {}),
          },
        });
      } catch (err) {
        console.error('Import parse error:', err);
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to parse dataset' });
      }
    }
  );

  router.post('/admin/imports/:id/approve', requireAuth, requirePermission('imports:approve'), (req: AuthedRequest, res) => {
    try {
      const skipDuplicates = req.body?.skipDuplicates !== false;
      const job = applyImportJob(db, String(req.params.id), req.user!, { skipDuplicates });
      res.json({ job });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Approval failed' });
    }
  });

  router.post('/admin/imports/:id/rollback', requireAuth, requirePermission('imports:approve'), (req: AuthedRequest, res) => {
    try {
      const job = rollbackImportJob(db, String(req.params.id), req.user!);
      res.json({ job });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Rollback failed' });
    }
  });

  // ------------------------------------------------------------------
  // USERS & PERMISSIONS
  // ------------------------------------------------------------------
  router.get('/admin/users', requireAuth, requirePermission('users:read'), (_req, res) => {
    const items = db
      .prepare('SELECT id, email, full_name, role, is_active, created_at, updated_at FROM users ORDER BY created_at ASC')
      .all()
      .map((u) => ({
        ...(u as Record<string, unknown>),
        is_active: Boolean((u as Record<string, unknown>).is_active),
        permissions: ROLE_PERMISSIONS[(u as { role: UserRole }).role] || [],
      }));
    res.json({ items, roleMatrix: ROLE_PERMISSIONS });
  });

  router.post('/admin/users', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
      return;
    }
    const { email, full_name, role, password } = parsed.data;
    const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
    const { salt, hash } = hashPassword(password);
    const now = new Date().toISOString();
    try {
      db.prepare(
        `INSERT INTO users (id, email, full_name, role, password_hash, password_salt, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).run(id, email.toLowerCase(), full_name, role, hash, salt, now, now);
    } catch {
      res.status(409).json({ error: 'Email already exists' });
      return;
    }
    writeAuditLog(db, {
      actor: req.user,
      action: 'user.create',
      entityType: 'user',
      entityId: id,
      summary: `Created user ${email.toLowerCase()} with role ${role}.`,
    });
    res.status(201).json({
      user: { id, email: email.toLowerCase(), full_name, role, is_active: true, created_at: now },
    });
  });

  router.patch('/admin/users/:id', requireAuth, requirePermission('users:manage'), (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const role = req.body?.role as UserRole | undefined;
    const isActive = req.body?.is_active;
    if (id === req.user?.id && isActive === false) {
      res.status(400).json({ error: 'You cannot deactivate your own administrator account.' });
      return;
    }
    const sets: string[] = [];
    const params: (string | number)[] = [];
    const changed: string[] = [];
    if (role && Object.keys(ROLE_PERMISSIONS).includes(role)) {
      sets.push('role = ?');
      params.push(role);
      changed.push('role');
    }
    if (typeof isActive === 'boolean') {
      sets.push('is_active = ?');
      params.push(isActive ? 1 : 0);
      changed.push('is_active');
    }
    if (!sets.length) {
      res.status(400).json({ error: 'No valid updates provided' });
      return;
    }
    sets.push('updated_at = ?');
    params.push(new Date().toISOString(), id);
    db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...params);
    writeAuditLog(db, {
      actor: req.user,
      action: 'user.permissions_update',
      entityType: 'user',
      entityId: id,
      changedFields: changed,
      summary: `Updated account ${id} (${changed.join(', ')}).`,
    });
    res.json({ ok: true });
  });

  // ------------------------------------------------------------------
  // AUDIT LOGS (Strictly Read-Only)
  // ------------------------------------------------------------------
  router.get('/admin/audit', requireAuth, requirePermission('audit:read'), (req, res) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 80)));
    const items = db
      .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?')
      .all(limit)
      .map((r) => ({
        ...(r as Record<string, unknown>),
        changed_fields: safeJsonParse<string[]>((r as Record<string, unknown>).changed_fields, []),
      }));
    res.json({ items });
  });

  // ------------------------------------------------------------------
  // DATABASE BACKUPS
  // ------------------------------------------------------------------
  router.get('/admin/backups', requireAuth, requirePermission('backup:manage'), (_req, res) => {
    if (!fs.existsSync(BACKUPS_DIR)) {
      res.json({ items: [] });
      return;
    }
    const items = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.endsWith('.sqlite'))
      .map((f) => {
        const st = fs.statSync(path.join(BACKUPS_DIR, f));
        return { filename: f, size: st.size, createdAt: st.mtime.toISOString() };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    res.json({ items });
  });

  router.post('/admin/backups', requireAuth, requirePermission('backup:manage'), (req: AuthedRequest, res) => {
    try {
      const backup = createDatabaseBackup();
      writeAuditLog(db, {
        actor: req.user,
        action: 'database.backup',
        entityType: 'backup',
        entityId: backup.filename,
        summary: `Created SQLite backup "${backup.filename}" (${Math.round(backup.size / 1024)} KB).`,
      });
      res.status(201).json({ backup: { filename: backup.filename, size: backup.size } });
    } catch (err) {
      console.error('Backup error:', err);
      res.status(500).json({ error: 'Database backup failed' });
    }
  });

  router.get('/admin/backups/:filename/download', requireAuth, requirePermission('backup:manage'), (req, res) => {
    const filename = path.basename(String(req.params.filename || ''));
    const resolved = path.resolve(BACKUPS_DIR, filename);
    if (!resolved.startsWith(BACKUPS_DIR + path.sep) || !filename.endsWith('.sqlite') || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Backup not found' });
      return;
    }
    res.download(resolved, filename);
  });

  registerPhase2Routes(router, db, requireAuth);
  registerPhase3Routes(router, db, requireAuth);

  // Error handler for Multer upload limits
  router.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Bad request' });
    }
  });

  return router;
}
