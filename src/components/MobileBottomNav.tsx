import React from 'react';
import { LayoutDashboard, ClipboardList, Users, Menu, Plus } from 'lucide-react';
import { AppTab } from '../types';
import { playAtelierSound } from '../utils/atelierAudio';
import { dispatchAtelierBurst } from '../utils/transitionLogic';
import { preloadModal, preloadTabChunk } from '../utils/modalPreloader';

interface MobileBottomNavProps {
  activeTab: AppTab;
  onNavigateTab: (tab: AppTab) => void;
  onOpenNewOrder: () => void;
  urgentOrdersCount?: number;
}

function getTapCoords(e: React.MouseEvent<HTMLButtonElement>): { x: number; y: number } {
  if (e.clientX > 0 || e.clientY > 0) {
    return { x: e.clientX, y: e.clientY };
  }
  const rect = e.currentTarget.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onNavigateTab,
  onOpenNewOrder,
  urgentOrdersCount = 0,
}) => {
  const handleTabTap = (tab: AppTab, e: React.MouseEvent<HTMLButtonElement>) => {
    playAtelierSound('softTap');
    dispatchAtelierBurst({
      ...getTapCoords(e),
      tone: 'teal',
      intensity: 'micro',
    });
    onNavigateTab(tab);
  };

  const openDrawer = (e: React.MouseEvent<HTMLButtonElement>) => {
    playAtelierSound('modeSwitch');
    dispatchAtelierBurst({
      ...getTapCoords(e),
      tone: 'gold',
      intensity: 'micro',
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ghorzah:openSidebar'));
    }
  };

  const navBtnClass = (isActive: boolean) =>
    `relative flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all duration-200 ease-out motion-reduce:transition-none cursor-pointer select-none touch-manipulation active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#CC7233] ${
      isActive
        ? 'text-[#154A52] dark:text-[#F0B173] font-black'
        : 'text-[#4F565B] dark:text-[#B8C6CF] hover:text-[#171C20] dark:hover:text-white font-bold'
    }`;

  const isOtherSectionActive = !['dashboard', 'orders', 'clients'].includes(activeTab);

  return (
    <nav
      dir="rtl"
      aria-label="التنقل السريع للجوال"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#F3EBD9]/[0.98] dark:bg-[#0C161D]/[0.98] border-t border-[#C9B99B] dark:border-[#304750] shadow-[0_-4px_16px_-4px_rgba(15,27,35,0.14)] dark:shadow-[0_-4px_18px_-4px_rgba(0,0,0,0.48)] pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="ghorzah-mobile-bottom-nav-row flex items-center justify-between h-[56px] px-1.5 gap-1">
        {/* الرئيسية */}
        <button
          type="button"
          onClick={(e) => handleTabTap('dashboard', e)}
          onPointerDown={() => preloadTabChunk('dashboard')}
          onMouseEnter={() => preloadTabChunk('dashboard')}
          aria-current={activeTab === 'dashboard' ? 'page' : undefined}
          className={navBtnClass(activeTab === 'dashboard')}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#8F7043] dark:bg-[#D9BE89] shadow-[0_1px_6px_rgba(143,112,67,0.28)] dark:shadow-[0_1px_6px_rgba(217,190,137,0.32)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              activeTab === 'dashboard'
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#CC7233]/10 dark:bg-[#F0B173]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              activeTab === 'dashboard' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <LayoutDashboard className="relative z-10 w-[18px] h-[18px] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
          <span className="relative z-10 ghorzah-mobile-nav-label text-[10.5px] leading-tight truncate max-w-full transition-colors duration-200 ease-out motion-reduce:transition-none">
            الرئيسية
          </span>
        </button>

        {/* الطلبات */}
        <button
          type="button"
          onClick={(e) => handleTabTap('orders', e)}
          onPointerDown={() => preloadTabChunk('orders')}
          onMouseEnter={() => preloadTabChunk('orders')}
          aria-current={activeTab === 'orders' ? 'page' : undefined}
          className={navBtnClass(activeTab === 'orders')}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#8F7043] dark:bg-[#D9BE89] shadow-[0_1px_6px_rgba(143,112,67,0.28)] dark:shadow-[0_1px_6px_rgba(217,190,137,0.32)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              activeTab === 'orders'
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#CC7233]/10 dark:bg-[#F0B173]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              activeTab === 'orders' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div className="relative z-10">
            <ClipboardList className="w-[18px] h-[18px] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
            {urgentOrdersCount > 0 && (
              <span className="absolute -top-1 -left-2 min-w-[16px] h-[16px] px-0.5 rounded-full bg-[#C42D42] text-white text-[10px] font-black flex items-center justify-center tabular-nums leading-none">
                {urgentOrdersCount > 9 ? '9+' : urgentOrdersCount}
              </span>
            )}
          </div>
          <span className="relative z-10 ghorzah-mobile-nav-label text-[10.5px] leading-tight truncate max-w-full transition-colors duration-200 ease-out motion-reduce:transition-none">
            الطلبات
          </span>
        </button>

        {/* زر طلب جديد المميز */}
        <button
          type="button"
          id="btn-mobile-bottom-new-order"
          onClick={(e) => {
            playAtelierSound('snip');
            dispatchAtelierBurst({
              ...getTapCoords(e),
              tone: 'gold',
              intensity: 'subtle',
            });
            onOpenNewOrder();
          }}
          onPointerDown={() => preloadModal('thobe')}
          aria-label="إنشاء طلب جديد"
          className="shrink-0 min-w-[68px] h-[42px] px-3 rounded-xl bg-gradient-to-l from-[#154A52] to-[#1B5C66] dark:from-[#B1531B] dark:to-[#944414] text-white border border-[#E5944D]/55 shadow-md flex items-center justify-center gap-1 text-[11.5px] font-black cursor-pointer active:scale-95 transition-transform motion-reduce:transition-none"
        >
          <Plus className="w-4 h-4 text-[#F0B173] dark:text-white shrink-0 stroke-[2.5]" />
          <span>جديد</span>
        </button>

        {/* العملاء */}
        <button
          type="button"
          onClick={(e) => handleTabTap('clients', e)}
          onPointerDown={() => preloadTabChunk('clients')}
          onMouseEnter={() => preloadTabChunk('clients')}
          aria-current={activeTab === 'clients' ? 'page' : undefined}
          className={navBtnClass(activeTab === 'clients')}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#8F7043] dark:bg-[#D9BE89] shadow-[0_1px_6px_rgba(143,112,67,0.28)] dark:shadow-[0_1px_6px_rgba(217,190,137,0.32)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              activeTab === 'clients'
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#CC7233]/10 dark:bg-[#F0B173]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              activeTab === 'clients' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <Users className="relative z-10 w-[18px] h-[18px] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
          <span className="relative z-10 ghorzah-mobile-nav-label text-[10.5px] leading-tight truncate max-w-full transition-colors duration-200 ease-out motion-reduce:transition-none">
            العملاء
          </span>
        </button>

        {/* باقي الأقسام */}
        <button
          type="button"
          onClick={openDrawer}
          aria-label="فتح جميع الأقسام"
          aria-current={isOtherSectionActive ? 'page' : undefined}
          className={navBtnClass(isOtherSectionActive)}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-[#8F7043] dark:bg-[#D9BE89] shadow-[0_1px_6px_rgba(143,112,67,0.28)] dark:shadow-[0_1px_6px_rgba(217,190,137,0.32)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              isOtherSectionActive
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#CC7233]/10 dark:bg-[#F0B173]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              isOtherSectionActive ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <Menu className="relative z-10 w-[18px] h-[18px] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
          <span className="relative z-10 ghorzah-mobile-nav-label text-[10.5px] leading-tight truncate max-w-full transition-colors duration-200 ease-out motion-reduce:transition-none">
            الأقسام
          </span>
        </button>
      </div>
    </nav>
  );
};
