import React from 'react';
import { ClassifiedFrameType, DesignInput, SlendernessResult } from '../types/engineering';
import { formatNum, getUnitLabels } from '../engine/units';

interface Props {
  input: DesignInput;
  slenderness: SlendernessResult;
  governingPu?: number;
  governingMTop?: number;
  governingMBot?: number;
  governingShear?: number;
}

export const DynamicFrameSVG: React.FC<Props> = ({
  input,
  slenderness,
  governingPu = 0,
  governingMTop = 0,
  governingMBot = 0,
  governingShear = 0,
}) => {
  const u = getUnitLabels(input.unitSystem);
  const frameType: ClassifiedFrameType = slenderness.effectiveFrameType;
  const isSway = frameType === 'sway';
  const { structural, section } = input;

  const svgW = 360;
  const svgH = 290;

  // Column centerline X
  const colX = 165;
  const topY = 76;
  const botY = 224;
  const swayOffset = isSway ? 26 : 0;
  const topX = colX + swayOffset;
  const botX = colX;

  const colThick = Math.max(10, Math.min(24, (section.h / (input.unitSystem === 'SI' ? 400 : 16)) * 14));
  const beamThick = Math.max(8, Math.min(18, (structural.beamDepth / (input.unitSystem === 'SI' ? 500 : 20)) * 12));

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-auto max-h-[290px] select-none"
      role="img"
      aria-label={`Structural frame model (${frameType})`}
    >
      {/* Background reference axis */}
      <line
        x1={colX}
        y1={40}
        x2={colX}
        y2={255}
        className="stroke-slate-300 dark:stroke-slate-700"
        strokeWidth="1"
        strokeDasharray="4 4"
      />

      {/* Bracing system symbol for Non-sway */}
      {!isSway && (
        <g className="stroke-slate-400/70 dark:stroke-slate-600/70" strokeWidth="1.2">
          <line x1={colX} y1={topY} x2={colX + 95} y2={botY} strokeDasharray="5 3" />
          <line x1={colX + 95} y1={topY} x2={colX} y2={botY} strokeDasharray="5 3" />
          <line x1={colX + 95} y1={topY} x2={colX + 95} y2={botY} />
          <text
            x={colX + 100}
            y={(topY + botY) / 2}
            className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
            stroke="none"
          >
            Braced
          </text>
        </g>
      )}

      {/* Upper & lower adjacent columns if condition is 'frame' */}
      {structural.topCondition === 'frame' && (
        <line
          x1={topX}
          y1={topY}
          x2={topX}
          y2={32}
          className="stroke-slate-400 dark:stroke-slate-600"
          strokeWidth={colThick * 0.6}
          strokeDasharray="3 2"
        />
      )}
      {structural.bottomCondition === 'frame' && (
        <line
          x1={botX}
          y1={botY}
          x2={botX}
          y2={265}
          className="stroke-slate-400 dark:stroke-slate-600"
          strokeWidth={colThick * 0.6}
          strokeDasharray="3 2"
        />
      )}

      {/* Framing beams at Top Joint */}
      {structural.beamsAtTop >= 1 && (
        <line
          x1={topX - 95}
          y1={topY}
          x2={topX}
          y2={topY}
          className="stroke-slate-600 dark:stroke-slate-400"
          strokeWidth={beamThick}
        />
      )}
      {structural.beamsAtTop >= 2 && (
        <line
          x1={topX}
          y1={topY}
          x2={topX + 95}
          y2={topY}
          className="stroke-slate-600 dark:stroke-slate-400"
          strokeWidth={beamThick}
        />
      )}

      {/* Framing beams at Bottom Joint */}
      {structural.bottomCondition === 'frame' && structural.beamsAtBottom >= 1 && (
        <line
          x1={botX - 95}
          y1={botY}
          x2={botX}
          y2={botY}
          className="stroke-slate-600 dark:stroke-slate-400"
          strokeWidth={beamThick}
        />
      )}
      {structural.bottomCondition === 'frame' && structural.beamsAtBottom >= 2 && (
        <line
          x1={botX}
          y1={botY}
          x2={botX + 95}
          y2={botY}
          className="stroke-slate-600 dark:stroke-slate-400"
          strokeWidth={beamThick}
        />
      )}

      {/* Fixed / Pinned base symbols */}
      {structural.bottomCondition === 'fixed' && (
        <g className="stroke-slate-700 dark:stroke-slate-300" strokeWidth="2">
          <line x1={botX - 24} y1={botY + 2} x2={botX + 24} y2={botY + 2} />
          {[-18, -10, -2, 6, 14].map((dx) => (
            <line key={dx} x1={botX + dx} y1={botY + 2} x2={botX + dx - 6} y2={botY + 10} strokeWidth="1.2" />
          ))}
        </g>
      )}
      {structural.bottomCondition === 'pinned' && (
        <polygon
          points={`${botX},${botY + 2} ${botX - 12},${botY + 18} ${botX + 12},${botY + 18}`}
          className="fill-none stroke-slate-700 dark:stroke-slate-300"
          strokeWidth="1.8"
        />
      )}
      {structural.topCondition === 'pinned' && (
        <circle
          cx={topX}
          cy={topY}
          r="5"
          className="fill-white stroke-slate-700 dark:fill-slate-900 dark:stroke-slate-300"
          strokeWidth="2"
        />
      )}

      {/* Main Column (straight for non-sway, S-curve deflected for sway) */}
      {isSway ? (
        <path
          d={`M ${botX} ${botY} C ${botX} ${botY - 50}, ${topX} ${topY + 50}, ${topX} ${topY}`}
          fill="none"
          className="stroke-sky-800 dark:stroke-sky-400"
          strokeWidth={colThick * 0.7}
        />
      ) : (
        <line
          x1={botX}
          y1={botY}
          x2={topX}
          y2={topY}
          className="stroke-sky-800 dark:stroke-sky-400"
          strokeWidth={colThick * 0.7}
        />
      )}

      {/* Axial load Pu arrow */}
      <g className="text-rose-600 dark:text-rose-400">
        <line
          x1={topX}
          y1={14}
          x2={topX}
          y2={topY - 12}
          stroke="currentColor"
          strokeWidth="2"
        />
        <polygon
          points={`${topX},${topY - 8} ${topX - 4},${topY - 17} ${topX + 4},${topY - 17}`}
          fill="currentColor"
        />
        <text
          x={topX + 8}
          y={26}
          fill="currentColor"
          className="text-[10px] font-mono font-semibold"
        >
          Pu = {formatNum(governingPu, 1)} {u.force}
        </text>
      </g>

      {/* Sway lateral load Vus & drift Δo */}
      {isSway && (
        <g className="text-amber-600 dark:text-amber-400">
          <line
            x1={colX - 65}
            y1={topY - 18}
            x2={topX - 8}
            y2={topY - 18}
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <polygon
            points={`${topX - 4},${topY - 18} ${topX - 12},${topY - 22} ${topX - 12},${topY - 14}`}
            fill="currentColor"
          />
          <text
            x={colX - 68}
            y={topY - 24}
            fill="currentColor"
            className="text-[9px] font-mono"
          >
            V={formatNum(governingShear || structural.vus, 1)} {u.force}
          </text>
          <text
            x={topX + 10}
            y={topY - 14}
            fill="currentColor"
            className="text-[9px] font-mono"
          >
            Δo = {formatNum(structural.deltaO, 2)} {u.sectionDim}
          </text>
        </g>
      )}

      {/* Dimension lu / lc on left */}
      <g className="text-slate-600 dark:text-slate-400">
        <line x1={38} y1={topY} x2={38} y2={botY} stroke="currentColor" strokeWidth="1" />
        <line x1={33} y1={topY} x2={43} y2={topY} stroke="currentColor" strokeWidth="1" />
        <line x1={33} y1={botY} x2={43} y2={botY} stroke="currentColor" strokeWidth="1" />
        <text
          x={30}
          y={(topY + botY) / 2}
          textAnchor="middle"
          transform={`rotate(-90 30 ${(topY + botY) / 2})`}
          fill="currentColor"
          className="text-[10px] font-mono"
        >
          lu={formatNum(structural.lu, 2)} / lc={formatNum(structural.lc, 2)} {u.length}
        </text>
      </g>

      {/* Joint ψA, ψB & Moment labels */}
      <text
        x={topX + 14}
        y={topY + 18}
        className="fill-slate-700 dark:fill-slate-300 text-[9.5px] font-mono"
      >
        ψA={slenderness.psiA >= 1e5 ? '∞' : formatNum(slenderness.psiA, 2)} · Mtop={formatNum(governingMTop, 1)}
      </text>
      <text
        x={botX + 14}
        y={botY - 12}
        className="fill-slate-700 dark:fill-slate-300 text-[9.5px] font-mono"
      >
        ψB={slenderness.psiB >= 1e5 ? '∞' : formatNum(slenderness.psiB, 2)} · Mbot={formatNum(governingMBot, 1)}
      </text>

      {/* Bottom frame classification summary */}
      <text
        x={svgW / 2}
        y={svgH - 8}
        textAnchor="middle"
        className="fill-slate-600 dark:fill-slate-400 text-[10px] font-mono"
      >
        {isSway ? 'Sway Frame (Sidesway Uninhibited)' : 'Non-sway Frame (Braced)'} · k ={' '}
        {formatNum(slenderness.k, 3)} · klu/r = {formatNum(slenderness.kluOverR, 1)}
      </text>
    </svg>
  );
};
