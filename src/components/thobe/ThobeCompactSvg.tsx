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

  // Tailored bespoke Thobe silhouette — structured masculine shoulders, clean set-in sleeves, graceful A-line drape
  const torsoAndSleevesPath =
    'M 100 26 Q 90.5 25.5, 81.5 27.2 C 74.0 29.0, 66.2 31.8, 59.8 35.4 C 55.2 38.0, 50.6 46.0, 48.0 57.5 C 41.8 86.5, 37.5 117.0, 34.0 146.5 L 54.4 148.6 C 58.6 126.0, 63.0 102.5, 66.2 82.0 C 64.2 120.0, 57.5 192.0, 51.8 267.5 Q 100 274.8, 148.2 267.5 C 142.5 192.0, 135.8 120.0, 133.8 82.0 C 137.0 102.5, 141.4 126.0, 145.6 148.6 L 166.0 146.5 C 162.5 117.0, 158.2 86.5, 152.0 57.5 C 149.4 46.0, 144.8 38.0, 140.2 35.4 C 133.8 31.8, 126.0 29.0, 118.5 27.2 Q 109.5 25.5, 100 26 Z';

  // Soft tonal cloth edge & whisper-fine tailoring stitch colors (zero rough wireframe lines)
  const softEdge = isDarkColor ? 'rgba(232,238,244,0.22)' : mainStroke;
  const softSeam = isDarkColor ? 'rgba(232,238,244,0.18)' : subtleStroke;
  const microStitch = isDarkColor ? 'rgba(240,244,248,0.24)' : stitchStroke;
  const castShadowColor = isDarkColor ? '#000000' : '#1E293B';
  const castAlpha = isDarkColor ? 0.36 : 0.14;
  const goldAccent = isDarkColor ? '#E0BF7B' : '#B9924A';

  const renderPearlButton = (cx: number, cy: number, r = 1.55, key?: string) => (
    <g key={key ?? `tb-${cx}-${cy}`}>
      <ellipse
        cx={cx + 0.35}
        cy={cy + 0.5}
        rx={r + 0.18}
        ry={r + 0.1}
        fill={castShadowColor}
        opacity={isDarkColor ? '0.45' : '0.18'}
      />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={buttonFill}
        stroke={buttonBorder}
        strokeWidth="0.42"
      />
      <circle
        cx={cx - r * 0.25}
        cy={cy - r * 0.25}
        r={r * 0.28}
        fill="#FFFFFF"
        opacity="0.82"
      />
    </g>
  );

  const placketTopY = collarStyle === 'collar_kuwaiti' ? 47 : 39;

  return (
    <svg
      viewBox="-8 -8 216 300"
      className="w-full h-full max-h-[340px] object-contain block"
      fill="none"
      shapeRendering="geometricPrecision"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="معاينة الثوب التفصيلي"
    >
      <defs>
        <clipPath id={`${uid}_clip`}>
          <path d={torsoAndSleevesPath} />
        </clipPath>

        <filter id={`${uid}_softCast`} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="0.9" />
        </filter>

        {/* Asymmetrical Top-Left Directional Studio Fabric Gradient */}
        <linearGradient
          id={`${uid}_grad`}
          x1="36"
          y1="22"
          x2="164"
          y2="274"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={fabricLightHex} />
          <stop offset="44%" stopColor={effectiveColor} />
          <stop offset="100%" stopColor={fabricGradEnd} />
        </linearGradient>

        {/* Directional Studio Cylindrical Depth (Soft Left Key -> Gentle Right Depth) */}
        <linearGradient
          id={`${uid}_dirLight`}
          x1="32"
          y1="140"
          x2="168"
          y2="140"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isDarkColor ? '0.10' : '0.26'} />
          <stop offset="30%" stopColor="#FFFFFF" stopOpacity={isDarkColor ? '0.14' : '0.32'} />
          <stop offset="56%" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="82%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.18' : '0.055'} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.32' : '0.11'} />
        </linearGradient>

        {/* Subtle Inner Neck Cavity Shading */}
        <linearGradient id={`${uid}_neckCavity`} x1="0%" y1="0%" x2="20%" y2="100%">
          <stop offset="0%" stopColor={collarStandShade} />
          <stop offset="72%" stopColor={interiorCavityHex} />
          <stop offset="100%" stopColor={collarStandShade} />
        </linearGradient>

        {/* Subtle Vertical Fabric Drape Flutes */}
        <linearGradient id={`${uid}_fluteL`} x1="58" y1="180" x2="86" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="50%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.20' : '0.055'} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${uid}_fluteR`} x1="114" y1="180" x2="142" y2="180" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0" />
          <stop offset="50%" stopColor="#0F172A" stopOpacity={isDarkColor ? '0.24' : '0.072'} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft Ground Contact Shadow */}
      <ellipse cx="100" cy="279" rx="54" ry="4.2" fill="#0F172A" fillOpacity="0.10" />

      {/* Back Hem Interior Peek */}
      <path
        d="M 51 267.5 Q 100 274.8, 149 267.5 Q 100 278.5, 51 267.5 Z"
        fill={interiorCavityHex}
        opacity="0.52"
      />

      {/* Soft Ambient Studio Silhouette Halo */}
      <path
        d={torsoAndSleevesPath}
        transform="translate(1.4, 2.2)"
        fill="#0F172A"
        opacity={isDarkColor ? '0.20' : '0.07'}
        filter={`url(#${uid}_softCast)`}
        pointerEvents="none"
      />

      {/* Base Garment Silhouette */}
      <path
        d={torsoAndSleevesPath}
        fill={`url(#${uid}_grad)`}
        stroke={softEdge}
        strokeWidth="0.72"
        strokeLinejoin="round"
      />

      {/* Clipped Directional Studio Lighting & Graceful Vertical Drapes */}
      <g clipPath={`url(#${uid}_clip)`} pointerEvents="none">
        <rect x="20" y="16" width="160" height="264" fill={`url(#${uid}_dirLight)`} />

        {/* Soft Key-Light Shoulder Catchlight */}
        <path
          d="M 61 36.2 C 70 31.8, 80 28.8, 90 27.2"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity={isDarkColor ? '0.16' : '0.52'}
        />

        {/* Graceful Subtle Vertical Drape Flutes */}
        <path
          d="M 76 98 C 79 158, 72 218, 62 272"
          stroke={`url(#${uid}_fluteL)`}
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 124 98 C 121 158, 128 218, 138 272"
          stroke={`url(#${uid}_fluteR)`}
          strokeWidth="15"
          strokeLinecap="round"
        />
      </g>

      {/* Whisper-Fine Tailoring Armhole, Shoulder & Hem Seam Lines */}
      <g pointerEvents="none">
        {/* Clean Hem Micro-Topstitching */}
        <path
          d="M 52.8 262.8 Q 100 269.8, 147.2 262.8"
          stroke={microStitch}
          strokeWidth="0.48"
          strokeDasharray="1.4 1.1"
          strokeLinecap="round"
          opacity="0.78"
        />
        {/* Sculpted Set-In Armhole Seams (Scye) */}
        <path
          d="M 59.8 35.4 C 63.0 49.5, 66.2 68.0, 66.2 82.0"
          stroke={softSeam}
          strokeWidth="0.58"
          strokeLinecap="round"
          opacity="0.76"
        />
        <path
          d="M 61.3 36.4 C 64.4 50.0, 67.4 68.0, 67.4 81.6"
          stroke={microStitch}
          strokeWidth="0.38"
          strokeDasharray="1.2 1.0"
          strokeLinecap="round"
          opacity="0.6"
        />
        <path
          d="M 140.2 35.4 C 137.0 49.5, 133.8 68.0, 133.8 82.0"
          stroke={softSeam}
          strokeWidth="0.62"
          strokeLinecap="round"
          opacity="0.82"
        />
        <path
          d="M 138.7 36.4 C 135.6 50.0, 132.6 68.0, 132.6 81.6"
          stroke={microStitch}
          strokeWidth="0.38"
          strokeDasharray="1.2 1.0"
          strokeLinecap="round"
          opacity="0.6"
        />

        {/* Subtle Natural Sleeve Drape Creases */}
        {sleeveStyle === 'loose_wide' ? (
          <g opacity="0.34">
            <path d="M 55 58 Q 49 100, 44 140" stroke={foldShadow} strokeWidth="0.95" strokeLinecap="round" />
            <path d="M 145 58 Q 151 100, 156 140" stroke={foldShadow} strokeWidth="0.95" strokeLinecap="round" />
          </g>
        ) : sleeveStyle === 'slim_tapered' ? (
          <g opacity="0.36">
            <path d="M 53 60 Q 47 100, 40.5 140" stroke={softSeam} strokeWidth="0.5" strokeLinecap="round" />
            <path d="M 147 60 Q 153 100, 159.5 140" stroke={softSeam} strokeWidth="0.5" strokeLinecap="round" />
          </g>
        ) : (
          <g opacity="0.24">
            <path d="M 54 60 Q 49 100, 44.5 140" stroke={foldShadow} strokeWidth="0.7" strokeLinecap="round" />
            <path d="M 146 60 Q 151 100, 155.5 140" stroke={foldShadow} strokeWidth="0.7" strokeLinecap="round" />
          </g>
        )}
      </g>

      {isCompactBack ? (
        /* BACK VIEW: Sculpted Collar Back, Tailored Yoke & Clean Back Pleats */
        <g>
          <path
            d="M 81.5 27.2 C 84.5 18.5, 92 16.2, 100 16.2 C 108 16.2, 115.5 18.5, 118.5 27.2 Q 116.5 34.5, 114.5 36.2 Q 100 32.5, 85.5 36.2 Q 83.5 34.5, 81.5 27.2 Z"
            transform="translate(0.8, 1.8)"
            fill={castShadowColor}
            opacity={castAlpha}
            filter={`url(#${uid}_softCast)`}
          />
          <path
            d="M 81.5 27.2 C 84.5 18.5, 92 16.2, 100 16.2 C 108 16.2, 115.5 18.5, 118.5 27.2 Q 116.5 34.5, 114.5 36.2 Q 100 32.5, 85.5 36.2 Q 83.5 34.5, 81.5 27.2 Z"
            fill={`url(#${uid}_grad)`}
            stroke={softEdge}
            strokeWidth="0.72"
            strokeLinejoin="round"
          />
          <path
            d="M 85 33.2 Q 100 30.2, 115 33.2"
            stroke={microStitch}
            strokeWidth="0.4"
            strokeDasharray="1.2 1.0"
          />
          {/* Back Shoulder Yoke Seam */}
          <path d="M 63.2 54.5 Q 100 60.5 136.8 54.5" stroke={softSeam} strokeWidth="0.62" opacity="0.78" />
          <path
            d="M 63.8 53.0 Q 100 59.0 136.2 53.0"
            stroke={microStitch}
            strokeWidth="0.38"
            strokeDasharray="1.2 1.0"
            opacity="0.62"
          />
          {backPleatStyle === 'double_side' ? (
            <g opacity="0.72">
              <line x1="92.5" y1="58" x2="92.5" y2="152" stroke={softSeam} strokeWidth="0.58" />
              <line x1="107.5" y1="58" x2="107.5" y2="152" stroke={softSeam} strokeWidth="0.58" />
            </g>
          ) : backPleatStyle !== 'straight_plain' ? (
            <line x1="100" y1="58" x2="100" y2="156" stroke={softSeam} strokeWidth="0.58" opacity="0.66" />
          ) : null}
        </g>
      ) : (
        <>
          {/* Tailored Front Placket */}
          {placketStyle === 'exposed_buttons' || placketStyle === 'fly_front' ? (
            <g>
              {/* Soft right cast shadow */}
              <rect
                x="103.6"
                y={placketTopY}
                width="2.2"
                height={128 - placketTopY}
                fill={castShadowColor}
                opacity={castAlpha * 0.72}
              />
              <rect
                x="96.0"
                y={placketTopY}
                width="8.0"
                height={128 - placketTopY}
                rx="1.2"
                fill={`url(#${uid}_grad)`}
                stroke={softSeam}
                strokeWidth="0.62"
              />
              <line
                x1="97.2"
                y1={placketTopY + 1.5}
                x2="97.2"
                y2="126.5"
                stroke={microStitch}
                strokeWidth="0.36"
                strokeDasharray="1.2 0.9"
                opacity="0.75"
              />
              <line
                x1="102.8"
                y1={placketTopY + 1.5}
                x2="102.8"
                y2="126.5"
                stroke={microStitch}
                strokeWidth="0.36"
                strokeDasharray="1.2 0.9"
                opacity="0.75"
              />
              {/* Bottom tailored bar-tack */}
              <line
                x1="97.6"
                y1="125.8"
                x2="102.4"
                y2="125.8"
                stroke={goldAccent}
                strokeWidth="0.55"
                strokeLinecap="round"
                opacity="0.72"
              />
              {placketStyle === 'exposed_buttons' && (
                <g>
                  {[54, 68, 82, 96, 110].map((by) => renderPearlButton(100, by, 1.48, `pl-btn-${by}`))}
                </g>
              )}
            </g>
          ) : (
            /* Hidden zipper / concealed jabzour placket */
            <g>
              <rect
                x="100.3"
                y={placketTopY}
                width="1.8"
                height={127 - placketTopY}
                fill={castShadowColor}
                opacity={castAlpha * 0.55}
              />
              <line
                x1="100"
                y1={placketTopY}
                x2="100"
                y2="127"
                stroke={softSeam}
                strokeWidth="0.78"
                strokeLinecap="round"
              />
              <line
                x1="98.2"
                y1={placketTopY + 2}
                x2="98.2"
                y2="125.5"
                stroke={microStitch}
                strokeWidth="0.34"
                strokeDasharray="1.1 0.9"
                opacity="0.6"
              />
              <line
                x1="98.2"
                y1="126.5"
                x2="101.8"
                y2="126.5"
                stroke={goldAccent}
                strokeWidth="0.55"
                strokeLinecap="round"
                opacity="0.68"
              />
            </g>
          )}

          {/* Sculpted Bespoke Collar Variations */}
          <g>
            {collarStyle === 'collar_kuwaiti' ? (
              /* Kuwaiti Open V-Collar */
              <g>
                <path
                  d="M 83 25.5 Q 100 17.5 117 25.5 Q 108 38 100 48.5 Q 92 38 83 25.5 Z"
                  fill={`url(#${uid}_neckCavity)`}
                  stroke={softSeam}
                  strokeWidth="0.62"
                />
                <path
                  d="M 83 25.5 C 80.5 29.5, 82 36.5, 87.5 43.2 Q 93.5 48.5, 99.6 49.4 L 100 46.8 Q 92.5 37.5, 86.2 26.2 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M 117 25.5 C 119.5 29.5, 118 36.5, 112.5 43.2 Q 106.5 48.5, 100.4 49.4 L 100 46.8 Q 107.5 37.5, 113.8 26.2 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.7"
                  strokeLinejoin="round"
                />
              </g>
            ) : collarStyle === 'collar_qatari' ? (
              /* Qatari Split-Point Stand Collar */
              <g>
                <path
                  d="M 83 24.5 Q 100 16.5 117 24.5 L 115.8 33 Q 100 37 84.2 33 Z"
                  fill={`url(#${uid}_neckCavity)`}
                  stroke={softSeam}
                  strokeWidth="0.6"
                />
                <path
                  d="M 83 24 L 96.5 28.2 L 100 31.4 L 103.5 28.2 L 117 24 L 115.6 35.4 Q 100 40.2 84.4 35.4 Z"
                  transform="translate(0.6, 1.4)"
                  fill={castShadowColor}
                  opacity={castAlpha}
                  filter={`url(#${uid}_softCast)`}
                />
                <path
                  d="M 83 24 L 96.5 28.2 L 100 31.4 L 103.5 28.2 L 117 24 L 115.6 35.4 Q 100 40.2 84.4 35.4 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                {renderPearlButton(100, 32.5, 1.32, 'qt-b1')}
                {renderPearlButton(100, 36.8, 1.32, 'qt-b2')}
              </g>
            ) : collarStyle === 'collar_royal' ? (
              /* Royal High Stand Collar with Subtle Gold Embroidery Trim */
              <g>
                <path
                  d="M 83 22.5 Q 100 14.5 117 22.5 L 115.6 32.5 Q 100 36.5 84.4 32.5 Z"
                  fill={`url(#${uid}_neckCavity)`}
                  stroke={softSeam}
                  strokeWidth="0.6"
                />
                <path
                  d="M 83 22.5 Q 100 28.2 117 22.5 L 115.6 35.5 Q 100 41.2 84.4 35.5 Z"
                  transform="translate(0.6, 1.5)"
                  fill={castShadowColor}
                  opacity={castAlpha}
                  filter={`url(#${uid}_softCast)`}
                />
                <path
                  d="M 83 22.5 Q 100 28.2 117 22.5 L 115.6 35.5 Q 100 41.2 84.4 35.5 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                <path
                  d="M 84.5 25.4 Q 100 30.8 115.5 25.4"
                  stroke={goldAccent}
                  strokeWidth="0.85"
                  strokeDasharray="1.5 1.1"
                />
                {renderPearlButton(100, 30.2, 1.35, 'ry-b1')}
                {renderPearlButton(100, 35.2, 1.35, 'ry-b2')}
              </g>
            ) : collarStyle === 'collar_double_button' ? (
              /* Saudi Double-Button Stand Collar */
              <g>
                <path
                  d="M 83 22.5 Q 100 14.8 117 22.5 L 115.6 32.5 Q 100 36.5 84.4 32.5 Z"
                  fill={`url(#${uid}_neckCavity)`}
                  stroke={softSeam}
                  strokeWidth="0.6"
                />
                <path
                  d="M 83 22.5 Q 100 28.0 117 22.5 L 115.6 35.5 Q 100 41.0 84.4 35.5 Z"
                  transform="translate(0.6, 1.5)"
                  fill={castShadowColor}
                  opacity={castAlpha}
                  filter={`url(#${uid}_softCast)`}
                />
                <path
                  d="M 83 22.5 Q 100 28.0 117 22.5 L 115.6 35.5 Q 100 41.0 84.4 35.5 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                <path
                  d="M 84.8 25.2 Q 100 30.2 115.2 25.2"
                  stroke={microStitch}
                  strokeWidth="0.38"
                  strokeDasharray="1.2 1.0"
                />
                {renderPearlButton(100, 30.2, 1.35, 'db-b1')}
                {renderPearlButton(100, 35.2, 1.35, 'db-b2')}
              </g>
            ) : collarStyle === 'collar_mandarin' || collarStyle === 'collar_kids_soft' ? (
              /* Mandarin / Kids Soft Single-Button Collar */
              <g>
                <path
                  d="M 83.5 24.5 Q 100 17.8 116.5 24.5 L 115.4 32.8 Q 100 36.5 84.6 32.8 Z"
                  fill={`url(#${uid}_neckCavity)`}
                  stroke={softSeam}
                  strokeWidth="0.6"
                />
                <path
                  d="M 83.5 24.5 Q 100 29.8 116.5 24.5 L 115.4 34.8 Q 100 39.8 84.6 34.8 Z"
                  transform="translate(0.6, 1.4)"
                  fill={castShadowColor}
                  opacity={castAlpha}
                  filter={`url(#${uid}_softCast)`}
                />
                <path
                  d="M 83.5 24.5 Q 100 29.8 116.5 24.5 L 115.4 34.8 Q 100 39.8 84.6 34.8 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                {renderPearlButton(100, 33.4, 1.4, 'md-b1')}
              </g>
            ) : collarStyle === 'collar_emirati_round' ? (
              /* Emirati Round Collar with Tarboosh Tassel */
              <g>
                <path
                  d="M 83 25.2 Q 100 18.2 117 25.2 Q 100 37.8 83 25.2 Z"
                  fill={`url(#${uid}_neckCavity)`}
                  stroke={softEdge}
                  strokeWidth="0.7"
                />
                <path
                  d="M 83 25.2 Q 100 37.8 117 25.2"
                  stroke={softEdge}
                  strokeWidth="0.95"
                  strokeLinecap="round"
                />
                <path
                  d="M 86 26.8 Q 100 35.8 114 26.8"
                  stroke={goldAccent}
                  strokeWidth="0.65"
                  strokeDasharray="1.4 1.2"
                />
                <path
                  d="M 100 35.2 C 108.5 48.0 104.8 61.5 106.2 74.0"
                  stroke={goldAccent}
                  strokeWidth="1.25"
                  strokeLinecap="round"
                />
                <ellipse cx="106.2" cy="75.5" rx="1.6" ry="2.6" fill={goldAccent} />
              </g>
            ) : (
              /* Default: Classic Saudi Fold Collar (سعودي قلاب رسمي) — Sculpted Stand + Crisp Folded Leaves */
              <g>
                {/* Raised Outer Back Collar Roll Crest */}
                <path
                  d="M 81.2 25.8 C 84.8 15.8, 115.2 15.8, 118.8 25.8 L 116.2 27.0 C 113.0 19.6, 87.0 19.6, 83.8 27.0 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.68"
                  strokeLinejoin="round"
                />
                {/* Shaded Inner Neck Cavity */}
                <path
                  d="M 83.6 25.8 C 87.5 19.0, 112.5 19.0, 116.4 25.8 C 111.5 34.0, 88.5 34.0, 83.6 25.8 Z"
                  fill={`url(#${uid}_neckCavity)`}
                  stroke={softSeam}
                  strokeWidth="0.55"
                />
                {/* Curved Raised Collar Stand */}
                <path
                  d="M 83.2 25.4 Q 100 31.2 116.8 25.4 L 115.4 35.6 Q 100 40.4 84.6 35.6 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.68"
                  strokeLinejoin="round"
                />
                {/* Subtle Under-Collar Directional Cast Shadows */}
                <path
                  d="M 82.8 24.4 L 90.2 44.5 L 100 32.8 Z"
                  transform="translate(0.5, 1.8)"
                  fill={castShadowColor}
                  opacity={castAlpha}
                  filter={`url(#${uid}_softCast)`}
                />
                <path
                  d="M 117.2 24.4 L 109.8 44.5 L 100 32.8 Z"
                  transform="translate(1.1, 2.0)"
                  fill={castShadowColor}
                  opacity={castAlpha * 1.1}
                  filter={`url(#${uid}_softCast)`}
                />
                {/* Crisp Sculpted Left & Right Folded Collar Leaves */}
                <path
                  d="M 82.8 24.4 C 86.5 23.0, 93.2 26.2, 99.4 32.6 L 89.8 44.8 C 85.4 38.6, 82.4 31.0, 82.8 24.4 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                <path
                  d="M 117.2 24.4 C 113.5 23.0, 106.8 26.2, 100.6 32.6 L 110.2 44.8 C 114.6 38.6, 117.6 31.0, 117.2 24.4 Z"
                  fill={`url(#${uid}_grad)`}
                  stroke={softEdge}
                  strokeWidth="0.72"
                  strokeLinejoin="round"
                />
                {/* Fine Collar Edge Micro-Topstitching */}
                <path
                  d="M 97.6 33.4 L 89.8 42.4 C 86.4 37.5, 84.2 31.2, 84.4 26.2"
                  stroke={microStitch}
                  strokeWidth="0.36"
                  strokeDasharray="1.1 0.9"
                  strokeLinecap="round"
                />
                <path
                  d="M 102.4 33.4 L 110.2 42.4 C 113.6 37.5, 115.8 31.2, 115.6 26.2"
                  stroke={microStitch}
                  strokeWidth="0.36"
                  strokeDasharray="1.1 0.9"
                  strokeLinecap="round"
                />
                {/* Twin Saudi Collar Stand Pearl Buttons */}
                {renderPearlButton(100, 33.4, 1.25, 'sd-b1')}
                {renderPearlButton(100, 37.8, 1.25, 'sd-b2')}
              </g>
            )}
          </g>

          {/* Seamlessly Matched Chest Pocket */}
          {pocketStyle === 'external_square' ? (
            <g>
              <rect
                x="73.9"
                y="72.1"
                width="16"
                height="20.5"
                rx="1.2"
                fill={castShadowColor}
                opacity={castAlpha * 0.72}
                filter={`url(#${uid}_softCast)`}
              />
              <rect
                x="73"
                y="71"
                width="16"
                height="20.5"
                rx="1.2"
                stroke={softSeam}
                strokeWidth="0.6"
                fill={`url(#${uid}_grad)`}
              />
              <line x1="74.2" y1="74" x2="87.8" y2="74" stroke={microStitch} strokeWidth="0.36" strokeDasharray="1.1 0.9" />
              <line x1="73.5" y1="71.9" x2="75.2" y2="71.9" stroke={goldAccent} strokeWidth="0.52" strokeLinecap="round" opacity="0.72" />
              <line x1="86.8" y1="71.9" x2="88.5" y2="71.9" stroke={goldAccent} strokeWidth="0.52" strokeLinecap="round" opacity="0.72" />
            </g>
          ) : pocketStyle === 'hidden' ? (
            <g>
              <line
                x1="74"
                y1="75"
                x2="88.5"
                y2="75"
                stroke={softSeam}
                strokeWidth="0.7"
                strokeLinecap="round"
              />
              <line
                x1="74.5"
                y1="76.4"
                x2="88"
                y2="76.4"
                stroke={microStitch}
                strokeWidth="0.34"
                strokeDasharray="1.2 1.0"
              />
            </g>
          ) : pocketStyle === 'pen_pocket' ? (
            <g>
              <path
                d="M 73.9 72.1 L 89.9 72.1 L 89.9 89.5 L 81.9 96.2 L 73.9 89.5 Z"
                fill={castShadowColor}
                opacity={castAlpha * 0.72}
                filter={`url(#${uid}_softCast)`}
              />
              <path
                d="M 73 71 L 89 71 L 89 88.4 L 81 95.1 L 73 88.4 Z"
                stroke={softSeam}
                strokeWidth="0.6"
                fill={`url(#${uid}_grad)`}
                strokeLinejoin="round"
              />
              <line
                x1="77.5"
                y1="71.2"
                x2="77.5"
                y2="89.5"
                stroke={microStitch}
                strokeWidth="0.4"
                strokeDasharray="1.2 1.0"
              />
              <rect x="74.4" y="66.2" width="2.1" height="10.2" rx="0.8" fill="#1E293B" />
              <rect x="74.7" y="66.5" width="0.55" height="6.0" rx="0.25" fill={goldAccent} opacity="0.85" />
            </g>
          ) : (
            /* External Pointed Classic Pocket */
            <g>
              <path
                d="M 73.9 72.1 L 89.9 72.1 L 89.9 89.5 L 81.9 96.2 L 73.9 89.5 Z"
                fill={castShadowColor}
                opacity={castAlpha * 0.72}
                filter={`url(#${uid}_softCast)`}
              />
              <path
                d="M 73 71 L 89 71 L 89 88.4 L 81 95.1 L 73 88.4 Z"
                stroke={softSeam}
                strokeWidth="0.6"
                fill={`url(#${uid}_grad)`}
                strokeLinejoin="round"
              />
              <line x1="74.2" y1="74" x2="87.8" y2="74" stroke={microStitch} strokeWidth="0.36" strokeDasharray="1.1 0.9" />
              <path
                d="M 74.2 72.2 L 74.2 87.8 L 81 93.4 L 87.8 87.8 L 87.8 72.2"
                stroke={microStitch}
                strokeWidth="0.34"
                strokeDasharray="1.1 0.9"
              />
              <line x1="73.5" y1="71.9" x2="75.2" y2="71.9" stroke={goldAccent} strokeWidth="0.52" strokeLinecap="round" opacity="0.72" />
              <line x1="86.8" y1="71.9" x2="88.5" y2="71.9" stroke={goldAccent} strokeWidth="0.52" strokeLinecap="round" opacity="0.72" />
            </g>
          )}
        </>
      )}

      {/* Tailored Wrist Cuffs */}
      <g>
        {cuffStyle === 'french_square' ? (
          <g>
            <path
              d="M 34.8 138.8 Q 45.2 140.8 55.8 141.2 L 54.4 148.6 Q 44.1 149.6 34.0 146.5 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            <path d="M 35.4 142.8 Q 45.0 144.4 55.0 144.6" stroke={softSeam} strokeWidth="0.42" opacity="0.72" />
            {renderPearlButton(44.8, 145.0, 1.25, 'cf-fs-l')}
            <path
              d="M 144.2 141.2 Q 154.8 140.8 165.2 138.8 L 166.0 146.5 Q 155.9 149.6 145.6 148.6 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            <path d="M 145.0 144.6 Q 155.0 144.4 164.6 142.8" stroke={softSeam} strokeWidth="0.42" opacity="0.72" />
            {renderPearlButton(155.2, 145.0, 1.25, 'cf-fs-r')}
          </g>
        ) : cuffStyle === 'french_round' ? (
          <g>
            <path
              d="M 34.8 138.8 Q 45.2 140.8 55.8 141.2 L 54.6 148.0 Q 52.8 150.2 44.3 150.0 Q 35.8 149.2 34.0 146.5 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            {renderPearlButton(44.8, 145.2, 1.25, 'cf-fr-l')}
            <path
              d="M 144.2 141.2 Q 154.8 140.8 165.2 138.8 L 166.0 146.5 Q 164.2 149.2 155.7 150.0 Q 147.2 150.2 145.4 148.0 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            {renderPearlButton(155.2, 145.2, 1.25, 'cf-fr-r')}
          </g>
        ) : cuffStyle === 'pointed_cut' ? (
          <g>
            <path
              d="M 34.8 138.8 Q 45.2 140.8 55.8 141.2 L 54.4 147.8 L 44.3 152.0 L 34.0 146.5 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            {renderPearlButton(44.6, 145.4, 1.2, 'cf-pt-l')}
            <path
              d="M 144.2 141.2 Q 154.8 140.8 165.2 138.8 L 166.0 146.5 L 155.7 152.0 L 145.6 147.8 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            {renderPearlButton(155.4, 145.4, 1.2, 'cf-pt-r')}
          </g>
        ) : cuffStyle === 'elastic' ? (
          <g>
            <path
              d="M 35.1 139.6 Q 45.2 141.4 55.5 141.9 L 54.3 148.4 Q 44.1 149.2 34.4 146.6 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            <line x1="39.5" y1="141.0" x2="39.0" y2="147.2" stroke={microStitch} strokeWidth="0.52" />
            <line x1="44.8" y1="141.6" x2="44.4" y2="147.8" stroke={microStitch} strokeWidth="0.52" />
            <line x1="50.1" y1="142.0" x2="49.7" y2="147.6" stroke={microStitch} strokeWidth="0.52" />
            <path
              d="M 144.5 141.9 Q 154.8 141.4 164.9 139.6 L 165.6 146.6 Q 155.9 149.2 145.7 148.4 Z"
              fill={`url(#${uid}_grad)`}
              stroke={softEdge}
              strokeWidth="0.68"
              strokeLinejoin="round"
            />
            <line x1="149.9" y1="142.0" x2="150.3" y2="147.6" stroke={microStitch} strokeWidth="0.52" />
            <line x1="155.2" y1="141.6" x2="155.6" y2="147.8" stroke={microStitch} strokeWidth="0.52" />
            <line x1="160.5" y1="141.0" x2="161.0" y2="147.2" stroke={microStitch} strokeWidth="0.52" />
          </g>
        ) : (
          /* Plain Clean Tailored Sleeve Hem */
          <g>
            <path
              d="M 34.0 146.5 Q 44.2 148.8 54.4 148.6"
              stroke={softEdge}
              strokeWidth="0.72"
              strokeLinecap="round"
            />
            <path
              d="M 34.7 143.5 Q 44.6 145.6 54.9 145.5"
              stroke={microStitch}
              strokeWidth="0.42"
              strokeDasharray="1.3 1.0"
            />
            <path
              d="M 145.6 148.6 Q 155.8 148.8 166.0 146.5"
              stroke={softEdge}
              strokeWidth="0.72"
              strokeLinecap="round"
            />
            <path
              d="M 145.1 145.5 Q 155.4 145.6 165.3 143.5"
              stroke={microStitch}
              strokeWidth="0.42"
              strokeDasharray="1.3 1.0"
            />
          </g>
        )}
      </g>
    </svg>
  );
};

export const ThobeCompactSvg = React.memo(ThobeCompactSvgInner);
