import React, { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  FileSpreadsheet,
  FileCode2,
  Braces,
  Check,
  SlidersHorizontal,
  Smartphone,
  Monitor,
} from 'lucide-react';
import {
  buildFormalReportHtml,
  exportWorkshopReportExcelXls,
  exportWorkshopReportHtml,
  exportWorkshopReportJson,
  printReportHtmlDocument,
  ReportExportPayload,
  ReportSectionsSelection,
} from '../../utils/reportPrintAndExport';
import { toast } from '../ui/ToastNotification';
import { Button, ModalShell } from '../ui/DesignSystem';

interface ReportPrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: ReportExportPayload;
  defaultSections?: Partial<ReportSectionsSelection>;
}

const SECTION_OPTIONS: Array<{ key: keyof ReportSectionsSelection; label: string; hint: string }> = [
  { key: 'summaryAndMethods', label: 'الملخص المالي وطرق الدفع', hint: 'المبيعات، التحصيل، الصافي، والنسب' },
  { key: 'productBreakdown', label: 'توزيع أنواع التفصيل', hint: 'الأكثر طلباً وحصة كل صنف' },
  { key: 'ordersList', label: 'كشف الطلبات والمبيعات', hint: 'جدول تفصيلي مع الإجمالي النهائي' },
  { key: 'paymentsLedger', label: 'سجل المقبوضات والسندات', hint: 'جميع الدفعات والعربون بالتاريخ' },
  { key: 'receivablesList', label: 'كشف الذمم المستحقة', hint: 'المبالغ المتبقية على العملاء' },
  { key: 'expensesLedger', label: 'دفتر المصروفات التشغيلية', hint: 'تفاصيل المصروفات والتصنيفات' },
  { key: 'inventorySummary', label: 'حالة مخزون الأقمشة', hint: 'الأرصدة المتاحة وتنبيهات النفاد' },
];

