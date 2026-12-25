import React from 'react';
import { GarmentVisualProps } from './GarmentVisualsShirt';
import { resolveCanonicalPantsCutId } from '../../data/pantsOptions';

export const renderPantsVisual = ({
  category,
  optionId,
  strokeColor,
  fillColor,
  accentColor,
  className = '',
}: GarmentVisualProps): React.ReactElement | null => {
  // 1. PANTS FIT (5 canonical silhouettes)
  if (category === 'pants_cut') {
    const canonicalCut = resolveCanonicalPantsCutId(optionId);
    switch (canonicalCut) {
      case 'slim_fit': // ضيق نسبيًا
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 27.5 7 L 52.5 7 C 53.8 14, 52 26, 49.2 50 L 43.4 50 C 42.8 34, 41.5 24, 40 23.5 C 38.5 24, 37.2 34, 36.6 50 L 30.8 50 C 28 26, 26.2 14, 27.5 7 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="27.5" y1="12" x2="52.5" y2="12" stroke={strokeColor} strokeWidth="1.2" />
            <path d="M 20 34 L 25.5 34 M 60 34 L 54.5 34" stroke={accentColor} strokeWidth="1.35" strokeLinecap="round" />
          </svg>
        );

      case 'regular_fit': // متوسط
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 26.5 7 L 53.5 7 C 56 15, 55.2 26, 53.5 50 L 43 50 C 42.5 34, 41.5 25, 40 24.5 C 38.5 25, 37.5 34, 37 50 L 26.5 50 C 24.8 26, 24 15, 26.5 7 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="26.5" y1="12" x2="53.5" y2="12" stroke={strokeColor} strokeWidth="1.2" />
            <line x1="31.5" y1="16" x2="31.5" y2="48" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
            <line x1="48.5" y1="16" x2="48.5" y2="48" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'straight_fit': // مستقيم
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 26.5 7 L 53.5 7 C 55.2 14, 55.2 21, 55.2 50 L 42.8 50 L 42 25 Q 40 23.5 38 25 L 37.2 50 L 24.8 50 C 24.8 21, 24.8 14, 26.5 7 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="26.5" y1="12" x2="53.5" y2="12" stroke={strokeColor} strokeWidth="1.2" />
            <line x1="21.5" y1="20" x2="21.5" y2="48" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="58.5" y1="20" x2="58.5" y2="48" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        );

      case 'tapered_fit': // واسع من الأعلى ويضيق تدريجيًا للأسفل
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 26.5 7 L 53.5 7 C 58.5 15, 58 23, 50.5 50 L 43.2 50 C 42.8 34, 41.5 25, 40 24.5 C 38.5 25, 37.2 34, 36.8 50 L 29.5 50 C 22 23, 21.5 15, 26.5 7 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="26.5" y1="12" x2="53.5" y2="12" stroke={strokeColor} strokeWidth="1.2" />
            <path d="M 20.5 21 L 25.5 44 M 59.5 21 L 54.5 44" stroke={accentColor} strokeWidth="1.25" strokeLinecap="round" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'wide_fit': // واسع
      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 25.5 7 L 54.5 7 C 58.5 16, 59 29, 58 50 L 42.4 50 C 42 35, 41.5 26, 40 25.5 C 38.5 26, 38 35, 37.6 50 L 22 50 C 21 29, 21.5 16, 25.5 7 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="25.5" y1="12" x2="54.5" y2="12" stroke={strokeColor} strokeWidth="1.2" />
            <path d="M 28.5 22 L 27.5 48 M 51.5 22 L 52.5 48" stroke={accentColor} strokeWidth="1.05" strokeDasharray="2 1.5" />
          </svg>
        );
    }
  }

  // 2. PANTS RISE (ارتفاع الخصر)
  if (category === 'pants_rise') {
    switch (optionId) {
      case 'low_rise': // منخفض
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Reference mid-waist marker above */}
            <line x1="18" y1="13" x2="62" y2="13" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" opacity="0.65" />
            {/* Lower waistband */}
            <path d="M 21 22 L 59 22 L 62 49 L 44 49 L 40 36 L 36 49 L 18 49 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="21" y="22" width="38" height="6.5" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <circle cx="40" cy="25.2" r="1.4" fill={accentColor} />
            {/* Downward rise indicator */}
            <path d="M 14 13 L 14 23 M 12 20 L 14 23 L 16 20" stroke={accentColor} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      case 'mid_rise': // متوسط
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <line x1="16" y1="16" x2="64" y2="16" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" opacity="0.55" />
            <path d="M 22 15 L 58 15 L 62 49 L 44 49 L 40 34 L 36 49 L 18 49 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="22" y="15" width="36" height="7" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <circle cx="40" cy="18.5" r="1.5" fill={accentColor} />
            <line x1="40" y1="22" x2="40" y2="33" stroke={strokeColor} strokeWidth="1.2" />
          </svg>
        );

      case 'high_rise': // مرتفع
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Reference mid-waist line lower than high waistband */}
            <line x1="16" y1="17" x2="64" y2="17" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" opacity="0.65" />
            <path d="M 23 8 L 57 8 L 62 49 L 44 49 L 40 33 L 36 49 L 18 49 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="23" y="8" width="34" height="8" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <circle cx="40" cy="12" r="1.5" fill={accentColor} />
            <line x1="40" y1="16" x2="40" y2="31" stroke={strokeColor} strokeWidth="1.2" />
            {/* Upward rise indicator */}
            <path d="M 14 19 L 14 9 M 12 12 L 14 9 L 16 12" stroke={accentColor} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 3. PANTS PLEATS (الثنيات الأمامية)
  if (category === 'pants_pleats') {
    switch (optionId) {
      case 'no_pleats': // بدون ثنيات
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 11 L 62 11 L 60 48 L 43 48 L 40 35 L 37 48 L 20 48 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="18" y="11" width="44" height="7" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <line x1="40" y1="18" x2="40" y2="33" stroke={strokeColor} strokeWidth="1.2" />
            <circle cx="40" cy="14.5" r="1.5" fill={accentColor} />
          </svg>
        );

      case 'single_pleat': // ثنية واحدة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 11 L 62 11 L 60 48 L 43 48 L 40 35 L 37 48 L 20 48 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="18" y="11" width="44" height="7" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <line x1="40" y1="18" x2="40" y2="33" stroke={strokeColor} strokeWidth="1.1" />
            {/* Single sharp vertical pleat fold on left & right */}
            <line x1="29" y1="18" x2="29" y2="38" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
            <line x1="51" y1="18" x2="51" y2="38" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
            <line x1="29" y1="18" x2="29" y2="38" stroke={strokeColor} strokeWidth="0.9" strokeLinecap="round" />
            <line x1="51" y1="18" x2="51" y2="38" stroke={strokeColor} strokeWidth="0.9" strokeLinecap="round" />
          </svg>
        );

      case 'double_pleats': // ثنيتان
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 11 L 62 11 L 60 48 L 43 48 L 40 35 L 37 48 L 20 48 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="18" y="11" width="44" height="7" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <line x1="40" y1="18" x2="40" y2="33" stroke={strokeColor} strokeWidth="1.1" />
            {/* Double pleats per side */}
            <line x1="30.5" y1="18" x2="30.5" y2="39" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
            <line x1="24.5" y1="18" x2="24" y2="33" stroke={accentColor} strokeWidth="1.7" strokeLinecap="round" />
            <line x1="49.5" y1="18" x2="49.5" y2="39" stroke={accentColor} strokeWidth="2" strokeLinecap="round" />
            <line x1="55.5" y1="18" x2="56" y2="33" stroke={accentColor} strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 4. PANTS POCKETS (تصميم الجيوب - مطور بتفاصيل الفتحة والبطانة والخياطة)
  if (category === 'pants_pocket') {
    switch (optionId) {
      case 'slant_side': // جيوب أمامية مائلة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 17 9 L 63 9 L 58 48 L 22 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="17" y1="15.5" x2="63" y2="15.5" stroke={strokeColor} strokeWidth="1.3" />
            {/* Pocket-bag soft contour */}
            <path d="M 29 16 Q 34 32, 24 41" stroke={accentColor} strokeWidth="0.9" opacity="0.4" strokeLinecap="round" />
            <path d="M 51 16 Q 46 32, 56 41" stroke={accentColor} strokeWidth="0.9" opacity="0.4" strokeLinecap="round" />
            {/* Left & Right slanted pocket openings + facing lip & pick-stitch */}
            <path d="M 26 15.5 Q 23.5 26, 20.2 35.5" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M 28.2 16.5 Q 25.8 26.5, 22.8 35.5" stroke={accentColor} strokeWidth="0.95" strokeDasharray="1.5 1.2" />
            <line x1="24" y1="15.5" x2="28" y2="15.5" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="18.6" y1="35.5" x2="22.4" y2="35.5" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <path d="M 54 15.5 Q 56.5 26, 59.8 35.5" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M 51.8 16.5 Q 54.2 26.5, 57.2 35.5" stroke={accentColor} strokeWidth="0.95" strokeDasharray="1.5 1.2" />
            <line x1="52" y1="15.5" x2="56" y2="15.5" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="57.6" y1="35.5" x2="61.4" y2="35.5" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        );

      case 'straight_besom': // جيوب أمامية مستقيمة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 17 9 L 63 9 L 58 48 L 22 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="17" y1="15.5" x2="63" y2="15.5" stroke={strokeColor} strokeWidth="1.3" />
            {/* Vertical double-welt besom openings with horizontal bartacks */}
            <rect x="21" y="19" width="2.8" height="20" rx="0.8" fill={strokeColor} />
            <line x1="19.5" y1="19" x2="25.2" y2="19" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="19.5" y1="39" x2="25.2" y2="39" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="25.6" y1="20.2" x2="25.6" y2="37.8" stroke={accentColor} strokeWidth="0.95" strokeDasharray="1.5 1.2" />
            <rect x="56.2" y="19" width="2.8" height="20" rx="0.8" fill={strokeColor} />
            <line x1="54.8" y1="19" x2="60.5" y2="19" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="54.8" y1="39" x2="60.5" y2="39" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="54.4" y1="20.2" x2="54.4" y2="37.8" stroke={accentColor} strokeWidth="0.95" strokeDasharray="1.5 1.2" />
          </svg>
        );

      case 'back_plain': // جيوب خلفية عادية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 17 9 L 63 9 L 58 48 L 22 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="17" y1="15.5" x2="63" y2="15.5" stroke={strokeColor} strokeWidth="1.3" />
            {/* Center back seat seam + rear darts */}
            <line x1="40" y1="15.5" x2="40" y2="48" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            <line x1="28.5" y1="15.5" x2="29" y2="26" stroke={strokeColor} strokeWidth="1.1" />
            <line x1="51.5" y1="15.5" x2="51" y2="26" stroke={strokeColor} strokeWidth="1.1" />
            {/* Double-welt jetted back pockets */}
            <rect x="21.5" y="26.5" width="14.5" height="3.8" rx="1" fill={strokeColor} />
            <line x1="22.8" y1="28.4" x2="34.7" y2="28.4" stroke={accentColor} strokeWidth="0.8" />
            <rect x="44" y="26.5" width="14.5" height="3.8" rx="1" fill={strokeColor} />
            <line x1="45.3" y1="28.4" x2="57.2" y2="28.4" stroke={accentColor} strokeWidth="0.8" />
          </svg>
        );

      case 'back_buttoned': // جيوب خلفية بأزرار
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 17 9 L 63 9 L 58 48 L 22 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="17" y1="15.5" x2="63" y2="15.5" stroke={strokeColor} strokeWidth="1.3" />
            <line x1="40" y1="15.5" x2="40" y2="48" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            <line x1="28.5" y1="15.5" x2="29" y2="25" stroke={strokeColor} strokeWidth="1.1" />
            <line x1="51.5" y1="15.5" x2="51" y2="25" stroke={strokeColor} strokeWidth="1.1" />
            <rect x="21.5" y="25.5" width="14.5" height="3.6" rx="1" fill={strokeColor} />
            <rect x="44" y="25.5" width="14.5" height="3.6" rx="1" fill={strokeColor} />
            {/* Button loops and prominent buttons */}
            <path d="M 26.5 28.8 L 28.75 34.5 L 31 28.8" fill={fillColor} stroke={strokeColor} strokeWidth="1" strokeLinejoin="round" />
            <circle cx="28.75" cy="33.4" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.95" />
            <path d="M 49 28.8 L 51.25 34.5 L 53.5 28.8" fill={fillColor} stroke={strokeColor} strokeWidth="1" strokeLinejoin="round" />
            <circle cx="51.25" cy="33.4" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.95" />
          </svg>
        );

      case 'side_cargo': // جيوب جانبية (فخذ)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 23 8 L 57 8 L 54.5 48 L 43 48 L 40 26 L 37 48 L 25.5 48 Z" fill={fillColor} opacity="0.55" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            {/* Outer thigh 3D pleated bellows cargo pockets */}
            <g transform="rotate(-4 22.5 31)">
              <rect x="17" y="24" width="2.2" height="14" rx="0.6" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
              <rect x="19" y="23.5" width="8.5" height="15" rx="1.3" fill={fillColor} stroke={strokeColor} strokeWidth="1.45" />
              <line x1="23.25" y1="29" x2="23.25" y2="37.5" stroke={accentColor} strokeWidth="1.1" />
              <path d="M 18.6 23.5 L 27.9 23.5 L 27.9 27.8 L 23.25 29.8 L 18.6 27.8 Z" fill={accentColor} stroke={strokeColor} strokeWidth="1.05" strokeLinejoin="round" />
              <circle cx="23.25" cy="27.2" r="1.15" fill={strokeColor} />
            </g>
            <g transform="rotate(4 57.5 31)">
              <rect x="60.8" y="24" width="2.2" height="14" rx="0.6" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
              <rect x="52.5" y="23.5" width="8.5" height="15" rx="1.3" fill={fillColor} stroke={strokeColor} strokeWidth="1.45" />
              <line x1="56.75" y1="29" x2="56.75" y2="37.5" stroke={accentColor} strokeWidth="1.1" />
              <path d="M 52.1 23.5 L 61.4 23.5 L 61.4 27.8 L 56.75 29.8 L 52.1 27.8 Z" fill={accentColor} stroke={strokeColor} strokeWidth="1.05" strokeLinejoin="round" />
              <circle cx="56.75" cy="27.2" r="1.15" fill={strokeColor} />
            </g>
          </svg>
        );

      case 'flap_coin': // جيوب مائلة + جيب ساعة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 17 9 L 63 9 L 58 48 L 22 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="17" y1="15.5" x2="63" y2="15.5" stroke={strokeColor} strokeWidth="1.3" />
            <path d="M 26 15.5 Q 23.5 26, 20.2 35.5" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M 54 15.5 Q 56.5 26, 59.8 35.5" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" />
            {/* Small buttoned watch/coin pocket */}
            <path d="M 29.5 18.5 L 39.5 18.5 L 39.5 23.2 L 34.5 25.4 L 29.5 23.2 Z" fill={accentColor} stroke={strokeColor} strokeWidth="1.1" strokeLinejoin="round" />
            <circle cx="34.5" cy="22.1" r="1.1" fill={strokeColor} />
          </svg>
        );

      case 'minimal_hidden': // جيوب مخفية سادة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 17 9 L 63 9 L 58 48 L 22 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="17" y1="15.5" x2="63" y2="15.5" stroke={strokeColor} strokeWidth="1.3" />
            <line x1="19.5" y1="19" x2="21.5" y2="36" stroke={accentColor} strokeWidth="1" strokeDasharray="1.8 1.5" />
            <line x1="60.5" y1="19" x2="58.5" y2="36" stroke={accentColor} strokeWidth="1" strokeDasharray="1.8 1.5" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 5. PANTS HEM (نهاية البنطلون - 4 خيارات)
  if (category === 'pants_hem') {
    switch (optionId) {
      case 'plain_hem': // نهاية عادية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 24 10 L 56 10 L 54 45 L 26 45 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="26" y1="40" x2="54" y2="40" stroke={accentColor} strokeWidth="1.2" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'turn_up_cuff': // نهاية مثنية (Cuffed)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 24 10 L 56 10 L 54 34 L 26 34 Z" fill={fillColor} opacity="0.55" stroke={strokeColor} strokeWidth="1.6" />
            <rect x="24" y="34" width="32" height="12" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
            <line x1="25" y1="38" x2="55" y2="38" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'cropped_hem': // نهاية قصيرة (Cropped)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Ankle & foot line below cropped leg */}
            <line x1="18" y1="47" x2="62" y2="47" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 2" />
            <rect x="33" y="34" width="14" height="13" rx="2" fill={accentColor} opacity="0.35" stroke={strokeColor} strokeWidth="1.1" />
            {/* Shorter leg above ankle */}
            <path d="M 25 8 L 55 8 L 52 34 L 28 34 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="28.5" y1="30" x2="51.5" y2="30" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'elastic_hem': // نهاية مطاطية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 23 10 L 57 10 L 53 35 L 27 35 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            {/* Gathered ribbed elastic cuff */}
            <rect x="27" y="35" width="26" height="9" rx="2.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" />
            <line x1="32" y1="35.5" x2="32" y2="43.5" stroke={accentColor} strokeWidth="1.2" />
            <line x1="37" y1="35.5" x2="37" y2="43.5" stroke={accentColor} strokeWidth="1.2" />
            <line x1="43" y1="35.5" x2="43" y2="43.5" stroke={accentColor} strokeWidth="1.2" />
            <line x1="48" y1="35.5" x2="48" y2="43.5" stroke={accentColor} strokeWidth="1.2" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 6. PANTS CREASE (خط الكي)
  if (category === 'pants_crease') {
    switch (optionId) {
      case 'no_crease': // بدون خط كي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 25 8 L 55 8 L 54 48 L 42.5 48 L 40 25 L 37.5 48 L 26 48 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <line x1="25" y1="13" x2="55" y2="13" stroke={strokeColor} strokeWidth="1.2" />
          </svg>
        );

      case 'front_crease': // خط كي أمامي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 25 8 L 55 8 L 54 48 L 42.5 48 L 40 25 L 37.5 48 L 26 48 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" strokeLinejoin="round" />
            <line x1="25" y1="13" x2="55" y2="13" stroke={strokeColor} strokeWidth="1.2" />
            {/* Sharp crisp vertical center press creases */}
            <line x1="32" y1="17" x2="31.5" y2="46.5" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
            <line x1="48" y1="17" x2="48.5" y2="46.5" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
            <line x1="32" y1="17" x2="31.5" y2="46.5" stroke={strokeColor} strokeWidth="0.9" strokeLinecap="round" />
            <line x1="48" y1="17" x2="48.5" y2="46.5" stroke={strokeColor} strokeWidth="0.9" strokeLinecap="round" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 7. PANTS CLOSURE (طريقة الإغلاق: سحاب / أزرار)
  if (category === 'pants_closure') {
    switch (optionId) {
      case 'zip_button': // سحاب
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 10 L 58 10 L 56 48 L 24 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.4" />
            <rect x="22" y="10" width="36" height="9" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <path d="M 40 19 L 40 42 Q 40 46 35 46" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
            {/* Zipper teeth */}
            <line x1="40" y1="19" x2="40" y2="41" stroke={strokeColor} strokeWidth="2" />
            <line x1="38.5" y1="22" x2="41.5" y2="22" stroke={accentColor} strokeWidth="1" />
            <line x1="38.5" y1="26" x2="41.5" y2="26" stroke={accentColor} strokeWidth="1" />
            <line x1="38.5" y1="30" x2="41.5" y2="30" stroke={accentColor} strokeWidth="1" />
            <line x1="38.5" y1="34" x2="41.5" y2="34" stroke={accentColor} strokeWidth="1" />
            <circle cx="40" cy="14.5" r="2.4" fill={accentColor} stroke={strokeColor} strokeWidth="1" />
          </svg>
        );

      case 'button_fly': // أزرار
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 10 L 58 10 L 56 48 L 24 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.4" />
            <rect x="22" y="10" width="36" height="9" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <path d="M 35 19 L 35 45 L 45 45 L 45 19" fill={fillColor} stroke={strokeColor} strokeWidth="1.3" />
            <circle cx="40" cy="14.5" r="2.2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="40" cy="24" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="40" cy="32" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="40" cy="40" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
          </svg>
        );

      default:
        return null;
    }
  }

  // 8. PANTS FABRIC
  if (category === 'pants_fabric') {
    switch (optionId) {
      case 'wool_suiting':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <line x1="22" y1="18" x2="58" y2="18" stroke={accentColor} strokeWidth="1.2" strokeDasharray="3 1.5" />
            <line x1="22" y1="28" x2="58" y2="28" stroke={accentColor} strokeWidth="1.2" strokeDasharray="3 1.5" />
            <line x1="22" y1="38" x2="58" y2="38" stroke={accentColor} strokeWidth="1.2" strokeDasharray="3 1.5" />
          </svg>
        );
      case 'cotton_twill':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <path d="M 22 42 L 42 14 M 34 42 L 54 14 M 46 42 L 58 24" stroke={accentColor} strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        );
      case 'gabardine_stretch':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <path d="M 24 28 Q 40 20 56 28 M 24 36 Q 40 28 56 36" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 26 19 L 22 19 M 54 19 L 58 19" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
          </svg>
        );
      case 'linen_summer':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <line x1="23" y1="19" x2="40" y2="19" stroke={accentColor} strokeWidth="1.4" />
            <line x1="40" y1="27" x2="57" y2="27" stroke={accentColor} strokeWidth="1.4" />
            <line x1="25" y1="36" x2="51" y2="36" stroke={accentColor} strokeWidth="1.4" />
          </svg>
        );
      case 'tropical_light':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <circle cx="30" cy="20" r="1.4" fill={accentColor} />
            <circle cx="40" cy="20" r="1.4" fill={accentColor} />
            <circle cx="50" cy="20" r="1.4" fill={accentColor} />
            <circle cx="35" cy="28" r="1.4" fill={accentColor} />
            <circle cx="45" cy="28" r="1.4" fill={accentColor} />
            <circle cx="30" cy="36" r="1.4" fill={accentColor} />
            <circle cx="40" cy="36" r="1.4" fill={accentColor} />
            <circle cx="50" cy="36" r="1.4" fill={accentColor} />
          </svg>
        );
       default:
         return null;
     }
   }

  // 9. PANTS BELT (أحزمة البنطال)
  if (category === 'pants_belt') {
    switch (optionId) {
      case 'none':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="20" width="44" height="16" rx="2" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <line x1="22" y1="28" x2="58" y2="28" stroke={accentColor} strokeWidth="1.2" strokeDasharray="2 2" />
          </svg>
        );
      case 'leather_black':
      case 'leather_brown':
      case 'suede_tan':
      case 'woven_navy':
      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="16" width="44" height="24" rx="3" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
            <rect x="18" y="20" width="44" height="12" rx="1.5" fill={optionId === 'leather_black' ? '#14161B' : optionId === 'leather_brown' ? '#422B1E' : optionId === 'suede_tan' ? '#8C6743' : '#1B2C42'} stroke={strokeColor} strokeWidth="1" />
            <rect x="34" y="18" width="12" height="16" rx="2" fill="none" stroke={accentColor} strokeWidth="2.2" />
            <circle cx="40" cy="26" r="1.5" fill={accentColor} />
          </svg>
        );
    }
  }

  // 10. PANTS WAISTBAND (تصميم الكمر - 4 خيارات)
  if (category === 'pants_waist') {
    switch (optionId) {
      case 'belt_loops': // حلقات حزام
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 14 14 L 66 14 L 63 44 L 17 44 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.4" />
            <rect x="14" y="14" width="52" height="12" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
            <rect x="20" y="13" width="4.5" height="14" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <rect x="33" y="13" width="4.5" height="14" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <rect x="46" y="13" width="4.5" height="14" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <rect x="56" y="13" width="4.5" height="14" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <circle cx="41.5" cy="20" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <line x1="40" y1="26" x2="40" y2="43" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'extended_tab': // كمر رسمي نظيف بلسان ممتد
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 14 14 L 66 14 L 63 44 L 17 44 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.4" />
            <rect x="14" y="14" width="52" height="12" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
            {/* Extended Savile-Row tongue tab */}
            <path d="M 38 15.5 L 54 15.5 L 58 20 L 54 24.5 L 38 24.5 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="51" cy="20" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <line x1="16" y1="23.5" x2="36" y2="23.5" stroke={accentColor} strokeWidth="0.9" strokeDasharray="2 1.5" />
            <line x1="40" y1="26" x2="40" y2="43" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'side_adjusters': // مشابك ضبط جانبية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 14 14 L 66 14 L 63 44 L 17 44 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.4" />
            <rect x="14" y="14" width="52" height="12" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
            {/* Left & Right side adjuster straps with metal buckles */}
            <path d="M 14 17.5 L 28 17.5 L 30.5 20 L 28 22.5 L 14 22.5 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" />
            <rect x="20.5" y="16.8" width="4.5" height="6.4" rx="1" fill="none" stroke={accentColor} strokeWidth="1.7" />
            <path d="M 66 17.5 L 52 17.5 L 49.5 20 L 52 22.5 L 66 22.5 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" />
            <rect x="55" y="16.8" width="4.5" height="6.4" rx="1" fill="none" stroke={accentColor} strokeWidth="1.7" />
            <line x1="40" y1="26" x2="40" y2="43" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'elastic_waist': // خصر مطاطي مريح
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 14 14 L 66 14 L 63 44 L 17 44 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.4" />
            <rect x="14" y="14" width="52" height="12" rx="2.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
            {[20, 26, 32, 48, 54, 60].map((x) => (
              <line key={x} x1={x} y1="15.5" x2={x} y2="24.5" stroke={accentColor} strokeWidth="1.35" strokeLinecap="round" />
            ))}
            <line x1="16" y1="20" x2="64" y2="20" stroke={strokeColor} strokeWidth="0.9" strokeDasharray="2 2" opacity="0.6" />
            <line x1="40" y1="26" x2="40" y2="43" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
          </svg>
        );

      default:
        return null;
    }
  }

  return null;
};
