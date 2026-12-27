import React, { useState, useEffect, useCallback, useDeferredValue } from 'react';
import {
  Scissors,
  Palette,
  Shirt,
  Sparkles,
  Layers,
  Baby,
  User,
} from 'lucide-react';
import { ThobeDesignOptions, ClientMeasurements, WorkshopType, InventoryFabric } from '../types';
import { Simple2DPreview } from './Simple2DPreview';
import { Button, OptionTile, SectionCard, SegmentedTabs } from './ui/DesignSystem';
import { AtelierBrandLoaderSVG } from './ui/GhurzahAestheticArt';
import {
  COLLAR_STYLES,
  THOBE_SLEEVE_STYLES,
  CUFF_STYLES,
  PLACKET_STYLES,
  POCKET_STYLES,
  FABRIC_TEXTURES,
  BUTTON_MATERIALS,
  PREVIEW_COLORS,
  THOBE_COLORS,
  THOBE_POPULAR_COLORS,
  THOBE_COLOR_CATEGORIES,
  THOBE_LIGHTING_MODES,
  ThobeLightingMode,
  ThobeColorCategoryGroup,
  filterThobeOptions,
} from '../data/thobeDesignOptions';
import { DesignOptionCard } from './design-options/DesignOptionCard';
import {
  ColorSwatchGrid,
  CustomizationSection,
  CustomizerCategoryBar,
  StudioHistoryToolbar,
} from './design-options/CustomizationStudioShell';
import {
  validateThobeDesignCompatibility,
  normalizeThobeDesign,
  applyThobeOptionChange,
  DEFAULT_THOBE_DESIGN,
} from '../utils/thobeGeometry';

// Re-export design option constants for all callers (order wizards, modals, types)
export {
  COLLAR_STYLES,
  THOBE_SLEEVE_STYLES,
  CUFF_STYLES,
  PLACKET_STYLES,
  POCKET_STYLES,
  FABRIC_TEXTURES,
  BUTTON_MATERIALS,
  PREVIEW_COLORS,
  THOBE_COLORS,
  THOBE_LIGHTING_MODES,
};
export type { ThobeLightingMode };

// Isolated Thobe Visual SVG component - strictly bound to thobe workshops
export const ThobeVisualSvg: React.FC<{
  options?: any;
  className?: string;
  workshopType?: WorkshopType;
  measurements?: Partial<ClientMeasurements> | null;
  [key: string]: any;
}> = ({ options, className = '', workshopType = 'thobe', measurements }) => {
  if (workshopType !== 'thobe') return null;
  return (
    <Simple2DPreview
      compact
      workshopType="thobe"
      thobeOptions={options}
      measurements={measurements}
      title="معاينة الثوب (2D)"
      className={className}
    />
  );
};

export interface ThobeVisualCustomizerProps {
  value: ThobeDesignOptions;
  onChange: (updated: ThobeDesignOptions) => void;
  onSaveOrder?: () => void;
  readOnly?: boolean;
  workshopType?: WorkshopType;
  measurements?: Partial<ClientMeasurements> | null;
  shopId?: string;
  inventoryFabrics?: InventoryFabric[];
}

type CustomizerTab = 'cut_collar' | 'sleeves_chest' | 'details' | 'fabric';

