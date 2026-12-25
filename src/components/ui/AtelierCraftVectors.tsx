import React, { useId } from 'react';

export type GarmentVectorType = 'thobe' | 'abaya' | 'yalak' | 'suit' | 'shirt' | 'pants' | 'necktie' | 'combined';

/**
 * رسوم هندسية عالية الدقة لقطع التفصيل الرجالية (خطوط خياطة، ياقات، جيوب، وطيّات)
 */
export const BespokeGarmentSilhouette: React.FC<{
  type: GarmentVectorType;
  className?: string;
}> = ({ type, className = 'w-9 h-9' }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE1A8" />
          <stop offset="45%" stopColor="#E5944D" />
          <stop offset="100%" stopColor="#9E521C" />
        </linearGradient>
        <radialGradient id={`gold-btn-${uid}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFF6DC" />
          <stop offset="45%" stopColor="#ECC078" />
          <stop offset="100%" stopColor="#965018" />
        </radialGradient>
        <linearGradient id={`cloth-${uid}`} x1="8" y1="8" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="42%" stopColor="currentColor" stopOpacity="0.09" />
          <stop offset="72%" stopColor="currentColor" stopOpacity="0.16" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id={`sheen-${uid}`} x1="18" y1="6" x2="30" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Subtle architectural blueprint crosshair ticks */}
      <path
        d="M5 9V5H9M39 5H43V9M5 39V43H9M39 43H43V39"
        stroke={`url(#gold-${uid})`}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.5"
      />

      {type === 'thobe' && (
        <g>
          {/* Soft floor shadow */}
          <ellipse cx="24" cy="44" rx="10.5" ry="1.4" fill="currentColor" fillOpacity="0.12" />
          {/* Full Saudi/Gulf Thobe silhouette */}
          <path
            d="M19 7.5C20.4 9.1 27.6 9.1 29 7.5L35.5 10.5L40 20.5L35.5 22.8L33 17.5V41.5C33 42.3 32.3 43 31.5 43H16.5C15.7 43 15 42.3 15 41.5V17.5L12.5 22.8L8 20.5L12.5 10.5L19 7.5Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Mandarin collar stand */}
          <path
            d="M18.8 7.5C19.8 5.8 28.2 5.8 29.2 7.5C28 9.7 20 9.7 18.8 7.5Z"
            fill={`url(#gold-${uid})`}
            fillOpacity="0.18"
            stroke={`url(#gold-${uid})`}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Concealed placket + dimensional gold buttons */}
          <path d="M24 9.4V22.2" stroke={`url(#gold-${uid})`} strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M22.2 10.8V21.5"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeDasharray="1.5 1.8"
            opacity="0.65"
          />
          <circle cx="24" cy="11.5" r="1.05" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="15.2" r="0.95" fill={`url(#gold-btn-${uid})`} />
          {/* Left chest welt pocket */}
          <path d="M27.2 15.8H30.8V19.6C30.8 20.3 29.9 20.9 29 20.9C28.1 20.9 27.2 20.3 27.2 19.6V15.8Z" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="1.2" opacity="0.85" />
          <path d="M27 15.8H31" stroke={`url(#gold-${uid})`} strokeWidth="1.45" strokeLinecap="round" />
          {/* Sleeve cuff trim & subtle fold pleats */}
          <path d="M9.1 18.6L13.1 20.6M38.9 18.6L34.9 20.6" stroke={`url(#gold-${uid})`} strokeWidth="1.35" strokeLinecap="round" />
          <path d="M18 26.5V39.5M30 26.5V39.5" stroke="currentColor" strokeWidth="0.8" opacity="0.22" strokeLinecap="round" />
          <path d="M16.2 40.5H31.8" stroke="currentColor" strokeWidth="0.9" strokeDasharray="2 2" opacity="0.5" />
        </g>
      )}

      {type === 'abaya' && (
        <g>
          <ellipse cx="24" cy="43.8" rx="12.5" ry="1.4" fill="currentColor" fillOpacity="0.12" />
          {/* Flowing Cloche / Bisht Abaya Silhouette */}
          <path
            d="M19.5 7.5C21.2 9.4 26.8 9.4 28.5 7.5L35 10.5L41.5 23L36 25.5L33 19.5L37.5 41.2C37.6 42 37 42.8 36.1 42.8H11.9C11 42.8 10.4 42 10.5 41.2L15 19.5L12 25.5L6.5 23L13 10.5L19.5 7.5Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Elegant front opening drape & subtle embroidery trim */}
          <path d="M24 9.5V42.4" stroke={`url(#gold-${uid})`} strokeWidth="1.45" strokeLinecap="round" />
          <path d="M19.5 7.5C21.5 11.2 26.5 11.2 28.5 7.5" stroke={`url(#gold-${uid})`} strokeWidth="1.45" strokeLinecap="round" />
          {/* Sleeve cuff embroidery accents */}
          <path d="M7.6 21.4L12.6 23.6M40.4 21.4L35.4 23.6" stroke={`url(#gold-${uid})`} strokeWidth="1.4" strokeLinecap="round" />
          {/* Draped Sheila scarf ribbon accent */}
          <path
            d="M15.5 11.5C18.5 14 29.5 14 32.5 11.5"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="1.8 1.6"
            opacity="0.6"
          />
          {/* Subtle cloche flare drape lines */}
          <path d="M17.5 27L14.8 40.5M30.5 27L33.2 40.5" stroke="currentColor" strokeWidth="0.9" opacity="0.4" strokeLinecap="round" />
        </g>
      )}

      {type === 'yalak' && (
        <g>
          <ellipse cx="24" cy="43.8" rx="9.5" ry="1.3" fill="currentColor" fillOpacity="0.12" />
          {/* Tailored Sudairi / Waistcoat */}
          <path
            d="M17.5 7.5L21 7.5L24 17.5L27 7.5L30.5 7.5L35 12L33.2 20.5L34.5 39.2L29.5 42.2L24 38.2L18.5 42.2L13.5 39.2L14.8 20.5L13 12L17.5 7.5Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Sculpted V-lapel & neck bevel */}
          <path
            d="M19.8 8L24 18.5L28.2 8"
            stroke={`url(#gold-${uid})`}
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Center button line */}
          <path d="M24 18.5V38.2" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
          <circle cx="24" cy="22" r="1.2" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="26.8" r="1.2" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="31.6" r="1.2" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="36" r="1.2" fill={`url(#gold-btn-${uid})`} />
          {/* Twin angled welt pockets + chest pocket */}
          <path d="M16.3 29.8L20.5 30.8" stroke={`url(#gold-${uid})`} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M31.7 29.8L27.5 30.8" stroke={`url(#gold-${uid})`} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M27.3 21.8L30.6 22.3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
          {/* Tailoring waist darts */}
          <path d="M18.2 19V27M29.8 19V27" stroke="currentColor" strokeWidth="0.9" strokeDasharray="1.6 1.6" opacity="0.5" />
        </g>
      )}

      {type === 'suit' && (
        <g>
          <ellipse cx="24" cy="43.8" rx="10.5" ry="1.3" fill="currentColor" fillOpacity="0.12" />
          {/* Bespoke Peak-Lapel Suit Blazer */}
          <path
            d="M17.5 7.5L24 16L30.5 7.5L37 10.5L40.5 23.5L36.2 25L34.5 18.5V41C34.5 41.8 33.8 42.5 33 42.5H25L24 38.5L23 42.5H15C14.2 42.5 13.5 41.8 13.5 41V18.5L11.8 25L7.5 23.5L11 10.5L17.5 7.5Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Sharp Savile-Row lapels */}
          <path
            d="M17.5 7.5L15.2 13.5L19.5 15.2L24 23.8M30.5 7.5L32.8 13.5L28.5 15.2L24 23.8"
            fill={`url(#gold-${uid})`}
            fillOpacity="0.12"
            stroke={`url(#gold-${uid})`}
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Pocket square + breast welt */}
          <path d="M27.2 17.8L29 15.3L31.4 17.8" fill={`url(#gold-${uid})`} fillOpacity="0.45" stroke={`url(#gold-${uid})`} strokeWidth="1.1" strokeLinejoin="round" />
          <path d="M26.8 18H31.8" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
          {/* Buttons & flap pockets */}
          <circle cx="24" cy="26.8" r="1.25" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="31.8" r="1.25" fill={`url(#gold-btn-${uid})`} />
          <path d="M16 29.8H20.6V31.3H16V29.8ZM27.4 29.8H32V31.3H27.4V29.8Z" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="1.15" opacity="0.85" />
          {/* Subtle pinstripe guide */}
          <path d="M18 19V39M30 20V39" stroke="currentColor" strokeWidth="0.85" strokeDasharray="1.8 2.2" opacity="0.4" />
        </g>
      )}

      {type === 'shirt' && (
        <g>
          <ellipse cx="24" cy="43.8" rx="9.5" ry="1.3" fill="currentColor" fillOpacity="0.12" />
          {/* Tailored Dress Shirt */}
          <path
            d="M18 8L24 11.8L30 8L36.5 11L40.5 22L36 24L33.5 18.2V41C33.5 41.8 32.8 42.5 32 42.5H16C15.2 42.5 14.5 41.8 14.5 41V18.2L12 24L7.5 22L11.5 11L18 8Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Spread Collar */}
          <path
            d="M18 8L20.5 13.5L24 11.8L27.5 13.5L30 8"
            fill={`url(#gold-${uid})`}
            fillOpacity="0.15"
            stroke={`url(#gold-${uid})`}
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* French placket + dimensional buttons */}
          <path d="M23 12V42M25 12V42" stroke="currentColor" strokeWidth="0.9" opacity="0.45" />
          <circle cx="24" cy="15.8" r="1" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="21" r="1" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="26.2" r="1" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="31.4" r="1" fill={`url(#gold-btn-${uid})`} />
          <circle cx="24" cy="36.6" r="1" fill={`url(#gold-btn-${uid})`} />
          {/* Chest pocket + cuffs */}
          <path d="M27.3 17.5H31V21.5L29.15 22.8L27.3 21.5V17.5Z" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="1.15" opacity="0.8" />
          <path d="M8.8 19.6L13 21.6M39.2 19.6L35 21.6" stroke={`url(#gold-${uid})`} strokeWidth="1.3" strokeLinecap="round" />
        </g>
      )}

      {type === 'pants' && (
        <g>
          <ellipse cx="24" cy="43.8" rx="10.5" ry="1.3" fill="currentColor" fillOpacity="0.12" />
          {/* Tailored Pleated Trousers */}
          <path
            d="M15 7.5H33L34.8 41.2C34.8 42 34.1 42.5 33.3 42.5H26.8C26 42.5 25.4 41.9 25.3 41.1L24 20.5L22.7 41.1C22.6 41.9 22 42.5 21.2 42.5H14.7C13.9 42.5 13.2 42 13.2 41.2L15 7.5Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Extended waistband + button tab */}
          <path d="M14.8 11.2H33.2" stroke={`url(#gold-${uid})`} strokeWidth="1.45" />
          <path d="M22.5 7.5V11.2M26.5 7.5V11.2M19 7.5V11.2M29 7.5V11.2" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
          <circle cx="24.2" cy="9.3" r="1.05" fill={`url(#gold-btn-${uid})`} />
          {/* Diagonal side pockets + fly stitch */}
          <path d="M15.2 13L17.4 18.2M32.8 13L30.6 18.2" stroke={`url(#gold-${uid})`} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M24 11.4V18.5" stroke="currentColor" strokeWidth="1.1" opacity="0.7" />
          {/* Crisp pressed center leg creases */}
          <path d="M19.3 13.8L18.2 40.5M28.7 13.8L29.8 40.5" stroke="currentColor" strokeWidth="1" strokeDasharray="2 1.8" opacity="0.6" />
          {/* Cuffed hems */}
          <path d="M13.5 39.2H22.6M25.4 39.2H34.5" stroke={`url(#gold-${uid})`} strokeWidth="1.3" />
        </g>
      )}

      {type === 'combined' && (
        <g>
          <ellipse cx="23.5" cy="43.8" rx="12" ry="1.4" fill="currentColor" fillOpacity="0.12" />
          {/* Layered Dual-Garment Atelier Blueprint */}
          {/* Back Layer: Thobe / Jacket Silhouette */}
          <path
            d="M15 8.5L20 11L25 8.5L31 11.2L33.5 19.5L29.5 21L28 16.5V36.5H12V16.5L10.5 21L6.5 19.5L9 11.2L15 8.5Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinejoin="round"
            opacity="0.78"
          />
          {/* Cast shadow of overlapping waistcoat */}
          <path
            d="M23.5 16.2L29 23.2L34.5 16.2L38.2 20L37.5 41L24 41Z"
            fill="#061015"
            fillOpacity="0.14"
            transform="translate(-1, 1)"
          />
          {/* Front Overlay Layer: Tailored Yalak / Companion Piece */}
          <path
            d="M23.5 15.5L26.5 15.5L29 22.5L31.5 15.5L34.5 15.5L39 19L37.5 26L38.5 40.5L33.8 43L29 39.8L24.2 43L19.5 40.5L20.5 26L19 19L23.5 15.5Z"
            fill="currentColor"
            fillOpacity="0.12"
            stroke={`url(#gold-${uid})`}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <circle cx="29" cy="26.5" r="1.1" fill={`url(#gold-btn-${uid})`} />
          <circle cx="29" cy="30.8" r="1.1" fill={`url(#gold-btn-${uid})`} />
          <circle cx="29" cy="35" r="1.1" fill={`url(#gold-btn-${uid})`} />
          {/* Precision pattern link arc */}
          <path d="M20 13.5C22.2 12 25 12 27 13.5" stroke={`url(#gold-${uid})`} strokeWidth="1.2" strokeDasharray="1.8 1.5" strokeLinecap="round" />
        </g>
      )}

      {type === 'necktie' && (
        <g>
          <ellipse cx="24" cy="43.8" rx="6.5" ry="1.2" fill="currentColor" fillOpacity="0.12" />
          {/* Tailored Necktie Knot & Tapered Blade Blueprint */}
          <path
            d="M19.5 7.5C21 6 27 6 28.5 7.5L27 14.5L31 35L24 42.5L17 35L21 14.5L19.5 7.5Z"
            fill={`url(#cloth-${uid})`}
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          {/* Sculpted Windsor Knot */}
          <path
            d="M19.5 7.5C21.2 9.2 26.8 9.2 28.5 7.5L26.8 14.6C25.2 15.8 22.8 15.8 21.2 14.6L19.5 7.5Z"
            fill={`url(#gold-${uid})`}
            fillOpacity="0.22"
            stroke={`url(#gold-${uid})`}
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
          {/* Regimental Diagonal Stripes */}
          <path
            d="M20.5 20L28.5 23.5M19.5 26L29.5 30.2M18.2 32.5L27.5 36.6"
            stroke={`url(#gold-${uid})`}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          {/* Subtle Center Dimple */}
          <path d="M24 15.5V20" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" opacity="0.7" />
        </g>
      )}
    </svg>
  );
};

