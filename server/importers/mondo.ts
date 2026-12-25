import crypto from 'node:crypto';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { type AuthUser, writeAuditLog } from '../auth.ts';
import { normalizeName } from '../schemas.ts';

export interface OntologyTermInput {
  id: string;
  label: string;
  definition?: string | null;
  synonyms: string[];
  xrefs: string[];
  is_obsolete: boolean;
  replaced_by_id?: string | null;
  consider_ids: string[];
  metadata?: Record<string, unknown>;
}

export interface OntologyEdgeInput {
  subject_id: string;
  predicate: string;
  object_id: string;
}

export interface ParsedOntologyPayload {
  ontology_source: string;
  version: string;
  release_date?: string | null;
  license?: string | null;
  terms: OntologyTermInput[];
  edges: OntologyEdgeInput[];
  notes: string[];
}

function compactCurie(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Convert OBO IRI like http://purl.obolibrary.org/obo/MONDO_0005015 -> MONDO:0005015
  const oboMatch = s.match(/\/obo\/([A-Za-z0-9]+)_([A-Za-z0-9._-]+)$/);
  if (oboMatch) return `${oboMatch[1].toUpperCase()}:${oboMatch[2]}`;
  if (s.includes('subClassOf')) return 'is_a';
  return s;
}

function extractMondoIcdAndDoid(xrefs: string[]) {
  let icd10: string | null = null;
  let icd11: string | null = null;
  let doid: string | null = null;
  for (const x of xrefs) {
    const t = String(x || '').trim();
    if (!icd10 && /^ICD10(?:CM)?:/i.test(t)) {
      icd10 = t.replace(/^ICD10(?:CM)?:/i, '').split(/\s+/)[0];
    } else if (!icd11 && /^ICD11:/i.test(t)) {
      icd11 = t.replace(/^ICD11:/i, '').split(/\s+/)[0];
    } else if (!doid && /^DOID:/i.test(t)) {
      doid = t.split(/\s+/)[0];
    }
  }
  return { icd10, icd11, doid };
}

/**
 * Parses official MONDO / Disease Ontology / HPO OBOGraph JSON (`mondo-base.json`).
 */