export const ThobeVisualCustomizer: React.FC<ThobeVisualCustomizerProps> = ({
  value,
  onChange,
  readOnly = false,
  workshopType = 'thobe',
  measurements,
  shopId,
  inventoryFabrics = [],
}) => {
  const [activeTab, setActiveTab] = useState<CustomizerTab>('cut_collar');
  const [showAllSections, setShowAllSections] = useState<boolean>(false);
  const [showAllOptions, setShowAllOptions] = useState<boolean>(false);
  const [colorCategory, setColorCategory] = useState<'popular' | 'inventory' | ThobeColorCategoryGroup['id']>('popular');

  // Normalized single-source-of-truth state
  const [localDesign, setLocalDesign] = useState<ThobeDesignOptions>(() =>
    normalizeThobeDesign(value)
  );

  // History stack for reliable Undo / Redo
  const [history, setHistory] = useState<ThobeDesignOptions[]>(() => [normalizeThobeDesign(value)]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const localDesignRef = React.useRef<ThobeDesignOptions>(localDesign);
  localDesignRef.current = localDesign;
  const historyRef = React.useRef<ThobeDesignOptions[]>(history);
  historyRef.current = history;
  const historyIndexRef = React.useRef<number>(0);
  historyIndexRef.current = historyIndex;

  useEffect(() => {
    if (value) {
      setLocalDesign((prev) => {
        const merged = normalizeThobeDesign({ ...prev, ...value });
        localDesignRef.current = merged;
        return merged;
      });
    }
  }, [value]);

  const updateDesign = useCallback(
    (patch: Partial<ThobeDesignOptions>) => {
      if (readOnly) return;
      const next = applyThobeOptionChange(localDesignRef.current, patch);
      localDesignRef.current = next;
      setLocalDesign(next);

      const currentIdx = historyIndexRef.current;
      const sliced = [...historyRef.current.slice(0, currentIdx + 1), next];
      if (sliced.length > 30) sliced.shift();
      const nextIdx = sliced.length - 1;
      historyRef.current = sliced;
      historyIndexRef.current = nextIdx;
      setHistory(sliced);
      setHistoryIndex(nextIdx);
      onChange?.(next);
    },
    [readOnly, onChange]
  );

  const handleUndo = useCallback(() => {
    if (readOnly || historyIndex <= 0) return;
    const targetIdx = historyIndex - 1;
    const targetState = history[targetIdx];
    if (targetState) {
      historyIndexRef.current = targetIdx;
      setHistoryIndex(targetIdx);
      localDesignRef.current = targetState;
      setLocalDesign(targetState);
      onChange?.(targetState);
    }
  }, [readOnly, historyIndex, history, onChange]);

  const handleRedo = useCallback(() => {
    if (readOnly || historyIndex >= history.length - 1) return;
    const targetIdx = historyIndex + 1;
    const targetState = history[targetIdx];
    if (targetState) {
      historyIndexRef.current = targetIdx;
      setHistoryIndex(targetIdx);
      localDesignRef.current = targetState;
      setLocalDesign(targetState);
      onChange?.(targetState);
    }
  }, [readOnly, historyIndex, history, onChange]);

  const handleResetToDefault = useCallback(() => {
    if (readOnly) return;
    const defaultState = { ...DEFAULT_THOBE_DESIGN };
    localDesignRef.current = defaultState;
    setLocalDesign(defaultState);
    const currentIdx = historyIndexRef.current;
    const nextHistory = [...historyRef.current.slice(0, currentIdx + 1), defaultState];
    if (nextHistory.length > 30) nextHistory.shift();
    const nextIdx = nextHistory.length - 1;
    historyRef.current = nextHistory;
    historyIndexRef.current = nextIdx;
    setHistory(nextHistory);
    setHistoryIndex(nextIdx);
    onChange?.(defaultState);
  }, [readOnly, onChange]);

  const selectedCollar = localDesign.collarStyle || 'collar_turn_down';
  const selectedCuff = localDesign.cuffStyle || 'plain';
  const selectedSleeve = localDesign.sleeveStyle || 'classic_straight';
  const selectedPlacket = localDesign.placketStyle || 'hidden_zip';
  const selectedCut = localDesign.cutStyle || 'saudi_classic';
  const selectedColor = localDesign.thobeColor || '#FFFFFF';
  const selectedTexture = localDesign.fabricTexture || 'semi_crisp';
  const selectedPocket = localDesign.pocketStyle || 'external_pointed';
  const selectedButton = localDesign.buttonType || 'pearl';
  const selectedLighting = (localDesign.lighting as ThobeLightingMode) || 'natural';

  const currentHighlightPart =
    activeTab === 'cut_collar'
      ? 'collar'
      : activeTab === 'sleeves_chest'
      ? 'cuff'
      : activeTab === 'details'
      ? 'pocket'
      : activeTab === 'fabric'
      ? 'fabric'
      : null;

  const compatibility = React.useMemo(() => {
    return validateThobeDesignCompatibility(localDesign);
  }, [localDesign]);

  const handlePreviewPartClick = useCallback(
    (part: 'collar' | 'cuff' | 'placket' | 'pocket' | 'cut' | 'fabric') => {
      if (part === 'collar' || part === 'cut') setActiveTab('cut_collar');
      else if (part === 'cuff' || part === 'placket') setActiveTab('sleeves_chest');
      else if (part === 'pocket') setActiveTab('details');
      else if (part === 'fabric') setActiveTab('fabric');
    },
    []
  );

  const handleLightingChange = useCallback(
    (mode: ThobeLightingMode) => {
      updateDesign({ lighting: mode });
    },
    [updateDesign]
  );

  const handleColorChange = useCallback(
    (colorHex: string, colorName: string) => {
      updateDesign({ thobeColor: colorHex, thobeColorName: colorName });
    },
    [updateDesign]
  );

  const handleSleeveStyleChange = useCallback(
    (sleeveId: string, sleeveName?: string) => {
      updateDesign({ sleeveStyle: sleeveId as any, sleeveName });
    },
    [updateDesign]
  );

  const handleCuffStyleChange = useCallback(
    (cuffId: string, cuffName?: string) => {
      updateDesign({ cuffStyle: cuffId, cuffName });
    },
    [updateDesign]
  );

  const handleAgeCategoryChange = useCallback(
    (cat: 'adult' | 'kids') => {
      updateDesign({
        ageCategory: cat,
        cutStyle: cat === 'kids' ? 'kids_classic' : 'saudi_classic',
        cutName: cat === 'kids' ? 'تفصيل أطفال كلاسيك مريح' : 'سعودي كلاسيك أصيل',
        ...(cat === 'kids' && localDesign.cuffStyle === 'french_square' ? { cuffStyle: 'elastic' } : {}),
      });
    },
    [updateDesign, localDesign.cuffStyle]
  );

  const activeAgeCategory: 'adult' | 'kids' =
    localDesign.ageCategory === 'kids' || localDesign.cutStyle?.startsWith('kids') ? 'kids' : 'adult';

  const filteredCollars = React.useMemo(
    () =>
      filterThobeOptions(COLLAR_STYLES, {
        ageCategory: activeAgeCategory,
        showExtended: showAllOptions,
        selectedId: selectedCollar,
      }),
    [activeAgeCategory, showAllOptions, selectedCollar]
  );
  const filteredCuffs = React.useMemo(
    () =>
      filterThobeOptions(CUFF_STYLES, {
        ageCategory: activeAgeCategory,
        showExtended: showAllOptions,
        selectedId: selectedCuff,
      }),
    [activeAgeCategory, showAllOptions, selectedCuff]
  );
  const filteredSleeves = React.useMemo(
    () =>
      filterThobeOptions(THOBE_SLEEVE_STYLES, {
        ageCategory: activeAgeCategory,
        showExtended: showAllOptions,
        selectedId: selectedSleeve,
      }),
    [activeAgeCategory, showAllOptions, selectedSleeve]
  );
  const filteredPlackets = React.useMemo(
    () =>
      filterThobeOptions(PLACKET_STYLES, {
        ageCategory: activeAgeCategory,
        showExtended: showAllOptions,
        selectedId: selectedPlacket,
      }),
    [activeAgeCategory, showAllOptions, selectedPlacket]
  );
  const filteredTextures = React.useMemo(
    () =>
      filterThobeOptions(FABRIC_TEXTURES, {
        ageCategory: activeAgeCategory,
        showExtended: showAllOptions,
        selectedId: selectedTexture,
      }),
    [activeAgeCategory, showAllOptions, selectedTexture]
  );
  const filteredPockets = React.useMemo(
    () =>
      filterThobeOptions(POCKET_STYLES, {
        ageCategory: activeAgeCategory,
        showExtended: showAllOptions,
        selectedId: selectedPocket,
      }),
    [activeAgeCategory, showAllOptions, selectedPocket]
  );

  const inventoryColors = React.useMemo(() => {
    const swatches: Array<{ id: string; hex: string; name: string; shortName: string; border?: boolean }> = [];
    const seen = new Set<string>();

    const isLightHex = (hex: string) => {
      const clean = hex.replace('#', '');
      if (clean.length !== 6) return false;
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return (r * 299 + g * 587 + b * 114) / 1000 > 205;
    };

    for (const fab of inventoryFabrics) {
      if (!fab || (fab.quantity ?? 0) <= 0) continue;
      if (Array.isArray(fab.colors) && fab.colors.length > 0) {
        for (const variant of fab.colors) {
          if (variant.isHidden) continue;
          if (variant.quantity !== undefined && variant.quantity <= 0) continue;
          const hex = (variant.colorHex || fab.colorHex || '').trim();
          if (!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)) continue;
          const key = `${fab.id}-${hex.toLowerCase()}-${variant.name}`;
          if (seen.has(key)) continue;
          seen.add(key);
          swatches.push({
            id: key,
            hex,
            name: `${variant.name} (${fab.name})`,
            shortName: variant.name,
            border: isLightHex(hex),
          });
        }
      } else if (fab.colorHex && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(fab.colorHex.trim())) {
        const hex = fab.colorHex.trim();
        const key = `${fab.id}-${hex.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        swatches.push({
          id: key,
          hex,
          name: `${fab.color || fab.name} (${fab.name})`,
          shortName: fab.color || fab.name,
          border: isLightHex(hex),
        });
      }
    }
    return swatches;
  }, [inventoryFabrics]);

  const visibleColors = React.useMemo(() => {
    if (colorCategory === 'inventory') {
      return inventoryColors.map((c) => ({
        id: c.hex,
        uniqueKey: c.id,
        name: c.name,
        shortName: c.shortName,
        border: c.border,
      }));
    }
    if (colorCategory === 'popular') {
      const selectedMatch = PREVIEW_COLORS.find((c) => c.id.toLowerCase() === selectedColor.toLowerCase());
      if (selectedMatch && !THOBE_POPULAR_COLORS.some((c) => c.id.toLowerCase() === selectedMatch.id.toLowerCase())) {
        return [selectedMatch, ...THOBE_POPULAR_COLORS];
      }
      return THOBE_POPULAR_COLORS;
    }
    if (colorCategory === 'all') return PREVIEW_COLORS;
    return PREVIEW_COLORS.filter((c) => c.category === colorCategory);
  }, [colorCategory, selectedColor]);

  const deferredPreviewDesign = useDeferredValue(localDesign);
  const deferredMeasurements = useDeferredValue(measurements);

  const selectedCollarName = COLLAR_STYLES.find((c) => c.id === selectedCollar)?.shortName || localDesign.collarName;
  const selectedSleeveName =
    THOBE_SLEEVE_STYLES.find((s) => s.id === selectedSleeve)?.shortName || localDesign.sleeveName;
  const selectedCuffName = CUFF_STYLES.find((c) => c.id === selectedCuff)?.shortName || localDesign.cuffName;
  const selectedPlacketName =
    PLACKET_STYLES.find((p) => p.id === selectedPlacket)?.shortName || localDesign.placketName;
  const selectedPocketName = POCKET_STYLES.find((p) => p.id === selectedPocket)?.shortName || localDesign.pocketName;
  const selectedButtonName =
    BUTTON_MATERIALS.find((b) => b.id === selectedButton)?.shortName || localDesign.buttonTypeName;
  const selectedTextureName =
    FABRIC_TEXTURES.find((t) => t.id === selectedTexture)?.shortName || localDesign.fabricTextureName;
  const selectedColorName =
    PREVIEW_COLORS.find((c) => c.id.toLowerCase() === selectedColor.toLowerCase())?.name ||
    localDesign.thobeColorName ||
    selectedColor;

  const isSectionVisible = (tab: CustomizerTab) => showAllSections || activeTab === tab;

  // Strict workshop guard: placed after all hooks per React Rules of Hooks
  if (workshopType !== 'thobe') {
    return null;
  }

  return (
    <div className="w-full select-text">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Column 1: 2D Visual Preview (Sticky on Desktop/iPad) */}
        <div id="guide-customizer-preview" className="lg:col-span-5 lg:sticky lg:top-4 space-y-3 studio-svg-stage">
          <Simple2DPreview
            workshopType="thobe"
            thobeOptions={deferredPreviewDesign}
            measurements={deferredMeasurements}
            title={
              deferredPreviewDesign.ageCategory === 'kids' || deferredPreviewDesign.cutStyle?.startsWith('kids')
                ? 'معاينة ثوب الأطفال'
                : 'معاينة الثوب'
            }
            showSummary={true}
            activeHighlightPart={currentHighlightPart}
            onPartClick={handlePreviewPartClick}
            onLightingChange={handleLightingChange}
            onColorChange={handleColorChange}
            onSleeveStyleChange={handleSleeveStyleChange}
            onCuffStyleChange={handleCuffStyleChange}
            onAgeCategoryChange={handleAgeCategoryChange}
          />
        </div>

        {/* Column 2: Organized Customization Controls */}
        <div className="lg:col-span-7 space-y-3">
          {/* Unified Toolbar: History + Age Category */}
          <StudioHistoryToolbar
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleResetToDefault}
            readOnly={readOnly}
            endSlot={
              <SegmentedTabs
                size="sm"
                value={activeAgeCategory}
                onChange={(cat) => handleAgeCategoryChange(cat as 'adult' | 'kids')}
                items={[
                  { id: 'adult', label: 'رجالي (كبار)', icon: <User className="w-3.5 h-3.5 shrink-0" /> },
                  { id: 'kids', label: 'أطفال (ولادي)', icon: <Baby className="w-3.5 h-3.5 shrink-0" /> },
                ]}
              />
            }
          />

          {/* Tailoring Harmony & Compatibility Advisory Banner */}
          {!compatibility.isHarmonious && compatibility.notices.length > 0 && (
            <div className="bg-amber-50/90 dark:bg-amber-500/10 border border-amber-300/80 dark:border-amber-500/35 rounded-2xl p-3.5 shadow-2xs space-y-2 animate-in fade-in">
              {compatibility.notices.map((notice, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-start sm:items-center gap-2 text-amber-950 dark:text-amber-200 font-medium">
                    <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                    <div>
                      <span className="font-bold text-amber-900 dark:text-amber-200">{notice.message}</span>
                      {notice.suggestion && (
                        <span className="text-[11px] text-amber-800/90 dark:text-amber-300/90 block sm:inline sm:mr-2">
                          {notice.suggestion}
                        </span>
                      )}
                    </div>
                  </div>
                  {notice.recommendedPatch && !readOnly && (
                    <Button
                      type="button"
                      variant="luxury"
                      size="sm"
                      onClick={() => updateDesign(notice.recommendedPatch!)}
                    >
                      تطبيق التوافق المثالي
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Unified Tabbed Customization Panel */}
          <SectionCard className="space-y-4">
            <div id="guide-customizer-tabs">
            <CustomizerCategoryBar
              activeTab={activeTab}
              onTabChange={(tab) => setActiveTab(tab as CustomizerTab)}
              showAllSections={showAllSections}
              onToggleShowAll={() => setShowAllSections((prev) => !prev)}
              showExtendedOptions={showAllOptions}
              onToggleExtendedOptions={() => setShowAllOptions((prev) => !prev)}
              tabs={[
                { id: 'cut_collar', label: 'الياقة', icon: <Shirt className="w-3.5 h-3.5" /> },
                { id: 'sleeves_chest', label: 'الأكمام والصدر', icon: <Layers className="w-3.5 h-3.5" /> },
                { id: 'details', label: 'الجيوب والأزرار', icon: <Scissors className="w-3.5 h-3.5" /> },
                { id: 'fabric', label: 'القماش واللون', icon: <Palette className="w-3.5 h-3.5" /> },
              ]}
            />
            </div>

            {/* Group 1: الياقة */}
            {isSectionVisible('cut_collar') && (
              <div className="space-y-4">
                <CustomizationSection
                  index={1}
                  title="الياقة"
                  activeValue={selectedCollarName}
                  actionSlot={
                    filteredCollars.hiddenCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllOptions(true)}
                        className="text-[11px] font-bold text-[#8A4414] dark:text-[#F0B173] hover:underline cursor-pointer min-h-[36px] sm:min-h-0 px-1 inline-flex items-center"
                      >
                        +{filteredCollars.hiddenCount} إضافي
                      </button>
                    ) : undefined
                  }
                >
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {filteredCollars.visible.map((c) => (
                      <DesignOptionCard
                        key={c.id}
                        id={c.id}
                        name={c.name}
                        shortName={c.shortName}
                        category="collar"
                        selected={selectedCollar === c.id}
                        disabled={readOnly}
                        onClick={() => updateDesign({ collarStyle: c.id, collarName: c.name })}
                      />
                    ))}
                  </div>
                </CustomizationSection>
              </div>
            )}

            {/* Group 2: الأكمام والصدر */}
            {isSectionVisible('sleeves_chest') && (
              <div className={`space-y-4 ${showAllSections ? 'pt-3.5 border-t border-[#E6EDF2] dark:border-[#345E67]' : ''}`}>
                <CustomizationSection
                  index={3}
                  title="الكم"
                  activeValue={selectedSleeveName}
                  actionSlot={
                    filteredSleeves.hiddenCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllOptions(true)}
                        className="text-[11px] font-bold text-[#8A4414] dark:text-[#F0B173] hover:underline cursor-pointer min-h-[36px] sm:min-h-0 px-1 inline-flex items-center"
                      >
                        +{filteredSleeves.hiddenCount} إضافي
                      </button>
                    ) : undefined
                  }
                >
                  <div className="grid grid-cols-3 gap-2">
                    {filteredSleeves.visible.map((sl) => (
                      <DesignOptionCard
                        key={sl.id}
                        id={sl.id}
                        name={sl.name}
                        shortName={sl.shortName}
                        category="sleeve"
                        selected={selectedSleeve === sl.id}
                        disabled={readOnly}
                        onClick={() => updateDesign({ sleeveStyle: sl.id, sleeveName: sl.name })}
                      />
                    ))}
                  </div>
                </CustomizationSection>

                <CustomizationSection
                  index={4}
                  title="الكبك والمعصم"
                  activeValue={selectedCuffName}
                  divided
                  actionSlot={
                    filteredCuffs.hiddenCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllOptions(true)}
                        className="text-[11px] font-bold text-[#8A4414] dark:text-[#F0B173] hover:underline cursor-pointer min-h-[36px] sm:min-h-0 px-1 inline-flex items-center"
                      >
                        +{filteredCuffs.hiddenCount} إضافي
                      </button>
                    ) : undefined
                  }
                >
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {filteredCuffs.visible.map((c) => (
                      <DesignOptionCard
                        key={c.id}
                        id={c.id}
                        name={c.name}
                        shortName={c.shortName}
                        category="cuff"
                        selected={selectedCuff === c.id}
                        disabled={readOnly}
                        onClick={() => updateDesign({ cuffStyle: c.id, cuffName: c.name })}
                      />
                    ))}
                  </div>
                </CustomizationSection>

                <CustomizationSection
                  index={5}
                  title="الصدر والجبزور"
                  activeValue={selectedPlacketName}
                  divided
                  actionSlot={
                    filteredPlackets.hiddenCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllOptions(true)}
                        className="text-[11px] font-bold text-[#8A4414] dark:text-[#F0B173] hover:underline cursor-pointer min-h-[36px] sm:min-h-0 px-1 inline-flex items-center"
                      >
                        +{filteredPlackets.hiddenCount} إضافي
                      </button>
                    ) : undefined
                  }
                >
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {filteredPlackets.visible.map((p) => (
                      <DesignOptionCard
                        key={p.id}
                        id={p.id}
                        name={p.name}
                        shortName={p.shortName}
                        category="placket"
                        selected={selectedPlacket === p.id}
                        disabled={readOnly}
                        onClick={() => updateDesign({ placketStyle: p.id, placketName: p.name })}
                      />
                    ))}
                  </div>
                </CustomizationSection>
              </div>
            )}

            {/* Group 3: الجيوب والأزرار */}
            {isSectionVisible('details') && (
              <div className={`space-y-4 ${showAllSections ? 'pt-3.5 border-t border-[#E6EDF2] dark:border-[#345E67]' : ''}`}>
                <CustomizationSection
                  index={6}
                  title="جيب الصدر"
                  activeValue={selectedPocketName}
                  actionSlot={
                    filteredPockets.hiddenCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllOptions(true)}
                        className="text-[11px] font-bold text-[#8A4414] dark:text-[#F0B173] hover:underline cursor-pointer min-h-[36px] sm:min-h-0 px-1 inline-flex items-center"
                      >
                        +{filteredPockets.hiddenCount} إضافي
                      </button>
                    ) : undefined
                  }
                >
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {filteredPockets.visible.map((p) => (
                      <DesignOptionCard
                        key={p.id}
                        id={p.id}
                        name={p.name}
                        shortName={p.shortName}
                        category="pocket"
                        selected={selectedPocket === p.id}
                        disabled={readOnly}
                        onClick={() => updateDesign({ pocketStyle: p.id, pocketName: p.name })}
                      />
                    ))}
                  </div>
                </CustomizationSection>

                <CustomizationSection index={7} title="الأزرار" activeValue={selectedButtonName} divided>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {BUTTON_MATERIALS.map((btn) => (
                      <DesignOptionCard
                        key={btn.id}
                        id={btn.id}
                        name={btn.name}
                        shortName={btn.shortName}
                        category="button"
                        selected={selectedButton === btn.id}
                        disabled={readOnly}
                        onClick={() => updateDesign({ buttonType: btn.id, buttonTypeName: btn.name })}
                      />
                    ))}
                  </div>
                </CustomizationSection>

                <CustomizationSection index={8} title="تطريز الحروف على الجيب" divided>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">
                      أحرف مختصرة (حد أقصى حرفين)
                    </span>
                    <input
                      type="text"
                      maxLength={2}
                      disabled={readOnly}
                      placeholder="ف.ع"
                      value={localDesign.embroideryInitial || ''}
                      onChange={(e) => updateDesign({ embroideryInitial: e.target.value })}
                      className="kh-input w-20 !min-h-[36px] px-2.5 py-1 text-xs font-black text-center shrink-0"
                    />
                  </div>
                </CustomizationSection>
              </div>
            )}

            {/* Group 4: القماش واللون */}
            {isSectionVisible('fabric') && (
              <div className={`space-y-4 ${showAllSections ? 'pt-3.5 border-t border-[#E6EDF2] dark:border-[#345E67]' : ''}`}>
                <CustomizationSection
                  index={9}
                  title="لون القماش"
                  activeValue={selectedColorName}
                  activeColorHex={selectedColor}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {inventoryColors.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setColorCategory('inventory')}
                          className={`px-2.5 min-h-[38px] sm:min-h-[30px] rounded-lg text-[11px] font-black transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            colorCategory === 'inventory'
                              ? 'bg-[#806237] text-white shadow-xs'
                              : 'bg-[#F3EBD9] dark:bg-[#1B2B34] border border-[#CC7233]/40 dark:border-[#E5944D]/40 text-[#9E4F1B] dark:text-[#F0B173] hover:border-[#8A6B3E]'
                          }`}
                        >
                          ألوان المخزون ({inventoryColors.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setColorCategory('popular')}
                        className={`px-2.5 min-h-[38px] sm:min-h-[30px] rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          colorCategory === 'popular'
                            ? 'bg-[#143C42] dark:bg-[#B87542] text-white'
                            : 'bg-[#FAFAF8] dark:bg-[#1B2B34] border border-stone-200 dark:border-[#364F59] text-stone-700 dark:text-stone-200 hover:border-[#B87542]'
                        }`}
                      >
                        الأساسية ({THOBE_POPULAR_COLORS.length})
                      </button>
                      {THOBE_COLOR_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setColorCategory(cat.id)}
                          className={`px-2.5 min-h-[38px] sm:min-h-[30px] rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            colorCategory === cat.id
                              ? 'bg-[#143C42] dark:bg-[#B87542] text-white'
                              : 'bg-[#FAFAF8] dark:bg-[#1B2B34] border border-stone-200 dark:border-[#364F59] text-stone-700 dark:text-stone-200 hover:border-[#B87542]'
                          }`}
                        >
                          {cat.id === 'all' ? `كل الألوان (${PREVIEW_COLORS.length})` : cat.name}
                        </button>
                      ))}
                    </div>

                    <ColorSwatchGrid
                      presets={visibleColors.map((c: any) => ({
                        id: c.uniqueKey || c.id,
                        hex: c.id,
                        name: c.name,
                        shortName: c.shortName,
                        border: c.border,
                      }))}
                      selectedHex={selectedColor}
                      onSelect={(hex, name) => updateDesign({ thobeColor: hex, thobeColorName: name })}
                      disabled={readOnly}
                    />
                  </div>
                </CustomizationSection>

                <CustomizationSection
                  index={10}
                  title="وقفة وملمس القماش"
                  activeValue={selectedTextureName}
                  divided
                  actionSlot={
                    filteredTextures.hiddenCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowAllOptions(true)}
                        className="text-[11px] font-bold text-[#8A4414] dark:text-[#F0B173] hover:underline cursor-pointer min-h-[36px] sm:min-h-0 px-1 inline-flex items-center"
                      >
                        +{filteredTextures.hiddenCount} خيار إضافي
                      </button>
                    ) : undefined
                  }
                >
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {filteredTextures.visible.map((tex) => (
                      <DesignOptionCard
                        key={tex.id}
                        id={tex.id}
                        name={tex.name}
                        shortName={tex.shortName}
                        category="fabric"
                        selected={selectedTexture === tex.id}
                        disabled={readOnly}
                        onClick={() => updateDesign({ fabricTexture: tex.id, fabricTextureName: tex.name })}
                      />
                    ))}
                  </div>
                </CustomizationSection>

                <CustomizationSection index={11} title="إضاءة المعاينة" divided>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {THOBE_LIGHTING_MODES.map((lm) => {
                      const isSelected = selectedLighting === lm.id;
                      return (
                        <OptionTile
                          key={lm.id}
                          selected={isSelected}
                          tone="amber"
                          disabled={readOnly}
                          onClick={() => updateDesign({ lighting: lm.id, lightingName: lm.name })}
                          className="px-2.5 py-2 !min-h-[40px] sm:!min-h-[36px] flex items-center justify-center text-center"
                        >
                          <span className="text-xs font-bold text-stone-900 dark:text-white">{lm.name}</span>
                        </OptionTile>
                      );
                    })}
                  </div>
                </CustomizationSection>
              </div>
            )}
          </SectionCard>

          {/* بطاقة خلاصة الحرفة أسفل عمود التخصيص لإزالة الفراغ على سطح المكتب */}
          <div className="hidden lg:flex items-center justify-between gap-4 px-4 py-3.5 rounded-2xl bg-gradient-to-l from-[#FAF5EA] to-[#F3E9D4] dark:from-[#122229] dark:to-[#0E1A20] border border-dashed border-[#E08A3C]/55 dark:border-[#E08A3C]/35 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#0F352E] border border-[#E08A3C]/55 flex items-center justify-center shrink-0">
                <AtelierBrandLoaderSVG variant="shears" size={30} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-[#1E2B33] dark:text-white flex items-center gap-1.5">
                  <span>مواصفات الموديل المختار</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-[#4C453B] dark:text-[#C5D5DC]">
                  <span>الياقة: <strong className="text-[#0F352E] dark:text-[#F4DC9F]">{selectedCollarName}</strong></span>
                  <span>·</span>
                  <span>الكبك: <strong className="text-[#0F352E] dark:text-[#F4DC9F]">{selectedCuffName}</strong></span>
                  <span>·</span>
                  <span>الجيب: <strong className="text-[#0F352E] dark:text-[#F4DC9F]">{selectedPocketName}</strong></span>
                  <span>·</span>
                  <span>القماش: <strong className="text-[#0F352E] dark:text-[#F4DC9F]">{selectedTextureName}</strong></span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/85 dark:bg-[#162B33] border border-[#DFD2B8] dark:border-[#2C444F] shrink-0">
              <span
                className="w-4 h-4 rounded-full border border-stone-400/60 shrink-0"
                style={{ backgroundColor: selectedColor }}
              />
              <span className="text-[11px] font-black text-[#1E2B33] dark:text-white max-w-[110px] truncate">
                {selectedColorName}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
