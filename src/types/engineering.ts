export type UnitSystem = 'SI' | 'US';

export type AnalysisType = 'section_only' | 'column_stability';
export type FrameTypeChoice = 'auto' | 'non-sway' | 'sway';
export type ClassifiedFrameType = 'non-sway' | 'sway';
export type BendingType = 'uniaxial' | 'biaxial';
export type SectionShape = 'rectangular' | 'square' | 'circular' | 'custom';
export type BendingAxis = 'z' | 'y'; // 'z' = bending about Z-axis (depth h along Y), 'y' = bending about Y-axis (width b along Z)

export type DesignMode = 'ACI_318_19' | 'CLASSROOM_BENCHMARK';
export type EIMethod = 'auto' | 'a_04EcIg' | 'b_02EcIg_EsIse' | 'c_EcI';
export type EndCondition = 'frame' | 'fixed' | 'pinned' | 'manual';
export type CurvatureMode = 'auto' | 'single' | 'double';
export type TieType = 'tied' | 'spiral';

export type LayoutMode =
  | 'rectangular_perimeter'
  | 'two_face'
  | 'circular'
  | 'unequal_spacing'
  | 'layer_based'
  | 'manual';

export type LoadInputMode = 'direct' | 'load_cases';

export type PresetId =
  | 'shortcol_demo'
  | 'classroom_nonsway'
  | 'classroom_sway'
  | 'group_1_ans'
  | 'group_2_as'
  | 'group_3_bns'
  | 'group_4_bs'
  | 'pca_11_1'
  | 'pca_11_2'
  | 'custom';

export type TopTabId =
  | 'main-input'
  | 'slenderness'
  | 'interaction'
  | 'biaxial'
  | 'crack-control'
  | 'calculations'
  | 'optimization'
  | 'verification'
  | 'report'
  | 'settings'
  | 'about';

export interface RebarItem {
  id: string;
  barNo: number;
  diameter: number; // mm (SI) or in (US)
  area: number; // mm² (SI) or in² (US)
  /** Vertical coordinate Y from geometric centroid (+ top, - bottom) in mm or in */
  y: number;
  /** Horizontal coordinate Z from geometric centroid (+ right, - left) in mm or in */
  z: number;
}

export interface SteelLayer {
  id: string;
  y: number;
  area: number;
  barCount: number;
}

export interface RebarLayoutConfig {
  mode: LayoutMode;
  barsTop: number;
  barsBottom: number;
  barsLeft: number;
  barsRight: number;
  circularCount: number;
  unequalEdgeOffsets: string; // comma-separated Y-offsets or Z-ratios
  layerSpec: string; // e.g. "5@6.75, 2@3.375, 2@0, 2@-3.375, 5@-6.75"
}

export interface MaterialProperties {
  fc: number; // MPa (SI) or psi (US)
  fy: number; // MPa (SI) or psi (US)
  ecAuto: boolean;
  ecFormula: '4700sqrt' | 'wc15';
  ec: number; // MPa (SI) or ksi (US)
  es: number; // MPa (SI, 200000) or ksi (US, 29000)
  concreteDensity: number; // kg/m³ (SI) or pcf (US)
  cover: number; // mm (SI) or in (US)
  tieType: TieType;
  tieDiameter: number; // mm (SI) or in (US)
  barDiameter: number; // mm (SI) or in (US)
  barLabel: string;
  numBars: number;
  useCustomLayers: boolean;
  steelLayers: SteelLayer[];
}

export interface SectionGeometry {
  shape: SectionShape;
  b: number; // width along Z (mm or in)
  h: number; // depth along Y (mm or in)
  diameter: number; // diameter D for circular (mm or in)
}

export interface StructuralModel {
  lc: number;
  lu: number;
  beamWidth: number;
  beamDepth: number;
  beamSpan: number;
  beamsAtTop: number;
  beamsAtBottom: number;
  upperColB: number;
  upperColH: number;
  upperColLc: number;
  lowerColB: number;
  lowerColH: number;
  lowerColLc: number;
  topCondition: EndCondition;
  bottomCondition: EndCondition;
  manualPsiA: number;
  manualPsiB: number;
  numColumnsInStory: number;
  deltaO: number;
  vus: number;
  storySumPuOverride: number | null;
  storySumPcOverride: number | null;
  hasTransverseLoadsBetweenEnds: boolean;
  curvatureMode: CurvatureMode;
}

