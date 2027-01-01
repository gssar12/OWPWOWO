import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  X,
  Eye,
  EyeOff,
  Clock,
  ShieldCheck,
  User as UserIcon,
  Lock,
  ArrowLeft,
  HelpCircle,
  AlertCircle,
  Copy,
  Check,
  Wand2,
  WifiOff,
  ArrowUpCircle,
  Loader2,
  Gauge
} from 'lucide-react';
import { User, AdminRole } from '../types';
import { AtelierButtonOrnaments } from './ui/AtelierCraftVectors';
import {
  setCurrentUser,
  getLockoutStatus,
  addSecurityLog,
  getCurrentUser,
  fetchAdminBootstrapStatus,
  claimAdminBootstrap,
  loginAdminUnifiedOnServer,
  resetSuperAdminPasswordWithGoogle,
  loginWorkshopOnServer,
  fetchWorkshopBootstrapStatus,
  loginDemoWorkshopOnServer,
  loginStressWorkshopOnServer,
  claimDemoWorkshopPasswordOnServer,
  WorkshopBootstrapStatus
} from '../utils/authStorage';
import { generateSecureId, lockPortalGate } from '../utils/cryptoSecurity';
import { getAdminAccounts, SUPER_ADMIN_PRIMARY_EMAIL } from '../utils/rbacSecurity';
import { setAdminAuthenticated } from '../utils/adminStorage';
import { applyDisplaySettings, getWorkshopPreferences } from '../utils/themeStorage';
import { GhorzahEmblem } from './AppLogo';
import { PWAInstallButton } from './PWAInstallControl';
import { LoginVisualPanel } from './LoginVisualPanel';
import { LoginIntroCurtain } from './LoginIntroCurtain';
import luxuryAtelierEditorialImg from '../assets/images/ghurza_editorial_login_4k_1798299659856.jpg';
import {
  hasOfflineAdminUsername,
  normalizeNumericDigits,
  setOfflineAdminGateUnlocked
} from '../utils/offlineAuth';
import { generateRecoveryCodes } from '../utils/biometricAuth';
import { useOnlineStatus } from '../utils/usePWAInstall';
import { copyTextToClipboard } from '../utils/clipboard';
import { auth, isAdminGoogleUser, signInWithGooglePopup } from '../lib/firebase';
import { pullAdminAuthFromCloud } from '../services/adminCloudAuthService';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
  onOpenAdmin?: () => void;
  currentUser?: User | null;
  initialTab?: 'credentials' | 'admin';
  isForcedLock?: boolean;
}

type IntroPhase = 'entering' | 'parting' | 'done';

const REMEMBER_PREF_STORAGE_KEY = 'ghorzah_login_remember_v1';

function loadRememberPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(REMEMBER_PREF_STORAGE_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

function saveRememberPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMEMBER_PREF_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // storage unavailable
  }
}

