import React, { useEffect } from 'react';
import { User, ArrowLeft, GraduationCap } from 'lucide-react';
import { Client, TailorShop } from '../types';
import { ModalShell } from './ui/DesignSystem';
import { Atelier3DShears, BespokeGarmentSilhouette, type GarmentVectorType } from './ui/AtelierCraftVectors';
import { hasCombinableProductTypes, isProductTypeEnabled } from '../utils/productTypes';
import { preloadModal, type PreloadableModalKey } from '../utils/modalPreloader';
import { playAtelierSound } from '../utils/atelierAudio';
import { dispatchAtelierBurst } from '../utils/transitionLogic';

function triggerGarmentCardFx(e: React.MouseEvent<HTMLElement>) {
  playAtelierSound('fabricSilk');
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
  const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
  dispatchAtelierBurst({ x, y, tone: 'gold', intensity: 'vivid' });
}

interface NewOrderTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop?: TailorShop | null;
  preselectedClient?: Client | null;
  onChooseThobe: (client?: Client) => void;
  onChooseAbaya?: (client?: Client) => void;
  onChooseYalak: (client?: Client) => void;
  onChooseShirt?: (client?: Client) => void;
  onChoosePants?: (client?: Client) => void;
  onChooseSuit?: (client?: Client) => void;
  onChooseGraduation?: (client?: Client) => void;
  onChooseCombined: (client?: Client) => void;
}

