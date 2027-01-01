import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  X,
  Eye,
  EyeOff,
  Clock,
  ShieldCheck,
  User as UserIcon,
  Lock,
  ArrowRight,
  ArrowLeft,
  KeyRound,
  Scissors,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Wand2,
  WifiOff,
  ArrowUpCircle,
  Loader2,
  Gauge,
  Fingerprint,
  LifeBuoy,
  ShieldAlert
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
  loginAdminBiometricOnServer,
  loginAdminRecoveryOnServer,
  loginWorkshopOnServer,
  fetchWorkshopBootstrapStatus,
  loginDemoWorkshopOnServer,
  loginStressWorkshopOnServer,
  claimDemoWorkshopPasswordOnServer,
  WorkshopBootstrapStatus
} from '../utils/authStorage';
import { generateSecureId, lockPortalGate } from '../utils/cryptoSecurity';
import { ROLE_LABELS } from '../utils/rbacSecurity';
import { setAdminAuthenticated } from '../utils/adminStorage';
import { applyDisplaySettings, getWorkshopPreferences } from '../utils/themeStorage';
import { GhorzahEmblem } from './AppLogo';
import { PWAInstallButton } from './PWAInstallControl';
import { LoginVisualPanel } from './LoginVisualPanel';
import { LoginIntroCurtain } from './LoginIntroCurtain';
import luxuryAtelierEditorialImg from '../assets/images/ghurza_editorial_login_4k_1798299659856.jpg';
import { normalizeNumericDigits, setOfflineAdminGateUnlocked } from '../utils/offlineAuth';
import {
  generateRecoveryCodes,
  isPlatformBiometricAvailable,
  isWebAuthnSupported,
  mapWebAuthnErrorToArabic,
  registerAdminBiometricCredential,
  type BiometricRegistrationResult
} from '../utils/biometricAuth';
import { useOnlineStatus } from '../utils/usePWAInstall';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  auth,
  isAdminGoogleUser,
  signInWithGooglePopup,
  subscribeToFirebaseAuth,
  type FirebaseUser
} from '../lib/firebase';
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

const ADMIN_ALIASES = new Set([
  'staff',
  'admin',
  'superadmin',
  'root',
  'مدير',
  'ادارة',
  'الإدارة',
  'ادمن',
  'الأدمن'
]);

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

