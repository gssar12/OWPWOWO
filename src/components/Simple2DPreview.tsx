import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  RotateCcw,
  Check,
  Scissors,
  Layers,
  Palette,
  User,
  Baby,
  Sparkles,
  Sun,
  Flame,
  Zap,
  Moon,
  Eye,
  Ruler,
  Maximize2,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { AtelierColorPicker } from './ui/AtelierColorPicker';
import { ThobeDesignOptions, WorkshopType, ClientMeasurements } from '../types';
import {
  getThobeLandmarks,
  generateTorsoPath,
  getPlacketVerticalSpan,
} from '../utils/thobeGeometry';
import {
  PREVIEW_COLORS,
  THOBE_POPULAR_COLORS,
  THOBE_COLOR_CATEGORIES,
  getThobeColorName,
  COLLAR_STYLES,
  THOBE_SLEEVE_STYLES,
  CUFF_STYLES,
  POCKET_STYLES,
  PLACKET_STYLES,
  FABRIC_TEXTURES,
  THOBE_LIGHTING_MODES,
  ThobeLightingMode,
} from '../data/thobeDesignOptions';
import { computeThobeShaderPalette } from './thobe/thobePreviewTheme';
import { ThobeCompactSvg } from './thobe/ThobeCompactSvg';
import { ThobeStudioSvg } from './thobe/ThobeStudioSvg';
import { FabricWeaveTextureOverlay } from '../utils/fabricTextureAssets';

export type ThobePreviewPart = 'collar' | 'cuff' | 'placket' | 'pocket' | 'cut' | 'fabric';
export type ZoomLevel = 'fit' | 'collar' | 'chest' | 'cuff' | 'hem';

export interface Simple2DPreviewProps {
  workshopType?: WorkshopType;
  thobeOptions?: Partial<ThobeDesignOptions>;
  measurements?: Partial<ClientMeasurements> | null;
  initialShowMeasurements?: boolean;
  compact?: boolean;
  compactLayout?: 'row' | 'showcase';
  showControls?: boolean;
  showSummary?: boolean;
  className?: string;
  title?: string;
  subtitle?: string;
  onColorChange?: (colorHex: string, colorName: string) => void;
  onAgeCategoryChange?: (category: 'adult' | 'kids') => void;
  onViewAngleChange?: (angle: 'front' | 'back') => void;
  viewSide?: 'front' | 'back';
  onLightingChange?: (mode: ThobeLightingMode) => void;
  onPartClick?: (part: ThobePreviewPart) => void;
  onCuffStyleChange?: (cuffStyle: string, cuffName?: string) => void;
  onSleeveStyleChange?: (sleeveStyle: string, sleeveName?: string) => void;
  activeHighlightPart?: ThobePreviewPart | null;
  forceLightSurface?: boolean;
}

const ZOOM_ITEMS: Array<{ id: ZoomLevel; label: string; title: string }> = [
  { id: 'fit', label: 'كامل', title: 'عرض كامل القامة' },
  { id: 'collar', label: 'الياقة', title: 'تقريب لتركيز الياقة والرقبة' },
  { id: 'chest', label: 'الصدر', title: 'تقريب لتركيز الصدر والجبزور والجيب' },
  { id: 'cuff', label: 'الكبك', title: 'تقريب لتركيز الأكمام والكبك' },
  { id: 'hem', label: 'الجلوة', title: 'تقريب لفحص وسع الجلوة وأسفل الثوب' },
];

const BRIGHT_SWATCH_SET = new Set([
  '#FFFFFF',
  '#FAF9F6',
  '#F8F6EE',
  '#F3EBDD',
  '#EBF1F5',
  '#FBF7EA',
  '#F4F0E8',
  '#ECE5D8',
  '#EDE6DA',
  '#E3E5E8',
]);

