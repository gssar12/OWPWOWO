import React, { useEffect, useId, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, Flame, GraduationCap, Maximize2, Minimize2, RotateCw, Sparkles, Sun, Users, X, ZoomIn } from 'lucide-react';
import { GraduationDesignOptions, GraduationKitComponents, GraduationMember } from '../types';
import {
  DEFAULT_ROBE_COLOR,
  DEFAULT_SASH_COLOR,
  GRADUATION_ROBE_SWATCHES,
  GRADUATION_SASH_SWATCHES,
  GRADUATION_VIEWBOX_PRESETS,
  GraduationPreviewLighting,
  GraduationPreviewViewSide,
  GraduationPreviewZoom,
  buildGraduationPreviewState,
  getRelativeLuminance,
  mixColors,
  normalizeHex,
} from '../utils/graduationPreview';
import { getGraduationDesignSummaryItems } from '../data/graduationOptions';
import { FabricWeaveTextureOverlay } from '../utils/fabricTextureAssets';

export interface GraduationPreviewSVGProps {
  components?: GraduationKitComponents | null;
  design?: GraduationDesignOptions | null;
  sashEmbroideryText?: string | null;
  threadColor?: string | null;
  batchName?: string | null;
  quantity?: number;
  compact?: boolean;
  showStudioControls?: boolean;
  mobileStickyMode?: boolean;
  wideShowcase?: boolean;
  className?: string;
  initialZoom?: GraduationPreviewZoom;
  initialLighting?: GraduationPreviewLighting;
  initialViewSide?: GraduationPreviewViewSide;
  zoom?: GraduationPreviewZoom;
  onZoomChange?: (zoom: GraduationPreviewZoom) => void;
  initialRobeColor?: string;
  initialSashColor?: string;
  robeColor?: string;
  sashColor?: string;
  onRobeColorChange?: (hex: string) => void;
  onSashColorChange?: (hex: string) => void;
  members?: Array<Pick<GraduationMember, 'name'> | { name?: string }> | null;
  activeMemberIndex?: number;
  onActiveMemberIndexChange?: (index: number) => void;
  svgRef?: React.Ref<SVGSVGElement>;
}

const LIGHTING_OPTIONS: Array<{
  id: GraduationPreviewLighting;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'natural', label: 'طبيعية', icon: Sun },
  { id: 'warm', label: 'دافئة', icon: Flame },
  { id: 'bright', label: 'ساطعة', icon: Sparkles },
];

const ZOOM_KEYS: GraduationPreviewZoom[] = ['fit', 'cap', 'sash', 'robe'];

function getLightingBackdrop(lighting: GraduationPreviewLighting): {
  bgStart: string;
  bgEnd: string;
  halo: string;
  shadowOpacity: number;
  sheenOpacity: number;
} {
  if (lighting === 'warm') {
    return {
      bgStart: '#FBF1DE',
      bgEnd: '#E8D2AE',
      halo: 'rgba(229,148,77,0.25)',
      shadowOpacity: 0.27,
      sheenOpacity: 0.3,
    };
  }
  if (lighting === 'bright') {
    return {
      bgStart: '#FFFFFF',
      bgEnd: '#ECF1F5',
      halo: 'rgba(82,191,201,0.15)',
      shadowOpacity: 0.19,
      sheenOpacity: 0.36,
    };
  }
  return {
    bgStart: '#FBF6EC',
    bgEnd: '#EDE2CC',
    halo: 'rgba(30,43,51,0.11)',
    shadowOpacity: 0.23,
    sheenOpacity: 0.24,
  };
}

function extractYearToken(text: string): string | null {
  const m = /(20\d{2}|14\d{2})/.exec(text);
  return m ? m[1] : null;
}

