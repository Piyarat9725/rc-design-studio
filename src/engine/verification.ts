import { getPresetInput } from '../data/presets';
import { DesignInput, VerificationTestResult } from '../types/engineering';
import { runDesignAnalysis } from './calculator';
import { generateBarsFromConfig } from './rebarLayout';
import { formatNum } from './units';

export interface CodeDifferenceItem {
  topicTh: string;
  topicEn: string;
  aci318_19: string;
  legacyAci: string;
  ref: string;
}

export const ACI_CODE_DIFFERENCES: CodeDifferenceItem[] = [
  {
    topicTh: 'เครื่องหมายอัตราส่วนโมเมนต์ M1/M2 และตัวประกอบ Cm',
    topicEn: 'M1/M2 Sign Convention & Equivalent Moment Factor Cm',
    aci318_19:
      'Single curvature เป็นลบ (M1/M2 < 0), Double curvature เป็นบวก (M1/M2 > 0) และใช้ Cm = 0.6 − 0.4(M1/M2)',
    legacyAci:
      'ACI 318-11/14 (ShortCol Demo Reference): Single curvature เป็นบวก (+), Double curvature เป็นลบ (−) และใช้ Cm = 0.6 + 0.4(M1/M2)',
    ref: 'ACI 318-19 §6.6.4.5.3',
  },
  {
    topicTh: 'ขีดจำกัดความชะลูดเสาโครงสร้างไม่เซ (Non-sway Slenderness Limit)',
    topicEn: 'Non-sway Slenderness Limit',
    aci318_19: 'klu/r ≤ 34 + 12(M1/M2) ≤ 40 (เมื่อ Single curvature เป็นลบ ให้ค่าต่ำสุด 22)',
    legacyAci: 'ACI 318-11/14: klu/r ≤ 34 − 12(M1/M2) ≤ 40 (เมื่อ Single curvature เป็นบวก)',
    ref: 'ACI 318-19 Table 6.2.5.1',
  },
  {
    topicTh: 'ตัวคูณลดกำลัง φ สำหรับจุดเปลี่ยนผ่านแรงอัด–แรงดึง',
    topicEn: 'Strength Reduction Factor φ Transition Limit',
    aci318_19:
      'ขีดจำกัด Compression-controlled ใช้ εty = fy/Es และ Tension-controlled ที่ εty + 0.003 (สำหรับ Grade 60 εty = 0.00207 → 0.00507)',
    legacyAci: 'ACI 318-11/14 (ShortCol Demo): กำหนดค่าคงที่ 0.002 และ 0.005',
    ref: 'ACI 318-19 Table 21.2.2',
  },
  {
    topicTh: 'ผลลำดับที่สองตลอดความยาวเสาใน Sway Frame',
    topicEn: 'Second-Order Effects Along Column Length (Sway)',
    aci318_19:
      'กำหนดตรวจสอบกรณี lu/r > 35/√(Pu/(f′c Ag)) เพื่อเช็คโมเมนต์ขยาย δns กลางช่วงเสาเพิ่มเติมจากปลายเสา',
    legacyAci: 'ACI 318-11 พิจารณาเฉพาะโมเมนต์ที่ปลายเสาสำหรับ Sway Frame ในหลายกรณี',
    ref: 'ACI 318-19 §6.6.4.6.4',
  },
  {
    topicTh: 'ขีดจำกัดสูงสุดของวิธี Moment Magnification',
    topicEn: 'Maximum Slenderness Limit for Magnification Method',
    aci318_19: 'หาก klu/r > 100 ไม่อนุญาตให้ใช้วิธี Moment Magnification ต้องใช้วิธี Inelastic Second-Order Analysis',
    legacyAci: 'ACI 318-11 มีขีดจำกัด klu/r ≤ 100 เช่นเดียวกัน แต่ปรับโครงสร้างข้อกำหนดในบทที่ 6',
    ref: 'ACI 318-19 §6.2.5.3 & §6.8',
  },
];

