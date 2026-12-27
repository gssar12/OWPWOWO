import React from 'react';
import { Order } from '../../types';
import { isYalakOrder } from '../../data/yalakModels';
import { isShirtOrder } from '../../data/shirtOptions';
import { isPantsOrder } from '../../data/pantsOptions';
import { isSuitOrder } from '../../data/suitOptions';
import { isNecktieOrder } from '../../data/necktieOptions';
import { isGraduationOrder } from '../../utils/graduationOrder';

export type GhurzahGarmentKind =
  | 'thobe'
  | 'yalak'
  | 'suit'
  | 'shirt'
  | 'pants'
  | 'graduation'
  | 'combined'
  | 'necktie';

export function resolveOrderGarmentKind(order?: Partial<Order> | null): GhurzahGarmentKind {
  if (!order) return 'thobe';
  if (isGraduationOrder(order as Order)) return 'graduation';
  if (isYalakOrder(order as Order)) return 'yalak';
  if (isSuitOrder(order as Order)) return 'suit';
  if (isShirtOrder(order as Order)) return 'shirt';
  if (isPantsOrder(order as Order)) return 'pants';
  if (isNecktieOrder(order as Order)) return 'necktie';
  return 'thobe';
}

/* ============================================================================
 * 1. ArchGarmentShowcaseArt (64–80px)
 * Emerald/gold bespoke line-art inside a warm creamy arch frame for the
 * 7 New Order Type modal cards (plus Graduation cap + incense burner).
 * ========================================================================== */
const ARCH_SHOWCASE_THEMES: Record<
  Exclude<GhurzahGarmentKind, 'necktie'>,
  { frame: string; hairline: string }
> = {
  thobe: {
    frame:
      'border-[#C8D3DA] dark:border-[#345E67] bg-gradient-to-b from-[#F1F4F6] via-[#E5EBEF] to-[#D9E2E8] dark:from-[#264B53] dark:via-[#244951] dark:to-[#1E2B33]',
    hairline: 'border-[#1E2B33]/22 dark:border-[#E08A3C]/32',
  },
  yalak: {
    frame:
      'border-[#DFBE91] dark:border-[#E08A3C]/38 bg-gradient-to-b from-[#FDF3E3] via-[#F9E7CF] to-[#F5DCBB] dark:from-[#264B53] dark:via-[#244951] dark:to-[#1E2B33]',
    hairline: 'border-[#E08A3C]/42 dark:border-[#F0A85E]/30',
  },
  suit: {
    frame:
      'border-[#D5C39E] dark:border-[#345E67] bg-gradient-to-b from-[#F8F1E3] via-[#F0E4CC] to-[#E6D5B4] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26]',
    hairline: 'border-[#A65C1B]/28 dark:border-[#E08A3C]/30',
  },
  shirt: {
    frame:
      'border-[#CBD5DC] dark:border-[#345E67] bg-gradient-to-b from-[#F4F6F8] via-[#E8EDF0] to-[#DCE4E9] dark:from-[#264B53] dark:via-[#244951] dark:to-[#1E2B33]',
    hairline: 'border-[#1E2B33]/24 dark:border-[#E08A3C]/30',
  },
  pants: {
    frame:
      'border-[#D5C39E] dark:border-[#345E67] bg-gradient-to-b from-[#F8F1E3] via-[#F0E4CC] to-[#E6D5B4] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26]',
    hairline: 'border-[#A65C1B]/28 dark:border-[#E08A3C]/30',
  },
  graduation: {
    frame:
      'border-[#DFBE91] dark:border-[#E08A3C]/42 bg-gradient-to-b from-[#FDF3E3] via-[#F9E7CF] to-[#F5DCBB] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26]',
    hairline: 'border-[#E08A3C]/45 dark:border-[#F0A85E]/32',
  },
  combined: {
    frame:
      'border-[#DEC5B2] dark:border-[#B87355]/38 bg-gradient-to-b from-[#F9F2EA] via-[#F1E2D3] to-[#E7D0BA] dark:from-[#2D3A42] dark:via-[#244951] dark:to-[#141E26]',
    hairline: 'border-[#B87355]/30 dark:border-[#E08A3C]/30',
  },
};