function isKnownAdminIdentifier(rawId: string): boolean {
  const lower = rawId.trim().toLowerCase();
  if (!lower) return false;
  if (lower === SUPER_ADMIN_PRIMARY_EMAIL) return true;
  if (hasOfflineAdminUsername(lower)) return true;
  const accounts = getAdminAccounts();
  return accounts.some(
    (a) =>
      a.username?.trim().toLowerCase() === lower ||
      a.email?.trim().toLowerCase() === lower
  );
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onOpenAdmin,
  isForcedLock = false
}) => {
  const { isOnline } = useOnlineStatus();
  const [introPhase, setIntroPhase] = useState<IntroPhase>('entering');

  // Single unified login form state (workshops, employees, and silent admin routing)
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState<boolean>(() => loadRememberPreference());
  const [errorMsg, setErrorMsg] = useState('');
  const [lockoutSec, setLockoutSec] = useState<number>(0);
  const [lockoutTotalSec, setLockoutTotalSec] = useState<number>(60);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  // Silent secondary verification state (only revealed if required after admin credential check)
  const [requiresInlinePin, setRequiresInlinePin] = useState(false);
  const [inlinePin, setInlinePin] = useState('');
  const [showInlinePin, setShowInlinePin] = useState(false);
  const [canResetSuperAdminPass, setCanResetSuperAdminPass] = useState(false);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [copiedDomainHost, setCopiedDomainHost] = useState(false);

  // Server-backed demo & stress-test workshop state
  const [demoWorkshopInfo, setDemoWorkshopInfo] = useState<
    WorkshopBootstrapStatus['demoWorkshop'] | null
  >(null);
  const [stressWorkshopInfo, setStressWorkshopInfo] = useState<
    WorkshopBootstrapStatus['stressWorkshop'] | null
  >(null);
  const [showDemoClaimForm, setShowDemoClaimForm] = useState(false);
  const [demoClaimPass, setDemoClaimPass] = useState('');
  const [showDemoClaimPass, setShowDemoClaimPass] = useState(true);
  const [copiedDemoPass, setCopiedDemoPass] = useState(false);
  const [legalDocModal, setLegalDocModal] = useState<'privacy' | 'terms' | null>(null);

  // Desktop cursor lighting & depth parallax state (throttled via requestAnimationFrame)
  const [pointerOffset, setPointerOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const pointerRafRef = useRef<number | null>(null);
  const pointerPendingRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const introTimerA = useRef<number | null>(null);
  const introTimerB = useRef<number | null>(null);

  // Input refs for keyboard Enter progression & validation focus
  const identifierInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const inlinePinInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (pointerRafRef.current !== null) {
        window.cancelAnimationFrame(pointerRafRef.current);
      }
    };
  }, []);

  // Maintain calm daylight palette while login modal is open
  useLayoutEffect(() => {
    if (typeof document === 'undefined') return;
    if (isOpen) {
      document.documentElement.classList.remove('dark');
    } else if (getCurrentUser()) {
      applyDisplaySettings(getWorkshopPreferences());
    }
    return () => {
      if (getCurrentUser()) {
        applyDisplaySettings(getWorkshopPreferences());
      } else {
        document.documentElement.classList.remove('dark');
      }
    };
  }, [isOpen]);

  // Cinematic curtain sequence on open (respects prefers-reduced-motion)
  useEffect(() => {
    if (introTimerA.current !== null) window.clearTimeout(introTimerA.current);
    if (introTimerB.current !== null) window.clearTimeout(introTimerB.current);

    if (!isOpen) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setIntroPhase('done');
      return;
    }

    setIntroPhase('entering');
    introTimerA.current = window.setTimeout(() => {
      setIntroPhase('parting');
    }, 620);
    introTimerB.current = window.setTimeout(() => {
      setIntroPhase('done');
    }, 1150);

    return () => {
      if (introTimerA.current !== null) window.clearTimeout(introTimerA.current);
      if (introTimerB.current !== null) window.clearTimeout(introTimerB.current);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setIdentifier('');
    setPassword('');
    setShowPassword(false);
    setShowForgotHelp(false);
    setCapsLockOn(false);
    setRequiresInlinePin(false);
    setInlinePin('');
    setShowInlinePin(false);
    setCanResetSuperAdminPass(false);
    setUnauthorizedDomainHost(null);
    setCopiedDomainHost(false);
    setShowDemoClaimForm(false);
    setDemoClaimPass('');
    setCopiedDemoPass(false);
    setRememberMe(loadRememberPreference());
    setOfflineAdminGateUnlocked(false);
    lockPortalGate();

    const adminLock = getLockoutStatus('offline_admin_unified');
    if (adminLock.isLocked) {
      setLockoutSec(adminLock.remainingSeconds);
      setLockoutTotalSec(Math.max(60, adminLock.remainingSeconds));
    }

    fetchWorkshopBootstrapStatus().then((wksSt) => {
      if (wksSt.demoWorkshop) {
        setDemoWorkshopInfo(wksSt.demoWorkshop);
      }
      if (wksSt.stressWorkshop) {
        setStressWorkshopInfo(wksSt.stressWorkshop);
      }
    });
  }, [isOpen]);

  const handleSkipIntro = () => {
    if (introPhase === 'done') return;
    if (introTimerA.current !== null) window.clearTimeout(introTimerA.current);
    if (introTimerB.current !== null) window.clearTimeout(introTimerB.current);
    if (introPhase === 'entering') {
      setIntroPhase('parting');
      introTimerB.current = window.setTimeout(() => {
        setIntroPhase('done');
      }, 650);
    } else {
      setIntroPhase('done');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (introPhase !== 'done' && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) {
        e.preventDefault();
        handleSkipIntro();
        return;
      }
      if (e.key !== 'Escape') return;
      if (legalDocModal) {
        setLegalDocModal(null);
        return;
      }
      if (showForgotHelp) {
        setShowForgotHelp(false);
        return;
      }
      if (!isForcedLock) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, introPhase, showForgotHelp, legalDocModal, isForcedLock, onClose]);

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

  if (!isOpen) return null;

  const handleDesktopMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (typeof window === 'undefined' || window.innerWidth < 1024) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(-0.5, Math.min(0.5, (e.clientX - rect.left) / rect.width - 0.5));
    const ny = Math.max(-0.5, Math.min(0.5, (e.clientY - rect.top) / rect.height - 0.5));
    pointerPendingRef.current = { x: +nx.toFixed(3), y: +ny.toFixed(3) };
    if (pointerRafRef.current === null) {
      pointerRafRef.current = window.requestAnimationFrame(() => {
        pointerRafRef.current = null;
        setPointerOffset(pointerPendingRef.current);
      });
    }
  };

  const handleDesktopMouseLeave = () => {
    pointerPendingRef.current = { x: 0, y: 0 };
    setPointerOffset({ x: 0, y: 0 });
  };

  const handlePasswordKeyCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
  };

  const handleToggleRememberMe = (checked: boolean) => {
    setRememberMe(checked);
    saveRememberPreference(checked);
  };

  const handleCopyUnauthorizedDomain = async () => {
    if (!unauthorizedDomainHost) return;
    const ok = await copyTextToClipboard(unauthorizedDomainHost);
    if (ok) {
      setCopiedDomainHost(true);
      window.setTimeout(() => setCopiedDomainHost(false), 2500);
    }
  };

  const generateEasyDemoCode = () => {
    const letters = 'abcdefghkmnpqrstuvwxyz';
    const digits = '23456789';
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const prefix = letters[bytes[0] % letters.length] + letters[bytes[1] % letters.length];
    const numbers = Array.from(bytes.slice(2), (b) => digits[b % digits.length]).join('');
    setDemoClaimPass(`${prefix}${numbers}`);
    setShowDemoClaimPass(true);
    setCopiedDemoPass(false);
    setErrorMsg('');
  };

  const handleCopyDemoPassword = async () => {
    if (!demoClaimPass.trim()) return;
    const ok = await copyTextToClipboard(demoClaimPass.trim());
    if (ok) {
      setCopiedDemoPass(true);
      setTimeout(() => setCopiedDemoPass(false), 2500);
    }
  };

  const handleInstantDemoLogin = async () => {
    setErrorMsg('');
    try {
      setIsSubmittingAuth(true);
      const res = await loginDemoWorkshopOnServer();
      if (res.success && res.user) {
        setCurrentUser(res.user);
        onLoginSuccess(res.user);
        onClose();
      } else {
        setErrorMsg(res.error || 'تعذر فتح المشغل التجريبي حالياً.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleInstantStressLogin = async () => {
    setErrorMsg('');
    try {
      setIsSubmittingAuth(true);
      const res = await loginStressWorkshopOnServer();
      if (res.success && res.user) {
        setCurrentUser(res.user);
        onLoginSuccess(res.user);
        onClose();
      } else {
        setErrorMsg(res.error || 'تعذر فتح مشغل اختبار الضغط حالياً.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleClaimDemoPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanPass = demoClaimPass.trim();
    if (cleanPass.length < 4) {
      setErrorMsg('كلمة مرور المشغل التجريبي يجب أن لا تقل عن 4 خانات.');
      return;
    }

    try {
      setIsSubmittingAuth(true);
      const res = await claimDemoWorkshopPasswordOnServer(cleanPass);
      if (res.success && res.user) {
        setDemoWorkshopInfo((prev) =>
          prev ? { ...prev, hasPasswordConfigured: true } : prev
        );
        setShowDemoClaimForm(false);
        setDemoClaimPass('');
        setCurrentUser(res.user);
        onLoginSuccess(res.user);
        onClose();
      } else {
        setErrorMsg(res.error || 'تعذر حفظ كلمة مرور المشغل التجريبي.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const syncSuperAdminCloudVaultSilently = async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    if (!isOnline) {
      return {
        ok: false,
        error: 'يرجى الاتصال بالإنترنت لإتمام التحقق والمزامنة.'
      };
    }
    if (!isAdminGoogleUser(auth.currentUser)) {
      const gRes = await signInWithGooglePopup();
      if (!gRes.success || !gRes.user) {
        if (
          gRes.code === 'auth/unauthorized-domain' &&
          typeof window !== 'undefined' &&
          window.location.hostname
        ) {
          setUnauthorizedDomainHost(window.location.hostname);
        }
        return {
          ok: false,
          error: gRes.error || 'يرجى تأكيد ملكية الحساب عبر نافذة التحقق للمتابعة.'
        };
      }
      if (!isAdminGoogleUser(gRes.user)) {
        return {
          ok: false,
          error: 'هذا الحساب غير مصرح له بهذه الصلاحية.'
        };
      }
    }
    setUnauthorizedDomainHost(null);
    try {
      await pullAdminAuthFromCloud();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'تعذر مزامنة بيانات التحقق السحابية حالياً. تحقق من الاتصال وأعد المحاولة.'
      };
    }
  };

  const completeAdminLogin = (role: AdminRole, username: string) => {
    setAdminAuthenticated(true, role);
    setRequiresInlinePin(false);
    setInlinePin('');
    setUnauthorizedDomainHost(null);
    addSecurityLog({
      id: generateSecureId('sec', 4),
      timestamp:
        new Date().toLocaleTimeString('ar-SA', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        }) +
        ' - ' +
        new Date().toISOString().slice(0, 10),
      type: 'admin_success',
      identifier: username,
      ipOrDevice: 'بوابة الدخول الموحدة',
      details: `تم تسجيل الدخول بنجاح للحساب (${username}).`
    });
    if (onOpenAdmin) {
      onOpenAdmin();
    } else {
      onClose();
    }
  };

  // Silent admin authentication path (supports Super Admin primary account + created sub-admins,
  // first-run automatic password claim for Super Admin, and cross-device Netlify Firestore sync)
  const attemptSilentAdminLogin = async (
    cleanId: string,
    cleanPass: string,
    pinValue?: string
  ): Promise<{ handled: boolean }> => {
    const lowerId = cleanId.toLowerCase();
    const isPrimarySuperAdmin = lowerId === SUPER_ADMIN_PRIMARY_EMAIL;
    const normalizedPass = normalizeNumericDigits(cleanPass);

    let adminRes = await loginAdminUnifiedOnServer({
      username: lowerId,
      password: normalizedPass,
      pin: pinValue?.trim() || undefined
    });

    // 1. First-run automatic setup for primary Super Admin (no separate setup screen needed)
    if (!adminRes.success && adminRes.needsSetup && isPrimarySuperAdmin) {
      if (normalizedPass.length < 6) {
        setErrorMsg('كلمة المرور يجب أن لا تقل عن 6 خانات.');
        return { handled: true };
      }
      const generatedCodes = generateRecoveryCodes(4);
      let claimRes = await claimAdminBootstrap({
        masterPassword: normalizedPass,
        recoveryCodes: generatedCodes
      });

      if (!claimRes.success && claimRes.requiresGoogleAdmin && isOnline) {
        const synced = await syncSuperAdminCloudVaultSilently();
        if (!synced.ok) {
          setErrorMsg(synced.error || 'تعذر تأكيد ملكية الحساب.');
          return { handled: true };
        }
        const stAfterSync = await fetchAdminBootstrapStatus();
        if (stAfterSync.needsSetup) {
          claimRes = await claimAdminBootstrap({
            masterPassword: normalizedPass,
            recoveryCodes: generatedCodes
          });
        } else {
          claimRes = { success: true };
        }
      }

      if (!claimRes.success && !claimRes.alreadyInitialized) {
        setErrorMsg(claimRes.error || 'تعذر حفظ كلمة المرور. حاول مرة أخرى.');
        return { handled: true };
      }

      adminRes = await loginAdminUnifiedOnServer({
        username: lowerId,
        password: normalizedPass,
        pin: pinValue?.trim() || undefined
      });
    }

    // 2. Cross-device Netlify cloud sync for primary Super Admin on a new browser
    if (!adminRes.success && adminRes.needsCloudSync && isOnline && isPrimarySuperAdmin) {
      const synced = await syncSuperAdminCloudVaultSilently();
      if (!synced.ok) {
        setErrorMsg(synced.error || 'تعذر مزامنة بيانات التحقق على هذا الجهاز.');
        return { handled: true };
      }
      adminRes = await loginAdminUnifiedOnServer({
        username: lowerId,
        password: normalizedPass,
        pin: pinValue?.trim() || undefined
      });
    }

    if (adminRes.success) {
      completeAdminLogin((adminRes.role || 'SUPER_ADMIN') as AdminRole, lowerId);
      return { handled: true };
    }

    if (adminRes.requiresPin) {
      setRequiresInlinePin(true);
      setErrorMsg(adminRes.error || 'يرجى إدخال رمز التحقق الإضافي (PIN) للمتابعة.');
      window.requestAnimationFrame(() => inlinePinInputRef.current?.focus());
      return { handled: true };
    }

    if (adminRes.isLocked) {
      const rem = adminRes.remainingSeconds || 60;
      setLockoutSec(rem);
      setLockoutTotalSec(Math.max(60, rem));
      setErrorMsg(adminRes.error || 'تم تعليق المحاولات مؤقتاً للأمان.');
      return { handled: true };
    }

    // Return a generic message without revealing internal admin structure
    if (isPrimarySuperAdmin && isOnline && normalizedPass.length >= 6) {
      setCanResetSuperAdminPass(true);
    }
    setErrorMsg(
      isPrimarySuperAdmin && adminRes.error
        ? adminRes.error
        : 'بيانات الدخول غير صحيحة، يرجى التحقق وإعادة المحاولة.'
    );
    return { handled: true };
  };

  const handleResetSuperAdminPassword = async () => {
    const cleanPass = normalizeNumericDigits(password.trim());
    if (cleanPass.length < 6) {
      setErrorMsg('كلمة المرور يجب أن لا تقل عن 6 خانات.');
      passwordInputRef.current?.focus();
      return;
    }
    setErrorMsg('');
    setUnauthorizedDomainHost(null);
    try {
      setIsSubmittingAuth(true);
      const res = await resetSuperAdminPasswordWithGoogle(cleanPass);
      if (res.unauthorizedDomainHost) {
        setUnauthorizedDomainHost(res.unauthorizedDomainHost);
      }
      if (!res.success) {
        setErrorMsg(res.error || 'تعذر تعيين كلمة المرور الجديدة.');
        return;
      }
      setCanResetSuperAdminPass(false);
      completeAdminLogin((res.role || 'SUPER_ADMIN') as AdminRole, SUPER_ADMIN_PRIMARY_EMAIL);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // Unified single-screen authentication (Workshop owners, workshop employees w/ PIN, & silent Admin/Sub-Admins)
  const handleUnifiedLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setCanResetSuperAdminPass(false);
    setUnauthorizedDomainHost(null);

    const cleanId = normalizeNumericDigits(identifier).trim().replace(/^@+/, '');
    const cleanPass = password.trim();
    const normalizedPinCandidate = normalizeNumericDigits(cleanPass);
    const looksLikePin = /^\d{4,6}$/.test(normalizedPinCandidate);

    if (!cleanId) {
      setErrorMsg('يرجى إدخال اسم المستخدم أو رقم الجوال.');
      identifierInputRef.current?.focus();
      return;
    }
    if (!cleanPass) {
      setErrorMsg('يرجى إدخال كلمة المرور أو رمز PIN.');
      passwordInputRef.current?.focus();
      return;
    }
    if (requiresInlinePin && !inlinePin.trim()) {
      setErrorMsg('يرجى إدخال رمز التحقق الإضافي (PIN).');
      inlinePinInputRef.current?.focus();
      return;
    }

    try {
      setIsSubmittingAuth(true);
      saveRememberPreference(rememberMe);

      // 1. If identifier matches primary Super Admin or any locally known Admin/Sub-Admin, authenticate silently
      if (isKnownAdminIdentifier(cleanId)) {
        await attemptSilentAdminLogin(cleanId, cleanPass, requiresInlinePin ? inlinePin : undefined);
        return;
      }

      // 2. Normal workshop & employee login (username/phone/email + password or PIN)
      const authRes = await loginWorkshopOnServer(
        cleanId,
        cleanPass,
        looksLikePin ? { pin: normalizedPinCandidate } : undefined
      );

      if (authRes.isLocked) {
        const rem = authRes.remainingSeconds || 60;
        setLockoutSec(rem);
        setLockoutTotalSec(Math.max(60, rem));
        setErrorMsg(authRes.error || 'تم تعليق المحاولات مؤقتاً للأمان.');
        return;
      }

      if (authRes.success && authRes.user) {
        setCurrentUser(authRes.user);
        onLoginSuccess(authRes.user);
        onClose();
        return;
      }

      // 3. Silent fallback for remote/server-stored sub-admin accounts not yet cached locally
      if (!authRes.needsDemoSetup && isOnline) {
        const remoteAdminAttempt = await loginAdminUnifiedOnServer({
          username: cleanId.toLowerCase(),
          password: normalizeNumericDigits(cleanPass),
          pin: requiresInlinePin ? inlinePin.trim() : undefined
        });
        if (remoteAdminAttempt.success) {
          completeAdminLogin((remoteAdminAttempt.role || 'ADMIN') as AdminRole, cleanId.toLowerCase());
          return;
        }
        if (remoteAdminAttempt.requiresPin) {
          setRequiresInlinePin(true);
          setErrorMsg(remoteAdminAttempt.error || 'يرجى إدخال رمز التحقق الإضافي (PIN) للمتابعة.');
          window.requestAnimationFrame(() => inlinePinInputRef.current?.focus());
          return;
        }
        if (remoteAdminAttempt.isLocked) {
          const rem = remoteAdminAttempt.remainingSeconds || 60;
          setLockoutSec(rem);
          setLockoutTotalSec(Math.max(60, rem));
          setErrorMsg(remoteAdminAttempt.error || 'تم تعليق المحاولات مؤقتاً للأمان.');
          return;
        }
      }

      if (authRes.needsDemoSetup) {
        setShowDemoClaimForm(true);
        if (cleanPass.length >= 4) {
          setDemoClaimPass(cleanPass);
        }
      }
      setErrorMsg(authRes.error || 'بيانات الدخول غير صحيحة، يرجى التحقق وإعادة المحاولة.');
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const isRevealed = introPhase !== 'entering';
  const lockoutPct = Math.max(0, Math.min(100, Math.round((lockoutSec / lockoutTotalSec) * 100)));
  const hasDemoShortcut = Boolean(demoWorkshopInfo && demoWorkshopInfo.isActive);
  const hasStressShortcut = Boolean(
    import.meta.env.DEV && stressWorkshopInfo && stressWorkshopInfo.isActive
  );

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ghorzah-login-title"
      onMouseMove={handleDesktopMouseMove}
      onMouseLeave={handleDesktopMouseLeave}
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[#07171C] login-atelier-stage-grid no-print select-text"
    >
      {/* ستارة الافتتاح السينمائية */}
      <LoginIntroCurtain phase={introPhase} onSkip={handleSkipIntro} />

      {/* إضاءة معمارية دافئة على خلفية المسرح البترولي العميق */}
      <div
        className="fixed inset-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="absolute -top-32 right-[-6%] w-[520px] h-[520px] rounded-full opacity-55 login-ambient-drift"
          style={{
            background:
              'radial-gradient(circle, rgba(198,162,118,0.16) 0%, transparent 68%)',
          }}
        />
        <div
          className="absolute -bottom-40 left-[-8%] w-[560px] h-[560px] rounded-full opacity-50 login-ambient-drift"
          style={{
            animationDelay: '-12s',
            background:
              'radial-gradient(circle, rgba(30,43,51,0.42) 0%, transparent 70%)',
          }}
        />
        <div
          className="hidden lg:block absolute inset-0 transition-transform duration-500 ease-out"
          style={{
            transform: `translate3d(${pointerOffset.x * 46}px, ${pointerOffset.y * 34}px, 0)`,
            background:
              'radial-gradient(560px circle at 50% 48%, rgba(223,194,160,0.08), transparent 72%)',
          }}
        />
      </div>

      {/* المنصة المركزية المعمارية الموحدة */}
      <div className="relative z-10 min-h-[100dvh] w-full flex items-stretch sm:items-center justify-center p-0 sm:p-5 md:p-6 lg:p-8 xl:p-10">
        <div
          className={`relative w-full min-h-[100dvh] sm:min-h-0 sm:max-w-[560px] md:max-w-[940px] lg:max-w-[1180px] rounded-none sm:rounded-[30px] overflow-hidden border-0 sm:border sm:border-[#DFC2A0]/32 bg-[#07171C] md:bg-[#FAF7F2] md:dark:bg-[#141E26] shadow-none sm:shadow-[0_38px_96px_-24px_rgba(2,10,13,0.92),0_0_0_1px_rgba(223,194,160,0.1)] flex flex-col md:grid md:grid-cols-12 md:items-stretch transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isRevealed ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-2 scale-[0.985]'
          }`}
        >
          {/* ================================================================= */}
          {/* الجناح الأيمن: ملاذ الدخول العاجي المنحوت                          */}
          {/* ================================================================= */}
          <div className="md:col-span-6 lg:col-span-5 relative flex-1 flex flex-col justify-between bg-[#07171C] md:bg-[#FAF7F2] md:dark:bg-[#141E26] md:login-linen-texture overflow-hidden">
            {/* خط تاج ذهبي نحاسي أعلى جناح الدخول على الايباد والكمبيوتر */}
            <div
              className="hidden md:block h-[3px] w-full bg-gradient-to-l from-[#B68B59] via-[#E5CCA8] to-[#B68B59] shrink-0"
              aria-hidden="true"
            />

            {/* المشهد السينمائي الكامل لدار «غُرزة» على الجوال */}
            <div className="ghorzah-login-mobile-hero md:hidden relative min-h-[188px] sm:min-h-[278px] pt-[max(0.65rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pb-10 sm:pb-14 px-5 flex flex-col justify-between overflow-hidden bg-[#07171C] shrink-0">
              <img
                src={luxuryAtelierEditorialImg}
                alt="دار غرزة للتفصيل"
                referrerPolicy="no-referrer"
                className="atelier-photo-crisp absolute inset-0 w-full h-full object-cover object-[50%_18%] opacity-82 contrast-[1.05] login-ken-burns"
              />

              <div
                className="absolute inset-0"
                aria-hidden="true"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(14,27,34,0.56) 0%, rgba(20,38,46,0.34) 46%, rgba(12,24,31,0.92) 100%)',
                }}
              />

              <div
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
                style={{
                  background:
                    'radial-gradient(240px circle at 50% 48%, rgba(223,194,160,0.22), transparent 72%)',
                }}
              />

              <div
                className="absolute inset-x-3.5 top-3.5 bottom-11 rounded-[20px] border border-[#DFC2A0]/22 pointer-events-none"
                aria-hidden="true"
              >
                <span className="absolute -top-px -right-px w-3.5 h-3.5 border-t-[1.5px] border-r-[1.5px] border-[#DFC2A0]/75 rounded-tr-[6px]" />
                <span className="absolute -top-px -left-px w-3.5 h-3.5 border-t-[1.5px] border-l-[1.5px] border-[#DFC2A0]/75 rounded-tl-[6px]" />
                <span className="absolute -bottom-px -right-px w-3.5 h-3.5 border-b-[1.5px] border-r-[1.5px] border-[#DFC2A0]/55 rounded-br-[6px]" />
                <span className="absolute -bottom-px -left-px w-3.5 h-3.5 border-b-[1.5px] border-l-[1.5px] border-[#DFC2A0]/55 rounded-bl-[6px]" />
              </div>

              <svg
                className="absolute left-5 top-1/2 -translate-y-1/2 h-24 w-2.5 text-[#DFC2A0]/45 pointer-events-none"
                viewBox="0 0 10 96"
                fill="none"
                aria-hidden="true"
              >
                {Array.from({ length: 13 }).map((_, idx) => {
                  const y = idx * 8;
                  const isMajor = idx % 4 === 0;
                  return (
                    <line
                      key={idx}
                      x1={isMajor ? 0 : 4}
                      y1={y}
                      x2={10}
                      y2={y}
                      stroke="currentColor"
                      strokeWidth={isMajor ? 1.1 : 0.7}
                    />
                  );
                })}
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-3 pt-1 px-1.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#E6CFAF]/90 min-w-0">
                  <span className="w-4 h-px bg-[#DFC2A0]/75 shrink-0" aria-hidden="true" />
                  <span className="truncate">دار التفصيل الرقمية</span>
                </div>

                {!isForcedLock && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-[#07171C]/55 hover:bg-[#0E2C33]/80 active:scale-95 backdrop-blur-md text-[#FBF3E2] border border-[#DFC2A0]/28 transition-all cursor-pointer shrink-0"
                    title="إغلاق (Esc)"
                    aria-label="إغلاق نافذة تسجيل الدخول"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="relative z-10 flex flex-col items-center text-center my-auto py-1 sm:py-2">
                <div className="relative flex items-center justify-center mb-1.5 sm:mb-2.5">
                  <svg
                    viewBox="0 0 88 88"
                    className="ghorzah-login-mobile-hero-ring w-[56px] h-[56px] sm:w-[74px] sm:h-[74px] pointer-events-none"
                    aria-hidden="true"
                  >
                    <circle
                      cx="44"
                      cy="44"
                      r="40"
                      fill="none"
                      stroke="rgba(223,194,160,0.24)"
                      strokeWidth="1"
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r="34"
                      fill="none"
                      stroke="rgba(223,194,160,0.52)"
                      strokeWidth="1"
                      strokeDasharray="2.5 5"
                      className="login-stitch-orbit"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <GhorzahEmblem
                      className="ghorzah-login-mobile-hero-emblem w-10 h-10 sm:w-12 sm:h-12 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
                      isDark={true}
                    />
                  </div>
                </div>

                <div className="text-[26px] sm:text-[32px] font-extrabold tracking-tight text-[#FBF3E2] leading-none brand-ghorzah-title brand-ghorzah-title--on-dark drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
                  غُـرزة
                </div>

                <p className="text-[12px] sm:text-[12.5px] font-medium text-[#E8D2B4] mt-1.5 sm:mt-2 px-4 sm:px-0 leading-relaxed max-w-[280px] sm:max-w-[290px]">
                  فخامة الإدارة ودقة القياس لكل ثوب وقطعة تفصيل
                </p>

                <div className="ghorzah-login-mobile-hero-pillars mt-2 sm:mt-3 flex items-center justify-center gap-2 text-[11px] font-medium text-[#DFC2A0]/85">
                  <span>المقاسات</span>
                  <span className="text-[#C6A276]" aria-hidden="true">·</span>
                  <span>الطلبات</span>
                  <span className="text-[#C6A276]" aria-hidden="true">·</span>
                  <span>الأقمشة</span>
                </div>
              </div>
            </div>

            {/* الورقة العاجية الصاعدة المنحوتة */}
            <div
              className={`relative z-10 flex-1 flex flex-col justify-between -mt-7 sm:-mt-8 md:mt-0 rounded-t-[28px] sm:rounded-t-[32px] md:rounded-none bg-[#FAF7F2] dark:bg-[#141E26] login-linen-texture border-t border-[#DFC2A0]/65 dark:border-[#345E67] md:border-t-0 shadow-[0_-22px_48px_-14px_rgba(2,10,13,0.78)] md:shadow-none px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-5 sm:pb-7 md:px-7 md:py-7 lg:px-9 lg:py-8 ${
                isRevealed ? 'login-mobile-sheet-rise md:animate-none' : 'opacity-0'
              }`}
            >
              {/* زخرفة مقبض الورقة الذهبية للجوال */}
              <div
                className="md:hidden flex items-center justify-center gap-2 mb-2.5 sm:mb-4"
                aria-hidden="true"
              >
                <span className="w-7 h-[3px] rounded-full bg-[#DDD0BA] dark:bg-[#345E67]" />
                <span className="w-1.5 h-1.5 rotate-45 bg-[#B68B59] dark:bg-[#E08A3C]" />
                <span className="w-7 h-[3px] rounded-full bg-[#DDD0BA] dark:bg-[#345E67]" />
              </div>

              {/* الترويسة العلوية على الايباد والكمبيوتر */}
              <header
                className={`hidden md:flex items-center justify-between gap-3 pb-5 border-b border-[#E8DFCE] dark:border-[#345E67] ${
                  isRevealed ? 'login-stagger-1' : 'opacity-0'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <GhorzahEmblem className="w-10 h-10 shrink-0" isDark={false} />
                  <div className="min-w-0 text-right">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[21px] font-extrabold tracking-tight leading-none text-[#0E2C33] dark:text-[#F2F4F5] brand-ghorzah-title shrink-0 whitespace-nowrap">
                        غُـرزة
                      </span>
                      <span className="text-[#C6A276] dark:text-[#E08A3C] shrink-0" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-[#5B6569] dark:text-[#A9B7C0] truncate">
                        إدارة مشاغل الخياطة
                      </span>
                    </div>
                  </div>
                </div>

                {!isForcedLock && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] rounded-xl hover:bg-[#EDE4D4] dark:hover:bg-[#264B53] transition-colors cursor-pointer shrink-0"
                    title="إغلاق (Esc)"
                    aria-label="إغلاق نافذة تسجيل الدخول"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </header>

              {/* محور النموذج الموحد الوحيد */}
              <main className="w-full my-auto py-1 sm:py-3 md:py-5 lg:py-6">
                <div
                  className={`mb-5 sm:mb-6 text-right ${
                    isRevealed ? 'login-stagger-2' : 'opacity-0'
                  }`}
                >
                  <div className="hidden md:flex items-center gap-2 mb-2.5" aria-hidden="true">
                    <span className="w-7 h-[1.5px] bg-[#C6A276] dark:bg-[#E08A3C]" />
                    <span className="w-1.5 h-1.5 rotate-45 bg-[#B68B59] dark:bg-[#F0A85E]" />
                  </div>
                  <h1
                    id="ghorzah-login-title"
                    className="text-[22px] sm:text-[26px] font-extrabold text-[#0E2C33] dark:text-[#F2F4F5] tracking-tight leading-tight text-balance"
                  >
                    مرحباً بعودتك
                  </h1>
                  <p className="text-[12.5px] sm:text-[13px] text-[#5B6569] dark:text-[#A9B7C0] font-normal mt-1 leading-relaxed">
                    أدخل بيانات حسابك للوصول إلى لوحة المشغل والطلبات
                  </p>
                </div>

                {!isOnline && (
                  <div className="mb-4 px-3.5 py-2.5 bg-[#F2EBE0] dark:bg-[#244951] border border-[#DFD2BC] dark:border-[#345E67] text-[#4E5659] dark:text-[#A9B7C0] text-xs font-medium rounded-xl flex items-center gap-2 atelier-fade-slide">
                    <WifiOff className="w-4 h-4 text-[#B68B59] dark:text-[#F0A85E] shrink-0" />
                    <span>وضع عدم الاتصال — يمكنك الدخول بالحسابات المعتمدة على هذا الجهاز</span>
                  </div>
                )}

                <div
                  className={`space-y-4 atelier-fade-slide ${
                    isRevealed ? 'login-stagger-3' : 'opacity-0'
                  }`}
                >
                  <form onSubmit={handleUnifiedLogin} noValidate className="space-y-4 lg:space-y-3.5">
                    {errorMsg && (
                      <div
                        role="alert"
                        className="p-3.5 lg:p-3 bg-[#FDF3F4] dark:bg-[#3A1B1A]/80 border border-[#F1CDD1] dark:border-[#8C453E] text-[#8E2A37] dark:text-[#F7E7E1] text-xs font-medium rounded-2xl lg:rounded-xl space-y-2 atelier-fade-slide"
                      >
                        <div className="flex items-center gap-2.5">
                          <AlertCircle className="w-4 h-4 text-[#C24554] dark:text-[#E87E8B] shrink-0" />
                          <span>{errorMsg}</span>
                        </div>
                        {canResetSuperAdminPass && isOnline && (
                          <div className="pt-2 border-t border-[#F1CDD1]/80 dark:border-[#8C453E]/60">
                            <button
                              type="button"
                              disabled={isSubmittingAuth}
                              onClick={() => void handleResetSuperAdminPassword()}
                              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0E2C33] hover:bg-[#133A43] text-[#FBF3E2] border border-[#C6A276]/50 text-xs font-bold transition-colors cursor-pointer disabled:opacity-55 flex items-center justify-center gap-2"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-[#DFC2A0] shrink-0" />
                              <span>تعيين كلمة المرور المدخلة الآن وتأكيد البريد</span>
                            </button>
                          </div>
                        )}
                        {unauthorizedDomainHost && (
                          <div className="pt-2 border-t border-[#F1CDD1]/80 dark:border-[#8C453E]/60 space-y-2 text-[11px] text-[#6E1F2A] dark:text-[#F7E7E1]">
                            <p className="leading-relaxed">
                              أضف النطاق التالي في{' '}
                              <span className="font-bold">Firebase Console &gt; Authentication &gt; Settings &gt; Authorized domains</span>:
                            </p>
                            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#141E26] border border-[#EBC0C6] dark:border-[#8C453E]">
                              <span dir="ltr" className="font-mono text-[11px] font-bold text-[#0E2C33] dark:text-[#F2F4F5] truncate">
                                {unauthorizedDomainHost}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyUnauthorizedDomain}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4EEE3] hover:bg-[#E7DCC9] dark:bg-[#264B53] text-[#0E2C33] dark:text-[#F2F4F5] font-bold text-[11px] shrink-0 cursor-pointer transition-colors"
                              >
                                {copiedDomainHost ? (
                                  <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />
                                )}
                                <span>{copiedDomainHost ? 'تم النسخ' : 'نسخ النطاق'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {lockoutSec > 0 && (
                      <div
                        role="status"
                        className="p-3.5 lg:p-3 bg-[#FDF3F4] dark:bg-[#3A1B1A]/80 border border-[#F1CDD1] dark:border-[#8C453E] text-[#8E2A37] dark:text-[#F7E7E1] text-xs font-medium rounded-2xl lg:rounded-xl space-y-2 atelier-fade-slide"
                      >
                        <div className="flex items-center justify-center gap-2">
                          <Clock className="w-4 h-4 text-[#C24554] dark:text-[#E87E8B] shrink-0" />
                          <span className="tabular-nums">
                            تم تعليق المحاولات مؤقتاً: متبقي {lockoutSec} ثانية
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-[#F7D7DC] dark:bg-[#622B29] overflow-hidden">
                          <div
                            className="h-full bg-[#C24554] dark:bg-[#E87E8B] transition-[width] duration-1000 linear"
                            style={{ width: `${lockoutPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5 text-right">
                      <label
                        htmlFor="workshop-identifier-input"
                        className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                      >
                        اسم المستخدم أو رقم الجوال
                      </label>
                      <div className="relative group">
                        <input
                          id="workshop-identifier-input"
                          ref={identifierInputRef}
                          type="text"
                          required
                          autoComplete="username"
                          enterKeyHint="next"
                          disabled={lockoutSec > 0 || isSubmittingAuth}
                          value={identifier}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && identifier.trim() && !password.trim()) {
                              e.preventDefault();
                              passwordInputRef.current?.focus();
                            }
                          }}
                          onChange={(e) => {
                            setIdentifier(e.target.value);
                            setErrorMsg('');
                            if (requiresInlinePin) {
                              setRequiresInlinePin(false);
                              setInlinePin('');
                            }
                          }}
                          placeholder="اسم المستخدم أو رقم الجوال المسجل"
                          className="w-full min-h-[54px] lg:min-h-[52px] pr-14 lg:pr-13 pl-12 lg:pl-10 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] placeholder:text-[#8E9699] dark:placeholder:text-[#7E968F] hover:border-[#C6B69C] dark:hover:border-[#246A57] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 font-medium transition-all duration-150 text-right shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                        />
                        <span className="w-9 h-9 lg:w-8 lg:h-8 rounded-xl bg-[#F4EEE3] dark:bg-[#264B53] text-[#7D7466] dark:text-[#A9B7C0] group-focus-within:bg-[#0E2C33] group-focus-within:text-[#DFC2A0] dark:group-focus-within:bg-[#E08A3C] dark:group-focus-within:text-[#141E26] transition-colors duration-150 flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                          <UserIcon className="w-4 h-4" />
                        </span>
                        {identifier && !isSubmittingAuth && (
                          <button
                            type="button"
                            onClick={() => {
                              setIdentifier('');
                              setErrorMsg('');
                              setRequiresInlinePin(false);
                              setInlinePin('');
                              identifierInputRef.current?.focus();
                            }}
                            className="absolute left-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] lg:min-w-[34px] lg:min-h-[34px] flex items-center justify-center text-[#81888A] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] rounded-xl transition-colors cursor-pointer"
                            aria-label="مسح المدخل"
                          >
                            <X className="w-4 h-4 lg:w-3.5 lg:h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 text-right">
                      <label
                        htmlFor="workshop-password-input"
                        className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                      >
                        كلمة المرور أو رمز PIN
                      </label>
                      <div className="relative group">
                        <input
                          id="workshop-password-input"
                          ref={passwordInputRef}
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          enterKeyHint={requiresInlinePin ? 'next' : 'go'}
                          disabled={lockoutSec > 0 || isSubmittingAuth}
                          value={password}
                          onKeyDown={handlePasswordKeyCheck}
                          onKeyUp={handlePasswordKeyCheck}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setErrorMsg('');
                          }}
                          placeholder="أدخل كلمة المرور أو رمز PIN"
                          className="w-full min-h-[54px] lg:min-h-[52px] pr-14 lg:pr-13 pl-13 lg:pl-12 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] placeholder:text-[#8E9699] dark:placeholder:text-[#7E968F] hover:border-[#C6B69C] dark:hover:border-[#246A57] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 font-medium transition-all duration-150 text-right shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                        />
                        <span className="w-9 h-9 lg:w-8 lg:h-8 rounded-xl bg-[#F4EEE3] dark:bg-[#264B53] text-[#7D7466] dark:text-[#A9B7C0] group-focus-within:bg-[#0E2C33] group-focus-within:text-[#DFC2A0] dark:group-focus-within:bg-[#E08A3C] dark:group-focus-within:text-[#141E26] transition-colors duration-150 flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                          <Lock className="w-4 h-4" />
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute left-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] flex items-center justify-center text-[#777E80] hover:text-[#0E2C33] hover:bg-[#F3EFE7] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] dark:hover:bg-[#264B53] rounded-xl transition-colors cursor-pointer"
                          title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                          aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {capsLockOn && (
                        <p className="text-[11px] font-medium text-[#8C6134] dark:text-[#F0A85E] flex items-center gap-1.5 pt-0.5 atelier-fade-slide">
                          <ArrowUpCircle className="w-3.5 h-3.5 text-[#B68B59] dark:text-[#F0A85E] shrink-0" />
                          <span>تنبيه: مفتاح الأحرف الكبيرة (Caps Lock) مفعّل</span>
                        </p>
                      )}
                    </div>

                    {/* حقل التحقق الإضافي (يظهر فقط عند تفعيل رمز PIN إضافي على الحساب) */}
                    {requiresInlinePin && (
                      <div className="space-y-1.5 text-right atelier-fade-slide">
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="unified-inline-pin-input"
                            className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                          >
                            رمز التحقق الإضافي (PIN)
                          </label>
                          <button
                            type="button"
                            onClick={() => setShowInlinePin(!showInlinePin)}
                            className="min-h-[32px] text-xs text-[#8C6134] hover:text-[#0E2C33] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            {showInlinePin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{showInlinePin ? 'إخفاء' : 'إظهار'}</span>
                          </button>
                        </div>
                        <input
                          id="unified-inline-pin-input"
                          ref={inlinePinInputRef}
                          type={showInlinePin ? 'text' : 'password'}
                          inputMode="numeric"
                          enterKeyHint="go"
                          pattern="[0-9]*"
                          maxLength={8}
                          value={inlinePin}
                          onChange={(e) => {
                            const val = normalizeNumericDigits(e.target.value)
                              .replace(/\D/g, '')
                              .slice(0, 8);
                            setInlinePin(val);
                            if (errorMsg) setErrorMsg('');
                          }}
                          placeholder="4–8 أرقام"
                          className="w-full min-h-[52px] px-4 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] text-center font-mono tracking-[0.35em] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 tabular-nums shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <label className="min-h-[44px] lg:min-h-[36px] flex items-center gap-2.5 cursor-pointer select-none text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] font-medium">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => handleToggleRememberMe(e.target.checked)}
                          className="w-[18px] h-[18px] lg:w-4 lg:h-4 rounded border-[#CFC6B6] dark:border-[#345E67] text-[#0E2C33] accent-[#E08A3C] focus:ring-[#B68B59] cursor-pointer"
                        />
                        <span>الإبقاء على الجلسة نشطة</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowForgotHelp(true)}
                        className="min-h-[44px] lg:min-h-[36px] px-1.5 text-[#634D30] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] transition-colors cursor-pointer font-semibold"
                      >
                        نسيت كلمة المرور؟
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={lockoutSec > 0 || isSubmittingAuth}
                      className="group/btn group relative overflow-hidden w-full min-h-[56px] lg:min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-l from-[#123840] via-[#174853] to-[#0E2D35] hover:from-[#16444E] hover:via-[#1C5562] hover:to-[#123740] hover:-translate-y-px text-[#FBF3E2] border border-[#E5C484]/74 text-[15px] lg:text-sm font-extrabold shadow-[0_16px_30px_-12px_rgba(14,44,51,0.55),inset_0_1px_0_rgba(255,248,226,0.28)] transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.985] atelier-gold-sheen"
                    >
                      <AtelierButtonOrnaments variant="primary" size="lg" rounded2xl />
                      {isSubmittingAuth ? (
                        <>
                          <Loader2 className="relative z-[1] w-4 h-4 animate-spin text-[#DEC5A4] shrink-0" />
                          <span className="relative z-[1]">جاري التحقق...</span>
                        </>
                      ) : (
                        <>
                          <span className="relative z-[1]">تسجيل الدخول</span>
                          <ArrowLeft className="relative z-[1] w-4 h-4 text-[#E8C88B] transition-transform duration-150 group-hover:-translate-x-1" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* شريط الدخول السريع الموحد (المشغل التجريبي + اختبار الضغط) */}
                  {(hasDemoShortcut || hasStressShortcut) && (
                    <div className="pt-4 border-t border-[#E8DFCE] dark:border-[#345E67] space-y-2.5">
                      <div className="text-[11px] font-semibold text-[#6A7377] dark:text-[#A9B7C0] text-right">
                        معاينة فورية بدون تسجيل
                      </div>
                      <div
                        className={`grid gap-2.5 lg:gap-2 ${
                          hasDemoShortcut && hasStressShortcut ? 'grid-cols-2' : 'grid-cols-1'
                        }`}
                      >
                        {hasDemoShortcut && demoWorkshopInfo && (
                          <button
                            type="button"
                            onClick={handleInstantDemoLogin}
                            disabled={isSubmittingAuth}
                            className="group min-h-[54px] lg:min-h-[46px] px-3.5 py-2.5 rounded-2xl lg:rounded-xl bg-white hover:bg-[#F5EFE5] dark:bg-[#244951] dark:hover:bg-[#264B53] border border-[#DFD4C0] hover:border-[#C6A276] dark:border-[#345E67] dark:hover:border-[#E08A3C] text-right transition-all duration-150 flex items-center justify-between gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98]"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5] truncate">
                                دخول تجريبي
                              </div>
                              <div className="text-[10.5px] text-[#6A7377] dark:text-[#A9B7C0] truncate mt-0.5">
                                {demoWorkshopInfo.name}
                              </div>
                            </div>
                            <ArrowLeft className="w-3.5 h-3.5 text-[#9A7142] dark:text-[#F0A85E] shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5" />
                          </button>
                        )}

                        {hasStressShortcut && (
                          <button
                            type="button"
                            onClick={handleInstantStressLogin}
                            disabled={isSubmittingAuth}
                            className="group min-h-[54px] lg:min-h-[46px] px-3.5 py-2.5 rounded-2xl lg:rounded-xl bg-white hover:bg-[#F5EFE5] dark:bg-[#244951] dark:hover:bg-[#264B53] border border-[#DFD4C0] hover:border-[#C6A276] dark:border-[#345E67] dark:hover:border-[#E08A3C] text-right transition-all duration-150 flex items-center justify-between gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.98]"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5] truncate">
                                اختبار الضغط
                              </div>
                              <div className="text-[10.5px] text-[#6A7377] dark:text-[#A9B7C0] truncate tabular-nums mt-0.5">
                                350+ طلب تجريبي
                              </div>
                            </div>
                            <Gauge className="w-4 h-4 lg:w-3.5 lg:h-3.5 text-[#9A7142] dark:text-[#F0A85E] shrink-0" />
                          </button>
                        )}
                      </div>

                      {hasDemoShortcut &&
                        demoWorkshopInfo &&
                        !demoWorkshopInfo.hasPasswordConfigured && (
                          <div className="text-right">
                            {!showDemoClaimForm ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowDemoClaimForm(true);
                                  setErrorMsg('');
                                }}
                                className="min-h-[36px] text-[11px] font-semibold text-[#8C6134] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] transition-colors cursor-pointer"
                              >
                                تعيين كلمة مرور خاصة للتجربة (اختياري)
                              </button>
                            ) : (
                              <form
                                onSubmit={handleClaimDemoPassword}
                                className="pt-2.5 border-t border-[#E8DFCE] dark:border-[#345E67] space-y-2.5 atelier-fade-slide"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <label
                                    htmlFor="demo-claim-password"
                                    className="text-[11px] font-semibold text-[#0E2C33] dark:text-[#F2F4F5]"
                                  >
                                    كلمة مرور المشغل التجريبي (4 خانات فأكثر)
                                  </label>
                                  <button
                                    type="button"
                                    onClick={generateEasyDemoCode}
                                    className="inline-flex items-center gap-1 min-h-[32px] text-[11px] font-semibold text-[#8C6134] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] cursor-pointer whitespace-nowrap"
                                  >
                                    <Wand2 className="w-3 h-3" />
                                    <span>توليد رمز سهل</span>
                                  </button>
                                </div>
                                <div className="relative">
                                  <input
                                    id="demo-claim-password"
                                    type={showDemoClaimPass ? 'text' : 'password'}
                                    required
                                    minLength={4}
                                    enterKeyHint="done"
                                    value={demoClaimPass}
                                    onKeyDown={handlePasswordKeyCheck}
                                    onKeyUp={handlePasswordKeyCheck}
                                    onChange={(e) => {
                                      setDemoClaimPass(e.target.value);
                                      setCopiedDemoPass(false);
                                      setErrorMsg('');
                                    }}
                                    placeholder="أدخل كلمة مرور (4 خانات فأكثر)"
                                    className="w-full min-h-[46px] pr-3.5 pl-20 py-2 text-[16px] sm:text-xs bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-xl text-[#0E2C33] dark:text-[#F2F4F5] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 font-mono text-right"
                                  />
                                  <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                                    {demoClaimPass && (
                                      <button
                                        type="button"
                                        onClick={handleCopyDemoPassword}
                                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] rounded-lg cursor-pointer"
                                        aria-label="نسخ كلمة المرور"
                                      >
                                        {copiedDemoPass ? (
                                          <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setShowDemoClaimPass(!showDemoClaimPass)}
                                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5B6569] hover:text-[#8C6134] dark:text-[#A9B7C0] dark:hover:text-[#F0A85E] rounded-lg cursor-pointer"
                                      aria-label={showDemoClaimPass ? 'إخفاء' : 'إظهار'}
                                    >
                                      {showDemoClaimPass ? (
                                        <EyeOff className="w-3.5 h-3.5" />
                                      ) : (
                                        <Eye className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="submit"
                                    disabled={isSubmittingAuth}
                                    className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#0E2C33] hover:bg-[#133A43] dark:bg-[#264B53] dark:hover:bg-[#1E6E5B] text-[#FBF3E2] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 active:scale-[0.985]"
                                  >
                                    حفظ الكلمة والدخول
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setShowDemoClaimForm(false);
                                      setDemoClaimPass('');
                                    }}
                                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#244951] border border-[#DFD4C0] dark:border-[#345E67] text-xs font-medium text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        )}
                    </div>
                  )}

                  {/* زر تثبيت التطبيق */}
                  <PWAInstallButton variant="login" />
                </div>
              </main>

              {/* تذييل الثقة الهادئ وروابط الخصوصية والشروط */}
              <footer className="mt-5 md:mt-0 pt-4 border-t border-[#E8DFCE] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5B6569] dark:text-[#A9B7C0]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                  <span>اتصال مشفر وجلسة محمية</span>
                </span>
                <div className="inline-flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setLegalDocModal('privacy')}
                    className="text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F0A85E] underline-offset-4 hover:underline transition-colors cursor-pointer font-medium"
                  >
                    سياسة الخصوصية
                  </button>
                  <span className="text-[#C8BCA5] dark:text-[#345E67]" aria-hidden="true">•</span>
                  <button
                    type="button"
                    onClick={() => setLegalDocModal('terms')}
                    className="text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F0A85E] underline-offset-4 hover:underline transition-colors cursor-pointer font-medium"
                  >
                    شروط الاستخدام
                  </button>
                </div>
              </footer>

              {/* نافذة مساعدة نسيان كلمة المرور */}
              {showForgotHelp && (
                <div className="absolute inset-0 rounded-t-[32px] md:rounded-none bg-[#FAF7F2] dark:bg-[#141E26] z-30 px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-9 flex flex-col justify-between text-right atelier-fade-slide">
                  <div className="md:hidden flex items-center justify-center gap-2 mb-3" aria-hidden="true">
                    <span className="w-7 h-[3px] rounded-full bg-[#DDD0BA] dark:bg-[#345E67]" />
                    <span className="w-1.5 h-1.5 rotate-45 bg-[#B68B59] dark:bg-[#E08A3C]" />
                    <span className="w-7 h-[3px] rounded-full bg-[#DDD0BA] dark:bg-[#345E67]" />
                  </div>
                  <div className="w-full my-auto space-y-6">
                    <div className="flex items-center justify-between border-b border-[#DDD0B8] dark:border-[#345E67] pb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#244951] border border-[#E2DACB] dark:border-[#345E67] text-[#8C6134] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                          <HelpCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <h2 className="text-base font-bold text-[#0E2C33] dark:text-[#F2F4F5]">
                            استعادة بيانات الدخول
                          </h2>
                          <p className="text-xs text-[#5B6569] dark:text-[#A9B7C0]">
                            إرشادات سريعة حسب صلاحية الحساب
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowForgotHelp(false)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#5B6569] hover:text-[#0E2C33] hover:bg-[#E6DBC7] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] dark:hover:bg-[#264B53] transition-colors cursor-pointer"
                        aria-label="إغلاق المساعدة"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-4">
                      <div className="pb-3.5 border-b border-[#EAE3D5] dark:border-[#345E67]">
                        <div className="text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]">
                          الموظفون والخياطون
                        </div>
                        <p className="text-xs text-[#5B6569] dark:text-[#A9B7C0] mt-1 leading-relaxed">
                          يمكن لمالك المشغل تحديث كلمة مرور أو رمز PIN لأي موظف فوراً من قائمة «الحسابات والصلاحيات».
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]">
                          مالك المشغل
                        </div>
                        <p className="text-xs text-[#5B6569] dark:text-[#A9B7C0] mt-1 leading-relaxed">
                          يرجى التواصل مع الدعم الفني لإعادة تعيين كلمة المرور الرئيسية الخاصة بالمشغل.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowForgotHelp(false)}
                      className="w-full min-h-[54px] lg:min-h-[50px] px-5 py-3 rounded-2xl bg-[#0E2C33] hover:bg-[#133A43] dark:bg-[#264B53] dark:hover:bg-[#1E6E5B] text-[#FBF3E2] border border-[#C6A276]/45 text-sm lg:text-xs font-bold transition-colors cursor-pointer active:scale-[0.985]"
                    >
                      العودة لتسجيل الدخول
                    </button>
                  </div>
                </div>
              )}

              {/* نافذة سياسة الخصوصية وشروط الاستخدام */}
              {legalDocModal && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label={legalDocModal === 'privacy' ? 'سياسة الخصوصية' : 'شروط الاستخدام'}
                  className="absolute inset-0 rounded-t-[32px] md:rounded-none bg-[#FAF7F2] dark:bg-[#141E26] z-30 px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8 flex flex-col justify-between text-right atelier-fade-slide overflow-hidden"
                >
                  <div className="flex items-center justify-between border-b border-[#DDD0B8] dark:border-[#345E67] pb-3.5 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-white dark:bg-[#244951] border border-[#E2DACB] dark:border-[#345E67] text-[#8C6134] dark:text-[#F0A85E] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-[#0E2C33] dark:text-[#F2F4F5]">
                          {legalDocModal === 'privacy' ? 'سياسة الخصوصية وحماية البيانات' : 'شروط وأحكام استخدام منصة غُرزة'}
                        </h2>
                        <p className="text-[11px] text-[#5B6569] dark:text-[#A9B7C0]">
                          منصة غُرزة السحابية لإدارة مشاغل الخياطة
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLegalDocModal(null)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5B6569] hover:text-[#0E2C33] hover:bg-[#E6DBC7] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] dark:hover:bg-[#264B53] transition-colors cursor-pointer"
                      aria-label="إغلاق"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 py-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('privacy')}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                        legalDocModal === 'privacy'
                          ? 'bg-[#0E2C33] text-[#FBF3E2] border-[#C6A276]/50 dark:bg-[#264B53]'
                          : 'bg-white text-[#5B6569] border-[#E2DACB] hover:text-[#0E2C33] dark:bg-[#1E2B33] dark:text-[#A9B7C0] dark:border-[#345E67]'
                      }`}
                    >
                      سياسة الخصوصية
                    </button>
                    <button
                      type="button"
                      onClick={() => setLegalDocModal('terms')}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                        legalDocModal === 'terms'
                          ? 'bg-[#0E2C33] text-[#FBF3E2] border-[#C6A276]/50 dark:bg-[#264B53]'
                          : 'bg-white text-[#5B6569] border-[#E2DACB] hover:text-[#0E2C33] dark:bg-[#1E2B33] dark:text-[#A9B7C0] dark:border-[#345E67]'
                      }`}
                    >
                      شروط الاستخدام
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-3.5 pl-1 py-1 text-xs leading-relaxed text-[#425056] dark:text-[#C4D0D6]">
                    {legalDocModal === 'privacy' ? (
                      <>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">1. ملكية بيانات المشغل والعملاء</h3>
                          <p>جميع سجلات العملاء والمقاسات والطلبات والفواتير ومخزون الأقمشة مملوكة بالكامل للمشغل المسجّل، وتُحفظ بعزل كامل لكل مشغل دون مشاركتها مع أي طرف ثالث.</p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">2. التشفير والمزامنة السحابية</h3>
                          <p>تُحمى الجلسات باتصالات مشفرة (HTTPS) وقواعد وصول صارمة تتحقق من هوية المالك وصلاحيات الموظفين، مع حفظ نسخة محلية مشغّلة للعمل السلس عند انقطاع الإنترنت ومزامنتها تلقائياً عند عودته.</p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">3. روابط تتبع الطلبات</h3>
                          <p>تقتصر صفحة تتبع العميل على عرض حالة الطلب والمراحل العامة عبر رمز تتبع خاص ومحدود، دون إظهار أي بيانات حساسة للمشغل أو بقية العملاء.</p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">4. الاحتفاظ بالبيانات والحذف</h3>
                          <p>يحق لمالك المشغل تصدير بياناته أو طلب حذف حساب المشغل وسجلاته في أي وقت عبر التواصل مع إدارة المنصة.</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">1. نطاق الخدمة والاستخدام المصرح</h3>
                          <p>تُقدَّم منصة غُرزة كنظام سحابي متخصص لإدارة مشاغل ومحلات الخياطة والطلبات والمقاسات والمخزون. يلتزم المستخدم باستخدام الحساب لأغراض العمل المشروعة فقط.</p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">2. مسؤولية الحسابات والصلاحيات</h3>
                          <p>يتحمل مالك المشغل مسؤولية حفظ سرية كلمات المرور وإدارة صلاحيات الموظفين والخياطين المضافين ضمن مشغله.</p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">3. الفواتير والضرائب والامتثال</h3>
                          <p>يتحمل المشغل مسؤولية دقة الأسعار والبيانات الضريبية والسجل التجاري المدخل في إعدادات الفواتير والإيصالات الصادرة لعملائه.</p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1E2B33] border border-[#EAE3D5] dark:border-[#345E67]">
                          <h3 className="font-bold text-[#0E2C33] dark:text-[#F2F4F5] mb-1">4. التحديثات وتوفر الخدمة</h3>
                          <p>تعمل المنصة على توفير استقرار عالٍ وتحديثات دورية لتحسين الأداء والأمان، مع دعم العمل المحلي المؤقت أثناء انقطاع الاتصال بالإنترنت.</p>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="pt-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setLegalDocModal(null)}
                      className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#0E2C33] hover:bg-[#133A43] dark:bg-[#264B53] dark:hover:bg-[#1E6E5B] text-[#FBF3E2] border border-[#C6A276]/45 text-xs font-bold transition-colors cursor-pointer active:scale-[0.985]"
                    >
                      فهمت، العودة لتسجيل الدخول
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* الجناح الأيسر: المشهد التحريري لدار التفصيل على الكمبيوتر */}
          <LoginVisualPanel isAdminMode={false} pointerOffset={pointerOffset} />
        </div>
      </div>
    </div>
  );
};