const GraduationPreviewSVGComponent: React.FC<GraduationPreviewSVGProps> = ({
  components,
  design,
  sashEmbroideryText,
  threadColor,
  batchName,
  quantity,
  compact = false,
  showStudioControls = false,
  mobileStickyMode = false,
  wideShowcase = false,
  className = '',
  initialZoom = 'fit',
  initialLighting = 'natural',
  initialViewSide = 'front',
  zoom: controlledZoom,
  onZoomChange,
  initialRobeColor,
  initialSashColor,
  robeColor: controlledRobeColor,
  sashColor: controlledSashColor,
  onRobeColorChange,
  onSashColorChange,
  members,
  activeMemberIndex: controlledMemberIndex,
  onActiveMemberIndexChange,
  svgRef,
}) => {
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `grad_${rawUid || 'svg'}`;

  const [internalZoom, setInternalZoom] = useState<GraduationPreviewZoom>(initialZoom);
  const [lighting, setLighting] = useState<GraduationPreviewLighting>(initialLighting);
  const [viewSide, setViewSide] = useState<GraduationPreviewViewSide>(initialViewSide);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [mobileBarCollapsed, setMobileBarCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [internalMemberIndex, setInternalMemberIndex] = useState(0);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        e.stopPropagation();
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isFullscreen]);
  const [internalRobeColor, setInternalRobeColor] = useState<string>(
    initialRobeColor || design?.robeColor || DEFAULT_ROBE_COLOR
  );
  const [internalSashColor, setInternalSashColor] = useState<string>(
    initialSashColor || design?.sashColor || DEFAULT_SASH_COLOR
  );

  const zoom = controlledZoom ?? internalZoom;
  const setZoom = (next: GraduationPreviewZoom) => {
    if (onZoomChange) onZoomChange(next);
    else setInternalZoom(next);
  };

  const activeMemberIndex = controlledMemberIndex ?? internalMemberIndex;

  const robeColor = controlledRobeColor ?? design?.robeColor ?? internalRobeColor;
  const sashColor = controlledSashColor ?? design?.sashColor ?? internalSashColor;

  const setRobeColor = (hex: string) => {
    if (onRobeColorChange) onRobeColorChange(hex);
    else setInternalRobeColor(hex);
  };
  const setSashColor = (hex: string) => {
    if (onSashColorChange) onSashColorChange(hex);
    else setInternalSashColor(hex);
  };

  const safeRobeHex = normalizeHex(robeColor, DEFAULT_ROBE_COLOR);
  const safeSashHex = normalizeHex(sashColor, DEFAULT_SASH_COLOR);

  const state = useMemo(
    () =>
      buildGraduationPreviewState({
        components,
        design,
        sashEmbroideryText,
        threadColor,
        batchName,
        robeColor: safeRobeHex,
        sashColor: safeSashHex,
        zoom: compact ? 'fit' : zoom,
        members,
        activeMemberIndex,
      }),
    [
      components,
      design,
      sashEmbroideryText,
      threadColor,
      batchName,
      safeRobeHex,
      safeSashHex,
      zoom,
      compact,
      members,
      activeMemberIndex,
    ]
  );

  const totalNamedMembers = state.totalNamedMembers ?? 0;
  const safeMemberIndex = state.activeMemberIndex ?? 0;
  const canSwitchMembers = Boolean(state.hasSash && state.isAutoMemberName && totalNamedMembers > 1);

  const handleSelectMemberIndex = (nextIndex: number) => {
    if (totalNamedMembers <= 0) return;
    const wrapped = ((nextIndex % totalNamedMembers) + totalNamedMembers) % totalNamedMembers;
    if (onActiveMemberIndexChange) onActiveMemberIndexChange(wrapped);
    else setInternalMemberIndex(wrapped);
  };

  const handlePrevMember = () => handleSelectMemberIndex(safeMemberIndex - 1);
  const handleNextMember = () => handleSelectMemberIndex(safeMemberIndex + 1);

  const resolvedDesign = state.design;
  const isBackView = !compact && viewSide === 'back';

  const lightPalette = useMemo(
    () => getLightingBackdrop(compact ? 'natural' : lighting),
    [lighting, compact]
  );

  // Derived fabric shading tones
  const robeIsLight = getRelativeLuminance(safeRobeHex) > 0.62;
  const robeLight = mixColors(safeRobeHex, '#FFFFFF', robeIsLight ? 0.28 : 0.19);
  const robeMid = mixColors(safeRobeHex, '#FFFFFF', robeIsLight ? 0.1 : 0.08);
  const robeDark = mixColors(safeRobeHex, '#000000', robeIsLight ? 0.15 : 0.42);
  const robeDeep = mixColors(safeRobeHex, '#000000', robeIsLight ? 0.24 : 0.64);
  const robeStroke = robeIsLight
    ? mixColors(safeRobeHex, '#5E5343', 0.3)
    : mixColors(safeRobeHex, '#FFFFFF', 0.14);
  const robeSeam = robeIsLight
    ? mixColors(safeRobeHex, '#6E6251', 0.38)
    : mixColors(safeRobeHex, '#FFFFFF', 0.22);

  // Velvet bar / lapel contrast tone
  const velvetBase = robeIsLight
    ? mixColors(safeSashHex, '#1B1F24', 0.35)
    : mixColors(safeRobeHex, '#000000', 0.56);
  const velvetHighlight = mixColors(velvetBase, '#FFFFFF', 0.16);

  const sashIsLight = getRelativeLuminance(safeSashHex) > 0.62;
  const sashLight = mixColors(safeSashHex, '#FFFFFF', sashIsLight ? 0.24 : 0.26);
  const sashDark = mixColors(safeSashHex, '#000000', sashIsLight ? 0.16 : 0.38);
  const sashDeep = mixColors(safeSashHex, '#000000', sashIsLight ? 0.25 : 0.54);
  const sashStroke = mixColors(safeSashHex, '#000000', 0.36);

  // Layered double sash underlay color
  const sashUnderlay = mixColors(state.threadHex, safeSashHex, 0.28);

  const threadLight = mixColors(state.threadHex, '#FFFFFF', 0.38);
  const threadDark = mixColors(state.threadHex, '#000000', 0.28);

  const capTopHex = robeIsLight ? '#23282E' : safeRobeHex;
  const capTopLight = mixColors(capTopHex, '#FFFFFF', 0.22);
  const capSideDark = mixColors(capTopHex, '#000000', 0.5);
  const capBandDark = mixColors(capTopHex, '#000000', 0.34);

  // Open front inner attire color
  const innerGarmentFill = robeIsLight ? '#242A32' : '#F3EDE0';
  const innerGarmentShade = robeIsLight ? '#181D23' : '#DED3BE';

  const embroideryLines = state.embroideryDisplayLines;
  const extractedYear = useMemo(
    () => extractYearToken(state.embroideryText || state.batchLabel),
    [state.embroideryText, state.batchLabel]
  );

  const primaryPanelText = embroideryLines[0] || '';
  const secondaryPanelText = embroideryLines[1] || '';

  const stageLabel = useMemo(() => {
    const pieces: string[] = [];
    if (state.hasRobe) pieces.push('روب');
    if (state.hasCap) pieces.push('قبعة');
    if (state.hasSash) pieces.push('وشاح مطرز');
    if (pieces.length === 0) return 'معاينة لبس التخرج — لا توجد قطع محددة';
    const textPart =
      state.hasSash && state.embroideryText ? ` — تطريز: ${state.embroideryText}` : '';
    return `معاينة طقم التخرج: ${pieces.join('، ')}${textPart} — خيط ${state.threadLabel}`;
  }, [state]);

  const designSummaryBrief = useMemo(() => {
    const items = getGraduationDesignSummaryItems(resolvedDesign, components);
    return items.slice(0, 3).map((item) => item.value).join(' · ');
  }, [resolvedDesign, components]);

  const safeQty = Math.max(1, Math.round(Number(quantity) || 1));

  // =========================================================================
  // VECTOR RENDER HELPERS (shared across full studio & compact thumbnails)
  // =========================================================================

  const renderSleeves = () => {
    const style = resolvedDesign.sleeveStyle;

    if (style === 'straight_cuff') {
      return (
        <g data-testid="preview-sleeves-straight_cuff">
          {/* Left tailored sleeve */}
          <path
            d="M108 130 C84 140 62 184 54 274 L88 276 C96 226 104 192 112 174 Z"
            fill={`url(#${uid}_sleeve_left)`}
            stroke={robeStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Left structured cuff */}
          <path
            d="M54 256 L90 258 L88 276 L54 274 Z"
            fill={robeDark}
            stroke={robeStroke}
            strokeWidth="1"
          />
          <line x1="54.5" y1="258.5" x2="89.5" y2="260.5" stroke={`url(#${uid}_thread)`} strokeWidth="1.5" opacity="0.88" />
          <circle cx="82" cy="267" r="1.6" fill={`url(#${uid}_thread)`} opacity="0.9" />

          {/* Right tailored sleeve */}
          <path
            d="M212 130 C236 140 258 184 266 274 L232 276 C224 226 216 192 208 174 Z"
            fill={`url(#${uid}_sleeve_right)`}
            stroke={robeStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Right structured cuff */}
          <path
            d="M266 256 L230 258 L232 276 L266 274 Z"
            fill={robeDark}
            stroke={robeStroke}
            strokeWidth="1"
          />
          <line x1="265.5" y1="258.5" x2="230.5" y2="260.5" stroke={`url(#${uid}_thread)`} strokeWidth="1.5" opacity="0.88" />
          <circle cx="238" cy="267" r="1.6" fill={`url(#${uid}_thread)`} opacity="0.9" />
        </g>
      );
    }

    if (style === 'slit_cape') {
      return (
        <g data-testid="preview-sleeves-slit_cape">
          {/* Inner fitted under-sleeves */}
          <path
            d="M102 150 L62 270 L86 274 L108 184 Z"
            fill={robeDeep}
            stroke={robeStroke}
            strokeWidth="0.9"
          />
          <path
            d="M218 150 L258 270 L234 274 L212 184 Z"
            fill={robeDeep}
            stroke={robeStroke}
            strokeWidth="0.9"
          />
          {/* Outer dramatic split cape drapes */}
          <path
            d="M108 129 C72 140 42 192 32 308 C48 312 60 302 68 276 C78 242 92 204 110 174 Z"
            fill={`url(#${uid}_sleeve_left)`}
            stroke={robeStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M36 304 C50 254 68 202 98 148"
            fill="none"
            stroke={`url(#${uid}_thread)`}
            strokeWidth="1.25"
            opacity="0.72"
          />
          <path
            d="M212 129 C248 140 278 192 288 308 C272 312 260 302 252 276 C242 242 228 204 210 174 Z"
            fill={`url(#${uid}_sleeve_right)`}
            stroke={robeStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M284 304 C270 254 252 202 222 148"
            fill="none"
            stroke={`url(#${uid}_thread)`}
            strokeWidth="1.25"
            opacity="0.72"
          />
        </g>
      );
    }

    if (style === 'doctoral_velvet') {
      return (
        <g data-testid="preview-sleeves-doctoral_velvet">
          {/* Full academic doctoral sleeves */}
          <path
            d="M108 130 C74 139 48 188 40 284 C56 290 76 290 93 282 C99 240 105 200 112 178 Z"
            fill={`url(#${uid}_sleeve_left)`}
            stroke={robeStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M212 130 C246 139 272 188 280 284 C264 290 244 290 227 282 C221 240 215 200 208 178 Z"
            fill={`url(#${uid}_sleeve_right)`}
            stroke={robeStroke}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Three velvet academic bars on each sleeve */}
          {[0, 1, 2].map((barIdx) => {
            const y = 202 + barIdx * 17;
            const lx1 = 56 - barIdx * 3.5;
            const lx2 = 95 - barIdx * 1.5;
            const rx1 = 225 + barIdx * 1.5;
            const rx2 = 264 + barIdx * 3.5;
            return (
              <g key={barIdx}>
                <path
                  d={`M${lx1} ${y + 3} L${(lx1 + lx2) / 2} ${y} L${lx2} ${y + 3} L${lx2 - 1} ${y + 10} L${(lx1 + lx2) / 2} ${y + 7} L${lx1 - 1} ${y + 10} Z`}
                  fill={velvetBase}
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="0.95"
                />
                <path
                  d={`M${rx1} ${y + 3} L${(rx1 + rx2) / 2} ${y} L${rx2} ${y + 3} L${rx2 + 1} ${y + 10} L${(rx1 + rx2) / 2} ${y + 7} L${rx1 + 1} ${y + 10} Z`}
                  fill={velvetBase}
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="0.95"
                />
              </g>
            );
          })}
          {/* Sleeve openings */}
          <path d="M40 284 C56 290 76 290 93 282 C76 276 56 276 40 284 Z" fill={robeDeep} opacity="0.72" />
          <path d="M280 284 C264 290 244 290 227 282 C244 276 264 276 280 284 Z" fill={robeDeep} opacity="0.72" />
        </g>
      );
    }

    // Default: bell_wide
    return (
      <g data-testid="preview-sleeves-bell_wide">
        <path
          d="M108 130 C76 138 48 184 38 282 C54 287 74 288 92 282 C98 242 104 202 112 178 Z"
          fill={`url(#${uid}_sleeve_left)`}
          stroke={robeStroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M38 282 C54 287 74 288 92 282 C76 276 56 275 38 282 Z" fill={robeDeep} opacity="0.7" />
        <path d="M84 166 C68 202 58 236 53 276" fill="none" stroke={robeLight} strokeWidth="1.2" opacity="0.32" />
        <path d="M96 172 C84 206 76 238 72 278" fill="none" stroke={robeDeep} strokeWidth="1.4" opacity="0.38" />

        <path
          d="M212 130 C244 138 272 184 282 282 C266 287 246 288 228 282 C222 242 216 202 208 178 Z"
          fill={`url(#${uid}_sleeve_right)`}
          stroke={robeStroke}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path d="M282 282 C266 287 246 288 228 282 C244 276 264 275 282 282 Z" fill={robeDeep} opacity="0.7" />
        <path d="M236 166 C252 202 262 236 267 276" fill="none" stroke={robeLight} strokeWidth="1.2" opacity="0.32" />
        <path d="M224 172 C236 206 244 238 248 278" fill="none" stroke={robeDeep} strokeWidth="1.4" opacity="0.38" />
      </g>
    );
  };

  const renderRobe = () => {
    const cut = resolvedDesign.robeCut;
    const collar = resolvedDesign.collarStyle;
    const isAbaya = cut === 'bisht_abaya';
    const isOpen = cut === 'open_front' && !isBackView;
    const isDoctoral = cut === 'doctoral_bars' && !isBackView;

    const bodyPath = isAbaya
      ? 'M127 117 Q160 130 193 117 L218 131 C230 202 244 288 260 374 Q160 387 60 374 C76 288 90 202 102 131 Z'
      : 'M127 117 Q160 132 193 117 L218 131 C226 196 235 282 246 373 Q160 385 74 373 C85 282 94 196 102 131 Z';

    return (
      <g filter={compact ? undefined : `url(#${uid}_shadow)`} data-testid="preview-layer-robe">
        {/* Inner back neck opening */}
        {!isBackView && (
          <path
            d="M128 117 Q160 109 192 117 Q160 144 128 117 Z"
            fill={robeDeep}
            stroke={robeStroke}
            strokeWidth="1"
          />
        )}

        {/* Sleeves */}
        {renderSleeves()}

        {/* Main Draped Robe Body */}
        <path
          d={bodyPath}
          fill={`url(#${uid}_robe_body)`}
          stroke={robeStroke}
          strokeWidth="1.3"
          strokeLinejoin="round"
        />

        {/* Subtle Woven Crepe Texture Overlay */}
        {!compact && (
          <path d={bodyPath} fill={`url(#${uid}_weave)`} opacity="0.22" pointerEvents="none" />
        )}

        {/* Back view tailoring */}
        {isBackView ? (
          <g>
            {/* High back neckline & yoke */}
            <path
              d="M102 131 L127 116 Q160 121 193 116 L218 131 L212 158 Q160 168 108 158 Z"
              fill={`url(#${uid}_robe_yoke)`}
              stroke={robeStroke}
              strokeWidth="0.9"
            />
            <path d="M108 158 Q160 168 212 158" fill="none" stroke={robeSeam} strokeWidth="1" strokeDasharray="3 2" opacity="0.58" />
            {/* Center back seam + soft drape pleats */}
            <line x1="160" y1="158" x2="160" y2="378" stroke={robeDeep} strokeWidth="1.6" opacity="0.45" />
            <path d="M120 162 L98 372" fill="none" stroke={robeDeep} strokeWidth="2" opacity="0.4" />
            <path d="M138 164 L128 375" fill="none" stroke={robeLight} strokeWidth="1.4" opacity={lightPalette.sheenOpacity} />
            <path d="M182 164 L192 375" fill="none" stroke={robeLight} strokeWidth="1.4" opacity={lightPalette.sheenOpacity} />
            <path d="M200 162 L222 372" fill="none" stroke={robeDeep} strokeWidth="2" opacity="0.4" />
          </g>
        ) : (
          <g>
            {/* Tailored Mannequin Inner Neckline Lining & Depth */}
            {!compact && (
              <g pointerEvents="none">
                <path
                  d="M127 117 Q160 137 193 117 Q160 124 127 117 Z"
                  fill={robeDeep}
                  opacity="0.72"
                />
                <path
                  d="M132 118.5 Q160 132.5 188 118.5"
                  fill="none"
                  stroke={robeLight}
                  strokeWidth="0.75"
                  opacity="0.34"
                />
              </g>
            )}

            {/* Shoulder Yoke (for academic_pleated & doctoral_bars) */}
            {(cut === 'academic_pleated' || cut === 'doctoral_bars') && (
              <>
                <path
                  d="M102 131 L127 117 Q160 133 193 117 L218 131 L212 162 Q160 176 108 162 Z"
                  fill={`url(#${uid}_robe_yoke)`}
                  stroke={robeStroke}
                  strokeWidth="0.9"
                  opacity="0.94"
                />
                <path
                  d="M109 158 Q160 172 211 158"
                  fill="none"
                  stroke={robeSeam}
                  strokeWidth="1"
                  strokeDasharray="3 2"
                  opacity="0.6"
                />
              </>
            )}

            {/* Flowing Pleats */}
            {isAbaya ? (
              <>
                <path d="M112 162 C102 232 90 304 82 373" fill="none" stroke={robeDeep} strokeWidth="1.9" opacity="0.38" />
                <path d="M134 166 C128 236 122 306 116 376" fill="none" stroke={robeLight} strokeWidth="1.6" opacity={lightPalette.sheenOpacity * 1.1} />
                <path d="M186 166 C192 236 198 306 204 376" fill="none" stroke={robeLight} strokeWidth="1.6" opacity={lightPalette.sheenOpacity * 1.1} />
                <path d="M208 162 C218 232 230 304 238 373" fill="none" stroke={robeDeep} strokeWidth="1.9" opacity="0.38" />
              </>
            ) : (
              <>
                <path d="M114 166 L94 372" fill="none" stroke={robeDeep} strokeWidth="2.2" opacity="0.45" />
                <path d="M128 168 L115 374" fill="none" stroke={robeLight} strokeWidth="1.5" opacity={lightPalette.sheenOpacity} />
                <path d="M144 170 L141 376" fill="none" stroke={robeDeep} strokeWidth="1.6" opacity="0.35" />
                <path d="M176 170 L179 376" fill="none" stroke={robeDeep} strokeWidth="1.6" opacity="0.35" />
                <path d="M192 168 L205 374" fill="none" stroke={robeLight} strokeWidth="1.5" opacity={lightPalette.sheenOpacity} />
                <path d="M206 166 L226 372" fill="none" stroke={robeDeep} strokeWidth="2.2" opacity="0.45" />
              </>
            )}

            {/* Open Front Cut: reveals clean inner attire + contrast satin facing */}
            {isOpen && (
              <g data-testid="preview-robe-open_front">
                <path
                  d="M148 128 L172 128 L178 379 Q160 381 142 379 Z"
                  fill={innerGarmentFill}
                  stroke={robeDeep}
                  strokeWidth="0.9"
                />
                <line x1="160" y1="128" x2="160" y2="379" stroke={innerGarmentShade} strokeWidth="1" opacity="0.7" />
                {/* Contrast satin lapel facings */}
                <path d="M139 124 L149 128 L143 379 L134 378 Z" fill={velvetBase} stroke={`url(#${uid}_thread)`} strokeWidth="0.85" />
                <path d="M181 124 L171 128 L177 379 L186 378 Z" fill={velvetBase} stroke={`url(#${uid}_thread)`} strokeWidth="0.85" />
              </g>
            )}

            {/* Doctoral Velvet Front Plackets */}
            {isDoctoral && (
              <g data-testid="preview-robe-doctoral_bars">
                <path
                  d="M142 126 L157 129 L157 378 L138 377 Z"
                  fill={velvetBase}
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="0.95"
                />
                <path
                  d="M178 126 L163 129 L163 378 L182 377 Z"
                  fill={velvetBase}
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="0.95"
                />
                <line x1="149" y1="132" x2="147" y2="375" stroke={velvetHighlight} strokeWidth="1.2" opacity="0.45" />
                <line x1="171" y1="132" x2="173" y2="375" stroke={velvetHighlight} strokeWidth="1.2" opacity="0.45" />
              </g>
            )}

            {/* Center Closure & Collar Style */}
            {!isOpen && (
              <g>
                <rect x="157" y="128" width="6" height="249" fill={robeDeep} opacity="0.48" />
                <line x1="160" y1="128" x2="160" y2="377" stroke={robeSeam} strokeWidth="0.9" opacity="0.5" />

                {collar === 'hidden_zipper' && (
                  <rect x="158.2" y="132" width="3.6" height="7.5" rx="1.2" fill={`url(#${uid}_thread)`} opacity="0.9" />
                )}

                {collar === 'buttons_placket' && (
                  <g data-testid="preview-collar-buttons">
                    {[140, 168, 196, 224, 252, 280].map((by) => (
                      <g key={by}>
                        <circle cx="160" cy={by} r="2.6" fill={robeDeep} stroke={`url(#${uid}_thread)`} strokeWidth="0.9" />
                        <circle cx="159.4" cy={by - 0.5} r="0.7" fill={threadLight} opacity="0.85" />
                      </g>
                    ))}
                  </g>
                )}
              </g>
            )}

            {/* Standing Mandarin Collar */}
            {collar === 'mandarin_stand' && (
              <g data-testid="preview-collar-mandarin">
                <path
                  d="M132 117 Q160 129 188 117 L186 106 Q160 116 134 106 Z"
                  fill={robeDark}
                  stroke={robeStroke}
                  strokeWidth="1"
                />
                <path
                  d="M134 107.5 Q160 117.5 186 107.5"
                  fill="none"
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="1.4"
                  opacity="0.92"
                />
                <line x1="160" y1="112" x2="160" y2="124" stroke={robeDeep} strokeWidth="1.2" />
              </g>
            )}

            {/* Satin Shawl Lapel Collar */}
            {collar === 'shawl_lapel' && (
              <g data-testid="preview-collar-shawl">
                <path
                  d="M126 116 C122 134 136 164 160 176 C146 156 140 134 138 119 Z"
                  fill={velvetBase}
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="1"
                />
                <path
                  d="M194 116 C198 134 184 164 160 176 C174 156 180 134 182 119 Z"
                  fill={velvetBase}
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="1"
                />
              </g>
            )}

            {/* Lower Hem Double Stitch & Soft Satin Drape Sheen */}
            <path
              d={isAbaya ? 'M65 365 Q160 378 255 365' : 'M77 364 Q160 376 243 364'}
              fill="none"
              stroke={robeSeam}
              strokeWidth="0.9"
              strokeDasharray="3 2.2"
              opacity="0.55"
            />
            {!compact && (
              <path
                d={isAbaya ? 'M76 356 Q160 368 244 356' : 'M88 355 Q160 366 232 355'}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity={lightPalette.sheenOpacity * 0.42}
                strokeWidth="1.2"
                strokeLinecap="round"
                pointerEvents="none"
              />
            )}
          </g>
        )}
      </g>
    );
  };

  // =========================================================================
  // SASH / SHAWL LAYER (All 5 shapes + 4 border trims + Back Cape drape)
  // =========================================================================

  const renderSaduStrip = (x: number, yStart: number, yEnd: number) => {
    const diamonds: React.ReactNode[] = [];
    for (let y = yStart; y <= yEnd; y += 10) {
      diamonds.push(
        <g key={`${x}-${y}`}>
          <polygon
            points={`${x},${y} ${x + 3.2},${y + 4.5} ${x},${y + 9} ${x - 3.2},${y + 4.5}`}
            fill={`url(#${uid}_thread)`}
            opacity="0.92"
          />
          <circle cx={x} cy={y + 4.5} r="1.1" fill={safeSashHex} />
        </g>
      );
    }
    return diamonds;
  };

  const renderSash = () => {
    const style = resolvedDesign.sashStyle;
    const trim = resolvedDesign.sashTrimStyle;

    // Back View of Sash / Shawl
    if (isBackView) {
      const isCape = style === 'cape_shawl';
      return (
        <g filter={`url(#${uid}_sash_shadow)`} data-testid="preview-layer-sash">
          {isCape ? (
            <>
              {/* Regal wide back graduation cape shawl */}
              <path
                d="M100 130 Q160 112 220 130 L240 202 Q206 244 160 264 Q114 244 80 202 Z"
                fill={`url(#${uid}_sash_left)`}
                stroke={sashStroke}
                strokeWidth="1"
                strokeLinejoin="round"
              />
              {trim !== 'minimal_clean' && (
                <path
                  d="M104 134 Q160 117 216 134 L234 198 Q202 238 160 256 Q118 238 86 198 Z"
                  fill="none"
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth={trim === 'double_stitch' ? '2.6' : '2.1'}
                  strokeLinejoin="round"
                />
              )}
              {trim === 'sadu_heritage' && (
                <path
                  d="M93 196 Q126 232 160 248 Q194 232 227 196"
                  fill="none"
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="4.2"
                  strokeDasharray="4 3"
                  opacity="0.9"
                />
              )}
              {/* Back crest emblem */}
              <g transform="translate(160, 192)">
                <polygon points="0,-10 17,-2.5 0,5 -17,-2.5" fill={`url(#${uid}_thread)`} />
                <path d="M-9 2 V8 Q0 13 9 8 V2" fill="none" stroke={`url(#${uid}_thread)`} strokeWidth="1.6" />
              </g>
              {extractedYear && (
                <text
                  x="160"
                  y="224"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fontFamily="monospace"
                  fill={state.embroideryRenderColor}
                >
                  {extractedYear}
                </text>
              )}
            </>
          ) : (
            <>
              {/* Standard academic stole back V-collar drape */}
              <path
                d="M116 122 Q160 112 204 122 L212 146 Q188 184 160 198 Q132 184 108 146 Z"
                fill={`url(#${uid}_sash_left)`}
                stroke={sashStroke}
                strokeWidth="1"
              />
              {trim !== 'minimal_clean' && (
                <path
                  d="M120 126 Q160 117 200 126 L207 145 Q184 178 160 191 Q136 178 113 145 Z"
                  fill="none"
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="2.1"
                />
              )}
              <polygon points="160,152 166,160 160,168 154,160" fill={`url(#${uid}_thread)`} opacity="0.9" />
            </>
          )}
        </g>
      );
    }

    // FRONT VIEW SASH SHAPES
    const isCape = style === 'cape_shawl';
    const isLayered = style === 'layered_double';
    const isFringe = style === 'straight_fringe';

    // Define Left and Right panel paths based on sashStyle
    let leftOuterPath = 'M120 120 Q135 129 152 139 L147 322 L124 295 L101 322 L106 132 Z';
    let rightOuterPath = 'M200 120 Q185 129 168 139 L173 322 L196 295 L219 322 L214 132 Z';
    let leftBorderPath = 'M120 124 Q134 132 148 140 L143.5 314 L124 290 L105 314 L109.5 135 Z';
    let rightBorderPath = 'M200 124 Q186 132 172 140 L176.5 314 L196 290 L215 314 L210.5 135 Z';
    let leftInnerDash = 'M120 128 Q133 135 144 142 L140 305 L124 285 L108.5 305 L113 138 Z';
    let rightInnerDash = 'M200 128 Q187 135 176 142 L180 305 L196 285 L211.5 305 L207 138 Z';

    if (style === 'angled_modern') {
      leftOuterPath = 'M120 120 Q135 129 152 139 L147 326 L101 296 L106 132 Z';
      rightOuterPath = 'M200 120 Q185 129 168 139 L173 326 L219 296 L214 132 Z';
      leftBorderPath = 'M120 124 Q134 132 148 140 L143.5 319 L105 293 L109.5 135 Z';
      rightBorderPath = 'M200 124 Q186 132 172 140 L176.5 319 L215 293 L210.5 135 Z';
      leftInnerDash = 'M120 128 Q133 135 144 142 L140 311 L108.5 290 L113 138 Z';
      rightInnerDash = 'M200 128 Q187 135 176 142 L180 311 L211.5 290 L207 138 Z';
    } else if (style === 'straight_fringe') {
      leftOuterPath = 'M120 120 Q135 129 152 139 L147 302 L101 302 L106 132 Z';
      rightOuterPath = 'M200 120 Q185 129 168 139 L173 302 L219 302 L214 132 Z';
      leftBorderPath = 'M120 124 Q134 132 148 140 L143.5 298 L105 298 L109.5 135 Z';
      rightBorderPath = 'M200 124 Q186 132 172 140 L176.5 298 L215 298 L210.5 135 Z';
      leftInnerDash = 'M120 128 Q133 135 144 142 L140 293 L108.5 293 L113 138 Z';
      rightInnerDash = 'M200 128 Q187 135 176 142 L180 293 L211.5 293 L207 138 Z';
    } else if (style === 'cape_shawl') {
      leftOuterPath = 'M122 119 Q136 128 153 139 L148 308 L122 292 L95 304 C91 236 93 174 96 131 Z';
      rightOuterPath = 'M198 119 Q184 128 167 139 L172 308 L198 292 L225 304 C229 236 227 174 224 131 Z';
      leftBorderPath = 'M122 123 Q135 131 149 140 L144.5 301 L122 287 L99 298 C95.5 235 97 176 100 135 Z';
      rightBorderPath = 'M198 123 Q185 131 171 140 L175.5 301 L198 287 L221 298 C224.5 235 223 176 220 135 Z';
      leftInnerDash = 'M122 127 Q134 134 145 142 L141 293 L122 282 L103 291 C100 234 101 178 104 139 Z';
      rightInnerDash = 'M198 127 Q186 134 175 142 L179 293 L198 282 L217 291 C220 234 219 178 216 139 Z';
    }

    const fringeStrands = (startX: number, endX: number, yTop: number) => {
      const items: React.ReactNode[] = [];
      for (let x = startX; x <= endX; x += 3.2) {
        items.push(
          <line
            key={x}
            x1={x}
            y1={yTop}
            x2={x}
            y2={yTop + 21}
            stroke={`url(#${uid}_thread)`}
            strokeWidth="1.45"
            strokeLinecap="round"
          />
        );
      }
      return items;
    };

    return (
      <g filter={compact ? undefined : `url(#${uid}_sash_shadow)`} data-testid="preview-layer-sash">
        {/* Curved collar wrap behind neckline */}
        <path
          d="M124 118 Q160 110 196 118 Q192 132 160 144 Q128 132 124 118 Z"
          fill={sashDark}
          stroke={sashStroke}
          strokeWidth="0.9"
        />

        {/* Wide Shoulder Cape Wing Overlays for cape_shawl */}
        {isCape && (
          <g data-testid="preview-sash-cape_wings">
            <path
              d="M96 131 C76 142 66 164 62 192 C74 198 86 196 98 188 Z"
              fill={`url(#${uid}_sash_left)`}
              stroke={sashStroke}
              strokeWidth="0.9"
            />
            <path
              d="M224 131 C244 142 254 164 258 192 C246 198 234 196 222 188 Z"
              fill={`url(#${uid}_sash_right)`}
              stroke={sashStroke}
              strokeWidth="0.9"
            />
            {trim !== 'minimal_clean' && (
              <>
                <path d="M66 188 C76 193 86 192 96 185" fill="none" stroke={`url(#${uid}_thread)`} strokeWidth="2.1" />
                <path d="M254 188 C244 193 234 192 224 185" fill="none" stroke={`url(#${uid}_thread)`} strokeWidth="2.1" />
              </>
            )}
          </g>
        )}

        {/* Layered Double Underlay Panels */}
        {isLayered && (
          <g data-testid="preview-sash-layered_double">
            <path
              d="M118 122 Q135 131 155 141 L150 330 L124 302 L97 330 L102 133 Z"
              fill={sashUnderlay}
              stroke={threadDark}
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <path
              d="M202 122 Q185 131 165 141 L170 330 L196 302 L223 330 L218 133 Z"
              fill={sashUnderlay}
              stroke={threadDark}
              strokeWidth="1"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* LEFT FRONT DRAPED PANEL */}
        <g>
          <path
            d={leftOuterPath}
            fill={`url(#${uid}_sash_left)`}
            stroke={sashStroke}
            strokeWidth="0.9"
            strokeLinejoin="round"
          />

          {/* Trim Rendering */}
          {trim === 'gold_border' && (
            <path
              d={leftBorderPath}
              fill="none"
              stroke={`url(#${uid}_thread)`}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          )}
          {trim === 'double_stitch' && (
            <>
              <path
                d={leftBorderPath}
                fill="none"
                stroke={`url(#${uid}_thread)`}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d={leftInnerDash}
                fill="none"
                stroke={`url(#${uid}_thread)`}
                strokeWidth="0.9"
                strokeDasharray="2.4 1.8"
                opacity="0.9"
              />
            </>
          )}
          {trim === 'sadu_heritage' && (
            <>
              <path
                d={leftBorderPath}
                fill="none"
                stroke={`url(#${uid}_thread)`}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {!compact && (
                <g opacity="0.95">
                  {renderSaduStrip(107, 148, 276)}
                  {renderSaduStrip(141, 148, 276)}
                </g>
              )}
            </>
          )}
          {trim === 'minimal_clean' && (
            <path
              d={leftBorderPath}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.18"
              strokeWidth="0.8"
            />
          )}

          {/* Fringe tassels for straight_fringe */}
          {isFringe && (
            <g data-testid="preview-sash-fringe-left">
              <rect x="101" y="300" width="46" height="3.2" rx="1" fill={`url(#${uid}_thread)`} />
              {fringeStrands(103, 145, 303)}
            </g>
          )}

          {/* Satin Sheen Highlight & Diagonal Silk Luster */}
          {!compact && (
            <>
              <path
                d={leftOuterPath}
                fill={`url(#${uid}_satin_gloss)`}
                opacity="0.55"
                pointerEvents="none"
              />
              <path
                d="M125 134 L122 278"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.18"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Emblem & Secondary Embroidery Text (Full view) */}
          {!compact && (
            <>
              <g transform="translate(124, 174)">
                {/* Delicate symmetrical laurel sprays framing the crest */}
                <path
                  d="M-13 5 C-16 0 -15 -5 -10 -7 M13 5 C16 0 15 -5 10 -7"
                  fill="none"
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="0.85"
                  strokeLinecap="round"
                  opacity="0.78"
                />
                <circle cx="-13.5" cy="-1.5" r="0.9" fill={`url(#${uid}_thread)`} opacity="0.8" />
                <circle cx="13.5" cy="-1.5" r="0.9" fill={`url(#${uid}_thread)`} opacity="0.8" />
                <polygon points="0,-6 11,-1.5 0,3 -11,-1.5" fill={`url(#${uid}_thread)`} />
                <path d="M-6 1 V5 Q0 8 6 5 V1" fill="none" stroke={`url(#${uid}_thread)`} strokeWidth="1.2" />
                <circle cx="0" cy="-1.5" r="1.2" fill={safeSashHex} />
              </g>
              {/* Refined filigree divider */}
              <g opacity="0.85">
                <line x1="113" y1="191" x2="121.5" y2="191" stroke={`url(#${uid}_thread)`} strokeWidth="0.8" />
                <polygon points="124,189 126,191 124,193 122,191" fill={`url(#${uid}_thread)`} />
                <line x1="126.5" y1="191" x2="135" y2="191" stroke={`url(#${uid}_thread)`} strokeWidth="0.8" />
              </g>

              {secondaryPanelText ? (
                <foreignObject
                  x="109.5"
                  y="194"
                  width="29"
                  height="68"
                >
                  <div
                    dir="rtl"
                    className="w-full h-full px-0.5 overflow-hidden flex items-center justify-center text-center leading-[1.25] font-black break-words"
                    style={{
                      color: state.embroideryRenderColor,
                      fontSize:
                        secondaryPanelText.length > 12
                          ? '6.2px'
                          : secondaryPanelText.length > 7
                          ? '7px'
                          : '7.8px',
                      textShadow: sashIsLight ? 'none' : '0 1px 2px rgba(0,0,0,0.7)',
                    }}
                  >
                    {secondaryPanelText}
                  </div>
                </foreignObject>
              ) : extractedYear ? (
                <text
                  x="124"
                  y={zoom === 'sash' ? '216' : '214'}
                  textAnchor="middle"
                  fontSize={zoom === 'sash' ? '14' : '10'}
                  fontWeight="800"
                  fontFamily="monospace"
                  fill={state.embroideryRenderColor}
                  letterSpacing="0.5"
                >
                  {extractedYear}
                </text>
              ) : (
                <g transform="translate(124, 214)">
                  <path
                    d="M0 -8 L2.2 -2.2 L8 0 L2.2 2.2 L0 8 L-2.2 2.2 L-8 0 L-2.2 -2.2 Z"
                    fill={`url(#${uid}_thread)`}
                    opacity="0.78"
                  />
                </g>
              )}

              <g opacity="0.92">
                <path d="M115 273 Q119.5 270.5 121 273 M133 273 Q128.5 270.5 127 273" fill="none" stroke={`url(#${uid}_thread)`} strokeWidth="0.85" strokeLinecap="round" />
                <polygon points="124,267 128,273 124,279 120,273" fill={`url(#${uid}_thread)`} />
                <circle cx="124" cy="273" r="1.1" fill={safeSashHex} opacity="0.85" />
              </g>
            </>
          )}
        </g>

        {/* RIGHT FRONT DRAPED PANEL */}
        <g>
          <path
            d={rightOuterPath}
            fill={`url(#${uid}_sash_right)`}
            stroke={sashStroke}
            strokeWidth="0.9"
            strokeLinejoin="round"
          />

          {/* Trim Rendering */}
          {trim === 'gold_border' && (
            <path
              d={rightBorderPath}
              fill="none"
              stroke={`url(#${uid}_thread)`}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          )}
          {trim === 'double_stitch' && (
            <>
              <path
                d={rightBorderPath}
                fill="none"
                stroke={`url(#${uid}_thread)`}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              <path
                d={rightInnerDash}
                fill="none"
                stroke={`url(#${uid}_thread)`}
                strokeWidth="0.9"
                strokeDasharray="2.4 1.8"
                opacity="0.9"
              />
            </>
          )}
          {trim === 'sadu_heritage' && (
            <>
              <path
                d={rightBorderPath}
                fill="none"
                stroke={`url(#${uid}_thread)`}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              {!compact && (
                <g opacity="0.95">
                  {renderSaduStrip(179, 148, 276)}
                  {renderSaduStrip(213, 148, 276)}
                </g>
              )}
            </>
          )}
          {trim === 'minimal_clean' && (
            <path
              d={rightBorderPath}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.18"
              strokeWidth="0.8"
            />
          )}

          {/* Fringe tassels for straight_fringe */}
          {isFringe && (
            <g data-testid="preview-sash-fringe-right">
              <rect x="173" y="300" width="46" height="3.2" rx="1" fill={`url(#${uid}_thread)`} />
              {fringeStrands(175, 217, 303)}
            </g>
          )}

          {/* Satin Sheen Highlight & Diagonal Silk Luster */}
          {!compact && (
            <>
              <path
                d={rightOuterPath}
                fill={`url(#${uid}_satin_gloss)`}
                opacity="0.55"
                pointerEvents="none"
              />
              <path
                d="M195 134 L198 278"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.18"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
            </>
          )}

          {/* Primary Embroidered Arabic Text (Full view) */}
          {!compact && (
            <>
              {/* Royal Arabesque Finial Above Name */}
              <g opacity="0.92">
                <path
                  d="M185 170 Q189 166 192.5 170 Q189 174 185 170 M207 170 Q203 166 199.5 170 Q203 174 207 170"
                  fill="none"
                  stroke={`url(#${uid}_thread)`}
                  strokeWidth="0.8"
                  strokeLinecap="round"
                />
                <polygon points="196,163.5 200.2,170 196,176.5 191.8,170" fill={`url(#${uid}_thread)`} />
                <circle cx="196" cy="170" r="1.15" fill={safeSashHex} opacity="0.85" />
                <line x1="185" y1="184" x2="193.5" y2="184" stroke={`url(#${uid}_thread)`} strokeWidth="0.8" opacity="0.82" />
                <circle cx="196" cy="184" r="1.15" fill={`url(#${uid}_thread)`} />
                <line x1="198.5" y1="184" x2="207" y2="184" stroke={`url(#${uid}_thread)`} strokeWidth="0.8" opacity="0.82" />
              </g>

              {primaryPanelText ? (
                <foreignObject
                  x="181.5"
                  y="190"
                  width="29"
                  height="74"
                >
                  <div
                    dir="rtl"
                    data-testid="preview-embroidery-text"
                    className="w-full h-full px-0.5 overflow-hidden flex items-center justify-center text-center leading-[1.25] font-black break-words"
                    style={{
                      color: state.embroideryRenderColor,
                      fontSize:
                        primaryPanelText.length > 22
                          ? '5.8px'
                          : primaryPanelText.length > 12
                          ? '6.6px'
                          : primaryPanelText.length > 7
                          ? '7.2px'
                          : '8px',
                      textShadow: sashIsLight
                        ? '0 1px 2px rgba(0,0,0,0.45)'
                        : '0 1px 2px rgba(0,0,0,0.85), 0 0 1px rgba(0,0,0,0.9)',
                    }}
                  >
                    {primaryPanelText}
                  </div>
                </foreignObject>
              ) : (
                <foreignObject
                  x="181.5"
                  y="194"
                  width="29"
                  height="62"
                >
                  <div
                    dir="rtl"
                    className="w-full h-full px-0.5 overflow-hidden flex items-center justify-center text-center leading-[1.25] font-bold opacity-80"
                    style={{
                      color: state.embroideryRenderColor,
                      fontSize: '6.6px',
                      textShadow: sashIsLight ? 'none' : '0 1px 1px rgba(0,0,0,0.4)',
                    }}
                  >
                    نص التطريز
                  </div>
                </foreignObject>
              )}

              <g opacity="0.92">
                <path d="M187 273 Q191.5 270.5 193 273 M205 273 Q200.5 270.5 199 273" fill="none" stroke={`url(#${uid}_thread)`} strokeWidth="0.85" strokeLinecap="round" />
                <polygon points="196,267 200,273 196,279 192,273" fill={`url(#${uid}_thread)`} />
                <circle cx="196" cy="273" r="1.1" fill={safeSashHex} opacity="0.85" />
              </g>
            </>
          )}
        </g>

        {/* Subtle inner shadow where sash meets collar */}
        <path
          d="M126 122 Q160 138 194 122"
          fill="none"
          stroke={sashDeep}
          strokeWidth="1.2"
          opacity="0.55"
        />
      </g>
    );
  };

  // =========================================================================
  // CAP & TASSEL LAYER (4 Cap Styles + 4 Tassel Styles)
  // =========================================================================

  const renderTassel = (anchorX: number, anchorY: number) => {
    const tassel = resolvedDesign.tasselStyle;
    const isLeft = tassel === 'classic_left';
    const isDouble = tassel === 'double_cord';
    const hasYearCharm = tassel === 'beaded_gold';
    const dropX = isLeft ? 98 : 222;
    const cp1X = isLeft ? 140 : 180;
    const cp2X = isLeft ? 116 : 204;
    const turnX = isLeft ? 103 : 217;

    const cordPath = `M${anchorX} ${anchorY} C${cp1X} ${anchorY + 1.5} ${cp2X} ${anchorY + 6.5} ${turnX} ${anchorY + 16.5} C${dropX + (isLeft ? 1 : -1)} ${anchorY + 19.5} ${dropX} ${anchorY + 24.5} ${dropX} ${anchorY + 30.5} L${dropX} 103`;

    const yearLabel = extractedYear || '2027';

    return (
      <g data-testid={`preview-tassel-${tassel}`}>
        {/* Center satin button with embossed gold collar */}
        <circle cx={anchorX} cy={anchorY + 0.5} r="5.9" fill={threadDark} opacity="0.88" />
        <circle cx={anchorX} cy={anchorY - 0.2} r="4.9" fill={`url(#${uid}_thread)`} />
        <circle cx={anchorX - 1.3} cy={anchorY - 1.4} r="1.35" fill="#FFF8E4" opacity="0.58" />

        {/* Cord shadow */}
        <path
          d={cordPath}
          fill="none"
          stroke={threadDark}
          strokeWidth={isDouble ? '5.2' : '4.2'}
          strokeLinecap="round"
          opacity="0.45"
        />
        {/* Main cord */}
        <path
          d={cordPath}
          fill="none"
          stroke={`url(#${uid}_thread)`}
          strokeWidth={isDouble ? '3.5' : '2.8'}
          strokeLinecap="round"
        />
        {isDouble && (
          <path
            d={cordPath}
            fill="none"
            stroke={threadLight}
            strokeWidth="1.2"
            strokeDasharray="3.2 2.4"
            strokeLinecap="round"
          />
        )}

        {/* Metallic Ferrule Knot */}
        <rect
          x={dropX - 4.5}
          y="101"
          width="9"
          height="7.5"
          rx="2"
          fill={`url(#${uid}_thread)`}
          stroke={threadDark}
          strokeWidth="0.7"
        />
        <line x1={dropX - 4.5} y1="104.5" x2={dropX + 4.5} y2="104.5" stroke={threadLight} strokeWidth="0.9" />

        {/* Silk Fringe */}
        <polygon
          points={`${dropX - 4},108 ${dropX + 4},108 ${dropX + (isDouble ? 11 : 9)},135 ${dropX - (isDouble ? 11 : 9)},135`}
          fill={`url(#${uid}_thread)`}
        />
        <path
          d={`M${dropX - 5.5} 112 L${dropX - 7.5} 135 M${dropX - 3} 109 L${dropX - 4} 135 M${dropX} 109 L${dropX} 135 M${dropX + 3} 109 L${dropX + 4} 135 M${dropX + 5.5} 112 L${dropX + 7.5} 135`}
          fill="none"
          stroke={threadDark}
          strokeWidth="0.75"
          opacity="0.55"
        />
        <path
          d={`M${dropX - 1.6} 110 L${dropX - 2.3} 134 M${dropX + 1.6} 110 L${dropX + 2.3} 134`}
          fill="none"
          stroke="#FFF8E4"
          strokeWidth="0.75"
          opacity="0.52"
        />

        {/* Metallic Year Charm Medallion */}
        {hasYearCharm && !compact && (
          <g transform={`translate(${dropX + (isLeft ? 13 : -13)}, 118)`}>
            <line
              x1={isLeft ? -9 : 9}
              y1="-12"
              x2="0"
              y2="-6"
              stroke={`url(#${uid}_thread)`}
              strokeWidth="1.1"
            />
            <rect
              x="-12"
              y="-6.5"
              width="24"
              height="13"
              rx="3.5"
              fill={`url(#${uid}_thread)`}
              stroke={threadDark}
              strokeWidth="0.8"
            />
            <rect
              x="-10.6"
              y="-5.1"
              width="21.2"
              height="10.2"
              rx="2.4"
              fill="none"
              stroke="#FFF8E4"
              strokeWidth="0.55"
              opacity="0.65"
            />
            <text
              x="0"
              y="2.6"
              textAnchor="middle"
              fontSize="7.2"
              fontWeight="900"
              fontFamily="monospace"
              fill={mixColors(threadDark, '#000000', 0.45)}
            >
              {yearLabel}
            </text>
          </g>
        )}
      </g>
    );
  };

  const renderCap = () => {
    const capStyle = resolvedDesign.capStyle;

    return (
      <g filter={compact ? undefined : `url(#${uid}_shadow)`} data-testid="preview-layer-cap">
        {capStyle === 'velvet_tam' ? (
          /* Luxury Octagonal Velvet Doctoral Tam */
          <g data-testid="preview-cap-velvet_tam">
            {/* Fitted lower headband */}
            <path
              d="M116 74 L204 74 L201 98 Q160 110 119 98 Z"
              fill={`url(#${uid}_cap_band)`}
              stroke={robeStroke}
              strokeWidth="1"
            />
            {/* Gold braided velvet trim around headband */}
            <path
              d="M119 92 Q160 103 201 92"
              fill="none"
              stroke={`url(#${uid}_thread)`}
              strokeWidth="2.6"
            />
            {/* Soft 8-sided pleated velvet Tam crown */}
            <path
              d="M92 64 C92 44 120 30 160 28 C200 30 228 44 228 64 C228 79 202 88 160 89 C118 88 92 79 92 64 Z"
              fill={`url(#${uid}_cap_top)`}
              stroke={robeStroke}
              strokeWidth="1.2"
            />
            {/* Radial velvet pleats */}
            <path d="M160 54 L106 52 M160 54 L124 37 M160 54 L160 30 M160 54 L196 37 M160 54 L214 52 M160 54 L202 76 M160 54 L118 76" stroke={capSideDark} strokeWidth="1.35" opacity="0.58" />
            <path d="M160 54 L114 44 M160 54 L142 32 M160 54 L178 32 M160 54 L206 44" stroke={capTopLight} strokeWidth="1" opacity="0.32" />
            {/* Tassel */}
            {!isBackView && renderTassel(160, 54)}
          </g>
        ) : capStyle === 'square_curved' ? (
          /* Soft Curved Contoured Mortarboard */
          <g data-testid="preview-cap-square_curved">
            <path
              d="M119 68 L201 68 L198 96 Q160 110 122 96 Z"
              fill={`url(#${uid}_cap_band)`}
              stroke={robeStroke}
              strokeWidth="1"
            />
            <path
              d="M122 92 Q160 105 198 92 L198 96 Q160 110 122 96 Z"
              fill={capSideDark}
              opacity="0.65"
            />
            {/* Curved beveled mortarboard */}
            <path
              d="M160 25 Q204 38 238 58 Q202 82 160 90 Q118 82 82 58 Q116 38 160 25 Z"
              fill={`url(#${uid}_cap_top)`}
              stroke={robeStroke}
              strokeWidth="1.25"
            />
            {/* Smooth metallic edge piping */}
            <path
              d="M84 59 Q118 84 160 92 Q202 84 236 59"
              fill="none"
              stroke={`url(#${uid}_thread)`}
              strokeWidth="1.6"
              opacity="0.88"
            />
            {!isBackView && renderTassel(160, 55.5)}
          </g>
        ) : (
          /* Square Classic OR Royal Trimmed Mortarboard */
          <g data-testid={`preview-cap-${capStyle}`}>
            <path
              d="M119 67 L201 67 L198 96 Q160 110 122 96 Z"
              fill={`url(#${uid}_cap_band)`}
              stroke={robeStroke}
              strokeWidth="1"
            />
            <path
              d="M122 92 Q160 105 198 92 L198 96 Q160 110 122 96 Z"
              fill={capSideDark}
              opacity="0.65"
            />
            {/* Royal embroidered band on skullcap */}
            {capStyle === 'royal_trimmed' && (
              <path
                d="M121 89 Q160 101 199 89"
                fill="none"
                stroke={`url(#${uid}_thread)`}
                strokeWidth="2.8"
              />
            )}
            {/* 3D Side Bevels */}
            <polygon points="240,56 160,89 160,94 240,61" fill={capSideDark} />
            <polygon points="80,56 160,89 160,94 80,61" fill={mixColors(capTopHex, '#000000', 0.36)} />
            {/* Top Diamond Board */}
            <polygon
              points="160,23 240,56 160,89 80,56"
              fill={`url(#${uid}_cap_top)`}
              stroke={capStyle === 'royal_trimmed' ? `url(#${uid}_thread)` : robeStroke}
              strokeWidth={capStyle === 'royal_trimmed' ? '2.2' : '1.2'}
              strokeLinejoin="round"
            />
            {/* Inner Stitch / Royal Gold Perimeter */}
            <polygon
              points="160,27.5 231,56 160,84.5 89,56"
              fill="none"
              stroke={capStyle === 'royal_trimmed' ? `url(#${uid}_thread)` : robeSeam}
              strokeWidth={capStyle === 'royal_trimmed' ? '1.3' : '0.65'}
              strokeDasharray={capStyle === 'royal_trimmed' ? undefined : '2.5 2.5'}
              opacity={capStyle === 'royal_trimmed' ? '0.92' : '0.32'}
            />
            {/* Crisp Specular Rim Gleam along front mortarboard edge */}
            {!compact && (
              <path
                d="M84 56 L160 87.8 L236 56"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.22"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            )}
            {/* Back view elastic band indicator */}
            {isBackView && (
              <rect x="148" y="88" width="24" height="7" rx="3" fill={capSideDark} opacity="0.7" />
            )}
            {!isBackView && renderTassel(160, 55.5)}
          </g>
        )}
      </g>
    );
  };

  // Shared SVG <defs>
  const renderDefs = () => (
    <defs>
      <radialGradient id={`${uid}_stage_halo`} cx="50%" cy="38%" r="58%">
        <stop offset="0%" stopColor={lightPalette.halo} />
        <stop offset="100%" stopColor="rgba(255,255,255,0)" />
      </radialGradient>

      {/* Subtle woven fabric micro-texture */}
      <pattern id={`${uid}_weave`} width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M0 3 L3 0 L6 3 L3 6 Z" fill="none" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="0.55" />
      </pattern>

      {/* Robe fabric gradients */}
      <linearGradient id={`${uid}_robe_body`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor={robeDark} />
        <stop offset="18%" stopColor={safeRobeHex} />
        <stop offset="32%" stopColor={robeLight} />
        <stop offset="47%" stopColor={robeMid} />
        <stop offset="50%" stopColor={robeDeep} />
        <stop offset="53%" stopColor={robeMid} />
        <stop offset="68%" stopColor={robeLight} />
        <stop offset="82%" stopColor={safeRobeHex} />
        <stop offset="100%" stopColor={robeDark} />
      </linearGradient>
      <linearGradient id={`${uid}_robe_yoke`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={robeLight} />
        <stop offset="100%" stopColor={robeDark} />
      </linearGradient>
      <linearGradient id={`${uid}_sleeve_left`} x1="0" y1="0" x2="1" y2="0.4">
        <stop offset="0%" stopColor={robeDark} />
        <stop offset="52%" stopColor={robeLight} />
        <stop offset="100%" stopColor={robeDark} />
      </linearGradient>
      <linearGradient id={`${uid}_sleeve_right`} x1="1" y1="0" x2="0" y2="0.4">
        <stop offset="0%" stopColor={robeDark} />
        <stop offset="52%" stopColor={robeLight} />
        <stop offset="100%" stopColor={robeDark} />
      </linearGradient>

      {/* Sash satin gradients */}
      <linearGradient id={`${uid}_sash_left`} x1="0" y1="0" x2="1" y2="0.15">
        <stop offset="0%" stopColor={sashDark} />
        <stop offset="38%" stopColor={sashLight} />
        <stop offset="64%" stopColor={safeSashHex} />
        <stop offset="100%" stopColor={sashDark} />
      </linearGradient>
      <linearGradient id={`${uid}_sash_right`} x1="1" y1="0" x2="0" y2="0.15">
        <stop offset="0%" stopColor={sashDark} />
        <stop offset="38%" stopColor={sashLight} />
        <stop offset="64%" stopColor={safeSashHex} />
        <stop offset="100%" stopColor={sashDark} />
      </linearGradient>

      {/* Metallic zari thread shimmer gradient */}
      <linearGradient id={`${uid}_thread`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={mixColors(threadLight, '#FFF7DE', 0.42)} />
        <stop offset="28%" stopColor={threadLight} />
        <stop offset="56%" stopColor={state.threadHex} />
        <stop offset="84%" stopColor={threadDark} />
        <stop offset="100%" stopColor={state.threadHex} />
      </linearGradient>

      {/* Diagonal satin silk luster overlay */}
      <linearGradient id={`${uid}_satin_gloss`} x1="0" y1="0" x2="1" y2="0.85">
        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
        <stop offset="32%" stopColor="#FFFFFF" stopOpacity="0.16" />
        <stop offset="52%" stopColor="#FFFFFF" stopOpacity="0.03" />
        <stop offset="100%" stopColor="#000000" stopOpacity="0.12" />
      </linearGradient>

      {/* Atelier architectural arch hairline stroke */}
      <linearGradient id={`${uid}_arch_stroke`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#C8A25B" stopOpacity="0.48" />
        <stop offset="55%" stopColor="#B89B6A" stopOpacity="0.24" />
        <stop offset="100%" stopColor="#B89B6A" stopOpacity="0.05" />
      </linearGradient>

      {/* Soft ambient studio floor shadow pool */}
      <radialGradient id={`${uid}_floor_pool`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#2B2218" stopOpacity={lightPalette.shadowOpacity * 0.72} />
        <stop offset="65%" stopColor="#2B2218" stopOpacity={lightPalette.shadowOpacity * 0.25} />
        <stop offset="100%" stopColor="#2B2218" stopOpacity="0" />
      </radialGradient>

      {/* Cap gradients */}
      <linearGradient id={`${uid}_cap_top`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor={capTopLight} />
        <stop offset="58%" stopColor={capTopHex} />
        <stop offset="100%" stopColor={capSideDark} />
      </linearGradient>
      <linearGradient id={`${uid}_cap_band`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor={capSideDark} />
        <stop offset="46%" stopColor={capBandDark} />
        <stop offset="58%" stopColor={capTopLight} />
        <stop offset="100%" stopColor={capSideDark} />
      </linearGradient>

      {/* Soft Shadows */}
      <filter id={`${uid}_shadow`} x="-18%" y="-12%" width="136%" height="132%">
        <feDropShadow
          dx="0"
          dy="5"
          stdDeviation="5"
          floodColor="#2A2218"
          floodOpacity={lightPalette.shadowOpacity}
        />
      </filter>
      <filter id={`${uid}_sash_shadow`} x="-22%" y="-12%" width="144%" height="132%">
        <feDropShadow
          dx="0"
          dy="3"
          stdDeviation="3"
          floodColor="#0E1418"
          floodOpacity="0.28"
        />
      </filter>
    </defs>
  );

  // =========================================================================
  // COMPACT THUMBNAIL VIEW (for order list cards)
  // =========================================================================
  if (compact) {
    return (
      <div
        className={`relative rounded-xl overflow-hidden border border-[#DFD2BA] dark:border-[#345E67] light-preview-swatch bg-[#FAF5EA] shrink-0 flex items-center justify-center ${className}`}
        data-testid="graduation-preview-compact"
      >
        <svg
          ref={svgRef}
          viewBox={state.viewBox}
          role="img"
          aria-label={stageLabel}
          className="w-full h-full block"
          preserveAspectRatio="xMidYMid meet"
        >
          {renderDefs()}
          <rect x="0" y="0" width="320" height="400" fill={lightPalette.bgStart} />
          {state.isEmpty ? (
            <g opacity="0.45">
              <circle cx="160" cy="200" r="38" fill="none" stroke="#8A7963" strokeWidth="2" strokeDasharray="5 5" />
              <path d="M148 200h24M160 188v24" stroke="#8A7963" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          ) : (
            <>
              {state.hasRobe && renderRobe()}
              {state.hasSash && renderSash()}
              {state.hasCap && renderCap()}
            </>
          )}
        </svg>
      </div>
    );
  }

  // =========================================================================
  // FULL STUDIO PREVIEW PANEL (Responsive Mobile Docked Mode + Full Desktop)
  // =========================================================================
  const isMobileDocked = mobileStickyMode && !mobileExpanded;
  const isMobileExpandedOverlay = mobileStickyMode && mobileExpanded;

  // Ultra-slim single-line sticky bar mode on mobile
  if (isMobileDocked && mobileBarCollapsed) {
    return (
      <section
        className={`rounded-xl border border-[#DFD2BA] dark:border-[#345E67] bg-[#FAF5EA] dark:bg-[#244951] px-2.5 py-1.5 shadow-2xs ${className}`}
        data-testid="graduation-preview-panel"
        data-mobile-docked="collapsed"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-7 h-7 rounded-md overflow-hidden border border-[#DFD2BA] dark:border-[#345E67] shrink-0 flex items-center justify-center bg-[#F3EBD9] dark:bg-[#141E26]"
              style={{
                background: `linear-gradient(180deg, ${lightPalette.bgStart} 0%, ${lightPalette.bgEnd} 100%)`,
              }}
            >
              <svg viewBox={state.viewBox} className="w-full h-full block" preserveAspectRatio="xMidYMid meet">
                {renderDefs()}
                {state.hasRobe && renderRobe()}
                {state.hasSash && renderSash()}
                {state.hasCap && renderCap()}
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[11px] min-[375px]:text-[11.5px] font-black text-[#1E2B33] dark:text-white break-words line-clamp-2 leading-tight select-text"
                  title={state.hasSash && state.embroideryText ? state.embroideryText : undefined}
                >
                  {state.hasSash && state.embroideryText
                    ? state.embroideryText
                    : designSummaryBrief || 'معاينة طقم التخرج'}
                </span>
                <span
                  className="w-2 h-2 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: state.threadHex }}
                  title={`خيط ${state.threadLabel}`}
                />
              </div>
              <div className="text-[9px] min-[375px]:text-[9.5px] text-[#6E6557] dark:text-[#98ACB8] truncate tabular-nums">
                {state.isAutoMemberName && totalNamedMembers > 0
                  ? `خريج ${safeMemberIndex + 1} من ${totalNamedMembers} · خيط ${state.threadLabel}`
                  : `${state.activeCount === 3 ? 'طقم كامل' : `${state.activeCount} قطع`} · خيط ${state.threadLabel} · عرض مصغّر`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {canSwitchMembers && (
              <div className="flex items-center gap-0.5 rounded-lg bg-[#ECE2CE] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67] p-0.5">
                <button
                  type="button"
                  onClick={handlePrevMember}
                  aria-label="الخريج السابق"
                  title="الخريج السابق"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[#1E2B33] dark:text-[#78D3DC] hover:bg-white/80 dark:hover:bg-[#264B53] cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMember}
                  aria-label="الخريج التالي"
                  title="الخريج التالي"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[#1E2B33] dark:text-[#78D3DC] hover:bg-white/80 dark:hover:bg-[#264B53] cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setMobileBarCollapsed(false)}
              className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#1E2B33] hover:bg-[#1C5D67] text-white text-[10.5px] font-bold flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs transition-colors"
            >
              <Maximize2 className="w-3 h-3" />
              <span>إظهار المعاينة</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const getCompactZoomLabel = (key: GraduationPreviewZoom) =>
    key === 'robe' ? 'الروب' : GRADUATION_VIEWBOX_PRESETS[key].label;

  return (
    <section
      className={`rounded-2xl border border-[#DFD2BA] dark:border-[#345E67] bg-[#FAF5EA] dark:bg-[#244951] ${
        isMobileDocked
          ? 'p-2 sm:p-2.5 lg:p-3.5 space-y-1.5 lg:space-y-2.5'
          : isMobileExpandedOverlay
          ? 'p-3 sm:p-3.5 lg:p-3.5 space-y-2.5 max-h-[72dvh] overflow-y-auto overscroll-contain lg:max-h-none lg:overflow-visible'
          : 'p-3 sm:p-4 space-y-3'
      } ${className}`}
      data-testid="graduation-preview-panel"
      data-mobile-docked={isMobileDocked ? 'true' : 'false'}
    >
      {/* Desktop / Full Header (hidden while docked on mobile) */}
      <div
        className={`${
          isMobileDocked ? 'hidden lg:flex' : 'flex'
        } items-center justify-between gap-2`}
      >
        <div className="min-w-0">
          <h3 className="text-sm font-black text-[#1E2B33] dark:text-white flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-[#CC7233] dark:text-[#F0B173] shrink-0" />
            <span className="truncate">معاينة طقم التخرج</span>
          </h3>
          <p className="text-[11px] font-medium text-[#6E6557] dark:text-[#98ACB8] mt-0.5 tabular-nums truncate">
            {state.activeCount === 0
              ? 'اختر قطعة واحدة على الأقل للمعاينة'
              : `${state.activeCount === 3 ? 'طقم كامل' : `${state.activeCount} قطع`}${safeQty > 1 ? ` · ${safeQty} قطعة` : ''}${designSummaryBrief ? ` · ${designSummaryBrief}` : ''}`}
          </p>
        </div>

        {/* Collapse button on mobile when expanded */}
        {isMobileExpandedOverlay ? (
          <button
            type="button"
            onClick={() => setMobileExpanded(false)}
            className="lg:hidden min-h-[34px] px-3 py-1 rounded-xl bg-[#1E2B33] text-white text-[11px] font-bold flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233]"
          >
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>تصغير</span>
          </button>
        ) : null}

        {/* Thread Color Quiet Indicator */}
        <div
          className={`${
            isMobileExpandedOverlay ? 'hidden lg:flex' : 'flex'
          } items-center gap-1.5 text-[11px] font-bold text-[#4A4338] dark:text-[#CBD8E0] shrink-0 max-w-[140px]`}
          title={`لون خيط التطريز: ${state.threadLabel}`}
        >
          <span
            className="w-3 h-3 rounded-full border border-black/15 dark:border-white/25 shrink-0"
            style={{ backgroundColor: state.threadHex }}
            aria-hidden="true"
          />
          <span className="truncate">{state.threadLabel}</span>
        </div>
      </div>

      {/* Stage + Mobile Compact Quick Controls Row */}
      <div className={isMobileDocked ? 'flex items-stretch gap-2.5 lg:block' : 'block'}>
        {/* Live Preview Stage */}
        <div
          className={`relative rounded-xl overflow-hidden border border-[#DFD2BA] dark:border-[#1E5245] dark:bg-[#0B221C] light-preview-swatch flex flex-col ${
            isMobileDocked
              ? 'w-[78px] min-[375px]:w-[86px] sm:w-[98px] lg:w-full shrink-0'
              : 'w-full'
          }`}
          style={{
            background: `linear-gradient(180deg, ${lightPalette.bgStart} 0%, ${lightPalette.bgEnd} 100%)`,
          }}
        >
          {/* Subtle Dark Mode Stage Atmospheric Tint (preserves true SVG fabric colors on top) */}
          <div
            aria-hidden="true"
            className="hidden dark:block pointer-events-none absolute inset-0 bg-[#041D17]/48"
          />

          {/* Dedicated Top Stage Toolbar (NEVER overlaps the cap!) */}
          {!state.isEmpty && (
            <div
              className={`relative z-[2] ${
                isMobileDocked ? 'hidden lg:flex' : 'flex'
              } items-center justify-between gap-2 px-3 py-2 border-b border-[#DFD2BA]/70 dark:border-[#1E5245] bg-[#FAF5EA]/80 dark:bg-[#071A15]/92 backdrop-blur-xs`}
            >
              <span className="text-[11px] font-bold text-[#5C5346] dark:text-[#A9B7C0] whitespace-nowrap">
                {isBackView ? 'المنظور الخلفي' : 'المنظور الأمامي'}
              </span>

              {showStudioControls && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewSide((prev) => (prev === 'front' ? 'back' : 'front'))}
                    aria-pressed={isBackView}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/90 hover:bg-white dark:bg-[#1E2B33] dark:hover:bg-[#144C40] border border-[#DFD2BA] dark:border-[#E08A3C]/40 text-[11px] font-bold text-[#1E2B33] dark:text-[#F2F4F5] flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <RotateCw className="w-3 h-3 text-[#CC7233] dark:text-[#F0A85E]" />
                    <span>{isBackView ? 'عرض أمامي' : 'عرض خلفي'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(true)}
                    data-testid="graduation-preview-fullscreen-btn"
                    aria-label="عرض المعاينة بشاشة كاملة"
                    title="عرض المعاينة بشاشة كاملة"
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#1E2B33] hover:bg-[#1C5D67] text-white text-[11px] font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Maximize2 className="w-3 h-3 text-[#F0B173]" />
                    <span>شاشة كاملة</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* SVG Canvas Area with Safe Padding (Border Frame scoped strictly around SVG) */}
          <div
            className={`relative z-[1] flex-1 flex items-center justify-center ${
              isMobileDocked
                ? 'p-1 lg:px-4 lg:py-2.5 cursor-pointer lg:cursor-default'
                : 'px-3 py-3 sm:px-5 sm:py-3.5'
            }`}
            onClick={isMobileDocked && showStudioControls ? () => setIsFullscreen(true) : undefined}
            title={isMobileDocked && showStudioControls ? 'اضغط لعرض المعاينة بشاشة كاملة' : undefined}
          >
            {/* Subtle Inner Corner Accents (Only in full/desktop canvas, strictly inside canvas area) */}
            <div
              aria-hidden="true"
              className={`${
                isMobileDocked ? 'hidden lg:block' : 'block'
              } pointer-events-none absolute inset-2 rounded-lg border border-[#CBBBA0]/35`}
            >
              <span className="absolute -top-px -right-px w-3 h-3 border-t-[1.5px] border-r-[1.5px] border-[#C59D56]/70 rounded-tr-lg" />
              <span className="absolute -top-px -left-px w-3 h-3 border-t-[1.5px] border-l-[1.5px] border-[#C59D56]/70 rounded-tl-lg" />
              <span className="absolute -bottom-px -right-px w-3 h-3 border-b-[1.5px] border-r-[1.5px] border-[#C59D56]/70 rounded-br-lg" />
              <span className="absolute -bottom-px -left-px w-3 h-3 border-b-[1.5px] border-l-[1.5px] border-[#C59D56]/70 rounded-bl-lg" />
            </div>

            <svg
              ref={svgRef}
              viewBox={state.viewBox}
              role="img"
              aria-label={stageLabel}
              data-testid="graduation-preview-svg"
              data-has-robe={String(state.hasRobe)}
              data-has-cap={String(state.hasCap)}
              data-has-sash={String(state.hasSash)}
              data-cap-style={resolvedDesign.capStyle}
              data-sash-style={resolvedDesign.sashStyle}
              data-robe-cut={resolvedDesign.robeCut}
              data-thread-hex={state.threadHex}
              className={`relative z-[1] w-full block transition-all duration-200 motion-reduce:transition-none ${
                isMobileDocked
                  ? wideShowcase
                    ? 'h-[96px] min-[375px]:h-[106px] sm:h-[116px] lg:h-[320px]'
                    : 'h-[96px] min-[375px]:h-[106px] sm:h-[116px] lg:h-[310px]'
                  : isMobileExpandedOverlay
                  ? wideShowcase
                    ? 'h-[250px] sm:h-[290px] lg:h-[320px]'
                    : 'h-[250px] sm:h-[290px] lg:h-[310px]'
                  : wideShowcase
                  ? 'h-[330px] sm:h-[375px] lg:h-[405px]'
                  : 'h-[285px] sm:h-[325px]'
              }`}
              preserveAspectRatio="xMidYMid meet"
            >
              {renderDefs()}

              {/* Studio Spotlight Halo */}
              <ellipse cx="160" cy="188" rx="152" ry="165" fill={`url(#${uid}_stage_halo)`} />

              {/* Subtle Architectural Atelier Pointed-Arch Gallery Frame */}
              <g pointerEvents="none" aria-hidden="true">
                <path
                  d="M42 380 V146 Q42 52 160 15 Q278 52 278 146 V380"
                  fill="none"
                  stroke={`url(#${uid}_arch_stroke)`}
                  strokeWidth="1.5"
                />
                <path
                  d="M50 380 V149 Q50 61 160 24 Q270 61 270 149 V380"
                  fill="none"
                  stroke={`url(#${uid}_arch_stroke)`}
                  strokeWidth="0.75"
                  strokeDasharray="3 3"
                  opacity="0.76"
                />
                <polygon
                  points="160,9.5 163.2,14.5 160,19.5 156.8,14.5"
                  fill="#C8A25B"
                  opacity="0.58"
                />
                {/* Delicate Gold Ceremonial Incense Burner (مبخرة) resting beside the arch */}
                {!state.isEmpty && zoom === 'fit' && (
                  <g transform="translate(238, 336)" opacity="0.62">
                    <path
                      d="M14 6 C17 2.5 11.5 -0.5 15 -4.5"
                      fill="none"
                      stroke="#E08A3C"
                      strokeWidth="1.25"
                      strokeLinecap="round"
                    />
                    <path
                      d="M5 12 H23 L20 20 H8 L5 12 Z"
                      fill="#E08A3C"
                      fillOpacity="0.16"
                      stroke="#E08A3C"
                      strokeWidth="1.35"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M10 20 H18 L21.5 34 H6.5 L10 20 Z"
                      fill="#E08A3C"
                      fillOpacity="0.12"
                      stroke="#E08A3C"
                      strokeWidth="1.35"
                      strokeLinejoin="round"
                    />
                    <ellipse cx="14" cy="36" rx="11" ry="2.2" fill="#8A6B3E" fillOpacity="0.16" />
                  </g>
                )}
              </g>

              {/* Soft Studio Floor Shadow Pool */}
              {!state.isEmpty && !state.capOnly && !state.sashOnly && (
                <ellipse
                  cx="160"
                  cy="381"
                  rx={resolvedDesign.robeCut === 'bisht_abaya' ? 112 : 98}
                  ry="11"
                  fill={`url(#${uid}_floor_pool)`}
                />
              )}

              {state.isEmpty ? (
                <g>
                  <circle
                    cx="160"
                    cy="185"
                    r="46"
                    fill="none"
                    stroke="#B5A389"
                    strokeWidth="1.5"
                    strokeDasharray="5 5"
                  />
                  <path d="M160 158 L194 172 L160 186 L126 172 Z" fill="#C8B69B" opacity="0.6" />
                  <path
                    d="M140 179 V194 Q160 202 180 194 V179"
                    fill="none"
                    stroke="#A08E74"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <text x="160" y="258" textAnchor="middle" fontSize="12" fontWeight="700" fill="#5C5346">
                    اختر قطعة من مكوّنات الطقم
                  </text>
                  <text x="160" y="277" textAnchor="middle" fontSize="10" fill="#8A7963">
                    لعرض المعاينة المباشرة هنا
                  </text>
                </g>
              ) : (
                <>
                  {state.hasRobe && renderRobe()}
                  {state.hasSash && renderSash()}
                  {state.hasCap && renderCap()}
                </>
              )}
            </svg>
          </div>

          {/* Live text caption cleanly below SVG stage (outside inner decorative frame) */}
          {state.hasSash && state.embroideryText && (
            <div
              className={`relative z-[2] ${
                isMobileDocked ? 'hidden lg:flex' : 'flex'
              } px-3 py-2 bg-[#FAF5EA]/95 dark:bg-[#071A15]/95 border-t border-[#E3D6BF] dark:border-[#1E5245] items-center justify-between gap-2`}
            >
              {canSwitchMembers ? (
                <button
                  type="button"
                  onClick={handlePrevMember}
                  data-testid="preview-member-prev"
                  aria-label="الخريج السابق"
                  title="الخريج السابق"
                  className="w-7 h-7 rounded-lg bg-[#ECE2CE] hover:bg-[#DFD2BA] dark:bg-[#1E2B33] dark:hover:bg-[#144C40] text-[#1E2B33] dark:text-[#A9B7C0] flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#CC7233]"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : null}

              <div className="min-w-0 flex-1 text-center">
                {state.isAutoMemberName && totalNamedMembers > 0 && (
                  <div className="text-[10px] font-bold text-[#6E6557] dark:text-[#B9D7CE] leading-tight tabular-nums flex items-center justify-center gap-1">
                    <Users className="w-3 h-3 text-[#CC7233] dark:text-[#F0A85E]" aria-hidden="true" />
                    <span>
                      خريج {safeMemberIndex + 1} من {totalNamedMembers}
                    </span>
                  </div>
                )}
                <span
                  data-testid="preview-stage-embroidery-caption"
                  className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5] break-words block leading-snug"
                >
                  {state.embroideryText}
                </span>
              </div>

              {canSwitchMembers ? (
                <button
                  type="button"
                  onClick={handleNextMember}
                  data-testid="preview-member-next"
                  aria-label="الخريج التالي"
                  title="الخريج التالي"
                  className="w-7 h-7 rounded-lg bg-[#ECE2CE] hover:bg-[#DFD2BA] dark:bg-[#1E2B33] dark:hover:bg-[#144C40] text-[#1E2B33] dark:text-[#A9B7C0] flex items-center justify-center shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#CC7233]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          )}
        </div>

        {/* Mobile Docked Compact Quick Controls (Clean, calm, flush side-by-side layout) */}
        {isMobileDocked && (
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5 lg:hidden">
            {/* 1. Clean Embroidery / Active Graduate Status Bar */}
            {state.hasSash ? (
              <div
                data-testid="graduation-embroidery-live-ribbon"
                className={`px-2.5 py-1.5 rounded-xl border bg-[#F3EBD9]/95 dark:bg-[#141E26] border-[#DFD2BA] dark:border-[#345E67] flex items-center justify-between gap-2 transition-all ${
                  zoom === 'sash'
                    ? 'ring-1.5 ring-[#CC7233] border-[#CC7233]'
                    : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] text-[#6E6557] dark:text-[#98ACB8] leading-tight">
                    <span className="flex items-center -space-x-1 space-x-reverse shrink-0" aria-hidden="true">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/80 dark:border-[#1E2B33]"
                        style={{ backgroundColor: safeSashHex }}
                      />
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/80 dark:border-[#1E2B33]"
                        style={{ backgroundColor: state.threadHex }}
                      />
                    </span>
                    <span className="font-bold truncate">
                      {state.isAutoMemberName && totalNamedMembers > 0
                        ? `وشاح الخريج · خيط ${state.threadLabel}`
                        : `الوشاح · خيط ${state.threadLabel}`}
                    </span>
                  </div>
                  <div
                    data-testid="preview-ribbon-embroidery-text"
                    className="text-xs font-black text-[#1E2B33] dark:text-white leading-snug truncate mt-0.5 select-text"
                    title={state.embroideryText || 'نص تطريز الوشاح'}
                  >
                    {state.embroideryText || 'نص تطريز الوشاح'}
                  </div>
                </div>

                {canSwitchMembers && (
                  <div
                    className="flex items-center gap-0.5 rounded-lg bg-[#E7DCC6] dark:bg-[#182832] p-0.5 shrink-0"
                    role="group"
                    aria-label="التبديل بين الخريجين في المعاينة"
                  >
                    <button
                      type="button"
                      onClick={handlePrevMember}
                      data-testid="preview-member-prev"
                      aria-label="الخريج السابق"
                      className="w-6 h-6 rounded-md flex items-center justify-center text-[#1E2B33] dark:text-[#78D3DC] hover:bg-white/70 cursor-pointer transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <span
                      data-testid="preview-member-counter"
                      className="text-[10px] font-black text-[#1E2B33] dark:text-white px-0.5 tabular-nums"
                    >
                      {safeMemberIndex + 1}/{totalNamedMembers}
                    </span>
                    <button
                      type="button"
                      onClick={handleNextMember}
                      data-testid="preview-member-next"
                      aria-label="الخريج التالي"
                      className="w-6 h-6 rounded-md flex items-center justify-center text-[#1E2B33] dark:text-[#78D3DC] hover:bg-white/70 cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F3EBD9] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67] text-[11px]">
                <span className="font-bold text-[#1E2B33] dark:text-white truncate">
                  {designSummaryBrief || 'طقم التخرج'}
                </span>
                <span className="text-[10px] text-[#6E6557] dark:text-[#98ACB8] shrink-0">
                  {state.activeCount === 0 ? 'اختر قطعة' : `${state.activeCount} قطع`}
                </span>
              </div>
            )}

            {/* 2. Clean 1-Row Zoom Switcher */}
            {showStudioControls && (
              <div
                className="grid grid-cols-4 gap-0.5 p-0.5 rounded-xl bg-[#ECE2CE] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67]"
                role="group"
                aria-label="تكبير المعاينة السريع"
              >
                {ZOOM_KEYS.map((key) => {
                  const active = zoom === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setZoom(key)}
                      className={`h-[28px] px-1 rounded-lg text-[10.5px] font-bold cursor-pointer whitespace-nowrap transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                        active
                          ? 'bg-[#1E2B33] text-white shadow-2xs'
                          : 'text-[#4A4338] dark:text-[#98ACB8] hover:text-[#1E2B33] dark:hover:text-white'
                      }`}
                    >
                      {getCompactZoomLabel(key)}
                    </button>
                  );
                })}
              </div>
            )}

            {/* 3. Clean Action Row: Flip + Expand/Colors + Collapse */}
            {showStudioControls && (
              <div className="flex items-center gap-1.5">
                {!state.isEmpty && (
                  <button
                    type="button"
                    onClick={() => setViewSide((prev) => (prev === 'front' ? 'back' : 'front'))}
                    aria-pressed={isBackView}
                    aria-label={isBackView ? 'عرض أمامي' : 'عرض خلفي'}
                    className="h-[30px] px-2 rounded-lg bg-[#F3EBD9] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67] text-[10.5px] font-bold text-[#1E2B33] dark:text-white flex items-center justify-center gap-1 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <RotateCw className="w-3 h-3 text-[#CC7233] dark:text-[#F0B173] shrink-0" aria-hidden="true" />
                    <span>{isBackView ? 'أمامي' : 'خلفي'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMobileExpanded(true)}
                  className="flex-1 h-[30px] px-2 rounded-lg bg-[#1E2B33] hover:bg-[#1C5D67] text-white text-[10.5px] font-bold flex items-center justify-center gap-1.5 min-w-0 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <span className="flex items-center -space-x-1 space-x-reverse shrink-0" aria-hidden="true">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/75"
                      style={{ backgroundColor: safeRobeHex }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/75"
                      style={{ backgroundColor: safeSashHex }}
                    />
                  </span>
                  <span className="truncate">تكبير والألوان</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMobileBarCollapsed(true)}
                  title="تصغير المعاينة إلى شريط رفيع"
                  aria-label="تصغير المعاينة إلى شريط رفيع"
                  className="h-[30px] px-2 rounded-lg bg-[#ECE2CE] dark:bg-[#264B53] border border-[#D8C8AC] dark:border-[#345E67] text-[10.5px] font-bold text-[#4A4338] dark:text-[#CBD8E0] flex items-center justify-center gap-0.5 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <ChevronDown className="w-3.5 h-3.5 text-[#CC7233] dark:text-[#F0B173]" />
                  <span>إخفاء</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Studio Controls (always shown on lg:; shown on mobile when expanded or non-docked) */}
      {showStudioControls && (
        <div
          className={`${
            isMobileDocked ? 'hidden lg:block' : 'block'
          } space-y-2.5 pt-0.5`}
        >
          {/* Zoom & Lighting Controls */}
          <div className={wideShowcase ? 'grid grid-cols-1 md:grid-cols-2 gap-2' : 'space-y-2'}>
            {/* Zoom Controls Row */}
            <div
              className="flex items-center gap-0.5 p-1 rounded-xl bg-[#ECE2CE] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67] w-full"
              role="group"
              aria-label="تكبير المعاينة"
            >
              <ZoomIn className="w-3.5 h-3.5 text-[#8A7963] dark:text-[#8CA0AC] mx-1 shrink-0" aria-hidden="true" />
              {ZOOM_KEYS.map((key) => {
                const active = zoom === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setZoom(key)}
                    className={`flex-1 min-h-[32px] px-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                      active
                        ? 'bg-[#FAF5EA] dark:bg-[#1E313B] text-[#1E2B33] dark:text-white shadow-2xs'
                        : 'text-[#5C5346] dark:text-[#98ACB8] hover:text-[#1E2B33] dark:hover:text-white'
                    }`}
                  >
                    {getCompactZoomLabel(key)}
                  </button>
                );
              })}
            </div>

            {/* Lighting Controls Row */}
            <div
              className="flex items-center gap-0.5 p-1 rounded-xl bg-[#ECE2CE] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67] w-full"
              role="group"
              aria-label="إضاءة المعاينة"
            >
              {LIGHTING_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = lighting === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    title={`إضاءة ${opt.label}`}
                    aria-label={`إضاءة ${opt.label}`}
                    onClick={() => setLighting(opt.id)}
                    className={`flex-1 min-h-[32px] px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#CC7233] ${
                      active
                        ? 'bg-[#1E2B33] text-white shadow-2xs'
                        : 'text-[#5C5346] dark:text-[#98ACB8] hover:text-[#1E2B33] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fabric Color Swatches */}
          {(state.hasRobe || state.hasSash) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-[#E6DAC4] dark:border-[#345E67]">
              {state.hasRobe && (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8] whitespace-nowrap">
                    لون الروب والقبعة
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="لون الروب والقبعة">
                    {GRADUATION_ROBE_SWATCHES.map((sw) => {
                      const active = safeRobeHex === normalizeHex(sw.hex);
                      const isLightSwatch = getRelativeLuminance(sw.hex) > 0.72;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          aria-pressed={active}
                          aria-label={`روب ${sw.label}`}
                          title={sw.label}
                          onClick={() => setRobeColor(sw.hex)}
                          className={`relative overflow-hidden w-7 h-7 rounded-full cursor-pointer transition-all duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                            active
                              ? 'ring-2 ring-offset-2 ring-[#E08A3C] ring-offset-[#FAF5EA] dark:ring-offset-[#1E2B33] scale-105 shadow-sm'
                              : isLightSwatch
                              ? 'border border-[#B5A389] dark:border-white/35 hover:scale-105'
                              : 'border border-black/25 dark:border-white/30 hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: sw.hex,
                            backgroundImage:
                              'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 64%)',
                          }}
                        >
                          <FabricWeaveTextureOverlay kind="twill" opacity={0.32} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {state.hasSash && (
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8] whitespace-nowrap">
                    لون الشال / الوشاح
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="لون الشال والوشاح">
                    {GRADUATION_SASH_SWATCHES.map((sw) => {
                      const active = safeSashHex === normalizeHex(sw.hex);
                      const isLightSwatch = getRelativeLuminance(sw.hex) > 0.72;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          aria-pressed={active}
                          aria-label={`وشاح ${sw.label}`}
                          title={sw.label}
                          onClick={() => setSashColor(sw.hex)}
                          className={`relative overflow-hidden w-7 h-7 rounded-full cursor-pointer transition-all duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[#E08A3C] ${
                            active
                              ? 'ring-2 ring-offset-2 ring-[#E08A3C] ring-offset-[#FAF5EA] dark:ring-offset-[#1E2B33] scale-105 shadow-sm'
                              : isLightSwatch
                              ? 'border border-[#B5A389] dark:border-white/35 hover:scale-105'
                              : 'border border-black/25 dark:border-white/30 hover:scale-105'
                          }`}
                          style={{
                            backgroundColor: sw.hex,
                            backgroundImage:
                              'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0) 64%)',
                          }}
                        >
                          <FabricWeaveTextureOverlay kind="twill" opacity={0.32} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Optional subtle batch metadata footer */}
      {state.batchLabel && (
        <div
          className={`${
            isMobileDocked ? 'hidden lg:flex' : 'flex'
          } text-[11px] text-[#5C5346] dark:text-[#98ACB8] pt-1.5 border-t border-[#E6DAC4] dark:border-[#345E67] items-center justify-between gap-2`}
        >
          <span className="font-medium shrink-0">الجهة / الدفعة</span>
          <span className="font-bold text-[#1E2B33] dark:text-white truncate">{state.batchLabel}</span>
        </div>
      )}

      {/* Fullscreen Studio Showcase Overlay (Portal) */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="معاينة طقم التخرج بشاشة كاملة"
            data-testid="graduation-preview-fullscreen-modal"
            dir="rtl"
            className="fixed inset-0 z-[95] bg-[#0E171D]/90 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-5"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsFullscreen(false);
            }}
          >
            <div className="w-full max-w-4xl max-h-[94dvh] rounded-2xl border border-[#DFD2BA]/70 dark:border-[#345E67] bg-[#FAF5EA] dark:bg-[#244951] shadow-2xl flex flex-col overflow-hidden">
              {/* Fullscreen Header */}
              <div className="px-3.5 sm:px-4 py-3 border-b border-[#E3D6BF] dark:border-[#345E67] flex items-center justify-between gap-3 bg-[#F3EBD9]/75 dark:bg-[#141E26]">
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-[#1E2B33] dark:text-white flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-[#CC7233] dark:text-[#F0B173] shrink-0" />
                    <span className="truncate">معاينة طقم التخرج</span>
                  </h3>
                  {designSummaryBrief && (
                    <p className="text-[11px] text-[#6E6557] dark:text-[#98ACB8] truncate mt-0.5">
                      {designSummaryBrief}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  aria-label="إغلاق عرض الشاشة الكاملة"
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1E2B33] hover:bg-[#1C5D67] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                  <span>إغلاق</span>
                </button>
              </div>

              {/* Fullscreen Stage */}
              <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-5 space-y-3">
                <div
                  className="relative rounded-xl overflow-hidden border border-[#DFD2BA] dark:border-[#345E67] light-preview-swatch w-full flex flex-col"
                  style={{
                    background: `linear-gradient(180deg, ${lightPalette.bgStart} 0%, ${lightPalette.bgEnd} 100%)`,
                  }}
                >
                  {/* Clean Top Bar inside Fullscreen Stage (Zero overlap with cap) */}
                  {!state.isEmpty && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[#DFD2BA]/70 bg-[#FAF5EA]/75">
                      <span className="text-[11px] font-bold text-[#5C5346]">
                        {isBackView ? 'المنظور الخلفي' : 'المنظور الأمامي'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setViewSide((prev) => (prev === 'front' ? 'back' : 'front'))}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-white/95 hover:bg-white border border-[#DFD2BA] text-xs font-bold text-[#1E2B33] flex items-center gap-1.5 shadow-2xs whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-[#CC7233]" />
                        <span>{isBackView ? 'عرض أمامي' : 'عرض خلفي'}</span>
                      </button>
                    </div>
                  )}

                  {/* SVG Canvas with Scoped Inner Frame */}
                  <div className="relative px-4 py-4 sm:px-6 sm:py-5">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-2.5 rounded-lg border border-[#CBBBA0]/35"
                    >
                      <span className="absolute -top-px -right-px w-3.5 h-3.5 border-t-[1.5px] border-r-[1.5px] border-[#C59D56]/75 rounded-tr-lg" />
                      <span className="absolute -top-px -left-px w-3.5 h-3.5 border-t-[1.5px] border-l-[1.5px] border-[#C59D56]/75 rounded-tl-lg" />
                      <span className="absolute -bottom-px -right-px w-3.5 h-3.5 border-b-[1.5px] border-r-[1.5px] border-[#C59D56]/75 rounded-br-lg" />
                      <span className="absolute -bottom-px -left-px w-3.5 h-3.5 border-b-[1.5px] border-l-[1.5px] border-[#C59D56]/75 rounded-bl-lg" />
                    </div>

                    <svg
                      viewBox={state.viewBox}
                      role="img"
                      aria-label={stageLabel}
                      className="relative z-[1] w-full h-[min(48dvh,430px)] block transition-all duration-200 motion-reduce:transition-none"
                      preserveAspectRatio="xMidYMid meet"
                    >
                      {renderDefs()}
                      <ellipse cx="160" cy="188" rx="152" ry="165" fill={`url(#${uid}_stage_halo)`} />
                      <g pointerEvents="none" aria-hidden="true">
                        <path
                          d="M42 380 V146 Q42 52 160 15 Q278 52 278 146 V380"
                          fill="none"
                          stroke={`url(#${uid}_arch_stroke)`}
                          strokeWidth="1.25"
                        />
                        <path
                          d="M50 380 V149 Q50 61 160 24 Q270 61 270 149 V380"
                          fill="none"
                          stroke={`url(#${uid}_arch_stroke)`}
                          strokeWidth="0.65"
                          strokeDasharray="3 3"
                          opacity="0.72"
                        />
                        <polygon
                          points="160,9.5 163.2,14.5 160,19.5 156.8,14.5"
                          fill="#C8A25B"
                          opacity="0.48"
                        />
                      </g>
                      {!state.isEmpty && !state.capOnly && !state.sashOnly && (
                        <ellipse
                          cx="160"
                          cy="381"
                          rx={resolvedDesign.robeCut === 'bisht_abaya' ? 112 : 98}
                          ry="11"
                          fill={`url(#${uid}_floor_pool)`}
                        />
                      )}
                      {!state.isEmpty && (
                        <>
                          {state.hasRobe && renderRobe()}
                          {state.hasSash && renderSash()}
                          {state.hasCap && renderCap()}
                        </>
                      )}
                    </svg>
                  </div>

                  {/* Clean Embroidery Caption Strip (outside inner decorative frame) */}
                  {state.hasSash && state.embroideryText && (
                    <div className="px-3.5 py-2.5 bg-[#FAF5EA]/95 border-t border-[#E3D6BF] flex items-center justify-between gap-2">
                      {canSwitchMembers ? (
                        <button
                          type="button"
                          onClick={handlePrevMember}
                          aria-label="الخريج السابق"
                          className="w-8 h-8 rounded-lg bg-[#ECE2CE] hover:bg-[#DFD2BA] text-[#1E2B33] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      ) : null}
                      <div className="min-w-0 flex-1 text-center">
                        {state.isAutoMemberName && totalNamedMembers > 0 && (
                          <div className="text-[10.5px] font-bold text-[#6E6557] leading-tight tabular-nums flex items-center justify-center gap-1">
                            <Users className="w-3 h-3 text-[#CC7233]" />
                            <span>خريج {safeMemberIndex + 1} من {totalNamedMembers}</span>
                          </div>
                        )}
                        <span className="text-sm font-black text-[#1E2B33] break-words block leading-snug">
                          {state.embroideryText}
                        </span>
                      </div>
                      {canSwitchMembers ? (
                        <button
                          type="button"
                          onClick={handleNextMember}
                          aria-label="الخريج التالي"
                          className="w-8 h-8 rounded-lg bg-[#ECE2CE] hover:bg-[#DFD2BA] text-[#1E2B33] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>

                {/* Fullscreen Studio Controls (Single-line buttons, never wrap) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[#ECE2CE] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67]">
                    <ZoomIn className="w-3.5 h-3.5 text-[#8A7963] dark:text-[#8CA0AC] mx-1 shrink-0" />
                    {ZOOM_KEYS.map((key) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={zoom === key}
                        onClick={() => setZoom(key)}
                        className={`flex-1 min-h-[34px] px-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                          zoom === key
                            ? 'bg-[#FAF5EA] dark:bg-[#1E313B] text-[#1E2B33] dark:text-white shadow-2xs'
                            : 'text-[#5C5346] dark:text-[#98ACB8] hover:text-[#1E2B33] dark:hover:text-white'
                        }`}
                      >
                        {getCompactZoomLabel(key)}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-0.5 p-1 rounded-xl bg-[#ECE2CE] dark:bg-[#141E26] border border-[#DFD2BA] dark:border-[#345E67]">
                    {LIGHTING_OPTIONS.map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={lighting === opt.id}
                          onClick={() => setLighting(opt.id)}
                          className={`flex-1 min-h-[34px] px-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                            lighting === opt.id
                              ? 'bg-[#1E2B33] text-white shadow-2xs'
                              : 'text-[#5C5346] dark:text-[#98ACB8] hover:text-[#1E2B33] dark:hover:text-white'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fullscreen Swatches */}
                {(state.hasRobe || state.hasSash) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#E6DAC4] dark:border-[#345E67]">
                    {state.hasRobe && (
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8] whitespace-nowrap">
                          لون الروب والقبعة
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {GRADUATION_ROBE_SWATCHES.map((sw) => {
                            const active = safeRobeHex === normalizeHex(sw.hex);
                            const isLightSwatch = getRelativeLuminance(sw.hex) > 0.72;
                            return (
                              <button
                                key={sw.id}
                                type="button"
                                aria-pressed={active}
                                aria-label={`روب ${sw.label}`}
                                title={sw.label}
                                onClick={() => setRobeColor(sw.hex)}
                                className={`w-6 h-6 rounded-full cursor-pointer transition-all duration-150 motion-reduce:transition-none ${
                                  active
                                    ? 'ring-2 ring-offset-2 ring-[#CC7233] ring-offset-[#FAF5EA] dark:ring-offset-[#1E2B33] scale-105 shadow-xs'
                                    : isLightSwatch
                                    ? 'border border-[#B5A389] dark:border-white/35 hover:scale-105'
                                    : 'border border-black/20 dark:border-white/25 hover:scale-105'
                                }`}
                                style={{
                                  backgroundColor: sw.hex,
                                  backgroundImage:
                                    'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 62%)',
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {state.hasSash && (
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold text-[#6E6557] dark:text-[#98ACB8] whitespace-nowrap">
                          لون الشال / الوشاح
                        </span>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {GRADUATION_SASH_SWATCHES.map((sw) => {
                            const active = safeSashHex === normalizeHex(sw.hex);
                            const isLightSwatch = getRelativeLuminance(sw.hex) > 0.72;
                            return (
                              <button
                                key={sw.id}
                                type="button"
                                aria-pressed={active}
                                aria-label={`وشاح ${sw.label}`}
                                title={sw.label}
                                onClick={() => setSashColor(sw.hex)}
                                className={`w-6 h-6 rounded-full cursor-pointer transition-all duration-150 motion-reduce:transition-none ${
                                  active
                                    ? 'ring-2 ring-offset-2 ring-[#CC7233] ring-offset-[#FAF5EA] dark:ring-offset-[#1E2B33] scale-105 shadow-xs'
                                    : isLightSwatch
                                    ? 'border border-[#B5A389] dark:border-white/35 hover:scale-105'
                                    : 'border border-black/20 dark:border-white/25 hover:scale-105'
                                }`}
                                style={{
                                  backgroundColor: sw.hex,
                                  backgroundImage:
                                    'radial-gradient(circle at 30% 28%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 62%)',
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
};

export const GraduationPreviewSVG = React.memo(GraduationPreviewSVGComponent);
GraduationPreviewSVG.displayName = 'GraduationPreviewSVG';