/**
 * مقص الخياط العصري ثلاثي الأبعاد (تصميم هندسي متماثل وأنيق بشفرات فضية مصقولة ومقابض ذهبية رومانية)
 */
export const Atelier3DShears: React.FC<{
  className?: string;
  variant?: 'imperial' | 'steel';
}> = ({ className = 'w-5 h-5', variant = 'imperial' }) => {
  const uid = useId().replace(/:/g, '');
  const isSteel = variant === 'steel';

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none shrink-0`}
      aria-hidden="true"
    >
      <defs>
        {/* Foreground Sleek Satin Platinum Blade */}
        <linearGradient id={`sh-fg-blade-${uid}`} x1="11" y1="6" x2="29" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#E9F1F6" />
          <stop offset="100%" stopColor="#B8CAD6" />
        </linearGradient>
        {/* Background Recessed Blade */}
        <linearGradient id={`sh-bg-blade-${uid}`} x1="37" y1="6" x2="19" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isSteel ? '#EEF4F8' : '#DCE7EE'} />
          <stop offset="65%" stopColor={isSteel ? '#C4D3DE' : '#9EB3C2'} />
          <stop offset="100%" stopColor={isSteel ? '#92A8B8' : '#6B8292'} />
        </linearGradient>
        {/* Modern Champagne / Roman Gold Handles */}
        <linearGradient id={`sh-fg-ring-${uid}`} x1="25" y1="26" x2="41" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isSteel ? '#FFFFFF' : '#FFF1C9'} />
          <stop offset="48%" stopColor={isSteel ? '#F6E6CA' : '#F0B866'} />
          <stop offset="100%" stopColor={isSteel ? '#D8BA8E' : '#C9752D'} />
        </linearGradient>
        <linearGradient id={`sh-bg-ring-${uid}`} x1="9" y1="26" x2="23" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isSteel ? '#F5E7D0' : '#EAC07B'} />
          <stop offset="60%" stopColor={isSteel ? '#D8BD96' : '#CC823B'} />
          <stop offset="100%" stopColor={isSteel ? '#B59467' : '#9E581D'} />
        </linearGradient>
        {/* Flush Domed Jewel Pivot */}
        <radialGradient id={`sh-pivot-${uid}`} cx="35%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FFFBEF" />
          <stop offset="55%" stopColor="#F0B173" />
          <stop offset="100%" stopColor="#B86223" />
        </radialGradient>
      </defs>

      {/* Subtle floating shadow beneath shears */}
      <ellipse cx="24" cy="43.5" rx="13" ry="1.8" fill="#07151C" fillOpacity="0.16" />

      {/* ===== BACK ARM (UPPER-RIGHT BLADE + LOWER-LEFT SYMMETRIC RING) ===== */}
      <g>
        {/* Recessed Blade */}
        <path
          d="M22.2 21.8L35.4 6.8C36.3 5.8 37.9 6.6 37.2 8.2L26.2 24.4Z"
          fill={`url(#sh-bg-blade-${uid})`}
          stroke="#0A1F26"
          strokeOpacity="0.2"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        {/* Subtle edge gleam */}
        <path d="M25.6 20L36.1 7.6" stroke="#FFFFFF" strokeWidth="0.75" strokeLinecap="round" opacity="0.7" />
        {/* Recessed Ring Handle */}
        <path
          d="M22.6 23.4L19.6 27.6C17.4 26.2 14.4 26.3 12.2 27.9C9.3 30 8.7 34.2 10.9 37.2C13.1 40.3 17.5 40.9 20.6 38.6C23 36.8 23.8 33.6 22.6 30.8L25.4 26.5ZM18.7 30.8C19.8 32.3 19.5 34.5 18 35.6C16.5 36.7 14.3 36.4 13.2 34.9C12.1 33.4 12.4 31.2 13.9 30.1C15.4 29 17.6 29.3 18.7 30.8Z"
          fill={`url(#sh-bg-ring-${uid})`}
          fillRule="evenodd"
          clipRule="evenodd"
          stroke="#0A1F26"
          strokeOpacity="0.18"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
      </g>

      {/* ===== SOFT CROSSING SHADOW (GENTLE 2.5D DEPTH) ===== */}
      <path
        d="M20.5 19.2L27.5 26.8L25.4 28.4L18.4 21Z"
        fill="#07161D"
        fillOpacity="0.22"
      />

      {/* ===== FRONT ARM (UPPER-LEFT BLADE + LOWER-RIGHT SYMMETRIC RING) ===== */}
      <g>
        {/* Foreground Satin-Gold Ring Handle */}
        <path
          d="M25.4 23.4L28.4 27.6C30.6 26.2 33.6 26.3 35.8 27.9C38.7 30 39.3 34.2 37.1 37.2C34.9 40.3 30.5 40.9 27.4 38.6C25 36.8 24.2 33.6 25.4 30.8L22.6 26.5ZM29.3 30.8C28.2 32.3 28.5 34.5 30 35.6C31.5 36.7 33.7 36.4 34.8 34.9C35.9 33.4 35.6 31.2 34.1 30.1C32.6 29 30.4 29.3 29.3 30.8Z"
          fill={`url(#sh-fg-ring-${uid})`}
          fillRule="evenodd"
          clipRule="evenodd"
          stroke="#0A1F26"
          strokeOpacity="0.2"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        {/* Clean specular top highlight arc on foreground ring */}
        <path
          d="M29.4 28.1C31.6 27.2 34.3 27.6 36.1 29.3"
          stroke="#FFFFFF"
          strokeWidth="0.9"
          strokeLinecap="round"
          opacity="0.78"
        />
        <path
          d="M12.6 28.6C14.3 27.5 16.4 27.4 18.2 28.1"
          stroke="#FFFFFF"
          strokeWidth="0.75"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Foreground Sleek Platinum Blade */}
        <path
          d="M25.8 21.8L12.6 6.8C11.7 5.8 10.1 6.6 10.8 8.2L21.8 24.4Z"
          fill={`url(#sh-fg-blade-${uid})`}
          stroke="#0A1F26"
          strokeOpacity="0.22"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        {/* Precision specular blade bevel line */}
        <path d="M11.9 7.6L23.2 20.5" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" opacity="0.95" />
      </g>

      {/* ===== CLEAN FLUSH GOLD JEWEL PIVOT ===== */}
      <circle cx="24" cy="22.8" r="2.6" fill="#07161D" fillOpacity="0.22" />
      <circle
        cx="24"
        cy="22.4"
        r="2.25"
        fill={`url(#sh-pivot-${uid})`}
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="0.55"
      />
    </svg>
  );
};

/**
 * أيقونات المراحل الإنتاجية الأربع بأسلوب عصري ثلاثي الأبعاد متناسق
 */
