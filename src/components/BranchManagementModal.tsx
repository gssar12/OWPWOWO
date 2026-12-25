import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  Check,
  MapPin,
  Phone,
  Plus,
  Trash2,
  Trophy,
  User as UserIcon,
  Edit3,
  Layers,
} from 'lucide-react';
import { Client, Order, TailorShop } from '../types';
import {
  BRANCHES_CHANGE_EVENT,
  MAIN_BRANCH_ID,
  WorkshopBranch,
  computeBranchComparisons,
  deleteWorkshopBranch,
  getWorkshopBranches,
  upsertWorkshopBranch,
} from '../utils/branchStorage';
import { getCurrencySymbol } from '../utils/currency';
import { Button, ModalShell, SegmentedTabs, StatusBadge } from './ui/DesignSystem';
import { playAtelierSound } from '../utils/atelierAudio';
import { toast } from './ui/ToastNotification';

interface BranchManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop;
  activeBranchId: string;
  onSelectBranch: (branchId: string) => void;
  allWorkshopOrders: Order[];
  allWorkshopClients: Client[];
  canManageBranches: boolean;
}

export const BranchManagementModal: React.FC<BranchManagementModalProps> = ({
  isOpen,
  onClose,
  shop,
  activeBranchId,
  onSelectBranch,
  allWorkshopOrders,
  allWorkshopClients,
  canManageBranches,
}) => {
  const [activeTab, setActiveTab] = useState<'branches' | 'compare'>('branches');
  const [branches, setBranches] = useState<WorkshopBranch[]>(() => getWorkshopBranches(shop));
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | undefined>(undefined);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Branch form state
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [managerName, setManagerName] = useState('');
  const [address, setAddress] = useState('');

  const currency = getCurrencySymbol();

  useEffect(() => {
    if (!isOpen) {
      setIsFormOpen(false);
      setConfirmDeleteId(null);
      return;
    }
    setBranches(getWorkshopBranches(shop));
  }, [isOpen, shop]);

  useEffect(() => {
    const sync = () => setBranches(getWorkshopBranches(shop));
    window.addEventListener(BRANCHES_CHANGE_EVENT, sync);
    return () => window.removeEventListener(BRANCHES_CHANGE_EVENT, sync);
  }, [shop]);

  const comparisons = useMemo(
    () => computeBranchComparisons(branches, allWorkshopOrders, allWorkshopClients),
    [branches, allWorkshopOrders, allWorkshopClients]
  );

  const topBranchId = useMemo(() => {
    if (comparisons.length < 2) return null;
    return comparisons[0].totalRevenue > 0 ? comparisons[0].branch.id : null;
  }, [comparisons]);

  const openCreateForm = () => {
    setEditingBranchId(undefined);
    setName('');
    setCode(`BR-0${branches.length + 1}`);
    setCity(shop.city || '');
    setPhone('');
    setManagerName('');
    setAddress('');
    setIsFormOpen(true);
  };

  const openEditForm = (branch: WorkshopBranch) => {
    setEditingBranchId(branch.id);
    setName(branch.name);
    setCode(branch.code);
    setCity(branch.city || '');
    setPhone(branch.phone || '');
    setManagerName(branch.managerName || '');
    setAddress(branch.address || '');
    setIsFormOpen(true);
  };

  const handleSaveBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('يرجى إدخال اسم الفرع');
      return;
    }
    playAtelierSound('goldCelebrate');
    const saved = upsertWorkshopBranch(shop, {
      id: editingBranchId,
      name,
      code,
      city,
      address,
      phone,
      managerName,
      isActive: true,
    });
    setBranches(getWorkshopBranches(shop));
    setIsFormOpen(false);
    toast.success(
      editingBranchId ? 'تم تحديث بيانات الفرع' : 'تمت إضافة الفرع الجديد بنجاح',
      saved.name
    );
  };

  const handleDeleteBranch = (branch: WorkshopBranch) => {
    playAtelierSound('snip');
    const next = deleteWorkshopBranch(shop, branch.id);
    setBranches(next);
    setConfirmDeleteId(null);
    if (activeBranchId === branch.id) {
      onSelectBranch('all');
    }
    toast.info('تم حذف الفرع', branch.name);
  };

  const handleSwitch = (branchId: string, label: string) => {
    playAtelierSound('modeSwitch');
    onSelectBranch(branchId);
    toast.success('تم تبديل نطاق العمل', label);
  };

  if (!isOpen) return null;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="إدارة الفروع المتعددة ومقارنة الأداء"
      subtitle="التبديل بين فروع المشغل مع عزل بيانات كل فرع ومقارنة الإيرادات والأداء للمالك"
      icon={<Building2 className="w-5 h-5" />}
      badge={
        <StatusBadge tone="amber" size="xs">
          {branches.length} {branches.length === 1 ? 'فرع' : 'فروع'}
        </StatusBadge>
      }
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <div>
            {canManageBranches && activeTab === 'branches' && !isFormOpen && (
              <Button
                variant="primary"
                size="sm"
                onClick={openCreateForm}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                إضافة فرع جديد
              </Button>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={onClose}>
            إغلاق
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <SegmentedTabs
          size="sm"
          value={activeTab}
          onChange={(v) => {
            setActiveTab(v as 'branches' | 'compare');
            setIsFormOpen(false);
          }}
          items={[
            {
              id: 'branches',
              label: `الفروع والتبديل (${branches.length})`,
              icon: <Building2 className="w-3.5 h-3.5" />,
            },
            {
              id: 'compare',
              label: 'مقارنة أداء الفروع',
              icon: <BarChart3 className="w-3.5 h-3.5" />,
            },
          ]}
        />

        {/* TAB 1: BRANCHES & SWITCHER */}
        {activeTab === 'branches' && !isFormOpen && (
          <div className="space-y-3">
            {/* All Branches Unified Scope */}
            <button
              type="button"
              onClick={() => handleSwitch('all', 'جميع الفروع (عرض موحّد)')}
              className={`w-full p-3.5 rounded-2xl border text-right transition-all cursor-pointer flex items-center justify-between gap-3 ${
                activeBranchId === 'all'
                  ? 'bg-[#154A52]/12 dark:bg-[#154A52]/30 border-[#154A52] dark:border-[#E5944D]'
                  : 'bg-[#F9F3E6] dark:bg-[#122029] border-[#C9B99B] dark:border-[#304750] hover:border-[#CC7233]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#154A52]/15 text-[#154A52] dark:text-[#F0B173] flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-[#171C20] dark:text-white">
                    جميع الفروع (لوحة المالك الموحّدة)
                  </div>
                  <div className="text-xs font-semibold text-[#525E68] dark:text-[#A6B6C0]">
                    إظهار جميع الطلبات والعملاء والتقارير لكل الفروع معاً ({allWorkshopOrders.length} طلب)
                  </div>
                </div>
              </div>
              {activeBranchId === 'all' && (
                <StatusBadge tone="emerald" size="xs">
                  <Check className="w-3 h-3 ml-1 inline" />
                  مفعّل الآن
                </StatusBadge>
              )}
            </button>

            {/* Individual Branches */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[46vh] overflow-y-auto pl-0.5">
              {branches.map((branch) => {
                const isSelected = activeBranchId === branch.id;
                const metrics = comparisons.find((c) => c.branch.id === branch.id);
                return (
                  <div
                    key={branch.id}
                    className={`p-3.5 rounded-2xl border transition-all space-y-3 ${
                      isSelected
                        ? 'bg-[#154A52]/10 dark:bg-[#154A52]/28 border-[#154A52] dark:border-[#E5944D]'
                        : 'bg-[#F9F3E6] dark:bg-[#122029] border-[#C9B99B] dark:border-[#304750]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-black text-[#171C20] dark:text-white truncate">
                            {branch.name}
                          </h4>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[#4F565B] dark:text-[#CBD8E0]">
                            {branch.code}
                          </span>
                          {branch.isMain && (
                            <StatusBadge tone="amber" size="xs">
                              رئيسي
                            </StatusBadge>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-[#525E68] dark:text-[#A6B6C0] flex flex-wrap items-center gap-2.5 mt-1">
                          {branch.city && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#CC7233]" />
                              {branch.city}
                            </span>
                          )}
                          {branch.managerName && (
                            <span className="inline-flex items-center gap-1">
                              <UserIcon className="w-3 h-3" />
                              {branch.managerName}
                            </span>
                          )}
                          {branch.phone && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Phone className="w-3 h-3" />
                              {branch.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-bold text-[#4F565B] dark:text-[#CBD8E0] pt-2 border-t border-[#C9B99B]/60 dark:border-[#304750]">
                      <span>{metrics?.ordersCount || 0} طلب</span>
                      <span className="tabular-nums">
                        {(metrics?.totalRevenue || 0).toLocaleString('en-US')} {currency}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <Button
                        variant={isSelected ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={() => handleSwitch(branch.id, branch.name)}
                        className="flex-1"
                      >
                        {isSelected ? 'الفرع النشط حالياً' : 'التبديل لهذا الفرع'}
                      </Button>

                      {canManageBranches && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditForm(branch)}
                            aria-label={`تعديل ${branch.name}`}
                            className="px-2"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </Button>
                          {!branch.isMain && branch.id !== MAIN_BRANCH_ID && (
                            confirmDeleteId === branch.id ? (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => handleDeleteBranch(branch)}
                              >
                                تأكيد
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setConfirmDeleteId(branch.id)}
                                aria-label={`حذف ${branch.name}`}
                                className="px-2 text-rose-600 dark:text-rose-400"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CREATE / EDIT BRANCH FORM */}
        {activeTab === 'branches' && isFormOpen && (
          <form onSubmit={handleSaveBranch} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#4F565B] dark:text-[#CBD8E0] mb-1">
                  اسم الفرع *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثلاً: فرع العليا أو فرع التحلية"
                  className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#171C20] dark:text-white focus:outline-none focus:border-[#CC7233]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4F565B] dark:text-[#CBD8E0] mb-1">
                  رمز الفرع
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="BR-02"
                  className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-mono font-bold text-[#171C20] dark:text-white focus:outline-none focus:border-[#CC7233]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4F565B] dark:text-[#CBD8E0] mb-1">
                  المدينة
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="الرياض / جدة / الدمام..."
                  className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#171C20] dark:text-white focus:outline-none focus:border-[#CC7233]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4F565B] dark:text-[#CBD8E0] mb-1">
                  مدير الفرع
                </label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  placeholder="اسم مشرف الفرع"
                  className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#171C20] dark:text-white focus:outline-none focus:border-[#CC7233]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4F565B] dark:text-[#CBD8E0] mb-1">
                  رقم الجوال
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#171C20] dark:text-white focus:outline-none focus:border-[#CC7233]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#4F565B] dark:text-[#CBD8E0] mb-1">
                  العنوان
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="الحي / الشارع"
                  className="w-full h-10 px-3 rounded-xl bg-[#F9F3E6] dark:bg-[#0C161D] border border-[#C9B99B] dark:border-[#304750] text-xs font-bold text-[#171C20] dark:text-white focus:outline-none focus:border-[#CC7233]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#C9B99B] dark:border-[#304750]">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsFormOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit" variant="primary" size="sm">
                {editingBranchId ? 'حفظ التغييرات' : 'حفظ وإضافة الفرع'}
              </Button>
            </div>
          </form>
        )}

        {/* TAB 2: OWNER BRANCH PERFORMANCE COMPARISON */}
        {activeTab === 'compare' && (
          <div className="space-y-3 max-h-[54vh] overflow-y-auto pl-0.5">
            {comparisons.map((m) => {
              const isTop = topBranchId === m.branch.id;
              return (
                <div
                  key={m.branch.id}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isTop
                      ? 'bg-amber-500/8 dark:bg-amber-500/12 border-amber-500/45'
                      : 'bg-[#F9F3E6] dark:bg-[#122029] border-[#C9B99B] dark:border-[#304750]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-black text-[#171C20] dark:text-white">
                        {m.branch.name}
                      </h4>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10">
                        {m.branch.code}
                      </span>
                      {isTop && (
                        <StatusBadge tone="amber" size="xs">
                          <Trophy className="w-3 h-3 ml-1 inline" />
                          الأعلى مبيعاً
                        </StatusBadge>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-[#CC7233] dark:text-[#F0B173] tabular-nums">
                        حصة المبيعات: {m.revenueSharePercent}%
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          handleSwitch(m.branch.id, m.branch.name);
                          onClose();
                        }}
                      >
                        عرض بياناته
                      </Button>
                    </div>
                  </div>

                  {/* Proportional Share Bar */}
                  <div className="h-2 rounded-full bg-[#DDD0B8] dark:bg-[#0B151B] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-[#154A52] to-[#CC7233]"
                      style={{ width: `${Math.max(4, m.revenueSharePercent)}%` }}
                    />
                  </div>

                  {/* KPI Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-white/70 dark:bg-[#0C161D]/70 border border-[#C9B99B]/50 dark:border-[#304750]">
                      <span className="block text-[10px] font-bold text-[#666B6E] dark:text-[#93A1AA]">
                        المبيعات
                      </span>
                      <span className="text-xs font-black tabular-nums text-[#171C20] dark:text-white">
                        {m.totalRevenue.toLocaleString('en-US')} {currency}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/70 dark:bg-[#0C161D]/70 border border-[#C9B99B]/50 dark:border-[#304750]">
                      <span className="block text-[10px] font-bold text-[#666B6E] dark:text-[#93A1AA]">
                        المحصّل
                      </span>
                      <span className="text-xs font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                        {m.totalCollected.toLocaleString('en-US')} {currency}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/70 dark:bg-[#0C161D]/70 border border-[#C9B99B]/50 dark:border-[#304750]">
                      <span className="block text-[10px] font-bold text-[#666B6E] dark:text-[#93A1AA]">
                        المتبقي
                      </span>
                      <span className="text-xs font-black tabular-nums text-rose-600 dark:text-rose-400">
                        {m.totalPending.toLocaleString('en-US')} {currency}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/70 dark:bg-[#0C161D]/70 border border-[#C9B99B]/50 dark:border-[#304750]">
                      <span className="block text-[10px] font-bold text-[#666B6E] dark:text-[#93A1AA]">
                        الطلبات (نشط)
                      </span>
                      <span className="text-xs font-black tabular-nums text-[#171C20] dark:text-white">
                        {m.ordersCount} ({m.activeOrdersCount})
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white/70 dark:bg-[#0C161D]/70 border border-[#C9B99B]/50 dark:border-[#304750]">
                      <span className="block text-[10px] font-bold text-[#666B6E] dark:text-[#93A1AA]">
                        نسبة الإنجاز
                      </span>
                      <span className="text-xs font-black tabular-nums text-[#154A52] dark:text-[#F0B173]">
                        {m.completionRate}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
