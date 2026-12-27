import React, { useMemo } from 'react';
import { ClipboardList, Scissors, Shirt, Layers, Palette, Sparkles, CircleDot } from 'lucide-react';
import {
  PantsDesignDetails,
  ShirtDesignDetails,
  SuitJacketDesignDetails,
  SuitVestDesignDetails,
  YalakDesignDetails,
} from '../../types';
import { normalizeShirtDesign } from '../../data/shirtOptions';
import { normalizePantsDesign } from '../../data/pantsOptions';
import { normalizeSuitJacketDesign, normalizeSuitVestDesign } from '../../data/suitOptions';
import { normalizeYalakDesign } from '../../utils/yalakGeometry';

export interface SummarySpecRow {
  label: string;
  value: string;
  colorHex?: string;
  highlight?: boolean;
  fullWidth?: boolean;
}

export type GarmentSummaryInput =
  | { type: 'shirt'; design: ShirtDesignDetails }
  | { type: 'pants'; design: PantsDesignDetails }
  | { type: 'yalak'; design: YalakDesignDetails }
  | { type: 'suit-jacket'; design: SuitJacketDesignDetails }
  | { type: 'suit-vest'; design: SuitVestDesignDetails };

export function buildGarmentSummaryRows(input: GarmentSummaryInput): SummarySpecRow[] {
  if (input.type === 'shirt') {
    const d = normalizeShirtDesign(input.design);
    const isCufflink = d.cuffClosure === 'cufflink';
    const rows: SummarySpecRow[] = [
      { label: 'الياقة', value: d.collarName },
      { label: 'الردة', value: d.placketName || 'مرد أمامي كلاسيكي' },
      { label: 'نوع الأسورة', value: d.cuffName },
      { label: 'إغلاق الأسورة', value: d.cuffClosureName || (isCufflink ? 'إغلاق بكبك' : 'إغلاق بزر'), highlight: isCufflink },
    ];
    if (isCufflink) {
      rows.push({ label: 'شكل الكبك', value: d.cufflinkName || 'كبك دائري', highlight: true });
      if (d.cufflinkNote?.trim()) {
        rows.push({
          label: 'ملاحظة الكبك',
          value: d.cufflinkNote.trim(),
          highlight: true,
          fullWidth: true,
        });
      }
    }
    rows.push(
      { label: 'الجيوب', value: d.pocketName },
      { label: 'الأزرار', value: d.buttonTypeName },
      { label: 'القماش', value: d.fabricTypeName },
      { label: 'اللون', value: d.fabricColorName, colorHex: d.fabricColor },
    );
    if (d.additionalNotes?.trim()) {
      rows.push({ label: 'ملاحظات التفصيل', value: d.additionalNotes.trim(), fullWidth: true });
    }
    return rows;
  }

  if (input.type === 'pants') {
    const d = normalizePantsDesign(input.design);
    const rows: SummarySpecRow[] = [
      { label: 'قصة البنطلون', value: d.cutName },
      { label: 'ارتفاع الخصر', value: d.riseName || 'متوسط (Mid Rise)' },
      { label: 'تصميم الكمر', value: d.waistName || 'كمر رسمي نظيف', highlight: d.waistStyle === 'side_adjusters' },
      { label: 'الثنيات الأمامية', value: d.pleatName || 'بدون ثنيات' },
      { label: 'تصميم الجيوب', value: d.pocketName },
      { label: 'نهاية البنطلون', value: d.hemName || 'نهاية عادية', highlight: d.hemStyle !== 'plain_hem' },
      { label: 'خط الكي', value: d.creaseName || 'خط كي أمامي' },
      { label: 'طريقة الإغلاق', value: d.closureName || 'سحاب' },
      ...(d.beltStyle && d.beltStyle !== 'none'
        ? [{ label: 'الحزام', value: d.beltName || 'حزام مضاف', highlight: true }]
        : []),
      { label: 'نوع القماش', value: d.fabricTypeName },
      { label: 'اللون', value: d.fabricColorName, colorHex: d.fabricColor },
    ];
    if (d.additionalNotes?.trim()) {
      rows.push({ label: 'ملاحظات التفصيل', value: d.additionalNotes.trim(), fullWidth: true });
    }
    return rows;
  }

  if (input.type === 'yalak') {
    const d = normalizeYalakDesign(input.design);
    const rows: SummarySpecRow[] = [
      { label: 'الموديل', value: d.modelName },
      { label: 'الياقة والفتحة', value: d.collarName || '' },
      { label: 'فتحة الأمام', value: d.frontOpeningName || 'فتحة أمامية بأزرار ظاهرة' },
      {
        label: 'الأزرار',
        value: d.frontOpeningStyle === 'open_drape'
          ? 'بدون إغلاق (مفتوح)'
          : `${d.buttonTypeName || ''} (${d.buttonCount || 5} أزرار)`,
      },
      { label: 'الجيوب', value: d.pocketName || '' },
      { label: 'تشطيب الحواف', value: d.edgeTrimName || '' },
      { label: 'القماش', value: d.fabricTypeName || '' },
      { label: 'لون الوجه الأول', value: d.faceOneColorName, colorHex: d.faceOneColor },
    ];
    if (d.isReversible && d.faceTwoColorName) {
      rows.push({
        label: 'لون الوجه الثاني',
        value: d.faceTwoColorName,
        colorHex: d.faceTwoColor,
      });
    }
    if (d.additionalNotes?.trim()) {
      rows.push({ label: 'ملاحظات التفصيل', value: d.additionalNotes.trim(), fullWidth: true });
    }
    return rows;
  }

  if (input.type === 'suit-jacket') {
    const d = normalizeSuitJacketDesign(input.design);
    const rows: SummarySpecRow[] = [
      { label: 'الياقة', value: d.collarName },
      { label: 'فتحة الأمام', value: d.frontOpeningName || 'فتحة أمامية دائرية' },
      { label: 'الأزرار', value: d.buttonName },
      { label: 'الأكمام', value: d.sleeveName || 'كم بأربعة أزرار متلاصقة' },
      { label: 'الجيوب', value: d.pocketName },
      { label: 'القماش', value: d.fabricTypeName },
      { label: 'اللون', value: d.fabricColorName, colorHex: d.fabricColor },
    ];
    if (d.additionalNotes?.trim()) {
      rows.push({ label: 'ملاحظات الجاكيت', value: d.additionalNotes.trim(), fullWidth: true });
    }
    return rows;
  }

  const d = normalizeSuitVestDesign(input.design);
  const rows: SummarySpecRow[] = [
    { label: 'الياقة', value: d.collarName },
    { label: 'الأزرار', value: d.buttonName },
    { label: 'الجيوب', value: d.pocketName },
    { label: 'القماش', value: d.fabricTypeName },
    { label: 'اللون', value: d.fabricColorName, colorHex: d.fabricColor },
  ];
  if (d.additionalNotes?.trim()) {
    rows.push({ label: 'ملاحظات الصديري', value: d.additionalNotes.trim(), fullWidth: true });
  }
  return rows;
}

