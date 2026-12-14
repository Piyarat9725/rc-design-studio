import {
  DesignInput,
  DesignResult,
  ValidationIssue,
  VerificationBadgeStatus,
} from '../types/engineering';
import { analyzeBiaxialBending } from './biaxial';
import { analyzeCrackControl } from './crackControl';
import { analyzeMagnification } from './magnification';
import { analyzePMInteraction } from './pmInteraction';
import { getEffectiveDimensions } from './rebarLayout';
import { computeSectionProperties } from './sectionProps';
import { analyzeSlenderness, resolveBars, resolveSteelLayers } from './slenderness';

export function validateDesignInput(input: DesignInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { materials, structural, loadCombinations, directLoads } = input;
  const { b, h, diameter } = getEffectiveDimensions(input);

  if (input.section.shape === 'custom') {
    issues.push({
      severity: 'error',
      field: 'section.shape',
      messageTh: 'หน้าตัดรูปทรงอิสระ (Custom Section) ยังไม่เปิดใช้งาน (Not Implemented)',
      messageEn: 'Custom Section shape is Not Implemented.',
    });
  }

  if (input.section.shape === 'circular') {
    if (diameter <= 0) {
      issues.push({
        severity: 'error',
        field: 'diameter',
        messageTh: 'เส้นผ่านศูนย์กลางเสา (D) ต้องมากกว่า 0',
        messageEn: 'Column diameter D must be positive.',
      });
    }
  } else if (b <= 0 || h <= 0) {
    issues.push({
      severity: 'error',
      field: 'section',
      messageTh: 'ความกว้าง (b) และความลึก (h) ของหน้าตัดเสาต้องมากกว่า 0',
      messageEn: 'Column width (b) and depth (h) must be positive.',
    });
  }

  if (materials.fc <= 0 || materials.fy <= 0 || materials.ec <= 0 || materials.es <= 0) {
    issues.push({
      severity: 'error',
      field: 'materials',
      messageTh: 'ค่ากำลังวัสดุ f′c, fy, Ec, Es ต้องมีค่ามากกว่า 0',
      messageEn: 'Material properties f′c, fy, Ec, Es must be positive.',
    });
  }

  const minFc = input.unitSystem === 'SI' ? 17 : 2500;
  if (materials.fc < minFc) {
    issues.push({
      severity: 'warning',
      field: 'fc',
      messageTh: `กำลังอัดคอนกรีต f′c ต่ำกว่าเกณฑ์ขั้นต่ำของ ACI 318-19 (${minFc} ${input.unitSystem === 'SI' ? 'MPa' : 'psi'})`,
      messageEn: `Concrete strength f′c is below ACI 318-19 minimum.`,
      aciRef: 'ACI 318-19 Table 19.2.1.1',
    });
  }

  if (input.analysisType === 'column_stability' && (structural.lu <= 0 || structural.lc <= 0)) {
    issues.push({
      severity: 'error',
      field: 'structural',
      messageTh: 'ความยาวเสา lu และความสูงชั้น lc ต้องมากกว่า 0',
      messageEn: 'Unsupported length lu and story height lc must be positive.',
    });
  }

  if (input.loadInputMode === 'direct') {
    if (directLoads.filter((d) => d.active).length === 0) {
      issues.push({
        severity: 'error',
        field: 'directLoads',
        messageTh: 'ต้องเปิดใช้งาน Direct Load อย่างน้อย 1 แถว',
        messageEn: 'At least one active Direct Load row is required.',
      });
    }
  } else if (loadCombinations.filter((c) => c.active).length === 0) {
    issues.push({
      severity: 'error',
      field: 'loadCombinations',
      messageTh: 'ต้องเปิดใช้งาน Load Combination อย่างน้อย 1 กรณี',
      messageEn: 'At least one active Load Combination is required.',
    });
  }

  return issues;
}

