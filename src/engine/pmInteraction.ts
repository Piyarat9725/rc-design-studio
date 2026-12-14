import {
  BarStrainDetail,
  BendingAxis,
  CalculationStep,
  ComboMagnificationDetail,
  DemandCapacityRow,
  DesignInput,
  PMDiagramAxisResult,
  PMDiagramResult,
  PMPoint,
  RebarItem,
  SlendernessResult,
  StrainCompatibilitySnapshot,
} from '../types/engineering';
import { getEffectiveDimensions } from './rebarLayout';
import { formatNum, getUnitLabels } from './units';

export function computeBeta1(fcInternal: number, isSI: boolean): number {
  if (isSI) {
    if (fcInternal <= 28) return 0.85;
    return Math.max(0.65, 0.85 - (0.05 * (fcInternal - 28)) / 7);
  } else {
    if (fcInternal <= 4.0) return 0.85;
    return Math.max(0.65, 0.85 - 0.05 * (fcInternal - 4.0));
  }
}

export function computePhi(
  epsilonT: number,
  epsilonTy: number,
  tieType: 'tied' | 'spiral',
  designMode: DesignInput['designMode']
): { phi: number; zone: PMPoint['zone'] } {
  const phiComp = tieType === 'spiral' ? 0.75 : 0.65;
  // ACI 318-19 uses εty = fy/Es and εty + 0.003; Benchmark (ACI 318-11/14) uses 0.002 and 0.005 for Grade 60
  const epsCompLimit = designMode === 'CLASSROOM_BENCHMARK' ? 0.002 : epsilonTy;
  const epsTensLimit =
    designMode === 'CLASSROOM_BENCHMARK' ? 0.005 : epsilonTy + 0.003;

  if (epsilonT <= epsCompLimit) {
    return { phi: phiComp, zone: 'compression_controlled' };
  }
  if (epsilonT >= epsTensLimit) {
    return { phi: 0.9, zone: 'tension_controlled' };
  }
  const phi =
    phiComp + ((0.9 - phiComp) * (epsilonT - epsCompLimit)) / (epsTensLimit - epsCompLimit);
  return { phi, zone: 'transition' };
}

/**
 * Integrates concrete compression block force & moment about centroid for rectangular or circular section.
 * Depth a is measured from extreme compression fiber [0, hSection].
 */
function integrateConcreteStressBlock(
  shape: DesignInput['section']['shape'],
  bWidth: number,
  hDepth: number,
  diameter: number,
  fc: number,
  a: number
): { cc: number; arm: number } {
  const clampedA = Math.min(shape === 'circular' ? diameter : hDepth, Math.max(0, a));
  if (clampedA <= 1e-9) return { cc: 0, arm: 0 };

  if (shape !== 'circular') {
    const cc = 0.85 * fc * clampedA * bWidth;
    const arm = hDepth / 2 - clampedA / 2;
    return { cc, arm };
  }

  // Exact strip integration for circular column of radius R
  const R = diameter / 2;
  const strips = 100;
  const dy = clampedA / strips;
  let cc = 0;
  let mc = 0;
  for (let i = 0; i < strips; i++) {
    const d = (i + 0.5) * dy; // distance from top fiber
    const y = R - d; // coordinate from centroid (+ top, - bottom)
    const widthAtY = 2 * Math.sqrt(Math.max(0, R * R - y * y));
    const dForce = 0.85 * fc * widthAtY * dy;
    cc += dForce;
    mc += dForce * y;
  }
  const arm = cc > 1e-9 ? mc / cc : 0;
  return { cc, arm };
}

/**
 * Evaluates exact bar-by-bar strain compatibility at a given neutral axis depth c.
 * sign = +1 means compression at +coord face (+M); sign = -1 means compression at -coord face (-M).
 */
