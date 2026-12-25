import crypto from 'node:crypto';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { parse as parseCsv } from 'csv-parse/sync';
import { XMLParser } from 'fast-xml-parser';
import AdmZip from 'adm-zip';
import { extractText } from 'unpdf';
import { normalizeName, slugify } from '../schemas.ts';
import { syncDiseaseFts } from '../db.ts';
import { type AuthUser, writeAuditLog } from '../auth.ts';

export type SupportedFormat = 'json' | 'csv' | 'tsv' | 'xlsx' | 'xml' | 'obo' | 'pdf' | 'zip';

export interface NormalizedImportRecord {
  official_name: string;
  official_name_uz?: string | null;
  latin_name?: string | null;
  alternative_names: string[];
  medical_terminology: string[];
  icd10_code?: string | null;
  icd11_code?: string | null;
  mondo_id?: string | null;
  doid?: string | null;
  category_id: string;
  definition?: string | null;
  classification?: string | null;
  etiology?: string | null;
  risk_factors?: string | null;
  pathogenesis?: string | null;
  pathophysiology?: string | null;
  genetics?: string | null;
  molecular_mechanisms?: string | null;
  cellular_changes?: string | null;
  tissue_changes?: string | null;
  organ_effects?: string | null;
  symptoms: string[];
  clinical_manifestations?: string | null;
  diagnostic_methods: string[];
  laboratory_biomarkers: string[];
  disease_stages: string[];
  complications?: string | null;
  treatment_approaches: string[];
  prevention?: string | null;
  prognosis?: string | null;
  primary_organ_id?: string | null;
  source_ref?: string | null;
  source_location?: string | null;
  // Import inspection metadata
  missing_fields: string[];
  duplicate_of_id: string | null;
  duplicate_reason: string | null;
  conflicts: string[];
  validation_error: string | null;
}

const VALID_CATEGORIES = new Set([
  'infectious', 'cardiovascular', 'respiratory', 'neurological', 'endocrine',
  'metabolic', 'gastrointestinal', 'renal', 'hematological', 'autoimmune',
  'genetic', 'oncological', 'musculoskeletal', 'dermatological', 'reproductive',
  'immunological', 'rare', 'congenital', 'other',
]);

const EXPECTED_CORE_FIELDS: (keyof NormalizedImportRecord)[] = [
  'official_name',
  'icd10_code',
  'mondo_id',
  'definition',
  'etiology',
  'pathogenesis',
  'symptoms',
  'diagnostic_methods',
  'treatment_approaches',
];

function splitList(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((x) => String(x).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(/[;|,]\s*/)
      .map((x) => x.trim())
      .filter(Boolean);
  }
  return [];
}

function cleanStr(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s === '' ? null : s;
}

function mapCategory(raw: unknown): string {
  const s = cleanStr(raw)?.toLowerCase() || '';
  if (VALID_CATEGORIES.has(s)) return s;
  if (s.includes('infect')) return 'infectious';
  if (s.includes('cardio') || s.includes('heart') || s.includes('vascular')) return 'cardiovascular';
  if (s.includes('respir') || s.includes('lung') || s.includes('pulmon')) return 'respiratory';
  if (s.includes('neuro') || s.includes('brain')) return 'neurological';
  if (s.includes('endocrin')) return 'endocrine';
  if (s.includes('metabol')) return 'metabolic';
  if (s.includes('gastro') || s.includes('digest')) return 'gastrointestinal';
  if (s.includes('renal') || s.includes('kidney') || s.includes('urin')) return 'renal';
  if (s.includes('hematol') || s.includes('blood')) return 'hematological';
  if (s.includes('autoimmun')) return 'autoimmune';
  if (s.includes('genet')) return 'genetic';
  if (s.includes('oncol') || s.includes('cancer') || s.includes('tumor')) return 'oncological';
  if (s.includes('muscul') || s.includes('skelet') || s.includes('bone')) return 'musculoskeletal';
  if (s.includes('dermat') || s.includes('skin')) return 'dermatological';
  if (s.includes('reprod')) return 'reproductive';
  if (s.includes('immun')) return 'immunological';
  if (s.includes('rare')) return 'rare';
  if (s.includes('congen')) return 'congenital';
  return 'other';
}

