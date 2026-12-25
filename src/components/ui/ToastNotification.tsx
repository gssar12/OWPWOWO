import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X, RotateCcw } from 'lucide-react';

import { playAtelierSound } from '../../utils/atelierAudio';
import { reportSmartUiError } from '../../utils/smartUiContext';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  duration?: number;
  actionLabel?: string;
  onAction?: () => void;
}

// Global Toast event bus for zero-coupling, reliable triggers anywhere in the app
type ToastListener = (toast: ToastItem) => void;
const listeners = new Set<ToastListener>();

export const showToast = (toast: Omit<ToastItem, 'id'>) => {
  const item: ToastItem = {
    ...toast,
    id: `toast-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    duration: toast.duration ?? (toast.onAction ? 5500 : 3500)
  };

  if (item.type === 'error') {
    reportSmartUiError('toast', item.message ? `${item.title}: ${item.message}` : item.title);
  }
  
  try {
    if (item.type === 'success') {
      playAtelierSound('cash');
    } else if (item.type === 'error' || item.type === 'warning') {
      playAtelierSound('bell');
    } else {
      playAtelierSound('pop');
    }
  } catch {
    // silent
  }

  listeners.forEach(fn => fn(item));
};

export const toast = {
  success: (title: string, message?: string, duration?: number) => 
    showToast({ type: 'success', title, message, duration }),
  error: (title: string, message?: string, duration?: number) => 
    showToast({ type: 'error', title, message, duration: duration || 4500 }),
  warning: (title: string, message?: string, duration?: number) => 
    showToast({ type: 'warning', title, message, duration: duration || 4000 }),
  info: (title: string, message?: string, duration?: number) => 
    showToast({ type: 'info', title, message, duration }),
  undo: (title: string, message: string, onUndo: () => void, actionLabel = 'تراجع فوري', duration = 5500) =>
    showToast({ type: 'warning', title, message, actionLabel, onAction: onUndo, duration }),
};

export const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handler: ToastListener = (newToast) => {
      setToasts(prev => [newToast, ...prev.slice(0, 3)]); // Keep max 4 visible
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  if (toasts.length === 0) return null;

  return (
    <aside 
      aria-live="polite" 
      aria-atomic="true"
      className="fixed top-14 sm:top-20 left-3 right-3 sm:right-auto sm:left-6 z-[9999] flex flex-col gap-2 sm:gap-2.5 max-w-sm pointer-events-none no-print max-sm:[&>:nth-child(n+3)]:hidden"
    >
      {toasts.map((item) => (
        <ToastCard key={item.id} item={item} onDismiss={() => removeToast(item.id)} />
      ))}
    </aside>
  );
};

interface ToastCardProps {
  item: ToastItem;
  onDismiss: () => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ item, onDismiss }) => {
  const [isClosing, setIsClosing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [actionTriggered, setActionTriggered] = useState(false);
  const remainingRef = React.useRef<number>(item.duration ?? 3500);
  const startedAtRef = React.useRef<number>(Date.now());

  const handleClose = useCallback(() => {
    setIsClosing(true);
    setTimeout(() => {
      onDismiss();
    }, 180);
  }, [onDismiss]);

  useEffect(() => {
    if (!item.duration || isClosing || isPaused) return;
    startedAtRef.current = Date.now();
    const timer = setTimeout(() => {
      handleClose();
    }, Math.max(0, remainingRef.current));
    return () => {
      clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAtRef.current));
    };
  }, [item.duration, isClosing, isPaused, handleClose]);

  const handleActionClick = () => {
    if (actionTriggered || !item.onAction) return;
    setActionTriggered(true);
    try {
      item.onAction();
    } finally {
      handleClose();
    }
  };

  const getStyle = () => {
    switch (item.type) {
      case 'success':
        return {
          border: 'border-[#1F8F5A]/38 dark:border-[#4CD493]/38',
          bg: 'bg-[#FBF6EB]/97 dark:bg-[#182831]/97',
          iconBg: 'bg-gradient-to-br from-[#1F8F5A]/16 to-[#CC7233]/10 text-[#177247] border border-[#1F8F5A]/22 dark:from-[#4CD493]/20 dark:to-[#E5944D]/12 dark:text-[#4CD493] dark:border-[#4CD493]/28',
          progressBar: 'bg-gradient-to-l from-[#1F8F5A]/70 to-[#CC7233]/55 dark:from-[#4CD493]/70 dark:to-[#F0B173]/55',
          topLine: 'via-[#4CD493]/80',
          Icon: CheckCircle2,
        };
      case 'error':
        return {
          border: 'border-[#D83E53]/42 dark:border-[#EE687B]/45',
          bg: 'bg-[#F3EBD9]/96 dark:bg-[#1B2B34]/96',
          iconBg: 'bg-[#D83E53]/14 text-[#BD2B3F] dark:bg-[#EE687B]/18 dark:text-[#F594A1]',
          progressBar: 'bg-[#D83E53]/65 dark:bg-[#EE687B]/65',
          topLine: 'via-[#EE687B]/75',
          Icon: AlertCircle,
        };
      case 'warning':
        return {
          border: 'border-[#CC7233]/45 dark:border-[#E5944D]/45',
          bg: 'bg-[#F3EBD9]/96 dark:bg-[#1B2B34]/96',
          iconBg: 'bg-[#CC7233]/15 text-[#9E4F1B] dark:bg-[#E5944D]/18 dark:text-[#F0B173]',
          progressBar: 'bg-[#CC7233]/65 dark:bg-[#E5944D]/65',
          topLine: 'via-[#E5944D]/80',
          Icon: AlertTriangle,
        };
      case 'info':
      default:
        return {
          border: 'border-[#C9B99B] dark:border-[#364F59]',
          bg: 'bg-[#F3EBD9]/96 dark:bg-[#1B2B34]/96',
          iconBg: 'bg-[#154A52]/12 text-[#154A52] dark:bg-[#154A52] dark:text-[#F0B173]',
          progressBar: 'bg-[#154A52]/55 dark:bg-[#52BFC9]/60',
          topLine: 'via-[#E5944D]/65',
          Icon: Info,
        };
    }
  };

  const style = getStyle();
  const IconComponent = style.Icon;

  return (
    <div
      role="alert"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={`toast-card-root pointer-events-auto relative overflow-hidden atelier-modal-elevation p-2.5 sm:p-4 rounded-2xl border md:backdrop-blur-md ${style.border} ${style.bg} flex items-start gap-2.5 sm:gap-3 ${
        isClosing ? 'toast-card-exit' : 'toast-card-enter'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-l from-transparent ${style.topLine} to-transparent`}
      />
      <div
        className={`atelier-medallion w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 ${style.iconBg} ${
          item.type === 'success' && !isClosing ? 'toast-success-icon-pop' : ''
        }`}
      >
        <IconComponent className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
      </div>

      <div className="flex-1 min-w-0 pt-0.5">
        <h4 className="text-xs sm:text-sm font-black text-[#171C20] dark:text-white leading-snug">
          {item.title}
        </h4>
        {item.message && (
          <p className="text-[11px] sm:text-xs text-[#4F565B] dark:text-[#D0DBE2] mt-0.5 leading-relaxed">
            {item.message}
          </p>
        )}
        {item.actionLabel && item.onAction && (
          <div className="mt-2">
            <button
              type="button"
              onClick={handleActionClick}
              disabled={actionTriggered}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#154A52] hover:bg-[#103940] text-white text-xs font-black shadow-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#F0B173]" />
              <span>{item.actionLabel}</span>
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleClose}
        aria-label="إغلاق التنبيه"
        className="min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-[32px] flex items-center justify-center text-[#52585D] hover:text-[#171C20] dark:text-[#D0DBE2] dark:hover:text-white rounded-lg hover:bg-[#DDD0B8] dark:hover:bg-[#233742] transition-colors cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" />
      </button>

      {item.duration && !isClosing && (
        <div
          aria-hidden="true"
          style={{ animationDuration: `${item.duration}ms` }}
          className={`toast-progress-bar absolute bottom-0 inset-x-0 h-[2.5px] ${style.progressBar}`}
        />
      )}
    </div>
  );
};

