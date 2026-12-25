import React, { useMemo, useState } from 'react';
import {
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Eye,
  Layers,
  Check,
  ShieldAlert
} from 'lucide-react';
import type { TailorShop, ShopFeatures, ShopProductTypes } from '../../types';
import { getShopSubscriptionDetails } from '../../utils/adminStorage';
import { batchUpdateShopFeaturesApi } from '../../services/adminControlApi';
import {
  Button,
  EmptyState,
  FilterToolbar,
  SectionCard,
  Select,
  StatusBadge
} from '../ui/DesignSystem';
import { AdminPageHeader } from './AdminUiPrimitives';

interface FeaturesControlTabProps {
  shops: TailorShop[];
  canManageShopFeatures: boolean;
  canManageProductTypes: boolean;
  onUpdateShopFeatures: (shopId: string, features: ShopFeatures) => void;
  onUpdateShopProductTypes: (shopId: string, types: ShopProductTypes) => void;
  onBatchAppliedFromServer: (updatedShops: TailorShop[]) => void;
  onInspectShop: (shop: TailorShop) => void;
  showToast: (msg: string) => void;
}

const FEATURE_COLUMNS: Array<{ key: keyof ShopFeatures; short: string; label: string }> = [
  { key: 'thobeCustomizer', short: 'المخصص', label: 'المخصص البصري للثوب' },
  { key: 'whatsappAlerts', short: 'واتساب', label: 'تنبيهات واتساب' },
  { key: 'dataExport', short: 'التصدير', label: 'تصدير البيانات' },
  { key: 'staffManagement', short: 'الموظفون', label: 'إدارة الموظفين (مفعّل بالخادم)' },
  { key: 'fabricCalculator', short: 'الأقمشة', label: 'حاسبة الأقمشة' },
  { key: 'tailorGuide', short: 'المساعد', label: 'المساعد الذكي' }
];

const MODULE_COLUMNS: Array<{ key: keyof ShopProductTypes; short: string; label: string }> = [
  { key: 'thobe', short: 'ثوب', label: 'الأثواب' },
  { key: 'yalak', short: 'يلك', label: 'اليلك' },
  { key: 'shirt', short: 'قميص', label: 'القمصان' },
  { key: 'pants', short: 'بنطال', label: 'البناطيل' },
  { key: 'suit', short: 'بدلة', label: 'البدل' }
];