export function parseOboGraphJson(
  buffer: Buffer,
  ontologySource = 'MONDO',
  overrideVersion?: string
): ParsedOntologyPayload {
  const json = JSON.parse(buffer.toString('utf8')) as Record<string, unknown>;
  const graphs = Array.isArray(json.graphs)
    ? (json.graphs as Array<Record<string, unknown>>)
    : [];
  const graph = graphs[0] || json;
  const meta = (graph.meta as Record<string, unknown>) || {};
  const versionRaw =
    overrideVersion ||
    (typeof meta.version === 'string' ? meta.version : '') ||
    (typeof graph.id === 'string' ? graph.id : '') ||
    'unknown';

  const versionMatch = String(versionRaw).match(/(\d{4}-\d{2}-\d{2})/);
  const releaseDate = versionMatch ? versionMatch[1] : null;

  const rawNodes = Array.isArray(graph.nodes)
    ? (graph.nodes as Array<Record<string, unknown>>)
    : [];
  const rawEdges = Array.isArray(graph.edges)
    ? (graph.edges as Array<Record<string, unknown>>)
    : [];

  const terms: OntologyTermInput[] = [];
  for (const node of rawNodes) {
    const id = compactCurie(String(node.id || ''));
    if (!id) continue;
    const nodeMeta = (node.meta as Record<string, unknown>) || {};
    const defObj = nodeMeta.definition as Record<string, unknown> | undefined;
    const definition = defObj && typeof defObj.val === 'string' ? defObj.val : null;

    const synonyms = Array.isArray(nodeMeta.synonyms)
      ? (nodeMeta.synonyms as Array<Record<string, unknown>>)
          .map((s) => (typeof s.val === 'string' ? s.val.trim() : ''))
          .filter(Boolean)
      : [];

    const xrefs = Array.isArray(nodeMeta.xrefs)
      ? (nodeMeta.xrefs as Array<Record<string, unknown>>)
          .map((x) => (typeof x.val === 'string' ? x.val.trim() : ''))
          .filter(Boolean)
      : [];

    let isObsolete = Boolean(nodeMeta.deprecated);
    let replacedById: string | null = null;
    const considerIds: string[] = [];

    const bpvs = Array.isArray(nodeMeta.basicPropertyValues)
      ? (nodeMeta.basicPropertyValues as Array<Record<string, unknown>>)
      : [];
    for (const bpv of bpvs) {
      const pred = String(bpv.pred || '').toLowerCase();
      const val = String(bpv.val || '').trim();
      if (pred.includes('deprecated') && val.toLowerCase() === 'true') {
        isObsolete = true;
      } else if (pred.includes('iao_0100001') || pred.includes('replaced_by')) {
        replacedById = compactCurie(val);
      } else if (pred.includes('consider')) {
        considerIds.push(compactCurie(val));
      }
    }

    const label = String(node.lbl || '').trim() || id;
    terms.push({
      id,
      label,
      definition,
      synonyms,
      xrefs,
      is_obsolete: isObsolete,
      replaced_by_id: replacedById,
      consider_ids: considerIds,
      metadata: {
        type: node.type || 'CLASS',
        ...extractMondoIcdAndDoid(xrefs),
      },
    });
  }

  const edges: OntologyEdgeInput[] = [];
  for (const e of rawEdges) {
    const sub = compactCurie(String(e.sub || ''));
    const pred = compactCurie(String(e.pred || 'is_a'));
    const obj = compactCurie(String(e.obj || ''));
    if (sub && pred && obj) {
      edges.push({ subject_id: sub, predicate: pred, object_id: obj });
    }
  }

  return {
    ontology_source: ontologySource.toUpperCase(),
    version: String(versionRaw).slice(0, 120),
    release_date: releaseDate,
    license: ontologySource.toUpperCase() === 'MONDO' ? 'CC BY 4.0' : 'See ontology metadata',
    terms,
    edges,
    notes: [
      `Parsed OBOGraph JSON (${ontologySource}): ${terms.length} terms (${terms.filter((t) => t.is_obsolete).length} obsolete), ${edges.length} edges.`,
      'Terms are stored in ontology_terms and NOT automatically marked as clinically verified published diseases.',
    ],
  };
}

/**
 * Parses `mondo_nodes.tsv` or `mondo_edges.tsv` (KGX / TSV ontology releases).
 */
