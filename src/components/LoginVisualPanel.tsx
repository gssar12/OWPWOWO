import React from 'react';
import luxuryAtelierEditorialImg from '../assets/images/luxury_atelier_editorial_1796031003403.jpg';

interface LoginVisualPanelProps {
  isAdminMode: boolean;
  pointerOffset: { x: number; y: number };
}

const WORKSHOP_PILLARS = [
  {
    index: '01',
    title: 'تفصيل متكامل',
    detail: 'ثياب · يلق · بدل · قمصان',
  },
  {
    index: '02',
    title: 'مخزون الأقمشة',
    detail: 'تتبع الأمتار والألوان بدقة',
  },
  {
    index: '03',
    title: 'تتبع وفوترة',
    detail: 'باركود وروابط متابعة فورية',
  },
] as const;

const ADMIN_PILLARS = [
  {
    index: '01',
    title: 'حوكمة الصلاحيات',
    detail: 'أدوار مشرفين متعددة المستويات',
  },
  {
    index: '02',
    title: 'إدارة المشاغل',
    detail: 'باقات واشتراكات وتفعيل مرن',
  },
  {
    index: '03',
    title: 'أمان الجلسات',
    detail: 'سجل تدقيق وتشفير معتمد',
  },
] as const;

/**
 * الجناح البصري التحريري لبوابة «غُرزة»:
 * مشهد حصري من دار التفصيل مؤطر بمسطرة الخياط الهندسية وزوايا نحاسية دقيقة،
 * مع عمق حركي لطيف وإضاءة دافئة متفاعلة مع المؤشر وشريط ركائز تحريري هادئ.
 */