export const AtelierStageCrest: React.FC<{
  stage: 1 | 2 | 3 | 4;
  className?: string;
}> = ({ stage, className = 'w-5 h-5' }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none shrink-0`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`st-gold-${uid}`} x1="3" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C4" />
          <stop offset="48%" stopColor="#EDAF5E" />
          <stop offset="100%" stopColor="#BD6824" />
        </linearGradient>
        <linearGradient id={`st-steel-${uid}`} x1="4" y1="4" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#DCE7EE" />
          <stop offset="100%" stopColor="#8DA3B2" />
        </linearGradient>
        <radialGradient id={`st-dome-${uid}`} cx="35%" cy="32%" r="70%">
          <stop offset="0%" stopColor="#FFF9E6" />
          <stop offset="55%" stopColor="#F0B173" />
          <stop offset="100%" stopColor="#B86223" />
        </radialGradient>
        <linearGradient id={`st-teal-${uid}`} x1="6" y1="6" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E626D" />
          <stop offset="100%" stopColor="#0E3239" />
        </linearGradient>
      </defs>

      {stage === 1 && (
        /* Stage 1: Modern 2.5D Coiled Tailor Measuring Tape */
        <g>
          <ellipse cx="14.5" cy="22.8" rx="9" ry="1.6" fill="#07151C" fillOpacity="0.16" />
          <ellipse cx="11.5" cy="12.8" rx="7.2" ry="7.2" fill={`url(#st-gold-${uid})`} stroke="#0A1F26" strokeOpacity="0.2" strokeWidth="0.7" />
          <ellipse cx="11.5" cy="12.8" rx="4.1" ry="4.1" fill={`url(#st-teal-${uid})`} />
          <path
            d="M11.5 16.8H22.8C23.7 16.8 24.4 17.5 24.4 18.4V20.6C24.4 21.5 23.7 22.2 22.8 22.2H11.5C7.6 22.2 4.3 18.8 4.3 14.2"
            fill={`url(#st-gold-${uid})`}
            stroke="#0A1F26"
            strokeOpacity="0.2"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <rect x="21.4" y="16.8" width="3" height="5.4" rx="0.8" fill={`url(#st-steel-${uid})`} />
          <path d="M13 17V19M15.8 17V19.6M18.6 17V19M8.5 7.5L9.5 9.3M14.5 7.5L13.5 9.3" stroke="#7A3E11" strokeWidth="0.95" strokeLinecap="round" opacity="0.85" />
          <path d="M7.5 8.5C9.5 6.8 12.8 6.5 15.2 7.8" stroke="#FFFFFF" strokeWidth="0.85" strokeLinecap="round" opacity="0.7" />
        </g>
      )}

      {stage === 2 && (
        /* Stage 2: Sleek Symmetrical 2.5D Tailor Shears */
        <g>
          <ellipse cx="14" cy="24.4" rx="7.5" ry="1.2" fill="#07151C" fillOpacity="0.16" />
          {/* Back Blade + Handle */}
          <path d="M12.9 13.1L20.8 4.6C21.3 4 22.3 4.5 21.8 5.5L15.3 14.7Z" fill="#B5C7D4" stroke="#0A1F26" strokeOpacity="0.2" strokeWidth="0.55" strokeLinejoin="round" />
          <path
            d="M13.2 14L11.4 16.5C10.1 15.7 8.4 15.7 7.1 16.7C5.4 17.9 5.1 20.3 6.3 22C7.6 23.8 10.1 24.1 11.9 22.8C13.3 21.8 13.7 19.9 13.1 18.3L14.8 15.8ZM10.9 18.3C11.5 19.2 11.4 20.4 10.5 21.1C9.6 21.7 8.4 21.5 7.7 20.7C7.1 19.8 7.3 18.6 8.2 17.9C9.1 17.3 10.3 17.5 10.9 18.3Z"
            fill="#DFAA5B"
            fillRule="evenodd"
            stroke="#0A1F26"
            strokeOpacity="0.18"
            strokeWidth="0.55"
          />
          {/* Subtle crossing tint */}
          <path d="M11.9 11.6L16 16L14.8 17L10.7 12.7Z" fill="#07151C" fillOpacity="0.22" />
          {/* Front Handle + Platinum Blade */}
          <path
            d="M14.8 14L16.6 16.5C17.9 15.7 19.6 15.7 20.9 16.7C22.6 17.9 22.9 20.3 21.7 22C20.4 23.8 17.9 24.1 16.1 22.8C14.7 21.8 14.3 19.9 14.9 18.3L13.2 15.8ZM17.1 18.3C16.5 19.2 16.6 20.4 17.5 21.1C18.4 21.7 19.6 21.5 20.3 20.7C20.9 19.8 20.7 18.6 19.8 17.9C18.9 17.3 17.7 17.5 17.1 18.3Z"
            fill={`url(#st-gold-${uid})`}
            fillRule="evenodd"
            stroke="#0A1F26"
            strokeOpacity="0.2"
            strokeWidth="0.55"
          />
          <path d="M15.1 13.1L7.2 4.6C6.7 4 5.7 4.5 6.2 5.5L12.7 14.7Z" fill={`url(#st-steel-${uid})`} stroke="#0A1F26" strokeOpacity="0.22" strokeWidth="0.55" strokeLinejoin="round" />
          <path d="M6.9 5.1L13.5 12.5" stroke="#FFFFFF" strokeWidth="0.7" strokeLinecap="round" />
          {/* Flush Jewel Pivot */}
          <circle cx="14" cy="13.5" r="1.45" fill={`url(#st-dome-${uid})`} stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="0.45" />
        </g>
      )}

      {stage === 3 && (
        /* Stage 3: Modern 2.5D Polished Steel Needle + Silk Thread */
        <g>
          <ellipse cx="13.5" cy="24" rx="8.5" ry="1.3" fill="#07151C" fillOpacity="0.16" />
          <path
            d="M19.8 7.5C15.8 4.2 9.2 5.5 8.5 10.2C7.8 14 13.8 15 15 18.5C16 21.3 13.1 23.6 9.8 23.2"
            stroke="#07151C"
            strokeWidth="2.1"
            strokeLinecap="round"
            opacity="0.2"
            transform="translate(0.4, 0.7)"
          />
          <path
            d="M19.8 7.5C15.8 4.2 9.2 5.5 8.5 10.2C7.8 14 13.8 15 15 18.5C16 21.3 13.1 23.6 9.8 23.2"
            stroke={`url(#st-gold-${uid})`}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M21 4.2C22.4 5.6 22.1 7.6 20.5 9.2L8.6 21.1L5.2 22.9L7 19.5L18.9 7.6C20 6.5 20.2 5.4 19.6 4.8Z"
            fill={`url(#st-steel-${uid})`}
            stroke="#0A1F26"
            strokeOpacity="0.24"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
          <path d="M19.4 7.7L8.4 18.7" stroke="#FFFFFF" strokeWidth="0.8" strokeLinecap="round" opacity="0.9" />
          <ellipse cx="20" cy="6.8" rx="1.15" ry="0.6" transform="rotate(-45 20 6.8)" fill="#183842" />
        </g>
      )}

      {stage === 4 && (
        /* Stage 4: Embossed Roman Octagonal Medallion Seal */
        <g>
          <ellipse cx="14" cy="24.6" rx="8.5" ry="1.3" fill="#07151C" fillOpacity="0.18" />
          <path
            d="M14 2.8L18.2 4.5L22.2 6.2L23.9 10.2L25.6 14L23.9 17.8L22.2 21.8L18.2 23.5L14 25.2L9.8 23.5L5.8 21.8L4.1 17.8L2.4 14L4.1 10.2L5.8 6.2L9.8 4.5Z"
            fill={`url(#st-gold-${uid})`}
            stroke="#0A1F26"
            strokeOpacity="0.2"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="14" r="7.8" fill={`url(#st-teal-${uid})`} stroke="#A85D20" strokeWidth="0.85" />
          <circle cx="14" cy="14" r="6.4" stroke="#F6D08A" strokeWidth="0.6" strokeDasharray="1.5 1.5" opacity="0.7" />
          <path d="M10.4 14.5L12.9 17L18 11.4" stroke="#061016" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" opacity="0.3" transform="translate(0.3, 0.6)" />
          <path d="M10.4 14.5L12.9 17L18 11.4" stroke="#FFF4CE" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  );
};

/**
 * عدّاد فخامة الكرونوغراف الدقيق لنسبة التحصيل المالي وجاهزية المشغل
 */
