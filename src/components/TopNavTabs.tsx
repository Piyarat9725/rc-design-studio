import React, { useRef } from 'react';
import { Sun, Moon, Download, Upload, Building2 } from 'lucide-react';
import {
  AppSettings,
  DesignInput,
  DesignMode,
  PresetId,
  TopTabId,
  UnitSystem,
} from '../types/engineering';
import { PRESET_LIST } from '../data/presets';

export const TOP_TABS: Array<{ id: TopTabId; labelEn: string; labelTh: string }> = [
  { id: 'main-input', labelEn: '1. Main Input', labelTh: 'หน้ากรอกข้อมูลหลัก' },
  { id: 'slenderness', labelEn: '2. Slenderness Analysis', labelTh: 'ความชะลูด' },
  { id: 'interaction', labelEn: '3. Interaction Diagram', labelTh: 'กราฟ P–M' },
  { id: 'biaxial', labelEn: '4. Biaxial Bending', labelTh: 'ดัดสองแกน' },
  { id: 'crack-control', labelEn: '5. Crack Control', labelTh: 'ควบคุมรอยร้าว' },
  { id: 'calculations', labelEn: '6. Calculations', labelTh: 'ขั้นตอนคำนวณ' },
  { id: 'optimization', labelEn: '7. Optimization', labelTh: 'หาหน้าตัดเหมาะสม' },
  { id: 'verification', labelEn: '8. Verification', labelTh: 'ทวนสอบมาตรฐาน' },
  { id: 'report', labelEn: '9. Report', labelTh: 'รายงาน A4' },
  { id: 'settings', labelEn: '10. Settings', labelTh: 'ตั้งค่า' },
  { id: 'about', labelEn: '11. About Us', labelTh: 'เกี่ยวกับเว็บไซต์' },
];

interface Props {
  activeTab: TopTabId;
  onSelectTab: (tab: TopTabId) => void;
  input: DesignInput;
  settings: AppSettings;
  onSelectPreset: (id: PresetId) => void;
  onChangeUnit: (unit: UnitSystem) => void;
  onChangeDesignMode: (mode: DesignMode) => void;
  onToggleTheme: () => void;
  onImportProject: (imported: DesignInput) => void;
}

export const TopNavTabs: React.FC<Props> = ({
  activeTab,
  onSelectTab,
  input,
  settings,
  onSelectPreset,
  onChangeUnit,
  onChangeDesignMode,
  onToggleTheme,
  onImportProject,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(input, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(input.columnId || 'column').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`;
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
        if (parsed && parsed.section && parsed.materials) {
          onImportProject(parsed);
        }
      } catch {
        // Ignore malformed JSON
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="no-print sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
      {/* Row 1: Brand + Global Engineering Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          {settings.customLogoUrl ? (
            <img
              src={settings.customLogoUrl}
              alt="Logo"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded bg-[#0F294A] dark:bg-sky-800 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
          )}
          <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {settings.siteName || 'RC DESIGN STUDIO'}
          </span>
          <span className="hidden md:inline text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
            · ACI 318-19 Engineering Calculation Worksheet
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Preset selector */}
          <select
            value={input.presetId}
            onChange={(e) => onSelectPreset(e.target.value as PresetId)}
            aria-label="Select Preset"
            className="rounded border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 px-2.5 py-1 text-xs font-medium text-slate-900 dark:text-slate-100 max-w-[210px]"
          >
            {PRESET_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                {p.labelEn}
              </option>
            ))}
          </select>

          {/* Design Code / Mode */}
          <select
            value={input.designMode}
            onChange={(e) => onChangeDesignMode(e.target.value as DesignMode)}
            aria-label="Design Code Mode"
            className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            <option value="ACI_318_19">ACI 318-19 (Primary)</option>
            <option value="CLASSROOM_BENCHMARK">Legacy ACI 318-11/Bench</option>
          </select>

          {/* SI / US Unit toggle */}
          <div className="flex items-center p-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onChangeUnit('SI')}
              className={`px-2 py-0.5 text-xs font-mono font-medium rounded cursor-pointer ${
                input.unitSystem === 'SI'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              SI
            </button>
            <button
              type="button"
              onClick={() => onChangeUnit('US')}
              className={`px-2 py-0.5 text-xs font-mono font-medium rounded cursor-pointer ${
                input.unitSystem === 'US'
                  ? 'bg-[#0F294A] text-white dark:bg-sky-700'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              US
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Save Project JSON"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Open Project JSON"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Open</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJSON}
            className="hidden"
          />

          <button
            type="button"
            onClick={onToggleTheme}
            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Toggle Light/Dark Mode"
          >
            {settings.themeMode === 'dark' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : (
              <Moon className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Row 2: 10 Horizontal Navigation Tabs */}
      <nav
        className="flex items-center gap-1 px-4 sm:px-6 overflow-x-auto bg-slate-50/80 dark:bg-slate-950/60"
        aria-label="Worksheet Tabs"
      >
        {TOP_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'border-[#0F294A] dark:border-sky-400 text-[#0F294A] dark:text-sky-300 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              {tab.labelEn}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