export const ReportPrintPreviewModal: React.FC<ReportPrintPreviewModalProps> = ({
  isOpen,
  onClose,
  payload,
  defaultSections,
}) => {
  const [reportTitle, setReportTitle] = useState(payload.reportTitle);
  const [customNote, setCustomNote] = useState(payload.customNote || '');
  const [sections, setSections] = useState<ReportSectionsSelection>(() => ({
    summaryAndMethods: true,
    productBreakdown: true,
    ordersList: true,
    paymentsLedger: true,
    receivablesList: true,
    expensesLedger: (payload.expenses?.length || 0) > 0,
    inventorySummary: false,
    ...defaultSections,
  }));
  const [showOptionsOnMobile, setShowOptionsOnMobile] = useState(false);
  const [previewWidthMode, setPreviewWidthMode] = useState<'fit' | 'a4'>('fit');

  useEffect(() => {
    if (!isOpen) return;
    setReportTitle(payload.reportTitle);
    setCustomNote(payload.customNote || '');
    setSections({
      summaryAndMethods: true,
      productBreakdown: true,
      ordersList: true,
      paymentsLedger: true,
      receivablesList: true,
      expensesLedger: (payload.expenses?.length || 0) > 0,
      inventorySummary: false,
      ...defaultSections,
    });
  }, [isOpen, payload.reportTitle, payload.customNote, payload.expenses?.length, defaultSections]);

  const activePayload = useMemo<ReportExportPayload>(
    () => ({
      ...payload,
      reportTitle: reportTitle.trim() || payload.reportTitle,
      customNote,
      sections,
    }),
    [payload, reportTitle, customNote, sections]
  );

  const previewHtml = useMemo(() => {
    if (!isOpen) return '';
    return buildFormalReportHtml(activePayload);
  }, [isOpen, activePayload]);

  const activeSectionsCount = useMemo(
    () => SECTION_OPTIONS.filter((opt) => Boolean(sections[opt.key])).length,
    [sections]
  );

  const toggleSection = (key: keyof ReportSectionsSelection) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePrintNow = () => {
    const ok = printReportHtmlDocument(previewHtml);
    if (!ok) {
      toast.error('تعذر بدء الطباعة من المتصفح، يمكنك تصدير الملف بصيغة HTML أو Excel');
    }
  };

  const handleExportExcel = () => {
    exportWorkshopReportExcelXls(activePayload);
    toast.success('تم تحميل تقرير Excel المنسّق بنجاح', 'يفتح بوضوح مع الجداول والإجماليات العربية');
  };

  const handleExportHtml = () => {
    exportWorkshopReportHtml(activePayload);
    toast.success('تم تحميل التقرير التفاعلي (HTML)', 'جاهز للفتح على الجوال أو الطباعة كـ PDF');
  };

  const handleExportJson = () => {
    exportWorkshopReportJson(activePayload);
    toast.success('تم تصدير أرشيف البيانات بصيغة JSON');
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="full"
      mobileFullScreen
      headerTone="navy"
      icon={<Printer className="w-5 h-5 text-[#F0A85E]" />}
      title="معاينة وطباعة وتصدير التقرير الفاخر (A4)"
      subtitle={`${payload.periodLabel} · ${payload.orders.length} طلب · ${activeSectionsCount} أقسام مفعّلة`}
      panelClassName="h-[100dvh] sm:h-[92vh]"
      bodyClassName="p-0 flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden"
      headerActions={
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowOptionsOnMobile((v) => !v)}
            leftIcon={<SlidersHorizontal className="w-3.5 h-3.5 text-[#F0A85E]" />}
            className="lg:hidden bg-white/10 hover:bg-white/15 text-white border-white/15 min-h-[44px]"
          >
            {showOptionsOnMobile ? 'إخفاء التخصيص' : 'تخصيص'}
          </Button>

          <Button
            variant="success"
            size="sm"
            onClick={handleExportExcel}
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            title="تنزيل ملف إكسل منسّق باللغة العربية والإجماليات"
            className="hidden sm:inline-flex min-h-[44px]"
          >
            Excel منسّق (.xls)
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportHtml}
            leftIcon={<FileCode2 className="w-3.5 h-3.5 text-[#F0A85E]" />}
            className="hidden sm:inline-flex min-h-[44px] bg-white/10 hover:bg-white/20 text-white border-white/15"
            title="تنزيل تقرير ويب تفاعلي مستقل (HTML)"
          >
            HTML تفاعلي
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportJson}
            leftIcon={<Braces className="w-3.5 h-3.5 text-[#A9B7C0]" />}
            className="hidden md:inline-flex min-h-[44px] bg-white/10 hover:bg-white/20 text-white border-white/15"
            title="تنزيل أرشيف البيانات JSON"
          >
            JSON
          </Button>

          <Button
            variant="luxury"
            size="sm"
            onClick={handlePrintNow}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="hidden sm:inline-flex min-h-[44px]"
          >
            طباعة / حفظ PDF
          </Button>
        </div>
      }
      footer={
        <div className="w-full flex sm:hidden items-center gap-2">
          <Button
            variant="luxury"
            size="sm"
            onClick={handlePrintNow}
            leftIcon={<Printer className="w-4 h-4" />}
            className="flex-1 min-h-[44px]"
          >
            طباعة / PDF
          </Button>
          <Button
            variant="success"
            size="sm"
            onClick={handleExportExcel}
            leftIcon={<FileSpreadsheet className="w-4 h-4" />}
            className="min-h-[44px] px-3"
          >
            Excel
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportHtml}
            leftIcon={<FileCode2 className="w-4 h-4" />}
            className="min-h-[44px] px-3"
          >
            HTML
          </Button>
        </div>
      }
    >
      {/* Options Sidebar */}
      <aside
        className={`${
          showOptionsOnMobile ? 'block' : 'hidden'
        } lg:block w-full lg:w-80 max-h-[46dvh] lg:max-h-none shrink-0 border-b lg:border-b-0 lg:border-l border-[#D6C39E] dark:border-[#345E67] bg-[#FBF4E5] dark:bg-[#19262E] p-4 overflow-y-auto overscroll-contain space-y-4`}
      >
        <div className="space-y-1.5">
          <label className="block text-xs font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
            عنوان التقرير الرسمي
          </label>
          <input
            type="text"
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            className="kh-input w-full text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
            ملاحظة / اعتماد المحاسب (اختياري)
          </label>
          <textarea
            rows={2}
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="مثال: تمت مطابقة الصندوق والتحويلات البنكية..."
            className="kh-input w-full text-xs resize-none min-h-[68px]"
          />
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#1E2B33] dark:text-[#F2F4F5]">
              أقسام التقرير المضمّنة
            </span>
            <span className="text-[11px] font-bold text-[#7A6B50] dark:text-[#A9B7C0] tabular-nums">
              {activeSectionsCount} / {SECTION_OPTIONS.length}
            </span>
          </div>
          <div className="space-y-1.5">
            {SECTION_OPTIONS.map((opt) => {
              const checked = Boolean(sections[opt.key]);
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleSection(opt.key)}
                  className={`w-full min-h-[46px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl border text-right transition-all cursor-pointer active:scale-[0.99] ${
                    checked
                      ? 'bg-[#FFFCF5] dark:bg-[#244951] border-[#E08A3C]/70 dark:border-[#F0A85E]/55 text-[#1E2B33] dark:text-[#FFFCF5] shadow-2xs'
                      : 'bg-[#F3E9D4]/75 dark:bg-[#141E26]/70 border-[#D6C39E] dark:border-[#2C474F] text-[#6F6046] dark:text-[#A9B7C0] hover:bg-[#EFE2C6] dark:hover:bg-[#1E333B]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold leading-snug">{opt.label}</div>
                    <div className="text-[10.5px] opacity-75 leading-tight mt-0.5 truncate">{opt.hint}</div>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                      checked
                        ? 'bg-gradient-to-br from-[#E08A3C] to-[#C87129] border-[#E08A3C] text-white'
                        : 'border-[#C9B794] dark:border-[#3E5C64] bg-white/50 dark:bg-transparent'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Extra JSON option inside mobile customization drawer */}
        <div className="pt-2 border-t border-[#DECDA6] dark:border-[#345E67] sm:hidden">
          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={handleExportJson}
            leftIcon={<Braces className="w-3.5 h-3.5" />}
            className="min-h-[44px]"
          >
            تصدير أرشيف البيانات (JSON)
          </Button>
        </div>
      </aside>

      {/* A4 Paper Preview Area */}
      <div className="flex-1 min-h-0 flex flex-col bg-[#E4D7BE] dark:bg-[#121C23]">
        {/* Subtle preview view switcher for mobile / tablet inspection */}
        <div className="shrink-0 px-3 py-2 border-b border-[#D1BC8E] dark:border-[#283F47] bg-[#EFE3CB] dark:bg-[#16222A] flex items-center justify-between gap-2 text-[11px]">
          <span className="font-bold text-[#5E4E34] dark:text-[#C5D2DA] truncate">
            معاينة حية للوثيقة — مطابقة للطباعة والتحميل
          </span>
          <div className="inline-flex items-center rounded-lg p-0.5 bg-[#E2D2B3] dark:bg-[#1E2E37] border border-[#CDB78E] dark:border-[#345E67] shrink-0">
            <button
              type="button"
              onClick={() => setPreviewWidthMode('fit')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                previewWidthMode === 'fit'
                  ? 'bg-[#1E2B33] text-[#F0A85E]'
                  : 'text-[#5E4E34] dark:text-[#A9B7C0]'
              }`}
              title="ملاءمة عرض الشاشة"
            >
              <Smartphone className="w-3 h-3" />
              <span>ملائم</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewWidthMode('a4')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                previewWidthMode === 'a4'
                  ? 'bg-[#1E2B33] text-[#F0A85E]'
                  : 'text-[#5E4E34] dark:text-[#A9B7C0]'
              }`}
              title="حجم ورقة A4 الكامل"
            >
              <Monitor className="w-3 h-3" />
              <span>A4 كامل</span>
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 p-2 sm:p-5 overflow-auto overscroll-contain flex justify-center items-start">
          <div
            className={`bg-white rounded-2xl shadow-[0_22px_50px_-18px_rgba(20,30,38,0.42)] border border-[#CDB78E] dark:border-[#345E67] overflow-hidden min-h-[460px] sm:min-h-[680px] h-full transition-all ${
              previewWidthMode === 'a4'
                ? 'w-[794px] min-w-[794px]'
                : 'w-full min-w-0 max-w-[820px]'
            }`}
          >
            <iframe
              title="معاينة التقرير الرسمي A4"
              srcDoc={previewHtml}
              sandbox=""
              className="w-full h-full min-h-[460px] sm:min-h-[680px] border-0 bg-white"
            />
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