export function runDesignAnalysis(input: DesignInput): DesignResult {
  const validationIssues = validateDesignInput(input);
  const bars = resolveBars(input);
  const layers = resolveSteelLayers(input);
  const sectionProperties = computeSectionProperties(input, bars);

  // Merge rebar geometry issues into validation issues
  sectionProperties.rebarIssues.forEach((ri) => {
    validationIssues.push({
      severity: ri.severity,
      field: 'bars',
      messageTh: ri.message,
      messageEn: ri.message,
      aciRef: ri.code === 'spacing' ? 'ACI 318-19 §25.2.3' : 'ACI 318-19 §20.5',
    });
  });

  const isImplemented = input.section.shape !== 'custom';
  const notImplementedReason = isImplemented
    ? null
    : 'Custom Section shape is Not Implemented yet. Cannot report PASS.';

  const hasBlockingError = validationIssues.some((v) => v.severity === 'error');

  // Pre-pass governing Pu, M1/M2, Shear for slenderness
  let maxPu = 0;
  let maxShear = 0;
  let m1OverM2Sample = 0;

  if (input.loadInputMode === 'direct') {
    for (const dl of input.directLoads.filter((d) => d.active)) {
      if (dl.pu > maxPu) maxPu = dl.pu;
    }
  } else {
    for (const combo of input.loadCombinations.filter((c) => c.active)) {
      let pu = 0;
      let mTopNs = 0;
      let mBotNs = 0;
      let shear = 0;
      for (const lc of input.loadCases) {
        const f = combo.factors[lc.id] ?? 0;
        pu += f * lc.axial;
        shear += f * lc.shear;
        if (!lc.isLateral) {
          mTopNs += f * lc.mTop;
          mBotNs += f * lc.mBot;
        }
      }
      if (pu > maxPu) {
        maxPu = pu;
        const absT = Math.abs(mTopNs);
        const absB = Math.abs(mBotNs);
        const m2 = Math.max(absT, absB);
        const m1 = Math.min(absT, absB);
        if (m2 > 1e-9) {
          const isSingle =
            input.structural.curvatureMode === 'single' ||
            (input.structural.curvatureMode === 'auto' && mTopNs * mBotNs < 0);
          m1OverM2Sample = isSingle ? -(m1 / m2) : +(m1 / m2);
        }
      }
      if (Math.abs(shear) > maxShear) maxShear = Math.abs(shear);
    }
  }

  const slenderness = analyzeSlenderness(
    input,
    bars,
    maxPu,
    null,
    m1OverM2Sample,
    maxShear
  );

  const magnification = analyzeMagnification(input, slenderness);
  const pmBase = analyzePMInteraction(
    input,
    bars,
    slenderness,
    magnification.comboDetails
  );

  const biaxial = analyzeBiaxialBending(input, bars, pmBase);

  // If Biaxial mode is selected, update demandCapacityRows & governingRow with 3D Biaxial ratios!
  const pmDiagram =
    input.bendingType === 'biaxial'
      ? {
          ...pmBase,
          demandCapacityRows: biaxial.rows,
          governingRow:
            biaxial.rows.reduce(
              (best, r) => (!best || r.dcRatio > best.dcRatio ? r : best),
              biaxial.rows[0] ?? null
            ) ?? null,
          maxUtilization: biaxial.governingRatio,
          overallPass: biaxial.passes,
        }
      : pmBase;

  const crackControl = analyzeCrackControl(input, bars, sectionProperties);

  const summaryReasons: string[] = [];
  let overallStatus: VerificationBadgeStatus = 'verified';

  if (!isImplemented) {
    overallStatus = 'not_implemented';
    summaryReasons.push(notImplementedReason!);
  } else {
    if (hasBlockingError) {
      overallStatus = 'failed';
      summaryReasons.push('พบข้อผิดพลาดในข้อมูลนำเข้าหรือตำแหน่งเหล็กเสริม');
    }
    if (
      input.analysisType === 'column_stability' &&
      slenderness.nonSwayViolationWarning
    ) {
      overallStatus = 'failed';
      summaryReasons.push(slenderness.nonSwayViolationWarning);
    }
    if (input.analysisType === 'column_stability' && slenderness.exceedsKluR100) {
      overallStatus = 'failed';
      summaryReasons.push(
        `klu/r = ${slenderness.kluOverR.toFixed(1)} > 100 เกินขอบเขตวิธี Moment Magnification (ACI 318-19 §6.2.5.3)`
      );
    }
    if (
      input.analysisType === 'column_stability' &&
      input.loadInputMode === 'load_cases' &&
      magnification.hasInstabilityWarning
    ) {
      overallStatus = 'failed';
      summaryReasons.push(...magnification.instabilityMessages);
    }
    if (!pmDiagram.overallPass && overallStatus !== 'failed') {
      overallStatus = 'failed';
      summaryReasons.push(
        `กำลังหน้าตัดไม่เพียงพอ (Max D/C = ${pmDiagram.maxUtilization.toFixed(3)} > 1.000)`
      );
    }
    if (sectionProperties.rhoG < 0.01 || sectionProperties.rhoG > 0.08) {
      if (overallStatus === 'verified') overallStatus = 'warning';
      summaryReasons.push(
        `อัตราส่วนเหล็กเสริม ρg = ${(sectionProperties.rhoG * 100).toFixed(2)}% อยู่นอกเกณฑ์ ACI 318-19 §10.6.1.1 (1%–8%)`
      );
    }
    if (overallStatus === 'verified') {
      summaryReasons.push(
        `ผ่านเกณฑ์ ACI 318-19 (${input.bendingType === 'biaxial' ? 'Biaxial 3D' : 'Uniaxial'} Max D/C = ${pmDiagram.maxUtilization.toFixed(3)})`
      );
    }
  }

  return {
    isValidInput: !hasBlockingError,
    isImplemented,
    notImplementedReason,
    validationIssues,
    steelLayersResolved: layers,
    sectionProperties,
    slenderness,
    magnification,
    pmDiagram,
    biaxial,
    crackControl,
    overallStatus,
    summaryReasons,
  };
}
