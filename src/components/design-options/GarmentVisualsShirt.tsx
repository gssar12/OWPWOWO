import React from 'react';

export interface GarmentVisualProps {
  category: string;
  optionId: string;
  selected: boolean;
  strokeColor: string;
  fillColor: string;
  accentColor: string;
  className?: string;
  colorHex?: string;
}

export const renderShirtVisual = ({
  category,
  optionId,
  selected,
  strokeColor,
  fillColor,
  accentColor,
  className = '',
  colorHex,
}: GarmentVisualProps): React.ReactElement | null => {
  // 1. SHIRT COLLARS
  if (category === 'shirt_collar') {
    switch (optionId) {
      case 'classic_point': // ياقة كلاسيكية مدببة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 10 30 C 20 22, 26 16, 30 14 L 50 14 C 54 16, 60 22, 70 30 L 66 52 L 14 52 Z" fill={fillColor} opacity="0.35" />
            <path d="M 10 30 C 20 22, 26 16, 30 14 M 50 14 C 54 16, 60 22, 70 30" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M 28 14 Q 40 8 52 14 L 50 22 Q 40 26 30 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            {/* Narrow classic downward points */}
            <path d="M 28 14 L 30 37 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M 52 14 L 50 37 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <line x1="30" y1="17" x2="31" y2="33" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="50" y1="17" x2="49" y2="33" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="40" y1="22" x2="40" y2="52" stroke={strokeColor} strokeWidth="1.4" />
            <circle cx="40" cy="24" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="39" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );

      case 'spread_italian': // ياقة إيطالية عريضة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 10 30 C 20 22, 26 16, 30 14 L 50 14 C 54 16, 60 22, 70 30 L 66 52 L 14 52 Z" fill={fillColor} opacity="0.35" />
            <path d="M 10 30 C 20 22, 26 16, 30 14 M 50 14 C 54 16, 60 22, 70 30" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M 28 14 Q 40 8 52 14 L 50 22 Q 40 26 30 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            {/* Wide spread cutaway wings */}
            <path d="M 28 14 L 18 29 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M 52 14 L 62 29 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <line x1="27" y1="16" x2="21" y2="27" stroke={accentColor} strokeWidth="0.85" strokeDasharray="1.5 1" />
            <line x1="53" y1="16" x2="59" y2="27" stroke={accentColor} strokeWidth="0.85" strokeDasharray="1.5 1" />
            <line x1="40" y1="22" x2="40" y2="52" stroke={strokeColor} strokeWidth="1.4" />
            <circle cx="40" cy="24" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="39" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );

      case 'button_down': // ياقة بأزرار تثبيت
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 10 30 C 20 22, 26 16, 30 14 L 50 14 C 54 16, 60 22, 70 30 L 66 52 L 14 52 Z" fill={fillColor} opacity="0.35" />
            <path d="M 10 30 C 20 22, 26 16, 30 14 M 50 14 C 54 16, 60 22, 70 30" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
            <path d="M 28 14 Q 40 8 52 14 L 50 22 Q 40 26 30 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            {/* Slightly curved collar tips pinned by buttons */}
            <path d="M 28 14 Q 25 26 28 36 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M 52 14 Q 55 26 52 36 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            {/* Collar tip buttons highlighted */}
            <circle cx="29.5" cy="32" r="2.1" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="50.5" cy="32" r="2.1" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <line x1="40" y1="22" x2="40" y2="52" stroke={strokeColor} strokeWidth="1.4" />
            <circle cx="40" cy="39" r="1.6" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
          </svg>
        );

      case 'mandarin_stand': // ياقة واقفة (صيني)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 10 30 C 20 22, 26 16, 30 14 L 50 14 C 54 16, 60 22, 70 30 L 66 52 L 14 52 Z" fill={fillColor} opacity="0.35" />
            <path d="M 10 30 C 20 22, 26 16, 30 14 M 50 14 C 54 16, 60 22, 70 30" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
            <rect x="36" y="23" width="8" height="28" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.3" />
            <path d="M 27 15 Q 40 9 53 15 L 53 23 Q 40 28 27 23 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2.1" strokeLinejoin="round" />
            <path d="M 29 14.5 Q 40 10.5 51 14.5" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <circle cx="40" cy="18.5" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="34" r="1.6" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="44" r="1.6" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
          </svg>
        );

      case 'french_wing': // ياقة رسمية فرنسية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 10 30 C 20 22, 26 16, 30 14 L 50 14 C 54 16, 60 22, 70 30 L 66 52 L 14 52 Z" fill={fillColor} opacity="0.35" />
            <path d="M 10 30 C 20 22, 26 16, 30 14 M 50 14 C 54 16, 60 22, 70 30" stroke={strokeColor} strokeWidth="1.7" strokeLinecap="round" />
            {/* High tuxedo collar band */}
            <path d="M 28 11 Q 40 5 52 11 L 52 21 Q 40 25 28 21 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            {/* Small triangular folded wing tips */}
            <path d="M 33 13 L 23 22 L 32 23 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M 47 13 L 57 22 L 48 23 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="22" x2="40" y2="52" stroke={strokeColor} strokeWidth="1.4" />
            <circle cx="40" cy="17" r="1.5" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="32" r="1.6" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="43" r="1.6" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 2. SHIRT PLACKET (الردة الأمامية للقميص)
  if (category === 'shirt_placket') {
    switch (optionId) {
      case 'standard_placket': // مرد أمامي كلاسيكي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 6 L 58 6 L 58 50 L 22 50 Z" fill={fillColor} opacity="0.35" stroke={strokeColor} strokeWidth="1.3" />
            <rect x="33" y="6" width="14" height="44" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <line x1="35.5" y1="8" x2="35.5" y2="48" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            <line x1="44.5" y1="8" x2="44.5" y2="48" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            <circle cx="40" cy="14" r="2.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.3" />
            <circle cx="40" cy="28" r="2.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.3" />
            <circle cx="40" cy="42" r="2.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.3" />
          </svg>
        );

      case 'french_front': // مرد فرنسي أملس بدون شريط
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 6 L 58 6 L 58 50 L 22 50 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" />
            {/* Clean single center fold seam, no side strips */}
            <line x1="40" y1="6" x2="40" y2="50" stroke={strokeColor} strokeWidth="1.3" />
            <circle cx="40" cy="14" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="1.2" />
            <circle cx="40" cy="28" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="1.2" />
            <circle cx="40" cy="42" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="1.2" />
          </svg>
        );

      case 'covered_fly': // مرد مخفي للأزرار (توكسيدو)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 6 L 58 6 L 58 50 L 22 50 Z" fill={fillColor} opacity="0.35" stroke={strokeColor} strokeWidth="1.3" />
            {/* Overlapping fly cover hiding buttons */}
            <rect x="33" y="6" width="14" height="44" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <line x1="44.5" y1="8" x2="44.5" y2="48" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            {/* Dotted phantom concealed buttons behind flap */}
            <circle cx="40" cy="18" r="2" fill="none" stroke={accentColor} strokeWidth="1" strokeDasharray="1.5 1.2" />
            <circle cx="40" cy="30" r="2" fill="none" stroke={accentColor} strokeWidth="1" strokeDasharray="1.5 1.2" />
            <circle cx="40" cy="42" r="2" fill="none" stroke={accentColor} strokeWidth="1" strokeDasharray="1.5 1.2" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 3. SHIRT CUFFS
  if (category === 'shirt_cuff') {
    switch (optionId) {
      case 'rounded_single': // أسورة دائرية بحافة ناعمة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 10 L 62 10 L 62 24 L 18 24 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.3" />
            <path d="M 18 24 L 62 24 L 62 39 Q 62 46 53 46 L 27 46 Q 18 46 18 39 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M 21 27 L 59 27 L 59 39 Q 59 43 52 43 L 28 43 Q 21 43 21 39 Z" stroke={accentColor} strokeWidth="0.9" strokeDasharray="2 1.5" />
            <circle cx="52" cy="35" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
          </svg>
        );

      case 'angled_mitered': // أسورة مشطوفة (مائلة)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 10 L 62 10 L 62 24 L 18 24 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.3" />
            <path d="M 18 24 L 62 24 L 62 38 L 54 46 L 26 46 L 18 38 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M 21 27 L 59 27 L 59 37 L 53 43 L 27 43 L 21 37 Z" stroke={accentColor} strokeWidth="0.9" strokeDasharray="2 1.5" />
            <circle cx="51" cy="34" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
          </svg>
        );

      case 'french_double': // أسورة فرنسية مزدوجة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 8 L 62 8 L 62 20 L 18 20 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.2" />
            {/* Double folded layer */}
            <rect x="16" y="20" width="48" height="27" rx="3" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" />
            <line x1="16" y1="33" x2="64" y2="33" stroke={strokeColor} strokeWidth="1.3" />
            <rect x="19" y="23" width="42" height="21" rx="2" stroke={accentColor} strokeWidth="0.85" strokeDasharray="2 1.5" />
            {/* Cufflink icon on fold */}
            <rect x="47" y="36" width="8" height="5" rx="1.5" fill={accentColor} stroke={strokeColor} strokeWidth="1" />
          </svg>
        );

      case 'convertible_double': // أسورة طويلة عريضة (زرين رأسيين)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 8 L 62 8 L 62 19 L 18 19 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.2" />
            <rect x="18" y="19" width="44" height="29" rx="3" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" />
            <rect x="21" y="22" width="38" height="23" rx="2" stroke={accentColor} strokeWidth="0.85" strokeDasharray="2 1.5" />
            <circle cx="52" cy="28" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="52" cy="39" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 4. SHIRT CUFF CLOSURE (زر أم كبك)
  if (category === 'shirt_cuff_closure') {
    if (optionId === 'button') {
      return (
        <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
          <rect x="16" y="14" width="48" height="28" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
          <circle cx="50" cy="28" r="5" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
          <circle cx="48.5" cy="26.8" r="0.8" fill={strokeColor} />
          <circle cx="51.5" cy="26.8" r="0.8" fill={strokeColor} />
          <circle cx="48.5" cy="29.4" r="0.8" fill={strokeColor} />
          <circle cx="51.5" cy="29.4" r="0.8" fill={strokeColor} />
          <line x1="25" y1="28" x2="37" y2="28" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    }
    if (optionId === 'cufflink') {
      return (
        <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
          <rect x="14" y="14" width="46" height="28" rx="3" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
          {/* Metal Cufflink stud protruding through cuff hole */}
          <line x1="48" y1="28" x2="62" y2="28" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" />
          <rect x="59" y="21" width="6" height="14" rx="2" fill={accentColor} stroke={strokeColor} strokeWidth="1.6" />
          <circle cx="46" cy="28" r="4" fill={accentColor} stroke={strokeColor} strokeWidth="1.5" />
        </svg>
      );
    }
  }

  // 5. SHIRT CUFFLINK SHAPE (دائري / مربع / مستطيل)
  if (category === 'shirt_cufflink') {
    if (optionId === 'round') {
      return (
        <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
          <rect x="14" y="14" width="38" height="28" rx="2.5" fill={fillColor} opacity="0.55" stroke={strokeColor} strokeWidth="1.4" />
          <line x1="39" y1="28" x2="54" y2="28" stroke={strokeColor} strokeWidth="2" />
          <rect x="52" y="22" width="4" height="12" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
          <circle cx="38" cy="28" r="9.5" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
          <circle cx="38" cy="28" r="5" fill={accentColor} opacity="0.7" stroke={strokeColor} strokeWidth="1" />
        </svg>
      );
    }
    if (optionId === 'square') {
      return (
        <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
          <rect x="14" y="14" width="38" height="28" rx="2.5" fill={fillColor} opacity="0.55" stroke={strokeColor} strokeWidth="1.4" />
          <line x1="39" y1="28" x2="54" y2="28" stroke={strokeColor} strokeWidth="2" />
          <rect x="52" y="22" width="4" height="12" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="28.5" y="18.5" width="19" height="19" rx="2.5" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
          <rect x="33" y="23" width="10" height="10" rx="1.2" fill={accentColor} opacity="0.7" stroke={strokeColor} strokeWidth="1" />
        </svg>
      );
    }
    if (optionId === 'rectangle') {
      return (
        <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
          <rect x="14" y="14" width="38" height="28" rx="2.5" fill={fillColor} opacity="0.55" stroke={strokeColor} strokeWidth="1.4" />
          <line x1="42" y1="28" x2="56" y2="28" stroke={strokeColor} strokeWidth="2" />
          <rect x="54" y="22" width="4" height="12" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="24" y="21" width="24" height="14" rx="2.5" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
          <line x1="29" y1="28" x2="43" y2="28" stroke={accentColor} strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    }
  }

  // 6. SHIRT POCKETS
  if (category === 'shirt_pocket') {
    switch (optionId) {
      case 'left_chest': // جيب صدر يسار قياسي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="8" width="44" height="40" rx="3" fill={fillColor} opacity="0.35" stroke={strokeColor} strokeWidth="1.3" />
            <line x1="40" y1="8" x2="40" y2="48" stroke={accentColor} strokeWidth="1" />
            <path d="M 43 17 L 57 17 L 57 31 L 50 35 L 43 31 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="43" y1="21" x2="57" y2="21" stroke={accentColor} strokeWidth="1" />
          </svg>
        );

      case 'none': // بدون جيب (سادة)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="8" width="44" height="40" rx="3" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.6" />
            <line x1="40" y1="8" x2="40" y2="48" stroke={strokeColor} strokeWidth="1.3" />
            <circle cx="40" cy="18" r="1.5" fill={accentColor} />
            <circle cx="40" cy="30" r="1.5" fill={accentColor} />
            <circle cx="40" cy="42" r="1.5" fill={accentColor} />
          </svg>
        );

      case 'mitered_chest': // جيب صدر مشطوف الزوايا
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="8" width="44" height="40" rx="3" fill={fillColor} opacity="0.35" stroke={strokeColor} strokeWidth="1.3" />
            <line x1="40" y1="8" x2="40" y2="48" stroke={accentColor} strokeWidth="1" />
            {/* Mitered beveled corners */}
            <path d="M 43 17 L 57 17 L 57 31 L 53 35 L 47 35 L 43 31 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="43" y1="21" x2="57" y2="21" stroke={accentColor} strokeWidth="1" />
          </svg>
        );

      case 'dual_flap': // جيبان بغطاء وأزرار
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="14" y="8" width="52" height="40" rx="3" fill={fillColor} opacity="0.35" stroke={strokeColor} strokeWidth="1.3" />
            <line x1="40" y1="8" x2="40" y2="48" stroke={accentColor} strokeWidth="1" />
            {/* Left Pocket + Flap */}
            <rect x="19" y="18" width="16" height="17" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <path d="M 19 18 L 35 18 L 35 23 L 27 26 L 19 23 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="27" cy="23.5" r="1.3" fill={accentColor} />
            {/* Right Pocket + Flap */}
            <rect x="45" y="18" width="16" height="17" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <path d="M 45 18 L 61 18 L 61 23 L 53 26 L 45 23 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="53" cy="23.5" r="1.3" fill={accentColor} />
          </svg>
        );

      default:
        return null;
    }
  }

  // 7. SHIRT BUTTONS
  if (category === 'shirt_button') {
    const btnFill = colorHex || fillColor;
    const isLight =
      btnFill.toLowerCase() === '#faf8f2' ||
      btnFill.toLowerCase() === '#ffffff' ||
      btnFill.toLowerCase() === '#cbd5e1';
    const holeColor = isLight ? '#475569' : '#f8fafc';
    const rimStroke = selected ? strokeColor : isLight ? '#94a3b8' : strokeColor;
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <circle cx="40" cy="28" r="15" fill={btnFill} stroke={rimStroke} strokeWidth="2.2" />
        <circle cx="40" cy="28" r="11" fill="none" stroke={holeColor} strokeOpacity="0.45" strokeWidth="1" />

        {optionId === 'pearl_white' && (
          <path
            d="M 30 22 Q 36 16 46 19"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.85"
          />
        )}

        {optionId === 'smoke_grey' && (
          <circle
            cx="40"
            cy="28"
            r="8.2"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.25"
            strokeWidth="1.2"
          />
        )}

        {optionId === 'wood_horn' && (
          <>
            <path d="M 28 24 Q 40 21 52 25" stroke="#3E2312" strokeOpacity="0.4" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M 29 32 Q 40 35 51 31" stroke="#3E2312" strokeOpacity="0.35" strokeWidth="1.2" strokeLinecap="round" />
          </>
        )}

        <circle cx="36.8" cy="24.8" r="1.6" fill={holeColor} />
        <circle cx="43.2" cy="24.8" r="1.6" fill={holeColor} />
        <circle cx="36.8" cy="31.2" r="1.6" fill={holeColor} />
        <circle cx="43.2" cy="31.2" r="1.6" fill={holeColor} />

        {optionId === 'navy_contrast' && (
          <>
            <line x1="36.8" y1="24.8" x2="43.2" y2="31.2" stroke="#F8FAFC" strokeWidth="1.3" strokeLinecap="round" />
            <line x1="43.2" y1="24.8" x2="36.8" y2="31.2" stroke="#F8FAFC" strokeWidth="1.3" strokeLinecap="round" />
          </>
        )}
      </svg>
    );
  }

  // 8. SHIRT FABRICS
  if (category === 'shirt_fabric') {
    switch (optionId) {
      case 'egyptian_cotton':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <path d="M 24 22 Q 40 16 56 22" stroke={accentColor} strokeWidth="1.3" />
            <path d="M 24 30 Q 40 24 56 30" stroke={accentColor} strokeWidth="1.3" />
            <path d="M 24 38 Q 40 32 56 38" stroke={accentColor} strokeWidth="1.3" />
          </svg>
        );
      case 'oxford_weave':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <rect x="24" y="16" width="8" height="8" fill={accentColor} opacity="0.45" />
            <rect x="40" y="16" width="8" height="8" fill={accentColor} opacity="0.45" />
            <rect x="32" y="24" width="8" height="8" fill={accentColor} opacity="0.45" />
            <rect x="48" y="24" width="8" height="8" fill={accentColor} opacity="0.45" />
            <rect x="24" y="32" width="8" height="8" fill={accentColor} opacity="0.45" />
            <rect x="40" y="32" width="8" height="8" fill={accentColor} opacity="0.45" />
          </svg>
        );
      case 'poplin_crisp':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <line x1="22" y1="18" x2="58" y2="18" stroke={accentColor} strokeWidth="1.1" />
            <line x1="22" y1="25" x2="58" y2="25" stroke={accentColor} strokeWidth="1.1" />
            <line x1="22" y1="32" x2="58" y2="32" stroke={accentColor} strokeWidth="1.1" />
            <line x1="22" y1="39" x2="58" y2="39" stroke={accentColor} strokeWidth="1.1" />
          </svg>
        );
      case 'linen_breeze':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <line x1="22" y1="18" x2="38" y2="18" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="42" y1="24" x2="58" y2="24" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="24" y1="31" x2="46" y2="31" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="34" y1="38" x2="56" y2="38" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        );
      case 'twill_herringbone':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <path d="M 22 42 L 42 14 M 32 42 L 52 14 M 42 42 L 58 20 M 22 28 L 32 14" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );
      default:
        return null;
    }
  }

  return null;
};
