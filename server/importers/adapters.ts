export interface OpenSourceAdapterInfo {
  id: string;
  name: string;
  category: string;
  availability: 'open_api' | 'bulk_download' | 'api_and_download';
  formats: string[];
  apiEndpoint: string;
  downloadUrl: string;
  license: string;
  attribution: string;
  commercialUse: string;
  completenessNote: string;
  liveConnectorSupported: boolean;
}

export const OPEN_SOURCE_ADAPTERS: OpenSourceAdapterInfo[] = [
  {
    id: 'mondo',
    name: 'MONDO Disease Ontology',
    category: 'Disease taxonomy & identifiers',
    availability: 'api_and_download',
    formats: ['OBO', 'OWL', 'JSON (OBOGraphs)'],
    apiEndpoint: 'https://www.ebi.ac.uk/ols4/api/ontologies/mondo',
    downloadUrl: 'https://mondo.monarchinitiative.org/pages/download/',
    license: 'CC BY 4.0',
    attribution: 'Monarch Initiative / MONDO Disease Ontology',
    commercialUse: 'Allowed with attribution (CC BY 4.0)',
    completenessNote: 'Strong identifiers (MONDO/ICD/OMIM/DOID) and definitions; limited clinical treatment data.',
    liveConnectorSupported: false,
  },
  {
    id: 'disease_ontology',
    name: 'Disease Ontology (DO)',
    category: 'Disease classification',
    availability: 'api_and_download',
    formats: ['OBO', 'OWL', 'JSON'],
    apiEndpoint: 'https://www.disease-ontology.org/',
    downloadUrl: 'https://github.com/DiseaseOntology/HumanDiseaseOntology',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Human Disease Ontology (DOID)',
    commercialUse: 'Unrestricted (CC0)',
    completenessNote: 'Authoritative hierarchical classification and DOID mappings; minimal biomarker coverage.',
    liveConnectorSupported: false,
  },
  {
    id: 'ncbi_medgen',
    name: 'NCBI MedGen',
    category: 'Medical genetics & concepts',
    availability: 'api_and_download',
    formats: ['XML', 'CSV/RRF', 'E-utilities JSON'],
    apiEndpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/',
    downloadUrl: 'https://ftp.ncbi.nlm.nih.gov/pub/medgen/',
    license: 'NLM Public Domain (check linked source terms)',
    attribution: 'National Center for Biotechnology Information (NCBI)',
    commercialUse: 'Allowed for MedGen core; verify embedded OMIM/SNOMED terms',
    completenessNote: 'Strong genetic links and phenotypes; clinical summaries vary by concept.',
    liveConnectorSupported: false,
  },
  {
    id: 'hpo',
    name: 'Human Phenotype Ontology (HPO)',
    category: 'Phenotypes & symptoms',
    availability: 'api_and_download',
    formats: ['OBO', 'JSON', 'TSV'],
    apiEndpoint: 'https://ontology.jax.org/api/hp/',
    downloadUrl: 'https://hpo.jax.org/data/annotations',
    license: 'Custom open research license (HPO)',
    attribution: 'Monarch Initiative / Human Phenotype Ontology',
    commercialUse: 'Allowed with attribution; review HPO license terms',
    completenessNote: 'Comprehensive disease-to-phenotype/symptom mappings, especially for rare/genetic diseases.',
    liveConnectorSupported: false,
  },
  {
    id: 'uniprot',
    name: 'UniProtKB',
    category: 'Proteins & molecular function',
    availability: 'api_and_download',
    formats: ['JSON', 'XML', 'FASTA', 'TSV'],
    apiEndpoint: 'https://rest.uniprot.org/uniprotkb/search',
    downloadUrl: 'https://www.uniprot.org/help/downloads',
    license: 'CC BY 4.0',
    attribution: 'UniProt Consortium',
    commercialUse: 'Allowed with attribution (CC BY 4.0)',
    completenessNote: 'Deep protein and gene-disease annotations; pair with disease ontologies.',
    liveConnectorSupported: false,
  },
  {
    id: 'reactome',
    name: 'Reactome Pathway Database',
    category: 'Molecular pathways',
    availability: 'api_and_download',
    formats: ['JSON', 'SBML', 'BioPAX', 'TSV'],
    apiEndpoint: 'https://reactome.org/ContentService/',
    downloadUrl: 'https://reactome.org/download-data',
    license: 'CC0 1.0 Public Domain',
    attribution: 'Reactome Pathway Database',
    commercialUse: 'Unrestricted (CC0)',
    completenessNote: 'High-quality mechanistic pathway graphs; does not include epidemiology or treatment plans.',
    liveConnectorSupported: false,
  },
  {
    id: 'pubmed',
    name: 'PubMed (NCBI E-utilities)',
    category: 'Peer-reviewed literature metadata',
    availability: 'open_api',
    formats: ['XML', 'JSON'],
    apiEndpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi',
    downloadUrl: 'https://ftp.ncbi.nlm.nih.gov/pubmed/baseline/',
    license: 'NLM Terms (abstracts copyright of publishers)',
    attribution: 'National Library of Medicine / PubMed',
    commercialUse: 'Metadata open; respect publisher copyright on abstracts',
    completenessNote: 'Primary source for PMID citations, publication years, and study metadata.',
    liveConnectorSupported: false,
  },
  {
    id: 'europe_pmc',
    name: 'Europe PMC',
    category: 'Open-access biomedical literature',
    availability: 'open_api',
    formats: ['JSON', 'XML'],
    apiEndpoint: 'https://www.ebi.ac.uk/europepmc/webservices/rest/search',
    downloadUrl: 'https://europepmc.org/downloads',
    license: 'Metadata open; full-text varies (mostly CC BY)',
    attribution: 'Europe PMC',
    commercialUse: 'Metadata allowed; check individual article license',
    completenessNote: 'No API key required for light metadata queries; ideal for evidence discovery.',
    liveConnectorSupported: true,
  },
  {
    id: 'ensembl',
    name: 'Ensembl Genome Browser',
    category: 'Genomes, genes & variants',
    availability: 'api_and_download',
    formats: ['JSON', 'XML', 'FASTA', 'GTF', 'VCF'],
    apiEndpoint: 'https://rest.ensembl.org/',
    downloadUrl: 'https://www.ensembl.org/info/data/ftp/index.html',
    license: 'Apache 2.0 (data open without restriction)',
    attribution: 'EMBL-EBI Ensembl',
    commercialUse: 'Allowed with attribution',
    completenessNote: 'Reference human genome annotations, gene coordinates, and transcript mappings; no clinical phenotypes.',
    liveConnectorSupported: false,
  },
  {
    id: 'who_icd',
    name: 'WHO (ICD-10 / ICD-11)',
    category: 'International disease classification',
    availability: 'api_and_download',
    formats: ['JSON', 'CSV', 'XML', 'OWL'],
    apiEndpoint: 'https://id.who.int/icd/',
    downloadUrl: 'https://icd.who.int/en',
    license: 'CC BY-ND 3.0 IGO (ICD-11 API requires free registration)',
    attribution: 'World Health Organization (WHO)',
    commercialUse: 'Allowed per WHO ICD licensing terms (no derivative distortion)',
    completenessNote: 'Canonical diagnostic codes and global mortality/morbidity hierarchy; limited molecular mechanisms.',
    liveConnectorSupported: false,
  },
  {
    id: 'ncbi',
    name: 'NCBI Gene & ClinVar',
    category: 'Genes, variants & clinical significance',
    availability: 'api_and_download',
    formats: ['XML', 'JSON', 'TSV', 'VCF'],
    apiEndpoint: 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/',
    downloadUrl: 'https://ftp.ncbi.nlm.nih.gov/pub/clinvar/',
    license: 'NLM Public Domain',
    attribution: 'National Center for Biotechnology Information (NCBI)',
    commercialUse: 'Allowed (verify individual submitted assertions)',
    completenessNote: 'Authoritative gene-variant-disease assertions and HGNC mappings.',
    liveConnectorSupported: false,
  },
];