export function runVerificationSuite(): VerificationTestResult[] {
  const results: VerificationTestResult[] = [];

  // T1: Non-sway classroom example
  {
    const t1Input = getPresetInput('classroom_nonsway');
    const t1Res = runDesignAnalysis(t1Input);
    const gov =
      t1Res.magnification.comboDetails.find(
        (c) => c.comboId === t1Res.magnification.governingComboId
      ) ?? t1Res.magnification.comboDetails[0];

    const isNonSway = t1Res.slenderness.effectiveFrameType === 'non-sway';
    const kValid = t1Res.slenderness.k >= 0.5 && t1Res.slenderness.k <= 1.0;
    const dnsValid = gov?.deltaNs !== null && gov.deltaNs >= 1.0;
    const pass = isNonSway && kValid && dnsValid && t1Res.overallStatus === 'verified';

    results.push({
      id: 'T1',
      titleTh: 'T1: ทดสอบเสาโครงสร้างไม่เซ (Non-sway Classroom Example)',
      titleEn: 'T1: Non-sway Classroom Example',
      description: 'ตรวจสอบการจำแนก Non-sway, ค่า k ∈ [0.5, 1.0], δns ≥ 1.0 และกำลังรับแรง P–M',
      metricName: 'k / klu/r / δns / D/C',
      expectedValue: 'Non-sway, k ∈ [0.5, 1.0], δns ≥ 1.0, D/C ≤ 1.00',
      calculatedValue: `${t1Res.slenderness.effectiveFrameType}, k=${formatNum(t1Res.slenderness.k, 3)}, klu/r=${formatNum(t1Res.slenderness.kluOverR, 1)}, δns=${formatNum(gov?.deltaNs, 3)}, D/C=${formatNum(t1Res.pmDiagram.maxUtilization, 3)}`,
      percentError: null,
      tolerancePercent: null,
      status: pass ? 'PASS' : 'FAIL',
      details: pass
        ? 'Calculation Engine จำแนก Non-sway และคำนวณ Jackson–Moreland k, δns และ D/C ผ่านเกณฑ์ครบถ้วน'
        : `พบความไม่สอดคล้อง: ${t1Res.summaryReasons.join('; ')}`,
    });
  }

  // T2: Sway classroom example
  {
    const t2Input = getPresetInput('classroom_sway');
    const t2Res = runDesignAnalysis(t2Input);
    const gov =
      t2Res.magnification.comboDetails.find(
        (c) => c.comboId === t2Res.magnification.governingComboId
      ) ?? t2Res.magnification.comboDetails[0];

    const isSway = t2Res.slenderness.effectiveFrameType === 'sway';
    const kValid = t2Res.slenderness.k >= 1.0;
    const dsValid = gov?.deltaS !== null && gov.deltaS >= 1.0;
    const qVal = t2Res.slenderness.stabilityIndexQ;
    const pass =
      isSway &&
      kValid &&
      dsValid &&
      qVal !== null &&
      qVal > 0.05 &&
      t2Res.overallStatus === 'verified';

    results.push({
      id: 'T2',
      titleTh: 'T2: ทดสอบเสาโครงสร้างเซได้ (Sway Classroom Example)',
      titleEn: 'T2: Sway Classroom Example',
      description: 'ตรวจสอบ Q > 0.05, ค่า k ≥ 1.0, ตัวคูณ δs ≥ 1.0 และแรงลมกลับทิศ +X / −X',
      metricName: 'Q / k / δs / D/C',
      expectedValue: 'Sway (Q > 0.05), k ≥ 1.0, δs ≥ 1.0, D/C ≤ 1.00',
      calculatedValue: `Q=${formatNum(qVal, 4)}, k=${formatNum(t2Res.slenderness.k, 3)}, δs=${formatNum(gov?.deltaS, 3)}, D/C=${formatNum(t2Res.pmDiagram.maxUtilization, 3)}`,
      percentError: null,
      tolerancePercent: null,
      status: pass ? 'PASS' : 'FAIL',
      details: pass
        ? 'คำนวณ Stability Index Q, k (Sway) และตัวคูณขยายโมเมนต์ δs ได้ถูกต้องตาม ACI 318-19'
        : `พบความไม่สอดคล้อง: ${t2Res.summaryReasons.join('; ')}`,
    });
  }

  // T3: Interaction diagram 18 x 18 in (8-#9)
  {
    const base = getPresetInput('pca_11_1');
    const t3Input: DesignInput = {
      ...base,
      analysisType: 'section_only',
      section: { shape: 'square', b: 18, h: 18, diameter: 18 },
      materials: {
        ...base.materials,
        fc: 4000,
        fy: 60000,
        barDiameter: 1.128,
        barLabel: '#9',
        numBars: 8,
        cover: 1.5,
        tieDiameter: 0.375,
      },
      layoutConfig: {
        ...base.layoutConfig,
        mode: 'rectangular_perimeter',
        barsTop: 3,
        barsBottom: 3,
        barsLeft: 1,
        barsRight: 1,
      },
    };
    t3Input.bars = generateBarsFromConfig(t3Input);
    const t3Res = runDesignAnalysis(t3Input);
    const expectedP0 = 0.85 * 4 * (324 - 8) + 60 * 8;
    const expectedPhiPnMax = 0.8 * 0.65 * expectedP0;
    const calcP0 = t3Res.pmDiagram.p0;
    const calcPhiPnMax = t3Res.pmDiagram.phiPnMax;
    const maxErr = Math.max(
      (Math.abs(calcP0 - expectedP0) / expectedP0) * 100,
      (Math.abs(calcPhiPnMax - expectedPhiPnMax) / expectedPhiPnMax) * 100
    );
    const pass = maxErr <= 0.5 && t3Res.pmDiagram.curve.length > 30;

    results.push({
      id: 'T3',
      titleTh: 'T3: ทดสอบกราฟ P–M Interaction หน้าตัด 18 × 18 in (8-#9)',
      titleEn: 'T3: Interaction Diagram 18 × 18 in',
      description: 'ตรวจสอบกราฟ P–M ด้วย Strain Compatibility (f′c = 4,000 psi, fy = 60,000 psi, 8-#9)',
      metricName: 'P0 / φPn,max / Balanced φMnb',
      expectedValue: `P0=${formatNum(expectedP0, 1)} kip, φPn,max=${formatNum(expectedPhiPnMax, 1)} kip`,
      calculatedValue: `P0=${formatNum(calcP0, 1)} kip, φPn,max=${formatNum(calcPhiPnMax, 1)} kip, φMnb=${formatNum(t3Res.pmDiagram.balancedPoint.phiMn, 1)} kip·ft`,
      percentError: Number(maxErr.toFixed(4)),
      tolerancePercent: 0.5,
      status: pass ? 'PASS' : 'FAIL',
      details: `คำนวณจากพิกัดเหล็กจริง ${t3Input.bars.length} เส้น (Balanced cb = ${formatNum(t3Res.pmDiagram.balancedPoint.c, 2)} in)`,
    });
  }

  // T4: Analytical Hand-Calculation Benchmark (<= 2% error)
  {
    const t4Base = getPresetInput('classroom_nonsway');
    const t4Input: DesignInput = {
      ...t4Base,
      structural: {
        ...t4Base.structural,
        topCondition: 'manual',
        bottomCondition: 'manual',
        manualPsiA: 1.0,
        manualPsiB: 1.0,
      },
      loadCombinations: [t4Base.loadCombinations[1]], // 1.2D + 1.6L
    };
    const t4Res = runDesignAnalysis(t4Input);
    const gov = t4Res.magnification.comboDetails[0];

    const ig = (400 * Math.pow(400, 3)) / 12;
    const dPrime = 40 + 9 + 25 / 2;
    const yExt = 200 - dPrime;
    const barArea = 490.9;
    const iseHand = 6 * barArea * yExt * yExt;
    const ecHand = 4700 * Math.sqrt(28);
    const puHand = 1.2 * 900 + 1.6 * 500;
    const betaDnsHand = (1.2 * 900) / puHand;
    const eiHand = (0.2 * ecHand * ig + 200000 * iseHand) / (1 + betaDnsHand) / 1e9;
    const kHand = 0.77426;
    const pcHand = (Math.PI * Math.PI * eiHand) / Math.pow(kHand * 5.0, 2);
    const mTopHand = 1.2 * 45 + 1.6 * 30;
    const m1OverM2Hand = -(88 / 102);
    const cmHand = 0.6 - 0.4 * m1OverM2Hand;
    const deltaNsHand = cmHand / (1 - puHand / (0.75 * pcHand));
    const mcHand = deltaNsHand * mTopHand;

    const maxErr = Math.max(
      (Math.abs(t4Res.slenderness.k - kHand) / kHand) * 100,
      (Math.abs(gov.pc - pcHand) / pcHand) * 100,
      gov.deltaNs !== null ? (Math.abs(gov.deltaNs - deltaNsHand) / deltaNsHand) * 100 : 100,
      (Math.abs(gov.mc - mcHand) / mcHand) * 100
    );
    const pass = maxErr <= 2.0;

    results.push({
      id: 'T4',
      titleTh: 'T4: เปรียบเทียบผลคำนวณด้วยมือ (Hand Calculation ≤ 2%)',
      titleEn: 'T4: Analytical Hand-Calculation Benchmark (≤ 2% Error)',
      description: 'เทียบค่า k, Pc, δns และ Mc จาก Engine กับสมการคำนวณด้วยมือแบบปิด (ψA = ψB = 1.0)',
      metricName: 'k / Pc / δns / Mc',
      expectedValue: `k=${formatNum(kHand, 4)}, Pc=${formatNum(pcHand, 1)} kN, δns=${formatNum(deltaNsHand, 4)}, Mc=${formatNum(mcHand, 2)} kN·m`,
      calculatedValue: `k=${formatNum(t4Res.slenderness.k, 4)}, Pc=${formatNum(gov.pc, 1)} kN, δns=${formatNum(gov.deltaNs, 4)}, Mc=${formatNum(gov.mc, 2)} kN·m`,
      percentError: Number(maxErr.toFixed(4)),
      tolerancePercent: 2.0,
      status: pass ? 'PASS' : 'FAIL',
      details: `ค่าคลาดเคลื่อนสูงสุด = ${formatNum(maxErr, 4)}% (เกณฑ์ ≤ 2.00%)`,
    });
  }

  // T5: Instability warning test
  {
    const t5Base = getPresetInput('classroom_nonsway');
    const t5Input: DesignInput = {
      ...t5Base,
      section: { shape: 'square', b: 250, h: 250, diameter: 250 },
      structural: { ...t5Base.structural, lc: 7.5, lu: 7.0 },
      loadCases: t5Base.loadCases.map((lc) => (lc.id === 'D' ? { ...lc, axial: 2200 } : lc)),
    };
    t5Input.bars = generateBarsFromConfig(t5Input);
    const t5Res = runDesignAnalysis(t5Input);
    const gov = t5Res.magnification.comboDetails[0];
    const caughtUnstable =
      t5Res.magnification.hasInstabilityWarning &&
      gov?.deltaNs === null &&
      t5Res.overallStatus === 'failed';

    results.push({
      id: 'T5',
      titleTh: 'T5: ตรวจสอบคำเตือนกรณีเสาไม่เสถียร (Pu ≥ 0.75 Pc)',
      titleEn: 'T5: Buckling Instability Guard Verification',
      description: 'จำลองเสาชะลูดรับแรงอัดเกิน 0.75 Pc เพื่อทดสอบระบบเตือนและป้องกันค่า δns ติดลบ',
      metricName: 'Instability Guard & No Negative δns',
      expectedValue: 'hasInstabilityWarning=true, δns=UNSTABLE (no negative), Status=FAIL',
      calculatedValue: `Warning=${t5Res.magnification.hasInstabilityWarning}, δns=${gov?.deltaNs === null ? 'UNSTABLE (null)' : formatNum(gov?.deltaNs, 2)}, Pu=${formatNum(gov?.pu, 1)} vs 0.75Pc=${formatNum((gov?.pc ?? 0) * 0.75, 1)} kN`,
      percentError: null,
      tolerancePercent: null,
      status: caughtUnstable ? 'WARN_VERIFIED' : 'FAIL',
      details: caughtUnstable
        ? 'ระบบตรวจพบภาวะไม่เสถียร Pu ≥ 0.75 Pc ถูกต้อง ไม่แสดงตัวคูณขยายติดลบ และแสดงคำเตือนชัดเจน'
        : 'ระบบไม่พบคำเตือนกรณีไม่เสถียรหรือแสดงค่าผิดพลาด',
    });
  }

  // T6: ShortCol 18x18 in, 16-#6 Benchmark (ACI 318-19 vs Legacy ACI 318-11)
  {
    const t6Input = getPresetInput('shortcol_demo');
    const t6Res19 = runDesignAnalysis(t6Input);
    const t6Res11 = runDesignAnalysis({ ...t6Input, designMode: 'CLASSROOM_BENCHMARK' });
    const row19 = t6Res19.pmDiagram.demandCapacityRows[0];
    const row11 = t6Res11.pmDiagram.demandCapacityRows[0];

    // Analytical P0 = 0.85 * 6 * (324 - 16*0.44) + 60 * (16*0.44) = 1616.496 + 422.4 = 2038.896 kip
    const astExpected = 16 * 0.44;
    const p0Expected = 0.85 * 6 * (324 - astExpected) + 60 * astExpected;
    const errP0 = (Math.abs(t6Res19.pmDiagram.p0 - p0Expected) / p0Expected) * 100;
    const ecExpected = 4463.1508769;
    const errEc = (Math.abs(t6Input.materials.ec - ecExpected) / ecExpected) * 100;
    const pass = errP0 <= 0.1 && errEc <= 0.05 && row19 !== undefined;

    results.push({
      id: 'T6',
      titleTh: 'T6: ShortCol 18×18 in (16-#6, f′c=6 ksi, Pu=956 kip, Mu=210 kip-ft)',
      titleEn: 'T6: ShortCol Example Benchmark (ACI 318-19 vs ACI 318-11)',
      description: 'ทดสอบ Preset ShortCol ด้วยพิกัด 16 เส้นจริงโดยไม่บังคับค่าผ่าน',
      metricName: 'Ec / P0 / φMnz(@956 kip) / D/C',
      expectedValue: `Ec=${formatNum(ecExpected, 2)} ksi, P0=${formatNum(p0Expected, 1)} kip`,
      calculatedValue: `ACI 318-19: φMn=${formatNum(row19?.phiMnzAtPu, 1)} kip·ft (D/C=${formatNum(row19?.dcRatio, 3)} ${row19?.status}) | ACI 318-11: φMn=${formatNum(row11?.phiMnzAtPu, 1)} kip·ft`,
      percentError: Number(Math.max(errP0, errEc).toFixed(4)),
      tolerancePercent: 0.1,
      status: pass ? 'PASS' : 'FAIL',
      details: `Ec error = ${errEc.toFixed(5)}%, P0 = ${formatNum(t6Res19.pmDiagram.p0, 2)} kip, φPn,max = ${formatNum(t6Res19.pmDiagram.phiPnMax, 2)} kip`,
    });
  }

  return results;
}