export function evaluateSnapshotAtNeutralAxis(
  input: DesignInput,
  bars: RebarItem[],
  axis: BendingAxis,
  cInput: number,
  sign: 1 | -1 = 1
): StrainCompatibilitySnapshot {
  const isSI = input.unitSystem === 'SI';
  const fc = isSI ? input.materials.fc : input.materials.fc / 1000; // MPa or ksi
  const fy = isSI ? input.materials.fy : input.materials.fy / 1000; // MPa or ksi
  const es = input.materials.es;
  const { b, h, diameter } = getEffectiveDimensions(input);
  const shape = input.section.shape;

  const hSection = shape === 'circular' ? diameter : axis === 'z' ? h : b;
  const bSection = shape === 'circular' ? diameter : axis === 'z' ? b : h;

  const beta1 = computeBeta1(fc, isSI);
  const epsilonCu = 0.003;
  const epsilonTy = fy / es;
  const tieType = input.materials.tieType;
  const phiComp = tieType === 'spiral' ? 0.75 : 0.65;
  const alphaMax = tieType === 'spiral' ? 0.85 : 0.8;

  const forceFactor = isSI ? 1e-3 : 1; // N -> kN or kip
  const momentFactor = isSI ? 1e-6 : 1 / 12; // N·mm -> kN·m or kip·ft

  const ag = shape === 'circular' ? (Math.PI * diameter * diameter) / 4 : b * h;
  const ast = bars.reduce((s, bar) => s + bar.area, 0);
  const p0 = (0.85 * fc * (ag - ast) + fy * ast) * forceFactor;
  const phiPnMax = alphaMax * phiComp * p0;

  const c = Math.max(1e-4, cInput);
  const a = Math.min(hSection, Math.max(0, beta1 * c));

  const { cc: ccInternal, arm: concArm } = integrateConcreteStressBlock(
    shape,
    bSection,
    hSection,
    diameter,
    fc,
    a
  );
  const mcConcInternal = ccInternal * concArm;

  let fsTotalInternal = 0;
  let msTotalInternal = 0;
  let maxTensileStrain = -0.003;

  const barDetails: BarStrainDetail[] = bars.map((bar) => {
    const coord = sign * (axis === 'z' ? bar.y : bar.z);
    const di = hSection / 2 - coord; // distance from extreme compression fiber
    const epsS = (epsilonCu * (c - di)) / c; // + compression, - tension
    if (-epsS > maxTensileStrain) {
      maxTensileStrain = -epsS;
    }

    const stressInternal = Math.max(-fy, Math.min(fy, es * epsS)); // MPa or ksi
    const inBlock = di < a;
    const concDisplaced = inBlock ? 0.85 * fc : 0;
    const forceInternal = bar.area * (stressInternal - concDisplaced);
    const momentArm = coord; // relative to centroid (+ toward compression face)
    const momentInternal = forceInternal * momentArm;

    fsTotalInternal += forceInternal;
    msTotalInternal += momentInternal;

    return {
      barNo: bar.barNo,
      area: bar.area,
      y: bar.y,
      z: bar.z,
      d: di,
      strain: epsS,
      stress: isSI ? stressInternal : stressInternal, // MPa or ksi
      inCompressionBlock: inBlock,
      force: forceInternal * forceFactor,
      momentArm,
      moment: sign * momentInternal * momentFactor,
    };
  });

  const pnInternal = ccInternal + fsTotalInternal;
  const mnInternal = mcConcInternal + msTotalInternal;

  const pn = pnInternal * forceFactor;
  const mnSigned = sign * mnInternal * momentFactor;
  const { phi, zone } = computePhi(
    maxTensileStrain,
    epsilonTy,
    tieType,
    input.designMode
  );

  return {
    c,
    a,
    beta1,
    epsilonCu,
    concreteForceCc: ccInternal * forceFactor,
    concreteArm: concArm,
    concreteMoment: sign * mcConcInternal * momentFactor,
    pn,
    mn: mnSigned,
    epsilonT: maxTensileStrain,
    phi,
    phiPn: Math.min(phiPnMax, phi * pn),
    phiMn: phi * mnSigned,
    phiPnMax,
    zone,
    barDetails,
  };
}