export const FeaturesControlTab: React.FC<FeaturesControlTabProps> = ({
  shops,
  canManageShopFeatures,
  canManageProductTypes,
  onUpdateShopFeatures,
  onUpdateShopProductTypes,
  onBatchAppliedFromServer,
  onInspectShop,
  showToast
}) => {
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [diagShopId, setDiagShopId] = useState<string>('');

  const [batchTargetType, setBatchTargetType] = useState<'feature' | 'module'>('feature');
  const [batchFeatureKey, setBatchFeatureKey] = useState<keyof ShopFeatures>('whatsappAlerts');
  const [batchModuleKey, setBatchModuleKey] = useState<keyof ShopProductTypes>('yalak');
  const [batchState, setBatchState] = useState<'enable' | 'disable'>('enable');
  const [batchReason, setBatchReason] = useState('');
  const [isApplyingBatch, setIsApplyingBatch] = useState(false);

  const filteredShops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return shops.filter((s) => {
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        (s.ownerName || '').toLowerCase().includes(q)
      );
    });
  }, [shops, search]);

  const diagShop = useMemo(
    () => shops.find((s) => s.id === diagShopId) || filteredShops[0] || null,
    [shops, diagShopId, filteredShops]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredShops.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredShops.map((s) => s.id));
    }
  };

  const handleBatchApply = async () => {
    if (selectedIds.length === 0) {
      showToast('اختر ورشة واحدة على الأقل لتطبيق التحديث الجماعي.');
      return;
    }
    if (!batchReason.trim()) {
      showToast('يرجى كتابة سبب التحديث الجماعي لتوثيقه في سجل التدقيق.');
      return;
    }
    setIsApplyingBatch(true);
    const val = batchState === 'enable';
    const res = await batchUpdateShopFeaturesApi({
      shopIds: selectedIds,
      featuresEnabled: batchTargetType === 'feature' ? { [batchFeatureKey]: val } : undefined,
      availableProductTypes: batchTargetType === 'module' ? { [batchModuleKey]: val } : undefined,
      reason: batchReason.trim()
    });
    setIsApplyingBatch(false);
    if (res.success && res.data) {
      onBatchAppliedFromServer(res.data.shops);
      setBatchReason('');
      setSelectedIds([]);
      showToast(`تم تطبيق التحديث الجماعي على (${res.data.updatedCount}) ورشة وتوثيقه في سجل التدقيق.`);
    } else {
      showToast(res.error || 'تعذر تنفيذ التحديث الجماعي على الخادم.');
    }
  };

  const getShopBlockingReason = (shop: TailorShop): string | null => {
    if (shop.archivedAt) return 'الورشة مؤرشفة (جميع الوحدات والمزايا موقوفة لحين الاستعادة)';
    if (shop.isActive === false) return `الورشة موقوفة إدارياً${shop.suspensionReason ? ` — ${shop.suspensionReason}` : ''}`;
    const sub = getShopSubscriptionDetails(shop.subscriptionEndDate);
    if (sub.status === 'expired') return `انتهى الاشتراك بتاريخ ${shop.subscriptionEndDate} — تتطلب تجديداً`;
    return null;
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<Sliders className="w-5 h-5" />}
        title="الميزات والوحدات"
        description="تفعيل وتعطيل المزايا ووحدات التفصيل لكل ورشة أو بشكل جماعي مع توثيق السبب وتشخيص القيود."
        badge={
          <StatusBadge tone="amber" size="xs">
            {shops.length} ورشة{selectedIds.length > 0 ? ` · ${selectedIds.length} محددة` : ''}
          </StatusBadge>
        }
      />

      {(canManageShopFeatures || canManageProductTypes) && (
        <SectionCard padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-black text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>تطبيق جماعي على المشاغل المحددة ({selectedIds.length})</span>
            </h3>
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
            >
              {selectedIds.length === filteredShops.length && filteredShops.length > 0 ? 'إلغاء تحديد الكل' : 'تحديد كل النتائج'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <Select
              value={batchTargetType}
              onChange={(e) => setBatchTargetType(e.target.value as 'feature' | 'module')}
              className="kh-input"
            >
              {canManageShopFeatures && <option value="feature">ميزة نظام</option>}
              {canManageProductTypes && <option value="module">وحدة تفصيل</option>}
            </Select>

            {batchTargetType === 'feature' ? (
              <Select
                value={batchFeatureKey}
                onChange={(e) => setBatchFeatureKey(e.target.value as keyof ShopFeatures)}
                className="kh-input"
              >
                {FEATURE_COLUMNS.map((f) => (
                  <option key={String(f.key)} value={String(f.key)}>{f.label}</option>
                ))}
              </Select>
            ) : (
              <Select
                value={batchModuleKey}
                onChange={(e) => setBatchModuleKey(e.target.value as keyof ShopProductTypes)}
                className="kh-input"
              >
                {MODULE_COLUMNS.map((m) => (
                  <option key={m.key} value={m.key}>{m.label}</option>
                ))}
              </Select>
            )}

            <Select
              value={batchState}
              onChange={(e) => setBatchState(e.target.value as 'enable' | 'disable')}
              className="kh-input"
            >
              <option value="enable">تفعيل للورش المحددة</option>
              <option value="disable">تعطيل عن الورش المحددة</option>
            </Select>

            <input
              type="text"
              value={batchReason}
              onChange={(e) => setBatchReason(e.target.value)}
              placeholder="سبب التعديل (إلزامي للتدقيق)..."
              className="kh-input"
            />

            <Button
              variant="luxury"
              size="md"
              loading={isApplyingBatch}
              disabled={selectedIds.length === 0 || isApplyingBatch}
              onClick={() => void handleBatchApply()}
              leftIcon={<Check className="w-4 h-4" />}
            >
              تطبيق على ({selectedIds.length})
            </Button>
          </div>
        </SectionCard>
      )}

      <FilterToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="ابحث باسم الورشة، المعرف، المالك، أو المدينة..."
      />

      <SectionCard padding="md" className="space-y-4">
        {filteredShops.length === 0 ? (
          <EmptyState
            icon={<Sliders className="w-6 h-6 text-amber-400" />}
            title="لا توجد مشاغل مطابقة للبحث"
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#22353E]">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#C5CDD2] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filteredShops.length > 0 && selectedIds.length === filteredShops.length}
                  onChange={toggleSelectAll}
                  className="accent-amber-500 rounded"
                />
                <span>تحديد جميع الورش المعروضة</span>
              </label>
              <span className="text-[11px] font-bold text-[#93A1AA] tabular-nums">
                {filteredShops.length} ورشة
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {filteredShops.map((shop) => {
                const blocker = getShopBlockingReason(shop);
                const prod: ShopProductTypes = {
                  thobe: shop.availableProductTypes?.thobe !== false,
                  yalak: Boolean(shop.availableProductTypes?.yalak),
                  shirt: Boolean(shop.availableProductTypes?.shirt),
                  pants: Boolean(shop.availableProductTypes?.pants),
                  suit: Boolean(shop.availableProductTypes?.suit)
                };
                const feat: ShopFeatures = {
                  thobeCustomizer: shop.featuresEnabled?.thobeCustomizer !== false,
                  whatsappAlerts: shop.featuresEnabled?.whatsappAlerts !== false,
                  dataExport: shop.featuresEnabled?.dataExport !== false,
                  staffManagement: shop.featuresEnabled?.staffManagement !== false,
                  fabricCalculator: shop.featuresEnabled?.fabricCalculator !== false,
                  tailorGuide: shop.featuresEnabled?.tailorGuide !== false
                };
                const checked = selectedIds.includes(shop.id);
                return (
                  <div
                    key={shop.id}
                    onClick={() => setDiagShopId(shop.id)}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                      diagShop?.id === shop.id
                        ? 'bg-[#192A35] border-amber-500/55'
                        : 'bg-[#0F1B23] border-[#334448] hover:border-amber-500/35'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="pt-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelect(shop.id)}
                            className="accent-amber-500 rounded"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-sm text-white truncate">{shop.name}</div>
                          <div className="text-[11px] text-[#93A1AA] flex items-center gap-1.5 mt-0.5">
                            <span>{shop.planName || shop.planId}</span>
                            {blocker && <span className="text-rose-400 font-bold">· مقيّد</span>}
                          </div>
                        </div>
                      </div>
                      <div onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onInspectShop(shop)}
                          leftIcon={<Eye className="w-3.5 h-3.5" />}
                        >
                          الملف
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2 text-xs" onClick={(e) => e.stopPropagation()}>
                      <div>
                        <div className="text-[10px] font-bold text-amber-300 mb-1.5">وحدات التفصيل</div>
                        <div className="flex flex-wrap gap-1.5">
                          {MODULE_COLUMNS.map((m) => {
                            const active = Boolean(prod[m.key]);
                            return (
                              <button
                                key={m.key}
                                type="button"
                                disabled={!canManageProductTypes}
                                onClick={() => {
                                  const next = { ...prod, [m.key]: !active };
                                  if (!next.thobe && !next.yalak && !next.shirt && !next.pants && !next.suit) {
                                    showToast('يجب الإبقاء على وحدة تفصيل واحدة على الأقل مفعّلة.');
                                    return;
                                  }
                                  onUpdateShopProductTypes(shop.id, next);
                                }}
                                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                                  active
                                    ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                                    : 'bg-[#13222B] border-[#334448] text-[#64748B]'
                                }`}
                                title={`${m.label}: ${active ? 'مفعّل' : 'معطّل'}`}
                              >
                                {active && <Check className="w-3 h-3" />}
                                <span>{m.short}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] font-bold text-sky-300 mb-1.5">المزايا المتقدمة</div>
                        <div className="flex flex-wrap gap-1.5">
                          {FEATURE_COLUMNS.map((f) => {
                            const active = Boolean(feat[f.key]);
                            return (
                              <button
                                key={String(f.key)}
                                type="button"
                                disabled={!canManageShopFeatures}
                                onClick={() => {
                                  const next = { ...feat, [f.key]: !active };
                                  onUpdateShopFeatures(shop.id, next);
                                }}
                                className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-40 ${
                                  active
                                    ? 'bg-sky-500/20 border-sky-500/45 text-sky-300'
                                    : 'bg-[#13222B] border-[#334448] text-[#64748B]'
                                }`}
                                title={`${f.label}: ${active ? 'متاحة' : 'موقوفة'}`}
                              >
                                {active && <Check className="w-3 h-3" />}
                                <span>{f.short}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </SectionCard>

      {diagShop && (
        <SectionCard padding="lg" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-black text-white">
                فاحص توفر المزايا للورشة: {diagShop.name}
              </h3>
            </div>
            <Button variant="outline" size="sm" onClick={() => onInspectShop(diagShop)}>
              فتح ملف الورشة
            </Button>
          </div>
          {getShopBlockingReason(diagShop) ? (
            <div className="p-3 rounded-xl bg-rose-950/35 border border-rose-500/35 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span><strong>سبب التقييد العام:</strong> {getShopBlockingReason(diagShop)}</span>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-emerald-950/25 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>حالة حساب الورشة واشتراكها سارية — تعتمد إتاحة كل ميزة ووحدة على تفعيلها المباشر في الجدول أعلاه.</span>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {FEATURE_COLUMNS.map((f) => {
              const flag = diagShop.featuresEnabled?.[f.key] !== false;
              const blocker = getShopBlockingReason(diagShop);
              const available = !blocker && flag;
              return (
                <div key={String(f.key)} className="p-2.5 rounded-xl bg-[#0F1B23] border border-[#334448] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">{f.label}</div>
                    <div className="text-[10px] text-[#93A1AA] truncate">
                      {available ? 'تعمل بشكل طبيعي' : blocker || 'معطّلة يدوياً من الإدارة'}
                    </div>
                  </div>
                  <StatusBadge tone={available ? 'emerald' : 'rose'} size="xs">
                    {available ? 'متاحة' : 'محجوبة'}
                  </StatusBadge>
                </div>
              );
            })}
          </div>
        </SectionCard>
      )}
    </div>
  );
};