// Strict SSRF-safe allowlist lookup for Europe PMC public REST API
export async function searchEuropePmc(query: string, pageSize = 8) {
  const safeSize = Math.min(Math.max(1, pageSize), 20);
  const endpoint = new URL('https://www.ebi.ac.uk/europepmc/webservices/rest/search');
  endpoint.searchParams.set('query', query.trim());
  endpoint.searchParams.set('format', 'json');
  endpoint.searchParams.set('pageSize', String(safeSize));

  if (endpoint.hostname !== 'www.ebi.ac.uk' || endpoint.protocol !== 'https:') {
    throw new Error('Disallowed external host');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(endpoint.toString(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Europe PMC returned HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      hitCount?: number;
      resultList?: { result?: Array<Record<string, string>> };
    };
    const results = (data.resultList?.result || []).map((r) => ({
      title: r.title || 'Untitled publication',
      authors: r.authorString || null,
      journal: r.journalTitle || 'Europe PMC',
      year: r.pubYear ? Number(r.pubYear) : null,
      pmid: r.pmid || null,
      doi: r.doi || null,
      source: r.source || 'MED',
      url: r.pmid
        ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/`
        : r.doi
          ? `https://doi.org/${r.doi}`
          : null,
    }));
    return { hitCount: data.hitCount || 0, results };
  } finally {
    clearTimeout(timeout);
  }
}

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'www.ebi.ac.uk',
  'eutils.ncbi.nlm.nih.gov',
  'ontology.jax.org',
  'rest.uniprot.org',
  'reactome.org',
  'rest.ensembl.org',
]);