function buildBranchCurve(
  input: DesignInput,
  bars: RebarItem[],
  axis: BendingAxis,
  sign: 1 | -1
): {
  curve: PMPoint[];
  p0: number;
  phiPnMax: number;
  pt: number;
  phiPt: number;
  beta1: number;
  balancedPoint: PMPoint;
  pureBendingPoint: PMPoint;
} {
  const isSI = input.unitSystem === 'SI';
  const fc = isSI ? input.materials.fc : input.materials.fc / 1000;
  const fy = isSI ? input.materials.fy : input.materials.fy / 1000;
  const es = input.materials.es;
  const { b, h, diameter } = getEffectiveDimensions(input);
  const shape = input.section.shape;
  const hSection = shape === 'circular' ? diameter : axis === 'z' ? h : b;

  const beta1 = computeBeta1(fc, isSI);
  const tieType = input.materials.tieType;
  const phiComp = tieType === 'spiral' ? 0.75 : 0.65;
  const alphaMax = tieType === 'spiral' ? 0.85 : 0.8;
  const forceFactor = isSI ? 1e-3 : 1;

  const ag = shape === 'circular' ? (Math.PI * diameter * diameter) / 4 : b * h;
  const ast = bars.reduce((s, bar) => s + bar.area, 0);
  const p0 = (0.85 * fc * (ag - ast) + fy * ast) * forceFactor;
  const phiPnMax = alphaMax * phiComp * p0;
  const pt = -fy * ast * forceFactor;
  const phiPt = 0.9 * pt;

  const epsilonTy = fy / es;
  const dt = bars.reduce(
    (mx, bar) => Math.max(mx, hSection / 2 - sign * (axis === 'z' ? bar.y : bar.z)),
    hSection * 0.85
  );
  const cBalanced = (0.003 / (0.003 + epsilonTy)) * dt;
  const cTensionControlled = (0.003 / (0.003 + epsilonTy + 0.003)) * dt;

  const cSamples = new Set<number>();
  for (let i = 0; i <= 64; i++) {
    const frac = i / 64;
    const cVal = hSection * 3.5 * Math.pow(0.015 / 3.5, frac);
    cSamples.add(cVal);
  }
  cSamples.add(hSection / beta1);
  cSamples.add(hSection);
  cSamples.add(cBalanced);
  cSamples.add(cTensionControlled);

  const sortedCs = Array.from(cSamples).sort((aVal, bVal) => bVal - aVal);

  const rawPoints: PMPoint[] = sortedCs.map((cVal) => {
    const snap = evaluateSnapshotAtNeutralAxis(input, bars, axis, cVal, sign);
    return {
      c: snap.c,
      a: snap.a,
      epsilonT: snap.epsilonT,
      phi: snap.phi,
      pn: snap.pn,
      mn: snap.mn,
      phiPn: snap.phi * snap.pn, // uncapped first for exact cap intersection
      phiMn: snap.phiMn,
      zone: snap.zone,
    };
  });

  const pureCompPoint: PMPoint = {
    c: Infinity,
    a: hSection,
    epsilonT: -0.003,
    phi: phiComp,
    pn: p0,
    mn: 0,
    phiPn: phiComp * p0,
    phiMn: 0,
    zone: 'compression_controlled',
  };

  const pureTensPoint: PMPoint = {
    c: 0,
    a: 0,
    epsilonT: 0.05,
    phi: 0.9,
    pn: pt,
    mn: 0,
    phiPn: phiPt,
    phiMn: 0,
    zone: 'pure_tension',
  };

  const combined = [pureCompPoint, ...rawPoints, pureTensPoint];

  // Apply phiPnMax cap cleanly with corner point
  const cappedCurve: PMPoint[] = [];
  for (let i = 0; i < combined.length; i++) {
    const cur = combined[i];
    if (i > 0) {
      const prev = combined[i - 1];
      if (prev.phiPn > phiPnMax && cur.phiPn < phiPnMax) {
        const ratio = (prev.phiPn - phiPnMax) / (prev.phiPn - cur.phiPn);
        const mAtCap = prev.phiMn + ratio * (cur.phiMn - prev.phiMn);
        const mnAtCap = prev.mn + ratio * (cur.mn - prev.mn);
        cappedCurve.push({
          ...cur,
          pn: phiPnMax / cur.phi,
          mn: mnAtCap,
          phiPn: phiPnMax,
          phiMn: mAtCap,
        });
      }
    }
    cappedCurve.push({
      ...cur,
      phiPn: Math.min(cur.phiPn, phiPnMax),
    });
  }

  const balSnap = evaluateSnapshotAtNeutralAxis(input, bars, axis, cBalanced, sign);
  const balancedPoint: PMPoint = {
    c: balSnap.c,
    a: balSnap.a,
    epsilonT: balSnap.epsilonT,
    phi: balSnap.phi,
    pn: balSnap.pn,
    mn: balSnap.mn,
    phiPn: Math.min(balSnap.phiPn, phiPnMax),
    phiMn: balSnap.phiMn,
    zone: balSnap.zone,
  };

  // Bisection for pure bending (Pn = 0)
  let lo = 0.01 * hSection;
  let hi = hSection;
  for (let i = 0; i < 40; i++) {
    const mid = 0.5 * (lo + hi);
    const sMid = evaluateSnapshotAtNeutralAxis(input, bars, axis, mid, sign);
    if (sMid.pn > 0) hi = mid;
    else lo = mid;
  }
  const pbSnap = evaluateSnapshotAtNeutralAxis(input, bars, axis, 0.5 * (lo + hi), sign);
  const pureBendingPoint: PMPoint = {
    c: pbSnap.c,
    a: pbSnap.a,
    epsilonT: pbSnap.epsilonT,
    phi: pbSnap.phi,
    pn: pbSnap.pn,
    mn: pbSnap.mn,
    phiPn: pbSnap.phiPn,
    phiMn: pbSnap.phiMn,
    zone: pbSnap.zone,
  };

  return {
    curve: cappedCurve,
    p0,
    phiPnMax,
    pt,
    phiPt,
    beta1,
    balancedPoint,
    pureBendingPoint,
  };
}