export type LoadCategory = 'D' | 'L' | 'Lr' | 'W_pos' | 'W_neg' | 'E' | 'Custom';

export interface LoadCase {
  id: string;
  name: string;
  category: LoadCategory;
  isLateral: boolean;
  isSustained: boolean;
  axial: number; // kN or kip
  mTop: number; // kN·m or kip·ft (Y-plane bending)
  mBot: number; // kN·m or kip·ft
  shear: number; // kN or kip
}

export interface LoadCombination {
  id: string;
  name: string;
  active: boolean;
  includeWindDirectionCheck: boolean;
  factors: Record<string, number>;
}

export interface DirectLoadRow {
  id: string;
  loadId: string;
  active: boolean;
  pu: number; // kN or kip
  muy: number; // kN·m or kip·ft (moment causing bending in Y-Z / about Y-axis)
  muz: number; // kN·m or kip·ft (moment causing bending in X-Y / about Z-axis)
  includesSecondOrder: boolean;
}

export interface DesignInput {
  projectName: string;
  columnId: string;
  designerName: string;
  checkerName: string;
  designDate: string;
  presetId: PresetId;
  unitSystem: UnitSystem;
  analysisType: AnalysisType;
  frameTypeChoice: FrameTypeChoice;
  bendingType: BendingType;
  primaryAxis: BendingAxis;
  designMode: DesignMode;
  eiMethod: EIMethod;
  loadInputMode: LoadInputMode;
  materials: MaterialProperties;
  section: SectionGeometry;
  layoutConfig: RebarLayoutConfig;
  bars: RebarItem[];
  structural: StructuralModel;
  directLoads: DirectLoadRow[];
  loadCases: LoadCase[];
  loadCombinations: LoadCombination[];
}

export type VerificationBadgeStatus =
  | 'verified'
  | 'warning'
  | 'failed'
  | 'pending_verification'
  | 'not_implemented';

export interface CalculationStep {
  id: string;
  category: 'section' | 'slenderness' | 'magnification' | 'pm' | 'biaxial' | 'crack';
  titleTh: string;
  titleEn: string;
  formula: string;
  substitution: string;
  result: string;
  unit: string;
  aciRef: string;
  status: VerificationBadgeStatus;
  note?: string;
}

export interface RebarValidationIssue {
  severity: 'error' | 'warning';
  barNo?: number;
  code: 'cover' | 'spacing' | 'overlap' | 'outside' | 'min_bars';
  message: string;
}

export interface SectionPropertiesResult {
  ag: number;
  ast: number;
  rhoG: number;
  iz: number; // moment of inertia for bending in Y (bh³/12 for rect)
  iy: number; // moment of inertia for bending in Z (hb³/12 for rect)
  iseZ: number; // Σ As_i * y_i²
  iseY: number; // Σ As_i * z_i²
  modularRatioN: number;
  transformedArea: number;
  transformedIz: number;
  transformedIy: number;
  centroidY: number; // geometric centroid Y (0)
  centroidZ: number; // geometric centroid Z (0)
  steelCentroidY: number;
  steelCentroidZ: number;
  transformedCentroidY: number;
  transformedCentroidZ: number;
  rz: number;
  ry: number;
  rebarIssues: RebarValidationIssue[];
}

export interface SlendernessResult {
  ag: number;
  ast: number;
  rhoG: number;
  ig: number;
  ise: number;
  r: number;
  rFormulaUsed: 'exact' | 'approx_03h';
  psiA: number;
  psiB: number;
  k: number;
  kMethod: string;
  kluOverR: number;
  slendernessLimit: number;
  isSlender: boolean;
  exceedsKluR100: boolean;
  stabilityIndexQ: number | null;
  classifiedByQ: ClassifiedFrameType | 'undetermined';
  effectiveFrameType: ClassifiedFrameType;
  nonSwayViolationWarning: string | null;
  steps: CalculationStep[];
}

