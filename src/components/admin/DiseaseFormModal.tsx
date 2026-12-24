import { FormEvent, useEffect, useState } from 'react';
import { X, AlertCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface CategoryOption {
  id: string;
  name_en: string;
}

interface EntityOption {
  id: string;
  name: string;
  entity_type: string;
}

interface SourceOption {
  id: string;
  title: string;
  journal_or_source: string;
  identifier_value: string | null;
}

interface DiseaseFormModalProps {
  existingId?: string | null;
  categories: CategoryOption[];
  entities: EntityOption[];
  sources: SourceOption[];
  onClose: () => void;
  onSaved: () => void;
}

function toList(text: string): string[] {
  return text
    .split(/\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function DiseaseFormModal({
  existingId,
  categories,
  entities,
  sources,
  onClose,
  onSaved,
}: DiseaseFormModalProps) {
  const [tab, setTab] = useState<'id' | 'science' | 'links' | 'evidence'>('id');
  const [loading, setLoading] = useState(Boolean(existingId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Identification
  const [officialName, setOfficialName] = useState('');
  const [officialNameUz, setOfficialNameUz] = useState('');
  const [latinName, setLatinName] = useState('');
  const [altNames, setAltNames] = useState('');
  const [medTerms, setMedTerms] = useState('');
  const [icd10, setIcd10] = useState('');
  const [icd11, setIcd11] = useState('');
  const [mondoId, setMondoId] = useState('');
  const [doid, setDoid] = useState('');
  const [categoryId, setCategoryId] = useState('endocrine');
  const [primaryOrganId, setPrimaryOrganId] = useState('pancreas');
  const [impactPercent, setImpactPercent] = useState('');
  const [badgeLabel, setBadgeLabel] = useState('');
  const [badgeVariant, setBadgeVariant] = useState<'pathology' | 'caution' | 'normal'>('caution');
  const [primaryMarkerLabel, setPrimaryMarkerLabel] = useState('');
  const [primaryMarkerValue, setPrimaryMarkerValue] = useState('');

  // Scientific Description
  const [definition, setDefinition] = useState('');
  const [definitionUz, setDefinitionUz] = useState('');
  const [classification, setClassification] = useState('');
  const [etiology, setEtiology] = useState('');
  const [riskFactors, setRiskFactors] = useState('');
  const [pathogenesis, setPathogenesis] = useState('');
  const [pathophysiology, setPathophysiology] = useState('');
  const [genetics, setGenetics] = useState('');
  const [molecular, setMolecular] = useState('');
  const [cellular, setCellular] = useState('');
  const [tissue, setTissue] = useState('');
  const [organEffects, setOrganEffects] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [manifestations, setManifestations] = useState('');
  const [diagnostics, setDiagnostics] = useState('');
  const [biomarkers, setBiomarkers] = useState('');
  const [stages, setStages] = useState('');
  const [complications, setComplications] = useState('');
  const [treatments, setTreatments] = useState('');
  const [prevention, setPrevention] = useState('');
  const [prognosis, setPrognosis] = useState('');

  // Linked entities & sources
  const [selectedEntityIds, setSelectedEntityIds] = useState<string[]>([]);
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([]);

  useEffect(() => {
    if (!existingId) return;
    let active = true;
    apiFetch<{
      disease: Record<string, unknown>;
      sources: { id: string }[];
      linkedEntities: { entity_id: string }[];
    }>(`/api/admin/diseases/${existingId}`)
      .then((res) => {
        if (!active) return;
        const d = res.disease;
        setOfficialName(String(d.official_name || ''));
        setOfficialNameUz(String(d.official_name_uz || ''));
        setLatinName(String(d.latin_name || ''));
        setAltNames(((d.alternative_names as string[]) || []).join('; '));
        setMedTerms(((d.medical_terminology as string[]) || []).join('; '));
        setIcd10(String(d.icd10_code || ''));
        setIcd11(String(d.icd11_code || ''));
        setMondoId(String(d.mondo_id || ''));
        setDoid(String(d.doid || ''));
        setCategoryId(String(d.category_id || 'other'));
        setPrimaryOrganId(String(d.primary_organ_id || ''));
        setImpactPercent(d.impact_percent !== null && d.impact_percent !== undefined ? String(d.impact_percent) : '');
        setBadgeLabel(String(d.badge_label || ''));
        setBadgeVariant((d.badge_variant as 'pathology' | 'caution' | 'normal') || 'caution');
        setPrimaryMarkerLabel(String(d.primary_marker_label || ''));
        setPrimaryMarkerValue(String(d.primary_marker_value || ''));
        setDefinition(String(d.definition || ''));
        setDefinitionUz(String(d.definition_uz || ''));
        setClassification(String(d.classification || ''));
        setEtiology(String(d.etiology || ''));
        setRiskFactors(String(d.risk_factors || ''));
        setPathogenesis(String(d.pathogenesis || ''));
        setPathophysiology(String(d.pathophysiology || ''));
        setGenetics(String(d.genetics || ''));
        setMolecular(String(d.molecular_mechanisms || ''));
        setCellular(String(d.cellular_changes || ''));
        setTissue(String(d.tissue_changes || ''));
        setOrganEffects(String(d.organ_effects || ''));
        setSymptoms(((d.symptoms as string[]) || []).join('\n'));
        setManifestations(String(d.clinical_manifestations || ''));
        setDiagnostics(((d.diagnostic_methods as string[]) || []).join('\n'));
        setBiomarkers(((d.laboratory_biomarkers as string[]) || []).join('; '));
        setStages(((d.disease_stages as string[]) || []).join('\n'));
        setComplications(String(d.complications || ''));
        setTreatments(((d.treatment_approaches as string[]) || []).join('\n'));
        setPrevention(String(d.prevention || ''));
        setPrognosis(String(d.prognosis || ''));
        setSelectedSourceIds(res.sources.map((s) => s.id));
        setSelectedEntityIds(res.linkedEntities.map((e) => e.entity_id));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load disease'))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [existingId]);

  const toggleItem = (arr: string[], id: string, setter: (v: string[]) => void) => {
    setter(arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
  };

  const handleSubmit = async (e: FormEvent, submitForReview = false) => {
    e.preventDefault();
    if (!officialName.trim()) {
      setError('Official disease name is required.');
      setTab('id');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const payload = {
        official_name: officialName.trim(),
        official_name_uz: officialNameUz || null,
        latin_name: latinName || null,
        alternative_names: toList(altNames),
        medical_terminology: toList(medTerms),
        icd10_code: icd10 || null,
        icd11_code: icd11 || null,
        mondo_id: mondoId || null,
        doid: doid || null,
        category_id: categoryId,
        definition: definition || null,
        definition_uz: definitionUz || null,
        classification: classification || null,
        etiology: etiology || null,
        risk_factors: riskFactors || null,
        pathogenesis: pathogenesis || null,
        pathophysiology: pathophysiology || null,
        genetics: genetics || null,
        molecular_mechanisms: molecular || null,
        cellular_changes: cellular || null,
        tissue_changes: tissue || null,
        organ_effects: organEffects || null,
        symptoms: toList(symptoms),
        clinical_manifestations: manifestations || null,
        diagnostic_methods: toList(diagnostics),
        laboratory_biomarkers: toList(biomarkers),
        disease_stages: toList(stages),
        complications: complications || null,
        treatment_approaches: toList(treatments),
        prevention: prevention || null,
        prognosis: prognosis || null,
        primary_organ_id: primaryOrganId || null,
        impact_percent: impactPercent !== '' ? Number(impactPercent) : null,
        badge_label: badgeLabel || null,
        badge_variant: badgeVariant,
        primary_marker_label: primaryMarkerLabel || null,
        primary_marker_value: primaryMarkerValue || null,
        source_ids: selectedSourceIds,
        linked_entity_ids: selectedEntityIds.map((id) => ({
          entity_id: id,
          relationship_type: 'affects',
          effect_mode: 'direct',
        })),
        publication_status: submitForReview ? 'submitted' : 'draft',
      };

      if (existingId) {
        await apiFetch(`/api/admin/diseases/${existingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (submitForReview) {
          await apiFetch(`/api/admin/diseases/${existingId}/review`, {
            method: 'POST',
            body: JSON.stringify({ action: 'submit', comment: 'Submitted from disease editor.' }),
          });
        }
      } else {
        await apiFetch('/api/admin/diseases', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-1.5 rounded bg-app-surface-lowest border border-app-border text-xs text-app-text focus:border-app-border-active focus:outline-none';
  const labelCls = 'block text-[11px] font-semibold font-label text-app-secondary-text mb-1';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] rounded-md bg-app-surface-low border border-app-border-active shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-app-border/60 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-base font-semibold text-app-text">
              {existingId ? 'Edit Standardized Disease Record' : 'Create Standardized Disease Record'}
            </h2>
            <p className="text-[11px] text-app-text-muted">
              Leave unavailable scientific fields empty — never invent missing data.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded bg-app-surface border border-app-border text-app-text"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Tabs */}
        <div className="px-5 pt-3 flex items-center gap-1 border-b border-app-border/60">
          {(
            [
              { id: 'id', label: '1. Identification' },
              { id: 'science', label: '2. Scientific Description' },
              { id: 'links', label: `3. Biological Links (${selectedEntityIds.length})` },
              { id: 'evidence', label: `4. References (${selectedSourceIds.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 text-xs font-semibold font-label border-b-2 transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'border-cyan-accent text-app-text'
                  : 'border-transparent text-app-text-muted hover:text-app-text'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        {loading ? (
          <div className="p-10 text-center text-xs text-app-text-muted">Loading disease record...</div>
        ) : (
          <form
            id="disease-cms-form"
            onSubmit={(e) => handleSubmit(e, false)}
            className="flex-1 overflow-y-auto p-5 space-y-4"
          >
            {error && (
              <div className="p-2.5 rounded bg-pathology/15 border border-pathology-bright text-xs text-pathology-bright flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {tab === 'id' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelCls}>Official Disease Name *</label>
                  <input className={inputCls} required value={officialName} onChange={(e) => setOfficialName(e.target.value)} placeholder="e.g. Parkinson Disease" />
                </div>
                <div>
                  <label className={labelCls}>Uzbek Name</label>
                  <input className={inputCls} value={officialNameUz} onChange={(e) => setOfficialNameUz(e.target.value)} placeholder="e.g. Parkinson kasalligi" />
                </div>
                <div>
                  <label className={labelCls}>Latin / Scientific Name</label>
                  <input className={inputCls} value={latinName} onChange={(e) => setLatinName(e.target.value)} placeholder="Morbus Parkinsoni" />
                </div>
                <div>
                  <label className={labelCls}>Category *</label>
                  <select className={inputCls} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name_en}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>ICD-10 Code</label>
                    <input className={inputCls} value={icd10} onChange={(e) => setIcd10(e.target.value)} placeholder="G20" />
                  </div>
                  <div>
                    <label className={labelCls}>ICD-11 Code</label>
                    <input className={inputCls} value={icd11} onChange={(e) => setIcd11(e.target.value)} placeholder="8A00.0" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>MONDO ID</label>
                    <input className={inputCls} value={mondoId} onChange={(e) => setMondoId(e.target.value)} placeholder="MONDO:0005180" />
                  </div>
                  <div>
                    <label className={labelCls}>Disease Ontology (DOID)</label>
                    <input className={inputCls} value={doid} onChange={(e) => setDoid(e.target.value)} placeholder="DOID:14330" />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Alternative Names (separated by ;)</label>
                  <input className={inputCls} value={altNames} onChange={(e) => setAltNames(e.target.value)} placeholder="PD; Paralysis agitans" />
                </div>
                <div>
                  <label className={labelCls}>Medical Terminology (separated by ;)</label>
                  <input className={inputCls} value={medTerms} onChange={(e) => setMedTerms(e.target.value)} placeholder="Bradykinesia; Resting tremor" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Primary Anatomy Organ</label>
                    <select className={inputCls} value={primaryOrganId} onChange={(e) => setPrimaryOrganId(e.target.value)}>
                      <option value="">None / Systemic</option>
                      <option value="pancreas">Pancreas</option>
                      <option value="heart">Heart</option>
                      <option value="lungs">Lungs</option>
                      <option value="kidneys">Kidneys</option>
                      <option value="stomach">Stomach</option>
                      <option value="liver">Liver</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Organ Impact (%)</label>
                    <input className={inputCls} type="number" min={0} max={100} value={impactPercent} onChange={(e) => setImpactPercent(e.target.value)} placeholder="0–100" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Primary Biomarker Label</label>
                    <input className={inputCls} value={primaryMarkerLabel} onChange={(e) => setPrimaryMarkerLabel(e.target.value)} placeholder="e.g. Blood Glucose" />
                  </div>
                  <div>
                    <label className={labelCls}>Primary Biomarker Value</label>
                    <input className={inputCls} value={primaryMarkerValue} onChange={(e) => setPrimaryMarkerValue(e.target.value)} placeholder="e.g. 16.7 mmol/L" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Badge Label</label>
                    <input className={inputCls} value={badgeLabel} onChange={(e) => setBadgeLabel(e.target.value)} placeholder="Chronic Disease" />
                  </div>
                  <div>
                    <label className={labelCls}>Badge Tone</label>
                    <select className={inputCls} value={badgeVariant} onChange={(e) => setBadgeVariant(e.target.value as 'pathology' | 'caution' | 'normal')}>
                      <option value="pathology">Pathology (Red)</option>
                      <option value="caution">Caution (Amber)</option>
                      <option value="normal">Normal (Green)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {tab === 'science' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="md:col-span-2">
                  <label className={labelCls}>Definition (English)</label>
                  <textarea rows={2} className={inputCls} value={definition} onChange={(e) => setDefinition(e.target.value)} />
                </div>
                <div className="md:col-span-2">
                  <label className={labelCls}>Definition (Uzbek)</label>
                  <textarea rows={2} className={inputCls} value={definitionUz} onChange={(e) => setDefinitionUz(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Classification</label>
                  <textarea rows={2} className={inputCls} value={classification} onChange={(e) => setClassification(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Etiology</label>
                  <textarea rows={2} className={inputCls} value={etiology} onChange={(e) => setEtiology(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Risk Factors</label>
                  <textarea rows={2} className={inputCls} value={riskFactors} onChange={(e) => setRiskFactors(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Pathogenesis</label>
                  <textarea rows={2} className={inputCls} value={pathogenesis} onChange={(e) => setPathogenesis(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Pathophysiology</label>
                  <textarea rows={2} className={inputCls} value={pathophysiology} onChange={(e) => setPathophysiology(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Genetics</label>
                  <textarea rows={2} className={inputCls} value={genetics} onChange={(e) => setGenetics(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Molecular Mechanisms</label>
                  <textarea rows={2} className={inputCls} value={molecular} onChange={(e) => setMolecular(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Cellular Changes</label>
                  <textarea rows={2} className={inputCls} value={cellular} onChange={(e) => setCellular(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Tissue Changes</label>
                  <textarea rows={2} className={inputCls} value={tissue} onChange={(e) => setTissue(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Organ Effects</label>
                  <textarea rows={2} className={inputCls} value={organEffects} onChange={(e) => setOrganEffects(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Symptoms (one per line or ;)</label>
                  <textarea rows={3} className={inputCls} value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Clinical Manifestations</label>
                  <textarea rows={3} className={inputCls} value={manifestations} onChange={(e) => setManifestations(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Diagnostic Methods (one per line)</label>
                  <textarea rows={3} className={inputCls} value={diagnostics} onChange={(e) => setDiagnostics(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Laboratory Biomarkers (separated by ;)</label>
                  <textarea rows={3} className={inputCls} value={biomarkers} onChange={(e) => setBiomarkers(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Disease Stages (one per line)</label>
                  <textarea rows={2} className={inputCls} value={stages} onChange={(e) => setStages(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Complications</label>
                  <textarea rows={2} className={inputCls} value={complications} onChange={(e) => setComplications(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Treatment Approaches (one per line)</label>
                  <textarea rows={3} className={inputCls} value={treatments} onChange={(e) => setTreatments(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Prevention & Prognosis</label>
                  <div className="space-y-2">
                    <input className={inputCls} placeholder="Prevention" value={prevention} onChange={(e) => setPrevention(e.target.value)} />
                    <input className={inputCls} placeholder="Prognosis" value={prognosis} onChange={(e) => setPrognosis(e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            {tab === 'links' && (
              <div className="space-y-3">
                <p className="text-xs text-app-text-muted">
                  Select organs, tissues, cell types, genes, proteins, biomarkers, or pathways linked to this disease. Fine-grained relationship types can also be edited in `/admin/relationships`.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-1">
                  {entities.map((ent) => {
                    const checked = selectedEntityIds.includes(ent.id);
                    return (
                      <label
                        key={ent.id}
                        className={`p-2 rounded border text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                          checked
                            ? 'bg-app-surface-high border-app-border-active text-app-text'
                            : 'bg-app-surface border-app-border/60 text-app-text-muted hover:text-app-text'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(selectedEntityIds, ent.id, setSelectedEntityIds)}
                          className="rounded border-app-border text-electric-blue"
                        />
                        <div className="min-w-0">
                          <div className="font-medium truncate">{ent.name}</div>
                          <div className="text-[10px] font-mono opacity-75">{ent.entity_type}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'evidence' && (
              <div className="space-y-3">
                <p className="text-xs text-app-text-muted">
                  Link peer-reviewed sources, clinical guidelines, or ontology references supporting this disease record.
                </p>
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {sources.map((src) => {
                    const checked = selectedSourceIds.includes(src.id);
                    return (
                      <label
                        key={src.id}
                        className={`p-2.5 rounded border text-xs flex items-start gap-2.5 cursor-pointer ${
                          checked
                            ? 'bg-app-surface-high border-app-border-active text-app-text'
                            : 'bg-app-surface border-app-border/60 text-app-text-muted'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleItem(selectedSourceIds, src.id, setSelectedSourceIds)}
                          className="mt-0.5 rounded border-app-border text-electric-blue"
                        />
                        <div>
                          <div className="font-medium text-app-text">{src.title}</div>
                          <div className="text-[11px] text-app-secondary-text">
                            {src.journal_or_source}
                            {src.identifier_value ? ` · ${src.identifier_value}` : ''}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </form>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-app-border/60 flex items-center justify-between gap-2 bg-app-surface-lowest">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border border-app-border text-xs font-semibold text-app-text-muted hover:text-app-text"
          >
            Cancel
          </button>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              form="disease-cms-form"
              disabled={saving || loading}
              className="px-4 py-1.5 rounded bg-app-surface-high border border-app-border-active text-xs font-semibold text-app-text hover:bg-app-surface disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              type="button"
              disabled={saving || loading}
              onClick={(e) => handleSubmit(e as unknown as FormEvent, true)}
              className="px-4 py-1.5 rounded bg-electric-blue text-[#060E1F] text-xs font-semibold hover:bg-dark-primary-container disabled:opacity-60"
            >
              Save & Submit for Review
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
