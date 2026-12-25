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

  it('parses OBO ontology files via import staging engine', async () => {
    const obo = [
      'format-version: 1.2',
      '',
      '[Term]',
      'id: MONDO:0005090',
      'name: schizophrenia',
      'def: "A psychotic disorder characterized by disturbances in thought." [OMIM:181500]',
      'xref: ICD10CM:F20',
      'synonym: "dementia praecox" EXACT []',
      '',
      '[Term]',
      'id: MONDO:0000001',
      'name: obsolete entry',
      'is_obsolete: true',
    ].join('\n');
    const form = new FormData();
    form.append('file', new Blob([obo], { type: 'text/plain' }), 'mondo-sample.obo');
    const res = await req('POST', '/api/admin/imports/upload', { token: adminToken, form });
    assert.equal(res.status, 201);
    assert.equal(res.data.job.file_format, 'obo');
    assert.equal(res.data.job.total_records, 1);
    assert.equal(res.data.job.preview_records[0].mondo_id, 'MONDO:0005090');
    assert.equal(res.data.job.preview_records[0].icd10_code, 'F20');
  });

  it('merges duplicate diseases atomically and archives the secondary record', async () => {
    const p = await req('POST', '/api/admin/diseases', {
      token: adminToken,
      body: { official_name: 'Primary Anemia', category_id: 'hematological', symptoms: ['Fatigue'] },
    });
    const s = await req('POST', '/api/admin/diseases', {
      token: adminToken,
      body: { official_name: 'Secondary Anemia Copy', category_id: 'hematological', etiology: 'Low ferritin', symptoms: ['Pallor', 'Fatigue'] },
    });
    const merge = await req('POST', '/api/admin/diseases/merge', {
      token: adminToken,
      body: { primary_id: p.data.disease.id, secondary_id: s.data.disease.id },
    });
    assert.equal(merge.status, 200);
    assert.equal(merge.data.ok, true);
    const merged = await req('GET', `/api/admin/diseases/${p.data.disease.id}`, { token: adminToken });
    assert.equal(merged.data.disease.etiology, 'Low ferritin');
    assert.deepEqual(merged.data.disease.symptoms.sort(), ['Fatigue', 'Pallor']);
    const archived = await req('GET', `/api/admin/diseases/${s.data.disease.id}`, { token: adminToken });
    assert.equal(archived.data.disease.is_deleted, true);
  });

  it('validates 2D anatomy image uploads (accepts real PNG, rejects SVG/spoofed files, enforces provenance)', async () => {
    const initial = await req('GET', '/api/anatomy/assets');
    assert.equal(initial.status, 200);
    assert.ok(initial.data.items.length >= 5);

    // Reject SVG upload
    const svgForm = new FormData();
    svgForm.append('title', 'Evil SVG');
    svgForm.append('source_name', 'Test');
    svgForm.append('author_org', 'Test');
    svgForm.append('license', 'CC0');
    svgForm.append('image', new Blob(['<svg onload=alert(1)></svg>'], { type: 'image/svg+xml' }), 'bad.svg');
    const badSvg = await req('POST', '/api/admin/anatomy/assets', { token: adminToken, form: svgForm });
    assert.equal(badSvg.status, 400);

    // Reject spoofed PNG magic bytes
    const fakeForm = new FormData();
    fakeForm.append('title', 'Fake PNG');
    fakeForm.append('source_name', 'Test');
    fakeForm.append('author_org', 'Test');
    fakeForm.append('license', 'CC0');
    fakeForm.append('image', new Blob(['not actually a png at all'], { type: 'image/png' }), 'fake.png');
    const badMagic = await req('POST', '/api/admin/anatomy/assets', { token: adminToken, form: fakeForm });
    assert.equal(badMagic.status, 400);

    // Accept valid PNG signature
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    ]);
    const okForm = new FormData();
    okForm.append('title', 'Valid Pancreas Diagram');
    okForm.append('source_name', 'Wikimedia Test');
    okForm.append('author_org', 'Open Anatomy');
    okForm.append('license', 'CC BY 4.0');
    okForm.append('asset_kind', 'organ');
    okForm.append('change_role', 'primary');
    okForm.append('image', new Blob([pngBytes], { type: 'image/png' }), 'ok.png');
    const uploaded = await req('POST', '/api/admin/anatomy/assets', { token: adminToken, form: okForm });
    assert.equal(uploaded.status, 201);
    assert.ok(String(uploaded.data.item.image_url).startsWith('/api/anatomy/media/'));

    // Cleanup uploaded test asset
    const del = await req('DELETE', `/api/admin/anatomy/assets/${uploaded.data.item.id}`, { token: adminToken });
    assert.equal(del.status, 200);

    // Path traversal guard
    const trav = await req('GET', '/api/anatomy/media/..%2F..%2Fserver%2Fconfig.ts');
    assert.ok(trav.status === 400 || trav.status === 404);
  });

  it('tracks clinical datasets with honest zero counts and separates synthetic vs real imports', async () => {
    const sum0 = await req('GET', '/api/clinical/summary');
    assert.equal(sum0.status, 200);
    assert.equal(sum0.data.totals.real_deidentified, 0);
    assert.equal(sum0.data.totals.synthetic, 0);

    const synDs = await req('POST', '/api/admin/clinical/datasets', {
      token: adminToken,
      body: {
        name: 'Unit Test Synthetic Cohort',
        data_origin_type: 'synthetic',
        source_name: 'Synthea Test',
        license: 'Apache-2.0',
        deidentification_status: 'synthetic_generated',
      },
    });
    assert.equal(synDs.status, 201);

    const csv = [
      'anonymized_patient_code,birth_year,biological_sex,icd10_code,observation_label,numeric_value,unit',
      'SYN-001,1980,F,E11,HbA1c,7.4,%',
      'SYN-002,1975,M,I10,Systolic BP,142,mmHg',
    ].join('\n');
    const form = new FormData();
    form.append('file', new Blob([csv], { type: 'text/csv' }), 'patients.csv');
    const imp = await req('POST', `/api/admin/clinical/datasets/${synDs.data.item.id}/import-patients`, {
      token: adminToken,
      form,
    });
    assert.equal(imp.status, 200);
    assert.equal(imp.data.data_origin_type, 'synthetic');
    assert.equal(imp.data.imported_or_updated_patients, 2);
    assert.equal(imp.data.imported_observations, 2);

    const sum1 = await req('GET', '/api/clinical/summary');
    assert.equal(sum1.data.totals.synthetic, 2);
    assert.equal(sum1.data.totals.real_deidentified, 0);
  });

  it('isolates Personal Human Twin profiles per authenticated owner', async () => {
    const unauth = await req('GET', '/api/twin/profiles');
    assert.equal(unauth.status, 401);

    const twin = await req('POST', '/api/twin/profiles', {
      token: adminToken,
      body: { display_label: 'Admin Private Twin', birth_year: 1990 },
    });
    assert.equal(twin.status, 201);

    const rec = await req('POST', `/api/twin/profiles/${twin.data.item.id}/records`, {
      token: adminToken,
      body: { record_type: 'biomarker', label: 'Glucose', numeric_value: 5.1, unit: 'mmol/L' },
    });
    assert.equal(rec.status, 201);

    // Different user must not see or access admin's twin
    const otherList = await req('GET', '/api/twin/profiles', { token: researcherToken });
    assert.equal(otherList.status, 200);
    assert.equal(otherList.data.items.length, 0);

    const otherRead = await req('GET', `/api/twin/profiles/${twin.data.item.id}/records`, { token: researcherToken });
    assert.equal(otherRead.status, 404);
  });

  it('runs deterministic local Virtual Patient Research and manages Support transparency ledger', async () => {
    const sim = await req('GET', '/api/simulations/models');
    assert.equal(sim.status, 200);
    assert.ok(sim.data.items.length >= 2);

    const res = await req('POST', '/api/research/analyze', {
      body: { disease_id: 'diabetes' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.usesPaidApi, false);
    assert.ok(Array.isArray(res.data.buckets.established_evidence));
    assert.ok(Array.isArray(res.data.buckets.supporting_evidence));
    assert.ok(Array.isArray(res.data.buckets.conflicting_evidence));
    assert.ok(Array.isArray(res.data.buckets.hypothesis));
    assert.ok(Array.isArray(res.data.buckets.insufficient_evidence));
    assert.ok(Array.isArray(res.data.model_simulations));
    assert.ok(res.data.buckets.established_evidence.length >= 1);
    assert.ok(String(res.data.correlationDisclaimerUz).includes('Correlation ≠ Causation'));

    // Reject javascript: URL in support settings
    const badUrl = await req('PUT', '/api/admin/support/settings', {
      token: adminToken,
      body: { donation_url: 'javascript:alert(1)', donation_verified: true },
    });
    assert.equal(badUrl.status, 400);

    const okSet = await req('PUT', '/api/admin/support/settings', {
      token: adminToken,
      body: {
        donation_url: 'https://tirikchilik.uz/avitsenna',
        donation_verified: true,
        donation_note_uz: 'Ochiq loyihani qo‘llab-quvvatlang.',
      },
    });
    assert.equal(okSet.status, 200);

    const led = await req('POST', '/api/admin/support/ledger', {
      token: adminToken,
      body: {
        entry_type: 'income',
        amount: 150000,
        currency: 'UZS',
        category: 'Tirikchilik.uz',
        description_uz: 'Server xarajati uchun ixtiyoriy yordam',
      },
    });
    assert.equal(led.status, 201);

    const pubSup = await req('GET', '/api/support/info');
    assert.equal(pubSup.status, 200);
    assert.equal(pubSup.data.donation.verified, true);
    assert.equal(pubSup.data.totalsByCurrency.UZS.income, 150000);
  });

  it('imports MONDO OBOGraphs JSON, tracks obsolete/replaced_by/edges, blocks duplicate SHA-256, and never auto-publishes diseases', async () => {
    const mondoJson = JSON.stringify({
      graphs: [
        {
          id: 'http://purl.obolibrary.org/obo/mondo/mondo-base.json',
          meta: {
            version: 'http://purl.obolibrary.org/obo/mondo/releases/2026-12-01/mondo-base.json',
          },
          nodes: [
            {
              id: 'http://purl.obolibrary.org/obo/MONDO_0005148',
              lbl: 'type 2 diabetes mellitus',
              type: 'CLASS',
              meta: {
                definition: { val: 'A metabolic disorder characterized by insulin resistance.' },
                synonyms: [{ val: 'T2DM' }, { val: 'adult-onset diabetes' }],
                xrefs: [{ val: 'ICD10CM:E11' }],
              },
            },
            {
              id: 'http://purl.obolibrary.org/obo/MONDO_0005015',
              lbl: 'diabetes mellitus',
              type: 'CLASS',
            },
            {
              id: 'http://purl.obolibrary.org/obo/MONDO_0000099',
              lbl: 'obsolete diabetes term',
              type: 'CLASS',
              meta: {
                deprecated: true,
                basicPropertyValues: [
                  { pred: 'http://purl.obolibrary.org/obo/IAO_0100001', val: 'http://purl.obolibrary.org/obo/MONDO_0005148' },
                ],
              },
            },
          ],
          edges: [
            {
              sub: 'http://purl.obolibrary.org/obo/MONDO_0005148',
              pred: 'is_a',
              obj: 'http://purl.obolibrary.org/obo/MONDO_0005015',
            },
          ],
        },
      ],
    });

    const form = new FormData();
    form.append('file', new Blob([mondoJson], { type: 'application/json' }), 'mondo-base.json');
    form.append('ontology_source', 'MONDO');
    const first = await req('POST', '/api/admin/ontologies/mondo/import', { token: adminToken, form });
    assert.equal(first.status, 201);
    assert.equal(first.data.version.terms_count, 3);
    assert.equal(first.data.version.obsolete_count, 1);
    assert.equal(first.data.version.edges_count, 1);

    // Duplicate SHA-256 import must be blocked with 409
    const formDup = new FormData();
    formDup.append('file', new Blob([mondoJson], { type: 'application/json' }), 'mondo-base.json');
    const dup = await req('POST', '/api/admin/ontologies/mondo/import', { token: adminToken, form: formDup });
    assert.equal(dup.status, 409);
    assert.equal(dup.data.skippedDuplicate, true);

    // Browse terms + obsolete replaced_by + hierarchy edge
    const terms = await req('GET', '/api/ontologies/terms?q=MONDO:0000099');
    assert.equal(terms.status, 200);
    assert.equal(terms.data.items[0].is_obsolete, true);
    assert.equal(terms.data.items[0].replaced_by_id, 'MONDO:0005148');

    const parentTerms = await req('GET', '/api/ontologies/terms?q=MONDO:0005148');
    assert.equal(parentTerms.data.items[0].parents.length, 1);
    assert.equal(parentTerms.data.items[0].parents[0].object_id, 'MONDO:0005015');

    // Import logs endpoint returns entry for this ontology version
    const logs = await req('GET', `/api/admin/imports/${first.data.version.id}/logs`, { token: adminToken });
    assert.equal(logs.status, 200);
    assert.ok(logs.data.items.length >= 1);

    // Never auto-inserts unreviewed MONDO terms as published diseases
    const diseases = await req('GET', '/api/diseases?q=obsolete%20diabetes%20term');
    assert.equal(diseases.data.items.length, 0);
  });

  it('imports mondo_nodes.tsv, mondo_edges.tsv, and .tsv disease staging files', async () => {
    const nodesTsv = [
      'id\tname\tcategory\tsynonym\txref',
      'MONDO:0004979\tasthma\tbiolink:Disease\tbronchial asthma\tICD10CM:J45',
      'MONDO:0000010\tairway disorder\tbiolink:Disease\t\t',
    ].join('\n');
    const fn = new FormData();
    fn.append('file', new Blob([nodesTsv], { type: 'text/tab-separated-values' }), 'mondo_nodes.tsv');
    const rNodes = await req('POST', '/api/admin/ontologies/mondo/import', { token: adminToken, form: fn });
    assert.equal(rNodes.status, 201);
    assert.equal(rNodes.data.version.terms_count, 2);

    const edgesTsv = [
      'subject\tpredicate\tobject',
      'MONDO:0004979\tbiolink:subclass_of\tMONDO:0000010',
    ].join('\n');
    const fe = new FormData();
    fe.append('file', new Blob([edgesTsv], { type: 'text/tab-separated-values' }), 'mondo_edges.tsv');
    const rEdges = await req('POST', '/api/admin/ontologies/mondo/import', { token: adminToken, form: fe });
    assert.equal(rEdges.status, 201);
    assert.equal(rEdges.data.version.edges_count, 1);

    // TSV disease staging import
    const disTsv = 'official_name\ticd10_code\tcategory_id\nImported Celiac Disease\tK90.0\tgastrointestinal\n';
    const fd = new FormData();
    fd.append('file', new Blob([disTsv], { type: 'text/tab-separated-values' }), 'celiac.tsv');
    const staged = await req('POST', '/api/admin/imports/upload', { token: adminToken, form: fd });
    assert.equal(staged.status, 201);
    assert.equal(staged.data.job.file_format, 'tsv');
    assert.equal(staged.data.job.total_records, 1);
  });

  it('streams Synthea-compatible CSV and JSONL clinical datasets with chunked transactions', async () => {
    const ds = await req('POST', '/api/admin/clinical/datasets', {
      token: adminToken,
      body: {
        name: 'Stream Synthea Cohort',
        data_origin_type: 'synthetic',
        source_name: 'Synthea Local CSV',
        license: 'Apache-2.0',
        deidentification_status: 'synthetic_generated',
      },
    });
    assert.equal(ds.status, 201);

    const syntheaCsv = [
      'Id,BIRTHDATE,GENDER,STATE,CODE,DESCRIPTION,VALUE,UNITS',
      'syn-100,1982-04-12,F,Tashkent,4548-4,HbA1c,6.8,%',
      'syn-101,1970-11-03,M,Samarkand,8480-6,Systolic BP,138,mmHg',
    ].join('\n');
    const fCsv = new FormData();
    fCsv.append('file', new Blob([syntheaCsv], { type: 'text/csv' }), 'synthea.csv');
    const impCsv = await req('POST', `/api/admin/clinical/datasets/${ds.data.item.id}/stream-import`, {
      token: adminToken,
      form: fCsv,
    });
    assert.equal(impCsv.status, 200);
    assert.equal(impCsv.data.imported_or_updated_patients, 2);
    assert.equal(impCsv.data.imported_observations, 2);

    const jsonl = [
      JSON.stringify({ patient_id: 'syn-102', birth_year: 1991, sex: 'F', biomarker: 'Fasting Glucose', value: 5.2, unit: 'mmol/L' }),
    ].join('\n');
    const fJsonl = new FormData();
    fJsonl.append('file', new Blob([jsonl], { type: 'application/x-ndjson' }), 'batch.jsonl');
    const impJsonl = await req('POST', `/api/admin/clinical/datasets/${ds.data.item.id}/stream-import`, {
      token: adminToken,
      form: fJsonl,
    });
    assert.equal(impJsonl.status, 200);
    assert.equal(impJsonl.data.imported_or_updated_patients, 1);
  });

  it('exposes all 11 open scientific adapters, Migration v3 columns, sameOriginGuard (403), and rate limiting (429)', async () => {
    const reg = await req('GET', '/api/adapters/registry');
    assert.equal(reg.status, 200);
    assert.equal(reg.data.items.length, 11);

    // Check Migration v3 columns exist on biological_entities and import_jobs
    const bioCols = (db.prepare('PRAGMA table_info(biological_entities)').all() as Array<{ name: string }>).map((c) => c.name);
    assert.ok(bioCols.includes('synonyms_json'));
    assert.ok(bioCols.includes('biological_function'));
    assert.ok(bioCols.includes('evidence_level'));
    assert.ok(bioCols.includes('version'));
    const jobCols = (db.prepare('PRAGMA table_info(import_jobs)').all() as Array<{ name: string }>).map((c) => c.name);
    assert.ok(jobCols.includes('file_sha256'));
    assert.ok(jobCols.includes('source_version'));

    // Cross-origin state-changing request rejected by sameOriginGuard
    const crossOrigin = await fetch(`${baseUrl}/api/research/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ query: 'diabetes' }),
    });
    assert.equal(crossOrigin.status, 403);

    // Rate limiter returns 429 after threshold
    const { createRateLimiter } = await import('../server/security.ts');
    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
    const appLim = express();
    appLim.get('/limited', limiter, (_req, res) => res.json({ ok: true }));
    const limSrv = appLim.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => limSrv.once('listening', resolve));
    const limPort = (limSrv.address() as { port: number }).port;
    try {
      const r1 = await fetch(`http://127.0.0.1:${limPort}/limited`);
      const r2 = await fetch(`http://127.0.0.1:${limPort}/limited`);
      const r3 = await fetch(`http://127.0.0.1:${limPort}/limited`);
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
    } finally {
      limSrv.close();
    }
  });

  it('prevents X-Forwarded-For spoofing from bypassing rate limits when trust proxy is false', async () => {
    const { createRateLimiter } = await import('../server/security.ts');
    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2 });
    const appLim = express();
    appLim.set('trust proxy', false);
    appLim.get('/limited-spoof', limiter, (_req, res) => res.json({ ok: true }));
    const limSrv = appLim.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => limSrv.once('listening', resolve));
    const limPort = (limSrv.address() as { port: number }).port;
    try {
      const r1 = await fetch(`http://127.0.0.1:${limPort}/limited-spoof`, {
        headers: { 'X-Forwarded-For': '198.51.100.1' },
      });
      const r2 = await fetch(`http://127.0.0.1:${limPort}/limited-spoof`, {
        headers: { 'X-Forwarded-For': '198.51.100.2' },
      });
      const r3 = await fetch(`http://127.0.0.1:${limPort}/limited-spoof`, {
        headers: { 'X-Forwarded-For': '198.51.100.3' },
      });
      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
    } finally {
      limSrv.close();
    }
  });

  it('locks bootstrap in production without passcode/override and enforces setup_passcode when configured', async () => {
    const { execFile } = await import('node:child_process');
    const { promisify } = await import('node:util');
    const execFileAsync = promisify(execFile);

    const script = `
      import fs from 'node:fs';
      import os from 'node:os';
      import path from 'node:path';
      import express from 'express';
      import { getDb } from './server/db.ts';
      import { createApiRouter } from './server/api.ts';

      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'avitsenna-boot-'));
      const db = getDb(path.join(dir, 'boot.db'));
      const app = express();
      app.use(express.json());
      app.use('/api', createApiRouter(db));
      const srv = app.listen(0, '127.0.0.1');
      await new Promise((r) => srv.once('listening', r));
      const url = 'http://127.0.0.1:' + srv.address().port;
      const st = await (await fetch(url + '/api/auth/bootstrap-status')).json();
      const attemptNoPass = await fetch(url + '/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.test', full_name: 'Admin User', password: 'StrongPassword!123' }),
      });
      let attemptOk = null;
      if (process.env.TEST_SEND_PASS) {
        const res = await fetch(url + '/api/auth/bootstrap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'a@b.test',
            full_name: 'Admin User',
            password: 'StrongPassword!123',
            setup_passcode: process.env.TEST_SEND_PASS,
          }),
        });
        attemptOk = res.status;
      }
      console.log(JSON.stringify({ st, noPassStatus: attemptNoPass.status, okStatus: attemptOk }));
      srv.close();
      db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    `;

    // Case 1: NODE_ENV=production with no passcode & no override -> locked (403)
    const prodRes = await execFileAsync(process.execPath, ['--input-type=module', '-e', script], {
      env: { ...process.env, NODE_ENV: 'production', AVITSENNA_ADMIN_PASSCODE: '', AVITSENNA_ALLOW_BOOTSTRAP: '' },
    });
    const prodData = JSON.parse(prodRes.stdout.trim());
    assert.equal(prodData.st.productionBootstrapLocked, true);
    assert.equal(prodData.noPassStatus, 403);

    // Case 2: AVITSENNA_ADMIN_PASSCODE set -> 403 without matching passcode, 201 with matching passcode
    const passRes = await execFileAsync(process.execPath, ['--input-type=module', '-e', script], {
      env: {
        ...process.env,
        NODE_ENV: 'production',
        AVITSENNA_ADMIN_PASSCODE: 'AuditPass!2026',
        TEST_SEND_PASS: 'AuditPass!2026',
      },
    });
    const passData = JSON.parse(passRes.stdout.trim());
    assert.equal(passData.st.requiresPasscode, true);
    assert.equal(passData.st.productionBootstrapLocked, false);
    assert.equal(passData.noPassStatus, 403);
    assert.equal(passData.okStatus, 201);
  });

  it('parses valid OOXML .xlsx uploads safely without exceljs', async () => {
    const xlsx = new AdmZip();
    xlsx.addFile(
      'xl/sharedStrings.xml',
      Buffer.from(
        '<?xml version="1.0" encoding="UTF-8"?>' +
          '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<si><t>official_name</t></si>' +
          '<si><t>icd10_code</t></si>' +
          '<si><t>category_id</t></si>' +
          '<si><t>Imported XLSX Sarcoidosis</t></si>' +
          '<si><t>D86.9</t></si>' +
          '<si><t>immunological</t></si>' +
          '</sst>'
      )
    );
    xlsx.addFile(
      'xl/workbook.xml',
      Buffer.from(
        '<?xml version="1.0" encoding="UTF-8"?>' +
          '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<sheets><sheet name="Diseases" sheetId="1" r:id="rId1"/></sheets>' +
          '</workbook>'
      )
    );
    xlsx.addFile(
      'xl/worksheets/sheet1.xml',
      Buffer.from(
        '<?xml version="1.0" encoding="UTF-8"?>' +
          '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
          '<sheetData>' +
          '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>' +
          '<row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2" t="s"><v>5</v></c></row>' +
          '</sheetData>' +
          '</worksheet>'
      )
    );
    const buf = xlsx.toBuffer();
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(buf)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'diseases.xlsx'
    );
    const res = await req('POST', '/api/admin/imports/upload', { token: adminToken, form });
    assert.equal(res.status, 201);
    assert.equal(res.data.job.file_format, 'xlsx');
    assert.equal(res.data.job.total_records, 1);
    assert.equal(res.data.job.preview_records[0].official_name, 'Imported XLSX Sarcoidosis');
    assert.equal(res.data.job.preview_records[0].icd10_code, 'D86.9');
  });

  it('streams RFC-4180 CSV with quoted commas and multiline quoted records intact', async () => {
    const ds = await req('POST', '/api/admin/clinical/datasets', {
      token: adminToken,
      body: {
        name: 'Multiline Quoted CSV Test',
        data_origin_type: 'synthetic',
        source_name: 'Audit Test',
        license: 'CC0',
        deidentification_status: 'synthetic_generated',
      },
    });
    assert.equal(ds.status, 201);

    const csv = [
      'anonymized_patient_code,birth_year,biological_sex,observation_label,numeric_value,unit,description',
      '"PAT-ML-1",1985,F,"Hemoglobin A1c, venous",7.1,%,"Line one',
      'Line two, with comma"',
      '"PAT-ML-2",1992,M,"Glucose, fasting",5.4,mmol/L,"Normal ""baseline"" reading"',
    ].join('\n');

    const form = new FormData();
    form.append('file', new Blob([csv], { type: 'text/csv' }), 'multiline.csv');
    const imp = await req('POST', `/api/admin/clinical/datasets/${ds.data.item.id}/stream-import`, {
      token: adminToken,
      form,
    });
    assert.equal(imp.status, 200);
    assert.equal(imp.data.imported_or_updated_patients, 2);
    assert.equal(imp.data.imported_observations, 2);
    assert.equal(imp.data.skipped, 0);

    const obs = db
      .prepare('SELECT label, numeric_value FROM clinical_observations WHERE dataset_id = ? ORDER BY numeric_value DESC')
      .all(ds.data.item.id) as Array<{ label: string; numeric_value: number }>;
    assert.equal(obs[0].label, 'Hemoglobin A1c, venous');
    assert.equal(obs[0].numeric_value, 7.1);
    assert.equal(obs[1].label, 'Glucose, fasting');
    assert.equal(obs[1].numeric_value, 5.4);
  });

  it('keeps unconfirmed and mismatched scientific sources out of verified status', async () => {
    const srcRows = db
      .prepare('SELECT id, identifier_value, verification_status FROM scientific_sources')
      .all() as Array<{ id: string; identifier_value: string | null; verification_status: string }>;
    const byId = new Map(srcRows.map((s) => [s.id, s]));

    assert.equal(byId.get('src-nature-beta-2025')?.verification_status, 'unreviewed');
    assert.equal(byId.get('src-pubmed-hyperinsulinemia')?.verification_status, 'disputed');
    assert.equal(byId.get('src-pubmed-hyperinsulinemia')?.identifier_value, null);
    assert.equal(byId.get('src-grays-statpearls')?.verification_status, 'unreviewed');

    // Official HTTP-200 verified guideline records remain verified
    assert.equal(byId.get('src-who-diabetes-2026')?.verification_status, 'verified');
    assert.equal(byId.get('src-kdigo-ckd')?.verification_status, 'verified');
    assert.equal(byId.get('src-gina-asthma')?.verification_status, 'verified');
    assert.equal(byId.get('src-esc-htn')?.verification_status, 'verified');

    // No relationship citing an unconfirmed/disputed source may be labeled verified
    const badRels = db
      .prepare(
        `SELECT COUNT(*) as c FROM biological_relationships
         WHERE scientific_source_id IN ('src-nature-beta-2025', 'src-pubmed-hyperinsulinemia', 'src-grays-statpearls')
           AND verification_status = 'verified'`
      )
      .get() as { c: number };
    assert.equal(badRels.c, 0);
  });
});