export const AtelierPrecisionDial: React.FC<{
  percentage: number;
  secondaryPercentage?: number;
  label?: string;
  tooltip?: string;
  sizeClass?: string;
}> = ({
  percentage,
  secondaryPercentage,
  label = 'التحصيل',
  tooltip,
  sizeClass = 'w-16 h-16 sm:w-[74px] sm:h-[74px]',
}) => {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.min(100, Math.max(0, Math.round(percentage)));
  const rOuter = 29;
  const cOuter = 2 * Math.PI * rOuter;
  const offsetOuter = cOuter * (1 - clamped / 100);

  const clampedSec =
    secondaryPercentage !== undefined
      ? Math.min(100, Math.max(0, Math.round(secondaryPercentage)))
      : undefined;
  const rInner = 22.5;
  const cInner = 2 * Math.PI * rInner;
  const offsetInner = clampedSec !== undefined ? cInner * (1 - clampedSec / 100) : cInner;

  // Compute luminous arc tip angle in radians (starting from top = -90deg)
  const tipAngle = ((clamped / 100) * 360 - 90) * (Math.PI / 180);
  const tipX = 36 + rOuter * Math.cos(tipAngle);
  const tipY = 36 + rOuter * Math.sin(tipAngle);
  const resolvedTooltip = tooltip || `${label}: ${clamped}%`;

  return (
    <div
      className={`relative ${sizeClass} shrink-0 flex items-center justify-center select-none`}
      title={resolvedTooltip}
      aria-label={resolvedTooltip}
    >
      <svg className="w-full h-full" viewBox="0 0 72 72" aria-hidden="true">
        <defs>
          <linearGradient id={`dial-gold-${uid}`} x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5C794" />
            <stop offset="50%" stopColor="#E5944D" />
            <stop offset="100%" stopColor="#CC7233" />
          </linearGradient>
          <radialGradient id={`dial-bg-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1B4F58" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#091820" stopOpacity="0.82" />
          </radialGradient>
        </defs>

        {/* Deep obsidian face */}
        <circle cx="36" cy="36" r="33.5" fill={`url(#dial-bg-${uid})`} stroke="rgba(229,148,77,0.32)" strokeWidth="1" />
        <circle cx="36" cy="36" r="18" fill="none" stroke="rgba(240,177,115,0.14)" strokeWidth="0.7" strokeDasharray="1.8 2.2" />
        <path
          d="M36 20V23.5M36 48.5V52M20 36H23.5M48.5 36H52"
          stroke="rgba(240,177,115,0.22)"
          strokeWidth="0.8"
          strokeLinecap="round"
        />

        {/* 24 perimeter chronometer ruler ticks */}
        {Array.from({ length: 24 }).map((_, idx) => {
          const angle = (idx * 15 * Math.PI) / 180;
          const isMajor = idx % 6 === 0;
          const r1 = isMajor ? 31.4 : 32.1;
          const r2 = 33.1;
          return (
            <line
              key={idx}
              x1={36 + r1 * Math.cos(angle)}
              y1={36 + r1 * Math.sin(angle)}
              x2={36 + r2 * Math.cos(angle)}
              y2={36 + r2 * Math.sin(angle)}
              stroke={isMajor ? '#F0B173' : 'rgba(255,255,255,0.28)'}
              strokeWidth={isMajor ? '1.1' : '0.7'}
              strokeLinecap="round"
            />
          );
        })}

        {/* Outer metallic track */}
        <circle
          cx="36"
          cy="36"
          r={rOuter}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="3.6"
        />

        {/* Outer brushed copper/gold collection arc */}
        <circle
          cx="36"
          cy="36"
          r={rOuter}
          fill="none"
          stroke={`url(#dial-gold-${uid})`}
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeDasharray={cOuter}
          strokeDashoffset={offsetOuter}
          transform="rotate(-90 36 36)"
          style={{ transition: 'stroke-dashoffset 520ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />

        {/* Tip highlight jewel */}
        {clamped > 2 && (
          <circle
            cx={tipX}
            cy={tipY}
            r="2.2"
            fill="#FFF2E0"
            stroke="#CC7233"
            strokeWidth="0.9"
          />
        )}

        {/* Optional Inner Emerald Readiness Ring */}
        {clampedSec !== undefined && (
          <>
            <circle
              cx="36"
              cy="36"
              r={rInner}
              fill="none"
              stroke="rgba(76, 212, 147, 0.14)"
              strokeWidth="2"
            />
            <circle
              cx="36"
              cy="36"
              r={rInner}
              fill="none"
              stroke="#4CD493"
              strokeWidth="2"
              strokeLinecap="round"
              strokeDasharray={cInner}
              strokeDashoffset={offsetInner}
              transform="rotate(-90 36 36)"
              style={{ transition: 'stroke-dashoffset 560ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </>
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="text-xs sm:text-[13px] font-black text-[#F0B173] tabular-nums" dir="ltr">
          {clamped}%
        </span>
        <span className="text-[8.5px] font-bold text-[#DCE5EC]/80 mt-0.5">{label}</span>
      </div>
    </div>
  );
};

/**
 * زوايا مطرزة انسيابية بطابع دار غُرزة الفاخر (تطريز خيط ذهبي متناسق مع تطريز الأزرار)
 */
const PanelCornerFiligree: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={`w-[18px] h-[18px] sm:w-[21px] sm:h-[21px] pointer-events-none ${className}`}
  >
    {/* Outer sculpted couture bracket arc */}
    <path
      d="M 1.4 22 V 11.5 C 1.4 5.9 5.9 1.4 11.5 1.4 H 22"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeOpacity="0.92"
      strokeLinecap="round"
    />
    {/* Fine parallel inner satin-thread arc */}
    <path
      d="M 4.4 18.4 V 11.8 C 4.4 7.7 7.7 4.4 11.8 4.4 H 18.4"
      stroke="currentColor"
      strokeWidth="0.72"
      strokeOpacity="0.54"
      strokeLinecap="round"
    />
    {/* Delicate diagonal embroidery scroll */}
    <path
      d="M 6.8 13.4 C 8 10.2 10.2 8 13.4 6.8"
      stroke="currentColor"
      strokeWidth="0.82"
      strokeOpacity="0.74"
      strokeLinecap="round"
    />
    {/* Faceted couture corner diamond */}
    <path
      d="M 7.3 5.5 L 9.1 7.3 L 7.3 9.1 L 5.5 7.3 Z"
      fill="currentColor"
      fillOpacity="0.88"
    />
    {/* Fine Zari seed beads */}
    <circle cx="15.2" cy="3" r="0.72" fill="currentColor" fillOpacity="0.72" />
    <circle cx="3" cy="15.2" r="0.72" fill="currentColor" fillOpacity="0.72" />
  </svg>
);

export const AtelierCornerCrests: React.FC<{ className?: string; tone?: 'gold' | 'subtle' }> = ({
  className = '',
  tone = 'gold',
}) => {
  const colorCls =
    tone === 'subtle'
      ? 'text-[#B57B3A]/48 dark:text-[#F0CF89]/42'
      : 'text-[#F6D692]/72';

  return (
    <div className={`pointer-events-none absolute inset-2.5 z-[1] ${colorCls} ${className}`} aria-hidden="true">
      <PanelCornerFiligree className="absolute top-0 left-0" />
      <PanelCornerFiligree className="absolute top-0 right-0 scale-x-[-1]" />
      <PanelCornerFiligree className="absolute bottom-0 left-0 scale-y-[-1]" />
      <PanelCornerFiligree className="absolute bottom-0 right-0 scale-x-[-1] scale-y-[-1]" />
    </div>
  );
};

/**
 * فاصل زخرفي مطرز بخطوط زري ونجمة ماسية مركزية (مع إمكانية إضافة عنوان تحريري اختياري)
 */
const DividerClaspMotif: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 42 12"
    fill="none"
    className={`shrink-0 text-[#C4823A] dark:text-[#F2CE88] ${className}`}
    aria-hidden="true"
  >
    <path
      d="M 1 6 H 10.5 M 31.5 6 H 41"
      stroke="currentColor"
      strokeOpacity="0.52"
      strokeWidth="0.9"
      strokeLinecap="round"
      strokeDasharray="2.2 2"
    />
    <circle cx="13.2" cy="6" r="0.85" fill="currentColor" fillOpacity="0.78" />
    <circle cx="28.8" cy="6" r="0.85" fill="currentColor" fillOpacity="0.78" />
    <path
      d="M 21 1.2 L 26.2 6 L 21 10.8 L 15.8 6 Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeOpacity="0.88"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    <path
      d="M 21 2.7 Q 21.7 5.2 24 6 Q 21.7 6.8 21 9.3 Q 20.3 6.8 18 6 Q 20.3 5.2 21 2.7 Z"
      fill="currentColor"
      fillOpacity="0.95"
    />
  </svg>
);

export const AtelierOrnamentalDivider: React.FC<{ className?: string; label?: string }> = ({
  className = '',
  label,
}) => (
  <div className={`flex items-center justify-center gap-2.5 w-full ${className}`} aria-hidden={!label}>
    <span className="h-[1px] flex-1 bg-gradient-to-l from-[#C4823A]/52 via-[#C4823A]/18 to-transparent dark:from-[#F2CE88]/48 dark:via-[#F2CE88]/16" />
    {label ? (
      <span className="inline-flex items-center gap-2 px-2 text-[11px] font-black tracking-wide text-[#9E4F1B] dark:text-[#F0B173] shrink-0">
        <DividerClaspMotif className="w-7 h-3" />
        <span>{label}</span>
        <DividerClaspMotif className="w-7 h-3" />
      </span>
    ) : (
      <DividerClaspMotif className="w-10 h-3" />
    )}
    <span className="h-[1px] flex-1 bg-gradient-to-r from-[#C4823A]/52 via-[#C4823A]/18 to-transparent dark:from-[#F2CE88]/48 dark:via-[#F2CE88]/16" />
  </div>
);

/**
 * ختم الجودة الملكي ثلاثي الأبعاد (ميدالية مثمّنة نحاسية محفورة بإبرة فولاذية وخيط حريري)
 */
export const AtelierQualitySeal: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none shrink-0`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`seal-gold-${uid}`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0C2" />
          <stop offset="40%" stopColor="#E9A252" />
          <stop offset="100%" stopColor="#7C3C0E" />
        </linearGradient>
        <radialGradient id={`seal-core-${uid}`} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor="#1D5A64" />
          <stop offset="65%" stopColor="#10363D" />
          <stop offset="100%" stopColor="#081C20" />
        </radialGradient>
        <linearGradient id={`seal-steel-${uid}`} x1="16" y1="14" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#C3D2DC" />
          <stop offset="100%" stopColor="#5D6E7B" />
        </linearGradient>
      </defs>
      <ellipse cx="24" cy="43.8" rx="14" ry="2" fill="#061015" fillOpacity="0.24" />
      {/* Sculpted Beveled Gold Octagon */}
      <path
        d="M24 3.6L31 6.5L38 9.4L40.9 16.4L43.8 23.4L40.9 30.4L38 37.4L31 40.3L24 43.2L17 40.3L10 37.4L7.1 30.4L4.2 23.4L7.1 16.4L10 9.4L17 6.5Z"
        fill={`url(#seal-gold-${uid})`}
        stroke="#572B08"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      {/* Inner recessed teal/obsidian enamel medallion */}
      <circle cx="24" cy="23.4" r="14.2" fill={`url(#seal-core-${uid})`} stroke="#7D4111" strokeWidth="1.2" />
      <circle
        cx="24"
        cy="23.4"
        r="12"
        stroke="#F6D08A"
        strokeWidth="0.85"
        strokeDasharray="2 1.8"
        opacity="0.7"
      />
      {/* Cast shadow of thread & needle */}
      <path
        d="M30.4 17.5C26.5 14 19.5 15.5 18.8 20.2C18.3 23.7 23.7 24.4 24.7 27.6C25.6 30.2 23.3 32.3 20.4 31.8"
        stroke="#040C0F"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.45"
        transform="translate(0.5, 0.9)"
      />
      {/* Flowing 3D silk thread */}
      <path
        d="M30.4 17.5C26.5 14 19.5 15.5 18.8 20.2C18.3 23.7 23.7 24.4 24.7 27.6C25.6 30.2 23.3 32.3 20.4 31.8"
        stroke={`url(#seal-gold-${uid})`}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Beveled steel tailor needle */}
      <path
        d="M31.4 14.6C32.7 15.9 32.3 17.9 30.8 19.4L19 31.2L15.7 32.7L17.2 29.4L29 17.6C29.9 16.7 30.2 15.6 29.5 14.9Z"
        fill={`url(#seal-steel-${uid})`}
        stroke="#222F38"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <path d="M29.4 17.4L18.4 28.4" stroke="#FFFFFF" strokeWidth="0.85" strokeLinecap="round" opacity="0.9" />
      <ellipse cx="30.2" cy="16.8" rx="1.2" ry="0.65" transform="rotate(-45 30.2 16.8)" fill="#162128" />
    </svg>
  );
};

/**
 * مجسم بكرة الخيط الحريري ثلاثية الأبعاد (خشب مصقول وخيوط ذهبية لامعة)
 */
export const AtelierSpoolMotif: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none shrink-0`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sp-thread-${uid}`} x1="7" y1="14" x2="20" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8E4815" />
          <stop offset="32%" stopColor="#F5C77E" />
          <stop offset="52%" stopColor="#FFF5D4" />
          <stop offset="78%" stopColor="#D78436" />
          <stop offset="100%" stopColor="#6D340B" />
        </linearGradient>
        <linearGradient id={`sp-wood-${uid}`} x1="5" y1="5" x2="22" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E4B578" />
          <stop offset="50%" stopColor="#9E622B" />
          <stop offset="100%" stopColor="#572F10" />
        </linearGradient>
      </defs>
      <ellipse cx="14" cy="24.6" rx="8.5" ry="1.5" fill="#061015" fillOpacity="0.22" />
      {/* Bottom Wooden Flange */}
      <ellipse cx="13.5" cy="21.5" rx="8" ry="2.6" fill="#4E2A0D" stroke="#311805" strokeWidth="0.7" />
      <ellipse cx="13.5" cy="20.4" rx="8" ry="2.4" fill={`url(#sp-wood-${uid})`} stroke="#45230A" strokeWidth="0.7" />
      {/* Cylindrical Gold Silk Thread Core */}
      <path d="M8.1 7.8H18.9V20.2C18.9 21.1 16.5 21.8 13.5 21.8C10.5 21.8 8.1 21.1 8.1 20.2Z" fill={`url(#sp-thread-${uid})`} stroke="#5E2D0A" strokeWidth="0.7" />
      {/* Wound silk rib contours */}
      <path d="M8.2 10.6C11.4 11.4 15.6 11.4 18.8 10.6M8.2 13.8C11.4 14.6 15.6 14.6 18.8 13.8M8.2 17C11.4 17.8 15.6 17.8 18.8 17" stroke="#7A3C10" strokeWidth="0.65" opacity="0.65" />
      {/* Top Wooden Flange + Bore Hole */}
      <ellipse cx="13.5" cy="7.4" rx="8" ry="2.5" fill="#4F290C" stroke="#321805" strokeWidth="0.7" />
      <ellipse cx="13.5" cy="6.2" rx="8" ry="2.3" fill={`url(#sp-wood-${uid})`} stroke="#4A250A" strokeWidth="0.7" />
      <ellipse cx="13.5" cy="6.1" rx="2.6" ry="0.9" fill="#2A1405" />
      {/* Loose trailing silk thread */}
      <path d="M18.9 15.5C22.4 15.8 24.4 18.2 23.6 21.2C23.1 23 24.6 24.2 26.2 23.9" stroke="#D98A3C" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  );
};

/**
 * شريط حافة شريط القياس الدقيق لبطاقات المقاسات ورؤوس الصفحات
 */
export const AtelierTapeRulerTrim: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none h-1.5 atelier-ruler-ticks opacity-75 ${className}`}
  />
);

export type TextileWeaveType = 'twill' | 'wool' | 'linen' | 'silk';

export function inferTextileWeave(
  category?: string,
  composition?: string,
  season?: string
): TextileWeaveType {
  const hay = `${category || ''} ${composition || ''} ${season || ''}`.toLowerCase();
  if (/(صوف|كشمير|جوخ|wool|cashmere|winter|شتو)/.test(hay)) return 'wool';
  if (/(حرير|سلك|ساتان|silk|blend|مخلوط)/.test(hay)) return 'silk';
  if (/(كتان|قطن|linen|cotton|طبيعي)/.test(hay)) return 'linen';
  return 'twill';
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '').trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b };
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b };
  }
  return { r: 226, g: 232, b: 240 };
}

function getColorLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function buildEllipticalSpiralPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  turns = 3.15,
  startScale = 0.9,
  endScale = 0.35,
  steps = 46
): string {
  const startAngle = -Math.PI * 0.42;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const scale = startScale - t * (startScale - endScale);
    const angle = startAngle + t * Math.PI * 2 * turns;
    const x = cx + rx * scale * Math.cos(angle);
    const y = cy + ry * scale * Math.sin(angle);
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return pts.join(' ');
}

const BOLT_SPIRAL_SHADOW_PATH = buildEllipticalSpiralPath(22.2, 27.8, 9.7, 15.7, 3.25, 0.91, 0.39, 54);
const BOLT_SPIRAL_HIGHLIGHT_PATH = buildEllipticalSpiralPath(21.7, 27.2, 9.7, 15.7, 3.25, 0.91, 0.39, 54);

/**
 * مجسم طاقة قماش فاخرة ثلاثية الأبعاد بطبقات لف حلزونية عميقة، لبّ مجوّف، وامتداد قماش منسدل بموجات ناعمة
 */
export const AtelierFabricBolt: React.FC<{
  primaryColor?: string;
  colors?: string[];
  weave?: TextileWeaveType;
  className?: string;
  showCore?: boolean;
}> = ({
  primaryColor = '#E2E8F0',
  colors,
  weave = 'twill',
  className = 'w-16 h-12',
  showCore = true,
}) => {
  const uid = useId().replace(/:/g, '');
  const palette = useMemoColors(primaryColor, colors);
  const baseColor = palette[0] || '#E2E8F0';
  const companionColors = palette.slice(1, 4);
  const lum = getColorLuminance(baseColor);
  const isVeryLight = lum > 0.72;
  const isVeryDark = lum < 0.16;

  const outlineStroke = isVeryLight
    ? 'rgba(92, 74, 52, 0.36)'
    : isVeryDark
    ? 'rgba(255, 255, 255, 0.25)'
    : 'rgba(15, 27, 35, 0.3)';

  const spiralGrooveStroke = isVeryLight
    ? 'rgba(84, 66, 44, 0.36)'
    : isVeryDark
    ? 'rgba(0, 0, 0, 0.78)'
    : 'rgba(15, 27, 35, 0.42)';

  const spiralEdgeHighlight = isVeryLight
    ? 'rgba(255, 255, 255, 0.95)'
    : isVeryDark
    ? 'rgba(255, 255, 255, 0.34)'
    : 'rgba(255, 255, 255, 0.5)';

  const weaveDarkOpacity = isVeryLight ? 0.08 : isVeryDark ? 0.24 : 0.11;
  const weaveLightOpacity = isVeryLight ? 0.38 : isVeryDark ? 0.2 : 0.18;

  return (
    <svg
      viewBox="0 0 96 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none shrink-0 atelier-swatch-hover`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`bolt-cyl-${uid}`}>
          <path d="M22 11H73.5C79.5 11 83.5 18.4 83.5 27.5C83.5 36.6 79.5 44 73.5 44H22C16 44 11.8 36.6 11.8 27.5C11.8 18.4 16 11 22 11Z" />
        </clipPath>

        <clipPath id={`bolt-wave-${uid}`}>
          <path d="M25.5 40.5C40 42 62 40.5 76.5 38.5C80.5 43.5 85 49.2 85.8 53.6C86.4 56.8 82.4 59.2 75.8 60C63.5 61.5 52.5 56.8 39.8 59.8C32.8 61.4 27 59.2 25.8 54.6C24.8 50.6 25.2 44.8 25.5 40.5Z" />
        </clipPath>

        <pattern id={`bolt-weave-${uid}`} width="7" height="7" patternUnits="userSpaceOnUse">
          {weave === 'wool' && (
            <>
              <path d="M0 3.5L3.5 0L7 3.5M0 7L3.5 3.5L7 7" stroke="#0F1B23" strokeOpacity={weaveDarkOpacity} strokeWidth="0.7" />
              <path d="M0 3.5L3.5 0L7 3.5" stroke="#FFFFFF" strokeOpacity={weaveLightOpacity} strokeWidth="0.45" />
            </>
          )}
          {weave === 'linen' && (
            <>
              <path d="M0 3.5H7M3.5 0V7" stroke="#0F1B23" strokeOpacity={weaveDarkOpacity} strokeWidth="0.6" />
              <path d="M0 1.5H7M1.5 0V7" stroke="#FFFFFF" strokeOpacity={weaveLightOpacity} strokeWidth="0.42" />
            </>
          )}
          {weave === 'silk' && (
            <>
              <path d="M0 7L7 0" stroke="#FFFFFF" strokeOpacity={weaveLightOpacity + 0.08} strokeWidth="0.7" />
              <path d="M0 3.5L3.5 0M3.5 7L7 3.5" stroke="#0F1B23" strokeOpacity={weaveDarkOpacity * 0.7} strokeWidth="0.45" />
            </>
          )}
          {weave === 'twill' && (
            <>
              <path d="M0 7L7 0M-1.5 1.5L1.5 -1.5M5.5 8.5L8.5 5.5" stroke="#0F1B23" strokeOpacity={weaveDarkOpacity} strokeWidth="0.62" />
              <path d="M1.5 7L7 1.5" stroke="#FFFFFF" strokeOpacity={weaveLightOpacity} strokeWidth="0.45" />
            </>
          )}
        </pattern>

        {/* Rich 3D cylindrical studio lighting */}
        <linearGradient id={`bolt-cyl-light-${uid}`} x1="48" y1="11" x2="48" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity={isVeryLight ? 0.62 : isVeryDark ? 0.34 : 0.42} />
          <stop offset="22%" stopColor="#FFFFFF" stopOpacity={isVeryLight ? 0.36 : isVeryDark ? 0.24 : 0.26} />
          <stop offset="46%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="76%" stopColor={isVeryLight ? '#5C4A34' : '#060D12'} stopOpacity={isVeryLight ? 0.15 : 0.24} />
          <stop offset="94%" stopColor={isVeryLight ? '#4A3A28' : '#04090D'} stopOpacity={isVeryLight ? 0.24 : 0.38} />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity={isVeryLight ? 0.16 : 0.12} />
        </linearGradient>

        {/* Silky specular sheen sweeping diagonally along cylinder */}
        <linearGradient id={`bolt-silk-sweep-${uid}`} x1="28" y1="11" x2="64" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity={isVeryLight ? 0.28 : 0.14} />
          <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>

        {/* Undulating foreground drape fold gradient */}
        <linearGradient id={`bolt-wave-light-${uid}`} x1="26" y1="42" x2="84" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isVeryLight ? '#5C4A34' : '#060D12'} stopOpacity={isVeryLight ? 0.14 : 0.24} />
          <stop offset="26%" stopColor="#FFFFFF" stopOpacity={isVeryLight ? 0.45 : 0.26} />
          <stop offset="52%" stopColor={isVeryLight ? '#64513B' : '#081218'} stopOpacity={isVeryLight ? 0.12 : 0.18} />
          <stop offset="78%" stopColor="#FFFFFF" stopOpacity={isVeryLight ? 0.4 : 0.24} />
          <stop offset="100%" stopColor={isVeryLight ? '#5C4A34' : '#060D12'} stopOpacity={isVeryLight ? 0.14 : 0.2} />
        </linearGradient>

        <linearGradient id={`bolt-gold-${uid}`} x1="16" y1="12" x2="84" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F9DAB3" />
          <stop offset="50%" stopColor="#E5944D" />
          <stop offset="100%" stopColor="#A5501B" />
        </linearGradient>

        <linearGradient id={`bolt-kraft-${uid}`} x1="17" y1="21" x2="27" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DCBA8B" />
          <stop offset="55%" stopColor="#A57B4C" />
          <stop offset="100%" stopColor="#694926" />
        </linearGradient>

        <radialGradient id={`bolt-bore-${uid}`} cx="42%" cy="44%" r="60%">
          <stop offset="0%" stopColor="#040B0F" />
          <stop offset="72%" stopColor="#122129" />
          <stop offset="100%" stopColor="#263B45" />
        </radialGradient>

        <radialGradient id={`bolt-shadow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#08141A" stopOpacity="0.28" />
          <stop offset="68%" stopColor="#08141A" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#08141A" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft grounded studio floor shadow */}
      <ellipse cx="51" cy="60.5" rx="37" ry="6.4" fill={`url(#bolt-shadow-${uid})`} />

      {/* Companion multi-color stacked layers peeking gracefully behind upper-right */}
      {companionColors.length > 0 && (
        <g>
          {companionColors.slice().reverse().map((hex, revIdx) => {
            const idx = companionColors.length - 1 - revIdx;
            const shiftX = (idx + 1) * 3.1;
            const shiftY = (idx + 1) * -2.2;
            const cLum = getColorLuminance(hex);
            const cBorder = cLum > 0.72 ? 'rgba(92,74,52,0.34)' : 'rgba(15,27,35,0.28)';
            return (
              <g key={`back-${hex}-${idx}`} transform={`translate(${shiftX}, ${shiftY})`}>
                <path
                  d="M28 11.5H72.5C78 11.5 81.8 18.5 81.8 27.5C81.8 35.5 78.8 41.8 74.5 43.4"
                  fill={hex}
                  stroke={cBorder}
                  strokeWidth="0.95"
                />
                <path
                  d="M28 11.5H72.5C78 11.5 81.8 18.5 81.8 27.5C81.8 35.5 78.8 41.8 74.5 43.4"
                  fill={`url(#bolt-cyl-light-${uid})`}
                  opacity="0.5"
                />
              </g>
            );
          })}
        </g>
      )}

      {/* Companion fanned cloth swatch edges beneath the right side of the foreground drape */}
      {companionColors.length > 0 && (
        <g>
          {companionColors.map((hex, idx) => {
            const cLum = getColorLuminance(hex);
            const cBorder = cLum > 0.72 ? 'rgba(92,74,52,0.34)' : 'rgba(15,27,35,0.28)';
            const dy = idx * -2.1;
            const dx = idx * 2.2;
            return (
              <path
                key={`fan-${hex}-${idx}`}
                d={`M${68 + dx} ${43 + dy}L${85.5 + dx * 0.7} ${47 + dy}C${88 + dx * 0.7} ${50 + dy},${86.5 + dx * 0.7} ${54.5 + dy},${82 + dx * 0.7} ${55.8 + dy}L${66 + dx} ${56 + dy}Z`}
                fill={hex}
                stroke={cBorder}
                strokeWidth="0.85"
              />
            );
          })}
        </g>
      )}

      {/* Unfurling Foreground Draped Cloth Sheet */}
      <g>
        <g clipPath={`url(#bolt-wave-${uid})`}>
          <rect x="24" y="38" width="64" height="24" fill={baseColor} />
          <rect x="24" y="38" width="64" height="24" fill={`url(#bolt-weave-${uid})`} />
          <rect x="24" y="38" width="64" height="24" fill={`url(#bolt-wave-light-${uid})`} />

          {/* Billowing S-curve cloth highlight crest */}
          <path
            d="M35 45.5C40 50.5 46 54.5 53 57.5M63 43.5C68 48 73 52 78.5 55.5"
            stroke="#FFFFFF"
            strokeOpacity={isVeryLight ? 0.58 : 0.28}
            strokeWidth="2.1"
            strokeLinecap="round"
          />

          {/* Soft contact shadow cast directly by the heavy rolled bolt resting atop the sheet */}
          <path
            d="M25 40.5H77.5C78.5 43.5 76.5 46.8 70.5 47.2C56 48 37 47.8 25.2 46.2Z"
            fill="#071116"
            fillOpacity={isVeryLight ? 0.18 : 0.36}
          />

          {/* Delicate gold selvedge stitch running along the foreground tailored hem */}
          <path
            d="M82.5 55.2C73 59.5 60 55.4 47 57.6C37 59.3 30 57.8 27.6 54.5"
            stroke={`url(#bolt-gold-${uid})`}
            strokeWidth="1.05"
            strokeDasharray="2.4 1.9"
            strokeLinecap="round"
          />
        </g>

        {/* Foreground drape perimeter */}
        <path
          d="M25.5 40.5C25.2 44.8 24.8 50.6 25.8 54.6C27 59.2 32.8 61.4 39.8 59.8C52.5 56.8 63.5 61.5 75.8 60C82.4 59.2 86.4 56.8 85.8 53.6C85 49.2 80.5 43.5 76.5 38.5"
          stroke={outlineStroke}
          strokeWidth="1.05"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Polished brass corner eyelet/pin on foreground drape */}
        <circle cx="77.2" cy="52.6" r="1.45" fill={`url(#bolt-gold-${uid})`} stroke="#10242C" strokeWidth="0.55" />
      </g>

      {/* Main Cylindrical Fabric Roll sitting seamlessly atop the drape */}
      <g clipPath={`url(#bolt-cyl-${uid})`}>
        <rect x="11" y="11" width="73" height="33" fill={baseColor} />
        <rect x="11" y="11" width="73" height="33" fill={`url(#bolt-weave-${uid})`} />
        <rect x="11" y="11" width="73" height="33" fill={`url(#bolt-cyl-light-${uid})`} />
        <path d="M29 11H44L57 44H41L29 11Z" fill={`url(#bolt-silk-sweep-${uid})`} />

        {/* Gentle curved fabric tension creases */}
        <path
          d="M36 12C39 18.5 39.2 36 36 43M56 12C59 18.5 59.2 36 56 43"
          stroke={isVeryLight ? 'rgba(92,74,52,0.12)' : 'rgba(255,255,255,0.18)'}
          strokeWidth="0.8"
          strokeLinecap="round"
        />

        {/* Slender Atelier Woven Ribbon & Brass Piping near the right end */}
        <g>
          <path
            d="M66.2 11H71.4C74.2 18 74.4 36.2 71.4 44H66.2C69.2 36.2 69 18 66.2 11Z"
            fill="#10242C"
            fillOpacity="0.92"
          />
          <path
            d="M66.2 11C69 18 69.2 36.2 66.2 44"
            stroke={`url(#bolt-gold-${uid})`}
            strokeWidth="1.05"
          />
          <path
            d="M71.4 11C74.4 18 74.2 36.2 71.4 44"
            stroke={`url(#bolt-gold-${uid})`}
            strokeWidth="0.95"
          />
          <path
            d="M70.4 24.6L72 27.5L70.4 30.4L68.8 27.5Z"
            fill={`url(#bolt-gold-${uid})`}
          />
        </g>
      </g>

      {/* Crisp Cylinder Contour */}
      <path
        d="M22 11H73.5C79.5 11 83.5 18.4 83.5 27.5C83.5 36.6 79.5 44 73.5 44H22"
        stroke={outlineStroke}
        strokeWidth="1.05"
      />

      {/* Sculpted Volumetric Spiral End-Cap */}
      <g>
        <ellipse
          cx="22"
          cy="27.5"
          rx="10.2"
          ry="16.5"
          fill={baseColor}
          stroke={outlineStroke}
          strokeWidth="1.05"
        />
        {/* Ambient cut-edge recess shading */}
        <ellipse
          cx="22"
          cy="27.5"
          rx="10.2"
          ry="16.5"
          fill={isVeryLight ? '#5C4A34' : '#081218'}
          fillOpacity={isVeryLight ? 0.09 : 0.18}
        />
        {/* Subtle volumetric rings to reinforce spiral thickness at small sizes */}
        <ellipse
          cx="22"
          cy="27.5"
          rx="7.9"
          ry="12.8"
          fill="none"
          stroke={spiralGrooveStroke}
          strokeOpacity="0.22"
          strokeWidth="1.4"
        />
        <ellipse
          cx="22"
          cy="27.5"
          rx="5.4"
          ry="8.8"
          fill="none"
          stroke={spiralGrooveStroke}
          strokeOpacity="0.24"
          strokeWidth="1.2"
        />

        {/* Continuous multi-turn spiral */}
        <path
          d={BOLT_SPIRAL_SHADOW_PATH}
          stroke={spiralGrooveStroke}
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={BOLT_SPIRAL_HIGHLIGHT_PATH}
          stroke={spiralEdgeHighlight}
          strokeWidth="0.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Authentic Kraft Cardboard Core + Hollow Inner Bore */}
        {showCore && (
          <g>
            <ellipse
              cx="22"
              cy="27.5"
              rx="3.7"
              ry="6.0"
              fill={`url(#bolt-kraft-${uid})`}
              stroke={`url(#bolt-gold-${uid})`}
              strokeWidth="0.85"
            />
            <ellipse
              cx="21.7"
              cy="27.5"
              rx="2.15"
              ry="3.6"
              fill={`url(#bolt-bore-${uid})`}
            />
          </g>
        )}
      </g>
    </svg>
  );
};