export const ArchGarmentShowcaseArt: React.FC<{
  kind: Exclude<GhurzahGarmentKind, 'necktie'>;
  size?: number;
  className?: string;
}> = ({ kind, size = 74, className = '' }) => {
  const height = Math.round(size * 1.12);
  const archTheme = ARCH_SHOWCASE_THEMES[kind];
  return (
    <div
      className={`relative shrink-0 flex items-center justify-center rounded-t-[999px] rounded-b-[16px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[inset_0_1px_0_rgba(227,179,65,0.14)] overflow-hidden ${archTheme.frame} ${className}`}
      style={{ width: size, height }}
      aria-hidden="true"
    >
      {/* Inner gold hairline arch */}
      <span
        className={`pointer-events-none absolute inset-[3.5px] rounded-t-[999px] rounded-b-[12px] border ${archTheme.hairline}`}
      />

      <svg
        viewBox="0 0 72 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-[84%] h-[84%]"
      >
        {kind === 'thobe' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Full-length Saudi thobe silhouette */}
            <path
              d="M28 8L36 11L44 8L57 17L62 46L54 47L50 28L55 76H17L22 28L18 47L10 46L15 17L28 8Z"
              className="fill-[#FFFCF5]/94 dark:fill-[#264B53]/85 stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.9"
            />
            {/* Mandarin collar */}
            <path
              d="M29 7.5C31.5 10 40.5 10 43 7.5V11.5C40.5 14 31.5 14 29 11.5V7.5Z"
              className="fill-[#264B53]/16 dark:fill-[#F0A85E]/22 stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="1.6"
            />
            {/* Long vertical placket (جيبزور) */}
            <path
              d="M36 13.5V39"
              className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="2.1"
            />
            <circle cx="36" cy="19" r="1.2" className="fill-[#1E2B33] dark:fill-[#F0A85E]" />
            <circle cx="36" cy="25" r="1.2" className="fill-[#1E2B33] dark:fill-[#F0A85E]" />
            <circle cx="36" cy="31" r="1.2" className="fill-[#1E2B33] dark:fill-[#F0A85E]" />
            {/* Chest pocket */}
            <path
              d="M41.5 23.5H47.5V31L44.5 33L41.5 31V23.5Z"
              className="stroke-[#264B53]/80 dark:stroke-[#F0A85E]/85"
              strokeWidth="1.4"
            />
            {/* Subtle vertical drape & flared hem stitch */}
            <path
              d="M28 45L25 71M44 45L47 71"
              className="stroke-[#1E2B33]/20 dark:stroke-[#F0A85E]/25"
              strokeWidth="1.1"
            />
            <path
              d="M20.5 72H51.5"
              className="stroke-[#B87355]/65 dark:stroke-[#E08A3C]/70"
              strokeWidth="1.15"
              strokeDasharray="2.5 2.5"
            />
          </g>
        )}

        {kind === 'yalak' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Vest body */}
            <path
              d="M22 14L29 14L36 30L43 14L50 14L56 26L52 38L54 66L36 72L18 66L20 38L16 26L22 14Z"
              className="fill-[#264B53]/14 dark:fill-[#264B53]/85 stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.9"
            />
            {/* Center seam & buttons */}
            <path
              d="M36 30V71"
              className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="1.7"
            />
            <circle cx="36" cy="38" r="1.45" className="fill-[#E08A3C]" />
            <circle cx="36" cy="46" r="1.45" className="fill-[#E08A3C]" />
            <circle cx="36" cy="54" r="1.45" className="fill-[#E08A3C]" />
            <circle cx="36" cy="62" r="1.45" className="fill-[#E08A3C]" />
            {/* Gold trim along V-neck */}
            <path
              d="M28.5 15L36 31.5L43.5 15"
              className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="1.6"
            />
            {/* Welt pockets */}
            <path d="M23 50H31" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.6" />
            <path d="M41 50H49" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.6" />
          </g>
        )}

        {kind === 'suit' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Jacket silhouette */}
            <path
              d="M25 13L36 27L47 13L59 22L63 50L54 52L51 35L52 68H20L21 35L18 52L9 50L13 22L25 13Z"
              className="fill-[#1E2B33]/12 dark:fill-[#264B53]/85 stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.9"
            />
            {/* Lapels */}
            <path
              d="M25 13L30 24L27 27L36 40L45 27L42 24L47 13"
              className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="1.6"
            />
            {/* Tie */}
            <path
              d="M34.5 18H37.5L38 29L36 33L34 29L34.5 18Z"
              className="fill-[#264B53] dark:fill-[#F0A85E]"
            />
            {/* Jacket buttons & pocket square */}
            <circle cx="36" cy="46" r="1.4" className="fill-[#1E2B33] dark:fill-[#F0A85E]" />
            <circle cx="36" cy="54" r="1.4" className="fill-[#1E2B33] dark:fill-[#F0A85E]" />
            <path d="M43 32L46 29L49 32H43Z" className="fill-[#B87355]" />
            <path d="M23 52H31M41 52H49" className="stroke-[#1E2B33]/75 dark:stroke-[#F0A85E]/75" strokeWidth="1.4" />
          </g>
        )}

        {kind === 'shirt' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Short tailored dress shirt body */}
            <path
              d="M25 19L36 25L47 19L58 27L62 49L53 51L50 35L51 58C45 62.5 27 62.5 21 58L22 35L19 51L10 49L14 27L25 19Z"
              className="fill-[#FFFCF5]/94 dark:fill-[#264B53]/85 stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.9"
            />
            {/* Wide spread collar */}
            <path
              d="M25 19L32 29L36 24L40 29L47 19"
              className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="1.7"
            />
            {/* Button placket to curved hem */}
            <path d="M36 25V60" className="stroke-[#264B53]/60 dark:stroke-[#F0A85E]/60" strokeWidth="1.4" />
            <circle cx="36" cy="33" r="1.25" className="fill-[#E08A3C]" />
            <circle cx="36" cy="41.5" r="1.25" className="fill-[#E08A3C]" />
            <circle cx="36" cy="50" r="1.25" className="fill-[#E08A3C]" />
            {/* Cuffs */}
            <path d="M11 45L19 47M61 45L53 47" className="stroke-[#E08A3C]" strokeWidth="1.5" />
          </g>
        )}

        {kind === 'pants' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Trousers */}
            <path
              d="M21 15H51L54 69H41L36 38L31 69H18L21 15Z"
              className="fill-[#1E2B33]/10 dark:fill-[#264B53]/85 stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.9"
            />
            {/* Waistband */}
            <path d="M21 21H51" className="stroke-[#E08A3C] dark:stroke-[#F0A85E]" strokeWidth="1.8" />
            <path d="M28 15V21M36 15V21M44 15V21" className="stroke-[#E08A3C]" strokeWidth="1.5" />
            {/* Center press creases */}
            <path d="M27 25L24.5 64" className="stroke-[#1E2B33]/35 dark:stroke-[#F0A85E]/35" strokeWidth="1.2" strokeDasharray="3 2.5" />
            <path d="M45 25L47.5 64" className="stroke-[#1E2B33]/35 dark:stroke-[#F0A85E]/35" strokeWidth="1.2" strokeDasharray="3 2.5" />
            {/* Side pockets */}
            <path d="M21 23C24 25 25 29 24.5 33" className="stroke-[#1E2B33]/75 dark:stroke-[#F0A85E]/75" strokeWidth="1.3" />
            <path d="M51 23C48 25 47 29 47.5 33" className="stroke-[#1E2B33]/75 dark:stroke-[#F0A85E]/75" strokeWidth="1.3" />
          </g>
        )}

        {kind === 'graduation' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Graduation Mortarboard Cap */}
            <path
              d="M33 11L53 19L33 27L13 19L33 11Z"
              className="fill-[#264B53]/22 dark:fill-[#264B53] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.8"
            />
            <path
              d="M21 23V31C21 34 26.5 36.5 33 36.5C39.5 36.5 45 34 45 31V23"
              className="fill-[#FFFCF5]/90 dark:fill-[#1E2B33] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.7"
            />
            {/* Vivid Gold Tassel */}
            <path
              d="M33 19L48 22V33"
              className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="1.9"
            />
            <circle cx="48" cy="34.5" r="2.3" className="fill-[#E08A3C] dark:fill-[#F0A85E]" />

            {/* Graduation Sash / Robe Shoulder Drape */}
            <path
              d="M17 44L27 40L33 50L39 40L49 44L53 69H13L17 44Z"
              className="fill-[#FFFCF5]/92 dark:fill-[#264B53]/85 stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.8"
            />
            <path
              d="M26 41L24 68M40 41L42 68"
              className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
              strokeWidth="2.5"
            />

            {/* Small Arabian Incense Burner (مبخرة) on bottom-left corner with terracotta ember & gold smoke curl */}
            <g transform="translate(46, 46)">
              {/* Thin gold smoke curl */}
              <path
                d="M11 6C13.5 3.8 9.2 1.8 11.8 -0.5"
                className="stroke-[#E08A3C] dark:stroke-[#F0A85E]"
                strokeWidth="1.4"
              />
              {/* Warm terracotta ember inside cup */}
              <circle cx="11" cy="9.2" r="2" className="fill-[#B87355] dark:fill-[#E07A4A]" />
              {/* Mabkhara top cup */}
              <path
                d="M5 10H17L15 16H7L5 10Z"
                className="fill-[#E08A3C]/35 stroke-[#B87D14] dark:stroke-[#F0A85E]"
                strokeWidth="1.5"
              />
              {/* Stem & Base */}
              <path
                d="M9 16H13L15.5 23H6.5L9 16Z"
                className="fill-[#E08A3C]/28 stroke-[#B87D14] dark:stroke-[#F0A85E]"
                strokeWidth="1.5"
              />
            </g>
          </g>
        )}

        {kind === 'combined' && (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Back Thobe */}
            <path
              d="M20 12L28 15L36 12L44 19L46 37L40 38L39 27L40 68H16L17 27L16 38L10 37L12 19L20 12Z"
              className="fill-[#FFFCF5]/92 dark:fill-[#264B53]/85 stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.8"
            />
            <path d="M28 16V33" className="stroke-[#E08A3C]" strokeWidth="1.8" />
            {/* Front overlapping Yalak / Vest */}
            <path
              d="M38 25L44 25L49 36L54 25L60 25L64 35L61 44L62 68L49 72L36 68L37 44L34 35L38 25Z"
              className="fill-[#B87355]/18 dark:fill-[#264B53] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.8"
            />
            <path d="M49 36V71" className="stroke-[#E08A3C] dark:stroke-[#F0A85E]" strokeWidth="1.6" />
            <circle cx="49" cy="44" r="1.25" className="fill-[#B87355] dark:fill-[#F0A85E]" />
            <circle cx="49" cy="52" r="1.25" className="fill-[#B87355] dark:fill-[#F0A85E]" />
            <circle cx="49" cy="60" r="1.25" className="fill-[#B87355] dark:fill-[#F0A85E]" />
          </g>
        )}
      </svg>
    </div>
  );
};

/* ============================================================================
 * 2. GarmentMiniGlyph (18px – 36px)
 * Crisp inline garment icon for orders lists, follow-up cards, reports,
 * clients, tailor deliveries, search results, and alerts drawer.
 * ========================================================================== */
export const GarmentMiniGlyph: React.FC<{
  kind?: GhurzahGarmentKind;
  order?: Partial<Order> | null;
  size?: number;
  className?: string;
}> = ({ kind, order, size = 22, className = '' }) => {
  const resolvedKind = kind || resolveOrderGarmentKind(order);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {resolvedKind === 'thobe' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M10.5 4.5L14 6.2L17.5 4.5L22.5 8L24 17L20.8 17.7L19.8 12L20.5 24.5H7.5L8.2 12L7.2 17.7L4 17L5.5 8L10.5 4.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            className="fill-current/8"
          />
          <path d="M14 6.5V14.5" stroke="#E08A3C" strokeWidth="1.6" />
          <path d="M16.5 10.5H18.8V13.2L17.65 14L16.5 13.2V10.5Z" stroke="currentColor" strokeWidth="1.1" />
        </g>
      )}
      {resolvedKind === 'yalak' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M8.5 5H11.5L14 11.5L16.5 5H19.5L22 10L20.5 14.5L21 23L14 25L7 23L7.5 14.5L6 10L8.5 5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            className="fill-current/10"
          />
          <path d="M14 11.5V24.5" stroke="#E08A3C" strokeWidth="1.5" />
          <circle cx="14" cy="15.5" r="0.9" fill="#E08A3C" />
          <circle cx="14" cy="19.5" r="0.9" fill="#E08A3C" />
        </g>
      )}
      {resolvedKind === 'suit' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M9.5 4.5L14 10.5L18.5 4.5L23 8L24.2 18.5L21 19.2L20 13L20.5 24H7.5L8 13L7 19.2L3.8 18.5L5 8L9.5 4.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            className="fill-current/10"
          />
          <path d="M9.5 4.5L11.8 9.5L14 14.5L16.2 9.5L18.5 4.5" stroke="#E08A3C" strokeWidth="1.4" />
          <circle cx="14" cy="18" r="0.9" fill="#E08A3C" />
        </g>
      )}
      {resolvedKind === 'shirt' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M10 5L14 7.5L18 5L22.5 8.5L24 18L20.8 18.6L19.8 12.5L20 23.5H8L8.2 12.5L7.2 18.6L4 18L5.5 8.5L10 5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            className="fill-current/8"
          />
          <path d="M10 5L12.8 9L14 7.5L15.2 9L18 5" stroke="#E08A3C" strokeWidth="1.4" />
          <path d="M14 8V23" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
        </g>
      )}
      {resolvedKind === 'pants' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M8.2 5H19.8L21 24H16.2L14 13.5L11.8 24H7L8.2 5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            className="fill-current/10"
          />
          <path d="M8.2 7.8H19.8" stroke="#E08A3C" strokeWidth="1.5" />
        </g>
      )}
      {resolvedKind === 'graduation' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M14 5L24 9.5L14 14L4 9.5L14 5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            className="fill-current/12"
          />
          <path
            d="M8.5 11.8V16.8C8.5 18.4 11 19.8 14 19.8C17 19.8 19.5 18.4 19.5 16.8V11.8"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M14 9.5L21.5 11.5V19.5" stroke="#E08A3C" strokeWidth="1.6" />
          <circle cx="21.5" cy="20.8" r="1.4" fill="#E08A3C" />
        </g>
      )}
      {resolvedKind === 'combined' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M7.5 5L11 6.5L14.5 5L17.5 8V23H4.5V8L7.5 5Z"
            stroke="currentColor"
            strokeWidth="1.5"
            className="fill-current/8"
          />
          <path
            d="M14.5 10H17L19 14L21 10H23.5L24.5 14V23.5L19 25L13.5 23.5V14L14.5 10Z"
            stroke="#E08A3C"
            strokeWidth="1.5"
            className="fill-[#E08A3C]/12"
          />
        </g>
      )}
      {resolvedKind === 'necktie' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M11.5 4.5H16.5L15.6 8.5H12.4L11.5 4.5Z"
            stroke="#E08A3C"
            strokeWidth="1.6"
            className="fill-[#E08A3C]/18"
          />
          <path
            d="M12.4 8.5H15.6L17.2 20.5L14 24.5L10.8 20.5L12.4 8.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            className="fill-current/10"
          />
        </g>
      )}
    </svg>
  );
};

