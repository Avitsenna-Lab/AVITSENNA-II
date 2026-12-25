import type {
  DiagnosticModalData,
  DiseaseProfile,
  LocalizedText,
  OrganDetail,
  OrganSystem,
  QuizQuestion,
  RouteId,
} from '../types';
import { ASSETS } from './assets';

export interface NavItem {
  id: RouteId;
  label: LocalizedText;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'anatomy', label: { uz: 'Anatomiya', en: 'Anatomy' } },
  { id: 'diseases', label: { uz: 'Kasalliklar', en: 'Diseases' } },
  { id: 'biological-search', label: { uz: 'Biologik daraxt', en: 'Bio Search' } },
  { id: 'simulation', label: { uz: 'Simulyatsiya', en: 'Simulation' } },
  { id: 'clinical-data', label: { uz: 'Klinik baza', en: 'Clinical Data' } },
  { id: 'research', label: { uz: 'Virtual tadqiqot', en: 'Research' } },
  { id: 'analysis', label: { uz: 'Tahlil', en: 'Analysis' } },
  { id: 'human-twin', label: { uz: 'Human Twin', en: 'Human Twin' } },
  { id: 'education', label: { uz: 'Ta’lim', en: 'Education' } },
  { id: 'data', label: { uz: 'Dalillar', en: 'Evidence' } },
  { id: 'support', label: { uz: 'Qo‘llab-quvvatlash', en: 'Support' } },
];

export const ORGAN_SYSTEMS: OrganSystem[] = [
  {
    id: 'endocrine',
    name: { uz: 'Endokrin tizim', en: 'Endocrine System' },
    icon: 'FlaskConical',
    accentClass: 'text-cyan-accent',
    primaryOrganId: 'pancreas',
    summary: {
      uz: 'Metabolizm va gomeostazni gormonlar orqali boshqaruvchi tizim.',
      en: 'Hormonal regulation of metabolism and systemic homeostasis.',
    },
  },
  {
    id: 'cardiovascular',
    name: { uz: 'Yurak-qon tomir', en: 'Cardiovascular' },
    icon: 'HeartPulse',
    accentClass: 'text-pathology-bright',
    primaryOrganId: 'heart',
    summary: {
      uz: 'Yurak va arterial-venoz qon aylanish tarmog‘i.',
      en: 'Heart and systemic/pulmonary vascular network.',
    },
  },
  {
    id: 'respiratory',
    name: { uz: 'Nafas olish tizimi', en: 'Respiratory' },
    icon: 'Wind',
    accentClass: 'text-electric-blue',
    primaryOrganId: 'lungs',
    summary: {
      uz: 'Nafas yo‘llari va alveolyar gaz almashinuvi.',
      en: 'Conducting airways and alveolar gas exchange.',
    },
  },
  {
    id: 'renal',
    name: { uz: 'Siydik-ajratish', en: 'Urinary / Renal' },
    icon: 'Droplets',
    accentClass: 'text-cyan-accent',
    primaryOrganId: 'kidneys',
    summary: {
      uz: 'Filtratsiya, suyuqlik va elektrolit muvozanati.',
      en: 'Glomerular filtration, fluid, and electrolyte balance.',
    },
  },
  {
    id: 'digestive',
    name: { uz: 'Hazm tizimi', en: 'Digestive System' },
    icon: 'Activity',
    accentClass: 'text-caution-bright',
    primaryOrganId: 'stomach',
    summary: {
      uz: 'Oshqozon-ichak yo‘li va yordamchi hazm bezlari.',
      en: 'Gastrointestinal tract and accessory digestive organs.',
    },
  },
  {
    id: 'metabolic',
    name: { uz: 'Metabolik o‘q', en: 'Metabolic Axis' },
    icon: 'Layers',
    accentClass: 'text-normal-bright',
    primaryOrganId: 'liver',
    summary: {
      uz: 'Glukoza, lipid va oqsil almashinuvi markazi.',
      en: 'Central glucose, lipid, and protein metabolic hub.',
    },
  },
];