/**
 * مكبرة نسيج فاخرة لعرض خامة القماش المقربة مع حاشية الخياط والطيّات الطبيعية
 */
export const AtelierTextileWeaveLoupe: React.FC<{
  colorHex?: string;
  weave?: TextileWeaveType;
  className?: string;
}> = ({ colorHex = '#FAF9F6', weave = 'twill', className = 'w-20 h-16' }) => {
  const uid = useId().replace(/:/g, '');
  const base = colorHex || '#FAF9F6';

  return (
    <svg
      viewBox="0 0 88 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none shrink-0`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`loupe-clip-${uid}`}>
          <rect x="4" y="4" width="80" height="64" rx="10" />
        </clipPath>
        <pattern id={`loupe-pat-${uid}`} width="10" height="10" patternUnits="userSpaceOnUse">
          {weave === 'wool' && (
            <>
              <path d="M0 5L5 0L10 5M0 10L5 5L10 10" stroke="#0F1B23" strokeOpacity="0.14" strokeWidth="0.9" />
              <path d="M0 5L5 0L10 5" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="0.6" />
            </>
          )}
          {weave === 'linen' && (
            <>
              <path d="M0 5H10M5 0V10" stroke="#0F1B23" strokeOpacity="0.11" strokeWidth="0.85" />
              <path d="M0 2H10M2 0V10" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="0.55" />
            </>
          )}
          {weave === 'silk' && (
            <>
              <path d="M0 10L10 0" stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="0.85" />
              <path d="M0 5L5 0M5 10L10 5" stroke="#0F1B23" strokeOpacity="0.065" strokeWidth="0.6" />
            </>
          )}
          {weave === 'twill' && (
            <>
              <path d="M0 10L10 0M-3 3L3 -3M7 13L13 7" stroke="#0F1B23" strokeOpacity="0.11" strokeWidth="0.8" />
              <path d="M2 10L10 2" stroke="#FFFFFF" strokeOpacity="0.24" strokeWidth="0.55" />
            </>
          )}
        </pattern>
        <linearGradient id={`loupe-drape-${uid}`} x1="4" y1="4" x2="84" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="68%" stopColor="#000000" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id={`loupe-gold-${uid}`} x1="4" y1="4" x2="84" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5C794" />
          <stop offset="50%" stopColor="#E5944D" />
          <stop offset="100%" stopColor="#B55E24" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#loupe-clip-${uid})`}>
        <rect x="4" y="4" width="80" height="64" fill={base} />
        <rect x="4" y="4" width="80" height="64" fill={`url(#loupe-pat-${uid})`} />

        {/* Natural soft cloth fold highlight */}
        <path
          d="M4 44C26 32 48 52 84 26V68H4V44Z"
          fill="#0F1B23"
          fillOpacity="0.08"
        />
        <path
          d="M4 22C28 14 52 28 84 12"
          stroke="#FFFFFF"
          strokeOpacity="0.28"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <rect x="4" y="4" width="80" height="64" fill={`url(#loupe-drape-${uid})`} />

        {/* Gold selvedge woven border on right edge */}
        <rect x="74" y="4" width="10" height="64" fill="#0F1B23" fillOpacity="0.16" />
        <path
          d="M74 6V66"
          stroke={`url(#loupe-gold-${uid})`}
          strokeWidth="1.2"
          strokeDasharray="2.5 2"
        />
        <path
          d="M77.5 8V64"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="0.7"
          strokeDasharray="1.5 2.5"
        />
      </g>

      {/* Brushed brass frame & tailor corner miter marks */}
      <rect
        x="4"
        y="4"
        width="80"
        height="64"
        rx="10"
        stroke={`url(#loupe-gold-${uid})`}
        strokeWidth="1.25"
        strokeOpacity="0.75"
      />
      <rect
        x="6.5"
        y="6.5"
        width="75"
        height="59"
        rx="7.5"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="0.65"
      />
    </svg>
  );
};