function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  const lowerMap = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    lowerMap.set(k.toLowerCase().replace(/[^a-z0-9]/g, ''), v);
  }
  for (const key of keys) {
    const norm = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (lowerMap.has(norm) && lowerMap.get(norm) !== undefined && lowerMap.get(norm) !== '') {
      return lowerMap.get(norm);
    }
  }
  return undefined;
}

function normalizeRawObject(raw: Record<string, unknown>, sourceLocation?: string): NormalizedImportRecord {
  const official_name =
    cleanStr(pick(raw, ['official_name', 'name', 'disease_name', 'label', 'title', 'lbl'])) || '';
  const record: NormalizedImportRecord = {
    official_name,
    official_name_uz: cleanStr(pick(raw, ['official_name_uz', 'name_uz', 'uz_name'])),
    latin_name: cleanStr(pick(raw, ['latin_name', 'latin', 'scientific_name'])),
    alternative_names: splitList(pick(raw, ['alternative_names', 'synonyms', 'aliases', 'alt_names'])),
    medical_terminology: splitList(pick(raw, ['medical_terminology', 'mesh_terms', 'terms'])),
    icd10_code: cleanStr(pick(raw, ['icd10_code', 'icd10', 'icd_10'])),
    icd11_code: cleanStr(pick(raw, ['icd11_code', 'icd11', 'icd_11'])),
    mondo_id: cleanStr(pick(raw, ['mondo_id', 'mondo', 'id'])),
    doid: cleanStr(pick(raw, ['doid', 'disease_ontology_id', 'do_id'])),
    category_id: mapCategory(pick(raw, ['category_id', 'category', 'medical_category'])),
    definition: cleanStr(pick(raw, ['definition', 'description', 'summary', 'def'])),
    classification: cleanStr(pick(raw, ['classification', 'subtypes', 'types'])),
    etiology: cleanStr(pick(raw, ['etiology', 'cause', 'causes'])),
    risk_factors: cleanStr(pick(raw, ['risk_factors', 'risks'])),
    pathogenesis: cleanStr(pick(raw, ['pathogenesis', 'mechanism'])),
    pathophysiology: cleanStr(pick(raw, ['pathophysiology'])),
    genetics: cleanStr(pick(raw, ['genetics', 'genes', 'genetic_factors'])),
    molecular_mechanisms: cleanStr(pick(raw, ['molecular_mechanisms', 'molecular'])),
    cellular_changes: cleanStr(pick(raw, ['cellular_changes', 'cellular'])),
    tissue_changes: cleanStr(pick(raw, ['tissue_changes', 'histology'])),
    organ_effects: cleanStr(pick(raw, ['organ_effects', 'affected_organs', 'organs'])),
    symptoms: splitList(pick(raw, ['symptoms', 'manifestations', 'phenotypes', 'hpo_terms'])),
    clinical_manifestations: cleanStr(pick(raw, ['clinical_manifestations'])),
    diagnostic_methods: splitList(pick(raw, ['diagnostic_methods', 'diagnostics', 'diagnosis'])),
    laboratory_biomarkers: splitList(pick(raw, ['laboratory_biomarkers', 'biomarkers', 'labs'])),
    disease_stages: splitList(pick(raw, ['disease_stages', 'stages'])),
    complications: cleanStr(pick(raw, ['complications'])),
    treatment_approaches: splitList(pick(raw, ['treatment_approaches', 'treatments', 'treatment', 'therapy'])),
    prevention: cleanStr(pick(raw, ['prevention'])),
    prognosis: cleanStr(pick(raw, ['prognosis'])),
    primary_organ_id: cleanStr(pick(raw, ['primary_organ_id', 'organ'])),
    source_ref: cleanStr(pick(raw, ['source', 'reference', 'doi', 'pmid', 'citation'])),
    source_location: sourceLocation || null,
    missing_fields: [],
    duplicate_of_id: null,
    duplicate_reason: null,
    conflicts: [],
    validation_error: null,
  };

  if (!record.official_name || record.official_name.length < 2) {
    record.validation_error = 'Missing or too short official disease name';
  }

  // Only treat ontology-like id as mondo_id if it looks like MONDO:
  if (record.mondo_id && !/^MONDO:/i.test(record.mondo_id)) {
    const rawId = record.mondo_id;
    if (/^DOID:/i.test(rawId) && !record.doid) record.doid = rawId;
    record.mondo_id = null;
  }

  for (const field of EXPECTED_CORE_FIELDS) {
    const val = record[field];
    if (val === null || val === undefined || val === '' || (Array.isArray(val) && val.length === 0)) {
      record.missing_fields.push(field);
    }
  }

  return record;
}

