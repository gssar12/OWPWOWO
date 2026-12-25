import React, { useId } from 'react';
import { Order } from '../types';
import { getOrderSwatchColors } from '../utils/orderPresentation';

interface OrderFabricSwatchProps {
  order: Order;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

function isVeryLightColor(hex?: string): boolean {
  if (!hex) return false;
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return (r * 299 + g * 587 + b * 114) / 1000 > 224;
}

export const OrderFabricSwatch: React.FC<OrderFabricSwatchProps> = ({
  order,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const swatch = getOrderSwatchColors(order);
  const primaryLight = isVeryLightColor(swatch.primaryColor);
  const sizeClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-13 h-13 rounded-2xl'
      : 'w-12 h-12 rounded-[14px]';

  return (
    <div
      className={`relative shrink-0 overflow-hidden transition-transform duration-200 ease-out motion-reduce:transition-none group-hover:scale-[1.04] ring-1 ring-inset ${
        primaryLight
          ? 'ring-[#C9B99B]/85 dark:ring-[#4A636E]/80 shadow-[0_3px_10px_-4px_rgba(21,42,50,0.18)]'
          : 'ring-black/15 dark:ring-white/15 shadow-[0_4px_12px_-4px_rgba(12,24,30,0.34)]'
      } ${sizeClass} ${className}`}
      title={swatch.colorName}
      aria-label={swatch.colorName}
    >
      <svg
        viewBox="0 0 48 48"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          {/* Fine woven twill cloth grain */}
          <pattern id={`weave-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse">
            <path
              d="M0 6L6 0M-1.5 1.5L1.5 -1.5M4.5 7.5L7.5 4.5"
              stroke={primaryLight ? 'rgba(120,104,82,0.14)' : 'rgba(255,255,255,0.16)'}
              strokeWidth="0.75"
            />
            <path
              d="M0 3L3 0M3 6L6 3"
              stroke={primaryLight ? 'rgba(15,27,35,0.06)' : 'rgba(9,20,26,0.14)'}
              strokeWidth="0.6"
            />
          </pattern>

          {/* Soft textile drape sheen across folded cloth */}
          <linearGradient id={`drape-${uid}`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity={primaryLight ? '0.28' : '0.26'} />
            <stop offset="38%" stopColor="#FFFFFF" stopOpacity="0.02" />
            <stop offset="72%" stopColor="#0D1B22" stopOpacity={primaryLight ? '0.06' : '0.12'} />
            <stop offset="100%" stopColor="#091318" stopOpacity={primaryLight ? '0.13' : '0.26'} />
          </linearGradient>

          {/* Realistic soft crease fold highlight */}
          <linearGradient id={`fold-${uid}`} x1="8" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="46%" stopColor="#FFFFFF" stopOpacity={primaryLight ? '0.18' : '0.14'} />
            <stop offset="56%" stopColor="#091318" stopOpacity={primaryLight ? '0.07' : '0.14'} />
            <stop offset="100%" stopColor="#091318" stopOpacity="0" />
          </linearGradient>

          {/* Turned corner highlight */}
          <linearGradient id={`corner-${uid}`} x1="34" y1="0" x2="48" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5C794" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#B86024" stopOpacity="0.88" />
          </linearGradient>
        </defs>

        {/* Primary cloth fill */}
        <rect x="0" y="0" width="48" height="48" fill={swatch.primaryColor} />

        {/* Reversible second cloth face (e.g., double-face Yalak) */}
        {swatch.isReversible && swatch.secondaryColor && (
          <>
            <polygon points="48,0 48,48 0,48" fill={swatch.secondaryColor} />
            <line
              x1="48"
              y1="0"
              x2="0"
              y2="48"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="1.2"
            />
          </>
        )}

        {/* Cloth weave, drape lighting, and subtle fabric fold */}
        <rect x="0" y="0" width="48" height="48" fill={`url(#weave-${uid})`} />
        <rect x="0" y="0" width="48" height="48" fill={`url(#drape-${uid})`} />
        <rect x="0" y="0" width="48" height="48" fill={`url(#fold-${uid})`} />

        {/* Subtle bespoke selvedge hem stitching along inner edge */}
        <rect
          x="3.5"
          y="3.5"
          width="41"
          height="41"
          rx="6"
          fill="none"
          stroke={primaryLight ? 'rgba(180,104,48,0.36)' : 'rgba(245,199,148,0.34)'}
          strokeWidth="1"
          strokeDasharray="3.2 2.4"
        />

        {/* Folded corner brass-thread tab */}
        <path d="M35 0H48V13L35 0Z" fill={`url(#corner-${uid})`} />
        <path
          d="M35 0L48 13"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="0.9"
        />
      </svg>
    </div>
  );
};
