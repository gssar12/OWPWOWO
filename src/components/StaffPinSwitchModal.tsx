import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  KeyRound,
  Lock,
  Delete,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
  AlertTriangle,
  Scissors,
  UserCheck,
  Calculator,
  Crown,
  Eye,
  EyeOff,
} from 'lucide-react';
import { TailorShop, User, UserRole } from '../types';
import {
  RegisteredAccount,
  fetchWorkshopStaffRoster,
  switchWorkshopStaffWithPin,
} from '../utils/authStorage';
import { getRoleArabicLabel } from '../utils/staffPermissions';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';
import { toast } from './ui/ToastNotification';

interface StaffPinSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  shop: TailorShop;
  currentUser: User | null;
  onSwitchedUser: (user: User) => void;
  onOpenStaffManagement?: () => void;
}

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

const getRoleBadgeTone = (role: UserRole): 'amber' | 'sky' | 'emerald' | 'indigo' => {
  switch (role) {
    case 'owner':
      return 'amber';
    case 'receptionist':
      return 'sky';
    case 'tailor':
      return 'emerald';
    case 'accountant':
      return 'indigo';
    default:
      return 'amber';
  }
};

export const StaffPinSwitchModal: React.FC<StaffPinSwitchModalProps> = ({
  isOpen,
  onClose,
  shop,
  currentUser,
  onSwitchedUser,
  onOpenStaffManagement,
}) => {
  const [roster, setRoster] = useState<RegisteredAccount[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<RegisteredAccount | null>(null);
  const [pinDigits, setPinDigits] = useState('');
  const [usePasswordMode, setUsePasswordMode] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen || !shop?.id) return;
    let cancelled = false;
    setSelectedStaff(null);
    setPinDigits('');
    setPasswordDraft('');
    setErrorMsg(null);
    setUsePasswordMode(false);
    setIsLoading(true);

    fetchWorkshopStaffRoster(shop.id)
      .then((list) => {
        if (cancelled) return;
        const sorted = [...list].sort((a, b) => {
          if (a.role === 'owner' && b.role !== 'owner') return -1;
          if (b.role === 'owner' && a.role !== 'owner') return 1;
          return a.name.localeCompare(b.name, 'ar');
        });
        setRoster(sorted);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, shop?.id]);

  const handleSelectStaff = (member: RegisteredAccount) => {
    if (currentUser && member.id === currentUser.id) {
      toast.info('أنت مسجّل الدخول حالياً بهذا الحساب');
      return;
    }
    setSelectedStaff(member);
    setPinDigits('');
    setPasswordDraft('');
    setErrorMsg(null);
    // If staff member doesn't have a PIN yet and isn't the demo owner, switch to password input
    const isDemoOwnerNoPin = member.id === 'usr-demo-alwessam' && !member.hasPin;
    setUsePasswordMode(!member.hasPin && !isDemoOwnerNoPin);
  };

  const handleConfirmSwitch = useCallback(
    async (explicitSecret?: string) => {
      if (!selectedStaff || isSubmitting) return;
      const isDemoOwnerNoPin = selectedStaff.id === 'usr-demo-alwessam' && !selectedStaff.hasPin;
      const secretPin = explicitSecret !== undefined ? explicitSecret : pinDigits;
      const cleanPass = passwordDraft.trim();

      if (!isDemoOwnerNoPin) {
        if (usePasswordMode) {
          if (!cleanPass) {
            setErrorMsg('يرجى إدخال كلمة المرور للمتابعة.');
            return;
          }
        } else {
          if (secretPin.length < 4 || secretPin.length > 6) {
            setErrorMsg('أدخل رمز PIN المكوّن من 4 إلى 6 أرقام.');
            return;
          }
        }
      }

      setErrorMsg(null);
      setIsSubmitting(true);
      try {
        const res = await switchWorkshopStaffWithPin({
          shopId: shop.id,
          targetUserId: selectedStaff.id,
          ...(usePasswordMode ? { password: cleanPass } : secretPin ? { pin: secretPin } : {}),
        });
        if (!res.success || !res.user) {
          setErrorMsg(res.error || 'رمز الدخول غير صحيح.');
          if (!usePasswordMode) setPinDigits('');
          return;
        }
        toast.success(`مرحباً ${res.user.name} — تم التبديل إلى حساب (${getRoleArabicLabel(res.user.role)})`);
        onSwitchedUser(res.user);
        onClose();
      } catch {
        setErrorMsg('تعذر إتمام التبديل حالياً، حاول مرة أخرى.');
      } finally {
        setIsSubmitting(false);
      }
    },
    [selectedStaff, isSubmitting, pinDigits, passwordDraft, usePasswordMode, shop.id, onSwitchedUser, onClose]
  );

  // Keyboard digit support when PIN pad is open
  useEffect(() => {
    if (!isOpen || !selectedStaff || usePasswordMode) return;
    const isDemoOwnerNoPin = selectedStaff.id === 'usr-demo-alwessam' && !selectedStaff.hasPin;
    if (isDemoOwnerNoPin) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        setErrorMsg(null);
        setPinDigits((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setPinDigits((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && pinDigits.length >= 4) {
        e.preventDefault();
        void handleConfirmSwitch(pinDigits);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, selectedStaff, usePasswordMode, pinDigits, handleConfirmSwitch]);

  const handleDigitClick = (digit: string) => {
    setErrorMsg(null);
    setPinDigits((prev) => (prev.length < 6 ? prev + digit : prev));
  };

  const isDemoOwnerNoPin = Boolean(
    selectedStaff && selectedStaff.id === 'usr-demo-alwessam' && !selectedStaff.hasPin
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title={selectedStaff ? `دخول ${selectedStaff.name}` : 'تبديل الموظف السريع (PIN)'}
      subtitle={
        selectedStaff
          ? `${getRoleArabicLabel(selectedStaff.role)} · ${shop.name}`
          : 'اختر حسابك للدخول السريع من نفس جهاز المشغل'
      }
      icon={<KeyRound className="w-5 h-5" />}
    >
      <div className="space-y-4">
        {!selectedStaff ? (
          <>
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-20 rounded-2xl bg-[#F0E2C6]/60 dark:bg-[#1E2B33]/70 animate-pulse border border-[#DECDA6] dark:border-[#345E67]"
                  />
                ))}
              </div>
            ) : roster.length <= 1 ? (
              <div className="p-5 rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#264B53]/10 dark:bg-[#264B53]/40 text-[#264B53] dark:text-[#F0A85E] flex items-center justify-center mx-auto">
                  <Users className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black text-[#1E2B33] dark:text-[#F2F4F5]">
                    لم يتم إضافة موظفين آخرين بعد
                  </p>
                  <p className="text-xs text-[#6F6046] dark:text-[#A9B7C0] leading-relaxed">
                    يمكن لصاحب المشغل إضافة حسابات للاستقبال والخياطين والمحاسب مع رمز PIN وصلاحيات مخصصة لكل موظف.
                  </p>
                </div>
                {currentUser?.role === 'owner' && onOpenStaffManagement && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      onClose();
                      onOpenStaffManagement();
                    }}
                    className="min-h-[44px]"
                  >
                    إدارة الموظفين والصلاحيات
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {roster.map((member) => {
                  const RoleIcon = getRoleIcon(member.role);
                  const isCurrent = currentUser?.id === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => handleSelectStaff(member)}
                      className={`group w-full text-right p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center gap-3 min-h-[72px] ${
                        isCurrent
                          ? 'bg-[#264B53]/10 dark:bg-[#264B53]/45 border-[#264B53] dark:border-[#F0A85E]/70'
                          : 'bg-[#FFFCF5] dark:bg-[#16242C] border-[#DECDA6] dark:border-[#345E67] hover:border-[#E08A3C] dark:hover:border-[#F0A85E] hover:bg-[#FBF3E2] dark:hover:bg-[#1E333C]'
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                          member.role === 'owner'
                            ? 'bg-gradient-to-b from-[#264B53] to-[#141E26] text-[#F0A85E] border-[#E08A3C]/50'
                            : 'bg-[#F0E2C6]/80 dark:bg-[#244951] text-[#1E2B33] dark:text-[#F0A85E] border-[#DECDA6] dark:border-[#345E67]'
                        }`}
                      >
                        <RoleIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-black text-sm text-[#1E2B33] dark:text-[#F2F4F5] truncate">
                            {member.name}
                          </span>
                          {isCurrent && (
                            <CheckCircle2 className="w-4 h-4 text-[#264B53] dark:text-[#F0A85E] shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge tone={getRoleBadgeTone(member.role)} size="xs">
                            {member.jobTitle || getRoleArabicLabel(member.role)}
                          </StatusBadge>
                          {member.hasPin && (
                            <span className="text-[11px] font-bold text-[#6F6046] dark:text-[#A9B7C0] flex items-center gap-0.5">
                              <KeyRound className="w-3 h-3 text-[#E08A3C]" />
                              PIN
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {currentUser?.role === 'owner' && onOpenStaffManagement && roster.length > 1 && (
              <div className="pt-2 border-t border-[#DECDA6]/70 dark:border-[#345E67]/70 flex items-center justify-between gap-2">
                <span className="text-xs text-[#6F6046] dark:text-[#A9B7C0]">
                  هل تريد تعديل الصلاحيات أو إضافة موظف؟
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onOpenStaffManagement();
                  }}
                  className="min-h-[40px]"
                >
                  إدارة الطاقم
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setSelectedStaff(null);
                setPinDigits('');
                setPasswordDraft('');
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#264B53] dark:text-[#F0A85E] hover:underline cursor-pointer min-h-[36px]"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة لقائمة الموظفين</span>
            </button>

            {isDemoOwnerNoPin ? (
              <div className="p-4 rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] space-y-3 text-center">
                <ShieldCheck className="w-9 h-9 text-[#264B53] dark:text-[#F0A85E] mx-auto" />
                <p className="text-xs text-[#464D52] dark:text-[#C5D2D8] leading-relaxed">
                  لم تقم بتعيين رمز PIN لحساب صاحب المشغل بعد. يمكنك العودة الآن لحساب المالك، وننصح بتعيين رمز PIN لحماية صلاحيات الإدارة.
                </p>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  loading={isSubmitting}
                  onClick={() => void handleConfirmSwitch('')}
                  className="w-full min-h-[46px]"
                >
                  العودة لحساب صاحب المشغل
                </Button>
              </div>
            ) : usePasswordMode ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleConfirmSwitch();
                }}
                className="space-y-3"
              >
                <label className="block text-xs font-bold text-[#1E2B33] dark:text-[#F2F4F5]">
                  كلمة المرور لحساب {selectedStaff.name}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoFocus
                    value={passwordDraft}
                    onChange={(e) => {
                      setErrorMsg(null);
                      setPasswordDraft(e.target.value);
                    }}
                    placeholder="أدخل كلمة المرور"
                    className="kh-input w-full min-h-[46px] pl-11 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#6F6046] dark:text-[#A9B7C0] cursor-pointer"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 text-xs text-rose-800 dark:text-rose-200 font-bold flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1">
                  {selectedStaff.hasPin && (
                    <button
                      type="button"
                      onClick={() => {
                        setUsePasswordMode(false);
                        setErrorMsg(null);
                      }}
                      className="text-xs font-bold text-[#264B53] dark:text-[#F0A85E] hover:underline cursor-pointer"
                    >
                      الدخول برمز PIN
                    </button>
                  )}
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    loading={isSubmitting}
                    className="mr-auto min-h-[46px] px-6"
                  >
                    تأكيد الدخول
                  </Button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                {/* PIN Dots Indicator */}
                <div className="p-4 rounded-2xl bg-[#FBF3E2] dark:bg-[#141E26] border border-[#DECDA6] dark:border-[#345E67] flex flex-col items-center gap-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0]">
                    <Lock className="w-3.5 h-3.5 text-[#E08A3C]" />
                    <span>أدخل رمز PIN الخاص بك (4 إلى 6 أرقام)</span>
                  </div>
                  <div dir="ltr" className="flex items-center justify-center gap-3 py-1">
                    {[0, 1, 2, 3, 4, 5].map((idx) => {
                      const filled = idx < pinDigits.length;
                      const isOptionalSlot = idx >= 4;
                      return (
                        <span
                          key={idx}
                          className={`w-4 h-4 rounded-full transition-all duration-150 ${
                            filled
                              ? 'bg-[#264B53] dark:bg-[#F0A85E] scale-110 shadow-sm'
                              : isOptionalSlot
                              ? 'border border-dashed border-[#B2A07F] dark:border-[#345E67]'
                              : 'border-2 border-[#B2A07F] dark:border-[#4A747D]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 text-xs text-rose-800 dark:text-rose-200 font-bold flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Tactile PIN Keypad */}
                <div dir="ltr" className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleDigitClick(digit)}
                      className="min-h-[54px] rounded-2xl bg-[#FFFCF5] dark:bg-[#1A2D36] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] border border-[#DECDA6] dark:border-[#345E67] text-lg font-black text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums transition-all active:scale-95 cursor-pointer"
                    >
                      {digit}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={isSubmitting || pinDigits.length === 0}
                    onClick={() => setPinDigits('')}
                    className="min-h-[54px] rounded-2xl bg-[#F5E9D0]/70 dark:bg-[#141E26] hover:bg-[#EBD8B3] dark:hover:bg-[#203540] border border-[#DECDA6] dark:border-[#345E67] text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] transition-all active:scale-95 cursor-pointer disabled:opacity-45"
                  >
                    مسح
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleDigitClick('0')}
                    className="min-h-[54px] rounded-2xl bg-[#FFFCF5] dark:bg-[#1A2D36] hover:bg-[#F0E2C6] dark:hover:bg-[#264B53] border border-[#DECDA6] dark:border-[#345E67] text-lg font-black text-[#1E2B33] dark:text-[#F2F4F5] tabular-nums transition-all active:scale-95 cursor-pointer"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting || pinDigits.length === 0}
                    onClick={() => setPinDigits((p) => p.slice(0, -1))}
                    aria-label="حذف رقم"
                    className="min-h-[54px] rounded-2xl bg-[#F5E9D0]/70 dark:bg-[#141E26] hover:bg-[#EBD8B3] dark:hover:bg-[#203540] border border-[#DECDA6] dark:border-[#345E67] text-[#1E2B33] dark:text-[#F2F4F5] flex items-center justify-center transition-all active:scale-95 cursor-pointer disabled:opacity-45"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setUsePasswordMode(true);
                      setErrorMsg(null);
                    }}
                    className="text-xs font-bold text-[#6F6046] dark:text-[#A9B7C0] hover:text-[#1E2B33] dark:hover:text-[#F0A85E] cursor-pointer"
                  >
                    استخدام كلمة المرور بدلاً من PIN
                  </button>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    loading={isSubmitting}
                    disabled={pinDigits.length < 4}
                    onClick={() => void handleConfirmSwitch(pinDigits)}
                    className="w-full sm:w-auto min-h-[46px] px-8"
                  >
                    دخول الآن
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
