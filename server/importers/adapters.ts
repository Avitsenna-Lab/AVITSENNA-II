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
