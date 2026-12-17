import React from 'react';

interface Props {
  onOpenAboutUs: () => void;
}

export const Footer: React.FC<Props> = ({ onOpenAboutUs }) => {
  return (
    <footer className="no-print border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-8">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="space-y-0.5 text-center sm:text-left">
          <div className="font-semibold text-[#0F294A] dark:text-slate-200">
            RC DESIGN STUDIO | ACI 318-19
          </div>
          <div>Developed by RC Design Studio Development Team</div>
          <div className="text-slate-500 dark:text-slate-500">
            © 2026 RC Design Studio. All Rights Reserved.
          </div>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={onOpenAboutUs}
            className="text-xs font-medium text-[#0F294A] dark:text-sky-400 hover:underline whitespace-nowrap cursor-pointer"
          >
            About Us (คณะผู้จัดทำเว็บไซต์)
          </button>
        </div>
      </div>
    </footer>
  );
};
