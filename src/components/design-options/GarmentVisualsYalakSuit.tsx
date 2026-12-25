import React from 'react';
import { GarmentVisualProps } from './GarmentVisualsShirt';

export const renderYalakAndSuitVisual = ({
  category,
  optionId,
  selected,
  strokeColor,
  fillColor,
  accentColor,
  className = '',
  colorHex,
}: GarmentVisualProps): React.ReactElement | null => {
  // =====================================================
  // YALAK (SUDAIRI) — ALWAYS SLEEVELESS, BESPOKE TAILORED
  // =====================================================
  const vestV =
    'M 30 7.8 L 40 24.2 L 50 7.8 L 59.5 12.2 C 55.2 18.5 53.5 23.8 55.8 29.2 L 56.8 45.8 L 40 49.5 L 23.2 45.8 L 24.2 29.2 C 26.5 23.8 24.8 18.5 20.5 12.2 Z';

  if (category === 'yalak_model') {
    const isReversible = optionId === 'classic_reversible';
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        {/* Soft inner back neck depth */}
        <path d="M 30 7.8 Q 40 11.2 50 7.8 L 40 24.2 Z" fill={strokeColor} opacity="0.08" />
        {/* Sculpted Sleeveless Sudairi Silhouette */}
        <path
          d={vestV}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="1.55"
          strokeLinejoin="round"
        />
        {/* Subtle side-body tailoring darts */}
        <path d="M 28.5 31 Q 29.5 39 28.2 45" stroke={strokeColor} strokeOpacity="0.22" strokeWidth="0.7" strokeDasharray="1.5 1.5" />
        <path d="M 51.5 31 Q 50.5 39 51.8 45" stroke={strokeColor} strokeOpacity="0.22" strokeWidth="0.7" strokeDasharray="1.5 1.5" />
        {isReversible ? (
          <>
            {/* Folded lapel turnback revealing second face tone */}
            <path
              d="M 40 24.2 L 50 7.8 L 55.5 10.6 L 52.2 20.5 L 40 26.2 Z"
              fill={accentColor}
              fillOpacity="0.45"
              stroke={strokeColor}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path d="M 55.5 10.6 Q 59 13 57.2 18.2" stroke={strokeColor} strokeWidth="0.95" strokeDasharray="1.4 1.3" strokeLinecap="round" />
            <path d="M 23.2 45.8 L 40 49.5 L 56.8 45.8" stroke={accentColor} strokeWidth="1.4" strokeLinecap="round" opacity="0.75" />
          </>
        ) : (
          <>
            {/* Classic front lower welt slits */}
            <line x1="27.2" y1="38.5" x2="35.2" y2="39.8" stroke={strokeColor} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
            <line x1="52.8" y1="38.5" x2="44.8" y2="39.8" stroke={strokeColor} strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
          </>
        )}
        <line x1="40" y1="24.2" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="1.05" opacity="0.75" />
        <circle cx="40" cy="29.5" r="1.25" fill={accentColor} stroke={strokeColor} strokeWidth="0.45" />
        <circle cx="40" cy="36" r="1.25" fill={accentColor} stroke={strokeColor} strokeWidth="0.45" />
        <circle cx="40" cy="42.5" r="1.25" fill={accentColor} stroke={strokeColor} strokeWidth="0.45" />
      </svg>
    );
  }

  if (category === 'yalak_collar') {
    switch (optionId) {
      case 'v_neck_classic': // فتحة V كلاسيكية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 30 7.8 Q 40 11.2 50 7.8 L 40 27.5 Z" fill={strokeColor} opacity="0.08" />
            <path
              d="M 30 7.8 L 40 27.5 L 50 7.8 L 59.5 12.2 C 55.2 18.5 53.5 23.8 55.8 29.2 L 56.8 45.8 L 40 49.5 L 23.2 45.8 L 24.2 29.2 C 26.5 23.8 24.8 18.5 20.5 12.2 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M 30 7.8 L 40 27.5 L 50 7.8" stroke={accentColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="27.5" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="1.05" opacity="0.7" />
            <circle cx="40" cy="33.5" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
            <circle cx="40" cy="40.8" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
          </svg>
        );
      case 'mandarin_stand': // ياقة صينية قائمة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path
              d="M 30.8 12.8 Q 40 16.2 49.2 12.8 L 59.5 15.8 C 55.2 21 53.5 25.5 55.8 30.5 L 56.8 45.8 L 40 49.5 L 23.2 45.8 L 24.2 30.5 C 26.5 25.5 24.8 21 20.5 15.8 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Back rim inside stand collar */}
            <path d="M 30.8 8.8 Q 40 6 49.2 8.8 L 49.2 13.5 Q 40 11 30.8 13.5 Z" fill={strokeColor} opacity="0.16" />
            {/* Front sculpted mandarin collar stand */}
            <path
              d="M 30.5 9.2 Q 40 12.4 49.5 9.2 L 49.2 14.8 Q 40 18.2 30.8 14.8 Z"
              fill={fillColor}
              stroke={accentColor}
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <line x1="40" y1="16.5" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="1.05" opacity="0.7" />
            <circle cx="40" cy="24.5" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
            <circle cx="40" cy="32.5" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
            <circle cx="40" cy="40.5" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
          </svg>
        );
      case 'round_open': // فتحة صدر دائرية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 30 7.8 Q 40 11 50 7.8 Q 40 28.5 30 7.8 Z" fill={strokeColor} opacity="0.08" />
            <path
              d="M 30 7.8 Q 40 28.5 50 7.8 L 59.5 12.2 C 55.2 18.5 53.5 23.8 55.8 29.2 L 56.8 45.8 L 40 49.5 L 23.2 45.8 L 24.2 29.2 C 26.5 23.8 24.8 18.5 20.5 12.2 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M 30 7.8 Q 40 28.5 50 7.8" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="40" y1="18.8" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="1.05" opacity="0.7" />
            <circle cx="40" cy="26.5" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
            <circle cx="40" cy="34.2" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
            <circle cx="40" cy="42" r="1.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.4" />
          </svg>
        );
      default:
        return null;
    }
  }

  if (category === 'yalak_opening') {
    switch (optionId) {
      case 'standard_buttons':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d={vestV} fill={fillColor} stroke={strokeColor} strokeWidth="1.45" strokeLinejoin="round" />
            <line x1="40" y1="24.2" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="1.15" />
            <circle cx="40" cy="29.5" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="36.2" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
            <circle cx="40" cy="42.9" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.6" />
          </svg>
        );
      case 'hidden_placket':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d={vestV} fill={fillColor} stroke={strokeColor} strokeWidth="1.45" strokeLinejoin="round" />
            {/* Clean concealed fly placket panel */}
            <path
              d="M 36.5 23.5 L 43.5 23.5 L 43.5 48.5 L 36.5 48.5 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <line x1="38.2" y1="25" x2="38.2" y2="46.8" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.6 1.5" />
          </svg>
        );
      case 'straight_cutaway':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path
              d="M 30 7.8 L 40 24.2 L 50 7.8 L 59.5 12.2 C 55.2 18.5 53.5 23.8 55.8 29.2 L 56.8 47.5 L 23.2 47.5 L 24.2 29.2 C 26.5 23.8 24.8 18.5 20.5 12.2 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <line x1="40" y1="24.2" x2="40" y2="47.5" stroke={strokeColor} strokeWidth="1.05" />
            <line x1="23.4" y1="47.5" x2="56.6" y2="47.5" stroke={accentColor} strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="40" cy="30" r="1.45" fill={accentColor} stroke={strokeColor} strokeWidth="0.45" />
            <circle cx="40" cy="36.6" r="1.45" fill={accentColor} stroke={strokeColor} strokeWidth="0.45" />
            <circle cx="40" cy="43.1" r="1.45" fill={accentColor} stroke={strokeColor} strokeWidth="0.45" />
          </svg>
        );
      case 'open_drape':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            {/* Soft inner shadow inside open gap */}
            <path d="M 31 8 L 49 8 L 44.5 47.5 L 35.5 47.5 Z" fill={strokeColor} opacity="0.06" />
            {/* Left draped wing */}
            <path
              d="M 29.5 7.8 L 36.2 24 L 35.2 48.2 L 23.2 45.8 L 24.2 29.2 C 26.5 23.8 24.8 18.5 20.5 12.2 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            {/* Right draped wing */}
            <path
              d="M 50.5 7.8 L 43.8 24 L 44.8 48.2 L 56.8 45.8 L 55.8 29.2 C 53.5 23.8 55.2 18.5 59.5 12.2 Z"
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth="1.45"
              strokeLinejoin="round"
            />
            <line x1="40" y1="11" x2="40" y2="46.5" stroke={accentColor} strokeWidth="1" strokeDasharray="2 2" opacity="0.85" />
          </svg>
        );
      default:
        return null;
    }
  }

  if (category === 'yalak_button') {
    const btnFill =
      optionId === 'gold_metal'
        ? '#D9B14C'
        : optionId === 'silver_metal'
        ? '#CBD5E1'
        : optionId === 'wood_horn'
        ? '#7A4F2C'
        : optionId === 'pearl'
        ? '#FAF8F3'
        : colorHex || '#273638';
    const holeStroke =
      optionId === 'wood_horn' || optionId === 'fabric_covered' ? '#FBF6EB' : strokeColor;
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        {/* Soft cast shadow */}
        <circle cx="40" cy="30" r="14.2" fill={strokeColor} opacity="0.14" />
        {/* Main sculpted button */}
        <circle cx="40" cy="27.5" r="14.2" fill={btnFill} stroke={strokeColor} strokeWidth="1.65" />
        {optionId === 'fabric_covered' ? (
          <>
            <circle cx="40" cy="27.5" r="10.8" fill="none" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="0.95" strokeDasharray="2 1.5" />
            <path d="M 31.5 22 Q 40 17.2 48.5 22" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="40" cy="27.5" r="2.8" fill="#FFFFFF" fillOpacity="0.16" />
          </>
        ) : (
          <>
            <circle cx="40" cy="27.5" r="10.2" fill="none" stroke={holeStroke} strokeOpacity="0.42" strokeWidth="1" />
            {(optionId === 'gold_metal' || optionId === 'silver_metal') && (
              <path
                d="M 31.5 20 L 47 34.5"
                stroke="#FFFFFF"
                strokeOpacity="0.58"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
            {optionId === 'wood_horn' && (
              <>
                <path d="M 28.5 23.5 Q 40 20.5 51.5 24.5" stroke="#3B2010" strokeOpacity="0.46" strokeWidth="1.2" strokeLinecap="round" />
                <path d="M 29.5 31.5 Q 40 34.5 50.5 30.5" stroke="#3B2010" strokeOpacity="0.4" strokeWidth="1.2" strokeLinecap="round" />
              </>
            )}
            {optionId === 'pearl' && (
              <path d="M 31.5 20.5 Q 38 15.8 46.5 18.8" stroke="#D1C7B2" strokeWidth="1.8" strokeLinecap="round" />
            )}
            <circle cx="37.2" cy="24.8" r="1.25" fill={holeStroke} />
            <circle cx="42.8" cy="24.8" r="1.25" fill={holeStroke} />
            <circle cx="37.2" cy="30.2" r="1.25" fill={holeStroke} />
            <circle cx="42.8" cy="30.2" r="1.25" fill={holeStroke} />
          </>
        )}
      </svg>
    );
  }

  if (category === 'yalak_pocket') {
    switch (optionId) {
      case 'welt_slit':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d={vestV} fill={fillColor} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" opacity="0.9" />
            <line x1="40" y1="24.2" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="0.9" opacity="0.55" />
            {/* Slanted tailored double-welt slits */}
            <path d="M 26 36.8 L 35.8 38.6 L 35.4 41.2 L 25.6 39.4 Z" fill={accentColor} fillOpacity="0.25" stroke={strokeColor} strokeWidth="1.35" strokeLinejoin="round" />
            <path d="M 54 36.8 L 44.2 38.6 L 44.6 41.2 L 54.4 39.4 Z" fill={accentColor} fillOpacity="0.25" stroke={strokeColor} strokeWidth="1.35" strokeLinejoin="round" />
          </svg>
        );
      case 'patch_pointed':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d={vestV} fill={fillColor} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" opacity="0.9" />
            <line x1="40" y1="24.2" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="0.9" opacity="0.55" />
            {/* Pointed shield patch pockets */}
            <path d="M 25.5 34.5 H 36.2 V 41.5 L 30.85 44.8 L 25.5 41.5 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.35" strokeLinejoin="round" />
            <path d="M 43.8 34.5 H 54.5 V 41.5 L 49.15 44.8 L 43.8 41.5 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.35" strokeLinejoin="round" />
            <line x1="26.5" y1="36.8" x2="35.2" y2="36.8" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.4 1.2" />
            <line x1="44.8" y1="36.8" x2="53.5" y2="36.8" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.4 1.2" />
          </svg>
        );
      case 'chest_and_lower':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d={vestV} fill={fillColor} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" opacity="0.9" />
            <line x1="40" y1="24.2" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="0.9" opacity="0.55" />
            {/* Upper chest welt on wearer's left (screen right) */}
            <path d="M 45 23.2 L 52.8 24.4 L 52.5 26.8 L 44.7 25.6 Z" fill={accentColor} fillOpacity="0.65" stroke={strokeColor} strokeWidth="1.15" strokeLinejoin="round" />
            {/* Two lower slanted welts */}
            <path d="M 26 37.2 L 35.8 39 L 35.4 41.4 L 25.6 39.6 Z" fill={accentColor} fillOpacity="0.25" stroke={strokeColor} strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M 54 37.2 L 44.2 39 L 44.6 41.4 L 54.4 39.6 Z" fill={accentColor} fillOpacity="0.25" stroke={strokeColor} strokeWidth="1.3" strokeLinejoin="round" />
          </svg>
        );
      case 'hidden':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d={vestV} fill={fillColor} stroke={strokeColor} strokeWidth="1.45" strokeLinejoin="round" />
            <line x1="40" y1="24.2" x2="40" y2="49.3" stroke={strokeColor} strokeWidth="1.05" opacity="0.7" />
            <circle cx="40" cy="30" r="1.25" fill={accentColor} />
            <circle cx="40" cy="36.5" r="1.25" fill={accentColor} />
            <circle cx="40" cy="43" r="1.25" fill={accentColor} />
          </svg>
        );
      default:
        return null;
    }
  }

  if (category === 'yalak_trim') {
    const trimStroke =
      optionId === 'gold_braid'
        ? '#C89E38'
        : optionId === 'contrast_piping'
        ? colorHex || accentColor
        : optionId === 'self_piping'
        ? strokeColor
        : 'none';
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <path d={vestV} fill={fillColor} stroke={strokeColor} strokeWidth="1.4" strokeLinejoin="round" />
        {optionId === 'plain_clean' ? (
          <path d="M 31 9.5 L 40 25.5 L 49 9.5" stroke={accentColor} strokeWidth="0.95" strokeDasharray="1.8 2" opacity="0.7" />
        ) : (
          <>
            {/* Continuous sculpted piping along V-neck, placket and hem */}
            <path d="M 30 7.8 L 40 24.2 L 50 7.8" stroke={trimStroke} strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 40 24.2 L 40 49.3" stroke={trimStroke} strokeWidth="2.1" strokeLinecap="round" />
            <path d="M 23.4 45.6 L 40 49.3 L 56.6 45.6" stroke={trimStroke} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 20.8 12.6 C 24.9 18.8 26.5 23.8 24.3 29.2 M 59.2 12.6 C 55.1 18.8 53.5 23.8 55.7 29.2" stroke={trimStroke} strokeWidth="1.65" strokeLinecap="round" />
            {optionId === 'gold_braid' && (
              <path d="M 30 7.8 L 40 24.2 L 50 7.8" stroke="#FEF3C7" strokeOpacity="0.65" strokeWidth="0.75" strokeDasharray="1.8 2" />
            )}
          </>
        )}
      </svg>
    );
  }

  if (category === 'yalak_fabric') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        {/* Stacked soft swatch card silhouette */}
        <rect x="20" y="13" width="42" height="33" rx="4.5" fill={strokeColor} opacity="0.08" />
        <rect x="18" y="10" width="42" height="34" rx="4.5" fill={fillColor} stroke={strokeColor} strokeWidth="1.55" />
        <path d="M 22 14 H 56" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1" strokeLinecap="round" />
        {optionId === 'jacquard_twill' ? (
          <path d="M 21 39 L 40 14 M 30 41 L 50 14 M 41 41 L 57 20" stroke={accentColor} strokeWidth="1.45" strokeLinecap="round" opacity="0.85" />
        ) : optionId === 'suede_velvet' ? (
          <>
            <path d="M 22 19 Q 39 14.5 56 19 M 22 27.5 Q 39 23 56 27.5 M 22 36 Q 39 31.5 56 36" stroke={accentColor} strokeWidth="1.8" strokeLinecap="round" opacity="0.82" />
          </>
        ) : optionId === 'cashmere' ? (
          <>
            <path d="M 22 19 Q 30.5 15.5 39 19 T 56 19" stroke={accentColor} strokeWidth="1.15" strokeLinecap="round" opacity="0.85" />
            <path d="M 22 27.5 Q 30.5 24 39 27.5 T 56 27.5" stroke={accentColor} strokeWidth="1.15" strokeLinecap="round" opacity="0.85" />
            <path d="M 22 36 Q 30.5 32.5 39 36 T 56 36" stroke={accentColor} strokeWidth="1.15" strokeLinecap="round" opacity="0.85" />
          </>
        ) : optionId === 'linen_summer' ? (
          <>
            <line x1="22" y1="19" x2="41" y2="19" stroke={accentColor} strokeWidth="1.35" opacity="0.85" />
            <line x1="35" y1="27" x2="56" y2="27" stroke={accentColor} strokeWidth="1.35" opacity="0.85" />
            <line x1="23" y1="35" x2="47" y2="35" stroke={accentColor} strokeWidth="1.35" opacity="0.85" />
            <line x1="30" y1="14.5" x2="30" y2="39.5" stroke={accentColor} strokeWidth="0.95" strokeOpacity="0.6" strokeDasharray="3 2.5" />
            <line x1="48" y1="14.5" x2="48" y2="39.5" stroke={accentColor} strokeWidth="0.95" strokeOpacity="0.6" strokeDasharray="3 2.5" />
          </>
        ) : (
          <>
            {/* wool_joookh: dense structured winter wool felt */}
            <circle cx="28" cy="19.5" r="1.25" fill={accentColor} opacity="0.85" />
            <circle cx="39" cy="19.5" r="1.25" fill={accentColor} opacity="0.85" />
            <circle cx="50" cy="19.5" r="1.25" fill={accentColor} opacity="0.85" />
            <circle cx="33.5" cy="27" r="1.25" fill={accentColor} opacity="0.85" />
            <circle cx="44.5" cy="27" r="1.25" fill={accentColor} opacity="0.85" />
            <circle cx="28" cy="34.5" r="1.25" fill={accentColor} opacity="0.85" />
            <circle cx="39" cy="34.5" r="1.25" fill={accentColor} opacity="0.85" />
            <circle cx="50" cy="34.5" r="1.25" fill={accentColor} opacity="0.85" />
          </>
        )}
        {/* Tiny woven selvedge corner notch */}
        <path d="M 52 10 L 60 18" stroke={accentColor} strokeWidth="0.8" opacity="0.45" />
      </svg>
    );
  }

  // =====================================================
  // SUIT JACKET
  // =====================================================
  if (category === 'suit_collar') {
    switch (optionId) {
      case 'notch_lapel': // ياقة نوتش كلاسيكية
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 16 14 L 33 8 L 40 34 L 47 8 L 64 14 L 62 50 L 18 50 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.5" />
            {/* Notch cut on lapel */}
            <path d="M 33 8 L 28 16 L 32 18 L 25 22 L 40 36 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M 47 8 L 52 16 L 48 18 L 55 22 L 40 36 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <circle cx="40" cy="38" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );
      case 'peak_lapel': // ياقة بيك مدببة للأعلى
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 16 14 L 33 8 L 40 34 L 47 8 L 64 14 L 62 50 L 18 50 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.5" />
            {/* Sharp upward peak wings */}
            <path d="M 33 8 L 29 14 L 22 11 L 40 36 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <path d="M 47 8 L 51 14 L 58 11 L 40 36 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <circle cx="40" cy="38" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );
      case 'shawl_lapel': // ياقة شال دائرية متصلة
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 16 14 L 33 8 L 40 34 L 47 8 L 64 14 L 62 50 L 18 50 Z" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.5" />
            {/* Smooth continuous shawl curve */}
            <path d="M 33 8 Q 22 18 40 36 Q 58 18 47 8 L 40 32 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.9" strokeLinejoin="round" />
            <circle cx="40" cy="38" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );
      default:
        return null;
    }
  }

  if (category === 'suit_opening') {
    switch (optionId) {
      case 'rounded_cutaway':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 8 L 32 8 L 40 16 L 48 8 L 58 8 L 58 46 Q 48 48 42 36 L 40 26 L 38 36 Q 32 48 22 46 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="16" x2="40" y2="26" stroke={strokeColor} strokeWidth="1.4" />
            <circle cx="40" cy="19" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="24.5" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );
      case 'straight_classic':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 8 L 32 8 L 40 16 L 48 8 L 58 8 L 58 47 L 22 47 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="16" x2="40" y2="47" stroke={strokeColor} strokeWidth="1.5" />
            <circle cx="40" cy="23" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
            <circle cx="40" cy="33" r="1.7" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );
      case 'wide_open_casual':
        return (
          <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
            <path d="M 22 8 L 32 8 L 40 16 L 48 8 L 58 8 L 58 48 Q 47 46 43 30 L 40 21 L 37 30 Q 33 46 22 48 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="40" y1="16" x2="40" y2="21" stroke={strokeColor} strokeWidth="1.4" />
            <circle cx="40" cy="18.5" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.7" />
          </svg>
        );
      default:
        return null;
    }
  }

  if (category === 'suit_sleeve') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        {/* Jacket sleeve cuff closeup */}
        <path d="M 20 8 L 60 8 L 56 48 L 24 48 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" strokeLinejoin="round" />
        <line x1="25" y1="43" x2="55" y2="43" stroke={accentColor} strokeWidth="0.9" strokeDasharray="2 1.5" />
        {optionId === 'buttons_4_kissing' && (
          <>
            {/* Overlapping/kissing 4 cuff buttons */}
            <circle cx="47" cy="21" r="2.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="47" cy="25.2" r="2.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="47" cy="29.4" r="2.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="47" cy="33.6" r="2.35" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
          </>
        )}
        {optionId === 'buttons_3_classic' && (
          <>
            <circle cx="47" cy="21" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="47" cy="28.5" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            <circle cx="47" cy="36" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
          </>
        )}
        {optionId === 'surgeon_cuffs' && (
          <>
            {/* Overlapping slit + functional buttonholes */}
            <line x1="42" y1="20" x2="42" y2="47" stroke={strokeColor} strokeWidth="1.2" strokeDasharray="2 1.5" />
            <line x1="44" y1="22" x2="51" y2="22" stroke={strokeColor} strokeWidth="1" />
            <line x1="44" y1="27" x2="51" y2="27" stroke={strokeColor} strokeWidth="1" />
            <line x1="44" y1="32" x2="51" y2="32" stroke={strokeColor} strokeWidth="1" />
            <line x1="44" y1="37" x2="51" y2="37" stroke={strokeColor} strokeWidth="1" />
            <circle cx="48" cy="22" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="48" cy="27" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="48" cy="32" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="48" cy="37" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
          </>
        )}
        {optionId === 'plain_minimal' && (
          <>
            {/* Clean tailored sleeve slit without buttons */}
            <path d="M 46 29 L 46 47" stroke={strokeColor} strokeWidth="1.4" strokeLinecap="round" />
            <line x1="43" y1="31" x2="43" y2="42" stroke={accentColor} strokeWidth="0.9" strokeDasharray="1.5 1.5" />
          </>
        )}
      </svg>
    );
  }

  if (category === 'suit_button') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <path d="M 22 8 L 58 8 L 58 48 L 22 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" />
        {optionId === 'double_breasted' ? (
          <>
            {/* Overlapping double breasted */}
            <path d="M 30 14 L 40 24 L 50 14" stroke={strokeColor} strokeWidth="1.4" />
            <rect x="31" y="23" width="18" height="25" fill={fillColor} opacity="0.6" stroke={strokeColor} strokeWidth="1.2" />
            <circle cx="34" cy="27" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="46" cy="27" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="34" cy="35" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="46" cy="35" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="34" cy="43" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="46" cy="43" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
          </>
        ) : (
          <>
            <path d="M 32 8 L 40 24 L 48 8" stroke={strokeColor} strokeWidth="1.5" />
            <line x1="40" y1="24" x2="40" y2="48" stroke={strokeColor} strokeWidth="1.3" />
            {optionId === 'single_1btn' && (
              <circle cx="40" cy="31" r="2.3" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
            )}
            {optionId === 'single_2btn' && (
              <>
                <circle cx="40" cy="28" r="2.2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
                <circle cx="40" cy="38" r="2.2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
              </>
            )}
            {optionId === 'single_3btn' && (
              <>
                <circle cx="40" cy="25" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
                <circle cx="40" cy="33" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
                <circle cx="40" cy="41" r="2" fill={accentColor} stroke={strokeColor} strokeWidth="0.9" />
              </>
            )}
          </>
        )}
      </svg>
    );
  }

  if (category === 'suit_pocket') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <rect x="18" y="8" width="44" height="40" rx="3" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.4" />
        <line x1="40" y1="8" x2="40" y2="48" stroke={accentColor} strokeWidth="1" />
        {/* Chest barchetta pocket */}
        <path d="M 46 16 L 57 14 L 57 17 L 46 19 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.4" />
        {optionId === 'flap_welt' && (
          <>
            <rect x="21" y="31" width="14" height="7" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
            <rect x="45" y="31" width="14" height="7" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
          </>
        )}
        {optionId === 'besom_jetted' && (
          <>
            <rect x="21" y="33" width="14" height="3" rx="0.8" fill={accentColor} stroke={strokeColor} strokeWidth="1.5" />
            <rect x="45" y="33" width="14" height="3" rx="0.8" fill={accentColor} stroke={strokeColor} strokeWidth="1.5" />
          </>
        )}
        {optionId === 'patch_casual' && (
          <>
            <path d="M 21 29 L 35 29 L 35 41 Q 35 44 31 44 L 25 44 Q 21 44 21 41 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
            <path d="M 45 29 L 59 29 L 59 41 Q 59 44 55 44 L 49 44 Q 45 44 45 41 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.7" />
          </>
        )}
      </svg>
    );
  }

  if (category === 'suit_fabric') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <rect x="18" y="10" width="44" height="36" rx="4" fill={fillColor} stroke={strokeColor} strokeWidth="1.8" />
        {optionId === 'tweed_textured' ? (
          <>
            <path d="M 22 18 L 58 18 M 22 28 L 58 28 M 22 38 L 58 38" stroke={accentColor} strokeWidth="1.4" strokeDasharray="2 2" />
            <path d="M 30 12 L 30 44 M 40 12 L 40 44 M 50 12 L 50 44" stroke={accentColor} strokeWidth="1.4" strokeDasharray="2 2" />
          </>
        ) : optionId === 'linen_blend' ? (
          <>
            <line x1="23" y1="20" x2="42" y2="20" stroke={accentColor} strokeWidth="1.4" />
            <line x1="36" y1="28" x2="57" y2="28" stroke={accentColor} strokeWidth="1.4" />
            <line x1="24" y1="36" x2="48" y2="36" stroke={accentColor} strokeWidth="1.4" />
          </>
        ) : optionId === 'tropical_wool' ? (
          <>
            {/* Breathable micro-mesh dots */}
            <circle cx="29" cy="20" r="1.3" fill={accentColor} />
            <circle cx="40" cy="20" r="1.3" fill={accentColor} />
            <circle cx="51" cy="20" r="1.3" fill={accentColor} />
            <circle cx="29" cy="28" r="1.3" fill={accentColor} />
            <circle cx="40" cy="28" r="1.3" fill={accentColor} />
            <circle cx="51" cy="28" r="1.3" fill={accentColor} />
            <circle cx="29" cy="36" r="1.3" fill={accentColor} />
            <circle cx="40" cy="36" r="1.3" fill={accentColor} />
            <circle cx="51" cy="36" r="1.3" fill={accentColor} />
          </>
        ) : optionId === 'cashmere_wool' ? (
          <>
            {/* Soft brushed wave sheen */}
            <path d="M 23 20 Q 40 15 57 20" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 23 29 Q 40 24 57 29" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
            <path d="M 23 38 Q 40 33 57 38" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            {/* wool_suiting: classic fine twill diagonal */}
            <path d="M 22 40 L 40 16 M 32 40 L 50 16 M 42 40 L 58 19" stroke={accentColor} strokeWidth="1.5" strokeLinecap="round" />
          </>
        )}
      </svg>
    );
  }

  // =====================================================
  // SUIT VEST (SLEEVELESS)
  // =====================================================
  if (category === 'suit_vest_collar') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <path
          d={
            optionId === 'u_neck'
              ? 'M 23 10 L 31 10 Q 40 34 49 10 L 57 10 L 60 19 Q 53 27 55 36 L 55 48 L 40 44 L 25 48 L 25 36 Q 27 27 20 19 Z'
              : 'M 23 10 L 32 10 L 40 29 L 48 10 L 57 10 L 60 19 Q 53 27 55 36 L 55 48 L 40 44 L 25 48 L 25 36 Q 27 27 20 19 Z'
          }
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {optionId === 'lapel_vest' && (
          <>
            <path d="M 32 10 L 26 20 L 40 29 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M 48 10 L 54 20 L 40 29 Z" fill={fillColor} stroke={strokeColor} strokeWidth="1.5" strokeLinejoin="round" />
          </>
        )}
        <line x1="40" y1={optionId === 'u_neck' ? 22 : 29} x2="40" y2="44" stroke={strokeColor} strokeWidth="1.3" />
      </svg>
    );
  }

  if (category === 'suit_vest_button') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <path d="M 24 8 L 32 8 L 40 22 L 48 8 L 56 8 L 56 48 L 40 45 L 24 48 Z" fill={fillColor} opacity="0.45" stroke={strokeColor} strokeWidth="1.5" />
        {optionId === 'double_6btn' ? (
          <>
            <circle cx="34" cy="26" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="46" cy="26" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="34" cy="33" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="46" cy="33" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="34" cy="40" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="46" cy="40" r="1.8" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
          </>
        ) : optionId === 'single_4btn' ? (
          <>
            <line x1="40" y1="22" x2="40" y2="45" stroke={strokeColor} strokeWidth="1.3" />
            <circle cx="40" cy="26" r="1.9" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="40" cy="31" r="1.9" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="40" cy="36" r="1.9" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="40" cy="41" r="1.9" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
          </>
        ) : (
          <>
            <line x1="40" y1="22" x2="40" y2="45" stroke={strokeColor} strokeWidth="1.3" />
            <circle cx="40" cy="24.5" r="1.65" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="40" cy="28.6" r="1.65" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="40" cy="32.7" r="1.65" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="40" cy="36.8" r="1.65" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
            <circle cx="40" cy="40.9" r="1.65" fill={accentColor} stroke={strokeColor} strokeWidth="0.8" />
          </>
        )}
      </svg>
    );
  }

  if (category === 'suit_vest_pocket') {
    return (
      <svg viewBox="0 0 80 56" className={`w-full h-full ${className}`} fill="none">
        <rect x="18" y="8" width="44" height="40" rx="3" fill={fillColor} opacity="0.4" stroke={strokeColor} strokeWidth="1.4" />
        <line x1="40" y1="8" x2="40" y2="48" stroke={accentColor} strokeWidth="1" />
        {/* Lower 2 welt pockets */}
        <rect x="21" y="34" width="14" height="3.8" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
        <rect x="45" y="34" width="14" height="3.8" rx="1" fill={fillColor} stroke={strokeColor} strokeWidth="1.6" />
        {optionId === 'four_welt' && (
          <>
            <rect x="21" y="18" width="13" height="3.4" rx="0.8" fill={accentColor} stroke={strokeColor} strokeWidth="1.4" />
            <rect x="46" y="18" width="13" height="3.4" rx="0.8" fill={accentColor} stroke={strokeColor} strokeWidth="1.4" />
          </>
        )}
        {optionId === 'welt_watch' && (
          <>
            {/* Watch pocket + subtle curved chain */}
            <rect x="47" y="21" width="10" height="3.2" rx="0.8" fill={accentColor} stroke={strokeColor} strokeWidth="1.4" />
            <path d="M 40 27 Q 45 31 52 24" stroke={strokeColor} strokeWidth="1.1" strokeDasharray="1.5 1" />
          </>
        )}
      </svg>
    );
  }

  return null;
};
