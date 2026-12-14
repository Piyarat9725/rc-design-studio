import {
  CalculationStep,
  ClassifiedFrameType,
  DesignInput,
  RebarItem,
  SlendernessResult,
  SteelLayer,
} from '../types/engineering';
import {
  solveJacksonMorelandNonSway,
  solveJacksonMorelandSway,
} from './jacksonMoreland';
import { generateBarsFromConfig, getEffectiveDimensions } from './rebarLayout';
import { barAreaFromDiameter, formatNum, getUnitLabels } from './units';

export function resolveBars(input: DesignInput): RebarItem[] {
  if (input.bars && input.bars.length > 0) {
    return input.bars;
  }
  return generateBarsFromConfig(input);
}

/**
 * Groups individual bars into Y-layers for summary display / backward compatibility.
 */
export function resolveSteelLayers(input: DesignInput): SteelLayer[] {
  const bars = resolveBars(input);
  if (bars.length > 0) {
    const map = new Map<number, { y: number; area: number; count: number }>();
    for (const bar of bars) {
      const yKey = Math.round(bar.y * 1000) / 1000;
      const existing = map.get(yKey);
      if (existing) {
        existing.area += bar.area;
        existing.count += 1;
      } else {
        map.set(yKey, { y: bar.y, area: bar.area, count: 1 });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.y - a.y)
      .map((item, idx) => ({
        id: `layer-${idx + 1}`,
        y: item.y,
        area: item.area,
        barCount: item.count,
      }));
  }

  const { materials, section } = input;
  const n = Math.max(4, Math.round(materials.numBars));
  const barArea = barAreaFromDiameter(materials.barDiameter, input.unitSystem);
  const dPrime = materials.cover + materials.tieDiameter + materials.barDiameter / 2;
  const yExtreme = Math.max(0, section.h / 2 - dPrime);
  return [
    { id: 'layer-top', y: yExtreme, area: (n / 2) * barArea, barCount: n / 2 },
    { id: 'layer-bot', y: -yExtreme, area: (n / 2) * barArea, barCount: n / 2 },
  ];
}

function computeJointPsi(
  condition: DesignInput['structural']['topCondition'],
  manualPsi: number,
  colB: number,
  colH: number,
  colLc: number,
  adjColB: number,
  adjColH: number,
  adjColLc: number,
  beamB: number,
  beamH: number,
  beamSpan: number,
  numBeams: number
): number {
  if (condition === 'fixed') return 0.0;
  if (condition === 'pinned') return 1e6;
  if (condition === 'manual') return Math.max(0, manualPsi);

  const iColMain = (colB * Math.pow(colH, 3)) / 12;
  const kColMain = colLc > 0 ? (0.7 * iColMain) / colLc : 0;

  let kColAdj = 0;
  if (adjColB > 0 && adjColH > 0 && adjColLc > 0) {
    const iColAdj = (adjColB * Math.pow(adjColH, 3)) / 12;
    kColAdj = (0.7 * iColAdj) / adjColLc;
  }

  const iBeam = (beamB * Math.pow(beamH, 3)) / 12;
  const kBeamSingle = beamSpan > 0 ? (0.35 * iBeam) / beamSpan : 0;
  const sumKBeam = numBeams * kBeamSingle;

  if (sumKBeam <= 1e-12) return 10.0;
  return (kColMain + kColAdj) / sumKBeam;
}

export function analyzeSlenderness(
  input: DesignInput,
  bars: RebarItem[],
  governingPu: number,
  governingPcApprox: number | null,
  governingM1OverM2: number,
  governingShearTotal: number
): SlendernessResult {
  const u = getUnitLabels(input.unitSystem);
  const dec = 3;
  const steps: CalculationStep[] = [];
  const { structural, materials } = input;
  const { b, h, diameter } = getEffectiveDimensions(input);
  const isCircular = input.section.shape === 'circular';

  const ag = isCircular ? (Math.PI * diameter * diameter) / 4 : b * h;
  const ast = bars.reduce((acc, bar) => acc + bar.area, 0);
  const rhoG = ag > 0 ? ast / ag : 0;

  const isAxisY = input.primaryAxis === 'y';
  const ig = isCircular
    ? (Math.PI * Math.pow(diameter, 4)) / 64
    : isAxisY
    ? (h * Math.pow(b, 3)) / 12
    : (b * Math.pow(h, 3)) / 12;

  const ise = bars.reduce(
    (acc, bar) => acc + bar.area * Math.pow(isAxisY ? bar.z : bar.y, 2),
    0
  );

  const depthForApproxR = isCircular ? diameter : isAxisY ? b : h;
  const rExact = ag > 0 ? Math.sqrt(ig / ag) : 0;
  const rApprox = isCircular ? 0.25 * diameter : 0.3 * depthForApproxR;
  const r = input.designMode === 'CLASSROOM_BENCHMARK' ? rApprox : rExact;
  const rFormulaUsed = input.designMode === 'CLASSROOM_BENCHMARK' ? 'approx_03h' : 'exact';

  const lengthToDimFactor = input.unitSystem === 'SI' ? 1000 : 12;
  const luDim = structural.lu * lengthToDimFactor;
  const lcDim = structural.lc * lengthToDimFactor;

  const sumPu =
    structural.storySumPuOverride !== null && structural.storySumPuOverride > 0
      ? structural.storySumPuOverride
      : structural.numColumnsInStory * Math.abs(governingPu);

  const vus =
    Math.abs(governingShearTotal) > 1e-6
      ? Math.abs(governingShearTotal)
      : Math.abs(structural.vus);
  let stabilityIndexQ: number | null = null;
  if (vus > 1e-9 && lcDim > 0 && structural.deltaO >= 0) {
    stabilityIndexQ = (sumPu * structural.deltaO) / (vus * lcDim);
  }

  let classifiedByQ: ClassifiedFrameType | 'undetermined' = 'undetermined';
  if (stabilityIndexQ !== null) {
    classifiedByQ = stabilityIndexQ <= 0.05 ? 'non-sway' : 'sway';
  }

  let effectiveFrameType: ClassifiedFrameType;
  let nonSwayViolationWarning: string | null = null;

  if (input.frameTypeChoice === 'auto') {
    effectiveFrameType = classifiedByQ === 'sway' ? 'sway' : 'non-sway';
  } else if (input.frameTypeChoice === 'non-sway') {
    effectiveFrameType = 'non-sway';
    if (
      input.analysisType === 'column_stability' &&
      stabilityIndexQ !== null &&
      stabilityIndexQ > 0.05
    ) {
      nonSwayViolationWarning =
        `คำเตือน: ผู้ใช้เลือก Non-sway Frame แต่ค่าดัชนีเสถียรภาพ Q = ${formatNum(stabilityIndexQ, 4)} > 0.05 (ACI 318-19 §6.6.4.3) โครงสร้างนี้เข้าข่าย Sway Frame จึงไม่อนุญาตให้แสดงผลว่าผ่านมาตรฐานในโหมด Non-sway`;
    }
  } else {
    effectiveFrameType = 'sway';
  }

  const isSway = effectiveFrameType === 'sway';

  const psiA = computeJointPsi(
    structural.topCondition,
    structural.manualPsiA,
    b,
    h,
    structural.lc,
    structural.upperColB,
    structural.upperColH,
    structural.upperColLc,
    structural.beamWidth,
    structural.beamDepth,
    structural.beamSpan,
    structural.beamsAtTop
  );

  const psiB = computeJointPsi(
    structural.bottomCondition,
    structural.manualPsiB,
    b,
    h,
    structural.lc,
    structural.lowerColB,
    structural.lowerColH,
    structural.lowerColLc,
    structural.beamWidth,
    structural.beamDepth,
    structural.beamSpan,
    structural.beamsAtBottom
  );

  const k = isSway
    ? solveJacksonMorelandSway(psiA, psiB)
    : solveJacksonMorelandNonSway(psiA, psiB);

  const kMethod = isSway
    ? 'Jackson–Moreland Sway Numerical Root-Finding (ACI 318-19 R6.6.4.4.3)'
    : 'Jackson–Moreland Non-sway Numerical Root-Finding (ACI 318-19 R6.6.4.4.3)';

  const kluOverR = r > 0 ? (k * luDim) / r : 0;
  const slendernessLimit = isSway ? 22 : Math.min(40, 34 + 12 * governingM1OverM2);
  const isSlender = kluOverR > slendernessLimit;
  const exceedsKluR100 = input.analysisType === 'column_stability' && kluOverR > 100;

  steps.push({
    id: 'step-ag',
    category: 'section',
    titleTh: 'พื้นที่หน้าตัดรวมของเสา (Gross Cross-Sectional Area)',
    titleEn: 'Gross Area, Ag',
    formula: isCircular ? 'Ag = π D² / 4' : 'Ag = b × h',
    substitution: isCircular
      ? `π × ${formatNum(diameter, 2)}² / 4`
      : `${formatNum(b, 2)} × ${formatNum(h, 2)}`,
    result: formatNum(ag, 1),
    unit: u.area,
    aciRef: 'ACI 318-19 Notation',
    status: ag > 0 ? 'verified' : 'failed',
  });

  const rhoPercent = rhoG * 100;
  const rhoValid = rhoG >= 0.01 && rhoG <= 0.08;
  steps.push({
    id: 'step-ast',
    category: 'section',
    titleTh: 'พื้นที่หน้าตัดเหล็กเสริมรวมและอัตราส่วนเหล็กเสริม',
    titleEn: 'Total Steel Area Ast & Reinforcement Ratio ρg',
    formula: 'Ast = Σ Asi , ρg = Ast / Ag (0.01 ≤ ρg ≤ 0.08)',
    substitution: `${formatNum(ast, 2)} / ${formatNum(ag, 1)} = ${formatNum(rhoPercent, 2)}%`,
    result: `${formatNum(ast, 2)} ${u.area} (${formatNum(rhoPercent, 2)}%)`,
    unit: u.area,
    aciRef: 'ACI 318-19 §10.6.1.1',
    status: rhoValid ? 'verified' : 'warning',
    note: rhoValid
      ? 'อยู่ในขอบเขต 1% – 8% ตาม ACI 318-19 §10.6.1.1'
      : `อยู่นอกเกณฑ์ 1% – 8% (${formatNum(rhoPercent, 2)}%)`,
  });

  steps.push({
    id: 'step-ig',
    category: 'section',
    titleTh: 'โมเมนต์ความเฉื่อยหน้าตัดคอนกรีต (Gross Moment of Inertia)',
    titleEn: 'Gross Moment of Inertia, Ig',
    formula: isCircular ? 'Ig = π D⁴ / 64' : isAxisY ? 'Iy = h × b³ / 12' : 'Iz = b × h³ / 12',
    substitution: isCircular
      ? `π × ${formatNum(diameter, 2)}⁴ / 64`
      : `(${formatNum(b, 2)} × ${formatNum(h, 2)}³) / 12`,
    result: ig.toExponential(3),
    unit: u.inertia,
    aciRef: 'ACI 318-19 §6.6.3.1.1',
    status: ig > 0 ? 'verified' : 'failed',
  });

  steps.push({
    id: 'step-ise',
    category: 'section',
    titleTh: 'โมเมนต์ความเฉื่อยของเหล็กเสริม (จากพิกัดเหล็กจริง)',
    titleEn: 'Steel Moment of Inertia, Ise',
    formula: isAxisY ? 'Ise,y = Σ (Asi × zi²)' : 'Ise,z = Σ (Asi × yi²)',
    substitution: `${bars.length} bars evaluated directly from bar coordinates`,
    result: ise.toExponential(3),
    unit: u.inertia,
    aciRef: 'ACI 318-19 §6.6.4.4.4(b)',
    status: 'verified',
  });

  steps.push({
    id: 'step-r',
    category: 'slenderness',
    titleTh: 'รัศมีไจเรชัน (Radius of Gyration)',
    titleEn: 'Radius of Gyration, r',
    formula: rFormulaUsed === 'exact' ? 'r = √(Ig / Ag)' : isCircular ? 'r ≈ 0.25 D' : 'r ≈ 0.30 h',
    substitution:
      rFormulaUsed === 'exact'
        ? `√(${ig.toExponential(3)} / ${formatNum(ag, 1)})`
        : `${isCircular ? '0.25' : '0.30'} × ${formatNum(depthForApproxR, 2)}`,
    result: formatNum(r, dec),
    unit: u.sectionDim,
    aciRef: 'ACI 318-19 §6.2.5.2',
    status: 'verified',
  });

  steps.push({
    id: 'step-psi',
    category: 'slenderness',
    titleTh: 'อัตราส่วนความแข็งเกร็งที่จุดต่อปลายบนและปลายล่าง (ψA, ψB)',
    titleEn: 'Joint Stiffness Ratios, ψA & ψB',
    formula: 'ψ = Σ(0.7 Ig,col / lc) / Σ(0.35 Ig,beam / lb)',
    substitution: `Top (${structural.topCondition}): ψA = ${psiA >= 1e5 ? '∞' : formatNum(psiA, 3)}, Bottom (${structural.bottomCondition}): ψB = ${psiB >= 1e5 ? '∞' : formatNum(psiB, 3)}`,
    result: `ψA = ${psiA >= 1e5 ? '∞' : formatNum(psiA, 3)}, ψB = ${psiB >= 1e5 ? '∞' : formatNum(psiB, 3)}`,
    unit: '—',
    aciRef: 'ACI 318-19 §6.6.3.1.1(a) & R6.2.5',
    status: 'verified',
  });

  steps.push({
    id: 'step-k',
    category: 'slenderness',
    titleTh: 'ตัวคูณความยาวประสิทธิผล (Effective Length Factor, k)',
    titleEn: 'Effective Length Factor, k (Jackson–Moreland)',
    formula: isSway
      ? '(ψA·ψB·(π/k)² − 36) / (6(ψA+ψB)) = (π/k) / tan(π/k)'
      : '(ψA·ψB/4)(π/k)² + ((ψA+ψB)/2)(1 − (π/k)/tan(π/k)) + 2tan(π/2k)/(π/k) − 1 = 0',
    substitution: `Numerical root finding for ψA=${psiA >= 1e5 ? '∞' : formatNum(psiA, 3)}, ψB=${psiB >= 1e5 ? '∞' : formatNum(psiB, 3)} (${effectiveFrameType})`,
    result: formatNum(k, 4),
    unit: '—',
    aciRef: 'ACI 318-19 R6.6.4.4.3',
    status: 'verified',
  });

  steps.push({
    id: 'step-q',
    category: 'slenderness',
    titleTh: 'ดัชนีเสถียรภาพของชั้น (Stability Index, Q)',
    titleEn: 'Stability Index, Q',
    formula: 'Q = (ΣPu × Δo) / (Vus × lc) ≤ 0.05 (Non-sway)',
    substitution:
      stabilityIndexQ !== null
        ? `(${formatNum(sumPu, 2)} × ${formatNum(structural.deltaO, 4)}) / (${formatNum(vus, 2)} × ${formatNum(lcDim, 1)})`
        : 'Vus = 0 หรือ Δo ไม่ได้กำหนด',
    result: stabilityIndexQ !== null ? formatNum(stabilityIndexQ, 4) : 'N/A',
    unit: '—',
    aciRef: 'ACI 318-19 §6.6.4.4.1 & §6.6.4.3',
    status:
      nonSwayViolationWarning !== null
        ? 'failed'
        : stabilityIndexQ === null
        ? 'pending_verification'
        : 'verified',
    note:
      nonSwayViolationWarning ??
      (stabilityIndexQ !== null
        ? stabilityIndexQ <= 0.05
          ? 'Q ≤ 0.05 → เข้าข่าย Non-sway Frame'
          : 'Q > 0.05 → เข้าข่าย Sway Frame'
        : undefined),
  });

  steps.push({
    id: 'step-slenderness-ratio',
    category: 'slenderness',
    titleTh: 'อัตราส่วนความชะลูดและขีดจำกัด (Slenderness Ratio klu/r)',
    titleEn: 'Slenderness Check, klu/r vs Limit',
    formula: isSway
      ? 'klu/r ≤ 22 (Sway)'
      : 'klu/r ≤ 34 + 12(M1/M2) ≤ 40 (Non-sway; M1/M2 < 0 single, > 0 double)',
    substitution: `(${formatNum(k, 4)} × ${formatNum(luDim, 1)}) / ${formatNum(r, 2)} = ${formatNum(kluOverR, 2)} vs Limit ${formatNum(slendernessLimit, 2)}`,
    result: `${formatNum(kluOverR, 2)} (${isSlender ? 'Slender' : 'Short'})`,
    unit: '—',
    aciRef: 'ACI 318-19 Table 6.2.5.1 & §6.2.5.3',
    status: exceedsKluR100 ? 'failed' : 'verified',
  });

  void governingPcApprox;
  void materials;

  return {
    ag,
    ast,
    rhoG,
    ig,
    ise,
    r,
    rFormulaUsed,
    psiA,
    psiB,
    k,
    kMethod,
    kluOverR,
    slendernessLimit,
    isSlender,
    exceedsKluR100,
    stabilityIndexQ,
    classifiedByQ,
    effectiveFrameType,
    nonSwayViolationWarning,
    steps,
  };
}
