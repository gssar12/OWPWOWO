import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { playAtelierSound } from '../../utils/atelierAudio';
import { dispatchAtelierBurst } from '../../utils/transitionLogic';

export interface SelectOptionItem {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

export interface SelectProps {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  onValueChange?: (value: string) => void;
  options?: SelectOptionItem[];
  children?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  searchable?: boolean | 'auto';
  searchPlaceholder?: string;
  className?: string;
  menuClassName?: string;
  title?: string;
  'aria-label'?: string;
  'data-testid'?: string;
}

function flattenReactText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(flattenReactText).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return flattenReactText(node.props.children);
  }
  return '';
}

function extractOptionsFromChildren(
  children: React.ReactNode,
  currentGroup?: string
): SelectOptionItem[] {
  const result: SelectOptionItem[] = [];
  React.Children.forEach(children, (child) => {
    if (!child || typeof child === 'boolean') return;
    if (Array.isArray(child)) {
      result.push(...extractOptionsFromChildren(child, currentGroup));
      return;
    }
    if (!React.isValidElement(child)) return;

    const elProps = (child.props ?? {}) as {
      children?: React.ReactNode;
      label?: string;
      value?: string | number;
      disabled?: boolean;
    };

    if (child.type === React.Fragment) {
      result.push(...extractOptionsFromChildren(elProps.children, currentGroup));
      return;
    }

    if (child.type === 'optgroup') {
      const groupLabel = elProps.label ? String(elProps.label) : undefined;
      result.push(...extractOptionsFromChildren(elProps.children, groupLabel));
      return;
    }

    if (child.type === 'option') {
      const labelText = flattenReactText(elProps.children).trim();
      const rawVal =
        elProps.value !== undefined ? String(elProps.value) : labelText;
      result.push({
        value: rawVal,
        label: labelText || rawVal,
        disabled: Boolean(elProps.disabled),
        group: currentGroup,
      });
    }
  });
  return result;
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  openUp: boolean;
}

