import React, { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { PantsDesignDetails } from '../types';
import {
  PANTS_BELT_STYLES,
  PANTS_CLOSURE_STYLES,
  PANTS_COLOR_PRESETS,
  PANTS_CREASE_STYLES,
  PANTS_CUT_STYLES,
  PANTS_FABRIC_TYPES,
  PANTS_HEM_STYLES,
  PANTS_PLEAT_STYLES,
  PANTS_POCKET_STYLES,
  PANTS_RISE_STYLES,
  PANTS_WAIST_STYLES,
  getPantsCutOption,
  normalizePantsDesign,
  resolveCanonicalPantsCutId,
} from '../data/pantsOptions';
import { PANTS_CUT_STUDIO_PHOTOS } from '../data/pantsCutPhotos';
import { DesignOptionCard } from './design-options/DesignOptionCard';
import { DesignOptionVisual } from './design-options/DesignOptionVisual';
import {
  ColorSwatchGrid,
  CustomizationSection,
  CustomizerCategoryBar,
  CustomizerTabItem,
} from './design-options/CustomizationStudioShell';

type PantsControlTab = 'cut_tailoring' | 'fabric_color';

const PANTS_TABS: CustomizerTabItem[] = [
  { id: 'cut_tailoring', label: 'القَصّة والتفصيل' },
  { id: 'fabric_color', label: 'القماش واللون' },
];

interface BespokePantsPreset {
  id: string;
  label: string;
  subtitle: string;
  swatchHex: string;
  patch: Partial<PantsDesignDetails>;
}

const BESPOKE_PANTS_PRESETS: BespokePantsPreset[] = [
  {
    id: 'savile_formal',
    label: 'سافيل رو رسمي',
    subtitle: 'كمر نظيف · ثنية مفردة',
    swatchHex: '#1B2D48',
    patch: {
      cutStyle: 'regular_fit',
      riseStyle: 'high_rise',
      waistStyle: 'extended_tab',
      pleatStyle: 'single_pleat',
      pocketStyle: 'slant_side',
      hemStyle: 'plain_hem',
      creaseStyle: 'front_crease',
      closureStyle: 'zip_button',
      beltStyle: 'none',
      fabricType: 'wool_suiting',
      fabricColor: '#1B2D48',
      fabricColorName: 'كحلي داكن',
    },
  },
  {
    id: 'italian_sartorial',
    label: 'إيطالي سارتوريال',
    subtitle: 'مشابك جانبية · ثنية سفلية',
    swatchHex: '#2F343A',
    patch: {
      cutStyle: 'tapered_fit',
      riseStyle: 'mid_rise',
      waistStyle: 'side_adjusters',
      pleatStyle: 'double_pleats',
      pocketStyle: 'slant_side',
      hemStyle: 'turn_up_cuff',
      creaseStyle: 'front_crease',
      closureStyle: 'zip_button',
      beltStyle: 'none',
      fabricType: 'wool_suiting',
      fabricColor: '#2F343A',
      fabricColorName: 'رمادي فحمي',
    },
  },
  {
    id: 'modern_executive',
    label: 'أعمال تنفيذي',
    subtitle: 'سليم فيت · حزام جلد أسود',
    swatchHex: '#181B20',
    patch: {
      cutStyle: 'slim_fit',
      riseStyle: 'mid_rise',
      waistStyle: 'belt_loops',
      pleatStyle: 'no_pleats',
      pocketStyle: 'slant_side',
      hemStyle: 'plain_hem',
      creaseStyle: 'front_crease',
      closureStyle: 'zip_button',
      beltStyle: 'leather_black',
      fabricType: 'gabardine_stretch',
      fabricColor: '#181B20',
      fabricColorName: 'أسود فاحم',
    },
  },
  {
    id: 'summer_linen',
    label: 'كتان صيفي راقٍ',
    subtitle: 'مريح · مشابك جانبية',
    swatchHex: '#C7B69B',
    patch: {
      cutStyle: 'straight_fit',
      riseStyle: 'high_rise',
      waistStyle: 'side_adjusters',
      pleatStyle: 'single_pleat',
      pocketStyle: 'slant_side',
      hemStyle: 'turn_up_cuff',
      creaseStyle: 'no_crease',
      closureStyle: 'zip_button',
      beltStyle: 'none',
      fabricType: 'linen_summer',
      fabricColor: '#C7B69B',
      fabricColorName: 'بيج رملي',
    },
  },
  {
    id: 'smart_chino',
    label: 'كاجوال شينو أنيق',
    subtitle: 'قطن تويل · حزام بني',
    swatchHex: '#464E3E',
    patch: {
      cutStyle: 'relaxed_fit',
      riseStyle: 'mid_rise',
      waistStyle: 'belt_loops',
      pleatStyle: 'no_pleats',
      pocketStyle: 'slant_side',
      hemStyle: 'plain_hem',
      creaseStyle: 'no_crease',
      closureStyle: 'zip_button',
      beltStyle: 'leather_brown',
      fabricType: 'cotton_twill',
      fabricColor: '#464E3E',
      fabricColorName: 'زيتوني رسمي',
    },
  },
];

interface PantsCustomizationControlsProps {
  value: PantsDesignDetails;
  onChange: (next: PantsDesignDetails) => void;
  compactMode?: boolean;
  showNotes?: boolean;
  inventoryColorControl?: React.ReactNode;
}

export const PantsCustomizationControls: React.FC<PantsCustomizationControlsProps> = React.memo(({
  value,
  onChange,
  compactMode = false,
  showNotes = true,
  inventoryColorControl,
}) => {
  const [activeTab, setActiveTab] = useState<PantsControlTab>('cut_tailoring');
  const [showAllSections, setShowAllSections] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const normalized = normalizePantsDesign(value);
  const canonicalCutId = resolveCanonicalPantsCutId(normalized.cutStyle);
  const activeCut = getPantsCutOption(normalized.cutStyle);

  const [isPending, startTransition] = React.useTransition();

  const update = (patch: Partial<PantsDesignDetails>) => {
    const merged: Partial<PantsDesignDetails> = { ...normalized, ...patch };
    if (patch.riseStyle || patch.closureStyle) {
      const nextRiseName = patch.riseName || normalized.riseName;
      const nextClosureName = patch.closureName || normalized.closureName;
      merged.waistClosureName = [nextRiseName, nextClosureName].filter(Boolean).join(' · ');
    }
    const nextDesign = normalizePantsDesign(merged);
    startTransition(() => {
      onChange(nextDesign);
    });
  };

  const applyPreset = (preset: BespokePantsPreset) => {
    const patch: Partial<PantsDesignDetails> = { ...preset.patch };
    if (inventoryColorControl) {
      delete patch.fabricColor;
      delete patch.fabricColorName;
    }
    update(patch);
  };

  const isPresetActive = (preset: BespokePantsPreset) => {
    const p = preset.patch;
    return (
      canonicalCutId === p.cutStyle &&
      normalized.riseStyle === p.riseStyle &&
      normalized.waistStyle === p.waistStyle &&
      normalized.pleatStyle === p.pleatStyle &&
      normalized.hemStyle === p.hemStyle &&
      normalized.creaseStyle === p.creaseStyle &&
      (normalized.beltStyle || 'none') === (p.beltStyle || 'none')
    );
  };

  const showCutTailoring = showAllSections || activeTab === 'cut_tailoring';
  const showFabricColor = showAllSections || activeTab === 'fabric_color';

  const cutGridCols = compactMode
    ? 'grid-cols-2 sm:grid-cols-3'
    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
  const threeColGrid = 'grid-cols-3';
  const pocketsGridCols = compactMode
    ? 'grid-cols-2 sm:grid-cols-3'
    : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
  const hemGridCols = 'grid-cols-2 sm:grid-cols-4';
  const twoColGrid = 'grid-cols-2';
  const fabricGridCols = compactMode ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5';

  const colorPresets = useMemo(
    () =>
      PANTS_COLOR_PRESETS.map((c) => ({
        hex: c.hex,
        name: c.name,
        shortName: c.name,
      })),
    []
  );

  return (
    <div className="space-y-4">
      <CustomizerCategoryBar
        tabs={PANTS_TABS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as PantsControlTab)}
        showAllSections={showAllSections}
        onToggleShowAll={() => setShowAllSections((v) => !v)}
        compactMode={compactMode}
      />

      {/* Curated World-Class Bespoke Look Presets */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-stone-700 dark:text-stone-200">
            <Sparkles className="w-3.5 h-3.5 text-[#B87542] dark:text-[#E08A3C] shrink-0" />
            <span>تنسيقات عالمية جاهزة</span>
          </div>
          <span className="text-[10px] font-semibold text-stone-500 dark:text-[#A9B7C0]">
            تطبيق سريع قابل للتعديل
          </span>
        </div>
        <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {BESPOKE_PANTS_PRESETS.map((preset) => {
            const active = isPresetActive(preset);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                aria-pressed={active}
                className={`shrink-0 flex items-center gap-2 rounded-xl border px-2.5 py-2 text-right transition-colors cursor-pointer ${
                  active
                    ? 'border-[#E08A3C] bg-amber-50/80 text-amber-950 ring-1 ring-[#E08A3C]/30 dark:border-[#E08A3C] dark:bg-[#E08A3C]/15 dark:text-amber-100'
                    : 'border-[#CFDCE4] bg-white text-stone-700 hover:border-[#E08A3C]/65 hover:bg-[#FAFAF8] dark:border-[#345E67] dark:bg-[#1B2B34] dark:text-stone-200 dark:hover:border-[#E08A3C]/55'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-md border border-black/15 dark:border-white/20 shrink-0 shadow-2xs"
                  style={{ backgroundColor: preset.swatchHex }}
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-black whitespace-nowrap">
                    {preset.label}
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-[#A9B7C0] whitespace-nowrap mt-0.5">
                    {preset.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        {/* TAB 1: Independent Men's Trouser Tailoring Sections */}
        {showCutTailoring && (
          <>
            {/* 1. قصة البنطلون (Fit) */}
            <CustomizationSection
              index={1}
              title="قصة البنطلون (Fit)"
              activeValue={activeCut.englishName}
            >
              <div className={`grid ${cutGridCols} gap-2.5`}>
                {PANTS_CUT_STYLES.map((item) => {
                  const isSelected = canonicalCutId === item.id;
                  const studioPhoto = PANTS_CUT_STUDIO_PHOTOS[item.id];
                  const showPhoto = Boolean(studioPhoto) && !failedImages[item.id];

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => update({ cutStyle: item.id, cutName: item.label })}
                      aria-pressed={isSelected}
                      className={`group relative flex flex-col items-center rounded-xl border p-1.5 text-center transition-all cursor-pointer select-none outline-hidden ${
                        isSelected
                          ? 'border-[#E08A3C] bg-amber-50/75 text-amber-950 ring-1 ring-[#E08A3C]/35 shadow-2xs dark:border-[#E08A3C] dark:bg-[#E08A3C]/15 dark:text-amber-200 dark:ring-[#E08A3C]/35'
                          : 'border-[#CFDCE4] bg-white text-stone-700 hover:border-[#E08A3C]/70 hover:bg-[#FAFAF8] shadow-2xs dark:border-[#345E67] dark:bg-[#1B2B34] dark:text-stone-200 dark:hover:border-[#E08A3C]/60 dark:hover:bg-[#22353E]'
                      }`}
                    >
                      {isSelected && (
                        <span className="absolute top-2.5 right-2.5 z-10 flex h-4.5 w-4.5 items-center justify-center rounded bg-[#B87542] text-white shadow-xs">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}

                      <div
                        className={`relative aspect-[3/4] w-full rounded-lg overflow-hidden transition-colors flex items-center justify-center ${
                          showPhoto
                            ? 'bg-[#E5E3DE] dark:bg-[#142026]'
                            : isSelected
                            ? 'bg-amber-100/55 dark:bg-[#E08A3C]/12 p-3'
                            : 'bg-[#F8FAFB] dark:bg-[#1E2B33] p-3'
                        }`}
                      >
                        {showPhoto && studioPhoto ? (
                          <img
                            src={studioPhoto.src}
                            alt={studioPhoto.alt}
                            loading="eager"
                            decoding="async"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <DesignOptionVisual
                            category="pants_cut"
                            optionId={item.id}
                            selected={isSelected}
                          />
                        )}
                      </div>

                      <div className="w-full pt-2 pb-0.5 px-1 space-y-0.5">
                        <span
                          dir="ltr"
                          className={`block truncate text-xs font-black leading-tight ${
                            isSelected
                              ? 'text-amber-950 dark:text-amber-200'
                              : 'text-stone-900 dark:text-stone-100'
                          }`}
                        >
                          {item.englishName}
                        </span>
                        <span className="block truncate text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E]">
                          {item.shortName}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Active Fit Summary Strip */}
              <div className="rounded-xl border border-[#CFDCE4]/80 dark:border-[#345E67] bg-[#F8FAFC] dark:bg-[#121F26] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-black text-stone-900 dark:text-white">
                    {activeCut.label}
                  </div>
                  <span className="text-[11px] font-bold text-[#A65C1B] dark:text-[#F0A85E]">
                    {activeCut.tag}
                  </span>
                </div>
                <p className="text-[11px] text-stone-600 dark:text-[#A6B6C0] leading-relaxed">
                  {activeCut.description}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-3 gap-y-2 pt-2 border-t border-[#CFDCE4]/60 dark:border-[#345E67] text-[11px]">
                  <div>
                    <span className="text-stone-500 dark:text-[#A9B7C0] block text-[10px]">
                      الحوض والفخذ
                    </span>
                    <strong className="font-bold text-stone-900 dark:text-stone-100">
                      {activeCut.fitProfile.thigh}
                    </strong>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-[#A9B7C0] block text-[10px]">
                      شكل الركبة
                    </span>
                    <strong className="font-bold text-stone-900 dark:text-stone-100">
                      {activeCut.fitProfile.knee}
                    </strong>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-[#A9B7C0] block text-[10px]">
                      مقدار التضييق
                    </span>
                    <strong className="font-bold text-stone-900 dark:text-stone-100">
                      {activeCut.fitProfile.taper}
                    </strong>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-[#A9B7C0] block text-[10px]">
                      فتحة أسفل البنطلون
                    </span>
                    <strong className="font-bold text-stone-900 dark:text-stone-100">
                      {activeCut.fitProfile.hem}
                    </strong>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-stone-500 dark:text-[#A9B7C0] block text-[10px]">
                      الوقفة على الحذاء
                    </span>
                    <strong className="font-bold text-[#A65C1B] dark:text-[#F0A85E]">
                      {activeCut.fitProfile.breakOnShoe}
                    </strong>
                  </div>
                </div>
              </div>
            </CustomizationSection>

            {/* 2. ارتفاع الخصر (Rise) */}
            <CustomizationSection
              index={2}
              title="ارتفاع الخصر (Rise)"
              activeValue={normalized.riseName}
              divided
            >
              <div className={`grid ${threeColGrid} gap-1.5 sm:gap-2`}>
                {PANTS_RISE_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_rise"
                    selected={normalized.riseStyle === item.id}
                    onClick={() => update({ riseStyle: item.id, riseName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            {/* 3. تصميم الكمر (Waistband) */}
            <CustomizationSection
              index={3}
              title="تصميم الكمر (Waistband)"
              activeValue={normalized.waistName || 'كمر رسمي نظيف'}
              divided
            >
              <div className={`grid ${hemGridCols} gap-1.5 sm:gap-2`}>
                {PANTS_WAIST_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_waist"
                    selected={(normalized.waistStyle || 'extended_tab') === item.id}
                    onClick={() => {
                      const shouldClearBelt =
                        (item.id === 'side_adjusters' || item.id === 'elastic_waist') &&
                        normalized.beltStyle &&
                        normalized.beltStyle !== 'none';
                      update({
                        waistStyle: item.id,
                        waistName: item.label,
                        ...(shouldClearBelt ? { beltStyle: 'none', beltName: 'بدون حزام' } : {}),
                      });
                    }}
                  />
                ))}
              </div>
            </CustomizationSection>

            {/* 4. الثنيات الأمامية (Pleats) */}
            <CustomizationSection
              index={4}
              title="الثنيات الأمامية (Pleats)"
              activeValue={normalized.pleatName}
              divided
            >
              <div className={`grid ${threeColGrid} gap-1.5 sm:gap-2`}>
                {PANTS_PLEAT_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_pleats"
                    selected={normalized.pleatStyle === item.id}
                    onClick={() => update({ pleatStyle: item.id, pleatName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            {/* 5. تصميم الجيوب (Pockets) */}
            <CustomizationSection
              index={5}
              title="تصميم الجيوب (Pockets)"
              activeValue={normalized.pocketName}
              divided
            >
              <div className={`grid ${pocketsGridCols} gap-1.5 sm:gap-2`}>
                {PANTS_POCKET_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_pocket"
                    selected={normalized.pocketStyle === item.id}
                    onClick={() => update({ pocketStyle: item.id, pocketName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            {/* 6. نهاية البنطلون (Hem) */}
            <CustomizationSection
              index={6}
              title="نهاية البنطلون (Hem)"
              activeValue={normalized.hemName}
              divided
            >
              <div className={`grid ${hemGridCols} gap-1.5 sm:gap-2`}>
                {PANTS_HEM_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_hem"
                    selected={normalized.hemStyle === item.id}
                    onClick={() => update({ hemStyle: item.id, hemName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            {/* 7. خط الكي (Crease) */}
            <CustomizationSection
              index={7}
              title="خط الكي (Crease)"
              activeValue={normalized.creaseName}
              divided
            >
              <div className={`grid ${twoColGrid} gap-2`}>
                {PANTS_CREASE_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_crease"
                    selected={normalized.creaseStyle === item.id}
                    onClick={() => update({ creaseStyle: item.id, creaseName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            {/* 8. طريقة الإغلاق */}
            <CustomizationSection
              index={8}
              title="طريقة الإغلاق"
              activeValue={normalized.closureName}
              divided
            >
              <div className={`grid ${twoColGrid} gap-2`}>
                {PANTS_CLOSURE_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_closure"
                    selected={normalized.closureStyle === item.id}
                    onClick={() => update({ closureStyle: item.id, closureName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            {/* 9. حزام البنطال (Belt) */}
            <CustomizationSection
              index={9}
              title="حزام البنطال (Belt)"
              activeValue={normalized.beltName || 'بدون حزام'}
              divided
            >
              <div className={`grid ${pocketsGridCols} gap-1.5 sm:gap-2`}>
                {PANTS_BELT_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="pants_belt"
                    selected={(normalized.beltStyle || 'none') === item.id}
                    onClick={() => {
                      const needsLoops =
                        item.id !== 'none' &&
                        (normalized.waistStyle === 'side_adjusters' ||
                          normalized.waistStyle === 'elastic_waist');
                      update({
                        beltStyle: item.id,
                        beltName: item.label,
                        ...(needsLoops
                          ? { waistStyle: 'belt_loops', waistName: 'كمر بحلقات حزام' }
                          : {}),
                      });
                    }}
                  />
                ))}
              </div>
            </CustomizationSection>
          </>
        )}

        {/* TAB 2: Fabric, Color & Notes */}
        {showFabricColor && (
          <>
            <CustomizationSection
              index={10}
              title="نوع القماش"
              activeValue={normalized.fabricTypeName}
              divided={showAllSections}
            >
              <div className={`grid ${fabricGridCols} gap-1.5 sm:gap-2`}>
                {PANTS_FABRIC_TYPES.map((fab) => (
                  <DesignOptionCard
                    key={fab.id}
                    id={fab.id}
                    name={fab.label}
                    shortName={fab.shortName}
                    category="pants_fabric"
                    selected={normalized.fabricType === fab.id}
                    onClick={() => update({ fabricType: fab.id, fabricTypeName: fab.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={11}
              title="اللون"
              activeValue={normalized.fabricColorName}
              activeColorHex={normalized.fabricColor}
              divided
            >
              {inventoryColorControl ? (
                inventoryColorControl
              ) : (
                <ColorSwatchGrid
                  presets={colorPresets}
                  selectedHex={normalized.fabricColor}
                  onSelect={(hex, name) =>
                    update({ fabricColor: hex, fabricColorName: name })
                  }
                  columnsClassName="grid-cols-2 xs:grid-cols-3 sm:grid-cols-4"
                  allowCustomColor
                  customColorLabel="لون مخصص"
                />
              )}
            </CustomizationSection>

            {showNotes && (
              <CustomizationSection index={12} title="ملاحظات إضافية" divided>
                <input
                  type="text"
                  value={normalized.additionalNotes || ''}
                  onChange={(e) => update({ additionalNotes: e.target.value })}
                  placeholder="ملاحظات للخياط (اختياري)"
                  className="kh-input text-xs"
                />
              </CustomizationSection>
            )}
          </>
        )}
      </div>
    </div>
  );
});
