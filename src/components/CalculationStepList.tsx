import React, { useState } from 'react';
import { ChevronDown, ChevronRight, CheckCircle2, AlertTriangle, XCircle, Clock } from 'lucide-react';
import { CalculationStep, VerificationBadgeStatus } from '../types/engineering';

interface Props {
  steps: CalculationStep[];
  title?: string;
}

function StatusLabel({ status }: { status: VerificationBadgeStatus }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Verified
      </span>
    );
  }
  if (status === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="w-3.5 h-3.5" />
        Warning
      </span>
    );
  }
  if (status === 'pending_verification') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
        <Clock className="w-3.5 h-3.5" />
        รอตรวจสอบ
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
      <XCircle className="w-3.5 h-3.5" />
      Failed
    </span>
  );
}

export const CalculationStepList: React.FC<Props> = ({ steps, title }) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [allExpanded, setAllExpanded] = useState(false);

  const toggleAll = () => {
    const next = !allExpanded;
    setAllExpanded(next);
    const map: Record<string, boolean> = {};
    steps.forEach((s) => {
      map[s.id] = next;
    });
    setExpandedIds(map);
  };

  const toggleOne = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (steps.length === 0) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {title ?? 'รายละเอียดการคำนวณทีละขั้นตอน (Step-by-Step Calculation Details)'}
          </h3>
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="text-xs font-medium text-sky-800 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          {allExpanded ? 'ย่อทั้งหมด (Collapse All)' : 'ขยายทั้งหมด (Expand All)'}
        </button>
      </div>

      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {steps.map((step, idx) => {
          const isOpen = !!expandedIds[step.id];
          return (
            <div key={step.id} className="transition-colors">
              <button
                type="button"
                onClick={() => toggleOne(step.id)}
                className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-slate-400 shrink-0">
                    {isOpen ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {idx + 1}. {step.titleTh}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>{step.titleEn}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{step.aciRef}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {step.result}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {step.unit}
                    </div>
                  </div>
                  <StatusLabel status={step.status} />
                </div>
              </button>

              {isOpen && (
                <div className="px-11 pb-4 pt-1 space-y-2 text-xs bg-slate-50/50 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800/70">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400 mb-0.5">
                        สมการทางคณิตศาสตร์ (Formula)
                      </div>
                      <div className="font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5">
                        {step.formula}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400 mb-0.5">
                        การแทนค่า (Substitution)
                      </div>
                      <div className="font-mono text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2.5 py-1.5 break-all">
                        {step.substitution}
                      </div>
                    </div>
                  </div>
                  {step.note && (
                    <div className="text-slate-600 dark:text-slate-300 pt-1">
                      หมายเหตุ: {step.note}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