/* ============================================================================
 * 3. Dashboard Accents: NeedleStitchAccent, GoldScaleAccent, StitchSeparatorBand
 * ========================================================================== */
export const NeedleStitchAccent: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 116 18"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`h-[16px] w-[108px] shrink-0 ${className}`}
    aria-hidden="true"
  >
    {/* Dashed gold stitch line */}
    <path
      d="M4 11H82"
      stroke="#E08A3C"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeDasharray="4.5 4"
      strokeOpacity="0.88"
    />
    {/* Thread curve */}
    <path
      d="M82 11C88 11 90 6.5 96 6.5"
      stroke="#E08A3C"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    {/* Slender tailoring needle (~28px) */}
    <path
      d="M92 14.5L111.5 3.5"
      className="stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <ellipse
      cx="108.4"
      cy="5.2"
      rx="1.1"
      ry="2.2"
      transform="rotate(60 108.4 5.2)"
      className="fill-[#FBF6EB] dark:fill-[#15242B] stroke-[#E08A3C]"
      strokeWidth="0.9"
    />
  </svg>
);

export const GoldScaleAccent: React.FC<{
  variant?: 'collected' | 'remaining';
  className?: string;
}> = ({ variant = 'collected', className = '' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-6 h-6 shrink-0 ${className}`}
    aria-hidden="true"
  >
    {variant === 'collected' ? (
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Luxury gold coin / emblem */}
        <circle cx="14" cy="14" r="10.5" stroke="#E08A3C" strokeWidth="1.75" className="fill-[#E08A3C]/10" />
        <circle cx="14" cy="14" r="7.5" stroke="#E08A3C" strokeWidth="1" strokeDasharray="2 2" strokeOpacity="0.7" />
        <path d="M10.5 14.2L13 16.7L18 11.5" stroke="#E08A3C" strokeWidth="1.9" />
      </g>
    ) : (
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Balanced golden scale */}
        <path d="M14 5V22M9 22H19" stroke="#E08A3C" strokeWidth="1.75" />
        <path d="M6.5 9.5L21.5 8" stroke="#E08A3C" strokeWidth="1.6" />
        <path d="M6.5 9.5L4.5 15.5H8.5L6.5 9.5Z" stroke="#E08A3C" strokeWidth="1.4" className="fill-[#E08A3C]/14" />
        <path d="M21.5 8L19.5 14H23.5L21.5 8Z" stroke="#E08A3C" strokeWidth="1.4" className="fill-[#E08A3C]/14" />
      </g>
    )}
  </svg>
);

export const StitchSeparatorBand: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`w-full h-[10px] flex items-center justify-center overflow-hidden select-none pointer-events-none ${className}`}
    aria-hidden="true"
  >
    <svg
      width="100%"
      height="8"
      viewBox="0 0 600 8"
      preserveAspectRatio="none"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-[8px]"
    >
      <line
        x1="0"
        y1="4"
        x2="600"
        y2="4"
        stroke="#E08A3C"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeDasharray="7 5"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

/* ============================================================================
 * 4. Sales Invoice Stamp («مسدد» / «متبقٍّ» / «جزئي») & Stitch Divider
 * ========================================================================== */
export const InvoiceStatusStamp: React.FC<{
  status: 'paid' | 'partial' | 'unpaid' | 'cancelled';
  className?: string;
}> = ({ status, className = '' }) => {
  const cfg =
    status === 'paid'
      ? {
          label: 'مُسـدّد',
          sub: 'خالص',
          color: '#176B4A',
          darkColor: '#5CD6A0',
          tint: 'rgba(23,107,74,0.08)',
        }
      : status === 'partial'
        ? {
            label: 'دفعة جزئية',
            sub: 'جزئي',
            color: '#B5771C',
            darkColor: '#EFC06B',
            tint: 'rgba(181,119,28,0.09)',
          }
        : status === 'cancelled'
          ? {
              label: 'ملغية',
              sub: 'ملغى',
              color: '#8E323C',
              darkColor: '#EA8D96',
              tint: 'rgba(142,50,60,0.08)',
            }
          : {
              label: 'مُتبقٍّ',
              sub: 'مستحق',
              color: '#9A4322',
              darkColor: '#F09D78',
              tint: 'rgba(154,67,34,0.09)',
            };

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 select-none -rotate-[9deg] ${className}`}
      aria-label={cfg.label}
    >
      <svg
        width="54"
        height="54"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-[46px] h-[46px] sm:w-[50px] sm:h-[50px]"
      >
        <circle
          cx="32"
          cy="32"
          r="28.5"
          fill={cfg.tint}
          stroke={cfg.color}
          className="dark:stroke-current"
          strokeWidth="2.1"
          strokeDasharray="10 2.5 18 2"
        />
        <circle
          cx="32"
          cy="32"
          r="23.5"
          stroke={cfg.color}
          strokeOpacity="0.65"
          strokeWidth="1.15"
        />
        <path
          d="M12 24H52M12 40H52"
          stroke={cfg.color}
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <text
          x="32"
          y="35.5"
          textAnchor="middle"
          fill={cfg.color}
          fontSize="12"
          fontWeight="900"
          fontFamily="Cairo, sans-serif"
        >
          {cfg.label}
        </text>
        <text
          x="32"
          y="18.5"
          textAnchor="middle"
          fill={cfg.color}
          fillOpacity="0.72"
          fontSize="6.5"
          fontWeight="800"
          letterSpacing="1.2"
        >
          {cfg.sub}
        </text>
      </svg>
    </span>
  );
};

/* ============================================================================
 * 5. DynamicFabricRollMeterSVG (Inventory)
 * Mini fabric bolt/roll SVG whose diameter dynamically scales with stock ratio
 * ========================================================================== */
export const DynamicFabricRollMeterSVG: React.FC<{
  quantity: number;
  minAlertThreshold: number;
  colorHex?: string;
  size?: number;
  className?: string;
}> = ({ quantity, minAlertThreshold, colorHex = '#1E2B33', size = 34, className = '' }) => {
  // Reference full bolt ~ max(minAlertThreshold * 4, 24)
  const fullCapacity = Math.max((minAlertThreshold || 5) * 4, 24);
  const ratio = Math.max(0.14, Math.min(1, quantity / fullCapacity));
  // Radius scales smoothly from 5.5px (nearly empty) to 13px (full roll)
  const outerR = Number((5.5 + ratio * 7.5).toFixed(2));
  const midR = Number((3.6 + ratio * 4.8).toFixed(2));
  const coreR = 2.6;
  const strokeAccent =
    quantity <= 0
      ? '#B43C46'
      : quantity <= minAlertThreshold
        ? '#C47B2B'
        : '#E08A3C';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Subtle loose tail of fabric */}
      <path
        d={`M${16 + outerR - 1} ${16 + outerR * 0.45} L29 ${16 + outerR * 0.45}`}
        stroke={strokeAccent}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeDasharray="2.2 2"
      />
      {/* Outer cloth thickness */}
      <circle
        cx="15"
        cy="16"
        r={outerR}
        fill={colorHex}
        fillOpacity="0.22"
        stroke={strokeAccent}
        strokeWidth="1.7"
      />
      {/* Mid rolled layer */}
      {ratio > 0.32 && (
        <circle
          cx="15"
          cy="16"
          r={midR}
          stroke={strokeAccent}
          strokeOpacity="0.55"
          strokeWidth="1.05"
          strokeDasharray="5 2.5"
        />
      )}
      {/* Cardboard roll core */}
      <circle
        cx="15"
        cy="16"
        r={coreR}
        className="fill-[#FAF5EA] dark:fill-[#1E2B33]"
        stroke={strokeAccent}
        strokeWidth="1.35"
      />
    </svg>
  );
};

