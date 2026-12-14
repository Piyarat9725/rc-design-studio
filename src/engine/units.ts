import { DesignInput, UnitSystem } from '../types/engineering';

export interface BarOption {
  label: string;
  diameter: number; // mm in SI, in in US
  area: number; // mm² in SI, in² in US
}

export const SI_BAR_OPTIONS: BarOption[] = [
  { label: 'DB12', diameter: 12, area: 113.1 },
  { label: 'DB16', diameter: 16, area: 201.1 },
  { label: 'DB20', diameter: 20, area: 314.2 },
  { label: 'DB25', diameter: 25, area: 490.9 },
  { label: 'DB28', diameter: 28, area: 615.8 },
  { label: 'DB32', diameter: 32, area: 804.2 },
];

export const SI_TIE_OPTIONS: BarOption[] = [
  { label: 'RB6', diameter: 6, area: 28.3 },
  { label: 'RB9', diameter: 9, area: 63.6 },
  { label: 'DB10', diameter: 10, area: 78.5 },
  { label: 'DB12', diameter: 12, area: 113.1 },
];

export const US_BAR_OPTIONS: BarOption[] = [
  { label: '#4', diameter: 0.5, area: 0.2 },
  { label: '#5', diameter: 0.625, area: 0.31 },
  { label: '#6', diameter: 0.75, area: 0.44 },
  { label: '#7', diameter: 0.875, area: 0.6 },
  { label: '#8', diameter: 1.0, area: 0.79 },
  { label: '#9', diameter: 1.128, area: 1.0 },
  { label: '#10', diameter: 1.27, area: 1.27 },
  { label: '#11', diameter: 1.41, area: 1.56 },
];

export const US_TIE_OPTIONS: BarOption[] = [
  { label: '#3', diameter: 0.375, area: 0.11 },
  { label: '#4', diameter: 0.5, area: 0.2 },
  { label: '#5', diameter: 0.625, area: 0.31 },
];

export const MM_PER_IN = 25.4;
export const M_PER_FT = 0.3048;
export const MPA_PER_PSI = 0.006894757293168361;
export const MPA_PER_KSI = 6.894757293168361;
export const KN_PER_KIP = 4.4482216152605;
export const KNM_PER_KIPFT = 1.3558179483314;
export const KGM3_PER_PCF = 16.01846337;

export function roundTo(val: number, decimals = 3): number {
  if (!Number.isFinite(val)) return val;
  const p = Math.pow(10, decimals);
  return Math.round(val * p) / p;
}

export function formatNum(val: number | null | undefined, decimals = 2): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function barAreaFromDiameter(d: number, unit: UnitSystem): number {
  if (unit === 'US') {
    const match = US_BAR_OPTIONS.find((b) => Math.abs(b.diameter - d) < 0.02);
    if (match) return match.area;
  } else {
    const match = SI_BAR_OPTIONS.find((b) => Math.abs(b.diameter - d) < 0.2);
    if (match) return match.area;
  }
  return (Math.PI * d * d) / 4;
}

export function closestBarOption(d: number, unit: UnitSystem): BarOption {
  const list = unit === 'SI' ? SI_BAR_OPTIONS : US_BAR_OPTIONS;
  return list.reduce((best, cur) =>
    Math.abs(cur.diameter - d) < Math.abs(best.diameter - d) ? cur : best
  );
}

export function closestTieOption(d: number, unit: UnitSystem): BarOption {
  const list = unit === 'SI' ? SI_TIE_OPTIONS : US_TIE_OPTIONS;
  return list.reduce((best, cur) =>
    Math.abs(cur.diameter - d) < Math.abs(best.diameter - d) ? cur : best
  );
}

export function computeAutoEc(
  fc: number,
  density: number,
  formula: '4700sqrt' | 'wc15',
  unit: UnitSystem
): number {
  if (fc <= 0) return 0;
  if (unit === 'SI') {
    if (formula === 'wc15') {
      return Math.pow(density, 1.5) * 0.043 * Math.sqrt(fc);
    }
    return 4700 * Math.sqrt(fc);
  } else {
    const ecPsi =
      formula === 'wc15'
        ? Math.pow(density, 1.5) * 33 * Math.sqrt(fc)
        : 57000 * Math.sqrt(fc);
    return ecPsi / 1000;
  }
}

export function getUnitLabels(unit: UnitSystem) {
  if (unit === 'SI') {
    return {
      sectionDim: 'mm',
      length: 'm',
      area: 'mm²',
      inertia: 'mm⁴',
      stress: 'MPa',
      modulus: 'MPa',
      density: 'kg/m³',
      force: 'kN',
      moment: 'kN·m',
      stiffness: 'kN·m²',
      volume: 'm³',
      weight: 'kg',
      formworkArea: 'm²',
    };
  }
  return {
    sectionDim: 'in',
    length: 'ft',
    area: 'in²',
    inertia: 'in⁴',
    stress: 'psi',
    modulus: 'ksi',
    density: 'pcf',
    force: 'kip',
    moment: 'kip·ft',
    stiffness: 'kip·in²',
    volume: 'yd³',
    weight: 'lb',
    formworkArea: 'ft²',
  };
}

