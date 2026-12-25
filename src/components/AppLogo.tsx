import React, { useId } from 'react';

export interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  subtitleText?: string;
  isDark?: boolean;
  onClick?: () => void;
  brandText?: string;
}

/**
 * علامة أيقونة نظام «غرزة» الهندسية الفاخرة (Ghorzah Luxury Stitch Vector Mark):
 * إبرة خياطة منحوتة بحدّ معدني مصقول بزاوية 45° تتوسط قوس الحرير الذهبي وغرزات التطريز المتناظرة.
 */
export const TailorLogoMark: React.FC<{
  className?: string;
  isDark?: boolean;
}> = ({
  className = "w-7 h-7",
  isDark = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const stitchStart = isDark ? "#F5C794" : "#E5944D";
  const stitchEnd = isDark ? "#CC7233" : "#A8541D";
  const needleMain = isDark ? "#FFFFFF" : "#0C161D";
  const needleShade = isDark ? "#D0DBE2" : "#1D3B46";
  const eyeletColor = isDark ? "#0C161D" : "#EDF2F6";

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none`}
      aria-label="شعار نظام غرزة"
    >
      <defs>
        <linearGradient id={`stitch-grad-${uid}`} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stitchStart} />
          <stop offset="100%" stopColor={stitchEnd} />
        </linearGradient>
        <linearGradient id={`needle-grad-${uid}`} x1="-3" y1="-13" x2="3" y2="13" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={needleMain} />
          <stop offset="100%" stopColor={needleShade} />
        </linearGradient>
      </defs>

      {/* حلقة خياطة هندسية خارجية خفيفة للغاية */}
      <circle
        cx="16"
        cy="16"
        r="13.4"
        stroke={`url(#stitch-grad-${uid})`}
        strokeWidth="0.65"
        strokeDasharray="1.4 2.6"
        opacity="0.48"
      />

      {/* 1. القوس العلوي الأيسر: 3 غرزات خياطة متناظرة وواضحة */}
      <path
        d="M 6.22 18.08 A 10 10 0 0 1 6.39 13.24"
        stroke={`url(#stitch-grad-${uid})`}
        strokeWidth="2.65"
        strokeLinecap="round"
      />
      <path
        d="M 7.43 10.85 A 10 10 0 0 1 10.85 7.43"
        stroke={`url(#stitch-grad-${uid})`}
        strokeWidth="2.65"
        strokeLinecap="round"
      />
      <path
        d="M 13.24 6.39 A 10 10 0 0 1 18.08 6.22"
        stroke={`url(#stitch-grad-${uid})`}
        strokeWidth="2.65"
        strokeLinecap="round"
      />

      {/* 2. القوس السفلي الأيمن: خيط الحرير المتصل المنساب بأناقة */}
      <path
        d="M 25.78 13.92 A 10 10 0 0 1 13.92 25.78"
        stroke={`url(#stitch-grad-${uid})`}
        strokeWidth="2.65"
        strokeLinecap="round"
      />
      {/* نقاط إنهاء خيط التطريز */}
      <circle cx="25.78" cy="13.92" r="0.95" fill={stitchStart} />
      <circle cx="13.92" cy="25.78" r="0.95" fill={stitchStart} />

      {/* 3. إبرة الخياطة المنحوتة في المركز بزاوية 45° */}
      <g transform="translate(16 16) rotate(45)">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 0 -13.2 C 1.7 -13.2, 2.55 -11.8, 2.4 -9.0 L 1.48 2.5 L 0.42 12.8 C 0.2 13.4, -0.2 13.4, -0.42 12.8 L -1.48 2.5 L -2.4 -9.0 C -2.55 -11.8, -1.7 -13.2, 0 -13.2 Z M 0 -10.5 C 0.75 -10.5, 1.05 -9.6, 1.05 -7.8 C 1.05 -6.0, 0.75 -5.1, 0 -5.1 C -0.75 -5.1, -1.05 -6.0, -1.05 -7.8 C -1.05 -9.6, -0.75 -10.5, 0 -10.5 Z"
          fill={`url(#needle-grad-${uid})`}
        />
        {/* حدّ الصقل اللامع على طول الإبرة */}
        <line x1="0" y1="-4.4" x2="0" y2="11.2" stroke={stitchStart} strokeWidth="0.45" strokeOpacity="0.55" />
        {/* ثقب الإبرة */}
        <ellipse cx="0" cy="-7.8" rx="0.75" ry="2.2" fill={eyeletColor} />
      </g>
    </svg>
  );
};

export const GhorzahLogoMark = TailorLogoMark;

export const GhorzahEmblem: React.FC<{
  className?: string;
  isDark?: boolean;
}> = ({
  className = "w-10 h-10",
  isDark: _isDark = false,
}) => {
  const bgGradient = "linear-gradient(145deg, #071117 0%, #0D1D25 52%, #154A52 100%)";
  const borderColor = "rgba(229, 148, 77, 0.88)";
  const shadowStyle =
    "inset 0 1px 0 rgba(255, 244, 224, 0.24), inset 0 0 0 2px rgba(7, 17, 23, 0.72), 0 4px 14px -2px rgba(7, 17, 23, 0.45), 0 0 0 1px rgba(240, 177, 115, 0.3)";

  return (
    <div
      style={{
        background: bgGradient,
        border: `1.5px solid ${borderColor}`,
        boxShadow: shadowStyle,
      }}
      className={`relative ${className} rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 select-none overflow-hidden atelier-gold-sheen`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[2.5px] rounded-[10px] border border-[#F0B173]/25"
      />
      <TailorLogoMark className="relative z-10 w-[74%] h-[74%]" isDark={true} />
    </div>
  );
};

/**
 * علامة المساعد الذكي المستلهمة من النجم الشعاعي المصقول مع محور مثمن دقيق
 */
export const GhorzahAiMark: React.FC<{
  className?: string;
  spinning?: boolean;
}> = ({ className = 'w-6 h-6', spinning = false }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`${className} select-none pointer-events-none ${spinning ? 'ai-burst-spin' : ''}`}
    aria-hidden="true"
  >
    <g stroke="currentColor" strokeLinecap="round">
      <line x1="16" y1="2.8" x2="16" y2="10.2" strokeWidth="2.5" />
      <line x1="16" y1="21.8" x2="16" y2="29.2" strokeWidth="2.5" />
      <line x1="2.8" y1="16" x2="10.2" y2="16" strokeWidth="2.5" />
      <line x1="21.8" y1="16" x2="29.2" y2="16" strokeWidth="2.5" />
      <line x1="6.7" y1="6.7" x2="11.8" y2="11.8" strokeWidth="2.1" />
      <line x1="20.2" y1="20.2" x2="25.3" y2="25.3" strokeWidth="2.1" />
      <line x1="25.3" y1="6.7" x2="20.2" y2="11.8" strokeWidth="2.1" />
      <line x1="11.8" y1="20.2" x2="6.7" y2="25.3" strokeWidth="2.1" />
      <line x1="11.1" y1="4.4" x2="13.8" y2="10.8" strokeWidth="1.4" opacity="0.7" />
      <line x1="18.2" y1="21.2" x2="20.9" y2="27.6" strokeWidth="1.4" opacity="0.7" />
      <line x1="27.6" y1="11.1" x2="21.2" y2="13.8" strokeWidth="1.4" opacity="0.7" />
      <line x1="10.8" y1="18.2" x2="4.4" y2="20.9" strokeWidth="1.4" opacity="0.7" />
    </g>
    <polygon
      points="16,11.6 19.1,12.9 20.4,16 19.1,19.1 16,20.4 12.9,19.1 11.6,16 12.9,12.9"
      stroke="currentColor"
      strokeWidth="1.2"
      opacity="0.65"
    />
    <circle cx="16" cy="16" r="2.2" fill="currentColor" />
  </svg>
);


export const AppLogo: React.FC<AppLogoProps> = ({
  size = 'md',
  showSubtitle = true,
  subtitleText = 'نظام إدارة مشاغل الخياطة',
  isDark = false,
  onClick,
  brandText = 'غرزة'
}) => {
  const iconSizeClasses = {
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-10 h-10 rounded-xl',
    lg: 'w-12 h-12 rounded-xl',
    xl: 'w-16 h-16 rounded-2xl'
  };

  const titleSizeClasses = {
    sm: 'text-lg sm:text-xl font-black',
    md: 'text-xl sm:text-2xl font-black',
    lg: 'text-2xl sm:text-3xl font-black',
    xl: 'text-3xl sm:text-4xl font-black'
  };

  const subtitleSizeClasses = {
    sm: 'text-[11px]',
    md: 'text-xs',
    lg: 'text-xs',
    xl: 'text-sm'
  };

  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2.5 sm:gap-3 select-none shrink-0 ${onClick ? 'cursor-pointer group' : ''}`}
    >
      <GhorzahEmblem
        className={`${iconSizeClasses[size]} group-hover:scale-105 shadow-sm`}
        isDark={isDark}
      />

      <div className="shrink-0 text-right">
        <div className="flex items-center gap-2">
          <span
            className={`brand-ghorzah-title ${titleSizeClasses[size]} ${
              isDark ? 'text-white brand-ghorzah-title--on-dark' : 'text-[#0F171F] dark:text-white'
            } leading-none tracking-tight whitespace-nowrap font-black select-none drop-shadow-xs`}
          >
            {brandText || 'غُـرزة'}
          </span>
          <span
            className={`inline-block text-[10px] sm:text-[11px] font-black px-2 py-0.5 rounded-lg whitespace-nowrap transition-colors ${
              isDark
                ? 'text-[#F0B173] bg-[#154A52] border border-[#E5944D]/55'
                : 'text-[#154A52] bg-[#CC7233]/14 border border-[#CC7233]/40 shadow-2xs dark:text-[#F0B173] dark:bg-[#154A52] dark:border-[#E5944D]/55'
            }`}
          >
            المنصة السحابية
          </span>
        </div>
        {showSubtitle && subtitleText && (
          <p
            className={`${subtitleSizeClasses[size]} ${
              isDark ? 'text-[#D0DBE2]' : 'text-[#525E68] dark:text-[#D0DBE2]'
            } font-semibold mt-1 leading-tight truncate max-w-[150px] sm:max-w-[280px] md:max-w-[360px]`}
            title={subtitleText}
          >
            {subtitleText}
          </p>
        )}
      </div>
    </div>
  );
};
