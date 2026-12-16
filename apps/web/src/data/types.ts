// Types mirror contracts/demo-data/demo-data.schema.json (schema version 1.x).

export type Mode = 'M1' | 'M2' | 'M3';
export type FieldRole = 'identifier' | 'quasi' | 'attribute';
export type FieldTreatment = 'hashed' | 'dropped' | 'generalized' | 'exported';
export type SuppressionReason = 'primary' | 'secondary';
export type GateStatus = 'published' | SuppressionReason;

export interface Dimension {
  key: string;
  label: string;
  values: string[];
}

export interface SourceSystem {
  id: string;
  name: string;
  system: string;
  records: number;
}

export interface FieldMapping {
  source: string;
  field: string;
  canonical: string;
  role: FieldRole;
  personal: boolean;
  treatment: FieldTreatment;
}

export interface Cell {
  row: string;
  col: string;
  ageGroup?: string;
  n: number | null;
  mean: number | null;
  ciLow: number | null;
  ciHigh: number | null;
  suppressed: boolean;
  reason: SuppressionReason | null;
}

export interface Kpi {
  id: string;
  label: string;
  unit: 'score' | 'share' | 'index' | 'coefficient';
  scale: string;
  value: number;
  ciLow: number | null;
  ciHigh: number | null;
  n: number;
}

export interface Stage {
  id: string;
  name: string;
  zone: string;
  status: 'ok' | 'warning' | 'failed';
  rowsIn: number;
  rowsOut: number;
  durationMs: number;
  log: string[];
  lineage: { inputs: string[]; outputs: string[]; configHash: string; seed: number };
}

export interface MissingItem {
  item: string;
  label: string;
  refused: number;
  dontKnow: number;
  notApplicable: number;
  breakoff: number;
}

export interface AuditEntry {
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
}

export interface Run {
  id: string;
  config: {
    mode: Mode;
    k: number;
    minN: number;
    imputation: string;
    weighting: string;
    seed: number;
    configHash: string;
  };
  zoneA: { export: { records: number; pseudonym: string; droppedFields: number } };
  zoneB: {
    quality: {
      speeders: number;
      straightliners: number;
      attentionFailed: number;
      excluded: number;
    };
  };
  zoneC: {
    consentRegister: {
      valid: number;
      linkageConsent: number;
      withdrawn: number;
      byPurpose: { purpose: string; consents: number }[];
    };
    linkage: {
      method: string;
      candidates: number;
      matched: number | null;
      matchRate: number | null;
      unmatched: number | null;
    };
    missing: {
      items: MissingItem[];
      littleMcar: { chi2: number; df: number; p: number };
      assumption: 'MCAR' | 'MAR' | 'MNAR';
    };
    imputation: { method: string; m: number; imputedValues: number; auxiliary: string[] };
    weighting: {
      method: string;
      margins: string[];
      iterations: number;
      converged: boolean;
      designEffect: number;
      effectiveN: number;
      weightRange: [number, number];
    };
    audit: AuditEntry[];
    subjectRequests: { id: string; type: string; received: string; status: string }[];
  };
  zoneD: { kpis: Kpi[]; cells: Cell[]; detail: Cell[]; analysisBase: number };
  pipeline: Stage[];
  gate: {
    k: number;
    quasiIdentifiers: string[];
    rows: string[];
    cols: string[];
    before: { row: string; col: string; n: number; mean: number }[];
    after: {
      row: string;
      col: string;
      n: number | null;
      mean: number | null;
      status: GateStatus;
    }[];
  };
}

export interface Tenant {
  id: string;
  name: string;
  industry: string;
  description: string;
  /** `detail` since 1.1: third dimension of the detail table (missing = age group). */
  dimensions: { rows: Dimension; cols: Dimension; detail?: Dimension };
  zoneA: { customers: number; sources: SourceSystem[]; fields: FieldMapping[] };
  zoneB: {
    survey: {
      title: string;
      fieldStart: string;
      fieldEnd: string;
      invited: number;
      started: number;
      completed: number;
      valid: number;
    };
    responsesByWeek: { week: string; responses: number; cumulative: number }[];
    consent: { survey: number; linkage: number; withdrawn: number };
    items: { id: string; label: string; scale: string }[];
    consentTexts: { version: string; purpose: string; validFrom: string }[];
  };
  runs: Run[];
}

export type Mechanism = 'MCAR' | 'MAR' | 'MNAR';
export type EvalMethod = 'CC' | 'Hot-Deck' | 'MICE ohne CRM' | 'MICE mit CRM';

export interface BlockARow {
  mechanism: Mechanism;
  method: EvalMethod;
  weighting: boolean;
  estimand: 'θ1' | 'θ2' | 'θ3';
  bias: number;
  rmse: number;
  coverage: number;
  mcseBias: number;
  mcseCoverage: number;
}

export interface BlockBRow {
  mode: 'M1' | 'M2';
  k: number;
  method: string;
  suppressedShare: number;
  informationLoss: number;
  disclosureWithGate: number;
  disclosureWithoutGate: number;
}

export interface Hypothesis {
  id: string;
  statement: string;
  test: string;
  verdict: 'supported' | 'partially' | 'rejected' | 'open';
}

/** Since 1.2: origin of the data the experiment ran on. */
export interface DataSource {
  id: string;
  label: string;
  kind: 'real' | 'synthetic';
  description: string;
  population: number;
  invited: number;
  target: { variable: string; label: string; scaleMin: number; scaleMax: number; topBox: string };
  roles: { role: string; value: string }[];
  citation?: string;
  url?: string;
  release?: string;
  license?: string;
}

/** Since 1.2: one replication under MAR, step by step. */
export interface WalkthroughStep {
  rep: number;
  seed: number;
  population: number;
  invited: number;
  responded: number;
  analysed: number;
  targetMissing: number;
  linked: number;
  truth: number;
  estimates: { method: EvalMethod; weighting: boolean; estimate: number }[];
}

export interface Evaluation {
  tenant: string;
  replications: { blockA: number; blockB: number };
  blockA: BlockARow[];
  blockB: BlockBRow[];
  hypotheses: Hypothesis[];
  dataSource?: DataSource;
  walkthrough?: WalkthroughStep[];
}

export interface DemoData {
  meta: {
    schemaVersion: string;
    generatedAt: string;
    source: 'example' | 'pipeline';
    generator: string;
    /** Since 1.1: origin of the evaluation block; missing = `source`. */
    evaluationSource?: 'example' | 'pipeline';
  };
  tenants: Tenant[];
  evaluation: Evaluation;
  /** Since 1.2: evaluation per data source; the first entry is the default view. */
  evaluations?: Evaluation[];
}