export function parseOntologyTsv(
  buffer: Buffer,
  filename: string,
  ontologySource = 'MONDO',
  overrideVersion?: string
): ParsedOntologyPayload {
  const text = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      ontology_source: ontologySource.toUpperCase(),
      version: overrideVersion || 'tsv-import',
      terms: [],
      edges: [],
      notes: [`TSV file "${path.basename(filename)}" contained no data rows.`],
    };
  }

  const headers = lines[0].split('\t').map((h) => h.trim().toLowerCase());
  const idx = (names: string[]) => {
    for (const n of names) {
      const i = headers.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };

  const isEdgeFile =
    (idx(['subject', 'sub', 'subject_id']) >= 0 && idx(['object', 'obj', 'object_id']) >= 0) ||
    filename.toLowerCase().includes('edge');

  const splitPipe = (val?: string) =>
    (val || '')
      .split(/[|;]/)
      .map((s) => s.trim())
      .filter(Boolean);

  if (isEdgeFile) {
    const sIdx = idx(['subject', 'sub', 'subject_id', 'source']);
    const pIdx = idx(['predicate', 'pred', 'relation', 'edge_label']);
    const oIdx = idx(['object', 'obj', 'object_id', 'target']);
    const edges: OntologyEdgeInput[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split('\t');
      const subject_id = compactCurie(cols[sIdx] || '');
      const predicate = compactCurie(cols[pIdx] || 'is_a');
      const object_id = compactCurie(cols[oIdx] || '');
      if (subject_id && object_id) edges.push({ subject_id, predicate, object_id });
    }
    return {
      ontology_source: ontologySource.toUpperCase(),
      version: overrideVersion || 'tsv-edges',
      license: ontologySource.toUpperCase() === 'MONDO' ? 'CC BY 4.0' : null,
      terms: [],
      edges,
      notes: [`Parsed ${edges.length} ontology edges from TSV "${path.basename(filename)}".`],
    };
  }

  const idIdx = idx(['id', 'curie', 'term_id']);
  const nameIdx = idx(['name', 'label', 'lbl', 'official_name']);
  const defIdx = idx(['description', 'definition', 'def']);
  const synIdx = idx(['synonym', 'synonyms', 'exact_synonym']);
  const xrefIdx = idx(['xref', 'xrefs', 'same_as', 'equivalent_to']);
  const depIdx = idx(['deprecated', 'is_obsolete', 'obsolete']);
  const repIdx = idx(['replaced_by', 'replaced_by_id', 'iao:0100001']);
  const conIdx = idx(['consider', 'consider_ids']);

  const terms: OntologyTermInput[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split('\t');
    const id = compactCurie(cols[idIdx] || '');
    if (!id) continue;
    const label = (cols[nameIdx] || id).trim();
    const xrefs = splitPipe(cols[xrefIdx]);
    const isObsolete = ['true', '1', 'yes'].includes(String(cols[depIdx] || '').trim().toLowerCase());
    terms.push({
      id,
      label,
      definition: cols[defIdx]?.trim() || null,
      synonyms: splitPipe(cols[synIdx]),
      xrefs,
      is_obsolete: isObsolete,
      replaced_by_id: cols[repIdx]?.trim() ? compactCurie(cols[repIdx]) : null,
      consider_ids: splitPipe(cols[conIdx]).map(compactCurie),
      metadata: extractMondoIcdAndDoid(xrefs),
    });
  }

  return {
    ontology_source: ontologySource.toUpperCase(),
    version: overrideVersion || 'tsv-nodes',
    license: ontologySource.toUpperCase() === 'MONDO' ? 'CC BY 4.0' : null,
    terms,
    edges: [],
    notes: [
      `Parsed ${terms.length} ontology nodes (${terms.filter((t) => t.is_obsolete).length} obsolete) from TSV "${path.basename(filename)}".`,
    ],
  };
}

/**
 * Parses OBO format retaining obsolete terms, replaced_by, consider, and is_a edges.
 */
export function parseOntologyOboFull(
  buffer: Buffer,
  ontologySource = 'MONDO',
  overrideVersion?: string
): ParsedOntologyPayload {
  const text = buffer.toString('utf8');
  const dataVerMatch = text.match(/^data-version:\s*(.+)$/m);
  const version = overrideVersion || dataVerMatch?.[1]?.trim() || 'obo-import';
  const relDateMatch = version.match(/(\d{4}-\d{2}-\d{2})/);

  const blocks = text.split(/\r?\n\[Term\]\r?\n/).slice(1);
  const terms: OntologyTermInput[] = [];
  const edges: OntologyEdgeInput[] = [];

  for (const block of blocks) {
    const stopIdx = block.search(/\r?\n\[[A-Za-z]+\]\r?\n/);
    const body = stopIdx >= 0 ? block.slice(0, stopIdx) : block;
    let id = '';
    let label = '';
    let definition: string | null = null;
    const synonyms: string[] = [];
    const xrefs: string[] = [];
    let isObsolete = false;
    let replacedById: string | null = null;
    const considerIds: string[] = [];

    for (const line of body.split(/\r?\n/)) {
      const t = line.trim();
      if (t.startsWith('id: ')) id = compactCurie(t.slice(4));
      else if (t.startsWith('name: ')) label = t.slice(6).trim();
      else if (t.startsWith('def: ')) {
        const m = t.match(/^def:\s*"((?:\\.|[^"\\])*)"/);
        definition = m ? m[1].replace(/\\"/g, '"') : t.slice(5).trim();
      } else if (t.startsWith('synonym: ')) {
        const m = t.match(/^synonym:\s*"((?:\\.|[^"\\])*)"/);
        if (m) synonyms.push(m[1]);
      } else if (t.startsWith('xref: ')) {
        xrefs.push(t.slice(6).trim().split(/\s+/)[0]);
      } else if (t === 'is_obsolete: true') {
        isObsolete = true;
      } else if (t.startsWith('replaced_by: ')) {
        replacedById = compactCurie(t.slice(13).split(/\s+/)[0]);
      } else if (t.startsWith('consider: ')) {
        considerIds.push(compactCurie(t.slice(10).split(/\s+/)[0]));
      } else if (t.startsWith('is_a: ')) {
        const parent = compactCurie(t.slice(6).split(/[! ]/)[0]);
        if (id && parent) edges.push({ subject_id: id, predicate: 'is_a', object_id: parent });
      }
    }

    if (id) {
      terms.push({
        id,
        label: label || id,
        definition,
        synonyms,
        xrefs,
        is_obsolete: isObsolete,
        replaced_by_id: replacedById,
        consider_ids: considerIds,
        metadata: extractMondoIcdAndDoid(xrefs),
      });
    }
  }

  return {
    ontology_source: ontologySource.toUpperCase(),
    version,
    release_date: relDateMatch ? relDateMatch[1] : null,
    license: ontologySource.toUpperCase() === 'MONDO' ? 'CC BY 4.0' : null,
    terms,
    edges,
    notes: [
      `Parsed OBO (${ontologySource} ${version}): ${terms.length} terms (${terms.filter((t) => t.is_obsolete).length} obsolete), ${edges.length} is_a edges.`,
    ],
  };
}

