import React, { useId } from 'react';
import { ThobeShaderPalette } from './thobePreviewTheme';

export interface ThobeCompactSvgProps {
  effectiveColor: string;
  palette: ThobeShaderPalette;
  isCompactBack: boolean;
  collarStyle: string;
  placketStyle: string;
  pocketStyle: string;
  cuffStyle: string;
  sleeveStyle: string;
  backPleatStyle?: string;
}

const ThobeCompactSvgInner: React.FC<ThobeCompactSvgProps> = ({
  effectiveColor,
  palette,
  isCompactBack,
  collarStyle,
  placketStyle,
  pocketStyle,
  cuffStyle,
  sleeveStyle,
  backPleatStyle,
}) => {
  const uid = useId().replace(/:/g, '');
  const {
    isDarkColor,
    mainStroke,
    subtleStroke,
    stitchStroke,
    foldShadow,
    fabricGradEnd,
    fabricLightHex,
    collarStandShade,
    interiorCavityHex,
    buttonFill,
    buttonBorder,
  } = palette;

  const compactPath =
    'M 100 24 Q 91.2 23.5, 82.5 24.8 C 75.5 26.5, 68.0 29.5, 61.5 33.0 C 56.8 35.2, 51.5 43.0, 48.8 54.0 C 42.0 84.0, 37.5 115.0, 33.8 145.0 L 54.8 147.5 C 59.0 125.0, 63.5 101.0, 66.5 80.0 C 64 118, 57 190, 51 266 Q 100 274, 149 266 C 143 190, 136 118, 133.5 80.0 C 136.5 101.0, 141.0 125.0, 145.2 147.5 L 166.2 145.0 C 162.5 115.0, 158.0 84.0, 151.2 54.0 C 148.5 43.0, 143.2 35.2, 138.5 33.0 C 132.0 29.5, 124.5 26.5, 117.5 24.8 Q 108.8 23.5, 100 24 Z';

  return (
    <svg
      viewBox="0 0 200 280"
      className="w-full h-full"
      fill="none"
      shapeRendering="geometricPrecision"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <clipPath id={`${uid}_clip`}>
          <path d={compactPath} />
        </clipPath>
        <linearGradient
          id={`${uid}_grad`}
          x1="50"
          y1="20"
          x2="150"
          y2="270"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricLightHex} />
          <stop offset="48%" stopColor={effectiveColor} />
          <stop offset="100%" stopColor={fabricGradEnd} />
        </linearGradient>
        <linearGradient
          id={`${uid}_cyl`}
          x1="30"
          y1="140"
          x2="170"
          y2="140"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.28' : '0.095'} />
          <stop offset="28%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.14' : '0.038'} />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity={isDarkColor ? '0.14' : '0.40'} />
          <stop offset="72%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.14' : '0.038'} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.28' : '0.095'} />
        </linearGradient>
        <radialGradient id={`${uid}_chestGlow`} cx="50%" cy="22%" r="48%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isDarkColor ? '0.14' : '0.40'} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}_cFluteL`} x1="56" y1="180" x2="88" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="50%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.24' : '0.075'} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}_cFluteR`} x1="112" y1="180" x2="144" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="50%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.24' : '0.075'} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Ground contact shadow */}
      <ellipse cx="100" cy="273" rx="56" ry="4.5" fill="#0F172A" fillOpacity="0.09" />

      {/* Hollow Back-Hem Interior Depth */}
      <path
        d="M 48 266 Q 100 274, 152 266 Q 100 278, 48 266 Z"
        fill={interiorCavityHex}
        opacity="0.58"
      />

      {/* Crisp Silhouette Contact Depth Halo */}
      <path
        d={compactPath}
        transform="translate(0, 1.8)"
        fill="none"
        stroke="#0F172A"
        strokeOpacity={isDarkColor ? '0.16' : '0.085'}
        strokeWidth="2.8"
        strokeLinejoin="round"
        pointerEvents="none"
      />

      {/* Base Garment Silhouette */}
      <path
        d={compactPath}
        fill={`url(#${uid}_grad)`}
        stroke={mainStroke}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Clipped 3D Shading & Smooth Silk Drapes */}
      <g clipPath={`url(#${uid}_clip)`} pointerEvents="none">
        <rect x="0" y="0" width="200" height="280" fill={`url(#${uid}_cyl)`} />
        <ellipse cx="100" cy="70" rx="60" ry="65" fill={`url(#${uid}_chestGlow)`} />
        <path
          d="M 75 96 C 79 158, 72 218, 60 274"
          stroke={`url(#${uid}_cFluteL)`}
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M 125 96 C 121 158, 128 218, 140 274"
          stroke={`url(#${uid}_cFluteR)`}
          strokeWidth="18"
          strokeLinecap="round"
        />
      </g>

      {/* Soft Sleeve Drape, Armhole & Hem Seams */}
      <g pointerEvents="none" opacity="0.68">
        <path
          d="M 50 260.5 Q 100 268.2, 150 260.5"
          stroke={stitchStroke}
          strokeWidth="0.62"
          strokeDasharray="2.2 1.6"
        />
        <path
          d="M 61.5 33.4 C 64.2 47, 67.0 66, 66.5 80.0"
          stroke={subtleStroke}
          strokeWidth="0.68"
          strokeDasharray="2 1.8"
        />
        <path
          d="M 138.5 33.4 C 135.8 47, 133.0 66, 133.5 80.0"
          stroke={subtleStroke}
          strokeWidth="0.68"
          strokeDasharray="2 1.8"
        />
        {sleeveStyle === 'loose_wide' ? (
          <g opacity="0.38">
            <path d="M 55 56 Q 49 98, 44 140" stroke={foldShadow} strokeWidth="1.0" strokeLinecap="round" />
            <path d="M 145 56 Q 151 98, 156 140" stroke={foldShadow} strokeWidth="1.0" strokeLinecap="round" />
          </g>
        ) : sleeveStyle === 'slim_tapered' ? (
          <g opacity="0.42">
            <path
              d="M 53 58 Q 47 98, 40 140"
              stroke={subtleStroke}
              strokeWidth="0.62"
              strokeDasharray="2.5 2"
            />
            <path
              d="M 147 58 Q 153 98, 160 140"
              stroke={subtleStroke}
              strokeWidth="0.62"
              strokeDasharray="2.5 2"
            />
          </g>
        ) : (
          <g opacity="0.28">
            <path
              d="M 54 58 Q 49 99, 44.5 140"
              stroke={foldShadow}
              strokeWidth="0.75"
              strokeLinecap="round"
            />
            <path
              d="M 146 58 Q 151 99, 155.5 140"
              stroke={foldShadow}
              strokeWidth="0.75"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>

      {isCompactBack ? (
        <g>
          <path
            d="M 86.5 24 C 89 19.5, 94 18, 100 18 C 106 18, 111 19.5, 113.5 24 Q 112 29.5, 111 30.5 Q 100 28, 89 30.5 Q 88 29.5, 86.5 24 Z"
            transform="translate(100, 24.5) scale(1.22, 1.30) translate(-100, -24.5)"
            fill={collarStandShade}
            stroke={mainStroke}
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <path
            d="M 63.5 52 Q 100 58.5 136.5 52"
            stroke={subtleStroke}
            strokeWidth="0.85"
            strokeDasharray="2.5 1.8"
            opacity="0.7"
          />
          <path d="M 63 53.8 Q 100 60.5 137 53.8" stroke={foldShadow} strokeWidth="0.9" opacity="0.55" />
          {backPleatStyle === 'double_side' ? (
            <g>
              <line
                x1="93"
                y1="56"
                x2="93"
                y2="152"
                stroke={subtleStroke}
                strokeWidth="0.82"
                strokeDasharray="2 1.8"
              />
              <line
                x1="107"
                y1="56"
                x2="107"
                y2="152"
                stroke={subtleStroke}
                strokeWidth="0.82"
                strokeDasharray="2 1.8"
              />
            </g>
          ) : backPleatStyle !== 'straight_plain' ? (
            <line
              x1="100"
              y1="56"
              x2="100"
              y2="158"
              stroke={subtleStroke}
              strokeWidth="0.82"
              strokeDasharray="2.5 2"
              opacity="0.65"
            />
          ) : null}
        </g>
      ) : (
        <>
          {/* Placket */}
          {placketStyle === 'exposed_buttons' || placketStyle === 'fly_front' ? (
            <g>
              <rect
                x="96.2"
                y={collarStyle === 'collar_kuwaiti' ? 46 : 36}
                width="7.6"
                height={collarStyle === 'collar_kuwaiti' ? 80 : 90}
                rx="1"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.05"
              />
              {placketStyle === 'exposed_buttons' && (
                <g fill={buttonFill} stroke={buttonBorder} strokeWidth="0.55">
                  <circle cx="100" cy="52" r="1.65" />
                  <circle cx="100" cy="66" r="1.65" />
                  <circle cx="100" cy="80" r="1.65" />
                  <circle cx="100" cy="94" r="1.65" />
                </g>
              )}
            </g>
          ) : (
            <line
              x1="100"
              y1={collarStyle === 'collar_kuwaiti' ? 46 : 36}
              x2="100"
              y2="126"
              stroke={mainStroke}
              strokeWidth="1.35"
            />
          )}

          {/* Collar variations (proportionally scaled to wider neck opening) */}
          <g transform="translate(100, 24.5) scale(1.22, 1.30) translate(-100, -24.5)">
          {collarStyle === 'collar_kuwaiti' ? (
            <g>
              <path
                d="M 88 24 Q 100 18 112 24 Q 106 33 100 42 Q 94 33 88 24 Z"
                fill={collarStandShade}
                stroke={mainStroke}
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
              <path
                d="M 88 24 Q 100 18 112 24 L 110.5 27.5 Q 100 22.5 89.5 27.5 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1"
              />
              <path
                d="M 88 24 C 86.2 26.5, 87 32, 91 37 Q 95 41.5, 99.6 42.2 L 100 40.2 Q 94 33, 90 24.5 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              <path
                d="M 112 24 C 113.8 26.5, 113 32, 109 37 Q 105 41.5, 100.4 42.2 L 100 40.2 Q 106 33, 110 24.5 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              <path
                d="M 90 24.5 Q 94.5 33, 100 40.5 Q 105.5 33, 110 24.5"
                stroke={mainStroke}
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          ) : collarStyle === 'collar_qatari' ? (
            <g>
              <path
                d="M 88 24 Q 100 18 112 24 L 111 29 Q 100 32 89 29 Z"
                fill={collarStandShade}
                stroke={mainStroke}
                strokeWidth="1.1"
              />
              <path
                d="M 88 23 L 97 26 L 100 28.5 L 103 26 L 112 23 L 111 31 Q 100 35 89 31 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="100" cy="28.5" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
              <circle cx="100" cy="32" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
            </g>
          ) : collarStyle === 'collar_royal' ? (
            <g>
              <path
                d="M 88 22 Q 100 16 112 22 L 111 29 Q 100 32 89 29 Z"
                fill={collarStandShade}
                stroke={mainStroke}
                strokeWidth="1.1"
              />
              <path
                d="M 88 22 Q 100 26 112 22 L 111 31 Q 100 36 89 31 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <path
                d="M 89 24 Q 100 28 111 24"
                stroke="#D97706"
                strokeWidth="1"
                strokeDasharray="1.5 1.2"
              />
              <circle cx="100" cy="27" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
              <circle cx="100" cy="31" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
            </g>
          ) : collarStyle === 'collar_double_button' ? (
            <g>
              <path
                d="M 88 22 Q 100 16 112 22 L 111 29 Q 100 32 89 29 Z"
                fill={collarStandShade}
                stroke={mainStroke}
                strokeWidth="1.1"
              />
              <path
                d="M 88 22 Q 100 26 112 22 L 111 31 Q 100 36 89 31 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="100" cy="27" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
              <circle cx="100" cy="31" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
            </g>
          ) : collarStyle === 'collar_mandarin' || collarStyle === 'collar_kids_soft' ? (
            <g>
              <path
                d="M 88 24 Q 100 19 112 24 L 111 29 Q 100 32 89 29 Z"
                fill={collarStandShade}
                stroke={mainStroke}
                strokeWidth="1.1"
              />
              <path
                d="M 88 24 Q 100 28 112 24 L 111 31 Q 100 35 89 31 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <circle cx="100" cy="29.5" r="1.2" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.55" />
            </g>
          ) : collarStyle === 'collar_emirati_round' ? (
            <g>
              <path
                d="M 88 24 Q 100 19 112 24 Q 100 34 88 24 Z"
                fill={collarStandShade}
                stroke={mainStroke}
                strokeWidth="1.2"
              />
              <path
                d="M 88 24 Q 100 34 112 24"
                stroke={mainStroke}
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M 90 25 Q 100 32 110 25"
                stroke="#D97706"
                strokeWidth="0.8"
                strokeDasharray="1.5 1.5"
              />
              <path
                d="M 100 32 C 107 43 104 54 105 64"
                stroke="#D97706"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <circle cx="105" cy="64" r="1.5" fill="#F59E0B" />
            </g>
          ) : (
            <g>
              <path
                d="M 88 24 Q 100 18 112 24 L 110 31 Q 100 34 90 31 Z"
                fill={collarStandShade}
                stroke={mainStroke}
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              <path
                d="M 88 24 Q 100 28 112 24 L 110 32 Q 100 35 90 32 Z"
                fill={`url(#${uid}_grad)`}
                stroke={mainStroke}
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              <path
                d="M 88 24 L 93 38 L 100 29 Z"
                stroke={mainStroke}
                strokeWidth="1.25"
                strokeLinejoin="round"
                fill={`url(#${uid}_grad)`}
              />
              <path
                d="M 112 24 L 107 38 L 100 29 Z"
                stroke={mainStroke}
                strokeWidth="1.25"
                strokeLinejoin="round"
                fill={`url(#${uid}_grad)`}
              />
              <circle cx="100" cy="30" r="1.05" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
              <circle cx="100" cy="34" r="1.05" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
            </g>
          )}
          </g>

          {/* Pocket */}
          {pocketStyle === 'external_square' ? (
            <rect
              x="73"
              y="69"
              width="16"
              height="21"
              rx="1"
              stroke={mainStroke}
              strokeWidth="0.95"
              fill={effectiveColor}
            />
          ) : pocketStyle === 'hidden' ? (
            <line
              x1="74"
              y1="74"
              x2="88"
              y2="74"
              stroke={subtleStroke}
              strokeWidth="0.95"
              strokeDasharray="2 1.6"
            />
          ) : pocketStyle === 'pen_pocket' ? (
            <g>
              <path
                d="M 73 69 L 89 69 L 89 87 L 81 94 L 73 87 Z"
                stroke={mainStroke}
                strokeWidth="0.95"
                fill={effectiveColor}
                strokeLinejoin="round"
              />
              <line
                x1="77.5"
                y1="69"
                x2="77.5"
                y2="88"
                stroke={subtleStroke}
                strokeWidth="0.65"
                strokeDasharray="1.5 1.5"
              />
              <rect x="74.3" y="64" width="2.2" height="10.5" rx="0.8" fill="#1E293B" />
            </g>
          ) : (
            <path
              d="M 73 69 L 89 69 L 89 87 L 81 94 L 73 87 Z"
              stroke={mainStroke}
              strokeWidth="0.95"
              fill={effectiveColor}
              strokeLinejoin="round"
            />
          )}
        </>
      )}

      {/* Wrist Cuffs */}
      <g>
        {cuffStyle === 'french_square' ? (
          <g>
            <path
              d="M 34.7 137.5 Q 45.4 139.5 56.2 140.0 L 54.8 147.5 Q 44.3 148.5 33.8 145.0 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <circle cx="44.8" cy="143.6" r="1.2" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
            <path
              d="M 143.8 140.0 Q 154.6 139.5 165.3 137.5 L 166.2 145.0 Q 155.7 148.5 145.2 147.5 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <circle cx="155.2" cy="143.6" r="1.2" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
          </g>
        ) : cuffStyle === 'french_round' ? (
          <g>
            <path
              d="M 34.7 137.5 Q 45.4 139.5 56.2 140.0 L 55.0 146.9 Q 53.0 149.0 44.3 148.8 Q 35.6 148.0 33.8 145.0 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <circle cx="44.8" cy="143.6" r="1.2" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
            <path
              d="M 143.8 140.0 Q 154.6 139.5 165.3 137.5 L 166.2 145.0 Q 164.4 148.0 155.7 148.8 Q 147.0 149.0 145.0 146.9 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <circle cx="155.2" cy="143.6" r="1.2" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
          </g>
        ) : cuffStyle === 'pointed_cut' ? (
          <g>
            <path
              d="M 34.7 137.5 Q 45.4 139.5 56.2 140.0 L 54.8 146.7 L 44.3 150.8 L 33.8 145.0 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <circle cx="44.6" cy="144.0" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
            <path
              d="M 143.8 140.0 Q 154.6 139.5 165.3 137.5 L 166.2 145.0 L 155.7 150.8 L 145.2 146.7 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <circle cx="155.4" cy="144.0" r="1.15" fill={buttonFill} stroke={buttonBorder} strokeWidth="0.5" />
          </g>
        ) : cuffStyle === 'elastic' ? (
          <g>
            <path
              d="M 35.0 138.3 Q 45.4 140.1 55.8 140.7 L 54.6 147.3 Q 44.3 148.1 34.3 145.3 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <line x1="39.5" y1="139.6" x2="39.0" y2="146.0" stroke={stitchStroke} strokeWidth="0.68" />
            <line x1="44.8" y1="140.3" x2="44.4" y2="146.8" stroke={stitchStroke} strokeWidth="0.68" />
            <line x1="50.1" y1="140.7" x2="49.7" y2="146.6" stroke={stitchStroke} strokeWidth="0.68" />
            <path
              d="M 144.2 140.7 Q 154.6 140.1 165.0 138.3 L 165.7 145.3 Q 155.7 148.1 145.4 147.3 Z"
              fill={`url(#${uid}_grad)`}
              stroke={mainStroke}
              strokeWidth="1.05"
              strokeLinejoin="round"
            />
            <line x1="149.9" y1="140.7" x2="150.3" y2="146.6" stroke={stitchStroke} strokeWidth="0.68" />
            <line x1="155.2" y1="140.3" x2="155.6" y2="146.8" stroke={stitchStroke} strokeWidth="0.68" />
            <line x1="160.5" y1="139.6" x2="161.0" y2="146.0" stroke={stitchStroke} strokeWidth="0.68" />
          </g>
        ) : (
          <g>
            <path
              d="M 33.8 145.0 Q 44.3 147.5 54.8 147.5"
              stroke={mainStroke}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d="M 34.5 142.0 Q 44.7 144.2 55.2 144.2"
              stroke={stitchStroke}
              strokeWidth="0.65"
              strokeDasharray="1.5 1.2"
            />
            <path
              d="M 145.2 147.5 Q 155.7 147.5 166.2 145.0"
              stroke={mainStroke}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
            <path
              d="M 144.8 144.2 Q 155.3 144.2 165.5 142.0"
              stroke={stitchStroke}
              strokeWidth="0.65"
              strokeDasharray="1.5 1.2"
            />
          </g>
        )}
      </g>
    </svg>
  );
};

export const ThobeCompactSvg = React.memo(ThobeCompactSvgInner);

