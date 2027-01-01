import React from 'react';
import luxuryAtelierEditorialImg from '../assets/images/ghurza_editorial_login_4k_1798299659856.jpg';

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
      className="hidden md:flex md:col-span-6 lg:col-span-7 flex-col relative bg-[#0F1B22] overflow-hidden select-none md:min-h-[620px] lg:min-h-[680px]"
    >
      {/* الصورة التحريرية 4K بملء الجناح بنسبة بورتريه طبيعية على الايباد واللابتوب ووضوح فائق */}
      <div
        className="absolute -inset-2 transition-transform duration-500 ease-out will-change-transform"
        style={{
          transform: `translate3d(${imgShiftX}px, ${imgShiftY}px, 0)`,
        }}
      >
        <img
          src={luxuryAtelierEditorialImg}
          alt="ثوب سعودي عاجي ويلق بترولي فاخر داخل مشغل غرزة للتفصيل"
          loading="eager"
          decoding="async"
          referrerPolicy="no-referrer"
          className="atelier-photo-crisp w-full h-full object-cover object-[50%_16%] brightness-[1.03] contrast-[1.05] saturate-[1.06] login-ken-burns"
        />
      </div>

      {/* شعاع ضوء شباك دافئ يتحرك ببطء فوق المشهد */}
      <div
        className="absolute -inset-12 pointer-events-none z-10 login-sunbeam-sweep"
        style={{
          background:
            'linear-gradient(125deg, transparent 24%, rgba(240,168,94,0.14) 44%, rgba(224,138,60,0.06) 54%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* إضاءة موضعية دافئة تتبع المؤشر */}
      <div
        className="absolute inset-0 pointer-events-none z-10 transition-transform duration-500 ease-out opacity-60"
        style={{
          transform: `translate3d(${pointerOffset.x * 40}px, ${pointerOffset.y * 32}px, 0)`,
          background:
            'radial-gradient(440px circle at 48% 36%, rgba(240,168,94,0.13), transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* ستار تباين مصقول ومحدود الحافة السفلية فقط ليبرز الثوب واليلق 4K بكامل وضوحهما */}
      <div
        className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0E1B22]/60 via-[#14242C]/20 to-transparent pointer-events-none z-10"
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-[#0C181F]/96 via-[#14242C]/66 to-transparent pointer-events-none z-10"
        aria-hidden="true"
      />

      {/* إطار التفصيل المعماري الذهبي + مسطرة الخياط الدقيقة على الحافة اليسرى */}
      <div
        className="absolute inset-4 lg:inset-5 rounded-[18px] border border-[#F0A85E]/30 pointer-events-none z-20"
        aria-hidden="true"
      >
        {/* الزوايا النحاسية الأربعة */}
        <span className="absolute -top-px -right-px w-4 h-4 border-t-[1.5px] border-r-[1.5px] border-[#F0A85E]/90 rounded-tr-[6px]" />
        <span className="absolute -top-px -left-px w-4 h-4 border-t-[1.5px] border-l-[1.5px] border-[#F0A85E]/90 rounded-tl-[6px]" />
        <span className="absolute -bottom-px -right-px w-4 h-4 border-b-[1.5px] border-r-[1.5px] border-[#F0A85E]/90 rounded-br-[6px]" />
        <span className="absolute -bottom-px -left-px w-4 h-4 border-b-[1.5px] border-l-[1.5px] border-[#F0A85E]/90 rounded-bl-[6px]" />

        {/* تدريجات مسطرة الخياط العمودية على الحافة اليسرى */}
        <svg
          viewBox="0 0 28 320"
          className="absolute left-3 top-1/2 -translate-y-1/2 h-56 lg:h-64 w-7 opacity-45"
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
      <div className="relative z-20 flex items-center justify-between gap-4 px-7 lg:px-10 pt-8 lg:pt-9 text-[11px] font-medium text-[#FBF3E2]/95">
        <div className="flex items-center gap-2.5">
          <span className="w-5 h-[1.5px] bg-[#DFC2A0]" aria-hidden="true" />
          <span className="tracking-wide drop-shadow-[0_1px_4px_rgba(7,17,22,0.85)]">
            {isAdminMode ? 'الحوكمة المركزية للمنصة' : 'دار التفصيل الرقمية'}
          </span>
        </div>
        <span className="font-mono text-[#EED4B0] tracking-[0.2em] uppercase drop-shadow-[0_1px_4px_rgba(7,17,22,0.85)]" dir="ltr">
          GHORZAH ATELIER
        </span>
      </div>

      {/* المحتوى التحريري السفلي المتزن */}
      <div
        key={isAdminMode ? 'panel-admin-copy' : 'panel-workshop-copy'}
        className="relative z-20 mt-auto px-7 lg:px-10 xl:px-12 pb-8 lg:pb-10 pt-6 text-right space-y-5 atelier-fade-slide"
      >
        <div className="space-y-2.5 max-w-lg">
          <div className="flex items-center gap-2.5" aria-hidden="true">
            <span className="w-8 h-[1.5px] bg-[#DFC2A0]" />
            <span className="w-1.5 h-1.5 rotate-45 bg-[#F0A85E]" />
            <span className="text-[11px] font-semibold text-[#F0D3AE]">
              {isAdminMode ? 'بوابة الإشراف والأمان' : 'حرفة التفصيل بإدارة عصرية'}
            </span>
          </div>

          <h2 className="text-[24px] lg:text-[28px] xl:text-[34px] font-extrabold leading-[1.24] text-[#FFFDF8] text-balance drop-shadow-[0_2px_10px_rgba(7,17,22,0.7)]">
            {isAdminMode
              ? 'قيادة المنظومة برؤية واضحة وتحكم محكم'
              : 'إتقان الحياكة يبدأ من نظامٍ يليق بدارك'}
          </h2>

          <p className="text-[12.5px] lg:text-[13px] xl:text-sm leading-relaxed text-[#DDE7EA] max-w-md font-normal">
            {isAdminMode
              ? 'إدارة المشاغل المشتركة، صلاحيات الفريق، وسياسات الأمان من بوابة مركزية موثوقة.'
              : 'سجل مقاسات عملائك، راقب أمتار الأقمشة وألوانها، وتابع كل قطعة من لحظة القص حتى التسليم.'}
          </p>
        </div>

        {/* شريط الركائز التحريري الثلاثي بخطوط فاصلة ذهبية دقيقة */}
        <div className="pt-4 border-t border-[#DFC2A0]/26 grid grid-cols-3 gap-3 lg:gap-4 xl:gap-6">
          {pillars.map((pillar, idx) => (
            <div
              key={pillar.index}
              className={idx > 0 ? 'pr-3 lg:pr-4 xl:pr-5 border-r border-[#DFC2A0]/18' : ''}
            >
              <div className="font-mono text-[11px] font-semibold text-[#F0C896] tabular-nums mb-1">
                {pillar.index}
              </div>
              <div className="text-[11.5px] lg:text-xs xl:text-[13px] font-bold text-[#FFFDF8] leading-snug">
                {pillar.title}
              </div>
              <div className="text-[10.5px] lg:text-[11px] text-[#CCD9DD] mt-0.5 leading-relaxed">
                {pillar.detail}
              </div>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
};
