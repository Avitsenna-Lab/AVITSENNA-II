export type RouteId =
  | 'home'
  | 'anatomy'
  | 'diseases'
  | 'biological-search'
  | 'simulation'
  | 'clinical-data'
  | 'research'
  | 'analysis'
  | 'human-twin'
  | 'education'
  | 'data'
  | 'about'
  | 'support';

export type Locale = 'uz' | 'en' | 'ru';

export type AudienceLevel = 'general' | 'student' | 'clinician' | 'researcher';

export type LocalizedText = {
  uz: string;
  en: string;
  ru?: string;
};

export type AnatomyLayer = 'organs' | 'vessels' | 'nerves';

export type ViewAngle = 'front' | 'back' | 'left' | 'right';

export type OrganStatus = 'normal' | 'caution' | 'pathology';

export interface OrganSystem {
  id: string;
  name: LocalizedText;
  icon: string;
  accentClass: string;
  primaryOrganId: string;
  summary: LocalizedText;
}

export interface OrganDetail {
  id: string;
  systemId: string;
  name: LocalizedText;
  latinName: string;
  subtitle: LocalizedText;
  calloutSubtitle: LocalizedText;
  status: OrganStatus;
  statusLabel: LocalizedText;
  image: string;
  location: LocalizedText;
  bloodSupply: string;
  innervation: string;
  tissueComposition: LocalizedText;
  biomarkers: string[];
  relatedDiseaseId: string;
  relatedDiseaseLabel: LocalizedText;
  source: string;
  pinX: number; // % from left on full body image
  pinY: number; // % from top on full body image
  hierarchy: {
    level: number;
    label: LocalizedText;
    detail: LocalizedText;
    scale: string;
  }[];
  cellularFacts: {
    title: LocalizedText;
    body: LocalizedText;
    keyProtein: string;
  }[];
}

export type DiseaseImpactType = 'direct' | 'indirect' | 'secondary' | 'uncertain';

export interface DiseaseProfile {
  id: string;
  categoryId: string;
  name: LocalizedText;
  latinName: string;
  badge: LocalizedText;
  badgeVariant: 'pathology' | 'caution' | 'normal';
  definition: LocalizedText;
  classification: LocalizedText;
  symptoms: LocalizedText[];
  causes: LocalizedText[];
  treatments: LocalizedText[];
  glucometerValue?: string;
  primaryMarkerLabel: LocalizedText;
  primaryMarkerValue: string;
  affectedOrgans: LocalizedText[];
  complications: LocalizedText;
  sources: string;
  primaryOrganId: string;
  organImpactTitle: LocalizedText;
  organImpactDescription: LocalizedText;
  impactPercent: number;
  secondaryImpacts: {
    organ: LocalizedText;
    direction: 'up' | 'down';
    severity: DiseaseImpactType;
  }[];
  cellularDescription: LocalizedText;
  cellularTag: LocalizedText;
  molecularDescription: LocalizedText;
  diagnostics: string[];
  simBaselineGlucose: number;
  simBaselineInsulin: number;
}

export interface DiseaseCategory {
  id: string;
  name: LocalizedText;
  diseaseId: string;
}

export type PathwayRelationType =
  | 'causal'
  | 'cellular'
  | 'alternative'
  | 'contradictory';

export interface PathwayNode {
  id: string;
  column: 1 | 2 | 3 | 4;
  depth: number; // 2..7 used by depth slider
  relation: PathwayRelationType;
  badge: LocalizedText;
  title: LocalizedText;
  description: LocalizedText;
  metric?: string;
  confidence?: number;
  tone: 'cyan' | 'normal' | 'caution' | 'pathology' | 'blue';
  parentIds: string[];
  evidence: {
    confirmed: {
      title: LocalizedText;
      journal: string;
      year: string;
      summary: LocalizedText;
    };
    contradictory: {
      title: LocalizedText;
      pmid: string;
      summary: LocalizedText;
    };
  };
}

export interface SearchScenario {
  id: string;
  queryLabel: LocalizedText;
  rootNodeLabel: LocalizedText;
  rootMetric: string;
  nodes: PathwayNode[];
}

export interface DiagnosticModalData {
  id: string;
  label: LocalizedText;
  icon: string;
  subtitle: LocalizedText;
  metrics: {
    name: string;
    value: string;
    reference: string;
    state: OrganStatus;
  }[];
  clinicalNote: LocalizedText;
}

export interface EvidenceRecord {
  id: string;
  title: string;
  source: string;
  year: string;
  identifier: string;
  type: 'confirmed' | 'contradictory' | 'guideline';
  topic: LocalizedText;
  summary: LocalizedText;
  relatedNodeId?: string;
}

export interface QuizQuestion {
  id: string;
  question: LocalizedText;
  options: LocalizedText[];
  correctIndex: number;
  explanation: LocalizedText;
}
