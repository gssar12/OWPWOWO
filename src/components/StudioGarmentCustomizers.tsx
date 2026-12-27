import React, { useDeferredValue, useEffect, useState } from 'react';
import { CopyCheck, Plus } from 'lucide-react';
import {
  NecktiePattern,
  NecktieType,
  PantsDesignDetails,
  ShirtDesignDetails,
  SuitJacketDesignDetails,
  SuitOrderDetails,
  SuitVestDesignDetails,
} from '../types';
import { DEFAULT_SHIRT_DESIGN, normalizeShirtDesign } from '../data/shirtOptions';
import { DEFAULT_PANTS_DESIGN, normalizePantsDesign } from '../data/pantsOptions';
import {
  createDefaultSuitOrderDetails,
  normalizeSuitJacketDesign,
  normalizeSuitOrderDetails,
  normalizeSuitVestDesign,
} from '../data/suitOptions';
import {
  DEFAULT_NECKTIE_STUDIO_DESIGN,
  NECKTIE_CATEGORIES,
  NECKTIE_COLOR_PRESETS,
  NECKTIE_MATERIALS,
  NECKTIE_PATTERNS,
  NecktieStudioDesign,
  getNecktieCategoryMeta,
  getNecktiePatternLabel,
  normalizeNecktieStudioDesign,
} from '../data/necktieOptions';
import { ShirtPreviewSVG } from './ShirtPreviewSVG';
import { ShirtCustomizationControls } from './ShirtCustomizationControls';
import { PantsPreviewSVG } from './PantsPreviewSVG';
import { PantsCustomizationControls } from './PantsCustomizationControls';
import { SuitJacketPreviewSVG } from './SuitJacketPreviewSVG';
import { SuitVestPreviewSVG } from './SuitVestPreviewSVG';
import { NecktiePreviewSVG } from './NecktiePreviewSVG';
import {
  SuitJacketCustomizationControls,
  SuitVestCustomizationControls,
} from './SuitPieceControls';
import { GarmentDesignSummary } from './design-options/GarmentDesignSummary';
import { StudioHistoryToolbar } from './design-options/CustomizationStudioShell';
import { Button, OptionTile, SectionCard, SegmentedTabs, StatusBadge } from './ui/DesignSystem';
import { AtelierColorPicker } from './ui/AtelierColorPicker';
import { playAtelierSound } from '../utils/atelierAudio';
import { dispatchAtelierBurst } from '../utils/transitionLogic';
import { FabricWeaveTextureOverlay } from '../utils/fabricTextureAssets';

function triggerStudioChipFx(e: React.MouseEvent<HTMLElement>, sound: 'fabricSilk' | 'threadSnap', tone: 'gold' | 'teal' = 'gold') {
  playAtelierSound(sound);
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
  const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
  dispatchAtelierBurst({ x, y, tone, intensity: 'subtle' });
}

/* --------------------------------------------------------------------------
 * 1. Shirt Visual Customizer
 * ------------------------------------------------------------------------ */
export interface ShirtVisualCustomizerProps {
  value: ShirtDesignDetails;
  onChange: (updated: ShirtDesignDetails) => void;
}