/* ============================================================================
 * 6. DashboardThemeMiniPreview (Settings Light / Dark / System cards)
 * Instant-load (<3KB) retina-sharp miniature preview of the real Ghurzah UI
 * ========================================================================== */
export const DashboardThemeMiniPreview: React.FC<{
  mode: 'light' | 'dark' | 'system';
  className?: string;
}> = ({ mode, className = '' }) => {
  const renderPanel = (theme: 'light' | 'dark', clipId?: string) => {
    const isDark = theme === 'dark';
    const bg = isDark ? '#141E26' : '#FBF3E2';
    const headerBg = isDark ? '#244951' : '#FFFCF5';
    const cardBg = isDark ? '#244951' : '#FFFCF5';
    const border = isDark ? '#345E67' : '#DECDA6';
    const textStrong = isDark ? '#F5ECD7' : '#1E2B33';
    const textMuted = isDark ? '#A9B7C0' : '#6F6046';
    const heroGrad = isDark ? '#141E26' : '#1E2B33';

    return (
      <g clipPath={clipId ? `url(#${clipId})` : undefined}>
        {/* Canvas */}
        <rect x="0" y="0" width="180" height="106" fill={bg} />
        {/* Top bar */}
        <rect x="0" y="0" width="180" height="14" fill={headerBg} />
        <line x1="0" y1="14" x2="180" y2="14" stroke={border} strokeWidth="0.8" />
        {/* Brand mark (RTL right) */}
        <rect x="148" y="4.5" width="22" height="5" rx="2.5" fill="#264B53" />
        <circle cx="141" cy="7" r="2.2" fill="#E08A3C" />
        {/* Left header icons */}
        <circle cx="13" cy="7" r="2.5" fill={border} />
        <circle cx="22" cy="7" r="2.5" fill={border} />

        {/* Deep Petrol Hero Card */}
        <rect x="10" y="20" width="160" height="32" rx="7" fill={heroGrad} />
        <rect x="12" y="22" width="156" height="28" rx="5.5" stroke="#E08A3C" strokeOpacity="0.45" strokeWidth="0.7" />
        {/* Hero Title & Subtitle on right (RTL) */}
        <rect x="102" y="27" width="58" height="5.5" rx="2.5" fill="#FFFCF5" fillOpacity="0.94" />
        <rect x="118" y="36" width="42" height="3.2" rx="1.6" fill="#F0A85E" fillOpacity="0.85" />
        {/* Gold primary CTA on left */}
        <rect x="18" y="29" width="38" height="13" rx="4" fill="#E08A3C" />
        <rect x="24" y="34" width="26" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.95" />
        {/* Secondary petrol CTA */}
        <rect x="60" y="29" width="28" height="13" rx="4" fill="#264B53" stroke="#F0A85E" strokeOpacity="0.55" strokeWidth="0.6" />

        {/* 4 KPI Cards Row */}
        {[0, 1, 2, 3].map((idx) => {
          const x = 10 + idx * 41.2;
          const badgeColors = ['#C94F42', '#336B87', '#E08A3C', '#264B53'];
          return (
            <g key={idx}>
              <rect x={x} y="58" width="36.5" height="24" rx="5.5" fill={cardBg} stroke={border} strokeWidth="0.8" />
              <rect x={x + 25} y="62.5" width="7.5" height="7.5" rx="2.2" fill={badgeColors[idx]} />
              <rect x={x + 6} y="64" width="14" height="5" rx="2" fill={textStrong} />
              <rect x={x + 6} y="73.5" width="24" height="2.6" rx="1.3" fill={textMuted} fillOpacity="0.6" />
            </g>
          );
        })}

        {/* Bottom Orders Strip */}
        <rect x="10" y="87" width="160" height="13" rx="4.5" fill={cardBg} stroke={border} strokeWidth="0.8" />
        <rect x="122" y="91.5" width="40" height="4" rx="2" fill={textStrong} fillOpacity="0.8" />
        <rect x="18" y="91.5" width="24" height="4" rx="2" fill="#B87355" fillOpacity="0.85" />
      </g>
    );
  };

  return (
    <div
      className={`w-full overflow-hidden rounded-xl border border-[#DECDA6] dark:border-[#345E67] shadow-xs ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 180 106"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto block"
      >
        {mode === 'system' ? (
          <>
            <defs>
              <clipPath id="ghurzah-mini-light-half">
                <rect x="90" y="0" width="90" height="106" />
              </clipPath>
              <clipPath id="ghurzah-mini-dark-half">
                <rect x="0" y="0" width="90" height="106" />
              </clipPath>
            </defs>
            {renderPanel('light', 'ghurzah-mini-light-half')}
            {renderPanel('dark', 'ghurzah-mini-dark-half')}
            <line x1="90" y1="0" x2="90" y2="106" stroke="#E08A3C" strokeWidth="1.2" strokeDasharray="3 2" />
          </>
        ) : (
          renderPanel(mode)
        )}
      </svg>
    </div>
  );
};

/* ============================================================================
 * 7. ShopLogoArchFrame (Settings Storefront Arch around shop logo & name)
 * ========================================================================== */
export const ShopLogoArchFrame: React.FC<{
  shopName: string;
  logoUrl?: string;
  city?: string;
  className?: string;
}> = ({ shopName, logoUrl, city, className = '' }) => {
  const initial = (shopName || 'غ').trim().charAt(0) || 'غ';
  return (
    <div
      className={`relative flex flex-col items-center justify-center text-center px-5 pt-6 pb-5 rounded-t-[110px] rounded-b-[22px] border border-[#E08A3C]/65 dark:border-[#F0A85E]/35 bg-gradient-to-b from-[#FFFCF5] via-[#FBF3E2] to-[#EAD9B8] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26] shadow-[0_10px_26px_-12px_rgba(30,43,51,0.22)] overflow-hidden ${className}`}
    >
      {/* Inner delicate gold storefront arch */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[6px] rounded-t-[104px] rounded-b-[16px] border border-[#E08A3C]/45 dark:border-[#F0A85E]/25"
      />
      {/* Subtle top finial */}
      <svg
        width="36"
        height="14"
        viewBox="0 0 36 14"
        fill="none"
        className="relative z-10 mb-2 text-[#E08A3C]"
        aria-hidden="true"
      >
        <path d="M2 11C9 11 13 6 18 2C23 6 27 11 34 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="18" cy="8.5" r="2" fill="#B87355" />
      </svg>

      {/* Logo / Monogram */}
      <div className="relative z-10 w-16 h-16 rounded-full border-2 border-[#E08A3C] bg-gradient-to-b from-[#264B53] to-[#1E2B33] flex items-center justify-center shadow-md overflow-hidden mb-2.5">
        {logoUrl ? (
          <img
            src={logoUrl}
            alt={shopName}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-2xl font-black text-[#F0A85E] select-none">{initial}</span>
        )}
      </div>

      <h3 className="relative z-10 text-base sm:text-lg font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
        {shopName}
      </h3>
      {city && (
        <p className="relative z-10 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
          {city}
        </p>
      )}
    </div>
  );
};

/* ============================================================================
 * 8. CombinedPairMiniPreview (~120px)
 * Shows selected pieces side-by-side in Combined Order modal, tinted live
 * ========================================================================== */
export const CombinedPairMiniPreview: React.FC<{
  pieces: Array<{ kind: 'thobe' | 'yalak' | 'suit' | 'shirt' | 'pants'; label: string; colorHex?: string }>;
  className?: string;
}> = ({ pieces, className = '' }) => {
  return (
    <div
      className={`relative rounded-2xl border border-[#DECDA6] dark:border-[#F0A85E]/30 bg-gradient-to-b from-[#FBF3E2] to-[#EAD9B8] dark:from-[#264B53] dark:to-[#141E26] px-4 py-3 flex flex-col items-center justify-center overflow-hidden ${className}`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[5px] rounded-[13px] border border-[#E08A3C]/24"
      />
      <div className="relative z-10 flex items-end justify-center gap-4 sm:gap-6">
        {pieces.map((p, idx) => {
          const fill = p.colorHex || (p.kind === 'thobe' ? '#FFFCF5' : '#264B53');
          const isLight =
            /^#([fFeEdD][0-9a-fA-F]){3}/.test(fill) || fill.toLowerCase() === '#ffffff';
          const stroke = isLight ? '#1E2B33' : '#F0A85E';

          return (
            <div key={`${p.kind}-${idx}`} className="flex flex-col items-center gap-1">
              <div className="w-[74px] h-[94px] rounded-t-[38px] rounded-b-[12px] border border-[#E08A3C]/50 bg-[#FFFCF5]/90 dark:bg-[#244951]/85 flex items-center justify-center shadow-xs">
                <svg viewBox="0 0 68 80" fill="none" className="w-[62px] h-[74px]" aria-hidden="true">
                  {p.kind === 'thobe' && (
                    <g strokeLinecap="round" strokeLinejoin="round">
                      <path
                        d="M25 11L34 15L43 11L55 20L59 44L51 46L48 30L50 72H18L20 30L17 46L9 44L13 20L25 11Z"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth="1.8"
                      />
                      <path d="M34 15V35" stroke="#E08A3C" strokeWidth="1.8" />
                      <path d="M39 25H45V32L42 34L39 32V25Z" stroke={stroke} strokeOpacity="0.65" strokeWidth="1.2" />
                    </g>
                  )}
                  {p.kind === 'yalak' && (
                    <g strokeLinecap="round" strokeLinejoin="round">
                      <path
                        d="M21 15H28L34 30L40 15H47L53 27L49 38L51 66L34 71L17 66L19 38L15 27L21 15Z"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth="1.8"
                      />
                      <path d="M34 30V70" stroke="#E08A3C" strokeWidth="1.6" />
                      <circle cx="34" cy="40" r="1.4" fill="#E08A3C" />
                      <circle cx="34" cy="50" r="1.4" fill="#E08A3C" />
                      <circle cx="34" cy="60" r="1.4" fill="#E08A3C" />
                    </g>
                  )}
                  {p.kind === 'suit' && (
                    <g strokeLinecap="round" strokeLinejoin="round">
                      <path
                        d="M23 13L34 26L45 13L56 21L60 49L51 51L48 34L49 68H19L20 34L17 51L8 49L12 21L23 13Z"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth="1.8"
                      />
                      <path d="M23 13L28 24L34 37L40 24L45 13" stroke="#E08A3C" strokeWidth="1.5" />
                    </g>
                  )}
                  {p.kind === 'shirt' && (
                    <g strokeLinecap="round" strokeLinejoin="round">
                      <path
                        d="M24 14L34 19L44 14L55 22L59 47L50 49L47 33L48 66H20L21 33L18 49L9 47L13 22L24 14Z"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth="1.8"
                      />
                      <path d="M24 14L31 22L34 18.5L37 22L44 14" stroke="#E08A3C" strokeWidth="1.5" />
                      <path d="M34 19V65" stroke={stroke} strokeOpacity="0.45" strokeWidth="1.3" />
                    </g>
                  )}
                  {p.kind === 'pants' && (
                    <g strokeLinecap="round" strokeLinejoin="round">
                      <path
                        d="M20 15H48L51 69H39L34 38L29 69H17L20 15Z"
                        fill={fill}
                        stroke={stroke}
                        strokeWidth="1.8"
                      />
                      <path d="M20 21H48" stroke="#E08A3C" strokeWidth="1.6" />
                    </g>
                  )}
                </svg>
              </div>
              <span className="text-[11px] font-bold text-[#345E67] dark:text-[#DCE5EB]">
                {p.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
 * 9. Supporting Screen Branded SVGs
 * ========================================================================== */

/** ~40px gold arch containing fabric-roll / atelier shop icon (Suppliers) */
export const SupplierArchEmblem: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`w-10 h-11 shrink-0 rounded-t-full rounded-b-lg border border-[#E08A3C]/60 bg-gradient-to-b from-[#FFFCF5] to-[#EAD9B8] dark:from-[#264B53] dark:to-[#141E26] flex items-center justify-center shadow-2xs ${className}`}
    aria-hidden="true"
  >
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
      {/* Fabric roll cylinder */}
      <ellipse cx="14" cy="9" rx="7.5" ry="3.2" stroke="#E08A3C" strokeWidth="1.6" className="fill-[#E08A3C]/18" />
      <ellipse cx="14" cy="9" rx="2.6" ry="1.1" stroke="#1E2B33" className="dark:stroke-[#F0A85E]" strokeWidth="1.2" />
      <path
        d="M6.5 9V19.5C6.5 21.3 9.9 22.7 14 22.7C18.1 22.7 21.5 21.3 21.5 19.5V9"
        stroke="#1E2B33"
        className="dark:stroke-[#F0A85E]"
        strokeWidth="1.6"
      />
      <path d="M10.5 15.5H17.5" stroke="#B87355" strokeWidth="1.35" strokeDasharray="2.5 2" strokeLinecap="round" />
    </svg>
  </div>
);

/** Small tailor measuring tape icon beside client measurements */
export const MeasuringTapeMiniSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <circle cx="9.5" cy="11.5" r="6" stroke="#E08A3C" strokeWidth="1.7" className="fill-[#E08A3C]/15" />
    <circle cx="9.5" cy="11.5" r="2.2" stroke="#1E2B33" className="dark:stroke-[#F0A85E]" strokeWidth="1.4" />
    <path d="M9.5 17.5H20.5" stroke="#E08A3C" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M13 17.5V15.3M16 17.5V15.8M19 17.5V15.3" stroke="#1E2B33" className="dark:stroke-[#F0A85E]" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

/** ~120px garment on wooden hanger + gold return arrow & thread (Returns Empty State) */
export const ReturnsHangerSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="124"
    height="114"
    viewBox="0 0 124 114"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`mx-auto ${className}`}
    aria-hidden="true"
  >
    {/* Creamy arch backdrop */}
    <path
      d="M24 54C24 31.9 41.9 14 64 14C86.1 14 104 31.9 104 54V98C104 102.4 100.4 106 96 106H32C27.6 106 24 102.4 24 98V54Z"
      className="fill-[#FBF3E2] dark:fill-[#244951] stroke-[#DECDA6] dark:stroke-[#F0A85E]/35"
      strokeWidth="1.5"
    />
    {/* Hanger hook */}
    <path
      d="M64 26C64 22.8 66.6 20.5 69.5 21.3C71.5 21.9 72.5 24 71.5 25.8C70.7 27.3 67.5 28.5 64 30.2V34"
      stroke="#E08A3C"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    {/* Hanger shoulders */}
    <path
      d="M64 34L40 46.5C38.2 47.4 38.8 50 40.9 50H87.1C89.2 50 89.8 47.4 88 46.5L64 34Z"
      className="fill-[#E08A3C]/22 stroke-[#E08A3C]"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    {/* Draped garment */}
    <path
      d="M44 50H84L87 94H41L44 50Z"
      className="fill-[#FFFCF5] dark:fill-[#264B53] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M64 50V71" stroke="#E08A3C" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M47 88H81" stroke="#B87355" strokeOpacity="0.65" strokeWidth="1.2" strokeDasharray="3.5 3" />
    {/* Graceful curved terracotta return arrow & thread */}
    <path
      d="M99 44C109 53 108 72 95 81"
      stroke="#B87355"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeDasharray="4 3"
    />
    <path
      d="M99.5 74.5L94 81.5L102.5 83"
      stroke="#B87355"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** ~72px subtle gold scale & ledger watermark for Accounts KPI strip center gap */
export const AccountsScaleWatermarkSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="72"
    height="64"
    viewBox="0 0 72 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`pointer-events-none select-none opacity-25 dark:opacity-20 ${className}`}
    aria-hidden="true"
  >
    <path d="M36 10V52M22 52H50" stroke="#E08A3C" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M14 18H58" stroke="#E08A3C" strokeWidth="2" strokeLinecap="round" />
    <path d="M14 18L7 34H21L14 18Z" stroke="#E08A3C" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M58 18L51 34H65L58 18Z" stroke="#E08A3C" strokeWidth="1.7" strokeLinejoin="round" />
    <circle cx="36" cy="10" r="3" fill="#E08A3C" />
    <path d="M26 46H46" stroke="#E08A3C" strokeWidth="1.3" strokeDasharray="3 3" strokeLinecap="round" />
  </svg>
);

/** Magnifying glass over cloth & shears (Unified Search Empty State) */
export const SearchNoResultsSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="92"
    height="84"
    viewBox="0 0 92 84"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`mx-auto ${className}`}
    aria-hidden="true"
  >
    {/* Draped cloth square */}
    <rect
      x="14"
      y="16"
      width="52"
      height="46"
      rx="10"
      className="fill-[#FAF5EA] dark:fill-[#15262E] stroke-[#DFD2B8] dark:stroke-[#2E4652]"
      strokeWidth="1.6"
    />
    <path
      d="M22 28H58M22 36H48M22 44H40"
      stroke="#E08A3C"
      strokeOpacity="0.45"
      strokeWidth="1.5"
      strokeDasharray="4 3"
      strokeLinecap="round"
    />
    {/* Tiny tailor shears accent */}
    <circle cx="28" cy="52" r="3.2" stroke="#1E2B33" className="dark:stroke-[#A9B7C0]" strokeWidth="1.4" />
    <circle cx="37" cy="52" r="3.2" stroke="#1E2B33" className="dark:stroke-[#A9B7C0]" strokeWidth="1.4" />
    <path d="M30 49.5L40 40M35 49.5L25 40" stroke="#1E2B33" className="dark:stroke-[#A9B7C0]" strokeWidth="1.4" strokeLinecap="round" />
    {/* Magnifying glass */}
    <circle
      cx="58"
      cy="46"
      r="16"
      className="fill-white/90 dark:fill-[#141E26]/95 stroke-[#E08A3C]"
      strokeWidth="2.2"
    />
    <path d="M70 58L80 68" stroke="#E08A3C" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M52 46H64" stroke="#1E2B33" className="dark:stroke-[#F0A85E]" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.5" />
  </svg>
);

/** Unified branded empty/loading inline SVG (Needle & thread or Shears & fabric) */
export const AtelierBrandLoaderSVG: React.FC<{
  variant?: 'needle' | 'shears';
  size?: number;
  className?: string;
}> = ({ variant = 'needle', size = 64, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 72 72"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`mx-auto ${className}`}
    aria-hidden="true"
  >
    <path
      d="M14 35C14 21.7 24.7 11 38 11C51.3 11 62 21.7 62 35V56C62 59.3 59.3 62 56 62H20C16.7 62 14 59.3 14 56V35Z"
      className="fill-[#FAF5EA] dark:fill-[#132429] stroke-[#DFD2B8] dark:stroke-[#E08A3C]/30"
      strokeWidth="1.5"
    />
    {variant === 'needle' ? (
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Flowing gold stitch */}
        <path
          d="M21 47C27 42 32 51 39 46C45 42 49 45 53 42"
          stroke="#E08A3C"
          strokeWidth="1.9"
          strokeDasharray="4 3.5"
        />
        {/* Slender needle */}
        <path
          d="M28 41L50 22"
          className="stroke-[#1E2B33] dark:stroke-[#F0A85E]"
          strokeWidth="2.4"
        />
        <ellipse
          cx="46.5"
          cy="25"
          rx="1.2"
          ry="2.6"
          transform="rotate(49 46.5 25)"
          className="fill-[#FAF5EA] dark:fill-[#141E26] stroke-[#E08A3C]"
          strokeWidth="1"
        />
      </g>
    ) : (
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Folded cloth + tailor shears */}
        <path
          d="M22 44H54V54H22V44Z"
          className="fill-white/80 dark:fill-[#1E2B33] stroke-[#1E2B33]/65 dark:stroke-[#F0A85E]/65"
          strokeWidth="1.5"
        />
        <circle cx="30" cy="39" r="4.5" stroke="#E08A3C" strokeWidth="1.8" />
        <circle cx="44" cy="39" r="4.5" stroke="#E08A3C" strokeWidth="1.8" />
        <path
          d="M33 35.5L47 21M41 35.5L27 21"
          className="stroke-[#1E2B33] dark:stroke-[#F0A85E]"
          strokeWidth="2"
        />
      </g>
    )}
  </svg>
);

/** Graduation cap + incense burner accent for Graduation section & studio */
export const GradIncenseAccentSVG: React.FC<{ size?: number; className?: string }> = ({
  size = 44,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    {/* Cap */}
    <path
      d="M20 10L34 16L20 22L6 16L20 10Z"
      className="fill-[#1E2B33]/15 dark:fill-[#264B53] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path
      d="M11 19V25C11 27.3 15 29 20 29C25 29 29 27.3 29 25V19"
      className="stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path d="M20 16L31 18.5V27" stroke="#E08A3C" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="31" cy="28.3" r="1.7" fill="#E08A3C" />

    {/* Incense Burner (مبخرة) */}
    <path
      d="M38.5 23C40.5 21 37 19 39.2 17"
      stroke="#E08A3C"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
    <path
      d="M33 27H44L42.2 32.5H34.8L33 27Z"
      className="fill-[#E08A3C]/20 stroke-[#E08A3C]"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path
      d="M36.5 32.5H40.5L42.5 39H34.5L36.5 32.5Z"
      className="fill-[#E08A3C]/16 stroke-[#E08A3C]"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

/** Miniature SVG collar/cuff/pocket thumbnails for Shirt & Yalak controls */
export const TailoringDetailThumbSVG: React.FC<{
  kind: 'collar_spread' | 'collar_mandarin' | 'collar_buttondown' | 'cuff_single' | 'cuff_french' | 'yalak_vneck' | 'yalak_round' | 'yalak_pocket' | 'yalak_double';
  className?: string;
}> = ({ kind, className = '' }) => (
  <svg
    width="26"
    height="22"
    viewBox="0 0 28 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    {kind === 'collar_spread' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 6L11 16L14 11L17 16L24 6" stroke="currentColor" strokeWidth="1.7" />
        <path d="M7 5C10 7.5 18 7.5 21 5" stroke="#E08A3C" strokeWidth="1.4" />
      </g>
    )}
    {kind === 'collar_mandarin' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 8C10 10.5 18 10.5 21 8V13.5C18 16 10 16 7 13.5V8Z" stroke="currentColor" strokeWidth="1.7" />
        <circle cx="14" cy="13" r="1.2" fill="#E08A3C" />
      </g>
    )}
    {kind === 'collar_buttondown' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 6L10.5 17L14 11L17.5 17L23 6" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="10.2" cy="14.5" r="1.1" fill="#E08A3C" />
        <circle cx="17.8" cy="14.5" r="1.1" fill="#E08A3C" />
      </g>
    )}
    {kind === 'cuff_single' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <rect x="6" y="6" width="16" height="12" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="18" cy="12" r="1.4" fill="#E08A3C" />
      </g>
    )}
    {kind === 'cuff_french' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <rect x="5" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
        <path d="M5 10.5H23" stroke="#E08A3C" strokeWidth="1.3" strokeDasharray="2.5 2" />
        <circle cx="17" cy="14.5" r="1.5" fill="#E08A3C" />
      </g>
    )}
    {kind === 'yalak_vneck' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 5H10L14 16L18 5H23" stroke="currentColor" strokeWidth="1.7" />
        <path d="M14 16V21" stroke="#E08A3C" strokeWidth="1.5" />
      </g>
    )}
    {kind === 'yalak_round' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 6C8 14 20 14 22 6" stroke="currentColor" strokeWidth="1.7" />
        <path d="M14 12V21" stroke="#E08A3C" strokeWidth="1.5" />
      </g>
    )}
    {kind === 'yalak_pocket' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 9H23" stroke="currentColor" strokeWidth="1.8" />
        <path d="M7 9V16C7 17.2 8 18 9.2 18H18.8C20 18 21 17.2 21 16V9" stroke="#E08A3C" strokeWidth="1.4" />
      </g>
    )}
    {kind === 'yalak_double' && (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 5L14 14L22 5" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="11" cy="14.5" r="1.2" fill="#E08A3C" />
        <circle cx="17" cy="14.5" r="1.2" fill="#E08A3C" />
        <circle cx="11" cy="19" r="1.2" fill="#E08A3C" />
        <circle cx="17" cy="19" r="1.2" fill="#E08A3C" />
      </g>
    )}
  </svg>
);