export const LoginVisualPanel: React.FC<LoginVisualPanelProps> = ({
  isAdminMode,
  pointerOffset,
}) => {
  const pillars = isAdminMode ? ADMIN_PILLARS : WORKSHOP_PILLARS;
  const imgShiftX = +(pointerOffset.x * -14).toFixed(2);
  const imgShiftY = +(pointerOffset.y * -10).toFixed(2);

  return (
    <aside
      aria-label="هوية منصة غرزة البصرية"
      className="lg:col-span-7 hidden lg:flex flex-col relative bg-[#081A20] overflow-hidden select-none min-h-[680px]"
    >
      {/* الصورة التحريرية بملء الجناح مع حركة تنفس سينمائية وعمق مؤشر ناعم */}
      <div
        className="absolute -inset-4 transition-transform duration-500 ease-out will-change-transform"
        style={{
          transform: `translate3d(${imgShiftX}px, ${imgShiftY}px, 0)`,
        }}
      >
        <img
          src={luxuryAtelierEditorialImg}
          alt="ثوب سعودي عاجي وبشت بترولي مطرز بالذهبي المطفأ داخل مشغل تفصيل فاخر"
          loading="eager"
          decoding="sync"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center brightness-[0.88] contrast-[1.03] login-ken-burns"
        />
      </div>

      {/* شعاع ضوء شباك دافئ يتحرك ببطء فوق المشهد */}
      <div
        className="absolute -inset-12 pointer-events-none z-10 login-sunbeam-sweep"
        style={{
          background:
            'linear-gradient(125deg, transparent 22%, rgba(247, 232, 206, 0.16) 44%, rgba(223, 194, 160, 0.08) 54%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* إضاءة موضعية دافئة تتبع المؤشر */}
      <div
        className="absolute inset-0 pointer-events-none z-10 transition-transform duration-500 ease-out opacity-60"
        style={{
          transform: `translate3d(${pointerOffset.x * 40}px, ${pointerOffset.y * 32}px, 0)`,
          background:
            'radial-gradient(420px circle at 48% 42%, rgba(247, 232, 206, 0.14), transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* ستار تباين مدروس (علوي خفيف + سفلي عميق لضمان تباين فائق للنصوص) */}
      <div
        className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#061519]/75 via-[#081A20]/30 to-transparent pointer-events-none z-10"
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[66%] bg-gradient-to-t from-[#061519]/98 via-[#081A20]/76 to-transparent pointer-events-none z-10"
        aria-hidden="true"
      />

      {/* إطار التفصيل المعماري الذهبي + مسطرة الخياط الدقيقة على الحافة اليسرى */}
      <div
        className="absolute inset-5 rounded-[18px] border border-[#DFC2A0]/22 pointer-events-none z-20"
        aria-hidden="true"
      >
        {/* الزوايا النحاسية الأربعة */}
        <span className="absolute -top-px -right-px w-4 h-4 border-t-[1.5px] border-r-[1.5px] border-[#DFC2A0]/80 rounded-tr-[6px]" />
        <span className="absolute -top-px -left-px w-4 h-4 border-t-[1.5px] border-l-[1.5px] border-[#DFC2A0]/80 rounded-tl-[6px]" />
        <span className="absolute -bottom-px -right-px w-4 h-4 border-b-[1.5px] border-r-[1.5px] border-[#DFC2A0]/80 rounded-br-[6px]" />
        <span className="absolute -bottom-px -left-px w-4 h-4 border-b-[1.5px] border-l-[1.5px] border-[#DFC2A0]/80 rounded-bl-[6px]" />

        {/* تدريجات مسطرة الخياط العمودية على الحافة اليسرى */}
        <svg
          viewBox="0 0 28 320"
          className="absolute left-3 top-1/2 -translate-y-1/2 h-64 w-7 opacity-45"
          fill="none"
        >
          {Array.from({ length: 33 }).map((_, idx) => {
            const y = idx * 10;
            const isMajor = idx % 8 === 0;
            const isMid = idx % 4 === 0 && !isMajor;
            const x2 = isMajor ? 16 : isMid ? 11 : 7;
            return (
              <line
                key={idx}
                x1="0"
                y1={y}
                x2={x2}
                y2={y}
                stroke="#DFC2A0"
                strokeWidth={isMajor ? '1.2' : '0.75'}
                strokeOpacity={isMajor ? '0.95' : '0.55'}
              />
            );
          })}
        </svg>
      </div>

      {/* الترويسة التحريرية العلوية */}
      <div className="relative z-20 flex items-center justify-between gap-4 px-10 pt-9 text-[11px] font-medium text-[#FAF7F1]/90">
        <div className="flex items-center gap-2.5">
          <span className="w-5 h-[1.5px] bg-[#C6A276]" aria-hidden="true" />
          <span className="tracking-wide">
            {isAdminMode ? 'الحوكمة المركزية للمنصة' : 'دار التفصيل الرقمية'}
          </span>
        </div>
        <span className="font-mono text-[#E2C9A6] tracking-[0.2em] uppercase" dir="ltr">
          GHORZAH ATELIER
        </span>
      </div>

      {/* المحتوى التحريري السفلي المتزن */}
      <div
        key={isAdminMode ? 'panel-admin-copy' : 'panel-workshop-copy'}
        className="relative z-20 mt-auto px-10 xl:px-12 pb-10 pt-8 text-right space-y-6 atelier-fade-slide"
      >
        <div className="space-y-3 max-w-lg">
          <div className="flex items-center gap-2.5" aria-hidden="true">
            <span className="w-9 h-[1.5px] bg-[#C6A276]" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#DFC2A0]" />
            <span className="text-[11px] font-medium text-[#DFC2A0]">
              {isAdminMode ? 'بوابة الإشراف والأمان' : 'حرفة التفصيل بإدارة عصرية'}
            </span>
          </div>

          <h2 className="text-[28px] xl:text-[34px] font-extrabold leading-[1.24] text-[#FAF7F1] text-balance">
            {isAdminMode
              ? 'قيادة المنظومة برؤية واضحة وتحكم محكم'
              : 'إتقان الحياكة يبدأ من نظامٍ يليق بدارك'}
          </h2>

          <p className="text-[13px] xl:text-sm leading-relaxed text-[#D5E0E3] max-w-md font-normal">
            {isAdminMode
              ? 'إدارة المشاغل المشتركة، صلاحيات الفريق، وسياسات الأمان من بوابة مركزية موثوقة.'
              : 'سجل مقاسات عملائك، راقب أمتار الأقمشة وألوانها، وتابع كل قطعة من لحظة القص حتى التسليم.'}
          </p>
        </div>

        {/* شريط الركائز التحريري الثلاثي بخطوط فاصلة ذهبية دقيقة */}
        <div className="pt-5 border-t border-[#DFC2A0]/22 grid grid-cols-3 gap-4 xl:gap-6">
          {pillars.map((pillar, idx) => (
            <div
              key={pillar.index}
              className={idx > 0 ? 'pr-4 xl:pr-5 border-r border-[#DFC2A0]/16' : ''}
            >
              <div className="font-mono text-[11px] font-semibold text-[#DFC2A0] tabular-nums mb-1">
                {pillar.index}
              </div>
              <div className="text-xs xl:text-[13px] font-bold text-[#FAF7F1] leading-snug">
                {pillar.title}
              </div>
              <div className="text-[11px] text-[#C5D3D7] mt-0.5 leading-relaxed">
                {pillar.detail}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
};