export interface ComboMagnificationDetail {
  comboId: string;
  comboName: string;
  pu: number;
  pns: number;
  ps: number;
  mTop: number;
  mBot: number;
  m1: number;
  m2: number;
  m1ns: number;
  m2ns: number;
  m1s: number;
  m2s: number;
  m1OverM2: number;
  curvatureLabel: 'single' | 'double';
  betaDns: number;
  betaDs: number;
  eiUsed: number;
  eiMethodUsed: 'a_04EcIg' | 'b_02EcIg_EsIse' | 'c_EcI';
  eiReason: string;
  pc: number;
  cm: number;
  m2Min: number;
  deltaNs: number | null;
  deltaS: number | null;
  isUnstableNs: boolean;
  isUnstableS: boolean;
  unstableReason: string | null;
  mc: number;
  mcEnds: number;
  mcAlongLength: number;
  alongLengthControls: boolean;
  shearTotal: number;
  qCombo: number | null;
}

export interface MagnificationResult {
  eiOptions: {
    a: number;
    b: number;
    c: number;
    recommended: 'a_04EcIg' | 'b_02EcIg_EsIse' | 'c_EcI';
    explanation: string;
  };
  governingComboId: string | null;
  comboDetails: ComboMagnificationDetail[];
  hasInstabilityWarning: boolean;
  instabilityMessages: string[];
  steps: CalculationStep[];
}

export interface BarStrainDetail {
  barNo: number;
  area: number;
  y: number;
  z: number;
  d: number; // distance from extreme compression fiber
  strain: number;
  stress: number; // MPa or ksi
  inCompressionBlock: boolean;
  force: number; // kN or kip
  momentArm: number; // mm or in
  moment: number; // kN·m or kip·ft
}

export interface StrainCompatibilitySnapshot {
  c: number;
  a: number;
  beta1: number;
  epsilonCu: number;
  concreteForceCc: number;
  concreteArm: number;
  concreteMoment: number;
  pn: number;
  mn: number;
  epsilonT: number;
  phi: number;
  phiPn: number;
  phiMn: number;
  phiPnMax: number;
  zone: PMPoint['zone'];
  barDetails: BarStrainDetail[];
}

export interface PMPoint {
  c: number;
  a: number;
  epsilonT: number;
  phi: number;
  pn: number;
  mn: number; // signed (+ for positive moment branch, - for negative moment branch)
  phiPn: number;
  phiMn: number; // signed
  zone: 'compression_controlled' | 'transition' | 'tension_controlled' | 'pure_tension';
}

export interface DemandCapacityRow {
  loadId: string;
  label: string;
  pu: number; // kN or kip
  muy: number; // kN·m or kip·ft
  muz: number; // kN·m or kip·ft
  mc: number; // design magnified moment on primary axis (or resultant)
  phiMnyAtPu: number; // Y-axis capacity at Pu
  phiMnzAtPu: number; // Z-axis capacity at Pu
  phiPnMax: number;
  phiPt: number;
  dcRatio: number; // Demand / Capacity Ratio
  breslerExponent?: number;
  biaxialContourRatio?: number;
  isUnstable: boolean;
  status: 'PASS' | 'FAIL' | 'NOT_IMPLEMENTED';
  statusReason: string;
}

export interface PMDiagramAxisResult {
  axis: BendingAxis;
  beta1: number;
  p0: number;
  phiPnMax: number;
  pt: number;
  phiPt: number;
  balancedPoint: PMPoint;
  pureBendingPoint: PMPoint;
  positiveCurve: PMPoint[];
  negativeCurve: PMPoint[];
  closedCurve: PMPoint[]; // -M branch -> top -> +M branch -> bottom
}

