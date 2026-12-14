import React from 'react';
import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { AppSettings, DesignInput, DesignResult } from '../types/engineering';
import { formatNum, getUnitLabels } from '../engine/units';
import { CalculationStepList } from '../components/CalculationStepList';

interface Props {
  input: DesignInput;
  result: DesignResult;
  settings: AppSettings;
}

export const CrackControlView: React.FC<Props> = ({
  input,
  result,
  settings,
}) => {
  const u = getUnitLabels(input.unitSystem);
  const dec = settings.decimals;
  const { crackControl: cc } = result;

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-2">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Crack Control & Serviceability Check · การตรวจสอบรอยร้าวตาม ACI 318-19 §24.3.2
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          ตรวจสอบหน่วยแรงดึงที่ผิวคอนกรีตภายใต้ Service Load เทียบกับกำลังดึงแตกร้าว (Modulus of Rupture fr) และตรวจสอบระยะห่างเหล็กเสริมด้านรับแรงดึง s ≤ s_max
        </p>
      </div>

      {/* Status Banner */}
      <div
        className={`rounded-lg border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
          !cc.hasFlexuralTension
            ? 'bg-sky-50 border-sky-200 text-sky-900 dark:bg-sky-950/30 dark:border-sky-800 dark:text-sky-200'
            : cc.passes
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
            : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
        }`}
      >
        {!cc.hasFlexuralTension ? (
          <Info className="w-4 h-4 shrink-0" />
        ) : cc.passes ? (
          <CheckCircle2 className="w-4 h-4 shrink-0" />
        ) : (
          <XCircle className="w-4 h-4 shrink-0" />
        )}
        <span>{cc.statusText}</span>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Service Load (Ps, Ms)
          </div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(cc.serviceAxial, dec)} {u.force} · {formatNum(cc.serviceMoment, dec)} {u.moment}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {input.loadInputMode === 'load_cases' ? 'D + L Service' : 'Factored / 1.4 Estimate'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Tension Stress σt vs fr
          </div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(cc.extremeTensionStress, 2)} / {formatNum(cc.frModulusOfRupture, 2)} {u.modulus}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {cc.hasFlexuralTension ? 'Cracked (σt > fr)' : 'Uncracked (σt ≤ fr)'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Service Steel Stress fs
          </div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(cc.fsService, 1)} {u.modulus}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            fs = (2/3) fy (§24.3.2.1)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Bar Spacing s vs s_max
          </div>
          <div className="mt-1 text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatNum(cc.actualMaxBarSpacing, 1)} / {formatNum(cc.maxBarSpacingAllowed, 1)} {u.sectionDim}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            ACI 318-19 Table 24.3.2
          </div>
        </div>
      </div>

      <CalculationStepList
        steps={cc.steps}
        title="Crack Control Calculation Details (ACI 318-19 §24.3.2)"
      />
    </div>
  );
};
