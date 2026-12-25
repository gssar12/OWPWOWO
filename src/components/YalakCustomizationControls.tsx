import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Sparkles } from 'lucide-react';
import { YalakDesignDetails, YalakModelOption } from '../types';
import {
  YALAK_BUTTON_TYPES,
  YALAK_COLLAR_STYLES,
  YALAK_COLOR_PRESETS,
  YALAK_EDGE_TRIM_STYLES,
  YALAK_FABRIC_TYPES,
  YALAK_FRONT_OPENING_STYLES,
  YALAK_POCKET_STYLES,
  YALAK_STYLE_PRESETS,
} from '../data/yalakModels';
import { applyYalakOptionChange, normalizeYalakDesign } from '../utils/yalakGeometry';
import { OptionTile } from './ui/DesignSystem';
import { AtelierColorPicker } from './ui/AtelierColorPicker';
import { DesignOptionCard } from './design-options/DesignOptionCard';
import {
  ColorSwatchGrid,
  CustomizationSection,
  CustomizerCategoryBar,
  CustomizerTabItem,
} from './design-options/CustomizationStudioShell';

type YalakControlTab = 'core' | 'buttons_pockets' | 'fabric_colors';

export interface YalakCustomizationControlsProps {
  value: YalakDesignDetails;
  onChange: (next: YalakDesignDetails) => void;
  models?: YalakModelOption[];
  showModelAndColors?: boolean;
  compactMode?: boolean;
  sectionStartIndex?: number;
  onActiveFaceHint?: (face: 1 | 2) => void;
  showNotes?: boolean;
  notesValue?: string;
  onNotesChange?: (notes: string) => void;
  inventoryColorControl?: React.ReactNode;
}

const getBalancedGridCols = (count: number, compactMode: boolean): string => {
  if (count === 4) return compactMode ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4';
  if (count === 3) return 'grid-cols-3';
  if (count === 2) return 'grid-cols-2';
  if (count === 5) return compactMode ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-5';
  return compactMode ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4';
};

