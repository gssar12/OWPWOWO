import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pipette, X } from 'lucide-react';

export interface AtelierColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  disabled?: boolean;
  label?: string;
  variant?: 'button' | 'swatch';
  size?: 'sm' | 'md';
  showHex?: boolean;
  colorName?: string;
  onColorNameChange?: (name: string) => void;
  colorNamePlaceholder?: string;
  ariaLabel?: string;
  title?: string;
  className?: string;
}

const TAILORING_QUICK_SHADES: Array<{ hex: string; name: string }> = [
  { hex: '#FFFFFF', name: 'أبيض ناصع' },
  { hex: '#F6F1E3', name: 'سكري دافئ' },
  { hex: '#E8D8B9', name: 'بيج كلاسيك' },
  { hex: '#C6B091', name: 'رملي ناعم' },
  { hex: '#94A3B8', name: 'رمادي فاتح' },
  { hex: '#475569', name: 'رمادي دخاني' },
  { hex: '#1B365D', name: 'كحلي ملكي' },
  { hex: '#264653', name: 'بترولي داكن' },
  { hex: '#2F4F3E', name: 'زيتي فاخر' },
  { hex: '#6B1D2F', name: 'عنابي ملكي' },
  { hex: '#4A3123', name: 'بني شوكولاتة' },
  { hex: '#111820', name: 'أسود ملكي' },
];

