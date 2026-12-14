import React from 'react';

interface NumberFieldProps {
  label: string;
  subLabel?: string;
  value: number;
  unit?: string;
  step?: number | 'any';
  min?: number;
  max?: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}

export const NumberField: React.FC<NumberFieldProps> = ({
  label,
  subLabel,
  value,
  unit,
  step = 'any',
  min,
  max,
  disabled = false,
  onChange,
}) => {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
          {label}
        </span>
        {subLabel && (
          <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {subLabel}
          </span>
        )}
      </div>
      <div className="relative flex items-center">
        <input
          type="number"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          className={`w-full rounded-md border px-3 py-2 text-sm font-mono tabular-nums transition-colors focus:outline-none focus:ring-2 focus:ring-sky-700/30 ${
            unit ? 'pr-14' : ''
          } ${
            disabled
              ? 'bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed'
              : 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600'
          }`}
        />
        {unit && (
          <span className="absolute right-3 text-xs font-mono text-slate-400 dark:text-slate-500 pointer-events-none">
            {unit}
          </span>
        )}
      </div>
    </label>
  );
};

interface SelectFieldProps<T extends string> {
  label: string;
  subLabel?: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (val: T) => void;
}

export function SelectField<T extends string>({
  label,
  subLabel,
  value,
  options,
  onChange,
}: SelectFieldProps<T>) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between gap-2 mb-1">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
          {label}
        </span>
        {subLabel && (
          <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
            {subLabel}
          </span>
        )}
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-700/30"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