const DEFAULT_HIERARCHY = (
  organUz: string,
  organEn: string,
  tissueUz: string,
  tissueEn: string,
  cellUz: string,
  cellEn: string,
  molUz: string,
  molEn: string
) => [
  {
    level: 1,
    label: { uz: 'Organizm', en: 'Organism' },
    detail: { uz: 'Inson umumiy fiziologik tizimi.', en: 'Whole human physiological system.' },
    scale: '10⁰ m',
  },
  {
    level: 2,
    label: { uz: 'Organ tizimi', en: 'Organ System' },
    detail: { uz: 'Birgalikda ishlovchi organlar majmuasi.', en: 'Coordinated organs performing shared function.' },
    scale: '10⁻¹ m',
  },
  {
    level: 3,
    label: { uz: organUz, en: organEn },
    detail: { uz: `${organUz} anatomik va fiziologik birligi.`, en: `${organEn} anatomical and physiological unit.` },
    scale: '10⁻² m',
  },
  {
    level: 4,
    label: { uz: tissueUz, en: tissueEn },
    detail: { uz: `${tissueUz} mikrostruktura darajasi.`, en: `${tissueEn} tissue microstructure level.` },
    scale: '10⁻⁴ m',
  },
  {
    level: 5,
    label: { uz: cellUz, en: cellEn },
    detail: { uz: `${cellUz} funksional birligi.`, en: `${cellEn} functional cellular unit.` },
    scale: '10⁻⁵ m',
  },
  {
    level: 6,
    label: { uz: molUz, en: molEn },
    detail: { uz: `${molUz} molekulyar signallashuvi.`, en: `${molEn} molecular signaling.` },
    scale: '10⁻⁹ m',
  },
];

