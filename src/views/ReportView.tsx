import React, { useRef } from 'react';
import { Printer, Download, Upload, FileSpreadsheet } from 'lucide-react';
import { AppSettings, DesignInput, DesignResult } from '../types/engineering';
import { formatNum, getUnitLabels } from '../engine/units';
import { getEffectiveDimensions } from '../engine/rebarLayout';
import { DynamicSectionSVG } from '../components/DynamicSectionSVG';
import { PMChart } from '../components/PMChart';

interface Props {
  input: DesignInput;
  result: DesignResult;
  settings: AppSettings;
  onImportProject: (imported: DesignInput) => void;
}

export const ReportView: React.FC<Props> = ({
  input,
  result,
  settings,
  onImportProject,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const u = getUnitLabels(input.unitSystem);
  const dec = settings.decimals;
  const { b, h, diameter } = getEffectiveDimensions(input);
  const {
    sectionProperties: sp,
    slenderness,
    magnification,
    pmDiagram,
    biaxial,
    crackControl,
  } = result;

  const allSteps = [
    ...slenderness.steps,
    ...magnification.steps,
    ...pmDiagram.steps,
    ...biaxial.steps,
    ...crackControl.steps,
  ];

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(input, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(input.columnId || input.projectName || 'rc-column')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as DesignInput;
        if (parsed && parsed.section && parsed.materials && parsed.structural) {
          onImportProject(parsed);
        }
      } catch {
        // Ignore invalid JSON silently
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCSV = () => {
    const rows: string[] = [];
    rows.push(`RC DESIGN STUDIO - ACI 318-19 Engineering Calculation Export`);
    rows.push(`Project,"${input.projectName}"`);
    rows.push(`Column ID,"${input.columnId}"`);
    rows.push(`Unit System,${input.unitSystem}`);
    rows.push(`Section,${input.section.shape === 'circular' ? `D=${diameter}` : `${b}x${h}`} ${u.sectionDim}`);
    rows.push(`k,${slenderness.k.toFixed(4)}`);
    rows.push(`klu/r,${slenderness.kluOverR.toFixed(2)}`);
    rows.push(`Q,${slenderness.stabilityIndexQ?.toFixed(4) ?? 'N/A'}`);
    rows.push('');
    rows.push(`Bar No.,Diameter (${u.sectionDim}),Area (${u.area}),Y (${u.sectionDim}),Z (${u.sectionDim})`);
    input.bars.forEach((bar) => {
      rows.push([bar.barNo, bar.diameter, bar.area, bar.y, bar.z].join(','));
    });
    rows.push('');
    rows.push(
      `Load ID,Pu (${u.force}),Muy (${u.moment}),Muz (${u.moment}),phiMny (${u.moment}),phiMnz (${u.moment}),D/C Ratio,Status`
    );
    pmDiagram.demandCapacityRows.forEach((r) => {
      rows.push(
        [
          `"${r.label}"`,
          r.pu.toFixed(2),
          r.muy.toFixed(2),
          r.muz.toFixed(2),
          r.phiMnyAtPu.toFixed(2),
          r.phiMnzAtPu.toFixed(2),
          r.dcRatio.toFixed(3),
          r.status,
        ].join(',')
      );
    });
    rows.push('');
    rows.push(
      `P-M Interaction Curve (${input.primaryAxis.toUpperCase()}-Axis),c (${u.sectionDim}),phi,Mn (${u.moment}),Pn (${u.force}),phiMn (${u.moment}),phiPn (${u.force})`
    );
    pmDiagram.curve.forEach((pt) => {
      rows.push(
        [
          'Curve',
          Number.isFinite(pt.c) ? pt.c.toFixed(2) : 'Inf',
          pt.phi.toFixed(3),
          pt.mn.toFixed(2),
          pt.pn.toFixed(2),
          pt.phiMn.toFixed(2),
          pt.phiPn.toFixed(2),
        ].join(',')
      );
    });

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rc-design-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Action Toolbar (Hidden in print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-4 max-w-[210mm] mx-auto">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            A4 Engineering Calculation Sheet & Data Export
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            รองรับการพิมพ์ลงกระดาษ A4, บันทึก PDF, ส่งออก CSV และเปิด/บันทึกไฟล์โครงการ JSON
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0F294A] hover:bg-[#163A66] dark:bg-sky-700 text-white text-xs font-medium cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save as PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Open JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJSON}
            className="hidden"
          />
        </div>
      </div>

      {/* A4 Calculation Sheet */}
      <div className="print-only-full max-w-[210mm] mx-auto bg-white text-slate-900 border border-slate-300 rounded-lg p-8 shadow-sm space-y-6">
        {/* Title Block */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#0F294A]">
          <div className="flex items-center gap-3">
            {settings.customLogoUrl && (
              <img
                src={settings.customLogoUrl}
                alt="Institution Logo"
                referrerPolicy="no-referrer"
                className="w-12 h-12 object-contain border border-slate-200 rounded"
              />
            )}
            <div>
              <h1 className="text-xl font-bold text-[#0F294A]">{settings.siteName}</h1>
              <div className="text-xs text-slate-600">{settings.institutionName}</div>
              <div className="text-xs text-slate-500">{settings.reportHeaderNote}</div>
            </div>
          </div>
          <div className="text-right text-xs space-y-0.5 font-mono">
            <div>
              <span className="text-slate-500">Project:</span>{' '}
              <span className="font-sans font-semibold">{input.projectName}</span>
            </div>
            <div>
              <span className="text-slate-500">Column ID:</span> {input.columnId}
            </div>
            <div>
              <span className="text-slate-500">Engineer / Checker:</span>{' '}
              <span className="font-sans">
                {input.designerName || settings.authorName} / {input.checkerName || '—'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Date:</span> {input.designDate} ·{' '}
              {input.designMode === 'ACI_318_19' ? 'ACI 318-19' : 'ACI 318-11 Bench'} ({input.unitSystem})
            </div>
          </div>
        </div>

        {/* 1. Section & Material Properties */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center print-break-inside-avoid">
          <div className="sm:col-span-5 border border-slate-200 rounded p-3">
            <DynamicSectionSVG
              input={input}
              bars={input.bars}
              rebarIssues={sp.rebarIssues}
              axis={input.primaryAxis}
              compact
            />
          </div>
          <div className="sm:col-span-7 space-y-2.5 text-xs">
            <h2 className="text-sm font-bold text-[#0F294A] border-b border-slate-200 pb-1">
              1. Material & Section Properties
            </h2>
            <div className="grid grid-cols-2 gap-y-1 gap-x-4 font-mono">
              <div>Shape: {input.section.shape} ({input.materials.tieType})</div>
              <div>
                Dim: {input.section.shape === 'circular' ? `D=${diameter}` : `${b} × ${h}`} {u.sectionDim}
              </div>
              <div>f′c: {formatNum(input.materials.fc, 1)} {u.stress}</div>
              <div>fy: {formatNum(input.materials.fy, 0)} {u.stress}</div>
              <div>Ec: {formatNum(input.materials.ec, 2)} {u.modulus}</div>
              <div>Es: {formatNum(input.materials.es, 0)} {u.modulus}</div>
              <div>Ag: {formatNum(sp.ag, 2)} {u.area}</div>
              <div>Ast / ρg: {formatNum(sp.ast, 2)} ({formatNum(sp.rhoG * 100, 2)}%)</div>
              <div>Iz / Iy: {formatNum(sp.iz, 1)} / {formatNum(sp.iy, 1)}</div>
              <div>Ise,z / Ise,y: {formatNum(sp.iseZ, 1)} / {formatNum(sp.iseY, 1)}</div>
              <div>rz / ry: {formatNum(sp.rz, 2)} / {formatNum(sp.ry, 2)} {u.sectionDim}</div>
              <div>Modular n: {formatNum(sp.modularRatioN, 3)}</div>
            </div>
          </div>
        </div>

        {/* 2. Bar Coordinates Table */}
        <div className="print-break-inside-avoid">
          <h2 className="text-sm font-bold text-[#0F294A] border-b border-slate-200 pb-1 mb-2">
            2. Reinforcement Bar Coordinates ({input.bars.length} Bars)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[0, Math.ceil(input.bars.length / 2)].map((start, halfIdx) => {
              const slice =
                halfIdx === 0
                  ? input.bars.slice(0, Math.ceil(input.bars.length / 2))
                  : input.bars.slice(Math.ceil(input.bars.length / 2));
              if (slice.length === 0) return null;
              return (
                <table key={halfIdx} className="w-full text-[11px] text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-y border-slate-300">
                      <th className="py-1 px-2">Bar</th>
                      <th className="py-1 px-2 text-right">Diam ({u.sectionDim})</th>
                      <th className="py-1 px-2 text-right">As ({u.area})</th>
                      <th className="py-1 px-2 text-right">Y</th>
                      <th className="py-1 px-2 text-right">Z</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                    {slice.map((bar) => (
                      <tr key={bar.id}>
                        <td className="py-1 px-2">#{bar.barNo}</td>
                        <td className="py-1 px-2 text-right">{formatNum(bar.diameter, 3)}</td>
                        <td className="py-1 px-2 text-right">{formatNum(bar.area, 3)}</td>
                        <td className="py-1 px-2 text-right">{formatNum(bar.y, 2)}</td>
                        <td className="py-1 px-2 text-right">{formatNum(bar.z, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              );
            })}
          </div>
        </div>

        {/* 3. Demand vs Capacity Summary Table */}
        <div className="print-break-inside-avoid">
          <h2 className="text-sm font-bold text-[#0F294A] border-b border-slate-200 pb-1 mb-2">
            3. Demand / Capacity Verification ({input.analysisType === 'section_only' ? 'Section Capacity Only' : 'Column Stability Analysis'})
          </h2>
          <table className="w-full text-[11px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300">
                <th className="py-1.5 px-2">Load ID</th>
                <th className="py-1.5 px-2 text-right">Pu ({u.force})</th>
                <th className="py-1.5 px-2 text-right">Muy ({u.moment})</th>
                <th className="py-1.5 px-2 text-right">Muz ({u.moment})</th>
                <th className="py-1.5 px-2 text-right">φMny</th>
                <th className="py-1.5 px-2 text-right">φMnz</th>
                <th className="py-1.5 px-2 text-right">D/C Ratio</th>
                <th className="py-1.5 px-2 text-right">Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {pmDiagram.demandCapacityRows.map((r) => (
                <tr key={r.loadId}>
                  <td className="py-1.5 px-2 font-sans">{r.label}</td>
                  <td className="py-1.5 px-2 text-right">{formatNum(r.pu, dec)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNum(r.muy, dec)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNum(r.muz, dec)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNum(r.phiMnyAtPu, dec)}</td>
                  <td className="py-1.5 px-2 text-right">{formatNum(r.phiMnzAtPu, dec)}</td>
                  <td className="py-1.5 px-2 text-right font-semibold">
                    {r.isUnstable ? 'UNSTABLE' : formatNum(r.dcRatio, 3)}
                  </td>
                  <td className="py-1.5 px-2 text-right font-semibold">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 4. P-M Interaction Diagram */}
        <div className="print-break-inside-avoid">
          <h2 className="text-sm font-bold text-[#0F294A] border-b border-slate-200 pb-1 mb-2">
            4. P–M Interaction Diagram ({input.primaryAxis.toUpperCase()}-Axis Strain Compatibility)
          </h2>
          <PMChart
            pm={pmDiagram}
            unitSystem={input.unitSystem}
            axis={input.primaryAxis}
            showNegativeBranch
            height={290}
            darkMode={false}
          />
        </div>

        {/* 5. Calculation Formulas */}
        {settings.reportIncludeSteps && (
          <div>
            <h2 className="text-sm font-bold text-[#0F294A] border-b border-slate-200 pb-1 mb-2">
              5. Calculation Formulas & Code Steps (ACI 318-19)
            </h2>
            <table className="w-full text-[11px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 border-y border-slate-300">
                  <th className="py-1.5 px-2">Parameter / Step</th>
                  <th className="py-1.5 px-2">Formula</th>
                  <th className="py-1.5 px-2 text-right">Result</th>
                  <th className="py-1.5 px-2 text-right">ACI Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {allSteps.map((s) => (
                  <tr key={s.id} className="print-break-inside-avoid">
                    <td className="py-1.5 px-2 font-medium">{s.titleEn}</td>
                    <td className="py-1.5 px-2 font-mono text-[10px]">{s.formula}</td>
                    <td className="py-1.5 px-2 text-right font-mono">
                      {s.result} {s.unit !== '—' ? s.unit : ''}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono text-[10px]">{s.aciRef}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 6. Design Conclusion */}
        <div className="border-t border-slate-300 pt-4 text-xs space-y-2 print-break-inside-avoid">
          <div className="font-bold text-[#0F294A]">
            6. Verification Conclusion:{' '}
            {result.overallStatus === 'verified'
              ? 'PASS (ผ่านเกณฑ์ ACI 318-19)'
              : result.overallStatus === 'not_implemented'
              ? 'NOT IMPLEMENTED'
              : 'FAIL / WARNING'}
          </div>
          <ul className="list-disc pl-5 text-slate-700 space-y-0.5">
            {result.summaryReasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
          {settings.reportIncludeReferences && (
            <div className="text-[11px] text-slate-500 pt-2">
              References: ACI Committee 318 (2019), Building Code Requirements for Structural Concrete (ACI 318-19) — Sections 5.3, 6.2.5, 6.6.3, 6.6.4, 10.6, 21.2.2, 22.2, 22.4, 24.3.2, 25.2.3.
            </div>
          )}
          <div className="text-[11px] text-slate-500 border-t border-slate-200 pt-2">
            Disclaimer: รายงานนี้สร้างขึ้นจากเครื่องมือเพื่อการศึกษาและการคำนวณวิเคราะห์เบื้องต้น ต้องได้รับการตรวจสอบและลงนามรับรองโดยวิศวกรผู้มีใบอนุญาตประกอบวิชาชีพก่อนนำไปใช้ก่อสร้างจริง
          </div>
        </div>
      </div>
    </div>
  );
};