export function buildAxisPMResult(
  input: DesignInput,
  bars: RebarItem[],
  axis: BendingAxis
): PMDiagramAxisResult {
  const pos = buildBranchCurve(input, bars, axis, 1);
  const neg = buildBranchCurve(input, bars, axis, -1);

  // Closed loop from top P0 -> +M branch -> bottom Pt -> reversed -M branch -> top P0
  const closedCurve: PMPoint[] = [
    { ...pos.curve[0], phiMn: 0, mn: 0, phiPn: pos.phiPnMax },
    ...pos.curve.slice(1),
    ...[...neg.curve].reverse().slice(1),
    { ...pos.curve[0], phiMn: 0, mn: 0, phiPn: pos.phiPnMax },
  ];

  return {
    axis,
    beta1: pos.beta1,
    p0: pos.p0,
    phiPnMax: pos.phiPnMax,
    pt: pos.pt,
    phiPt: pos.phiPt,
    balancedPoint: pos.balancedPoint,
    pureBendingPoint: pos.pureBendingPoint,
    positiveCurve: pos.curve,
    negativeCurve: neg.curve,
    closedCurve,
  };
}

/**
 * Interpolates design moment capacity φMn at exact axial load Pu along positive or negative branch.
 */
export function interpolateCapacityAtPu(
  curve: PMPoint[],
  phiPnMax: number,
  phiPt: number,
  pu: number
): number {
  if (pu > phiPnMax + 1e-6 || pu < phiPt - 1e-6) {
    return 0;
  }
  // Find segment where phiPn transitions across pu (curve goes top-to-bottom descending in P)
  for (let i = 0; i < curve.length - 1; i++) {
    const p1 = curve[i].phiPn;
    const p2 = curve[i + 1].phiPn;
    const m1 = Math.abs(curve[i].phiMn);
    const m2 = Math.abs(curve[i + 1].phiMn);

    if ((p1 >= pu && p2 <= pu) || (p1 <= pu && p2 >= pu)) {
      if (Math.abs(p1 - p2) < 1e-9) {
        return Math.max(m1, m2);
      }
      const frac = (pu - p1) / (p2 - p1);
      return Math.max(0, m1 + frac * (m2 - m1));
    }
  }
  return 0;
}