function mapAdminAliasToUsername(raw: string): string {
  const clean = raw.trim();
  const lower = clean.toLowerCase();
  if (
    lower === 'root' ||
    clean === 'مدير' ||
    clean === 'ادارة' ||
    clean === 'الإدارة' ||
    clean === 'ادمن' ||
    clean === 'الأدمن'
  ) {
    return 'superadmin';
  }
  return lower;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onOpenAdmin,
  initialTab = 'credentials',
  isForcedLock = false
}) => {
  const { isOnline } = useOnlineStatus();
  const [isAdminMode, setIsAdminMode] = useState<boolean>(initialTab === 'admin');
  const [introPhase, setIntroPhase] = useState<IntroPhase>('entering');

  // Workshop login state — strictly empty initial inputs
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

  // Admin login & first-run bootstrap state — never pre-filled
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminPinInput, setAdminPinInput] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminPinRequired, setAdminPinRequired] = useState(false);
  const [adminErrorMsg, setAdminErrorMsg] = useState('');
  const [adminSuccessMsg, setAdminSuccessMsg] = useState('');
  const [adminLockoutSec, setAdminLockoutSec] = useState<number>(0);
  const [adminLockoutTotalSec, setAdminLockoutTotalSec] = useState<number>(60);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [showAdminSetupForm, setShowAdminSetupForm] = useState(false);
  const [backendAvailable, setBackendAvailable] = useState(true);
  const [bootMasterPass, setBootMasterPass] = useState('');
  const [showBootMasterPass, setShowBootMasterPass] = useState(true);
  const [bootSecurityPin, setBootSecurityPin] = useState('');
  const [showBootPin, setShowBootPin] = useState(true);
  const [bootEnableBiometric, setBootEnableBiometric] = useState(true);
  const [platformBiometricReady, setPlatformBiometricReady] = useState(false);
  const [adminBiometricConfigured, setAdminBiometricConfigured] = useState(false);
  const [adminAuthMethod, setAdminAuthMethod] = useState<'biometric' | 'password' | 'recovery'>('password');
  const [recoveryCodeInput, setRecoveryCodeInput] = useState('');
  const [setupRecoveryCodes, setSetupRecoveryCodes] = useState<string[] | null>(null);
  const [copiedRecoveryCodes, setCopiedRecoveryCodes] = useState(false);
  const [pendingSetupRole, setPendingSetupRole] = useState<AdminRole>('SUPER_ADMIN');
  const [copiedGeneratedPass, setCopiedGeneratedPass] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [hasLocalAdminVault, setHasLocalAdminVault] = useState(false);
  const [cloudBootstrapInitialized, setCloudBootstrapInitialized] = useState(false);
  const [cloudCheckFailed, setCloudCheckFailed] = useState(false);
  const [localOnlyUnsynced, setLocalOnlyUnsynced] = useState(false);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [copiedDomainHost, setCopiedDomainHost] = useState(false);
  const [isSyncingCloudVault, setIsSyncingCloudVault] = useState(false);
  const [isCheckingAdminBootstrap, setIsCheckingAdminBootstrap] = useState(true);
  const [biometricDeviceMismatchHint, setBiometricDeviceMismatchHint] = useState(false);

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
  const adminUsernameInputRef = useRef<HTMLInputElement | null>(null);
  const adminPasswordInputRef = useRef<HTMLInputElement | null>(null);
  const adminPinInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = subscribeToFirebaseAuth(setFirebaseUser);
    return () => {
      unsub();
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
    setIsAdminMode(initialTab === 'admin');
    setErrorMsg('');
    setAdminErrorMsg('');
    setAdminSuccessMsg('');
    setIdentifier('');
    setPassword('');
    setAdminUsername('');
    setAdminPassword('');
    setAdminPinInput('');
    setBootMasterPass('');
    setBootSecurityPin('');
    setRecoveryCodeInput('');
    setSetupRecoveryCodes(null);
    setCopiedRecoveryCodes(false);
    setShowPassword(false);
    setShowAdminPassword(false);
    setShowForgotHelp(false);
    setCapsLockOn(false);
    setCopiedGeneratedPass(false);
    setShowDemoClaimForm(false);
    setDemoClaimPass('');
    setCopiedDemoPass(false);
    setRememberMe(loadRememberPreference());
    setOfflineAdminGateUnlocked(false);
    lockPortalGate();

    const adminLock = getLockoutStatus('offline_admin_unified');
    if (adminLock.isLocked) {
      setAdminLockoutSec(adminLock.remainingSeconds);
      setAdminLockoutTotalSec(Math.max(60, adminLock.remainingSeconds));
    }

    setIsCheckingAdminBootstrap(true);
    setBiometricDeviceMismatchHint(false);
    setUnauthorizedDomainHost(null);
    setCopiedDomainHost(false);

    isPlatformBiometricAvailable().then((avail) => {
      setPlatformBiometricReady(avail || isWebAuthnSupported());
      setBootEnableBiometric(avail);
    });

    fetchAdminBootstrapStatus()
      .then((st) => {
        setBackendAvailable(st.backendAvailable);
        setNeedsAdminSetup(st.needsSetup);
        setShowAdminSetupForm(st.needsSetup);
        setCloudCheckFailed(Boolean(st.cloudCheckFailed));
        setLocalOnlyUnsynced(Boolean(st.localOnlyUnsynced));
        setHasLocalAdminVault(Boolean(st.hasLocalAdminVault));
        setCloudBootstrapInitialized(Boolean(st.cloudBootstrapInitialized));
        setAdminPinRequired(st.pinRequired);
        setAdminBiometricConfigured(st.biometricConfigured);
        setAdminAuthMethod(st.biometricConfigured ? 'biometric' : 'password');
      })
      .finally(() => {
        setIsCheckingAdminBootstrap(false);
      });

    fetchWorkshopBootstrapStatus().then((wksSt) => {
      if (wksSt.demoWorkshop) {
        setDemoWorkshopInfo(wksSt.demoWorkshop);
      }
      if (wksSt.stressWorkshop) {
        setStressWorkshopInfo(wksSt.stressWorkshop);
      }
    });
  }, [isOpen, initialTab]);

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
  }, [isOpen, introPhase, showForgotHelp, isForcedLock, onClose]);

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

  useEffect(() => {
    if (adminLockoutSec <= 0) return;
    const timer = setInterval(() => {
      setAdminLockoutSec((prev) => {
        if (prev <= 1) {
          setAdminErrorMsg('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [adminLockoutSec]);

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

  const generateEasyAdminCode = () => {
    const letters = 'abcdefghkmnpqrstuvwxyz';
    const digits = '23456789';
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const prefix = letters[bytes[0] % letters.length] + letters[bytes[1] % letters.length];
    const numbers = Array.from(bytes.slice(2), (b) => digits[b % digits.length]).join('');
    setBootMasterPass(`${prefix}${numbers}`);
    setShowBootMasterPass(true);
    setCopiedGeneratedPass(false);
    setAdminErrorMsg('');
  };

  const handleCopyBootPassword = async () => {
    if (!bootMasterPass.trim()) return;
    const ok = await copyTextToClipboard(bootMasterPass.trim());
    if (ok) {
      setCopiedGeneratedPass(true);
      setTimeout(() => setCopiedGeneratedPass(false), 2500);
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

  // Unified workshop authentication (owner password or employee username + PIN in one screen)
  const handleWorkshopLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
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

    const lowerId = cleanId.toLowerCase();
    if (ADMIN_ALIASES.has(lowerId) || ADMIN_ALIASES.has(cleanId)) {
      const targetUser = mapAdminAliasToUsername(cleanId);
      if (needsAdminSetup) {
        setIsAdminMode(true);
        setShowAdminSetupForm(true);
        if (cleanPass.length >= 4) setBootMasterPass(cleanPass);
        return;
      }
      try {
        setIsSubmittingAuth(true);
        const adminRes = await loginAdminUnifiedOnServer({
          username: targetUser,
          password: cleanPass
        });
        if (adminRes.success) {
          const resolvedRole = (adminRes.role || 'SUPER_ADMIN') as AdminRole;
          setAdminAuthenticated(true, resolvedRole);
          if (onOpenAdmin) {
            onOpenAdmin();
          } else {
            onClose();
          }
          return;
        }
        if (adminRes.needsCloudSync) {
          setIsAdminMode(true);
          setNeedsAdminSetup(false);
          setShowAdminSetupForm(false);
          setCloudBootstrapInitialized(true);
          setHasLocalAdminVault(false);
          setAdminAuthMethod(adminBiometricConfigured ? 'biometric' : 'password');
          setAdminUsername(targetUser);
          setAdminPassword(cleanPass);
          setAdminErrorMsg(
            adminRes.error ||
              'تم تفعيل الإدارة مسبقاً على جهاز آخر. اضغط على «دخول لوحة الإدارة» لمزامنة حساب جوجل على هذا الجهاز.'
          );
          return;
        }
        if (adminRes.needsSetup && !cloudBootstrapInitialized) {
          setIsAdminMode(true);
          setNeedsAdminSetup(true);
          setShowAdminSetupForm(true);
          if (cleanPass.length >= 4) setBootMasterPass(cleanPass);
          return;
        }
        if (adminRes.requiresPin) {
          setIsAdminMode(true);
          setShowAdminSetupForm(false);
          setAdminPinRequired(true);
          setAdminAuthMethod('password');
          setAdminUsername(targetUser);
          setAdminPassword(cleanPass);
          setAdminErrorMsg(adminRes.error || 'يرجى إدخال رمز PIN للمتابعة.');
          return;
        }
        if (adminRes.isLocked) {
          const rem = adminRes.remainingSeconds || 60;
          setLockoutSec(rem);
          setLockoutTotalSec(Math.max(60, rem));
        }
        setErrorMsg(adminRes.error || 'بيانات الدخول غير صحيحة.');
        return;
      } finally {
        setIsSubmittingAuth(false);
      }
    }

    try {
      setIsSubmittingAuth(true);
      saveRememberPreference(rememberMe);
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
      } else {
        if (authRes.needsDemoSetup) {
          setShowDemoClaimForm(true);
          if (cleanPass.length >= 4) {
            setDemoClaimPass(cleanPass);
          }
        }
        setErrorMsg(authRes.error || 'بيانات الدخول غير صحيحة، يرجى التحقق وإعادة المحاولة.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const refreshAdminBootstrapStatus = async () => {
    setAdminErrorMsg('');
    setAdminSuccessMsg('');
    setIsCheckingAdminBootstrap(true);
    try {
      const st = await fetchAdminBootstrapStatus();
      setBackendAvailable(st.backendAvailable);
      setNeedsAdminSetup(st.needsSetup);
      setShowAdminSetupForm(st.needsSetup);
      setCloudCheckFailed(Boolean(st.cloudCheckFailed));
      setLocalOnlyUnsynced(Boolean(st.localOnlyUnsynced));
      setHasLocalAdminVault(Boolean(st.hasLocalAdminVault));
      setCloudBootstrapInitialized(Boolean(st.cloudBootstrapInitialized));
      setAdminPinRequired(st.pinRequired);
      setAdminBiometricConfigured(st.biometricConfigured);
      setAdminAuthMethod(st.biometricConfigured ? 'biometric' : 'password');
    } finally {
      setIsCheckingAdminBootstrap(false);
    }
  };

  const handleCopyUnauthorizedDomain = async () => {
    if (!unauthorizedDomainHost) return;
    const ok = await copyTextToClipboard(unauthorizedDomainHost);
    if (ok) {
      setCopiedDomainHost(true);
      window.setTimeout(() => setCopiedDomainHost(false), 2500);
    }
  };

  const ensureCloudVaultSyncedOnThisDevice = async (): Promise<{
    ok: boolean;
    alreadyInitializedRemotely?: boolean;
    seededCloud?: boolean;
    error?: string;
  }> => {
    if (!isOnline) {
      return {
        ok: false,
        error: 'يتطلب التحقق السحابي وتأمين كلمة المرور عبر الأجهزة اتصالاً نشطاً بالإنترنت.'
      };
    }
    if (!isAdminGoogleUser(auth.currentUser)) {
      const gRes = await signInWithGooglePopup();
      if (!gRes.success || !gRes.user) {
        if (gRes.code === 'auth/unauthorized-domain' && typeof window !== 'undefined' && window.location.hostname) {
          setUnauthorizedDomainHost(window.location.hostname);
        }
        return {
          ok: false,
          error: gRes.error || 'يرجى ربط حساب جوجل الخاص بالإدارة للمزامنة وحماية جميع الأجهزة.'
        };
      }
      setFirebaseUser(gRes.user);
      if (!isAdminGoogleUser(gRes.user)) {
        return {
          ok: false,
          error: `الحساب (${gRes.user.email || ''}) غير مصرح لإدارة المنصة. استخدم بريد الإدارة المعتمد.`
        };
      }
    }
    setUnauthorizedDomainHost(null);
    try {
      setIsSyncingCloudVault(true);
      const pullRes = await pullAdminAuthFromCloud();
      const st = await fetchAdminBootstrapStatus();
      setNeedsAdminSetup(st.needsSetup);
      setCloudCheckFailed(Boolean(st.cloudCheckFailed));
      setLocalOnlyUnsynced(Boolean(st.localOnlyUnsynced));
      setHasLocalAdminVault(Boolean(st.hasLocalAdminVault || pullRes.hasVault));
      setCloudBootstrapInitialized(Boolean(st.cloudBootstrapInitialized || pullRes.seededCloud));
      setAdminPinRequired(st.pinRequired);
      setAdminBiometricConfigured(st.biometricConfigured);
      if (!st.needsSetup) {
        setShowAdminSetupForm(false);
        setAdminAuthMethod(st.biometricConfigured ? 'biometric' : 'password');
        return { ok: true, alreadyInitializedRemotely: true, seededCloud: pullRes.seededCloud };
      }
      return { ok: true, alreadyInitializedRemotely: false, seededCloud: pullRes.seededCloud };
    } catch {
      return {
        ok: false,
        error: 'تعذر مزامنة بيانات الإدارة من السحابة. تحقق من الاتصال وصلاحيات الحساب.'
      };
    } finally {
      setIsSyncingCloudVault(false);
    }
  };

  const handleLinkGoogleForAdminSync = async () => {
    setAdminErrorMsg('');
    setAdminSuccessMsg('');
    setBiometricDeviceMismatchHint(false);
    const syncRes = await ensureCloudVaultSyncedOnThisDevice();
    if (!syncRes.ok) {
      setAdminErrorMsg(syncRes.error || 'تعذر ربط حساب جوجل.');
      return;
    }
    if (syncRes.seededCloud) {
      setAdminSuccessMsg('تم تثبيت كلمة المرور سحابياً بنجاح! لن تظهر شاشة التعيين الأولي على أي جهاز آخر.');
    } else if (syncRes.alreadyInitializedRemotely) {
      setAdminSuccessMsg('تم تفعيل الإدارة مسبقاً وتمت مزامنة هذا الجهاز بنجاح! يمكنك الدخول الآن.');
    } else {
      setAdminSuccessMsg('تم ربط حساب جوجل بنجاح — سيُحفظ التفعيل ويُقفل تلقائياً على جميع أجهزتك.');
    }
  };

  // First-Run Admin Setup (Strictly Cloud-Locked via Authorized Google Admin + Firestore)
  const handleClaimAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminErrorMsg('');
    setAdminSuccessMsg('');
    const cleanPass = bootMasterPass.trim();
    const cleanPin = bootSecurityPin ? normalizeNumericDigits(bootSecurityPin).trim() : '';

    if (!isOnline) {
      setAdminErrorMsg('يتطلب تعيين كلمة مرور الإدارة لأول مرة اتصالاً بالإنترنت لتثبيتها سحابياً على جميع الأجهزة.');
      return;
    }
    if (cleanPass.length < 8 || !/[A-Za-z]/.test(cleanPass) || !/\d/.test(cleanPass)) {
      setAdminErrorMsg('كلمة المرور الاحتياطية يجب أن لا تقل عن 8 خانات وتحتوي على حروف إنجليزية وأرقام.');
      return;
    }
    if (cleanPin && !/^\d{4,8}$/.test(cleanPin)) {
      setAdminErrorMsg('رمز PIN الأمان (في حال إدخاله) يجب أن يتكون من 4 إلى 8 أرقام.');
      return;
    }

    try {
      setIsSubmittingAuth(true);

      // Strictly require Authorized Google Admin verification BEFORE creating first-time credentials.
      // Never allow silent local-only fallback, so no second device can ever re-run first-time setup.
      const cloudSync = await ensureCloudVaultSyncedOnThisDevice();
      if (!cloudSync.ok) {
        setAdminErrorMsg(cloudSync.error || 'يرجى تأكيد حساب جوجل المعتمد للإدارة لتثبيت كلمة المرور على جميع الأجهزة.');
        return;
      }
      if (cloudSync.alreadyInitializedRemotely) {
        setAdminSuccessMsg(
          'الإدارة مفعّلة مسبقاً وتمت مزامنة بياناتك على هذا الجهاز الآن. سجّل الدخول باستخدام البصمة أو كلمة المرور.'
        );
        return;
      }

      let enrolledPasskey: BiometricRegistrationResult | undefined;
      if (bootEnableBiometric && isWebAuthnSupported()) {
        try {
          enrolledPasskey = await registerAdminBiometricCredential({
            username: 'superadmin',
            displayName: 'المدير العام — غُرزة'
          });
        } catch (bioErr) {
          setAdminErrorMsg(
            `${mapWebAuthnErrorToArabic(bioErr)} يمكنك إلغاء خيار البصمة مؤقتاً والمتابعة بكلمة المرور أو المحاولة مجدداً.`
          );
          return;
        }
      }

      const generatedCodes = generateRecoveryCodes(4);
      const res = await claimAdminBootstrap({
        masterPassword: cleanPass,
        securityPin: cleanPin || undefined,
        passkey: enrolledPasskey,
        recoveryCodes: generatedCodes
      });
      if (!res.success) {
        if (res.alreadyInitialized) {
          const st = await fetchAdminBootstrapStatus();
          setNeedsAdminSetup(st.needsSetup);
          setShowAdminSetupForm(st.needsSetup);
          setCloudCheckFailed(Boolean(st.cloudCheckFailed));
          setLocalOnlyUnsynced(Boolean(st.localOnlyUnsynced));
          setHasLocalAdminVault(Boolean(st.hasLocalAdminVault));
          setCloudBootstrapInitialized(Boolean(st.cloudBootstrapInitialized));
          setAdminPinRequired(st.pinRequired);
          setAdminBiometricConfigured(st.biometricConfigured);
          setAdminAuthMethod(st.biometricConfigured ? 'biometric' : 'password');
        }
        setAdminErrorMsg(res.error || 'تعذر حفظ وتثبيت بيانات الأمان سحابياً.');
        return;
      }

      setNeedsAdminSetup(false);
      setCloudCheckFailed(false);
      setLocalOnlyUnsynced(false);
      setHasLocalAdminVault(true);
      setCloudBootstrapInitialized(true);
      setAdminPinRequired(Boolean(res.pinRequired));
      setAdminBiometricConfigured(Boolean(enrolledPasskey));
      setAdminAuthMethod(enrolledPasskey ? 'biometric' : 'password');

      const loginRes = await loginAdminUnifiedOnServer({
        username: 'superadmin',
        password: cleanPass,
        pin: cleanPin || undefined
      });
      setBootMasterPass('');
      setBootSecurityPin('');

      if (loginRes.success) {
        const resolvedRole = (loginRes.role || 'SUPER_ADMIN') as AdminRole;
        setPendingSetupRole(resolvedRole);
        setSetupRecoveryCodes(generatedCodes);
        setShowAdminSetupForm(true);
        setAdminSuccessMsg(
          enrolledPasskey
            ? 'تم تفعيل البصمة وتثبيت كلمة المرور سحابياً عبر جميع الأجهزة بنجاح — تم إغلاق التعيين الأولي نهائياً.'
            : 'تم تثبيت كلمة المرور وأكواد الاسترداد سحابياً عبر جميع الأجهزة بنجاح — تم إغلاق التعيين الأولي نهائياً.'
        );
      } else {
        setShowAdminSetupForm(false);
        setAdminSuccessMsg('تم تثبيت إعدادات الأمان سحابياً بنجاح. يمكنك تسجيل الدخول الآن.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleCompleteSetupAndEnter = () => {
    setSetupRecoveryCodes(null);
    setShowAdminSetupForm(false);
    setAdminAuthenticated(true, pendingSetupRole);
    if (onOpenAdmin) {
      onOpenAdmin();
    } else {
      onClose();
    }
  };

  const handleCopySetupRecoveryCodes = async () => {
    if (!setupRecoveryCodes || setupRecoveryCodes.length === 0) return;
    const text = setupRecoveryCodes.join('\n');
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedRecoveryCodes(true);
      window.setTimeout(() => setCopiedRecoveryCodes(false), 3000);
    }
  };

  // Primary Biometric Sign-In (Fingerprint / Face ID / Windows Hello)
  const handleAdminBiometricLogin = async () => {
    setAdminErrorMsg('');
    setAdminSuccessMsg('');
    setBiometricDeviceMismatchHint(false);
    try {
      setIsSubmittingAuth(true);
      if (isOnline && !hasLocalAdminVault && (cloudBootstrapInitialized || !backendAvailable)) {
        const cloudSync = await ensureCloudVaultSyncedOnThisDevice();
        if (!cloudSync.ok) {
          setAdminErrorMsg(cloudSync.error || 'تعذر مزامنة بيانات الإدارة على هذا الجهاز.');
          return;
        }
      }

      let res = await loginAdminBiometricOnServer();
      if (res.needsCloudSync && isOnline) {
        const cloudSync = await ensureCloudVaultSyncedOnThisDevice();
        if (!cloudSync.ok) {
          setAdminErrorMsg(cloudSync.error || res.error || 'يرجى مزامنة هذا الجهاز بحساب جوجل أولاً.');
          return;
        }
        res = await loginAdminBiometricOnServer();
      }
      if (res.isLocked) {
        const rem = res.remainingSeconds || 60;
        setAdminLockoutSec(rem);
        setAdminLockoutTotalSec(Math.max(60, rem));
        setAdminErrorMsg(res.error || 'تم تعليق المحاولات مؤقتاً للأمان.');
        return;
      }
      if (!res.success) {
        if (res.biometricDeviceMismatch) {
          setBiometricDeviceMismatchHint(true);
        }
        setAdminErrorMsg(res.error || 'تعذر التحقق بالبصمة.');
        return;
      }
      const resolvedRole = (res.role || 'SUPER_ADMIN') as AdminRole;
      setAdminAuthenticated(true, resolvedRole);
      setAdminSuccessMsg('تم التحقق بالبصمة بنجاح! جاري فتح لوحة الإدارة...');
      addSecurityLog({
        id: generateSecureId('sec-bio', 4),
        timestamp:
          new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
          ' - ' +
          new Date().toISOString().slice(0, 10),
        type: 'admin_success',
        identifier: 'biometric-passkey',
        ipOrDevice: 'بوابة الإدارة (البصمة)',
        details: 'تم تسجيل الدخول بنجاح عبر بصمة الجهاز.'
      });
      setTimeout(() => {
        if (onOpenAdmin) {
          onOpenAdmin();
        } else {
          onClose();
        }
      }, 140);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // Recovery Code Sign-In
  const handleAdminRecoveryLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminErrorMsg('');
    setAdminSuccessMsg('');
    const cleanCode = recoveryCodeInput.trim();
    if (!cleanCode) {
      setAdminErrorMsg('يرجى إدخال رمز الاسترداد الاحتياطي.');
      return;
    }
    try {
      setIsSubmittingAuth(true);
      if (isOnline && !hasLocalAdminVault && (cloudBootstrapInitialized || !backendAvailable)) {
        const cloudSync = await ensureCloudVaultSyncedOnThisDevice();
        if (!cloudSync.ok) {
          setAdminErrorMsg(cloudSync.error || 'تعذر مزامنة بيانات الإدارة على هذا الجهاز.');
          return;
        }
      }

      let res = await loginAdminRecoveryOnServer(cleanCode);
      if (res.needsCloudSync && isOnline) {
        const cloudSync = await ensureCloudVaultSyncedOnThisDevice();
        if (!cloudSync.ok) {
          setAdminErrorMsg(cloudSync.error || res.error || 'يرجى مزامنة هذا الجهاز بحساب جوجل أولاً.');
          return;
        }
        res = await loginAdminRecoveryOnServer(cleanCode);
      }
      if (res.isLocked) {
        const rem = res.remainingSeconds || 60;
        setAdminLockoutSec(rem);
        setAdminLockoutTotalSec(Math.max(60, rem));
        setAdminErrorMsg(res.error || 'تم تعليق المحاولات مؤقتاً للأمان.');
        return;
      }
      if (!res.success) {
        setAdminErrorMsg(res.error || 'رمز الاسترداد غير صحيح.');
        return;
      }
      const resolvedRole = (res.role || 'SUPER_ADMIN') as AdminRole;
      setAdminAuthenticated(true, resolvedRole);
      setRecoveryCodeInput('');
      setAdminSuccessMsg(
        `تم التحقق برمز الاسترداد! (متبقي ${res.remainingRecoveryCodes ?? 0} أكواد). يمكنك إعادة تفعيل بصمتك من الإعدادات.`
      );
      setTimeout(() => {
        if (onOpenAdmin) {
          onOpenAdmin();
        } else {
          onClose();
        }
      }, 240);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  // Direct Admin Sign-In
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminErrorMsg('');
    setAdminSuccessMsg('');

    const cleanUser = adminUsername.trim();
    const cleanPass = adminPassword.trim();

    if (!cleanUser) {
      setAdminErrorMsg('يرجى إدخال اسم المستخدم الإداري.');
      adminUsernameInputRef.current?.focus();
      return;
    }
    if (!cleanPass) {
      setAdminErrorMsg('يرجى إدخال كلمة المرور.');
      adminPasswordInputRef.current?.focus();
      return;
    }
    if (adminPinRequired && !adminPinInput.trim()) {
      setAdminErrorMsg('يرجى إدخال رمز PIN المطلوب.');
      adminPinInputRef.current?.focus();
      return;
    }

    try {
      setIsSubmittingAuth(true);
      if (isOnline && !hasLocalAdminVault && (cloudBootstrapInitialized || !backendAvailable)) {
        const cloudSync = await ensureCloudVaultSyncedOnThisDevice();
        if (!cloudSync.ok) {
          setAdminErrorMsg(cloudSync.error || 'تعذر مزامنة بيانات الإدارة على هذا الجهاز.');
          return;
        }
      }

      let res = await loginAdminUnifiedOnServer({
        username: cleanUser,
        password: cleanPass,
        pin: adminPinRequired ? adminPinInput.trim() : undefined
      });
      if (res.needsCloudSync && isOnline) {
        const cloudSync = await ensureCloudVaultSyncedOnThisDevice();
        if (!cloudSync.ok) {
          setAdminErrorMsg(cloudSync.error || res.error || 'يرجى ربط حساب جوجل للمزامنة على هذا الجهاز.');
          return;
        }
        res = await loginAdminUnifiedOnServer({
          username: cleanUser,
          password: cleanPass,
          pin: adminPinRequired ? adminPinInput.trim() : undefined
        });
      }

      if (res.needsCloudSync) {
        setCloudBootstrapInitialized(true);
        setHasLocalAdminVault(false);
        setNeedsAdminSetup(false);
        setShowAdminSetupForm(false);
        setAdminErrorMsg(res.error || 'يرجى ربط حساب جوجل للمزامنة على هذا الجهاز.');
        return;
      }
      if (res.needsSetup && !cloudBootstrapInitialized) {
        setNeedsAdminSetup(true);
        setShowAdminSetupForm(true);
        if (cleanPass.length >= 4) setBootMasterPass(cleanPass);
        setAdminErrorMsg('لم تُعيّن كلمة مرور الإدارة بعد — يرجى تعيينها أولاً.');
        return;
      }
      if (res.requiresPin && !adminPinRequired) {
        setAdminPinRequired(true);
        setAdminErrorMsg(res.error || 'يرجى إدخال رمز PIN للمتابعة.');
        window.requestAnimationFrame(() => adminPinInputRef.current?.focus());
        return;
      }
      if (res.isLocked) {
        const rem = res.remainingSeconds || 60;
        setAdminLockoutSec(rem);
        setAdminLockoutTotalSec(Math.max(60, rem));
        setAdminErrorMsg(res.error || 'تم تعليق المحاولات مؤقتاً للأمان.');
        return;
      }
      if (!res.success) {
        setAdminErrorMsg(res.error || 'اسم المستخدم أو كلمة المرور غير صحيحة.');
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
          type: 'admin_failed',
          identifier: cleanUser,
          ipOrDevice: 'بوابة الإدارة',
          details: `محاولة دخول غير صحيحة للحساب (${cleanUser}).`
        });
        return;
      }

      const resolvedRole = (res.role || 'SUPER_ADMIN') as AdminRole;
      setAdminAuthenticated(true, resolvedRole);
      setAdminSuccessMsg(
        `مرحباً! جاري فتح لوحة الإدارة (${ROLE_LABELS[resolvedRole]?.title || resolvedRole})...`
      );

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
        identifier: cleanUser,
        ipOrDevice: 'بوابة الإدارة',
        details: `تم تسجيل الدخول بنجاح للحساب (${cleanUser}).`
      });

      setTimeout(() => {
        if (onOpenAdmin) {
          onOpenAdmin();
        } else {
          onClose();
        }
      }, 160);
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const isRevealed = introPhase !== 'entering';
  const isAdminSetupVisible =
    isAdminMode &&
    !isCheckingAdminBootstrap &&
    ((showAdminSetupForm && needsAdminSetup && !cloudBootstrapInitialized) || Boolean(setupRecoveryCodes));
  const bootPassLen = bootMasterPass.trim().length;
  const bootStrengthRatio = Math.min(100, Math.round((bootPassLen / 8) * 100));
  const lockoutPct = Math.max(0, Math.min(100, Math.round((lockoutSec / lockoutTotalSec) * 100)));
  const adminLockoutPct = Math.max(
    0,
    Math.min(100, Math.round((adminLockoutSec / adminLockoutTotalSec) * 100))
  );

  const hasDemoShortcut = Boolean(demoWorkshopInfo && demoWorkshopInfo.isActive);
  const hasStressShortcut = Boolean(import.meta.env.DEV && stressWorkshopInfo && stressWorkshopInfo.isActive);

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

      {/* المنصة المركزية المعمارية الموحدة (ملء الشاشة على الجوال وجناحان متكاملان على الايباد واللابتوب) */}
      <div className="relative z-10 min-h-[100dvh] w-full flex items-stretch sm:items-center justify-center p-0 sm:p-5 md:p-6 lg:p-8 xl:p-10">
        <div
          className={`relative w-full min-h-[100dvh] sm:min-h-0 sm:max-w-[560px] md:max-w-[940px] lg:max-w-[1180px] rounded-none sm:rounded-[30px] overflow-hidden border-0 sm:border sm:border-[#DFC2A0]/32 bg-[#07171C] md:bg-[#FAF7F2] md:dark:bg-[#141E26] shadow-none sm:shadow-[0_38px_96px_-24px_rgba(2,10,13,0.92),0_0_0_1px_rgba(223,194,160,0.1)] flex flex-col md:grid md:grid-cols-12 md:items-stretch transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isRevealed ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-2 scale-[0.985]'
          }`}
        >
          {/* ================================================================= */}
          {/* الجناح الأيمن: تجربة الجوال الأصلية + ملاذ الدخول العاجي المنحوت   */}
          {/* ================================================================= */}
          <div className="md:col-span-6 lg:col-span-5 relative flex-1 flex flex-col justify-between bg-[#07171C] md:bg-[#FAF7F2] md:dark:bg-[#141E26] md:login-linen-texture overflow-hidden">
            {/* خط تاج ذهبي نحاسي أعلى جناح الدخول على الايباد والكمبيوتر */}
            <div
              className="hidden md:block h-[3px] w-full bg-gradient-to-l from-[#B68B59] via-[#E5CCA8] to-[#B68B59] shrink-0"
              aria-hidden="true"
            />

            {/* =============================================================== */}
            {/* المشهد السينمائي الكامل لدار «غُرزة» على الجوال                 */}
            {/* =============================================================== */}
            <div className="ghorzah-login-mobile-hero md:hidden relative min-h-[188px] sm:min-h-[278px] pt-[max(0.65rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pb-10 sm:pb-14 px-5 flex flex-col justify-between overflow-hidden bg-[#07171C] shrink-0">
              {/* صورة دار التفصيل بحركة عمق هادئة ووضوح فائق */}
              <img
                src={luxuryAtelierEditorialImg}
                alt="دار غرزة للتفصيل"
                referrerPolicy="no-referrer"
                className="atelier-photo-crisp absolute inset-0 w-full h-full object-cover object-[50%_18%] opacity-82 contrast-[1.05] login-ken-burns"
              />

              {/* تدرج سينمائي بترولي متوازن يحافظ على وضوح الصورة وتباين الشعار */}
              <div
                className="absolute inset-0"
                aria-hidden="true"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(14,27,34,0.56) 0%, rgba(20,38,46,0.34) 46%, rgba(12,24,31,0.92) 100%)',
                }}
              />

              {/* هالة ذهبية دافئة خلف شعار الدار */}
              <div
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
                style={{
                  background:
                    'radial-gradient(240px circle at 50% 48%, rgba(223,194,160,0.22), transparent 72%)',
                }}
              />

              {/* الإطار النحاسي المعماري وزوايا التفصيل الأربع */}
              <div
                className="absolute inset-x-3.5 top-3.5 bottom-11 rounded-[20px] border border-[#DFC2A0]/22 pointer-events-none"
                aria-hidden="true"
              >
                <span className="absolute -top-px -right-px w-3.5 h-3.5 border-t-[1.5px] border-r-[1.5px] border-[#DFC2A0]/75 rounded-tr-[6px]" />
                <span className="absolute -top-px -left-px w-3.5 h-3.5 border-t-[1.5px] border-l-[1.5px] border-[#DFC2A0]/75 rounded-tl-[6px]" />
                <span className="absolute -bottom-px -right-px w-3.5 h-3.5 border-b-[1.5px] border-r-[1.5px] border-[#DFC2A0]/55 rounded-br-[6px]" />
                <span className="absolute -bottom-px -left-px w-3.5 h-3.5 border-b-[1.5px] border-l-[1.5px] border-[#DFC2A0]/55 rounded-bl-[6px]" />
              </div>

              {/* تدريجات مسطرة الخياط العمودية الهادئة على الطرف الأيسر */}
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

              {/* الشريط العلوي الهادئ داخل المشهد */}
              <div className="relative z-10 flex items-center justify-between gap-3 pt-1 px-1.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#E6CFAF]/90 min-w-0">
                  <span className="w-4 h-px bg-[#DFC2A0]/75 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {isAdminMode ? 'بوابة إدارة المنصة' : 'دار التفصيل الرقمية'}
                  </span>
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

              {/* قلب المشهد: الشعار داخل حلقة الغرزة الدائرية والاسم العريض */}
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
                  {isAdminMode
                    ? 'المركز الموحد لإدارة المشاغل والصلاحيات'
                    : 'فخامة الإدارة ودقة القياس لكل ثوب وقطعة تفصيل'}
                </p>

                {/* شريط الركائز الهادئ أسفل الشعار بدون كبسولات */}
                <div className="ghorzah-login-mobile-hero-pillars mt-2 sm:mt-3 flex items-center justify-center gap-2 text-[11px] font-medium text-[#DFC2A0]/85">
                  <span>المقاسات</span>
                  <span className="text-[#C6A276]" aria-hidden="true">·</span>
                  <span>الطلبات</span>
                  <span className="text-[#C6A276]" aria-hidden="true">·</span>
                  <span>الأقمشة</span>
                </div>
              </div>
            </div>

            {/* =============================================================== */}
            {/* الورقة العاجية الصاعدة المنحوتة (Bottom Sheet أصيل على الجوال)  */}
            {/* =============================================================== */}
            <div
              className={`relative z-10 flex-1 flex flex-col justify-between -mt-7 sm:-mt-8 md:mt-0 rounded-t-[28px] sm:rounded-t-[32px] md:rounded-none bg-[#FAF7F2] dark:bg-[#141E26] login-linen-texture border-t border-[#DFC2A0]/65 dark:border-[#345E67] md:border-t-0 shadow-[0_-22px_48px_-14px_rgba(2,10,13,0.78)] md:shadow-none px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:pt-5 sm:pb-7 md:px-7 md:py-7 lg:px-9 lg:py-8 ${
                isRevealed ? 'login-mobile-sheet-rise md:animate-none' : 'opacity-0'
              }`}
            >
              {/* زخرفة مقبض الورقة الذهبية الأنيقة للجوال */}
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

              {/* محور النموذج */}
              <main className="w-full my-auto py-1 sm:py-3 md:py-5 lg:py-6">
                {/* العنوان الترحيبي */}
                <div
                  className={`mb-4 sm:mb-5 text-right ${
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
                    {!isAdminMode
                      ? 'مرحباً بعودتك'
                      : isAdminSetupVisible
                        ? 'إعداد كلمة مرور الإدارة'
                        : 'بوابة إدارة المنصة'}
                  </h1>
                  <p className="text-[12.5px] sm:text-[13px] text-[#5B6569] dark:text-[#A9B7C0] font-normal mt-1 leading-relaxed">
                    {!isAdminMode
                      ? 'أدخل بيانات حسابك للوصول إلى لوحة المشغل والطلبات'
                      : isAdminSetupVisible
                        ? 'خطوة أولى لتأمين الحساب الإداري الرئيسي للمنصة'
                        : 'أدخل بيانات الإدارة المعتمدة للوصول إلى لوحة التحكم'}
                  </p>
                </div>

                {/* مبدّل بوابة الدخول بنمط منزلق معماري متقن ومريح للمس */}
                <div
                  role="tablist"
                  aria-label="نوع بوابة الدخول"
                  className={`relative mb-5 p-1.5 lg:p-1 rounded-2xl bg-[#EFE7D8] dark:bg-[#141E26] border border-[#E0D4BE] dark:border-[#345E67] grid grid-cols-2 gap-0 text-[13px] lg:text-xs ${
                    isRevealed ? 'login-stagger-3' : 'opacity-0'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="absolute top-1.5 bottom-1.5 right-1.5 w-[calc(50%-6px)] lg:top-1 lg:bottom-1 lg:right-1 lg:w-[calc(50%-4px)] rounded-xl bg-[#0E2C33] dark:bg-[#264B53] shadow-[0_8px_18px_-6px_rgba(14,44,51,0.55)] border border-[#C6A276]/40 dark:border-[#F0A85E]/50 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none"
                    style={{
                      transform: isAdminMode ? 'translate3d(-100%, 0, 0)' : 'translate3d(0, 0, 0)',
                    }}
                  />

                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isAdminMode}
                    onClick={() => {
                      setIsAdminMode(false);
                      setErrorMsg('');
                      setAdminErrorMsg('');
                      setCapsLockOn(false);
                    }}
                    className={`relative z-10 min-h-[46px] lg:min-h-[40px] px-3 font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap rounded-xl active:scale-[0.99] ${
                      !isAdminMode ? 'text-[#FBF3E2]' : 'text-[#596366] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5]'
                    }`}
                  >
                    <Scissors
                      className={`w-4 h-4 lg:w-3.5 lg:h-3.5 shrink-0 transition-colors ${
                        !isAdminMode ? 'text-[#DFC2A0]' : 'text-[#878074] dark:text-[#A9B7C0]'
                      }`}
                    />
                    <span>دخول المشغل</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={isAdminMode}
                    onClick={() => {
                      setIsAdminMode(true);
                      setShowAdminSetupForm(needsAdminSetup && !cloudBootstrapInitialized);
                      setErrorMsg('');
                      setAdminErrorMsg('');
                      setAdminSuccessMsg('');
                      setCapsLockOn(false);
                      if (!isCheckingAdminBootstrap && !setupRecoveryCodes) {
                        void refreshAdminBootstrapStatus();
                      }
                    }}
                    className={`relative z-10 min-h-[46px] lg:min-h-[40px] px-3 font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap rounded-xl active:scale-[0.99] ${
                      isAdminMode ? 'text-[#FBF3E2]' : 'text-[#596366] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5]'
                    }`}
                  >
                    <ShieldCheck
                      className={`w-4 h-4 lg:w-3.5 lg:h-3.5 shrink-0 transition-colors ${
                        isAdminMode ? 'text-[#DFC2A0]' : 'text-[#878074] dark:text-[#A9B7C0]'
                      }`}
                    />
                    <span>إدارة المنصة</span>
                  </button>
                </div>

                {!isOnline && (
                  <div className="mb-4 px-3.5 py-2.5 bg-[#F2EBE0] dark:bg-[#244951] border border-[#DFD2BC] dark:border-[#345E67] text-[#4E5659] dark:text-[#A9B7C0] text-xs font-medium rounded-xl flex items-center gap-2 atelier-fade-slide">
                    <WifiOff className="w-4 h-4 text-[#B68B59] dark:text-[#F0A85E] shrink-0" />
                    <span>وضع عدم الاتصال — يمكنك الدخول بالحسابات المعتمدة على هذا الجهاز</span>
                  </div>
                )}

                {/* ================================================================= */}
                {/* 1) دخول المشغل                                                    */}
                {/* ================================================================= */}
                {!isAdminMode && (
                  <div
                    key="tab-workshop"
                    className={`space-y-4 atelier-fade-slide ${
                      isRevealed ? 'login-stagger-4' : 'opacity-0'
                    }`}
                  >
                    <form onSubmit={handleWorkshopLogin} noValidate className="space-y-4 lg:space-y-3.5">
                      {errorMsg && (
                        <div
                          role="alert"
                          className="p-3.5 lg:p-3 bg-[#FDF3F4] dark:bg-[#3A1B1A]/80 border border-[#F1CDD1] dark:border-[#8C453E] text-[#8E2A37] dark:text-[#F7E7E1] text-xs font-medium rounded-2xl lg:rounded-xl flex items-center gap-2.5 atelier-fade-slide"
                        >
                          <AlertCircle className="w-4 h-4 text-[#C24554] dark:text-[#E87E8B] shrink-0" />
                          <span>{errorMsg}</span>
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
                            enterKeyHint="go"
                            disabled={lockoutSec > 0 || isSubmittingAuth}
                            value={password}
                            onKeyDown={handlePasswordKeyCheck}
                            onKeyUp={handlePasswordKeyCheck}
                            onChange={(e) => {
                              setPassword(e.target.value);
                              setErrorMsg('');
                            }}
                            placeholder="أدخل كلمة المرور أو رمز PIN (4-6 أرقام)"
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
                )}

                {isAdminMode && isCheckingAdminBootstrap && (
                  <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#8C6134] dark:text-[#F0A85E]" />
                    <p className="text-xs font-semibold text-[#5B6569] dark:text-[#A9B7C0]">جاري التحقق من حالة الأمان السحابية...</p>
                  </div>
                )}

                {/* ================================================================= */}
                {/* 2) إعداد دخول الإدارة لأول مرة (البصمة + كلمة مرور + PIN + استرداد) */}
                {/* ================================================================= */}
                {isAdminSetupVisible && setupRecoveryCodes && (
                  <div
                    key="tab-admin-recovery-codes"
                    className={`space-y-4 text-right atelier-fade-slide ${
                      isRevealed ? 'login-stagger-4' : 'opacity-0'
                    }`}
                  >
                    <div className="p-4 rounded-2xl bg-[#F1FAF5] dark:bg-[#264B53] border border-[#BDE5CF] dark:border-[#1F6A57] space-y-2">
                      <div className="flex items-center gap-2 text-[#1D5C3F] dark:text-[#A9B7C0] font-extrabold text-sm">
                        <CheckCircle2 className="w-5 h-5 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                        <span>{adminSuccessMsg || 'تم تفعيل أمان الإدارة بنجاح!'}</span>
                      </div>
                      <p className="text-xs text-[#2B6B4D] dark:text-[#E6ECEF] leading-relaxed">
                        احتفظ بأكواد الاسترداد التالية في مكان آمن. يُستخدم كل رمز لمرة واحدة فقط إذا غيّرت الجهاز أو تعذر استخدام البصمة أو كلمة المرور:
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-white dark:bg-[#244951] border border-[#DFD4C0] dark:border-[#345E67] space-y-3 shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#0E2C33] dark:text-[#F2F4F5]">أكواد الاسترداد الاحتياطية (4 أكواد)</span>
                        <button
                          type="button"
                          onClick={handleCopySetupRecoveryCodes}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4EEE3] hover:bg-[#EAE0CE] dark:bg-[#264B53] dark:hover:bg-[#264B53] text-[#0E2C33] dark:text-[#F2F4F5] text-xs font-bold cursor-pointer transition-colors"
                        >
                          {copiedRecoveryCodes ? <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" /> : <Copy className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />}
                          <span>{copiedRecoveryCodes ? 'تم النسخ' : 'نسخ الأكواد'}</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2" dir="ltr">
                        {setupRecoveryCodes.map((code) => (
                          <div
                            key={code}
                            className="px-3 py-2 rounded-xl bg-[#FAF7F2] dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] text-center font-mono text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5] tracking-wider select-all"
                          >
                            {code}
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCompleteSetupAndEnter}
                      className="group w-full min-h-[56px] lg:min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-l from-[#0E2C33] via-[#123942] to-[#0B2329] hover:from-[#123740] hover:via-[#1E2B33] hover:to-[#0E2D35] text-[#FBF3E2] border border-[#C6A276]/55 text-[15px] lg:text-sm font-extrabold shadow-[0_16px_30px_-12px_rgba(14,44,51,0.6)] transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer atelier-gold-sheen"
                    >
                      <span>حفظت الأكواد — دخول للوحة الإدارة</span>
                      <ArrowLeft className="w-4 h-4 text-[#DFC2A0] transition-transform duration-150 group-hover:-translate-x-1" />
                    </button>
                  </div>
                )}

                {isAdminSetupVisible && !setupRecoveryCodes && (
                  <form
                    key="tab-admin-setup"
                    onSubmit={handleClaimAdminSetup}
                    className={`space-y-4 text-right atelier-fade-slide ${
                      isRevealed ? 'login-stagger-4' : 'opacity-0'
                    }`}
                  >
                    {isOnline && (
                      <div
                        className={`p-3 rounded-2xl border text-[11px] leading-relaxed space-y-2 ${
                          isAdminGoogleUser(firebaseUser)
                            ? 'bg-[#F1FAF5] border-[#BDE5CF] text-[#1D5C3F] dark:bg-[#264B53] dark:border-[#1F6A57] dark:text-[#E6ECEF]'
                            : 'bg-[#F4EEE3] border-[#DFD4C0] text-[#4B4439] dark:bg-[#244951] dark:border-[#345E67] dark:text-[#A9B7C0]'
                        }`}
                      >
                        {isAdminGoogleUser(firebaseUser) ? (
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                            <span>
                              حساب الإدارة (<span className="font-bold">{firebaseUser?.email}</span>) مرتبط — سيتم تثبيت التفعيل سحابياً لمرة واحدة وسيظهر تلقائياً في جميع أجهزتك.
                            </span>
                          </div>
                        ) : (
                          <>
                            <div>
                              <span className="font-bold text-[#0E2C33] dark:text-[#F2F4F5]">التفعيل الدائم عبر كل الأجهزة: </span>
                              سيُطلب تأكيد حساب جوجل الخاص بالإدارة عند الحفظ لتثبيت البصمة وكلمة المرور تلقائياً على جميع أجهزتك وروابط الاستضافة.
                            </div>
                            <button
                              type="button"
                              disabled={isSyncingCloudVault || isSubmittingAuth}
                              onClick={handleLinkGoogleForAdminSync}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] dark:bg-[#141E26] dark:hover:bg-[#264B53] border border-[#C6A276]/50 dark:border-[#E08A3C]/50 text-[#0E2C33] dark:text-[#F2F4F5] font-bold text-[11px] cursor-pointer transition-colors"
                            >
                              {isSyncingCloudVault ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8C6134] dark:text-[#F0A85E]" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
                              )}
                              <span>ربط حساب جوجل أو مزامنة جهاز مفعّل مسبقاً</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {adminErrorMsg && (
                      <div
                        role="alert"
                        className="p-3.5 lg:p-3 bg-[#FDF3F4] dark:bg-[#3A1B1A]/80 border border-[#F1CDD1] dark:border-[#8C453E] text-[#8E2A37] dark:text-[#F7E7E1] text-xs font-medium rounded-2xl lg:rounded-xl space-y-2 atelier-fade-slide"
                      >
                        <div className="flex items-center gap-2.5">
                          <AlertCircle className="w-4 h-4 text-[#C24554] dark:text-[#E87E8B] shrink-0" />
                          <span>{adminErrorMsg}</span>
                        </div>
                        {unauthorizedDomainHost && (
                          <div className="pt-2 border-t border-[#F1CDD1]/80 dark:border-[#8C453E]/60 space-y-2 text-[11px] text-[#6E1F2A] dark:text-[#F7E7E1]">
                            <p className="leading-relaxed">
                              لحماية التعيين الأولي عبر جميع الأجهزة، أضف هذا النطاق في{' '}
                              <span className="font-bold">Firebase Console &gt; Authentication &gt; Settings &gt; Authorized domains</span>:
                            </p>
                            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#141E26] border border-[#EBC0C6] dark:border-[#8C453E]">
                              <span dir="ltr" className="font-mono text-[11px] font-bold text-[#0E2C33] dark:text-[#F2F4F5] truncate">
                                {unauthorizedDomainHost}
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyUnauthorizedDomain}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4EEE3] hover:bg-[#E7DCC9] dark:bg-[#264B53] dark:hover:bg-[#264B53] text-[#0E2C33] dark:text-[#F2F4F5] font-bold text-[11px] shrink-0 cursor-pointer transition-colors"
                              >
                                {copiedDomainHost ? <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" /> : <Copy className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />}
                                <span>{copiedDomainHost ? 'تم النسخ' : 'نسخ النطاق'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {isWebAuthnSupported() && (
                      <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-white dark:bg-[#244951] border border-[#DFD4C0] dark:border-[#345E67] hover:border-[#B68B59] dark:hover:border-[#E08A3C] transition-colors cursor-pointer shadow-[0_2px_8px_-2px_rgba(14,44,51,0.05)]">
                        <input
                          type="checkbox"
                          checked={bootEnableBiometric}
                          onChange={(e) => setBootEnableBiometric(e.target.checked)}
                          className="mt-1 w-4 h-4 accent-[#0E2C33] dark:accent-[#E08A3C] rounded cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E2C33] dark:text-[#F2F4F5]">
                            <Fingerprint className="w-4 h-4 text-[#8C6134] dark:text-[#F0A85E] shrink-0" />
                            <span>تفعيل بصمة الجهاز كدخول أساسي (Face ID / بصمة الإصبع)</span>
                          </div>
                          <p className="text-[11px] text-[#5B6569] dark:text-[#A9B7C0] leading-relaxed">
                            {platformBiometricReady
                              ? 'سيُطلب منك لمس البصمة أو تأكيد Face ID مباشرة عند الحفظ، وتصبح وسيلتك الأساسية في كل دخول.'
                              : 'يمكنك تفعيل البصمة الآن أو لاحقاً من إعدادات الأمان داخل لوحة الإدارة.'}
                          </p>
                        </div>
                      </label>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="boot-master-pass-input"
                          className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                        >
                          كلمة المرور الاحتياطية للإدارة (4 خانات فأكثر)
                        </label>
                        <button
                          type="button"
                          onClick={generateEasyAdminCode}
                          className="inline-flex items-center gap-1 min-h-[36px] text-xs font-semibold text-[#8C6134] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>توليد رمز آمن</span>
                        </button>
                      </div>
                      <div className="relative group">
                        <input
                          id="boot-master-pass-input"
                          type={showBootMasterPass ? 'text' : 'password'}
                          required
                          autoFocus
                          minLength={4}
                          enterKeyHint="next"
                          value={bootMasterPass}
                          onKeyDown={handlePasswordKeyCheck}
                          onKeyUp={handlePasswordKeyCheck}
                          onChange={(e) => {
                            setBootMasterPass(e.target.value);
                            setCopiedGeneratedPass(false);
                            setAdminErrorMsg('');
                          }}
                          placeholder="تُستخدم عند تعذر البصمة أو على جهاز جديد"
                          className="w-full min-h-[54px] lg:min-h-[52px] pr-14 lg:pr-13 pl-24 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] placeholder:text-[#8E9699] dark:placeholder:text-[#7E968F] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 font-mono transition-all duration-150 text-right shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                        />
                        <span className="w-9 h-9 lg:w-8 lg:h-8 rounded-xl bg-[#F4EEE3] dark:bg-[#264B53] text-[#7D7466] dark:text-[#A9B7C0] group-focus-within:bg-[#0E2C33] group-focus-within:text-[#DFC2A0] dark:group-focus-within:bg-[#E08A3C] dark:group-focus-within:text-[#141E26] transition-colors duration-150 flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                          <KeyRound className="w-4 h-4" />
                        </span>
                        <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                          {bootMasterPass && (
                            <button
                              type="button"
                              onClick={handleCopyBootPassword}
                              className="min-w-[40px] min-h-[40px] lg:min-w-[32px] lg:min-h-[32px] flex items-center justify-center text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] rounded-xl cursor-pointer"
                              title="نسخ كلمة المرور"
                              aria-label="نسخ كلمة المرور"
                            >
                              {copiedGeneratedPass ? (
                                <Check className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0]" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowBootMasterPass(!showBootMasterPass)}
                            className="min-w-[40px] min-h-[40px] lg:min-w-[32px] lg:min-h-[32px] flex items-center justify-center text-[#5B6569] hover:text-[#8C6134] dark:text-[#A9B7C0] dark:hover:text-[#F0A85E] rounded-xl cursor-pointer"
                            aria-label={showBootMasterPass ? 'إخفاء' : 'إظهار'}
                          >
                            {showBootMasterPass ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1 pt-0.5">
                        <div className="h-1.5 w-full rounded-full bg-[#E8DFCE] dark:bg-[#264B53] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-200 ${
                              bootPassLen >= 8
                                ? 'bg-[#264B53] dark:bg-[#264B53]'
                                : bootPassLen >= 4
                                  ? 'bg-[#B68B59] dark:bg-[#E08A3C]'
                                  : 'bg-[#B94A58]'
                            }`}
                            style={{ width: `${bootStrengthRatio}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#5B6569] dark:text-[#A9B7C0] tabular-nums">
                          <span>
                            {bootPassLen === 0
                              ? 'أدخل 4 خانات على الأقل'
                              : bootPassLen < 4
                                ? 'قصيرة جداً — أكمل 4 خانات'
                                : bootPassLen < 8
                                  ? 'جاهزة للحفظ'
                                  : 'قوة ممتازة'}
                          </span>
                          <span>{bootPassLen} خانة</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="boot-security-pin-input"
                          className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                        >
                          رمز PIN الإضافي (اختياري — 4 إلى 8 أرقام)
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowBootPin(!showBootPin)}
                          className="text-[11px] text-[#8C6134] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {showBootPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{showBootPin ? 'إخفاء' : 'إظهار'}</span>
                        </button>
                      </div>
                      <input
                        id="boot-security-pin-input"
                        type={showBootPin ? 'text' : 'password'}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={8}
                        value={bootSecurityPin}
                        onChange={(e) => {
                          const val = normalizeNumericDigits(e.target.value)
                            .replace(/\D/g, '')
                            .slice(0, 8);
                          setBootSecurityPin(val);
                          if (adminErrorMsg) setAdminErrorMsg('');
                        }}
                        placeholder="اتركه فارغاً للدخول بدون PIN، أو أدخل 4–8 أرقام"
                        className="w-full min-h-[48px] px-4 py-2.5 text-[15px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] text-center font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:font-sans placeholder:text-xs placeholder:text-[#8E9699] dark:placeholder:text-[#7E968F] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 tabular-nums shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmittingAuth}
                      className="group w-full min-h-[56px] lg:min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-l from-[#0E2C33] via-[#123942] to-[#0B2329] hover:from-[#123740] hover:via-[#1E2B33] hover:to-[#0E2D35] hover:-translate-y-px text-[#FBF3E2] border border-[#C6A276]/55 text-[15px] lg:text-sm font-extrabold shadow-[0_16px_30px_-12px_rgba(14,44,51,0.6)] transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 active:scale-[0.985] atelier-gold-sheen"
                    >
                      {isSubmittingAuth ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin text-[#DEC5A4] shrink-0" />
                          <span>جاري الحفظ والتفعيل...</span>
                        </>
                      ) : (
                        <>
                          {bootEnableBiometric && <Fingerprint className="w-4 h-4 text-[#DFC2A0] shrink-0" />}
                          <span>{bootEnableBiometric ? 'حفظ وتفعيل البصمة الآن' : 'حفظ الكلمة والدخول'}</span>
                          <ArrowLeft className="w-4 h-4 text-[#DFC2A0] transition-transform duration-150 group-hover:-translate-x-1" />
                        </>
                      )}
                    </button>

                    <div className="pt-2.5 border-t border-[#E8DFCE] dark:border-[#345E67] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setShowAdminSetupForm(false);
                          setAdminErrorMsg('');
                        }}
                        className="min-h-[44px] lg:min-h-[36px] text-[#8C6134] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] font-semibold transition-colors cursor-pointer"
                      >
                        لدي بيانات دخول بالفعل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAdminMode(false);
                          setShowAdminSetupForm(false);
                          setErrorMsg('');
                        }}
                        className="min-h-[44px] lg:min-h-[36px] text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span>العودة لدخول المشغل</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* ================================================================= */}
                {/* 3) دخول إدارة المنصة (البصمة أولاً + كلمة المرور/PIN + رمز استرداد) */}
                {/* ================================================================= */}
                {isAdminMode && !isCheckingAdminBootstrap && !isAdminSetupVisible && (
                  <div
                    key="tab-admin-login"
                    className={`space-y-4 lg:space-y-3.5 text-right atelier-fade-slide ${
                      isRevealed ? 'login-stagger-4' : 'opacity-0'
                    }`}
                  >
                    {adminLockoutSec > 0 && (
                      <div
                        role="status"
                        className="p-3.5 lg:p-3 bg-[#FDF3F4] dark:bg-[#3A1B1A]/80 border border-[#F1CDD1] dark:border-[#8C453E] text-[#8E2A37] dark:text-[#F7E7E1] text-xs font-medium rounded-2xl lg:rounded-xl space-y-2 atelier-fade-slide"
                      >
                        <div className="flex items-center justify-center gap-2">
                          <Clock className="w-4 h-4 text-[#C24554] dark:text-[#E87E8B] shrink-0" />
                          <span className="tabular-nums">
                            تم تعليق الدخول مؤقتاً: متبقي {adminLockoutSec} ثانية
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-[#F7D7DC] dark:bg-[#622B29] overflow-hidden">
                          <div
                            className="h-full bg-[#C24554] dark:bg-[#E87E8B] transition-[width] duration-1000 linear"
                            style={{ width: `${adminLockoutPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {adminSuccessMsg && (
                      <div
                        role="status"
                        className="p-3.5 lg:p-3 bg-[#F1FAF5] dark:bg-[#264B53] border border-[#BDE5CF] dark:border-[#1F6A57] text-[#1D5C3F] dark:text-[#E6ECEF] text-xs font-medium rounded-2xl lg:rounded-xl flex items-center gap-2.5 atelier-fade-slide"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#264B53] dark:text-[#A9B7C0] shrink-0" />
                        <span>{adminSuccessMsg}</span>
                      </div>
                    )}

                    {adminErrorMsg && (
                      <div
                        role="alert"
                        className="p-3.5 lg:p-3 bg-[#FDF3F4] dark:bg-[#3A1B1A]/80 border border-[#F1CDD1] dark:border-[#8C453E] text-[#8E2A37] dark:text-[#F7E7E1] text-xs font-medium rounded-2xl lg:rounded-xl space-y-2 atelier-fade-slide"
                      >
                        <div className="flex items-center gap-2.5">
                          <AlertCircle className="w-4 h-4 text-[#C24554] dark:text-[#E87E8B] shrink-0" />
                          <span>{adminErrorMsg}</span>
                        </div>
                        {biometricDeviceMismatchHint && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAdminAuthMethod('password');
                                setAdminErrorMsg('');
                                setBiometricDeviceMismatchHint(false);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] dark:bg-[#244951] dark:hover:bg-[#264B53] border border-[#C6A276]/60 dark:border-[#E08A3C]/60 text-[#0E2C33] dark:text-[#F2F4F5] font-bold text-[11px] cursor-pointer transition-colors"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />
                              <span>الدخول بكلمة المرور الاحتياطية الآن</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setAdminAuthMethod('recovery');
                                setAdminErrorMsg('');
                                setBiometricDeviceMismatchHint(false);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] dark:bg-[#244951] dark:hover:bg-[#264B53] border border-[#DFD4C0] dark:border-[#345E67] text-[#5B6569] dark:text-[#A9B7C0] font-semibold text-[11px] cursor-pointer transition-colors"
                            >
                              <LifeBuoy className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />
                              <span>استخدام رمز استرداد</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {cloudCheckFailed && !hasLocalAdminVault && (
                      <div className="p-4 rounded-2xl bg-[#FDF7EC] dark:bg-[#2F2614]/80 border border-[#E7CFA1] dark:border-[#A65C1B] text-[#5C431C] dark:text-[#F2F4F5] text-xs leading-relaxed space-y-3 atelier-fade-slide">
                        <div className="flex items-start gap-2.5">
                          <ShieldAlert className="w-4 h-4 text-[#9E7438] dark:text-[#F0A85E] shrink-0 mt-0.5" />
                          <div className="space-y-1">
                            <div className="font-extrabold text-[#0E2C33] dark:text-[#F2F4F5]">
                              تعذر التحقق من حالة الأمان السحابية
                            </div>
                            <p className="text-[11px] leading-relaxed">
                              لأمان المنصة ومنع أي جهاز غير مصرح له من إعادة تعيين كلمة المرور، تم إيقاف التعيين الأولي تلقائياً حتى يتم الاتصال بالسحابة والتحقق.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={refreshAdminBootstrapStatus}
                          disabled={isCheckingAdminBootstrap}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0E2C33] hover:bg-[#133A43] dark:bg-[#264B53] dark:hover:bg-[#1E6E5B] text-[#FBF3E2] font-bold text-[11px] cursor-pointer transition-colors"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#DFC2A0]" />
                          <span>إعادة التحقق من السحابة الآن</span>
                        </button>
                      </div>
                    )}

                    {localOnlyUnsynced && hasLocalAdminVault && (
                      <div className="p-3.5 rounded-2xl bg-[#FDF7EC] dark:bg-[#2F2614]/80 border border-[#E7CFA1] dark:border-[#A65C1B] text-[#5C431C] dark:text-[#F2F4F5] text-[11px] leading-relaxed flex flex-col gap-2 atelier-fade-slide">
                        <div className="flex items-start gap-2">
                          <ShieldAlert className="w-4 h-4 text-[#9E7438] dark:text-[#F0A85E] shrink-0 mt-0.5" />
                          <span>
                            <span className="font-extrabold text-[#0E2C33] dark:text-[#F2F4F5]">تنبيه أمان مهم: </span>
                            كلمة مرور الإدارة محفوظة على هذا الجهاز فقط ولم تُثبّت في السحابة بعد. اضغط للتثبيت السحابي الآن لقفل التعيين الأولي على باقي الأجهزة نهائياً.
                          </span>
                        </div>
                        {isOnline && (
                          <div>
                            <button
                              type="button"
                              disabled={isSyncingCloudVault || isSubmittingAuth}
                              onClick={handleLinkGoogleForAdminSync}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0E2C33] hover:bg-[#133A43] dark:bg-[#264B53] dark:hover:bg-[#1E6E5B] text-[#FBF3E2] font-bold text-[11px] cursor-pointer transition-colors"
                            >
                              {isSyncingCloudVault ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#DFC2A0]" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#DFC2A0]" />
                              )}
                              <span>تثبيت كلمة المرور سحابياً الآن لقفل باقي الأجهزة</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {!hasLocalAdminVault && !cloudCheckFailed && (cloudBootstrapInitialized || !backendAvailable) && (
                      <div className="p-3 rounded-2xl bg-[#F4EEE3] dark:bg-[#244951] border border-[#DFD4C0] dark:border-[#345E67] text-[#4B4439] dark:text-[#A9B7C0] text-[11px] leading-relaxed flex flex-col gap-2">
                        <div>
                          <span className="font-bold text-[#0E2C33] dark:text-[#F2F4F5]">
                            {cloudBootstrapInitialized ? 'الإدارة مفعّلة ومحمية سحابياً: ' : 'مزامنة جهاز جديد: '}
                          </span>
                          التعيين الأولي مغلق نهائياً عبر جميع الأجهزة. سجّل الدخول بحساب جوجل المعتمد للإدارة لمزامنة هذا الجهاز ثم أدخل كلمة المرور.
                        </div>
                        {isOnline && (
                          <div>
                            <button
                              type="button"
                              disabled={isSyncingCloudVault || isSubmittingAuth}
                              onClick={handleLinkGoogleForAdminSync}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#FAF7F2] dark:bg-[#141E26] dark:hover:bg-[#264B53] border border-[#C6A276]/55 dark:border-[#E08A3C]/55 text-[#0E2C33] dark:text-[#F2F4F5] font-bold text-[11px] cursor-pointer transition-colors"
                            >
                              {isSyncingCloudVault ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8C6134] dark:text-[#F0A85E]" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" />
                              )}
                              <span>تأكيد حساب الإدارة ومزامنة هذا الجهاز الآن</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {unauthorizedDomainHost && !isAdminSetupVisible && (
                      <div className="p-3.5 rounded-2xl bg-[#FDF3F4] dark:bg-[#3A1B1A]/80 border border-[#F1CDD1] dark:border-[#8C453E] text-[#6E1F2A] dark:text-[#F7E7E1] text-[11px] space-y-2 atelier-fade-slide">
                        <p className="leading-relaxed">
                          لتفعيل التحقق السحابي على هذا الرابط، أضف النطاق التالي في{' '}
                          <span className="font-bold">Firebase Console &gt; Authentication &gt; Settings &gt; Authorized domains</span>:
                        </p>
                        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#141E26] border border-[#EBC0C6] dark:border-[#8C453E]">
                          <span dir="ltr" className="font-mono text-[11px] font-bold text-[#0E2C33] dark:text-[#F2F4F5] truncate">
                            {unauthorizedDomainHost}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyUnauthorizedDomain}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F4EEE3] hover:bg-[#E7DCC9] dark:bg-[#264B53] dark:hover:bg-[#264B53] text-[#0E2C33] dark:text-[#F2F4F5] font-bold text-[11px] shrink-0 cursor-pointer transition-colors"
                          >
                            {copiedDomainHost ? <Check className="w-3.5 h-3.5 text-[#264B53] dark:text-[#A9B7C0]" /> : <Copy className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />}
                            <span>{copiedDomainHost ? 'تم النسخ' : 'نسخ النطاق'}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* أ) الدخول الأساسي بالبصمة */}
                    {adminAuthMethod === 'biometric' && (
                      <div className="space-y-4">
                        <div className="p-5 rounded-2xl bg-white dark:bg-[#244951] border border-[#DFD4C0] dark:border-[#345E67] text-center space-y-3 shadow-[0_6px_20px_-8px_rgba(14,44,51,0.12)]">
                          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#0E2C33] to-[#1E2B33] text-[#DFC2A0] flex items-center justify-center shadow-lg border border-[#C6A276]/45">
                            <Fingerprint className="w-8 h-8" />
                          </div>
                          <div className="space-y-1">
                            <h3 className="text-sm font-extrabold text-[#0E2C33] dark:text-[#F2F4F5]">
                              الدخول بالبصمة الموثقة
                            </h3>
                            <p className="text-xs text-[#5B6569] dark:text-[#A9B7C0] leading-relaxed">
                              افتح لوحة إدارة المنصة مباشرة عبر بصمة الإصبع أو Face ID دون الحاجة لإدخال كلمة المرور.
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={adminLockoutSec > 0 || isSubmittingAuth}
                            onClick={handleAdminBiometricLogin}
                            className="group w-full min-h-[56px] lg:min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-l from-[#0E2C33] via-[#123942] to-[#0B2329] hover:from-[#123740] hover:via-[#1E2B33] hover:to-[#0E2D35] hover:-translate-y-px text-[#FBF3E2] border border-[#C6A276]/55 text-[15px] lg:text-sm font-extrabold shadow-[0_16px_30px_-12px_rgba(14,44,51,0.6)] transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.985] atelier-gold-sheen"
                          >
                            {isSubmittingAuth ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin text-[#DEC5A4] shrink-0" />
                                <span>جاري قراءة البصمة...</span>
                              </>
                            ) : (
                              <>
                                <Fingerprint className="w-5 h-5 text-[#DFC2A0] shrink-0" />
                                <span>الدخول الآن بالبصمة</span>
                                <ArrowLeft className="w-4 h-4 text-[#DFC2A0] transition-transform duration-150 group-hover:-translate-x-1" />
                              </>
                            )}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setAdminAuthMethod('password');
                              setAdminErrorMsg('');
                            }}
                            className="min-h-[38px] text-[#0E2C33] hover:text-[#8C6134] dark:text-[#F2F4F5] dark:hover:text-[#F0A85E] font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />
                            <span>الدخول بكلمة المرور{adminPinRequired ? ' + PIN' : ''}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAdminAuthMethod('recovery');
                              setAdminErrorMsg('');
                            }}
                            className="min-h-[38px] text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <LifeBuoy className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />
                            <span>استخدام رمز استرداد</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* ب) الدخول بكلمة المرور (+ PIN إن كان مفعلاً) */}
                    {adminAuthMethod === 'password' && (
                      <form onSubmit={handleAdminLogin} className="space-y-4 lg:space-y-3.5">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="admin-username-input"
                            className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                          >
                            اسم المستخدم الإداري
                          </label>
                          <div className="relative group">
                            <input
                              id="admin-username-input"
                              ref={adminUsernameInputRef}
                              type="text"
                              required
                              autoComplete="username"
                              enterKeyHint="next"
                              disabled={adminLockoutSec > 0 || isSubmittingAuth}
                              value={adminUsername}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && adminUsername.trim() && !adminPassword.trim()) {
                                  e.preventDefault();
                                  adminPasswordInputRef.current?.focus();
                                }
                              }}
                              onChange={(e) => {
                                setAdminUsername(e.target.value);
                                setAdminErrorMsg('');
                              }}
                              placeholder="أدخل اسم المستخدم الإداري (مثل superadmin)"
                              className="w-full min-h-[54px] lg:min-h-[52px] pr-14 lg:pr-13 pl-4 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] placeholder:text-[#8E9699] dark:placeholder:text-[#7E968F] hover:border-[#C6B69C] dark:hover:border-[#246A57] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 font-medium transition-all duration-150 text-right shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                            />
                            <span className="w-9 h-9 lg:w-8 lg:h-8 rounded-xl bg-[#F4EEE3] dark:bg-[#264B53] text-[#7D7466] dark:text-[#A9B7C0] group-focus-within:bg-[#0E2C33] group-focus-within:text-[#DFC2A0] dark:group-focus-within:bg-[#E08A3C] dark:group-focus-within:text-[#141E26] transition-colors duration-150 flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                              <UserIcon className="w-4 h-4" />
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="admin-password-input"
                            className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                          >
                            كلمة المرور
                          </label>
                          <div className="relative group">
                            <input
                              id="admin-password-input"
                              ref={adminPasswordInputRef}
                              type={showAdminPassword ? 'text' : 'password'}
                              required
                              autoComplete="current-password"
                              enterKeyHint={adminPinRequired ? 'next' : 'go'}
                              disabled={adminLockoutSec > 0 || isSubmittingAuth}
                              value={adminPassword}
                              onKeyDown={(e) => {
                                handlePasswordKeyCheck(e);
                                if (
                                  e.key === 'Enter' &&
                                  adminPinRequired &&
                                  adminPassword.trim() &&
                                  !adminPinInput.trim()
                                ) {
                                  e.preventDefault();
                                  adminPinInputRef.current?.focus();
                                }
                              }}
                              onKeyUp={handlePasswordKeyCheck}
                              onChange={(e) => {
                                setAdminPassword(e.target.value);
                                setAdminErrorMsg('');
                              }}
                              placeholder="أدخل كلمة مرور الإدارة"
                              className="w-full min-h-[54px] lg:min-h-[52px] pr-14 lg:pr-13 pl-13 lg:pl-12 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] placeholder:text-[#8E9699] dark:placeholder:text-[#7E968F] hover:border-[#C6B69C] dark:hover:border-[#246A57] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 font-medium transition-all duration-150 text-right shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                            />
                            <span className="w-9 h-9 lg:w-8 lg:h-8 rounded-xl bg-[#F4EEE3] dark:bg-[#264B53] text-[#7D7466] dark:text-[#A9B7C0] group-focus-within:bg-[#0E2C33] group-focus-within:text-[#DFC2A0] dark:group-focus-within:bg-[#E08A3C] dark:group-focus-within:text-[#141E26] transition-colors duration-150 flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                              <KeyRound className="w-4 h-4" />
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowAdminPassword(!showAdminPassword)}
                              className="absolute left-1.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] flex items-center justify-center text-[#777E80] hover:text-[#0E2C33] hover:bg-[#F3EFE7] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] dark:hover:bg-[#264B53] rounded-xl transition-colors cursor-pointer"
                              title={showAdminPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                              aria-label={showAdminPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                            >
                              {showAdminPassword ? (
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

                        {/* يظهر حقل PIN عندما يكون مفعلاً في نظام المصادقة */}
                        {adminPinRequired && (
                          <div className="space-y-1.5 atelier-fade-slide">
                            <div className="flex items-center justify-between">
                              <label
                                htmlFor="admin-pin-input"
                                className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                              >
                                رمز PIN الإضافي
                              </label>
                              <button
                                type="button"
                                onClick={() => setShowAdminPin(!showAdminPin)}
                                className="min-h-[36px] text-xs text-[#8C6134] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                {showAdminPin ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                                <span>{showAdminPin ? 'إخفاء' : 'إظهار'}</span>
                              </button>
                            </div>
                            <input
                              id="admin-pin-input"
                              ref={adminPinInputRef}
                              type={showAdminPin ? 'text' : 'password'}
                              inputMode="numeric"
                              enterKeyHint="go"
                              pattern="[0-9]*"
                              maxLength={8}
                              value={adminPinInput}
                              onChange={(e) => {
                                const val = normalizeNumericDigits(e.target.value)
                                  .replace(/\D/g, '')
                                  .slice(0, 8);
                                setAdminPinInput(val);
                                if (adminErrorMsg) setAdminErrorMsg('');
                              }}
                              placeholder="4–8 أرقام"
                              className="w-full min-h-[54px] lg:min-h-[50px] px-4 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] text-center font-mono tracking-[0.35em] focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 tabular-nums shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                            />
                          </div>
                        )}

                        <button
                          type="submit"
                          disabled={adminLockoutSec > 0 || isSubmittingAuth}
                          className="group w-full min-h-[56px] lg:min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-l from-[#0E2C33] via-[#123942] to-[#0B2329] hover:from-[#123740] hover:via-[#1E2B33] hover:to-[#0E2D35] hover:-translate-y-px text-[#FBF3E2] border border-[#C6A276]/55 text-[15px] lg:text-sm font-extrabold shadow-[0_16px_30px_-12px_rgba(14,44,51,0.6)] transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed active:scale-[0.985] atelier-gold-sheen"
                        >
                          {isSubmittingAuth ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin text-[#DEC5A4] shrink-0" />
                              <span>جاري التحقق...</span>
                            </>
                          ) : (
                            <>
                              <span>دخول لوحة الإدارة</span>
                              <ArrowLeft className="w-4 h-4 text-[#DFC2A0] transition-transform duration-150 group-hover:-translate-x-1" />
                            </>
                          )}
                        </button>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          {adminBiometricConfigured ? (
                            <button
                              type="button"
                              onClick={() => {
                                setAdminAuthMethod('biometric');
                                setAdminErrorMsg('');
                              }}
                              className="min-h-[38px] text-[#0E2C33] hover:text-[#8C6134] dark:text-[#F2F4F5] dark:hover:text-[#F0A85E] font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Fingerprint className="w-4 h-4 text-[#8C6134] dark:text-[#F0A85E]" />
                              <span>العودة للدخول بالبصمة</span>
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setAdminAuthMethod('recovery');
                              setAdminErrorMsg('');
                            }}
                            className="min-h-[38px] text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <LifeBuoy className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />
                            <span>استخدام رمز استرداد</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* ج) الدخول برمز الاسترداد الاحتياطي */}
                    {adminAuthMethod === 'recovery' && (
                      <form onSubmit={handleAdminRecoveryLogin} className="space-y-4">
                        <div className="p-3.5 rounded-2xl bg-[#F4EEE3] dark:bg-[#244951] border border-[#DFD4C0] dark:border-[#345E67] text-xs text-[#4B4439] dark:text-[#A9B7C0] leading-relaxed flex items-start gap-2.5">
                          <ShieldAlert className="w-4 h-4 text-[#8C6134] dark:text-[#F0A85E] shrink-0 mt-0.5" />
                          <span>
                            أدخل أحد أكواد الاسترداد المحفوظة (مثل <span className="font-mono font-bold text-[#0E2C33] dark:text-[#F2F4F5]">GHRZ-XXXX-XXXX</span>). بعد الدخول يمكنك تسجيل بصمة هذا الجهاز من إعدادات الأمان.
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="admin-recovery-code-input"
                            className="block text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]"
                          >
                            رمز الاسترداد الاحتياطي (لمرة واحدة)
                          </label>
                          <input
                            id="admin-recovery-code-input"
                            type="text"
                            required
                            autoFocus
                            disabled={adminLockoutSec > 0 || isSubmittingAuth}
                            value={recoveryCodeInput}
                            onChange={(e) => {
                              setRecoveryCodeInput(e.target.value.toUpperCase());
                              if (adminErrorMsg) setAdminErrorMsg('');
                            }}
                            placeholder="GHRZ-XXXX-XXXX"
                            dir="ltr"
                            className="w-full min-h-[54px] px-4 py-3 text-[16px] sm:text-sm bg-white dark:bg-[#141E26] border border-[#DFD4C0] dark:border-[#345E67] rounded-2xl text-[#0E2C33] dark:text-[#F2F4F5] text-center font-mono tracking-widest focus:outline-none focus:border-[#B68B59] dark:focus:border-[#E08A3C] focus:ring-4 focus:ring-[#C6A276]/18 shadow-[0_2px_8px_-2px_rgba(14,44,51,0.06)]"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={adminLockoutSec > 0 || isSubmittingAuth}
                          className="group w-full min-h-[56px] lg:min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-l from-[#0E2C33] via-[#123942] to-[#0B2329] hover:from-[#123740] hover:via-[#1E2B33] hover:to-[#0E2D35] text-[#FBF3E2] border border-[#C6A276]/55 text-[15px] lg:text-sm font-extrabold shadow-[0_16px_30px_-12px_rgba(14,44,51,0.6)] transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-55 active:scale-[0.985] atelier-gold-sheen"
                        >
                          {isSubmittingAuth ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin text-[#DEC5A4] shrink-0" />
                              <span>جاري التحقق...</span>
                            </>
                          ) : (
                            <>
                              <LifeBuoy className="w-4 h-4 text-[#DFC2A0] shrink-0" />
                              <span>دخول برمز الاسترداد</span>
                              <ArrowLeft className="w-4 h-4 text-[#DFC2A0] transition-transform duration-150 group-hover:-translate-x-1" />
                            </>
                          )}
                        </button>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                          {adminBiometricConfigured && (
                            <button
                              type="button"
                              onClick={() => {
                                setAdminAuthMethod('biometric');
                                setAdminErrorMsg('');
                              }}
                              className="min-h-[38px] text-[#0E2C33] hover:text-[#8C6134] dark:text-[#F2F4F5] dark:hover:text-[#F0A85E] font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                            >
                              <Fingerprint className="w-4 h-4 text-[#8C6134] dark:text-[#F0A85E]" />
                              <span>الدخول بالبصمة</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setAdminAuthMethod('password');
                              setAdminErrorMsg('');
                            }}
                            className="min-h-[38px] text-[#5B6569] hover:text-[#0E2C33] dark:text-[#A9B7C0] dark:hover:text-[#F2F4F5] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <KeyRound className="w-3.5 h-3.5 text-[#8C6134] dark:text-[#F0A85E]" />
                            <span>الدخول بكلمة المرور</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {needsAdminSetup && (
                      <div className="pt-2 border-t border-[#E8DFCE] dark:border-[#345E67] text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAdminSetupForm(true);
                            setAdminErrorMsg('');
                          }}
                          className="min-h-[44px] lg:min-h-[36px] text-xs text-[#8C6134] hover:text-[#0E2C33] dark:text-[#F0A85E] dark:hover:text-[#F2F4F5] font-semibold transition-colors cursor-pointer"
                        >
                          تعيين بيانات دخول الإدارة لأول مرة
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {isAdminMode && (
                  <div className={`mt-4 ${isRevealed ? 'login-stagger-4' : 'opacity-0'}`}>
                    <PWAInstallButton variant="login" />
                  </div>
                )}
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

              {/* نافذة مساعدة نسيان كلمة المرور (ورقة أصلية ناعمة على الجوال) */}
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
                          يمكن لمالك المشغل تحديث كلمة مرور أي موظف فوراً من قائمة «الحسابات والصلاحيات».
                        </p>
                      </div>
                      <div className="pb-3.5 border-b border-[#EAE3D5] dark:border-[#345E67]">
                        <div className="text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]">
                          مالك المشغل
                        </div>
                        <p className="text-xs text-[#5B6569] dark:text-[#A9B7C0] mt-1 leading-relaxed">
                          يرجى مراجعة إدارة المنصة لإعادة تعيين كلمة المرور الرئيسية الخاصة بالمشغل.
                        </p>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-[#0E2C33] dark:text-[#F2F4F5]">
                          إدارة المنصة
                        </div>
                        <p className="text-xs text-[#5B6569] dark:text-[#A9B7C0] mt-1 leading-relaxed">
                          تُدار صلاحيات وكلمات مرور المشرفين عبر صلاحيات المشرف الأعلى أو إعدادات الأمان.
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

          {/* ================================================================= */}
          {/* الجناح الأيسر: المشهد التحريري لدار التفصيل على الكمبيوتر          */}
          {/* ================================================================= */}
          <LoginVisualPanel isAdminMode={isAdminMode} pointerOffset={pointerOffset} />
        </div>
      </div>
    </div>
  );
};
