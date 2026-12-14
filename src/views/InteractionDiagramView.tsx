import React, { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import {
  AppSettings,
  BendingAxis,
  DesignInput,
  DesignResult,
  PMPoint,
} from '../types/engineering';
import { formatNum, getUnitLabels } from '../engine/units';
import { PMChart } from '../components/PMChart';
import { CalculationStepList } from '../components/CalculationStepList';

interface Props {
  input: DesignInput;
  result: DesignResult;
  settings: AppSettings;
}

export const InteractionDiagramView: React.FC<Props> = ({
  input,
  result,
  settings,
}) => {
  const u = getUnitLabels(input.unitSystem);
  const dec = settings.decimals;
  const { pmDiagram } = result;

  const [viewMode, setViewMode] = useState<'dual' | BendingAxis>('dual');
  const [showNeg, setShowNeg] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState<PMPoint | null>(
    pmDiagram.balancedPoint
  );

  const renderSummaryCards = (ax: BendingAxis) => {
    const data = ax === 'y' ? pmDiagram.axisY : pmDiagram.axisZ;
    return (
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs font-mono tabular-nums">
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
            Pure Axial P0 / φPn,max
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(data.p0, 1)} / {formatNum(data.phiPnMax, 1)} {u.force}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
            Balanced (φMnb, φPnb)
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(data.balancedPoint.phiMn, 1)}, {formatNum(data.balancedPoint.phiPn, 1)}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
            Pure Bending φMn0
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(data.pureBendingPoint.phiMn, 1)} {u.moment}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
            Pure Tension φPt
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(data.phiPt, 1)} {u.force}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
            Balanced Depth cb
          </div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(data.balancedPoint.c, 2)} {u.sectionDim}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            P–M Interaction Diagram · แผนภาพกำลังรับแรงอัดและโมเมนต์ดัด (Z-Axis & Y-Axis)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            คลิกจุดใดๆ บนเส้น Design (φMn, φPn) เพื่อดูค่า c, εt และ φ ตามมาตรฐาน ACI 318-19 Table 21.2.2
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex p-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('dual')}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                viewMode === 'dual'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Dual (Z & Y)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('z')}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                viewMode === 'z'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Z-Axis Only
            </button>
            <button
              type="button"
              onClick={() => setViewMode('y')}
              className={`px-2.5 py-1 rounded cursor-pointer ${
                viewMode === 'y'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Y-Axis Only
            </button>
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={showNeg}
              onChange={(e) => setShowNeg(e.target.checked)}
            />
            <span>Show Negative Branch (±M)</span>
          </label>
        </div>
      </div>

      {/* Charts */}
      <div
        className={`grid gap-4 ${
          viewMode === 'dual' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {(viewMode === 'dual' || viewMode === 'z') && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Z-Axis Interaction Diagram (Bending about Z / Depth h)
            </div>
            {renderSummaryCards('z')}
            <PMChart
              pm={pmDiagram}
              unitSystem={input.unitSystem}
              axis="z"
              showNegativeBranch={showNeg}
              height={380}
              darkMode={settings.themeMode === 'dark'}
              onSelectPoint={setSelectedPoint}
            />
          </div>
        )}

        {(viewMode === 'dual' || viewMode === 'y') && (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Y-Axis Interaction Diagram (Bending about Y / Width b)
            </div>
            {renderSummaryCards('y')}
            <PMChart
              pm={pmDiagram}
              unitSystem={input.unitSystem}
              axis="y"
              showNegativeBranch={showNeg}
              height={380}
              darkMode={settings.themeMode === 'dark'}
              onSelectPoint={setSelectedPoint}
            />
          </div>
        )}
      </div>

      {/* Selected Curve Point Inspector */}
      {selectedPoint && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
            Inspected Curve Point · รายละเอียดจุดที่เลือกบนเส้นโค้งกำลัง
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">c ({u.sectionDim})</span>
              <span className="font-semibold">
                {Number.isFinite(selectedPoint.c) ? formatNum(selectedPoint.c, 2) : '∞'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">εt</span>
              <span className="font-semibold">{formatNum(selectedPoint.epsilonT, 5)}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">φ Factor</span>
              <span className="font-semibold">{formatNum(selectedPoint.phi, 3)}</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Nominal (Mn, Pn)</span>
              <span className="font-semibold">
                {formatNum(selectedPoint.mn, 1)}, {formatNum(selectedPoint.pn, 1)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Design (φMn, φPn)</span>
              <span className="font-semibold">
                {formatNum(selectedPoint.phiMn, 1)}, {formatNum(selectedPoint.phiPn, 1)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Zone</span>
              <span className="font-semibold">{selectedPoint.zone.replace('_', ' ')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Demand / Capacity Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Demand vs Capacity Verification Table · ตารางตรวจสอบกำลังรับแรงทุกกรณีโหลด
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Load ID</th>
                <th className="py-2.5 px-2 text-right">Pu ({u.force})</th>
                <th className="py-2.5 px-2 text-right">Muy ({u.moment})</th>
                <th className="py-2.5 px-2 text-right">Muz ({u.moment})</th>
                <th className="py-2.5 px-2 text-right">φMny ({u.moment})</th>
                <th className="py-2.5 px-2 text-right">φMnz ({u.moment})</th>
                <th className="py-2.5 px-2 text-right">D/C Ratio</th>
                <th className="py-2.5 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {pmDiagram.demandCapacityRows.map((row) => (
                <tr key={row.loadId}>
                  <td className="py-2 px-4 font-sans font-medium">{row.label}</td>
                  <td className="py-2 px-2 text-right">{formatNum(row.pu, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(row.muy, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(row.muz, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(row.phiMnyAtPu, dec)}</td>
                  <td className="py-2 px-2 text-right">{formatNum(row.phiMnzAtPu, dec)}</td>
                  <td className="py-2 px-2 text-right font-semibold">
                    {row.isUnstable ? 'UNSTABLE' : formatNum(row.dcRatio, 3)}
                  </td>
                  <td className="py-2 px-4 text-right">
                    {row.status === 'PASS' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        PASS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold">
                        <XCircle className="w-3.5 h-3.5" />
                        {row.status}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <CalculationStepList
        steps={pmDiagram.steps}
        title="P–M Interaction Calculation Steps (ACI 318-19 §22.2, §22.4 & Table 21.2.2)"
      />
    </div>
  );
};
