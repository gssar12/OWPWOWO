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
      className="fixed inset-0 z-[130] bg-[#0A171D]/74 backdrop-blur-[4px] flex items-center justify-center p-4 modal-backdrop-animate select-text"
      dir="rtl"
    >
      <div className="fixed inset-0 -z-10" onClick={onCancel} aria-hidden="true" />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="relative overflow-hidden bg-[#F3EBD9] dark:bg-[#1B2B34] w-full max-w-sm rounded-3xl p-6 atelier-modal-elevation border border-[#C9B99B] dark:border-[#304750] space-y-4 text-center modal-content-animate"
        onClick={(e) => e.stopPropagation()}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 inset-x-10 h-[2px] bg-gradient-to-l from-transparent ${
            isDanger ? 'via-[#EE687B]/75' : 'via-[#E5944D]/80'
          } to-transparent`}
        />
        <button
          type="button"
          onClick={onCancel}
          className="absolute top-3 left-3 min-h-[44px] min-w-[44px] flex items-center justify-center text-[#666B6E] hover:text-[#171C20] dark:text-[#D0DBE2] dark:hover:text-white rounded-xl hover:bg-[#DDD0B8] dark:hover:bg-[#233742] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-[#CC7233]"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>

        <div
          className={`atelier-medallion w-12 h-12 rounded-2xl flex items-center justify-center mx-auto border ${
            isDanger
              ? 'bg-[#D83E53]/12 dark:bg-[#EE687B]/18 text-[#BD2B3F] dark:text-[#F594A1] border-[#D83E53]/35 dark:border-[#EE687B]/40'
              : 'bg-[#CC7233]/14 dark:bg-[#E5944D]/18 text-[#9E4F1B] dark:text-[#F0B173] border-[#CC7233]/35 dark:border-[#E5944D]/45'
          }`}
        >
          <AlertTriangle className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h4 id="confirm-dialog-title" className="font-black text-base text-[#171C20] dark:text-white">
            {title}
          </h4>
          <p id="confirm-dialog-desc" className="text-xs sm:text-sm text-[#4F565B] dark:text-[#D0DBE2] leading-relaxed">
            {description}
          </p>
        </div>

        <div className="flex items-center gap-2.5 pt-2">
          <Button
            variant="secondary"
            fullWidth
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={isDanger ? 'danger' : 'luxury'}
            fullWidth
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
