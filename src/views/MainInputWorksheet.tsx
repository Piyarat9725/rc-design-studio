import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  RotateCw,
  RefreshCw,
  Wand2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Ban,
} from 'lucide-react';
import {
  AnalysisType,
  AppSettings,
  BendingAxis,
  BendingType,
  CurvatureMode,
  DesignInput,
  DesignResult,
  EIMethod,
  EndCondition,
  FrameTypeChoice,
  LayoutMode,
  LoadInputMode,
  RebarItem,
  SectionShape,
  TieType,
  TopTabId,
} from '../types/engineering';
import {
  SI_BAR_OPTIONS,
  SI_TIE_OPTIONS,
  US_BAR_OPTIONS,
  US_TIE_OPTIONS,
  barAreaFromDiameter,
  computeAutoEc,
  formatNum,
  getUnitLabels,
  roundTo,
} from '../engine/units';
import { generateBarsFromConfig, rotateBars90 } from '../engine/rebarLayout';
import { getPresetInput } from '../data/presets';
import { DynamicSectionSVG } from '../components/DynamicSectionSVG';
import { PMChart } from '../components/PMChart';
import { CalculationStepList } from '../components/CalculationStepList';

interface Props {
  input: DesignInput;
  result: DesignResult;
  settings: AppSettings;
  onUpdateInput: React.Dispatch<React.SetStateAction<DesignInput>>;
  onNavigateTab: (tab: TopTabId) => void;
}

const inputCellCls =
  'w-full rounded border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/50 px-2 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0F294A] dark:focus:ring-sky-400';

const textCellCls =
  'w-full rounded border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/50 px-2 py-1 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0F294A] dark:focus:ring-sky-400';

const calcCellCls =
  'px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70 text-xs font-mono tabular-nums text-slate-800 dark:text-slate-200 text-right';

