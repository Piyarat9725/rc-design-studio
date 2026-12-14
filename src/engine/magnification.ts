import {
  CalculationStep,
  ComboMagnificationDetail,
  DesignInput,
  MagnificationResult,
  SlendernessResult,
} from '../types/engineering';
import { formatNum, getUnitLabels } from './units';

function toInternalNmm(input: DesignInput) {
  const isSI = input.unitSystem === 'SI';
  // Canonical calculation units inside this helper:
  // SI -> N, mm, MPa
  // US -> kip, in, ksi
  const fc = isSI ? input.materials.fc : input.materials.fc / 1000; // MPa or ksi
  const ec = input.materials.ec; // MPa (SI) or ksi (US)
  const es = input.materials.es; // MPa (SI) or ksi (US)
  const lu = input.structural.lu * (isSI ? 1000 : 12); // mm or in
  const lc = input.structural.lc * (isSI ? 1000 : 12); // mm or in
  const h = input.section.h; // mm or in
  return { isSI, fc, ec, es, lu, lc, h };
}

export function analyzeMagnification(
  input: DesignInput,
  slenderness: SlendernessResult
): MagnificationResult {
  const u = getUnitLabels(input.unitSystem);
  const { isSI, fc, ec, es, lu, lc, h } = toInternalNmm(input);
  const { ig, ise, ag, ast, k, effectiveFrameType } = slenderness;
  const isSway = effectiveFrameType === 'sway';

  const activeCombos = input.loadCombinations.filter((c) => c.active);
  const steps: CalculationStep[] = [];
  const comboDetails: ComboMagnificationDetail[] = [];

  // Reference EI values with βdns = 0 (base flexural stiffness numerator)
  const eiNumA = 0.4 * ec * ig; // N·mm² (SI) or kip·in² (US)
  const eiNumB = 0.2 * ec * ig + es * ise;

  // Convert EI numerator to display stiffness units: kN·m² (SI) or kip·in² (US)
  const eiDisplayFactor = isSI ? 1e-9 : 1;

  // Determine recommended EI method per ACI 318-19 §6.6.4.4.4
  const recommendedMethod: 'a_04EcIg' | 'b_02EcIg_EsIse' | 'c_EcI' =
    ise > 0 ? 'b_02EcIg_EsIse' : 'a_04EcIg';

  const eiExplanation =
    input.eiMethod === 'auto'
      ? ise > 0
        ? 'เลือกสมการ (b) EI = (0.2EcIg + EsIse)/(1+βdns) โดยอัตโนมัติ เนื่องจากทราบการจัดเรียงเหล็กเสริม (Ise) ซึ่งให้ค่าความแข็งเกร็งแม่นยำกว่าสมการ (a) ตาม ACI 318-19 §6.6.4.4.4'
        : 'เลือกสมการ (a) EI = 0.4EcIg/(1+βdns) เนื่องจากไม่มีค่า Ise'
      : input.eiMethod === 'a_04EcIg'
      ? 'ผู้ใช้เลือกสมการ (a) EI = 0.4EcIg/(1+βdns) — เหมาะสำหรับกรณีประมาณการเบื้องต้นหรือยังไม่ทราบเหล็กเสริมแน่นอน (ACI 318-19 §6.6.4.4.4a)'
      : input.eiMethod === 'b_02EcIg_EsIse'
      ? 'ผู้ใช้เลือกสมการ (b) EI = (0.2EcIg + EsIse)/(1+βdns) — พิจารณาสติฟเนสของเหล็กเสริม Ise ร่วมกับคอนกรีตแตกร้าว (ACI 318-19 §6.6.4.4.4b)'
      : 'ผู้ใช้เลือกสมการ (c) EI = EcI/(1+βdns) โดย I จาก §6.6.3.1.1(b) — ปรับค่าตามอัตราส่วนเหล็กเสริม แรงอัด และเยื้องศูนย์ (ACI 318-19 §6.6.4.4.4c)';

  // Nominal pure axial load P0 for option (c)
  const fyInternal = isSI ? input.materials.fy : input.materials.fy / 1000;
  const p0Internal = 0.85 * fc * (ag - ast) + fyInternal * ast; // N or kip

  let sampleEiC = 0.7 * ec * ig;
  let hasInstabilityWarning = false;
  const instabilityMessages: string[] = [];

  for (const combo of activeCombos) {
    let pu = 0;
    let pns = 0;
    let ps = 0;
    let mTopNs = 0;
    let mBotNs = 0;
    let mTopS = 0;
    let mBotS = 0;
    let pSustained = 0;
    let shearTotal = 0;
    let shearSustained = 0;

    for (const lcItem of input.loadCases) {
      const f = combo.factors[lcItem.id] ?? 0;
      if (f === 0) continue;

      const pVal = f * lcItem.axial;
      const mtVal = f * lcItem.mTop;
      const mbVal = f * lcItem.mBot;
      const vVal = f * lcItem.shear;

      pu += pVal;
      shearTotal += vVal;

      if (lcItem.isSustained) {
        pSustained += pVal;
        shearSustained += vVal;
      }

      if (lcItem.isLateral) {
        ps += pVal;
        mTopS += mtVal;
        mBotS += mbVal;
      } else {
        pns += pVal;
        mTopNs += mtVal;
        mBotNs += mbVal;
      }
    }

    const mTopTotal = mTopNs + mTopS;
    const mBotTotal = mBotNs + mBotS;

    // For Non-sway: use total end moments; for Sway: non-sway and sway components
    const mTopForNs = isSway ? mTopNs : mTopTotal;
    const mBotForNs = isSway ? mBotNs : mBotTotal;

    const absTopNs = Math.abs(mTopForNs);
    const absBotNs = Math.abs(mBotForNs);

    const m2nsMag = Math.max(absTopNs, absBotNs);
    const m1nsMag = Math.min(absTopNs, absBotNs);

    // Determine curvature sign per ACI 318-19 §6.6.4.5.3:
    // Single curvature -> M1/M2 NEGATIVE
    // Double curvature -> M1/M2 POSITIVE
    let curvatureLabel: 'single' | 'double' = 'single';
    if (input.structural.curvatureMode === 'single') {
      curvatureLabel = 'single';
    } else if (input.structural.curvatureMode === 'double') {
      curvatureLabel = 'double';
    } else {
      // Auto: member-end clockwise sign convention -> opposite signs = single curvature, same signs = double curvature
      if (mTopForNs === 0 || mBotForNs === 0) {
        curvatureLabel = 'single';
      } else if (mTopForNs * mBotForNs < 0) {
        curvatureLabel = 'single';
      } else {
        curvatureLabel = 'double';
      }
    }

    let m1OverM2 = 0;
    if (m2nsMag > 1e-9) {
      const magRatio = m1nsMag / m2nsMag;
      m1OverM2 = curvatureLabel === 'single' ? -magRatio : +magRatio;
    } else {
      m1OverM2 = 0;
    }

    // βdns and βds
    const betaDns = pu > 1e-9 ? Math.min(1.0, Math.max(0.0, pSustained / pu)) : 0;
    const betaDs =
      Math.abs(shearTotal) > 1e-9
        ? Math.min(1.0, Math.max(0.0, Math.abs(shearSustained) / Math.abs(shearTotal)))
        : 0;

    // Option (c) I per ACI 318-19 §6.6.3.1.1(b)
    const puInternal = isSI ? pu * 1000 : pu; // N or kip
    const muMaxForI = isSI
      ? Math.max(Math.abs(mTopTotal), Math.abs(mBotTotal)) * 1e6 // N·mm
      : Math.max(Math.abs(mTopTotal), Math.abs(mBotTotal)) * 12; // kip·in
    let iFactorC = 0.7;
    if (puInternal > 1e-6 && p0Internal > 1e-6) {
      const rawFactor =
        (0.8 + 25 * slenderness.rhoG) *
        (1 - muMaxForI / (puInternal * h) - (0.5 * puInternal) / p0Internal);
      iFactorC = Math.min(0.875, Math.max(0.35, rawFactor));
    }
    const eiNumC = ec * (iFactorC * ig);
    sampleEiC = eiNumC;

    const chosenMethod =
      input.eiMethod === 'auto' ? recommendedMethod : input.eiMethod;

    const eiNumChosen =
      chosenMethod === 'a_04EcIg'
        ? eiNumA
        : chosenMethod === 'b_02EcIg_EsIse'
        ? eiNumB
        : eiNumC;

    const eiInternalNs = eiNumChosen / (1 + betaDns); // N·mm² or kip·in²
    const eiInternalS = eiNumChosen / (1 + betaDs);

    const eiDisplay = eiInternalNs * eiDisplayFactor;

    // Critical buckling load Pc = π² * EI / (k * lu)²
    const klu = k * lu;
    const pcInternal = klu > 1e-6 ? (Math.PI * Math.PI * eiInternalNs) / (klu * klu) : 0;
    const pc = isSI ? pcInternal / 1000 : pcInternal; // kN or kip

    const pcInternalS = klu > 1e-6 ? (Math.PI * Math.PI * eiInternalS) / (klu * klu) : 0;
    const pcS = isSI ? pcInternalS / 1000 : pcInternalS;

    // Minimum moment M2,min per ACI 318-19 §6.6.4.5.4:
    // SI: Pu * (15 + 0.03*h_mm) N·mm -> / 1000 for kN·m
    // US: Pu * (0.6 + 0.03*h_in) kip·in -> / 12 for kip·ft
    const m2Min =
      pu > 0
        ? isSI
          ? (pu * (15 + 0.03 * h)) / 1000
          : (pu * (0.6 + 0.03 * h)) / 12
        : 0;

    // Cm per ACI 318-19 §6.6.4.5.3
    let cm = 1.0;
    if (input.structural.hasTransverseLoadsBetweenEnds) {
      cm = 1.0;
    } else if (!isSway && m2nsMag < m2Min) {
      // §6.6.4.5.4(b): Cm = 1.0 when M2 < M2,min
      cm = 1.0;
    } else {
      cm = 0.6 - 0.4 * m1OverM2;
    }

    // Check Non-sway instability: Pu >= 0.75 * Pc
    let deltaNs: number | null = null;
    let isUnstableNs = false;
    let unstableReason: string | null = null;

    if (pu > 0) {
      if (pc <= 0 || pu >= 0.75 * pc) {
        isUnstableNs = true;
        deltaNs = null; // NEVER output negative magnifier
        unstableReason = `ไม่เสถียร: Pu (${formatNum(pu, 2)} ${u.force}) ≥ 0.75 Pc (${formatNum(0.75 * pc, 2)} ${u.force}) ตาม ACI 318-19 §6.6.4.5.2`;
      } else {
        const rawDeltaNs = cm / (1 - pu / (0.75 * pc));
        deltaNs = Math.max(1.0, rawDeltaNs);
      }
    } else {
      deltaNs = 1.0;
    }

    // Sway magnifier δs per ACI 318-19 §6.6.4.6.2
    let deltaS: number | null = isSway ? null : 1.0;
    let isUnstableS = false;
    let qCombo: number | null = slenderness.stabilityIndexQ;

    const sumPuCombo =
      input.structural.storySumPuOverride !== null &&
      input.structural.storySumPuOverride > 0
        ? input.structural.storySumPuOverride
        : input.structural.numColumnsInStory * Math.max(0, pu);

    const sumPcCombo =
      input.structural.storySumPcOverride !== null &&
      input.structural.storySumPcOverride > 0
        ? input.structural.storySumPcOverride
        : input.structural.numColumnsInStory * pcS;

    if (Math.abs(shearTotal) > 1e-6 && lc > 0 && input.structural.deltaO > 0) {
      qCombo = (sumPuCombo * input.structural.deltaO) / (Math.abs(shearTotal) * lc);
    }

    if (isSway) {
      if (sumPcCombo <= 0 || sumPuCombo >= 0.75 * sumPcCombo) {
        isUnstableS = true;
        deltaS = null;
        const msg = `ไม่เสถียรด้านข้าง (Sway Instability): ΣPu (${formatNum(sumPuCombo, 2)} ${u.force}) ≥ 0.75 ΣPc (${formatNum(0.75 * sumPcCombo, 2)} ${u.force}) ตาม ACI 318-19 §6.6.4.6.2`;
        unstableReason = unstableReason ? `${unstableReason} | ${msg}` : msg;
      } else if (qCombo !== null && qCombo >= 1.0) {
        isUnstableS = true;
        deltaS = null;
        const msg = `ไม่เสถียรด้านข้าง: ค่า Q = ${formatNum(qCombo, 3)} ≥ 1.0`;
        unstableReason = unstableReason ? `${unstableReason} | ${msg}` : msg;
      } else {
        // ACI 318-19 §6.6.4.6.2: (a) 1/(1-Q) if <= 1.5, else (b) 1/(1 - ΣPu/(0.75 ΣPc))
        const deltaS_SumP = Math.max(1.0, 1 / (1 - sumPuCombo / (0.75 * sumPcCombo)));
        if (qCombo !== null && qCombo > 0 && qCombo < 1) {
          const deltaS_Q = Math.max(1.0, 1 / (1 - qCombo));
          deltaS = deltaS_Q <= 1.5 ? deltaS_Q : deltaS_SumP;
        } else {
          deltaS = deltaS_SumP;
        }
      }
    }

    if (isUnstableNs || isUnstableS) {
      hasInstabilityWarning = true;
      if (unstableReason) {
        instabilityMessages.push(`${combo.name}: ${unstableReason}`);
      }
    }

    // Factored magnified moments
    const absTopS = Math.abs(mTopS);
    const absBotS = Math.abs(mBotS);
    const m1sMag = Math.min(absTopS, absBotS);
    const m2sMag = Math.max(absTopS, absBotS);

    let mcEnds = 0;
    let mcAlongLength = 0;
    let alongLengthControls = false;

    if (!isSway) {
      const mBase = Math.max(m2nsMag, m2Min);
      mcEnds = deltaNs !== null ? deltaNs * mBase : mBase;
      mcAlongLength = mcEnds;
    } else {
      // Sway frame: ACI 318-19 §6.6.4.6.1
      // End moments: Mtop = MtopNs + δs * MtopS, Mbot = MbotNs + δs * MbotS
      const ds = deltaS ?? 1.0;
      const mTopMag = Math.abs(mTopNs + ds * mTopS);
      const mBotMag = Math.abs(mBotNs + ds * mBotS);
      mcEnds = Math.max(mTopMag, mBotMag, m2Min);

      // ACI 318-19 §6.6.4.6.4: check second-order effects along length when lu/r > 35 / sqrt(Pu/(f'c*Ag))
      const puRatio = fc * ag > 0 ? Math.max(1e-6, puInternal / (fc * ag)) : 0;
      const luOverR = slenderness.r > 0 ? lu / slenderness.r : 0;
      const limitAlongLength = puRatio > 0 ? 35 / Math.sqrt(puRatio) : 1000;

      if (luOverR > limitAlongLength || input.designMode === 'ACI_318_19') {
        // Compute δns using end moments after sway magnification
        const m1End = Math.min(mTopMag, mBotMag);
        const m2End = Math.max(mTopMag, mBotMag);
        const signEnd =
          (mTopNs + ds * mTopS) * (mBotNs + ds * mBotS) < 0 ? -1 : 1;
        const ratioEnd = m2End > 1e-9 ? signEnd * (m1End / m2End) : 0;
        const cmEnd = input.structural.hasTransverseLoadsBetweenEnds
          ? 1.0
          : 0.6 - 0.4 * ratioEnd;
        const dnsEnd =
          pu > 0 && pc > 0 && pu < 0.75 * pc
            ? Math.max(1.0, cmEnd / (1 - pu / (0.75 * pc)))
            : deltaNs ?? 1.0;
        mcAlongLength = dnsEnd * Math.max(m2End, m2Min);
        if (luOverR > limitAlongLength && mcAlongLength > mcEnds) {
          alongLengthControls = true;
        }
      } else {
        mcAlongLength = mcEnds;
      }
    }

    const mc = alongLengthControls ? mcAlongLength : mcEnds;

    comboDetails.push({
      comboId: combo.id,
      comboName: combo.name,
      pu,
      pns,
      ps,
      mTop: mTopTotal,
      mBot: mBotTotal,
      m1: m1nsMag,
      m2: m2nsMag,
      m1ns: m1nsMag,
      m2ns: m2nsMag,
      m1s: m1sMag,
      m2s: m2sMag,
      m1OverM2,
      curvatureLabel,
      betaDns,
      betaDs,
      eiUsed: eiDisplay,
      eiMethodUsed: chosenMethod,
      eiReason: eiExplanation,
      pc,
      cm,
      m2Min,
      deltaNs,
      deltaS,
      isUnstableNs,
      isUnstableS,
      unstableReason,
      mc,
      mcEnds,
      mcAlongLength,
      alongLengthControls,
      shearTotal,
      qCombo,
    });
  }

  // Governing combo by highest Mc (or unstable first)
  let governing: ComboMagnificationDetail | null = null;
  for (const d of comboDetails) {
    if (!governing) {
      governing = d;
      continue;
    }
    if ((d.isUnstableNs || d.isUnstableS) && !(governing.isUnstableNs || governing.isUnstableS)) {
      governing = d;
    } else if (d.mc > governing.mc) {
      governing = d;
    }
  }

  if (governing) {
    steps.push({
      id: 'step-ei',
      category: 'magnification',
      titleTh: 'ความแข็งเกร็งดัดประสิทธิผลของเสา (Effective Flexural Stiffness, EI)',
      titleEn: 'Effective Flexural Stiffness, EI',
      formula:
        governing.eiMethodUsed === 'a_04EcIg'
          ? 'EI = 0.4 Ec Ig / (1 + βdns)'
          : governing.eiMethodUsed === 'b_02EcIg_EsIse'
          ? 'EI = (0.2 Ec Ig + Es Ise) / (1 + βdns)'
          : 'EI = Ec I / (1 + βdns) , I ∈ [0.35Ig, 0.875Ig]',
      substitution: `βdns = ${formatNum(governing.betaDns, 3)} | (a)=${formatNum((eiNumA / (1 + governing.betaDns)) * eiDisplayFactor, 1)}, (b)=${formatNum((eiNumB / (1 + governing.betaDns)) * eiDisplayFactor, 1)} ${u.stiffness}`,
      result: formatNum(governing.eiUsed, 1),
      unit: u.stiffness,
      aciRef: 'ACI 318-19 §6.6.4.4.4',
      status: 'verified',
      note: eiExplanation,
    });

    steps.push({
      id: 'step-pc',
      category: 'magnification',
      titleTh: 'กำลังรับแรงอัดวิกฤตการโก่งเดาะ (Critical Buckling Load, Pc)',
      titleEn: 'Euler Critical Buckling Load, Pc',
      formula: 'Pc = π² EI / (k lu)²',
      substitution: `π² × ${formatNum(governing.eiUsed, 1)} / (${formatNum(k, 4)} × ${formatNum(input.structural.lu, 3)})²`,
      result: formatNum(governing.pc, 2),
      unit: u.force,
      aciRef: 'ACI 318-19 Eq. 6.6.4.4.2',
      status: governing.isUnstableNs ? 'failed' : 'verified',
      note: governing.isUnstableNs
        ? governing.unstableReason ?? undefined
        : `Pu / (0.75 Pc) = ${formatNum(governing.pu / (0.75 * governing.pc), 3)} < 1.0`,
    });

    steps.push({
      id: 'step-cm',
      category: 'magnification',
      titleTh: 'อัตราส่วนโมเมนต์ M1/M2 และตัวประกอบโมเมนต์เทียบเท่า Cm',
      titleEn: 'Moment Ratio M1/M2 & Factor Cm',
      formula: 'Cm = 0.6 − 0.4 (M1/M2) [Single curvature < 0, Double curvature > 0]',
      substitution: `M1/M2 = ${formatNum(governing.m1OverM2, 3)} (${governing.curvatureLabel} curvature) → Cm = 0.6 − 0.4(${formatNum(governing.m1OverM2, 3)})`,
      result: formatNum(governing.cm, 3),
      unit: '—',
      aciRef: 'ACI 318-19 Eq. 6.6.4.5.3a',
      status: 'verified',
    });

    steps.push({
      id: 'step-m2min',
      category: 'magnification',
      titleTh: 'โมเมนต์ขั้นต่ำจากการเยื้องศูนย์น้อยที่สุด (Minimum Moment, M2,min)',
      titleEn: 'Minimum Design Moment, M2,min',
      formula: isSI ? 'M2,min = Pu (15 + 0.03 h) [mm]' : 'M2,min = Pu (0.6 + 0.03 h) [in]',
      substitution: `${formatNum(governing.pu, 2)} × (${isSI ? '15' : '0.6'} + 0.03 × ${formatNum(h, 2)})`,
      result: formatNum(governing.m2Min, 2),
      unit: u.moment,
      aciRef: 'ACI 318-19 §6.6.4.5.4',
      status: 'verified',
    });

    steps.push({
      id: 'step-delta',
      category: 'magnification',
      titleTh: isSway
        ? 'ตัวคูณขยายโมเมนต์โครงสร้างเซ (Sway Moment Magnifier, δs)'
        : 'ตัวคูณขยายโมเมนต์โครงสร้างไม่เซ (Non-sway Moment Magnifier, δns)',
      titleEn: isSway ? 'Sway Magnifier, δs' : 'Non-sway Magnifier, δns',
      formula: isSway
        ? 'δs = 1 / (1 − Q) ≥ 1.0 หรือ 1 / (1 − ΣPu / (0.75 ΣPc))'
        : 'δns = Cm / (1 − Pu / (0.75 Pc)) ≥ 1.0',
      substitution: isSway
        ? governing.isUnstableS
          ? 'ΣPu ≥ 0.75 ΣPc (Unstable)'
          : `δs = ${formatNum(governing.deltaS, 4)}`
        : governing.isUnstableNs
        ? 'Pu ≥ 0.75 Pc (Unstable)'
        : `${formatNum(governing.cm, 3)} / (1 − ${formatNum(governing.pu, 2)} / (0.75 × ${formatNum(governing.pc, 2)}))`,
      result: isSway
        ? governing.deltaS !== null
          ? formatNum(governing.deltaS, 4)
          : 'UNSTABLE'
        : governing.deltaNs !== null
        ? formatNum(governing.deltaNs, 4)
        : 'UNSTABLE',
      unit: '—',
      aciRef: isSway ? 'ACI 318-19 §6.6.4.6.2' : 'ACI 318-19 §6.6.4.5.2',
      status: governing.isUnstableNs || governing.isUnstableS ? 'failed' : 'verified',
      note: governing.unstableReason ?? undefined,
    });

    steps.push({
      id: 'step-mc',
      category: 'magnification',
      titleTh: 'โมเมนต์ออกแบบขยายค่าสูงสุด (Magnified Design Moment, Mc)',
      titleEn: 'Factored Magnified Moment, Mc',
      formula: isSway
        ? 'Mc = max(M2ns + δs M2s, Check along length §6.6.4.6.4, M2,min)'
        : 'Mc = δns · max(M2, M2,min)',
      substitution: `${governing.comboName}: Mc,ends = ${formatNum(governing.mcEnds, 2)} ${u.moment}${governing.alongLengthControls ? `, Mc,along = ${formatNum(governing.mcAlongLength, 2)} ${u.moment} (§6.6.4.6.4 Controls)` : ''}`,
      result: formatNum(governing.mc, 2),
      unit: u.moment,
      aciRef: isSway ? 'ACI 318-19 §6.6.4.6.1 & §6.6.4.6.4' : 'ACI 318-19 §6.6.4.5.1',
      status: governing.isUnstableNs || governing.isUnstableS ? 'failed' : 'verified',
    });
  }

  return {
    eiOptions: {
      a: eiNumA * eiDisplayFactor,
      b: eiNumB * eiDisplayFactor,
      c: sampleEiC * eiDisplayFactor,
      recommended: recommendedMethod,
      explanation: eiExplanation,
    },
    governingComboId: governing?.comboId ?? null,
    comboDetails,
    hasInstabilityWarning,
    instabilityMessages,
    steps,
  };
}
