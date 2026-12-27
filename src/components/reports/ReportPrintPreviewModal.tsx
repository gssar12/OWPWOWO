import React, { useEffect, useMemo, useState } from 'react';
import {
  Printer,
  FileSpreadsheet,
  FileCode2,
  Braces,
  Check,
  SlidersHorizontal,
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

const SECTION_OPTIONS: Array<{ key: keyof ReportSectionsSelection; label: string }> = [
  { key: 'summaryAndMethods', label: 'الملخص المالي وطرق الدفع' },
  { key: 'ordersList', label: 'كشف الطلبات والمبيعات' },
  { key: 'paymentsLedger', label: 'سجل المقبوضات والسندات' },
  { key: 'receivablesList', label: 'كشف الذمم المستحقة' },
  { key: 'expensesLedger', label: 'دفتر المصروفات التشغيلية' },
  { key: 'inventorySummary', label: 'حالة مخزون الأقمشة' },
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
    ordersList: true,
    paymentsLedger: true,
    receivablesList: true,
    expensesLedger: (payload.expenses?.length || 0) > 0,
    inventorySummary: false,
    ...defaultSections,
  }));
  const [showOptionsOnMobile, setShowOptionsOnMobile] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setReportTitle(payload.reportTitle);
    setCustomNote(payload.customNote || '');
    setSections({
      summaryAndMethods: true,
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
    toast.success('تم تصدير التقرير بصيغة Excel بنجاح');
  };

  const handleExportHtml = () => {
    exportWorkshopReportHtml(activePayload);
    toast.success('تم تصدير التقرير كملف ويب مستقل (HTML)');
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
      icon={<Printer className="w-5 h-5 text-amber-400" />}
      title="معاينة وطباعة وتصدير التقرير الرسمي (A4)"
      subtitle={`${payload.periodLabel} · ${payload.orders.length} طلب`}
      panelClassName="h-[100dvh] sm:h-[90vh]"
      bodyClassName="p-0 flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden"
      headerActions={
        <div className="flex items-center gap-1.5 flex-wrap justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowOptionsOnMobile((v) => !v)}
            leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
            className="lg:hidden bg-white/10 hover:bg-white/15 text-white border-white/15 min-h-[44px]"
          >
            تخصيص
          </Button>

          <Button
            variant="success"
            size="sm"
            onClick={handleExportExcel}
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            title="تنزيل ملف إكسل منسّق باللغة العربية"
            className="min-h-[44px]"
          >
            <span className="sm:hidden">Excel</span>
            <span className="hidden sm:inline">Excel (.xls)</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportHtml}
            leftIcon={<FileCode2 className="w-3.5 h-3.5" />}
            className="hidden sm:inline-flex min-h-[44px] bg-white/10 hover:bg-white/20 text-white border-white/15"
            title="تنزيل ملف HTML مستقل للفتح والمشاركة"
          >
            HTML
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleExportJson}
            leftIcon={<Braces className="w-3.5 h-3.5" />}
            className="hidden sm:inline-flex min-h-[44px] bg-white/10 hover:bg-white/20 text-white border-white/15"
            title="تنزيل أرشيف البيانات JSON"
          >
            JSON
          </Button>

          <Button
            variant="luxury"
            size="sm"
            onClick={handlePrintNow}
            leftIcon={<Printer className="w-3.5 h-3.5" />}
            className="min-h-[44px]"
          >
            <span className="sm:hidden">طباعة</span>
            <span className="hidden sm:inline">طباعة / حفظ PDF</span>
          </Button>
        </div>
      }
    >
      {/* Options Sidebar */}
      <aside
        className={`${
          showOptionsOnMobile ? 'block' : 'hidden'
        } lg:block w-full lg:w-72 max-h-[42dvh] lg:max-h-none shrink-0 border-b lg:border-b-0 lg:border-l border-[#C9B99B] dark:border-[#334448] bg-[#F3EBD9] dark:bg-[#1E2B33] p-4 overflow-y-auto overscroll-contain space-y-4`}
      >
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
            عنوان التقرير المطبوع
          </label>
          <input
            type="text"
            value={reportTitle}
            onChange={(e) => setReportTitle(e.target.value)}
            className="kh-input w-full text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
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
          <div className="text-xs font-bold text-stone-700 dark:text-stone-300">
            الأقسام المضمّنة في الملف والطباعة
          </div>
          <div className="space-y-1.5">
            {SECTION_OPTIONS.map((opt) => {
              const checked = sections[opt.key];
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleSection(opt.key)}
                  className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer text-right ${
                    checked
                      ? 'bg-amber-50/90 dark:bg-amber-500/15 border-amber-400/70 dark:border-amber-500/45 text-stone-900 dark:text-amber-100'
                      : 'bg-[#ECE2CE] dark:bg-[#1D2B33] border-[#C9B99B] dark:border-[#334448] text-stone-700 dark:text-[#A9B7C0] hover:bg-[#E4D7BF] dark:hover:bg-[#22353E]'
                  }`}
                >
                  <span className="leading-snug">{opt.label}</span>
                  <span
                    className={`w-4.5 h-4.5 rounded-md flex items-center justify-center shrink-0 border ${
                      checked
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'border-stone-300 dark:border-[#3E5358]'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-stone-200 dark:border-[#334448] flex flex-col gap-1.5 sm:hidden">
          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={handleExportHtml}
            leftIcon={<FileCode2 className="w-3.5 h-3.5" />}
          >
            تصدير ملف HTML
          </Button>
          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={handleExportJson}
            leftIcon={<Braces className="w-3.5 h-3.5" />}
          >
            تصدير بيانات JSON
          </Button>
        </div>
      </aside>

      {/* A4 Paper Preview Area */}
      <div className="flex-1 min-h-0 bg-[#DDD0B8] dark:bg-[#192730] p-2.5 sm:p-6 overflow-auto overscroll-contain flex justify-center items-start">
        <div className="w-full min-w-0 sm:min-w-[540px] max-w-[820px] bg-white rounded-xl shadow-lg border border-stone-300 overflow-hidden min-h-[420px] sm:min-h-[680px] h-full">
          <iframe
            title="معاينة التقرير الرسمي A4"
            srcDoc={previewHtml}
            sandbox=""
            className="w-full h-full min-h-[420px] sm:min-h-[680px] border-0 bg-white"
          />
        </div>
      </div>
    </ModalShell>
  );
};
