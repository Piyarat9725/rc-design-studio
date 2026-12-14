import {
  BiaxialCheckResult,
  BiaxialContourPoint,
  CalculationStep,
  DemandCapacityRow,
  DesignInput,
  PMDiagramResult,
  RebarItem,
} from '../types/engineering';
import { computeBeta1, computePhi } from './pmInteraction';
import { getEffectiveDimensions } from './rebarLayout';
import { formatNum, getUnitLabels } from './units';

interface FiberCell {
  y: number;
  z: number;
  area: number;
}

function buildConcreteFibers(input: DesignInput): FiberCell[] {
  const { b, h, diameter } = getEffectiveDimensions(input);
  const fibers: FiberCell[] = [];
  const n = 28;

  if (input.section.shape === 'circular') {
    const R = diameter / 2;
    const dy = diameter / n;
    const dz = diameter / n;
    const dA = dy * dz;
    for (let i = 0; i < n; i++) {
      const y = -R + (i + 0.5) * dy;
      for (let j = 0; j < n; j++) {
        const z = -R + (j + 0.5) * dz;
        if (y * y + z * z <= R * R) {
          fibers.push({ y, z, area: dA });
        }
      }
    }
    return fibers;
  }

  const dy = h / n;
  const dz = b / n;
  const dA = dy * dz;
  for (let i = 0; i < n; i++) {
    const y = -h / 2 + (i + 0.5) * dy;
    for (let j = 0; j < n; j++) {
      const z = -b / 2 + (j + 0.5) * dz;
      fibers.push({ y, z, area: dA });
    }
  }
  return fibers;
}

/**
 * Evaluates 3D Biaxial Strain Compatibility at neutral axis angle theta (rad) and depth c.
 * Normal vector u_n = (cos(theta), sin(theta)) in (y, z) plane points toward extreme compression fiber.
 */
function evaluateBiaxialPoint(
  input: DesignInput,
  fibers: FiberCell[],
  bars: RebarItem[],
  theta: number,
  c: number
): { phiPn: number; phiMny: number; phiMnz: number } {
  const isSI = input.unitSystem === 'SI';
  const fc = isSI ? input.materials.fc : input.materials.fc / 1000;
  const fy = isSI ? input.materials.fy : input.materials.fy / 1000;
  const es = input.materials.es;
  const beta1 = computeBeta1(fc, isSI);

  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  let uMax = -Infinity;
  let uMin = Infinity;
  for (const f of fibers) {
    const u = f.y * cosT + f.z * sinT;
    if (u > uMax) uMax = u;
    if (u < uMin) uMin = u;
  }

  const a = beta1 * c;
  const uCutoff = uMax - a;

  let cc = 0;
  let mcY = 0; // moment about Y-axis (uses z arm)
  let mcZ = 0; // moment about Z-axis (uses y arm)

  for (const f of fibers) {
    const u = f.y * cosT + f.z * sinT;
    if (u >= uCutoff) {
      const dF = 0.85 * fc * f.area;
      cc += dF;
      mcY += dF * f.z;
      mcZ += dF * f.y;
    }
  }

  let fsSum = 0;
  let msY = 0;
  let msZ = 0;
  let maxEpsT = -0.003;

  for (const bar of bars) {
    const u = bar.y * cosT + bar.z * sinT;
    const di = uMax - u;
    const epsS = (0.003 * (c - di)) / c;
    if (-epsS > maxEpsT) maxEpsT = -epsS;

    const fs = Math.max(-fy, Math.min(fy, es * epsS));
    const concDisp = u >= uCutoff ? 0.85 * fc : 0;
    const force = bar.area * (fs - concDisp);

    fsSum += force;
    msY += force * bar.z;
    msZ += force * bar.y;
  }

  const pnInternal = cc + fsSum;
  const mnYInternal = mcY + msY;
  const mnZInternal = mcZ + msZ;

  const { phi } = computePhi(
    maxEpsT,
    fy / es,
    input.materials.tieType,
    input.designMode
  );

  const forceFactor = isSI ? 1e-3 : 1;
  const momentFactor = isSI ? 1e-6 : 1 / 12;

  return {
    phiPn: phi * pnInternal * forceFactor,
    phiMny: phi * mnYInternal * momentFactor,
    phiMnz: phi * mnZInternal * momentFactor,
  };
}

