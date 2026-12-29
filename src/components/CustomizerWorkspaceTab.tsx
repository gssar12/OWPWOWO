import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Monitor, Scissors, Shirt } from 'lucide-react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { Button, PageHeader, SegmentedTabs, StatusBadge } from './ui/DesignSystem';
import { AtelierBrandLoaderSVG } from './ui/GhurzahAestheticArt';
import { DEFAULT_THOBE_DESIGN } from '../utils/thobeGeometry';
import { DEFAULT_YALAK_DESIGN } from '../utils/yalakGeometry';
import { DEFAULT_SHIRT_DESIGN } from '../data/shirtOptions';
import { DEFAULT_PANTS_DESIGN } from '../data/pantsOptions';
import { createDefaultSuitOrderDetails } from '../data/suitOptions';
import { getEnabledProductTypes, isProductTypeEnabled } from '../utils/productTypes';
import {
  extractShopSummary,
  publishCustomerDisplayState,
  readCustomerDisplayState,
} from '../utils/customerDisplaySync';
import type {
  InventoryFabric,
  OrderProductType,
  PantsDesignDetails,
  ShirtDesignDetails,
  SuitOrderDetails,
  TailorShop,
  ThobeDesignOptions,
  WorkshopType,
  YalakDesignDetails,
} from '../types';
import coutureThobeImg from '../assets/images/ghurza_couture_thobe_4k_1798300837344.jpg';
import coutureYalakImg from '../assets/images/ghurza_couture_yalak_4k_1798300835426.jpg';
import coutureSuitImg from '../assets/images/ghurza_couture_suit_4k_1798300838006.jpg';
import coutureShirtImg from '../assets/images/ghurza_couture_shirt_4k_1798300841273.jpg';
import couturePantsImg from '../assets/images/ghurza_couture_pants_4k_1798300839868.jpg';

const LazyThobeVisualCustomizer = lazyWithRetry(() =>
  import('./ThobeVisualCustomizer').then((m) => ({ default: m.ThobeVisualCustomizer }))
);
const LazyYalakVisualCustomizer = lazyWithRetry(() =>
  import('./YalakVisualCustomizer').then((m) => ({ default: m.YalakVisualCustomizer }))
);
const LazyShirtVisualCustomizer = lazyWithRetry(() =>
  import('./StudioGarmentCustomizers').then((m) => ({ default: m.ShirtVisualCustomizer }))
);
const LazyPantsVisualCustomizer = lazyWithRetry(() =>
  import('./StudioGarmentCustomizers').then((m) => ({ default: m.PantsVisualCustomizer }))
);
const LazySuitVisualCustomizer = lazyWithRetry(() =>
  import('./StudioGarmentCustomizers').then((m) => ({ default: m.SuitVisualCustomizer }))
);

interface CustomizerWorkspaceTabProps {
  shop: TailorShop;
  workshopType: WorkshopType;
  onCreateThobeOrder: (design: ThobeDesignOptions) => void;
  onCreateYalakOrder: (design: YalakDesignDetails) => void;
  onCreateShirtOrder: (design: ShirtDesignDetails) => void;
  onCreatePantsOrder: (design: PantsDesignDetails) => void;
  onCreateSuitOrder: (design: SuitOrderDetails) => void;
  onOpenCustomerDisplay?: () => void;
  inventoryFabrics?: InventoryFabric[];
}

