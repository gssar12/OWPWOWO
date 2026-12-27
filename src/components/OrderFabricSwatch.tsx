import React, { useId } from 'react';
import { Order } from '../types';
import { getOrderSwatchColors } from '../utils/orderPresentation';
import {
  FabricWeaveTextureOverlay,
  resolveFabricWeaveKind,
} from '../utils/fabricTextureAssets';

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
  const weaveKind = resolveFabricWeaveKind({
    name: order.inventoryFabricName || order.fabricDetails,
    fabricType: order.fabricType,
    notes: order.garmentType,
  });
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
          ? 'ring-[#B59F78] dark:ring-[#F0A85E]/75 shadow-[inset_0_1px_2px_rgba(120,96,60,0.14),0_3px_10px_-4px_rgba(21,42,50,0.22)]'
          : 'ring-[#E08A3C]/35 dark:ring-[#D9B166]/65 shadow-[0_4px_12px_-4px_rgba(12,24,30,0.34)]'
      } ${sizeClass} ${className}`}
      title={swatch.colorName}
      aria-label={swatch.colorName}
    >
      {/* Primary SVG base fill + reversible split */}
      <svg
        viewBox="0 0 48 48"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          {/* Soft textile drape sheen across folded cloth */}
          <linearGradient id={`drape-${uid}`} x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={primaryLight ? '#F8F2E4' : '#FFFFFF'} stopOpacity={primaryLight ? '0.4' : '0.22'} />
            <stop offset="45%" stopColor={primaryLight ? '#E7DAC0' : '#FFFFFF'} stopOpacity={primaryLight ? '0.18' : '0.02'} />
            <stop offset="78%" stopColor={primaryLight ? '#8E734B' : '#0D1B22'} stopOpacity={primaryLight ? '0.14' : '0.14'} />
            <stop offset="100%" stopColor={primaryLight ? '#6E5634' : '#091318'} stopOpacity={primaryLight ? '0.22' : '0.26'} />
          </linearGradient>

          {/* Turned corner gold highlight */}
          <linearGradient id={`corner-${uid}`} x1="34" y1="0" x2="48" y2="14" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5C794" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#B86024" stopOpacity="0.92" />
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

        <rect x="0" y="0" width="48" height="48" fill={`url(#drape-${uid})`} />

        {/* Subtle bespoke selvedge hem stitching along inner edge */}
        <rect
          x="3.5"
          y="3.5"
          width="41"
          height="41"
          rx="6"
          fill="none"
          stroke={primaryLight ? 'rgba(166,92,27,0.52)' : 'rgba(245,199,148,0.42)'}
          strokeWidth="1.15"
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

      {/* Real tiny lazy-loaded WebP fabric weave micro-texture (<25KB) */}
      <FabricWeaveTextureOverlay kind={weaveKind} opacity={primaryLight ? 0.56 : 0.42} />
    </div>
  );
};
