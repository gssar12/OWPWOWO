import React from 'react';

interface PageTransitionProps {
  children: React.ReactNode;
  activeKey?: string;
  direction?: 'forward' | 'backward' | 'none';
  keepAlive?: boolean;
  className?: string;
}

export const PageTransition: React.FC<PageTransitionProps> = ({
  children,
  activeKey,
  direction = 'none',
  keepAlive = false,
  className = '',
}) => {
  return (
    <div
      key={keepAlive ? undefined : activeKey}
      data-direction={direction}
      className={`w-full overflow-x-clip ${keepAlive ? '' : 'page-transition-enter'} ${className}`}
    >
      {children}
    </div>
  );
};

export const AtelierTabSkeleton: React.FC = () => {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="جاري تحميل القسم"
      className="space-y-4 sm:space-y-5 w-full"
    >
      <span className="sr-only">جاري تحميل بيانات القسم، يرجى الانتظار...</span>
      {/* Header Skeleton */}
      <div className="atelier-stagger-1 bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] atelier-luxe-frame p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl atelier-shimmer shrink-0" />
          <div className="space-y-2">
            <div className="h-5 w-44 rounded-lg atelier-shimmer" />
            <div className="h-3.5 w-64 max-w-[60vw] rounded-lg atelier-shimmer" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-10 w-28 rounded-xl atelier-shimmer" />
          <div className="h-10 w-24 rounded-xl atelier-shimmer" />
        </div>
      </div>

      {/* KPI Strip Skeleton */}
      <div className="atelier-stagger-2 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] atelier-luxe-frame p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-20 rounded-md atelier-shimmer" />
              <div className="w-8 h-8 rounded-xl atelier-shimmer" />
            </div>
            <div className="h-7 w-16 rounded-lg atelier-shimmer" />
            <div className="h-3 w-24 rounded-md atelier-shimmer" />
          </div>
        ))}
      </div>

      {/* Content Rows Skeleton */}
      <div className="atelier-stagger-3 bg-[#F3EBD9] dark:bg-[#1B2B34] rounded-2xl border border-[#C9B99B] dark:border-[#304750] atelier-luxe-frame overflow-hidden divide-y divide-[#C9B99B] dark:divide-[#304750]">
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl atelier-shimmer shrink-0" />
              <div className="space-y-2 flex-1 max-w-md">
                <div className="h-4 w-48 max-w-full rounded-md atelier-shimmer" />
                <div className="h-3 w-64 max-w-full rounded-md atelier-shimmer" />
              </div>
            </div>
            <div className="h-8 w-20 rounded-xl atelier-shimmer shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const AtelierBlockSkeleton: React.FC<{
  heightClass?: string;
  className?: string;
  label?: string;
}> = ({ heightClass = 'h-48', className = '', label = 'جاري التحميل' }) => (
  <div
    aria-busy="true"
    aria-label={label}
    className={`w-full rounded-2xl border border-[#C9B99B] dark:border-[#304750] bg-[#F3EBD9] dark:bg-[#1B2B34] atelier-luxe-frame p-4 flex flex-col justify-between gap-3 ${heightClass} ${className}`}
  >
    <div className="flex items-center justify-between gap-3">
      <div className="h-4 w-32 rounded-lg atelier-shimmer" />
      <div className="h-6 w-16 rounded-lg atelier-shimmer" />
    </div>
    <div className="flex-1 rounded-xl atelier-shimmer" />
    <div className="flex items-center justify-between gap-3">
      <div className="h-3 w-24 rounded-md atelier-shimmer" />
      <div className="h-3 w-20 rounded-md atelier-shimmer" />
    </div>
  </div>
);