const CustomizerWorkspaceTabComponent: React.FC<CustomizerWorkspaceTabProps> = ({
  shop,
  workshopType,
  onCreateThobeOrder,
  onCreateYalakOrder,
  onCreateShirtOrder,
  onCreatePantsOrder,
  onCreateSuitOrder,
  onOpenCustomerDisplay,
  inventoryFabrics = [],
}) => {
  const enabledProductTypes = useMemo(() => getEnabledProductTypes(shop), [shop]);

  const [customizerGarment, setCustomizerGarment] = useState<OrderProductType>(() => {
    if (enabledProductTypes.length > 0 && !isProductTypeEnabled(shop, 'thobe')) {
      return enabledProductTypes[0];
    }
    return 'thobe';
  });

  const [thobeDesign, setThobeDesign] = useState<ThobeDesignOptions>(DEFAULT_THOBE_DESIGN);
  const [studioYalakDesign, setStudioYalakDesign] = useState<YalakDesignDetails>(DEFAULT_YALAK_DESIGN);
  const [studioShirtDesign, setStudioShirtDesign] = useState<ShirtDesignDetails>(() => ({ ...DEFAULT_SHIRT_DESIGN }));
  const [studioPantsDesign, setStudioPantsDesign] = useState<PantsDesignDetails>(() => ({ ...DEFAULT_PANTS_DESIGN }));
  const [studioSuitDetails, setStudioSuitDetails] = useState<SuitOrderDetails>(() =>
    createDefaultSuitOrderDetails({ hasVest: false })
  );

  useEffect(() => {
    if (
      enabledProductTypes.length > 0 &&
      !isProductTypeEnabled(shop, customizerGarment)
    ) {
      setCustomizerGarment(enabledProductTypes[0]);
    }
  }, [shop, customizerGarment, enabledProductTypes]);

  // Live broadcast of active studio customization to Customer Facing Display (#17)
  useEffect(() => {
    const prev = readCustomerDisplayState(shop.id);
    const preservedEstimate =
      prev?.mode === 'studio' ? prev.studio?.estimatedPrice : undefined;

    const studioTitle =
      customizerGarment === 'yalak'
        ? 'تصميم يلق رجالي (سديري)'
        : customizerGarment === 'shirt'
        ? 'تصميم قميص رجالي مخصص'
        : customizerGarment === 'pants'
        ? 'تصميم بنطال رجالي مخصص'
        : customizerGarment === 'suit'
        ? 'تصميم بدلة رجالية متكاملة'
        : 'تصميم ثوب رجالي فاخر';

    publishCustomerDisplayState({
      mode: 'studio',
      updatedAt: new Date().toISOString(),
      shop: extractShopSummary(shop),
      studio: {
        garmentType: customizerGarment,
        title: studioTitle,
        estimatedPrice: preservedEstimate,
        thobeDesign: customizerGarment === 'thobe' ? thobeDesign : undefined,
        yalakDesign: customizerGarment === 'yalak' ? studioYalakDesign : undefined,
        shirtDesign: customizerGarment === 'shirt' ? studioShirtDesign : undefined,
        pantsDesign: customizerGarment === 'pants' ? studioPantsDesign : undefined,
        suitDetails: customizerGarment === 'suit' ? studioSuitDetails : undefined,
      },
    });
  }, [
    shop,
    customizerGarment,
    thobeDesign,
    studioYalakDesign,
    studioShirtDesign,
    studioPantsDesign,
    studioSuitDetails,
  ]);

  const segmentedItems = useMemo(
    () =>
      [
        { id: 'thobe', label: 'ثوب', icon: <Scissors className="w-3.5 h-3.5" /> },
        { id: 'yalak', label: 'يلق', icon: <Shirt className="w-3.5 h-3.5" /> },
        { id: 'shirt', label: 'قميص', icon: <Shirt className="w-3.5 h-3.5" /> },
        { id: 'pants', label: 'بنطال', icon: <Scissors className="w-3.5 h-3.5" /> },
        { id: 'suit', label: 'بدلة', icon: <Shirt className="w-3.5 h-3.5" /> },
      ].filter((item) => isProductTypeEnabled(shop, item.id as OrderProductType)),
    [shop]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        backdropImage={
          customizerGarment === 'yalak'
            ? coutureYalakImg
            : customizerGarment === 'suit'
            ? coutureSuitImg
            : customizerGarment === 'shirt'
            ? coutureShirtImg
            : customizerGarment === 'pants'
            ? couturePantsImg
            : coutureThobeImg
        }
        backdropPositionClass={
          customizerGarment === 'yalak' || customizerGarment === 'suit'
            ? 'object-[50%_20%]'
            : 'object-center'
        }
        backdropAlt="المخصص البصري لتصميم الأزياء في غرزة"
        icon={
          customizerGarment === 'yalak' || customizerGarment === 'shirt' || customizerGarment === 'suit' ? (
            <Shirt className="w-5 h-5" />
          ) : (
            <Scissors className="w-5 h-5" />
          )
        }
        tone={
          customizerGarment === 'yalak'
            ? 'sky'
            : customizerGarment === 'shirt'
            ? 'emerald'
            : customizerGarment === 'suit'
            ? 'navy'
            : 'amber'
        }
        title={
          customizerGarment === 'yalak'
            ? 'المخصص البصري لليلق الرجالي (السديري)'
            : customizerGarment === 'shirt'
            ? 'المخصص البصري للقميص الرجالي'
            : customizerGarment === 'pants'
            ? 'المخصص البصري للبنطال الرجالي'
            : customizerGarment === 'suit'
            ? 'المخصص البصري للبدلة الرجالية المتكاملة'
            : 'المخصص البصري للثوب الرجالي'
        }
        badge={
          <StatusBadge
            tone={
              customizerGarment === 'yalak'
                ? 'sky'
                : customizerGarment === 'shirt'
                ? 'emerald'
                : customizerGarment === 'suit'
                ? 'indigo'
                : 'amber'
            }
            size="xs"
          >
            معتمد ومباشر
          </StatusBadge>
        }
        subtitle={
          customizerGarment === 'yalak'
            ? 'تخصيص الياقة، فتحة الأمام، الأزرار، الوجهين، الحواف والجيوب مع المعاينة الفورية'
            : customizerGarment === 'shirt'
            ? 'تخصيص الياقة، الأساور وإغلاقها بزر أو كبك (دائري، مربع، مستطيل)، الجيوب والأزرار'
            : customizerGarment === 'pants'
            ? 'تخصيص القَصّة، الخصر، الإغلاق، فتحة الرجل، الجيوب والقماش واللون بدقة'
            : customizerGarment === 'suit'
            ? 'تصميم مستقل للجاكيت (مع الأكمام وفتحة الأمام) والبنطال مع إمكانية إضافة الصديري'
            : 'تخصيص الياقة، الكبك، الجيوب، القماش وتفاصيل خياطة الثوب السعودي والخليجي'
        }
        actions={
          <>
            <SegmentedTabs
              size="sm"
              value={customizerGarment}
              onChange={(val) => setCustomizerGarment(val as OrderProductType)}
              items={segmentedItems}
            />
            {onOpenCustomerDisplay && (
              <Button
                variant="outline"
                size="md"
                onClick={onOpenCustomerDisplay}
                leftIcon={<Monitor className="w-4 h-4 text-[#E08A3C]" />}
                title="فتح أو مزامنة شاشة العميل الثانية"
              >
                شاشة العميل
              </Button>
            )}
            {customizerGarment === 'yalak' ? (
              <Button
                variant="sky"
                size="md"
                onClick={() => onCreateYalakOrder(studioYalakDesign)}
                rightIcon={<ChevronLeft className="w-4 h-4" />}
              >
                إنشاء طلب يلق بهذا التصميم
              </Button>
            ) : customizerGarment === 'shirt' ? (
              <Button
                variant="success"
                size="md"
                onClick={() => onCreateShirtOrder(studioShirtDesign)}
                rightIcon={<ChevronLeft className="w-4 h-4" />}
              >
                إنشاء طلب قميص بهذا التصميم
              </Button>
            ) : customizerGarment === 'pants' ? (
              <Button
                variant="luxury"
                size="md"
                onClick={() => onCreatePantsOrder(studioPantsDesign)}
                rightIcon={<ChevronLeft className="w-4 h-4" />}
              >
                إنشاء طلب بنطال بهذا التصميم
              </Button>
            ) : customizerGarment === 'suit' ? (
              <Button
                variant="primary"
                size="md"
                onClick={() => onCreateSuitOrder(studioSuitDetails)}
                rightIcon={<ChevronLeft className="w-4 h-4" />}
              >
                إنشاء طلب بدلة بهذا التصميم
              </Button>
            ) : (
              <Button
                id="guide-customizer-save-order"
                variant="luxury"
                size="md"
                onClick={() => onCreateThobeOrder(thobeDesign)}
                rightIcon={<ChevronLeft className="w-4 h-4" />}
              >
                إنشاء طلب بهذا التصميم
              </Button>
            )}
          </>
        }
      />

      <React.Suspense
        fallback={
          <div className="w-full min-h-[280px] bg-[#F0E2C6] dark:bg-[#1B2B34] rounded-2xl border border-[#D1BC8E] dark:border-[#345E67] p-8 flex items-center justify-center text-center">
            <div className="space-y-2.5">
              <AtelierBrandLoaderSVG variant="shears" className="w-16 h-16 mx-auto" />
              <span className="text-xs font-bold text-[#7A6B50] dark:text-[#F2F4F5] block">
                جاري تحميل المخصص البصري...
              </span>
            </div>
          </div>
        }
      >
        {customizerGarment === 'yalak' ? (
          <LazyYalakVisualCustomizer
            value={studioYalakDesign}
            onChange={setStudioYalakDesign}
            workshopId={shop.id}
          />
        ) : customizerGarment === 'shirt' ? (
          <LazyShirtVisualCustomizer
            value={studioShirtDesign}
            onChange={setStudioShirtDesign}
          />
        ) : customizerGarment === 'pants' ? (
          <LazyPantsVisualCustomizer
            value={studioPantsDesign}
            onChange={setStudioPantsDesign}
          />
        ) : customizerGarment === 'suit' ? (
          <LazySuitVisualCustomizer
            value={studioSuitDetails}
            onChange={setStudioSuitDetails}
          />
        ) : (
          <LazyThobeVisualCustomizer
            workshopType={workshopType}
            value={thobeDesign}
            onChange={setThobeDesign}
            onSaveOrder={() => onCreateThobeOrder(thobeDesign)}
            shopId={shop.id}
            inventoryFabrics={inventoryFabrics}
          />
        )}
      </React.Suspense>
    </div>
  );
};

export const CustomizerWorkspaceTab = React.memo(CustomizerWorkspaceTabComponent);
