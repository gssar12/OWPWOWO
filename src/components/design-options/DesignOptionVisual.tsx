import React from 'react';
import { renderShirtVisual } from './GarmentVisualsShirt';
import { renderPantsVisual } from './GarmentVisualsPants';
import { renderYalakAndSuitVisual } from './GarmentVisualsYalakSuit';

export type DesignCategory =
  | 'collar'
  | 'cuff'
  | 'sleeve'
  | 'placket'
  | 'pocket'
  | 'thobe_cut'
  | 'button'
  | 'fabric'
  | 'thobe_embroidery'
  | 'shirt_collar'
  | 'shirt_placket'
  | 'shirt_cuff'
  | 'shirt_cuff_closure'
  | 'shirt_cufflink'
  | 'shirt_pocket'
  | 'shirt_button'
  | 'shirt_fabric'
  | 'pants_cut'
  | 'pants_rise'
  | 'pants_pleats'
  | 'pants_waist'
  | 'pants_closure'
  | 'pants_hem'
  | 'pants_crease'
  | 'pants_pocket'
  | 'pants_belt'
  | 'pants_fabric'
  | 'yalak_model'
  | 'yalak_collar'
  | 'yalak_opening'
  | 'yalak_button'
  | 'yalak_pocket'
  | 'yalak_trim'
  | 'yalak_fabric'
  | 'suit_collar'
  | 'suit_opening'
  | 'suit_sleeve'
  | 'suit_button'
  | 'suit_pocket'
  | 'suit_fabric'
  | 'suit_vest_collar'
  | 'suit_vest_button'
  | 'suit_vest_pocket';

interface DesignOptionVisualProps {
  category: DesignCategory;
  optionId: string;
  selected?: boolean;
  className?: string;
  colorHex?: string;
}