function normalizeHex(input: string, fallback = '#FFFFFF'): string {
  const raw = (input || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return (
      '#' +
      raw
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    return `#${raw.toUpperCase()}`;
  }
  return fallback;
}

function hexToHsv(hexInput: string): { h: number; s: number; v: number } {
  const hex = normalizeHex(hexInput, '#FFFFFF');
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : Math.round((d / max) * 100);
  const v = Math.round(max * 100);
  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const vv = Math.max(0, Math.min(100, v)) / 100;

  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) {
    r = c;
    g = x;
  } else if (hh < 120) {
    r = x;
    g = c;
  } else if (hh < 180) {
    g = c;
    b = x;
  } else if (hh < 240) {
    g = x;
    b = c;
  } else if (hh < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function isLightColor(hexInput: string): boolean {
  const hex = normalizeHex(hexInput, '#FFFFFF');
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}

export const AtelierColorPicker: React.FC<AtelierColorPickerProps> = ({
  value,
  onChange,
  disabled = false,
  label = 'لون مخصص',
  variant = 'button',
  size = 'md',
  showHex = false,
  colorName,
  onColorNameChange,
  ariaLabel,
  title,
  className = '',
}) => {
  const safeHex = normalizeHex(value, '#FFFFFF');
  const [isOpen, setIsOpen] = useState(false);
  const [hsv, setHsv] = useState<{ h: number; s: number; v: number }>(() => hexToHsv(safeHex));
  const [hexDraft, setHexDraft] = useState<string>(safeHex.replace('#', ''));

  const svFieldRef = useRef<HTMLDivElement>(null);
  const hueTrackRef = useRef<HTMLDivElement>(null);
  const activeDragRef = useRef<'sv' | 'hue' | null>(null);
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;

  // Sync incoming external color prop when not actively dragging
  useEffect(() => {
    if (activeDragRef.current) return;
    setHexDraft(safeHex.replace('#', ''));
    const currentFromHsv = hsvToHex(hsvRef.current.h, hsvRef.current.s, hsvRef.current.v);
    if (currentFromHsv !== safeHex) {
      const parsed = hexToHsv(safeHex);
      setHsv((prev) => ({
        h: parsed.s === 0 ? prev.h : parsed.h,
        s: parsed.s,
        v: parsed.v,
      }));
    }
  }, [safeHex]);

  // Close cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const commitHsv = useCallback(
    (nextHsv: { h: number; s: number; v: number }) => {
      hsvRef.current = nextHsv;
      setHsv(nextHsv);
      const nextHex = hsvToHex(nextHsv.h, nextHsv.s, nextHsv.v);
      setHexDraft(nextHex.replace('#', ''));
      onChange(nextHex);
    },
    [onChange]
  );

  const updateSvFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const field = svFieldRef.current;
      if (!field) return;
      const rect = field.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const ratioX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ratioY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      commitHsv({
        h: hsvRef.current.h,
        s: Math.round(ratioX * 100),
        v: Math.round((1 - ratioY) * 100),
      });
    },
    [commitHsv]
  );

  const updateHueFromPointer = useCallback(
    (clientX: number) => {
      const track = hueTrackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      commitHsv({
        h: Math.round(ratio * 360),
        s: hsvRef.current.s,
        v: hsvRef.current.v,
      });
    },
    [commitHsv]
  );

  const handleSvPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activeDragRef.current = 'sv';
    e.currentTarget.setPointerCapture(e.pointerId);
    updateSvFromPointer(e.clientX, e.clientY);
  };

  const handleSvPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeDragRef.current !== 'sv') return;
    e.preventDefault();
    updateSvFromPointer(e.clientX, e.clientY);
  };

  const handleHuePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    activeDragRef.current = 'hue';
    e.currentTarget.setPointerCapture(e.pointerId);
    updateHueFromPointer(e.clientX);
  };

  const handleHuePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeDragRef.current !== 'hue') return;
    e.preventDefault();
    updateHueFromPointer(e.clientX);
  };

  const handlePointerRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeDragRef.current) {
      activeDragRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }
    }
  };

  const pureHueHex = hsvToHex(hsv.h, 100, 100);
  const lightIndicator = isLightColor(safeHex);

  const triggerNode =
    variant === 'swatch' ? (
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) setIsOpen(true);
        }}
        aria-label={ariaLabel || label}
        title={title || label}
        className={`group relative inline-flex items-center justify-center rounded-xl border border-[#C9B99B] dark:border-[#3E5358] bg-white dark:bg-[#192830] hover:border-[#CC7233] dark:hover:border-[#E5944D] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs shrink-0 ${
          size === 'sm' ? 'w-9 h-9 p-1' : 'w-11 h-11 p-1'
        } ${className}`}
      >
        <span
          className="w-full h-full rounded-lg border border-black/15 dark:border-white/15 flex items-center justify-center"
          style={{ backgroundColor: safeHex }}
        >
          <Pipette
            className={`w-3.5 h-3.5 opacity-75 group-hover:opacity-100 transition-opacity ${
              lightIndicator ? 'text-stone-700' : 'text-white'
            }`}
          />
        </span>
      </button>
    ) : (
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) setIsOpen(true);
        }}
        aria-label={ariaLabel || label}
        title={title || label}
        className={`inline-flex items-center gap-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 bg-[#FAF7F0] dark:bg-[#14222A] border-[#C9B99B]/90 dark:border-[#364F59] hover:border-[#CC7233] text-[#171C20] dark:text-[#E5EDF2] shadow-2xs ${
          size === 'sm' ? 'px-2.5 min-h-[36px] text-[11px]' : 'px-3 min-h-[40px] text-xs'
        } ${className}`}
      >
        <span
          className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25 shrink-0"
          style={{ backgroundColor: safeHex }}
        />
        <span className="font-black">{label}</span>
        {showHex && (
          <span
            dir="ltr"
            className="text-[10px] font-mono font-bold text-[#626B73] dark:text-[#9DB0BA] tabular-nums w-[54px] text-center"
          >
            {safeHex}
          </span>
        )}
      </button>
    );

  // Rock-solid centered dialog — never jumps, shifts, or chases scroll
  const dialogNode =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-label={label}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setIsOpen(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-[#0A171D]/45 backdrop-blur-[2px]"
          >
            <div
              onMouseDown={(e) => e.stopPropagation()}
              className="w-full max-w-[332px] rounded-2xl border border-[#C9B99B] dark:border-[#364F59] bg-[#FAF7F0] dark:bg-[#16242C] shadow-2xl overflow-hidden"
            >
              {/* 1. Clean Header */}
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#E5D9C3] dark:border-[#263A44] bg-[#F3EBD9]/75 dark:bg-[#111D24]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-7 h-7 rounded-xl border border-black/20 dark:border-white/20 shrink-0 shadow-xs"
                    style={{ backgroundColor: safeHex }}
                  />
                  <div className="min-w-0">
                    <h3 className="text-xs font-black text-[#111820] dark:text-white leading-tight truncate">
                      {label}
                    </h3>
                    <span
                      dir="ltr"
                      className="block text-[11px] font-mono font-bold text-[#626B73] dark:text-[#9DB0BA] tabular-nums leading-tight mt-0.5"
                    >
                      {safeHex}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="إغلاق"
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-[#525E68] hover:text-[#111820] dark:text-[#9DB0BA] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 2. Organized Picker Body */}
              <div className="p-4 space-y-4">
                {/* 2D Color Field */}
                <div className="space-y-3">
                  <div
                    ref={svFieldRef}
                    dir="ltr"
                    onPointerDown={handleSvPointerDown}
                    onPointerMove={handleSvPointerMove}
                    onPointerUp={handlePointerRelease}
                    onPointerCancel={handlePointerRelease}
                    className="relative w-full h-36 rounded-xl overflow-hidden cursor-crosshair border border-black/15 dark:border-white/15 touch-none select-none"
                    style={{
                      backgroundColor: pureHueHex,
                      backgroundImage:
                        'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,31,0.8)]"
                      style={{
                        left: `${hsv.s}%`,
                        top: `${100 - hsv.v}%`,
                        backgroundColor: safeHex,
                      }}
                    />
                  </div>

                  {/* Smooth Hue Slider */}
                  <div
                    ref={hueTrackRef}
                    dir="ltr"
                    onPointerDown={handleHuePointerDown}
                    onPointerMove={handleHuePointerMove}
                    onPointerUp={handlePointerRelease}
                    onPointerCancel={handlePointerRelease}
                    className="relative w-full h-4 rounded-full cursor-pointer touch-none select-none border border-black/15 dark:border-white/15"
                    style={{
                      background:
                        'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
                    }}
                  >
                    <div
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 -ml-2.5 w-5 h-5 rounded-full bg-white border-2 border-[#111820] shadow-md"
                      style={{ left: `${Math.min(100, Math.max(0, (hsv.h / 360) * 100))}%` }}
                    />
                  </div>
                </div>

                {/* Curated 6×2 Tailoring Shades */}
                <div className="space-y-2">
                  <span className="block text-[11px] font-bold text-[#525E68] dark:text-[#9DB0BA]">
                    درجات سريعة
                  </span>
                  <div className="grid grid-cols-6 gap-2">
                    {TAILORING_QUICK_SHADES.map((shade) => {
                      const selected = safeHex === shade.hex;
                      const shadeLight = isLightColor(shade.hex);
                      return (
                        <button
                          key={shade.hex}
                          type="button"
                          title={shade.name}
                          aria-label={shade.name}
                          onClick={() => {
                            const parsed = hexToHsv(shade.hex);
                            hsvRef.current = parsed;
                            setHsv(parsed);
                            setHexDraft(shade.hex.replace('#', ''));
                            onChange(shade.hex);
                            if (onColorNameChange && (!colorName || colorName === 'لون مخصص')) {
                              onColorNameChange(shade.name);
                            }
                          }}
                          className={`h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                            selected
                              ? 'ring-2 ring-[#CC7233] ring-offset-2 ring-offset-[#FAF7F0] dark:ring-offset-[#16242C] border-stone-600'
                              : 'border-black/15 dark:border-white/15 hover:border-[#CC7233]'
                          }`}
                          style={{ backgroundColor: shade.hex }}
                        >
                          {selected && (
                            <Check
                              className={`w-3.5 h-3.5 stroke-[2.75] ${
                                shadeLight ? 'text-stone-900' : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. Clean Footer: Hex Input + Confirm Button */}
              <div className="flex items-center gap-2.5 px-4 py-3 border-t border-[#E5D9C3] dark:border-[#263A44] bg-[#F3EBD9]/55 dark:bg-[#111D24]">
                <div
                  dir="ltr"
                  className="flex items-center flex-1 bg-white dark:bg-[#0C161D] border border-[#CFDCE4] dark:border-[#304750] rounded-xl px-3 h-10 focus-within:border-[#CC7233]"
                >
                  <span className="text-xs font-mono font-bold text-[#626B73] dark:text-[#9DB0BA] select-none mr-1">
                    #
                  </span>
                  <input
                    type="text"
                    maxLength={6}
                    aria-label="كود اللون Hex"
                    value={hexDraft}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/[^0-9A-Fa-f]/g, '').toUpperCase();
                      setHexDraft(clean);
                      if (clean.length === 6 || clean.length === 3) {
                        const full = normalizeHex(clean, safeHex);
                        const parsed = hexToHsv(full);
                        hsvRef.current = parsed;
                        setHsv(parsed);
                        onChange(full);
                      }
                    }}
                    className="w-full text-xs font-mono font-black text-[#111820] dark:text-white bg-transparent outline-none uppercase tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="h-10 px-5 rounded-xl bg-[#154A52] hover:bg-[#103940] text-white text-xs font-black transition-colors cursor-pointer shrink-0"
                >
                  تم
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {triggerNode}
      {dialogNode}
    </>
  );
};
