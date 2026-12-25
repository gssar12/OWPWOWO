import React, { useEffect, useState, useRef } from 'react';
import {
  Download,
  Upload,
  Database,
  AlertTriangle,
  CheckCircle2,
  HardDrive,
} from 'lucide-react';
import {
  exportWorkshopBackupPackage,
  validateBackupFileContent,
  restoreWorkshopBackupPackage,
  WorkshopBackupPackage,
} from '../utils/backupStorage';
import { TailorShop } from '../types';
import { isShopFeatureEnabled } from '../utils/featureFlags';
import { Button, ModalShell, StatStrip } from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';

interface BackupRestoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop | null;
  ordersCount: number;
  clientsCount: number;
  fabricsCount: number;
  onDataRestored?: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  onClose,
  shop,
  ordersCount,
  clientsCount,
  fabricsCount,
  onDataRestored,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [previewPackage, setPreviewPackage] = useState<WorkshopBackupPackage | null>(null);
  const [restoreSuccess, setRestoreSuccess] = useState(false);
  const canExportData = isShopFeatureEnabled(shop, 'dataExport');

  useEffect(() => {
    if (!isOpen) {
      setDownloadSuccess(null);
      setFileError(null);
      setPreviewPackage(null);
      setRestoreSuccess(false);
    }
  }, [isOpen]);

  const handleExportBackup = () => {
    if (!canExportData) {
      setFileError('ميزة تصدير البيانات والنسخ الاحتياطي غير مفعلة لهذا المشغل من صلاحيات الإدارة.');
      return;
    }
    const res = exportWorkshopBackupPackage();
    if (res.success) {
      setDownloadSuccess(res.filename);
      toast.success('تم تنزيل النسخة الاحتياطية بنجاح', res.filename);
      setTimeout(() => setDownloadSuccess(null), 5000);
    } else {
      setFileError('تعذر تصدير النسخة الاحتياطية حالياً');
      toast.error('تعذر تصدير النسخة الاحتياطية');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    setPreviewPackage(null);
    setRestoreSuccess(false);

    const file = e.target.files?.[0];
    // Reset input value so re-selecting the exact same file works cleanly
    e.target.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.json')) {
      setFileError('يرجى اختيار ملف نسخة احتياطية صالح بصيغة (.json)');
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setFileError('تعذر قراءة الملف المحدد، يرجى التأكد من سلامة الملف والمحاولة مجدداً');
    };
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const validation = validateBackupFileContent(content);
      if (!validation.isValid || !validation.data) {
        setFileError(validation.error || 'الملف المختار غير صالح أو تالف');
      } else {
        setPreviewPackage(validation.data);
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!previewPackage) return;
    try {
      const ok = restoreWorkshopBackupPackage(previewPackage);
      if (ok) {
        setRestoreSuccess(true);
        if (onDataRestored) {
          onDataRestored();
        }
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setFileError('حدث خطأ أثناء استعادة البيانات، يرجى المحاولة لاحقاً');
      }
    } catch (err: any) {
      setFileError(err?.message || 'تعذر استعادة البيانات من الملف المحدد');
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      mobileFullScreen
      headerTone="navy"
      title="أمان البيانات والنسخ الاحتياطي"
      subtitle="تصدير نسخة كاملة أو استعادة بيانات المشغل بأمان"
      icon={<Database className="w-5 h-5 text-amber-400" />}
      bodyClassName="p-3.5 sm:p-6 space-y-5 bg-[#ECE2CE] dark:bg-[#131F26]"
      footer={
        <div className="flex items-center justify-end w-full">
          <Button type="button" variant="outline" onClick={onClose} className="w-full sm:w-auto">
            إغلاق
          </Button>
        </div>
      }
    >
      {/* قسم 1: تصدير النسخة الاحتياطية الحالية */}
      <div className="bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Download className="w-4 h-4 text-[#8B5128] dark:text-[#C0AA96]" />
          <h3 className="font-black text-sm text-[#171C20] dark:text-white">
            1. تصدير وحفظ نسخة احتياطية كاملة
          </h3>
        </div>

        <p className="text-xs text-[#4F565B] dark:text-[#93A1AA] leading-relaxed font-medium">
          يقوم النظام بتجميع كافة ملفات المشغل (الطلبات، العملاء، المقاسات، المخزون، وسجل الحسابات) في ملف بيانات آمن يُحفظ على جهازك مباشرة.
        </p>

        <StatStrip
          columnsClassName="grid-cols-1 xs:grid-cols-3"
          className="bg-[#ECE2CE]/80 dark:bg-[#0C161D]"
          items={[
            { label: 'الطلبات المسجلة', value: ordersCount },
            { label: 'إجمالي العملاء', value: clientsCount },
            { label: 'أصناف الأقمشة', value: fabricsCount },
          ]}
        />

        {canExportData ? (
          <Button
            type="button"
            variant="primary"
            fullWidth
            onClick={handleExportBackup}
            leftIcon={<Download className="w-4 h-4 text-[#C0AA96]" />}
          >
            تحميل النسخة الاحتياطية (.json)
          </Button>
        ) : (
          <div className="p-3 bg-[#B87542]/12 dark:bg-[#B87542]/15 border border-[#B87542]/35 rounded-xl text-xs text-[#8B5128] dark:text-[#C0AA96] font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#B87542] shrink-0" />
            <span>تم تعطيل تصدير وتنزيل النسخ الاحتياطية لهذا المشغل من لوحة الإدارة.</span>
          </div>
        )}

        {downloadSuccess && (
          <div className="p-2.5 bg-[#65B58F]/15 border border-[#65B58F]/35 rounded-xl text-xs text-[#226345] dark:text-[#65B58F] font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#226345] dark:text-[#65B58F] shrink-0" />
            <span>تم تحميل الملف بنجاح: {downloadSuccess}</span>
          </div>
        )}
      </div>

      {/* قسم 2: استعادة البيانات من نسخة سابقة */}
      <div className="bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex items-center gap-2">
          <Upload className="w-4 h-4 text-[#143C42] dark:text-[#89C4CC]" />
          <h3 className="font-black text-sm text-[#171C20] dark:text-white">
            2. استعادة البيانات من نسخة احتياطية سابقة
          </h3>
        </div>

        <p className="text-xs text-[#4F565B] dark:text-[#93A1AA] leading-relaxed font-medium">
          اختر ملف نسخة احتياطية تم تصديره مسبقاً (.json) لاستعادة كافة الطلبات والعملاء والمخزون.
        </p>

        <input
          type="file"
          ref={fileInputRef}
          accept=".json"
          onChange={handleFileChange}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-3.5 px-4 min-h-[48px] border-2 border-dashed border-[#C9B99B] dark:border-[#304750] hover:border-[#B87542] rounded-2xl bg-[#ECE2CE]/70 dark:bg-[#0C161D] hover:bg-[#B87542]/10 dark:hover:bg-[#22353E] text-[#171C20] dark:text-[#C5CDD2] hover:text-[#8B5128] dark:hover:text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <HardDrive className="w-4 h-4 text-[#666B6E] dark:text-[#93A1AA]" />
          <span>اضغط لاختيار ملف النسخة الاحتياطية من جهازك</span>
        </button>

        {fileError && (
          <div className="p-2.5 bg-[#C44B5C]/12 dark:bg-[#C44B5C]/15 border border-[#C44B5C]/35 rounded-xl text-xs text-[#992F3E] dark:text-[#E28592] font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#C44B5C] dark:text-[#E28592] shrink-0" />
            <span>{fileError}</span>
          </div>
        )}

        {previewPackage && (
          <div className="bg-[#B87542]/10 border border-[#B87542]/35 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-[#B87542]/30 pb-2">
              <span className="font-black text-[#8B5128] dark:text-[#C0AA96]">
                بيانات النسخة المكتشفة:
              </span>
              <span className="text-[10px] text-[#666B6E] dark:text-[#93A1AA] font-mono tabular-nums">
                تاريخ التصدير: {previewPackage.exportDate?.slice(0, 10)}
              </span>
            </div>

            <StatStrip
              columnsClassName="grid-cols-1 xs:grid-cols-3"
              className="bg-[#ECE2CE]/80 dark:bg-[#0C161D]"
              items={[
                { label: 'طلبات', value: previewPackage.orders?.length || 0 },
                { label: 'عملاء', value: previewPackage.clients?.length || 0 },
                { label: 'أقمشة', value: previewPackage.fabrics?.length || 0 },
              ]}
            />

            {previewPackage.shop?.name && (
              <div className="text-xs text-[#171C20] dark:text-[#C5CDD2]">
                <span className="text-[#4F565B] dark:text-[#93A1AA]">اسم المشغل في الملف: </span>
                <strong className="text-[#171C20] dark:text-white">{previewPackage.shop.name}</strong>
              </div>
            )}

            <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
              <Button
                type="button"
                variant="danger"
                onClick={handleConfirmRestore}
                leftIcon={<CheckCircle2 className="w-4 h-4" />}
                className="w-full sm:flex-1"
              >
                تأكيد استعادة وتطبيق البيانات
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => setPreviewPackage(null)}
                className="w-full sm:w-auto"
              >
                إلغاء
              </Button>
            </div>
          </div>
        )}

        {restoreSuccess && (
          <div className="p-3 bg-[#65B58F]/15 border border-[#65B58F]/35 rounded-xl text-xs text-[#226345] dark:text-[#65B58F] font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#226345] dark:text-[#65B58F] shrink-0" />
            <span>تمت استعادة كافة البيانات وتحديث المشغل بنجاح!</span>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
