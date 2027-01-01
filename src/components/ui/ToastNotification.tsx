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
    duration: toast.duration ?? (toast.onAction ? 5500 : 2500)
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
    showToast({ type: 'error', title, message, duration: duration || 3600 }),
  warning: (title: string, message?: string, duration?: number) => 
    showToast({ type: 'warning', title, message, duration: duration || 3200 }),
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
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] md:bottom-5 left-3 right-auto sm:left-6 z-[9999] flex flex-col-reverse gap-2.5 w-[calc(100vw-24px)] max-w-[332px] sm:max-w-[356px] pointer-events-none no-print max-sm:[&>:nth-child(n+3)]:hidden"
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
  const remainingRef = React.useRef<number>(item.duration ?? 2500);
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
          border: 'border-[#264B53]/38 dark:border-[#345E67]/38',
          bg: 'bg-[#FBF6EB]/97 dark:bg-[#182831]/97',
          iconBg: 'bg-gradient-to-br from-[#264B53]/16 to-[#E08A3C]/10 text-[#264B53] border border-[#264B53]/22 dark:from-[#345E67]/20 dark:to-[#E08A3C]/12 dark:text-[#A9B7C0] dark:border-[#345E67]/28',
          progressBar: 'bg-gradient-to-l from-[#264B53]/70 to-[#E08A3C]/55 dark:from-[#345E67]/70 dark:to-[#F0A85E]/55',
          topLine: 'via-[#A9B7C0]/80',
          Icon: CheckCircle2,
        };
      case 'error':
        return {
          border: 'border-[#B94A58]/42 dark:border-[#E87E8B]/45',
          bg: 'bg-[#FFFCF5]/97 dark:bg-[#244951]/97',
          iconBg: 'bg-[#B94A58]/14 text-[#B94A58] dark:bg-[#E87E8B]/18 dark:text-[#F594A1]',
          progressBar: 'bg-[#B94A58]/65 dark:bg-[#E87E8B]/65',
          topLine: 'via-[#E87E8B]/75',
          Icon: AlertCircle,
        };
      case 'warning':
        return {
          border: 'border-[#E08A3C]/45 dark:border-[#E08A3C]/45',
          bg: 'bg-[#FFFCF5]/97 dark:bg-[#244951]/97',
          iconBg: 'bg-[#E08A3C]/15 text-[#A65C1B] dark:bg-[#E08A3C]/18 dark:text-[#F0A85E]',
          progressBar: 'bg-[#E08A3C]/65 dark:bg-[#E08A3C]/65',
          topLine: 'via-[#E08A3C]/80',
          Icon: AlertTriangle,
        };
      case 'info':
      default:
        return {
          border: 'border-[#D1BC8E] dark:border-[#345E67]',
          bg: 'bg-[#FFFCF5]/97 dark:bg-[#244951]/97',
          iconBg: 'bg-[#1E2B33]/12 text-[#1E2B33] dark:bg-[#1E2B33] dark:text-[#F0A85E]',
          progressBar: 'bg-[#1E2B33]/55 dark:bg-[#264B53]/60',
          topLine: 'via-[#E08A3C]/65',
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
      className={`toast-card-root pointer-events-auto relative overflow-hidden atelier-modal-elevation p-3 sm:p-3.5 rounded-2xl border md:backdrop-blur-md ${style.border} ${style.bg} flex items-start gap-2.5 ${
        isClosing ? 'toast-card-exit' : 'toast-card-enter'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-l from-transparent ${style.topLine} to-transparent`}
      />
      <div
        className={`atelier-medallion w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${style.iconBg} ${
          item.type === 'success' && !isClosing ? 'toast-success-icon-pop' : ''
        }`}
      >
        <IconComponent className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0 pt-0.5">
        <h4 className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5] leading-snug">
          {item.title}
        </h4>
        {item.message && (
          <p className="text-[11px] text-[#7A6B50] dark:text-[#A9B7C0] mt-0.5 leading-snug line-clamp-2">
            {item.message}
          </p>
        )}
        {item.actionLabel && item.onAction && (
          <div className="mt-1.5">
            <button
              type="button"
              onClick={handleActionClick}
              disabled={actionTriggered}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1E2B33] hover:bg-[#264B53] text-white text-[11px] font-black shadow-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-[#F0A85E]" />
              <span>{item.actionLabel}</span>
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleClose}
        aria-label="إغلاق التنبيه"
        className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#7A6B50] hover:text-[#1E2B33] dark:text-[#A9B7C0] dark:hover:text-white rounded-xl hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] active:scale-95 transition-colors cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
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

