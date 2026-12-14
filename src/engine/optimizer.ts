import {
  DesignInput,
  OptimizationCandidate,
  OptimizationConfig,
  RebarLayoutConfig,
} from '../types/engineering';
import { runDesignAnalysis } from './calculator';
import { generateBarsFromConfig } from './rebarLayout';
import { closestBarOption } from './units';

function layoutForCount(base: RebarLayoutConfig, nBars: number): RebarLayoutConfig {
  const topBot = Math.max(2, Math.min(Math.floor(nBars / 2), Math.ceil(nBars / 4) + 1));
  const rem = Math.max(0, nBars - topBot * 2);
  const side = Math.floor(rem / 2);
  return {
    ...base,
    mode: base.mode === 'circular' ? 'circular' : 'rectangular_perimeter',
    barsTop: topBot,
    barsBottom: topBot,
    barsLeft: side,
    barsRight: rem - side,
    circularCount: nBars,
  };
}

export function runSectionOptimization(
  baseInput: DesignInput,
  config: OptimizationConfig
): OptimizationCandidate[] {
  const candidates: OptimizationCandidate[] = [];
  const isSI = baseInput.unitSystem === 'SI';
  const hasCostData =
    config.concretePricePerVol > 0 ||
    config.steelPricePerWeight > 0 ||
    config.formworkPricePerArea > 0;

  const step = Math.max(isSI ? 25 : 1, config.stepSize);

  const widths: number[] = [];
  for (let b = config.minWidth; b <= config.maxWidth + 1e-6; b += step) {
    widths.push(Math.round(b * 100) / 100);
  }
  const depths: number[] = [];
  for (let h = config.minDepth; h <= config.maxDepth + 1e-6; h += step) {
    depths.push(Math.round(h * 100) / 100);
  }

  const barCounts: number[] = [];
  for (let n = Math.max(4, config.minBars); n <= config.maxBars; n += 2) {
    barCounts.push(n);
  }

  const MAX_RUNS = 320;
  let runCount = 0;

  for (const b of widths) {
    for (const h of depths) {
      if (baseInput.section.shape === 'circular' && Math.abs(b - h) > 1e-6) continue;
      for (const barD of config.allowedBarDiameters) {
        for (const nBars of barCounts) {
          if (runCount >= MAX_RUNS) break;
          runCount++;

          const barOpt = closestBarOption(barD, baseInput.unitSystem);
          const nextShape =
            baseInput.section.shape === 'circular'
              ? 'circular'
              : Math.abs(b - h) < 1e-6
              ? 'square'
              : 'rectangular';

          const nextLayout = layoutForCount(baseInput.layoutConfig, nBars);

          const candidateBase: DesignInput = {
            ...baseInput,
            section: {
              shape: nextShape,
              b,
              h,
              diameter: b,
            },
            layoutConfig: nextLayout,
            materials: {
              ...baseInput.materials,
              barDiameter: barOpt.diameter,
              barLabel: barOpt.label,
              numBars: nBars,
              useCustomLayers: false,
            },
          };
          const candidateInput: DesignInput = {
            ...candidateBase,
            bars: generateBarsFromConfig(candidateBase, nextLayout),
          };

          const result = runDesignAnalysis(candidateInput);
          const govId = result.magnification.governingComboId;
          const govMag =
            result.magnification.comboDetails.find((c) => c.comboId === govId) ??
            result.magnification.comboDetails[0];

          const rhoG = result.sectionProperties.rhoG;
          const rhoValid = rhoG >= 0.01 && rhoG <= 0.08;
          const util = result.pmDiagram.maxUtilization;
          const passes =
            result.overallStatus === 'verified' &&
            rhoValid &&
            util <= config.targetMaxUtilization;

          // Material quantities for 1 column of height lc
          const lc = baseInput.structural.lc;
          let concreteVolume = 0;
          let steelWeight = 0;
          let formworkArea = 0;

          if (isSI) {
            const bM = b / 1000;
            const hM = h / 1000;
            concreteVolume =
              nextShape === 'circular' ? ((Math.PI * bM * bM) / 4) * lc : bM * hM * lc;
            steelWeight = result.sectionProperties.ast * 1e-6 * lc * 7850;
            formworkArea =
              nextShape === 'circular' ? Math.PI * bM * lc : 2 * (bM + hM) * lc;
          } else {
            const bFt = b / 12;
            const hFt = h / 12;
            concreteVolume =
              nextShape === 'circular'
                ? (((Math.PI * bFt * bFt) / 4) * lc) / 27
                : (bFt * hFt * lc) / 27;
            steelWeight = (result.sectionProperties.ast / 144) * lc * 490;
            formworkArea =
              nextShape === 'circular' ? Math.PI * bFt * lc : 2 * (bFt + hFt) * lc;
          }

          const totalCost = hasCostData
            ? concreteVolume * config.concretePricePerVol +
              steelWeight * config.steelPricePerWeight +
              formworkArea * config.formworkPricePerArea
            : null;

          candidates.push({
            id: `${b}x${h}-${barOpt.label}-${nBars}`,
            b,
            h,
            barDiameter: barOpt.diameter,
            barLabel: barOpt.label,
            numBars: nBars,
            rhoG,
            psiA: result.slenderness.psiA,
            psiB: result.slenderness.psiB,
            k: result.slenderness.k,
            ei: govMag?.eiUsed ?? 0,
            pc: govMag?.pc ?? 0,
            mc: govMag?.mc ?? 0,
            utilization: util,
            concreteVolume,
            steelWeight,
            formworkArea,
            totalCost,
            hasCostData,
            passes,
            status: passes ? 'verified' : rhoValid ? 'failed' : 'warning',
            reason: passes
              ? 'ผ่านทุกเกณฑ์'
              : !rhoValid
              ? `ρg = ${(rhoG * 100).toFixed(2)}% นอกเกณฑ์ 1–8%`
              : result.summaryReasons[0] ?? 'ไม่ผ่านเกณฑ์กำลังหรือเสถียรภาพ',
          });
        }
      }
    }
  }

  // Sort: Passing first, then by Cost (if provided) or by Concrete Volume + Steel Mass equivalent
  candidates.sort((a, b) => {
    if (a.passes !== b.passes) return a.passes ? -1 : 1;
    if (hasCostData && a.totalCost !== null && b.totalCost !== null) {
      return a.totalCost - b.totalCost;
    }
    // Material-volume-based ranking when prices are not entered
    const volDiff = a.concreteVolume - b.concreteVolume;
    if (Math.abs(volDiff) > 1e-6) return volDiff;
    return a.steelWeight - b.steelWeight;
  });

  return candidates;
}