/* ============================================================================
 * 10. Round 2 Bespoke Inline SVG Art (Light <5KB each, zero network fetch)
 * ========================================================================== */

/** 3 Arabic thobes of varying heights (father + 2 sons) for Family Orders empty state */
export const FamilyThreeThobesSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="124"
    height="96"
    viewBox="0 0 124 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`mx-auto ${className}`}
    aria-hidden="true"
  >
    {/* Creamy arch backdrop */}
    <path
      d="M14 52C14 25.5 35.5 6 62 6C88.5 6 110 25.5 110 52V84C110 87.3 107.3 90 104 90H20C16.7 90 14 87.3 14 84V52Z"
      className="fill-[#FAF5EA] dark:fill-[#132428] stroke-[#DFD2B8] dark:stroke-[#E08A3C]/30"
      strokeWidth="1.4"
    />
    <path
      d="M22 83H102"
      stroke="#E08A3C"
      strokeOpacity="0.4"
      strokeWidth="1.2"
      strokeDasharray="3.5 3"
      strokeLinecap="round"
    />

    {/* Left Son Thobe (medium) */}
    <g strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M31 35L36.5 38L42 35L49 41L51 58L46.5 59.5L44.5 48L45.5 81H27.5L28.5 48L26.5 59.5L22 58L24 41L31 35Z"
        className="fill-white dark:fill-[#244951] stroke-[#1E2B33] dark:stroke-[#A9B7C0]"
        strokeWidth="1.5"
      />
      <path d="M36.5 38V51" stroke="#E08A3C" strokeWidth="1.4" />
    </g>

    {/* Right Youngest Son Thobe (compact) */}
    <g strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M84 44L88.5 46.5L93 44L99 49L100.5 63L96.5 64.2L95 55L96 81H81L82 55L80.5 64.2L76.5 63L78 49L84 44Z"
        className="fill-white dark:fill-[#244951] stroke-[#1E2B33] dark:stroke-[#A9B7C0]"
        strokeWidth="1.5"
      />
      <path d="M88.5 46.5V57" stroke="#E08A3C" strokeWidth="1.35" />
    </g>

    {/* Center Father Thobe (tallest & prominent petrol/gold) */}
    <g strokeLinecap="round" strokeLinejoin="round">
      <path
        d="M55 20L62 24L69 20L78.5 27.5L81.5 51L75.5 52.5L73 37L74.5 81H49.5L51 37L48.5 52.5L42.5 51L45.5 27.5L55 20Z"
        className="fill-[#FAF5EA] dark:fill-[#1E2B33] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
        strokeWidth="1.8"
      />
      <path d="M62 24V42" stroke="#E08A3C" strokeWidth="1.8" />
      <circle cx="62" cy="30" r="1.2" fill="#E08A3C" />
      <circle cx="62" cy="35.5" r="1.2" fill="#E08A3C" />
      <path
        d="M66.5 32.5H71.5V38L69 39.5L66.5 38V32.5Z"
        stroke="#E08A3C"
        strokeWidth="1.15"
      />
    </g>
  </svg>
);