export const YalakCustomizationControls: React.FC<YalakCustomizationControlsProps> = ({
  value,
  onChange,
  models,
  showModelAndColors = true,
  compactMode = false,
  sectionStartIndex,
  onActiveFaceHint,
  showNotes = false,
  notesValue,
  onNotesChange,
  inventoryColorControl,
}) => {
  const [activeTab, setActiveTab] = useState<YalakControlTab>('core');
  const [showAllSections, setShowAllSections] = useState<boolean>(false);

  const design = normalizeYalakDesign(value);
  const isOpenDrape = design.frontOpeningStyle === 'open_drape';
  const hasModelSection = Boolean(showModelAndColors && models && models.length > 0);
  const startIdx = sectionStartIndex ?? 1;

  const tabs: CustomizerTabItem[] = useMemo(
    () => [
      { id: 'core', label: hasModelSection ? 'الموديل والرقبة' : 'الرقبة والفتحة' },
      { id: 'buttons_pockets', label: 'الأزرار والجيوب' },
      { id: 'fabric_colors', label: hasModelSection ? 'الألوان والقماش' : 'القماش والحواف' },
    ],
    [hasModelSection]
  );

  const patchDesign = (patch: Partial<YalakDesignDetails>) => {
    onChange(applyYalakOptionChange(design, patch));
  };

  const handleApplyPreset = (presetPatch: (typeof YALAK_STYLE_PRESETS)[number]['patch']) => {
    const matchedModel = models?.find((m) => m.id === presetPatch.modelId);
    const nextPatch: Partial<YalakDesignDetails> = { ...presetPatch };
    if (matchedModel) {
      nextPatch.modelId = matchedModel.id;
      nextPatch.modelName = matchedModel.name;
      nextPatch.isReversible = matchedModel.isReversible;
    } else if (!hasModelSection) {
      delete nextPatch.modelId;
      delete nextPatch.modelName;
      delete nextPatch.isReversible;
      delete nextPatch.faceOneColor;
      delete nextPatch.faceOneColorName;
      delete nextPatch.faceTwoColor;
      delete nextPatch.faceTwoColorName;
    }
    patchDesign(nextPatch);
    if (nextPatch.isReversible) {
      onActiveFaceHint?.(1);
    }
  };

  const handleSwapReversibleColors = () => {
    const nextFaceOne = design.faceTwoColor || '#c8b294';
    const nextFaceOneName = design.faceTwoColorName || 'بيج رملي';
    const nextFaceTwo = design.faceOneColor || '#18181b';
    const nextFaceTwoName = design.faceOneColorName || 'أسود فحمي';
    patchDesign({
      faceOneColor: nextFaceOne,
      faceOneColorName: nextFaceOneName,
      faceTwoColor: nextFaceTwo,
      faceTwoColorName: nextFaceTwoName,
    });
  };

  const showCore = showAllSections || activeTab === 'core';
  const showButtonsPockets = showAllSections || activeTab === 'buttons_pockets';
  const showFabricColors = showAllSections || activeTab === 'fabric_colors';

  const modelIndex = startIdx;
  const collarIndex = hasModelSection ? startIdx + 1 : startIdx;
  const openingIndex = collarIndex + 1;
  const buttonsIndex = openingIndex + 1;
  const pocketsIndex = isOpenDrape ? openingIndex + 1 : buttonsIndex + 1;
  const faceOneIndex = pocketsIndex + 1;
  const faceTwoIndex = faceOneIndex + 1;
  const fabricIndex = hasModelSection
    ? design.isReversible
      ? faceTwoIndex + 1
      : faceOneIndex + 1
    : pocketsIndex + 1;
  const trimIndex = fabricIndex + 1;
  const notesIndex = trimIndex + 1;

  const activeCollarDesc = YALAK_COLLAR_STYLES.find((c) => c.id === design.collarStyle)?.description;
  const activeOpeningDesc = YALAK_FRONT_OPENING_STYLES.find((o) => o.id === design.frontOpeningStyle)?.description;
  const activeButtonDesc = YALAK_BUTTON_TYPES.find((b) => b.id === design.buttonType)?.description;
  const activePocketDesc = YALAK_POCKET_STYLES.find((p) => p.id === design.pocketStyle)?.description;
  const activeFabricDesc = YALAK_FABRIC_TYPES.find((f) => f.id === design.fabricType)?.description;
  const activeTrimDesc = YALAK_EDGE_TRIM_STYLES.find((t) => t.id === design.edgeTrimStyle)?.description;

  const colorPresets = useMemo(
    () =>
      YALAK_COLOR_PRESETS.map((p) => ({
        id: p.id,
        hex: p.hex,
        name: p.name,
        shortName: p.name,
      })),
    []
  );

  const resolvedNotes = notesValue !== undefined ? notesValue : design.additionalNotes || '';

  return (
    <div className="space-y-4">
      {/* Quick Luxury Style Presets Strip */}
      {hasModelSection && (
        <div className="rounded-2xl bg-[#F6EFE2]/75 dark:bg-[#101F21] border border-[#E2D4BA] dark:border-[#2B4345] p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 px-1">
            <Sparkles className="w-3.5 h-3.5 text-[#A4793B] dark:text-[#DFC48C]" />
            <span className="text-[11px] font-black text-[#122628] dark:text-[#FBF6EB]">
              إطلالات جاهزة فاخرة
            </span>
            <span className="text-[10px] text-[#7A6F5E] dark:text-[#96ABA8]">
              — تطبيق بنقرة واحدة
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {YALAK_STYLE_PRESETS.map((preset) => {
              const isMatched =
                design.fabricType === preset.patch.fabricType &&
                design.faceOneColor.toLowerCase() === preset.patch.faceOneColor.toLowerCase() &&
                design.frontOpeningStyle === preset.patch.frontOpeningStyle &&
                design.edgeTrimStyle === preset.patch.edgeTrimStyle;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.patch)}
                  className={`group flex items-center gap-2 p-2 rounded-xl border text-right cursor-pointer transition-all min-w-0 ${
                    isMatched
                      ? 'bg-[#143C42] border-[#143C42] text-[#FBF6EB] shadow-xs'
                      : 'bg-[#FDFBF6] dark:bg-[#162729] border-[#E0D2B8] dark:border-[#2D4749] text-[#122628] dark:text-[#E5DBCA] hover:border-[#B8894A]'
                  }`}
                >
                  <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                    <span
                      className="h-5 w-5 rounded-full border border-black/15 shadow-2xs"
                      style={{ backgroundColor: preset.swatchPrimary }}
                    />
                    {preset.swatchSecondary && (
                      <span
                        className="absolute -bottom-0.5 -left-0.5 h-3 w-3 rounded-full border border-white dark:border-[#162729] shadow-2xs"
                        style={{ backgroundColor: preset.swatchSecondary }}
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] font-black truncate">{preset.label}</span>
                    <span
                      className={`block text-[9.5px] truncate ${
                        isMatched ? 'text-[#DFC48C]' : 'text-[#7A6F5E] dark:text-[#96ABA8]'
                      }`}
                    >
                      {preset.subtitle}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <CustomizerCategoryBar
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as YalakControlTab)}
        showAllSections={showAllSections}
        onToggleShowAll={() => setShowAllSections((v) => !v)}
        compactMode={compactMode}
      />

      <div className="space-y-4">
        {/* TAB 1: Model, Collar & Front Opening */}
        {showCore && (
          <>
            {hasModelSection && models && (
              <CustomizationSection
                index={modelIndex}
                title="الموديل"
                activeValue={
                  design.isReversible ? `${design.modelName} (وجهين)` : design.modelName
                }
              >
                <div className={`grid ${getBalancedGridCols(models.length, compactMode)} gap-2`}>
                  {models.map((mod) => (
                    <DesignOptionCard
                      key={mod.id}
                      id={mod.isReversible ? 'classic_reversible' : 'classic_single'}
                      name={mod.name}
                      shortName={mod.name}
                      category="yalak_model"
                      selected={design.modelId === mod.id}
                      onClick={() =>
                        patchDesign({
                          modelId: mod.id,
                          modelName: mod.name,
                          isReversible: mod.isReversible,
                        })
                      }
                    />
                  ))}
                </div>
              </CustomizationSection>
            )}

            <CustomizationSection
              index={collarIndex}
              title="الرقبة والياقة"
              activeValue={design.collarName}
              divided={hasModelSection}
            >
              <div className={`grid ${getBalancedGridCols(YALAK_COLLAR_STYLES.length, compactMode)} gap-1.5 sm:gap-2`}>
                {YALAK_COLLAR_STYLES.map((col) => (
                  <DesignOptionCard
                    key={col.id}
                    id={col.id}
                    name={col.name}
                    shortName={col.shortName}
                    category="yalak_collar"
                    selected={design.collarStyle === col.id}
                    onClick={() => patchDesign({ collarStyle: col.id, collarName: col.name })}
                  />
                ))}
              </div>
              {activeCollarDesc && (
                <p className="text-[11px] text-[#6A6050] dark:text-[#A4B5B2] mt-1.5 px-0.5 leading-relaxed">
                  {activeCollarDesc}
                </p>
              )}
            </CustomizationSection>

            <CustomizationSection
              index={openingIndex}
              title="فتحة الأمام"
              activeValue={design.frontOpeningName}
              divided
            >
              <div className={`grid ${getBalancedGridCols(YALAK_FRONT_OPENING_STYLES.length, compactMode)} gap-1.5 sm:gap-2`}>
                {YALAK_FRONT_OPENING_STYLES.map((op) => (
                  <DesignOptionCard
                    key={op.id}
                    id={op.id}
                    name={op.name}
                    shortName={op.shortName}
                    category="yalak_opening"
                    selected={design.frontOpeningStyle === op.id}
                    onClick={() =>
                      patchDesign({ frontOpeningStyle: op.id, frontOpeningName: op.name })
                    }
                  />
                ))}
              </div>
              {activeOpeningDesc && (
                <p className="text-[11px] text-[#6A6050] dark:text-[#A4B5B2] mt-1.5 px-0.5 leading-relaxed">
                  {activeOpeningDesc}
                </p>
              )}
            </CustomizationSection>
          </>
        )}

        {/* TAB 2: Buttons & Pockets */}
        {showButtonsPockets && (
          <>
            {!isOpenDrape && (
              <CustomizationSection
                index={buttonsIndex}
                title="الأزرار"
                activeValue={`${design.buttonTypeName} (${design.buttonCount || 5})`}
                divided={showAllSections}
              >
                <div className={`grid ${getBalancedGridCols(YALAK_BUTTON_TYPES.length, compactMode)} gap-1.5 sm:gap-2`}>
                  {YALAK_BUTTON_TYPES.map((btn) => (
                    <DesignOptionCard
                      key={btn.id}
                      id={btn.id}
                      name={btn.name}
                      shortName={btn.shortName}
                      category="yalak_button"
                      colorHex={
                        btn.id === 'fabric_covered'
                          ? design.faceOneColor || '#18181b'
                          : undefined
                      }
                      selected={design.buttonType === btn.id}
                      onClick={() =>
                        patchDesign({ buttonType: btn.id, buttonTypeName: btn.name })
                      }
                    />
                  ))}
                </div>
                {activeButtonDesc && (
                  <p className="text-[11px] text-[#6A6050] dark:text-[#A4B5B2] mt-1.5 px-0.5 leading-relaxed">
                    {activeButtonDesc}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2.5 border-t border-[#E6DAC4] dark:border-[#263B3D]">
                  <span className="text-[11px] font-bold text-[#3D352A] dark:text-[#D5C9B4]">
                    عدد الأزرار الأمامية
                  </span>
                  <div className="grid grid-cols-4 gap-1.5 w-44 xs:w-52">
                    {[4, 5, 6, 7].map((cnt) => {
                      const active = (design.buttonCount || 5) === cnt;
                      return (
                        <OptionTile
                          key={cnt}
                          selected={active}
                          tone="amber"
                          onClick={() => patchDesign({ buttonCount: cnt })}
                          className="min-h-[40px] sm:min-h-[34px] text-xs font-black tabular-nums flex items-center justify-center text-center"
                        >
                          {cnt}
                        </OptionTile>
                      );
                    })}
                  </div>
                </div>
              </CustomizationSection>
            )}

            <CustomizationSection
              index={pocketsIndex}
              title="الجيوب"
              activeValue={design.pocketName}
              divided={!isOpenDrape || showAllSections}
            >
              <div className={`grid ${getBalancedGridCols(YALAK_POCKET_STYLES.length, compactMode)} gap-1.5 sm:gap-2`}>
                {YALAK_POCKET_STYLES.map((pkt) => (
                  <DesignOptionCard
                    key={pkt.id}
                    id={pkt.id}
                    name={pkt.name}
                    shortName={pkt.shortName}
                    category="yalak_pocket"
                    selected={design.pocketStyle === pkt.id}
                    onClick={() =>
                      patchDesign({ pocketStyle: pkt.id, pocketName: pkt.name })
                    }
                  />
                ))}
              </div>
              {activePocketDesc && (
                <p className="text-[11px] text-[#6A6050] dark:text-[#A4B5B2] mt-1.5 px-0.5 leading-relaxed">
                  {activePocketDesc}
                </p>
              )}
            </CustomizationSection>
          </>
        )}

        {/* TAB 3: Colors, Fabric & Edge Trim */}
        {showFabricColors && (
          <>
            {hasModelSection && (
              <>
                <CustomizationSection
                  index={faceOneIndex}
                  title="لون الوجه الأول"
                  activeValue={design.faceOneColorName}
                  activeColorHex={design.faceOneColor}
                  divided={showAllSections}
                >
                  {inventoryColorControl ? (
                    inventoryColorControl
                  ) : (
                    <ColorSwatchGrid
                      presets={colorPresets}
                      selectedHex={design.faceOneColor}
                      onSelect={(hex, name) => {
                        patchDesign({ faceOneColor: hex, faceOneColorName: name });
                        onActiveFaceHint?.(1);
                      }}
                      columnsClassName="grid-cols-2 xs:grid-cols-3 sm:grid-cols-4"
                      allowCustomColor
                      customColorLabel="لون مخصص"
                      customColorName={design.faceOneColorName}
                      onCustomColorNameChange={(name) =>
                        patchDesign({ faceOneColorName: name })
                      }
                      customNamePlaceholder="اسم لون الوجه الأول"
                    />
                  )}
                </CustomizationSection>

                {design.isReversible && (
                  <CustomizationSection
                    index={faceTwoIndex}
                    title="لون الوجه الثاني"
                    activeValue={design.faceTwoColorName || 'غير محدد'}
                    activeColorHex={design.faceTwoColor || '#c8b294'}
                    divided
                    actionSlot={
                      <button
                        type="button"
                        onClick={handleSwapReversibleColors}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-black bg-[#F4EDE0] dark:bg-[#1B3134] border border-[#DACBA8] dark:border-[#2F4B4D] text-[#143C42] dark:text-[#DFC48C] hover:bg-[#EAE0CE] dark:hover:bg-[#234043] cursor-pointer transition-colors"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>عكس اللونين</span>
                      </button>
                    }
                  >
                    <ColorSwatchGrid
                      presets={colorPresets}
                      selectedHex={design.faceTwoColor || '#c8b294'}
                      onSelect={(hex, name) => {
                        patchDesign({ faceTwoColor: hex, faceTwoColorName: name });
                        onActiveFaceHint?.(2);
                      }}
                      columnsClassName="grid-cols-2 xs:grid-cols-3 sm:grid-cols-4"
                      allowCustomColor
                      customColorLabel="لون مخصص"
                      customColorName={design.faceTwoColorName || ''}
                      onCustomColorNameChange={(name) =>
                        patchDesign({ faceTwoColorName: name })
                      }
                      customNamePlaceholder="اسم لون الوجه الثاني"
                    />
                  </CustomizationSection>
                )}
              </>
            )}

            <CustomizationSection
              index={fabricIndex}
              title="نوع القماش"
              activeValue={design.fabricTypeName}
              divided={hasModelSection || showAllSections}
            >
              <div className={`grid ${getBalancedGridCols(YALAK_FABRIC_TYPES.length, compactMode)} gap-1.5 sm:gap-2`}>
                {YALAK_FABRIC_TYPES.map((fab) => (
                  <DesignOptionCard
                    key={fab.id}
                    id={fab.id}
                    name={fab.name}
                    shortName={fab.shortName}
                    category="yalak_fabric"
                    selected={design.fabricType === fab.id}
                    onClick={() =>
                      patchDesign({ fabricType: fab.id, fabricTypeName: fab.name })
                    }
                  />
                ))}
              </div>
              {activeFabricDesc && (
                <p className="text-[11px] text-[#6A6050] dark:text-[#A4B5B2] mt-1.5 px-0.5 leading-relaxed">
                  {activeFabricDesc}
                </p>
              )}
            </CustomizationSection>

            <CustomizationSection
              index={trimIndex}
              title="الحواف والقيطان"
              activeValue={design.edgeTrimName}
              divided
              actionSlot={
                design.edgeTrimStyle === 'contrast_piping' && !design.isReversible ? (
                  <AtelierColorPicker
                    value={design.edgeTrimColor || '#c8a96e'}
                    onChange={(hex) => patchDesign({ edgeTrimColor: hex })}
                    label="لون القيطان"
                    size="sm"
                    showHex
                  />
                ) : undefined
              }
            >
              <div className={`grid ${getBalancedGridCols(YALAK_EDGE_TRIM_STYLES.length, compactMode)} gap-1.5 sm:gap-2`}>
                {YALAK_EDGE_TRIM_STYLES.map((trim) => (
                  <DesignOptionCard
                    key={trim.id}
                    id={trim.id}
                    name={trim.name}
                    shortName={trim.shortName}
                    category="yalak_trim"
                    colorHex={
                      trim.id === 'contrast_piping'
                        ? design.isReversible
                          ? design.faceTwoColor || '#c8b294'
                          : design.edgeTrimColor || '#c8a96e'
                        : undefined
                    }
                    selected={design.edgeTrimStyle === trim.id}
                    onClick={() =>
                      patchDesign({ edgeTrimStyle: trim.id, edgeTrimName: trim.name })
                    }
                  />
                ))}
              </div>
              {activeTrimDesc && (
                <p className="text-[11px] text-[#6A6050] dark:text-[#A4B5B2] mt-1.5 px-0.5 leading-relaxed">
                  {activeTrimDesc}
                </p>
              )}
            </CustomizationSection>

            {showNotes && (
              <CustomizationSection index={notesIndex} title="ملاحظات إضافية" divided>
                <input
                  type="text"
                  value={resolvedNotes}
                  onChange={(e) => {
                    if (onNotesChange) {
                      onNotesChange(e.target.value);
                    } else {
                      patchDesign({ additionalNotes: e.target.value });
                    }
                  }}
                  placeholder="مثال: عدد الجيوب، نوع الأزرار أو القيطان، ارتفاع الياقة..."
                  className="kh-input text-xs sm:text-sm"
                />
              </CustomizationSection>
            )}
          </>
        )}
      </div>
    </div>
  );
};