export interface GarmentDesignSummaryProps {
  garment: GarmentSummaryInput;
  title?: string;
  compact?: boolean;
  className?: string;
}

export const GarmentDesignSummary: React.FC<GarmentDesignSummaryProps> = React.memo(({
  garment,
  title = 'ملخص التصميم والتفاصيل',
  compact = false,
  className = '',
}) => {
  const rows = useMemo(
    () => buildGarmentSummaryRows(garment).filter((r) => r.value),
    [garment]
  );

  return (
    <div
      className={`rounded-2xl border border-[#CFDCE4] dark:border-[#345E67] bg-[#F9FBFD] dark:bg-[#141E26] p-3 sm:p-3.5 text-right ${className}`}
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-[#CFDCE4]/80 dark:border-[#345E67]/80">
        <div className="flex items-center gap-1.5 text-xs font-black text-[#111820] dark:text-white">
          <ClipboardList className="w-3.5 h-3.5 text-[#B87542] dark:text-[#E08A3C] shrink-0" />
          <span>{title}</span>
        </div>
        <span className="text-[10px] font-bold text-[#5F6B75] dark:text-[#A9B7C0]">
          مواصفات التنفيذ
        </span>
      </div>

      <div className={`grid ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'} gap-2`}>
        {rows.map((row, idx) => {
          const lbl = row.label;
          const RowIcon =
            lbl.includes('اللون') || lbl.includes('لون')
              ? Palette
              : lbl.includes('القماش')
              ? Sparkles
              : lbl.includes('الجيب') || lbl.includes('الجيوب') || lbl.includes('الثنيات') || lbl.includes('الكمر') || lbl.includes('الخصر')
              ? Layers
              : lbl.includes('الأزرار') || lbl.includes('الكبك') || lbl.includes('الإغلاق') || lbl.includes('الحزام')
              ? CircleDot
              : lbl.includes('الكم') || lbl.includes('الأكمام') || lbl.includes('الأسورة') || lbl.includes('الردة') || lbl.includes('فتحة') || lbl.includes('نهاية') || lbl.includes('تشطيب') || lbl.includes('خط')
              ? Scissors
              : Shirt;
          return (
            <div
              key={`${row.label}-${idx}`}
              className={`rounded-xl border px-2.5 py-2 ${
                row.fullWidth ? 'col-span-full' : ''
              } ${
                row.highlight
                  ? 'border-[#E08A3C]/50 bg-[#E08A3C]/10 dark:border-[#F0A85E]/40 dark:bg-[#F0A85E]/10'
                  : 'border-[#DECDA6]/90 dark:border-[#345E67] bg-white dark:bg-[#1B2B34]'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold text-[#5F6B75] dark:text-[#A6BAC4] truncate">
                <RowIcon className="w-3 h-3 text-[#A07424] dark:text-[#F0A85E] shrink-0" />
                <span className="truncate">{row.label}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                {row.colorHex && (
                  <span
                    className="w-3 h-3 rounded-full border border-stone-400/60 dark:border-stone-500/70 shrink-0"
                    style={{ backgroundColor: row.colorHex }}
                  />
                )}
                <span className="text-[11px] sm:text-xs font-black text-[#111820] dark:text-white leading-snug break-words">
                  {row.value}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
