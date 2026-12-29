import React, { useEffect } from 'react';
import { User, ArrowLeft, Scissors, Layers } from 'lucide-react';
import { Client, TailorShop } from '../types';
import { ModalShell } from './ui/DesignSystem';
import { AtelierCornerCrests } from './ui/AtelierCraftVectors';
import { hasCombinableProductTypes, isProductTypeEnabled } from '../utils/productTypes';
import { preloadModal, type PreloadableModalKey } from '../utils/modalPreloader';
import { playAtelierSound } from '../utils/atelierAudio';
import { dispatchAtelierBurst } from '../utils/transitionLogic';
import coutureThobeImg from '../assets/images/ghurza_couture_thobe_4k_1798300837344.jpg';
import coutureYalakImg from '../assets/images/ghurza_couture_yalak_4k_1798300835426.jpg';
import coutureSuitImg from '../assets/images/ghurza_couture_suit_4k_1798300838006.jpg';
import coutureShirtImg from '../assets/images/ghurza_couture_shirt_4k_1798300841273.jpg';
import couturePantsImg from '../assets/images/ghurza_couture_pants_4k_1798300839868.jpg';
import coutureGraduationImg from '../assets/images/ghurza_couture_graduation_4k_1798300840640.jpg';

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
  onChooseAbaya: _onChooseAbaya,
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
    .join(' · ');

  const secondaryOptions: Array<{
    id: string;
    preloadKey: PreloadableModalKey;
    title: string;
    meta: string;
    description: string;
    imageSrc?: string;
    imageAlt: string;
    imageObjectClass?: string;
    isCombined?: boolean;
    onClick: () => void;
  }> = [];

  if (yalakEnabled) {
    secondaryOptions.push({
      id: 'btn-choose-order-yalak',
      preloadKey: 'yalak',
      title: 'تفصيل يلق (سديري)',
      meta: 'مقاسات وموديل مستقل',
      description: 'وجه واحد أو ذو وجهين بمقاسات وتسعير مستقل',
      imageSrc: coutureYalakImg,
      imageAlt: 'يلق رجالي فاخر مفصل من الصوف البترولي والكشمير',
      imageObjectClass: 'object-[50%_22%]',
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
      imageSrc: coutureSuitImg,
      imageAlt: 'بدلة رجالية مفصلة من الصوف الإيطالي البترولي الداكن',
      imageObjectClass: 'object-[50%_24%]',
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
      imageSrc: coutureShirtImg,
      imageAlt: 'قميص قطني مصري فاخر بياقة منحوتة وأزرار كبك ذهبية',
      imageObjectClass: 'object-center',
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
      imageSrc: couturePantsImg,
      imageAlt: 'بنطال صوف رجالي فاخر بكسرات دقيقة وإكسسوارات خياطة',
      imageObjectClass: 'object-center',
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
      description: 'فردي أو جماعي للحفل بتطريز ذهبي متقن',
      imageSrc: coutureGraduationImg,
      imageAlt: 'روب تخرج بترولي فاخر مع وشاح مطرز بالذهبي وقبعة تخرج',
      imageObjectClass: 'object-[50%_30%]',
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
      imageAlt: 'دمج قطعتين فاخرتين في طلب تفصيل واحد',
      isCombined: true,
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
      subtitle="اختر نوع القطعة من معرض الدار للبدء مباشرة"
      icon={<Scissors className="w-5 h-5" />}
      headerTone="navy"
      size="3xl"
      ariaLabelledBy="new-order-type-title"
      panelClassName="atelier-order-unfold"
      bodyClassName="p-4 sm:p-6 space-y-4 bg-[#FBF3E2] dark:bg-[#141E26]"
    >
      {preselectedClient && (
        <div className="px-4 py-3 rounded-2xl bg-gradient-to-l from-[#FFFCF5] to-[#F5E9D0] dark:from-[#264B53] dark:to-[#1E2B33] border border-[#E08A3C]/55 dark:border-[#E08A3C]/45 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="atelier-medallion w-9 h-9 rounded-xl bg-gradient-to-b from-[#264B53] to-[#141E26] text-[#F0A85E] border border-[#E08A3C]/55 flex items-center justify-center shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-[#A65C1B] dark:text-[#F0A85E]">العميل المحدد:</span>
              <strong className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5] break-words">
                {preselectedClient.name}
              </strong>
            </div>
          </div>
          <span
            dir="ltr"
            className="text-xs font-semibold text-[#6F6046] dark:text-[#A9B7C0] tabular-nums shrink-0"
          >
            {preselectedClient.phone || 'بدون رقم'}
          </span>
        </div>
      )}

      {/* Flagship 4K Couture Hero Card: Men's Thobe (Split Editorial Stage — Uncropped on iPad & Laptop) */}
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
          className="atelier-order-card-fan atelier-royal-stage atelier-hover-sheen relative overflow-hidden w-full min-w-0 text-right rounded-[22px] border border-[#E08A3C]/70 dark:border-[#F0A85E]/58 ring-1 ring-inset ring-[#F0A85E]/22 hover:border-[#F4BC78] hover:-translate-y-0.5 transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer group grid grid-cols-1 sm:grid-cols-12 items-stretch"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] z-30 atelier-gold-hairline opacity-95"
          />

          {/* Right Editorial Text Column */}
          <div className="order-2 sm:order-1 sm:col-span-7 relative z-10 p-4 sm:p-6 flex flex-col justify-center space-y-2 min-w-0">
            <div className="text-xs font-bold tracking-wide text-[#F4BC78]">
              التفصيل الأساسي · شاشة سريعة أو معالج مفصّل
            </div>
            <h3 className="font-black text-xl sm:text-2xl text-[#FFFDF8] tracking-tight leading-snug drop-shadow-[0_2px_8px_rgba(7,17,22,0.55)]">
              تفصيل ثوب رجالي
            </h3>
            <p className="text-xs sm:text-[13.5px] text-[#DAE5EB] leading-relaxed">
              تسجيل المقاسات والأقمشة والتفصيل لثوب واحد أو عدة أثواب بنفس الفاتورة
            </p>
            <div className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-[#F4BC78] pt-1.5">
              <span>ابدأ التفصيل الآن</span>
              <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1.5" />
            </div>
          </div>

          {/* Left Crystal-Clear 4K Saudi Thobe Showcase */}
          <div className="order-1 sm:order-2 sm:col-span-5 atelier-gallery-stage relative aspect-[16/9] sm:aspect-auto sm:min-h-[196px] overflow-hidden shrink-0">
            <img
              src={coutureThobeImg}
              alt="ثوب سعودي رجالي فاخر بياقة صينية منحوتة وزرار صدفي"
              loading="eager"
              decoding="sync"
              referrerPolicy="no-referrer"
              className="atelier-photo-crisp w-full h-full object-cover object-center group-hover:scale-[1.05]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#18323B] via-[#18323B]/45 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none sm:hidden absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#10222A] via-[#10222A]/45 to-transparent"
            />
            <span aria-hidden="true" className="atelier-gallery-mat z-10" />
            <AtelierCornerCrests tone="gold" className="inset-2 opacity-85 z-20" />
          </div>
        </button>
      )}

      {/* Secondary 4K Couture Lookbook Grid (Matched 4:3 Ratio — Zero Cropping on iPad & Laptop) */}
      {secondaryOptions.length > 0 && (
        <div
          id="guide-secondary-garments-grid"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4"
        >
          {secondaryOptions.map((opt, idx) => {
            const delayMs = 28 + idx * 24;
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
                className="atelier-order-card-fan atelier-lookbook-card atelier-hover-sheen relative overflow-hidden w-full min-w-0 text-right rounded-[20px] border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C] dark:hover:border-[#F0A85E]/80 cursor-pointer group flex flex-col"
              >
                {/* 4K Studio Photography Stage (Exact 4:3 Proportion Matching 1200x896 Couture Photos) */}
                <div className="atelier-gallery-stage relative w-full aspect-[4/3] overflow-hidden shrink-0">
                  {opt.isCombined ? (
                    <div className="absolute inset-0 grid grid-cols-2">
                      <div className="relative overflow-hidden">
                        <img
                          src={coutureThobeImg}
                          alt="ثوب سعودي فاخر"
                          loading="eager"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="atelier-photo-crisp w-full h-full object-cover object-center group-hover:scale-[1.06]"
                        />
                      </div>
                      <div className="relative overflow-hidden">
                        <img
                          src={coutureYalakImg}
                          alt="يلق فاخر"
                          loading="eager"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="atelier-photo-crisp w-full h-full object-cover object-[50%_20%] group-hover:scale-[1.06]"
                        />
                      </div>
                      {/* Sleek central gold divider between paired pieces */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-2 left-1/2 -translate-x-1/2 w-[1.5px] bg-gradient-to-b from-transparent via-[#F0A85E] to-transparent"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0E1E25]/92 border border-[#F0A85E]/75 flex items-center justify-center text-[#F4BC78] shadow-md"
                      >
                        <Layers className="w-4 h-4" />
                      </span>
                    </div>
                  ) : (
                    <img
                      src={opt.imageSrc}
                      alt={opt.imageAlt}
                      loading="eager"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className={`atelier-photo-crisp w-full h-full object-cover ${opt.imageObjectClass || 'object-center'} group-hover:scale-[1.06]`}
                    />
                  )}

                  {/* Whisper-soft lower-edge scrim only (preserves 100% 4K garment clarity) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0D1E25]/72 via-[#0D1E25]/22 to-transparent"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 inset-x-6 h-[1.5px] atelier-gold-hairline opacity-65 group-hover:opacity-100 transition-opacity"
                  />
                  <span aria-hidden="true" className="atelier-gallery-mat" />

                  {/* Floating kicker & gold arrow on lower edge of photography stage */}
                  <div className="absolute bottom-2.5 inset-x-3.5 z-10 flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-bold text-[#F7DFBA] drop-shadow-[0_1px_4px_rgba(7,17,22,0.92)] truncate">
                      {opt.meta}
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-[#0D1E25]/78 backdrop-blur-sm border border-[#F0A85E]/45 flex items-center justify-center text-[#F4BC78] shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5">
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                {/* Clean Editorial Typography Footer */}
                <div className="p-3.5 sm:p-4 space-y-1 flex-1 flex flex-col justify-between">
                  <div className="font-black text-[15px] sm:text-base text-[#1E2B33] dark:text-[#F8F4EC] group-hover:text-[#244951] dark:group-hover:text-[#F4BC78] transition-colors leading-snug break-words">
                    {opt.title}
                  </div>
                  <p className="text-xs text-[#6F6046] dark:text-[#B2C3CC] leading-relaxed line-clamp-2">
                    {opt.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
};

export const NewOrderTypeModal = React.memo(NewOrderTypeModalComponent);