export const Select: React.FC<SelectProps> = ({
  id,
  name,
  value,
  defaultValue,
  onChange,
  onValueChange,
  options: optionsProp,
  children,
  placeholder,
  disabled = false,
  searchable = 'auto',
  searchPlaceholder = 'ابحث ضمن الخيارات...',
  className = '',
  menuClassName = '',
  title,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
}) => {
  const generatedId = useId();
  const listboxId = `${id || generatedId}-listbox`;

  const parsedOptions = useMemo(() => {
    if (optionsProp && optionsProp.length > 0) return optionsProp;
    return extractOptionsFromChildren(children);
  }, [optionsProp, children]);

  const isControlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() =>
    defaultValue !== undefined
      ? String(defaultValue)
      : parsedOptions[0]?.value ?? ''
  );

  const currentValue = isControlled ? String(value ?? '') : uncontrolledValue;

  const selectedOption = useMemo(
    () => parsedOptions.find((opt) => opt.value === currentValue),
    [parsedOptions, currentValue]
  );

  const displayLabel =
    selectedOption?.label ??
    placeholder ??
    (currentValue || parsedOptions[0]?.label || 'اختر...');

  const isPlaceholderShown = !selectedOption && Boolean(placeholder);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const showSearch =
    searchable === true || (searchable === 'auto' && parsedOptions.length >= 8);

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !showSearch) return parsedOptions;
    return parsedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.group && opt.group.toLowerCase().includes(q))
    );
  }, [parsedOptions, searchQuery, showSearch]);

  const computeMenuPosition = useCallback((): MenuPosition | null => {
    const btn = triggerRef.current;
    if (!btn || typeof window === 'undefined') return null;

    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;

    const minMenuWidth = Math.min(Math.max(rect.width, 195), vw - margin * 2);
    const width = Math.min(Math.max(rect.width, minMenuWidth), vw - margin * 2);

    // Align right edge in RTL, clamped safely inside viewport
    let left = rect.right - width;
    left = Math.max(margin, Math.min(left, vw - width - margin));

    const spaceBelow = vh - rect.bottom - margin - 6;
    const spaceAbove = rect.top - margin - 6;
    const estimatedHeight = Math.min(
      340,
      Math.max(96, parsedOptions.length * 42 + (showSearch ? 56 : 16))
    );

    const openUp = spaceBelow < Math.min(estimatedHeight, 230) && spaceAbove > spaceBelow;
    const availableSpace = openUp ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(150, Math.min(340, availableSpace));

    if (openUp) {
      return {
        bottom: vh - rect.top + 5,
        left,
        width,
        maxHeight,
        openUp: true,
      };
    }

    return {
      top: rect.bottom + 5,
      left,
      width,
      maxHeight,
      openUp: false,
    };
  }, [parsedOptions.length, showSearch]);

  const openMenu = useCallback(() => {
    if (disabled) return;
    playAtelierSound('softTap');
    const pos = computeMenuPosition();
    setMenuPos(pos);
    setSearchQuery('');
    const currentIdx = parsedOptions.findIndex((o) => o.value === currentValue && !o.disabled);
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : parsedOptions.findIndex((o) => !o.disabled));
    setIsOpen(true);
  }, [disabled, computeMenuPosition, parsedOptions, currentValue]);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
    setSearchQuery('');
  }, []);

  const commitValue = useCallback(
    (nextVal: string, clickCoords?: { x: number; y: number }) => {
      playAtelierSound('threadSnap');
      if (clickCoords) {
        dispatchAtelierBurst({ ...clickCoords, tone: 'gold', intensity: 'micro' });
      } else if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        dispatchAtelierBurst({
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          tone: 'gold',
          intensity: 'micro',
        });
      }
      if (!isControlled) {
        setUncontrolledValue(nextVal);
      }
      if (onValueChange) {
        onValueChange(nextVal);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: nextVal, name: name || '' },
          currentTarget: { value: nextVal, name: name || '' },
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      closeMenu();
      triggerRef.current?.focus();
    },
    [isControlled, onValueChange, onChange, name, closeMenu]
  );

  // Reposition on scroll / resize while open (passive + rAF coalesced for 60/120fps scroll)
  useEffect(() => {
    if (!isOpen) return;

    let rafId: number | null = null;
    const update = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const btn = triggerRef.current;
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight) {
          closeMenu();
          return;
        }
        setMenuPos(computeMenuPosition());
      });
    };

    window.addEventListener('resize', update, { passive: true });
    window.addEventListener('scroll', update, { capture: true, passive: true });
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, computeMenuPosition, closeMenu]);

  // Outside click & Escape handling
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (triggerRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      closeMenu();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeMenu();
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKey, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [isOpen, closeMenu]);

  // Focus desktop search box or scroll highlighted option into view
  useEffect(() => {
    if (!isOpen) return;
    if (showSearch && typeof window !== 'undefined' && window.innerWidth >= 768) {
      requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }));
    }
    const activeEl = optionRefs.current[highlightedIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, showSearch, highlightedIndex]);

  const moveHighlight = (delta: 1 | -1) => {
    if (filteredOptions.length === 0) return;
    let idx = highlightedIndex;
    for (let step = 0; step < filteredOptions.length; step++) {
      idx = (idx + delta + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[idx].disabled) {
        setHighlightedIndex(idx);
        return;
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveHighlight(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveHighlight(-1);
    } else if (e.key === 'Enter') {
      if (highlightedIndex >= 0 && filteredOptions[highlightedIndex] && !filteredOptions[highlightedIndex].disabled) {
        e.preventDefault();
        commitValue(filteredOptions[highlightedIndex].value);
      }
    } else if (e.key === 'Tab') {
      closeMenu();
    }
  };

  // Detect whether caller provided explicit visual styling or wants standard input styling
  const hasExplicitSurface =
    className.includes('kh-input') ||
    /(^|\s)bg-/.test(className) ||
    /(^|\s)border/.test(className);

  const defaultSurfaceClasses = hasExplicitSurface
    ? ''
    : 'w-full min-h-[42px] px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0B1518] border border-[#DECDA6] dark:border-[#345E67] text-xs font-bold text-[#1E2B33] dark:text-white shadow-[inset_0_1.5px_3px_rgba(20,30,38,0.055),0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.42)] hover:border-[#C4B395] hover:bg-[#FFFFFF] dark:hover:border-[#36545B] dark:hover:bg-[#0E1B1F]';

  // Group filtered options while preserving order
  const groupedRender = useMemo(() => {
    const blocks: Array<{ group?: string; items: Array<{ option: SelectOptionItem; flatIdx: number }> }> = [];
    filteredOptions.forEach((opt, idx) => {
      const lastBlock = blocks[blocks.length - 1];
      if (!lastBlock || lastBlock.group !== opt.group) {
        blocks.push({ group: opt.group, items: [{ option: opt, flatIdx: idx }] });
      } else {
        lastBlock.items.push({ option: opt, flatIdx: idx });
      }
    });
    return blocks;
  }, [filteredOptions]);

  const listMaxHeight = Math.max(110, (menuPos?.maxHeight ?? 300) - (showSearch ? 56 : 14));

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        title={title || (typeof displayLabel === 'string' ? displayLabel : undefined)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        data-testid={dataTestId}
        onClick={() => (isOpen ? closeMenu() : openMenu())}
        onKeyDown={handleKeyDown}
        className={`flex items-center justify-between gap-2 text-right cursor-pointer select-none transition-[border-color,background-color,box-shadow] duration-150 disabled:opacity-55 disabled:cursor-not-allowed ${defaultSurfaceClasses} ${className} ${
          isOpen
            ? '!border-[#E08A3C] dark:!border-[#F0A85E] ring-2 ring-[#E08A3C]/20 dark:ring-[#F0A85E]/24'
            : ''
        }`}
      >
        <span
          className={`truncate min-w-0 flex-1 leading-snug tabular-nums ${
            isPlaceholderShown
              ? 'text-[#7A6B50] dark:text-[#869EA6]'
              : ''
          }`}
        >
          {displayLabel}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[#7A6B50] dark:text-[#9CB2B9] transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#E08A3C] dark:text-[#F0A85E]' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen &&
        menuPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            dir="rtl"
            onKeyDown={handleKeyDown}
            style={{
              position: 'fixed',
              top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
              bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
              left: `${menuPos.left}px`,
              width: `${menuPos.width}px`,
              zIndex: 9999,
            }}
            className={`bg-[#FFFFFF]/[0.99] dark:bg-[#244951]/[0.99] md:bg-[#FFFFFF]/98 md:dark:bg-[#244951]/98 md:backdrop-blur-md border border-[#DECDA6] dark:border-[#2C454C] rounded-2xl atelier-modal-elevation p-1.5 animate-in fade-in ${
              menuPos.openUp ? 'slide-in-from-bottom-1' : 'slide-in-from-top-1'
            } ${menuClassName}`}
          >
            {showSearch && (
              <div className="p-1 pb-1.5 mb-1 border-b border-[#EAE2D2] dark:border-[#22373D]">
                <div className="group relative">
                  <Search className="w-3.5 h-3.5 text-[#7A6B50] dark:text-[#869EA6] group-focus-within:text-[#E08A3C] dark:group-focus-within:text-[#F0A85E] transition-colors absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setHighlightedIndex(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full min-h-[34px] pr-8 pl-7 py-1 rounded-xl bg-[#FAF8F3] dark:bg-[#0B1518] border border-[#DECDA6] dark:border-[#345E67] text-xs font-medium text-[#1E2B33] dark:text-white placeholder:text-[#7A6B50] dark:placeholder:text-[#869EA6] focus:outline-none focus:border-[#E08A3C] dark:focus:border-[#F0A85E]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="absolute left-1.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#7A6B50] hover:text-[#1E2B33] dark:text-[#9CB2B9] dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div
              style={{ maxHeight: `${listMaxHeight}px` }}
              className="overflow-y-auto overscroll-contain space-y-0.5 pr-0.5"
            >
              {groupedRender.length === 0 ? (
                <div className="py-5 px-3 text-center text-xs font-semibold text-[#7A6B50] dark:text-[#9CB2B9]">
                  لا توجد خيارات مطابقة
                </div>
              ) : (
                groupedRender.map((block, blockIdx) => (
                  <div key={`${block.group || 'root'}-${blockIdx}`} className="space-y-0.5">
                    {block.group && (
                      <div className="px-2.5 pt-2 pb-1 text-[11px] font-black text-[#7A6B50] dark:text-[#9CB2B9]">
                        {block.group}
                      </div>
                    )}
                    {block.items.map(({ option, flatIdx }) => {
                      const isSelected = option.value === currentValue;
                      const isHighlighted = flatIdx === highlightedIndex;
                      return (
                        <button
                          key={`${option.value}-${flatIdx}`}
                          ref={(el) => {
                            optionRefs.current[flatIdx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          disabled={option.disabled}
                          onMouseEnter={() => {
                            if (!option.disabled) setHighlightedIndex(flatIdx);
                          }}
                          onClick={(e) => {
                            if (!option.disabled) {
                              const rect = e.currentTarget.getBoundingClientRect();
                              const x = e.clientX > 0 ? e.clientX : rect.left + rect.width / 2;
                              const y = e.clientY > 0 ? e.clientY : rect.top + rect.height / 2;
                              commitValue(option.value, { x, y });
                            }
                          }}
                          className={`w-full min-h-[38px] px-3 py-2 rounded-xl text-right text-xs sm:text-[13px] flex items-center justify-between gap-2.5 transition-colors duration-100 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            isSelected
                              ? isHighlighted
                                ? 'bg-[#1E2B33]/14 dark:bg-[#E08A3C]/24 text-[#1E2B33] dark:text-[#F0D395] font-black'
                                : 'bg-[#1E2B33]/9 dark:bg-[#E08A3C]/16 text-[#1E2B33] dark:text-[#F0D395] font-black'
                              : isHighlighted
                              ? 'bg-[#FBF3E2] dark:bg-[#1D3238] text-[#1E2B33] dark:text-white font-semibold'
                              : 'text-[#1E2B33] dark:text-[#DCE8EC] hover:bg-[#FBF3E2] dark:hover:bg-[#1D3238] font-medium'
                          }`}
                        >
                          <span className="flex-1 min-w-0 leading-snug break-words tabular-nums">
                            {option.label}
                          </span>
                          {isSelected && (
                            <Check
                              className="w-4 h-4 shrink-0 text-[#E08A3C] dark:text-[#F0A85E] stroke-[2.5]"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