async function fetchAllowlistedJson(urlStr: string): Promise<Record<string, unknown>> {
  const u = new URL(urlStr);
  if (u.protocol !== 'https:' || !ALLOWED_EXTERNAL_HOSTS.has(u.hostname)) {
    throw new Error(`Disallowed external host: ${u.hostname}`);
  }
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(u.toString(), {
      signal: ctrl.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'AVITSENNA-II/1.0 (Open Biomedical Platform)' },
    });
    if (!res.ok) throw new Error(`${u.hostname} returned HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

export interface AdapterSearchHit {
  externalId: string;
  label: string;
  summary: string | null;
  source: string;
  license: string;
  url: string | null;
  retrievedAt: string;
}

/**
 * Queries any of the free public scientific APIs without paid keys.
 * Falls back cleanly with an honest offline/unavailable message if blocked.
 */
export async function queryOpenScientificSource(
  adapterId: string,
  query: string,
  limit = 6
): Promise<{
  adapterId: string;
  available: boolean;
  offlineFallback: string | null;
  hits: AdapterSearchHit[];
}> {
  const q = query.trim();
  const size = Math.min(Math.max(1, limit), 15);
  const retrievedAt = new Date().toISOString();
  const adapter = OPEN_SOURCE_ADAPTERS.find((a) => a.id === adapterId);
  if (!adapter) {
    throw new Error(`Unknown scientific adapter: ${adapterId}`);
  }
  if (!q) {
    return { adapterId, available: true, offlineFallback: null, hits: [] };
  }

  try {
    if (adapterId === 'europe_pmc') {
      const data = await searchEuropePmc(q, size);
      return {
        adapterId,
        available: true,
        offlineFallback: null,
        hits: data.results.map((r) => ({
          externalId: r.pmid ? `PMID:${r.pmid}` : r.doi ? `DOI:${r.doi}` : r.title.slice(0, 40),
          label: r.title,
          summary: `${r.journal}${r.year ? ` (${r.year})` : ''}${r.authors ? ` — ${r.authors}` : ''}`,
          source: 'Europe PMC',
          license: adapter.license,
          url: r.url,
          retrievedAt,
        })),
      };
    }

    if (adapterId === 'mondo' || adapterId === 'disease_ontology') {
      const ont = adapterId === 'mondo' ? 'mondo' : 'doid';
      const u = `https://www.ebi.ac.uk/ols4/api/search?q=${encodeURIComponent(q)}&ontology=${ont}&rows=${size}`;
      const json = await fetchAllowlistedJson(u);
      const docs = ((json.response as Record<string, unknown>)?.docs as Array<Record<string, unknown>>) || [];
      return {
        adapterId,
        available: true,
        offlineFallback: null,
        hits: docs.map((d) => ({
          externalId: String(d.obo_id || d.short_form || ''),
          label: String(d.label || d.obo_id || ''),
          summary: Array.isArray(d.description) ? String(d.description[0] || '') : null,
          source: adapter.name,
          license: adapter.license,
          url: typeof d.iri === 'string' ? d.iri : null,
          retrievedAt,
        })),
      };
    }

    if (adapterId === 'hpo') {
      const u = `https://ontology.jax.org/api/hp/search?q=${encodeURIComponent(q)}&limit=${size}`;
      const json = await fetchAllowlistedJson(u);
      const terms = (json.terms as Array<Record<string, unknown>>) || [];
      return {
        adapterId,
        available: true,
        offlineFallback: null,
        hits: terms.map((t) => ({
          externalId: String(t.id || ''),
          label: String(t.name || t.id || ''),
          summary: typeof t.definition === 'string' ? t.definition : null,
          source: 'HPO',
          license: adapter.license,
          url: t.id ? `https://hpo.jax.org/browse/term/${encodeURIComponent(String(t.id))}` : null,
          retrievedAt,
        })),
      };
    }

    if (adapterId === 'uniprot') {
      const u = `https://rest.uniprot.org/uniprotkb/search?query=${encodeURIComponent(q)}+AND+organism_id:9606&size=${size}&format=json`;
      const json = await fetchAllowlistedJson(u);
      const results = (json.results as Array<Record<string, unknown>>) || [];
      return {
        adapterId,
        available: true,
        offlineFallback: null,
        hits: results.map((r) => {
          const pd = r.proteinDescription as Record<string, Record<string, Record<string, string>>> | undefined;
          const label = pd?.recommendedName?.fullName?.value || String(r.uniProtkbId || r.primaryAccession);
          const acc = String(r.primaryAccession || '');
          return {
            externalId: `UniProt:${acc}`,
            label,
            summary: String(r.uniProtkbId || ''),
            source: 'UniProtKB (Human)',
            license: adapter.license,
            url: acc ? `https://www.uniprot.org/uniprotkb/${acc}` : null,
            retrievedAt,
          };
        }),
      };
    }

    if (adapterId === 'reactome') {
      const u = `https://reactome.org/ContentService/search/query?query=${encodeURIComponent(q)}&species=Homo%20sapiens&types=Pathway&rows=${size}`;
      const json = await fetchAllowlistedJson(u);
      const groups = (json.results as Array<Record<string, unknown>>) || [];
      const entries = groups.flatMap((g) => (g.entries as Array<Record<string, unknown>>) || []).slice(0, size);
      return {
        adapterId,
        available: true,
        offlineFallback: null,
        hits: entries.map((e) => ({
          externalId: String(e.stId || ''),
          label: String(e.name || '').replace(/<[^>]+>/g, ''),
          summary: typeof e.summation === 'string' ? e.summation.replace(/<[^>]+>/g, '').slice(0, 260) : null,
          source: 'Reactome',
          license: adapter.license,
          url: e.stId ? `https://reactome.org/content/detail/${encodeURIComponent(String(e.stId))}` : null,
          retrievedAt,
        })),
      };
    }

    if (adapterId === 'ensembl') {
      const u = `https://rest.ensembl.org/lookup/symbol/homo_sapiens/${encodeURIComponent(q)}?content-type=application/json`;
      const json = await fetchAllowlistedJson(u);
      return {
        adapterId,
        available: true,
        offlineFallback: null,
        hits: json.id
          ? [
              {
                externalId: String(json.id),
                label: String(json.display_name || q),
                summary: typeof json.description === 'string' ? json.description : `Chr ${json.seq_region_name}:${json.start}-${json.end}`,
                source: 'Ensembl',
                license: adapter.license,
                url: `https://www.ensembl.org/Homo_sapiens/Gene/Summary?g=${encodeURIComponent(String(json.id))}`,
                retrievedAt,
              },
            ]
          : [],
      };
    }

    if (adapterId === 'pubmed' || adapterId === 'ncbi_medgen' || adapterId === 'ncbi') {
      const dbName = adapterId === 'pubmed' ? 'pubmed' : adapterId === 'ncbi_medgen' ? 'medgen' : 'clinvar';
      const u = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=${dbName}&term=${encodeURIComponent(q)}&retmax=${size}&retmode=json`;
      const json = await fetchAllowlistedJson(u);
      const ids = (((json.esearchresult as Record<string, unknown>)?.idlist as string[]) || []).slice(0, size);
      return {
        adapterId,
        available: true,
        offlineFallback: null,
        hits: ids.map((id) => ({
          externalId: `${dbName.toUpperCase()}:${id}`,
          label: `${adapter.name} record ${id}`,
          summary: `Retrieved ID from NCBI E-utilities (${dbName}).`,
          source: adapter.name,
          license: adapter.license,
          url:
            dbName === 'pubmed'
              ? `https://pubmed.ncbi.nlm.nih.gov/${id}/`
              : dbName === 'medgen'
                ? `https://www.ncbi.nlm.nih.gov/medgen/${id}`
                : `https://www.ncbi.nlm.nih.gov/clinvar/variation/${id}/`,
          retrievedAt,
        })),
      };
    }

    // WHO ICD-11 API requires free user OAuth registration; local CSV/JSON/XML import works offline
    return {
      adapterId,
      available: false,
      offlineFallback: 'WHO ICD-11 live API requires free WHO registration; use local CSV/JSON/XML/OBO import in Dataset Imports.',
      hits: [],
    };
  } catch (err) {
    return {
      adapterId,
      available: false,
      offlineFallback: `Live API unreachable (${err instanceof Error ? err.message : 'network error'}). Local file import (JSON/OBO/CSV/TSV/XML) remains available offline.`,
      hits: [],
    };
  }
}
