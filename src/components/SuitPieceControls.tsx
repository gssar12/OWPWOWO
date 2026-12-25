import React, { useMemo, useState } from 'react';
import { SuitJacketDesignDetails, SuitVestDesignDetails } from '../types';
import {
  SUIT_COLOR_PRESETS,
  SUIT_FABRIC_TYPES,
  SUIT_JACKET_BUTTON_STYLES,
  SUIT_JACKET_COLLAR_STYLES,
  SUIT_JACKET_FRONT_OPENING_STYLES,
  SUIT_JACKET_POCKET_STYLES,
  SUIT_JACKET_SLEEVE_STYLES,
  SUIT_VEST_BUTTON_STYLES,
  SUIT_VEST_COLLAR_STYLES,
  SUIT_VEST_POCKET_STYLES,
  normalizeSuitJacketDesign,
  normalizeSuitVestDesign,
} from '../data/suitOptions';
import { DesignOptionCard } from './design-options/DesignOptionCard';
import {
  ColorSwatchGrid,
  CustomizationSection,
  CustomizerCategoryBar,
  CustomizerTabItem,
} from './design-options/CustomizationStudioShell';

type SuitJacketTab = 'collar_opening' | 'sleeves_pockets' | 'fabric_color';
type SuitVestTab = 'design' | 'fabric_color';

const JACKET_TABS: CustomizerTabItem[] = [
  { id: 'collar_opening', label: 'الياقة والأمام' },
  { id: 'sleeves_pockets', label: 'الأكمام والجيوب' },
  { id: 'fabric_color', label: 'القماش واللون' },
];

const VEST_TABS: CustomizerTabItem[] = [
  { id: 'design', label: 'التصميم والتفاصيل' },
  { id: 'fabric_color', label: 'القماش واللون' },
];

interface SuitJacketControlsProps {
  value: SuitJacketDesignDetails;
  onChange: (next: SuitJacketDesignDetails) => void;
  compactMode?: boolean;
  showNotes?: boolean;
  inventoryColorControl?: React.ReactNode;
}

