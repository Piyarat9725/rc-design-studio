import React from 'react';
import {
  BendingAxis,
  DesignInput,
  RebarItem,
  StrainCompatibilitySnapshot,
} from '../types/engineering';
import { getEffectiveDimensions } from '../engine/rebarLayout';
import { formatNum, getUnitLabels } from '../engine/units';

interface Props {
  input: DesignInput;
  bars: RebarItem[];
  axis: BendingAxis;
  cValue: number;
  onChangeC: (c: number) => void;
  snapshot: StrainCompatibilitySnapshot;
  cBalanced: number;
}

export const InteractiveSectionDiagram: React.FC<Props> = ({
  input,
  bars,
  axis,
  cValue,
  onChangeC,
  snapshot,
  cBalanced,
}) => {
  const u = getUnitLabels(input.unitSystem);
  const isSI = input.unitSystem === 'SI';
  const { b, h, diameter } = getEffectiveDimensions(input);
  const hSec = input.section.shape === 'circular' ? diameter : axis === 'z' ? h : b;
  const bSec = input.section.shape === 'circular' ? diameter : axis === 'z' ? b : h;
  const isCircular = input.section.shape === 'circular';

  // Geometry in SVG (4 panels horizontally in viewBox 820 x 260)
  const topY = 36;
  const secH = 180;
  const scaleY = secH / Math.max(1, hSec);
  const secW = Math.min(120, Math.max(70, bSec * scaleY));
  const cPx = Math.min(secH + 35, Math.max(4, cValue * scaleY));
  const aPx = Math.min(secH, Math.max(2, snapshot.a * scaleY));
  const naY = topY + cPx;

  const p1X = 35; // Panel 1: Section
  const p2X = 240; // Panel 2: Strain
  const p3X = 445; // Panel 3: Stress
  const p4X = 640; // Panel 4: Internal Forces

  const epsMaxScale = Math.max(0.006, Math.abs(snapshot.epsilonT), 0.003);
  const strainZeroX = p2X + 55;
  const strainScale = 48 / epsMaxScale;

  return (
    <div className="space-y-4">
      {/* Neutral Axis Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-3 rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 flex-1 min-w-[240px]">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
            Neutral Axis Depth c:
          </span>
          <input
            type="range"
            min={hSec * 0.08}
            max={hSec * 1.4}
            step={hSec / 200}
            value={cValue}
            onChange={(e) => onChangeC(parseFloat(e.target.value))}
            className="flex-1 accent-[#0F294A] dark:accent-sky-400 cursor-pointer"
          />
          <span className="text-xs font-mono font-semibold tabular-nums w-24 text-right">
            {formatNum(cValue, 2)} {u.sectionDim}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onChangeC(hSec * 1.1)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            c = 1.1h
          </button>
          <button
            type="button"
            onClick={() => onChangeC(cBalanced)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            Balanced cb ({formatNum(cBalanced, 1)})
          </button>
          <button
            type="button"
            onClick={() => onChangeC(hSec * 0.3)}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
          >
            Tension Zone
          </button>
        </div>
      </div>

      {/* 4-Panel Synchronized SVG */}
      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 p-3">
        <svg viewBox="0 0 820 255" className="w-full min-w-[680px] h-auto select-none">
          {/* Panel Titles */}
          <text x={p1X + secW / 2} y={18} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-semibold">
            1. Cross-Section
          </text>
          <text x={p2X + 55} y={18} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-semibold">
            2. Strain Distribution
          </text>
          <text x={p3X + 55} y={18} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-semibold">
            3. Stress (0.85 f′c)
          </text>
          <text x={p4X + 55} y={18} textAnchor="middle" className="fill-slate-800 dark:fill-slate-200 text-[11px] font-semibold">
            4. Internal Forces
          </text>

          {/* Horizontal Neutral Axis line across all 4 panels */}
          <line
            x1={p1X - 10}
            y1={Math.min(238, naY)}
            x2={790}
            y2={Math.min(238, naY)}
            className="stroke-amber-500/70"
            strokeWidth="1"
            strokeDasharray="4 3"
          />

          {/* PANEL 1: Concrete Cross-section */}
          {isCircular ? (
            <circle
              cx={p1X + secW / 2}
              cy={topY + secH / 2}
              r={secH / 2}
              className="fill-slate-100 stroke-slate-700 dark:fill-slate-800 dark:stroke-slate-300"
              strokeWidth="1.5"
            />
          ) : (
            <rect
              x={p1X}
              y={topY}
              width={secW}
              height={secH}
              className="fill-slate-100 stroke-slate-700 dark:fill-slate-800 dark:stroke-slate-300"
              strokeWidth="1.5"
            />
          )}
          {/* Shaded compression block a */}
          {!isCircular && (
            <rect
              x={p1X}
              y={topY}
              width={secW}
              height={aPx}
              className="fill-sky-600/25 dark:fill-sky-400/25"
            />
          )}
          {/* Bars in Panel 1 */}
          {bars.map((bar) => {
            const coord = axis === 'z' ? bar.y : bar.z;
            const perp = axis === 'z' ? bar.z : bar.y;
            const by = topY + (hSec / 2 - coord) * scaleY;
            const bx = p1X + secW / 2 + perp * (secW / Math.max(1, bSec));
            return (
              <circle
                key={bar.id}
                cx={bx}
                cy={by}
                r={3}
                className="fill-slate-900 dark:fill-sky-300"
              />
            );
          })}
          <text x={p1X + secW / 2} y={topY + secH + 18} textAnchor="middle" className="fill-slate-600 dark:fill-slate-400 text-[10px] font-mono">
            c = {formatNum(cValue, 2)}, a = {formatNum(snapshot.a, 2)} {u.sectionDim}
          </text>

          {/* PANEL 2: Strain Distribution */}
          <line
            x1={strainZeroX}
            y1={topY}
            x2={strainZeroX}
            y2={topY + secH}
            className="stroke-slate-400"
            strokeWidth="1"
          />
          <line
            x1={strainZeroX + 0.003 * strainScale}
            y1={topY}
            x2={strainZeroX - snapshot.epsilonT * strainScale}
            y2={topY + secH}
            className="stroke-sky-700 dark:stroke-sky-400"
            strokeWidth="2"
          />
          <polygon
            points={`${strainZeroX},${topY} ${strainZeroX + 0.003 * strainScale},${topY} ${strainZeroX},${Math.min(topY + secH, naY)}`}
            className="fill-sky-600/15"
          />
          <text x={strainZeroX + 0.003 * strainScale + 4} y={topY + 10} className="fill-sky-800 dark:fill-sky-300 text-[9.5px] font-mono">
            εcu=0.003
          </text>
          <text
            x={strainZeroX - Math.min(48, Math.max(-48, snapshot.epsilonT * strainScale))}
            y={topY + secH + 14}
            textAnchor="middle"
            className="fill-rose-700 dark:fill-rose-400 text-[9.5px] font-mono"
          >
            εt = {formatNum(snapshot.epsilonT, 5)}
          </text>

          {/* PANEL 3: Stress Distribution (Whitney block) */}
          <line
            x1={p3X + 35}
            y1={topY}
            x2={p3X + 35}
            y2={topY + secH}
            className="stroke-slate-400"
            strokeWidth="1"
          />
          <rect
            x={p3X + 35}
            y={topY}
            width={44}
            height={aPx}
            className="fill-sky-700/25 stroke-sky-700 dark:fill-sky-400/25 dark:stroke-sky-400"
            strokeWidth="1.2"
          />
          <text x={p3X + 83} y={topY + Math.max(12, aPx / 2)} className="fill-sky-800 dark:fill-sky-300 text-[9.5px] font-mono">
            0.85f′c
          </text>
          {snapshot.barDetails.map((bd) => {
            const by = topY + bd.d * scaleY;
            const len = Math.max(-35, Math.min(35, (bd.stress / (isSI ? input.materials.fy : input.materials.fy / 1000)) * 32));
            return (
              <line
                key={bd.barNo}
                x1={p3X + 35}
                y1={by}
                x2={p3X + 35 + len}
                y2={by}
                className={bd.stress >= 0 ? 'stroke-emerald-600' : 'stroke-rose-600'}
                strokeWidth="1.5"
              />
            );
          })}

          {/* PANEL 4: Internal Forces Cc & Fs */}
          <line
            x1={p4X + 55}
            y1={topY}
            x2={p4X + 55}
            y2={topY + secH}
            className="stroke-slate-400"
            strokeWidth="1"
          />
          {/* Cc arrow */}
          {(() => {
            const ccY = topY + (hSec / 2 - snapshot.concreteArm) * scaleY;
            return (
              <g className="text-sky-800 dark:text-sky-300">
                <line x1={p4X + 55} y1={ccY} x2={p4X + 100} y2={ccY} stroke="currentColor" strokeWidth="2.4" />
                <polygon points={`${p4X + 105},${ccY} ${p4X + 97},${ccY - 4} ${p4X + 97},${ccY + 4}`} fill="currentColor" />
                <text x={p4X + 108} y={ccY + 3} fill="currentColor" className="text-[9.5px] font-mono font-semibold">
                  Cc={formatNum(snapshot.concreteForceCc, 1)} {u.force}
                </text>
              </g>
            );
          })()}

          {/* Individual steel force vectors */}
          {snapshot.barDetails.map((bd) => {
            const by = topY + bd.d * scaleY;
            const isComp = bd.force >= 0;
            const dx = isComp ? 26 : -26;
            return (
              <g key={bd.barNo} className={isComp ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                <line x1={p4X + 55} y1={by} x2={p4X + 55 + dx} y2={by} stroke="currentColor" strokeWidth="1.4" />
              </g>
            );
          })}
          <text x={p4X + 55} y={topY + secH + 18} textAnchor="middle" className="fill-slate-700 dark:fill-slate-300 text-[10px] font-mono">
            φ={formatNum(snapshot.phi, 3)} · φPn={formatNum(snapshot.phiPn, 1)} · φMn={formatNum(snapshot.phiMn, 1)}
          </text>
        </svg>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs font-mono tabular-nums">
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400">Concrete Force Cc</div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(snapshot.concreteForceCc, 2)} {u.force}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400">Nominal (Mn, Pn)</div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(snapshot.mn, 1)}, {formatNum(snapshot.pn, 1)}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400">Design (φMn, φPn)</div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(snapshot.phiMn, 1)}, {formatNum(snapshot.phiPn, 1)}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400">φ Factor (Table 21.2.2)</div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
            {formatNum(snapshot.phi, 3)}
          </div>
        </div>
        <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
          <div className="text-slate-500 dark:text-slate-400">Zone</div>
          <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
            {snapshot.zone.replace('_', ' ')}
          </div>
        </div>
      </div>

      {/* Bar-by-Bar Table */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200">
          Bar-by-Bar Strain Compatibility & Force Equilibrium Table
        </div>
        <div className="overflow-x-auto max-h-[300px]">
          <table className="w-full text-xs text-left">
            <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2 px-3">Bar No.</th>
                <th className="py-2 px-2 text-right">As ({u.area})</th>
                <th className="py-2 px-2 text-right">Position (Y, Z)</th>
                <th className="py-2 px-2 text-right">Strain εs</th>
                <th className="py-2 px-2 text-right">Stress ({isSI ? 'MPa' : 'ksi'})</th>
                <th className="py-2 px-2 text-right">Force ({u.force})</th>
                <th className="py-2 px-2 text-right">Arm ({u.sectionDim})</th>
                <th className="py-2 px-3 text-right">Moment ({u.moment})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
              {snapshot.barDetails.map((bd) => (
                <tr key={bd.barNo} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-1.5 px-3 font-semibold">#{bd.barNo}</td>
                  <td className="py-1.5 px-2 text-right">{formatNum(bd.area, 2)}</td>
                  <td className="py-1.5 px-2 text-right">
                    ({formatNum(bd.y, 2)}, {formatNum(bd.z, 2)})
                  </td>
                  <td className="py-1.5 px-2 text-right">{formatNum(bd.strain, 5)}</td>
                  <td
                    className={`py-1.5 px-2 text-right ${
                      bd.stress >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {formatNum(bd.stress, 2)}
                  </td>
                  <td className="py-1.5 px-2 text-right">{formatNum(bd.force, 2)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNum(bd.momentArm, 2)}</td>
                  <td className="py-1.5 px-3 text-right font-semibold">{formatNum(bd.moment, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