export const ORGANS: Record<string, OrganDetail> = {
  pancreas: {
    id: 'pancreas',
    systemId: 'endocrine',
    name: { uz: 'Pankreas', en: 'Pancreas' },
    latinName: 'Pancreas (UBERON:0001264)',
    subtitle: {
      uz: 'Aralash endokrin va ekzokrin bez',
      en: 'Mixed endocrine and exocrine gland',
    },
    calloutSubtitle: {
      uz: 'Langergans orolchalari · Insulin/Glukagon',
      en: 'Islets of Langerhans · Insulin/Glucagon',
    },
    status: 'caution',
    statusLabel: { uz: 'Metabolik sezgir', en: 'Metabolic sensitive' },
    image: ASSETS.pancreasCallout,
    location: {
      uz: 'Retroperitoneal bo‘shliq (L1–L2 umurtqalar sathida).',
      en: 'Retroperitoneal space (vertebral levels L1–L2).',
    },
    bloodSupply: 'Celiac trunk (splenic, pancreaticoduodenal arteries)',
    innervation: 'Vagus nerve (parasympathetic), celiac plexus (sympathetic)',
    tissueComposition: {
      uz: 'Ekzokrin atsinuslar (~98%) va endokrin Langergans orolchalari (~1–2%).',
      en: 'Exocrine acini (~98%) and endocrine Islets of Langerhans (~1–2%).',
    },
    biomarkers: ['Insulin', 'C-peptide', 'HbA1c', 'Blood Glucose', 'Lipase'],
    relatedDiseaseId: 'diabetes',
    relatedDiseaseLabel: { uz: 'Qandli diabet (2-tur)', en: 'Type 2 Diabetes Mellitus' },
    source: 'UBERON:0001264 · Educational Atlas Reference',
    pinX: 52,
    pinY: 42,
    hierarchy: DEFAULT_HIERARCHY(
      'Pankreas',
      'Pancreas',
      'Langergans orolchalari',
      'Islets of Langerhans',
      'Beta-hujayra',
      'Pancreatic Beta Cell',
      'INS / Insulin (P01308)',
      'INS / Insulin (P01308)'
    ),
    cellularFacts: [
      {
        title: { uz: 'Beta-hujayra insulin sekretsiyasi', en: 'Beta-cell insulin secretion' },
        body: {
          uz: 'Glukoza GLUT2 orqali kirgach ATP ortadi, KATP kanallari yopiladi va insulin ekzositoz qilinadi.',
          en: 'Glucose influx raises ATP, closes KATP channels, depolarizes the membrane, and triggers insulin exocytosis.',
        },
        keyProtein: 'INS (UniProt:P01308)',
      },
      {
        title: { uz: 'Periferik signalizatsiya', en: 'Peripheral receptor signaling' },
        body: {
          uz: 'Insulin retseptori PI3K/Akt yo‘lini faollashtirib GLUT4 tashuvchisini membranaga chiqaradi.',
          en: 'Insulin receptor activation drives PI3K/Akt signaling and GLUT4 translocation.',
        },
        keyProtein: 'GLUT4 (UniProt:P14672)',
      },
    ],
  },
  heart: {
    id: 'heart',
    systemId: 'cardiovascular',
    name: { uz: 'Yurak', en: 'Heart' },
    latinName: 'Cor (UBERON:0000948)',
    subtitle: { uz: 'To‘rt kamerali mushak nasosi', en: 'Four-chambered muscular pump' },
    calloutSubtitle: { uz: 'Miokard · Arterial bosim', en: 'Myocardium · Systemic pressure' },
    status: 'normal',
    statusLabel: { uz: 'Me’yoriy namuna', en: 'Reference state' },
    image: ASSETS.anatomyFullBody,
    location: { uz: 'O‘rta ko‘ks (mediastinum) sohasida.', en: 'Middle mediastinum of the thorax.' },
    bloodSupply: 'Left and right coronary arteries',
    innervation: 'SA/AV nodes, vagus and sympathetic cardiac nerves',
    tissueComposition: {
      uz: 'Kardiomiotsitlar, o‘tkazuvchi tizim va endotelial qatlam.',
      en: 'Cardiomyocytes, conduction fibers, and endocardium.',
    },
    biomarkers: ['Blood Pressure', 'Troponin I', 'BNP', 'NT-proBNP'],
    relatedDiseaseId: 'hypertension',
    relatedDiseaseLabel: { uz: 'Arterial gipertoniya', en: 'Essential Hypertension' },
    source: 'UBERON:0000948 · Educational Atlas Reference',
    pinX: 54,
    pinY: 28,
    hierarchy: DEFAULT_HIERARCHY(
      'Yurak',
      'Heart',
      'Miokard',
      'Myocardium',
      'Kardiomiotsit',
      'Cardiomyocyte',
      'ACE / RAAS',
      'ACE / RAAS'
    ),
    cellularFacts: [
      {
        title: { uz: 'Bosim yuklamasiga moslashuv', en: 'Pressure overload remodeling' },
        body: {
          uz: 'Surunkali yuqori arterial bosim chap qorincha konsentrik gipertrofiyasiga olib kelishi mumkin.',
          en: 'Sustained elevated afterload promotes concentric left ventricular hypertrophy.',
        },
        keyProtein: 'ACE (HGNC:2707)',
      },
    ],
  },
  lungs: {
    id: 'lungs',
    systemId: 'respiratory',
    name: { uz: 'O‘pka', en: 'Lungs' },
    latinName: 'Pulmo (UBERON:0002048)',
    subtitle: { uz: 'Juft gaz almashinuv organi', en: 'Paired respiratory organs' },
    calloutSubtitle: { uz: 'Bronxlar · Alveolalar', en: 'Bronchi · Alveoli' },
    status: 'normal',
    statusLabel: { uz: 'Me’yoriy namuna', en: 'Reference state' },
    image: ASSETS.anatomyFullBody,
    location: { uz: 'Ko‘krak qafasi plevra bo‘shliqlari.', en: 'Thoracic pleural cavities.' },
    bloodSupply: 'Pulmonary and bronchial arteries',
    innervation: 'Pulmonary plexus (vagus and sympathetic fibers)',
    tissueComposition: {
      uz: 'Bronx silliq mushagi, epiteliy va alveolyar kapillyar membrana.',
      en: 'Bronchial smooth muscle, airway epithelium, and alveolar-capillary membrane.',
    },
    biomarkers: ['FEV1', 'FEV1/FVC', 'SpO2', 'IgE'],
    relatedDiseaseId: 'asthma',
    relatedDiseaseLabel: { uz: 'Bronxial astma', en: 'Bronchial Asthma' },
    source: 'UBERON:0002048 · Educational Atlas Reference',
    pinX: 43,
    pinY: 27,
    hierarchy: DEFAULT_HIERARCHY(
      'O‘pka',
      'Lungs',
      'Bronx devori',
      'Bronchial Airway',
      'Mast hujayra',
      'Mast Cell',
      'Histamin / Leukotriyenlar',
      'Histamine / Leukotrienes'
    ),
    cellularFacts: [
      {
        title: { uz: 'Allergik bronxospazm', en: 'Airway hyperresponsiveness' },
        body: {
          uz: 'Mast hujayralar va eozinofillar mediatorlari bronxlarning qaytar torayishini keltirib chiqaradi.',
          en: 'Mast cell and eosinophil mediators trigger reversible bronchoconstriction.',
        },
        keyProtein: 'IgE / Cytokines',
      },
    ],
  },
  kidneys: {
    id: 'kidneys',
    systemId: 'renal',
    name: { uz: 'Buyraklar', en: 'Kidneys' },
    latinName: 'Renes (UBERON:0002113)',
    subtitle: { uz: 'Filtratsiya va elektrolit boshqaruvi', en: 'Filtration and fluid regulation' },
    calloutSubtitle: { uz: 'Nefron · eGFR · SGLT2', en: 'Nephron · eGFR · SGLT2' },
    status: 'caution',
    statusLabel: { uz: 'Kuzatuv ostida', en: 'Monitored organ' },
    image: ASSETS.anatomyFullBody,
    location: { uz: 'Retroperitoneal bo‘shliq (T12–L3).', en: 'Retroperitoneal space (T12–L3).' },
    bloodSupply: 'Renal arteries (branches of abdominal aorta)',
    innervation: 'Renal plexus (sympathetic and vagal fibers)',
    tissueComposition: {
      uz: 'Po‘stloq va mag‘iz qatlamlari; har bir buyrakda ~1 million nefron.',
      en: 'Cortex and medulla containing roughly 1 million nephrons per kidney.',
    },
    biomarkers: ['eGFR', 'Creatinine', 'UACR', 'BUN'],
    relatedDiseaseId: 'ckd',
    relatedDiseaseLabel: { uz: 'Surunkali buyrak kasalligi', en: 'Chronic Kidney Disease' },
    source: 'UBERON:0002113 · Educational Atlas Reference',
    pinX: 45,
    pinY: 46,
    hierarchy: DEFAULT_HIERARCHY(
      'Buyraklar',
      'Kidneys',
      'Glomerula',
      'Renal Glomerulus',
      'Podotsit',
      'Podocyte',
      'SGLT2 (P31639)',
      'SGLT2 (P31639)'
    ),
    cellularFacts: [
      {
        title: { uz: 'Filtratsiya to‘sig‘i', en: 'Glomerular filtration barrier' },
        body: {
          uz: 'Podotsit oyoqchalari va bazal membrana albuminni ushlab qolishda asosiy rol o‘ynaydi.',
          en: 'Podocyte foot processes and basement membrane preserve selective filtration.',
        },
        keyProtein: 'SGLT2 (UniProt:P31639)',
      },
    ],
  },
  stomach: {
    id: 'stomach',
    systemId: 'digestive',
    name: { uz: 'Oshqozon', en: 'Stomach' },
    latinName: 'Gaster (UBERON:0000945)',
    subtitle: { uz: 'Hazm rezervuari va shilliq himoya', en: 'Digestive reservoir and mucosal barrier' },
    calloutSubtitle: { uz: 'Shilliq qavat · HCl', en: 'Gastric Mucosa · HCl' },
    status: 'normal',
    statusLabel: { uz: 'Me’yoriy namuna', en: 'Reference state' },
    image: ASSETS.anatomyFullBody,
    location: { uz: 'Qorin bo‘shlig‘i chap yuqori kvadranti.', en: 'Left upper quadrant of the abdomen.' },
    bloodSupply: 'Celiac trunk branches (gastric & gastroepiploic)',
    innervation: 'Vagus nerve and celiac plexus',
    tissueComposition: {
      uz: 'Shilliq qavat, parietal hujayralar va silliq mushak qatlamlari.',
      en: 'Mucosa with parietal cells and layered smooth muscle.',
    },
    biomarkers: ['Pepsinogen', 'Gastrin', 'H. pylori antigen'],
    relatedDiseaseId: 'gastritis',
    relatedDiseaseLabel: { uz: 'Surunkali gastrit', en: 'Chronic Gastritis' },
    source: 'UBERON:0000945 · Educational Atlas Reference',
    pinX: 56,
    pinY: 39,
    hierarchy: DEFAULT_HIERARCHY(
      'Oshqozon',
      'Stomach',
      'Shilliq qavat',
      'Gastric Mucosa',
      'Parietal hujayra',
      'Parietal Cell',
      'H+/K+ ATPaza',
      'H+/K+ ATPase'
    ),
    cellularFacts: [
      {
        title: { uz: 'Himoya shilliq to‘sig‘i', en: 'Mucosal barrier defense' },
        body: {
          uz: 'Bikarbonat va shilliq qatlam epiteliy hujayralarini kislotali shikastlanishdan asraydi.',
          en: 'Bicarbonate and mucus protect epithelial cells from acid-peptic injury.',
        },
        keyProtein: 'H+/K+ ATPase',
      },
    ],
  },
  liver: {
    id: 'liver',
    systemId: 'metabolic',
    name: { uz: 'Jigar', en: 'Liver' },
    latinName: 'Hepar (UBERON:0002107)',
    subtitle: { uz: 'Asosiy metabolik organ', en: 'Primary metabolic organ' },
    calloutSubtitle: { uz: 'Glukoneogenez · Detoksikatsiya', en: 'Gluconeogenesis · Detox' },
    status: 'normal',
    statusLabel: { uz: 'Me’yoriy namuna', en: 'Reference state' },
    image: ASSETS.anatomyFullBody,
    location: { uz: 'O‘ng qovurg‘a osti sohasi.', en: 'Right upper quadrant beneath the diaphragm.' },
    bloodSupply: 'Hepatic artery and hepatic portal vein',
    innervation: 'Hepatic plexus (autonomic)',
    tissueComposition: {
      uz: 'Gepatotsitlar, sinusoidlar va o‘t yo‘llari.',
      en: 'Hepatocytes, sinusoids, and biliary canaliculi.',
    },
    biomarkers: ['ALT', 'AST', 'Bilirubin', 'Albumin'],
    relatedDiseaseId: 'diabetes',
    relatedDiseaseLabel: { uz: 'Qandli diabet (2-tur)', en: 'Type 2 Diabetes Mellitus' },
    source: 'UBERON:0002107 · Educational Atlas Reference',
    pinX: 46,
    pinY: 37,
    hierarchy: DEFAULT_HIERARCHY(
      'Jigar',
      'Liver',
      'Jigar bo‘lakchasi',
      'Hepatic Lobule',
      'Gepatotsit',
      'Hepatocyte',
      'Glikogen / Glukoneogenez',
      'Glycogen / Gluconeogenesis'
    ),
    cellularFacts: [
      {
        title: { uz: 'Endogen glukoza ishlab chiqarish', en: 'Hepatic glucose output' },
        body: {
          uz: 'Insulin qarshiligi sharoitida jigar glyukoneogenezi ortib, och qorin glikemiyasi ko‘tariladi.',
          en: 'Under insulin resistance, unsuppressed gluconeogenesis elevates fasting glucose.',
        },
        keyProtein: 'INSR / PEPCK',
      },
    ],
  },
};