/** Tailor silhouette + gold shears & thread accent for Staff empty state */
export const StaffTailorShearsSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="76"
    height="76"
    viewBox="0 0 76 76"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M12 38C12 22.5 24.5 10 40 10C55.5 10 68 22.5 68 38V59C68 62.9 64.9 66 61 66H19C15.1 66 12 62.9 12 59V38Z"
      className="fill-[#FAF5EA] dark:fill-[#132429] stroke-[#DFD2B8] dark:stroke-[#E08A3C]/35"
      strokeWidth="1.4"
    />
    {/* Tailor bust & measuring tape around collar */}
    <circle
      cx="34"
      cy="28"
      r="7"
      className="fill-white dark:fill-[#244951] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.7"
    />
    <path
      d="M20 56C20 46.5 26 40.5 34 40.5C42 40.5 48 46.5 48 56"
      className="fill-white dark:fill-[#244951] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    {/* Gold measuring tape draped on shoulders */}
    <path
      d="M28.5 41.2V53.5M39.5 41.2V51"
      stroke="#E08A3C"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeDasharray="2.2 2"
    />
    {/* Tailor shears badge on side */}
    <circle cx="53.5" cy="48.5" r="3.2" stroke="#E08A3C" strokeWidth="1.6" />
    <circle cx="60.5" cy="51.5" r="3.2" stroke="#E08A3C" strokeWidth="1.6" />
    <path
      d="M55.5 45.8L61 32M58.5 48.8L48 35"
      className="stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

