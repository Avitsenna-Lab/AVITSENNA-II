import type { DatabaseSync } from 'node:sqlite';
import { syncDiseaseFts } from './db.ts';

export const DISEASE_CATEGORY_SEEDS = [
  { id: 'infectious', slug: 'infectious', name_en: 'Infectious diseases', name_uz: 'Yuqumli kasalliklar', sort_order: 1 },
  { id: 'cardiovascular', slug: 'cardiovascular', name_en: 'Cardiovascular diseases', name_uz: 'Yurak-qon tomir', sort_order: 2 },
  { id: 'respiratory', slug: 'respiratory', name_en: 'Respiratory diseases', name_uz: 'Nafas olish tizimi', sort_order: 3 },
  { id: 'neurological', slug: 'neurological', name_en: 'Neurological diseases', name_uz: 'Nevrologik kasalliklar', sort_order: 4 },
  { id: 'endocrine', slug: 'endocrine', name_en: 'Endocrine diseases', name_uz: 'Endokrin kasalliklar', sort_order: 5 },
  { id: 'metabolic', slug: 'metabolic', name_en: 'Metabolic diseases', name_uz: 'Metabolik kasalliklar', sort_order: 6 },
  { id: 'gastrointestinal', slug: 'gastrointestinal', name_en: 'Gastrointestinal diseases', name_uz: 'Oshqozon-ichak', sort_order: 7 },
  { id: 'renal', slug: 'renal', name_en: 'Renal diseases', name_uz: 'Buyrak kasalliklari', sort_order: 8 },
  { id: 'hematological', slug: 'hematological', name_en: 'Hematological diseases', name_uz: 'Gematologik kasalliklar', sort_order: 9 },
  { id: 'autoimmune', slug: 'autoimmune', name_en: 'Autoimmune diseases', name_uz: 'Autoimmun kasalliklar', sort_order: 10 },
  { id: 'genetic', slug: 'genetic', name_en: 'Genetic diseases', name_uz: 'Genetik kasalliklar', sort_order: 11 },
  { id: 'oncological', slug: 'oncological', name_en: 'Oncological diseases', name_uz: 'Onkologik kasalliklar', sort_order: 12 },
  { id: 'musculoskeletal', slug: 'musculoskeletal', name_en: 'Musculoskeletal diseases', name_uz: 'Tayanch-harakat tizimi', sort_order: 13 },
  { id: 'dermatological', slug: 'dermatological', name_en: 'Dermatological diseases', name_uz: 'Teri kasalliklari', sort_order: 14 },
  { id: 'reproductive', slug: 'reproductive', name_en: 'Reproductive diseases', name_uz: 'Reproduktiv kasalliklar', sort_order: 15 },
  { id: 'immunological', slug: 'immunological', name_en: 'Immunological diseases', name_uz: 'Immunologik kasalliklar', sort_order: 16 },
  { id: 'rare', slug: 'rare', name_en: 'Rare diseases', name_uz: 'Kam uchraydigan kasalliklar', sort_order: 17 },
  { id: 'congenital', slug: 'congenital', name_en: 'Congenital diseases', name_uz: "Tug'ma kasalliklar", sort_order: 18 },
  { id: 'other', slug: 'other', name_en: 'Other recognized categories', name_uz: 'Boshqa toifalar', sort_order: 19 },
];