function useMemoColors(primaryColor: string, colors?: string[]): string[] {
  if (!Array.isArray(colors) || colors.length === 0) {
    return [primaryColor || '#E2E8F0'];
  }
  const clean = colors.filter((c) => typeof c === 'string' && c.trim().length > 0).slice(0, 4);
  return clean.length > 0 ? clean : [primaryColor || '#E2E8F0'];
}

/**
 * شعار خزانة الأقمشة الفاخرة ثلاثي الأبعاد (طاقة قماش ملفوفة مجسمة + مقص خياط فولاذي بمقابض ذهبية)
 */
export const AtelierTextileCrest: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none pointer-events-none shrink-0`}
      aria-hidden="true"
    >
      <defs>
        {/* 3D Cylindrical Royal Silk/Wool Bolt */}
        <linearGradient id={`tc-bolt-${uid}`} x1="24" y1="8" x2="24" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1B5660" />
          <stop offset="28%" stopColor="#3B8996" />
          <stop offset="52%" stopColor="#65B8C4" />
          <stop offset="78%" stopColor="#1F5963" />
          <stop offset="100%" stopColor="#0D2B31" />
        </linearGradient>
        <linearGradient id={`tc-gold-${uid}`} x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2C6" />
          <stop offset="40%" stopColor="#EAC16C" />
          <stop offset="82%" stopColor="#BE7428" />
          <stop offset="100%" stopColor="#6B390D" />
        </linearGradient>
        <linearGradient id={`tc-steel-${uid}`} x1="20" y1="16" x2="38" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="50%" stopColor="#B8C9D4" />
          <stop offset="100%" stopColor="#465662" />
        </linearGradient>
        <radialGradient id={`tc-pivot-${uid}`} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFF9DF" />
          <stop offset="48%" stopColor="#E6A94E" />
          <stop offset="100%" stopColor="#66340A" />
        </radialGradient>
      </defs>

      {/* Ambient contact shadow */}
      <ellipse cx="24" cy="41.5" rx="16.5" ry="2.2" fill="#050D12" fillOpacity="0.18" />

      {/* 3D Rolled Fabric Bolt */}
      <g>
        <path
          d="M11 10.5H33C36.6 10.5 39 15.2 39 21C39 26.8 36.6 31.5 33 31.5H11Z"
          fill={`url(#tc-bolt-${uid})`}
          stroke="#0A2227"
          strokeOpacity="0.28"
          strokeWidth="0.75"
        />
        <path d="M15 16.5H36.5" stroke="#B6EFF5" strokeWidth="1.2" strokeLinecap="round" opacity="0.5" />
        <ellipse cx="11" cy="21" rx="4.5" ry="10.5" fill="#133D45" stroke="#0B2227" strokeOpacity="0.3" strokeWidth="0.75" />
        <ellipse cx="11" cy="21" rx="3" ry="7.2" stroke="#62B6C2" strokeWidth="0.9" opacity="0.7" />
        <ellipse cx="11" cy="21" rx="1.4" ry="3.4" fill="#081A1E" stroke={`url(#tc-gold-${uid})`} strokeWidth="0.85" />
        <path d="M20.5 10.6V31.4" stroke={`url(#tc-gold-${uid})`} strokeWidth="1.8" />
        <path d="M20.5 11V31" stroke="#FFF4D0" strokeWidth="0.6" strokeDasharray="1.6 1.8" opacity="0.85" />
      </g>

      {/* Soft cast shadow on bolt */}
      <path d="M22 22L36 33L31 35L20 24Z" fill="#050D12" fillOpacity="0.24" />

      {/* Foreground Sleek Modern Symmetrical 2.5D Tailor Shears */}
      <g>
        {/* Back Blade + Handle */}
        <path d="M27.6 28.4L36.8 17.5C37.4 16.8 38.6 17.4 38.1 18.5L30.4 30.2Z" fill="#B5C7D4" stroke="#0A1F26" strokeOpacity="0.2" strokeWidth="0.6" strokeLinejoin="round" />
        <path
          d="M27.8 29.4L25.7 32.3C24.2 31.3 22.1 31.4 20.6 32.5C18.5 34 18.1 36.9 19.6 39C21.1 41.2 24.2 41.6 26.4 40C28.1 38.7 28.6 36.5 27.8 34.5L29.7 31.5ZM25.1 34.6C25.8 35.6 25.6 37.2 24.6 37.9C23.5 38.7 22 38.5 21.2 37.4C20.5 36.4 20.7 34.8 21.7 34.1C22.8 33.3 24.3 33.5 25.1 34.6Z"
          fill="#DFAA5B"
          fillRule="evenodd"
          stroke="#0A1F26"
          strokeOpacity="0.18"
          strokeWidth="0.6"
        />
        {/* Gentle crossing tint */}
        <path d="M26.5 26.6L31.2 31.4L29.8 32.6L25 27.8Z" fill="#061217" fillOpacity="0.22" />
        {/* Front Satin-Gold Ring + Platinum Blade */}
        <path
          d="M29.8 29.4L31.9 32.3C33.4 31.3 35.5 31.4 37 32.5C39.1 34 39.5 36.9 38 39C36.5 41.2 33.4 41.6 31.2 40C29.5 38.7 29 36.5 29.8 34.5L27.9 31.5ZM32.5 34.6C31.8 35.6 32 37.2 33 37.9C34.1 38.7 35.6 38.5 36.4 37.4C37.1 36.4 36.9 34.8 35.9 34.1C34.8 33.3 33.3 33.5 32.5 34.6Z"
          fill={`url(#tc-gold-${uid})`}
          fillRule="evenodd"
          stroke="#0A1F26"
          strokeOpacity="0.2"
          strokeWidth="0.6"
        />
        <path d="M30 28.4L20.8 17.5C20.2 16.8 19 17.4 19.5 18.5L27.2 30.2Z" fill={`url(#tc-steel-${uid})`} stroke="#0A1F26" strokeOpacity="0.22" strokeWidth="0.6" strokeLinejoin="round" />
        <path d="M20.3 18L28.2 27.5" stroke="#FFFFFF" strokeWidth="0.8" strokeLinecap="round" />
        {/* Flush Pivot Jewel */}
        <circle cx="28.8" cy="28.9" r="1.75" fill={`url(#tc-pivot-${uid})`} stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="0.5" />
      </g>
    </svg>
  );
};

