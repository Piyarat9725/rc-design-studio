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
import {
  BendingAxis,
  PMDiagramResult,
  PMPoint,
  UnitSystem,
} from '../types/engineering';
import { formatNum, getUnitLabels } from '../engine/units';

interface Props {
  pm: PMDiagramResult;
  unitSystem: UnitSystem;
  axis?: BendingAxis;
  showNegativeBranch?: boolean;
  height?: number;
  darkMode?: boolean;
  onSelectPoint?: (pt: PMPoint) => void;
}

export const PMChart: React.FC<Props> = ({
  pm,
  unitSystem,
  axis = 'z',
  showNegativeBranch = true,
  height = 360,
  darkMode = false,
  onSelectPoint,
}) => {
  const u = getUnitLabels(unitSystem);
  const axisData = axis === 'y' ? pm.axisY : pm.axisZ;

  const curveSource = showNegativeBranch
    ? axisData.closedCurve
    : axisData.positiveCurve;

  const nominalSeries = curveSource.map((pt) => ({
    m: Number(pt.mn.toFixed(2)),
    p: Number(pt.pn.toFixed(2)),
    raw: pt,
  }));

  const designSeries = curveSource.map((pt) => ({
    m: Number(pt.phiMn.toFixed(2)),
    p: Number(pt.phiPn.toFixed(2)),
    raw: pt,
  }));

  const passPoints = pm.demandCapacityRows
    .filter((r) => r.status === 'PASS')
    .map((r) => ({
      m: Number((axis === 'y' ? r.muy : r.muz).toFixed(2)),
      p: Number(r.pu.toFixed(2)),
      name: r.label,
      dc: r.dcRatio,
    }));

  const failPoints = pm.demandCapacityRows
    .filter((r) => r.status !== 'PASS')
    .map((r) => ({
      m: Number((axis === 'y' ? r.muy : r.muz).toFixed(2)),
      p: Number(r.pu.toFixed(2)),
      name: r.label,
      dc: r.dcRatio,
    }));

  const axisColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? '#1e293b' : '#e2e8f0';
  const designStroke = darkMode ? '#38bdf8' : '#0F294A';
  const nominalStroke = darkMode ? '#64748b' : '#94a3b8';

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 14, right: 20, bottom: 24, left: 14 }}>
          <CartesianGrid stroke={gridColor} strokeDasharray="3 3" />
          <XAxis
            type="number"
            dataKey="m"
            name="Moment"
            domain={showNegativeBranch ? ['auto', 'auto'] : [0, 'auto']}
            tick={{ fill: axisColor, fontSize: 11 }}
            label={{
              value: `Moment ${axis === 'y' ? 'My' : 'Mz'} (${u.moment})`,
              position: 'insideBottom',
              offset: -12,
              fill: axisColor,
              fontSize: 11,
            }}
          />
          <YAxis
            type="number"
            dataKey="p"
            name="Axial Load"
            tick={{ fill: axisColor, fontSize: 11 }}
            label={{
              value: `Axial P (${u.force})`,
              angle: -90,
              position: 'insideLeft',
              fill: axisColor,
              fontSize: 11,
            }}
          />
          <ReferenceLine y={0} stroke={axisColor} strokeWidth={1} />
          <ReferenceLine x={0} stroke={axisColor} strokeWidth={1} />
          <ReferenceLine
            y={axisData.phiPnMax}
            stroke="#d97706"
            strokeDasharray="4 3"
            strokeWidth={1.2}
          />
          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const d = payload[0].payload as {
                m: number;
                p: number;
                name?: string;
                dc?: number;
                raw?: PMPoint;
              };
              return (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-3 py-2 text-xs shadow-sm font-mono tabular-nums">
                  {d.name && (
                    <div className="font-sans font-semibold text-slate-900 dark:text-slate-100 mb-1">
                      {d.name}
                    </div>
                  )}
                  <div>
                    M = {formatNum(d.m, 2)} {u.moment}
                  </div>
                  <div>
                    P = {formatNum(d.p, 2)} {u.force}
                  </div>
                  {d.dc !== undefined && (
                    <div className="font-semibold mt-1">
                      D/C Ratio = {formatNum(d.dc, 3)}
                    </div>
                  )}
                  {d.raw && (
                    <div className="mt-1 pt-1 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                      c = {Number.isFinite(d.raw.c) ? formatNum(d.raw.c, 2) : '∞'} · εt ={' '}
                      {formatNum(d.raw.epsilonT, 5)} · φ = {formatNum(d.raw.phi, 3)}
                    </div>
                  )}
                </div>
              );
            }}
          />
          <Legend verticalAlign="top" height={30} wrapperStyle={{ fontSize: 11 }} />
          <Scatter
            name="Nominal (Mn, Pn)"
            data={nominalSeries}
            fill={nominalStroke}
            line={{ stroke: nominalStroke, strokeWidth: 1.5, strokeDasharray: '5 4' }}
            shape={() => <g />}
            isAnimationActive={false}
          />
          <Scatter
            name="Design (φMn, φPn)"
            data={designSeries}
            fill={designStroke}
            line={{ stroke: designStroke, strokeWidth: 2.5 }}
            onClick={(pt) => {
              const payload = (pt as unknown as { raw?: PMPoint })?.raw;
              if (payload && onSelectPoint) onSelectPoint(payload);
            }}
            shape={(props: unknown) => {
              const p = props as { cx?: number; cy?: number };
              if (p.cx === undefined || p.cy === undefined) return <g />;
              return (
                <circle
                  cx={p.cx}
                  cy={p.cy}
                  r={onSelectPoint ? 3 : 0}
                  fill={designStroke}
                  className={onSelectPoint ? 'cursor-pointer opacity-70 hover:opacity-100' : ''}
                />
              );
            }}
            isAnimationActive={false}
          />
          {passPoints.length > 0 && (
            <Scatter
              name="Load Demand (PASS)"
              data={passPoints}
              fill="#16a34a"
              isAnimationActive={false}
            />
          )}
          {failPoints.length > 0 && (
            <Scatter
              name="Load Demand (FAIL)"
              data={failPoints}
              fill="#dc2626"
              isAnimationActive={false}
            />
          )}
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
};