const NewOrderTypeModalComponent: React.FC<NewOrderTypeModalProps> = ({
  isOpen,
  onClose,
  shop,
  preselectedClient,
  onChooseThobe,
  onChooseAbaya,
  onChooseYalak,
  onChooseShirt,
  onChoosePants,
  onChooseSuit,
  onChooseGraduation,
  onChooseCombined,
}) => {
  const thobeEnabled = isProductTypeEnabled(shop, 'thobe');
  const yalakEnabled = isProductTypeEnabled(shop, 'yalak');
  const shirtEnabled = isProductTypeEnabled(shop, 'shirt');
  const pantsEnabled = isProductTypeEnabled(shop, 'pants');
  const suitEnabled = isProductTypeEnabled(shop, 'suit');
  const combinedEnabled = hasCombinableProductTypes(shop);

  // Immediately warm up primary enabled order modals once the chooser opens
  useEffect(() => {
    if (!isOpen) return;
    if (thobeEnabled) preloadModal('thobe');
    if (pantsEnabled) preloadModal('pants');
    if (yalakEnabled) preloadModal('yalak');
    if (shirtEnabled) preloadModal('shirt');
    if (suitEnabled) preloadModal('suit');
    if (onChooseGraduation) preloadModal('graduation');
    if (combinedEnabled) preloadModal('combined');
  }, [isOpen, thobeEnabled, pantsEnabled, yalakEnabled, shirtEnabled, suitEnabled, onChooseGraduation, combinedEnabled]);

  const combinableLabels = [
    thobeEnabled ? 'ثوب' : null,
    yalakEnabled ? 'يلق' : null,
    shirtEnabled ? 'قميص' : null,
    pantsEnabled ? 'بنطال' : null,
  ]
    .filter(Boolean)
    .join(' / ');

  const secondaryOptions: Array<{
    id: string;
    preloadKey: PreloadableModalKey;
    title: string;
    meta: string;
    description: string;
    garmentVector?: GarmentVectorType;
    customIcon?: React.ReactNode;
    iconBoxClass: string;
    onClick: () => void;
  }> = [];

  if (yalakEnabled) {
    secondaryOptions.push({
      id: 'btn-choose-order-yalak',
      preloadKey: 'yalak',
      title: 'تفصيل يلق (سديري)',
      meta: 'مقاسات وموديل مستقل',
      description: 'وجه واحد أو ذو وجهين بمقاسات وتسعير مستقل',
      garmentVector: 'yalak',
      iconBoxClass: 'bg-[#154A52]/10 dark:bg-[#154A52]/45 text-[#154A52] dark:text-[#78D3DC] border-[#154A52]/25 dark:border-[#52BFC9]/35',
      onClick: () => {
        onClose();
        onChooseYalak(preselectedClient || undefined);
      },
    });
  }

  if (suitEnabled && onChooseSuit) {
    secondaryOptions.push({
      id: 'btn-choose-order-suit',
      preloadKey: 'suit',
      title: 'تفصيل بدلة رجالية',
      meta: 'جاكيت + بنطال + صديري',
      description: 'تسعير ومراحل مستقلة لكل قطعة أو باقة موحدة',
      garmentVector: 'suit',
      iconBoxClass: 'bg-[#0F1B23] dark:bg-[#0C161D] text-white border-[#E5944D]/45',
      onClick: () => {
        onClose();
        onChooseSuit(preselectedClient || undefined);
      },
    });
  }

  if (shirtEnabled && onChooseShirt) {
    secondaryOptions.push({
      id: 'btn-choose-order-shirt',
      preloadKey: 'shirt',
      title: 'تفصيل قميص رجالي',
      meta: 'تفصيل مخصص',
      description: 'مقاسات القميص وخيارات الياقة والأساور والأزرار',
      garmentVector: 'shirt',
      iconBoxClass: 'bg-[#1F8F5A]/10 dark:bg-[#4CD493]/15 text-[#177247] dark:text-[#4CD493] border-[#1F8F5A]/25 dark:border-[#4CD493]/35',
      onClick: () => {
        onClose();
        onChooseShirt(preselectedClient || undefined);
      },
    });
  }

  if (pantsEnabled && onChoosePants) {
    secondaryOptions.push({
      id: 'btn-choose-order-pants',
      preloadKey: 'pants',
      title: 'تفصيل بنطال رجالي',
      meta: 'تفصيل مخصص',
      description: 'مقاسات الخصر والأرداف والقصّة والجيوب',
      garmentVector: 'pants',
      iconBoxClass: 'bg-[#CC7233]/12 dark:bg-[#E5944D]/18 text-[#9E4F1B] dark:text-[#F0B173] border-[#CC7233]/25 dark:border-[#E5944D]/35',
      onClick: () => {
        onClose();
        onChoosePants(preselectedClient || undefined);
      },
    });
  }

  if (onChooseGraduation) {
    secondaryOptions.push({
      id: 'btn-choose-order-graduation',
      preloadKey: 'graduation',
      title: 'تفصيل لبس تخرج',
      meta: 'روب وقبعة ووشاح مطرز',
      description: 'فردي أو جماعي للحفل',
      customIcon: (
        <GraduationCap className="w-5 h-5 sm:w-6 sm:h-6 text-[#CC7233] dark:text-[#F0B173]" />
      ),
      iconBoxClass:
        'bg-[#CC7233]/12 dark:bg-[#CC7233]/22 text-[#CC7233] dark:text-[#F0B173] border-[#CC7233]/30 dark:border-[#E5944D]/40',
      onClick: () => {
        onClose();
        onChooseGraduation(preselectedClient || undefined);
      },
    });
  }

  if (combinedEnabled) {
    secondaryOptions.push({
      id: 'btn-choose-order-combined',
      preloadKey: 'combined',
      title: 'طلب مشترك (قطعتين معاً)',
      meta: combinableLabels || 'دمج قطعتين',
      description: 'إصدار قطعتين معاً بإجمالي وعربون مشترك وحالة لكل قطعة',
      garmentVector: 'combined',
      iconBoxClass: 'bg-[#154A52] dark:bg-[#1E5660] text-white border-[#E5944D]/50',
      onClick: () => {
        onClose();
        onChooseCombined(preselectedClient || undefined);
      },
    });
  }

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="إنشاء طلب تفصيل جديد"
      subtitle="اختر نوع القطعة المطلوبة للبدء مباشرة"
      icon={<Atelier3DShears className="w-6 h-6" />}
      headerTone="navy"
      size="2xl"
      ariaLabelledBy="new-order-type-title"
      panelClassName="atelier-order-unfold"
      bodyClassName="p-4 sm:p-5 space-y-3.5 bg-[#F4F7F9] dark:bg-[#131F26]"
    >
      {preselectedClient && (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="atelier-medallion w-8 h-8 rounded-lg bg-[#806237] text-white flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#9E4F1B] dark:text-[#F0B173]">العميل:</span>
              <strong className="text-sm font-black text-[#0F171F] dark:text-white truncate">
                {preselectedClient.name}
              </strong>
            </div>
          </div>
          <span
            dir="ltr"
            className="text-xs font-bold text-[#525E68] dark:text-[#C5CDD2] tabular-nums shrink-0"
          >
            {preselectedClient.phone || 'بدون رقم'}
          </span>
        </div>
      )}

      {/* Primary Option: Men's Thobe (Full Width Bespoke Atelier Hero Card) */}
      {thobeEnabled && (
        <button
          type="button"
          id="btn-choose-order-thobe"
          onMouseEnter={() => preloadModal('thobe')}
          onPointerDown={() => preloadModal('thobe')}
          onFocus={() => preloadModal('thobe')}
          onClick={(e) => {
            triggerGarmentCardFx(e);
            onClose();
            onChooseThobe(preselectedClient || undefined);
          }}
          style={{ animationDelay: '15ms' }}
          className="atelier-order-card-fan relative overflow-hidden w-full text-right p-3.5 sm:p-4.5 rounded-2xl border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#1B2B34] hover:border-[#8A6B3E] dark:hover:border-[#E5944D] hover:bg-amber-50/45 dark:hover:bg-[#22353E] atelier-luxe-frame hover:shadow-md hover:-translate-y-0.5 transition-[transform,border-color,background-color,box-shadow] duration-150 cursor-pointer group flex items-center justify-between gap-3 sm:gap-4 min-h-[80px]"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-8 h-[2px] bg-gradient-to-l from-transparent via-[#CC7233]/75 to-transparent opacity-45 group-hover:opacity-100 transition-opacity"
          />
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="atelier-medallion w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-[#0F1B23] to-[#154A52] text-white border border-[#E5944D]/55 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 overflow-hidden">
              <BespokeGarmentSilhouette type="thobe" className="w-10 h-10 sm:w-11 sm:h-11" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                <span className="font-black text-sm sm:text-base text-[#0F171F] dark:text-white group-hover:text-[#9E4F1B] dark:group-hover:text-[#F0B173] transition-colors">
                  تفصيل ثوب رجالي
                </span>
                <span className="text-[11px] sm:text-xs font-semibold text-[#626B73] dark:text-[#A6B6C0]">
                  · شاشة سريعة أو معالج مفصّل
                </span>
              </div>
              <p className="text-xs text-[#525E68] dark:text-[#A6B6C0] mt-1 leading-relaxed">
                تسجيل المقاسات والأقمشة والتفصيل لثوب واحد أو عدة أثواب بنفس الفاتورة
              </p>
            </div>
          </div>
          <ArrowLeft className="w-5 h-5 text-[#7B8B96] group-hover:text-[#CC7233] dark:group-hover:text-[#F0B173] group-hover:-translate-x-1 transition-all shrink-0" />
        </button>
      )}

      {/* Secondary Garment Options (Compact 2-Column Bespoke Grid) */}
      {secondaryOptions.length > 0 && (
        <div id="guide-secondary-garments-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {secondaryOptions.map((opt, idx) => {
            const delayMs = 28 + idx * 20;
            return (
              <button
                key={opt.id}
                type="button"
                id={opt.id}
                onMouseEnter={() => preloadModal(opt.preloadKey)}
                onPointerDown={() => preloadModal(opt.preloadKey)}
                onFocus={() => preloadModal(opt.preloadKey)}
                onClick={(e) => {
                  triggerGarmentCardFx(e);
                  opt.onClick();
                }}
                style={{ animationDelay: `${delayMs}ms` }}
                className="atelier-order-card-fan relative overflow-hidden w-full text-right p-3 sm:p-3.5 rounded-2xl border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#1B2B34] hover:border-[#8A6B3E] dark:hover:border-[#E5944D] hover:bg-[#ECE2CE]/80 dark:hover:bg-[#22353E] atelier-luxe-frame hover:shadow-md hover:-translate-y-0.5 transition-[transform,border-color,background-color,box-shadow] duration-150 cursor-pointer group flex items-center justify-between gap-2.5 sm:gap-3 min-h-[72px]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-4 h-[1.5px] bg-gradient-to-l from-transparent via-[#E5944D]/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
                />
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`atelier-medallion w-11 h-11 sm:w-12 sm:h-12 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${opt.iconBoxClass}`}>
                    {opt.customIcon ? (
                      opt.customIcon
                    ) : opt.garmentVector ? (
                      <BespokeGarmentSilhouette type={opt.garmentVector} className="w-8 h-8 sm:w-9 sm:h-9" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <div className="font-black text-sm text-[#0F171F] dark:text-white group-hover:text-[#9E4F1B] dark:group-hover:text-[#F0B173] transition-colors leading-snug">
                      {opt.title}
                    </div>
                    <div className="text-[11px] font-medium text-[#525E68] dark:text-[#A6B6C0] mt-0.5 leading-relaxed">
                      {opt.meta}
                      <span aria-hidden="true"> · </span>
                      {opt.description}
                    </div>
                  </div>
                </div>
                <ArrowLeft className="w-4 h-4 text-[#8D9EA9] group-hover:text-[#CC7233] dark:group-hover:text-[#F0B173] group-hover:-translate-x-0.5 transition-all shrink-0" />
              </button>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
};

export const NewOrderTypeModal = React.memo(NewOrderTypeModalComponent);