export const SLICE_ORGAN_IDS = ['pancreas', 'heart', 'lungs', 'kidneys', 'stomach', 'liver'] as const;

export const DISEASES: Record<string, DiseaseProfile> = {
  diabetes: {
    id: 'diabetes',
    categoryId: 'endocrine',
    name: { uz: '2-tur qandli diabet', en: 'Type 2 Diabetes Mellitus' },
    latinName: 'Diabetes mellitus typus 2',
    badge: { uz: 'Ta’limiy model', en: 'Educational model' },
    badgeVariant: 'pathology',
    definition: {
      uz: 'Insulin qarshiligi va beta-hujayra sekretsiyasining pasayishi bilan kechuvchi metabolik holat.',
      en: 'Metabolic disorder characterized by insulin resistance and relative beta-cell dysfunction.',
    },
    classification: { uz: 'Endokrin / Metabolik (E11)', en: 'Endocrine / Metabolic (E11)' },
    symptoms: [{ uz: 'Doimiy chanqoq', en: 'Polydipsia' }, { uz: 'Tez-tez siyish', en: 'Polyuria' }],
    causes: [{ uz: 'Genetik moyillik va turmush tarzi omillari', en: 'Polygenic susceptibility and lifestyle factors' }],
    treatments: [{ uz: 'O‘zgarishsiz dori tavsiyasi berilmaydi (faqat ta’limiy model)', en: 'No personalized prescribing; educational model only' }],
    glucometerValue: '9.4',
    primaryMarkerLabel: { uz: 'HbA1c (namuna)', en: 'HbA1c (reference)' },
    primaryMarkerValue: '>= 6.5%',
    affectedOrgans: [{ uz: 'Pankreas', en: 'Pancreas' }, { uz: 'Buyraklar', en: 'Kidneys' }, { uz: 'Qon tomirlar', en: 'Blood vessels' }],
    complications: { uz: 'Mikro- va makrovaskulyar o‘zgarishlar xavfi.', en: 'Microvascular and macrovascular complications.' },
    sources: 'WHO Diabetes Reference (educational baseline)',
    primaryOrganId: 'pancreas',
    organImpactTitle: { uz: 'Pankreas beta-hujayra yuklamasi', en: 'Pancreatic beta-cell demand' },
    organImpactDescription: { uz: 'Kompensator giperinsulinemiyadan so‘ng sekretsiya susayishi.', en: 'Progressive secretory decline following insulin resistance.' },
    impactPercent: 72,
    secondaryImpacts: [
      { organ: { uz: 'Buyraklar', en: 'Kidneys' }, direction: 'down', severity: 'indirect' },
      { organ: { uz: 'Qon tomirlar', en: 'Blood vessels' }, direction: 'up', severity: 'secondary' },
    ],
    cellularDescription: { uz: 'GLUT4 translokatsiyasining susayishi.', en: 'Reduced GLUT4 translocation.' },
    cellularTag: { uz: 'Hujayraviy daraja', en: 'Cellular level' },
    molecularDescription: { uz: 'INSR/PI3K/Akt signal kaskadi.', en: 'INSR/PI3K/Akt signaling cascade.' },
    diagnostics: ['Fasting Glucose', 'HbA1c', 'OGTT'],
    simBaselineGlucose: 9.4,
    simBaselineInsulin: 11.2,
  },
  hypertension: {
    id: 'hypertension',
    categoryId: 'cardiovascular',
    name: { uz: 'Arterial gipertoniya', en: 'Essential Hypertension' },
    latinName: 'Hypertensio arterialis',
    badge: { uz: 'Konseptual', en: 'Conceptual' },
    badgeVariant: 'caution',
    definition: {
      uz: 'Arterial qon bosimining surunkali ko‘tarilishi.',
      en: 'Persistently elevated systemic arterial blood pressure.',
    },
    classification: { uz: 'Yurak-qon tomir (I10)', en: 'Cardiovascular (I10)' },
    symptoms: [{ uz: 'Ko‘pincha simptomsiz', en: 'Often asymptomatic' }],
    causes: [{ uz: 'RAAS va tomir qarshiligi o‘zgarishlari', en: 'RAAS and vascular resistance dysregulation' }],
    treatments: [{ uz: 'Shifokor kuzatuvi talab etiladi', en: 'Requires clinical oversight' }],
    primaryMarkerLabel: { uz: 'Arterial bosim', en: 'Blood Pressure' },
    primaryMarkerValue: '>= 140/90 mmHg',
    affectedOrgans: [{ uz: 'Yurak', en: 'Heart' }, { uz: 'Buyraklar', en: 'Kidneys' }],
    complications: { uz: 'Chap qorincha gipertrofiyasi va tomir xavfi.', en: 'Ventricular hypertrophy and vascular risk.' },
    sources: 'ESC Guidelines Reference',
    primaryOrganId: 'heart',
    organImpactTitle: { uz: 'Yurak bosim yuklamasi', en: 'Cardiac afterload' },
    organImpactDescription: { uz: 'Periferik qarshilik ortishi.', en: 'Elevated peripheral vascular resistance.' },
    impactPercent: 60,
    secondaryImpacts: [{ organ: { uz: 'Buyraklar', en: 'Kidneys' }, direction: 'down', severity: 'indirect' }],
    cellularDescription: { uz: 'Endoteliy azot oksidi kamayishi.', en: 'Reduced endothelial nitric oxide.' },
    cellularTag: { uz: 'To‘qima darajasi', en: 'Tissue level' },
    molecularDescription: { uz: 'RAAS / Angiotensin II yo‘li.', en: 'RAAS / Angiotensin II pathway.' },
    diagnostics: ['ABPM', 'Creatinine', 'ECG'],
    simBaselineGlucose: 5.8,
    simBaselineInsulin: 7.5,
  },
};