export const DesignOptionVisual: React.FC<DesignOptionVisualProps> = React.memo(({
  category,
  optionId,
  selected = false,
  className = '',
  colorHex
}) => {
  const uid = React.useId().replace(/:/g, '');
  const strokeColor = selected ? 'var(--kh-svg-stroke-selected, #92400e)' : 'var(--kh-svg-stroke, #57534e)'; // amber-800 : stone-600
  const fillColor = selected ? 'var(--kh-svg-fill-selected, #fef3c7)' : 'var(--kh-svg-fill, #f5f5f4)'; // amber-100 : stone-100
  const accentColor = selected ? 'var(--kh-svg-accent-selected, #d97706)' : 'var(--kh-svg-accent, #a8a29e)'; // amber-600 : stone-400

  if (category.startsWith('shirt_')) {
    const rendered = renderShirtVisual({
      category,
      optionId,
      selected,
      strokeColor,
      fillColor,
      accentColor,
      className,
      colorHex,
    });
    if (rendered) return rendered;
  }

  if (category.startsWith('pants_')) {
    const rendered = renderPantsVisual({
      category,
      optionId,
      selected,
      strokeColor,
      fillColor,
      accentColor,
      className,
      colorHex,
    });
    if (rendered) return rendered;
  }

  if (category.startsWith('yalak_') || category.startsWith('suit_')) {
    const rendered = renderYalakAndSuitVisual({
      category,
      optionId,
      selected,
      strokeColor,
      fillColor,
      accentColor,
      className,
      colorHex,
    });
    if (rendered) return rendered;
  }

  // 1. COLLAR VISUALS (الياقات - أسلوب رسم موحد ومتكامل مع تفاصيل الخياطة الحقيقية)
  if (category === 'collar') {
    switch (optionId) {
      case 'collar_turn_down': // سعودي قلاب كلاسيك
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Inner Collar Stand Backing */}
            <path d="M 28 16 Q 40 10 52 16 L 50 24 Q 40 28 30 24 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            {/* Chest Placket Strip */}
            <rect x="36" y="24" width="8" height="28" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <line x1="37.5" y1="26" x2="37.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="42.5" y1="26" x2="42.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Left & Right Folded Lapels */}
            <path d="M 27 16 L 33 34 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinejoin="round" />
            <path d="M 53 16 L 47 34 L 40 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinejoin="round" />
            {/* Lapel Edge Running Stitches */}
            <line x1="29" y1="18" x2="33" y2="32" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.5 1" />
            <line x1="51" y1="18" x2="47" y2="32" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.5 1" />
            {/* Back Neck Rim */}
            <path d="M 27 16 Q 40 10 53 16" stroke={strokeColor} strokeWidth="2" fill="none" />
            {/* Buttons on Placket Throat */}
            <circle cx="40" cy="29" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="38" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
          </svg>
        );

      case 'collar_kuwaiti': // كويتي V مفتوح سبعة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Deep Open V Throat Backing */}
            <path d="M 28 16 Q 40 9 52 16 Q 45 26 40 36 Q 35 26 28 16 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.2" strokeLinejoin="round" />
            {/* Back Collar Stand Roll */}
            <path d="M 28 16 Q 40 9 52 16 L 50 20 Q 40 15 30 20 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            {/* Tailored Curved V-Collar Wings */}
            <path d="M 28 16 C 25.5 19.5, 26.8 25.5, 31 31.2 Q 35.2 36.2, 39.6 36.8 L 40 34.8 Q 34 26, 30 16.5 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.75" strokeLinejoin="round" />
            <path d="M 52 16 C 54.5 19.5, 53.2 25.5, 49 31.2 Q 44.8 36.2, 40.4 36.8 L 40 34.8 Q 46 26, 50 16.5 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.75" strokeLinejoin="round" />
            {/* Crisp Open V Throat Rim */}
            <path d="M 30 16.5 Q 34.5 26, 40 35 Q 45.5 26, 50 16.5" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            {/* Tailored Edge Stitches along Curved V Wings */}
            <path d="M 28.2 18.5 Q 31.5 28, 38.2 34.5" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.5 1" />
            <path d="M 51.8 18.5 Q 48.5 28, 41.8 34.5" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.5 1" />
            {/* Center Front Running Seam */}
            <line x1="40" y1="36.5" x2="40" y2="52" stroke={strokeColor} strokeWidth="1.6" />
            <line x1="38" y1="39" x2="38" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
          </svg>
        );

      case 'collar_mandarin': // صيني دائري ناعم
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Inner Neck Roll Backing */}
            <path d="M 28 16 Q 40 10 52 16 L 52 21 Q 40 17 28 21 Z" fill={fillColor} stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Chest Placket Strip */}
            <rect x="36" y="24" width="8" height="28" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <line x1="37.5" y1="26" x2="37.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="42.5" y1="26" x2="42.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Contoured Anatomical Mandarin Stand Collar Band */}
            <path d="M 28 16 Q 40 10 52 16 L 52 24 Q 40 29 28 24 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Top & Bottom Running Tailoring Stitches */}
            <path d="M 30 15 Q 40 11 50 15" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <path d="M 30 22 Q 40 27 50 22" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Overlapping rounded front tab closure line */}
            <line x1="40" y1="13" x2="40" y2="25" stroke={strokeColor} strokeWidth="1" />
            {/* Specular button on collar stand */}
            <circle cx="40" cy="19" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="34" r="1.6" fill={accentColor} />
            <circle cx="40" cy="44" r="1.6" fill={accentColor} />
          </svg>
        );

      case 'collar_royal': // ملكي مرتفع 4 سم مطرز
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Inner Neck Roll Backing */}
            <path d="M 28 12 Q 40 6 52 12 L 52 18 Q 40 14 28 18 Z" fill={fillColor} stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Chest Placket Strip */}
            <rect x="36" y="24" width="8" height="28" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <line x1="37.5" y1="26" x2="37.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="42.5" y1="26" x2="42.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* High Standing Royal Band */}
            <path d="M 28 12 Q 40 6 52 12 L 52 24 Q 40 29 28 24 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Luxury Embroidered Gold/Amber Trim along Upper Rim */}
            <path d="M 29 14 Q 40 9 51 14" stroke={selected ? '#b45309' : '#d97706'} strokeWidth="1.8" strokeDasharray="2 1.2" />
            <path d="M 29 16 Q 40 11 51 16" stroke={selected ? '#f59e0b' : '#fbbf24'} strokeWidth="0.9" strokeDasharray="1.5 1" />
            {/* Lower Running Seam Stitch */}
            <path d="M 30 22 Q 40 27 50 22" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Dual Vertical Specular Buttons */}
            <circle cx="40" cy="16" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="22" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="35" r="1.6" fill={accentColor} />
            <circle cx="40" cy="45" r="1.6" fill={accentColor} />
          </svg>
        );

      case 'collar_qatari': // قطري مشطوف الزوايا
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Inner Neck Roll */}
            <path d="M 29 14 Q 40 9 51 14 L 51 19 Q 40 15 29 19 Z" fill={fillColor} stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Chest Placket Strip */}
            <rect x="36" y="24" width="8" height="28" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <line x1="37.5" y1="26" x2="37.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="42.5" y1="26" x2="42.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Signature Chamfered Geometric Qatari Collar Stand with center front V-notch */}
            <path d="M 28 24 L 32 12 L 38 12 L 40 15 L 42 12 L 48 12 L 52 24 L 51 26 L 29 26 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Characteristic Chamfered Angled Seam Stitches */}
            <line x1="32" y1="12" x2="29" y2="24" stroke={accentColor} strokeWidth="1.1" />
            <line x1="48" y1="12" x2="51" y2="24" stroke={accentColor} strokeWidth="1.1" />
            {/* Running Top & Bottom Stitches */}
            <line x1="33" y1="14" x2="37.5" y2="14" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="42.5" y1="14" x2="47" y2="14" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="31" y1="24" x2="49" y2="24" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Two Vertical Buttons on Collar Band */}
            <circle cx="40" cy="16" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="22" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="35" r="1.6" fill={accentColor} />
            <circle cx="40" cy="45" r="1.6" fill={accentColor} />
          </svg>
        );

      case 'collar_double_button': // زرارين كلاسيك مغلق
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Inner Neck Roll */}
            <path d="M 28 13 Q 40 8 52 13 L 52 18 Q 40 14 28 18 Z" fill={fillColor} stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Chest Placket Strip */}
            <rect x="36" y="24" width="8" height="28" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
            <line x1="37.5" y1="26" x2="37.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <line x1="42.5" y1="26" x2="42.5" y2="50" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* High Structured Stand Band */}
            <path d="M 28 13 Q 40 8 52 13 L 52 24 Q 40 28 28 24 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Edge Running Topstitching */}
            <path d="M 30 14 Q 40 9 50 14" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <path d="M 30 22 Q 40 26 50 22" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Overlapping placket seam */}
            <line x1="44" y1="11" x2="44" y2="25" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.5 1" />
            {/* Two Vertical Buttons on Collar Band */}
            <circle cx="40" cy="15.5" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="21.5" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="35" r="1.6" fill={accentColor} />
            <circle cx="40" cy="45" r="1.6" fill={accentColor} />
          </svg>
        );

      case 'collar_emirati_round': // دائري عربي بدون ياقة (مع فروخة)
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Inner Neck Solid Fill */}
            <path d="M 28 16 Q 40 8 52 16 Q 40 28 28 16 Z" fill={fillColor} stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.5 1" />
            {/* Contoured Circular Neckline Opening */}
            <path d="M 28 16 Q 40 28 52 16" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
            {/* Fine Embroidered Edge Stitching */}
            <path d="M 29 17 Q 40 26 51 17" stroke={selected ? '#b45309' : '#d97706'} strokeWidth="1" strokeDasharray="1.5 1" />
            {/* Center Front Chest Seam */}
            <line x1="40" y1="26" x2="40" y2="52" stroke={strokeColor} strokeWidth="1.6" />
            {/* Tarboosha / Furukha Hanging Silk Tassel */}
            <path d="M 40 26 C 37 32, 42 38, 41 44" stroke={selected ? '#b45309' : '#d97706'} strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="41" cy="44" r="2.2" fill={selected ? '#d97706' : '#f59e0b'} stroke={strokeColor} strokeWidth="0.5" />
            <path d="M 39 44 L 43 44 L 42 52 L 40 52 Z" fill={selected ? '#b45309' : '#d97706'} />
          </svg>
        );

      case 'collar_kids_soft': // ياقة أطفال ناعمة مريحة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder & Chest Contour */}
            <path d="M 8 32 C 18 24, 26 18, 30 16 L 50 16 C 54 18, 62 24, 72 32 L 68 54 L 12 54 Z" fill={fillColor} opacity="0.35" />
            <path d="M 8 32 C 18 24, 26 18, 30 16 M 50 16 C 54 18, 62 24, 72 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Inner Neck Roll */}
            <path d="M 29 16 Q 40 11 51 16 L 51 21 Q 40 17 29 21 Z" fill={fillColor} stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Chest Placket Strip */}
            <rect x="36.5" y="24" width="7" height="28" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.3" />
            {/* Soft Low-Profile Contoured Band */}
            <path d="M 29 16 Q 40 11 51 16 L 51 23 Q 40 27 29 23 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Soft Micro-Stitches */}
            <path d="M 31 16 Q 40 12 49 16" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            <path d="M 31 22 Q 40 25 49 22" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1" />
            {/* Single Centered Soft Button */}
            <circle cx="40" cy="19.5" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="33" r="1.5" fill={accentColor} />
            <circle cx="40" cy="43" r="1.5" fill={accentColor} />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 28 16 Q 40 10 52 16 L 52 24 Q 40 28 28 24 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
            <line x1="40" y1="24" x2="40" y2="52" stroke={strokeColor} strokeWidth="1.6" />
          </svg>
        );
    }
  }

  // 2. CUFF VISUALS (الكبك والأساور - متناسقة ومندمجة مع يد الثوب)
  if (category === 'cuff') {
    switch (optionId) {
      case 'plain': // كف عادي سادة بدون كبك
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Sleeve Forearm Tapering Down */}
            <path d="M 18 6 L 24 38 L 56 38 L 62 6" fill={fillColor} opacity="0.3" />
            <path d="M 18 6 L 24 38 M 62 6 L 56 38" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Longitudinal Sleeve Seam */}
            <line x1="56" y1="6" x2="52" y2="38" stroke={accentColor} strokeWidth="0.8" strokeDasharray="2 1.5" />
            {/* Plain Tailored Folded Hem */}
            <rect x="23" y="38" width="34" height="12" rx="1.5" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
            {/* Double-Needle Running Hem Stitches */}
            <line x1="25" y1="42" x2="55" y2="42" stroke={accentColor} strokeWidth="1.1" strokeDasharray="2 1.5" />
            <line x1="25" y1="46" x2="55" y2="46" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1.5" opacity="0.7" />
          </svg>
        );

      case 'french_square': // كبك فرنسي مربع رسمي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Sleeve Forearm */}
            <path d="M 18 6 L 23 34 L 57 34 L 62 6" fill={fillColor} opacity="0.3" />
            <path d="M 18 6 L 23 34 M 62 6 L 57 34" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Crisp Square French Cuff Band */}
            <polygon points="21,34 59,34 59,50 21,50" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Precision Perimeter Topstitching */}
            <polygon points="23,36 57,36 57,48 23,48" fill="none" stroke={accentColor} strokeWidth="0.8" strokeDasharray="2 1.5" />
            {/* Embroidered Buttonhole Slit */}
            <line x1="35" y1="42" x2="45" y2="42" stroke={strokeColor} strokeWidth="1.4" />
            <line x1="35" y1="40.5" x2="35" y2="43.5" stroke={strokeColor} strokeWidth="1" />
            <line x1="45" y1="40.5" x2="45" y2="43.5" stroke={strokeColor} strokeWidth="1" />
            {/* 3D Gleaming Metallic Cufflink Stud */}
            <circle cx="40" cy="42" r="3.2" fill={selected ? '#b45309' : '#57534e'} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="42" r="2.2" fill={selected ? '#f59e0b' : '#a8a29e'} />
            <circle cx="39" cy="41" r="0.7" fill="#FFFFFF" />
          </svg>
        );

      case 'french_round': // كبك فرنسي دائري مشطوف
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Sleeve Forearm */}
            <path d="M 18 6 L 23 34 L 57 34 L 62 6" fill={fillColor} opacity="0.3" />
            <path d="M 18 6 L 23 34 M 62 6 L 57 34" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Rounded Contour French Cuff Band */}
            <path d="M 25 34 L 55 34 Q 59 34 59 38 L 59 46 Q 59 50 55 50 L 25 50 Q 21 50 21 46 L 21 38 Q 21 34 25 34 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Inner Running Contour Topstitching */}
            <path d="M 26 36 L 54 36 Q 57 36 57 39 L 57 45 Q 57 48 54 48 L 26 48 Q 23 48 23 45 L 23 39 Q 23 36 26 36 Z" fill="none" stroke={accentColor} strokeWidth="0.8" strokeDasharray="2 1.5" />
            {/* Round Luxury Gem/Pearl Cufflink */}
            <circle cx="40" cy="42" r="3.2" fill={selected ? '#b45309' : '#57534e'} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="42" r="2.2" fill={selected ? '#d97706' : '#78716c'} />
            <circle cx="39" cy="41" r="0.8" fill="#FFFFFF" />
          </svg>
        );

      case 'pointed_cut': // كبك مثلث مدبب مروّس
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Sleeve Forearm */}
            <path d="M 18 6 L 23 32 L 57 32 L 62 6" fill={fillColor} opacity="0.3" />
            <path d="M 18 6 L 23 32 M 62 6 L 57 32" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Pointed Peak Cuff Body */}
            <polygon points="21,32 59,32 59,42 40,51 21,42" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Central Crease Line */}
            <line x1="40" y1="32" x2="40" y2="51" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            {/* Pointed Edge Stitch */}
            <line x1="23" y1="41" x2="40" y2="49" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1.5" />
            <line x1="57" y1="41" x2="40" y2="49" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.5 1.5" />
            {/* 3D Pointed Cufflink Stud */}
            <circle cx="40" cy="40" r="3" fill={selected ? '#b45309' : '#57534e'} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="40" r="2" fill={selected ? '#f59e0b' : '#a8a29e'} />
            <circle cx="39" cy="39" r="0.7" fill="#FFFFFF" />
          </svg>
        );

      case 'elastic': // مطاط للأطفال / أكمام عملية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Sleeve Forearm */}
            <path d="M 18 6 L 24 34 L 56 34 L 62 6" fill={fillColor} opacity="0.3" />
            <path d="M 18 6 L 24 34 M 62 6 L 56 34" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Gathered Elastic Band */}
            <rect x="22" y="34" width="36" height="13" rx="2.5" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
            {/* Accordion Stretch Ripples */}
            <line x1="27" y1="36" x2="27" y2="45" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="32" y1="35" x2="32" y2="46" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="37" y1="36" x2="37" y2="45" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="43" y1="36" x2="43" y2="45" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="48" y1="35" x2="48" y2="46" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="53" y1="36" x2="53" y2="45" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            {/* Elastic Tension Horizontal Stitch */}
            <line x1="23" y1="40.5" x2="57" y2="40.5" stroke={strokeColor} strokeWidth="0.8" strokeDasharray="1.5 1.5" opacity="0.6" />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="23" y="34" width="34" height="14" rx="2" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
          </svg>
        );
    }
  }

  // 3. SLEEVE CUT (الأكمام - أناتومي واقعي وانسدال متقن مع الثوب)
  if (category === 'sleeve') {
    switch (optionId) {
      case 'classic_straight': // كم سعودي كلاسيك مستقيم
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder Slope Line */}
            <path d="M 10 12 C 24 10, 42 16, 56 20" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Armhole Seam */}
            <path d="M 42 16 C 36 24, 34 32, 38 38" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            {/* Straight Tailored Sleeve Silhouette */}
            <path d="M 22 13 L 26 48 L 50 48 L 44 17 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinejoin="round" />
            {/* Longitudinal Tailored Fall Seam */}
            <line x1="35" y1="15" x2="38" y2="46" stroke={accentColor} strokeWidth="1" strokeDasharray="2.5 2" />
            {/* Clean Wrist Hem Fold */}
            <line x1="26" y1="44" x2="50" y2="44" stroke={accentColor} strokeWidth="1.2" strokeDasharray="2 1.5" />
            <line x1="26" y1="48" x2="50" y2="48" stroke={strokeColor} strokeWidth="1.8" />
          </svg>
        );

      case 'loose_wide': // كم كويتي واسع فضفاض
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder Slope Line */}
            <path d="M 10 12 C 24 10, 42 16, 56 20" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Armhole Seam */}
            <path d="M 42 16 C 36 24, 34 32, 38 38" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            {/* Flared Kuwaiti Wide Sleeve Silhouette */}
            <path d="M 24 13 L 16 48 L 58 48 L 44 17 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinejoin="round" />
            {/* Cascading Flow Wave Folds */}
            <path d="M 34 16 C 32 26, 28 36, 26 46" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            <path d="M 40 18 C 42 28, 44 38, 46 46" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            {/* 3D Depth Sleeve Mouth Opening Ellipse */}
            <ellipse cx="37" cy="48" rx="20" ry="2.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
          </svg>
        );

      case 'slim_tapered': // كم ملموم مخصر حديث
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Shoulder Slope Line */}
            <path d="M 10 12 C 24 10, 42 16, 56 20" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            {/* Armhole Seam */}
            <path d="M 42 16 C 36 24, 34 32, 38 38" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            {/* Tapered Modern Fitted Sleeve narrowing gracefully */}
            <path d="M 22 13 L 30 48 L 46 48 L 44 17 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinejoin="round" />
            {/* Modern Tension Crease & Running Seam */}
            <line x1="34" y1="15" x2="37" y2="46" stroke={accentColor} strokeWidth="1.2" strokeLinecap="round" />
            {/* Tailored Wrist Hem Double Stitch */}
            <line x1="30" y1="45" x2="46" y2="45" stroke={accentColor} strokeWidth="1" strokeDasharray="2 1.5" />
            <line x1="30" y1="48" x2="46" y2="48" stroke={strokeColor} strokeWidth="1.8" />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 13 L 26 48 L 50 48 L 44 17 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
          </svg>
        );
    }
  }

  // 4. PLACKET / CHEST (الصدر والجبزور — بتفاصيل سحاب وأزرار وخياطة دقيقة)
  if (category === 'placket') {
    switch (optionId) {
      case 'hidden_zip': // سحاب مخفي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 8 L 62 8 L 57 50 L 23 50 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            {/* Hidden placket twin welt crease */}
            <rect x="35.5" y="8" width="9" height="40" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.2" opacity="0.8" />
            <line x1="37" y1="10" x2="37" y2="46" stroke={accentColor} strokeWidth="0.7" strokeDasharray="1.6 1.4" />
            <line x1="43" y1="10" x2="43" y2="46" stroke={accentColor} strokeWidth="0.7" strokeDasharray="1.6 1.4" />
            {/* Concealed center slit + fine zipper teeth hint */}
            <line x1="40" y1="8" x2="40" y2="46" stroke={strokeColor} strokeWidth="1.7" />
            <line x1="40" y1="22" x2="40" y2="44" stroke={accentColor} strokeWidth="1.4" strokeDasharray="1.1 1.3" opacity="0.75" />
            {/* Metallic teardrop pull slider */}
            <rect x="38" y="12.5" width="4" height="5.5" rx="1.2" fill={selected ? '#d97706' : '#78716c'} stroke={strokeColor} strokeWidth="0.9" />
            <path d="M 38.7 18 L 41.3 18 L 40.7 23.5 Q 40 24.5 39.3 23.5 Z" fill={selected ? '#f59e0b' : '#a8a29e'} stroke={strokeColor} strokeWidth="0.7" />
            <line x1="36" y1="47.5" x2="44" y2="47.5" stroke={strokeColor} strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        );

      case 'exposed_buttons': // أزرار ظاهرة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 8 L 62 8 L 57 50 L 23 50 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            {/* Tailored box placket strip + twin edge stitches */}
            <rect x="34.5" y="8" width="11" height="40" rx="1.2" fill={fillColor} stroke={strokeColor} strokeWidth="1.75" />
            <line x1="36.2" y1="10" x2="36.2" y2="46" stroke={accentColor} strokeWidth="0.7" strokeDasharray="1.6 1.3" />
            <line x1="43.8" y1="10" x2="43.8" y2="46" stroke={accentColor} strokeWidth="0.7" strokeDasharray="1.6 1.3" />
            {/* 4 detailed buttons with thread holes & catchlight */}
            {[14, 22.5, 31, 39.5].map((cy) => (
              <g key={cy}>
                <line x1="40" y1={cy - 3} x2="40" y2={cy + 3} stroke={accentColor} strokeWidth="0.8" opacity="0.6" />
                <circle cx="40" cy={cy} r="2.35" fill={selected ? '#d97706' : '#a8a29e'} stroke={strokeColor} strokeWidth="0.9" />
                <circle cx="39.3" cy={cy - 0.7} r="0.6" fill="#FFFFFF" opacity="0.8" />
              </g>
            ))}
          </svg>
        );

      case 'fly_front': // طية مخفية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 8 L 62 8 L 57 50 L 23 50 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            {/* Layered concealed fly-front cover flap */}
            <rect x="33.5" y="8" width="13" height="40" rx="1.4" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" />
            <line x1="35.5" y1="10" x2="35.5" y2="46" stroke={accentColor} strokeWidth="0.85" strokeDasharray="1.8 1.4" />
            <line x1="44.5" y1="10" x2="44.5" y2="46" stroke={accentColor} strokeWidth="0.85" strokeDasharray="1.8 1.4" />
            {/* Ghost hidden button circles underneath */}
            <circle cx="40" cy="18" r="1.6" stroke={accentColor} strokeWidth="0.7" strokeDasharray="1.2 1" opacity="0.65" />
            <circle cx="40" cy="29" r="1.6" stroke={accentColor} strokeWidth="0.7" strokeDasharray="1.2 1" opacity="0.65" />
            <circle cx="40" cy="40" r="1.6" stroke={accentColor} strokeWidth="0.7" strokeDasharray="1.2 1" opacity="0.65" />
            <line x1="34.5" y1="46.5" x2="45.5" y2="46.5" stroke={strokeColor} strokeWidth="1.2" />
          </svg>
        );

      case 'plain_minimal': // درزة وسطية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 8 L 62 8 L 57 50 L 23 50 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="40" y1="8" x2="40" y2="49" stroke={strokeColor} strokeWidth="1.8" />
            <line x1="38.2" y1="10" x2="38.2" y2="47" stroke={accentColor} strokeWidth="0.75" strokeDasharray="1.8 1.6" />
            <line x1="41.8" y1="10" x2="41.8" y2="47" stroke={accentColor} strokeWidth="0.75" strokeDasharray="1.8 1.6" />
            <line x1="37" y1="48" x2="43" y2="48" stroke={strokeColor} strokeWidth="1.3" strokeLinecap="round" />
          </svg>
        );

      case 'kids_safe_zip': // سحاب أطفال آمن
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 18 8 L 62 8 L 57 50 L 23 50 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <line x1="40" y1="8" x2="40" y2="48" stroke={strokeColor} strokeWidth="2" />
            <line x1="40" y1="26" x2="40" y2="46" stroke={accentColor} strokeWidth="1.3" strokeDasharray="1.2 1.4" />
            {/* Smooth rounded kids pull tag */}
            <rect x="36.8" y="15" width="6.4" height="8.5" rx="2.6" fill={selected ? '#d97706' : '#78716c'} stroke={strokeColor} strokeWidth="1" />
            <circle cx="40" cy="19.2" r="1.4" fill="white" />
            <circle cx="40" cy="34" r="1.4" fill={accentColor} />
            <circle cx="40" cy="43" r="1.4" fill={accentColor} />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="35" y="8" width="10" height="42" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
          </svg>
        );
    }
  }

  // 5. POCKET (الجيوب — بخياطة محيطية وتثبيت زاوي بارتاك)
  if (category === 'pocket') {
    switch (optionId) {
      case 'external_pointed': // سداسي مدبب
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 26 13.5 L 54 13.5 L 54 37.5 L 40 47.5 L 26 37.5 Z" fill={strokeColor} opacity="0.1" />
            <path d="M 26 12 L 54 12 L 54 36 L 40 46 L 26 36 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <line x1="26" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="1.35" />
            <line x1="28" y1="15.5" x2="52" y2="15.5" stroke={accentColor} strokeWidth="0.75" strokeDasharray="1.8 1.4" />
            {/* Full perimeter micro-stitch */}
            <path d="M 28.5 20 L 28.5 34.8 L 40 43.2 L 51.5 34.8 L 51.5 20" stroke={accentColor} strokeWidth="0.85" strokeDasharray="1.8 1.4" />
            {/* Reinforced corner bar-tacks */}
            <line x1="26" y1="13" x2="29.5" y2="13" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="50.5" y1="13" x2="54" y2="13" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        );

      case 'external_square': // مستطيل مربع
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="26" y="13.5" width="28" height="32" rx="2" fill={strokeColor} opacity="0.1" />
            <rect x="26" y="12" width="28" height="32" rx="2" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" />
            <line x1="26" y1="18" x2="54" y2="18" stroke={strokeColor} strokeWidth="1.35" />
            <line x1="28" y1="15.5" x2="52" y2="15.5" stroke={accentColor} strokeWidth="0.75" strokeDasharray="1.8 1.4" />
            <rect x="28.5" y="20.5" width="23" height="21" rx="1" fill="none" stroke={accentColor} strokeWidth="0.85" strokeDasharray="1.8 1.4" />
            <line x1="26" y1="13" x2="29.5" y2="13" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
            <line x1="50.5" y1="13" x2="54" y2="13" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        );

      case 'pen_pocket': // فتحة قلم
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 24 14 L 56 14 L 56 38 L 40 48 L 24 38 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <line x1="24" y1="19.5" x2="56" y2="19.5" stroke={strokeColor} strokeWidth="1.2" />
            <line x1="33.5" y1="14" x2="33.5" y2="41.5" stroke={accentColor} strokeWidth="1.35" strokeDasharray="1.8 1.2" />
            <path d="M 26.5 21.5 L 26.5 36.8 L 40 45.2 L 53.5 36.8 L 53.5 21.5" stroke={accentColor} strokeWidth="0.8" strokeDasharray="1.8 1.4" />
            {/* Sleek fountain pen clip */}
            <rect x="27" y="7.5" width="3.8" height="13.5" rx="1.4" fill={selected ? '#d97706' : '#78716c'} stroke={strokeColor} strokeWidth="0.9" />
            <line x1="28.9" y1="9.5" x2="28.9" y2="17.5" stroke="#FFFFFF" strokeWidth="0.7" opacity="0.75" />
          </svg>
        );

      case 'hidden': // مخفي داخلي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 20 8 L 60 8 L 56 50 L 24 50 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            {/* Ghost dotted internal pocket outline */}
            <rect x="30" y="18" width="22" height="24" rx="2.2" fill="none" stroke={accentColor} strokeWidth="1.2" strokeDasharray="2.8 2" />
            {/* Crisp hidden welt slit + bar-tacks */}
            <line x1="30" y1="18" x2="52" y2="18" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="30" y1="16.2" x2="30" y2="19.8" stroke={strokeColor} strokeWidth="1.2" strokeLinecap="round" />
            <line x1="52" y1="16.2" x2="52" y2="19.8" stroke={strokeColor} strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="26" y="12" width="28" height="32" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
          </svg>
        );
    }
  }

  // 6. THOBE CUTS / SILHOUETTE (القصة والموديل)
  if (category === 'thobe_cut') {
    switch (optionId) {
      case 'saudi_classic': // سعودي كلاسيك
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Collar */}
            <path d="M 34 6 L 46 6 L 44 12 L 36 12 Z" fill={strokeColor} />
            {/* Standard straight silhouette with modest flare */}
            <path d="M 36 12 L 20 18 L 24 28 L 32 25 L 26 52 L 54 52 L 48 25 L 56 28 L 60 18 L 44 12 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="12" x2="40" y2="30" stroke={strokeColor} strokeWidth="1.2" />
          </svg>
        );

      case 'kuwaiti_loose': // كويتي انسيابي فضفاض
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Relaxed wider flowing silhouette tracing open V-neck cleanly */}
            <path d="M 34 8 L 16 16 L 20 30 L 30 26 L 20 52 L 60 52 L 50 26 L 60 30 L 64 16 L 46 8 L 40 15 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            {/* Drape ripple */}
            <path d="M 40 20 Q 36 36 38 52" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
            <path d="M 40 20 Q 44 36 42 52" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
          </svg>
        );

      case 'qatari_royal': // قطري ملكي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Standing high collar */}
            <rect x="36" y="4" width="8" height="6" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
            {/* Stiff structured sharp silhouette */}
            <path d="M 36 10 L 18 16 L 22 28 L 31 24 L 24 52 L 56 52 L 49 24 L 58 28 L 62 16 L 44 10 Z" fill={fillColor} stroke={strokeColor} strokeWidth="2" strokeLinejoin="round" />
            <line x1="40" y1="10" x2="40" y2="34" stroke={strokeColor} strokeWidth="1.5" />
          </svg>
        );

      case 'emirati_clean': // إماراتي بدون ياقة مع طربوشة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Silhouette tracing round neck cleanly without crossing stroke */}
            <path d="M 33 10 L 18 16 L 22 28 L 31 25 L 25 52 L 55 52 L 49 25 L 58 28 L 62 16 L 47 10 Q 40 16 33 10 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            {/* Tarboosha tassel */}
            <path d="M 40 14 Q 38 24 43 32" stroke={selected ? '#d97706' : '#78716c'} strokeWidth="1.6" />
            <circle cx="43" cy="33" r="1.5" fill={selected ? '#d97706' : '#78716c'} />
          </svg>
        );

      case 'moroccan_heritage': // مغربي سفيفة وعقد
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Thobe base */}
            <path d="M 33 10 L 18 16 L 22 28 L 31 25 L 26 52 L 54 52 L 49 25 L 58 28 L 62 16 L 47 10 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            {/* Center sfifa braid & knots */}
            <line x1="40" y1="10" x2="40" y2="34" stroke={selected ? '#b45309' : '#d97706'} strokeWidth="2.4" strokeDasharray="1.5 1.5" />
          </svg>
        );

      case 'slim_fit': // مودرن مخصر
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 36 8 L 44 8 L 43 12 L 37 12 Z" fill={strokeColor} />
            {/* Tapered narrow waist silhouette */}
            <path d="M 37 12 L 20 18 L 23 26 L 31 24 Q 35 34 31 52 L 49 52 Q 45 34 49 24 L 57 26 L 60 18 L 43 12 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="12" x2="40" y2="32" stroke={strokeColor} strokeWidth="1.2" />
          </svg>
        );

      case 'kids_classic': // أطفال كلاسيك
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Cute shorter kids proportion silhouette */}
            <path d="M 35 12 Q 40 16 45 12 L 58 20 L 55 28 L 48 26 L 52 48 L 28 48 L 32 26 L 25 28 L 22 20 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="14" x2="40" y2="34" stroke={strokeColor} strokeWidth="1.2" />
            {/* Kid star badge */}
            <circle cx="40" cy="24" r="1.5" fill={selected ? '#d97706' : '#a8a29e'} />
          </svg>
        );

      case 'kids_kuwaiti': // أطفال سبورت انسيابي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Wide playful flowing kids cut */}
            <path d="M 34 12 L 20 18 L 23 30 L 30 27 L 25 48 L 55 48 L 50 27 L 57 30 L 60 18 L 46 12 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M 40 18 Q 36 32 38 48" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
          </svg>
        );

      case 'kids_emirati': // أطفال إماراتي بالفروخة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 34 14 Q 40 20 46 14 L 56 22 L 53 28 L 48 26 L 52 48 L 28 48 L 32 26 L 27 28 L 24 22 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M 40 18 Q 38 26 42 32" stroke={selected ? '#d97706' : '#78716c'} strokeWidth="1.6" />
            <circle cx="42" cy="33" r="1.5" fill={selected ? '#d97706' : '#78716c'} />
          </svg>
        );

      case 'kids_festive': // أطفال أعياد وفخامة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="36" y="8" width="8" height="5" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
            <path d="M 35 13 L 22 18 L 25 27 L 31 25 L 27 48 L 53 48 L 49 25 L 55 27 L 58 18 L 45 13 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="13" x2="40" y2="32" stroke={selected ? '#d97706' : strokeColor} strokeWidth="1.5" />
            {/* Festive embroidery dots */}
            <circle cx="37" cy="22" r="1" fill={selected ? '#d97706' : '#a8a29e'} />
            <circle cx="43" cy="22" r="1" fill={selected ? '#d97706' : '#a8a29e'} />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 28 14 L 52 14 L 56 50 L 24 50 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
          </svg>
        );
    }
  }

  // 7. BUTTON MATERIALS (الأزرار — بلمعة ثلاثية الأبعاد وخيوط متقاطعة)
  if (category === 'button') {
    switch (optionId) {
      case 'pearl': // صدف لؤلؤي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <defs>
              <radialGradient id={`${uid}_pearlGrad`} cx="32%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="52%" stopColor="#fef8eb" />
                <stop offset="85%" stopColor="#e8decb" />
                <stop offset="100%" stopColor="#cfc1aa" />
              </radialGradient>
            </defs>
            <ellipse cx="40.5" cy="30.5" rx="16.2" ry="15.2" fill="#1E2B33" opacity="0.14" />
            <circle cx="40" cy="28" r="16" fill={`url(#${uid}_pearlGrad)`} stroke="#c8ba9f" strokeWidth="1.8" />
            <circle cx="40" cy="28" r="11.5" fill="none" stroke="#ffffff" strokeWidth="1.1" opacity="0.7" />
            <circle cx="40" cy="28" r="10.5" fill="none" stroke="#d4c6ae" strokeWidth="0.9" />
            <ellipse cx="34.5" cy="21" rx="4.5" ry="2.2" transform="rotate(-24 34.5 21)" fill="#ffffff" opacity="0.82" />
            {/* 4 thread holes + cross stitch */}
            <circle cx="36" cy="24" r="1.55" fill="#78716c" />
            <circle cx="44" cy="24" r="1.55" fill="#78716c" />
            <circle cx="36" cy="32" r="1.55" fill="#78716c" />
            <circle cx="44" cy="32" r="1.55" fill="#78716c" />
            <line x1="36" y1="24" x2="44" y2="32" stroke="#f5f0e4" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="44" y1="24" x2="36" y2="32" stroke="#e5dcc9" strokeWidth="1.1" strokeLinecap="round" />
          </svg>
        );

      case 'bone': // عظم إيطالي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <defs>
              <radialGradient id={`${uid}_boneGrad`} cx="34%" cy="30%" r="72%">
                <stop offset="0%" stopColor="#faf4e8" />
                <stop offset="55%" stopColor="#e5d7be" />
                <stop offset="100%" stopColor="#ad997d" />
              </radialGradient>
            </defs>
            <ellipse cx="40.5" cy="30.5" rx="16.2" ry="15.2" fill="#1E2B33" opacity="0.16" />
            <circle cx="40" cy="28" r="16" fill={`url(#${uid}_boneGrad)`} stroke="#8f7d64" strokeWidth="1.8" />
            <circle cx="40" cy="28" r="11.5" fill="none" stroke="#99876e" strokeWidth="1" />
            <path d="M 29 22 Q 40 19, 50 24" stroke="#8f7d64" strokeWidth="0.6" opacity="0.35" />
            <path d="M 28 31 Q 40 34, 51 29" stroke="#8f7d64" strokeWidth="0.6" opacity="0.35" />
            <circle cx="36" cy="24" r="1.55" fill="#5e5242" />
            <circle cx="44" cy="24" r="1.55" fill="#5e5242" />
            <circle cx="36" cy="32" r="1.55" fill="#5e5242" />
            <circle cx="44" cy="32" r="1.55" fill="#5e5242" />
            <line x1="36" y1="24" x2="44" y2="32" stroke="#d5c6ac" strokeWidth="1.1" strokeLinecap="round" />
            <line x1="44" y1="24" x2="36" y2="32" stroke="#c3b193" strokeWidth="1.1" strokeLinecap="round" />
          </svg>
        );

      case 'gold': // معدن ذهبي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <defs>
              <linearGradient id={`${uid}_goldGrad`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="35%" stopColor="#f5c249" />
                <stop offset="72%" stopColor="#ca8a04" />
                <stop offset="100%" stopColor="#78350f" />
              </linearGradient>
            </defs>
            <ellipse cx="40.5" cy="30.5" rx="16.2" ry="15.2" fill="#1E2B33" opacity="0.18" />
            <circle cx="40" cy="28" r="16" fill={`url(#${uid}_goldGrad)`} stroke="#78350f" strokeWidth="1.7" />
            <circle cx="40" cy="28" r="12" fill="none" stroke="#fef9c3" strokeWidth="1.1" opacity="0.85" />
            <ellipse cx="34" cy="21" rx="4.5" ry="2" transform="rotate(-25 34 21)" fill="#FFFFFF" opacity="0.58" />
            <circle cx="36" cy="24.5" r="1.5" fill="#6b2f0c" />
            <circle cx="44" cy="24.5" r="1.5" fill="#6b2f0c" />
            <circle cx="36" cy="31.5" r="1.5" fill="#6b2f0c" />
            <circle cx="44" cy="31.5" r="1.5" fill="#6b2f0c" />
            <line x1="36" y1="24.5" x2="44" y2="31.5" stroke="#fef08a" strokeWidth="1.05" strokeLinecap="round" />
            <line x1="44" y1="24.5" x2="36" y2="31.5" stroke="#eab308" strokeWidth="1.05" strokeLinecap="round" />
          </svg>
        );

      case 'silver': // فضي مصقول
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <defs>
              <linearGradient id={`${uid}_silverGrad`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="40%" stopColor="#dbe4ee" />
                <stop offset="75%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>
            <ellipse cx="40.5" cy="30.5" rx="16.2" ry="15.2" fill="#1E2B33" opacity="0.18" />
            <circle cx="40" cy="28" r="16" fill={`url(#${uid}_silverGrad)`} stroke="#475569" strokeWidth="1.7" />
            <circle cx="40" cy="28" r="12" fill="none" stroke="#f8fafc" strokeWidth="1.15" opacity="0.85" />
            <ellipse cx="34" cy="21" rx="4.5" ry="2" transform="rotate(-25 34 21)" fill="#FFFFFF" opacity="0.72" />
            <circle cx="36" cy="24.5" r="1.5" fill="#334155" />
            <circle cx="44" cy="24.5" r="1.5" fill="#334155" />
            <circle cx="36" cy="31.5" r="1.5" fill="#334155" />
            <circle cx="44" cy="31.5" r="1.5" fill="#334155" />
            <line x1="36" y1="24.5" x2="44" y2="31.5" stroke="#f1f5f9" strokeWidth="1.05" strokeLinecap="round" />
            <line x1="44" y1="24.5" x2="36" y2="31.5" stroke="#cbd5e1" strokeWidth="1.05" strokeLinecap="round" />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <circle cx="40" cy="28" r="14" fill={fillColor} stroke={strokeColor} strokeWidth="2" />
          </svg>
        );
    }
  }

  // 8. FABRIC TEXTURES (الأقمشة والوقفة)
  if (category === 'fabric') {
    switch (optionId) {
      case 'semi_crisp': // نصف واقف
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            {/* Balanced drape ripples */}
            <path d="M 24 16 Q 30 28 26 40" stroke={accentColor} strokeWidth="1.5" />
            <path d="M 40 16 Q 44 28 38 40" stroke={accentColor} strokeWidth="1.5" />
            <path d="M 54 16 Q 58 28 52 40" stroke={accentColor} strokeWidth="1.5" />
          </svg>
        );

      case 'crisp': // واقف مشدود
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="2" fill={fillColor} stroke={strokeColor} strokeWidth="2.2" />
            {/* Razor straight crisp geometric crease */}
            <line x1="26" y1="10" x2="26" y2="46" stroke={strokeColor} strokeWidth="1.8" />
            <line x1="40" y1="10" x2="40" y2="46" stroke={strokeColor} strokeWidth="1.8" />
            <line x1="54" y1="10" x2="54" y2="46" stroke={strokeColor} strokeWidth="1.8" />
          </svg>
        );

      case 'soft_draped': // منسدل ناعم
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="6" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
            {/* Soft wave flow */}
            <path d="M 22 18 Q 32 14 42 22 T 60 18" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 20 28 Q 30 24 40 32 T 58 28" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 22 38 Q 32 34 42 42 T 60 38" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );

      case 'cotton_blend': // قطن طبيعي
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            {/* Cotton crosshatch mesh */}
            <line x1="26" y1="10" x2="26" y2="46" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
            <line x1="40" y1="10" x2="40" y2="46" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
            <line x1="54" y1="10" x2="54" y2="46" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
            <line x1="18" y1="22" x2="62" y2="22" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
            <line x1="18" y1="34" x2="62" y2="34" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
          </svg>
        );
    }
  }

  // 9. THOBE EMBROIDERY (تطريز الثوب)
  if (category === 'thobe_embroidery') {
    switch (optionId) {
      case 'none':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <circle cx="40" cy="28" r="16" stroke={strokeColor} strokeWidth="1.5" strokeDasharray="3 3" />
            <line x1="30" y1="38" x2="50" y2="18" stroke={strokeColor} strokeWidth="1.8" />
          </svg>
        );

      case 'collar_rim':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 22 Q 40 12 58 22 L 58 12 Q 40 2 22 12 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <path d="M 25 14 Q 40 6 55 14" stroke={selected ? '#b45309' : '#d97706'} strokeWidth="2" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'cuff_rim':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="22" y="20" width="36" height="18" rx="2" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
            <rect x="25" y="23" width="30" height="12" fill="none" stroke={selected ? '#b45309' : '#d97706'} strokeWidth="1.5" strokeDasharray="2 1.5" />
          </svg>
        );

      case 'chest_minimal':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="20" y="8" width="40" height="40" rx="3" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
            {/* Small fine emblem on chest */}
            <path d="M 36 24 L 40 20 L 44 24 L 40 28 Z" fill={selected ? '#d97706' : '#b45309'} />
            <circle cx="40" cy="24" r="6" stroke={selected ? '#d97706' : '#b45309'} strokeWidth="1" strokeDasharray="1.5 1.5" />
          </svg>
        );

      case 'monogram':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <rect x="24" y="12" width="32" height="32" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" />
            <text x="40" y="32" textAnchor="middle" fontSize="13" fontWeight="bold" fill={selected ? '#b45309' : '#78716c'} fontFamily="serif">AB</text>
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 30 28 Q 40 18 50 28" stroke={accentColor} strokeWidth="2" />
          </svg>
        );
    }
  }

  // Fallback
  return (
    <div className={`w-full h-full flex items-center justify-center ${className}`}>
      <div className="w-8 h-8 rounded-full bg-stone-100 border border-stone-200" />
    </div>
  );
});
