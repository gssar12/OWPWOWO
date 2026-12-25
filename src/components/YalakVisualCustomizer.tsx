import React, { useCallback, useDeferredValue, useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { YalakDesignDetails, YalakMeasurements } from '../types';
import { getAllYalakModels } from '../data/yalakModels';
import { DEFAULT_YALAK_DESIGN, normalizeYalakDesign } from '../utils/yalakGeometry';
import { YalakPreviewStudio } from './YalakPreviewStudio';
import { YalakCustomizationControls } from './YalakCustomizationControls';
import { GarmentDesignSummary } from './design-options/GarmentDesignSummary';
import { StudioHistoryToolbar } from './design-options/CustomizationStudioShell';
import { SectionCard } from './ui/DesignSystem';

export interface YalakVisualCustomizerProps {
  value: YalakDesignDetails;
  onChange: (updated: YalakDesignDetails) => void;
  workshopId: string;
  measurements?: Partial<YalakMeasurements> | null;
}

export const YalakVisualCustomizer: React.FC<YalakVisualCustomizerProps> = ({
  value,
  onChange,
  workshopId,
  measurements = null,
}) => {
  const [localDesign, setLocalDesign] = useState<YalakDesignDetails>(() =>
    normalizeYalakDesign(value)
  );
  const [history, setHistory] = useState<YalakDesignDetails[]>(() => [
    normalizeYalakDesign(value),
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const historyIndexRef = useRef<number>(0);
  historyIndexRef.current = historyIndex;
  const [activeFace, setActiveFace] = useState<1 | 2>(1);
  const models = React.useMemo(() => getAllYalakModels(workshopId), [workshopId]);

  useEffect(() => {
    setLocalDesign(normalizeYalakDesign(value));
  }, [value]);

  const handleUpdate = useCallback(
    (nextRaw: YalakDesignDetails) => {
      const next = normalizeYalakDesign(nextRaw);
      setLocalDesign(next);
      onChange(next);
      const currentIdx = historyIndexRef.current;
      setHistory((prev) => {
        const sliced = prev.slice(0, currentIdx + 1);
        sliced.push(next);
        if (sliced.length > 30) sliced.shift();
        return sliced;
      });
      const nextIdx = Math.min(currentIdx + 1, 29);
      historyIndexRef.current = nextIdx;
      setHistoryIndex(nextIdx);
    },
    [onChange]
  );

  const handleUndo = () => {
    if (historyIndex <= 0) return;
    const targetIdx = historyIndex - 1;
    const st = history[targetIdx];
    if (st) {
      historyIndexRef.current = targetIdx;
      setHistoryIndex(targetIdx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleRedo = () => {
    if (historyIndex >= history.length - 1) return;
    const targetIdx = historyIndex + 1;
    const st = history[targetIdx];
    if (st) {
      historyIndexRef.current = targetIdx;
      setHistoryIndex(targetIdx);
      setLocalDesign(st);
      onChange(st);
    }
  };

  const handleReset = () => {
    const def = { ...DEFAULT_YALAK_DESIGN };
    setLocalDesign(def);
    setActiveFace(1);
    onChange(def);
    const currentIdx = historyIndexRef.current;
    setHistory((prev) => [...prev.slice(0, currentIdx + 1), def]);
    const nextIdx = currentIdx + 1;
    historyIndexRef.current = nextIdx;
    setHistoryIndex(nextIdx);
  };

  const handleLightingChange = useCallback(
    (mode: YalakDesignDetails['lighting']) => {
      handleUpdate({ ...localDesign, lighting: mode });
    },
    [localDesign, handleUpdate]
  );

  const deferredYalakDesign = useDeferredValue(localDesign);
  const deferredMeasurements = useDeferredValue(measurements);

  return (
    <div className="w-full select-text">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-4 space-y-3 studio-svg-stage">
          <YalakPreviewStudio
            yalakDesign={deferredYalakDesign}
            measurements={deferredMeasurements}
            activeFace={activeFace}
            onActiveFaceChange={setActiveFace}
            title="معاينة اليلق الرجالي (السديري)"
            subtitle="طبقة مستقلة فوق الثوب أو بمعاينة منفردة"
            onLightingChange={handleLightingChange}
          />
          <SectionCard padding="sm">
            <GarmentDesignSummary
              garment={{ type: 'yalak', design: deferredYalakDesign }}
              compact
            />
          </SectionCard>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <StudioHistoryToolbar
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleReset}
            endSlot={
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-[#93A1AA] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>تحديث فوري فوق الثوب أو منفرداً</span>
              </div>
            }
          />

          <SectionCard>
            <YalakCustomizationControls
              value={localDesign}
              onChange={handleUpdate}
              models={models}
              showModelAndColors={true}
              onActiveFaceHint={(f) => setActiveFace(f)}
            />
          </SectionCard>
        </div>
      </div>
    </div>
  );
};
