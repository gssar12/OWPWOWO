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
    `relative flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all duration-200 ease-out motion-reduce:transition-none cursor-pointer select-none touch-manipulation active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C5963E] ${
      isActive
        ? 'text-[#123E35] dark:text-[#ECCD8B] font-black'
        : 'text-[#3A4240] dark:text-[#A9BCC2] hover:text-[#121817] dark:hover:text-white font-bold'
    }`;

  const isOtherSectionActive = !['dashboard', 'orders', 'clients'].includes(activeTab);

  return (
    <nav
      dir="rtl"
      aria-label="التنقل السريع للجوال"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF]/[0.97] dark:bg-[#0B1618]/[0.98] backdrop-blur-md border-t border-[#E3D9C6] dark:border-[#243A40] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_-6px_20px_-6px_rgba(12,42,36,0.1)] dark:shadow-[inset_0_1px_0_rgba(232,201,134,0.12),0_-8px_24px_-6px_rgba(0,0,0,0.62)] pb-[env(safe-area-inset-bottom)] no-print"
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
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-gradient-to-l from-[#C5963E] to-[#E8C986] shadow-[0_1px_6px_rgba(197,150,62,0.34)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              activeTab === 'dashboard'
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#123E35]/8 dark:bg-[#E8C986]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              activeTab === 'dashboard' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <LayoutDashboard className="relative z-10 w-[18px] h-[18px] stroke-[1.75] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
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
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-gradient-to-l from-[#C5963E] to-[#E8C986] shadow-[0_1px_6px_rgba(197,150,62,0.34)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              activeTab === 'orders'
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#123E35]/8 dark:bg-[#E8C986]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              activeTab === 'orders' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div className="relative z-10">
            <ClipboardList className="w-[18px] h-[18px] stroke-[1.75] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
            {urgentOrdersCount > 0 && (
              <span className="absolute -top-1.5 -left-2 min-w-[17px] h-[17px] px-0.5 rounded-full bg-[#C42D42] border-2 border-[#FFFFFF] dark:border-[#0B1618] text-white text-[9.5px] font-bold flex items-center justify-center tabular-nums leading-none">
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
          className="shrink-0 min-w-[68px] h-[42px] px-3 btn-new-order flex items-center justify-center gap-1 text-[11.5px] cursor-pointer active:scale-95 transition-transform motion-reduce:transition-none"
        >
          <Plus className="relative z-[2] w-4 h-4 text-[#FFFFFF] shrink-0 stroke-[2]" />
          <span className="relative z-[2]">جديد</span>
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
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-gradient-to-l from-[#C5963E] to-[#E8C986] shadow-[0_1px_6px_rgba(197,150,62,0.34)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              activeTab === 'clients'
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#123E35]/8 dark:bg-[#E8C986]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              activeTab === 'clients' ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <Users className="relative z-10 w-[18px] h-[18px] stroke-[1.75] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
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
            className={`absolute top-0 w-8 h-[2.5px] rounded-b-full bg-gradient-to-l from-[#C5963E] to-[#E8C986] shadow-[0_1px_6px_rgba(197,150,62,0.34)] transition-all duration-200 ease-out motion-reduce:transition-none ${
              isOtherSectionActive
                ? 'opacity-100 scale-x-100 translate-y-0'
                : 'opacity-0 scale-x-50 -translate-y-0.5 pointer-events-none'
            }`}
          />
          <span
            aria-hidden="true"
            className={`absolute inset-x-1 inset-y-0.5 rounded-lg bg-[#123E35]/8 dark:bg-[#E8C986]/12 transition-opacity duration-200 ease-out motion-reduce:transition-none pointer-events-none ${
              isOtherSectionActive ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <Menu className="relative z-10 w-[18px] h-[18px] stroke-[1.75] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none" />
          <span className="relative z-10 ghorzah-mobile-nav-label text-[10.5px] leading-tight truncate max-w-full transition-colors duration-200 ease-out motion-reduce:transition-none">
            الأقسام
          </span>
        </button>
      </div>
    </nav>
  );
};
