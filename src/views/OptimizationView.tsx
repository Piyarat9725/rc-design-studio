import React, { useMemo, useState } from 'react';
import { Play, Check } from 'lucide-react';
import {
  DesignInput,
  OptimizationCandidate,
  OptimizationConfig,
} from '../types/engineering';
import {
  SI_BAR_OPTIONS,
  US_BAR_OPTIONS,
  formatNum,
  getUnitLabels,
} from '../engine/units';
import { runSectionOptimization } from '../engine/optimizer';
import { NumberField } from '../components/EngineeringField';

interface Props {
  input: DesignInput;
  onApplyCandidate: (candidate: OptimizationCandidate) => void;
}

export const OptimizationView: React.FC<Props> = ({ input, onApplyCandidate }) => {
  const isSI = input.unitSystem === 'SI';
  const u = getUnitLabels(input.unitSystem);
  const barOptions = isSI ? SI_BAR_OPTIONS : US_BAR_OPTIONS;

  const [config, setConfig] = useState<OptimizationConfig>(() => ({
    minWidth: isSI ? 300 : 12,
    maxWidth: isSI ? 550 : 22,
    minDepth: isSI ? 300 : 12,
    maxDepth: isSI ? 550 : 22,
    stepSize: isSI ? 50 : 2,
    allowedBarDiameters: isSI ? [20, 25] : [0.875, 1.0, 1.128],
    minBars: 4,
    maxBars: 12,
    concretePricePerVol: 0,
    steelPricePerWeight: 0,
    formworkPricePerArea: 0,
    targetMaxUtilization: 0.95,
  }));

  const [runTrigger, setRunTrigger] = useState<number>(1);
  const [appliedId, setAppliedId] = useState<string | null>(null);

  const candidates = useMemo(() => {
    void runTrigger;
    return runSectionOptimization(input, config);
  }, [input, config, runTrigger]);

  const hasCostData =
    config.concretePricePerVol > 0 ||
    config.steelPricePerWeight > 0 ||
    config.formworkPricePerArea > 0;

  const toggleBarDiam = (d: number) => {
    setConfig((prev) => {
      const exists = prev.allowedBarDiameters.some((x) => Math.abs(x - d) < 0.01);
      const next = exists
        ? prev.allowedBarDiameters.filter((x) => Math.abs(x - d) >= 0.01)
        : [...prev.allowedBarDiameters, d];
      return {
        ...prev,
        allowedBarDiameters: next.length > 0 ? next : [d],
      };
    });
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Section Optimization · ค้นหาหน้าตัดเสาและเหล็กเสริมที่เหมาะสม
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              คำนวณใหม่ทุกหน้าตัด (ψA, ψB, k, EI, Pc, δns/δs, P–M Utilization) ตามมาตรฐาน ACI 318-19
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRunTrigger((t) => t + 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0F294A] hover:bg-[#163A66] dark:bg-sky-700 text-white text-xs font-medium cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>ประมวลผล Optimization</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <NumberField
            label="Min Width b"
            value={config.minWidth}
            unit={u.sectionDim}
            onChange={(val) => setConfig((p) => ({ ...p, minWidth: val }))}
          />
          <NumberField
            label="Max Width b"
            value={config.maxWidth}
            unit={u.sectionDim}
            onChange={(val) => setConfig((p) => ({ ...p, maxWidth: val }))}
          />
          <NumberField
            label="Min Depth h"
            value={config.minDepth}
            unit={u.sectionDim}
            onChange={(val) => setConfig((p) => ({ ...p, minDepth: val }))}
          />
          <NumberField
            label="Max Depth h"
            value={config.maxDepth}
            unit={u.sectionDim}
            onChange={(val) => setConfig((p) => ({ ...p, maxDepth: val }))}
          />
          <NumberField
            label="Step Size"
            value={config.stepSize}
            unit={u.sectionDim}
            min={isSI ? 25 : 1}
            onChange={(val) => setConfig((p) => ({ ...p, stepSize: val }))}
          />
          <NumberField
            label="Target Max Util"
            value={config.targetMaxUtilization}
            step={0.05}
            min={0.5}
            max={1.0}
            onChange={(val) => setConfig((p) => ({ ...p, targetMaxUtilization: val }))}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-medium text-slate-700 dark:text-slate-200 mb-2">
              Allowed Rebar Sizes · ขนาดเหล็กเสริมที่อนุญาต
            </div>
            <div className="flex flex-wrap gap-2">
              {barOptions.map((b) => {
                const selected = config.allowedBarDiameters.some(
                  (x) => Math.abs(x - b.diameter) < 0.01
                );
                return (
                  <button
                    key={b.label}
                    type="button"
                    onClick={() => toggleBarDiam(b.diameter)}
                    className={`px-2.5 py-1 rounded text-xs font-mono border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0F294A] text-white border-[#0F294A] dark:bg-sky-700 dark:border-sky-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Min Bars"
              value={config.minBars}
              min={4}
              step={2}
              onChange={(val) =>
                setConfig((p) => ({ ...p, minBars: Math.max(4, Math.round(val)) }))
              }
            />
            <NumberField
              label="Max Bars"
              value={config.maxBars}
              min={4}
              step={2}
              onChange={(val) =>
                setConfig((p) => ({ ...p, maxBars: Math.max(4, Math.round(val)) }))
              }
            />
          </div>
        </div>

        {/* Unit Prices (Optional) */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-xs font-medium text-slate-700 dark:text-slate-200">
            Unit Prices (Optional) · ราคาวัสดุต่อหน่วย (ใส่ 0 หากต้องการเรียงตามปริมาณวัสดุ)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <NumberField
              label={`Concrete Price (/${u.volume})`}
              value={config.concretePricePerVol}
              min={0}
              onChange={(val) => setConfig((p) => ({ ...p, concretePricePerVol: val }))}
            />
            <NumberField
              label={`Steel Price (/${u.weight})`}
              value={config.steelPricePerWeight}
              min={0}
              onChange={(val) => setConfig((p) => ({ ...p, steelPricePerWeight: val }))}
            />
            <NumberField
              label={`Formwork Price (/${u.formworkArea})`}
              value={config.formworkPricePerArea}
              min={0}
              onChange={(val) => setConfig((p) => ({ ...p, formworkPricePerArea: val }))}
            />
          </div>
          {!hasCostData && (
            <div className="text-xs text-amber-700 dark:text-amber-400">
              หมายเหตุ: ยังไม่ได้กรอกราคาวัสดุ ระบบกำลังเรียงลำดับตามปริมาณคอนกรีตและเหล็กเสริมแทน (ไม่ใช่การเปรียบเทียบต้นทุนจริง)
            </div>
          )}
        </div>
      </div>

      {/* Results Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Optimization Candidates · ตารางเปรียบเทียบหน้าตัด ({candidates.length} รูปแบบ)
          </h3>
        </div>
        <div className="overflow-x-auto max-h-[520px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Section (b×h)</th>
                <th className="py-2.5 px-2">Rebar</th>
                <th className="py-2.5 px-2 text-right">ρg (%)</th>
                <th className="py-2.5 px-2 text-right">k</th>
                <th className="py-2.5 px-2 text-right">Pc ({u.force})</th>
                <th className="py-2.5 px-2 text-right">Conc ({u.volume})</th>
                <th className="py-2.5 px-2 text-right">Steel ({u.weight})</th>
                <th className="py-2.5 px-2 text-right">
                  {hasCostData ? 'Est. Cost' : 'Rank Basis'}
                </th>
                <th className="py-2.5 px-2 text-right">Util (%)</th>
                <th className="py-2.5 px-2 text-center">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {candidates.slice(0, 60).map((cand) => (
                <tr key={cand.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2 px-4 font-mono font-medium text-slate-900 dark:text-slate-100">
                    {cand.b} × {cand.h} {u.sectionDim}
                  </td>
                  <td className="py-2 px-2 font-mono">
                    {cand.numBars}-{cand.barLabel}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {formatNum(cand.rhoG * 100, 2)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {formatNum(cand.k, 3)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {formatNum(cand.pc, 0)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {formatNum(cand.concreteVolume, 3)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {formatNum(cand.steelWeight, 1)}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {cand.totalCost !== null ? formatNum(cand.totalCost, 0) : 'Material Vol.'}
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">
                    {formatNum(cand.utilization * 100, 1)}%
                  </td>
                  <td className="py-2 px-2 text-center font-mono">
                    {cand.passes ? (
                      <span className="text-emerald-700 dark:text-emerald-400">PASS</span>
                    ) : (
                      <span className="text-rose-700 dark:text-rose-400">FAIL</span>
                    )}
                  </td>
                  <td className="py-2 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyCandidate(cand);
                        setAppliedId(cand.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-[#0F294A] hover:text-white dark:hover:bg-sky-700 text-xs font-medium cursor-pointer transition-colors"
                    >
                      {appliedId === cand.id ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>ใช้งานแล้ว</span>
                        </>
                      ) : (
                        <span>เลือกใช้</span>
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