export function analyzePMInteraction(
  input: DesignInput,
  bars: RebarItem[],
  slenderness: SlendernessResult,
  comboDetails: ComboMagnificationDetail[]
): PMDiagramResult {
  const u = getUnitLabels(input.unitSystem);
  const axisZ = buildAxisPMResult(input, bars, 'z');
  const axisY = buildAxisPMResult(input, bars, 'y');

  const primaryRes = input.primaryAxis === 'y' ? axisY : axisZ;
  const isCustomNotImpl = input.section.shape === 'custom';

  const demandCapacityRows: DemandCapacityRow[] = [];

  if (input.loadInputMode === 'direct') {
    // Mode A: Direct Factored Loads
    const activeRows = input.directLoads.filter((d) => d.active);
    const govMag = comboDetails[0];

    for (const row of activeRows) {
      const pu = row.pu;
      let muy = row.muy;
      let muz = row.muz;
      let isUnstable = false;

      // Apply column stability magnification ONLY if Column Stability Analysis is active AND 2nd-order is NOT already included
      if (input.analysisType === 'column_stability' && !row.includesSecondOrder) {
        // Compute δns using primary axis stiffness if not already computed
        const pc = govMag?.pc ?? 0;
        const mPrimary = input.primaryAxis === 'y' ? Math.abs(muy) : Math.abs(muz);
        const hDim = input.primaryAxis === 'y' ? input.section.b : input.section.h;
        const m2Min =
          pu > 0
            ? input.unitSystem === 'SI'
              ? (pu * (15 + 0.03 * hDim)) / 1000
              : (pu * (0.6 + 0.03 * hDim)) / 12
            : 0;
        const cm = 1.0; // Single load value without opposite-end moment ratio -> conservative Cm=1.0
        if (pu > 0 && (pc <= 0 || pu >= 0.75 * pc)) {
          isUnstable = true;
        } else if (pu > 0) {
          const dns = Math.max(1.0, cm / (1 - pu / (0.75 * pc)));
          const magnified = dns * Math.max(mPrimary, m2Min);
          if (input.primaryAxis === 'y') muy = Math.sign(muy || 1) * magnified;
          else muz = Math.sign(muz || 1) * magnified;
        }
      }

      const mc = input.primaryAxis === 'y' ? Math.abs(muy) : Math.abs(muz);
      const phiMnzAtPu = interpolateCapacityAtPu(
        muz >= 0 ? axisZ.positiveCurve : axisZ.negativeCurve,
        axisZ.phiPnMax,
        axisZ.phiPt,
        pu
      );
      const phiMnyAtPu = interpolateCapacityAtPu(
        muy >= 0 ? axisY.positiveCurve : axisY.negativeCurve,
        axisY.phiPnMax,
        axisY.phiPt,
        pu
      );

      const capPrimary = input.primaryAxis === 'y' ? phiMnyAtPu : phiMnzAtPu;
      const axialExceeded = pu > primaryRes.phiPnMax + 1e-6 || pu < primaryRes.phiPt - 1e-6;
      const dcRatio = isUnstable
        ? 9.99
        : axialExceeded
        ? Math.max(1.2, Math.abs(pu / (primaryRes.phiPnMax || 1)))
        : capPrimary > 1e-9
        ? mc / capPrimary
        : mc > 1e-6
        ? 9.99
        : 0;

      const passes =
        !isCustomNotImpl &&
        !isUnstable &&
        !axialExceeded &&
        dcRatio <= 1.0 + 1e-6;

      demandCapacityRows.push({
        loadId: row.loadId,
        label: row.loadId,
        pu,
        muy,
        muz,
        mc,
        phiMnyAtPu,
        phiMnzAtPu,
        phiPnMax: primaryRes.phiPnMax,
        phiPt: primaryRes.phiPt,
        dcRatio,
        isUnstable,
        status: isCustomNotImpl ? 'NOT_IMPLEMENTED' : passes ? 'PASS' : 'FAIL',
        statusReason: isCustomNotImpl
          ? 'Custom Section ยังไม่เปิดใช้งาน'
          : isUnstable
          ? 'Pu ≥ 0.75 Pc (ไม่เสถียร)'
          : axialExceeded
          ? `Pu เกินขีดจำกัด [${formatNum(primaryRes.phiPt, 1)}, ${formatNum(primaryRes.phiPnMax, 1)}]`
          : passes
          ? 'D/C ≤ 1.00'
          : 'Mc > φMn',
      });
    }
  } else {
    // Mode B: Load Combinations (magnified if Column Stability, unmagnified if Section Only)
    for (const detail of comboDetails) {
      const pu = detail.pu;
      const mc =
        input.analysisType === 'section_only'
          ? Math.max(Math.abs(detail.mTop), Math.abs(detail.mBot))
          : detail.mc;
      const muy = input.primaryAxis === 'y' ? mc : 0;
      const muz = input.primaryAxis === 'z' ? mc : 0;
      const isUnstable =
        input.analysisType === 'column_stability' &&
        (detail.isUnstableNs || detail.isUnstableS);

      const phiMnzAtPu = interpolateCapacityAtPu(
        axisZ.positiveCurve,
        axisZ.phiPnMax,
        axisZ.phiPt,
        pu
      );
      const phiMnyAtPu = interpolateCapacityAtPu(
        axisY.positiveCurve,
        axisY.phiPnMax,
        axisY.phiPt,
        pu
      );

      const capPrimary = input.primaryAxis === 'y' ? phiMnyAtPu : phiMnzAtPu;
      const axialExceeded = pu > primaryRes.phiPnMax + 1e-6 || pu < primaryRes.phiPt - 1e-6;
      const dcRatio = isUnstable
        ? 9.99
        : axialExceeded
        ? Math.max(1.2, Math.abs(pu / (primaryRes.phiPnMax || 1)))
        : capPrimary > 1e-9
        ? mc / capPrimary
        : mc > 1e-6
        ? 9.99
        : 0;

      const passes =
        !isCustomNotImpl &&
        !isUnstable &&
        !axialExceeded &&
        dcRatio <= 1.0 + 1e-6;

      demandCapacityRows.push({
        loadId: detail.comboId,
        label: detail.comboName,
        pu,
        muy,
        muz,
        mc,
        phiMnyAtPu,
        phiMnzAtPu,
        phiPnMax: primaryRes.phiPnMax,
        phiPt: primaryRes.phiPt,
        dcRatio,
        isUnstable,
        status: isCustomNotImpl ? 'NOT_IMPLEMENTED' : passes ? 'PASS' : 'FAIL',
        statusReason: isCustomNotImpl
          ? 'Custom Section ยังไม่เปิดใช้งาน'
          : isUnstable
          ? 'ไม่เสถียร (Pu ≥ 0.75 Pc)'
          : axialExceeded
          ? `Pu เกินขีดจำกัด [${formatNum(primaryRes.phiPt, 1)}, ${formatNum(primaryRes.phiPnMax, 1)}]`
          : passes
          ? 'D/C ≤ 1.00'
          : 'Mc > φMn',
      });
    }
  }

  let governingRow: DemandCapacityRow | null = null;
  for (const r of demandCapacityRows) {
    if (!governingRow || r.dcRatio > governingRow.dcRatio) {
      governingRow = r;
    }
  }

  const maxUtilization = governingRow?.dcRatio ?? 0;
  const overallPass =
    !isCustomNotImpl &&
    demandCapacityRows.length > 0 &&
    demandCapacityRows.every((r) => r.status === 'PASS') &&
    slenderness.nonSwayViolationWarning === null &&
    !slenderness.exceedsKluR100;

  const steps: CalculationStep[] = [
    {
      id: 'step-beta1',
      category: 'pm',
      titleTh: 'สัมประสิทธิ์กล่องความเค้นคอนกรีต (Whitney Stress Block Factor, β1)',
      titleEn: 'Stress Block Depth Factor, β1',
      formula: isSI(input)
        ? 'β1 = 0.85 − 0.05(f′c − 28)/7 ∈ [0.65, 0.85]'
        : 'β1 = 0.85 − 0.05(f′c − 4000)/1000 ∈ [0.65, 0.85]',
      substitution: `f′c = ${formatNum(input.materials.fc, isSI(input) ? 1 : 0)} ${u.stress}`,
      result: formatNum(primaryRes.beta1, 3),
      unit: '—',
      aciRef: 'ACI 318-19 Table 22.2.2.4.3',
      status: 'verified',
    },
    {
      id: 'step-p0',
      category: 'pm',
      titleTh: 'กำลังรับแรงอัดตามแนวแกนสูงสุด (P0 และ φPn,max)',
      titleEn: 'Maximum Axial Strength, P0 & φPn,max',
      formula: 'P0 = 0.85 f′c (Ag − Ast) + fy Ast , φPn,max = α·φ·P0',
      substitution: `P0 = ${formatNum(primaryRes.p0, 2)} ${u.force} → φPn,max = ${formatNum(primaryRes.phiPnMax, 2)} ${u.force}`,
      result: formatNum(primaryRes.phiPnMax, 2),
      unit: u.force,
      aciRef: 'ACI 318-19 Table 22.4.2.1',
      status: 'verified',
    },
    {
      id: 'step-balanced',
      category: 'pm',
      titleTh: 'จุดสมดุล (Balanced Condition cb & φMnb, φPnb)',
      titleEn: 'Balanced Point (εt = εty)',
      formula: 'cb = [0.003 / (0.003 + fy/Es)] × dt',
      substitution: `cb = ${formatNum(primaryRes.balancedPoint.c, 2)} ${u.sectionDim} → φPnb = ${formatNum(primaryRes.balancedPoint.phiPn, 2)} ${u.force}, φMnb = ${formatNum(primaryRes.balancedPoint.phiMn, 2)} ${u.moment}`,
      result: `(${formatNum(primaryRes.balancedPoint.phiMn, 2)} ${u.moment}, ${formatNum(primaryRes.balancedPoint.phiPn, 2)} ${u.force})`,
      unit: `${u.moment}, ${u.force}`,
      aciRef: 'ACI 318-19 §22.2.2 & Table 21.2.2',
      status: 'verified',
    },
    {
      id: 'step-utilization',
      category: 'pm',
      titleTh: 'อัตราส่วนความต้องการต่อกำลังสูงสุด (Governing D/C Ratio)',
      titleEn: 'Governing Demand / Capacity Check',
      formula: 'D/C Ratio = Mc / φMn(@Pu) ≤ 1.00',
      substitution: governingRow
        ? `${governingRow.loadId}: Pu=${formatNum(governingRow.pu, 2)} ${u.force}, Mc=${formatNum(governingRow.mc, 2)} ${u.moment}`
        : 'ไม่มีกรณีแรงที่เปิดใช้งาน',
      result: governingRow
        ? `${formatNum(governingRow.dcRatio, 3)} (${governingRow.status})`
        : '—',
      unit: '—',
      aciRef: 'ACI 318-19 §22.4',
      status: governingRow
        ? governingRow.status === 'PASS'
          ? 'verified'
          : governingRow.status === 'NOT_IMPLEMENTED'
          ? 'not_implemented'
          : 'failed'
        : 'pending_verification',
    },
  ];

  return {
    beta1: primaryRes.beta1,
    p0: primaryRes.p0,
    phiPnMax: primaryRes.phiPnMax,
    pt: primaryRes.pt,
    phiPt: primaryRes.phiPt,
    balancedPoint: primaryRes.balancedPoint,
    pureBendingPoint: primaryRes.pureBendingPoint,
    curve: primaryRes.positiveCurve,
    axisZ,
    axisY,
    demandCapacityRows,
    governingRow,
    maxUtilization,
    overallPass,
    steps,
  };
}

function isSI(input: DesignInput) {
  return input.unitSystem === 'SI';
}
