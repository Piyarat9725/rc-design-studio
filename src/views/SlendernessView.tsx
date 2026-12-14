import React from 'react';
import {
  AppSettings,
  CurvatureMode,
  DesignInput,
  DesignResult,
  EIMethod,
  EndCondition,
  FrameTypeChoice,
} from '../types/engineering';
import { formatNum, getUnitLabels } from '../engine/units';
import { DynamicFrameSVG } from '../components/DynamicFrameSVG';
import { CalculationStepList } from '../components/CalculationStepList';

interface Props {
  input: DesignInput;
  result: DesignResult;
  settings: AppSettings;
  onUpdateInput: React.Dispatch<React.SetStateAction<DesignInput>>;
}

const inputCls =
  'w-full rounded border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/50 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100';

export const SlendernessView: React.FC<Props> = ({
  input,
  result,
  settings,
  onUpdateInput,
}) => {
  const u = getUnitLabels(input.unitSystem);
  const dec = settings.decimals;
  const { slenderness, magnification } = result;
  const gov =
    magnification.comboDetails.find(
      (c) => c.comboId === magnification.governingComboId
    ) ?? magnification.comboDetails[0];

  return (
    <div className="space-y-6 max-w-6xl">
      {input.analysisType === 'section_only' && (
        <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <span>
            โหมดปัจจุบันคือ <strong>Section Capacity Only</strong> (คำนวณค่า Slenderness ให้ดูเป็นข้อมูลอ้างอิง แต่ไม่ได้ขยายโมเมนต์ Pu/Mu ใน Direct Load)
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdateInput((p) => ({ ...p, analysisType: 'column_stability' }))
            }
            className="px-3 py-1.5 rounded bg-[#0F294A] text-white text-xs font-medium cursor-pointer"
          >
            Switch to Column Stability Analysis
          </button>
        </div>
      )}

      {slenderness.nonSwayViolationWarning && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 font-medium">
          {slenderness.nonSwayViolationWarning}
        </div>
      )}

      {slenderness.exceedsKluR100 && (
        <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 font-medium">
          คำเตือน ACI 318-19 §6.2.5.3: อัตราส่วน klu/r = {formatNum(slenderness.kluOverR, 2)} &gt; 100 ต้องใช้วิธี Inelastic Second-Order Analysis (§6.8) แทน Moment Magnification
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Effective Length Factor, k
          </div>
          <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(slenderness.k, 4)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            ψA={slenderness.psiA >= 1e5 ? '∞' : formatNum(slenderness.psiA, 2)} · ψB={slenderness.psiB >= 1e5 ? '∞' : formatNum(slenderness.psiB, 2)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Slenderness Ratio, klu/r
          </div>
          <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(slenderness.kluOverR, dec)}
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Limit = {formatNum(slenderness.slendernessLimit, 1)} ·{' '}
            {slenderness.isSlender ? 'Slender' : 'Short'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Stability Index, Q
          </div>
          <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {slenderness.stabilityIndexQ !== null
              ? formatNum(slenderness.stabilityIndexQ, 4)
              : 'N/A'}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {slenderness.classifiedByQ === 'non-sway'
              ? 'Q ≤ 0.05 (Non-sway)'
              : slenderness.classifiedByQ === 'sway'
              ? 'Q > 0.05 (Sway)'
              : 'รอค่า Δo / Vus'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Radius of Gyration, r
          </div>
          <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(slenderness.r, dec)}{' '}
            <span className="text-sm font-normal">{u.sectionDim}</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {slenderness.rFormulaUsed === 'exact' ? 'Exact √(Ig/Ag)' : 'Benchmark 0.30h'}
          </div>
        </div>
      </div>

      {/* Frame Diagram + Structural Parameters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
            Structural Frame & Stability Diagram
          </div>
          <DynamicFrameSVG
            input={input}
            slenderness={slenderness}
            governingPu={gov?.pu ?? 0}
            governingMTop={gov?.mTop ?? 0}
            governingMBot={gov?.mBot ?? 0}
            governingShear={gov?.shearTotal ?? 0}
          />
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Structural Model & Moment Magnification Settings
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <label className="block">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                Frame Classification
              </span>
              <select
                value={input.frameTypeChoice}
                onChange={(e) =>
                  onUpdateInput((p) => ({
                    ...p,
                    frameTypeChoice: e.target.value as FrameTypeChoice,
                  }))
                }
                className={inputCls}
              >
                <option value="auto">Auto by Q</option>
                <option value="non-sway">Non-sway</option>
                <option value="sway">Sway</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                EI Method (ACI 6.6.4.4.4)
              </span>
              <select
                value={input.eiMethod}
                onChange={(e) =>
                  onUpdateInput((p) => ({ ...p, eiMethod: e.target.value as EIMethod }))
                }
                className={inputCls}
              >
                <option value="auto">Auto</option>
                <option value="a_04EcIg">(a) 0.4 Ec Ig</option>
                <option value="b_02EcIg_EsIse">(b) 0.2 Ec Ig + Es Ise</option>
                <option value="c_EcI">(c) Ec I</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                Curvature Mode
              </span>
              <select
                value={input.structural.curvatureMode}
                onChange={(e) =>
                  onUpdateInput((p) => ({
                    ...p,
                    structural: {
                      ...p.structural,
                      curvatureMode: e.target.value as CurvatureMode,
                    },
                  }))
                }
                className={inputCls}
              >
                <option value="auto">Auto</option>
                <option value="single">Single (M1/M2 &lt; 0)</option>
                <option value="double">Double (M1/M2 &gt; 0)</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                Top End Condition
              </span>
              <select
                value={input.structural.topCondition}
                onChange={(e) =>
                  onUpdateInput((p) => ({
                    ...p,
                    structural: {
                      ...p.structural,
                      topCondition: e.target.value as EndCondition,
                    },
                  }))
                }
                className={inputCls}
              >
                <option value="frame">Frame (Calc ψA)</option>
                <option value="fixed">Fixed (ψ=0)</option>
                <option value="pinned">Pinned (ψ=10)</option>
                <option value="manual">Manual ψA</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                Bottom End Condition
              </span>
              <select
                value={input.structural.bottomCondition}
                onChange={(e) =>
                  onUpdateInput((p) => ({
                    ...p,
                    structural: {
                      ...p.structural,
                      bottomCondition: e.target.value as EndCondition,
                    },
                  }))
                }
                className={inputCls}
              >
                <option value="frame">Frame (Calc ψB)</option>
                <option value="fixed">Fixed (ψ=0)</option>
                <option value="pinned">Pinned (ψ=10)</option>
                <option value="manual">Manual ψB</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                Unsupported lu ({u.length})
              </span>
              <input
                type="number"
                step="0.1"
                value={input.structural.lu}
                onChange={(e) =>
                  onUpdateInput((p) => ({
                    ...p,
                    structural: {
                      ...p.structural,
                      lu: parseFloat(e.target.value) || 0,
                    },
                  }))
                }
                className={`${inputCls} text-right`}
              />
            </label>
            {input.structural.topCondition === 'manual' && (
              <label className="block">
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Manual ψA
                </span>
                <input
                  type="number"
                  step="0.1"
                  value={input.structural.manualPsiA}
                  onChange={(e) =>
                    onUpdateInput((p) => ({
                      ...p,
                      structural: {
                        ...p.structural,
                        manualPsiA: parseFloat(e.target.value) || 0,
                      },
                    }))
                  }
                  className={`${inputCls} text-right`}
                />
              </label>
            )}
            {input.structural.bottomCondition === 'manual' && (
              <label className="block">
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Manual ψB
                </span>
                <input
                  type="number"
                  step="0.1"
                  value={input.structural.manualPsiB}
                  onChange={(e) =>
                    onUpdateInput((p) => ({
                      ...p,
                      structural: {
                        ...p.structural,
                        manualPsiB: parseFloat(e.target.value) || 0,
                      },
                    }))
                  }
                  className={`${inputCls} text-right`}
                />
              </label>
            )}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
            Jackson–Moreland Root Finding: {slenderness.kMethod}
          </div>
        </div>
      </div>

      {/* Magnification Results Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Moment Magnification Results (ACI 318-19 §6.6.4)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2 px-3">Combination</th>
                <th className="py-2 px-2 text-right">Pu ({u.force})</th>
                <th className="py-2 px-2 text-right">M1/M2</th>
                <th className="py-2 px-2 text-right">Cm</th>
                <th className="py-2 px-2 text-right">EI ({u.stiffness})</th>
                <th className="py-2 px-2 text-right">Pc ({u.force})</th>
                <th className="py-2 px-2 text-right">δns</th>
                <th className="py-2 px-2 text-right">δs</th>
                <th className="py-2 px-3 text-right">Mc ({u.moment})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {magnification.comboDetails.map((d) => (
                <tr key={d.comboId}>
                  <td className="py-2 px-3 font-sans font-medium">{d.comboName}</td>
                  <td className="py-2 px-2 text-right">{formatNum(d.pu, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(d.m1OverM2, 3)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(d.cm, 3)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(d.eiUsed, 0)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(d.pc, 1)}</td>
                  <td className="py-2 px-2 text-right">
                    {d.deltaNs !== null ? formatNum(d.deltaNs, 3) : 'UNSTABLE'}
                  </td>
                  <td className="py-2 px-2 text-right">
                    {d.deltaS !== null ? formatNum(d.deltaS, 3) : 'UNSTABLE'}
                  </td>
                  <td className="py-2 px-3 text-right font-semibold">{formatNum(d.mc, dec)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <CalculationStepList
        steps={[...slenderness.steps, ...magnification.steps]}
        title="ขั้นตอนการคำนวณความชะลูดและขยายโมเมนต์ (Slenderness & Magnification Steps)"
      />
    </div>
  );
};