/**
 * خيط حريري ذهبي هادئ لخلفية معرض الأقمشة دون ازدحام بصري
 */
export const AtelierSilkThreadArc: React.FC<{ className?: string }> = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      viewBox="0 0 640 160"
      fill="none"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`silk-arc-${uid}`} x1="0" y1="80" x2="640" y2="80" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5C794" stopOpacity="0" />
          <stop offset="30%" stopColor="#F5C794" stopOpacity="0.22" />
          <stop offset="65%" stopColor="#52BFC9" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#F5C794" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M-20 124C115 44 255 152 395 66C490 8 575 72 660 28"
        stroke={`url(#silk-arc-${uid})`}
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      <path
        d="M10 142C160 88 300 160 445 84C530 40 595 92 655 54"
        stroke={`url(#silk-arc-${uid})`}
        strokeWidth="0.9"
        opacity="0.65"
      />
      <circle cx="395" cy="66" r="2.2" fill="#F5C794" fillOpacity="0.32" />
      <circle cx="176" cy="96" r="1.8" fill="#52BFC9" fillOpacity="0.28" />
    </svg>
  );
};

export type AtelierButtonOrnamentVariant =
  | 'primary'
  | 'luxury'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'danger'
  | 'success'
  | 'sky';

/** زخرفة ركنية مطرزة انسيابية (تطريز خيط ذهبي متقن يتبع انحناء الزر بدقة دون تداخل) */
const EmbroideryCornerScroll: React.FC<{
  className?: string;
  compact?: boolean;
  rounded2xl?: boolean;
}> = ({ className = '', compact = false, rounded2xl = false }) => (
  <svg
    viewBox="0 0 18 18"
    fill="none"
    aria-hidden="true"
    className={`${
      compact ? 'w-[12px] h-[12px]' : rounded2xl ? 'w-[15px] h-[15px]' : 'w-[13.5px] h-[13.5px]'
    } pointer-events-none ${className}`}
  >
    {/* Outer sculpted embroidery arc hugging the exact physical corner radius */}
    <path
      d={
        rounded2xl
          ? 'M 1.1 16.8 V 11.2 C 1.1 5.4 5.4 1.1 11.2 1.1 H 16.8'
          : 'M 1.1 16.4 V 9.4 C 1.1 4.6 4.6 1.1 9.4 1.1 H 16.4'
      }
      stroke="currentColor"
      strokeWidth="1.15"
      strokeOpacity="0.95"
      strokeLinecap="round"
    />
    {/* Delicate inner satin-thread double arc */}
    <path
      d={
        rounded2xl
          ? 'M 3.6 14.5 V 11.2 C 3.6 6.8 6.8 3.6 11.2 3.6 H 14.5'
          : 'M 3.5 13.8 V 9.6 C 3.5 6.1 6.1 3.5 9.6 3.5 H 13.8'
      }
      stroke="currentColor"
      strokeWidth="0.72"
      strokeOpacity="0.62"
      strokeLinecap="round"
    />
    {/* Graceful couture embroidery inner swirl */}
    <path
      d="M 5.4 10.6 C 6.4 8.2 8.2 6.4 10.6 5.4"
      stroke="currentColor"
      strokeWidth="0.82"
      strokeOpacity="0.78"
      strokeLinecap="round"
    />
    {/* Sculpted corner jewel diamond nestled in the arc pocket */}
    <path
      d="M 5.7 4.2 L 7.2 5.7 L 5.7 7.2 L 4.2 5.7 Z"
      fill="currentColor"
      fillOpacity="0.94"
    />
    {/* Fine gold-thread Zari seed beads along the curve */}
    <circle cx="11.8" cy="2.4" r="0.62" fill="currentColor" fillOpacity="0.78" />
    <circle cx="2.4" cy="11.8" r="0.62" fill="currentColor" fillOpacity="0.78" />
  </svg>
);

/** قفل التطريز الذهبي المركزي (نجمة الماس المطرزة مع غرز لؤلؤية متدرجة) */
const EmbroideryCenterCrest: React.FC<{ className?: string; compact?: boolean }> = ({
  className = '',
  compact = false,
}) => (
  <svg
    viewBox="0 0 72 8"
    fill="none"
    aria-hidden="true"
    className={`${compact ? 'w-12' : 'w-16'} h-[7px] pointer-events-none ${className}`}
  >
    {/* Tapered outer embroidery thread tails */}
    <path
      d="M 3 4 H 19 M 53 4 H 69"
      stroke="currentColor"
      strokeWidth="0.72"
      strokeOpacity="0.52"
      strokeLinecap="round"
      strokeDasharray="2.2 2"
    />
    {/* Graduated pearl stitch beads flanking the medallion */}
    <circle cx="22.5" cy="4" r="0.68" fill="currentColor" fillOpacity="0.68" />
    <circle cx="26.2" cy="4" r="0.92" fill="currentColor" fillOpacity="0.9" />
    <circle cx="45.8" cy="4" r="0.92" fill="currentColor" fillOpacity="0.9" />
    <circle cx="49.5" cy="4" r="0.68" fill="currentColor" fillOpacity="0.68" />
    {/* Outer filigree diamond frame */}
    <path
      d="M 36 0.6 L 41.6 4 L 36 7.4 L 30.4 4 Z"
      fill="currentColor"
      fillOpacity="0.24"
      stroke="currentColor"
      strokeWidth="0.85"
      strokeLinejoin="round"
    />
    {/* Faceted 4-point couture star core */}
    <path
      d="M 36 1.6 Q 36.7 3.3 39.2 4 Q 36.7 4.7 36 6.4 Q 35.3 4.7 32.8 4 Q 35.3 3.3 36 1.6 Z"
      fill="currentColor"
      fillOpacity="0.98"
    />
  </svg>
);

/** غرزة جانبية رشيقة مطرزة بخيط الزري (نحيفة تماماً داخل الهامش دون ملامسة النص) */
const EmbroiderySideFinial: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 8 22"
    fill="none"
    aria-hidden="true"
    className={`w-[7px] h-[18px] pointer-events-none ${className}`}
  >
    {/* Slender vertical embroidery thread */}
    <path
      d="M 4 1.5 V 6.6 M 4 15.4 V 20.5"
      stroke="currentColor"
      strokeWidth="0.75"
      strokeOpacity="0.68"
      strokeLinecap="round"
    />
    {/* Delicate paired chevron stitches */}
    <path
      d="M 2.1 7.6 L 4 5.7 L 5.9 7.6 M 2.1 14.4 L 4 16.3 L 5.9 14.4"
      stroke="currentColor"
      strokeWidth="0.8"
      strokeOpacity="0.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Central couture diamond knot */}
    <path
      d="M 4 8.2 L 6.3 11 L 4 13.8 L 1.7 11 Z"
      fill="currentColor"
      fillOpacity="0.34"
      stroke="currentColor"
      strokeWidth="0.8"
      strokeLinejoin="round"
    />
    <circle cx="4" cy="11" r="0.88" fill="currentColor" fillOpacity="0.96" />
  </svg>
);

