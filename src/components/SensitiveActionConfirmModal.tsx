import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  ShieldAlert,
  Lock,
  CheckCircle,
  ShieldX,
  Eye,
  EyeOff,
  Clock,
} from 'lucide-react';
import { SensitiveActionRequest } from '../types';
import {
  hasAdminPermission,
  PERMISSION_LABELS,
  validateSensitiveActionWithServer,
} from '../utils/rbacSecurity';
import {
  getLockoutStatus,
  recordFailedAttempt,
  clearFailedAttempts,
  addSecurityLog,
  verifyAdminPinOnServer,
  isAdminPinRequired,
} from '../utils/authStorage';
import { generateSecureId } from '../utils/cryptoSecurity';
import { normalizeNumericDigits } from '../utils/offlineAuth';
import { Button, ModalShell, StatusBadge } from './ui/DesignSystem';

interface SensitiveActionConfirmModalProps {
  isOpen: boolean;
  request: SensitiveActionRequest | null;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}

export const SensitiveActionConfirmModal: React.FC<SensitiveActionConfirmModalProps> = ({
  isOpen,
  request,
  onClose,
  onConfirm,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lockoutSec, setLockoutSec] = useState(0);

  const SENSITIVE_LOCK_KEY = 'sensitive_action_security_pin';

  useEffect(() => {
    if (!isOpen) return;
    setPinInput('');
    setErrorMsg('');
    const lock = getLockoutStatus(SENSITIVE_LOCK_KEY);
    setLockoutSec(lock.isLocked ? lock.remainingSeconds : 0);
  }, [isOpen]);

  useEffect(() => {
    if (lockoutSec <= 0) return;
    const timer = setInterval(() => {
      setLockoutSec((prev) => {
        if (prev <= 1) {
          setErrorMsg('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSec]);

  if (!request) return null;

  const isAuthorized = hasAdminPermission(request.requiredPermission);
  const isCritical = request.severity === 'critical';
  const requiresPin = request.requiresPin !== false && isAdminPinRequired();

  const handleExecute = async () => {
    setErrorMsg('');

    if (!hasAdminPermission(request.requiredPermission)) {
      setErrorMsg(
        `غير مصرح: حسابك لا يملك صلاحية [${
          PERMISSION_LABELS[request.requiredPermission]?.title || request.requiredPermission
        }] لتنفيذ هذا الإجراء.`
      );
      return;
    }

    const lockStatus = getLockoutStatus(SENSITIVE_LOCK_KEY);
    if (lockStatus.isLocked) {
      setLockoutSec(lockStatus.remainingSeconds);
      setErrorMsg(
        `تم تجميد التحقق مؤقتاً لأسباب أمنية. يرجى الانتظار ${lockStatus.remainingSeconds} ثانية.`
      );
      return;
    }

    const cleanPin = pinInput.trim();
    if (requiresPin && !cleanPin) {
      setErrorMsg('يرجى إدخال رمز PIN الأمان لتأكيد العملية.');
      return;
    }

    try {
      setIsSubmitting(true);

      if (requiresPin) {
        const pinResult = await verifyAdminPinOnServer(cleanPin);
        if (!pinResult.success) {
          if (pinResult.isLocked) {
            setLockoutSec(pinResult.remainingSeconds || 60);
            setErrorMsg(
              pinResult.error ||
                'تم استنفاد المحاولات! تم قفل تأكيد العمليات الحساسة مؤقتاً لحماية النظام.'
            );
          } else {
            const attempt = recordFailedAttempt(SENSITIVE_LOCK_KEY, 'SENSITIVE_PIN', true);
            if (attempt.isLocked) {
              setLockoutSec(attempt.remainingSeconds || 60);
            }
            setErrorMsg(
              pinResult.error ||
                `رمز PIN الأمان غير صحيح! متبقي لديك (${attempt.remainingAttempts}) محاولات.`
            );
          }

          addSecurityLog({
            id: generateSecureId('sec-sens-fail', 4),
            timestamp:
              new Date().toLocaleTimeString('ar-SA', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }) +
              ' - ' +
              new Date().toISOString().slice(0, 10),
            type: 'admin_failed',
            identifier: 'SENSITIVE_ACTION',
            ipOrDevice: 'تأكيد عملية حساسة',
            details: `محاولة غير مصرح بها أو رمز PIN غير صحيح لتنفيذ إجراء: ${request.title}`,
          });
          return;
        }

        clearFailedAttempts(SENSITIVE_LOCK_KEY, 'SENSITIVE_PIN', true);
      }

      const authCheck = await validateSensitiveActionWithServer({
        actionType: request.actionType || 'SENSITIVE_ACTION',
        requiredPermission: request.requiredPermission,
        targetId: request.targetId,
        targetName: request.targetName,
        details: request.description,
      });

      if (!authCheck.authorized) {
        setErrorMsg(authCheck.error || 'تم رفض العملية من الخادم لعدم كفاية الصلاحيات.');
        return;
      }

      await Promise.resolve(onConfirm());

      addSecurityLog({
        id: generateSecureId('sec-sens-exec', 4),
        timestamp:
          new Date().toLocaleTimeString('ar-SA', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }) +
          ' - ' +
          new Date().toISOString().slice(0, 10),
        type: 'admin_success',
        identifier: request.actionType || 'SENSITIVE_ACTION',
        ipOrDevice: 'تأكيد عملية حساسة بـ PIN',
        details: `تم تنفيذ العملية الحساسة [${request.title}] بنجاح بعد التحقق من الخادم وتصريح الصلاحيات.`,
      });

      setPinInput('');
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء تنفيذ العملية.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      closeOnBackdropClick={!isSubmitting}
      zIndexClass="z-[70]"
      size="lg"
      headerTone={isCritical ? 'rose' : 'amber'}
      title={request.title}
      badge={
        <StatusBadge tone={isCritical ? 'rose' : 'amber'} size="xs">
          {isCritical ? 'عملية عالية الخطورة' : 'تأكيد إجراء حساس'}
        </StatusBadge>
      }
      icon={
        isCritical ? (
          <ShieldAlert className="w-5 h-5 text-rose-300" />
        ) : (
          <AlertTriangle className="w-5 h-5 text-amber-300" />
        )
      }
      footer={
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 w-full">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto"
          >
            إلغاء الأمر
          </Button>
          <Button
            type="button"
            variant={!isAuthorized ? 'secondary' : isCritical ? 'danger' : 'luxury'}
            loading={isSubmitting}
            onClick={handleExecute}
            disabled={
              !isAuthorized ||
              isSubmitting ||
              lockoutSec > 0 ||
              (requiresPin && pinInput.length < 4)
            }
            leftIcon={!isAuthorized ? <ShieldX className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
            className="w-full sm:w-auto"
          >
            {isSubmitting
              ? 'جاري التحقق والتنفيذ...'
              : !isAuthorized
              ? 'غير مصرح (ممنوع)'
              : request.confirmText || 'تأكيد التنفيذ'}
          </Button>
        </div>
      }
    >
      {request.targetName && (
        <div className="bg-[#ECE2CE] dark:bg-[#0F1B23] border border-[#C9B99B] dark:border-[#304750] rounded-xl p-3.5 flex items-center justify-between text-xs">
          <span className="text-[#4F565B] dark:text-[#93A1AA] font-bold">العنصر المستهدف:</span>
          <span className="font-black text-[#171C20] dark:text-white">{request.targetName}</span>
        </div>
      )}

      <p className="text-[#171C20] dark:text-[#C5CDD2] leading-relaxed text-sm font-medium">
        {request.description}
      </p>

      {request.details && (
        <div className="text-xs text-[#4F565B] dark:text-[#93A1AA] bg-[#ECE2CE] dark:bg-[#0F1B23] p-3 rounded-xl border border-[#C9B99B] dark:border-[#304750] leading-normal">
          {request.details}
        </div>
      )}

      {lockoutSec > 0 && (
        <div className="p-3 bg-[#C44B5C]/12 dark:bg-[#C44B5C]/20 border border-[#C44B5C]/35 text-[#992F3E] dark:text-[#E28592] rounded-xl text-xs font-bold flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-[#C44B5C] dark:text-[#E28592] shrink-0" />
          <span>معلق مؤقتاً: متبقي {lockoutSec} ثانية قبل إعادة المحاولة</span>
        </div>
      )}

      {!isAuthorized ? (
        <div className="p-4 rounded-2xl bg-[#C44B5C]/12 dark:bg-[#C44B5C]/20 border border-[#C44B5C]/35 text-[#992F3E] dark:text-[#E28592] text-xs space-y-2">
          <div className="flex items-center gap-2 font-black text-[#992F3E] dark:text-[#E28592] text-sm">
            <ShieldX className="w-5 h-5 text-[#C44B5C] dark:text-[#E28592] shrink-0" />
            <span>إجراء محجوب أمنياً: حسابك غير مصرح له بتنفيذ هذه العملية</span>
          </div>
          <p className="text-[#171C20] dark:text-[#C5CDD2] leading-relaxed">
            يتطلب تنفيذ هذا الإجراء امتلاك تصريح{' '}
            <strong className="text-[#8B5128] dark:text-[#C0AA96] font-bold">
              [{PERMISSION_LABELS[request.requiredPermission]?.title || request.requiredPermission}]
            </strong>
            . الحساب الإداري الحالي لا يمتلك الصلاحية المطلوبة لمنع الأخطاء وحماية البيانات.
          </p>
        </div>
      ) : requiresPin ? (
        <div className="pt-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-xs font-bold text-[#171C20] dark:text-[#C5CDD2]">
              أدخل رمز PIN الأمان السري (6 أرقام) لتأكيد العملية:
            </label>
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="text-[11px] min-h-[34px] sm:min-h-0 px-1.5 sm:px-0 text-[#8B5128] dark:text-[#C0AA96] hover:underline font-bold flex items-center gap-1 cursor-pointer"
            >
              {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPin ? 'إخفاء' : 'إظهار الرمز'}</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 sm:gap-2 py-1" dir="ltr">
            {[0, 1, 2, 3, 4, 5].map((index) => {
              const digit = pinInput[index];
              const isFilled = digit !== undefined;
              const isCurrent = pinInput.length === index;
              return (
                <div
                  key={index}
                  className={`w-9 h-11 sm:w-10 sm:h-12 rounded-xl border flex items-center justify-center font-mono text-base font-black transition-all ${
                    isFilled
                      ? 'border-[#B87542] bg-[#B87542]/12 dark:bg-[#B87542]/20 text-[#8B5128] dark:text-[#C0AA96] shadow-2xs'
                      : isCurrent
                      ? 'border-[#B87542] bg-[#F9F3E6] dark:bg-[#1B2B34] ring-1 ring-[#B87542]/30'
                      : 'border-[#C9B99B] dark:border-[#304750] bg-[#ECE2CE] dark:bg-[#0F1B23] text-[#666B6E]'
                  }`}
                >
                  {isFilled ? (showPin ? digit : '●') : ''}
                </div>
              );
            })}
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[#666B6E] dark:text-[#93A1AA] pointer-events-none" />
            <input
              type={showPin ? 'text' : 'password'}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={pinInput}
              onChange={(e) => {
                const val = normalizeNumericDigits(e.target.value).replace(/\D/g, '').slice(0, 8);
                setPinInput(val);
                if (errorMsg) setErrorMsg('');
              }}
              disabled={isSubmitting || lockoutSec > 0}
              placeholder="أدخل رمز PIN عبر الكيبورد أو الأزرار..."
              className="kh-input !pr-10 !pl-4 font-mono tracking-widest text-center text-xs sm:text-sm"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 pt-1 max-w-[240px] mx-auto text-xs font-mono font-bold" dir="ltr">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={isSubmitting || lockoutSec > 0}
                onClick={() => {
                  if (pinInput.length < 8) {
                    setPinInput((prev) => prev + digit);
                    if (errorMsg) setErrorMsg('');
                  }
                }}
                className="min-h-[44px] py-2 bg-[#F9F3E6] hover:bg-[#DDD0B8] active:bg-[#B87542] active:text-white dark:bg-[#1B2B34] dark:hover:bg-[#22353E] border border-[#C9B99B] dark:border-[#304750] rounded-xl text-[#171C20] dark:text-white transition-colors cursor-pointer text-sm disabled:opacity-50"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              disabled={isSubmitting || lockoutSec > 0}
              onClick={() => setPinInput('')}
              className="min-h-[44px] py-2 bg-[#ECE2CE] hover:bg-[#DDD0B8] dark:bg-[#0F1B23] dark:hover:bg-[#22353E] text-[#4F565B] dark:text-[#93A1AA] rounded-xl text-xs font-sans font-bold transition-colors cursor-pointer border border-[#C9B99B] dark:border-[#304750] disabled:opacity-50"
            >
              مسح
            </button>
            <button
              type="button"
              disabled={isSubmitting || lockoutSec > 0}
              onClick={() => {
                if (pinInput.length < 8) {
                  setPinInput((prev) => prev + '0');
                  if (errorMsg) setErrorMsg('');
                }
              }}
              className="min-h-[44px] py-2 bg-[#F9F3E6] hover:bg-[#DDD0B8] active:bg-[#B87542] active:text-white dark:bg-[#1B2B34] dark:hover:bg-[#22353E] border border-[#C9B99B] dark:border-[#304750] rounded-xl text-[#171C20] dark:text-white transition-colors cursor-pointer text-sm disabled:opacity-50"
            >
              0
            </button>
            <button
              type="button"
              disabled={isSubmitting || lockoutSec > 0}
              onClick={() => setPinInput((prev) => prev.slice(0, -1))}
              className="min-h-[44px] py-2 bg-[#ECE2CE] hover:bg-[#DDD0B8] dark:bg-[#0F1B23] dark:hover:bg-[#22353E] text-[#4F565B] dark:text-[#93A1AA] rounded-xl text-xs font-sans font-bold transition-colors cursor-pointer border border-[#C9B99B] dark:border-[#304750] disabled:opacity-50"
            >
              ⌫
            </button>
          </div>
        </div>
      ) : null}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-[#C44B5C]/12 dark:bg-[#C44B5C]/15 border border-[#C44B5C]/35 text-[#992F3E] dark:text-[#E28592] text-xs flex items-center gap-2 font-bold">
          <AlertTriangle className="w-4 h-4 shrink-0 text-[#C44B5C] dark:text-[#E28592]" />
          <span>{errorMsg}</span>
        </div>
      )}
    </ModalShell>
  );
};