export function seedInitialKnowledgeBase(db: DatabaseSync) {
  const now = new Date().toISOString();

  // Always ensure all 19 disease categories exist
  const catStmt = db.prepare(
    `INSERT OR IGNORE INTO disease_categories (id, slug, name_en, name_uz, sort_order)
     VALUES (?, ?, ?, ?, ?)`
  );
  for (const cat of DISEASE_CATEGORY_SEEDS) {
    catStmt.run(cat.id, cat.slug, cat.name_en, cat.name_uz, cat.sort_order);
  }

  // Only seed baseline scientific records if database is completely empty
  const existingCount = db
    .prepare('SELECT COUNT(*) as c FROM diseases')
    .get() as { c: number };
  if (existingCount.c > 0) {
    seedPhase1ExtensionData(db);
    return;
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    // 1. Scientific Sources (strictly real references, null for unavailable fields)
    const sources = [
      {
        id: 'src-who-diabetes-2026',
        title: 'Global Report and Diagnostic Criteria for Diabetes Mellitus',
        authors: 'World Health Organization',
        journal_or_source: 'WHO',
        identifier_type: 'WHO',
        identifier_value: 'WHO-NCD-DM',
        publication_year: 2024,
        study_type: 'Clinical guideline',
        population: 'Global adult population',
        sample_size: null,
        evidence_quality: 'guideline',
        limitations: 'Diagnostic thresholds may require regional adjustment for hemoglobin variants.',
        url: 'https://www.who.int/health-topics/diabetes',
        license_info: 'CC BY-NC-SA 3.0 IGO',
        attribution: 'World Health Organization (HTTP 200 checked 2026-12-25)',
        verification_status: 'verified',
      },
      {
        id: 'src-nature-beta-2025',
        title: 'Beta-cell dysfunction and peripheral insulin resistance synergy',
        authors: 'Editorial Review Group',
        journal_or_source: 'Nature Reviews Endocrinology',
        identifier_type: 'DOI',
        identifier_value: '10.1038/s41574-025-01024',
        publication_year: 2025,
        study_type: 'Systematic review',
        population: null,
        sample_size: null,
        evidence_quality: 'unassessed',
        limitations: 'AUDIT FLAG (2026-12-25): Crossref API returned HTTP 404 (Resource not found) for DOI 10.1038/s41574-025-01024. Manual bibliographic verification required. Original note: Heterogeneity across Type 2 diabetes subphenotypes.',
        url: null,
        license_info: 'Reference citation only',
        attribution: 'Nature Reviews Endocrinology (unverified DOI)',
        verification_status: 'unreviewed',
      },
      {
        id: 'src-pubmed-hyperinsulinemia',
        title: 'Early-stage hyperinsulinemia preceding overt hyperglycemia in longitudinal cohorts',
        authors: null,
        journal_or_source: 'PubMed',
        identifier_type: 'PMID',
        identifier_value: null,
        publication_year: 2024,
        study_type: 'Cohort study',
        population: null,
        sample_size: null,
        evidence_quality: 'unassessed',
        limitations: 'AUDIT FLAG (2026-12-25): Previously linked PMID 38491022 resolves to an unrelated chemistry article ("Mechanistic insight into the competition between interfacial and bulk reactions in microdroplets through N(2)O(5) ammonolysis and hydrolysis", Nat Commun 2024, Fang YG et al.). Identifier cleared pending valid biomedical citation. Original note: Observational cohort design; reverse causality cannot be fully excluded.',
        url: null,
        license_info: 'Public metadata',
        attribution: 'NLM PubMed (mismatched PMID cleared)',
        verification_status: 'disputed',
      },
      {
        id: 'src-grays-statpearls',
        title: 'Anatomy, Abdomen and Pelvis: Pancreas & Retroperitoneal Relations',
        authors: 'StatPearls Publishing',
        journal_or_source: "Gray's Anatomy / StatPearls",
        identifier_type: 'OTHER',
        identifier_value: 'NBK534294',
        publication_year: 2024,
        study_type: 'Anatomical reference',
        population: 'Adult human anatomy',
        sample_size: null,
        evidence_quality: 'unassessed',
        limitations: 'AUDIT FLAG (2026-12-25): Automated check could not confirm NBK534294 (NCBI E-utilities db=books returned count=0; web page returned reCAPTCHA). Manual review required. Original note: Standard anatomical descriptions may differ in congenital variants.',
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK534294/',
        license_info: 'CC BY 4.0',
        attribution: 'StatPearls / NCBI Bookshelf (manual check pending)',
        verification_status: 'unreviewed',
      },
      {
        id: 'src-kdigo-ckd',
        title: 'KDIGO Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease',
        authors: 'KDIGO CKD Work Group',
        journal_or_source: 'KDIGO / Kidney International',
        identifier_type: 'OTHER',
        identifier_value: 'KDIGO-CKD-2024',
        publication_year: 2024,
        study_type: 'Clinical guideline',
        population: 'Adults and children with CKD',
        sample_size: null,
        evidence_quality: 'guideline',
        limitations: null,
        url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/',
        license_info: 'Public guideline citation',
        attribution: 'KDIGO (HTTP 200 checked 2026-12-25)',
        verification_status: 'verified',
      },
      {
        id: 'src-gina-asthma',
        title: 'Global Strategy for Asthma Management and Prevention',
        authors: 'Global Initiative for Asthma',
        journal_or_source: 'GINA',
        identifier_type: 'OTHER',
        identifier_value: 'GINA-2024',
        publication_year: 2024,
        study_type: 'Clinical guideline',
        population: 'Global asthma patients',
        sample_size: null,
        evidence_quality: 'guideline',
        limitations: null,
        url: 'https://ginasthma.org/',
        license_info: 'Citation reference',
        attribution: 'GINA (HTTP 200 checked 2026-12-25)',
        verification_status: 'verified',
      },
      {
        id: 'src-esc-htn',
        title: 'ESC Guidelines for the Management of Elevated Blood Pressure and Hypertension',
        authors: 'European Society of Cardiology',
        journal_or_source: 'ESC / European Heart Journal',
        identifier_type: 'OTHER',
        identifier_value: 'ESC-HTN-2024',
        publication_year: 2024,
        study_type: 'Clinical guideline',
        population: 'Adult population',
        sample_size: null,
        evidence_quality: 'guideline',
        limitations: null,
        url: 'https://www.escardio.org/',
        license_info: 'Citation reference',
        attribution: 'ESC (HTTP 200 checked 2026-12-25)',
        verification_status: 'verified',
      },
    ];

    const srcStmt = db.prepare(
      `INSERT INTO scientific_sources (
        id, title, authors, journal_or_source, identifier_type, identifier_value,
        publication_year, study_type, population, sample_size, evidence_quality,
        limitations, url, license_info, attribution, verification_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of sources) {
      srcStmt.run(
        s.id, s.title, s.authors, s.journal_or_source, s.identifier_type, s.identifier_value,
        s.publication_year, s.study_type, s.population, s.sample_size, s.evidence_quality,
        s.limitations, s.url, s.license_info, s.attribution, s.verification_status, now, now
      );
    }

    // 2. Biological Entities
    const entities = [
      // Organ systems
      { id: 'sys-endocrine', type: 'organ_system', name: 'Endocrine System', name_uz: 'Endokrin tizim', ext: 'UBERON:0000949', desc: 'Hormonal regulation of metabolism and homeostasis.' },
      { id: 'sys-cardio', type: 'organ_system', name: 'Cardiovascular System', name_uz: 'Qon aylanish tizimi', ext: 'UBERON:0004535', desc: 'Heart and systemic/pulmonary vascular network.' },
      { id: 'sys-resp', type: 'organ_system', name: 'Respiratory System', name_uz: 'Nafas olish tizimi', ext: 'UBERON:0001004', desc: 'Airways and lungs responsible for gas exchange.' },
      { id: 'sys-digestive', type: 'organ_system', name: 'Digestive System', name_uz: 'Hazm tizimi', ext: 'UBERON:0001007', desc: 'Gastrointestinal tract and accessory digestive glands.' },
      { id: 'sys-renal', type: 'organ_system', name: 'Urinary System', name_uz: 'Siydik-ajratish tizimi', ext: 'UBERON:0001008', desc: 'Filtration, fluid balance, and waste excretion.' },
      { id: 'sys-nervous', type: 'organ_system', name: 'Nervous System', name_uz: 'Nerv tizimi', ext: 'UBERON:0001016', desc: 'Central and peripheral neural signaling.' },
      // Organs
      { id: 'org-pancreas', type: 'organ', name: 'Pancreas', name_uz: 'Pankreas', ext: 'UBERON:0001264', desc: 'Retroperitoneal mixed endocrine and exocrine gland (L1–L2).' },
      { id: 'org-kidneys', type: 'organ', name: 'Kidneys', name_uz: 'Buyraklar', ext: 'UBERON:0002113', desc: 'Paired filtration organs containing ~1 million nephrons each.' },
      { id: 'org-heart', type: 'organ', name: 'Heart', name_uz: 'Yurak', ext: 'UBERON:0000948', desc: 'Four-chambered muscular pump in the mediastinum.' },
      { id: 'org-lungs', type: 'organ', name: 'Lungs', name_uz: "O'pka", ext: 'UBERON:0002048', desc: 'Paired respiratory organs containing alveoli.' },
      { id: 'org-stomach', type: 'organ', name: 'Stomach', name_uz: 'Oshqozon', ext: 'UBERON:0000945', desc: 'Acidic digestive reservoir lined with gastric mucosa.' },
      { id: 'org-liver', type: 'organ', name: 'Liver', name_uz: 'Jigar', ext: 'UBERON:0002107', desc: 'Largest internal metabolic and detoxification organ.' },
      { id: 'org-vessels', type: 'organ', name: 'Blood vessels', name_uz: 'Qon tomirlar', ext: 'UBERON:0001981', desc: 'Arterial, venous, and capillary microvasculature.' },
      { id: 'org-eyes', type: 'organ', name: 'Retina / Eyes', name_uz: "Ko'zlar", ext: 'UBERON:0000966', desc: 'Visual sensory organs vulnerable to microvascular injury.' },
      // Tissues
      { id: 'tis-islets', type: 'tissue', name: 'Islets of Langerhans', name_uz: 'Langergans orolchalari', ext: 'UBERON:0000006', desc: 'Endocrine micro-organs within the pancreatic parenchyma.' },
      { id: 'tis-glomerulus', type: 'tissue', name: 'Renal Glomerulus', name_uz: 'Buyrak glomerulasi', ext: 'UBERON:0000074', desc: 'Capillary filtration tuft of the nephron.' },
      { id: 'tis-mucosa', type: 'tissue', name: 'Gastric Mucosa', name_uz: 'Oshqozon shilliq qavati', ext: 'UBERON:0001199', desc: 'Protective acid-resistant epithelial lining.' },
      { id: 'tis-bronchi', type: 'tissue', name: 'Bronchial Airway', name_uz: 'Bronxlar', ext: 'UBERON:0002185', desc: 'Smooth muscle-lined conducting airways.' },
      // Cell types
      { id: 'cell-beta', type: 'cell_type', name: 'Pancreatic Beta Cell', name_uz: 'Beta-hujayra', ext: 'CL:0000169', desc: 'Synthesizes, stores, and secretes insulin and C-peptide.' },
      { id: 'cell-podocyte', type: 'cell_type', name: 'Podocyte', name_uz: 'Podotsit', ext: 'CL:0000653', desc: 'Specialized epithelial cell maintaining the glomerular filtration barrier.' },
      { id: 'cell-parietal', type: 'cell_type', name: 'Parietal Cell', name_uz: 'Parietal hujayra', ext: 'CL:0000162', desc: 'Secretes gastric hydrochloric acid and intrinsic factor.' },
      { id: 'cell-mast', type: 'cell_type', name: 'Mast Cell', name_uz: 'Mast hujayra', ext: 'CL:0000097', desc: 'Releases histamine and leukotrienes during allergic responses.' },
      // Cellular structures
      { id: 'str-insr', type: 'cellular_structure', name: 'Insulin Receptor Complex', name_uz: 'Insulin retseptori', ext: 'GO:0005158', desc: 'Transmembrane tyrosine-kinase receptor triggering GLUT4 signaling.' },
      // Genes
      { id: 'gene-tcf7l2', type: 'gene', name: 'TCF7L2', name_uz: 'TCF7L2 geni', ext: 'HGNC:11641', desc: 'Transcription factor strongly associated with Type 2 diabetes risk.' },
      { id: 'gene-ins', type: 'gene', name: 'INS', name_uz: 'INS geni', ext: 'HGNC:6081', desc: 'Encodes preproinsulin in pancreatic beta cells.' },
      { id: 'gene-ace', type: 'gene', name: 'ACE', name_uz: 'ACE geni', ext: 'HGNC:2707', desc: 'Encodes angiotensin-converting enzyme regulating blood pressure.' },
      { id: 'gene-apol1', type: 'gene', name: 'APOL1', name_uz: 'APOL1 geni', ext: 'HGNC:618', desc: 'Risk variants linked to chronic kidney disease progression.' },
      // Proteins
      { id: 'prot-insulin', type: 'protein', name: 'Insulin', name_uz: 'Insulin oqsili', ext: 'UniProt:P01308', desc: 'Primary anabolic hormone lowering blood glucose.' },
      { id: 'prot-glut4', type: 'protein', name: 'GLUT4', name_uz: 'GLUT4 tashuvchi', ext: 'UniProt:P14672', desc: 'Insulin-regulated glucose transporter in muscle and adipose tissue.' },
      { id: 'prot-sglt2', type: 'protein', name: 'SGLT2', name_uz: 'SGLT2 tashuvchi', ext: 'UniProt:P31639', desc: 'Renal proximal tubule sodium-glucose cotransporter.' },
      // Biomarkers
      { id: 'bm-glucose', type: 'biomarker', name: 'Blood Glucose', name_uz: 'Glyukoza', ext: 'LOINC:2345-7', desc: 'Circulating plasma glucose concentration (mmol/L).' },
      { id: 'bm-hba1c', type: 'biomarker', name: 'HbA1c', name_uz: 'HbA1c', ext: 'LOINC:4548-4', desc: 'Glycated hemoglobin reflecting ~90-day mean glycemia.' },
      { id: 'bm-egfr', type: 'biomarker', name: 'eGFR', name_uz: 'eGFR', ext: 'LOINC:33914-3', desc: 'Estimated glomerular filtration rate (mL/min/1.73m²).' },
      { id: 'bm-bp', type: 'biomarker', name: 'Blood Pressure', name_uz: 'Arterial qon bosimi', ext: 'LOINC:85354-9', desc: 'Systemic systolic and diastolic arterial pressure (mmHg).' },
      // Molecular pathways
      { id: 'pw-insulin-sig', type: 'molecular_pathway', name: 'Insulin Signaling Pathway', name_uz: 'Insulin signalizatsiya yo‘li', ext: 'R-HSA-74751', desc: 'PI3K/Akt cascade driving GLUT4 translocation.' },
      { id: 'pw-raas', type: 'molecular_pathway', name: 'Renin-Angiotensin-Aldosterone System', name_uz: 'RAAT tizimi', ext: 'R-HSA-2022377', desc: 'Hormonal regulator of vascular tone and blood volume.' },
      { id: 'pw-age', type: 'molecular_pathway', name: 'AGE-RAGE Microvascular Injury', name_uz: 'AGE glikatsiya yo‘li', ext: 'KEGG:hsa04933', desc: 'Advanced glycation end-product endothelial injury cascade.' },
      // Biological processes
      { id: 'bp-gluconeogenesis', type: 'biological_process', name: 'Hepatic Gluconeogenesis', name_uz: 'Jigar glyukoneogenezi', ext: 'GO:0006094', desc: 'Endogenous glucose production stimulated by glucagon and cortisol.' },
      { id: 'bp-insulin-def', type: 'biological_process', name: 'Insulin Deficiency', name_uz: 'Insulin yetishmovchiligi', ext: 'HP:0000831', desc: 'Impaired beta-cell insulin release leading to elevated glycemia.' },
      { id: 'bp-cortisol', type: 'biological_process', name: 'Elevated Cortisol', name_uz: 'Kortizol ortishi', ext: 'HP:0003118', desc: 'Stress- or HPA-mediated cortisol excess elevating glucose.' },
      // Symptoms modeled as biological process / phenotype entities for traversal
      { id: 'sym-thirst', type: 'biological_process', name: 'Persistent Thirst (Polydipsia)', name_uz: 'Doimiy chanqoq', ext: 'HP:0001959', desc: 'Osmotic thirst reflex secondary to elevated plasma osmolality.' },
    ];

    const entStmt = db.prepare(
      `INSERT INTO biological_entities (
        id, entity_type, name, name_uz, external_id, description, status, verification_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'active', 'verified', ?, ?)`
    );
    for (const e of entities) {
      entStmt.run(e.id, e.type, e.name, e.name_uz, e.ext, e.desc, now, now);
    }

    // 3. Standardized Disease Records
    const diseases = [
      {
        id: 'diabetes',
        slug: 'diabetes-mellitus',
        official_name: 'Diabetes Mellitus',
        official_name_uz: 'Qandli diabet',
        latin_name: 'Diabetes mellitus',
        alternative_names: ['T2DM', 'Type 2 Diabetes', 'Qand kasalligi'],
        medical_terminology: ['Hyperglycemia', 'Insulin resistance', 'Glycosuria'],
        icd10_code: 'E11',
        icd11_code: '5A11',
        mondo_id: 'MONDO:0005015',
        doid: 'DOID:9351',
        category_id: 'endocrine',
        definition: 'Diabetes mellitus is a chronic metabolic disorder characterized by persistent elevated blood glucose levels due to impaired insulin secretion, peripheral insulin resistance, or both.',
        definition_uz: 'Qandli diabet — organizmda qondagi glyukoza miqdorining oshib ketishi bilan kechadigan metabolik kasallikdir.',
        classification: 'Type 1, Type 2, gestational diabetes, and monogenic subtypes (MODY).',
        etiology: 'Autoimmune beta-cell destruction (Type 1) or combined insulin resistance and progressive beta-cell dysfunction (Type 2).',
        risk_factors: 'Family history, visceral adiposity, sedentary lifestyle, hypertension, prior gestational diabetes.',
        pathogenesis: 'Decreased insulin sensitivity in liver and skeletal muscle combined with declining islet beta-cell secretory reserve.',
        pathophysiology: 'Impaired GLUT4-mediated uptake and unchecked hepatic gluconeogenesis drive chronic hyperglycemia and osmotic diuresis.',
        genetics: 'Polygenic susceptibility involving TCF7L2, KCNJ11, PPARG, and HLA-DQ loci.',
        molecular_mechanisms: 'PI3K/Akt signaling attenuation, AGE-RAGE microvascular crosslinking, and endoplasmic reticulum stress.',
        cellular_changes: 'Beta-cell apoptosis or dedifferentiation within the islets of Langerhans.',
        tissue_changes: 'Islet amyloid deposition and thickening of capillary basement membranes.',
        organ_effects: 'Pancreas, kidneys, retina, peripheral nerves, and systemic arterial vasculature.',
        symptoms: ['Doimiy chanqoq (Polydipsia)', 'Tez-tez siyish (Polyuria)', "Vazn yo'qotish", 'Charchoq va holsizlik', "Ko'rishning xiralashishi"],
        clinical_manifestations: 'Often asymptomatic early in Type 2; classic triad of polyuria, polydipsia, and weight loss in overt hyperglycemia.',
        diagnostic_methods: ['Fasting plasma glucose', 'HbA1c', '75g Oral glucose tolerance test (OGTT)', 'Urinalysis'],
        laboratory_biomarkers: ['Blood Glucose', 'HbA1c', 'C-peptide', 'Insulin', 'UACR'],
        disease_stages: ['Normoglycemia with risk factors', 'Prediabetes (HbA1c 5.7–6.4%)', 'Overt Diabetes (HbA1c ≥6.5%)', 'Complicated Diabetes'],
        complications: 'Retinopathy, nephropathy, neuropathy, and atherosclerotic cardiovascular disease.',
        treatment_approaches: ['Metformin first-line therapy', 'SGLT2 inhibitors and GLP-1 receptor agonists', 'Basal-bolus insulin for Type 1', 'Medical nutrition and CGM monitoring'],
        prevention: 'Structured weight management, physical activity (≥150 min/wk), and periodic glycemic screening.',
        prognosis: 'Substantially improved with early HbA1c, lipid, and blood pressure control.',
        publication_status: 'published',
        verification_status: 'verified',
        badge_label: 'Chronic Disease',
        badge_variant: 'pathology',
        primary_organ_id: 'pancreas',
        impact_percent: 95,
        primary_marker_label: 'Blood Glucose',
        primary_marker_value: '16.7 mmol/L',
        sources: ['src-who-diabetes-2026', 'src-nature-beta-2025', 'src-pubmed-hyperinsulinemia', 'src-grays-statpearls'],
      },
      {
        id: 'hypertension',
        slug: 'arterial-hypertension',
        official_name: 'Arterial Hypertension',
        official_name_uz: 'Arterial gipertenziya',
        latin_name: 'Hypertensio arterialis',
        alternative_names: ['High blood pressure', 'Essential hypertension'],
        medical_terminology: ['Elevated afterload', 'RAAS activation'],
        icd10_code: 'I10',
        icd11_code: 'BA00',
        mondo_id: 'MONDO:0005044',
        doid: 'DOID:10763',
        category_id: 'cardiovascular',
        definition: 'Chronic elevation of systemic arterial blood pressure ≥140/90 mmHg increasing end-organ workload.',
        definition_uz: 'Arterial qon bosimining surunkali ravishda ≥140/90 mmHg darajasida saqlanishi bilan kechadigan holat.',
        classification: 'Primary (essential) and secondary hypertension.',
        etiology: 'Multifactorial interaction of genetic predisposition, high sodium intake, and neurohormonal imbalance.',
        risk_factors: 'High dietary sodium, obesity, chronic stress, age, kidney disease.',
        pathogenesis: 'Renin-angiotensin-aldosterone system (RAAS) overactivation and impaired endothelial nitric oxide release.',
        pathophysiology: 'Increased peripheral vascular resistance raises myocardial oxygen demand and arterial wall stiffness.',
        genetics: 'ACE and AGT gene polymorphisms contribute modestly to polygenic risk.',
        molecular_mechanisms: 'Angiotensin II–driven vasoconstriction and oxidative vascular remodeling.',
        cellular_changes: 'Increased vascular smooth muscle Ca²⁺ signaling and endothelial dysfunction.',
        tissue_changes: 'Arteriolar wall hypertrophy and myocardial fibrosis.',
        organ_effects: 'Heart (left ventricle), renal arteries, cerebral vessels, and retina.',
        symptoms: ["Ensa sohasida bosh og'rig'i", 'Bosh aylanishi', "Jismoniy zo'riqishda nafas qisishi", 'Tez charchash'],
        clinical_manifestations: 'Frequently silent until target-organ damage develops.',
        diagnostic_methods: ['Ambulatory blood pressure monitoring (ABPM)', 'ECG', 'Echocardiography'],
        laboratory_biomarkers: ['Blood Pressure', 'Renin/Aldosterone ratio', 'eGFR'],
        disease_stages: ['Elevated BP', 'Stage 1 Hypertension', 'Stage 2 Hypertension', 'Hypertensive organ damage'],
        complications: 'LV hypertrophy, ischemic stroke, myocardial infarction, nephrosclerosis.',
        treatment_approaches: ['ACE inhibitors or ARBs', 'Calcium channel blockers', 'Thiazide-like diuretics', 'DASH dietary sodium restriction'],
        prevention: 'Sodium <5 g/day, regular aerobic exercise, healthy body weight.',
        prognosis: 'Control of blood pressure reduces major cardiovascular events substantially.',
        publication_status: 'published',
        verification_status: 'verified',
        badge_label: 'Cardiovascular',
        badge_variant: 'caution',
        primary_organ_id: 'heart',
        impact_percent: 84,
        primary_marker_label: 'Blood Pressure',
        primary_marker_value: '162/98 mmHg',
        sources: ['src-esc-htn'],
      },
      {
        id: 'asthma',
        slug: 'bronchial-asthma',
        official_name: 'Bronchial Asthma',
        official_name_uz: 'Bronxial astma',
        latin_name: 'Asthma bronchiale',
        alternative_names: ['Allergic asthma', 'Reactive airway disease'],
        medical_terminology: ['Bronchospasm', 'Airway hyperresponsiveness'],
        icd10_code: 'J45',
        icd11_code: 'CA23',
        mondo_id: 'MONDO:0004979',
        doid: 'DOID:2841',
        category_id: 'respiratory',
        definition: 'Chronic inflammatory disorder of the conducting airways characterized by variable expiratory airflow limitation.',
        definition_uz: "Nafas yo'llarining surunkali yallig'lanishi va qaytariluvchi bronxospazm bilan kechadigan kasallik.",
        classification: 'Allergic (IgE-mediated), eosinophilic, and non-allergic phenotypes.',
        etiology: 'Genetic predisposition combined with allergen, viral, or environmental triggers.',
        risk_factors: 'Atopy, allergic rhinitis, urban air pollution, family history.',
        pathogenesis: 'Type 2 cytokine cascade (IL-4, IL-5, IL-13) and IgE-mediated mast cell activation.',
        pathophysiology: 'Smooth muscle constriction, mucosal edema, and mucus plugging narrow bronchi.',
        genetics: 'ORMDL3 and IL33 loci associated with airway hyperreactivity.',
        molecular_mechanisms: 'Mast cell histamine, leukotriene, and eosinophil degranulation pathways.',
        cellular_changes: 'Eosinophilic infiltration and goblet cell hyperplasia.',
        tissue_changes: 'Subepithelial basement membrane thickening and airway remodeling.',
        organ_effects: 'Bronchi and alveolar gas exchange efficiency.',
        symptoms: ['Hushtaksimon nafas chiqarish', "Tungi quruq yo'tal", "Ko'krak qafasida siqilish", 'Nafas qisishi'],
        clinical_manifestations: 'Episodic wheeze and dyspnea often worse at night or after exercise.',
        diagnostic_methods: ['Spirometry (FEV1/FVC)', 'FeNO testing', 'Allergen IgE panel'],
        laboratory_biomarkers: ['FEV1/FVC', 'Blood Eosinophils', 'FeNO', 'Total IgE'],
        disease_stages: ['Intermittent', 'Mild persistent', 'Moderate persistent', 'Severe persistent'],
        complications: 'Status asthmaticus, airway remodeling, chronic hypoxemia.',
        treatment_approaches: ['Inhaled corticosteroids (ICS)', 'Beta-2 agonist bronchodilators', 'Biologics targeting IL-5/IgE in severe disease'],
        prevention: 'Trigger avoidance and adherence to controller therapy.',
        prognosis: 'Well controlled in the majority of patients with regular ICS therapy.',
        publication_status: 'published',
        verification_status: 'verified',
        badge_label: 'Inflammatory',
        badge_variant: 'caution',
        primary_organ_id: 'lungs',
        impact_percent: 78,
        primary_marker_label: 'FEV1 / FVC',
        primary_marker_value: '64%',
        sources: ['src-gina-asthma'],
      },
      {
        id: 'ckd',
        slug: 'chronic-kidney-disease',
        official_name: 'Chronic Kidney Disease',
        official_name_uz: 'Surunkali buyrak kasalligi',
        latin_name: 'Morbus renum chronicus',
        alternative_names: ['CKD', 'Chronic renal failure'],
        medical_terminology: ['Glomerulosclerosis', 'Albuminuria'],
        icd10_code: 'N18',
        icd11_code: 'GB61',
        mondo_id: 'MONDO:0005300',
        doid: 'DOID:784',
        category_id: 'renal',
        definition: 'Abnormalities of kidney structure or function (eGFR <60 mL/min/1.73m² or albuminuria) present for ≥3 months.',
        definition_uz: 'Buyraklar filtrlash funksiyasining (eGFR) 3 oydan ortiq pasayishi va tuzilmasining shikastlanishi.',
        classification: 'Stages G1–G5 stratified by albuminuria A1–A3.',
        etiology: 'Diabetic nephropathy, sustained hypertension, glomerulonephritis.',
        risk_factors: 'Diabetes mellitus, hypertension, age, APOL1 risk variants.',
        pathogenesis: 'Hyperfiltration injury leading to podocyte detachment and progressive nephron loss.',
        pathophysiology: 'Impaired clearance accumulates uremic solutes and disrupts fluid/electrolyte balance.',
        genetics: 'APOL1 and polygenic susceptibility loci.',
        molecular_mechanisms: 'TGF-β1 fibrotic signaling and RAAS-driven intraglomerular hypertension.',
        cellular_changes: 'Podocyte effacement and mesangial matrix expansion.',
        tissue_changes: 'Tubulointerstitial fibrosis and glomerulosclerosis.',
        organ_effects: 'Kidneys and secondary cardiovascular stress.',
        symptoms: ['Shishlar (yuz va oyoqlarda)', 'Qon bosimi oshishi', 'Tungi siyish', 'Umumiy holsizlik'],
        clinical_manifestations: 'Often silent until stage G3b–G4.',
        diagnostic_methods: ['eGFR calculation', 'Urine albumin-to-creatinine ratio (UACR)', 'Renal ultrasound'],
        laboratory_biomarkers: ['eGFR', 'Creatinine', 'UACR'],
        disease_stages: ['G1–G2', 'G3a', 'G3b', 'G4', 'G5 (Kidney failure)'],
        complications: 'Anemia, mineral bone disease, cardiovascular mortality, ESKD.',
        treatment_approaches: ['SGLT2 inhibitors for nephroprotection', 'ACEi/ARB blockade', 'Blood pressure and glycemic control'],
        prevention: 'Annual UACR/eGFR screening in diabetes and hypertension.',
        prognosis: 'Modern SGLT2 and RAAS therapies substantially slow progression.',
        publication_status: 'published',
        verification_status: 'verified',
        badge_label: 'Progressive',
        badge_variant: 'pathology',
        primary_organ_id: 'kidneys',
        impact_percent: 88,
        primary_marker_label: 'eGFR Rate',
        primary_marker_value: '42 mL/min',
        sources: ['src-kdigo-ckd'],
      },
      {
        id: 'gastritis',
        slug: 'chronic-gastritis',
        official_name: 'Chronic Gastritis',
        official_name_uz: 'Surunkali gastrit',
        latin_name: 'Gastritis chronica',
        alternative_names: ['H. pylori gastritis', 'Mucosal gastritis'],
        medical_terminology: ['Epigastric inflammation', 'Erosive gastropathy'],
        icd10_code: 'K29',
        icd11_code: 'DA42',
        mondo_id: 'MONDO:0005310',
        doid: 'DOID:4029',
        category_id: 'gastrointestinal',
        definition: 'Chronic inflammatory injury of the gastric mucosa weakening epithelial acid defense.',
        definition_uz: "Oshqozon shilliq qavatining yallig'lanishi va himoya barerining zaiflashishi.",
        classification: 'H. pylori–associated, autoimmune, and NSAID/chemical-induced gastritis.',
        etiology: 'Helicobacter pylori infection, prolonged NSAID use, autoimmune antibodies.',
        risk_factors: 'H. pylori exposure, NSAIDs, heavy alcohol use, smoking.',
        pathogenesis: 'Prostaglandin E2 depletion and bacterial toxin–induced epithelial damage.',
        pathophysiology: 'Imbalanced acid-mucus barrier permits focal mucosal erosion.',
        genetics: null,
        molecular_mechanisms: 'CagA/VacA activation of mucosal NF-κB signaling and COX-1 suppression.',
        cellular_changes: 'Chronic lymphocytic/neutrophilic mucosal infiltrate.',
        tissue_changes: 'Glandular atrophy or intestinal metaplasia in prolonged disease.',
        organ_effects: 'Stomach mucosa and proximal duodenum.',
        symptoms: ["Epigastral sohada og'riq", "Ko'ngil aynishi", "Ovqatdan keyingi og'irlik"],
        clinical_manifestations: 'Dyspeptic discomfort improved or aggravated by meals.',
        diagnostic_methods: ['Upper GI endoscopy', 'H. pylori stool antigen / breath test', 'Pepsinogen panel'],
        laboratory_biomarkers: ['Pepsinogen I/II', 'Gastrin', 'H. pylori IgG'],
        disease_stages: ['Superficial inflammation', 'Erosive gastritis', 'Atrophic gastritis'],
        complications: 'Peptic ulcer disease, vitamin B12 deficiency anemia.',
        treatment_approaches: ['Proton pump inhibitors (PPI)', 'H. pylori eradication regimen', 'Discontinuation of offending NSAIDs'],
        prevention: 'Avoid chronic unnecessary NSAID use and treat H. pylori promptly.',
        prognosis: 'Favorable with targeted eradication and mucosal healing.',
        publication_status: 'published',
        verification_status: 'reviewed',
        badge_label: 'Mucosal',
        badge_variant: 'normal',
        primary_organ_id: 'stomach',
        impact_percent: 66,
        primary_marker_label: 'Gastric pH',
        primary_marker_value: '1.8',
        sources: ['src-grays-statpearls'],
      },
    ];

    const disStmt = db.prepare(
      `INSERT INTO diseases (
        id, slug, official_name, official_name_uz, latin_name, alternative_names, medical_terminology,
        icd10_code, icd11_code, mondo_id, doid, category_id,
        definition, definition_uz, classification, etiology, risk_factors, pathogenesis, pathophysiology,
        genetics, molecular_mechanisms, cellular_changes, tissue_changes, organ_effects,
        symptoms, clinical_manifestations, diagnostic_methods, laboratory_biomarkers, disease_stages,
        complications, treatment_approaches, prevention, prognosis,
        publication_status, verification_status, badge_label, badge_variant,
        primary_organ_id, impact_percent, primary_marker_label, primary_marker_value,
        source_metadata, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?
      )`
    );

    const dsStmt = db.prepare(
      'INSERT OR IGNORE INTO disease_sources (disease_id, source_id, note) VALUES (?, ?, ?)'
    );

    for (const d of diseases) {
      disStmt.run(
        d.id, d.slug, d.official_name, d.official_name_uz, d.latin_name,
        JSON.stringify(d.alternative_names), JSON.stringify(d.medical_terminology),
        d.icd10_code, d.icd11_code, d.mondo_id, d.doid, d.category_id,
        d.definition, d.definition_uz, d.classification, d.etiology, d.risk_factors, d.pathogenesis, d.pathophysiology,
        d.genetics, d.molecular_mechanisms, d.cellular_changes, d.tissue_changes, d.organ_effects,
        JSON.stringify(d.symptoms), d.clinical_manifestations, JSON.stringify(d.diagnostic_methods),
        JSON.stringify(d.laboratory_biomarkers), JSON.stringify(d.disease_stages),
        d.complications, JSON.stringify(d.treatment_approaches), d.prevention, d.prognosis,
        d.publication_status, d.verification_status, d.badge_label, d.badge_variant,
        d.primary_organ_id, d.impact_percent, d.primary_marker_label, d.primary_marker_value,
        JSON.stringify({ origin: 'baseline_seed', notes: 'Initial documented AVITSENNA II dataset' }),
        now, now
      );
      for (const sid of d.sources) {
        dsStmt.run(d.id, sid, 'Linked reference');
      }
      syncDiseaseFts(db, d.id);
    }

    // 4. Biological Relationships backing the Biological Search Tree & Anatomy views
    const rels = [
      // Diabetes pathway (matches original Stitch Biological Search Tree!)
      { id: 'rel-1', sk: 'entity', sid: 'bm-glucose', tk: 'entity', tid: 'bp-insulin-def', type: 'associated_with', mode: 'direct', conf: 94, ev: 'confirmed', src: 'src-nature-beta-2025', note: 'Beta-cell dysfunction and GLUT4 transport decline.' },
      { id: 'rel-2', sk: 'entity', sid: 'bm-glucose', tk: 'entity', tid: 'bp-cortisol', type: 'associated_with', mode: 'indirect', conf: 61, ev: 'moderate', src: 'src-pubmed-hyperinsulinemia', note: 'Stress or HPA-driven hepatic gluconeogenesis.' },
      { id: 'rel-3', sk: 'entity', sid: 'bp-insulin-def', tk: 'entity', tid: 'tis-islets', type: 'affects', mode: 'direct', conf: 92, ev: 'confirmed', src: 'src-nature-beta-2025', note: 'Loss of functional islet beta-cell mass.' },
      { id: 'rel-4', sk: 'entity', sid: 'bp-insulin-def', tk: 'entity', tid: 'pw-age', type: 'causes', mode: 'indirect', conf: 82, ev: 'confirmed', src: 'src-who-diabetes-2026', note: 'Advanced glycation end-product microvascular injury.' },
      { id: 'rel-5', sk: 'entity', sid: 'bp-cortisol', tk: 'entity', tid: 'bp-gluconeogenesis', type: 'activates', mode: 'direct', conf: 78, ev: 'moderate', src: 'src-pubmed-hyperinsulinemia', note: 'Cortisol upregulates hepatic PEPCK.' },
      { id: 'rel-6', sk: 'entity', sid: 'tis-islets', tk: 'disease', tid: 'diabetes', type: 'causes', mode: 'direct', conf: 95, ev: 'confirmed', src: 'src-who-diabetes-2026', note: 'Primary pathology of diabetes mellitus.' },
      { id: 'rel-7', sk: 'entity', sid: 'pw-age', tk: 'disease', tid: 'ckd', type: 'complication', mode: 'indirect', conf: 85, ev: 'confirmed', src: 'src-kdigo-ckd', note: 'Diabetic microvascular nephropathy complication.' },
      { id: 'rel-8', sk: 'disease', sid: 'diabetes', tk: 'entity', tid: 'org-pancreas', type: 'affects', mode: 'direct', conf: 95, ev: 'confirmed', src: 'src-grays-statpearls', note: 'Beta-cell injury in pancreas.' },
      { id: 'rel-9', sk: 'disease', sid: 'diabetes', tk: 'entity', tid: 'org-kidneys', type: 'affects', mode: 'indirect', conf: 82, ev: 'confirmed', src: 'src-kdigo-ckd', note: 'Hyperfiltration and nephropathy risk.' },
      { id: 'rel-10', sk: 'disease', sid: 'diabetes', tk: 'entity', tid: 'org-vessels', type: 'affects', mode: 'indirect', conf: 88, ev: 'confirmed', src: 'src-who-diabetes-2026', note: 'Micro- and macrovascular injury.' },
      { id: 'rel-11', sk: 'disease', sid: 'diabetes', tk: 'entity', tid: 'org-eyes', type: 'affects', mode: 'indirect', conf: 79, ev: 'confirmed', src: 'src-who-diabetes-2026', note: 'Retinal microvascular changes.' },
      { id: 'rel-12', sk: 'disease', sid: 'diabetes', tk: 'entity', tid: 'bm-hba1c', type: 'associated_with', mode: 'direct', conf: 97, ev: 'confirmed', src: 'src-who-diabetes-2026', note: 'Long-term 3-month glycemic index.' },
      { id: 'rel-13', sk: 'disease', sid: 'diabetes', tk: 'entity', tid: 'sym-thirst', type: 'causes', mode: 'direct', conf: 90, ev: 'confirmed', src: 'src-who-diabetes-2026', note: 'Osmotic diuresis drives polydipsia.' },
      // Structural hierarchy links
      { id: 'rel-14', sk: 'entity', sid: 'org-pancreas', tk: 'entity', tid: 'tis-islets', type: 'contains', mode: 'direct', conf: 100, ev: 'confirmed', src: 'src-grays-statpearls', note: 'Islets form 1–2% of pancreatic mass.' },
      { id: 'rel-15', sk: 'entity', sid: 'tis-islets', tk: 'entity', tid: 'cell-beta', type: 'contains', mode: 'direct', conf: 100, ev: 'confirmed', src: 'src-grays-statpearls', note: 'Insulin-producing beta cells.' },
      { id: 'rel-16', sk: 'entity', sid: 'gene-ins', tk: 'entity', tid: 'prot-insulin', type: 'encodes', mode: 'direct', conf: 100, ev: 'confirmed', src: 'src-nature-beta-2025', note: 'INS encodes preproinsulin.' },
      { id: 'rel-17', sk: 'entity', sid: 'prot-insulin', tk: 'entity', tid: 'pw-insulin-sig', type: 'participates_in', mode: 'direct', conf: 99, ev: 'confirmed', src: 'src-nature-beta-2025', note: 'Activates INSR/PI3K/Akt signaling.' },
      { id: 'rel-18', sk: 'entity', sid: 'gene-tcf7l2', tk: 'disease', tid: 'diabetes', type: 'associated_with', mode: 'indirect', conf: 76, ev: 'confirmed', src: 'src-nature-beta-2025', note: 'Strongest common genetic risk locus for T2D.' },
      { id: 'rel-19', sk: 'entity', sid: 'prot-glut4', tk: 'entity', tid: 'pw-insulin-sig', type: 'participates_in', mode: 'direct', conf: 95, ev: 'confirmed', src: 'src-nature-beta-2025', note: 'Mediates peripheral glucose uptake.' },
      { id: 'rel-20', sk: 'entity', sid: 'prot-sglt2', tk: 'entity', tid: 'org-kidneys', type: 'participates_in', mode: 'direct', conf: 95, ev: 'confirmed', src: 'src-kdigo-ckd', note: 'Proximal tubule glucose reabsorption.' },
      // Other diseases
      { id: 'rel-21', sk: 'disease', sid: 'hypertension', tk: 'entity', tid: 'org-heart', type: 'affects', mode: 'direct', conf: 94, ev: 'confirmed', src: 'src-esc-htn', note: 'Left ventricular concentric hypertrophy.' },
      { id: 'rel-22', sk: 'disease', sid: 'hypertension', tk: 'entity', tid: 'pw-raas', type: 'associated_with', mode: 'direct', conf: 90, ev: 'confirmed', src: 'src-esc-htn', note: 'Neurohormonal vasoconstriction.' },
      { id: 'rel-23', sk: 'disease', sid: 'hypertension', tk: 'entity', tid: 'bm-bp', type: 'associated_with', mode: 'direct', conf: 98, ev: 'confirmed', src: 'src-esc-htn', note: 'Primary diagnostic measurement.' },
      { id: 'rel-24', sk: 'disease', sid: 'ckd', tk: 'entity', tid: 'org-kidneys', type: 'affects', mode: 'direct', conf: 98, ev: 'confirmed', src: 'src-kdigo-ckd', note: 'Glomerular basement injury.' },
      { id: 'rel-25', sk: 'disease', sid: 'ckd', tk: 'entity', tid: 'bm-egfr', type: 'associated_with', mode: 'direct', conf: 97, ev: 'confirmed', src: 'src-kdigo-ckd', note: 'Staging criterion G1–G5.' },
      { id: 'rel-26', sk: 'entity', sid: 'gene-apol1', tk: 'disease', tid: 'ckd', type: 'associated_with', mode: 'indirect', conf: 74, ev: 'confirmed', src: 'src-kdigo-ckd', note: 'Genetic risk modifier for CKD.' },
      { id: 'rel-27', sk: 'disease', sid: 'asthma', tk: 'entity', tid: 'org-lungs', type: 'affects', mode: 'direct', conf: 96, ev: 'confirmed', src: 'src-gina-asthma', note: 'Chronic airway hyperresponsiveness.' },
      { id: 'rel-28', sk: 'disease', sid: 'asthma', tk: 'entity', tid: 'tis-bronchi', type: 'affects', mode: 'direct', conf: 94, ev: 'confirmed', src: 'src-gina-asthma', note: 'Bronchospasm and mucosal edema.' },
      { id: 'rel-29', sk: 'disease', sid: 'gastritis', tk: 'entity', tid: 'org-stomach', type: 'affects', mode: 'direct', conf: 93, ev: 'reviewed' as unknown as string, src: 'src-grays-statpearls', note: 'Mucosal barrier inflammation.' },
      { id: 'rel-30', sk: 'disease', sid: 'gastritis', tk: 'entity', tid: 'tis-mucosa', type: 'affects', mode: 'direct', conf: 92, ev: 'confirmed', src: 'src-grays-statpearls', note: 'Epithelial erosion.' },
      // Contradictory link example
      { id: 'rel-31', sk: 'entity', sid: 'bm-glucose', tk: 'entity', tid: 'pw-insulin-sig', type: 'associated_with', mode: 'indirect', conf: 42, ev: 'contradictory', src: 'src-pubmed-hyperinsulinemia', note: 'Some cohorts report hyperinsulinemia preceding hyperglycemia.' },
    ];

    const relStmt = db.prepare(
      `INSERT INTO biological_relationships (
        id, source_kind, source_id, target_kind, target_id, relationship_type,
        effect_mode, confidence_score, evidence_class, scientific_source_id,
        evidence_note, verification_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const unconfirmedSourceIds = new Set([
      'src-nature-beta-2025',
      'src-pubmed-hyperinsulinemia',
      'src-grays-statpearls',
    ]);
    for (const r of rels) {
      const relVerif =
        r.ev === 'contradictory' || r.src === 'src-pubmed-hyperinsulinemia'
          ? 'disputed'
          : unconfirmedSourceIds.has(r.src)
          ? 'unreviewed'
          : 'verified';
      const relEv =
        r.ev === 'reviewed'
          ? 'moderate'
          : r.ev === 'confirmed' && unconfirmedSourceIds.has(r.src)
          ? 'moderate'
          : r.ev;
      relStmt.run(
        r.id, r.sk, r.sid, r.tk, r.tid, r.type,
        r.mode, r.conf, relEv, r.src,
        r.note, relVerif, now, now
      );
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  seedPhase1ExtensionData(db);
}

export function seedPhase1ExtensionData(db: DatabaseSync) {
  const now = new Date().toISOString();

  // 1) 2D Anatomy Assets (provenance records for existing locally generated biomedical illustrations)
  const assetStmt = db.prepare(
    `INSERT OR IGNORE INTO anatomy_assets (
      id, entity_id, disease_id, title, title_uz, asset_kind, view_side, change_role,
      image_url, source_name, author_org, license, attribution_url,
      scientific_note_uz, scientific_note_en, is_uploaded, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'system-seed', ?, ?)`
  );

  const anatomySeeds = [
    {
      id: 'anat-full-normal',
      entity_id: null,
      disease_id: null,
      title: 'Human Full-Body 2D Reference Atlas (Normal)',
      title_uz: "Inson tanasining 2D referens atlasi (Sog'lom)",
      asset_kind: 'full_body',
      view_side: 'front',
      change_role: 'reference',
      image_url: '/src/assets/images/anatomy_full_body_1798095496159.jpg',
      source_name: 'AVITSENNA II Internal Scientific Illustration',
      author_org: 'AVITSENNA II Project (Local Generated Asset)',
      license: 'Open Project Asset (CC BY 4.0 compatible)',
      note_uz: "Sog'lom inson organizmining umumiy 2D topografik referens tasviri. Klinik tashxis uchun emas, biologik o'rganish uchun.",
      note_en: 'General 2D topographical reference illustration of normal human anatomy.',
    },
    {
      id: 'anat-full-pathology',
      entity_id: null,
      disease_id: 'diabetes',
      title: 'Human Full-Body 2D Systemic Impact (Pathology Comparison)',
      title_uz: "Inson tanasida tizimli patologik ta'sir (Taqqoslash)",
      asset_kind: 'comparison_pathology',
      view_side: 'pathology',
      change_role: 'secondary',
      image_url: '/src/assets/images/anatomy_full_body_pathology_1798095495044.jpg',
      source_name: 'AVITSENNA II Internal Scientific Illustration',
      author_org: 'AVITSENNA II Project (Local Generated Asset)',
      license: 'Open Project Asset (CC BY 4.0 compatible)',
      note_uz: "Birlamchi va ikkilamchi a'zo ta'sirlarini sog'lom model bilan vizual taqqoslash uchun 2D sxema.",
      note_en: '2D visual comparison overlay illustrating primary and secondary systemic involvement.',
    },
    {
      id: 'anat-pancreas-callout',
      entity_id: 'org-pancreas',
      disease_id: 'diabetes',
      title: 'Pancreas Macro 2D Reference',
      title_uz: "Me'da osti bezi (Pankreas) 2D tasviri",
      asset_kind: 'organ',
      view_side: 'front',
      change_role: 'primary',
      image_url: '/src/assets/images/pancreas_callout_1798095496965.jpg',
      source_name: 'AVITSENNA II Internal Scientific Illustration',
      author_org: 'AVITSENNA II Project (Local Generated Asset)',
      license: 'Open Project Asset (CC BY 4.0 compatible)',
      note_uz: "Endokrin (Langergans orolchalari) va ekzokrin tuzilishiga ega birlamchi metabolik organ.",
      note_en: 'Primary metabolic organ housing endocrine islets of Langerhans and exocrine acini.',
    },
    {
      id: 'anat-cellular-insulin',
      entity_id: 'cell-beta',
      disease_id: 'diabetes',
      title: 'Beta-Cell & Insulin Receptor Signaling (2D Illustration)',
      title_uz: "Beta-hujayra va insulin retseptori signali (2D)",
      asset_kind: 'cell',
      view_side: 'healthy',
      change_role: 'primary',
      image_url: '/src/assets/images/cellular_insulin_1798095497939.jpg',
      source_name: 'AVITSENNA II Internal Scientific Illustration',
      author_org: 'AVITSENNA II Project (Local Generated Asset)',
      license: 'Open Project Asset (CC BY 4.0 compatible)',
      note_uz: "Hujayra darajasidagi insulin sekretsiyasi va INSR/GLUT4 signal yo'li sxemasi.",
      note_en: 'Cellular-scale diagram illustrating insulin secretion and receptor-mediated uptake.',
    },
    {
      id: 'anat-molecular-dna',
      entity_id: 'gene-tcf7l2',
      disease_id: 'diabetes',
      title: 'DNA & Molecular Mechanism 2D Illustration',
      title_uz: "DNK va molekulyar mexanizmlar (2D)",
      asset_kind: 'tissue',
      view_side: 'front',
      change_role: 'reference',
      image_url: '/src/assets/images/molecular_dna_1798095498244.jpg',
      source_name: 'AVITSENNA II Internal Scientific Illustration',
      author_org: 'AVITSENNA II Project (Local Generated Asset)',
      license: 'Open Project Asset (CC BY 4.0 compatible)',
      note_uz: "Genetik xavf lokuslari va molekulyar transkripsiya mexanizmlarini tushuntiruvchi sxema.",
      note_en: 'Illustrative diagram representing genetic loci and molecular transcription pathways.',
    },
  ];

  for (const a of anatomySeeds) {
    assetStmt.run(
      a.id, a.entity_id, a.disease_id, a.title, a.title_uz,
      a.asset_kind, a.view_side, a.change_role, a.image_url,
      a.source_name, a.author_org, a.license, null,
      a.note_uz, a.note_en, now, now
    );
  }

  // 2) Honest Clinical Dataset Catalog (0 imported records until legitimate datasets are uploaded!)
  const dsStmt = db.prepare(
    `INSERT OR IGNORE INTO clinical_datasets (
      id, slug, name, data_origin_type, source_name, source_url, license, terms_summary,
      dataset_version, access_status, deidentification_status, estimated_available_records,
      imported_record_count, imported_observation_count, notes_uz, notes_en, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, 'system-seed', ?, ?)`
  );

  const clinicalCatalog = [
    {
      id: 'ds-synthea',
      slug: 'synthea',
      name: 'Synthea Synthetic Patient Population',
      origin: 'synthetic',
      source: 'MITRE Corporation / Synthea',
      url: 'https://synthetichealth.github.io/synthea/',
      license: 'Apache 2.0',
      terms: 'Ochiq sintetik bemor generatori. Haqiqiy bemorlar mavjud emas — hech qachon real klinik ma’lumot sifatida ko‘rsatilmaydi.',
      version: 'v3.x (generator)',
      access: 'open_synthetic_generator',
      deid: 'Fully synthetic (no real individuals)',
      est: 1000000,
      noteUz: "CSV/FHIR formatida millionlab sintetik bemor yozuvlarini generatsiya qilib, tizim yuklamasi va algoritmlarni sinash uchun mos.",
      noteEn: 'Open-source synthetic EHR generator useful for stress testing pipelines without patient privacy risk.',
    },
    {
      id: 'ds-mimic-iv',
      slug: 'mimic-iv',
      name: 'MIMIC-IV Clinical Database',
      origin: 'real_deidentified',
      source: 'MIT Laboratory for Computational Physiology / PhysioNet',
      url: 'https://physionet.org/content/mimiciv/',
      license: 'PhysioNet Credentialed Health Data License 1.5.0',
      terms: 'Ro‘yxatdan o‘tish, CITI etika kursi va DUA shartnomasi talab etiladi. Qayta tarqatish taqiqlanadi.',
      version: 'v3.1 (2024)',
      access: 'credentialed_physionet',
      deid: 'HIPAA Safe Harbor de-identified',
      est: 364627,
      noteUz: "Haqiqiy de-identifikatsiyalangan kasalxona ma’lumotlari. Litsenziya tufayli avtomatik yuklanmaydi — faqat ruxsatnoma olgan foydalanuvchi lokal import qilishi mumkin.",
      noteEn: 'Credentialed real de-identified EHR database; requires PhysioNet DUA and must not be redistributed.',
    },
    {
      id: 'ds-mimic-iv-ed',
      slug: 'mimic-iv-ed',
      name: 'MIMIC-IV-ED Emergency Department',
      origin: 'real_deidentified',
      source: 'PhysioNet / MIT LCP',
      url: 'https://physionet.org/content/mimic-iv-ed/',
      license: 'PhysioNet Credentialed Health Data License 1.5.0',
      terms: 'PhysioNet DUA talab etiladi. Qayta identifikatsiya urinishlari taqiqlanadi.',
      version: 'v2.2',
      access: 'credentialed_physionet',
      deid: 'HIPAA Safe Harbor de-identified',
      est: 425087,
      noteUz: "Tez yordam bo‘limi kuzatuvlari, triaj va asosiy belgilar. Faqat rasmiy ruxsatnoma asosida import qilinadi.",
      noteEn: 'Emergency department stays and triage observations; credentialed access required.',
    },
    {
      id: 'ds-eicu-crd',
      slug: 'eicu-crd',
      name: 'eICU Collaborative Research Database',
      origin: 'real_deidentified',
      source: 'Philips / MIT LCP / PhysioNet',
      url: 'https://physionet.org/content/eicu-crd/',
      license: 'PhysioNet Credentialed Health Data License 1.5.0',
      terms: 'PhysioNet credentialed kirish va CITI sertifikati talab etiladi.',
      version: 'v2.0',
      access: 'credentialed_physionet',
      deid: 'De-identified multi-center ICU records',
      est: 200859,
      noteUz: "Ko‘p markazli reanimatsiya bo‘limlari bo‘yicha de-identifikatsiyalangan klinik yozuvlar.",
      noteEn: 'Multi-center ICU de-identified cohort; requires PhysioNet credentialing.',
    },
    {
      id: 'ds-physionet-open',
      slug: 'physionet-open-demo',
      name: 'PhysioNet Open-Access Demo / Biomarker Subsets',
      origin: 'biomarker_lab',
      source: 'PhysioNet',
      url: 'https://physionet.org/about/database/',
      license: 'ODC-By / CC BY 4.0 (varies per subset)',
      terms: 'Har bir alohida dataset litsenziyasini tekshiring va manba muallifini ko‘rsating.',
      version: 'Ongoing',
      access: 'open_access_subset',
      deid: 'De-identified open-access samples',
      est: 10000,
      noteUz: "Ochiq kirish huquqiga ega kichikroq namunaviy va fiziologik signal to‘plamlari.",
      noteEn: 'Openly accessible sample EHR and physiological waveform subsets.',
    },
  ];

  for (const ds of clinicalCatalog) {
    dsStmt.run(
      ds.id, ds.slug, ds.name, ds.origin, ds.source, ds.url, ds.license, ds.terms,
      ds.version, ds.access, ds.deid, ds.est, ds.noteUz, ds.noteEn, now, now
    );
  }

  // 3) Simulation Scale-Chain Models
  const simStmt = db.prepare(
    `INSERT OR IGNORE INTO simulation_models (
      id, slug, name_uz, name_en, scale_chain, disease_id, evidence_status,
      scientific_basis_uz, scientific_basis_en, limitations_uz, limitations_en,
      parameters_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  simStmt.run(
    'sim-glucose-insulin',
    'glucose-insulin-homeostasis',
    'Glyukoza–Insulin Gomeostaz Modeli',
    'Glucose–Insulin Homeostasis Model',
    JSON.stringify(['Molekula (INS / GLUT4)', 'Hujayra (Beta-hujayra)', "To'qima (Langergans orolchalari)", "Organ (Pankreas / Jigar)", 'Organ tizimi (Endokrin)', 'Butun organizm (Glikemiya)']),
    'diabetes',
    'educational_model',
    "Minimal model konsepsiyasi va klinik metabolik fiziologiya qonuniyatlariga asoslangan o'quv-tadqiqot simulyatsiyasi.",
    'Educational compartmental dynamics informed by established glycemic physiology.',
    "Bu simulyatsiya individual klinik davolash yoki dori dozasini tanlash uchun mo‘ljallanmagan; tasdiqlangan klinik sinov natijasi emas.",
    'Not calibrated to an individual patient and not a substitute for clinical care or validated clinical trial evidence.',
    JSON.stringify(['Uglevod miqdori (g)', 'Insulin sezuvchanligi (%)', 'Jismoniy faollik (min)', 'Terapiya koeffitsienti']),
    now,
    now
  );

  simStmt.run(
    'sim-raas-bp',
    'raas-blood-pressure',
    'RAAS va Qon Bosimi Modeli (Rejalashtirilgan)',
    'RAAS & Blood Pressure Model (Scaffold)',
    JSON.stringify(['Molekula (Renin / Angiotensin II)', 'Hujayra (Endoteliy / Jukstaglomerulyar)', "To'qima (Tomir devori)", 'Organ (Buyrak / Yurak)', 'Organ tizimi (Yurak-qon tomir)', 'Butun organizm (Arterial bosim)']),
    'hypertension',
    'experimental',
    "Buyrak–yurak–tomir o'qi bo'yicha eksperimental konseptual bog'lanish xaritasi.",
    'Conceptual scaffold connecting renal-vascular signaling to systemic blood pressure.',
    "Hozircha yetarli ilmiy ma’lumot va kalibrlangan tenglamalar to‘plami yuklanmagan.",
    'Calibrated differential equations are not yet loaded; conceptual only.',
    JSON.stringify(['Natriy iste’moli', 'Renin faolligi', 'Tomir qarshiligi']),
    now,
    now
  );

  // 4) Default honest Open-Source / Tirikchilik.uz settings (empty URL until admin configures verified link)
  const setStmt = db.prepare(
    `INSERT OR IGNORE INTO site_settings (key, value, updated_by, updated_at) VALUES (?, ?, 'system-seed', ?)`
  );
  setStmt.run('donation_url', '', now);
  setStmt.run('donation_verified', 'false', now);
  setStmt.run(
    'donation_note_uz',
    "AVITSENNA II mustaqil va ochiq bilimlar platformasidir. Barcha asosiy imkoniyatlar bepul. Ixtiyoriy yordam serverlar, ochiq datasetlar va ilmiy tarjimani rivojlantirishga sarflanadi.",
    now
  );
}