export function convertDesignInputUnits(
  input: DesignInput,
  targetUnit: UnitSystem
): DesignInput {
  if (input.unitSystem === targetUnit) return input;

  const toUS = targetUnit === 'US';
  const dimF = toUS ? 1 / MM_PER_IN : MM_PER_IN;
  const lenF = toUS ? 1 / M_PER_FT : M_PER_FT;
  const fcF = toUS ? 1 / MPA_PER_PSI : MPA_PER_PSI;
  const modF = toUS ? 1 / MPA_PER_KSI : MPA_PER_KSI;
  const denF = toUS ? 1 / KGM3_PER_PCF : KGM3_PER_PCF;
  const forceF = toUS ? 1 / KN_PER_KIP : KN_PER_KIP;
  const momF = toUS ? 1 / KNM_PER_KIPFT : KNM_PER_KIPFT;
  const areaF = dimF * dimF;

  const newBarDiam = roundTo(input.materials.barDiameter * dimF, 3);
  const matchedBar = closestBarOption(newBarDiam, targetUnit);

  const newTieDiam = roundTo(input.materials.tieDiameter * dimF, 3);
  const matchedTie = closestTieOption(newTieDiam, targetUnit);

  const newFc = roundTo(input.materials.fc * fcF, toUS ? 0 : 2);
  const newFy = roundTo(input.materials.fy * fcF, toUS ? 0 : 1);
  const newDensity = roundTo(input.materials.concreteDensity * denF, 1);

  const newEc = input.materials.ecAuto
    ? roundTo(
        computeAutoEc(newFc, newDensity, input.materials.ecFormula, targetUnit),
        toUS ? 1 : 0
      )
    : roundTo(input.materials.ec * modF, toUS ? 1 : 0);

  return {
    ...input,
    unitSystem: targetUnit,
    materials: {
      ...input.materials,
      fc: newFc,
      fy: newFy,
      ec: newEc,
      es: toUS ? 29000 : 200000,
      concreteDensity: newDensity,
      cover: roundTo(input.materials.cover * dimF, 2),
      tieDiameter: matchedTie.diameter,
      barDiameter: matchedBar.diameter,
      barLabel: matchedBar.label,
      steelLayers: input.materials.steelLayers.map((layer) => ({
        ...layer,
        y: roundTo(layer.y * dimF, 3),
        area: roundTo(layer.area * areaF, 3),
      })),
    },
    section: {
      ...input.section,
      b: roundTo(input.section.b * dimF, 2),
      h: roundTo(input.section.h * dimF, 2),
      diameter: roundTo(input.section.diameter * dimF, 2),
    },
    bars: input.bars.map((bar) => ({
      ...bar,
      diameter: roundTo(bar.diameter * dimF, 3),
      area: roundTo(bar.area * areaF, 3),
      y: roundTo(bar.y * dimF, 3),
      z: roundTo(bar.z * dimF, 3),
    })),
    directLoads: input.directLoads.map((dl) => ({
      ...dl,
      pu: roundTo(dl.pu * forceF, 2),
      muy: roundTo(dl.muy * momF, 2),
      muz: roundTo(dl.muz * momF, 2),
    })),
    structural: {
      ...input.structural,
      lc: roundTo(input.structural.lc * lenF, 3),
      lu: roundTo(input.structural.lu * lenF, 3),
      beamWidth: roundTo(input.structural.beamWidth * dimF, 2),
      beamDepth: roundTo(input.structural.beamDepth * dimF, 2),
      beamSpan: roundTo(input.structural.beamSpan * lenF, 3),
      upperColB: roundTo(input.structural.upperColB * dimF, 2),
      upperColH: roundTo(input.structural.upperColH * dimF, 2),
      upperColLc: roundTo(input.structural.upperColLc * lenF, 3),
      lowerColB: roundTo(input.structural.lowerColB * dimF, 2),
      lowerColH: roundTo(input.structural.lowerColH * dimF, 2),
      lowerColLc: roundTo(input.structural.lowerColLc * lenF, 3),
      deltaO: roundTo(input.structural.deltaO * dimF, 4),
      vus: roundTo(input.structural.vus * forceF, 2),
      storySumPuOverride:
        input.structural.storySumPuOverride !== null
          ? roundTo(input.structural.storySumPuOverride * forceF, 2)
          : null,
      storySumPcOverride:
        input.structural.storySumPcOverride !== null
          ? roundTo(input.structural.storySumPcOverride * forceF, 2)
          : null,
    },
    loadCases: input.loadCases.map((lc) => ({
      ...lc,
      axial: roundTo(lc.axial * forceF, 2),
      mTop: roundTo(lc.mTop * momF, 2),
      mBot: roundTo(lc.mBot * momF, 2),
      shear: roundTo(lc.shear * forceF, 2),
    })),
  };
}