export interface PMDiagramResult {
  beta1: number;
  p0: number;
  phiPnMax: number;
  pt: number;
  phiPt: number;
  balancedPoint: PMPoint;
  pureBendingPoint: PMPoint;
  curve: PMPoint[]; // primary axis positive curve (backward compatible)
  axisZ: PMDiagramAxisResult; // bending about Z (depth h)
  axisY: PMDiagramAxisResult; // bending about Y (width b)
  demandCapacityRows: DemandCapacityRow[];
  governingRow: DemandCapacityRow | null;
  maxUtilization: number;
  overallPass: boolean;
  steps: CalculationStep[];
}

export interface BiaxialContourPoint {
  angleDeg: number;
  phiMny: number;
  phiMnz: number;
}

export interface BiaxialCheckResult {
  implemented: boolean;
  puReference: number;
  contourAtPu: BiaxialContourPoint[];
  alphaBresler: number;
  rows: DemandCapacityRow[];
  governingRatio: number;
  passes: boolean;
  steps: CalculationStep[];
}

export interface CrackControlResult {
  applicable: boolean;
  hasFlexuralTension: boolean;
  serviceMoment: number;
  serviceAxial: number;
  frModulusOfRupture: number;
  extremeTensionStress: number;
  fsService: number;
  maxBarSpacingAllowed: number;
  actualMaxBarSpacing: number;
  passes: boolean | null;
  statusText: string;
  steps: CalculationStep[];
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  field: string;
  messageTh: string;
  messageEn: string;
  aciRef?: string;
}

export interface DesignResult {
  isValidInput: boolean;
  isImplemented: boolean;
  notImplementedReason: string | null;
  validationIssues: ValidationIssue[];
  steelLayersResolved: SteelLayer[];
  sectionProperties: SectionPropertiesResult;
  slenderness: SlendernessResult;
  magnification: MagnificationResult;
  pmDiagram: PMDiagramResult;
  biaxial: BiaxialCheckResult;
  crackControl: CrackControlResult;
  overallStatus: VerificationBadgeStatus;
  summaryReasons: string[];
}

export interface OptimizationConfig {
  minWidth: number;
  maxWidth: number;
  minDepth: number;
  maxDepth: number;
  stepSize: number;
  allowedBarDiameters: number[];
  minBars: number;
  maxBars: number;
  concretePricePerVol: number;
  steelPricePerWeight: number;
  formworkPricePerArea: number;
  targetMaxUtilization: number;
}

export interface OptimizationCandidate {
  id: string;
  b: number;
  h: number;
  barDiameter: number;
  barLabel: string;
  numBars: number;
  rhoG: number;
  psiA: number;
  psiB: number;
  k: number;
  ei: number;
  pc: number;
  mc: number;
  utilization: number;
  concreteVolume: number;
  steelWeight: number;
  formworkArea: number;
  totalCost: number | null;
  hasCostData: boolean;
  passes: boolean;
  status: VerificationBadgeStatus;
  reason: string;
}

export type SensitivityVariable =
  | 'lu'
  | 'section_size'
  | 'fc'
  | 'pu'
  | 'wind'
  | 'm1_over_m2'
  | 'k';

export interface SensitivityPoint {
  xValue: number;
  xLabel: string;
  deltaNs: number | null;
  deltaS: number | null;
  mc: number;
  utilization: number;
  isUnstable: boolean;
}

export interface VerificationTestResult {
  id: 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6';
  titleTh: string;
  titleEn: string;
  description: string;
  metricName: string;
  expectedValue: string;
  calculatedValue: string;
  percentError: number | null;
  tolerancePercent: number | null;
  status: 'PASS' | 'FAIL' | 'WARN_VERIFIED';
  details: string;
}

export interface AppSettings {
  siteName: string;
  authorName: string;
  institutionName: string;
  customLogoUrl: string;
  themeMode: 'light' | 'dark';
  accentTheme: 'navy' | 'slate' | 'indigo';
  languageMode: 'bilingual' | 'en';
  defaultUnitSystem: UnitSystem;
  decimals: 2 | 3 | 4;
  defaultFcSI: number;
  defaultFySI: number;
  defaultFrameType: FrameTypeChoice;
  reportIncludeSteps: boolean;
  reportIncludeReferences: boolean;
  reportHeaderNote: string;
}
