import React, { useRef } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { AppSettings, FrameTypeChoice, UnitSystem } from '../types/engineering';
import { DEFAULT_APP_SETTINGS } from '../data/presets';
import { NumberField, SelectField } from '../components/EngineeringField';

interface Props {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onResetAllData: () => void;
}

export const SettingsView: React.FC<Props> = ({
  settings,
  onUpdateSettings,
  onResetAllData,
}) => {
  const logoFileRef = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<AppSettings>) => {
    onUpdateSettings({ ...settings, ...patch });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      update({ customLogoUrl: String(reader.result) });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Application Settings · ตั้งค่าระบบโดยไม่ต้องแก้ไข Source Code
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              การตั้งค่าทั้งหมดจะถูกบันทึกอัตโนมัติใน Local Storage ของเบราว์เซอร์
            </p>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings(DEFAULT_APP_SETTINGS)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>คืนค่าเริ่มต้น</span>
          </button>
        </div>

        {/* Identity & Branding */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Website Name / ชื่อเว็บไซต์
            </span>
            <input
              type="text"
              value={settings.siteName}
              onChange={(e) => update({ siteName: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Author Name / ชื่อผู้จัดทำ
            </span>
            <input
              type="text"
              value={settings.authorName}
              onChange={(e) => update({ authorName: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Institution Name / ชื่อสถานศึกษาหรือหน่วยงาน
            </span>
            <input
              type="text"
              value={settings.institutionName}
              onChange={(e) => update({ institutionName: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </label>
          <div>
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200 block mb-1">
              Logo / โลโก้ (URL หรืออัปโหลดไฟล์)
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="https://... หรืออัปโหลดรูป"
                value={settings.customLogoUrl}
                onChange={(e) => update({ customLogoUrl: e.target.value })}
                className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => logoFileRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>อัปโหลด</span>
              </button>
              <input
                ref={logoFileRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Appearance & Language */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <SelectField<'light' | 'dark'>
            label="Theme Mode / โหมดสี"
            value={settings.themeMode}
            options={[
              { value: 'light', label: 'Light Mode (พื้นขาว)' },
              { value: 'dark', label: 'Dark Mode (พื้นมืด)' },
            ]}
            onChange={(val) => update({ themeMode: val })}
          />
          <SelectField<'navy' | 'slate' | 'indigo'>
            label="Accent Theme / ธีมสีหลัก"
            value={settings.accentTheme}
            options={[
              { value: 'navy', label: 'Engineering Navy (กรมท่า)' },
              { value: 'slate', label: 'Architectural Slate (เทาเข้ม)' },
              { value: 'indigo', label: 'Deep Indigo (น้ำเงินเข้ม)' },
            ]}
            onChange={(val) => update({ accentTheme: val })}
          />
          <SelectField<'bilingual' | 'en'>
            label="Language / ภาษา"
            value={settings.languageMode}
            options={[
              { value: 'bilingual', label: 'Thai + English (ไทยควบคู่อังกฤษ)' },
              { value: 'en', label: 'English Labels Priority' },
            ]}
            onChange={(val) => update({ languageMode: val })}
          />
        </div>

        {/* Engineering Defaults */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <SelectField<UnitSystem>
            label="Default Units"
            value={settings.defaultUnitSystem}
            options={[
              { value: 'SI', label: 'SI (mm, MPa, kN)' },
              { value: 'US', label: 'US (in, psi, kip)' },
            ]}
            onChange={(val) => update({ defaultUnitSystem: val })}
          />
          <SelectField<string>
            label="Decimals / ทศนิยม"
            value={String(settings.decimals)}
            options={[
              { value: '2', label: '2 decimals' },
              { value: '3', label: '3 decimals' },
              { value: '4', label: '4 decimals' },
            ]}
            onChange={(val) => update({ decimals: parseInt(val, 10) as 2 | 3 | 4 })}
          />
          <NumberField
            label="Default f′c (SI)"
            value={settings.defaultFcSI}
            unit="MPa"
            onChange={(val) => update({ defaultFcSI: val })}
          />
          <NumberField
            label="Default fy (SI)"
            value={settings.defaultFySI}
            unit="MPa"
            onChange={(val) => update({ defaultFySI: val })}
          />
          <SelectField<FrameTypeChoice>
            label="Default Frame Type"
            value={settings.defaultFrameType}
            options={[
              { value: 'auto', label: 'Auto by Q' },
              { value: 'non-sway', label: 'Non-sway' },
              { value: 'sway', label: 'Sway' },
            ]}
            onChange={(val) => update({ defaultFrameType: val })}
          />
        </div>

        {/* Report Preferences */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Report Preferences · การตั้งค่ารายงาน A4
          </div>
          <label className="block">
            <span className="text-xs text-slate-600 dark:text-slate-300">Report Header Note</span>
            <input
              type="text"
              value={settings.reportHeaderNote}
              onChange={(e) => update({ reportHeaderNote: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </label>
          <div className="flex flex-wrap gap-6 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.reportIncludeSteps}
                onChange={(e) => update({ reportIncludeSteps: e.target.checked })}
              />
              <span>แสดงขั้นตอนสูตรคำนวณในรายงาน</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.reportIncludeReferences}
                onChange={(e) => update({ reportIncludeReferences: e.target.checked })}
              />
              <span>แสดงรายการอ้างอิง ACI 318-19 ในรายงาน</span>
            </label>
          </div>
        </div>

        {/* Reset Project Storage */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            ล้างข้อมูลโครงการที่บันทึกไว้ใน Local Storage และเริ่มต้นใหม่
          </div>
          <button
            type="button"
            onClick={onResetAllData}
            className="px-3 py-1.5 rounded border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-xs font-medium hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
          >
            Reset Local Project Data
          </button>
        </div>
      </div>
    </div>
  );
};