export const SuitJacketCustomizationControls: React.FC<SuitJacketControlsProps> = ({
  value,
  onChange,
  compactMode = false,
  showNotes = true,
  inventoryColorControl,
}) => {
  const [activeTab, setActiveTab] = useState<SuitJacketTab>('collar_opening');
  const [showAllSections, setShowAllSections] = useState<boolean>(false);

  const normalized = normalizeSuitJacketDesign(value);

  const update = (patch: Partial<SuitJacketDesignDetails>) => {
    onChange(normalizeSuitJacketDesign({ ...normalized, ...patch }));
  };

  const showCollarOpening = showAllSections || activeTab === 'collar_opening';
  const showSleevesPockets = showAllSections || activeTab === 'sleeves_pockets';
  const showFabricColor = showAllSections || activeTab === 'fabric_color';

  const gridCols = compactMode ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-4';
  const colorPresets = useMemo(
    () =>
      SUIT_COLOR_PRESETS.map((p) => ({
        hex: p.hex,
        name: p.name,
        shortName: p.name,
      })),
    []
  );

  return (
    <div className="space-y-4">
      <CustomizerCategoryBar
        tabs={JACKET_TABS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as SuitJacketTab)}
        showAllSections={showAllSections}
        onToggleShowAll={() => setShowAllSections((v) => !v)}
        compactMode={compactMode}
      />

      <div className="space-y-4">
        {/* TAB 1: Lapel/Collar & Front Opening */}
        {showCollarOpening && (
          <>
            <CustomizationSection
              index={1}
              title="الياقة واللابيل"
              activeValue={normalized.collarName}
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_JACKET_COLLAR_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_collar"
                    selected={normalized.collarStyle === item.id}
                    onClick={() => update({ collarStyle: item.id, collarName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={2}
              title="فتحة الأمام"
              activeValue={normalized.frontOpeningName}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_JACKET_FRONT_OPENING_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_opening"
                    selected={normalized.frontOpeningStyle === item.id}
                    onClick={() =>
                      update({ frontOpeningStyle: item.id, frontOpeningName: item.label })
                    }
                  />
                ))}
              </div>
            </CustomizationSection>
          </>
        )}

        {/* TAB 2: Sleeves, Buttons & Pockets */}
        {showSleevesPockets && (
          <>
            <CustomizationSection
              index={3}
              title="الأكمام وأزرار الكم"
              activeValue={normalized.sleeveName}
              divided={showAllSections}
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_JACKET_SLEEVE_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_sleeve"
                    selected={normalized.sleeveStyle === item.id}
                    onClick={() => update({ sleeveStyle: item.id, sleeveName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={4}
              title="الأزرار والإغلاق"
              activeValue={normalized.buttonName}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_JACKET_BUTTON_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_button"
                    selected={normalized.buttonStyle === item.id}
                    onClick={() => update({ buttonStyle: item.id, buttonName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={5}
              title="الجيوب"
              activeValue={normalized.pocketName}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_JACKET_POCKET_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_pocket"
                    selected={normalized.pocketStyle === item.id}
                    onClick={() => update({ pocketStyle: item.id, pocketName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>
          </>
        )}

        {/* TAB 3: Fabric, Color & Notes */}
        {showFabricColor && (
          <>
            <CustomizationSection
              index={6}
              title="نوع القماش"
              activeValue={normalized.fabricTypeName}
              divided={showAllSections}
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_FABRIC_TYPES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_fabric"
                    selected={normalized.fabricType === item.id}
                    onClick={() => update({ fabricType: item.id, fabricTypeName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={7}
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
              <CustomizationSection index={8} title="ملاحظات إضافية" divided>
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
};

interface SuitVestControlsProps {
  value: SuitVestDesignDetails;
  onChange: (next: SuitVestDesignDetails) => void;
  compactMode?: boolean;
  showNotes?: boolean;
  inventoryColorControl?: React.ReactNode;
}

export const SuitVestCustomizationControls: React.FC<SuitVestControlsProps> = ({
  value,
  onChange,
  compactMode = false,
  showNotes = true,
  inventoryColorControl,
}) => {
  const [activeTab, setActiveTab] = useState<SuitVestTab>('design');
  const [showAllSections, setShowAllSections] = useState<boolean>(false);

  const normalized = normalizeSuitVestDesign(value);

  const update = (patch: Partial<SuitVestDesignDetails>) => {
    onChange(normalizeSuitVestDesign({ ...normalized, ...patch }));
  };

  const showDesign = showAllSections || activeTab === 'design';
  const showFabricColor = showAllSections || activeTab === 'fabric_color';

  const gridCols = compactMode ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-4';
  const colorPresets = useMemo(
    () =>
      SUIT_COLOR_PRESETS.map((p) => ({
        hex: p.hex,
        name: p.name,
        shortName: p.name,
      })),
    []
  );

  return (
    <div className="space-y-4">
      <CustomizerCategoryBar
        tabs={VEST_TABS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as SuitVestTab)}
        showAllSections={showAllSections}
        onToggleShowAll={() => setShowAllSections((v) => !v)}
        compactMode={compactMode}
      />

      <div className="space-y-4">
        {/* TAB 1: Vest Collar, Buttons & Pockets */}
        {showDesign && (
          <>
            <CustomizationSection
              index={1}
              title="ياقة الصديري"
              activeValue={normalized.collarName}
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_VEST_COLLAR_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_vest_collar"
                    selected={normalized.collarStyle === item.id}
                    onClick={() => update({ collarStyle: item.id, collarName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={2}
              title="أزرار الصديري"
              activeValue={normalized.buttonName}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_VEST_BUTTON_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_vest_button"
                    selected={normalized.buttonStyle === item.id}
                    onClick={() => update({ buttonStyle: item.id, buttonName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={3}
              title="جيوب الصديري"
              activeValue={normalized.pocketName}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_VEST_POCKET_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_vest_pocket"
                    selected={normalized.pocketStyle === item.id}
                    onClick={() => update({ pocketStyle: item.id, pocketName: item.label })}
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
              index={4}
              title="نوع القماش"
              activeValue={normalized.fabricTypeName}
              divided={showAllSections}
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SUIT_FABRIC_TYPES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="suit_fabric"
                    selected={normalized.fabricType === item.id}
                    onClick={() => update({ fabricType: item.id, fabricTypeName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={5}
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
              <CustomizationSection index={6} title="ملاحظات إضافية" divided>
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
};