export const ShirtVisualCustomizer: React.FC<ShirtVisualCustomizerProps> = ({
  value,
  onChange,
}) => {
  const [localDesign, setLocalDesign] = useState<ShirtDesignDetails>(() =>
    normalizeShirtDesign(value)
  );
  const [history, setHistory] = useState<ShirtDesignDetails[]>(() => [
    normalizeShirtDesign(value),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  useEffect(() => {
    setLocalDesign(normalizeShirtDesign(value));
  }, [value]);

  const handleUpdate = (nextRaw: ShirtDesignDetails) => {
    const next = normalizeShirtDesign(nextRaw);
    setLocalDesign(next);
    onChange(next);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      sliced.push(next);
      if (sliced.length > 30) sliced.shift();
      return sliced;
    });
    setHistoryIndex((i) => Math.min(i + 1, 29));
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const idx = historyIndex - 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const idx = historyIndex + 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleReset = () => {
    const def = normalizeShirtDesign(DEFAULT_SHIRT_DESIGN);
    handleUpdate(def);
  };

  const deferredShirtDesign = useDeferredValue(localDesign);

  return (
    <div className="w-full select-text">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3 studio-svg-stage">
          <SectionCard className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#CFDCE4]/70 dark:border-[#345E67] pb-2.5">
              <h3 className="text-sm font-black text-stone-950 dark:text-white">
                معاينة القميص
              </h3>
              <span
                className="w-6 h-6 rounded-lg border border-black/15 shrink-0"
                style={{ backgroundColor: localDesign.fabricColor }}
                title={localDesign.fabricColorName}
              />
            </div>

            <div className="atelier-swatch-stage rounded-2xl bg-[#FBF3E2]/75 dark:bg-[#0B1C19] border border-[#DECDA6] dark:border-[#1E3B35] p-2.5 sm:p-3 flex items-center justify-center min-h-[220px] sm:min-h-[300px] lg:min-h-[340px]">
              <ShirtPreviewSVG design={deferredShirtDesign} showStudioControls />
            </div>

            <GarmentDesignSummary
              garment={{ type: 'shirt', design: deferredShirtDesign }}
              compact
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <StudioHistoryToolbar
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleReset}
            endSlot={
              <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">
                {localDesign.collarName} · {localDesign.fabricColorName}
              </span>
            }
          />

          <SectionCard>
            <ShirtCustomizationControls value={localDesign} onChange={handleUpdate} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 2. Pants Visual Customizer
 * ------------------------------------------------------------------------ */
export interface PantsVisualCustomizerProps {
  value: PantsDesignDetails;
  onChange: (updated: PantsDesignDetails) => void;
}

export const PantsVisualCustomizer: React.FC<PantsVisualCustomizerProps> = ({
  value,
  onChange,
}) => {
  const [localDesign, setLocalDesign] = useState<PantsDesignDetails>(() =>
    normalizePantsDesign(value)
  );
  const [history, setHistory] = useState<PantsDesignDetails[]>(() => [
    normalizePantsDesign(value),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  useEffect(() => {
    setLocalDesign(normalizePantsDesign(value));
  }, [value]);

  const handleUpdate = (nextRaw: PantsDesignDetails) => {
    const next = normalizePantsDesign(nextRaw);
    setLocalDesign(next);
    onChange(next);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      sliced.push(next);
      if (sliced.length > 30) sliced.shift();
      return sliced;
    });
    setHistoryIndex((i) => Math.min(i + 1, 29));
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const idx = historyIndex - 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const idx = historyIndex + 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleReset = () => {
    handleUpdate(normalizePantsDesign(DEFAULT_PANTS_DESIGN));
  };

  const deferredPantsDesign = useDeferredValue(localDesign);

  return (
    <div className="w-full select-text">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3 studio-svg-stage">
          <SectionCard className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#CFDCE4]/70 dark:border-[#345E67] pb-2.5">
              <h3 className="text-sm font-black text-stone-950 dark:text-white">
                معاينة البنطال
              </h3>
              <span
                className="w-6 h-6 rounded-lg border border-black/15 shrink-0"
                style={{ backgroundColor: localDesign.fabricColor }}
                title={localDesign.fabricColorName}
              />
            </div>

            <div className="atelier-swatch-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F9F3E6_0%,_#EFE5D1_65%,_#E4D7BF_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#182A35_0%,_#0E1A22_75%,_#091117_100%)] border border-[#D1BC8E] dark:border-[#345E67] p-2.5 sm:p-4 flex items-center justify-center min-h-[220px] sm:min-h-[300px] lg:min-h-[340px]">
              <PantsPreviewSVG design={deferredPantsDesign} showStudioControls />
            </div>

            <GarmentDesignSummary
              garment={{ type: 'pants', design: deferredPantsDesign }}
              compact
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <StudioHistoryToolbar
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleReset}
            endSlot={
              <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">
                {localDesign.cutName} · {localDesign.fabricColorName}
              </span>
            }
          />

          <SectionCard>
            <PantsCustomizationControls value={localDesign} onChange={handleUpdate} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 3. Suit Visual Customizer (Independent Jacket & Pants + Optional Sleeveless Vest)
 * ------------------------------------------------------------------------ */
export interface SuitVisualCustomizerProps {
  value: SuitOrderDetails;
  onChange: (updated: SuitOrderDetails) => void;
}

export const SuitVisualCustomizer: React.FC<SuitVisualCustomizerProps> = ({
  value,
  onChange,
}) => {
  const [localDetails, setLocalDetails] = useState<SuitOrderDetails>(() =>
    normalizeSuitOrderDetails(value, 'received')
  );
  const [history, setHistory] = useState<SuitOrderDetails[]>(() => [
    normalizeSuitOrderDetails(value, 'received'),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [activePiece, setActivePiece] = useState<'jacket' | 'pants' | 'vest'>('jacket');

  useEffect(() => {
    const normalized = normalizeSuitOrderDetails(value, 'received');
    setLocalDetails(normalized);
    if (!normalized.hasVest && activePiece === 'vest') {
      setActivePiece('jacket');
    }
  }, [value, activePiece]);

  const commit = (nextRaw: SuitOrderDetails) => {
    const normalized = normalizeSuitOrderDetails(nextRaw, 'received');
    setLocalDetails(normalized);
    onChange(normalized);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      sliced.push(normalized);
      if (sliced.length > 30) sliced.shift();
      return sliced;
    });
    setHistoryIndex((i) => Math.min(i + 1, 29));
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const idx = historyIndex - 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDetails(st);
      onChange(st);
    }
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const idx = historyIndex + 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDetails(st);
      onChange(st);
    }
  };

  const jacketNorm = normalizeSuitJacketDesign(localDetails.jacket.design);
  const pantsNorm = normalizePantsDesign(localDetails.pants.design);
  const vestNorm = normalizeSuitVestDesign(localDetails.vest?.design);

  const handleToggleVest = () => {
    const nextHasVest = !localDetails.hasVest;
    const baseVest =
      localDetails.vest || createDefaultSuitOrderDetails({ hasVest: true }).vest!;
    commit({
      ...localDetails,
      hasVest: nextHasVest,
      vest: nextHasVest
        ? {
            ...baseVest,
            design: normalizeSuitVestDesign({
              ...baseVest.design,
              fabricType: baseVest.design.fabricType || jacketNorm.fabricType,
              fabricTypeName: baseVest.design.fabricTypeName || jacketNorm.fabricTypeName,
              fabricColor: baseVest.design.fabricColor || jacketNorm.fabricColor,
              fabricColorName: baseVest.design.fabricColorName || jacketNorm.fabricColorName,
            }),
          }
        : localDetails.vest,
    });
    if (nextHasVest) {
      setActivePiece('vest');
    } else if (activePiece === 'vest') {
      setActivePiece('jacket');
    }
  };

  const handleSyncPantsToJacketCloth = () => {
    const matchingFabricType =
      jacketNorm.fabricType === 'wool_suiting'
        ? 'wool_suiting'
        : jacketNorm.fabricType === 'linen_blend'
        ? 'linen_summer'
        : jacketNorm.fabricType === 'tropical_wool'
        ? 'tropical_light'
        : pantsNorm.fabricType;
    commit({
      ...localDetails,
      pants: {
        ...localDetails.pants,
        design: normalizePantsDesign({
          ...pantsNorm,
          fabricType: matchingFabricType,
          fabricColor: jacketNorm.fabricColor,
          fabricColorName: jacketNorm.fabricColorName,
        }),
      },
    });
  };

  const handleResetAll = () => {
    commit(createDefaultSuitOrderDetails({ hasVest: localDetails.hasVest }));
  };

  const deferredJacketNorm = useDeferredValue(jacketNorm);
  const deferredPantsNorm = useDeferredValue(pantsNorm);
  const deferredVestNorm = useDeferredValue(vestNorm);

  return (
    <div className="w-full select-text">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Live Suit Multi-Piece Preview & Active Piece Summary */}
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3 studio-svg-stage">
          <SectionCard className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CFDCE4]/70 dark:border-[#345E67] pb-2.5">
              <h3 className="text-sm font-black text-stone-950 dark:text-white">
                معاينة البدلة
              </h3>
              <StatusBadge tone="sky" size="xs">
                {localDetails.hasVest ? '3 قطع' : 'قطعتان'}
              </StatusBadge>
            </div>

            <div className="atelier-swatch-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F9F3E6_0%,_#EFE5D1_65%,_#E4D7BF_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#182A35_0%,_#0E1A22_75%,_#091117_100%)] border border-[#D1BC8E] dark:border-[#345E67] p-2.5 sm:p-4 flex items-center justify-center min-h-[220px] sm:min-h-[300px] lg:min-h-[340px]">
              {activePiece === 'jacket' && (
                <SuitJacketPreviewSVG design={deferredJacketNorm} showStudioControls />
              )}
              {activePiece === 'pants' && (
                <PantsPreviewSVG design={deferredPantsNorm} showStudioControls />
              )}
              {activePiece === 'vest' && localDetails.hasVest && (
                <SuitVestPreviewSVG design={deferredVestNorm} showStudioControls />
              )}
            </div>

            {/* 24px Textured Suiting Fabric Strip */}
            <div
              className="relative h-6 w-full rounded-lg overflow-hidden border border-[#D1BC8E] dark:border-[#E08A3C]/45 flex items-center justify-between px-2.5 shadow-inner"
              style={{
                backgroundColor:
                  activePiece === 'pants'
                    ? deferredPantsNorm.fabricColor
                    : activePiece === 'vest' && localDetails.hasVest
                    ? deferredVestNorm.fabricColor
                    : deferredJacketNorm.fabricColor,
              }}
            >
              <FabricWeaveTextureOverlay kind="wool" opacity={0.38} />
              <span className="relative z-10 text-[10px] font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] truncate">
                {activePiece === 'pants'
                  ? deferredPantsNorm.fabricColorName
                  : activePiece === 'vest' && localDetails.hasVest
                  ? deferredVestNorm.fabricColorName
                  : deferredJacketNorm.fabricColorName}
              </span>
              <span className="relative z-10 text-[9.5px] font-bold text-[#F6E2B3] drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] truncate">
                {activePiece === 'pants'
                  ? deferredPantsNorm.fabricTypeName
                  : activePiece === 'vest' && localDetails.hasVest
                  ? deferredVestNorm.fabricTypeName
                  : deferredJacketNorm.fabricTypeName}
              </span>
            </div>

            {/* Quick piece switcher */}
            <div
              className={`grid gap-1.5 sm:gap-2 ${
                localDetails.hasVest ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  triggerStudioChipFx(e, 'threadSnap', 'teal');
                  setActivePiece('jacket');
                }}
                className={`p-1.5 sm:p-2 min-h-[44px] sm:min-h-0 rounded-xl border text-center transition-colors cursor-pointer ${
                  activePiece === 'jacket'
                    ? 'border-[#1E2B33] bg-[#1E2B33]/8 dark:border-[#C4A265] dark:bg-[#E08A3C]/12'
                    : 'border-[#D1BC8E] dark:border-[#345E67] bg-[#F5E9D0]/70 dark:bg-[#141E26]'
                }`}
              >
                <span className="text-[11px] font-black text-stone-900 dark:text-white block">
                  الجاكيت
                </span>
                <span className="text-[10px] text-stone-500 dark:text-[#A9B7C0] truncate block">
                  {jacketNorm.collarName}
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  triggerStudioChipFx(e, 'threadSnap', 'gold');
                  setActivePiece('pants');
                }}
                className={`p-1.5 sm:p-2 min-h-[44px] sm:min-h-0 rounded-xl border text-center transition-colors cursor-pointer ${
                  activePiece === 'pants'
                    ? 'border-[#8A6B3E] bg-[#E08A3C]/8 dark:border-[#C4A265] dark:bg-[#E08A3C]/12'
                    : 'border-[#CFDCE4] dark:border-[#345E67] bg-[#EDF2F6]/70 dark:bg-[#141E26]'
                }`}
              >
                <span className="text-[11px] font-black text-stone-900 dark:text-white block">
                  البنطال
                </span>
                <span className="text-[10px] text-stone-500 dark:text-[#A9B7C0] truncate block">
                  {pantsNorm.cutName}
                </span>
              </button>

              {localDetails.hasVest && (
                <button
                  type="button"
                  onClick={(e) => {
                    triggerStudioChipFx(e, 'threadSnap', 'gold');
                    setActivePiece('vest');
                  }}
                  className={`p-1.5 sm:p-2 min-h-[44px] sm:min-h-0 rounded-xl border text-center transition-colors cursor-pointer ${
                    activePiece === 'vest'
                      ? 'border-amber-600 bg-amber-500/10 dark:border-amber-400 dark:bg-amber-400/15'
                      : 'border-[#CFDCE4] dark:border-[#345E67] bg-[#EDF2F6]/70 dark:bg-[#141E26]'
                  }`}
                >
                  <span className="text-[11px] font-black text-stone-900 dark:text-white block">
                    الصديري
                  </span>
                  <span className="text-[10px] text-stone-500 dark:text-[#A9B7C0] truncate block">
                    {vestNorm.collarName}
                  </span>
                </button>
              )}
            </div>

            {activePiece === 'jacket' && (
              <GarmentDesignSummary
                title="ملخص تصميم الجاكيت"
                garment={{ type: 'suit-jacket', design: jacketNorm }}
                compact
              />
            )}
            {activePiece === 'pants' && (
              <GarmentDesignSummary
                title="ملخص تصميم البنطال"
                garment={{ type: 'pants', design: pantsNorm }}
                compact
              />
            )}
            {activePiece === 'vest' && localDetails.hasVest && (
              <GarmentDesignSummary
                title="ملخص تصميم الصديري"
                garment={{ type: 'suit-vest', design: vestNorm }}
                compact
              />
            )}
          </SectionCard>
        </div>

        {/* Right Column: History + Piece Selector Toolbar + Independent Controls */}
        <div className="lg:col-span-7 space-y-4">
          <StudioHistoryToolbar
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleResetAll}
            endSlot={
              <div className="flex flex-wrap items-center gap-1.5">
                {activePiece === 'pants' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSyncPantsToJacketCloth}
                    leftIcon={
                      <CopyCheck className="w-3.5 h-3.5 text-[#1E2B33] dark:text-[#A9B7C0]" />
                    }
                  >
                    مطابقة قماش الجاكيت
                  </Button>
                )}
                <Button
                  type="button"
                  variant={localDetails.hasVest ? 'secondary' : 'outline'}
                  size="sm"
                  onClick={handleToggleVest}
                  leftIcon={<Plus className="w-3.5 h-3.5" />}
                >
                  {localDetails.hasVest ? 'إزالة الصديري' : 'إضافة صديري'}
                </Button>
              </div>
            }
          />

          <SectionCard className="space-y-4">
            <div className="flex items-center justify-between gap-2 pb-1">
              <SegmentedTabs
                size="sm"
                value={activePiece}
                onChange={(val) => setActivePiece(val as 'jacket' | 'pants' | 'vest')}
                items={[
                  { id: 'jacket', label: '1. الجاكيت' },
                  { id: 'pants', label: '2. البنطال' },
                  ...(localDetails.hasVest ? [{ id: 'vest', label: '3. الصديري' }] : []),
                ]}
              />
            </div>

            {activePiece === 'jacket' && (
              <SuitJacketCustomizationControls
                value={jacketNorm}
                onChange={(nextJacket: SuitJacketDesignDetails) =>
                  commit({
                    ...localDetails,
                    jacket: { ...localDetails.jacket, design: nextJacket },
                  })
                }
              />
            )}
            {activePiece === 'pants' && (
              <PantsCustomizationControls
                value={pantsNorm}
                onChange={(nextPants: PantsDesignDetails) =>
                  commit({
                    ...localDetails,
                    pants: { ...localDetails.pants, design: nextPants },
                  })
                }
              />
            )}
            {activePiece === 'vest' && localDetails.hasVest && localDetails.vest && (
              <SuitVestCustomizationControls
                value={vestNorm}
                onChange={(nextVest: SuitVestDesignDetails) =>
                  commit({
                    ...localDetails,
                    vest: { ...localDetails.vest!, design: nextVest },
                  })
                }
              />
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
 * 4. Necktie Visual Customizer
 * ------------------------------------------------------------------------ */
export interface NecktieVisualCustomizerProps {
  value: NecktieStudioDesign;
  onChange: (updated: NecktieStudioDesign) => void;
}

export const NecktieVisualCustomizer: React.FC<NecktieVisualCustomizerProps> = ({
  value,
  onChange,
}) => {
  const [localDesign, setLocalDesign] = useState<NecktieStudioDesign>(() =>
    normalizeNecktieStudioDesign(value)
  );
  const [history, setHistory] = useState<NecktieStudioDesign[]>(() => [
    normalizeNecktieStudioDesign(value),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  useEffect(() => {
    setLocalDesign(normalizeNecktieStudioDesign(value));
  }, [value]);

  const handleUpdate = (nextRaw: NecktieStudioDesign) => {
    const next = normalizeNecktieStudioDesign(nextRaw);
    setLocalDesign(next);
    onChange(next);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      sliced.push(next);
      if (sliced.length > 30) sliced.shift();
      return sliced;
    });
    setHistoryIndex((i) => Math.min(i + 1, 29));
  };

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const idx = historyIndex - 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const idx = historyIndex + 1;
    const st = history[idx];
    if (st) {
      setHistoryIndex(idx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleReset = () => {
    handleUpdate(normalizeNecktieStudioDesign(DEFAULT_NECKTIE_STUDIO_DESIGN));
  };

  const deferredDesign = useDeferredValue(localDesign);
  const activeCat = getNecktieCategoryMeta(deferredDesign.tieType);
  const activePatternLabel = getNecktiePatternLabel(deferredDesign.pattern);

  return (
    <div className="w-full select-text">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3 studio-svg-stage">
          <SectionCard className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-[#CFDCE4]/70 dark:border-[#345E67] pb-2.5">
              <h3 className="text-sm font-black text-stone-950 dark:text-white">
                معاينة الكرفتة
              </h3>
              <span
                className="w-6 h-6 rounded-lg border border-black/15 shrink-0"
                style={{ backgroundColor: localDesign.colorHex }}
                title={localDesign.colorName}
              />
            </div>

            <div className="atelier-swatch-stage rounded-2xl bg-[radial-gradient(ellipse_at_top,_#F9F3E6_0%,_#EFE5D1_65%,_#E4D7BF_100%)] dark:bg-[radial-gradient(ellipse_at_top,_#182A35_0%,_#0E1A22_75%,_#091117_100%)] border border-[#D1BC8E] dark:border-[#345E67] p-2.5 sm:p-4 flex items-center justify-center min-h-[220px] sm:min-h-[300px] lg:min-h-[340px]">
              <NecktiePreviewSVG design={deferredDesign} showStudioControls />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="px-3 py-2 rounded-xl bg-[#E6DBC7]/75 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]">
                <span className="text-[10px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] block">
                  النوع والعرض
                </span>
                <strong className="font-black text-[#1E2B33] dark:text-white">
                  {activeCat.shortLabel} · {activeCat.widthNote}
                </strong>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#E6DBC7]/75 dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67]">
                <span className="text-[10px] font-bold text-[#7A6B50] dark:text-[#A6B6C0] block">
                  النقشة والخامة
                </span>
                <strong className="font-black text-[#1E2B33] dark:text-white">
                  {activePatternLabel} · {deferredDesign.material}
                </strong>
              </div>
            </div>
          </SectionCard>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <StudioHistoryToolbar
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleReset}
            endSlot={
              <span className="text-[11px] font-bold text-stone-500 dark:text-[#A9B7C0]">
                {activeCat.shortLabel} · {localDesign.colorName}
              </span>
            }
          />

          <SectionCard className="space-y-5">
            {/* 1. Necktie Cut / Type */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white">
                1. نوع وقَصّة الكرفتة
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {NECKTIE_CATEGORIES.map((cat) => (
                  <OptionTile
                    key={cat.id}
                    selected={localDesign.tieType === cat.id}
                    tone="navy"
                    onClick={() =>
                      handleUpdate({
                        ...localDesign,
                        tieType: cat.id as NecktieType,
                        pattern:
                          cat.id === 'knitted' && localDesign.pattern === 'solid'
                            ? 'knitted_weave'
                            : localDesign.pattern,
                        material:
                          cat.id === 'knitted' && localDesign.material === 'حرير طبيعي'
                            ? 'صوف'
                            : localDesign.material,
                      })
                    }
                    className="p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black">{cat.label}</span>
                      <span className="text-[10px] font-bold opacity-75">{cat.widthNote}</span>
                    </div>
                    <p className="text-[11px] opacity-80 mt-0.5 line-clamp-1">{cat.description}</p>
                  </OptionTile>
                ))}
              </div>
            </div>

            {/* 2. Color */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white">
                2. اللون المختار
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {NECKTIE_COLOR_PRESETS.map((preset) => {
                  const active = localDesign.colorName === preset.name;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={(e) => {
                        triggerStudioChipFx(e, 'fabricSilk', 'gold');
                        handleUpdate({
                          ...localDesign,
                          colorName: preset.name,
                          colorHex: preset.hex,
                        });
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[40px] sm:min-h-0 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1E2B33] text-white border-[#1E2B33]'
                          : 'bg-[#F9F3E6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/20"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-1 xs:grid-cols-[1fr_auto] sm:grid-cols-3 gap-2.5 pt-1 items-center">
                <input
                  type="text"
                  value={localDesign.colorName}
                  onChange={(e) =>
                    handleUpdate({ ...localDesign, colorName: e.target.value })
                  }
                  placeholder="اسم اللون"
                  className="sm:col-span-2 w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F9F3E6] dark:bg-[#141E26] border border-[#D1BC8E] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white focus:outline-none focus:border-[#8A6B3E]"
                />
                <AtelierColorPicker
                  value={localDesign.colorHex}
                  onChange={(hex) =>
                    handleUpdate({ ...localDesign, colorHex: hex })
                  }
                  label="درجة اللون"
                  showHex
                  colorName={localDesign.colorName}
                  onColorNameChange={(name) =>
                    handleUpdate({ ...localDesign, colorName: name })
                  }
                  className="w-full justify-between"
                />
              </div>
            </div>

            {/* 3. Pattern */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white">
                3. النقشة والتصميم
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {NECKTIE_PATTERNS.map((pt) => (
                  <OptionTile
                    key={pt.id}
                    selected={localDesign.pattern === pt.id}
                    tone="amber"
                    onClick={() =>
                      handleUpdate({ ...localDesign, pattern: pt.id as NecktiePattern })
                    }
                    className="px-3 py-2 text-center"
                  >
                    <span className="text-xs font-black">{pt.label}</span>
                  </OptionTile>
                ))}
              </div>
            </div>

            {/* 4. Material */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-[#1E2B33] dark:text-white">
                4. الخامة
              </label>
              <div className="flex flex-wrap gap-1.5">
                {NECKTIE_MATERIALS.map((mat) => (
                  <button
                    key={mat}
                    type="button"
                    onClick={(e) => {
                      triggerStudioChipFx(e, 'fabricSilk', 'teal');
                      handleUpdate({ ...localDesign, material: mat });
                    }}
                    className={`px-3 py-1.5 min-h-[40px] sm:min-h-0 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      localDesign.material === mat
                        ? 'bg-[#806237] text-white border-[#8A6B3E]'
                        : 'bg-[#F9F3E6] dark:bg-[#141E26] text-[#1E2B33] dark:text-[#F2F4F5] border-[#D1BC8E] dark:border-[#345E67]'
                    }`}
                  >
                    {mat}
                  </button>
                ))}
              </div>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
};