/** خط التطريز الخياطي المتقطع للحواف المستقيمة (يندمج بنعومة بين الأركان بدون تداخل) */
const EmbroideryStitchedEdge: React.FC<{
  position: 'top' | 'bottom';
  insetXClass: string;
  opacityClass?: string;
}> = ({ position, insetXClass, opacityClass = 'opacity-45 group-hover/btn:opacity-78' }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute ${
      position === 'top' ? 'top-[3.5px]' : 'bottom-[3.5px]'
    } ${insetXClass} h-[1px] transition-opacity duration-200 ${opacityClass}`}
    style={{
      backgroundImage:
        'repeating-linear-gradient(90deg, currentColor 0px, currentColor 2.5px, transparent 2.5px, transparent 5.5px)',
      maskImage:
        'linear-gradient(90deg, transparent 0%, black 14%, black 34%, transparent 45%, transparent 55%, black 66%, black 86%, transparent 100%)',
      WebkitMaskImage:
        'linear-gradient(90deg, transparent 0%, black 14%, black 34%, transparent 45%, transparent 55%, black 66%, black 86%, transparent 100%)',
    }}
  />
);

/**
 * زخارف وتطريز دار غُرزة الفخم للأزرار (أركان مطرزة انسيابية، غرز زري متصلة، وقفل ماسي مركزي)
 */
export const AtelierButtonOrnaments: React.FC<{
  variant?: AtelierButtonOrnamentVariant;
  size?: 'sm' | 'md' | 'lg' | 'icon';
  pill?: boolean;
  rounded2xl?: boolean;
}> = ({ variant = 'secondary', size = 'md', rounded2xl = false }) => {
  if (variant === 'ghost') return null;

  const isCompact = size === 'sm';
  const innerRadius = rounded2xl ? 'rounded-[13px]' : 'rounded-[9.5px]';
  const cornerTop = rounded2xl ? 'top-[2.5px]' : 'top-[2px]';
  const cornerBottom = rounded2xl ? 'bottom-[2.5px]' : 'bottom-[2px]';
  const cornerLeft = rounded2xl ? 'left-[2.5px]' : 'left-[2px]';
  const cornerRight = rounded2xl ? 'right-[2.5px]' : 'right-[2px]';
  const stitchInsetX = isCompact ? 'inset-x-[13px]' : 'inset-x-[16px]';

  if (size === 'icon') {
    if (variant !== 'luxury' && variant !== 'primary' && variant !== 'sky') return null;
    const toneCls =
      variant === 'luxury'
        ? 'border-[#FCE7B2]/52 text-[#FCE7B2]'
        : variant === 'primary'
        ? 'border-[#ECC882]/38 text-[#ECC882]'
        : 'border-[#88DCE4]/36 text-[#88DCE4]';
    return (
      <span
        data-atelier-ornament="true"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        <span
          className={`absolute inset-[2.5px] ${innerRadius} border transition-colors duration-200 ${toneCls}`}
        />
        <span className={`absolute top-[1px] left-1/2 -translate-x-1/2 opacity-85 ${toneCls}`}>
          <svg viewBox="0 0 12 6" fill="none" className="w-3 h-[6px]">
            <path
              d="M 6 0.6 Q 6.8 2.4 9.5 3 Q 6.8 3.6 6 5.4 Q 5.2 3.6 2.5 3 Q 5.2 2.4 6 0.6 Z"
              fill="currentColor"
              fillOpacity="0.92"
            />
          </svg>
        </span>
      </span>
    );
  }

  if (variant === 'luxury') {
    return (
      <span
        data-atelier-ornament="true"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 text-[#F3E2BA]"
      >
        {/* Top champagne-gold specular rim */}
        <span className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-l from-transparent via-[#FFF7E2]/70 to-transparent" />
        {/* Delicate inner couture hairline frame */}
        <span
          className={`absolute inset-[2.5px] ${innerRadius} border border-[#E6CE9A]/28 group-hover/btn:border-[#F6E6BF]/52 transition-colors duration-200`}
        />
        {/* Running gold-thread embroidery seams along top & bottom edges */}
        <EmbroideryStitchedEdge
          position="top"
          insetXClass={stitchInsetX}
          opacityClass="opacity-45 group-hover/btn:opacity-75"
        />
        <EmbroideryStitchedEdge
          position="bottom"
          insetXClass={stitchInsetX}
          opacityClass="opacity-38 group-hover/btn:opacity-68"
        />
        {/* Four Fluid Couture Embroidery Corners (physical left/right so arcs always hug corners) */}
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerTop} ${cornerLeft} opacity-68 group-hover/btn:opacity-92 transition-opacity duration-200`}
        />
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerTop} ${cornerRight} scale-x-[-1] opacity-68 group-hover/btn:opacity-92 transition-opacity duration-200`}
        />
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerBottom} ${cornerLeft} scale-y-[-1] opacity-68 group-hover/btn:opacity-92 transition-opacity duration-200`}
        />
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerBottom} ${cornerRight} scale-x-[-1] scale-y-[-1] opacity-68 group-hover/btn:opacity-92 transition-opacity duration-200`}
        />
        {/* Faceted Couture Embroidery Clasps at Top & Bottom Centers */}
        <EmbroideryCenterCrest
          compact={isCompact}
          className="absolute top-[0.5px] left-1/2 -translate-x-1/2 text-[#FAF0D7] opacity-72 group-hover/btn:opacity-95 transition-opacity duration-200"
        />
        <EmbroideryCenterCrest
          compact={isCompact}
          className="absolute bottom-[0.5px] left-1/2 -translate-x-1/2 scale-y-[-1] text-[#E6CE9A] opacity-60 group-hover/btn:opacity-86 transition-opacity duration-200"
        />
        {/* Sleek Side Zari Stitch Finials (md/lg/hero only) */}
        {!isCompact && (
          <>
            <EmbroiderySideFinial className="absolute top-1/2 -translate-y-1/2 left-[3.5px] text-[#F4E4C0] opacity-58 group-hover/btn:opacity-85 transition-opacity duration-200" />
            <EmbroiderySideFinial className="absolute top-1/2 -translate-y-1/2 right-[3.5px] scale-x-[-1] text-[#F4E4C0] opacity-58 group-hover/btn:opacity-85 transition-opacity duration-200" />
          </>
        )}
      </span>
    );
  }

  const isFilled =
    variant === 'primary' || variant === 'sky' || variant === 'success' || variant === 'danger';

  if (isFilled) {
    const styleByVariant =
      variant === 'primary'
        ? {
            text: 'text-[#F3D38F]',
            border: 'border-[#F0CF89]/32 group-hover/btn:border-[#FAE2AD]/60',
          }
        : variant === 'sky'
        ? {
            text: 'text-[#A2EAEF]',
            border: 'border-[#A2EAEF]/28 group-hover/btn:border-[#C6F4F7]/54',
          }
        : variant === 'success'
        ? {
            text: 'text-[#C2F9DF]',
            border: 'border-[#C2F9DF]/28 group-hover/btn:border-[#E0FCEE]/54',
          }
        : {
            text: 'text-[#FFDCE2]',
            border: 'border-[#FFDCE2]/26 group-hover/btn:border-[#FFEDF0]/50',
          };

    return (
      <span
        data-atelier-ornament="true"
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-0 ${styleByVariant.text}`}
      >
        <span className="absolute top-0 inset-x-8 h-[1px] bg-gradient-to-l from-transparent via-[#FFF6DE]/55 to-transparent" />
        <span
          className={`absolute inset-[2.5px] ${innerRadius} border transition-colors duration-200 ${styleByVariant.border}`}
        />
        <EmbroideryStitchedEdge
          position="top"
          insetXClass={stitchInsetX}
          opacityClass="opacity-48 group-hover/btn:opacity-80"
        />
        <EmbroideryStitchedEdge
          position="bottom"
          insetXClass={stitchInsetX}
          opacityClass="opacity-38 group-hover/btn:opacity-70"
        />
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerTop} ${cornerLeft} opacity-86 group-hover/btn:opacity-100 transition-opacity duration-200`}
        />
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerTop} ${cornerRight} scale-x-[-1] opacity-86 group-hover/btn:opacity-100 transition-opacity duration-200`}
        />
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerBottom} ${cornerLeft} scale-y-[-1] opacity-86 group-hover/btn:opacity-100 transition-opacity duration-200`}
        />
        <EmbroideryCornerScroll
          compact={isCompact}
          rounded2xl={rounded2xl}
          className={`absolute ${cornerBottom} ${cornerRight} scale-x-[-1] scale-y-[-1] opacity-86 group-hover/btn:opacity-100 transition-opacity duration-200`}
        />
        <EmbroideryCenterCrest
          compact={isCompact}
          className="absolute top-[0.5px] left-1/2 -translate-x-1/2 opacity-90 group-hover/btn:opacity-100 transition-opacity duration-200"
        />
        {(size === 'lg' || rounded2xl) && variant === 'primary' && (
          <>
            <EmbroiderySideFinial className="absolute top-1/2 -translate-y-1/2 left-[3.5px] opacity-65 group-hover/btn:opacity-95 transition-opacity duration-200" />
            <EmbroiderySideFinial className="absolute top-1/2 -translate-y-1/2 right-[3.5px] scale-x-[-1] opacity-65 group-hover/btn:opacity-95 transition-opacity duration-200" />
          </>
        )}
      </span>
    );
  }

  // Secondary / Outline: Subtle Antique-Bronze Couture Embroidery on Parchment & Dark Slate
  return (
    <span
      data-atelier-ornament="true"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 text-[#9E7539] dark:text-[#EED08E]"
    >
      <span
        className={`absolute inset-[2.5px] ${innerRadius} border border-[#A67C3F]/22 group-hover/btn:border-[#A67C3F]/50 dark:border-[#EED08E]/20 dark:group-hover/btn:border-[#F7DFAA]/48 transition-colors duration-200`}
      />
      <EmbroideryStitchedEdge
        position="top"
        insetXClass={stitchInsetX}
        opacityClass="opacity-30 group-hover/btn:opacity-58"
      />
      <EmbroideryCornerScroll
        compact={isCompact}
        rounded2xl={rounded2xl}
        className={`absolute ${cornerTop} ${cornerLeft} opacity-62 group-hover/btn:opacity-96 transition-opacity duration-200`}
      />
      <EmbroideryCornerScroll
        compact={isCompact}
        rounded2xl={rounded2xl}
        className={`absolute ${cornerTop} ${cornerRight} scale-x-[-1] opacity-62 group-hover/btn:opacity-96 transition-opacity duration-200`}
      />
      <EmbroideryCornerScroll
        compact={isCompact}
        rounded2xl={rounded2xl}
        className={`absolute ${cornerBottom} ${cornerLeft} scale-y-[-1] opacity-62 group-hover/btn:opacity-96 transition-opacity duration-200`}
      />
      <EmbroideryCornerScroll
        compact={isCompact}
        rounded2xl={rounded2xl}
        className={`absolute ${cornerBottom} ${cornerRight} scale-x-[-1] scale-y-[-1] opacity-62 group-hover/btn:opacity-96 transition-opacity duration-200`}
      />
      <span className="absolute top-0 inset-x-6 h-[1px] bg-gradient-to-l from-transparent via-white/90 dark:via-[#F7DFAA]/38 to-transparent" />
    </span>
  );
};


