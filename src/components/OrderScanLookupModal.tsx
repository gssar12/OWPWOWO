import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Eye,
  ImageUp,
  QrCode,
  ScanLine,
  Search,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { ORDER_STATUS_CONFIG } from '../data/mockData';
import { getNextThobeStatus } from '../utils/thobeInventoryStorage';
import { extractTrackingTokenFromScan } from '../utils/trackingUtils';
import {
  Button,
  ModalShell,
  SectionHeading,
  StatStrip,
  StatusBadge,
} from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';

interface OrderScanLookupModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  onSelectOrder: (order: Order) => void;
  onOpenBarcodeModal?: (order: Order) => void;
  onUpdateOrderStatus?: (orderId: string, status: OrderStatus) => void;
}

declare global {
  interface Window {
    BarcodeDetector?: new (opts?: { formats?: string[] }) => {
      detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
    };
  }
}

export const OrderScanLookupModal: React.FC<OrderScanLookupModalProps> = ({
  isOpen,
  onClose,
  orders,
  onSelectOrder,
  onOpenBarcodeModal,
  onUpdateOrderStatus,
}) => {
  const [scanInput, setScanInput] = useState('');
  const [matchedOrder, setMatchedOrder] = useState<Order | null>(null);
  const [lookupAttempted, setLookupAttempted] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const supportsBarcodeDetector =
    typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function';

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScanInput('');
      setMatchedOrder(null);
      setLookupAttempted(false);
      setCameraError(null);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => {
      clearTimeout(timer);
      stopCamera();
    };
  }, [isOpen]);

  const resolveOrderFromScan = (rawText: string) => {
    const { trackingToken, orderNumber } = extractTrackingTokenFromScan(rawText);
    setLookupAttempted(true);

    let found: Order | undefined;
    if (trackingToken) {
      found = orders.find((o) => o.trackingToken === trackingToken);
    }
    if (!found && orderNumber) {
      const normalized = orderNumber.trim().toLowerCase();
      found =
        orders.find((o) => o.orderNumber?.toLowerCase() === normalized) ||
        orders.find((o) => o.id.toLowerCase() === normalized) ||
        orders.find((o) => o.orderNumber?.toLowerCase().includes(normalized));
    }

    setMatchedOrder(found || null);
    if (found) {
      stopCamera();
      toast.success(`تم العثور على الطلب #${found.orderNumber}`, found.clientName);
    } else {
      toast.error('لم يتم العثور على طلب مطابق لهذا الباركود في المشغل');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanInput.trim()) return;
    resolveOrderFromScan(scanInput);
  };

  const startCameraScan = async () => {
    setCameraError(null);
    if (!supportsBarcodeDetector) {
      setCameraError(
        'متصفح هذا الجهاز لا يدعم قراءة الكود مباشرة من الكاميرا؛ يمكنك استخدام جهاز قارئ الباركود أو إدخال رقم الطلب أو رفع صورة الكود.'
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('الكاميرا غير متاحة على هذا الجهاز.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setIsCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);

      const detector = new window.BarcodeDetector!({
        formats: ['qr_code', 'code_128', 'ean_13'],
      });

      const scanFrame = async () => {
        if (!videoRef.current || !streamRef.current) return;
        if (videoRef.current.readyState >= 2) {
          try {
            const codes = await detector.detect(videoRef.current);
            const hit = codes.find((c) => c.rawValue && c.rawValue.trim());
            if (hit?.rawValue) {
              setScanInput(hit.rawValue);
              resolveOrderFromScan(hit.rawValue);
              return;
            }
          } catch {
            // continue scanning
          }
        }
        rafRef.current = requestAnimationFrame(() => {
          void scanFrame();
        });
      };

      rafRef.current = requestAnimationFrame(() => {
        void scanFrame();
      });
    } catch {
      setCameraError('تم رفض صلاحية الكاميرا أو تعذر تشغيلها.');
      stopCamera();
    }
  };

  const handleImageFileScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!supportsBarcodeDetector) {
      toast.error('فك تشفير صورة الباركود يتطلب متصفحاً حديثاً يدعم BarcodeDetector');
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new window.BarcodeDetector!({
        formats: ['qr_code', 'code_128', 'ean_13'],
      });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      const hit = codes.find((c) => c.rawValue && c.rawValue.trim());
      if (hit?.rawValue) {
        setScanInput(hit.rawValue);
        resolveOrderFromScan(hit.rawValue);
      } else {
        toast.error('لم يتم التعرف على رمز باركود أو QR واضح داخل الصورة');
      }
    } catch {
      toast.error('تعذر قراءة الصورة المرفوعة');
    }
  };

  const nextStatus = matchedOrder ? getNextThobeStatus(matchedOrder.status) : null;
  const matchedStatusCfg = matchedOrder ? ORDER_STATUS_CONFIG[matchedOrder.status] : null;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      portal
      zIndexClass="z-[90]"
      headerTone="navy"
      size="lg"
      mobileFullScreen
      icon={<ScanLine className="w-5 h-5 text-amber-300" />}
      title="فحص وقراءة باركود الطلب"
      subtitle="امسح باركود الفاتورة بقارئ الليزر أو بالكاميرا أو برقم الطلب"
      bodyClassName="p-3.5 sm:p-6 space-y-5 bg-[#F4F7F9] dark:bg-[#131F26]"
      footer={
        <div className="w-full flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <span className="text-xs text-[#626B73] dark:text-[#93A1AA] text-center sm:text-right">
            يدعم قارئات الباركود اللاسلكية والسلكية ورموز QR مباشرة
          </span>
          <Button type="button" variant="primary" size="md" onClick={onClose} className="w-full sm:w-auto">
            إغلاق
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="امسح الباركود هنا أو أدخل رقم الطلب (مثال: TH-1024)..."
                className="kh-input w-full pr-10 min-h-[44px] text-xs font-bold"
              />
            </div>
            <Button type="submit" variant="luxury" size="md" className="min-h-[44px] w-full xs:w-auto shrink-0">
              بحث
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={isCameraActive ? stopCamera : () => void startCameraScan()}
              leftIcon={
                isCameraActive ? (
                  <CameraOff className="w-4 h-4 text-rose-600" />
                ) : (
                  <Camera className="w-4 h-4 text-amber-600" />
                )
              }
              className="min-h-[42px]"
            >
              {isCameraActive ? 'إيقاف الكاميرا' : 'مسح بالكاميرا'}
            </Button>

            <label className="min-h-[42px] px-4 rounded-xl border border-[#C9B99B] dark:border-[#304750] bg-[#F9F3E6] dark:bg-[#1B2B34] hover:bg-[#ECE2CE] dark:hover:bg-[#22353E] text-xs font-bold text-[#171C20] dark:text-[#C5CDD2] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap">
              <ImageUp className="w-4 h-4 text-amber-600" />
              <span>قراءة من صورة باركود</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleImageFileScan(e)}
                className="hidden"
              />
            </label>
          </div>
        </form>

        {cameraError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-300 font-semibold">
            {cameraError}
          </div>
        )}

        {isCameraActive && (
          <div className="relative rounded-2xl overflow-hidden bg-black border border-stone-700">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full max-h-64 object-cover"
            />
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-44 h-44 border-2 border-amber-400 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
            </div>
          </div>
        )}

        {matchedOrder ? (
          <section className="atelier-card p-4 space-y-4">
            <SectionHeading
              title={`تم العثور على الطلب #${matchedOrder.orderNumber}`}
              subtitle={`${matchedOrder.clientName} · ${matchedOrder.garmentType}`}
              actions={
                <StatusBadge tone="emerald" size="xs">
                  {matchedStatusCfg?.label || matchedOrder.status}
                </StatusBadge>
              }
            />

            <StatStrip
              columnsClassName="grid-cols-2 sm:grid-cols-3"
              items={[
                { label: 'العميل', value: matchedOrder.clientName },
                { label: 'القماش', value: matchedOrder.fabricDetails },
                { label: 'التسليم', value: matchedOrder.deliveryDate, tone: 'amber' },
              ]}
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Eye className="w-4 h-4 text-amber-400" />}
                onClick={() => {
                  onClose();
                  onSelectOrder(matchedOrder);
                }}
              >
                عرض التفاصيل والتصميم
              </Button>

              {onOpenBarcodeModal && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<QrCode className="w-4 h-4" />}
                  onClick={() => {
                    onClose();
                    onOpenBarcodeModal(matchedOrder);
                  }}
                >
                  بطاقة الباركود
                </Button>
              )}

              {onUpdateOrderStatus && nextStatus && (
                <Button
                  type="button"
                  variant="success"
                  size="sm"
                  rightIcon={<ArrowLeft className="w-4 h-4" />}
                  onClick={() => {
                    onUpdateOrderStatus(matchedOrder.id, nextStatus);
                    setMatchedOrder({ ...matchedOrder, status: nextStatus });
                  }}
                >
                  نقل لـ {ORDER_STATUS_CONFIG[nextStatus]?.label || nextStatus}
                </Button>
              )}
            </div>
          </section>
        ) : lookupAttempted ? (
          <div className="p-4 rounded-2xl bg-[#F9F3E6] dark:bg-[#1B2B34] border border-[#C9B99B] dark:border-[#304750] text-center text-xs text-[#4F565B] dark:text-[#93A1AA]">
            لا يوجد طلب مطابق لقيمة المسح المدخلة في هذا المشغل.
          </div>
        ) : null}
      </div>
    </ModalShell>
  );
};
