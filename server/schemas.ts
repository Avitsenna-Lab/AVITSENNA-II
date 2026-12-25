import { z } from 'zod';

export const PUBLICATION_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'approved',
  'published',
  'rejected',
  'returned',
  'archived',
] as const;

export const VERIFICATION_STATUSES = [
  'imported',
  'unreviewed',
  'reviewed',
  'verified',
  'published',
  'disputed',
  'outdated',
] as const;

export const ENTITY_TYPES = [
  'organ_system',
  'organ',
  'tissue',
  'cell_type',
  'cellular_structure',
  'gene',
  'protein',
  'biomarker',
  'molecular_pathway',
  'biological_process',
] as const;

export const RELATIONSHIP_TYPES = [
  'affects',
  'causes',
  'contains',
  'encodes',
  'participates_in',
  'associated_with',
  'secondary_effect',
  'complication',
  'inhibits',
  'activates',
] as const;

const nullableStr = z
  .string()
  .trim()
  .max(8000)
  .nullable()
  .optional()
  .transform((v) => (v === '' ? null : v ?? null));

const stringArray = z
  .array(z.string().trim().min(1).max(300))
  .max(200)
  .optional()
  .default([]);

export const diseaseInputSchema = z.object({
  official_name: z.string().trim().min(2).max(240),
  official_name_uz: nullableStr,
  latin_name: nullableStr,
  alternative_names: stringArray,
  medical_terminology: stringArray,
  icd10_code: z.string().trim().max(40).nullable().optional().transform((v) => (v === '' ? null : v ?? null)),
  icd11_code: z.string().trim().max(40).nullable().optional().transform((v) => (v === '' ? null : v ?? null)),
  mondo_id: z.string().trim().max(60).nullable().optional().transform((v) => (v === '' ? null : v ?? null)),
  doid: z.string().trim().max(60).nullable().optional().transform((v) => (v === '' ? null : v ?? null)),
  category_id: z.string().trim().min(1).max(60).default('other'),

  definition: nullableStr,
  definition_uz: nullableStr,
  classification: nullableStr,
  etiology: nullableStr,
  risk_factors: nullableStr,
  pathogenesis: nullableStr,
  pathophysiology: nullableStr,
  genetics: nullableStr,
  molecular_mechanisms: nullableStr,
  cellular_changes: nullableStr,
  tissue_changes: nullableStr,
  organ_effects: nullableStr,
  symptoms: stringArray,
  clinical_manifestations: nullableStr,
  diagnostic_methods: stringArray,
  laboratory_biomarkers: stringArray,
  disease_stages: stringArray,
  complications: nullableStr,
  treatment_approaches: stringArray,
  prevention: nullableStr,
  prognosis: nullableStr,

  publication_status: z.enum(PUBLICATION_STATUSES).optional().default('draft'),
  verification_status: z.enum(VERIFICATION_STATUSES).optional().default('unreviewed'),
  badge_label: nullableStr,
  badge_variant: z.enum(['pathology', 'caution', 'normal']).optional().default('caution'),
  primary_organ_id: nullableStr,
  impact_percent: z.number().int().min(0).max(100).nullable().optional().default(null),
  primary_marker_label: nullableStr,
  primary_marker_value: nullableStr,
  source_metadata: z.record(z.string(), z.unknown()).optional().default({}),
  source_ids: z.array(z.string().trim().min(1)).max(100).optional(),
  // Optional multi-entity link IDs from the structured creation form
  linked_entity_ids: z.array(z.object({
    entity_id: z.string().trim().min(1),
    relationship_type: z.enum(RELATIONSHIP_TYPES).default('affects'),
    effect_mode: z.enum(['direct', 'indirect']).default('direct'),
  })).max(100).optional(),
});

export const entityInputSchema = z.object({
  entity_type: z.enum(ENTITY_TYPES),
  name: z.string().trim().min(1).max(200),
  name_uz: nullableStr,
  external_id: nullableStr,
  description: nullableStr,
  status: z.enum(['active', 'under_review', 'archived']).optional().default('active'),
  verification_status: z.enum(VERIFICATION_STATUSES).optional().default('unreviewed'),
  metadata: z.record(z.string(), z.unknown()).optional().default({}),
});

export const relationshipInputSchema = z.object({
  source_kind: z.enum(['disease', 'entity']),
  source_id: z.string().trim().min(1).max(120),
  target_kind: z.enum(['disease', 'entity']),
  target_id: z.string().trim().min(1).max(120),
  relationship_type: z.enum(RELATIONSHIP_TYPES),
  effect_mode: z.enum(['direct', 'indirect']).default('direct'),
  confidence_score: z.number().int().min(0).max(100).nullable().optional().default(null),
  evidence_class: z
    .enum(['confirmed', 'moderate', 'preliminary', 'contradictory', 'unreviewed'])
    .default('unreviewed'),
  scientific_source_id: nullableStr,
  evidence_note: nullableStr,
  verification_status: z.enum(VERIFICATION_STATUSES).optional().default('unreviewed'),
});

export const sourceInputSchema = z.object({
  title: z.string().trim().min(2).max(500),
  authors: nullableStr,
  journal_or_source: z.string().trim().min(1).max(200),
  identifier_type: z.enum(['DOI', 'PMID', 'URL', 'ISBN', 'WHO', 'MONDO', 'OTHER']).default('OTHER'),
  identifier_value: nullableStr,
  publication_year: z.number().int().min(1800).max(2100).nullable().optional().default(null),
  study_type: nullableStr,
  population: nullableStr,
  sample_size: z.number().int().min(0).nullable().optional().default(null),
  evidence_quality: z
    .enum(['high', 'moderate', 'low', 'very_low', 'guideline', 'unassessed'])
    .default('unassessed'),
  limitations: nullableStr,
  url: z
    .string()
    .trim()
    .max(600)
    .nullable()
    .optional()
    .refine(
      (v) => {
        if (!v) return true;
        try {
          const parsed = new URL(v);
          return parsed.protocol === 'https:' || parsed.protocol === 'http:';
        } catch {
          return false;
        }
      },
      { message: 'URL must use http or https protocol' }
    )
    .transform((v) => (v === '' ? null : v ?? null)),
  license_info: nullableStr,
  attribution: nullableStr,
  verification_status: z.enum(VERIFICATION_STATUSES).optional().default('unreviewed'),
});

export const reviewActionSchema = z.object({
  action: z.enum([
    'submit',
    'start_review',
    'approve',
    'publish',
    'reject',
    'return_for_correction',
    'archive',
    'mark_disputed',
    'mark_outdated',
  ]),
  comment: z.string().trim().max(1500).optional().default(''),
});

export const bootstrapAdminSchema = z.object({
  email: z.string().trim().email().max(200),
  full_name: z.string().trim().min(2).max(160),
  password: z.string().min(8).max(128),
  setup_passcode: z.string().max(256).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(128),
});

export const createUserSchema = z.object({
  email: z.string().trim().email().max(200),
  full_name: z.string().trim().min(2).max(160),
  role: z.enum([
    'super_admin',
    'admin',
    'scientific_editor',
    'scientific_reviewer',
    'data_import_manager',
    'researcher',
  ]),
  password: z.string().min(8).max(128),
});

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'record';
}

export function normalizeName(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
