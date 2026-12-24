import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import AdmZip from 'adm-zip';
import type { DatabaseSync } from 'node:sqlite';
import { getDb } from '../server/db.ts';
import { seedInitialKnowledgeBase } from '../server/seed.ts';
import { createApiRouter } from '../server/api.ts';

let tmpDir = '';
let db: DatabaseSync;
let server: http.Server;
let baseUrl = '';
let adminToken = '';
let researcherToken = '';
let createdDiseaseId = '';

async function req(
  method: string,
  urlPath: string,
  opts: { token?: string; body?: unknown; form?: FormData } = {}
) {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  const res = await fetch(`${baseUrl}${urlPath}`, { method, headers, body });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, data: json as Record<string, any> };
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'avitsenna-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  db = getDb(dbPath);
  seedInitialKnowledgeBase(db);

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', createApiRouter(db));

  server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(() => {
  server?.close();
  db?.close();
  if (tmpDir && fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

describe('AVITSENNA II API & Database Tests', () => {
  it('seeds 19 disease categories and baseline published diseases', async () => {
    const health = await req('GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.ok(health.data.diseases >= 5);

    const cats = await req('GET', '/api/categories');
    assert.equal(cats.status, 200);
    assert.equal(cats.data.categories.length, 19);
  });

  it('allows one-time first-admin bootstrap and locks subsequent attempts', async () => {
    const st1 = await req('GET', '/api/auth/bootstrap-status');
    assert.equal(st1.data.needsSetup, true);

    const boot = await req('POST', '/api/auth/bootstrap', {
      body: {
        email: 'admin@avitsenna.test',
        full_name: 'Primary Test Admin',
        password: 'StrongPassword!123',
      },
    });
    assert.equal(boot.status, 201);
    assert.equal(boot.data.user.role, 'super_admin');
    adminToken = boot.data.token;

    const st2 = await req('GET', '/api/auth/bootstrap-status');
    assert.equal(st2.data.needsSetup, false);

    const second = await req('POST', '/api/auth/bootstrap', {
      body: {
        email: 'attacker@avitsenna.test',
        full_name: 'Attacker',
        password: 'StrongPassword!123',
      },
    });
    assert.equal(second.status, 409);
  });

  it('enforces authentication and RBAC permissions', async () => {
    const unauth = await req('GET', '/api/admin/dashboard');
    assert.equal(unauth.status, 401);

    const makeRes = await req('POST', '/api/admin/users', {
      token: adminToken,
      body: {
        email: 'researcher@avitsenna.test',
        full_name: 'Read Only Researcher',
        role: 'researcher',
        password: 'ResearchPassword!123',
      },
    });
    assert.equal(makeRes.status, 201);

    const loginRes = await req('POST', '/api/auth/login', {
      body: { email: 'researcher@avitsenna.test', password: 'ResearchPassword!123' },
    });
    assert.equal(loginRes.status, 200);
    researcherToken = loginRes.data.token;

    const allowedRead = await req('GET', '/api/admin/dashboard', { token: researcherToken });
    assert.equal(allowedRead.status, 200);

    const forbiddenWrite = await req('POST', '/api/admin/diseases', {
      token: researcherToken,
      body: { official_name: 'Unauthorized Entry', category_id: 'other' },
    });
    assert.equal(forbiddenWrite.status, 403);
  });

  it('supports disease CRUD, keeps drafts hidden publicly, and protects append-only audit logs', async () => {
    const create = await req('POST', '/api/admin/diseases', {
      token: adminToken,
      body: {
        official_name: 'Test Hypothyroidism',
        official_name_uz: 'Test Gipotireoz',
        icd10_code: 'E03.9',
        mondo_id: 'MONDO:0005420',
        category_id: 'endocrine',
        definition: 'Reduced thyroid hormone production.',
        symptoms: ['Fatigue', 'Cold intolerance'],
        laboratory_biomarkers: ['TSH', 'Free T4'],
        publication_status: 'draft',
      },
    });
    assert.equal(create.status, 201);
    createdDiseaseId = create.data.disease.id;

    // Must not appear in public search while draft
    const pubSearchDraft = await req('GET', '/api/diseases?q=Hypothyroidism');
    assert.equal(pubSearchDraft.status, 200);
    assert.equal(pubSearchDraft.data.items.length, 0);

    // Update field
    const upd = await req('PUT', `/api/admin/diseases/${createdDiseaseId}`, {
      token: adminToken,
      body: {
        etiology: 'Autoimmune thyroiditis or iodine deficiency.',
        alternative_names: ['Underactive thyroid'],
      },
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.data.disease.etiology, 'Autoimmune thyroiditis or iodine deficiency.');

    // Verify audit_logs immutability triggers
    assert.throws(() => {
      db.prepare("UPDATE audit_logs SET summary = 'tampered' WHERE entity_id = ?").run(createdDiseaseId);
    });
    assert.throws(() => {
      db.prepare('DELETE FROM audit_logs WHERE entity_id = ?').run(createdDiseaseId);
    });
  });

  it('handles review workflow transitions, public FTS5 search, soft delete, and restore', async () => {
    const submit = await req('POST', `/api/admin/diseases/${createdDiseaseId}/review`, {
      token: adminToken,
      body: { action: 'submit', comment: 'Ready for review' },
    });
    assert.equal(submit.status, 200);
    assert.equal(submit.data.disease.publication_status, 'submitted');

    const approve = await req('POST', `/api/admin/diseases/${createdDiseaseId}/review`, {
      token: adminToken,
      body: { action: 'approve', comment: 'Verified against endocrine guidelines' },
    });
    assert.equal(approve.status, 200);
    assert.equal(approve.data.disease.verification_status, 'verified');

    const publish = await req('POST', `/api/admin/diseases/${createdDiseaseId}/review`, {
      token: adminToken,
      body: { action: 'publish' },
    });
    assert.equal(publish.status, 200);
    assert.equal(publish.data.disease.publication_status, 'published');

    // Now visible via public FTS5 search
    const pubFound = await req('GET', '/api/diseases?q=Hypothyroidism');
    assert.equal(pubFound.data.items.length, 1);

    // Soft delete hides from public
    const del = await req('DELETE', `/api/admin/diseases/${createdDiseaseId}`, { token: adminToken });
    assert.equal(del.status, 200);
    const pubAfterDel = await req('GET', '/api/diseases?q=Hypothyroidism');
    assert.equal(pubAfterDel.data.items.length, 0);

    // Restore brings back as draft
    const res = await req('POST', `/api/admin/diseases/${createdDiseaseId}/restore`, { token: adminToken });
    assert.equal(res.status, 200);
    const detail = await req('GET', `/api/admin/diseases/${createdDiseaseId}`, { token: adminToken });
    assert.equal(detail.data.disease.is_deleted, false);
    assert.equal(detail.data.disease.publication_status, 'draft');
  });

  it('supports biological entity/relationship CRUD and live graph traversal', async () => {
    const ent = await req('POST', '/api/admin/biology', {
      token: adminToken,
      body: {
        entity_type: 'gene',
        name: 'TEST_THYRO_GENE',
        external_id: 'HGNC:99999',
        description: 'Unit test thyroid gene',
      },
    });
    assert.equal(ent.status, 201);

    const rel = await req('POST', '/api/admin/relationships', {
      token: adminToken,
      body: {
        source_kind: 'disease',
        source_id: createdDiseaseId,
        target_kind: 'entity',
        target_id: ent.data.entity.id,
        relationship_type: 'associated_with',
        effect_mode: 'indirect',
        evidence_class: 'contradictory',
        evidence_note: 'Mixed cohort findings',
      },
    });
    assert.equal(rel.status, 201);

    const graphAll = await req('GET', `/api/biology/graph?seed=${createdDiseaseId}&depth=3&contradictory=true`);
    assert.equal(graphAll.status, 200);
    assert.ok(graphAll.data.nodes.some((n: { id: string }) => n.id === ent.data.entity.id));

    const graphNoContra = await req('GET', `/api/biology/graph?seed=${createdDiseaseId}&depth=3&contradictory=false`);
    assert.equal(graphNoContra.data.nodes.some((n: { id: string }) => n.id === ent.data.entity.id), false);
  });

  it('stages JSON/CSV/XML/ZIP imports, detects duplicates, approves as drafts, and rolls back', async () => {
    // JSON import containing 1 duplicate (Type 2 Diabetes) and 1 new disease
    const jsonPayload = JSON.stringify([
      { official_name: 'Type 2 Diabetes Mellitus', icd10_code: 'E11', category_id: 'endocrine' },
      { official_name: 'Imported Iron Deficiency Anemia', icd10_code: 'D50.9', category_id: 'hematological', definition: 'Low iron stores.' },
    ]);
    const formJson = new FormData();
    formJson.append('file', new Blob([jsonPayload], { type: 'application/json' }), 'batch.json');
    const staged = await req('POST', '/api/admin/imports/upload', { token: adminToken, form: formJson });
    assert.equal(staged.status, 201);
    assert.equal(staged.data.job.total_records, 2);
    assert.equal(staged.data.job.duplicate_records, 1);

    const jobId = staged.data.job.id;
    const approved = await req('POST', `/api/admin/imports/${jobId}/approve`, {
      token: adminToken,
      body: { skipDuplicates: true },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.job.imported_count, 1);

    // Must be draft (not public)
    const pub = await req('GET', '/api/diseases?q=Imported%20Iron%20Deficiency');
    assert.equal(pub.data.items.length, 0);

    // Rollback soft-deletes imported record
    const rb = await req('POST', `/api/admin/imports/${jobId}/rollback`, { token: adminToken });
    assert.equal(rb.status, 200);
    assert.equal(rb.data.job.status, 'rolled_back');

    // CSV import check
    const csv = 'official_name,icd10_code,category_id\nImported Migraine,G43,neurological\n';
    const formCsv = new FormData();
    formCsv.append('file', new Blob([csv], { type: 'text/csv' }), 'migraine.csv');
    const stagedCsv = await req('POST', '/api/admin/imports/upload', { token: adminToken, form: formCsv });
    assert.equal(stagedCsv.status, 201);
    assert.equal(stagedCsv.data.job.total_records, 1);

    // XML import check
    const xml = '<diseases><disease><official_name>Imported Psoriasis</official_name><icd10_code>L40</icd10_code><category_id>dermatological</category_id></disease></diseases>';
    const formXml = new FormData();
    formXml.append('file', new Blob([xml], { type: 'application/xml' }), 'psoriasis.xml');
    const stagedXml = await req('POST', '/api/admin/imports/upload', { token: adminToken, form: formXml });
    assert.equal(stagedXml.status, 201);
    assert.equal(stagedXml.data.job.total_records, 1);

    // ZIP import check
    const zip = new AdmZip();
    zip.addFile('inner.json', Buffer.from(JSON.stringify([{ official_name: 'Imported Gout', icd10_code: 'M10', category_id: 'musculoskeletal' }])));
    const zipBuf = zip.toBuffer();
    const formZip = new FormData();
    formZip.append('file', new Blob([new Uint8Array(zipBuf)], { type: 'application/zip' }), 'bundle.zip');
    const stagedZip = await req('POST', '/api/admin/imports/upload', { token: adminToken, form: formZip });
    assert.equal(stagedZip.status, 201);
    assert.equal(stagedZip.data.job.total_records, 1);
  });

  it('neutralizes spreadsheet formula injection in CSV exports', async () => {
    await req('POST', '/api/admin/diseases', {
      token: adminToken,
      body: { official_name: '=CMD|calc', category_id: 'other' },
    });
    const exp = await req('GET', '/api/admin/diseases/export?format=csv', { token: adminToken });
    assert.equal(exp.status, 200);
    assert.ok(String(exp.data).includes("\"'=CMD|calc\""));
  });
});