/**
 * Persists parsed ontology release atomically with SHA-256 duplicate protection,
 * 500-row batched transactions, duplicate detection against existing diseases,
 * and granular audit/import logs.
 */
export function ingestOntologyRelease(
  db: DatabaseSync,
  params: {
    buffer: Buffer;
    filename: string;
    ontologySource?: string;
    version?: string;
    actor: AuthUser;
    allowDuplicateHash?: boolean;
  }
) {
  const safeName = path.basename(params.filename).slice(0, 200);
  const ext = path.extname(safeName).toLowerCase();
  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  const source = (params.ontologySource || 'MONDO').toUpperCase();

  if (!params.allowDuplicateHash) {
    const existing = db
      .prepare('SELECT id, version, filename, imported_at FROM ontology_versions WHERE file_sha256 = ? AND source_id = ?')
      .get(sha256, source) as { id: string; version: string; filename: string; imported_at: string } | undefined;
    if (existing) {
      return {
        skippedDuplicate: true,
        reason: `Identical ${source} file already imported as version "${existing.version}" (${existing.filename}) on ${existing.imported_at}.`,
        existingVersionId: existing.id,
      };
    }
  }

  let payload: ParsedOntologyPayload;
  if (ext === '.json' || ext === '.obograph') {
    payload = parseOboGraphJson(params.buffer, source, params.version);
  } else if (ext === '.tsv') {
    payload = parseOntologyTsv(params.buffer, safeName, source, params.version);
  } else if (ext === '.obo') {
    payload = parseOntologyOboFull(params.buffer, source, params.version);
  } else {
    throw new Error('Supported ontology formats: JSON (mondo-base.json), TSV (mondo_nodes.tsv / mondo_edges.tsv), OBO.');
  }

  // Match existing diseases by MONDO ID, DOID, or normalized official name
  const existingDiseases = db
    .prepare('SELECT id, official_name, mondo_id, doid FROM diseases WHERE is_deleted = 0')
    .all() as Array<{ id: string; official_name: string; mondo_id: string | null; doid: string | null }>;

  const diseaseByMondo = new Map<string, string>();
  const diseaseByDoid = new Map<string, string>();
  const diseaseByName = new Map<string, string>();
  for (const d of existingDiseases) {
    if (d.mondo_id) diseaseByMondo.set(d.mondo_id.toUpperCase(), d.id);
    if (d.doid) diseaseByDoid.set(d.doid.toUpperCase(), d.id);
    diseaseByName.set(normalizeName(d.official_name), d.id);
  }

  const versionId = `ont-${source.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`;
  const now = new Date().toISOString();
  const obsoleteCount = payload.terms.filter((t) => t.is_obsolete).length;
  let duplicateMatches = 0;

  db.exec('BEGIN TRANSACTION;');
  try {
    db.prepare(
      `INSERT INTO ontology_versions (
         id, source_id, version, release_date, license, filename, file_sha256,
         terms_count, obsolete_count, edges_count, duplicate_disease_matches,
         notes_json, imported_by, imported_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
    ).run(
      versionId,
      source,
      payload.version,
      payload.release_date || null,
      payload.license || null,
      safeName,
      sha256,
      payload.terms.length,
      obsoleteCount,
      payload.edges.length,
      JSON.stringify(payload.notes),
      params.actor.email,
      now
    );
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const upsertTerm = db.prepare(
    `INSERT INTO ontology_terms (
       id, ontology_source, version_id, label, definition, synonyms_json, xrefs_json,
       is_obsolete, replaced_by_id, consider_ids_json, linked_disease_id, metadata_json, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       version_id = excluded.version_id,
       label = excluded.label,
       definition = COALESCE(excluded.definition, ontology_terms.definition),
       synonyms_json = excluded.synonyms_json,
       xrefs_json = excluded.xrefs_json,
       is_obsolete = excluded.is_obsolete,
       replaced_by_id = COALESCE(excluded.replaced_by_id, ontology_terms.replaced_by_id),
       consider_ids_json = excluded.consider_ids_json,
       linked_disease_id = COALESCE(excluded.linked_disease_id, ontology_terms.linked_disease_id),
       metadata_json = excluded.metadata_json`
  );

  const BATCH = 500;
  for (let i = 0; i < payload.terms.length; i += BATCH) {
    const chunk = payload.terms.slice(i, i + BATCH);
    db.exec('BEGIN TRANSACTION;');
    try {
      for (const term of chunk) {
        const upId = term.id.toUpperCase();
        const linked =
          diseaseByMondo.get(upId) ||
          diseaseByDoid.get(upId) ||
          diseaseByName.get(normalizeName(term.label)) ||
          null;
        if (linked) duplicateMatches++;

        upsertTerm.run(
          term.id,
          source,
          versionId,
          term.label,
          term.definition || null,
          JSON.stringify(term.synonyms || []),
          JSON.stringify(term.xrefs || []),
          term.is_obsolete ? 1 : 0,
          term.replaced_by_id || null,
          JSON.stringify(term.consider_ids || []),
          linked,
          JSON.stringify(term.metadata || {}),
          now
        );
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  const insertEdge = db.prepare(
    `INSERT OR IGNORE INTO ontology_edges (version_id, subject_id, predicate, object_id, ontology_source)
     VALUES (?, ?, ?, ?, ?)`
  );
  for (let i = 0; i < payload.edges.length; i += BATCH) {
    const chunk = payload.edges.slice(i, i + BATCH);
    db.exec('BEGIN TRANSACTION;');
    try {
      for (const e of chunk) {
        insertEdge.run(versionId, e.subject_id, e.predicate, e.object_id, source);
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  db.prepare('UPDATE ontology_versions SET duplicate_disease_matches = ? WHERE id = ?').run(
    duplicateMatches,
    versionId
  );

  db.prepare(
    'INSERT INTO import_logs (ontology_version_id, severity, row_ref, message, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(
    versionId,
    'info',
    safeName,
    `Imported ${source} ${payload.version}: ${payload.terms.length} terms (${obsoleteCount} obsolete), ${payload.edges.length} edges, ${duplicateMatches} disease matches.`,
    now
  );

  writeAuditLog(db, {
    actor: params.actor,
    action: 'ontology.import',
    entityType: 'ontology_version',
    entityId: versionId,
    summary: `Imported ${source} (${payload.version}) from "${safeName}": ${payload.terms.length} terms (${obsoleteCount} obsolete), ${payload.edges.length} edges, ${duplicateMatches} disease matches.`,
  });

  return {
    skippedDuplicate: false,
    version: db.prepare('SELECT * FROM ontology_versions WHERE id = ?').get(versionId),
    notes: payload.notes,
    duplicateDiseaseMatches: duplicateMatches,
  };
}
