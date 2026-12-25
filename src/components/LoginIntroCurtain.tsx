import React from 'react';
import { GhorzahEmblem } from './AppLogo';

interface LoginIntroCurtainProps {
  phase: 'entering' | 'parting' | 'done';
  onSkip: () => void;
}

/**
 * ستارة الافتتاح السريعة والفاخرة لدار «غُرزة»:
 * ترسم حلقة الغرزة الذهبية بخفة وسرعة متقنة ثم تنفرج بسلاسة لتكشف بوابة الدخول المعمارية.
 */
export const LoginIntroCurtain: React.FC<LoginIntroCurtainProps> = ({
  phase,
  onSkip,
}) => {
  if (phase === 'done') return null;

  const isParting = phase === 'parting';

  return (
    <div
      dir="rtl"
      onClick={onSkip}
      role="presentation"
      className="fixed inset-0 z-[70] overflow-hidden cursor-pointer select-none"
    >
      {/* نصفا الستارة البترولية الحريرية */}
      <div
        className="absolute inset-y-0 right-0 w-1/2 bg-[#07171C] border-l border-[#DFC2A0]/45 transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] will-change-transform"
        style={{
          transform: isParting ? 'translate3d(100%, 0, 0)' : 'translate3d(0, 0, 0)',
        }}
      >
        <div
          className="absolute inset-0 opacity-70 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 18% 48%, rgba(20, 74, 82, 0.45) 0%, transparent 72%)',
          }}
        />
        <div
          className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-[#DFC2A0]/85 to-transparent login-seam-glow"
          aria-hidden="true"
        />
      </div>

      <div
        className="absolute inset-y-0 left-0 w-1/2 bg-[#07171C] border-r border-[#DFC2A0]/45 transition-transform duration-500 ease-[cubic-bezier(0.76,0,0.24,1)] will-change-transform"
        style={{
          transform: isParting ? 'translate3d(-100%, 0, 0)' : 'translate3d(0, 0, 0)',
        }}
      >
        <div
          className="absolute inset-0 opacity-70 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 82% 52%, rgba(198, 162, 118, 0.16) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-[#DFC2A0]/85 to-transparent login-seam-glow"
          aria-hidden="true"
        />
      </div>

      {/* المحور المركزي */}
      <div
        className={`relative z-10 w-full h-full flex flex-col items-center justify-center px-6 transition-all duration-300 ease-out ${
          isParting ? 'opacity-0 scale-105' : 'opacity-100 scale-100'
        }`}
      >
        <div className="relative flex items-center justify-center mb-4">
          <svg
            viewBox="0 0 128 128"
            className="w-28 h-28 sm:w-32 sm:h-32 pointer-events-none"
            aria-hidden="true"
          >
            <circle
              cx="64"
              cy="64"
              r="52"
              fill="none"
              stroke="rgba(198, 162, 118, 0.18)"
              strokeWidth="0.9"
            />
            <circle
              cx="64"
              cy="64"
              r="52"
              fill="none"
              stroke="#DFC2A0"
              strokeWidth="1.5"
              strokeLinecap="round"
              className="login-ring-draw"
              transform="rotate(-90 64 64)"
            />
            <circle
              cx="64"
              cy="64"
              r="42"
              fill="none"
              stroke="rgba(223, 194, 160, 0.50)"
              strokeWidth="1"
              strokeDasharray="3 6"
              className="login-stitch-orbit"
            />
          </svg>

          <div className="absolute inset-0 flex items-center justify-center modal-content-animate">
            <GhorzahEmblem className="w-14 h-14 sm:w-15 sm:h-15 shadow-2xl" isDark={true} />
          </div>
        </div>

        <div className="text-center space-y-1.5 login-stagger-1">
          <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#FAF7F1] brand-ghorzah-title brand-ghorzah-title--on-dark">
            غُـرزة
          </div>
          <p className="text-xs sm:text-[13px] text-[#DFC2A0] font-medium">
            دار التفصيل الرقمية · فخامة الإدارة ودقة القياس
          </p>
        </div>

        <div className="w-48 sm:w-64 mt-4 flex items-center gap-2.5 login-thread-extend">
          <span className="h-px flex-1 bg-gradient-to-r from-[#C6A276] to-transparent" />
          <span
            className="w-2 h-2 rotate-45 border border-[#DFC2A0] bg-[#0E2C33]"
            aria-hidden="true"
          />
          <span className="h-px flex-1 bg-gradient-to-l from-[#C6A276] to-transparent" />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
          className="mt-6 min-h-[38px] px-4 py-1.5 text-[11px] font-medium text-[#FAF7F1]/65 hover:text-[#DFC2A0] transition-colors cursor-pointer"
        >
          تخطي
        </button>
      </div>
    </div>
  );
};
