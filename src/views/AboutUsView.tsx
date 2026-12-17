import React, { useState } from 'react';
import { UserRound } from 'lucide-react';

export interface TeamMember {
  order: number;
  name: string;
  /** Optional photo URL or relative path inside public/ for future profile pictures */
  photoUrl?: string;
}

export const DEVELOPMENT_TEAM_MEMBERS: TeamMember[] = [
  {
    order: 1,
    name: 'นายพงศ์ภัค พรหมประเสริฐ',
    photoUrl: undefined,
  },
  {
    order: 2,
    name: 'นางสาวกุลธิดา ทองนวด',
    photoUrl: undefined,
  },
  {
    order: 3,
    name: 'นางสาวชนัญชิดา เสรีรักษ์',
    photoUrl: undefined,
  },
  {
    order: 4,
    name: 'นางสาวธนิชา ชื่นใจดี',
    photoUrl: undefined,
  },
  {
    order: 5,
    name: 'นางสาวปิยะรัตน์ มั่นคง',
    photoUrl: undefined,
  },
];

const MemberPortrait: React.FC<{ member: TeamMember }> = ({ member }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(member.photoUrl) && !imgFailed;

  if (showImage) {
    return (
      <img
        src={member.photoUrl}
        alt={member.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-20 h-20 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
      />
    );
  }

  return (
    <div
      className="w-20 h-20 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-[#0F294A] dark:text-sky-300 flex items-center justify-center"
      aria-hidden="true"
    >
      <UserRound className="w-9 h-9 stroke-[1.6]" />
    </div>
  );
};

export const AboutUsView: React.FC = () => {
  return (
    <div
      className="max-w-5xl mx-auto space-y-6"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      {/* Website Overview Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="bg-[#0F294A] dark:bg-slate-900 dark:border-b dark:border-slate-800 px-6 py-6 text-white">
          <div className="text-xs font-medium text-sky-200 tracking-wide">
            About Us · เกี่ยวกับเว็บไซต์
          </div>
          <h1
            className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            RC DESIGN STUDIO
          </h1>
          <p className="mt-1 text-sm sm:text-base font-medium text-slate-200">
            Reinforced Concrete Design Based on ACI 318-19
          </p>
        </div>

        <div className="p-6 space-y-3">
          <h2
            className="text-sm font-semibold text-[#0F294A] dark:text-sky-300"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            วัตถุประสงค์และขอบเขตของระบบ
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300 max-w-4xl">
            เว็บไซต์สำหรับการวิเคราะห์และออกแบบโครงสร้างคอนกรีตเสริมเหล็กตามมาตรฐาน ACI 318-19 พัฒนาขึ้นเพื่อส่งเสริมการเรียนรู้ด้านวิศวกรรมโครงสร้าง การประยุกต์ใช้เทคโนโลยีดิจิทัล และการตรวจสอบรายการคำนวณทางวิศวกรรมอย่างเป็นระบบ
          </p>
        </div>
      </section>

      {/* Development Team Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6 space-y-6">
        <div className="text-center space-y-1">
          <h2
            className="text-lg sm:text-xl font-bold text-[#0F294A] dark:text-slate-100"
            style={{ fontFamily: 'var(--font-sans)' }}
          >
            คณะผู้จัดทำเว็บไซต์ (Development Team)
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            RC DESIGN STUDIO · ACI 318-19
          </p>
        </div>

        {/* 3 cards in first row, 2 centered cards in second row on desktop; equal card sizes */}
        <div className="flex flex-wrap justify-center gap-5">
          {DEVELOPMENT_TEAM_MEMBERS.map((member) => (
            <article
              key={member.order}
              className="w-full sm:w-[calc(50%-0.625rem)] lg:w-[calc((100%-2.5rem)/3)] min-h-[208px] flex flex-col items-center justify-center text-center p-6 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 transition-colors hover:border-[#0F294A]/40 dark:hover:border-sky-700"
            >
              <MemberPortrait member={member} />

              <div className="mt-4 space-y-1">
                <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  สมาชิกที่ {member.order}
                </div>
                <h3
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                  style={{ fontFamily: 'var(--font-sans)' }}
                >
                  {member.name}
                </h3>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