export function detectFormat(filename: string): SupportedFormat | null {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.json' || ext === '.obograph') return 'json';
  if (ext === '.csv') return 'csv';
  if (ext === '.tsv') return 'tsv';
  if (ext === '.xlsx') return 'xlsx';
  if (ext === '.xml') return 'xml';
  if (ext === '.obo') return 'obo';
  if (ext === '.pdf') return 'pdf';
  if (ext === '.zip') return 'zip';
  return null;
}

export async function parseBufferByFormat(
  buffer: Buffer,
  filename: string,
  format: SupportedFormat,
  sourcePrefix = ''
): Promise<{ rawRecords: NormalizedImportRecord[]; notes: string[] }> {
  const notes: string[] = [];
  const loc = sourcePrefix ? `${sourcePrefix}/${filename}` : filename;

  if (format === 'json') {
    const parsed = JSON.parse(buffer.toString('utf8')) as unknown;
    let rows: Record<string, unknown>[] = [];
    if (Array.isArray(parsed)) {
      rows = parsed as Record<string, unknown>[];
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.diseases)) rows = obj.diseases as Record<string, unknown>[];
      else if (Array.isArray(obj.records)) rows = obj.records as Record<string, unknown>[];
      else if (Array.isArray(obj.graphs) && (obj.graphs[0] as Record<string, unknown>)?.nodes) {
        // OBOGraphs JSON format (MONDO / Disease Ontology)
        rows = ((obj.graphs[0] as Record<string, unknown>).nodes as Record<string, unknown>[]).map((n) => ({
          id: n.id,
          name: n.lbl,
          definition: (n.meta as Record<string, unknown>)?.definition
            ? ((n.meta as Record<string, unknown>).definition as Record<string, unknown>).val
            : undefined,
        }));
        notes.push('Detected OBOGraphs JSON format (MONDO/DO compatible).');
      } else {
        rows = [obj];
      }
    }
    return {
      rawRecords: rows.map((r, i) => normalizeRawObject(r, `${loc}#record-${i + 1}`)),
      notes,
    };
  }

  if (format === 'csv' || format === 'tsv') {
    const records = parseCsv(buffer.toString('utf8').replace(/^\uFEFF/, ''), {
      columns: true,
      delimiter: format === 'tsv' ? '\t' : ',',
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as Record<string, unknown>[];
    if (format === 'tsv') notes.push(`Parsed ${records.length} rows using TSV delimiter.`);
    return {
      rawRecords: records.map((r, i) => normalizeRawObject(r, `${loc}#row-${i + 2}`)),
      notes,
    };
  }

  if (format === 'xlsx') {
    // Safe pure-JS OOXML reader using adm-zip + fast-xml-parser (entities disabled)
    // Eliminates exceljs transitive advisories (unzipper zip-slip, uuid buffer bounds).
    const zip = new AdmZip(buffer);
    const MAX_XML_ENTRY_BYTES = 10 * 1024 * 1024;
    const xmlParser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      processEntities: false,
    });

    const readZipXml = (entryName: string): Record<string, unknown> | null => {
      const entry = zip.getEntry(entryName);
      if (!entry || entry.isDirectory) return null;
      const data = entry.getData();
      if (data.length > MAX_XML_ENTRY_BYTES) {
        throw new Error(`XLSX entry "${entryName}" exceeds safe size limit.`);
      }
      return xmlParser.parse(data.toString('utf8')) as Record<string, unknown>;
    };

    const sharedStrings: string[] = [];
    const ssXml = readZipXml('xl/sharedStrings.xml');
    if (ssXml) {
      const sst = ssXml.sst as Record<string, unknown> | undefined;
      const siRaw = sst?.si;
      const siList = Array.isArray(siRaw) ? siRaw : siRaw ? [siRaw] : [];
      for (const si of siList) {
        const rec = si as Record<string, unknown>;
        if (typeof rec.t === 'string' || typeof rec.t === 'number') {
          sharedStrings.push(String(rec.t));
        } else if (rec.t && typeof rec.t === 'object' && '#text' in rec.t) {
          sharedStrings.push(String((rec.t as Record<string, unknown>)['#text'] ?? ''));
        } else if (Array.isArray(rec.r)) {
          sharedStrings.push(
            rec.r
              .map((run) => {
                const rt = (run as Record<string, unknown>)?.t;
                return typeof rt === 'string' || typeof rt === 'number'
                  ? String(rt)
                  : rt && typeof rt === 'object' && '#text' in rt
                    ? String((rt as Record<string, unknown>)['#text'] ?? '')
                    : '';
              })
              .join('')
          );
        } else {
          sharedStrings.push('');
        }
      }
    }

    const sheetEntry = zip
      .getEntries()
      .find((e) => !e.isDirectory && /^xl\/worksheets\/sheet\d+\.xml$/i.test(e.entryName));
    if (!sheetEntry) {
      return { rawRecords: [], notes: ['XLSX workbook contained no worksheets.'] };
    }
    const sheetXml = readZipXml(sheetEntry.entryName);
    const worksheet = sheetXml?.worksheet as Record<string, unknown> | undefined;
    const sheetData = worksheet?.sheetData as Record<string, unknown> | undefined;
    const rowRaw = sheetData?.row;
    const rows = Array.isArray(rowRaw) ? rowRaw : rowRaw ? [rowRaw] : [];

    const colIndexFromRef = (cellRef: string): number => {
      const letters = cellRef.replace(/[^A-Z]/gi, '').toUpperCase();
      let idx = 0;
      for (let i = 0; i < letters.length; i++) {
        idx = idx * 26 + (letters.charCodeAt(i) - 64);
      }
      return Math.max(0, idx - 1);
    };

    const readCellValue = (cell: Record<string, unknown>): string => {
      const cellType = String(cell['@_t'] || '');
      if (cellType === 'inlineStr') {
        const isObj = cell.is as Record<string, unknown> | undefined;
        const t = isObj?.t;
        return typeof t === 'string' || typeof t === 'number' ? String(t) : '';
      }
      const v = cell.v;
      if (v === undefined || v === null) return '';
      if (cellType === 's') {
        const idx = Number(v);
        return Number.isInteger(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
      }
      if (cellType === 'b') {
        return String(v) === '1' ? 'true' : 'false';
      }
      return String(v);
    };

    const headers: string[] = [];
    const out: NormalizedImportRecord[] = [];
    rows.forEach((r, rowIdx) => {
      const rowObj = r as Record<string, unknown>;
      const cellRaw = rowObj.c;
      const cells = Array.isArray(cellRaw) ? cellRaw : cellRaw ? [cellRaw] : [];
      const rowVals: string[] = [];
      cells.forEach((c, cIdx) => {
        const cell = c as Record<string, unknown>;
        const ref = typeof cell['@_r'] === 'string' ? cell['@_r'] : '';
        const colIdx = ref ? colIndexFromRef(ref) : cIdx;
        rowVals[colIdx] = readCellValue(cell).trim();
      });

      if (rowIdx === 0) {
        rowVals.forEach((v, i) => {
          headers[i] = String(v ?? '').trim();
        });
        return;
      }

      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        if (!h) return;
        obj[h] = rowVals[idx] ?? '';
      });
      if (Object.values(obj).some((v) => v !== undefined && v !== null && String(v).trim() !== '')) {
        const rNum = rowObj['@_r'] ?? rowIdx + 1;
        out.push(normalizeRawObject(obj, `${loc}#${path.basename(sheetEntry.entryName, '.xml')}!R${rNum}`));
      }
    });
    notes.push(`Parsed ${out.length} row(s) via safe in-memory OOXML reader.`);
    return { rawRecords: out, notes };
  }

  if (format === 'xml') {
    const parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '',
      processEntities: false, // Block XXE / billion laughs entity expansion
    });
    const parsed = parser.parse(buffer.toString('utf8')) as Record<string, unknown>;
    let items: Record<string, unknown>[] = [];
    const root = Object.values(parsed)[0] as Record<string, unknown> | undefined;
    if (root && typeof root === 'object') {
      const candidate =
        root.disease ?? root.record ?? root.item ?? root.entry ?? root;
      items = Array.isArray(candidate) ? (candidate as Record<string, unknown>[]) : [candidate as Record<string, unknown>];
    }
    return {
      rawRecords: items.map((r, i) => normalizeRawObject(r, `${loc}#xml-${i + 1}`)),
      notes,
    };
  }

  if (format === 'obo') {
    const text = buffer.toString('utf8');
    const blocks = text.split(/\r?\n\[Term\]\r?\n/).slice(1);
    const out: NormalizedImportRecord[] = [];
    blocks.forEach((block, i) => {
      const stopIdx = block.search(/\r?\n\[[A-Za-z]+\]\r?\n/);
      const body = stopIdx >= 0 ? block.slice(0, stopIdx) : block;
      const raw: Record<string, unknown> = { synonyms: [] as string[] };
      let obsolete = false;
      for (const line of body.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed === 'is_obsolete: true') {
          obsolete = true;
          break;
        }
        if (trimmed.startsWith('id: ')) {
          const val = trimmed.slice(4).trim();
          if (/^MONDO:/i.test(val)) raw.mondo_id = val;
          else if (/^DOID:/i.test(val)) raw.doid = val;
          else raw.id = val;
        } else if (trimmed.startsWith('name: ')) {
          raw.official_name = trimmed.slice(6).trim();
        } else if (trimmed.startsWith('def: ')) {
          const m = trimmed.match(/^def:\s*"((?:\\.|[^"\\])*)"/);
          raw.definition = m ? m[1].replace(/\\"/g, '"') : trimmed.slice(5).trim();
        } else if (trimmed.startsWith('synonym: ')) {
          const m = trimmed.match(/^synonym:\s*"((?:\\.|[^"\\])*)"/);
          if (m) (raw.synonyms as string[]).push(m[1]);
        } else if (trimmed.startsWith('xref: ICD10CM:') || trimmed.startsWith('xref: ICD10:')) {
          raw.icd10_code = trimmed.replace(/^xref:\s*ICD10(?:CM)?:/i, '').trim().split(/\s+/)[0];
        } else if (trimmed.startsWith('xref: ICD11:')) {
          raw.icd11_code = trimmed.replace(/^xref:\s*ICD11:/i, '').trim().split(/\s+/)[0];
        } else if (trimmed.startsWith('xref: DOID:')) {
          raw.doid = trimmed.replace(/^xref:\s*/i, '').trim().split(/\s+/)[0];
        }
      }
      if (!obsolete && raw.official_name) {
        out.push(normalizeRawObject(raw, `${loc}#term-${i + 1}`));
      }
    });
    notes.push(`Parsed ${out.length} non-obsolete [Term] records from OBO ontology format.`);
    return { rawRecords: out, notes };
  }

  if (format === 'pdf') {
    const uint8 = new Uint8Array(buffer);
    const result = await extractText(uint8, { mergePages: false });
    const pages = Array.isArray(result.text) ? result.text : [String(result.text || '')];
    const extracted: NormalizedImportRecord[] = [];
    notes.push(
      'PDF text extraction preserves page locations as unreviewed drafts. It is NOT scientifically validated until reviewed by an editor/reviewer.'
    );
    pages.forEach((pageText, pIdx) => {
      const trimmed = pageText.trim();
      if (!trimmed) return;
      const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const heading = lines[0]?.slice(0, 140) || `PDF Extract Page ${pIdx + 1}`;
      const definition = lines.slice(1).join(' ').slice(0, 1500) || trimmed.slice(0, 1500);
      extracted.push(
        normalizeRawObject(
          {
            official_name: heading,
            definition,
            source: filename,
          },
          `${loc}#page-${pIdx + 1}`
        )
      );
    });
    return { rawRecords: extracted, notes };
  }

  if (format === 'zip') {
    const zip = new AdmZip(buffer);
    const entries = zip.getEntries();
    if (entries.length > 50) {
      throw new Error('ZIP archive exceeds maximum allowed entry count (50)');
    }
    let totalBytes = 0;
    const MAX_UNCOMPRESSED = 40 * 1024 * 1024; // 40 MB
    const allRecords: NormalizedImportRecord[] = [];

    for (const entry of entries) {
      if (entry.isDirectory) continue;
      const entryName = entry.entryName.replace(/\\/g, '/');
      // Guard against zip-slip path traversal
      if (entryName.startsWith('/') || entryName.includes('..')) {
        notes.push(`Skipped unsafe path inside archive: ${entryName}`);
        continue;
      }
      const innerFormat = detectFormat(entryName);
      if (!innerFormat || innerFormat === 'zip') {
        notes.push(`Skipped unsupported file inside archive: ${entryName}`);
        continue;
      }
      const data = entry.getData();
      totalBytes += data.length;
      if (totalBytes > MAX_UNCOMPRESSED) {
        throw new Error('ZIP uncompressed content exceeds 40 MB limit');
      }
      const sub = await parseBufferByFormat(data, path.basename(entryName), innerFormat, loc);
      allRecords.push(...sub.rawRecords);
      notes.push(...sub.notes);
    }
    return { rawRecords: allRecords, notes };
  }

  throw new Error(`Unsupported import format: ${format}`);
}

