import React, { useState } from 'react';
import { Check, MapPin, Printer, Tag } from 'lucide-react';
import { InventoryFabric } from '../types';
import { formatFabricColorBadgeText } from '../utils/fabricColors';
import { FABRIC_UNIT_LABELS, FABRIC_UNIT_SHORT_LABELS } from '../utils/inventoryInsights';
import { Button, ModalShell } from './ui/DesignSystem';

interface ShelfLabelsPreviewModalProps {
  isOpen: boolean;
  fabrics: InventoryFabric[];
  workshopName?: string;
  currencySymbol: string;
  onClose: () => void;
}

export const ShelfLabelsPreviewModal: React.FC<ShelfLabelsPreviewModalProps> = ({
  isOpen,
  fabrics,
  workshopName,
  currencySymbol,
  onClose,
}) => {
  const [layout, setLayout] = useState<'shelf' | 'compact'>('shelf');
  const [showPrice, setShowPrice] = useState(true);
  const [showSupplier, setShowSupplier] = useState(true);
  const [showQty, setShowQty] = useState(true);

  if (!isOpen) return null;

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      portal={true}
      zIndexClass="z-9999"
      size="3xl"
      mobileFullScreen={true}
      headerTone="navy"
      icon={<Tag className="w-5 h-5" />}
      title={`معاينة ملصقات الأرفف (${fabrics.length})`}
      subtitle="معاينة جاهزة للطباعة لبطاقات الأرفف والطاقات — لا تتم الطباعة إلا عند الضغط على طباعة"
      bodyClassName="p-4 sm:p-6 bg-[#E6DBC7] dark:bg-[#101B22] space-y-4"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2.5 w-full no-print">
          <div className="text-[11px] font-bold text-[#6E6557] dark:text-[#93A7B3] tabular-nums">
            إجمالي الملصقات الجاهزة: {fabrics.length}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="md" onClick={onClose}>
              إغلاق
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={fabrics.length === 0}
              onClick={handlePrint}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              طباعة الملصقات
            </Button>
          </div>
        </div>
      }
    >
      {/* Preview Controls */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#C9B99B] dark:border-[#2B414C] bg-[#FBF6EB] dark:bg-[#182730] p-3.5 text-xs">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#ECE2CE] dark:bg-[#0E1A22] border border-[#D4C3A3] dark:border-[#293E48]">
          <button
            type="button"
            onClick={() => setLayout('shelf')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors min-h-[34px] ${
              layout === 'shelf'
                ? 'bg-[#154A52] text-white'
                : 'text-[#5C5447] dark:text-[#9CB0BC] hover:text-[#151B1F] dark:hover:text-white'
            }`}
          >
            بطاقات رف عريضة
          </button>
          <button
            type="button"
            onClick={() => setLayout('compact')}
            className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors min-h-[34px] ${
              layout === 'compact'
                ? 'bg-[#154A52] text-white'
                : 'text-[#5C5447] dark:text-[#9CB0BC] hover:text-[#151B1F] dark:hover:text-white'
            }`}
          >
            ملصقات طاقة مدمجة
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-bold">
          {[
            { label: 'السعر', active: showPrice, toggle: () => setShowPrice((v) => !v) },
            { label: 'الرصيد', active: showQty, toggle: () => setShowQty((v) => !v) },
            { label: 'المورد', active: showSupplier, toggle: () => setShowSupplier((v) => !v) },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={opt.toggle}
              aria-pressed={opt.active}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] cursor-pointer transition-colors min-h-[34px] ${
                opt.active
                  ? 'bg-[#CC7233]/15 border-[#CC7233]/60 text-[#8F4716] dark:text-[#F0B173]'
                  : 'bg-transparent border-[#CFC0A5] dark:border-[#304750] text-[#6E6557] dark:text-[#8CA0AC]'
              }`}
            >
              {opt.active && <Check className="w-3 h-3 shrink-0" />}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Printable Labels Sheet */}
      {fabrics.length === 0 ? (
        <div className="py-12 text-center text-xs font-bold text-[#6E6557] dark:text-[#93A7B3]">
          لا توجد أصناف محددة للمعاينة.
        </div>
      ) : (
        <div
          id="atelier-shelf-labels-print"
          className={`print-shelf-labels-sheet grid gap-3.5 ${
            layout === 'compact'
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2'
          }`}
        >
          {fabrics.map((fab) => {
            const unitShort = FABRIC_UNIT_SHORT_LABELS[fab.unit] || fab.unit;
            const unitLabel = FABRIC_UNIT_LABELS[fab.unit] || fab.unit;
            const primaryHex = fab.colorHex || '#D6C0A4';
            const displayPrice =
              fab.sellingPrice !== undefined
                ? fab.sellingPrice
                : fab.purchasePrice !== undefined
                ? fab.purchasePrice
                : null;
            const priceKind = fab.sellingPrice !== undefined ? 'البيع' : 'التكلفة';

            return (
              <div
                key={fab.id}
                className={`print-avoid-break relative overflow-hidden rounded-xl border-2 border-[#B89B6D] bg-[#FFFDF8] text-[#171C20] shadow-[0_6px_16px_-10px_rgba(23,28,32,0.22)] ${
                  layout === 'compact' ? 'p-3.5' : 'p-4 sm:p-5'
                }`}
              >
                {/* Brushed brass top edge */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[3px] bg-gradient-to-l from-[#154A52] via-[#CC7233] to-[#154A52]"
                />

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    {workshopName && (
                      <div className="text-[10px] font-black tracking-wide text-[#9E4F1B]">
                        {workshopName}
                      </div>
                    )}
                    <h3
                      className={`font-black leading-snug text-[#151B1F] truncate ${
                        layout === 'compact' ? 'text-sm' : 'text-base'
                      }`}
                    >
                      {fab.name}
                    </h3>
                    <div className="text-[11px] font-bold text-[#5C5447] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span>{fab.category || 'قماش'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full ring-1 ring-black/25 shrink-0"
                          style={{ backgroundColor: primaryHex }}
                        />
                        <span>{formatFabricColorBadgeText(fab)}</span>
                      </span>
                    </div>
                  </div>

                  {/* Mini Fabric Swatch Block */}
                  <div
                    className={`rounded-lg border border-[#B89B6D]/60 shrink-0 shadow-inner ${
                      layout === 'compact' ? 'w-11 h-11' : 'w-14 h-14'
                    }`}
                    style={{ backgroundColor: primaryHex }}
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-3 pt-2.5 border-t border-dashed border-[#C9B99B] flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    {fab.location && (
                      <span className="inline-flex items-center gap-1 font-black text-[#154A52]">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span>رف {fab.location}</span>
                      </span>
                    )}
                    {fab.skuCode && (
                      <span className="font-mono font-bold text-[#5C5447]">
                        #{fab.skuCode}
                      </span>
                    )}
                    {showSupplier && fab.supplierName && (
                      <span className="text-[#5C5447] truncate max-w-[140px]">
                        {fab.supplierName}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {showQty && (
                      <span className="font-bold text-[#3D372E]">
                        {fab.quantity} {layout === 'compact' ? unitShort : unitLabel}
                      </span>
                    )}
                    {showPrice && displayPrice !== null && (
                      <span className="font-black text-sm text-[#9E4F1B]">
                        {displayPrice} {currencySymbol}/{unitShort}
                        <span className="sr-only"> ({priceKind})</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ModalShell>
  );
};
