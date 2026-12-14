import React, { useMemo, useState } from 'react';
import { RefreshCw, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { DesignInput, DesignMode } from '../types/engineering';
import { ACI_CODE_DIFFERENCES, runVerificationSuite } from '../engine/verification';

interface Props {
  input: DesignInput;
  onChangeDesignMode: (mode: DesignMode) => void;
}

export const VerificationView: React.FC<Props> = ({
  input,
  onChangeDesignMode,
}) => {
  const [runCount, setRunCount] = useState(1);

  const testResults = useMemo(() => {
    void runCount;
    return runVerificationSuite();
  }, [runCount]);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Mode Switch */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Verification & Validation · ทวนสอบความถูกต้องด้วย Calculation Engine จริง (T1–T6)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            แยกโหมด ACI 318-19 Design Mode ออกจาก Legacy ACI 318-11 / Classroom Benchmark Mode อย่างชัดเจน ไม่มีผลลัพธ์ที่กำหนดล่วงหน้า
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center p-1 rounded-md bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => onChangeDesignMode('ACI_318_19')}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                input.designMode === 'ACI_318_19'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              ACI 318-19 Design Mode
            </button>
            <button
              type="button"
              onClick={() => onChangeDesignMode('CLASSROOM_BENCHMARK')}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer ${
                input.designMode === 'CLASSROOM_BENCHMARK'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Legacy ACI 318-11 / Benchmark
            </button>
          </div>

          <button
            type="button"
            onClick={() => setRunCount((c) => c + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Re-run T1–T6</span>
          </button>
        </div>
      </div>

      {/* T1–T6 Suite Results */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Automated Benchmark Test Suite (T1–T6)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Test Case</th>
                <th className="py-2.5 px-3">Expected Value</th>
                <th className="py-2.5 px-3">Calculated Value (Live Engine)</th>
                <th className="py-2.5 px-3 text-right">Error (%)</th>
                <th className="py-2.5 px-4 text-right">Test Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {testResults.map((t) => (
                <tr key={t.id} className="align-top">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {t.titleTh}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {t.description}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      {t.details}
                    </div>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                    {t.expectedValue}
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-900 dark:text-slate-100">
                    {t.calculatedValue}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {t.percentError !== null
                      ? `${t.percentError.toFixed(4)}% (≤ ${t.tolerancePercent}%)`
                      : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono">
                    {t.status === 'PASS' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        PASS
                      </span>
                    ) : t.status === 'WARN_VERIFIED' ? (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        GUARD VERIFIED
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

      {/* ACI 318-19 vs Legacy ACI Differences */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            ACI 318-19 vs Legacy ACI Standards · ความแตกต่างระหว่างมาตรฐาน ACI 318-19 และมาตรฐานเดิม
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 px-4">Topic / หัวข้อ</th>
                <th className="py-2.5 px-3">ACI 318-19 (Used in Engine)</th>
                <th className="py-2.5 px-3">Legacy ACI 318-14 / Earlier</th>
                <th className="py-2.5 px-4">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ACI_CODE_DIFFERENCES.map((item, idx) => (
                <tr key={idx} className="align-top">
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                    <div>{item.topicTh}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.topicEn}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                    {item.aci318_19}
                  </td>
                  <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                    {item.legacyAci}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {item.ref}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
