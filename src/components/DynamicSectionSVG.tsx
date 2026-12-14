import React from 'react';
import {
  BendingAxis,
  DesignInput,
  RebarItem,
  RebarValidationIssue,
} from '../types/engineering';
import { getEffectiveDimensions } from '../engine/rebarLayout';
import { formatNum, getUnitLabels } from '../engine/units';

interface Props {
  input: DesignInput;
  bars: RebarItem[];
  rebarIssues?: RebarValidationIssue[];
  neutralAxisC?: number;
  stressBlockA?: number;
  axis?: BendingAxis;
  showBarNumbers?: boolean;
  compact?: boolean;
}

export const DynamicSectionSVG: React.FC<Props> = ({
  input,
  bars,
  rebarIssues = [],
  neutralAxisC,
  stressBlockA,
  axis = 'z',
  showBarNumbers = true,
  compact = false,
}) => {
  const u = getUnitLabels(input.unitSystem);
  const { b, h, diameter } = getEffectiveDimensions(input);
  const { cover, tieDiameter, tieType } = input.materials;
  const isCircular = input.section.shape === 'circular';
  const isCustom = input.section.shape === 'custom';

  const svgW = compact ? 280 : 360;
  const svgH = compact ? 250 : 320;
  const pad = compact ? 44 : 56;
  const drawW = svgW - pad * 2;
  const drawH = svgH - pad * 2;

  const safeB = Math.max(1, isCircular ? diameter : b);
  const safeH = Math.max(1, isCircular ? diameter : h);
  const scale = Math.min(drawW / safeB, drawH / safeH);

  const rectW = safeB * scale;
  const rectH = safeH * scale;
  const cx0 = svgW / 2;
  const cy0 = svgH / 2;
  const x0 = cx0 - rectW / 2;
  const y0 = cy0 - rectH / 2;

  const coverPx = Math.max(3, cover * scale);
  const tiePx = Math.max(1.5, tieDiameter * scale);

  const flaggedBars = new Set(
    rebarIssues.filter((i) => i.barNo !== undefined).map((i) => i.barNo!)
  );

  // Neutral axis & stress block shading (for Z-axis bending, horizontal line from top)
  const showNA =
    neutralAxisC !== undefined &&
    Number.isFinite(neutralAxisC) &&
    neutralAxisC > 0 &&
    neutralAxisC <= safeH * 1.1;

  if (isCustom) {
    return (
      <div className="flex flex-col items-center justify-center h-[240px] border border-dashed border-amber-400 dark:border-amber-700 rounded-md bg-amber-50/40 dark:bg-amber-950/20 p-4 text-center text-xs text-amber-800 dark:text-amber-200">
        <div className="font-semibold mb-1">Custom Section — Not Implemented</div>
        <div>หน้าตัดรูปทรงอิสระยังไม่เปิดใช้งานในเวอร์ชันนี้ กรุณาเลือก Rectangular, Square หรือ Circular</div>
      </div>
    );
  }

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-auto max-h-[320px] select-none"
      role="img"
      aria-label={`Column cross section with Y-Z coordinate axes`}
    >
      <defs>
        <pattern
          id="concPattern"
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="8"
            stroke="currentColor"
            strokeWidth="0.6"
            className="text-slate-300 dark:text-slate-700"
          />
        </pattern>
      </defs>

      {/* Concrete boundary */}
      {isCircular ? (
        <circle
          cx={cx0}
          cy={cy0}
          r={rectW / 2}
          fill="url(#concPattern)"
          className="stroke-slate-800 dark:stroke-slate-300"
          strokeWidth="2"
        />
      ) : (
        <rect
          x={x0}
          y={y0}
          width={rectW}
          height={rectH}
          fill="url(#concPattern)"
          className="stroke-slate-800 dark:stroke-slate-300"
          strokeWidth="2"
        />
      )}

      {/* Concrete translucent fill */}
      {isCircular ? (
        <circle
          cx={cx0}
          cy={cy0}
          r={rectW / 2}
          className="fill-slate-100/75 dark:fill-slate-800/70"
        />
      ) : (
        <rect
          x={x0}
          y={y0}
          width={rectW}
          height={rectH}
          className="fill-slate-100/75 dark:fill-slate-800/70"
        />
      )}

      {/* Shaded Whitney stress block if active */}
      {!isCircular && stressBlockA !== undefined && stressBlockA > 0 && axis === 'z' && (
        <rect
          x={x0}
          y={y0}
          width={rectW}
          height={Math.min(rectH, stressBlockA * scale)}
          className="fill-sky-600/20 dark:fill-sky-400/20"
        />
      )}

      {/* Tie / Spiral */}
      {isCircular ? (
        <circle
          cx={cx0}
          cy={cy0}
          r={Math.max(4, rectW / 2 - coverPx)}
          fill="none"
          className="stroke-sky-700 dark:stroke-sky-400"
          strokeWidth={Math.max(1.8, tiePx)}
          strokeDasharray={tieType === 'spiral' ? '5 2' : undefined}
        />
      ) : (
        <rect
          x={x0 + coverPx}
          y={y0 + coverPx}
          width={Math.max(4, rectW - coverPx * 2)}
          height={Math.max(4, rectH - coverPx * 2)}
          rx={Math.max(2, tiePx * 1.5)}
          fill="none"
          className="stroke-sky-700 dark:stroke-sky-400"
          strokeWidth={Math.max(1.8, tiePx)}
        />
      )}

      {/* Coordinate Axes Y (vertical) and Z (horizontal) */}
      <g className="text-slate-500 dark:text-slate-400">
        {/* Z-axis horizontal */}
        <line
          x1={x0 - 16}
          y1={cy0}
          x2={x0 + rectW + 22}
          y2={cy0}
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 3"
        />
        <polygon
          points={`${x0 + rectW + 26},${cy0} ${x0 + rectW + 19},${cy0 - 3} ${x0 + rectW + 19},${cy0 + 3}`}
          fill="currentColor"
        />
        <text
          x={x0 + rectW + 28}
          y={cy0 + 3}
          fill="currentColor"
          className="text-[10px] font-mono font-semibold"
        >
          +Z
        </text>

        {/* Y-axis vertical */}
        <line
          x1={cx0}
          y1={y0 + rectH + 16}
          x2={cx0}
          y2={y0 - 20}
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 3"
        />
        <polygon
          points={`${cx0},${y0 - 24} ${cx0 - 3},${y0 - 17} ${cx0 + 3},${y0 - 17}`}
          fill="currentColor"
        />
        <text
          x={cx0 + 5}
          y={y0 - 19}
          fill="currentColor"
          className="text-[10px] font-mono font-semibold"
        >
          +Y
        </text>
      </g>

      {/* Neutral axis line */}
      {showNA && axis === 'z' && (
        <g>
          <line
            x1={x0 - 12}
            y1={y0 + neutralAxisC! * scale}
            x2={x0 + rectW + 12}
            y2={y0 + neutralAxisC! * scale}
            className="stroke-amber-600 dark:stroke-amber-400"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
          <text
            x={x0 + rectW + 14}
            y={y0 + neutralAxisC! * scale + 3}
            className="fill-amber-700 dark:fill-amber-300 text-[9px] font-mono"
          >
            c={formatNum(neutralAxisC, 1)}
          </text>
        </g>
      )}

      {/* Individual Rebars from (Y, Z) Table */}
      {bars.map((bar) => {
        const cx = cx0 + bar.z * scale;
        const cy = cy0 - bar.y * scale;
        const rPx = Math.max(3.5, Math.min(9.5, (bar.diameter / 2) * scale));
        const hasIssue = flaggedBars.has(bar.barNo);

        return (
          <g key={bar.id}>
            <circle
              cx={cx}
              cy={cy}
              r={rPx}
              className={
                hasIssue
                  ? 'fill-rose-600 stroke-white dark:fill-rose-400 dark:stroke-slate-900'
                  : 'fill-slate-900 stroke-white dark:fill-sky-300 dark:stroke-slate-900'
              }
              strokeWidth="1"
            />
            {showBarNumbers && bars.length <= 24 && (
              <text
                x={cx + rPx + 2}
                y={cy - rPx + 2}
                className="fill-slate-700 dark:fill-slate-300 text-[8.5px] font-mono"
              >
                {bar.barNo}
              </text>
            )}
          </g>
        );
      })}

      {/* Top width dimension b or D */}
      <g className="text-slate-700 dark:text-slate-300">
        <line x1={x0} y1={y0 - 30} x2={x0 + rectW} y2={y0 - 30} stroke="currentColor" strokeWidth="1" />
        <line x1={x0} y1={y0 - 35} x2={x0} y2={y0 - 25} stroke="currentColor" strokeWidth="1" />
        <line x1={x0 + rectW} y1={y0 - 35} x2={x0 + rectW} y2={y0 - 25} stroke="currentColor" strokeWidth="1" />
        <text
          x={cx0}
          y={y0 - 36}
          textAnchor="middle"
          fill="currentColor"
          className="text-[11px] font-mono font-semibold"
        >
          {isCircular ? `D = ${formatNum(diameter, 1)}` : `b = ${formatNum(b, 1)}`} {u.sectionDim}
        </text>
      </g>

      {/* Left depth dimension h */}
      {!isCircular && (
        <g className="text-slate-700 dark:text-slate-300">
          <line x1={x0 - 20} y1={y0} x2={x0 - 20} y2={y0 + rectH} stroke="currentColor" strokeWidth="1" />
          <line x1={x0 - 25} y1={y0} x2={x0 - 15} y2={y0} stroke="currentColor" strokeWidth="1" />
          <line x1={x0 - 25} y1={y0 + rectH} x2={x0 - 15} y2={y0 + rectH} stroke="currentColor" strokeWidth="1" />
          <text
            x={x0 - 26}
            y={cy0}
            textAnchor="middle"
            transform={`rotate(-90 ${x0 - 26} ${cy0})`}
            fill="currentColor"
            className="text-[11px] font-mono font-semibold"
          >
            h = {formatNum(h, 1)} {u.sectionDim}
          </text>
        </g>
      )}

      {/* Footer note */}
      <text
        x={svgW / 2}
        y={svgH - 8}
        textAnchor="middle"
        className="fill-slate-600 dark:fill-slate-400 text-[10px] font-mono"
      >
        {bars.length} bars · Cover {formatNum(cover, 1)} {u.sectionDim} · {tieType === 'spiral' ? 'Spiral' : 'Tied'}
      </text>
    </svg>
  );
};
