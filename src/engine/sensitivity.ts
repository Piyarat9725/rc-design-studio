import {
  DesignInput,
  SensitivityPoint,
  SensitivityVariable,
} from '../types/engineering';
import { runDesignAnalysis } from './calculator';
import { generateBarsFromConfig } from './rebarLayout';
import { computeAutoEc, formatNum } from './units';

export function runSensitivityAnalysis(
  baseInput: DesignInput,
  variable: SensitivityVariable,
  steps = 11
): SensitivityPoint[] {
  const points: SensitivityPoint[] = [];
  const isSI = baseInput.unitSystem === 'SI';

  for (let i = 0; i < steps; i++) {
    const frac = steps > 1 ? i / (steps - 1) : 0.5; // 0.0 to 1.0
    const scale = 0.5 + frac * 1.2; // 0.5x to 1.7x

    let modified: DesignInput = baseInput;
    let xValue = 0;
    let xLabel = '';

    switch (variable) {
      case 'lu': {
        const luVal = baseInput.structural.lu * scale;
        xValue = Number(luVal.toFixed(2));
        xLabel = `${formatNum(luVal, 2)} ${isSI ? 'm' : 'ft'}`;
        modified = {
          ...baseInput,
          structural: {
            ...baseInput.structural,
            lu: luVal,
            lc: Math.max(baseInput.structural.lc, luVal),
          },
        };
        break;
      }
      case 'section_size': {
        const sizeScale = 0.7 + frac * 0.8; // 0.7x to 1.5x
        const bNew = Math.round(baseInput.section.b * sizeScale);
        const hNew = Math.round(baseInput.section.h * sizeScale);
        const dNew = Math.round(baseInput.section.diameter * sizeScale);
        xValue = baseInput.section.shape === 'circular' ? dNew : hNew;
        xLabel = baseInput.section.shape === 'circular' ? `D=${dNew}` : `${bNew}×${hNew}`;
        const nextBase: DesignInput = {
          ...baseInput,
          section: {
            ...baseInput.section,
            b: bNew,
            h: hNew,
            diameter: dNew,
          },
          materials: { ...baseInput.materials, useCustomLayers: false },
        };
        modified = {
          ...nextBase,
          bars: generateBarsFromConfig(nextBase),
        };
        break;
      }
      case 'fc': {
        const fcVal = isSI
          ? Math.round(20 + frac * 40) // 20 to 60 MPa
          : Math.round(3000 + frac * 6000); // 3000 to 9000 psi
        xValue = fcVal;
        xLabel = `${fcVal}`;
        modified = {
          ...baseInput,
          materials: {
            ...baseInput.materials,
            fc: fcVal,
            ec: baseInput.materials.ecAuto
              ? computeAutoEc(
                  fcVal,
                  baseInput.materials.concreteDensity,
                  baseInput.materials.ecFormula,
                  baseInput.unitSystem
                )
              : baseInput.materials.ec,
          },
        };
        break;
      }
      case 'pu': {
        xValue = Math.round(scale * 100);
        xLabel = `${xValue}%`;
        modified = {
          ...baseInput,
          directLoads: baseInput.directLoads.map((dl) => ({
            ...dl,
            pu: dl.pu * scale,
          })),
          loadCases: baseInput.loadCases.map((lc) => ({
            ...lc,
            axial: lc.axial * scale,
          })),
        };
        break;
      }
      case 'wind': {
        const wScale = frac * 2.0; // 0x to 2.0x
        xValue = Math.round(wScale * 100);
        xLabel = `${xValue}%`;
        modified = {
          ...baseInput,
          structural: {
            ...baseInput.structural,
            vus: baseInput.structural.vus * wScale,
            deltaO: baseInput.structural.deltaO * wScale,
          },
          loadCases: baseInput.loadCases.map((lc) =>
            lc.isLateral
              ? {
                  ...lc,
                  axial: lc.axial * wScale,
                  mTop: lc.mTop * wScale,
                  mBot: lc.mBot * wScale,
                  shear: lc.shear * wScale,
                }
              : lc
          ),
        };
        break;
      }
      case 'm1_over_m2': {
        // Sweep M1/M2 from -1.0 (single curvature) to +1.0 (double curvature)
        const ratio = -1.0 + frac * 2.0;
        xValue = Number(ratio.toFixed(2));
        xLabel = formatNum(ratio, 2);
        modified = {
          ...baseInput,
          structural: {
            ...baseInput.structural,
            curvatureMode: ratio < 0 ? 'single' : 'double',
          },
          loadCases: baseInput.loadCases.map((lc) => {
            if (lc.isLateral) return lc;
            const mMax = Math.max(Math.abs(lc.mTop), Math.abs(lc.mBot));
            // Member-end sign: opposite signs = single curvature, same signs = double curvature
            return {
              ...lc,
              mTop: mMax,
              mBot: ratio < 0 ? -Math.abs(ratio) * mMax : Math.abs(ratio) * mMax,
            };
          }),
        };
        break;
      }
      case 'k': {
        // Sweep manual psi equally to vary k
        const psiSweep = 0.05 + frac * 4.5;
        modified = {
          ...baseInput,
          structural: {
            ...baseInput.structural,
            topCondition: 'manual',
            bottomCondition: 'manual',
            manualPsiA: psiSweep,
            manualPsiB: psiSweep,
          },
        };
        const tempRes = runDesignAnalysis(modified);
        xValue = Number(tempRes.slenderness.k.toFixed(3));
        xLabel = `k=${formatNum(xValue, 2)}`;
        break;
      }
    }

    const res = runDesignAnalysis(modified);
    const govId = res.magnification.governingComboId;
    const gov =
      res.magnification.comboDetails.find((c) => c.comboId === govId) ??
      res.magnification.comboDetails[0];

    points.push({
      xValue,
      xLabel,
      deltaNs: gov?.deltaNs ?? null,
      deltaS: gov?.deltaS ?? null,
      mc: gov ? Number(gov.mc.toFixed(2)) : 0,
      utilization: Number((res.pmDiagram.maxUtilization * 100).toFixed(1)),
      isUnstable: res.magnification.hasInstabilityWarning,
    });
  }

  return points;
}