export function annotateDuplicatesAndConflicts(
  db: DatabaseSync,
  records: NormalizedImportRecord[]
): NormalizedImportRecord[] {
  const existingRows = db
    .prepare(
      `SELECT id, official_name, icd10_code, icd11_code, mondo_id, doid, definition, etiology
       FROM diseases WHERE is_deleted = 0`
    )
    .all() as Array<{
    id: string;
    official_name: string;
    icd10_code: string | null;
    icd11_code: string | null;
    mondo_id: string | null;
    doid: string | null;
    definition: string | null;
    etiology: string | null;
  }>;

  const byName = new Map<string, (typeof existingRows)[0]>();
  const byIcd10 = new Map<string, (typeof existingRows)[0]>();
  const byIcd11 = new Map<string, (typeof existingRows)[0]>();
  const byMondo = new Map<string, (typeof existingRows)[0]>();
  const byDoid = new Map<string, (typeof existingRows)[0]>();

  for (const r of existingRows) {
    byName.set(normalizeName(r.official_name), r);
    if (r.icd10_code) byIcd10.set(r.icd10_code.toUpperCase(), r);
    if (r.icd11_code) byIcd11.set(r.icd11_code.toUpperCase(), r);
    if (r.mondo_id) byMondo.set(r.mondo_id.toUpperCase(), r);
    if (r.doid) byDoid.set(r.doid.toUpperCase(), r);
  }

  const seenInBatch = new Set<string>();

  return records.map((rec) => {
    const norm = normalizeName(rec.official_name);
    let match = byName.get(norm);
    let reason: string | null = match ? 'Matching disease name' : null;

    if (!match && rec.mondo_id) {
      match = byMondo.get(rec.mondo_id.toUpperCase());
      if (match) reason = `Matching MONDO ID (${rec.mondo_id})`;
    }
    if (!match && rec.doid) {
      match = byDoid.get(rec.doid.toUpperCase());
      if (match) reason = `Matching DOID (${rec.doid})`;
    }
    if (!match && rec.icd11_code) {
      match = byIcd11.get(rec.icd11_code.toUpperCase());
      if (match) reason = `Matching ICD-11 (${rec.icd11_code})`;
    }
    if (!match && rec.icd10_code) {
      match = byIcd10.get(rec.icd10_code.toUpperCase());
      if (match) reason = `Matching ICD-10 (${rec.icd10_code})`;
    }

    const conflicts: string[] = [];
    if (match) {
      if (rec.icd10_code && match.icd10_code && rec.icd10_code.toUpperCase() !== match.icd10_code.toUpperCase()) {
        conflicts.push(`ICD-10 differs (incoming: ${rec.icd10_code}, existing: ${match.icd10_code})`);
      }
      if (rec.definition && match.definition && rec.definition.slice(0, 80) !== match.definition.slice(0, 80)) {
        conflicts.push('Definition text differs from existing record');
      }
      if (rec.etiology && match.etiology && rec.etiology.slice(0, 60) !== match.etiology.slice(0, 60)) {
        conflicts.push('Etiology differs from existing record');
      }
    } else if (norm && seenInBatch.has(norm)) {
      reason = 'Duplicate within uploaded dataset';
    }
    if (norm) seenInBatch.add(norm);

    return {
      ...rec,
      duplicate_of_id: match?.id || null,
      duplicate_reason: reason,
      conflicts,
    };
  });
}