export const DIAGNOSTIC_PANELS: Record<string, DiagnosticModalData> = {
  blood: {
    id: 'blood',
    label: { uz: 'Qon tahlili', en: 'Blood Panel' },
    icon: 'Droplet',
    subtitle: { uz: 'Ta’limiy namunaviy biomarkerlar (real bemor emas)', en: 'Educational reference biomarkers (not a real patient)' },
    metrics: [
      { name: 'Fasting Glucose', value: '5.2 mmol/L (ref)', reference: '3.9 – 5.5 mmol/L', state: 'normal' },
      { name: 'HbA1c (Diagnostic threshold)', value: '>= 6.5%', reference: '< 5.7%', state: 'caution' },
    ],
    clinicalNote: {
      uz: 'Ushbu qiymatlar faqat ma’lumotnoma sifatida ko‘rsatilgan va individual tashxis uchun ishlatilmaydi.',
      en: 'Reference ranges are educational only and do not constitute medical diagnosis.',
    },
  },
  urine: {
    id: 'urine',
    label: { uz: 'Siydik tahlili', en: 'Urine Panel' },
    icon: 'FlaskConical',
    subtitle: { uz: 'Buyrak filtratsiyasi ko‘rsatkichlari', en: 'Renal screening markers' },
    metrics: [
      { name: 'UACR (Normal)', value: '< 30 mg/g', reference: '< 30 mg/g', state: 'normal' },
      { name: 'Glucosuria', value: 'Negative', reference: 'Negative', state: 'normal' },
    ],
    clinicalNote: {
      uz: 'UACR albuminuriya xavfini baholashda KDIGO qo‘llanmalarida ishlatiladi.',
      en: 'UACR supports albuminuria staging in KDIGO guidance.',
    },
  },
  gtt: {
    id: 'gtt',
    label: { uz: 'OGTT (75g)', en: 'OGTT (75g)' },
    icon: 'Activity',
    subtitle: { uz: 'Og‘iz orqali glukoza tolerantlik sinovi', en: 'Oral glucose tolerance reference' },
    metrics: [
      { name: '2-hour plasma glucose (Normal)', value: '< 7.8 mmol/L', reference: '< 7.8 mmol/L', state: 'normal' },
      { name: 'Diabetes threshold', value: '>= 11.1 mmol/L', reference: 'WHO criteria', state: 'pathology' },
    ],
    clinicalNote: {
      uz: 'Tashxis faqat shifokor tomonidan takroriy laboratoriya tahlili bilan tasdiqlanadi.',
      en: 'Clinical diagnosis requires repeat laboratory confirmation by a physician.',
    },
  },
  ultrasound: {
    id: 'ultrasound',
    label: { uz: 'UTT (Ultratovush)', en: 'Ultrasound' },
    icon: 'Radar',
    subtitle: { uz: 'Strukturaviy tekshiruv ma’lumotnomasi', en: 'Imaging method overview' },
    metrics: [
      { name: 'Pancreas parenchyma', value: 'Qualitative', reference: 'Clinician read', state: 'normal' },
      { name: 'DICOM viewer', value: 'Not implemented', reference: 'Planned phase', state: 'caution' },
    ],
    clinicalNote: {
      uz: 'Hozirgi versiyada DICOM/MRI/CT parserlar mavjud emas; faqat 2D ilmiy illyustratsiyalar ko‘rsatiladi.',
      en: 'DICOM/MRI/CT parsers are not implemented in this version; only 2D scientific illustrations are supported.',
    },
  },
  imaging: {
    id: 'imaging',
    label: { uz: 'Tasviriy diagnostika', en: 'Imaging' },
    icon: 'Scan',
    subtitle: { uz: '2D anatomik va patologik ko‘rinish', en: '2D anatomical reference' },
    metrics: [
      { name: 'Supported uploads', value: 'PNG / JPEG / WEBP', reference: 'Magic-byte verified', state: 'normal' },
      { name: 'SVG / DICOM', value: 'Rejected / Planned', reference: 'Security & scope', state: 'caution' },
    ],
    clinicalNote: {
      uz: 'Har bir 2D anatomik rasm manbasi, muallifi va litsenziyasi (provenance) saqlanadi.',
      en: 'Every 2D anatomy image stores mandatory source, author, and license provenance.',
    },
  },
};

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1',
    question: {
      uz: 'AVITSENNA II da biologik modellashtirish qaysi ketma-ketlikda quriladi?',
      en: 'Which scale chain structures AVITSENNA II biological modeling?',
    },
    options: [
      { uz: 'Molekula → Hujayra → To‘qima → Organ → Organ tizimi → Organizm', en: 'Molecule → Cell → Tissue → Organ → Organ System → Organism' },
      { uz: 'Faqat simptom → Dori nomi', en: 'Symptom → Drug name only' },
      { uz: 'Faqat AI chatbot javobi', en: 'AI chatbot output only' },
    ],
    correctIndex: 0,
    explanation: {
      uz: 'Platforma molekulyar darajadan butun organizmgacha bo‘lgan bog‘liqliklarni yagona tizimda birlashtiradi.',
      en: 'The platform links mechanisms across scales from molecules to the whole organism.',
    },
  },
  {
    id: 'q2',
    question: {
      uz: 'Korrelyatsiya va sababiy bog‘lanish o‘rtasidagi asosiy qoida qaysi?',
      en: 'What is the core evidentiary rule regarding correlation?',
    },
    options: [
      { uz: 'Korrelyatsiya har doim sababni isbotlaydi', en: 'Correlation always proves causation' },
      { uz: 'Korrelyatsiya sababiy bog‘lanishni anglatmaydi (Correlation ≠ Causation)', en: 'Correlation does not imply causation' },
      { uz: 'Sintetik ma’lumotlar real bemor bilan bir xil', en: 'Synthetic data equals real patient evidence' },
    ],
    correctIndex: 1,
    explanation: {
      uz: 'Ilmiy dalillar tizimi korrelyatsiya, gipoteza va tasdiqlangan sababiy mexanizmlarni qat’iy ajratadi.',
      en: 'The evidence engine strictly separates correlation, hypothesis, and established causation.',
    },
  },
  {
    id: 'q3',
    question: {
      uz: 'Qanday manbalar “verified” (tasdiqlangan) maqomini olishi mumkin?',
      en: 'Which scientific references may carry verified status?',
    },
    options: [
      { uz: 'Tekshirilmagan har qanday DOI yoki PMID', en: 'Any unverified DOI or PMID' },
      { uz: 'Mualliflik, identifikator va mazmuni rasmiy manbada tasdiqlangan yozuvlar', en: 'Sources whose identifier, metadata, and relevance match authoritative registries' },
      { uz: 'Sun’iy yaratilgan namunaviy sitatalar', en: 'Generated placeholder citations' },
    ],
    correctIndex: 1,
    explanation: {
      uz: 'Tekshirilmagan yoki nomuvofiq DOI/PMID yozuvlari hech qachon tasdiqlangan sifatida belgilanmaydi.',
      en: 'Unverified or mismatched DOI/PMID records must never be labeled verified.',
    },
  },
];