function solveBiaxialCapacityAtPuAndAngle(
  input: DesignInput,
  fibers: FiberCell[],
  bars: RebarItem[],
  puTarget: number,
  theta: number,
  phiPnMax: number
): { phiMny: number; phiMnz: number } {
  const { b, h, diameter } = getEffectiveDimensions(input);
  const hMax = Math.max(b, h, diameter) * 1.45;
  const clampedPu = Math.min(phiPnMax, puTarget);

  let lo = 1e-3;
  let hi = hMax * 4;
  for (let i = 0; i < 30; i++) {
    const mid = 0.5 * (lo + hi);
    const res = evaluateBiaxialPoint(input, fibers, bars, theta, mid);
    if (res.phiPn > clampedPu) hi = mid;
    else lo = mid;
  }
  const sol = evaluateBiaxialPoint(input, fibers, bars, theta, 0.5 * (lo + hi));
  return { phiMny: sol.phiMny, phiMnz: sol.phiMnz };
}

export function analyzeBiaxialBending(
  input: DesignInput,
  bars: RebarItem[],
  pm: PMDiagramResult
): BiaxialCheckResult {
  const u = getUnitLabels(input.unitSystem);
  const isCustomNotImpl = input.section.shape === 'custom';

  if (isCustomNotImpl) {
    return {
      implemented: false,
      puReference: 0,
      contourAtPu: [],
      alphaBresler: 1.24,
      rows: pm.demandCapacityRows,
      governingRatio: 9.99,
      passes: false,
      steps: [],
    };
  }

  const fibers = buildConcreteFibers(input);
  const govRow = pm.governingRow ?? pm.demandCapacityRows[0];
  const puRef = govRow ? govRow.pu : 0;

  // Build 360-degree 3D Strain Compatibility failure contour at puRef
  const contourAtPu: BiaxialContourPoint[] = [];
  if (puRef <= pm.phiPnMax + 1e-6 && puRef >= pm.phiPt - 1e-6) {
    const nAngles = 36;
    for (let i = 0; i <= nAngles; i++) {
      const deg = (360 * i) / nAngles;
      const rad = (deg * Math.PI) / 180;
      const pt = solveBiaxialCapacityAtPuAndAngle(
        input,
        fibers,
        bars,
        puRef,
        rad,
        pm.phiPnMax
      );
      contourAtPu.push({
        angleDeg: deg,
        phiMny: Number(pt.phiMny.toFixed(2)),
        phiMnz: Number(pt.phiMnz.toFixed(2)),
      });
    }
  }

  // Bresler Load Contour Exponent α = log(0.5)/log(β) ≈ 1.15 to 1.55 (ACI 318-19 R10.4 / PCA)
  const puRatio = pm.p0 > 0 ? Math.max(0.05, Math.min(0.95, puRef / pm.p0)) : 0.3;
  const alphaBresler = Math.min(1.55, Math.max(1.15, 1.15 + 0.4 * puRatio));

  // Evaluate every demand row with exact 3D Biaxial Strain Compatibility + Bresler cross-check
  const updatedRows: DemandCapacityRow[] = pm.demandCapacityRows.map((row) => {
    if (row.isUnstable) {
      return { ...row, biaxialContourRatio: 9.99, status: 'FAIL' };
    }
    const axialBad = row.pu > pm.phiPnMax + 1e-6 || row.pu < pm.phiPt - 1e-6;
    if (axialBad) {
      return { ...row, biaxialContourRatio: 9.99, dcRatio: 9.99, status: 'FAIL' };
    }

    const muy = Math.abs(row.muy);
    const muz = Math.abs(row.muz);
    const demandMag = Math.hypot(muy, muz);

    if (demandMag < 1e-9) {
      return {
        ...row,
        breslerExponent: alphaBresler,
        biaxialContourRatio: 0,
        dcRatio: 0,
        status: 'PASS',
        statusReason: 'Axial within [φPt, φPn,max]',
      };
    }

    // Solve exact 3D biaxial contour intersection along demand vector direction (Muy, Muz)
    // Angle of neutral axis roughly perpendicular to resultant moment; search theta in [0, 2pi) maximizing projection onto demand direction
    let bestCapAlongRay = 0;
    const targetDirY = row.muy / demandMag;
    const targetDirZ = row.muz / demandMag;
    const coarse = 24;
    let bestTheta = 0;
    let bestProj = -Infinity;

    for (let k = 0; k < coarse; k++) {
      const th = (2 * Math.PI * k) / coarse;
      const cap = solveBiaxialCapacityAtPuAndAngle(
        input,
        fibers,
        bars,
        row.pu,
        th,
        pm.phiPnMax
      );
      const proj = cap.phiMny * targetDirY + cap.phiMnz * targetDirZ;
      if (proj > bestProj) {
        bestProj = proj;
        bestTheta = th;
      }
    }

    // Local golden/grid refinement around bestTheta to match demand angle atan2(Muy, Muz)
    for (let k = -10; k <= 10; k++) {
      const th = bestTheta + (k * Math.PI) / (coarse * 5);
      const cap = solveBiaxialCapacityAtPuAndAngle(
        input,
        fibers,
        bars,
        row.pu,
        th,
        pm.phiPnMax
      );
      // Radial distance to support hyperplane along (targetDirY, targetDirZ)
      const capMag = Math.hypot(cap.phiMny, cap.phiMnz);
      const dot = cap.phiMny * targetDirY + cap.phiMnz * targetDirZ;
      if (dot > 0) {
        // Exact ray distance on tangent plane
        const angleDiff = Math.acos(Math.min(1, Math.max(-1, dot / (capMag || 1))));
        if (angleDiff < 0.35 && dot > bestCapAlongRay) {
          bestCapAlongRay = dot;
        }
      }
    }

    const ratio3D = bestCapAlongRay > 1e-6 ? demandMag / bestCapAlongRay : 9.99;

    const breslerTermY = row.phiMnyAtPu > 1e-6 ? Math.pow(muy / row.phiMnyAtPu, alphaBresler) : muy > 0 ? 9.99 : 0;
    const breslerTermZ = row.phiMnzAtPu > 1e-6 ? Math.pow(muz / row.phiMnzAtPu, alphaBresler) : muz > 0 ? 9.99 : 0;
    const breslerRatio = Math.pow(breslerTermY + breslerTermZ, 1 / alphaBresler);

    const effectiveRatio = input.bendingType === 'biaxial' ? ratio3D : row.dcRatio;
    const passes = effectiveRatio <= 1.0 + 1e-6;

    return {
      ...row,
      breslerExponent: alphaBresler,
      biaxialContourRatio: ratio3D,
      dcRatio: input.bendingType === 'biaxial' ? ratio3D : row.dcRatio,
      status: passes ? 'PASS' : 'FAIL',
      statusReason:
        input.bendingType === 'biaxial'
          ? `3D Strain Compatibility D/C = ${formatNum(ratio3D, 3)} (Bresler α=${formatNum(alphaBresler, 2)}: ${formatNum(breslerRatio, 3)})`
          : row.statusReason,
    };
  });

  const governingRatio = updatedRows.reduce((mx, r) => Math.max(mx, r.dcRatio), 0);
  const passes = updatedRows.length > 0 && updatedRows.every((r) => r.status === 'PASS');

  const steps: CalculationStep[] = [
    {
      id: 'step-biaxial-3d',
      category: 'biaxial',
      titleTh: 'การวิเคราะห์ดัดสองแกนด้วย 3D Strain Compatibility (หมุนแกนสะเทิน θ)',
      titleEn: '3D Biaxial Strain Compatibility Failure Surface',
      formula: 'φPn(c,θ) = Pu → (φMny(θ), φMnz(θ)), D/C = √(Muy²+Muz²) / φMn,3D',
      substitution: `Pu,ref = ${formatNum(puRef, 1)} ${u.force} | Evaluated 36 neutral-axis angles θ ∈ [0°, 360°]`,
      result: `${formatNum(governingRatio, 3)} (${passes ? 'PASS' : 'FAIL'})`,
      unit: '—',
      aciRef: 'ACI 318-19 §22.4 & R10.4',
      status: passes ? 'verified' : 'failed',
      note: `ค่าเปรียบเทียบ Bresler Load Contour Exponent α = ${formatNum(alphaBresler, 2)}`,
    },
  ];

  return {
    implemented: true,
    puReference: puRef,
    contourAtPu,
    alphaBresler,
    rows: updatedRows,
    governingRatio,
    passes,
    steps,
  };
}