/** Fabric bolt with gentle in/out arrows for empty Fabric Movements tab */
export const FabricRollMovementSVG: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    width="104"
    height="84"
    viewBox="0 0 104 84"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`mx-auto ${className}`}
    aria-hidden="true"
  >
    <rect
      x="14"
      y="10"
      width="76"
      height="64"
      rx="16"
      className="fill-[#FAF5EA] dark:fill-[#132429] stroke-[#DFD2B8] dark:stroke-[#E08A3C]/30"
      strokeWidth="1.4"
    />
    {/* Fabric roll cylinder */}
    <ellipse
      cx="52"
      cy="28"
      rx="15"
      ry="6"
      className="fill-[#E08A3C]/18 stroke-[#E08A3C]"
      strokeWidth="1.7"
    />
    <ellipse
      cx="52"
      cy="28"
      rx="5"
      ry="2.1"
      className="stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.3"
    />
    <path
      d="M37 28V54C37 57.3 43.7 60 52 60C60.3 60 67 57.3 67 54V28"
      className="fill-white/80 dark:fill-[#244951] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
      strokeWidth="1.7"
    />
    <path
      d="M42 44H62"
      stroke="#E08A3C"
      strokeWidth="1.35"
      strokeDasharray="3.5 2.5"
      strokeLinecap="round"
    />
    {/* Incoming arrow (right) */}
    <path
      d="M84 36H73M76.5 32.5L73 36L76.5 39.5"
      stroke="#264B53"
      className="dark:stroke-[#A9B7C0]"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Outgoing arrow (left) */}
    <path
      d="M31 48H20M23.5 44.5L20 48L23.5 51.5"
      stroke="#E08A3C"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Clean line-art Thobe Measurement Diagram to guide tailoring inputs */
export const ThobeMeasurementGuideSVG: React.FC<{
  unitLabel?: string;
  compact?: boolean;
  className?: string;
}> = ({ unitLabel = 'إنش', compact = false, className = '' }) => (
  <div
    className={`relative rounded-2xl border border-[#DFD2B8] dark:border-[#E08A3C]/25 bg-gradient-to-b from-[#FBF7EE] to-[#F3EBD9] dark:from-[#122328] dark:to-[#0D1A1F] ${
      compact ? 'p-2.5' : 'p-3.5'
    } flex flex-col items-center justify-center ${className}`}
  >
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-[5px] rounded-[13px] border border-[#E08A3C]/22"
    />
    <div className="relative z-10 flex items-center justify-between w-full mb-1.5 px-1">
      <span className="text-[11px] font-black text-[#1E2B33] dark:text-[#F0A85E]">
        دليل نقاط القياس
      </span>
      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#E08A3C]/15 text-[#7A591E] dark:text-[#F0A85E] border border-[#E08A3C]/30">
        {unitLabel}
      </span>
    </div>
    <svg
      viewBox="0 0 180 212"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`relative z-10 w-full ${compact ? 'max-w-[148px]' : 'max-w-[168px]'} h-auto`}
      aria-hidden="true"
    >
      {/* Thobe silhouette */}
      <path
        d="M72 28C79 34 101 34 108 28L133 44L145 104L129 109L121 71L127 186H53L59 71L51 109L35 104L47 44L72 28Z"
        className="fill-white/90 dark:fill-[#244951] stroke-[#1E2B33] dark:stroke-[#DCE5EB]"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Placket */}
      <path d="M90 33V84" stroke="#1E2B33" className="dark:stroke-[#A9B7C0]" strokeWidth="1.3" strokeOpacity="0.55" />

      {/* 1. الرقبة (Neck) */}
      <path d="M74 25C80 29 100 29 106 25" stroke="#E08A3C" strokeWidth="1.6" strokeLinecap="round" />
      <text x="90" y="16" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#A07524" className="dark:fill-[#F0A85E]">
        الرقبة
      </text>

      {/* 2. الكتف (Shoulder) */}
      <line x1="48" y1="43" x2="132" y2="43" stroke="#E08A3C" strokeWidth="1.4" strokeDasharray="3 2" />
      <circle cx="48" cy="43" r="2.2" fill="#E08A3C" />
      <circle cx="132" cy="43" r="2.2" fill="#E08A3C" />
      <text x="90" y="54" textAnchor="middle" fontSize="9" fontWeight="800" fill="#1E2B33" className="dark:fill-[#F2F4F5]">
        الكتف
      </text>

      {/* 3. الصدر (Chest) */}
      <line x1="59" y1="80" x2="121" y2="80" stroke="#E08A3C" strokeWidth="1.4" strokeDasharray="3 2" />
      <circle cx="59" cy="80" r="2" fill="#E08A3C" />
      <circle cx="121" cy="80" r="2" fill="#E08A3C" />
      <text x="90" y="92" textAnchor="middle" fontSize="9" fontWeight="800" fill="#1E2B33" className="dark:fill-[#F2F4F5]">
        الصدر
      </text>

      {/* 4. الكم (Sleeve) */}
      <line x1="138" y1="46" x2="152" y2="103" stroke="#E08A3C" strokeWidth="1.4" strokeDasharray="3 2" />
      <circle cx="138" cy="46" r="2" fill="#E08A3C" />
      <circle cx="152" cy="103" r="2" fill="#E08A3C" />
      <text x="163" y="79" textAnchor="middle" fontSize="9" fontWeight="800" fill="#A07524" className="dark:fill-[#F4D993]">
        الكم
      </text>

      {/* 5. الطول (Length) */}
      <line x1="25" y1="30" x2="25" y2="186" stroke="#E08A3C" strokeWidth="1.5" strokeDasharray="3.5 2.5" />
      <path d="M21 30H29M21 186H29" stroke="#E08A3C" strokeWidth="1.5" strokeLinecap="round" />
      <text x="16" y="112" textAnchor="middle" fontSize="9" fontWeight="800" fill="#A07524" className="dark:fill-[#F4D993]">
        الطول
      </text>

      {/* 6. الجلوة / الوسع (Bottom Width) */}
      <line x1="53" y1="196" x2="127" y2="196" stroke="#E08A3C" strokeWidth="1.4" strokeDasharray="3 2" />
      <circle cx="53" cy="196" r="2" fill="#E08A3C" />
      <circle cx="127" cy="196" r="2" fill="#E08A3C" />
      <text x="90" y="208" textAnchor="middle" fontSize="9" fontWeight="800" fill="#A07524" className="dark:fill-[#F4D993]">
        الجلوة (وسع الأسفل)
      </text>
    </svg>
  </div>
);

