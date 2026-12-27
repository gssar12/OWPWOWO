import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './DesignSystem';

interface ConfirmDialogModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning';
  emphasizeCancel?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialogModal: React.FC<ConfirmDialogModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'تأكيد',
  cancelLabel = 'تراجع',
  variant = 'danger',
  emphasizeCancel = false,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  const isDanger = variant === 'danger';

  const modalContent = (
    <div
      className="fixed inset-0 z-[130] bg-[#141E26]/74 backdrop-blur-[4px] flex items-center justify-center p-4 modal-backdrop-animate select-text"
      dir="rtl"
    >
      <div className="fixed inset-0 -z-10" onClick={onCancel} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="relative overflow-hidden bg-[#F0E2C6] dark:bg-[#1B2B34] w-full max-w-sm rounded-3xl p-6 atelier-modal-elevation border border-[#D1BC8E] dark:border-[#345E67] space-y-4 text-center modal-content-animate"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 inset-x-10 h-[2px] bg-gradient-to-l from-transparent ${
            isDanger ? 'via-[#E87E8B]/75' : 'via-[#E08A3C]/80'
          } to-transparent`}
        />
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-3 left-3 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#7A6B50] hover:text-[#1E2B33] dark:text-[#F2F4F5] dark:hover:text-white rounded-xl hover:bg-[#DDD0B8] dark:hover:bg-[#233742] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E08A3C]"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>

        <div
          className={`atelier-medallion w-12 h-12 rounded-2xl flex items-center justify-center mx-auto border ${
            isDanger
              ? 'bg-[#B94A58]/12 dark:bg-[#E87E8B]/18 text-[#B94A58] dark:text-[#F594A1] border-[#B94A58]/35 dark:border-[#E87E8B]/40'
              : 'bg-[#E08A3C]/14 dark:bg-[#E08A3C]/18 text-[#A65C1B] dark:text-[#F0A85E] border-[#E08A3C]/35 dark:border-[#E08A3C]/45'
          }`}
        >
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h4 id="confirm-dialog-title" className="font-black text-base text-[#1E2B33] dark:text-white">
            {title}
          </h4>
          <p id="confirm-dialog-desc" className="text-xs sm:text-sm text-[#7A6B50] dark:text-[#F2F4F5] leading-relaxed">
            {description}
          </p>
        </div>

        <div className="flex items-center gap-2.5 pt-2">
          <Button
            variant={emphasizeCancel ? 'primary' : 'secondary'}
            fullWidth
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={emphasizeCancel ? 'outline' : isDanger ? 'danger' : 'luxury'}
            fullWidth
            className={
              emphasizeCancel
                ? '!border-rose-300 dark:!border-rose-400/45 !text-rose-700 dark:!text-rose-300 !bg-transparent hover:!bg-rose-500/10'
                : undefined
            }
            onClick={() => {
              onConfirm();
              onCancel();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
