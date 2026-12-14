import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AppSettings,
  BendingAxis,
  DesignInput,
  DesignResult,
  SensitivityVariable,
} from '../types/engineering';
import { evaluateSnapshotAtNeutralAxis } from '../engine/pmInteraction';
import { getEffectiveDimensions } from '../engine/rebarLayout';
import { runSensitivityAnalysis } from '../engine/sensitivity';
import { InteractiveSectionDiagram } from '../components/InteractiveSectionDiagram';
import { CalculationStepList } from '../components/CalculationStepList';

interface Props {
  input: DesignInput;
  result: DesignResult;
  settings: AppSettings;
}

export const CalculationsView: React.FC<Props> = ({
  input,
  result,
  settings,
}) => {
  const { b, h, diameter } = getEffectiveDimensions(input);
  const [axis, setAxis] = useState<BendingAxis>(input.primaryAxis);
  const hSec = input.section.shape === 'circular' ? diameter : axis === 'z' ? h : b;
  const axisPM = axis === 'y' ? result.pmDiagram.axisY : result.pmDiagram.axisZ;
  const [cValue, setCValue] = useState<number>(() => axisPM.balancedPoint.c || hSec * 0.5);

  const [sensVar, setSensVar] = useState<SensitivityVariable>('pu');
  const dark = settings.themeMode === 'dark';

  const safeC = Math.max(hSec * 0.05, Math.min(hSec * 1.5, cValue));
  const snapshot = useMemo(
    () => evaluateSnapshotAtNeutralAxis(input, input.bars, axis, safeC, 1),
    [input, axis, safeC]
  );

  const sensData = useMemo(
    () => runSensitivityAnalysis(input, sensVar, 11),
    [input, sensVar]
  );

  const allSteps = [
    ...result.slenderness.steps,
    ...result.magnification.steps,
    ...result.pmDiagram.steps,
    ...result.biaxial.steps,
    ...result.crackControl.steps,
  ];

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Interactive Strain Compatibility 4-Panel Diagram */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Interactive Strain Compatibility & Force Equilibrium · ความสอดคล้องของความเครียดและสมดุลแรงภายใน
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              เลื่อนตำแหน่งแกนสะเทิน (Neutral Axis Depth c) เพื่อดูการกระจาย Strain, หน่วยแรง Whitney Stress Block และแรงในเหล็กแต่ละเส้นแบบเรียลไทม์
            </p>
          </div>
          <div className="flex p-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setAxis('z')}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                axis === 'z'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Z-Axis Bending
            </button>
            <button
              type="button"
              onClick={() => setAxis('y')}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                axis === 'y'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Y-Axis Bending
            </button>
          </div>
        </div>

        <InteractiveSectionDiagram
          input={input}
          bars={input.bars}
          axis={axis}
          cValue={safeC}
          onChangeC={setCValue}
          snapshot={snapshot}
          cBalanced={axisPM.balancedPoint.c}
        />
      </div>

      {/* All Step-by-Step Calculation Details */}
      <CalculationStepList
        steps={allSteps}
        title={`Complete ACI 318-19 Calculation Sheet (${allSteps.length} Steps)`}
      />

      {/* Sensitivity Analysis */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Sensitivity Sweep · วิเคราะห์ความไวของตัวแปรต่ออัตราส่วน D/C (%)
            </h3>
          </div>
          <select
            value={sensVar}
            onChange={(e) => setSensVar(e.target.value as SensitivityVariable)}
            className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
          >
            <option value="pu">Axial Load Scaling (Pu)</option>
            <option value="section_size">Section Size (b × h)</option>
            <option value="fc">Concrete Strength (f′c)</option>
            <option value="lu">Unsupported Length (lu)</option>
            <option value="wind">Lateral Wind Load (W)</option>
            <option value="m1_over_m2">Moment Ratio (M1/M2)</option>
            <option value="k">Effective Length Factor (k)</option>
          </select>
        </div>

        <div style={{ width: '100%', height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={sensData} margin={{ top: 10, right: 20, bottom: 16, left: 10 }}>
              <CartesianGrid stroke={dark ? '#1e293b' : '#e2e8f0'} strokeDasharray="3 3" />
              <XAxis
                dataKey="xLabel"
                tick={{ fill: dark ? '#94a3b8' : '#475569', fontSize: 11 }}
              />
              <YAxis
                tick={{ fill: dark ? '#94a3b8' : '#475569', fontSize: 11 }}
                label={{
                  value: 'Utilization (%)',
                  angle: -90,
                  position: 'insideLeft',
                  fill: dark ? '#94a3b8' : '#475569',
                  fontSize: 11,
                }}
              />
              <ReferenceLine y={100} stroke="#dc2626" strokeDasharray="4 3" />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line
                type="monotone"
                dataKey="utilization"
                name="D/C Utilization (%)"
                stroke={dark ? '#38bdf8' : '#0F294A'}
                strokeWidth={2}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