export async function stageImportJob(
  db: DatabaseSync,
  params: {
    buffer: Buffer;
    filename: string;
    adapterName?: string;
    sourceVersion?: string;
    actor: AuthUser;
    allowDuplicateHash?: boolean;
  }
) {
  const format = detectFormat(params.filename);
  if (!format) {
    throw new Error('Unsupported file format. Allowed: JSON, CSV, TSV, XLSX, XML, OBO, PDF, ZIP.');
  }

  const sha256 = crypto.createHash('sha256').update(params.buffer).digest('hex');
  if (!params.allowDuplicateHash) {
    const prior = db
      .prepare("SELECT id, filename, status, created_at FROM import_jobs WHERE file_sha256 = ? AND status IN ('preview', 'applied') LIMIT 1")
      .get(sha256) as { id: string; filename: string; status: string; created_at: string } | undefined;
    if (prior) {
      throw new Error(
        `Duplicate file detected (SHA-256 matches job ${prior.id}: "${prior.filename}", status: ${prior.status}). Pass allowDuplicateHash=true to re-stage.`
      );
    }
  }

  const { rawRecords, notes } = await parseBufferByFormat(params.buffer, params.filename, format);
  const annotated = annotateDuplicatesAndConflicts(db, rawRecords);

  const missingFieldSummary: Record<string, number> = {};
  const validationErrors: string[] = [];
  let valid = 0;
  let duplicates = 0;
  let conflicts = 0;

  annotated.forEach((r, idx) => {
    if (r.validation_error) {
      validationErrors.push(`Row ${idx + 1}: ${r.validation_error}`);
    } else {
      valid++;
    }
    if (r.duplicate_of_id || r.duplicate_reason) duplicates++;
    if (r.conflicts.length > 0) conflicts++;
    for (const mf of r.missing_fields) {
      missingFieldSummary[mf] = (missingFieldSummary[mf] || 0) + 1;
    }
  });

  const jobId = `imp-${crypto.randomUUID().slice(0, 12)}`;
  const now = new Date().toISOString();
  const safeName = path.basename(params.filename).slice(0, 200);

  db.prepare(
    `INSERT INTO import_jobs (
      id, filename, file_format, file_size, adapter_name, status,
      total_records, valid_records, duplicate_records, conflict_records,
      missing_field_summary, validation_errors, preview_records, source_metadata,
      file_sha256, source_version, created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, 'preview', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    jobId,
    safeName,
    format,
    params.buffer.length,
    params.adapterName || 'generic',
    annotated.length,
    valid,
    duplicates,
    conflicts,
    JSON.stringify(missingFieldSummary),
    JSON.stringify(validationErrors.slice(0, 100)),
    JSON.stringify(annotated.slice(0, 500)),
    JSON.stringify({ notes, uploadedAt: now, sha256, truncatedPreview: annotated.length > 500 }),
    sha256,
    params.sourceVersion || null,
    params.actor.email,
    now
  );

  // Record granular validation/conflict entries into import_logs
  const logStmt = db.prepare(
    'INSERT INTO import_logs (import_job_id, severity, row_ref, message, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  validationErrors.slice(0, 100).forEach((msg) => {
    logStmt.run(jobId, 'error', safeName, msg, now);
  });

  writeAuditLog(db, {
    actor: params.actor,
    action: 'import.staged',
    entityType: 'import_job',
    entityId: jobId,
    summary: `Staged ${format.toUpperCase()} dataset "${safeName}" (${annotated.length} records, ${duplicates} duplicates, ${conflicts} conflicts)`,
  });

  return db.prepare('SELECT * FROM import_jobs WHERE id = ?').get(jobId);
}

export function applyImportJob(
  db: DatabaseSync,
  jobId: string,
  actor: AuthUser,
  options: { skipDuplicates?: boolean } = {}
) {
  const skipDuplicates = options.skipDuplicates !== false;
  const job = db.prepare('SELECT * FROM import_jobs WHERE id = ?').get(jobId) as Record<string, unknown> | undefined;
  if (!job) throw new Error('Import job not found');
  if (job.status !== 'preview') {
    throw new Error(`Import job cannot be applied in status "${job.status}"`);
  }

  const records = JSON.parse(String(job.preview_records || '[]')) as NormalizedImportRecord[];
  const now = new Date().toISOString();
  const createdIds: string[] = [];
  let skipped = 0;

  const insertStmt = db.prepare(
    `INSERT INTO diseases (
      id, slug, official_name, official_name_uz, latin_name, alternative_names, medical_terminology,
      icd10_code, icd11_code, mondo_id, doid, category_id,
      definition, classification, etiology, risk_factors, pathogenesis, pathophysiology,
      genetics, molecular_mechanisms, cellular_changes, tissue_changes, organ_effects,
      symptoms, clinical_manifestations, diagnostic_methods, laboratory_biomarkers, disease_stages,
      complications, treatment_approaches, prevention, prognosis,
      publication_status, verification_status, primary_organ_id,
      source_metadata, import_job_id, created_by, updated_by, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      'draft', 'imported', ?,
      ?, ?, ?, ?, ?, ?
    )`
  );

  db.exec('BEGIN TRANSACTION;');
  try {
    for (const rec of records) {
      if (rec.validation_error) {
        skipped++;
        continue;
      }
      if (skipDuplicates && (rec.duplicate_of_id || rec.duplicate_reason)) {
        skipped++;
        continue;
      }
      const id = `dis-${crypto.randomUUID().slice(0, 10)}`;
      const slug = `${slugify(rec.official_name)}-${id.slice(-4)}`;
      insertStmt.run(
        id,
        slug,
        rec.official_name,
        rec.official_name_uz || null,
        rec.latin_name || null,
        JSON.stringify(rec.alternative_names || []),
        JSON.stringify(rec.medical_terminology || []),
        rec.icd10_code || null,
        rec.icd11_code || null,
        rec.mondo_id || null,
        rec.doid || null,
        VALID_CATEGORIES.has(rec.category_id) ? rec.category_id : 'other',
        rec.definition || null,
        rec.classification || null,
        rec.etiology || null,
        rec.risk_factors || null,
        rec.pathogenesis || null,
        rec.pathophysiology || null,
        rec.genetics || null,
        rec.molecular_mechanisms || null,
        rec.cellular_changes || null,
        rec.tissue_changes || null,
        rec.organ_effects || null,
        JSON.stringify(rec.symptoms || []),
        rec.clinical_manifestations || null,
        JSON.stringify(rec.diagnostic_methods || []),
        JSON.stringify(rec.laboratory_biomarkers || []),
        JSON.stringify(rec.disease_stages || []),
        rec.complications || null,
        JSON.stringify(rec.treatment_approaches || []),
        rec.prevention || null,
        rec.prognosis || null,
        rec.primary_organ_id || null,
        JSON.stringify({
          origin: 'import_job',
          import_job_id: jobId,
          filename: job.filename,
          source_ref: rec.source_ref || null,
          source_location: rec.source_location || null,
        }),
        jobId,
        actor.email,
        actor.email,
        now,
        now
      );
      syncDiseaseFts(db, id);
      createdIds.push(id);
    }

    db.prepare(
      `UPDATE import_jobs
       SET status = 'applied', imported_count = ?, skipped_count = ?, imported_disease_ids = ?, approved_by = ?, completed_at = ?
       WHERE id = ?`
    ).run(createdIds.length, skipped, JSON.stringify(createdIds), actor.email, now, jobId);

    writeAuditLog(db, {
      actor,
      action: 'import.applied',
      entityType: 'import_job',
      entityId: jobId,
      summary: `Approved import "${job.filename}": ${createdIds.length} records added as Draft (Imported), ${skipped} skipped.`,
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return db.prepare('SELECT * FROM import_jobs WHERE id = ?').get(jobId);
}

export function rollbackImportJob(db: DatabaseSync, jobId: string, actor: AuthUser) {
  const job = db.prepare('SELECT * FROM import_jobs WHERE id = ?').get(jobId) as Record<string, unknown> | undefined;
  if (!job) throw new Error('Import job not found');
  if (job.status !== 'applied') {
    throw new Error('Only applied import jobs can be rolled back');
  }
  const ids = JSON.parse(String(job.imported_disease_ids || '[]')) as string[];
  const now = new Date().toISOString();

  db.exec('BEGIN TRANSACTION;');
  try {
    const stmt = db.prepare(
      `UPDATE diseases SET is_deleted = 1, deleted_at = ?, deleted_by = ?, publication_status = 'archived', updated_at = ? WHERE id = ?`
    );
    for (const id of ids) {
      stmt.run(now, actor.email, now, id);
      syncDiseaseFts(db, id);
    }
    db.prepare(`UPDATE import_jobs SET status = 'rolled_back', completed_at = ? WHERE id = ?`).run(now, jobId);
    writeAuditLog(db, {
      actor,
      action: 'import.rolled_back',
      entityType: 'import_job',
      entityId: jobId,
      summary: `Rolled back import "${job.filename}": soft-deleted ${ids.length} imported disease records.`,
    });
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return db.prepare('SELECT * FROM import_jobs WHERE id = ?').get(jobId);
}
