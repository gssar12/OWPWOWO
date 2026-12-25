import React, { useMemo, useState } from 'react';
import { ShirtDesignDetails } from '../types';
import {
  SHIRT_BUTTON_TYPES,
  SHIRT_COLLAR_STYLES,
  SHIRT_COLOR_PRESETS,
  SHIRT_CUFFLINK_STYLES,
  SHIRT_CUFF_CLOSURES,
  SHIRT_CUFF_STYLES,
  SHIRT_FABRIC_TYPES,
  SHIRT_PLACKET_STYLES,
  SHIRT_POCKET_STYLES,
  normalizeShirtDesign,
} from '../data/shirtOptions';
import { DesignOptionCard } from './design-options/DesignOptionCard';
import {
  ColorSwatchGrid,
  CustomizationSection,
  CustomizerCategoryBar,
  CustomizerTabItem,
} from './design-options/CustomizationStudioShell';

type ShirtControlTab = 'collar_placket' | 'cuffs_details' | 'fabric_color';

const SHIRT_TABS: CustomizerTabItem[] = [
  { id: 'collar_placket', label: 'الياقة والردة' },
  { id: 'cuffs_details', label: 'الأسورة والجيوب' },
  { id: 'fabric_color', label: 'القماش واللون' },
];

interface ShirtCustomizationControlsProps {
  value: ShirtDesignDetails;
  onChange: (next: ShirtDesignDetails) => void;
  compactMode?: boolean;
  showNotes?: boolean;
  inventoryColorControl?: React.ReactNode;
}

