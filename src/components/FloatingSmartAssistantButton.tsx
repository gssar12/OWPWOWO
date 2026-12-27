import React, { useSyncExternalStore } from 'react';
import { Play, X, Sparkles } from 'lucide-react';
import { GuideWorkflowDefinition } from '../utils/smartGuideRegistry';
import { getSmartUiContextSnapshot, subscribeSmartUiContext } from '../utils/smartUiContext';

interface FloatingSmartAssistantButtonProps {
  visible: boolean;
  onOpenAssistant: () => void;
  pausedWorkflow?: GuideWorkflowDefinition | null;
  pausedStepIndex?: number;
  onResumePausedGuide?: () => void;
  onDismissPausedGuide?: () => void;
  hasRecentError?: boolean;
}

export const FloatingSmartAssistantButton: React.FC<
  FloatingSmartAssistantButtonProps
> = ({
  visible,
  onOpenAssistant,
  pausedWorkflow,
  pausedStepIndex = 0,
  onResumePausedGuide,
  onDismissPausedGuide,
  hasRecentError,
}) => {
  const smartUiSnapshot = useSyncExternalStore(
    subscribeSmartUiContext,
    getSmartUiContextSnapshot,
    getSmartUiContextSnapshot
  );
  const resolvedHasRecentError = hasRecentError ?? Boolean(smartUiSnapshot.lastError);

  if (!visible) return null;

  return (
    <div
      dir="rtl"
      className="fixed bottom-4 left-4 z-40 flex flex-col items-end gap-2 pointer-events-none pb-[env(safe-area-inset-bottom)]"
    >
      {/* Compact Paused Interactive Tour Resume Pill */}
      {pausedWorkflow && onResumePausedGuide && (
        <div className="pointer-events-auto flex items-center gap-1.5 p-1.5 pr-3 rounded-2xl bg-[#1E2B33]/98 dark:bg-[#162730]/98 text-white border border-[#E08A3C]/65 shadow-xl max-w-[280px]">
          <button
            type="button"
            onClick={onResumePausedGuide}
            className="flex items-center gap-2 min-w-0 text-right cursor-pointer group"
            title={`استكمال الجولة: ${pausedWorkflow.title}`}
          >
            <span className="w-6 h-6 rounded-lg bg-[#C4A265] text-[#1E2B33] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Play className="w-3.5 h-3.5 fill-current" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-black text-[#F0A85E] truncate">
                متابعة الإرشاد ({pausedStepIndex + 1}/{pausedWorkflow.steps.length})
              </div>
              <div className="text-[10px] text-[#DCE5EC] truncate">
                {pausedWorkflow.title}
              </div>
            </div>
          </button>

          {onDismissPausedGuide && (
            <button
              type="button"
              onClick={onDismissPausedGuide}
              aria-label="إغلاق الجولة المحفوظة"
              title="إلغاء الجولة"
              className="w-6 h-6 rounded-lg hover:bg-white/15 text-[#93A1AA] hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Unobtrusive Floating Smart Assistant Launcher */}
      <button
        type="button"
        id="btn-floating-smart-assistant"
        onClick={onOpenAssistant}
        title="مساعد غُرزة الذكي — اسأل أو ابدأ إرشاداً خطوة بخطوة"
        aria-label="مساعد غُرزة الذكي"
        className="pointer-events-auto group relative h-12 px-3.5 sm:px-4 rounded-2xl bg-gradient-to-br from-[#141E26] via-[#1E2B33] to-[#264B53] text-white border border-[#E08A3C]/65 shadow-[0_10px_28px_rgba(4,36,28,0.34)] hover:shadow-[0_14px_34px_rgba(224,138,60,0.28)] hover:border-[#F0A85E] flex items-center gap-2 transition-all duration-150 active:scale-95 cursor-pointer"
      >
        <span className="w-7 h-7 rounded-xl bg-[#E08A3C]/20 border border-[#E08A3C]/55 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          <Sparkles className="w-4 h-4 text-[#F0A85E]" />
        </span>
        <span className="hidden sm:inline text-xs font-black tracking-tight text-white">
          مساعد غُرزة
        </span>
        {resolvedHasRecentError && (
          <span
            aria-label="تنبيه خطأ متاح للمساعدة"
            className="w-2.5 h-2.5 rounded-full bg-[#B94A58] ring-2 ring-[#141E26] shrink-0"
          />
        )}
      </button>
    </div>
  );
};
