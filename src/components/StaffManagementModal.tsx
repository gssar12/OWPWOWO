import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  Plus,
  ShieldCheck,
  KeyRound,
  Scissors,
  UserCheck,
  Calculator,
  Crown,
  Edit3,
  Trash2,
  Power,
  Eye,
  EyeOff,
  Check,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { TailorShop, User, UserRole, WorkshopStaffPermission } from '../types';
import {
  RegisteredAccount,
  getRegisteredAccounts,
  setRegisteredAccounts,
  fetchWorkshopUsersFromServer,
  createWorkshopUserOnServer,
  updateWorkshopUserOnServer,
  deleteWorkshopUserOnServer,
} from '../utils/authStorage';
import {
  ROLE_PERMISSION_PRESETS,
  STAFF_PERMISSION_DEFINITIONS,
  STAFF_PERMISSION_GROUPS,
  STAFF_ROLE_META,
  getEffectiveStaffPermissions,
  getRoleArabicLabel,
  validateStaffPinFormat,
} from '../utils/staffPermissions';
import { getEffectivePlanLimits, isShopFeatureEnabled } from '../utils/featureFlags';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';

interface StaffManagementPanelProps {
  shop: TailorShop;
  currentUser: User | null;
  onOpenPinSwitch?: () => void;
  onOwnerUpdated?: (user: User) => void;
}

const ASSIGNABLE_ROLES: Array<'receptionist' | 'tailor' | 'accountant'> = [
  'receptionist',
  'tailor',
  'accountant',
];

const getRoleIcon = (role: UserRole) => {
  switch (role) {
    case 'owner':
      return Crown;
    case 'receptionist':
      return UserCheck;
    case 'tailor':
      return Scissors;
    case 'accountant':
      return Calculator;
    default:
      return Users;
  }
};

function generateRandomPin(length = 4): string {
  const arr = new Uint32Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < length; i++) arr[i] = Math.floor(Math.random() * 10);
  }
  return Array.from(arr, (n) => String(n % 10)).join('');
}

