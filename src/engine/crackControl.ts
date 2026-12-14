import {
  CalculationStep,
  CrackControlResult,
  DesignInput,
  RebarItem,
  SectionPropertiesResult,
} from '../types/engineering';
import { getEffectiveDimensions } from './rebarLayout';
import { formatNum, getUnitLabels } from './units';

/**
 * Evaluates flexural crack control per ACI 318-19 §24.3.2 when uncracked tension stress exceeds fr.
 * Uses unfactored/service estimate (approx. factored / 1.4 or direct D+L if Load Cases active).
 */
export function analyzeCrackControl(
  input: DesignInput,
  bars: RebarItem[],
  secProps: SectionPropertiesResult
): CrackControlResult {
  const isSI = input.unitSystem === 'SI';
  const u = getUnitLabels(input.unitSystem);
  const { h, diameter } = getEffectiveDimensions(input);
  const depth = input.section.shape === 'circular' ? diameter : h;

  const fc = isSI ? input.materials.fc : input.materials.fc / 1000; // MPa or ksi
  const fy = isSI ? input.materials.fy : input.materials.fy / 1000; // MPa or ksi

  // Modulus of rupture fr = 0.62 * sqrt(f'c) MPa or 7.5 * sqrt(f'c_psi) / 1000 ksi
  const fr = isSI ? 0.62 * Math.sqrt(fc) : (7.5 * Math.sqrt(input.materials.fc)) / 1000;

  let serviceAxial = 0;
  let serviceMoment = 0;

  if (input.loadInputMode === 'load_cases') {
    for (const lc of input.loadCases) {
      if (lc.category === 'D' || lc.category === 'L') {
        serviceAxial += lc.axial;
        serviceMoment += Math.max(Math.abs(lc.mTop), Math.abs(lc.mBot));
      }
    }
  } else {
    const active = input.directLoads.filter((d) => d.active);
    const gov = active[0];
    if (gov) {
      // Conservative estimate from factored loads when service loads are not separated
      serviceAxial = gov.pu / 1.4;
      serviceMoment = Math.max(Math.abs(gov.muy), Math.abs(gov.muz)) / 1.4;
    }
  }

  // Gross section stress at extreme tension face: σ_t = P/A - M*(h/2)/I (positive = compression, negative = tension)
  const pInternal = isSI ? serviceAxial * 1000 : serviceAxial; // N or kip
  const mInternal = isSI ? serviceMoment * 1e6 : serviceMoment * 12; // N·mm or kip·in
  const sigmaCompression = secProps.ag > 0 ? pInternal / secProps.ag : 0;
  const sigmaBending = secProps.iz > 0 ? (mInternal * (depth / 2)) / secProps.iz : 0;
  const extremeStress = sigmaCompression - sigmaBending; // < 0 means net tension
  const extremeTensionStress = extremeStress < 0 ? -extremeStress : 0;
  const hasFlexuralTension = extremeTensionStress > fr;

  // Compute maximum center-to-center bar spacing on tension face (bars with y < 0)
  const tensionBars = bars
    .filter((b) => b.y <= -depth * 0.15)
    .sort((a, b) => a.z - b.z);
  let actualMaxSpacing = 0;
  for (let i = 1; i < tensionBars.length; i++) {
    const dist = Math.hypot(
      tensionBars[i].z - tensionBars[i - 1].z,
      tensionBars[i].y - tensionBars[i - 1].y
    );
    if (dist > actualMaxSpacing) actualMaxSpacing = dist;
  }

  // ACI 318-19 §24.3.2: fs = (2/3) * fy (per §24.3.2.1), s_max = min(380(280/fs) - 2.5cc, 300(280/fs)) mm
  const fsService = (2 / 3) * fy;
  const cc = input.materials.cover;
  const maxSpacingAllowed = isSI
    ? Math.min(380 * (280 / fsService) - 2.5 * cc, 300 * (280 / fsService))
    : Math.min(15 * (40 / fsService) - 2.5 * cc, 12 * (40 / fsService));

  const applicable = hasFlexuralTension && tensionBars.length >= 2;
  const passes = applicable ? actualMaxSpacing <= maxSpacingAllowed : null;

  const statusText = !hasFlexuralTension
    ? 'หน้าตัดเสาไม่เกิดแรงดึงเกินกำลังแตกร้าว fr (Uncracked Compression Section) — ไม่วิกฤตเรื่องรอยร้าวแรงดึง'
    : passes
    ? `ผ่านเกณฑ์ระยะห่างเหล็กเสริมต้านทานรอยร้าว ACI 318-19 §24.3.2 (s = ${formatNum(actualMaxSpacing, 1)} ≤ ${formatNum(maxSpacingAllowed, 1)} ${u.sectionDim})`
    : `ระยะห่างเหล็กเสริมด้านรับแรงดึง (${formatNum(actualMaxSpacing, 1)} ${u.sectionDim}) เกินขีดจำกัด s_max = ${formatNum(maxSpacingAllowed, 1)} ${u.sectionDim}`;

  const steps: CalculationStep[] = [
    {
      id: 'step-crack-stress',
      category: 'crack',
      titleTh: 'หน่วยแรงดึงที่ขอบหน้าตัดภายใต้ Service Load เทียบกับ fr',
      titleEn: 'Extreme Fiber Service Stress vs Modulus of Rupture fr',
      formula: 'σ_t = M_s·(h/2)/Ig − P_s/Ag  vs  fr = 0.62√f′c (MPa) / 7.5√f′c (psi)',
      substitution: `σ_t = ${formatNum(extremeTensionStress, 2)} ${u.modulus} vs fr = ${formatNum(fr, 2)} ${u.modulus}`,
      result: hasFlexuralTension ? 'Cracked (Tension > fr)' : 'Uncracked (Compression Controls)',
      unit: u.modulus,
      aciRef: 'ACI 318-19 §19.2.3.1 & §24.3',
      status: 'verified',
    },
    {
      id: 'step-crack-spacing',
      category: 'crack',
      titleTh: 'ระยะห่างเหล็กเสริมสูงสุดที่ยอมให้ (ACI 318-19 §24.3.2)',
      titleEn: 'Maximum Permitted Bar Spacing, s_max',
      formula: isSI
        ? 's_max = min(380(280/fs) − 2.5cc, 300(280/fs)), fs = 2/3 fy'
        : 's_max = min(15(40/fs) − 2.5cc, 12(40/fs)), fs = 2/3 fy',
      substitution: `fs = ${formatNum(fsService, 1)} ${u.modulus}, cc = ${formatNum(cc, 2)} ${u.sectionDim}, s_actual = ${formatNum(actualMaxSpacing, 2)} ${u.sectionDim}`,
      result: `${formatNum(maxSpacingAllowed, 1)} ${u.sectionDim}`,
      unit: u.sectionDim,
      aciRef: 'ACI 318-19 Table 24.3.2',
      status: !hasFlexuralTension
        ? 'verified'
        : passes
        ? 'verified'
        : 'failed',
      note: statusText,
    },
  ];

  return {
    applicable,
    hasFlexuralTension,
    serviceMoment,
    serviceAxial,
    frModulusOfRupture: fr,
    extremeTensionStress,
    fsService,
    maxBarSpacingAllowed: maxSpacingAllowed,
    actualMaxBarSpacing: actualMaxSpacing,
    passes,
    statusText,
    steps,
  };
}