export const MainInputWorksheet: React.FC<Props> = ({
  input,
  result,
  settings,
  onUpdateInput,
  onNavigateTab,
}) => {
  const isSI = input.unitSystem === 'SI';
  const u = getUnitLabels(input.unitSystem);
  const dec = settings.decimals;
  const barOptions = isSI ? SI_BAR_OPTIONS : US_BAR_OPTIONS;
  const tieOptions = isSI ? SI_TIE_OPTIONS : US_TIE_OPTIONS;

  const [chartAxis, setChartAxis] = useState<BendingAxis>(input.primaryAxis);
  const [showNegCurve, setShowNegCurve] = useState(true);
  const [showBarNumbers, setShowBarNumbers] = useState(true);
  const [selectedBarId, setSelectedBarId] = useState<string | null>(null);

  const { sectionProperties: sp, pmDiagram, slenderness } = result;
  const isCustomSection = input.section.shape === 'custom';

  const updateMaterials = (patch: Partial<DesignInput['materials']>) => {
    onUpdateInput((prev) => {
      const nextMat = { ...prev.materials, ...patch };
      if (nextMat.ecAuto) {
        nextMat.ec = roundTo(
          computeAutoEc(
            nextMat.fc,
            nextMat.concreteDensity,
            nextMat.ecFormula,
            prev.unitSystem
          ),
          prev.unitSystem === 'US' ? 6 : 1
        );
      }
      return { ...prev, materials: nextMat };
    });
  };

  const updateSection = (patch: Partial<DesignInput['section']>, autoRegenerate = true) => {
    onUpdateInput((prev) => {
      const nextSec = { ...prev.section, ...patch };
      if (nextSec.shape === 'square' && patch.b !== undefined && patch.h === undefined) {
        nextSec.h = patch.b;
      } else if (nextSec.shape === 'square' && patch.h !== undefined && patch.b === undefined) {
        nextSec.b = patch.h;
      } else if (nextSec.shape === 'circular' && patch.diameter !== undefined) {
        nextSec.b = patch.diameter;
        nextSec.h = patch.diameter;
      }
      const nextDraft: DesignInput = { ...prev, section: nextSec };
      const shouldRegen =
        autoRegenerate &&
        prev.layoutConfig.mode !== 'manual' &&
        nextSec.shape !== 'custom';
      return {
        ...nextDraft,
        bars: shouldRegen ? generateBarsFromConfig(nextDraft) : prev.bars,
      };
    });
  };

  const handleShapeChange = (shape: SectionShape) => {
    onUpdateInput((prev) => {
      const nextSec = {
        ...prev.section,
        shape,
        h: shape === 'square' ? prev.section.b : prev.section.h,
        diameter:
          shape === 'circular'
            ? prev.section.diameter || prev.section.b
            : prev.section.diameter,
      };
      const nextLayout = {
        ...prev.layoutConfig,
        mode:
          shape === 'circular'
            ? ('circular' as LayoutMode)
            : prev.layoutConfig.mode === 'circular'
            ? ('rectangular_perimeter' as LayoutMode)
            : prev.layoutConfig.mode,
      };
      const nextDraft: DesignInput = {
        ...prev,
        section: nextSec,
        layoutConfig: nextLayout,
      };
      return {
        ...nextDraft,
        bars:
          shape === 'custom'
            ? prev.bars
            : generateBarsFromConfig(nextDraft, nextLayout),
      };
    });
  };

  const handleGenerateBars = (overrideCfg?: DesignInput['layoutConfig']) => {
    onUpdateInput((prev) => {
      const cfg = overrideCfg ?? prev.layoutConfig;
      const nextDraft: DesignInput = { ...prev, layoutConfig: cfg };
      const generated = generateBarsFromConfig(nextDraft, cfg);
      return {
        ...nextDraft,
        bars: generated,
        materials: {
          ...prev.materials,
          numBars: generated.length,
        },
      };
    });
  };

  const handleAddBar = () => {
    onUpdateInput((prev) => {
      const nextNo =
        prev.bars.length > 0 ? Math.max(...prev.bars.map((b) => b.barNo)) + 1 : 1;
      const dBar = prev.materials.barDiameter;
      const area = roundTo(barAreaFromDiameter(dBar, prev.unitSystem), 4);
      const newBar: RebarItem = {
        id: `bar-${Date.now()}-${nextNo}`,
        barNo: nextNo,
        diameter: dBar,
        area,
        y: 0,
        z: 0,
      };
      return {
        ...prev,
        layoutConfig: { ...prev.layoutConfig, mode: 'manual' },
        bars: [...prev.bars, newBar],
        materials: { ...prev.materials, numBars: prev.bars.length + 1 },
      };
    });
  };

  const handleDeleteBar = (idToDelete?: string) => {
    onUpdateInput((prev) => {
      const targetId = idToDelete ?? selectedBarId ?? prev.bars[prev.bars.length - 1]?.id;
      if (!targetId) return prev;
      const remaining = prev.bars
        .filter((b) => b.id !== targetId)
        .map((b, idx) => ({ ...b, barNo: idx + 1 }));
      return {
        ...prev,
        layoutConfig: { ...prev.layoutConfig, mode: 'manual' },
        bars: remaining,
        materials: { ...prev.materials, numBars: remaining.length },
      };
    });
    if (idToDelete === selectedBarId || !idToDelete) setSelectedBarId(null);
  };

  const handleRotate90 = () => {
    onUpdateInput((prev) => ({
      ...prev,
      section: {
        ...prev.section,
        b: prev.section.h,
        h: prev.section.b,
      },
      bars: rotateBars90(prev.bars),
    }));
  };

  const handleResetLayout = () => {
    const basePreset = getPresetInput(input.presetId);
    onUpdateInput((prev) => ({
      ...prev,
      layoutConfig: basePreset.layoutConfig,
      bars: generateBarsFromConfig(prev, basePreset.layoutConfig),
    }));
  };

  const handleUpdateBar = (id: string, patch: Partial<RebarItem>) => {
    onUpdateInput((prev) => ({
      ...prev,
      layoutConfig: { ...prev.layoutConfig, mode: 'manual' },
      bars: prev.bars.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const handleAddDirectLoad = () => {
    onUpdateInput((prev) => {
      const idx = prev.directLoads.length + 1;
      return {
        ...prev,
        directLoads: [
          ...prev.directLoads,
          {
            id: `DL-${Date.now()}`,
            loadId: `LC-${idx}`,
            active: true,
            pu: isSI ? 800 : 200,
            muy: 0,
            muz: isSI ? 100 : 75,
            includesSecondOrder: true,
          },
        ],
      };
    });
  };

  const statusTone =
    result.overallStatus === 'verified'
      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
      : result.overallStatus === 'not_implemented'
      ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
      : result.overallStatus === 'warning'
      ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300'
      : 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300';

  const statusText =
    result.overallStatus === 'verified'
      ? 'PASS'
      : result.overallStatus === 'not_implemented'
      ? 'NOT IMPLEMENTED'
      : result.overallStatus === 'warning'
      ? 'WARNING'
      : 'FAIL';

  return (
    <div className="space-y-4">
      {/* Top Strip: Project Information Spreadsheet Row */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 items-end">
          <label className="col-span-2 block">
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
              Project Information / ชื่อโครงการ
            </span>
            <input
              type="text"
              value={input.projectName}
              onChange={(e) =>
                onUpdateInput((p) => ({ ...p, projectName: e.target.value }))
              }
              className={textCellCls}
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
              Column ID
            </span>
            <input
              type="text"
              value={input.columnId}
              onChange={(e) =>
                onUpdateInput((p) => ({ ...p, columnId: e.target.value }))
              }
              className={textCellCls}
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
              Engineer
            </span>
            <input
              type="text"
              value={input.designerName}
              onChange={(e) =>
                onUpdateInput((p) => ({ ...p, designerName: e.target.value }))
              }
              className={textCellCls}
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
              Checker
            </span>
            <input
              type="text"
              value={input.checkerName}
              onChange={(e) =>
                onUpdateInput((p) => ({ ...p, checkerName: e.target.value }))
              }
              className={textCellCls}
            />
          </label>
          <label className="block">
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
              Date
            </span>
            <input
              type="date"
              value={input.designDate}
              onChange={(e) =>
                onUpdateInput((p) => ({ ...p, designDate: e.target.value }))
              }
              className={inputCellCls}
            />
          </label>
          <div className="block">
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
              Design Status ({input.unitSystem})
            </span>
            <div
              className={`px-2.5 py-1 rounded border text-xs font-mono font-bold text-center tabular-nums ${statusTone}`}
            >
              {statusText} · D/C {formatNum(pmDiagram.maxUtilization, 3)}
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column ShortCol Worksheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (7 cols): Inputs & Spreadsheet Tables */}
        <div className="xl:col-span-7 space-y-4">
          {/* 1. Design Configuration */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-3 py-2 bg-[#0F294A] dark:bg-slate-800 text-white text-xs font-semibold flex items-center justify-between">
              <span>1. Design Configuration · ข้อกำหนดการวิเคราะห์และหน้าตัด</span>
              <span className="font-mono text-[11px] text-sky-200">
                {input.designMode === 'ACI_318_19' ? 'ACI 318-19' : 'Legacy ACI 318-11'}
              </span>
            </div>

            {isCustomSection && (
              <div className="px-3 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <Ban className="w-4 h-4 shrink-0" />
                <span>
                  Custom Section: <strong>Not Implemented</strong> — หน้าตัดรูปทรงอิสระยังไม่รองรับการตรวจสอบกำลัง (ไม่สามารถแสดงผล PASS ได้)
                </span>
              </div>
            )}

            <div className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <label className="block">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Analysis Type
                </span>
                <select
                  value={input.analysisType}
                  onChange={(e) =>
                    onUpdateInput((p) => ({
                      ...p,
                      analysisType: e.target.value as AnalysisType,
                    }))
                  }
                  className={textCellCls}
                >
                  <option value="section_only">Section Capacity Only</option>
                  <option value="column_stability">Column Stability Analysis</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Frame Type
                </span>
                <select
                  value={input.frameTypeChoice}
                  disabled={input.analysisType === 'section_only'}
                  onChange={(e) =>
                    onUpdateInput((p) => ({
                      ...p,
                      frameTypeChoice: e.target.value as FrameTypeChoice,
                    }))
                  }
                  className={`${textCellCls} disabled:opacity-50`}
                >
                  <option value="auto">Auto Classification (Q)</option>
                  <option value="non-sway">Non-sway (Braced)</option>
                  <option value="sway">Sway (Unbraced)</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Bending Type
                </span>
                <select
                  value={input.bendingType}
                  onChange={(e) =>
                    onUpdateInput((p) => ({
                      ...p,
                      bendingType: e.target.value as BendingType,
                    }))
                  }
                  className={textCellCls}
                >
                  <option value="uniaxial">Uniaxial Bending</option>
                  <option value="biaxial">Biaxial Bending (3D)</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Section Shape
                </span>
                <select
                  value={input.section.shape}
                  onChange={(e) => handleShapeChange(e.target.value as SectionShape)}
                  className={textCellCls}
                >
                  <option value="rectangular">Rectangular</option>
                  <option value="square">Square</option>
                  <option value="circular">Circular</option>
                  <option value="custom">Custom Section (Not Implemented)</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Confinement Type
                </span>
                <select
                  value={input.materials.tieType}
                  onChange={(e) =>
                    updateMaterials({ tieType: e.target.value as TieType })
                  }
                  className={textCellCls}
                >
                  <option value="tied">Tied Column (φ=0.65, 0.80)</option>
                  <option value="spiral">Spiral Column (φ=0.75, 0.85)</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Primary Axis
                </span>
                <select
                  value={input.primaryAxis}
                  onChange={(e) => {
                    const ax = e.target.value as BendingAxis;
                    setChartAxis(ax);
                    onUpdateInput((p) => ({ ...p, primaryAxis: ax }));
                  }}
                  className={textCellCls}
                >
                  <option value="z">Z-Axis (Moment Mz / Depth h)</option>
                  <option value="y">Y-Axis (Moment My / Width b)</option>
                </select>
              </label>
            </div>
          </div>

          {/* 2. Material & Section Properties Side-by-Side Spreadsheet */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Material Properties */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100">
                2. Material Properties · คุณสมบัติวัสดุ
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      Concrete f′c ({u.stress})
                    </td>
                    <td className="px-2 py-1 w-32">
                      <input
                        type="number"
                        step={isSI ? 1 : 100}
                        value={input.materials.fc}
                        onChange={(e) =>
                          updateMaterials({ fc: parseFloat(e.target.value) || 0 })
                        }
                        className={`${inputCellCls} text-right`}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      Steel fy ({u.stress})
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number"
                        step={isSI ? 10 : 1000}
                        value={input.materials.fy}
                        onChange={(e) =>
                          updateMaterials({ fy: parseFloat(e.target.value) || 0 })
                        }
                        className={`${inputCellCls} text-right`}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      Unit Weight wc ({u.density})
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number"
                        step={isSI ? 10 : 1}
                        value={input.materials.concreteDensity}
                        onChange={(e) =>
                          updateMaterials({
                            concreteDensity: parseFloat(e.target.value) || 0,
                          })
                        }
                        className={`${inputCellCls} text-right`}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      <div className="flex items-center justify-between gap-1">
                        <span>Ec ({u.modulus})</span>
                        <label className="inline-flex items-center gap-1 text-[10px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={input.materials.ecAuto}
                            onChange={(e) =>
                              updateMaterials({ ecAuto: e.target.checked })
                            }
                          />
                          <span>Auto</span>
                        </label>
                      </div>
                      {input.materials.ecAuto && (
                        <select
                          value={input.materials.ecFormula}
                          onChange={(e) =>
                            updateMaterials({
                              ecFormula: e.target.value as '4700sqrt' | 'wc15',
                            })
                          }
                          className="mt-1 w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-0.5 text-[10px]"
                        >
                          <option value="4700sqrt">
                            {isSI ? '4700√f′c' : '57000√f′c / 1000'}
                          </option>
                          <option value="wc15">
                            {isSI ? '0.043·wc^1.5√f′c' : '33·wc^1.5√f′c / 1000'}
                          </option>
                        </select>
                      )}
                    </td>
                    <td className="px-2 py-1">
                      {input.materials.ecAuto ? (
                        <div className={calcCellCls}>
                          {formatNum(input.materials.ec, isSI ? 0 : 2)}
                        </div>
                      ) : (
                        <input
                          type="number"
                          step="1"
                          value={input.materials.ec}
                          onChange={(e) =>
                            updateMaterials({ ec: parseFloat(e.target.value) || 0 })
                          }
                          className={`${inputCellCls} text-right`}
                        />
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      Steel Es ({u.modulus})
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number"
                        step={isSI ? 1000 : 100}
                        value={input.materials.es}
                        onChange={(e) =>
                          updateMaterials({ es: parseFloat(e.target.value) || 0 })
                        }
                        className={`${inputCellCls} text-right`}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      Clear Cover ({u.sectionDim})
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number"
                        step={isSI ? 5 : 0.25}
                        value={input.materials.cover}
                        onChange={(e) => {
                          const cover = parseFloat(e.target.value) || 0;
                          onUpdateInput((p) => {
                            const next = {
                              ...p,
                              materials: { ...p.materials, cover },
                            };
                            return {
                              ...next,
                              bars:
                                p.layoutConfig.mode === 'manual'
                                  ? p.bars
                                  : generateBarsFromConfig(next),
                            };
                          });
                        }}
                        className={`${inputCellCls} text-right`}
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      Tie / Spiral Size
                    </td>
                    <td className="px-2 py-1">
                      <select
                        value={input.materials.tieDiameter}
                        onChange={(e) => {
                          const td = parseFloat(e.target.value);
                          onUpdateInput((p) => {
                            const next = {
                              ...p,
                              materials: { ...p.materials, tieDiameter: td },
                            };
                            return {
                              ...next,
                              bars:
                                p.layoutConfig.mode === 'manual'
                                  ? p.bars
                                  : generateBarsFromConfig(next),
                            };
                          });
                        }}
                        className={textCellCls}
                      >
                        {tieOptions.map((t) => (
                          <option key={t.label} value={t.diameter}>
                            {t.label} ({t.diameter} {u.sectionDim})
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                      Auto Calc: β1 / εcu
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>
                        {formatNum(pmDiagram.beta1, 3)} / 0.003
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Section Properties */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100">
                3. Section Properties · มิติและคุณสมบัติหน้าตัด
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {input.section.shape === 'circular' ? (
                    <tr>
                      <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                        Diameter D ({u.sectionDim})
                      </td>
                      <td className="px-2 py-1 w-36">
                        <input
                          type="number"
                          step={isSI ? 25 : 1}
                          value={input.section.diameter}
                          onChange={(e) =>
                            updateSection({ diameter: parseFloat(e.target.value) || 0 })
                          }
                          className={`${inputCellCls} text-right`}
                        />
                      </td>
                    </tr>
                  ) : (
                    <>
                      <tr>
                        <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                          Width b ({u.sectionDim}) [Z-dir]
                        </td>
                        <td className="px-2 py-1 w-36">
                          <input
                            type="number"
                            step={isSI ? 25 : 1}
                            value={input.section.b}
                            onChange={(e) =>
                              updateSection({ b: parseFloat(e.target.value) || 0 })
                            }
                            className={`${inputCellCls} text-right`}
                          />
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                          Depth h ({u.sectionDim}) [Y-dir]
                        </td>
                        <td className="px-2 py-1">
                          <input
                            type="number"
                            step={isSI ? 25 : 1}
                            disabled={input.section.shape === 'square'}
                            value={input.section.h}
                            onChange={(e) =>
                              updateSection({ h: parseFloat(e.target.value) || 0 })
                            }
                            className={`${inputCellCls} text-right disabled:opacity-60`}
                          />
                        </td>
                      </tr>
                    </>
                  )}
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Gross Area Ag ({u.area})
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>{formatNum(sp.ag, 1)}</div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Steel Area Ast / ρg
                    </td>
                    <td className="px-2 py-1">
                      <div
                        className={`px-2 py-1 rounded border text-xs font-mono tabular-nums text-right ${
                          sp.rhoG < 0.01 || sp.rhoG > 0.08
                            ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                        }`}
                      >
                        {formatNum(sp.ast, 2)} ({formatNum(sp.rhoG * 100, 2)}%)
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Gross Iz / Iy ({u.inertia})
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>
                        {sp.iz > 1e6
                          ? `${formatNum(sp.iz / 1e6, 1)}e6 / ${formatNum(sp.iy / 1e6, 1)}e6`
                          : `${formatNum(sp.iz, 0)} / ${formatNum(sp.iy, 0)}`}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Steel Ise,z / Ise,y ({u.inertia})
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>
                        {sp.iseZ > 1e6
                          ? `${formatNum(sp.iseZ / 1e6, 1)}e6 / ${formatNum(sp.iseY / 1e6, 1)}e6`
                          : `${formatNum(sp.iseZ, 1)} / ${formatNum(sp.iseY, 1)}`}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Modular Ratio n = Es / Ec
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>{formatNum(sp.modularRatioN, 3)}</div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Transformed At ({u.area})
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>{formatNum(sp.transformedArea, 1)}</div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Transformed It,z / It,y
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>
                        {sp.transformedIz > 1e6
                          ? `${formatNum(sp.transformedIz / 1e6, 1)}e6 / ${formatNum(sp.transformedIy / 1e6, 1)}e6`
                          : `${formatNum(sp.transformedIz, 0)} / ${formatNum(sp.transformedIy, 0)}`}
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1 text-slate-500 dark:text-slate-400">
                      Radius of Gyration rz / ry
                    </td>
                    <td className="px-2 py-1">
                      <div className={calcCellCls}>
                        {formatNum(sp.rz, 2)} / {formatNum(sp.ry, 2)}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 4. Reinforcement Layout Editor & Bar Coordinate Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                4. Reinforcement Layout & Bar Coordinates · ตารางพิกัดเหล็กเสริม ({input.bars.length} bars)
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleGenerateBars()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0F294A] hover:bg-[#163A66] dark:bg-sky-700 text-white text-[11px] font-medium cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" />
                  Generate Bars
                </button>
                <button
                  type="button"
                  onClick={handleAddBar}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Add Bar
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteBar()}
                  disabled={input.bars.length === 0}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] hover:bg-rose-50 dark:hover:bg-rose-950/30 disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete Bar
                </button>
                <button
                  type="button"
                  onClick={handleRotate90}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCw className="w-3 h-3" />
                  Rotate 90°
                </button>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Reset
                </button>
              </div>
            </div>

            {/* Layout Mode Controls */}
            <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
              <label className="col-span-2 block">
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Layout Mode
                </span>
                <select
                  value={input.layoutConfig.mode}
                  onChange={(e) => {
                    const mode = e.target.value as LayoutMode;
                    const nextCfg = { ...input.layoutConfig, mode };
                    if (mode === 'manual') {
                      onUpdateInput((p) => ({ ...p, layoutConfig: nextCfg }));
                    } else {
                      handleGenerateBars(nextCfg);
                    }
                  }}
                  className={textCellCls}
                >
                  <option value="rectangular_perimeter">Rectangular Perimeter</option>
                  <option value="two_face">Two-face Symmetrical</option>
                  <option value="circular">Circular Ring</option>
                  <option value="unequal_spacing">Unequal Spacing</option>
                  <option value="layer_based">Layer-based Specification</option>
                  <option value="manual">Manual Coordinate Input</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                  Default Bar
                </span>
                <select
                  value={input.materials.barDiameter}
                  onChange={(e) => {
                    const d = parseFloat(e.target.value);
                    const opt =
                      barOptions.find((o) => Math.abs(o.diameter - d) < 0.01) ??
                      barOptions[0];
                    onUpdateInput((p) => {
                      const nextMat = {
                        ...p.materials,
                        barDiameter: opt.diameter,
                        barLabel: opt.label,
                      };
                      const nextDraft = { ...p, materials: nextMat };
                      return {
                        ...nextDraft,
                        bars:
                          p.layoutConfig.mode === 'manual'
                            ? p.bars
                            : generateBarsFromConfig(nextDraft),
                      };
                    });
                  }}
                  className={textCellCls}
                >
                  {barOptions.map((b) => (
                    <option key={b.label} value={b.diameter}>
                      {b.label} ({b.area} {u.area})
                    </option>
                  ))}
                </select>
              </label>

              {input.layoutConfig.mode === 'circular' ? (
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Ring Bars
                  </span>
                  <input
                    type="number"
                    min={4}
                    step={1}
                    value={input.layoutConfig.circularCount}
                    onChange={(e) => {
                      const cfg = {
                        ...input.layoutConfig,
                        circularCount: Math.max(4, parseInt(e.target.value, 10) || 6),
                      };
                      handleGenerateBars(cfg);
                    }}
                    className={`${inputCellCls} text-right`}
                  />
                </label>
              ) : input.layoutConfig.mode === 'layer_based' ? (
                <label className="col-span-3 block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Layer Spec (count@Y, ...)
                  </span>
                  <input
                    type="text"
                    value={input.layoutConfig.layerSpec}
                    onChange={(e) =>
                      onUpdateInput((p) => ({
                        ...p,
                        layoutConfig: { ...p.layoutConfig, layerSpec: e.target.value },
                      }))
                    }
                    className={inputCellCls}
                  />
                </label>
              ) : input.layoutConfig.mode === 'unequal_spacing' ? (
                <label className="col-span-3 block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Y-Levels ({u.sectionDim}, comma separated)
                  </span>
                  <input
                    type="text"
                    value={input.layoutConfig.unequalEdgeOffsets}
                    onChange={(e) =>
                      onUpdateInput((p) => ({
                        ...p,
                        layoutConfig: {
                          ...p.layoutConfig,
                          unequalEdgeOffsets: e.target.value,
                        },
                      }))
                    }
                    className={inputCellCls}
                  />
                </label>
              ) : (
                <>
                  <label className="block">
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                      Top / Bot
                    </span>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min={2}
                        value={input.layoutConfig.barsTop}
                        onChange={(e) => {
                          const cfg = {
                            ...input.layoutConfig,
                            barsTop: Math.max(2, parseInt(e.target.value, 10) || 2),
                          };
                          handleGenerateBars(cfg);
                        }}
                        className={`${inputCellCls} text-right`}
                      />
                      <input
                        type="number"
                        min={2}
                        value={input.layoutConfig.barsBottom}
                        onChange={(e) => {
                          const cfg = {
                            ...input.layoutConfig,
                            barsBottom: Math.max(2, parseInt(e.target.value, 10) || 2),
                          };
                          handleGenerateBars(cfg);
                        }}
                        className={`${inputCellCls} text-right`}
                      />
                    </div>
                  </label>
                  <label className="col-span-2 block">
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                      Side Mid Bars (Left / Right)
                    </span>
                    <div className="flex gap-1">
                      <input
                        type="number"
                        min={0}
                        disabled={input.layoutConfig.mode === 'two_face'}
                        value={input.layoutConfig.barsLeft}
                        onChange={(e) => {
                          const cfg = {
                            ...input.layoutConfig,
                            barsLeft: Math.max(0, parseInt(e.target.value, 10) || 0),
                          };
                          handleGenerateBars(cfg);
                        }}
                        className={`${inputCellCls} text-right disabled:opacity-40`}
                      />
                      <input
                        type="number"
                        min={0}
                        disabled={input.layoutConfig.mode === 'two_face'}
                        value={input.layoutConfig.barsRight}
                        onChange={(e) => {
                          const cfg = {
                            ...input.layoutConfig,
                            barsRight: Math.max(0, parseInt(e.target.value, 10) || 0),
                          };
                          handleGenerateBars(cfg);
                        }}
                        className={`${inputCellCls} text-right disabled:opacity-40`}
                      />
                    </div>
                  </label>
                </>
              )}
            </div>

            {/* Bar Coordinate Spreadsheet Table */}
            <div className="overflow-x-auto max-h-[250px]">
              <table className="w-full text-xs text-left">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-1.5 px-2.5">Bar No.</th>
                    <th className="py-1.5 px-2 text-right">Diameter ({u.sectionDim})</th>
                    <th className="py-1.5 px-2 text-right">As ({u.area})</th>
                    <th className="py-1.5 px-2 text-right">Y ({u.sectionDim})</th>
                    <th className="py-1.5 px-2 text-right">Z ({u.sectionDim})</th>
                    <th className="py-1.5 px-2 text-center">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {input.bars.map((bar) => (
                    <tr
                      key={bar.id}
                      onClick={() => setSelectedBarId(bar.id)}
                      className={`cursor-pointer ${
                        selectedBarId === bar.id
                          ? 'bg-sky-50/70 dark:bg-sky-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-1 px-2.5 font-semibold">#{bar.barNo}</td>
                      <td className="py-1 px-1.5">
                        <input
                          type="number"
                          step={isSI ? 1 : 0.05}
                          value={bar.diameter}
                          onChange={(e) => {
                            const d = parseFloat(e.target.value) || 0;
                            handleUpdateBar(bar.id, {
                              diameter: d,
                              area: roundTo(barAreaFromDiameter(d, input.unitSystem), 4),
                            });
                          }}
                          className={`${inputCellCls} text-right`}
                        />
                      </td>
                      <td className="py-1 px-1.5">
                        <input
                          type="number"
                          step={isSI ? 5 : 0.01}
                          value={bar.area}
                          onChange={(e) =>
                            handleUpdateBar(bar.id, {
                              area: parseFloat(e.target.value) || 0,
                            })
                          }
                          className={`${inputCellCls} text-right`}
                        />
                      </td>
                      <td className="py-1 px-1.5">
                        <input
                          type="number"
                          step={isSI ? 5 : 0.1}
                          value={bar.y}
                          onChange={(e) =>
                            handleUpdateBar(bar.id, {
                              y: parseFloat(e.target.value) || 0,
                            })
                          }
                          className={`${inputCellCls} text-right`}
                        />
                      </td>
                      <td className="py-1 px-1.5">
                        <input
                          type="number"
                          step={isSI ? 5 : 0.1}
                          value={bar.z}
                          onChange={(e) =>
                            handleUpdateBar(bar.id, {
                              z: parseFloat(e.target.value) || 0,
                            })
                          }
                          className={`${inputCellCls} text-right`}
                        />
                      </td>
                      <td className="py-1 px-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteBar(bar.id);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          aria-label={`Delete bar ${bar.barNo}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {sp.rebarIssues.length > 0 && (
              <div className="px-3 py-2 bg-amber-50/80 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-800 space-y-1">
                {sp.rebarIssues.slice(0, 4).map((ri, i) => (
                  <div
                    key={i}
                    className={`text-[11px] flex items-center gap-1.5 ${
                      ri.severity === 'error'
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{ri.message}</span>
                  </div>
                ))}
                {sp.rebarIssues.length > 4 && (
                  <div className="text-[11px] text-amber-700 dark:text-amber-400">
                    +{sp.rebarIssues.length - 4} more rebar geometry warnings
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. Structural Geometry (Active when Column Stability Analysis) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                5. Structural Geometry & Frame · ความยาวเสาและจุดต่อโครงสร้าง
              </span>
              {input.analysisType === 'section_only' ? (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateInput((p) => ({ ...p, analysisType: 'column_stability' }))
                  }
                  className="text-[11px] text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Enable Stability Mode
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab('slenderness')}
                  className="text-[11px] text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Open Slenderness Details →
                </button>
              )}
            </div>

            {input.analysisType === 'section_only' ? (
              <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                กำลังวิเคราะห์ในโหมด <strong>Section Capacity Only</strong> (ตรวจสอบกำลังหน้าตัดโดยตรงจาก Pu, Muy, Muz) — เปลี่ยนเป็น <em>Column Stability Analysis</em> ด้านบนหากต้องการตรวจสอบความชะลูด (klu/r) และ Moment Magnification
              </div>
            ) : (
              <div className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Story Height lc ({u.length})
                  </span>
                  <input
                    type="number"
                    step="0.1"
                    value={input.structural.lc}
                    onChange={(e) =>
                      onUpdateInput((p) => ({
                        ...p,
                        structural: {
                          ...p.structural,
                          lc: parseFloat(e.target.value) || 0,
                        },
                      }))
                    }
                    className={`${inputCellCls} text-right`}
                  />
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
                    className={`${inputCellCls} text-right`}
                  />
                </label>
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Top Joint / Bottom Joint
                  </span>
                  <div className="flex gap-1">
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
                      className={textCellCls}
                    >
                      <option value="frame">Frame</option>
                      <option value="fixed">Fixed</option>
                      <option value="pinned">Pinned</option>
                      <option value="manual">Manual ψ</option>
                    </select>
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
                      className={textCellCls}
                    >
                      <option value="frame">Frame</option>
                      <option value="fixed">Fixed</option>
                      <option value="pinned">Pinned</option>
                      <option value="manual">Manual ψ</option>
                    </select>
                  </div>
                </label>
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    EI Stiffness Method
                  </span>
                  <select
                    value={input.eiMethod}
                    onChange={(e) =>
                      onUpdateInput((p) => ({
                        ...p,
                        eiMethod: e.target.value as EIMethod,
                      }))
                    }
                    className={textCellCls}
                  >
                    <option value="auto">Auto (ACI 6.6.4.4.4)</option>
                    <option value="a_04EcIg">(a) 0.4 Ec Ig</option>
                    <option value="b_02EcIg_EsIse">(b) 0.2 Ec Ig + Es Ise</option>
                    <option value="c_EcI">(c) Ec I (Exact)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Beam b × h ({u.sectionDim})
                  </span>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      value={input.structural.beamWidth}
                      onChange={(e) =>
                        onUpdateInput((p) => ({
                          ...p,
                          structural: {
                            ...p.structural,
                            beamWidth: parseFloat(e.target.value) || 0,
                          },
                        }))
                      }
                      className={`${inputCellCls} text-right`}
                    />
                    <input
                      type="number"
                      value={input.structural.beamDepth}
                      onChange={(e) =>
                        onUpdateInput((p) => ({
                          ...p,
                          structural: {
                            ...p.structural,
                            beamDepth: parseFloat(e.target.value) || 0,
                          },
                        }))
                      }
                      className={`${inputCellCls} text-right`}
                    />
                  </div>
                </label>
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Beam Span ({u.length})
                  </span>
                  <input
                    type="number"
                    step="0.2"
                    value={input.structural.beamSpan}
                    onChange={(e) =>
                      onUpdateInput((p) => ({
                        ...p,
                        structural: {
                          ...p.structural,
                          beamSpan: parseFloat(e.target.value) || 0,
                        },
                      }))
                    }
                    className={`${inputCellCls} text-right`}
                  />
                </label>
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Drift Δo ({u.sectionDim}) / Vus ({u.force})
                  </span>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      step="0.1"
                      value={input.structural.deltaO}
                      onChange={(e) =>
                        onUpdateInput((p) => ({
                          ...p,
                          structural: {
                            ...p.structural,
                            deltaO: parseFloat(e.target.value) || 0,
                          },
                        }))
                      }
                      className={`${inputCellCls} text-right`}
                    />
                    <input
                      type="number"
                      step="5"
                      value={input.structural.vus}
                      onChange={(e) =>
                        onUpdateInput((p) => ({
                          ...p,
                          structural: {
                            ...p.structural,
                            vus: parseFloat(e.target.value) || 0,
                          },
                        }))
                      }
                      className={`${inputCellCls} text-right`}
                    />
                  </div>
                </label>
                <label className="block">
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                    Curvature / Calc k
                  </span>
                  <div className="flex gap-1 items-center">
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
                      className={textCellCls}
                    >
                      <option value="auto">Auto</option>
                      <option value="single">Single</option>
                      <option value="double">Double</option>
                    </select>
                    <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px] shrink-0">
                      k={formatNum(slenderness.k, 3)}
                    </span>
                  </div>
                </label>
              </div>
            )}
          </div>

          {/* 6. Load Input (Mode A: Direct Factored Loads / Mode B: Load Case Analysis) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                6. Load Input · แรงกระทำในการออกแบบ
              </span>
              <div className="flex items-center p-0.5 rounded bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateInput((p) => ({ ...p, loadInputMode: 'direct' as LoadInputMode }))
                  }
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                    input.loadInputMode === 'direct'
                      ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Mode A: Direct Factored
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateInput((p) => ({
                      ...p,
                      loadInputMode: 'load_cases' as LoadInputMode,
                    }))
                  }
                  className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                    input.loadInputMode === 'load_cases'
                      ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Mode B: Load Cases (D/L/W)
                </button>
              </div>
            </div>

            {input.loadInputMode === 'direct' ? (
              <div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-1.5 px-2.5 text-center">Use</th>
                        <th className="py-1.5 px-2">Load ID</th>
                        <th className="py-1.5 px-2 text-right">Pu ({u.force})</th>
                        <th className="py-1.5 px-2 text-right">Muy ({u.moment})</th>
                        <th className="py-1.5 px-2 text-right">Muz ({u.moment})</th>
                        <th className="py-1.5 px-2 text-center">2nd-Order Incl.</th>
                        <th className="py-1.5 px-2 text-center">Del</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {input.directLoads.map((dl) => (
                        <tr key={dl.id}>
                          <td className="py-1 px-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={dl.active}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  directLoads: p.directLoads.map((r) =>
                                    r.id === dl.id ? { ...r, active: e.target.checked } : r
                                  ),
                                }))
                              }
                            />
                          </td>
                          <td className="py-1 px-1.5">
                            <input
                              type="text"
                              value={dl.loadId}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  directLoads: p.directLoads.map((r) =>
                                    r.id === dl.id ? { ...r, loadId: e.target.value } : r
                                  ),
                                }))
                              }
                              className={textCellCls}
                            />
                          </td>
                          <td className="py-1 px-1.5">
                            <input
                              type="number"
                              step={isSI ? 10 : 5}
                              value={dl.pu}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  directLoads: p.directLoads.map((r) =>
                                    r.id === dl.id
                                      ? { ...r, pu: parseFloat(e.target.value) || 0 }
                                      : r
                                  ),
                                }))
                              }
                              className={`${inputCellCls} text-right`}
                            />
                          </td>
                          <td className="py-1 px-1.5">
                            <input
                              type="number"
                              step={isSI ? 5 : 2}
                              value={dl.muy}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  directLoads: p.directLoads.map((r) =>
                                    r.id === dl.id
                                      ? { ...r, muy: parseFloat(e.target.value) || 0 }
                                      : r
                                  ),
                                }))
                              }
                              className={`${inputCellCls} text-right`}
                            />
                          </td>
                          <td className="py-1 px-1.5">
                            <input
                              type="number"
                              step={isSI ? 5 : 2}
                              value={dl.muz}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  directLoads: p.directLoads.map((r) =>
                                    r.id === dl.id
                                      ? { ...r, muz: parseFloat(e.target.value) || 0 }
                                      : r
                                  ),
                                }))
                              }
                              className={`${inputCellCls} text-right`}
                            />
                          </td>
                          <td className="py-1 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={dl.includesSecondOrder}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  directLoads: p.directLoads.map((r) =>
                                    r.id === dl.id
                                      ? { ...r, includesSecondOrder: e.target.checked }
                                      : r
                                  ),
                                }))
                              }
                            />
                          </td>
                          <td className="py-1 px-2 text-center">
                            <button
                              type="button"
                              disabled={input.directLoads.length <= 1}
                              onClick={() =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  directLoads: p.directLoads.filter((r) => r.id !== dl.id),
                                }))
                              }
                              className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    หมายเหตุ: เมื่อเลือก "2nd-Order Incl." ระบบจะไม่ขยายโมเมนต์ซ้ำ
                  </span>
                  <button
                    type="button"
                    onClick={handleAddDirectLoad}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Load Row
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 p-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-1.5 px-2">Load Case</th>
                        <th className="py-1.5 px-2 text-right">P ({u.force})</th>
                        <th className="py-1.5 px-2 text-right">Mtop ({u.moment})</th>
                        <th className="py-1.5 px-2 text-right">Mbot ({u.moment})</th>
                        <th className="py-1.5 px-2 text-right">V ({u.force})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                      {input.loadCases.map((lc) => (
                        <tr key={lc.id}>
                          <td className="py-1 px-2 font-sans font-medium">{lc.name}</td>
                          <td className="py-1 px-1">
                            <input
                              type="number"
                              value={lc.axial}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  loadCases: p.loadCases.map((x) =>
                                    x.id === lc.id
                                      ? { ...x, axial: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                }))
                              }
                              className={`${inputCellCls} text-right`}
                            />
                          </td>
                          <td className="py-1 px-1">
                            <input
                              type="number"
                              value={lc.mTop}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  loadCases: p.loadCases.map((x) =>
                                    x.id === lc.id
                                      ? { ...x, mTop: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                }))
                              }
                              className={`${inputCellCls} text-right`}
                            />
                          </td>
                          <td className="py-1 px-1">
                            <input
                              type="number"
                              value={lc.mBot}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  loadCases: p.loadCases.map((x) =>
                                    x.id === lc.id
                                      ? { ...x, mBot: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                }))
                              }
                              className={`${inputCellCls} text-right`}
                            />
                          </td>
                          <td className="py-1 px-1">
                            <input
                              type="number"
                              value={lc.shear}
                              onChange={(e) =>
                                onUpdateInput((p) => ({
                                  ...p,
                                  loadCases: p.loadCases.map((x) =>
                                    x.id === lc.id
                                      ? { ...x, shear: parseFloat(e.target.value) || 0 }
                                      : x
                                  ),
                                }))
                              }
                              className={`${inputCellCls} text-right`}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Active Load Combinations */}
                <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  {input.loadCombinations.map((combo) => (
                    <label key={combo.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={combo.active}
                        onChange={(e) =>
                          onUpdateInput((p) => ({
                            ...p,
                            loadCombinations: p.loadCombinations.map((c) =>
                              c.id === combo.id ? { ...c, active: e.target.checked } : c
                            ),
                          }))
                        }
                      />
                      <span className="font-mono">{combo.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Dynamic Cross-Section + P-M Interaction + D/C Table */}
        <div className="xl:col-span-5 space-y-4">
          {/* Right Top: Dynamic Cross-Section with Y-Z axes */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                Cross-Section & Y–Z Axes · รูปหน้าตัดเสา
              </span>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showBarNumbers}
                  onChange={(e) => setShowBarNumbers(e.target.checked)}
                />
                <span>Bar No.</span>
              </label>
            </div>
            <div className="p-3">
              <DynamicSectionSVG
                input={input}
                bars={input.bars}
                rebarIssues={sp.rebarIssues}
                axis={chartAxis}
                showBarNumbers={showBarNumbers}
              />
            </div>
            <div className="grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
              <div className="p-2 text-center">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">φPn,max</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatNum(pmDiagram.phiPnMax, 1)} {u.force}
                </div>
              </div>
              <div className="p-2 text-center">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Balanced φMnb</div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatNum(pmDiagram.balancedPoint.phiMn, 1)} {u.moment}
                </div>
              </div>
              <div className="p-2 text-center">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Governing D/C</div>
                <div
                  className={`font-bold ${
                    pmDiagram.overallPass && !isCustomSection
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {isCustomSection ? 'N/A' : formatNum(pmDiagram.maxUtilization, 3)}
                </div>
              </div>
            </div>
          </div>

          {/* Right Bottom: P-M Interaction Diagram + Demand/Capacity Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-3 py-2 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                P–M Interaction Diagram ({chartAxis === 'z' ? 'Z-Axis' : 'Y-Axis'})
              </span>
              <div className="flex items-center gap-2">
                <div className="flex p-0.5 rounded bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setChartAxis('z')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      chartAxis === 'z'
                        ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Z-Axis
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartAxis('y')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      chartAxis === 'y'
                        ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Y-Axis
                  </button>
                </div>
                <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showNegCurve}
                    onChange={(e) => setShowNegCurve(e.target.checked)}
                  />
                  <span>±M</span>
                </label>
              </div>
            </div>

            <div className="p-2">
              <PMChart
                pm={pmDiagram}
                unitSystem={input.unitSystem}
                axis={chartAxis}
                showNegativeBranch={showNegCurve}
                height={310}
                darkMode={settings.themeMode === 'dark'}
              />
            </div>

            {/* Demand / Capacity Table */}
            <div className="border-t border-slate-200 dark:border-slate-800">
              <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                <span>Demand / Capacity Table (ShortCol Style)</span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('interaction')}
                  className="text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                >
                  Inspect Curve →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="py-1.5 px-2">Load ID</th>
                      <th className="py-1.5 px-1.5 text-right">Pu ({u.force})</th>
                      <th className="py-1.5 px-1.5 text-right">Muy</th>
                      <th className="py-1.5 px-1.5 text-right">Muz</th>
                      <th className="py-1.5 px-1.5 text-right">φMny</th>
                      <th className="py-1.5 px-1.5 text-right">φMnz</th>
                      <th className="py-1.5 px-1.5 text-right">D/C</th>
                      <th className="py-1.5 px-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    {pmDiagram.demandCapacityRows.map((row) => (
                      <tr key={row.loadId}>
                        <td className="py-1.5 px-2 font-sans font-medium truncate max-w-[110px]">
                          {row.label}
                        </td>
                        <td className="py-1.5 px-1.5 text-right">{formatNum(row.pu, dec)}</td>
                        <td className="py-1.5 px-1.5 text-right">{formatNum(row.muy, 1)}</td>
                        <td className="py-1.5 px-1.5 text-right">{formatNum(row.muz, 1)}</td>
                        <td className="py-1.5 px-1.5 text-right">{formatNum(row.phiMnyAtPu, 1)}</td>
                        <td className="py-1.5 px-1.5 text-right">{formatNum(row.phiMnzAtPu, 1)}</td>
                        <td className="py-1.5 px-1.5 text-right font-semibold">
                          {row.isUnstable ? 'UNSTABLE' : formatNum(row.dcRatio, 3)}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          {row.status === 'PASS' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              PASS
                            </span>
                          ) : row.status === 'NOT_IMPLEMENTED' ? (
                            <span className="text-amber-700 dark:text-amber-400 font-semibold">
                              N/A
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400 font-semibold">
                              <XCircle className="w-3 h-3" />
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
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: Design Warnings & Summary Calculation Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Design Summary & Warnings · สรุปผลการออกแบบและคำเตือน
          </h3>
          <div className={`px-3 py-2 rounded border text-xs font-medium ${statusTone}`}>
            {result.summaryReasons.map((r, i) => (
              <div key={i}>{r}</div>
            ))}
          </div>
          {result.validationIssues.length > 0 && (
            <ul className="space-y-1 text-xs">
              {result.validationIssues.map((v, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-1.5 ${
                    v.severity === 'error'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    {v.messageTh} {v.aciRef ? `(${v.aciRef})` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
            หมายเหตุ: ผลการวิเคราะห์ใช้สำหรับงานวิศวกรรมและการศึกษาตาม ACI 318-19 ต้องได้รับการตรวจสอบและลงนามโดยวิศวกรผู้มีใบอนุญาตก่อนนำไปใช้ก่อสร้างจริง
          </div>
        </div>

        <div className="lg:col-span-7">
          <CalculationStepList
            steps={[...result.pmDiagram.steps.slice(0, 4), ...result.biaxial.steps, ...result.crackControl.steps.slice(0, 1)]}
            title="Key Calculation Steps (ดูรายละเอียดทั้งหมดได้ที่แท็บ 6. Calculations)"
          />
        </div>
      </div>
    </div>
  );
};
