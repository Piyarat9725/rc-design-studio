import React from 'react';
import {
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Ban, CheckCircle2, XCircle } from 'lucide-react';
import { AppSettings, DesignInput, DesignResult } from '../types/engineering';
import { formatNum, getUnitLabels } from '../engine/units';
import { CalculationStepList } from '../components/CalculationStepList';

interface Props {
  input: DesignInput;
  result: DesignResult;
  settings: AppSettings;
  onEnableBiaxial: () => void;
}

export const BiaxialBendingView: React.FC<Props> = ({
  input,
  result,
  settings,
  onEnableBiaxial,
}) => {
  const u = getUnitLabels(input.unitSystem);
  const dec = settings.decimals;
  const { biaxial } = result;
  const dark = settings.themeMode === 'dark';

  const axisColor = dark ? '#94a3b8' : '#475569';
  const gridColor = dark ? '#1e293b' : '#e2e8f0';
  const contourColor = dark ? '#38bdf8' : '#0F294A';

  if (!biaxial.implemented) {
    return (
      <div className="max-w-4xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-lg p-6 text-center space-y-2">
        <Ban className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          3D Biaxial Bending — Not Implemented for Custom Section
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          หน้าตัดรูปทรงอิสระยังไม่เปิดใช้งานในเวอร์ชันนี้ กรุณาเลือก Rectangular, Square หรือ Circular
        </p>
      </div>
    );
  }

  const contourData = biaxial.contourAtPu.map((pt) => ({
    mz: pt.phiMnz,
    my: pt.phiMny,
    deg: pt.angleDeg,
  }));

  const demandPass = biaxial.rows
    .filter((r) => r.status === 'PASS')
    .map((r) => ({ mz: r.muz, my: r.muy, label: r.label, dc: r.biaxialContourRatio ?? r.dcRatio }));

  const demandFail = biaxial.rows
    .filter((r) => r.status !== 'PASS')
    .map((r) => ({ mz: r.muz, my: r.muy, label: r.label, dc: r.biaxialContourRatio ?? r.dcRatio }));

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            3D Biaxial Bending Interaction · การวิเคราะห์แรงดัดสองแกนพร้อมกัน (Muy & Muz)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            คำนวณ Contour บนระนาบ (φMnz, φMny) ที่ Pu = {formatNum(biaxial.puReference, 1)} {u.force} ด้วย 3D Strain Compatibility 36 มุมแกนสะเทิน พร้อมค่าเปรียบเทียบ Bresler Exponent α = {formatNum(biaxial.alphaBresler, 2)}
          </p>
        </div>

        {input.bendingType !== 'biaxial' && (
          <button
            type="button"
            onClick={onEnableBiaxial}
            className="px-3.5 py-2 rounded-md bg-[#0F294A] hover:bg-[#163A66] dark:bg-sky-700 text-white text-xs font-medium cursor-pointer"
          >
            Set Primary Check to Biaxial 3D
          </button>
        )}
      </div>

      {/* Biaxial Contour Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Biaxial Failure Contour (φMny vs φMnz at Pu = {formatNum(biaxial.puReference, 1)} {u.force})
          </h3>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            3D Governing D/C ={' '}
            <span
              className={`font-bold ${
                biaxial.passes
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatNum(biaxial.governingRatio, 3)}
            </span>
          </div>
        </div>

        <div style={{ width: '100%', height: 390 }}>
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 16, right: 24, bottom: 26, left: 16 }}>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="mz"
                name="Mz"
                tick={{ fill: axisColor, fontSize: 11 }}
                label={{
                  value: `Moment Mz (${u.moment})`,
                  position: 'insideBottom',
                  offset: -12,
                  fill: axisColor,
                  fontSize: 11,
                }}
              />
              <YAxis
                type="number"
                dataKey="my"
                name="My"
                tick={{ fill: axisColor, fontSize: 11 }}
                label={{
                  value: `Moment My (${u.moment})`,
                  angle: -90,
                  position: 'insideLeft',
                  fill: axisColor,
                  fontSize: 11,
                }}
              />
              <ReferenceLine x={0} stroke={axisColor} strokeWidth={1} />
              <ReferenceLine y={0} stroke={axisColor} strokeWidth={1} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const d = payload[0].payload as {
                    mz: number;
                    my: number;
                    deg?: number;
                    label?: string;
                    dc?: number;
                  };
                  return (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-3 py-2 text-xs font-mono tabular-nums shadow-sm">
                      {d.label && <div className="font-sans font-semibold mb-1">{d.label}</div>}
                      <div>Mz = {formatNum(d.mz, 2)} {u.moment}</div>
                      <div>My = {formatNum(d.my, 2)} {u.moment}</div>
                      {d.deg !== undefined && <div>θ_NA = {d.deg}°</div>}
                      {d.dc !== undefined && <div className="font-semibold mt-1">3D D/C = {formatNum(d.dc, 3)}</div>}
                    </div>
                  );
                }}
              />
              <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: 11 }} />
              <Scatter
                name="3D Biaxial Capacity Contour (φMnz, φMny)"
                data={contourData}
                fill={contourColor}
                line={{ stroke: contourColor, strokeWidth: 2.5 }}
                shape={() => <g />}
                isAnimationActive={false}
              />
              {demandPass.length > 0 && (
                <Scatter name="Load Point (PASS)" data={demandPass} fill="#16a34a" isAnimationActive={false} />
              )}
              {demandFail.length > 0 && (
                <Scatter name="Load Point (FAIL)" data={demandFail} fill="#dc2626" isAnimationActive={false} />
              )}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Biaxial Load Check Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
          3D Strain Compatibility & Bresler Contour Results
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Load ID</th>
                <th className="py-2.5 px-2 text-right">Pu ({u.force})</th>
                <th className="py-2.5 px-2 text-right">Muy ({u.moment})</th>
                <th className="py-2.5 px-2 text-right">Muz ({u.moment})</th>
                <th className="py-2.5 px-2 text-right">φMny</th>
                <th className="py-2.5 px-2 text-right">φMnz</th>
                <th className="py-2.5 px-2 text-right">Bresler α</th>
                <th className="py-2.5 px-2 text-right">3D D/C Ratio</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {biaxial.rows.map((r) => (
                <tr key={r.loadId}>
                  <td className="py-2 px-4 font-sans font-medium">{r.label}</td>
                  <td className="py-2 px-2 text-right">{formatNum(r.pu, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(r.muy, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(r.muz, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(r.phiMnyAtPu, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(r.phiMnzAtPu, dec)}</td>
                  <td className="py-2 px-2 text-right">
                    {r.breslerExponent !== undefined ? formatNum(r.breslerExponent, 2) : '—'}
                  </td>
                  <td className="py-2 px-2 text-right font-semibold">
                    {formatNum(r.biaxialContourRatio ?? r.dcRatio, 3)}
                  </td>
                  <td className="py-2 px-4 text-right">
                    {(r.biaxialContourRatio ?? r.dcRatio) <= 1.0 && !r.isUnstable ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold">
                        <XCircle className="w-3.5 h-3.5" />
                        FAIL
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <CalculationStepList steps={biaxial.steps} title="Biaxial Calculation Method" />
    </div>
  );
};