const Simple2DPreviewInner: React.FC<Simple2DPreviewProps> = ({
  thobeOptions = {},
  measurements = null,
  initialShowMeasurements = false,
  compact = false,
  compactLayout = 'row',
  showControls = true,
  showSummary = true,
  className = '',
  title,
  onColorChange,
  onAgeCategoryChange,
  onViewAngleChange,
  viewSide,
  onLightingChange,
  onPartClick,
  onCuffStyleChange,
  onSleeveStyleChange,
  activeHighlightPart = null,
  forceLightSurface = false,
}) => {
  // Keep latest callbacks in a ref so parent inline lambdas never force SVG re-renders
  const callbacksRef = useRef({
    onColorChange,
    onAgeCategoryChange,
    onViewAngleChange,
    onLightingChange,
    onPartClick,
    onCuffStyleChange,
    onSleeveStyleChange,
  });
  callbacksRef.current = {
    onColorChange,
    onAgeCategoryChange,
    onViewAngleChange,
    onLightingChange,
    onPartClick,
    onCuffStyleChange,
    onSleeveStyleChange,
  };

  const [activeColor, setActiveColor] = useState<string>(
    () => thobeOptions?.thobeColor || '#FFFFFF'
  );
  const [viewAngle, setViewAngle] = useState<'front' | 'back'>(viewSide || 'front');
  const [zoomLevel, setZoomLevel] = useState<ZoomLevel>('fit');
  const [hoveredPart, setHoveredPart] = useState<ThobePreviewPart | null>(null);
  const [localLighting, setLocalLighting] = useState<ThobeLightingMode>(
    () => (thobeOptions?.lighting as ThobeLightingMode) || 'natural'
  );
  const [selectedColorCategory, setSelectedColorCategory] = useState<string>('popular');
  const [showColorCategories, setShowColorCategories] = useState<boolean>(false);
  const [showMeasurements, setShowMeasurements] = useState<boolean>(
    initialShowMeasurements ?? false
  );
  const [hoveredMeasurement, setHoveredMeasurement] = useState<string | null>(null);
  const [showMannequinStand, setShowMannequinStand] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [localAgeMode, setLocalAgeMode] = useState<'adult' | 'kids'>(() => {
    if (thobeOptions?.ageCategory) return thobeOptions.ageCategory;
    if (thobeOptions?.cutStyle?.startsWith('kids')) return 'kids';
    return 'adult';
  });

  const [localSleeveStyle, setLocalSleeveStyle] = useState<string>(
    () => thobeOptions?.sleeveStyle || 'classic_straight'
  );
  const [localCuffStyle, setLocalCuffStyle] = useState<string>(
    () => thobeOptions?.cuffStyle || 'plain'
  );

  useEffect(() => {
    if (thobeOptions?.thobeColor) {
      setActiveColor(thobeOptions.thobeColor);
    }
  }, [thobeOptions?.thobeColor]);

  useEffect(() => {
    if (thobeOptions?.ageCategory) {
      setLocalAgeMode(thobeOptions.ageCategory);
    } else if (thobeOptions?.cutStyle?.startsWith('kids')) {
      setLocalAgeMode('kids');
    }
  }, [thobeOptions?.ageCategory, thobeOptions?.cutStyle]);

  useEffect(() => {
    if (thobeOptions?.lighting) {
      setLocalLighting(thobeOptions.lighting as ThobeLightingMode);
    }
  }, [thobeOptions?.lighting]);

  useEffect(() => {
    if (viewSide) {
      setViewAngle(viewSide);
    }
  }, [viewSide]);

  useEffect(() => {
    if (thobeOptions?.sleeveStyle) {
      setLocalSleeveStyle(thobeOptions.sleeveStyle);
    }
  }, [thobeOptions?.sleeveStyle]);

  useEffect(() => {
    if (thobeOptions?.cuffStyle) {
      setLocalCuffStyle(thobeOptions.cuffStyle);
    }
  }, [thobeOptions?.cuffStyle]);

  // Capture-phase Escape handler so fullscreen closes cleanly without closing parent order modals
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isFullscreen]);

  const effectiveColor = activeColor || '#FFFFFF';
  const effectiveLighting = localLighting;

  const rawCutStyle = thobeOptions?.cutStyle || 'saudi_classic';
  const collarStyle = thobeOptions?.collarStyle || 'collar_turn_down';
  const pocketStyle = thobeOptions?.pocketStyle || 'external_pointed';
  const placketStyle = thobeOptions?.placketStyle || 'hidden_zip';
  const cuffStyle = localCuffStyle || thobeOptions?.cuffStyle || 'plain';
  const sleeveStyle = localSleeveStyle || thobeOptions?.sleeveStyle || 'classic_straight';
  const buttonType = thobeOptions?.buttonType || 'pearl';
  const fabricTexture = thobeOptions?.fabricTexture || 'semi_crisp';
  const embroideryInitial = thobeOptions?.embroideryInitial || '';
  const backPleatStyle = thobeOptions?.backPleatStyle || 'single_inverted';

  const isKidMode = localAgeMode === 'kids';
  const cutStyle = isKidMode
    ? rawCutStyle.startsWith('kids')
      ? rawCutStyle
      : 'kids_classic'
    : rawCutStyle.startsWith('kids')
    ? 'saudi_classic'
    : rawCutStyle;

  const effectiveMeasurements = useMemo(() => {
    return {
      unit: measurements?.unit || 'inch',
      totalLength: measurements?.totalLength ?? (isKidMode ? 38.0 : 58.0),
      shoulder: measurements?.shoulder ?? (isKidMode ? 13.0 : 18.5),
      chest: measurements?.chest ?? (isKidMode ? 16.0 : 24.0),
      sleeveLength: measurements?.sleeveLength ?? (isKidMode ? 17.0 : 25.0),
      neck: measurements?.neck ?? (isKidMode ? 12.0 : 16.5),
      thobeBottomWidth: measurements?.thobeBottomWidth ?? (isKidMode ? 24.0 : 32.0),
      wrist: measurements?.wrist ?? (isKidMode ? 6.0 : 8.0),
    };
  }, [
    measurements?.unit,
    measurements?.totalLength,
    measurements?.shoulder,
    measurements?.chest,
    measurements?.sleeveLength,
    measurements?.neck,
    measurements?.thobeBottomWidth,
    measurements?.wrist,
    isKidMode,
  ]);

  const unitSuffix = effectiveMeasurements.unit === 'cm' ? 'سم' : 'إنش';

  const collarItem = COLLAR_STYLES.find((c) => c.id === collarStyle);
  const collarName = collarItem?.shortName || collarItem?.name || thobeOptions?.collarName || 'قلاب سعودي';
  const collarFullName = collarItem?.name || thobeOptions?.collarName || 'قلاب سعودي تقليدي';

  const cuffItem = CUFF_STYLES.find((c) => c.id === cuffStyle);
  const cuffName =
    cuffItem?.shortName ||
    cuffItem?.name ||
    thobeOptions?.cuffName ||
    (isKidMode ? 'مطاط مرن' : 'كف سادة');
  const cuffFullName =
    cuffItem?.name || thobeOptions?.cuffName || (isKidMode ? 'مطاط مرن للأطفال' : 'كف عادي (سادة)');

  const pocketItem = POCKET_STYLES.find((p) => p.id === pocketStyle);
  const pocketName = pocketItem?.shortName || pocketItem?.name || thobeOptions?.pocketName || 'مدبب سداسي';
  const pocketFullName = pocketItem?.name || thobeOptions?.pocketName || 'جيب صدر مدبب سداسي';

  const placketItem = PLACKET_STYLES.find((p) => p.id === placketStyle);
  const placketName = placketItem?.shortName || placketItem?.name || thobeOptions?.placketName || 'سحاب مخفي';
  const placketFullName = placketItem?.name || thobeOptions?.placketName || 'سحاب مخفي فاخر';

  const cutName = isKidMode ? 'ثوب أطفال' : 'ثوب رجالي';

  const colorItem = PREVIEW_COLORS.find((c) => c.id.toLowerCase() === effectiveColor.toLowerCase());
  const colorName =
    colorItem?.name || getThobeColorName(effectiveColor) || thobeOptions?.thobeColorName || 'أبيض ناصع';

  const textureItem = FABRIC_TEXTURES.find((t) => t.id === fabricTexture);
  const textureName = textureItem?.shortName || thobeOptions?.fabricTextureName || textureItem?.name || 'نصف واقف';
  const textureFullName = thobeOptions?.fabricTextureName || textureItem?.name || 'نصف واقف (متوازن)';

  const backPleatName =
    backPleatStyle === 'single_inverted'
      ? 'كسرة وسطية مخفية'
      : backPleatStyle === 'double_side'
      ? 'كسرتين جانبيتين'
      : 'سادة بدون كسرة';

  const lightingItem =
    THOBE_LIGHTING_MODES.find((l) => l.id === effectiveLighting) || THOBE_LIGHTING_MODES[0];

  const palette = useMemo(
    () => computeThobeShaderPalette(effectiveColor, effectiveLighting, buttonType),
    [effectiveColor, effectiveLighting, buttonType]
  );

  const landmarks = useMemo(
    () => getThobeLandmarks(isKidMode, sleeveStyle, cutStyle),
    [isKidMode, sleeveStyle, cutStyle]
  );

  const torsoPath = useMemo(
    () => generateTorsoPath(cutStyle, isKidMode, sleeveStyle),
    [cutStyle, isKidMode, sleeveStyle]
  );

  const placketSpan = useMemo(
    () => getPlacketVerticalSpan(collarStyle, isKidMode),
    [collarStyle, isKidMode]
  );

  const handleColorSelect = useCallback((hex: string, name: string) => {
    setActiveColor(hex);
    callbacksRef.current.onColorChange?.(hex, name);
  }, []);

  const handleToggleAgeMode = useCallback((mode: 'adult' | 'kids') => {
    setLocalAgeMode(mode);
    callbacksRef.current.onAgeCategoryChange?.(mode);
  }, []);

  const handleToggleViewAngle = useCallback((angle: 'front' | 'back') => {
    setViewAngle(angle);
    callbacksRef.current.onViewAngleChange?.(angle);
  }, []);

  const handleCycleLighting = useCallback(() => {
    const modes: ThobeLightingMode[] = ['natural', 'warm', 'bright', 'dim'];
    setLocalLighting((prev) => {
      const nextMode = modes[(modes.indexOf(prev) + 1) % modes.length];
      callbacksRef.current.onLightingChange?.(nextMode);
      return nextMode;
    });
  }, []);

  const handlePartClick = useCallback((part: ThobePreviewPart) => {
    callbacksRef.current.onPartClick?.(part);
  }, []);

  const handleReset = useCallback(() => {
    const defaultCol = '#FFFFFF';
    setActiveColor(defaultCol);
    setViewAngle('front');
    setZoomLevel('fit');
    setHoveredPart(null);
    setLocalLighting('natural');
    setLocalAgeMode('adult');
    setLocalSleeveStyle('classic_straight');
    setLocalCuffStyle('plain');
    setShowMannequinStand(true);
    callbacksRef.current.onViewAngleChange?.('front');
    callbacksRef.current.onLightingChange?.('natural');
    callbacksRef.current.onColorChange?.('#FFFFFF', 'أبيض ناصع');
    callbacksRef.current.onAgeCategoryChange?.('adult');
    callbacksRef.current.onSleeveStyleChange?.('classic_straight', 'كم سعودي كلاسيك مستقيم');
    callbacksRef.current.onCuffStyleChange?.('plain', 'كف عادي (سادة)');
  }, []);

  const effectivePartHighlight = activeHighlightPart || hoveredPart;

  const highlightPartLabel = useMemo(() => {
    if (!effectivePartHighlight) return null;
    switch (effectivePartHighlight) {
      case 'collar':
        return { label: 'الياقة', value: collarFullName };
      case 'cuff':
        return { label: 'الكم والكبك', value: cuffFullName };
      case 'placket':
        return { label: 'الصدر والجبزور', value: placketFullName };
      case 'pocket':
        return { label: 'جيب الصدر', value: pocketFullName };
      case 'cut':
        return { label: 'الفئة', value: cutName };
      case 'fabric':
        return { label: 'القماش', value: colorName };
      default:
        return null;
    }
  }, [
    effectivePartHighlight,
    collarFullName,
    cuffFullName,
    placketFullName,
    pocketFullName,
    cutName,
    colorName,
  ]);

  const visibleSwatches = useMemo(() => {
    if (selectedColorCategory === 'popular') return THOBE_POPULAR_COLORS;
    if (selectedColorCategory === 'all') return PREVIEW_COLORS;
    return PREVIEW_COLORS.filter((c) => c.category === selectedColorCategory);
  }, [selectedColorCategory]);

  const measurementItems = useMemo(
    () => [
      { id: 'length', label: 'الطول', val: effectiveMeasurements.totalLength },
      { id: 'shoulder', label: 'الكتف', val: effectiveMeasurements.shoulder },
      { id: 'chest', label: 'الصدر', val: effectiveMeasurements.chest },
      { id: 'sleeve', label: 'الكم', val: effectiveMeasurements.sleeveLength },
      { id: 'neck', label: 'الرقبة', val: effectiveMeasurements.neck },
      { id: 'wrist', label: 'الكبك', val: effectiveMeasurements.wrist },
      { id: 'hem', label: 'الجلوة', val: effectiveMeasurements.thobeBottomWidth },
    ],
    [effectiveMeasurements]
  );

  // --------------------------------------------------------------------------
  // 1. COMPACT VIEW (Receipts, cards, summaries, tracking)
  // --------------------------------------------------------------------------
  if (compact) {
    const compactSide = viewSide || viewAngle;
    const isCompactBack = compactSide === 'back';

    if (compactLayout === 'showcase') {
      return (
        <div
          className={`flex flex-col items-center justify-center gap-2.5 w-full ${className}`}
        >
          <div
            className={`w-full flex-1 min-h-[176px] max-h-[260px] rounded-2xl p-3 flex items-center justify-center overflow-hidden border ${
              forceLightSurface
                ? 'border-[#DFA32A]/45 bg-gradient-to-b from-[#FBF3E2] via-[#F2E3C6] to-[#EAD9B8]'
                : 'border-[#DFA32A]/45 dark:border-[#E3B341]/30 bg-gradient-to-b from-[#FBF3E2] via-[#F2E3C6] to-[#EAD9B8] dark:from-[#0E3F39] dark:via-[#0B3530] dark:to-[#141E26]'
            }`}
          >
            <div className="h-full max-h-[232px] w-full flex items-center justify-center">
              <ThobeCompactSvg
                effectiveColor={effectiveColor}
                palette={palette}
                isCompactBack={isCompactBack}
                collarStyle={collarStyle}
                placketStyle={placketStyle}
                pocketStyle={pocketStyle}
                cuffStyle={cuffStyle}
                sleeveStyle={sleeveStyle}
                backPleatStyle={thobeOptions?.backPleatStyle}
              />
            </div>
          </div>

          {showSummary && (
            <div className="text-center space-y-0.5 w-full px-1">
              <div className="inline-flex items-center justify-center gap-1.5 max-w-full">
                <span
                  className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                    forceLightSurface ? 'border-[#D8C391]' : 'border-[#D8C391] dark:border-[#1E4F46]'
                  }`}
                  style={{ backgroundColor: effectiveColor }}
                />
                <h5
                  className={`text-xs font-extrabold truncate ${
                    forceLightSurface ? 'text-[#244951]' : 'text-[#244951] dark:text-[#F2F4F5]'
                  }`}
                >
                  {title || (isKidMode ? 'ثوب أطفال' : 'ثوب رجالي')}
                </h5>
              </div>
              <p
                className={`text-[11px] truncate font-medium ${
                  forceLightSurface ? 'text-[#6F6046]' : 'text-[#6F6046] dark:text-[#9CC4B8]'
                }`}
              >
                {colorName} · {collarName} · {cuffName}
              </p>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className={`flex items-center gap-3.5 rounded-2xl p-3 border ${
          forceLightSurface
            ? 'bg-[#FFFCF5] border-[#E3D3AC] text-[#244951]'
            : 'bg-[#FFFCF5] dark:bg-[#0B3530] border-[#E3D3AC] dark:border-[#1E4F46]'
        } ${className}`}
      >
        <div
          className={`w-16 h-22 bg-gradient-to-b rounded-xl p-1 shrink-0 flex items-center justify-center border shadow-2xs overflow-hidden ${
            forceLightSurface
              ? 'from-[#FBF3E2] to-[#EAD9B8] border-[#DFA32A]/45'
              : 'from-[#FBF3E2] to-[#EAD9B8] dark:from-[#0E3F39] dark:to-[#141E26] border-[#DFA32A]/45 dark:border-[#E3B341]/30'
          }`}
        >
          <ThobeCompactSvg
            effectiveColor={effectiveColor}
            palette={palette}
            isCompactBack={isCompactBack}
            collarStyle={collarStyle}
            placketStyle={placketStyle}
            pocketStyle={pocketStyle}
            cuffStyle={cuffStyle}
            sleeveStyle={sleeveStyle}
            backPleatStyle={thobeOptions?.backPleatStyle}
          />
        </div>

        <div className="min-w-0 text-right flex-1">
          <div className="flex items-center gap-1.5 justify-start">
            <span
              className={`w-2.5 h-2.5 rounded-full border shadow-2xs shrink-0 ${
                forceLightSurface ? 'border-[#C9B99B]' : 'border-[#C9B99B] dark:border-[#3E5358]'
              }`}
              style={{ backgroundColor: effectiveColor }}
            />
            <h5
              className={`text-xs font-bold truncate ${
                forceLightSurface ? 'text-[#111820]' : 'text-[#111820] dark:text-white'
              }`}
            >
              {title || (isKidMode ? 'معاينة ثوب أطفال' : 'معاينة الثوب')}
            </h5>
          </div>
          <p
            className={`text-[11px] mt-0.5 truncate font-medium ${
              forceLightSurface ? 'text-[#626B73]' : 'text-[#626B73] dark:text-[#A9B7C0]'
            }`}
          >
            {isKidMode
              ? `أطفال ولادي · ${collarName} · ${cuffName}`
              : `${collarName} · ${cuffName} · ${pocketName}`}
          </p>
          <div
            className={`flex items-center justify-start gap-2 text-[10px] mt-1 ${
              forceLightSurface ? 'text-[#626B73]' : 'text-[#626B73] dark:text-[#A9B7C0]'
            }`}
          >
            <span>
              اللون:{' '}
              <strong
                className={
                  forceLightSurface ? 'text-[#111820]' : 'text-[#111820] dark:text-[#A9B7C0]'
                }
              >
                {colorName}
              </strong>
            </span>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // 2. FULL ATELIER STUDIO PREVIEW (Optimized & Organized)
  // --------------------------------------------------------------------------
  const displayTitle = title || (isKidMode ? 'معاينة ثوب الأطفال' : 'معاينة تفصيل الثوب');
  const isDimStage = effectiveLighting === 'dim';

  // Calm, refined warm sand/gold studio backdrop so dark royal navy & crisp white thobes pop effortlessly
  const studioStageBgClass =
    effectiveLighting === 'warm'
      ? 'bg-[radial-gradient(ellipse_70%_66%_at_50%_42%,#F8EED8_0%,#ECDCB9_58%,#DFC89B_100%)] dark:bg-[radial-gradient(ellipse_68%_64%_at_50%_42%,#1E2A25_0%,#111E1B_58%,#081210_100%)]'
      : effectiveLighting === 'bright'
      ? 'bg-[radial-gradient(ellipse_70%_66%_at_50%_42%,#F5F7F8_0%,#E6ECEF_58%,#D7E0E4_100%)] dark:bg-[radial-gradient(ellipse_68%_64%_at_50%_42%,#133A36_0%,#0B2825_58%,#061816_100%)]'
      : effectiveLighting === 'dim'
      ? 'bg-[radial-gradient(ellipse_66%_64%_at_50%_42%,#0E3D37_0%,#082824_58%,#041715_100%)]'
      : 'bg-[radial-gradient(ellipse_70%_66%_at_50%_42%,#F7EFE0_0%,#EAD9B8_58%,#DEC596_100%)] dark:bg-[radial-gradient(ellipse_68%_64%_at_50%_42%,#0E3A34_0%,#092A26_58%,#051A18_100%)]';

  const zoomLabel =
    zoomLevel === 'collar'
      ? 'تركيز الياقة'
      : zoomLevel === 'chest'
      ? 'تركيز الصدر'
      : zoomLevel === 'cuff'
      ? 'تركيز الكبك'
      : zoomLevel === 'hem'
      ? 'تركيز الجلوة'
      : null;

  const renderLightingIcon = () => {
    if (effectiveLighting === 'warm') {
      return <Flame className="w-3.5 h-3.5 text-[#C65D3B] dark:text-[#E07A4A] shrink-0" />;
    }
    if (effectiveLighting === 'bright') {
      return <Zap className="w-3.5 h-3.5 text-[#264B53] dark:text-[#66BA8C] shrink-0" />;
    }
    if (effectiveLighting === 'dim') {
      return <Moon className="w-3.5 h-3.5 text-[#F2C94C] shrink-0" />;
    }
    return <Sun className="w-3.5 h-3.5 text-[#DFA32A] dark:text-[#F2C94C] shrink-0" />;
  };

  const renderStageCanvas = (fullscreenMode: boolean) => (
    <div
      className={`relative flex flex-col items-center justify-between overflow-hidden ${
        fullscreenMode
          ? 'flex-1 min-h-0 px-4 py-3 sm:px-8 sm:py-5'
          : 'px-3 sm:px-4 pt-2.5 pb-2 h-[345px] sm:h-[415px] lg:h-[465px]'
      } ${isDimStage ? 'text-[#F5ECD7]' : 'text-[#244951] dark:text-[#F2F4F5]'} ${studioStageBgClass}`}
    >
      {/* Architectural Atelier Alcove Arch (Soft calm frame behind garment with faint cloth weave) */}
      <div className="absolute inset-0 pointer-events-none flex items-end justify-center overflow-hidden">
        <div
          className={`relative overflow-hidden rounded-t-[999px] border border-b-0 ${
            fullscreenMode ? 'w-[300px] sm:w-[400px] h-[93%]' : 'w-[244px] sm:w-[300px] h-[93%]'
          } ${
            isDimStage
              ? 'border-[#E3B341]/25 bg-white/[0.03]'
              : 'border-[#DFA32A]/40 dark:border-[#E3B341]/20 bg-[#FFFCF5]/[0.35] dark:bg-white/[0.03]'
          }`}
        >
          <FabricWeaveTextureOverlay
            kind="poplin"
            opacity={isDimStage ? 0.06 : 0.13}
            className="mix-blend-multiply dark:mix-blend-soft-light"
          />
        </div>
        {/* Soft Overhead Studio Spotlight Wash (Reacts to selected lighting mode) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              effectiveLighting === 'warm'
                ? 'radial-gradient(ellipse 46% 42% at 38% 8%, rgba(255,236,198,0.18) 0%, rgba(255,236,198,0) 76%)'
                : effectiveLighting === 'bright'
                ? 'radial-gradient(ellipse 52% 46% at 54% 4%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 76%)'
                : effectiveLighting === 'dim'
                ? 'radial-gradient(ellipse 42% 40% at 44% 8%, rgba(226,232,240,0.09) 0%, rgba(226,232,240,0) 74%)'
                : 'radial-gradient(ellipse 48% 44% at 46% 6%, rgba(255,253,248,0.15) 0%, rgba(255,253,248,0) 76%)',
          }}
        />
      </div>

      {/* Subtle Showroom Horizon Floor Depth + Soft Grounding Shadow Under Mannequin */}
      <div
        className="absolute inset-x-0 bottom-0 h-[18%] pointer-events-none"
        style={{
          background: isDimStage
            ? 'linear-gradient(to top, rgba(4,9,13,0.5) 0%, transparent 100%)'
            : 'linear-gradient(to top, rgba(28,22,16,0.11) 0%, transparent 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-7 left-1/2 -translate-x-1/2 rounded-full blur-md ${
          fullscreenMode ? 'w-[170px] h-5' : 'w-[128px] sm:w-[152px] h-4'
        } ${isDimStage ? 'bg-black/45' : 'bg-[#2A2116]/14 dark:bg-black/42'}`}
      />

      {/* Crisp Vector Garment Canvas — zero 3D transform / pointerMove reflow */}
      <div
        className={`relative z-10 w-full flex-1 min-h-0 flex items-center justify-center ${
          fullscreenMode ? 'max-w-[590px]' : 'max-w-[360px] sm:max-w-[430px]'
        }`}
      >
        <ThobeStudioSvg
          palette={palette}
          landmarks={landmarks}
          torsoPath={torsoPath}
          placketSpan={placketSpan}
          isKidMode={isKidMode}
          viewAngle={viewAngle}
          zoomLevel={zoomLevel}
          effectiveColor={effectiveColor}
          cutStyle={cutStyle}
          collarStyle={collarStyle}
          sleeveStyle={sleeveStyle}
          cuffStyle={cuffStyle}
          placketStyle={placketStyle}
          pocketStyle={pocketStyle}
          fabricTexture={fabricTexture}
          backPleatStyle={backPleatStyle}
          embroideryInitial={embroideryInitial}
          showMannequinStand={showMannequinStand}
          showMeasurements={showMeasurements}
          hoveredMeasurement={hoveredMeasurement}
          onHoverMeasurement={setHoveredMeasurement}
          effectivePartHighlight={effectivePartHighlight}
          onPartClick={handlePartClick}
          effectiveMeasurements={effectiveMeasurements}
          unitSuffix={unitSuffix}
        />
      </div>

      {/* Clean Bottom Stage Readout Bar (Zero collision with collar/mannequin) */}
      <div className="relative z-20 w-full flex items-center justify-between gap-2 pt-1 text-[11px] font-bold">
        <div
          className={`flex items-center gap-1.5 min-w-0 truncate ${
            isDimStage ? 'text-[#C5CDD2]' : 'text-[#4A535B] dark:text-[#A6B6C0]'
          }`}
        >
          <span
            className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/25 shrink-0"
            style={{ backgroundColor: effectiveColor }}
          />
          <span className="truncate">
            {highlightPartLabel
              ? `${highlightPartLabel.label}: ${highlightPartLabel.value}`
              : `${viewAngle === 'front' ? 'الواجهة الأمامية' : 'الواجهة الخلفية'}${
                  zoomLabel ? ` · ${zoomLabel}` : ''
                }`}
          </span>
        </div>

        {!fullscreenMode && (
          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isDimStage
                ? 'bg-white/12 hover:bg-white/20 text-white'
                : 'bg-white/85 dark:bg-[#1E2B33]/85 hover:bg-white dark:hover:bg-[#1B2D38] text-[#1E2B33] dark:text-[#E5C09B] border border-[#DFD2BA]/90 dark:border-[#345E67] shadow-2xs'
            }`}
            title="عرض المعاينة بملء الشاشة"
          >
            <Maximize2 className="w-3 h-3" />
            <span>شاشة كاملة</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div
        className={`w-full bg-[#FFFCF5] dark:bg-[#0B3530] rounded-2xl border border-[#E3D3AC] dark:border-[#1E4F46] shadow-xs overflow-hidden select-none ${className}`}
      >
        {/* Row 1: Compact Atelier Header */}
        <div className="px-3 py-2 bg-[#EAD9B8]/65 dark:bg-[#141E26] border-b border-[#E3D3AC] dark:border-[#1E4F46] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#264B53]/12 dark:bg-[#E3B341]/15 text-[#264B53] dark:text-[#F2C94C] flex items-center justify-center border border-[#264B53]/20 dark:border-[#E3B341]/35 shrink-0">
              {isKidMode ? <Baby className="w-3.5 h-3.5" /> : <Scissors className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-black text-[#244951] dark:text-[#F2F4F5] leading-tight truncate">
                {displayTitle}
              </h4>
              <p className="text-[10.5px] text-[#6F6046] dark:text-[#9CC4B8] font-medium truncate">
                {colorName} · {collarName} · {placketName}
              </p>
            </div>
          </div>

          {showControls && (
            <div className="flex items-center gap-1 shrink-0">
              {/* Compact Adult / Kids Switcher */}
              <div className="inline-flex rounded-xl bg-[#EAD9B8] dark:bg-[#0E3F39] p-0.5 border border-[#D8C391] dark:border-[#1E4F46]">
                <button
                  type="button"
                  onClick={() => handleToggleAgeMode('adult')}
                  className={`min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    !isKidMode
                      ? 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#244951] dark:text-[#F2F4F5] shadow-2xs'
                      : 'text-[#6F6046] dark:text-[#9CC4B8] hover:text-[#244951] dark:hover:text-white'
                  }`}
                  title="تفصيل رجالي (كبار)"
                >
                  <User className="w-3 h-3 shrink-0" />
                  <span>رجالي</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAgeMode('kids')}
                  className={`min-h-[30px] px-2 py-0.5 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    isKidMode
                      ? 'bg-[#264B53] text-white shadow-2xs'
                      : 'text-[#6F6046] dark:text-[#9CC4B8] hover:text-[#244951] dark:hover:text-white'
                  }`}
                  title="تفصيل أطفال (ولادي)"
                >
                  <Baby className="w-3 h-3 shrink-0" />
                  <span>أطفال</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="w-7 h-7 rounded-lg border border-[#E3D3AC] dark:border-[#1E4F46] bg-[#FFFCF5] dark:bg-[#0E3F39] text-[#6F6046] hover:text-[#244951] dark:text-[#9CC4B8] dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="إعادة ضبط المعاينة"
                aria-label="إعادة ضبط المعاينة"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Row 2: Balanced Stage Utility Bar (100% visible on mobile & desktop, zero horizontal clipping) */}
        {showControls && (
          <div className="px-3 py-1.5 bg-[#FBF3E2] dark:bg-[#0B3530] border-b border-[#E3D3AC] dark:border-[#1E4F46] flex items-center justify-between gap-1.5">
            {/* Front / Back */}
            <div className="inline-flex rounded-xl bg-[#EAD9B8] dark:bg-[#0E3F39] p-0.5 border border-[#D8C391] dark:border-[#1E4F46] shrink-0">
              <button
                type="button"
                onClick={() => handleToggleViewAngle('front')}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  viewAngle === 'front'
                    ? 'bg-[#264B53] text-white shadow-2xs'
                    : 'text-[#6F6046] dark:text-[#9CC4B8] hover:text-[#244951] dark:hover:text-white'
                }`}
              >
                أمام
              </button>
              <button
                type="button"
                onClick={() => handleToggleViewAngle('back')}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  viewAngle === 'back'
                    ? 'bg-[#264B53] text-white shadow-2xs'
                    : 'text-[#6F6046] dark:text-[#9CC4B8] hover:text-[#244951] dark:hover:text-white'
                }`}
              >
                خلف
              </button>
            </div>

            {/* Stage Mode Toggles: Measurements, Lighting, Mannequin */}
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setShowMeasurements((prev) => !prev)}
                className={`min-h-[34px] px-2.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  showMeasurements
                    ? 'bg-[#264B53] border-[#DFA32A] text-white font-black shadow-2xs'
                    : 'bg-[#FFFCF5] dark:bg-[#0E3F39] border-[#E3D3AC] dark:border-[#1E4F46] text-[#244951] dark:text-[#CBE2D9] hover:border-[#DFA32A]'
                }`}
                title={showMeasurements ? 'إخفاء أبعاد المقاسات' : `إظهار المقاسات (${unitSuffix}) على الثوب`}
                aria-label="المقاسات على الثوب"
              >
                <Ruler
                  className={`w-3.5 h-3.5 shrink-0 ${
                    showMeasurements ? 'text-[#F2C94C]' : 'text-[#C65D3B] dark:text-[#E07A4A]'
                  }`}
                />
                <span>المقاسات</span>
              </button>

              <button
                type="button"
                onClick={handleCycleLighting}
                className={`min-h-[34px] px-2.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  effectiveLighting === 'dim'
                    ? 'bg-[#141E26] border-[#E3B341]/50 text-[#F2C94C]'
                    : 'bg-[#FFFCF5] dark:bg-[#0E3F39] border-[#E3D3AC] dark:border-[#1E4F46] text-[#244951] dark:text-[#CBE2D9] hover:border-[#DFA32A]'
                }`}
                title={`إضاءة المعاينة: ${lightingItem.name} — اضغط للتبديل`}
              >
                {renderLightingIcon()}
                <span>{lightingItem.name}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMannequinStand((prev) => !prev)}
                className={`w-[34px] h-[34px] rounded-xl border transition-colors cursor-pointer inline-flex items-center justify-center shrink-0 ${
                  showMannequinStand
                    ? 'bg-[#FDF2DF] dark:bg-[#E3B341]/20 border-[#DFA32A] text-[#9A660C] dark:text-[#F2C94C]'
                    : 'bg-[#FFFCF5] dark:bg-[#0E3F39] border-[#E3D3AC] dark:border-[#1E4F46] text-[#6F6046] dark:text-[#9CC4B8]'
                }`}
                title={showMannequinStand ? 'إخفاء استاند المانيكان' : 'إظهار استاند المانيكان'}
                aria-label="إظهار أو إخفاء المانيكان"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Main Atelier Stage */}
        {renderStageCanvas(false)}

        {/* Dedicated Full-Width 5-Zone Focus Zoom Strip (100% visible under thumb, zero clipping) */}
        {showControls && (
          <div className="px-3 py-2 bg-[#EAD9B8]/65 dark:bg-[#141E26] border-t border-[#E3D3AC] dark:border-[#1E4F46]">
            <div className="grid grid-cols-5 gap-1 p-0.5 rounded-xl bg-[#EAD9B8] dark:bg-[#0E3F39] border border-[#D8C391] dark:border-[#1E4F46]">
              {ZOOM_ITEMS.map((z) => {
                const isActive = zoomLevel === z.id;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => {
                      if (z.id === 'fit') {
                        setZoomLevel('fit');
                        setHoveredPart(null);
                      } else {
                        setZoomLevel((prev) => (prev === z.id ? 'fit' : z.id));
                      }
                    }}
                    className={`min-h-[34px] px-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap text-center ${
                      isActive
                        ? z.id === 'fit'
                          ? 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#244951] dark:text-[#F2F4F5] shadow-2xs font-black'
                          : 'bg-[#264B53] text-white font-black shadow-2xs'
                        : 'text-[#6F6046] dark:text-[#9CC4B8] hover:text-[#244951] dark:hover:text-white'
                    }`}
                    title={z.title}
                  >
                    {z.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Swatches & Measurements + Fullscreen Modal */}
        {showMeasurements && (
          <div className="p-3 bg-[#FBF3E2] dark:bg-[#141E26] border-t border-[#E3D3AC] dark:border-[#1E4F46] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-[#244951] dark:text-[#F2F4F5]">
                <Ruler className="w-3.5 h-3.5 text-[#C65D3B] dark:text-[#E07A4A] shrink-0" />
                <span>المقاسات على الثوب ({unitSuffix})</span>
              </div>
              <span className="text-[11px] font-medium text-[#6F6046] dark:text-[#9CC4B8]">
                اضغط للتمييز
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {measurementItems.map((m) => {
                const isHov = hoveredMeasurement === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onMouseEnter={() => setHoveredMeasurement(m.id)}
                    onMouseLeave={() => setHoveredMeasurement(null)}
                    onClick={() => setHoveredMeasurement(isHov ? null : m.id)}
                    className={`px-2.5 py-2 rounded-xl border text-right transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                      isHov
                        ? 'bg-[#264B53] text-white border-[#DFA32A] shadow-2xs'
                        : 'bg-[#FFFCF5] dark:bg-[#0B3530] text-[#244951] dark:text-[#CBE2D9] border-[#E3D3AC] dark:border-[#1E4F46] hover:border-[#DFA32A]'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-bold truncate ${
                        isHov ? 'text-white/90' : 'text-[#6F6046] dark:text-[#9CC4B8]'
                      }`}
                    >
                      {m.label}
                    </span>
                    <span
                      className={`text-xs font-black tabular-nums shrink-0 ${
                        isHov ? 'text-[#F2C94C]' : 'text-[#C65D3B] dark:text-[#E07A4A]'
                      }`}
                    >
                      {m.val}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Compact Quick Color Bar */}
        {showControls && (
          <div className="px-3.5 py-2.5 bg-[#EAD9B8]/45 dark:bg-[#141E26] border-t border-[#E3D3AC] dark:border-[#1E4F46] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Palette className="w-3.5 h-3.5 text-[#DFA32A] dark:text-[#F2C94C] shrink-0" />
                <span className="text-[11px] font-bold text-[#6F6046] dark:text-[#9CC4B8] shrink-0">
                  اللون:
                </span>
                <span className="text-xs font-black text-[#244951] dark:text-[#F2F4F5] truncate">
                  {colorName}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowColorCategories((prev) => !prev)}
                  className="px-2 min-h-[30px] rounded-lg border border-[#E3D3AC] dark:border-[#1E4F46] bg-[#FFFCF5] dark:bg-[#0E3F39] text-[11px] font-bold text-[#264B53] dark:text-[#66BA8C] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>درجات أكثر</span>
                  {showColorCategories ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
                <AtelierColorPicker
                  value={
                    effectiveColor.startsWith('#') && effectiveColor.length === 7
                      ? effectiveColor
                      : '#FFFFFF'
                  }
                  onChange={(val) => handleColorSelect(val, getThobeColorName(val))}
                  label="مخصص"
                  size="sm"
                  showHex={false}
                  title="اختر أي لون مخصص"
                />
              </div>
            </div>

            {showColorCategories && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedColorCategory('popular')}
                  className={`px-2.5 min-h-[30px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedColorCategory === 'popular'
                      ? 'bg-[#264B53] text-white'
                      : 'bg-[#FFFCF5] dark:bg-[#0E3F39] border border-[#E3D3AC] dark:border-[#1E4F46] text-[#6F6046] dark:text-[#CBE2D9]'
                  }`}
                >
                  الأساسية
                </button>
                {THOBE_COLOR_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedColorCategory(cat.id)}
                    className={`px-2.5 min-h-[30px] rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      selectedColorCategory === cat.id
                        ? 'bg-[#264B53] text-white'
                        : 'bg-[#FFFCF5] dark:bg-[#0E3F39] border border-[#E3D3AC] dark:border-[#1E4F46] text-[#6F6046] dark:text-[#CBE2D9]'
                    }`}
                  >
                    {cat.id === 'all' ? 'الكل' : cat.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {visibleSwatches.map((c) => {
                const isSelected = activeColor.toLowerCase() === c.id.toLowerCase();
                const isBrightSwatch = BRIGHT_SWATCH_SET.has(c.id.toUpperCase());
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleColorSelect(c.id, c.name)}
                    className={`relative w-7 h-7 rounded-full border transition-transform cursor-pointer flex items-center justify-center shrink-0 ${
                      c.border || 'border-[#D8C391] dark:border-[#1E4F46]'
                    } ${isSelected ? 'ring-2 ring-[#C65D3B] ring-offset-1 ring-offset-[#FBF3E2] dark:ring-offset-[#141E26] scale-105' : 'hover:scale-105'}`}
                    style={{ backgroundColor: c.id }}
                    title={c.name}
                    aria-label={c.name}
                  >
                    {isSelected && (
                      <Check
                        className={`w-3.5 h-3.5 stroke-[3] ${
                          isBrightSwatch ? 'text-[#244951]' : 'text-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Clean Tailored Specs Summary Grid */}
        {showSummary && (
          <div className="p-3 sm:p-3.5 bg-[#FBF3E2] dark:bg-[#0B3530] border-t border-[#E3D3AC] dark:border-[#1E4F46]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#DFA32A] dark:text-[#F2C94C]" />
                <span className="text-xs font-black text-[#244951] dark:text-[#F2F4F5]">
                  ملخص التصميم المختار
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#6F6046] dark:text-[#9CC4B8]">
                اضغط للانتقال للقسم
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { part: 'collar' as ThobePreviewPart, label: 'الياقة', value: collarName, full: collarFullName },
                { part: 'cuff' as ThobePreviewPart, label: 'الكبك والكم', value: cuffName, full: cuffFullName },
                { part: 'placket' as ThobePreviewPart, label: 'الصدر والردة', value: placketName, full: placketFullName },
                { part: 'pocket' as ThobePreviewPart, label: 'جيب الصدر', value: pocketName, full: pocketFullName },
                {
                  part: 'cut' as ThobePreviewPart,
                  label: viewAngle === 'back' ? 'الكسرة' : 'الفئة',
                  value: viewAngle === 'back' ? backPleatName : cutName,
                  full: viewAngle === 'back' ? backPleatName : cutName,
                },
                {
                  part: 'fabric' as ThobePreviewPart,
                  label: 'القماش',
                  value: textureName,
                  full: `${textureFullName} · ${lightingItem.name}`,
                  showSwatch: true,
                },
              ].map((spec) => {
                const isActive = effectivePartHighlight === spec.part;
                return (
                  <button
                    key={spec.part}
                    type="button"
                    onClick={() => handlePartClick(spec.part)}
                    className={`p-2 rounded-xl border text-right transition-colors cursor-pointer min-w-0 ${
                      isActive
                        ? 'border-[#DFA32A] bg-[#FDF2DF] dark:bg-[#0E3F39]'
                        : 'border-[#E3D3AC] dark:border-[#1E4F46] bg-[#FFFCF5] dark:bg-[#141E26] hover:border-[#DFA32A]'
                    }`}
                    title={spec.full}
                  >
                    <span className="text-[10px] font-bold text-[#6F6046] dark:text-[#9CC4B8] block">
                      {spec.label}
                    </span>
                    <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                      {spec.showSwatch && (
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-[#D8C391] dark:border-[#1E4F46] shrink-0"
                          style={{ backgroundColor: effectiveColor }}
                        />
                      )}
                      <span className="text-[11px] font-black text-[#244951] dark:text-[#F2F4F5] truncate block">
                        {spec.value}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Atelier Studio Modal */}
      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-label="معاينة الثوب بملء الشاشة"
            className="fixed inset-0 z-[90] flex flex-col bg-[#FBF3E2] dark:bg-[#141E26] select-none"
          >
            {/* Top Bar */}
            <div className="px-3.5 sm:px-6 py-2.5 bg-[#244951] text-white border-b border-[#DFA32A]/35 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-white/12 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-[#F2C94C]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-black truncate">{displayTitle}</h3>
                  <p className="text-[11px] text-white/80 truncate">
                    {colorName} · {collarName} · {cuffName} · {placketName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleViewAngle(viewAngle === 'front' ? 'back' : 'front')}
                  className="min-h-[36px] px-3 rounded-xl bg-white/12 hover:bg-white/20 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {viewAngle === 'front' ? 'عرض الخلف' : 'عرض الأمام'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="min-h-[36px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-black inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  aria-label="إغلاق الشاشة الكاملة"
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">إغلاق</span>
                </button>
              </div>
            </div>

            {/* Full-Viewport Stage */}
            {renderStageCanvas(true)}

            {/* Bottom Controls & Details Bar */}
            <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 bg-[#FFFCF5] dark:bg-[#0B3530] border-t border-[#E3D3AC] dark:border-[#1E4F46] space-y-2 shrink-0">
              {/* Zoom & toggles: 2 clean rows on mobile (zero clipping), 1 row on desktop */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="grid grid-cols-5 sm:inline-flex rounded-xl bg-[#EAD9B8] dark:bg-[#0E3F39] p-0.5 border border-[#D8C391] dark:border-[#1E4F46] gap-0.5 shrink-0">
                  {ZOOM_ITEMS.map((z) => {
                    const isActive = zoomLevel === z.id;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setZoomLevel(z.id === 'fit' ? 'fit' : zoomLevel === z.id ? 'fit' : z.id)}
                        className={`min-h-[34px] px-2 sm:px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap text-center ${
                          isActive
                            ? z.id === 'fit'
                              ? 'bg-[#FFFCF5] dark:bg-[#141E26] text-[#244951] dark:text-[#F2F4F5] shadow-2xs font-black'
                              : 'bg-[#264B53] text-white font-black'
                            : 'text-[#6F6046] dark:text-[#9CC4B8]'
                        }`}
                      >
                        {z.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMeasurements((prev) => !prev)}
                    className={`flex-1 sm:flex-none min-h-[34px] px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      showMeasurements
                        ? 'bg-[#264B53] border-[#DFA32A] text-white font-black'
                        : 'bg-[#FFFCF5] dark:bg-[#0E3F39] border-[#E3D3AC] dark:border-[#1E4F46] text-[#244951] dark:text-[#CBE2D9]'
                    }`}
                  >
                    <Ruler className="w-3.5 h-3.5 shrink-0" />
                    <span>المقاسات ({unitSuffix})</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCycleLighting}
                    className="flex-1 sm:flex-none min-h-[34px] px-2.5 sm:px-3 rounded-xl border border-[#E3D3AC] dark:border-[#1E4F46] bg-[#FFFCF5] dark:bg-[#0E3F39] text-xs font-bold text-[#244951] dark:text-[#CBE2D9] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {renderLightingIcon()}
                    <span>{lightingItem.name}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowMannequinStand((prev) => !prev)}
                    className={`min-h-[34px] px-2.5 sm:px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      showMannequinStand
                        ? 'bg-[#FDF2DF] border-[#DFA32A] text-[#9A660C] dark:text-[#F2C94C]'
                        : 'bg-[#FFFCF5] dark:bg-[#0E3F39] border-[#E3D3AC] dark:border-[#1E4F46] text-[#6F6046] dark:text-[#9CC4B8]'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>مانيكان</span>
                  </button>
                </div>
              </div>

              {/* Quick Swatches Strip in Fullscreen */}
              {showControls && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  <span className="text-[11px] font-bold text-[#6F6046] dark:text-[#9CC4B8] whitespace-nowrap shrink-0">
                    تغيير سريع للون:
                  </span>
                  {THOBE_POPULAR_COLORS.map((c) => {
                    const isSelected = activeColor.toLowerCase() === c.id.toLowerCase();
                    const isBrightSwatch = BRIGHT_SWATCH_SET.has(c.id.toUpperCase());
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleColorSelect(c.id, c.name)}
                        className={`w-7 h-7 rounded-full border transition-transform cursor-pointer flex items-center justify-center shrink-0 ${
                          c.border || 'border-[#C9B99B] dark:border-[#3E5358]'
                        } ${isSelected ? 'ring-2 ring-[#CC7233] scale-105' : 'hover:scale-105'}`}
                        style={{ backgroundColor: c.id }}
                        title={c.name}
                        aria-label={c.name}
                      >
                        {isSelected && (
                          <Check
                            className={`w-3.5 h-3.5 stroke-[3] ${
                              isBrightSwatch ? 'text-[#111820]' : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

// Semantic equality comparator: prevents spurious SVG re-renders when parent modals pass fresh inline callbacks or identical design snapshots
function areSimple2DPreviewPropsEqual(
  prev: Simple2DPreviewProps,
  next: Simple2DPreviewProps
): boolean {
  if (
    prev.compact !== next.compact ||
    prev.compactLayout !== next.compactLayout ||
    prev.showControls !== next.showControls ||
    prev.showSummary !== next.showSummary ||
    prev.className !== next.className ||
    prev.title !== next.title ||
    prev.subtitle !== next.subtitle ||
    prev.viewSide !== next.viewSide ||
    prev.activeHighlightPart !== next.activeHighlightPart ||
    prev.forceLightSurface !== next.forceLightSurface ||
    prev.initialShowMeasurements !== next.initialShowMeasurements ||
    prev.workshopType !== next.workshopType
  ) {
    return false;
  }

  const po = prev.thobeOptions;
  const no = next.thobeOptions;
  if (po !== no) {
    if (
      po?.thobeColor !== no?.thobeColor ||
      po?.thobeColorName !== no?.thobeColorName ||
      po?.ageCategory !== no?.ageCategory ||
      po?.cutStyle !== no?.cutStyle ||
      po?.collarStyle !== no?.collarStyle ||
      po?.collarName !== no?.collarName ||
      po?.sleeveStyle !== no?.sleeveStyle ||
      po?.sleeveName !== no?.sleeveName ||
      po?.cuffStyle !== no?.cuffStyle ||
      po?.cuffName !== no?.cuffName ||
      po?.placketStyle !== no?.placketStyle ||
      po?.placketName !== no?.placketName ||
      po?.pocketStyle !== no?.pocketStyle ||
      po?.pocketName !== no?.pocketName ||
      po?.buttonType !== no?.buttonType ||
      po?.fabricTexture !== no?.fabricTexture ||
      po?.fabricTextureName !== no?.fabricTextureName ||
      po?.embroideryInitial !== no?.embroideryInitial ||
      po?.backPleatStyle !== no?.backPleatStyle ||
      po?.lighting !== no?.lighting
    ) {
      return false;
    }
  }

  const pm = prev.measurements;
  const nm = next.measurements;
  if (pm !== nm) {
    if (
      pm?.unit !== nm?.unit ||
      pm?.totalLength !== nm?.totalLength ||
      pm?.shoulder !== nm?.shoulder ||
      pm?.chest !== nm?.chest ||
      pm?.sleeveLength !== nm?.sleeveLength ||
      pm?.neck !== nm?.neck ||
      pm?.thobeBottomWidth !== nm?.thobeBottomWidth ||
      pm?.wrist !== nm?.wrist
    ) {
      return false;
    }
  }

  return true;
}

export const Simple2DPreview = React.memo(Simple2DPreviewInner, areSimple2DPreviewPropsEqual);