export const StaffManagementPanel: React.FC<StaffManagementPanelProps> = ({
  shop,
  currentUser,
  onOpenPinSwitch,
  onOwnerUpdated,
}) => {
  const isOwner = currentUser?.role === 'owner';
  const staffManagementEnabled = isShopFeatureEnabled(shop, 'staffManagement');
  const planLimits = useMemo(() => getEffectivePlanLimits(shop), [shop]);

  const [staffAccounts, setStaffAccounts] = useState<RegisteredAccount[]>(() =>
    getRegisteredAccounts().filter((a) => a.shopId === shop.id && a.role !== 'owner')
  );
  const [ownerAccount, setOwnerAccount] = useState<RegisteredAccount | null>(() =>
    getRegisteredAccounts().find((a) => a.shopId === shop.id && a.role === 'owner') || null
  );
  const [syncStatus, setSyncStatus] = useState<'loading' | 'synced' | 'local'>('loading');

  // Editor state (null = list view, 'new' = creating, string = editing accountId)
  const [editorMode, setEditorMode] = useState<null | 'new' | string>(null);
  const [draftName, setDraftName] = useState('');
  const [draftUsername, setDraftUsername] = useState('');
  const [draftPhone, setDraftPhone] = useState('');
  const [draftJobTitle, setDraftJobTitle] = useState('');
  const [draftRole, setDraftRole] = useState<'receptionist' | 'tailor' | 'accountant'>('tailor');
  const [draftPin, setDraftPin] = useState('');
  const [draftPassword, setDraftPassword] = useState('');
  const [showPin, setShowPin] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [draftPermissions, setDraftPermissions] = useState<WorkshopStaffPermission[]>(
    ROLE_PERMISSION_PRESETS.tailor
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Owner quick PIN setup
  const [showOwnerPinBox, setShowOwnerPinBox] = useState(false);
  const [ownerPinDraft, setOwnerPinDraft] = useState('');
  const [isSavingOwnerPin, setIsSavingOwnerPin] = useState(false);

  // Delete inline confirmation
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOwner || !shop?.id) return;
    let cancelled = false;
    setSyncStatus('loading');
    fetchWorkshopUsersFromServer(shop.id)
      .then((serverUsers) => {
        if (cancelled) return;
        if (Array.isArray(serverUsers)) {
          const others = getRegisteredAccounts().filter((a) => a.shopId !== shop.id);
          setRegisteredAccounts([...serverUsers, ...others]);
          setStaffAccounts(serverUsers.filter((a) => a.role !== 'owner'));
          setOwnerAccount(serverUsers.find((a) => a.role === 'owner') || null);
          setSyncStatus('synced');
        } else {
          const local = getRegisteredAccounts().filter((a) => a.shopId === shop.id);
          setStaffAccounts(local.filter((a) => a.role !== 'owner'));
          setOwnerAccount(local.find((a) => a.role === 'owner') || null);
          setSyncStatus('local');
        }
      })
      .catch(() => {
        if (!cancelled) setSyncStatus('local');
      });
    return () => {
      cancelled = true;
    };
  }, [isOwner, shop?.id]);

  const openCreateForm = (presetRole: 'receptionist' | 'tailor' | 'accountant' = 'tailor') => {
    setEditorMode('new');
    setDraftName('');
    setDraftUsername('');
    setDraftPhone('');
    setDraftJobTitle('');
    setDraftRole(presetRole);
    setDraftPin(generateRandomPin(4));
    setDraftPassword('');
    setShowPin(true);
    setDraftPermissions([...ROLE_PERMISSION_PRESETS[presetRole]]);
    setFormError(null);
  };

  const openEditForm = (acc: RegisteredAccount) => {
    const safeRole: 'receptionist' | 'tailor' | 'accountant' =
      acc.role === 'receptionist' || acc.role === 'accountant' ? acc.role : 'tailor';
    setEditorMode(acc.id);
    setDraftName(acc.name);
    setDraftUsername(acc.username);
    setDraftPhone(acc.phone || '');
    setDraftJobTitle(acc.jobTitle || '');
    setDraftRole(safeRole);
    setDraftPin('');
    setDraftPassword('');
    setShowPin(true);
    setDraftPermissions(getEffectiveStaffPermissions(acc));
    setFormError(null);
  };

  const handleSelectRolePreset = (role: 'receptionist' | 'tailor' | 'accountant') => {
    setDraftRole(role);
    setDraftPermissions([...ROLE_PERMISSION_PRESETS[role]]);
  };

  const handleTogglePermission = (perm: WorkshopStaffPermission) => {
    setDraftPermissions((prev) => {
      const exists = prev.includes(perm);
      if (exists) {
        return prev.filter((p) => p !== perm);
      }
      // If toggling orders.view_all on, keep cleanly; if toggling clients.manage on, ensure clients.view is on
      const next = [...prev, perm];
      if (perm === 'clients.manage' && !next.includes('clients.view')) {
        next.push('clients.view');
      }
      if (perm === 'inventory.manage' && !next.includes('inventory.view')) {
        next.push('inventory.view');
      }
      return next;
    });
  };

  const handleSaveStaffForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = draftName.trim();
    const cleanUser = draftUsername.trim().toLowerCase();
    const cleanPass = draftPassword.trim();
    const rawPin = draftPin.trim();

    if (!cleanName) {
      setFormError('يرجى إدخال اسم الموظف.');
      return;
    }

    if (editorMode === 'new') {
      if (!cleanUser || !/^[a-zA-Z0-9_.-]{3,40}$/.test(cleanUser)) {
        setFormError('اسم المستخدم يجب أن يكون بالإنجليزية (3 أحرف على الأقل بدون مسافات).');
        return;
      }
      if (!rawPin && !cleanPass) {
        setFormError('يرجى تعيين رمز PIN (4 إلى 6 أرقام) أو كلمة مرور للموظف.');
        return;
      }
    }

    let normalizedPin = '';
    if (rawPin) {
      const pinCheck = validateStaffPinFormat(rawPin);
      if (!pinCheck.ok) {
        setFormError(pinCheck.error || 'رمز PIN غير صالح.');
        return;
      }
      normalizedPin = pinCheck.normalized;
    }

    if (cleanPass && cleanPass.length < 6) {
      setFormError('كلمة المرور يجب أن تكون 6 خانات على الأقل.');
      return;
    }

    if (draftPermissions.length === 0) {
      setFormError('اختر صلاحية واحدة على الأقل ليتمكن الموظف من استخدام النظام.');
      return;
    }

    setIsSaving(true);
    try {
      if (editorMode === 'new') {
        const res = await createWorkshopUserOnServer({
          name: cleanName,
          username: cleanUser,
          ...(normalizedPin ? { pin: normalizedPin } : {}),
          ...(cleanPass ? { password: cleanPass } : {}),
          phone: draftPhone.trim(),
          role: draftRole,
          jobTitle: draftJobTitle.trim(),
          permissions: draftPermissions,
          shopId: shop.id,
          shopName: shop.name || 'مشغل غُرزة',
        });
        if (!res.success || !res.user) {
          setFormError(res.error || 'تعذر إنشاء حساب الموظف.');
          return;
        }
        const nextAll = [res.user, ...getRegisteredAccounts().filter((a) => a.id !== res.user!.id)];
        setRegisteredAccounts(nextAll);
        setStaffAccounts(nextAll.filter((a) => a.shopId === shop.id && a.role !== 'owner'));
        setEditorMode(null);
        toast.success(
          `تم إنشاء حساب ${res.user.name} (${getRoleArabicLabel(res.user.role)}) بنجاح`
        );
      } else if (editorMode) {
        const res = await updateWorkshopUserOnServer(editorMode, {
          name: cleanName,
          phone: draftPhone.trim(),
          role: draftRole,
          jobTitle: draftJobTitle.trim(),
          permissions: draftPermissions,
          ...(normalizedPin ? { pin: normalizedPin } : {}),
          ...(cleanPass ? { password: cleanPass } : {}),
        });
        if (!res.success) {
          setFormError(res.error || 'تعذر حفظ التعديلات.');
          return;
        }
        const currentAll = getRegisteredAccounts();
        const updatedUser = res.user;
        const nextAll = currentAll.map((a) =>
          a.id === editorMode
            ? {
                ...a,
                ...(updatedUser || {}),
                name: cleanName,
                phone: draftPhone.trim(),
                role: draftRole,
                jobTitle: draftJobTitle.trim(),
                permissions: draftPermissions,
                ...(normalizedPin ? { hasPin: true } : {}),
              }
            : a
        );
        setRegisteredAccounts(nextAll);
        setStaffAccounts(nextAll.filter((a) => a.shopId === shop.id && a.role !== 'owner'));
        setEditorMode(null);
        toast.success(`تم تحديث حساب وصلاحيات ${cleanName}`);
      }
    } catch (err: any) {
      setFormError(err?.message || 'حدث خطأ أثناء حفظ بيانات الموظف.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (acc: RegisteredAccount) => {
    const nextActive = acc.isActive === false;
    const res = await updateWorkshopUserOnServer(acc.id, { isActive: nextActive });
    if (!res.success) {
      toast.error(res.error || 'تعذر تحديث حالة الحساب');
      return;
    }
    const nextAll = getRegisteredAccounts().map((a) =>
      a.id === acc.id ? { ...a, isActive: nextActive } : a
    );
    setRegisteredAccounts(nextAll);
    setStaffAccounts(nextAll.filter((a) => a.shopId === shop.id && a.role !== 'owner'));
    toast.success(nextActive ? `تم تفعيل حساب ${acc.name}` : `تم إيقاف حساب ${acc.name} مؤقتاً`);
  };

  const handleDeleteStaff = async (acc: RegisteredAccount) => {
    const res = await deleteWorkshopUserOnServer(acc.id);
    if (!res.success) {
      toast.error(res.error || 'تعذر حذف حساب الموظف');
      return;
    }
    const nextAll = getRegisteredAccounts().filter((a) => a.id !== acc.id);
    setRegisteredAccounts(nextAll);
    setStaffAccounts(nextAll.filter((a) => a.shopId === shop.id && a.role !== 'owner'));
    setDeletingId(null);
    toast.info(`تم حذف حساب ${acc.name}`);
  };

  const handleSaveOwnerPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const check = validateStaffPinFormat(ownerPinDraft);
    if (!check.ok) {
      toast.error(check.error || 'رمز PIN غير صالح');
      return;
    }
    setIsSavingOwnerPin(true);
    try {
      const targetOwnerId = ownerAccount?.id || currentUser.id;
      const res = await updateWorkshopUserOnServer(targetOwnerId, { pin: check.normalized });
      if (!res.success) {
        toast.error(res.error || 'تعذر حفظ رمز PIN لصاحب المشغل');
        return;
      }
      const updatedOwner: User = { ...currentUser, hasPin: true };
      if (ownerAccount) {
        const nextAll = getRegisteredAccounts().map((a) =>
          a.id === targetOwnerId ? { ...a, hasPin: true } : a
        );
        setRegisteredAccounts(nextAll);
        setOwnerAccount({ ...ownerAccount, hasPin: true });
      }
      onOwnerUpdated?.(updatedOwner);
      setOwnerPinDraft('');
      setShowOwnerPinBox(false);
      toast.success('تم تعيين رمز PIN لحساب صاحب المشغل بنجاح');
    } finally {
      setIsSavingOwnerPin(false);
    }
  };

  if (!isOwner) {
    return (
      <div className="p-5 rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] text-center space-y-2">
        <Lock className="w-7 h-7 text-[#E08A3C] mx-auto" />
        <p className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5]">
          إدارة الموظفين والصلاحيات مخصصة لصاحب المشغل فقط
        </p>
        <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
          يمكنك التبديل إلى حساب صاحب المشغل باستخدام زر التبديل السريع (PIN).
        </p>
      </div>
    );
  }

  const canAddMore = staffAccounts.length < planLimits.maxStaff;

  return (
    <div className="space-y-4">
      {/* Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#264B53] to-[#141E26] text-[#F0A85E] border border-[#E08A3C]/45 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-black text-[#1E2B33] dark:text-white text-sm sm:text-base">
              الموظفون والصلاحيات (نظام الحسابات ورمز PIN)
            </h3>
            <p className="text-xs text-[#52585D] dark:text-[#A6B6C0] mt-0.5">
              أنشئ حساباً مستقلاً ورمز PIN لكل موظف وحدد بدقة الأقسام والوظائف المسموح له بها
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="amber" size="xs" className="tabular-nums">
            {staffAccounts.length} / {planLimits.maxStaff} موظفين
          </StatusBadge>
          {onOpenPinSwitch && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenPinSwitch}
              leftIcon={<KeyRound className="w-3.5 h-3.5" />}
              className="min-h-[40px]"
            >
              تبديل الموظف (PIN)
            </Button>
          )}
          {staffManagementEnabled && canAddMore && editorMode === null && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => openCreateForm('tailor')}
              leftIcon={<Plus className="w-4 h-4" />}
              className="min-h-[40px]"
            >
              إضافة موظف جديد
            </Button>
          )}
        </div>
      </div>

      {/* Owner Card + Quick Owner PIN Setup */}
      {currentUser && (
        <div className="p-3.5 rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#264B53] text-[#F0A85E] flex items-center justify-center shrink-0">
                <Crown className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-xs sm:text-sm text-[#1E2B33] dark:text-white">
                    {currentUser.name}
                  </span>
                  <StatusBadge tone="amber" size="xs">صاحب المشغل · صلاحية كاملة</StatusBadge>
                </div>
                <p className="text-[11px] text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
                  {ownerAccount?.hasPin || currentUser.hasPin
                    ? 'رمز PIN لصاحب المشغل مفعّل للعودة السريعة من نفس الجهاز'
                    : 'عيّن رمز PIN لحسابك للعودة السريعة لحساب المالك على نفس الجهاز'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <StatusBadge tone={syncStatus === 'synced' ? 'emerald' : 'amber'} size="xs">
                {syncStatus === 'synced' ? 'متصل وموثّق' : 'حفظ محلي آمن'}
              </StatusBadge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowOwnerPinBox((v) => !v)}
                leftIcon={<KeyRound className="w-3.5 h-3.5" />}
                className="min-h-[38px]"
              >
                {ownerAccount?.hasPin || currentUser.hasPin ? 'تغيير PIN المالك' : 'تعيين PIN المالك'}
              </Button>
            </div>
          </div>

          {showOwnerPinBox && (
            <form
              onSubmit={handleSaveOwnerPin}
              className="pt-2.5 border-t border-[#DECDA6]/70 dark:border-[#345E67]/70 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                maxLength={6}
                value={ownerPinDraft}
                onChange={(e) => setOwnerPinDraft(e.target.value.replace(/[^\d٠-٩]/g, '').slice(0, 6))}
                placeholder="رمز PIN (4 إلى 6 أرقام)"
                className="kh-input flex-1 min-h-[42px] text-xs font-mono tabular-nums"
              />
              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={isSavingOwnerPin}
                  className="min-h-[42px] flex-1 sm:flex-none"
                >
                  حفظ PIN
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowOwnerPinBox(false)}
                  className="min-h-[42px]"
                >
                  إلغاء
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {!staffManagementEnabled ? (
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>ميزة إدارة حسابات الطاقم غير مفعّلة في باقتك الحالية.</span>
        </div>
      ) : editorMode !== null ? (
        /* Add / Edit Staff Form with Granular Permission Matrix */
        <form
          onSubmit={handleSaveStaffForm}
          className="p-4 sm:p-5 rounded-2xl bg-[#FFFCF5] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] space-y-5"
        >
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DECDA6]/70 dark:border-[#345E67]/70">
            <div>
              <h4 className="font-black text-sm sm:text-base text-[#1E2B33] dark:text-white">
                {editorMode === 'new' ? 'إضافة موظف جديد وتحديد صلاحياته' : `تعديل حساب وصلاحيات: ${draftName}`}
              </h4>
              <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] mt-0.5">
                اختر الدور الجاهز أولاً ثم خصّص الصلاحيات الدقيقة كما يناسب عمل مشغلك
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditorMode(null)}
              className="min-h-[38px]"
            >
              إلغاء
            </Button>
          </div>

          {/* 1. Role Preset Cards */}
          <div className="space-y-2">
            <label className="block text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5]">
              1. اختر دور الموظف (قالب صلاحيات جاهز)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {ASSIGNABLE_ROLES.map((roleKey) => {
                const meta = STAFF_ROLE_META[roleKey];
                const RoleIcon = getRoleIcon(roleKey);
                const selected = draftRole === roleKey;
                return (
                  <button
                    key={roleKey}
                    type="button"
                    onClick={() => handleSelectRolePreset(roleKey)}
                    className={`text-right p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                      selected
                        ? 'bg-[#264B53] text-[#FFFCF5] border-[#E08A3C] shadow-sm'
                        : 'bg-[#FBF3E2]/80 dark:bg-[#192932] text-[#1E2B33] dark:text-[#F2F4F5] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C]/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-black text-xs sm:text-sm">
                        <RoleIcon className={`w-4 h-4 ${selected ? 'text-[#F0A85E]' : 'text-[#264B53] dark:text-[#F0A85E]'}`} />
                        <span>{meta.label}</span>
                      </span>
                      {selected && <Check className="w-4 h-4 text-[#F0A85E] shrink-0" />}
                    </div>
                    <p className={`text-[11px] leading-relaxed ${selected ? 'text-[#E8EFEF]' : 'text-[#6F6046] dark:text-[#A9B7C0]'}`}>
                      {meta.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Basic Account Info & PIN */}
          <div className="space-y-3">
            <label className="block text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5]">
              2. بيانات الحساب ورمز الدخول السريع (PIN)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">
                  اسم الموظف *
                </label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="مثال: أحمد العتيبي"
                  className="kh-input w-full min-h-[44px] text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">
                  اسم المستخدم للدخول من جهاز آخر (إنجليزي) *
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  disabled={editorMode !== 'new'}
                  value={draftUsername}
                  onChange={(e) => setDraftUsername(e.target.value)}
                  placeholder="ahmed_tailor"
                  className="kh-input w-full min-h-[44px] text-xs font-mono disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">
                  المسمى الوظيفي (اختياري)
                </label>
                <input
                  type="text"
                  value={draftJobTitle}
                  onChange={(e) => setDraftJobTitle(e.target.value)}
                  placeholder={STAFF_ROLE_META[draftRole].label}
                  className="kh-input w-full min-h-[44px] text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">
                  رقم الجوال (اختياري)
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={draftPhone}
                  onChange={(e) => setDraftPhone(e.target.value)}
                  placeholder="05xxxxxxxx"
                  className="kh-input w-full min-h-[44px] text-xs font-mono tabular-nums"
                />
              </div>

              {/* PIN Input with generator */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-[#464D52] dark:text-stone-200">
                    {editorMode === 'new' ? 'رمز PIN (4 إلى 6 أرقام) *' : 'تغيير رمز PIN (اتركه فارغاً للإبقاء)'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setDraftPin(generateRandomPin(4))}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#264B53] dark:text-[#F0A85E] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>توليد عشوائي</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPin ? 'text' : 'password'}
                    inputMode="numeric"
                    dir="ltr"
                    maxLength={6}
                    value={draftPin}
                    onChange={(e) => setDraftPin(e.target.value.replace(/[^\d٠-٩]/g, '').slice(0, 6))}
                    placeholder="مثال: 4829"
                    className="kh-input w-full min-h-[44px] pl-10 text-sm font-mono font-bold tracking-widest tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#6F6046] dark:text-[#A9B7C0] cursor-pointer"
                    aria-label={showPin ? 'إخفاء رمز PIN' : 'إظهار رمز PIN'}
                  >
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Optional Password */}
              <div>
                <label className="block font-bold text-[#464D52] dark:text-stone-200 mb-1">
                  كلمة مرور إضافية (اختياري — يكفي رمز PIN)
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    dir="ltr"
                    value={draftPassword}
                    onChange={(e) => setDraftPassword(e.target.value)}
                    placeholder="6 خانات على الأقل (اختياري)"
                    className="kh-input w-full min-h-[44px] pl-10 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#6F6046] dark:text-[#A9B7C0] cursor-pointer"
                    aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Granular Permission Matrix */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                  3. الصلاحيات التفصيلية داخل النظام ({draftPermissions.length} صلاحيات مفعّلة)
                </label>
                <p className="text-[11px] text-[#6F6046] dark:text-[#A9B7C0]">
                  لن تظهر للموظف أي شاشات أو أزرار خارج الصلاحيات المحددة أدناه
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDraftPermissions([...ROLE_PERMISSION_PRESETS[draftRole]])}
                className="text-[11px] font-bold text-[#264B53] dark:text-[#F0A85E] hover:underline cursor-pointer"
              >
                استعادة صلاحيات ({STAFF_ROLE_META[draftRole].shortLabel}) الافتراضية
              </button>
            </div>

            <div className="space-y-3">
              {STAFF_PERMISSION_GROUPS.map((group) => {
                const defs = STAFF_PERMISSION_DEFINITIONS.filter((d) => d.group === group.id);
                if (defs.length === 0) return null;
                return (
                  <div
                    key={group.id}
                    className="p-3.5 rounded-2xl bg-[#FBF3E2]/70 dark:bg-[#192932]/85 border border-[#DECDA6] dark:border-[#345E67] space-y-2.5"
                  >
                    <div>
                      <h5 className="text-xs font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                        {group.title}
                      </h5>
                      <p className="text-[11px] text-[#6F6046] dark:text-[#A9B7C0]">
                        {group.subtitle}
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {defs.map((perm) => {
                        const checked = draftPermissions.includes(perm.key);
                        return (
                          <button
                            key={perm.key}
                            type="button"
                            role="switch"
                            aria-checked={checked}
                            onClick={() => handleTogglePermission(perm.key)}
                            className={`text-right p-2.5 rounded-xl border transition-all flex items-start justify-between gap-2.5 cursor-pointer min-h-[54px] ${
                              checked
                                ? 'bg-[#FFFCF5] dark:bg-[#244951] border-[#264B53]/70 dark:border-[#F0A85E]/65'
                                : 'bg-transparent border-[#DECDA6]/70 dark:border-[#345E67]/60 opacity-80 hover:opacity-100'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className="block text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                                {perm.label}
                              </span>
                              <span className="block text-[11px] text-[#6F6046] dark:text-[#A9B7C0] leading-snug mt-0.5">
                                {perm.description}
                              </span>
                            </div>
                            <span
                              className={`mt-0.5 w-10 h-5 rounded-full relative shrink-0 transition-colors ${
                                checked ? 'bg-[#264B53] dark:bg-[#E08A3C]' : 'bg-[#C4B494] dark:bg-[#345E67]'
                              }`}
                            >
                              <span
                                className={`w-3.5 h-3.5 rounded-full bg-white shadow-xs absolute top-[3px] transition-transform ${
                                  checked ? 'left-[22px]' : 'left-[3px]'
                                }`}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 text-xs text-rose-800 dark:text-rose-200 font-bold flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#DECDA6]/70 dark:border-[#345E67]/70">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setEditorMode(null)}
              className="min-h-[44px]"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={isSaving}
              className="min-h-[44px] px-6"
            >
              {editorMode === 'new' ? 'إنشاء الحساب وتفعيل الصلاحيات' : 'حفظ التعديلات'}
            </Button>
          </div>
        </form>
      ) : staffAccounts.length === 0 ? (
        /* Empty state with 3 quick-add role cards matching user's exact example */
        <div className="p-5 rounded-2xl bg-[#FBF3E2]/80 dark:bg-[#141E26] border border-dashed border-[#E08A3C]/55 dark:border-[#345E67] space-y-4">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-[#264B53] text-[#F0A85E] flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-black text-[#1E2B33] dark:text-white">
              ابدأ بإضافة فريق عمل مشغلك بصلاحيات مستقلة
            </h4>
            <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] max-w-lg mx-auto leading-relaxed">
              كل موظف يدخل بحسابه ورمز PIN الخاص به من نفس الجهاز أو من جهاز آخر، وتظهر له فقط الأقسام والوظائف التي تسمح بها.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {ASSIGNABLE_ROLES.map((roleKey) => {
              const meta = STAFF_ROLE_META[roleKey];
              const RoleIcon = getRoleIcon(roleKey);
              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => openCreateForm(roleKey)}
                  className="text-right p-3.5 rounded-2xl bg-[#FFFCF5] dark:bg-[#192932] hover:bg-[#F5E9D0] dark:hover:bg-[#244951] border border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C] transition-all cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-9 h-9 rounded-xl bg-[#264B53]/10 dark:bg-[#264B53] text-[#264B53] dark:text-[#F0A85E] flex items-center justify-center">
                      <RoleIcon className="w-4.5 h-4.5" />
                    </span>
                    <span className="text-[11px] font-black text-[#264B53] dark:text-[#F0A85E] flex items-center gap-0.5">
                      <Plus className="w-3.5 h-3.5" />
                      إضافة
                    </span>
                  </div>
                  <div>
                    <div className="font-black text-xs sm:text-sm text-[#1E2B33] dark:text-white">
                      {meta.label}
                    </div>
                    <p className="text-[11px] text-[#6F6046] dark:text-[#A9B7C0] mt-0.5 leading-snug">
                      {meta.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Staff List */
        <div className="space-y-2.5">
          {staffAccounts.map((acc) => {
            const RoleIcon = getRoleIcon(acc.role);
            const isActiveAcc = acc.isActive !== false;
            const perms = getEffectiveStaffPermissions(acc);
            const isConfirmingDelete = deletingId === acc.id;

            return (
              <div
                key={acc.id}
                className="p-4 rounded-2xl bg-[#FFFCF5] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#F0E2C6] dark:bg-[#244951] text-[#264B53] dark:text-[#F0A85E] border border-[#DECDA6] dark:border-[#345E67] flex items-center justify-center shrink-0">
                      <RoleIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-sm text-[#1E2B33] dark:text-white">
                          {acc.name}
                        </span>
                        <StatusBadge tone={STAFF_ROLE_META[acc.role]?.badgeTone || 'amber'} size="xs">
                          {acc.jobTitle || getRoleArabicLabel(acc.role)}
                        </StatusBadge>
                        <StatusBadge tone={isActiveAcc ? 'emerald' : 'rose'} size="xs">
                          {isActiveAcc ? 'نشط' : 'موقوف'}
                        </StatusBadge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6F6046] dark:text-[#A9B7C0]">
                        <span className="font-mono" dir="ltr">@{acc.username}</span>
                        {acc.phone && (
                          <span className="font-mono tabular-nums" dir="ltr">{acc.phone}</span>
                        )}
                        <span className="flex items-center gap-1 font-bold text-[#264B53] dark:text-[#F0A85E]">
                          <KeyRound className="w-3 h-3" />
                          {acc.hasPin ? 'PIN مفعّل' : 'كلمة مرور فقط'}
                        </span>
                        <span className="tabular-nums font-semibold">
                          {perms.length} صلاحيات مفعّلة
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => openEditForm(acc)}
                      leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                      className="min-h-[40px]"
                    >
                      الصلاحيات و PIN
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleToggleActive(acc)}
                      leftIcon={<Power className="w-3.5 h-3.5" />}
                      className="min-h-[40px]"
                    >
                      {isActiveAcc ? 'إيقاف' : 'تفعيل'}
                    </Button>
                    {!isConfirmingDelete ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingId(acc.id)}
                        className="min-h-[40px] text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/35 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        aria-label={`حذف ${acc.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => void handleDeleteStaff(acc)}
                          className="min-h-[40px]"
                        >
                          تأكيد الحذف
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingId(null)}
                          className="min-h-[40px]"
                        >
                          تراجع
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface StaffManagementModalProps extends StaffManagementPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const StaffManagementModal: React.FC<StaffManagementModalProps> = ({
  isOpen,
  onClose,
  shop,
  currentUser,
  onOpenPinSwitch,
  onOwnerUpdated,
}) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title="إدارة الموظفين والصلاحيات"
      subtitle="تحكّم بحسابات فريقك ورموز PIN والصلاحيات المسموحة لكل موظف"
      icon={<ShieldCheck className="w-5 h-5" />}
    >
      <StaffManagementPanel
        shop={shop}
        currentUser={currentUser}
        onOpenPinSwitch={() => {
          onClose();
          onOpenPinSwitch?.();
        }}
        onOwnerUpdated={onOwnerUpdated}
      />
    </ModalShell>
  );
};