export const ShirtCustomizationControls: React.FC<ShirtCustomizationControlsProps> = ({
  value,
  onChange,
  compactMode = false,
  showNotes = true,
  inventoryColorControl,
}) => {
  const [activeTab, setActiveTab] = useState<ShirtControlTab>('collar_placket');
  const [showAllSections, setShowAllSections] = useState<boolean>(false);

  const normalized = normalizeShirtDesign(value);
  const isCufflink = normalized.cuffClosure === 'cufflink';

  const update = (patch: Partial<ShirtDesignDetails>) => {
    onChange(normalizeShirtDesign({ ...normalized, ...patch }));
  };

  const showCollarPlacket = showAllSections || activeTab === 'collar_placket';
  const showCuffsDetails = showAllSections || activeTab === 'cuffs_details';
  const showFabricColor = showAllSections || activeTab === 'fabric_color';

  const gridCols = compactMode ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-4';
  const colorPresets = useMemo(
    () =>
      SHIRT_COLOR_PRESETS.map((c) => ({
        hex: c.hex,
        name: c.name,
        shortName: c.name,
      })),
    []
  );

  return (
    <div className="space-y-4">
      <CustomizerCategoryBar
        tabs={SHIRT_TABS}
        activeTab={activeTab}
        onTabChange={(id) => setActiveTab(id as ShirtControlTab)}
        showAllSections={showAllSections}
        onToggleShowAll={() => setShowAllSections((v) => !v)}
        compactMode={compactMode}
      />

      <div className="space-y-4">
        {/* TAB 1: Collar & Front Placket */}
        {showCollarPlacket && (
          <>
            <CustomizationSection
              index={1}
              title="الياقة"
              activeValue={normalized.collarName}
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SHIRT_COLLAR_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="shirt_collar"
                    selected={normalized.collarStyle === item.id}
                    onClick={() => update({ collarStyle: item.id, collarName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={2}
              title="الردة الأمامية"
              activeValue={normalized.placketName || SHIRT_PLACKET_STYLES[0].label}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SHIRT_PLACKET_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="shirt_placket"
                    selected={normalized.placketStyle === item.id}
                    onClick={() => update({ placketStyle: item.id, placketName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>
          </>
        )}

        {/* TAB 2: Cuffs, Pockets & Buttons */}
        {showCuffsDetails && (
          <>
            <CustomizationSection
              index={3}
              title="الأسورة والإغلاق"
              activeValue={
                isCufflink
                  ? `${normalized.cuffName} · ${normalized.cufflinkName}`
                  : `${normalized.cuffName} · ${normalized.cuffClosureName}`
              }
              divided={showAllSections}
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SHIRT_CUFF_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="shirt_cuff"
                    selected={normalized.cuffStyle === item.id}
                    onClick={() =>
                      update({
                        cuffStyle: item.id,
                        cuffName: item.label,
                        ...(item.id === 'french_double'
                          ? {
                              cuffClosure: 'cufflink',
                              cuffClosureName: SHIRT_CUFF_CLOSURES[1].label,
                            }
                          : {}),
                      })
                    }
                  />
                ))}
              </div>

              <div className="space-y-2 pt-2.5">
                <span className="block text-[11px] font-black text-stone-700 dark:text-[#C5CDD2]">
                  إغلاق الأسورة
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2">
                  {SHIRT_CUFF_CLOSURES.map((cls) => (
                    <DesignOptionCard
                      key={cls.id}
                      id={cls.id}
                      name={cls.label}
                      shortName={cls.shortName}
                      category="shirt_cuff_closure"
                      selected={normalized.cuffClosure === cls.id}
                      onClick={() =>
                        update({
                          cuffClosure: cls.id,
                          cuffClosureName: cls.label,
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            </CustomizationSection>

            {isCufflink && (
              <CustomizationSection
                title="شكل الكبك"
                activeValue={normalized.cufflinkName}
                divided
              >
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {SHIRT_CUFFLINK_STYLES.map((link) => (
                    <DesignOptionCard
                      key={link.id}
                      id={link.id}
                      name={link.label}
                      shortName={link.shortName}
                      category="shirt_cufflink"
                      selected={normalized.cufflinkStyle === link.id}
                      onClick={() =>
                        update({
                          cufflinkStyle: link.id,
                          cufflinkName: link.label,
                        })
                      }
                    />
                  ))}
                </div>
                <input
                  type="text"
                  value={normalized.cufflinkNote || ''}
                  onChange={(e) => update({ cufflinkNote: e.target.value })}
                  placeholder="ملاحظة الكبك (اختياري)"
                  className="kh-input text-xs"
                />
              </CustomizationSection>
            )}

            <CustomizationSection
              index={4}
              title="الجيوب"
              activeValue={normalized.pocketName}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SHIRT_POCKET_STYLES.map((item) => (
                  <DesignOptionCard
                    key={item.id}
                    id={item.id}
                    name={item.label}
                    shortName={item.shortName}
                    category="shirt_pocket"
                    selected={normalized.pocketStyle === item.id}
                    onClick={() => update({ pocketStyle: item.id, pocketName: item.label })}
                  />
                ))}
              </div>
            </CustomizationSection>

            <CustomizationSection
              index={5}
              title="الأزرار"
              activeValue={normalized.buttonTypeName}
              divided
            >
              <div className={`grid ${gridCols} gap-1.5 sm:gap-2`}>
                {SHIRT_BUTTON_TYPES.map((btn) => (
                  <DesignOptionCard
                    key={btn.id}
                    id={btn.id}
                    name={btn.label}
                    shortName={btn.shortName}
                    category="shirt_button"
                    colorHex={btn.hex}
                    selected={normalized.buttonType === btn.id}
                    onClick={() => update({ buttonType: btn.id, buttonTypeName: btn.label })}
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
                {SHIRT_FABRIC_TYPES.map((fab) => (
                  <DesignOptionCard
                    key={fab.id}
                    id={fab.id}
                    name={fab.label}
                    shortName={fab.shortName}
                    category="shirt_fabric"
                    selected={normalized.fabricType === fab.id}
                    onClick={() => update({ fabricType: fab.id, fabricTypeName: fab.label })}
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