/** Tilted circular drawn atelier stamp for Invoice Document preview */
export const ShopOfficialStampSVG: React.FC<{
  shopName: string;
  subtitle?: string;
  className?: string;
}> = ({ shopName, subtitle = 'معتمد · تفصيل فاخر', className = '' }) => {
  const shortShop = (shopName || 'غُرزة للخياطة').trim().slice(0, 22);
  return (
    <svg
      width="92"
      height="92"
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none pointer-events-none shrink-0 -rotate-12 opacity-85 ${className}`}
      aria-hidden="true"
    >
      {/* Double stamped ring */}
      <circle cx="50" cy="50" r="45" stroke="#1E2B33" strokeWidth="2.2" strokeOpacity="0.84" />
      <circle
        cx="50"
        cy="50"
        r="39"
        stroke="#B6873B"
        strokeWidth="1.2"
        strokeDasharray="3.5 2.5"
      />
      <circle cx="50" cy="50" r="29" stroke="#1E2B33" strokeWidth="0.9" strokeOpacity="0.4" />

      {/* Top tiny shears emblem */}
      <circle cx="46.5" cy="29.5" r="2.1" stroke="#B6873B" strokeWidth="1.2" />
      <circle cx="53.5" cy="29.5" r="2.1" stroke="#B6873B" strokeWidth="1.2" />
      <path d="M48 27.6L53.5 21M52 27.6L46.5 21" stroke="#1E2B33" strokeWidth="1.2" strokeLinecap="round" />

      {/* Center ribbon band */}
      <line x1="16" y1="41" x2="84" y2="41" stroke="#1E2B33" strokeOpacity="0.35" strokeWidth="0.9" />
      <line x1="16" y1="59" x2="84" y2="59" stroke="#1E2B33" strokeOpacity="0.35" strokeWidth="0.9" />

      {/* Shop name */}
      <text
        x="50"
        y="52"
        textAnchor="middle"
        fontSize="8.2"
        fontWeight="900"
        fill="#1E2B33"
        fontFamily="Cairo, sans-serif"
      >
        {shortShop}
      </text>

      {/* Bottom subtitle */}
      <text
        x="50"
        y="71"
        textAnchor="middle"
        fontSize="7"
        fontWeight="700"
        fill="#9A6E26"
        fontFamily="Cairo, sans-serif"
      >
        {subtitle}
      </text>
      <circle cx="50" cy="80.5" r="1.5" fill="#B6873B" />
    </svg>
  );
};

/** Compact line-art header graphic for User Guide topic cards */
export const GuideTopicArtSVG: React.FC<{
  index: number;
  className?: string;
}> = ({ index, className = '' }) => {
  const variant = index % 6;
  return (
    <div
      className={`w-full h-14 rounded-xl border border-[#DECDA6] dark:border-[#345E67] bg-gradient-to-l from-[#FFFCF5] via-[#FBF3E2] to-[#EAD9B8] dark:from-[#264B53] dark:via-[#244951] dark:to-[#141E26] px-3 flex items-center justify-between overflow-hidden relative ${className}`}
      aria-hidden="true"
    >
      <span className="pointer-events-none absolute inset-[3px] rounded-lg border border-dashed border-[#E08A3C]/40" />
      <svg width="56" height="40" viewBox="0 0 56 40" fill="none" className="relative z-10 shrink-0">
        {variant === 0 && (
          /* Orders & Thobe outline */
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M21 6L28 9.5L35 6L43 12L45 26L40 27L38 18L39 36H17L18 18L16 27L11 26L13 12L21 6Z"
              className="fill-[#FFFCF5]/90 dark:fill-[#264B53] stroke-[#1E2B33] dark:stroke-[#F0A85E]"
              strokeWidth="1.5"
            />
            <path d="M28 9.5V21" stroke="#E08A3C" strokeWidth="1.6" />
          </g>
        )}
        {variant === 1 && (
          /* Measuring tape & client card */
          <g strokeLinecap="round" strokeLinejoin="round">
            <circle cx="20" cy="19" r="9" stroke="#E08A3C" strokeWidth="1.6" className="fill-[#E08A3C]/16" />
            <circle cx="20" cy="19" r="3" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.4" />
            <path d="M20 28H46" stroke="#E08A3C" strokeWidth="1.8" />
            <path d="M28 28V24.5M34 28V25.5M40 28V24.5" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.3" />
          </g>
        )}
        {variant === 2 && (
          /* Fabric roll & scissors */
          <g strokeLinecap="round" strokeLinejoin="round">
            <ellipse cx="22" cy="13" rx="9" ry="3.8" stroke="#E08A3C" strokeWidth="1.5" className="fill-[#E08A3C]/18" />
            <path d="M13 13V28C13 30.2 17 32 22 32C27 32 31 30.2 31 28V13" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.5" />
            <circle cx="40" cy="27" r="2.8" stroke="#B87355" strokeWidth="1.4" />
            <circle cx="47" cy="27" r="2.8" stroke="#B87355" strokeWidth="1.4" />
            <path d="M41.5 24.5L47 13M45.5 24.5L40 13" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.4" />
          </g>
        )}
        {variant === 3 && (
          /* Ledger & gold scale */
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M28 7V33M18 33H38" stroke="#E08A3C" strokeWidth="1.7" />
            <path d="M13 13H43" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.6" />
            <path d="M13 13L8.5 23H17.5L13 13Z" stroke="#E08A3C" strokeWidth="1.3" />
            <path d="M43 13L38.5 23H47.5L43 13Z" stroke="#E08A3C" strokeWidth="1.3" />
          </g>
        )}
        {variant === 4 && (
          /* Invoice & official stamp */
          <g strokeLinecap="round" strokeLinejoin="round">
            <rect x="12" y="6" width="24" height="28" rx="3.5" className="fill-[#FFFCF5]/90 dark:fill-[#264B53] stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="1.5" />
            <path d="M17 13H31M17 19H28M17 25H24" stroke="#E08A3C" strokeWidth="1.4" />
            <circle cx="38" cy="26" r="7" stroke="#B87355" strokeWidth="1.5" strokeDasharray="2.5 2" className="fill-[#FBF3E2] dark:fill-[#244951]" />
          </g>
        )}
        {variant === 5 && (
          /* Atelier needle & stitch arc */
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 29C17 22 25 32 34 24C40 19 44 21 49 18" stroke="#E08A3C" strokeWidth="1.7" strokeDasharray="3.5 3" />
            <path d="M20 23L42 8" className="stroke-[#1E2B33] dark:stroke-[#F0A85E]" strokeWidth="2" />
          </g>
        )}
      </svg>
      <div className="relative z-10 flex items-center gap-1 opacity-80">
        <span className="w-8 h-[1.5px] border-t border-dashed border-[#E08A3C]" />
        <span className="w-2 h-2 rounded-full bg-[#B87355]/80" />
      </div>
    </div>
  );
};

/* ============================================================================
 * 12. Round 3 Bespoke Micro-SVGs (Tailor Button Checkbox, Collar Monogram,
 *     Stitched Divider, & Calm Stitch Spinner — all <1.5KB pure vector)
 * ========================================================================== */

/** 4-hole tailor button graphic used inside checked multi-select order checkboxes */
export const TailorButtonCheckboxSVG: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 20 20"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <circle cx="10" cy="10" r="8.25" fill="#FBF3E2" stroke="#E08A3C" strokeWidth="1.4" />
    <circle cx="10" cy="10" r="5.6" stroke="#E08A3C" strokeOpacity="0.45" strokeWidth="0.8" />
    <circle cx="7.9" cy="7.9" r="1.05" fill="#1E2B33" />
    <circle cx="12.1" cy="7.9" r="1.05" fill="#1E2B33" />
    <circle cx="7.9" cy="12.1" r="1.05" fill="#1E2B33" />
    <circle cx="12.1" cy="12.1" r="1.05" fill="#1E2B33" />
    <path d="M8.1 8.1L11.9 11.9M11.9 8.1L8.1 11.9" stroke="#E08A3C" strokeWidth="0.9" strokeLinecap="round" />
  </svg>
);

/** Tiny Saudi stand-collar gold stitch accent seated cleanly above default client monogram */
export const ClientCollarMonogramAccent: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 28 10"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-6 h-2.5 pointer-events-none select-none ${className}`}
    aria-hidden="true"
  >
    <path
      d="M3 8.5L9.5 2.5L14 5L18.5 2.5L25 8.5"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="14" cy="7.5" r="1.15" fill="currentColor" />
  </svg>
);

/** Thin horizontal stitched gold thread separator for client/order modal sections */
export const StitchedSectionDivider: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    aria-hidden="true"
    className={`w-full flex items-center gap-2 py-0.5 select-none pointer-events-none ${className}`}
  >
    <span className="flex-1 border-t border-dashed border-[#E08A3C]/45 dark:border-[#F0A85E]/30" />
    <span className="w-1.5 h-1.5 rotate-45 bg-[#E08A3C]/70 dark:bg-[#F0A85E]/60 shrink-0" />
    <span className="flex-1 border-t border-dashed border-[#E08A3C]/45 dark:border-[#F0A85E]/30" />
  </div>
);

/** Calm luxury stitched gold ring spinner replacing generic utility spin circles */
export const GhurzahStitchSpinner: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ size = 'md', className = '' }) => {
  const dim =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';
  return (
    <span
      role="status"
      aria-label="جاري التحميل"
      className={`inline-flex items-center justify-center shrink-0 ${dim} ${className}`}
    >
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full animate-spin"
        style={{ animationDuration: '1.15s' }}
      >
        <circle
          cx="18"
          cy="18"
          r="14"
          stroke="#E08A3C"
          strokeOpacity="0.24"
          strokeWidth="2.4"
          strokeDasharray="3 3"
        />
        <path
          d="M18 4A14 14 0 0 1 32 18"
          stroke="#F0A85E"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="32" cy="18" r="1.75" fill="#FBF3E2" />
      </svg>
    </span>
  );
};


