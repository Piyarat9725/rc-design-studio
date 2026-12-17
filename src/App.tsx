import { useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  DesignInput,
  OptimizationCandidate,
  PresetId,
  TopTabId,
  UnitSystem,
} from './types/engineering';
import { DEFAULT_APP_SETTINGS, getPresetInput } from './data/presets';
import { runDesignAnalysis } from './engine/calculator';
import { generateBarsFromConfig } from './engine/rebarLayout';
import { convertDesignInputUnits } from './engine/units';
import { TopNavTabs } from './components/TopNavTabs';
import { Footer } from './components/Footer';
import { MainInputWorksheet } from './views/MainInputWorksheet';
import { SlendernessView } from './views/SlendernessView';
import { InteractionDiagramView } from './views/InteractionDiagramView';
import { BiaxialBendingView } from './views/BiaxialBendingView';
import { CrackControlView } from './views/CrackControlView';
import { CalculationsView } from './views/CalculationsView';
import { OptimizationView } from './views/OptimizationView';
import { VerificationView } from './views/VerificationView';
import { ReportView } from './views/ReportView';
import { SettingsView } from './views/SettingsView';
import { AboutUsView } from './views/AboutUsView';

const STORAGE_PROJECT_KEY = 'rc_design_studio_project_v2';
const STORAGE_SETTINGS_KEY = 'rc_design_studio_settings_v2';

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (raw) {
      return { ...DEFAULT_APP_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_APP_SETTINGS;
}

function isValidV2Input(parsed: unknown): parsed is DesignInput {
  if (!parsed || typeof parsed !== 'object') return false;
  const p = parsed as Partial<DesignInput>;
  return Boolean(
    p.section &&
      p.materials &&
      p.structural &&
      p.layoutConfig &&
      Array.isArray(p.bars) &&
      Array.isArray(p.directLoads) &&
      Array.isArray(p.loadCases) &&
      Array.isArray(p.loadCombinations)
  );
}

function loadInitialInput(): DesignInput {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECT_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidV2Input(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return getPresetInput('shortcol_demo');
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadInitialSettings());
  const [input, setInput] = useState<DesignInput>(() => loadInitialInput());
  const [activeTab, setActiveTab] = useState<TopTabId>('main-input');

  useEffect(() => {
    const root = document.documentElement;
    if (settings.themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    document.title = `${settings.siteName || 'RC DESIGN STUDIO'} — ACI 318-19`;
  }, [settings.themeMode, settings.siteName]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROJECT_KEY, JSON.stringify(input));
    } catch {
      // Ignore quota errors
    }
  }, [input]);

  const result = useMemo(() => runDesignAnalysis(input), [input]);

  const handleSelectPreset = (presetId: PresetId) => {
    const preset = getPresetInput(presetId);
    setInput(preset);
  };

  const handleToggleUnit = (targetUnit: UnitSystem) => {
    setInput((prev) => convertDesignInputUnits(prev, targetUnit));
  };

  const handleToggleTheme = () => {
    setSettings((prev) => ({
      ...prev,
      themeMode: prev.themeMode === 'dark' ? 'light' : 'dark',
    }));
  };

  const handleApplyCandidate = (cand: OptimizationCandidate) => {
    setInput((prev) => {
      const nextShape =
        prev.section.shape === 'circular'
          ? 'circular'
          : Math.abs(cand.b - cand.h) < 1e-6
          ? 'square'
          : 'rectangular';
      const topBot = Math.max(
        2,
        Math.min(Math.floor(cand.numBars / 2), Math.ceil(cand.numBars / 4) + 1)
      );
      const rem = Math.max(0, cand.numBars - topBot * 2);
      const side = Math.floor(rem / 2);

      const nextLayout = {
        ...prev.layoutConfig,
        mode:
          nextShape === 'circular'
            ? ('circular' as const)
            : ('rectangular_perimeter' as const),
        barsTop: topBot,
        barsBottom: topBot,
        barsLeft: side,
        barsRight: rem - side,
        circularCount: cand.numBars,
      };

      const nextDraft: DesignInput = {
        ...prev,
        section: {
          shape: nextShape,
          b: cand.b,
          h: cand.h,
          diameter: cand.b,
        },
        layoutConfig: nextLayout,
        materials: {
          ...prev.materials,
          barDiameter: cand.barDiameter,
          barLabel: cand.barLabel,
          numBars: cand.numBars,
          useCustomLayers: false,
        },
      };

      return {
        ...nextDraft,
        bars: generateBarsFromConfig(nextDraft, nextLayout),
      };
    });
  };

  const handleImportProject = (imported: DesignInput) => {
    if (isValidV2Input(imported)) {
      setInput(imported);
    }
  };

  const handleResetAllData = () => {
    localStorage.removeItem(STORAGE_PROJECT_KEY);
    localStorage.removeItem(STORAGE_SETTINGS_KEY);
    setSettings(DEFAULT_APP_SETTINGS);
    setInput(getPresetInput('shortcol_demo'));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <TopNavTabs
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        input={input}
        settings={settings}
        onSelectPreset={handleSelectPreset}
        onChangeUnit={handleToggleUnit}
        onChangeDesignMode={(designMode) =>
          setInput((prev) => ({ ...prev, designMode }))
        }
        onToggleTheme={handleToggleTheme}
        onImportProject={handleImportProject}
      />

      <main className="flex-1 p-3 sm:p-5 max-w-[1600px] w-full mx-auto">
        {activeTab === 'main-input' && (
          <MainInputWorksheet
            input={input}
            result={result}
            settings={settings}
            onUpdateInput={setInput}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === 'slenderness' && (
          <SlendernessView
            input={input}
            result={result}
            settings={settings}
            onUpdateInput={setInput}
          />
        )}

        {activeTab === 'interaction' && (
          <InteractionDiagramView
            input={input}
            result={result}
            settings={settings}
          />
        )}

        {activeTab === 'biaxial' && (
          <BiaxialBendingView
            input={input}
            result={result}
            settings={settings}
            onEnableBiaxial={() =>
              setInput((p) => ({ ...p, bendingType: 'biaxial' }))
            }
          />
        )}

        {activeTab === 'crack-control' && (
          <CrackControlView
            input={input}
            result={result}
            settings={settings}
          />
        )}

        {activeTab === 'calculations' && (
          <CalculationsView
            input={input}
            result={result}
            settings={settings}
          />
        )}

        {activeTab === 'optimization' && (
          <OptimizationView
            key={input.unitSystem}
            input={input}
            onApplyCandidate={handleApplyCandidate}
          />
        )}

        {activeTab === 'verification' && (
          <VerificationView
            input={input}
            onChangeDesignMode={(designMode) =>
              setInput((prev) => ({ ...prev, designMode }))
            }
          />
        )}

        {activeTab === 'report' && (
          <ReportView
            input={input}
            result={result}
            settings={settings}
            onImportProject={handleImportProject}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={setSettings}
            onResetAllData={handleResetAllData}
          />
        )}

        {activeTab === 'about' && <AboutUsView />}
      </main>

      <Footer
        onOpenAboutUs={() => {
          setActiveTab('about');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    </div>
  );
}
