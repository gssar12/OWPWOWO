import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Lock,
  ShieldCheck,
  History,
  AlertOctagon,
  Bell,
  UserPlus,
  Trash2,
  Sparkles,
  KeyRound,
  Fingerprint,
  Key,
  ShieldAlert,
  RotateCcw,
  Unlock,
  Check,
  Shield,
  Award,
  User as UserIcon,
  Download,
  Filter,
  MessageCircle,
  Cloud,
  RefreshCw,
  LogOut,
  Server,
  Edit2,
  Copy,
  CheckCheck,
  Sliders,
  Eye,
  EyeOff,
  Activity,
  Timer,
  ShieldOff,
  FileDown,
  Users,
  Upload,
  HardDrive,
  Power
} from 'lucide-react';
import {
  TailorShop,
  AdminActionLog,
  AdminRole,
  AdminAccount,
  AdminSession,
  SensitiveActionRequest,
  AlertTriageRecord,
  AlertTriageStatus
} from '../../types';
import { AdminAlert } from '../../utils/adminStorage';
import type {
  AdminPasskeySummary,
  ServerSecurityOverview,
  ServerSecurityPolicy
} from '../../utils/authStorage';
import { isWebAuthnSupported } from '../../utils/biometricAuth';
import { RoleInsignia } from '../AdminRoleInsignia';
import {
  ALL_ADMIN_PERMISSIONS,
  ROLE_DEFAULT_PERMISSIONS,
  ROLE_LABELS,
  PERMISSION_LABELS,
  PERMISSION_CATEGORIES
} from '../../utils/rbacSecurity';
import { exportAuditLogsToCsv } from '../../utils/adminExportUtils';
import { copyTextToClipboard } from '../../utils/clipboard';
import {
  Button,
  OptionTile,
  SectionCard,
  StatCard,
  SegmentedTabs,
  FilterToolbar,
  Select,
  StatusBadge,
  EmptyState
} from '../ui/DesignSystem';
import { AdminTab } from './adminTypes';
import { AdminPageHeader, AdminActionMenu } from './AdminUiPrimitives';

type SettingsSectionTab = 'overview' | 'access' | 'policies' | 'telemetry';

interface GovernanceTabProps {
  mode: 'alerts' | 'logs' | 'admins' | 'settings';
  shops: TailorShop[];
  alerts: AdminAlert[];
  filteredAlerts: AdminAlert[];
  alertSeverityFilter: 'all' | 'high' | 'medium' | 'info';
  setAlertSeverityFilter: (v: 'all' | 'high' | 'medium' | 'info') => void;
  adminActionLogs: AdminActionLog[];
  filteredActionLogs: AdminActionLog[];
  logSearchQuery: string;
  setLogSearchQuery: (v: string) => void;
  logActionFilter: string;
  setLogActionFilter: (v: string) => void;
  onClearAdminActionLogs: () => void;
  adminSession: AdminSession | null;
  adminAccountsList: AdminAccount[];
  canManageSubscriptions: boolean;
  canManageSettings: boolean;
  canManageAdmins: boolean;
  canPurgePlatform: boolean;
  canExportBackups: boolean;
  onInspectShop: (shop: TailorShop) => void;
  onExtendShop: (shopId: string, days: number) => void;
  getWhatsAppUrlForShop: (shop: TailorShop, mode: 'credentials' | 'renewal') => string;
  executeSensitiveAction: (req: SensitiveActionRequest, callback: () => void | Promise<void>) => void;
  showToast: (msg: string) => void;
  // Security & RBAC settings props
  currentMasterGatePassInput: string;
  setCurrentMasterGatePassInput: (v: string) => void;
  newMasterGatePassInput: string;
  setNewMasterGatePassInput: (v: string) => void;
  confirmMasterGatePassInput: string;
  setConfirmMasterGatePassInput: (v: string) => void;
  masterGateUpdateSuccess: string;
  masterGateUpdateError: string;
  onChangeMasterGatePassword: (e: React.FormEvent) => void;
  roleToUpdatePassword: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';
  setRoleToUpdatePassword: (v: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF') => void;
  roleFactorToUpdate: 'password' | 'pin' | 'mfaKey';
  setRoleFactorToUpdate: (v: 'password' | 'pin' | 'mfaKey') => void;
  newRoleFactorValue: string;
  setNewRoleFactorValue: (v: string) => void;
  confirmRoleFactorValue: string;
  setConfirmRoleFactorValue: (v: string) => void;
  roleFactorSuccess: string;
  roleFactorError: string;
  clearRoleFactorFeedback: () => void;
  onChangeRoleFactor: (e: React.FormEvent) => void;
  newAdminPin: string;
  setNewAdminPin: (v: string) => void;
  confirmAdminPin: string;
  setConfirmAdminPin: (v: string) => void;
  onChangeAdminPin: (e: React.FormEvent) => void;
  pinRequired?: boolean;
  hasPinConfigured?: boolean;
  isTogglingPinRequired?: boolean;
  onTogglePinRequired?: (nextRequired: boolean) => void;
  newMasterKey: string;
  setNewMasterKey: (v: string) => void;
  onGenerateRandomKey: () => void;
  onChangeMasterKey: (e: React.FormEvent) => void;
  inactivityMinutes: number;
  inactivitySaveSuccess: string;
  onUpdateInactivityMinutes: (mins: number) => void;
  onManualLockSession: () => void;
  onClearLockouts: () => void;
  onResetDefaults: () => void;
  onPurgePlatform: () => void;
  onOpenNewAdminModal: () => void;
  onEditAdminAccount: (acc: AdminAccount) => void;
  onToggleAdminAccountActive: (id: string, nextActive: boolean) => void;
  onDeleteAdminAccount: (id: string) => void;
  portalPasscodeInput: string;
  setPortalPasscodeInput: (v: string) => void;
  portalPassUpdateSuccess: string;
  portalPassUpdateError: string;
  hasCustomPortalPasscode?: boolean;
  onSavePortalPasscode: (e: React.FormEvent) => void;
  onClearPortalPasscode: () => void;
  envSecurityStatus?: {
    envMasterPasswordSet: boolean;
    envGatePasscodeSet?: boolean;
    envSecurityPinSet: boolean;
    envMfaKeySet: boolean;
  };
  firebaseUserEmail?: string | null;
  isAdminCloudAuthorized?: boolean;
  isVaultSyncing?: boolean;
  onConnectGoogleCloud?: () => void;
  onSyncCloudVault?: () => void;
  onDisconnectGoogleCloud?: () => void;
  // Enterprise security policy & telemetry props
  securityOverview?: ServerSecurityOverview | null;
  isLoadingSecurityOverview?: boolean;
  isSavingSecurityPolicy?: boolean;
  isRevokingSessions?: boolean;
  onRefreshSecurityOverview?: () => void;
  onUpdateSecurityPolicy?: (patch: Partial<ServerSecurityPolicy>) => Promise<void> | void;
  onRevokeAllSessions?: () => Promise<void> | void;
  onExportSecuritySnapshot?: () => Promise<void> | void;
  alertTriageMap?: Record<string, AlertTriageRecord>;
  onUpdateAlertTriage?: (alertId: string, status: AlertTriageStatus) => void;
  // Biometric Passkey & Recovery Codes props
  passkeysList?: AdminPasskeySummary[];
  recoveryCodesCount?: number;
  hasRecoveryCodes?: boolean;
  latestRecoveryCodes?: string[];
  isBusyPasskey?: boolean;
  isRegeneratingRecovery?: boolean;
  onRegisterAdminPasskey?: (customLabel?: string) => Promise<void> | void;
  onRemoveAdminPasskey?: (credentialId: string) => Promise<void> | void;
  onRegenerateRecoveryCodes?: () => Promise<void> | void;
  onDismissLatestRecoveryCodes?: () => void;
  onSelectTab?: (tab: AdminTab) => void;
  backupFileInputRef?: React.RefObject<HTMLInputElement | null>;
  onImportBackupFileChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExportPlatformBackup?: () => void;
}

const DEFAULT_POLICY_FALLBACK: ServerSecurityPolicy = {
  maxLoginAttempts: 5,
  lockoutDurationSeconds: 60,
  adminSessionHours: 24,
  workshopSessionHours: 12,
  inactivityTimeoutMinutes: 0,
  minPasswordLength: 4,
  requireStrongPasswords: false,
  enforcePreGateLock: false
};

function evaluatePasswordStrength(pass: string, minLength: number): {
  label: string;
  tone: 'rose' | 'amber' | 'emerald';
  percent: number;
} {
  if (!pass) return { label: 'غير مدخلة', tone: 'rose', percent: 0 };
  let score = 0;
  if (pass.length >= minLength) score += 25;
  if (pass.length >= 10) score += 20;
  if (/[a-z]/.test(pass) && /[A-Z]/.test(pass)) score += 20;
  if (/\d/.test(pass)) score += 20;
  if (/[^A-Za-z0-9]/.test(pass)) score += 15;
  if (score >= 80) return { label: 'قوية جداً', tone: 'emerald', percent: 100 };
  if (score >= 55) return { label: 'متوسطة مناسبة', tone: 'amber', percent: 65 };
  return { label: 'ضعيفة', tone: 'rose', percent: 30 };
}

function formatDateTimeAr(msOrIso?: number | string | null): string {
  if (!msOrIso) return '—';
  const dt = new Date(msOrIso);
  if (Number.isNaN(dt.getTime())) return String(msOrIso);
  return dt.toLocaleString('ar-SA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatSecurityEventType(type: string): {
  label: string;
  tone: 'rose' | 'amber' | 'sky' | 'emerald';
} {
  switch (type) {
    case 'admin_failed':
      return { label: 'محاولة إدارية فاشلة', tone: 'rose' };
    case 'failed_login':
      return { label: 'دخول مشغل فاشل', tone: 'amber' };
    case 'cross_tenant_access_denied':
      return { label: 'محاولة تجاوز عزل', tone: 'rose' };
    case 'self_registration_blocked':
      return { label: 'حظر تسجيل ذاتي', tone: 'sky' };
    case 'sessions_revoked':
      return { label: 'إنهاء كافة الجلسات', tone: 'emerald' };
    case 'admin_session_denied':
      return { label: 'رفض جلسة إدارية', tone: 'rose' };
    default:
      return { label: type || 'حدث أمني', tone: 'amber' };
  }
}

export const GovernanceTab: React.FC<GovernanceTabProps> = ({
  mode,
  shops,
  filteredAlerts,
  alertSeverityFilter,
  setAlertSeverityFilter,
  adminActionLogs,
  filteredActionLogs,
  logSearchQuery,
  setLogSearchQuery,
  logActionFilter,
  setLogActionFilter,
  onClearAdminActionLogs,
  adminSession,
  adminAccountsList,
  canManageSubscriptions,
  canManageSettings,
  canManageAdmins,
  canPurgePlatform,
  canExportBackups,
  onInspectShop,
  onExtendShop,
  getWhatsAppUrlForShop,
  executeSensitiveAction,
  showToast,
  currentMasterGatePassInput,
  setCurrentMasterGatePassInput,
  newMasterGatePassInput,
  setNewMasterGatePassInput,
  confirmMasterGatePassInput,
  setConfirmMasterGatePassInput,
  masterGateUpdateSuccess,
  masterGateUpdateError,
  onChangeMasterGatePassword,
  roleToUpdatePassword,
  setRoleToUpdatePassword,
  roleFactorToUpdate,
  setRoleFactorToUpdate,
  newRoleFactorValue,
  setNewRoleFactorValue,
  confirmRoleFactorValue,
  setConfirmRoleFactorValue,
  roleFactorSuccess,
  roleFactorError,
  clearRoleFactorFeedback,
  onChangeRoleFactor,
  newAdminPin,
  setNewAdminPin,
  confirmAdminPin,
  setConfirmAdminPin,
  onChangeAdminPin,
  pinRequired = false,
  hasPinConfigured = false,
  isTogglingPinRequired = false,
  onTogglePinRequired,
  newMasterKey,
  setNewMasterKey,
  onGenerateRandomKey,
  onChangeMasterKey,
  inactivityMinutes,
  inactivitySaveSuccess,
  onUpdateInactivityMinutes,
  onManualLockSession,
  onClearLockouts,
  onResetDefaults,
  onPurgePlatform,
  onOpenNewAdminModal,
  onEditAdminAccount,
  onToggleAdminAccountActive,
  onDeleteAdminAccount,
  portalPasscodeInput,
  setPortalPasscodeInput,
  portalPassUpdateSuccess,
  portalPassUpdateError,
  hasCustomPortalPasscode = false,
  onSavePortalPasscode,
  onClearPortalPasscode,
  firebaseUserEmail,
  isAdminCloudAuthorized,
  isVaultSyncing,
  onConnectGoogleCloud,
  onSyncCloudVault,
  onDisconnectGoogleCloud,
  securityOverview,
  isLoadingSecurityOverview = false,
  isSavingSecurityPolicy = false,
  isRevokingSessions = false,
  onRefreshSecurityOverview,
  onUpdateSecurityPolicy,
  onRevokeAllSessions,
  onExportSecuritySnapshot,
  alertTriageMap = {},
  onUpdateAlertTriage,
  passkeysList = [],
  recoveryCodesCount = 0,
  hasRecoveryCodes = false,
  latestRecoveryCodes = [],
  isBusyPasskey = false,
  isRegeneratingRecovery = false,
  onRegisterAdminPasskey,
  onRemoveAdminPasskey,
  onRegenerateRecoveryCodes,
  onDismissLatestRecoveryCodes,
  onSelectTab,
  backupFileInputRef,
  onImportBackupFileChange,
  onExportPlatformBackup
}) => {
  const [settingsTab, setSettingsTab] = useState<SettingsSectionTab>('overview');
  const [copiedGeneratedPass, setCopiedGeneratedPass] = useState(false);
  const [showPortalPassInput, setShowPortalPassInput] = useState(false);
  const [newPasskeyLabel, setNewPasskeyLabel] = useState('');
  const [copiedRecoveryBatch, setCopiedRecoveryBatch] = useState(false);
  const [permissionSearch, setPermissionSearch] = useState('');
  const [securityEventFilter, setSecurityEventFilter] = useState<'all' | 'admin_failed' | 'failed_login' | 'cross_tenant_access_denied'>('all');

  const isSuperAdmin = adminSession?.role === 'SUPER_ADMIN';
  const activePolicy: ServerSecurityPolicy = securityOverview?.policy || DEFAULT_POLICY_FALLBACK;
  const activeEvents = securityOverview?.recentSecurityEvents || [];

  const filteredSecurityEvents = useMemo(() => {
    if (securityEventFilter === 'all') return activeEvents;
    return activeEvents.filter((ev) => ev.type === securityEventFilter);
  }, [activeEvents, securityEventFilter]);

  const passwordStrength = useMemo(
    () => evaluatePasswordStrength(newMasterGatePassInput, activePolicy.minPasswordLength),
    [newMasterGatePassInput, activePolicy.minPasswordLength]
  );

  const handleGenerateUnifiedPassword = () => {
    const letters = 'abcdefghkmnpqrstuvwxyz';
    const digits = '23456789';
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    const prefix = letters[bytes[0] % letters.length] + letters[bytes[1] % letters.length];
    const numbers = Array.from(bytes.slice(2), (b) => digits[b % digits.length]).join('');
    const generated = `${prefix}${numbers}`;
    setNewMasterGatePassInput(generated);
    setConfirmMasterGatePassInput(generated);
    setCopiedGeneratedPass(false);
  };

  const handleCopyGeneratedMasterPass = async () => {
    if (!newMasterGatePassInput.trim()) return;
    const ok = await copyTextToClipboard(newMasterGatePassInput.trim());
    if (ok) {
      setCopiedGeneratedPass(true);
      showToast('تم نسخ كلمة المرور بنجاح');
      setTimeout(() => setCopiedGeneratedPass(false), 3000);
    } else {
      showToast('تعذر النسخ التلقائي إلى الحافظة');
    }
  };

  if (mode === 'alerts') {
    return (
      <div className="space-y-5 animate-in fade-in">
        <AdminPageHeader
          icon={<Bell className="w-5 h-5" />}
          title="مركز التنبيهات الإدارية"
          description="رصد الاشتراكات المنتهية أو القريبة من الانتهاء والحالات التشغيلية العاجلة مع إمكانية المعالجة الفورية."
          badge={
            <StatusBadge tone={filteredAlerts.length > 0 ? 'amber' : 'emerald'} size="xs">
              {filteredAlerts.length} تنبيه
            </StatusBadge>
          }
          secondaryActions={
            <SegmentedTabs<'all' | 'high' | 'medium'>
              size="sm"
              value={alertSeverityFilter === 'info' ? 'all' : alertSeverityFilter}
              onChange={(v) => setAlertSeverityFilter(v)}
              items={[
                { id: 'all', label: 'الكل' },
                { id: 'high', label: 'حرجة وعاجلة' },
                { id: 'medium', label: 'متوسطة' }
              ]}
            />
          }
        />

        <SectionCard padding="lg" className="space-y-4">

          {filteredAlerts.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="w-6 h-6 text-emerald-400" />}
              title="لا توجد تنبيهات مطابقة حالياً"
              description="جميع المشاغل والاشتراكات ضمن الحالة الطبيعية."
              className="!bg-[#1E2B33]"
            />
          ) : (
            <div className="space-y-3">
              {filteredAlerts.map((alt) => {
                const targetShop = alt.shopId ? shops.find((s) => s.id === alt.shopId) : undefined;
                const triage = alertTriageMap[alt.id];
                const triageStatus: AlertTriageStatus = triage?.status || 'open';
                return (
                  <div
                    key={alt.id}
                    className={`p-3.5 sm:p-4 bg-[#1E2B33] rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                      triageStatus === 'resolved'
                        ? 'border-emerald-500/35 opacity-75'
                        : triageStatus === 'acknowledged'
                        ? 'border-sky-500/40'
                        : 'border-[#334448]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="font-black text-sm text-white flex items-center gap-2 flex-wrap">
                        <StatusBadge tone={alt.severity === 'high' ? 'rose' : 'amber'} size="xs">
                          {alt.severity === 'high' ? 'عاجل' : 'متوسط'}
                        </StatusBadge>
                        <StatusBadge
                          tone={triageStatus === 'resolved' ? 'emerald' : triageStatus === 'acknowledged' ? 'sky' : 'neutral'}
                          size="xs"
                        >
                          {triageStatus === 'resolved' ? 'تمت المعالجة' : triageStatus === 'acknowledged' ? 'قيد المتابعة' : 'مفتوح'}
                        </StatusBadge>
                        <span>{alt.title}</span>
                      </div>
                      <p className="text-[#93A1AA] mt-1 leading-relaxed">{alt.description}</p>
                      {triage?.updatedBy && (
                        <div className="text-[10px] text-[#93A1AA]">
                          آخر تحديث حالة بواسطة: {triage.updatedBy}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {onUpdateAlertTriage && (
                        <Select
                          value={triageStatus}
                          onChange={(e) => onUpdateAlertTriage(alt.id, e.target.value as AlertTriageStatus)}
                          className="kh-input !w-auto !min-h-[36px] text-[11px] font-bold"
                        >
                          <option value="open">مفتوح</option>
                          <option value="acknowledged">قيد المتابعة</option>
                          <option value="resolved">تمت المعالجة</option>
                        </Select>
                      )}
                      {targetShop && (targetShop.whatsapp || targetShop.phone) && (
                        <a
                          href={getWhatsAppUrlForShop(targetShop, 'renewal')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-2 px-3 min-h-[40px] sm:min-h-[36px] bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 rounded-xl font-bold border border-emerald-500/30 cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>تذكير واتساب</span>
                        </a>
                      )}
                      {targetShop && (
                        <Button variant="outline" size="sm" onClick={() => onInspectShop(targetShop)}>
                          التفاصيل
                        </Button>
                      )}
                      {alt.shopId && canManageSubscriptions && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => onExtendShop(alt.shopId!, 30)}
                          className="!bg-amber-500/15 hover:!bg-amber-500/25 !text-amber-300 !border-amber-500/40"
                        >
                          +30 يوم تجديد سريع
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  if (mode === 'logs') {
    const securityLogsCount = adminActionLogs.filter(
      (l) =>
        l.action.includes('أمان') ||
        l.action.includes('حظر') ||
        l.action.includes('كلمة مرور') ||
        l.action.includes('PIN') ||
        l.action.includes('تشفير')
    ).length;
    const impactedShopsCount = new Set(adminActionLogs.map((l) => l.targetShopId).filter(Boolean)).size;

    return (
      <div className="space-y-5 animate-in fade-in">
        <AdminPageHeader
          icon={<History className="w-5 h-5" />}
          title="سجل التدقيق والنشاط الإداري"
          description="توثيق فوري وشامل لكافة التعديلات الإدارية، الاشتراكات، الصلاحيات، وحركات المشاغل مع تتبع هوية المنفّذ والتوقيت."
          secondaryActions={
            <>
              {canExportBackups && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
                    onClick={() => {
                      const ok = exportAuditLogsToCsv(filteredActionLogs);
                      showToast(ok ? `تم تصدير (${filteredActionLogs.length}) سجل عمليات CSV بنجاح` : 'تعذر تصدير السجل');
                    }}
                  >
                    تصدير CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<Download className="w-3.5 h-3.5 text-sky-400" />}
                    onClick={() => {
                      try {
                        const dataStr = JSON.stringify(adminActionLogs, null, 2);
                        const blob = new Blob([dataStr], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `admin_audit_logs_${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(url), 1000);
                        showToast('تم تصدير سجل العمليات الإدارية JSON بنجاح');
                      } catch {
                        showToast('تعذر تصدير السجل');
                      }
                    }}
                  >
                    تصدير JSON
                  </Button>
                </>
              )}
              {canPurgePlatform && (
                <AdminActionMenu
                  label="إجراءات السجل"
                  items={[
                    {
                      id: 'clear-logs',
                      label: 'مسح وتصفير السجل نهائياً',
                      icon: <Trash2 className="w-3.5 h-3.5" />,
                      danger: true,
                      onClick: () => {
                        executeSensitiveAction(
                          {
                            id: 'clear-audit-logs',
                            title: 'مسح وتصفير سجل العمليات الإدارية',
                            description:
                              'تحذير أمني: سيتم مسح كافة السجلات التاريخية للعمليات الإدارية نهائياً من قاعدة البيانات. لا يمكن التراجع عن هذا الإجراء.',
                            actionType: 'PURGE_PLATFORM',
                            requiredPermission: 'PURGE_PLATFORM',
                            severity: 'high',
                            requiresPin: true,
                            confirmText: 'تأكيد مسح السجلات'
                          },
                          () => {
                            onClearAdminActionLogs();
                            showToast('تم مسح سجل العمليات الإدارية بنجاح');
                          }
                        );
                      }
                    }
                  ]}
                />
              )}
            </>
          }
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            label="إجمالي السجلات"
            value={adminActionLogs.length}
            tone="amber"
            icon={<History className="w-4 h-4" />}
            hint="عملية موثقة في قاعدة البيانات"
          />
          <StatCard
            label="النتائج المطابقة"
            value={<span className="text-emerald-400">{filteredActionLogs.length}</span>}
            tone="emerald"
            icon={<Filter className="w-4 h-4" />}
            hint="سجل ظاهر في العرض الحالي"
          />
          <StatCard
            label="العمليات الأمنية"
            value={<span className="text-amber-300">{securityLogsCount}</span>}
            tone="amber"
            icon={<ShieldCheck className="w-4 h-4" />}
            hint="إجراء سيادي وحماية"
          />
          <StatCard
            label="المشاغل المشمولة"
            value={<span className="text-sky-300">{impactedShopsCount}</span>}
            tone="sky"
            icon={<Building2 className="w-4 h-4" />}
            hint="مشغل تأثر بالعمليات"
          />
        </div>

        <FilterToolbar
          searchValue={logSearchQuery}
          onSearchChange={setLogSearchQuery}
          searchPlaceholder="البحث في السجل: الإجراء، المشغل، اسم المنفّذ، التفاصيل الدقيقة..."
          rightSlot={
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-amber-400 shrink-0" />
              <Select
                value={logActionFilter}
                onChange={(e) => setLogActionFilter(e.target.value)}
                className="kh-input !w-auto min-h-[44px] sm:min-h-[38px] text-xs font-bold !text-amber-300 min-w-[180px]"
              >
                <option value="all">كافة أنواع العمليات ({adminActionLogs.length})</option>
                <option value="إنشاء">إنشاء جديد</option>
                <option value="تعديل">تعديل وتحديث</option>
                <option value="حذف">حذف نهائي</option>
                <option value="اشتراك">اشتراكات وتمديد</option>
                <option value="تفعيل">تفعيل أو تعليق</option>
                <option value="محاكاة">وضع المحاكاة</option>
                <option value="أمان">عمليات أمنية وسيادية</option>
              </Select>
            </div>
          }
        />

        <SectionCard padding="lg" className="space-y-5">

          {filteredActionLogs.length === 0 ? (
            <EmptyState
              icon={<History className="w-6 h-6 text-amber-400" />}
              title="لا توجد سجلات مطابقة للبحث أو الفلتر المختار"
              description="يمكنك مسح عبارة البحث أو تغيير فلتر العملية لعرض السجلات التاريخية الأخرى."
              className="!bg-[#1E2B33]"
              action={
                logSearchQuery || logActionFilter !== 'all' ? (
                  <Button
                    variant="outline"
                    size="sm"
                    leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setLogSearchQuery('');
                      setLogActionFilter('all');
                    }}
                  >
                    إعادة ضبط الفلاتر
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-3 max-h-[650px] overflow-y-auto overscroll-contain pr-1">
              {filteredActionLogs.map((log) => {
                const isCreate = log.action.includes('إنشاء') || log.action.includes('إضافة');
                const isDelete = log.action.includes('حذف') || log.action.includes('مسح') || log.action.includes('تصفير');
                const isSub = log.action.includes('اشتراك') || log.action.includes('تمديد') || log.action.includes('باقة');
                const isSecurity =
                  log.action.includes('أمان') ||
                  log.action.includes('حظر') ||
                  log.action.includes('كلمة مرور') ||
                  log.action.includes('PIN') ||
                  log.action.includes('تشفير');
                const isSim = log.action.includes('محاكاة');

                const actionTone: 'emerald' | 'rose' | 'blue' | 'purple' | 'sky' | 'amber' = isCreate
                  ? 'emerald'
                  : isDelete
                  ? 'rose'
                  : isSub
                  ? 'blue'
                  : isSecurity
                  ? 'purple'
                  : isSim
                  ? 'sky'
                  : 'amber';

                return (
                  <div
                    key={log.id}
                    className="p-4 rounded-2xl border border-[#334448] bg-[#1E2B33] hover:bg-[#22353E]/60 hover:border-[#3E5358] transition-colors text-xs space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge tone={actionTone} size="xs">
                          {log.action}
                        </StatusBadge>
                        <span className="text-[#93A1AA] font-bold">·</span>
                        <strong className="text-white text-sm font-black">{log.targetShopName}</strong>
                        {log.targetShopId && (
                          <>
                            <span className="text-[#93A1AA]">·</span>
                            <span className="font-mono text-[10px] text-[#93A1AA]">{log.targetShopId}</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                        {log.adminUser && (
                          <StatusBadge tone="amber" size="xs" icon={<UserIcon className="w-3 h-3" />}>
                            المنفّذ: {log.adminUser}
                          </StatusBadge>
                        )}
                        <span dir="ltr" className="tabular-nums text-xs text-[#93A1AA] flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#93A1AA]" />
                          <span>{log.timestamp}</span>
                        </span>
                      </div>
                    </div>

                    {log.details && (
                      <div className="p-3 bg-[#1D2B33] rounded-xl border border-[#334448] text-[#C5CDD2] text-xs font-medium leading-relaxed">
                        {log.details}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  const filteredPermissionGroups = useMemo(() => {
    const q = permissionSearch.trim().toLowerCase();
    if (!q) return PERMISSION_CATEGORIES;
    return PERMISSION_CATEGORIES.map((group) => ({
      ...group,
      permissions: group.permissions.filter((p) => {
        const meta = PERMISSION_LABELS[p];
        return (
          group.category.toLowerCase().includes(q) ||
          (meta?.title || '').toLowerCase().includes(q) ||
          (meta?.description || '').toLowerCase().includes(q) ||
          p.toLowerCase().includes(q)
        );
      })
    })).filter((g) => g.permissions.length > 0);
  }, [permissionSearch]);

  // ============================================================================
  // MODE: ADMINS — Dedicated Admin Accounts, Roles & 20-Permission Matrix
  // ============================================================================
  if (mode === 'admins') {
    const activeAdmins = adminAccountsList.filter((a) => a.isActive).length;
    const customPassAdmins = adminAccountsList.filter((a) => a.hasCustomPassword).length;

    return (
      <div className="space-y-5 animate-in fade-in">
        <AdminPageHeader
          icon={<ShieldCheck className="w-5 h-5" />}
          title="الإداريون والصلاحيات (RBAC)"
          description="إدارة حسابات فريق الإدارة العليا، رتب الوصول، ومصفوفة الصلاحيات التفصيلية المعتمدة على الخادم."
          badge={
            <StatusBadge tone="amber" size="xs">
              {activeAdmins} / {adminAccountsList.length} نشط
            </StatusBadge>
          }
          secondaryActions={
            onSelectTab ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onSelectTab('settings')}
                leftIcon={<Lock className="w-3.5 h-3.5 text-amber-400" />}
              >
                الأمان وسياسات الدخول
              </Button>
            ) : undefined
          }
          primaryAction={
            canManageAdmins ? (
              <Button
                variant="luxury"
                size="sm"
                leftIcon={<UserPlus className="w-4 h-4" />}
                onClick={onOpenNewAdminModal}
              >
                إضافة حساب إداري
              </Button>
            ) : undefined
          }
        />

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard
            label="الحسابات الإدارية"
            value={<span className="tabular-nums">{adminAccountsList.length}</span>}
            tone="amber"
            icon={<Users className="w-4 h-4" />}
            hint={`${activeAdmins} حساب نشط حالياً`}
          />
          <StatCard
            label="الرتب المعتمدة"
            value={<span className="tabular-nums text-sky-300">3 رتب</span>}
            tone="sky"
            icon={<Shield className="w-4 h-4" />}
            hint="مدير عام · مدير عمليات · دعم"
          />
          <StatCard
            label="الصلاحيات المطبّقة"
            value={<span className="tabular-nums text-emerald-400">{ALL_ADMIN_PERMISSIONS.length}</span>}
            tone="emerald"
            icon={<Sliders className="w-4 h-4" />}
            hint={`جلستك: ${adminSession?.permissions?.length || 0}/${ALL_ADMIN_PERMISSIONS.length}`}
          />
          <StatCard
            label="كلمات مرور فردية"
            value={<span className="tabular-nums text-white">{customPassAdmins}</span>}
            tone="default"
            icon={<KeyRound className="w-4 h-4" />}
            hint="حسابات بكلمة مرور مستقلة"
          />
        </div>

        {/* 3 Roles Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {(['SUPER_ADMIN', 'ADMIN', 'STAFF'] as AdminRole[]).map((role) => {
            const meta = ROLE_LABELS[role];
            const perms = ROLE_DEFAULT_PERMISSIONS[role];
            const isCurrent = adminSession?.role === role;
            return (
              <div
                key={role}
                className={`p-4 rounded-2xl border transition-colors ${
                  isCurrent ? 'bg-[#1F313A] border-amber-500/60' : 'bg-[#192730] border-[#334448] hover:border-[#3E5358]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <RoleInsignia role={role} size="sm" />
                    <span className="text-xs font-mono font-bold text-[#C5CDD2]">{meta.badge}</span>
                  </div>
                  {isCurrent && (
                    <StatusBadge tone="amber" size="xs" icon={<CheckCircle2 className="w-3 h-3" />}>
                      دورك الحالي
                    </StatusBadge>
                  )}
                </div>
                <h4 className="text-sm font-bold text-white">{meta.title}</h4>
                <p className="text-xs text-[#93A1AA] mt-1 leading-relaxed">{meta.desc}</p>
                <div className="mt-3 pt-2.5 border-t border-[#334448] text-[11px] text-[#C5CDD2] tabular-nums">
                  الصلاحيات الافتراضية: <strong className="text-amber-300">{perms.length}</strong> / {ALL_ADMIN_PERMISSIONS.length}
                </div>
              </div>
            );
          })}
        </div>

        {/* Admin Accounts Directory */}
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#334448] pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">دليل الحسابات الإدارية ({adminAccountsList.length})</h3>
              <p className="text-[11px] text-[#93A1AA] mt-0.5">
                حسابات فريق الإدارة العليا وصلاحياتها الفردية وحالة تفعيلها.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {adminAccountsList.map((acc) => {
              const isPrimarySuper = acc.id === 'admin-super-primary';
              const roleMeta = ROLE_LABELS[acc.role];
              return (
                <div
                  key={acc.id}
                  className="rounded-2xl border border-[#334448] bg-[#1E2B33] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <RoleInsignia role={acc.role} size="xs" showSpecular={false} />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">{acc.name}</div>
                        <div className="font-mono text-[11px] text-amber-300 text-right" dir="ltr">
                          @{acc.username}
                        </div>
                      </div>
                    </div>
                    <StatusBadge tone={acc.isActive ? 'emerald' : 'rose'} size="xs" className="shrink-0">
                      {acc.isActive ? 'نشط' : 'معطل'}
                    </StatusBadge>
                  </div>

                  <div className="rounded-xl bg-[#13222B] border border-[#283B45] p-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="text-[#C5CDD2] font-semibold">
                      {roleMeta.title} ·{' '}
                      <span className="tabular-nums text-amber-300">
                        {acc.permissions.length}/{ALL_ADMIN_PERMISSIONS.length}
                      </span>
                    </div>
                    {acc.hasCustomPassword ? (
                      <StatusBadge tone="sky" size="xs">مرور خاص</StatusBadge>
                    ) : (
                      <span className="text-[#93A1AA] text-[11px]">افتراضي</span>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[#22343E]">
                    {isPrimarySuper ? (
                      <span className="text-[11px] text-[#93A1AA] font-mono">حساب سيادي محمي</span>
                    ) : canManageAdmins ? (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onEditAdminAccount(acc)}
                          leftIcon={<Edit2 className="w-3.5 h-3.5 text-amber-400" />}
                          className="flex-1"
                        >
                          تعديل الصلاحيات
                        </Button>
                        <AdminActionMenu
                          label="إدارة"
                          items={[
                            {
                              id: 'toggle-active',
                              label: acc.isActive ? 'تعطيل الحساب مؤقتاً' : 'إعادة تفعيل الحساب',
                              icon: <Power className="w-3.5 h-3.5" />,
                              onClick: () => onToggleAdminAccountActive(acc.id, !acc.isActive)
                            },
                            {
                              id: 'delete-admin',
                              label: 'حذف الحساب الإداري نهائياً',
                              icon: <Trash2 className="w-3.5 h-3.5" />,
                              danger: true,
                              onClick: () => {
                                executeSensitiveAction(
                                  {
                                    id: `del-admin-${acc.id}`,
                                    title: `حذف الحساب الإداري: ${acc.name}`,
                                    description: `سيتم إلغاء حساب الإداري (@${acc.username}) وسحب كافة صلاحياته من المنصة.`,
                                    actionType: 'DELETE_ADMIN',
                                    requiredPermission: 'MANAGE_ADMINS',
                                    severity: 'high',
                                    requiresPin: true,
                                    targetName: acc.name,
                                    confirmText: 'حذف الحساب الإداري'
                                  },
                                  () => onDeleteAdminAccount(acc.id)
                                );
                              }
                            }
                          ]}
                        />
                      </>
                    ) : (
                      <span className="text-[11px] text-[#93A1AA]">للقراءة فقط</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        {/* Granular 20-Permission Matrix */}
        <SectionCard padding="lg" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#334448] pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <span>مصفوفة الصلاحيات التفصيلية ({ALL_ADMIN_PERMISSIONS.length} صلاحية)</span>
              </h3>
              <p className="text-[11px] text-[#93A1AA] mt-0.5">
                مقارنة الصلاحيات الافتراضية لكل رتبة إدارية مقابل صلاحيات جلستك الحالية ({adminSession?.permissions?.length || 0} / {ALL_ADMIN_PERMISSIONS.length}).
              </p>
            </div>
            <input
              type="text"
              value={permissionSearch}
              onChange={(e) => setPermissionSearch(e.target.value)}
              placeholder="ابحث باسم الصلاحية أو الفئة..."
              className="kh-input !w-full sm:!w-64 text-xs"
            />
          </div>

          <div className="space-y-4">
            {filteredPermissionGroups.map((group) => (
              <div key={group.category} className="space-y-2.5">
                <div className="text-xs font-black text-amber-300 px-1">
                  {group.category}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {group.permissions.map((perm) => {
                    const meta = PERMISSION_LABELS[perm];
                    const hasStaff = ROLE_DEFAULT_PERMISSIONS.STAFF.includes(perm);
                    const hasAdmin = ROLE_DEFAULT_PERMISSIONS.ADMIN.includes(perm);
                    const hasSuper = ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN.includes(perm);
                    const hasMine =
                      adminSession?.role === 'SUPER_ADMIN' || Boolean(adminSession?.permissions?.includes(perm));
                    return (
                      <div
                        key={perm}
                        className="rounded-2xl border border-[#334448] bg-[#1E2B33] p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-xs text-white">{meta?.title || perm}</div>
                            <div className="text-[10.5px] text-[#93A1AA] mt-0.5 line-clamp-2">{meta?.description}</div>
                          </div>
                          {hasMine ? (
                            <StatusBadge tone="emerald" size="xs" className="shrink-0">متاح لك</StatusBadge>
                          ) : (
                            <span className="text-[#6E8086] text-[10px] font-semibold shrink-0">مقيد</span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#141E26] border border-[#345E67] p-2 text-center text-[10.5px]">
                          <div className={hasStaff ? 'text-emerald-400 font-bold inline-flex items-center justify-center gap-1' : 'text-[#4F6268]'}>
                            <span>دعم</span>
                            {hasStaff ? <Check className="w-3 h-3 shrink-0" /> : <span>—</span>}
                          </div>
                          <div className={hasAdmin ? 'text-[#A9B7C0] font-bold inline-flex items-center justify-center gap-1' : 'text-[#4F6268]'}>
                            <span>عمليات</span>
                            {hasAdmin ? <Check className="w-3 h-3 shrink-0" /> : <span>—</span>}
                          </div>
                          <div className={hasSuper ? 'text-amber-400 font-bold inline-flex items-center justify-center gap-1' : 'text-[#4F6268]'}>
                            <span>عام</span>
                            {hasSuper ? <Check className="w-3 h-3 shrink-0" /> : <span>—</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  // ============================================================================
  // MODE: SETTINGS — Security, Access Policies, Cloud Vault & JSON Backup
  // ============================================================================
  const activeAdminsCount = securityOverview?.metrics.activeAdminAccountsCount ?? adminAccountsList.filter((a) => a.isActive).length;
  const totalAdminsCount = securityOverview?.metrics.totalAdminAccountsCount ?? adminAccountsList.length;
  const activeLockoutsCount = securityOverview?.metrics.activeLockoutsCount ?? 0;

  const postureChecks: Array<{
    id: string;
    title: string;
    detail: string;
    active: boolean;
    badge: string;
    targetTab: SettingsSectionTab | 'admins_page';
  }> = [
    {
      id: 'pregate',
      title: 'حجب قائمة المشرفين عن العملاء بالقفل المبدئي',
      detail: hasCustomPortalPasscode
        ? 'مفعّل برمز مبدئي مخصص يخفي الأدوار والحسابات عن الزوار.'
        : 'مفعّل ومربوط بكلمة المرور الموحدة للإدارة.',
      active: activePolicy.enforcePreGateLock,
      badge: activePolicy.enforcePreGateLock ? 'مفعّل' : 'متوقف',
      targetTab: 'access'
    },
    {
      id: 'scrypt',
      title: 'تشفير كلمات المرور ورموز التحقق (scrypt + HMAC)',
      detail: 'تحفظ جميع الاعتمادات بصيغة مجزأة على الخادم مع توكنات جلسة موقعة.',
      active: true,
      badge: 'نشط دائماً',
      targetTab: 'access'
    },
    {
      id: 'bruteforce',
      title: 'حماية التخمين ومحدد معدل الطلبات',
      detail: `قفل تلقائي بعد ${activePolicy.maxLoginAttempts} محاولات فاشلة لمدة ${
        activePolicy.lockoutDurationSeconds >= 60
          ? `${Math.round(activePolicy.lockoutDurationSeconds / 60)} دقيقة`
          : `${activePolicy.lockoutDurationSeconds} ثانية`
      }.`,
      active: true,
      badge: `${activePolicy.maxLoginAttempts} محاولات`,
      targetTab: 'policies'
    },
    {
      id: 'sessions',
      title: 'سياسة مدة الجلسات ومؤقت الخمول',
      detail: `انتهاء جلسة الإدارة بعد ${activePolicy.adminSessionHours} ساعات · قفل الخمول بعد ${inactivityMinutes} دقيقة.`,
      active: true,
      badge: `${activePolicy.adminSessionHours} س / ${inactivityMinutes} د`,
      targetTab: 'policies'
    },
    {
      id: 'rbac',
      title: `فصل الصلاحيات الـ ${ALL_ADMIN_PERMISSIONS.length} وحسابات الإدارة`,
      detail: `${activeAdminsCount} حساب نشط من أصل ${totalAdminsCount} مع صلاحيات مفوضة حسب الدور.`,
      active: activeAdminsCount > 0,
      badge: `${activeAdminsCount} نشط`,
      targetTab: 'admins_page'
    },
    {
      id: 'pin_strong',
      title: 'التحقق الإضافي (PIN) ومعايير قوة كلمات المرور',
      detail: `الحد الأدنى لطول كلمة المرور ${activePolicy.minPasswordLength} خانات${
        activePolicy.requireStrongPasswords ? ' مع إلزام الحروف والأرقام' : ''
      }${pinRequired ? ' · PIN مفعّل' : ' · دخول مباشر بدون PIN'}.`,
      active: pinRequired || activePolicy.minPasswordLength >= 8 || activePolicy.requireStrongPasswords,
      badge: pinRequired ? 'PIN مفعّل' : `${activePolicy.minPasswordLength}+ خانات`,
      targetTab: 'policies'
    }
  ];

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<ShieldCheck className="w-5 h-5" />}
        title="الأمان والنسخ الاحتياطي"
        description={`إدارة البوابة الأمنية، البصمة، سياسات الجلسات، المزامنة السحابية، والنسخ الاحتياطي الشامل · الحساب النشط: ${
          adminSession?.admin?.username ? `@${adminSession.admin.username}` : ROLE_LABELS[adminSession?.role || 'STAFF'].title
        }`}
        secondaryActions={
          <>
            {onRefreshSecurityOverview && (
              <Button
                variant="outline"
                size="sm"
                loading={isLoadingSecurityOverview}
                onClick={onRefreshSecurityOverview}
                leftIcon={<RefreshCw className="w-3.5 h-3.5 text-sky-400" />}
              >
                تحديث
              </Button>
            )}
            {canManageAdmins && onSelectTab && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onSelectTab('admins')}
                leftIcon={<Users className="w-3.5 h-3.5 text-amber-400" />}
              >
                الإداريون والصلاحيات
              </Button>
            )}
            {canExportBackups && onExportSecuritySnapshot && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void onExportSecuritySnapshot()}
                leftIcon={<FileDown className="w-3.5 h-3.5 text-amber-400" />}
              >
                تقرير الأمان
              </Button>
            )}
          </>
        }
        primaryAction={
          <Button
            variant="success"
            size="sm"
            disabled={!canManageSettings}
            onClick={onClearLockouts}
            leftIcon={!canManageSettings ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            className="!bg-emerald-600/20 hover:!bg-emerald-600/30 !text-emerald-300 !border-emerald-500/40"
          >
            فك أقفال الحظر
          </Button>
        }
        bottomSlot={
          <SegmentedTabs<SettingsSectionTab>
            size="sm"
            value={settingsTab}
            onChange={setSettingsTab}
            items={[
              { id: 'overview', label: 'نظرة عامة والنسخ الاحتياطي', icon: <Activity className="w-3.5 h-3.5" /> },
              { id: 'access', label: 'البوابة وكلمات المرور', icon: <KeyRound className="w-3.5 h-3.5" /> },
              { id: 'policies', label: 'السياسات والجلسات', icon: <Timer className="w-3.5 h-3.5" /> },
              { id: 'telemetry', label: 'سجل الأمان والمنطقة الحرجة', icon: <ShieldAlert className="w-3.5 h-3.5" />, count: activeEvents.length || undefined }
            ]}
          />
        }
      />

      {!canManageSettings && (
        <div className="p-4 bg-rose-950/35 border border-rose-500/35 rounded-2xl flex items-center gap-3 text-xs text-rose-200">
          <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
          <div>
            <span className="font-bold">وضع الاستعراض والاطلاع فقط: </span>
            <span>
              حسابك الحالي بدور ({ROLE_LABELS[adminSession?.role || 'STAFF'].title}) يملك صلاحيات المتابعة فقط. تعديل السياسات أو كلمات المرور أو تصفير المنصة محجوب.
            </span>
          </div>
        </div>
      )}

      {/* 4-Column Live KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="الحسابات الإدارية النشطة"
          value={
            <span className="tabular-nums">
              {activeAdminsCount} / {totalAdminsCount}
            </span>
          }
          tone="amber"
          icon={<Users className="w-4 h-4" />}
          hint="حسابات مصرحة حالياً"
        />
        <StatCard
          label="قفل الخمول التلقائي"
          value={
            <span className="tabular-nums text-sky-300">
              {inactivityMinutes <= 0 ? 'معطّل' : `${inactivityMinutes} دقيقة`}
            </span>
          }
          tone="sky"
          icon={<Timer className="w-4 h-4" />}
          hint={`مدة الجلسة: ${activePolicy.adminSessionHours} ساعة`}
        />
        <StatCard
          label="عناوين الحظر النشطة"
          value={
            <span className={`tabular-nums ${activeLockoutsCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {activeLockoutsCount}
            </span>
          }
          tone={activeLockoutsCount > 0 ? 'rose' : 'emerald'}
          icon={<Lock className="w-4 h-4" />}
          hint={`الحد الأقصى: ${activePolicy.maxLoginAttempts} محاولات`}
        />
        <StatCard
          label="أحداث الأمان المسجلة"
          value={<span className="tabular-nums text-white">{activeEvents.length}</span>}
          tone="default"
          icon={<ShieldCheck className="w-4 h-4" />}
          hint="محاولات مرفوضة أو محجوبة"
        />
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: OVERVIEW                                                       */}
      {/* ===================================================================== */}
      {settingsTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Security Controls Matrix (2 columns on desktop) */}
          <SectionCard padding="lg" className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#334448] pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>مصفوفة الجاهزية الأمنية الفعلية للنظام</span>
                </h3>
                <p className="text-[11px] text-[#93A1AA] mt-0.5">
                  حالة حقيقية مباشرة من إعدادات الخادم دون أي بيانات تقديرية
                </p>
              </div>
              <StatusBadge tone="emerald" size="xs">خادم موثق</StatusBadge>
            </div>

            <div className="divide-y divide-[#22353E]">
              {postureChecks.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-sm font-bold text-white">{item.title}</span>
                      <StatusBadge tone={item.active ? 'emerald' : 'amber'} size="xs">
                        {item.badge}
                      </StatusBadge>
                    </div>
                    <p className="text-[11px] text-[#93A1AA] leading-relaxed">{item.detail}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (item.targetTab === 'admins_page') {
                        onSelectTab?.('admins');
                      } else {
                        setSettingsTab(item.targetTab);
                      }
                    }}
                    className="self-start sm:self-center shrink-0"
                  >
                    إدارة وضبط
                  </Button>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* Side Column: Active Session + Google Cloud Vault */}
          <div className="space-y-6">
            <SectionCard padding="lg" className="space-y-3.5">
              <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Server className="w-4 h-4 text-amber-400" />
                  <span>جلستك الإدارية الحالية</span>
                </h3>
                <StatusBadge tone="emerald" size="xs">موثقة بالخادم</StatusBadge>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#93A1AA]">المعرف</span>
                  <span className="font-mono text-white font-bold">{securityOverview?.activeSession.adminId || adminSession?.admin?.username || 'superadmin'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#93A1AA]">الصلاحيات النشطة</span>
                  <span className="tabular-nums font-bold text-amber-300">
                    {(adminSession?.permissions?.length || 0)} / {ALL_ADMIN_PERMISSIONS.length}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#93A1AA]">وقت الإصدار</span>
                  <span className="tabular-nums text-[#C5CDD2]">
                    {formatDateTimeAr(securityOverview?.activeSession.issuedAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#93A1AA]">انتهاء الصلاحية</span>
                  <span className="tabular-nums text-[#C5CDD2]">
                    {formatDateTimeAr(securityOverview?.activeSession.expiresAt)}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#334448] flex flex-col gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  fullWidth
                  onClick={onManualLockSession}
                  leftIcon={<Lock className="w-3.5 h-3.5 text-amber-400" />}
                >
                  قفل الشاشة فوراً
                </Button>
                {isSuperAdmin && onRevokeAllSessions && (
                  <Button
                    variant="danger"
                    size="sm"
                    fullWidth
                    loading={isRevokingSessions}
                    onClick={() => void onRevokeAllSessions()}
                    leftIcon={<ShieldOff className="w-3.5 h-3.5" />}
                    className="!bg-rose-900/40 hover:!bg-rose-900/60 !border-rose-700/60 !text-rose-200"
                  >
                    إنهاء كافة الجلسات الأخرى
                  </Button>
                )}
              </div>
            </SectionCard>

            <SectionCard padding="lg" className="space-y-3.5">
              <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-sky-400" />
                  <span>خزينة المزامنة السحابية</span>
                </h3>
                <StatusBadge tone={isAdminCloudAuthorized ? 'emerald' : 'neutral'} size="xs">
                  {isAdminCloudAuthorized ? 'متصلة' : 'محلي + خادم'}
                </StatusBadge>
              </div>

              {firebaseUserEmail && (
                <div className="text-[11px] font-mono text-sky-300 truncate" dir="ltr">
                  {firebaseUserEmail}
                </div>
              )}

              <p className="text-[11px] text-[#93A1AA] leading-relaxed">
                {isAdminCloudAuthorized
                  ? 'تتم مزامنة المشاغل وحسابات الملاك والموظفين مع السحابة تلقائياً.'
                  : firebaseUserEmail
                  ? 'الحساب الحالي غير مصرح لخزينة الإدارة. استخدم حساب جوجل الإداري لتفعيل المزامنة.'
                  : 'اربط حساب جوجل الإداري لحفظ واستعادة بيانات المشاغل سحابياً عبر أي جهاز.'}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {(!firebaseUserEmail || !isAdminCloudAuthorized) && onConnectGoogleCloud && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={isVaultSyncing}
                    onClick={onConnectGoogleCloud}
                    leftIcon={<Cloud className="w-3.5 h-3.5" />}
                  >
                    {firebaseUserEmail ? 'تبديل لحساب الإدارة' : 'ربط جوجل للحفظ السحابي'}
                  </Button>
                )}
                {isAdminCloudAuthorized && onSyncCloudVault && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={isVaultSyncing}
                    onClick={onSyncCloudVault}
                    leftIcon={<RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${isVaultSyncing ? 'animate-spin' : ''}`} />}
                  >
                    مزامنة الخزينة الآن
                  </Button>
                )}
                {firebaseUserEmail && onDisconnectGoogleCloud && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={onDisconnectGoogleCloud}
                    leftIcon={<LogOut className="w-3.5 h-3.5 text-rose-400" />}
                    className="hover:!text-rose-300"
                  >
                    فصل الربط
                  </Button>
                )}
              </div>
            </SectionCard>

            {/* Local JSON Platform Backup & Restore Card */}
            {(onExportPlatformBackup || onImportBackupFileChange) && (
              <SectionCard padding="lg" className="space-y-3.5">
                <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-amber-400" />
                    <span>النسخ الاحتياطي الشامل (JSON)</span>
                  </h3>
                  <StatusBadge tone="amber" size="xs">تصدير / استعادة</StatusBadge>
                </div>

                <p className="text-[11px] text-[#93A1AA] leading-relaxed">
                  احفظ نسخة محلية كاملة من بيانات المشاغل والاشتراكات والحسابات، أو استعد نسخة سابقة عند الحاجة.
                </p>

                {backupFileInputRef && onImportBackupFileChange && (
                  <input
                    ref={backupFileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={onImportBackupFileChange}
                    className="hidden"
                  />
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {onExportPlatformBackup && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canExportBackups}
                      onClick={onExportPlatformBackup}
                      leftIcon={!canExportBackups ? <Lock className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5 text-amber-400" />}
                    >
                      تصدير نسخة JSON
                    </Button>
                  )}
                  {backupFileInputRef && onImportBackupFileChange && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canPurgePlatform}
                      onClick={() => backupFileInputRef.current?.click()}
                      leftIcon={!canPurgePlatform ? <Lock className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5 text-sky-400" />}
                    >
                      استعادة نسخة JSON
                    </Button>
                  )}
                </div>
              </SectionCard>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: ACCESS GATES & CREDENTIALS                                     */}
      {/* ===================================================================== */}
      {settingsTab === 'access' && (
        <div className="space-y-6">
          {/* Quick 1-Click Simple Login Mode Banner */}
          {isSuperAdmin && onUpdateSecurityPolicy && (
            <SectionCard padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-950/20 border-emerald-500/30">
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>وضع الدخول السريع بدون تعقيد</span>
                </div>
                <p className="text-[11px] text-[#93A1AA] leading-relaxed">
                  بضغطة واحدة: دخول مباشر بكلمة مرور واحدة (4 خانات+) بدون بوابة مبدئية، بدون رمز PIN إلزامي، وبدون قفل خمول مزعج.
                </p>
              </div>
              <Button
                type="button"
                variant="success"
                size="sm"
                loading={isSavingSecurityPolicy}
                onClick={async () => {
                  await onUpdateSecurityPolicy({
                    enforcePreGateLock: false,
                    minPasswordLength: 4,
                    requireStrongPasswords: false,
                    inactivityTimeoutMinutes: 0,
                    adminSessionHours: 24,
                    workshopSessionHours: 12
                  });
                  onUpdateInactivityMinutes(0);
                  if (pinRequired && onTogglePinRequired) {
                    await onTogglePinRequired(false);
                  }
                }}
                className="shrink-0 !bg-emerald-600 hover:!bg-emerald-500 !text-white whitespace-nowrap"
              >
                تفعيل الوضع السهل الآن
              </Button>
            </SectionCard>
          )}

          {/* Primary Biometric Passkey & Recovery Codes Card */}
          <SectionCard padding="lg" className="space-y-4 border-emerald-500/35">
            <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <Fingerprint className="w-4 h-4 text-emerald-400" />
                  <span>الدخول الأساسي بالبصمة (Passkey) وأكواد الاسترداد</span>
                </h3>
                <p className="text-[11px] text-[#93A1AA] mt-0.5 leading-relaxed">
                  البصمة (Face ID / بصمة الإصبع / Windows Hello) هي وسيلة الدخول الأساسية لبوابة الإدارة، مع بقاء كلمة المرور ورمز PIN وأكواد الاسترداد كخيارات احتياطية دائمة.
                </p>
              </div>
              <StatusBadge tone={passkeysList.length > 0 ? 'emerald' : 'amber'} size="xs">
                {passkeysList.length > 0 ? `مفعّلة (${passkeysList.length})` : 'غير مسجلة بعد'}
              </StatusBadge>
            </div>

            {!isWebAuthnSupported() && (
              <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs leading-relaxed">
                متصفحك الحالي أو سياق التشغيل لا يدعم WebAuthn. يرجى فتح المنصة عبر رابط HTTPS أو متصفح حديث لتفعيل البصمة.
              </div>
            )}

            {/* Enrolled Biometric Devices */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#C5CDD2]">الأجهزة المسجّلة بالبصمة ({passkeysList.length})</span>
              </div>

              {passkeysList.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-[#1E2B33] border border-[#334448] text-xs text-[#93A1AA] flex items-center justify-between gap-3 flex-wrap">
                  <span>لم يتم ربط بصمة أي جهاز بعد. فعّل بصمة جهازك الآن لتسجيل الدخول بضغطة واحدة.</span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {passkeysList.map((pk) => (
                    <div
                      key={pk.id}
                      className="p-3 rounded-xl bg-[#1E2B33] border border-emerald-500/30 flex items-center justify-between gap-2.5 text-xs"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                          <Fingerprint className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{pk.label || 'جهاز الإدارة الموثوق'}</div>
                          <div className="text-[10px] text-[#93A1AA] mt-0.5">
                            أُضيفت: {formatDateTimeAr(pk.createdAt)}
                            {pk.lastUsedAt ? ` • آخر دخول: ${formatDateTimeAr(pk.lastUsedAt)}` : ''}
                          </div>
                        </div>
                      </div>
                      {isSuperAdmin && onRemoveAdminPasskey && (
                        <button
                          type="button"
                          disabled={isBusyPasskey}
                          onClick={() => void onRemoveAdminPasskey(pk.id)}
                          className="p-1.5 rounded-lg text-[#93A1AA] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer disabled:opacity-50"
                          title="إلغاء ربط هذه البصمة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {onRegisterAdminPasskey && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 pt-1 text-xs">
                  <div className="flex-1">
                    <label className="block text-[#C5CDD2] font-bold mb-1">اسم تعريفي للجهاز (اختياري)</label>
                    <input
                      type="text"
                      disabled={!isSuperAdmin || isBusyPasskey}
                      value={newPasskeyLabel}
                      onChange={(e) => setNewPasskeyLabel(e.target.value)}
                      placeholder="مثال: جوال المدير أو لابتوب المكتب..."
                      className="kh-input disabled:opacity-50"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="luxury"
                    size="md"
                    disabled={!isSuperAdmin || !isWebAuthnSupported() || isBusyPasskey}
                    loading={isBusyPasskey}
                    leftIcon={<Fingerprint className="w-4 h-4" />}
                    onClick={async () => {
                      await onRegisterAdminPasskey(newPasskeyLabel.trim() || undefined);
                      setNewPasskeyLabel('');
                    }}
                  >
                    {isSuperAdmin ? 'تفعيل / إضافة بصمة هذا الجهاز' : 'مخصص للمدير العام فقط'}
                  </Button>
                </div>
              )}
            </div>

            {/* Single-Use Recovery Codes */}
            <div className="pt-3 border-t border-[#334448] space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                    <span>أكواد الاسترداد الاحتياطية (تُستخدم لمرة واحدة)</span>
                  </div>
                  <p className="text-[11px] text-[#93A1AA] mt-0.5">
                    تُستخدم كحل طوارئ للدخول إلى الإدارة إذا غيّرت جهازك أو تعذر استخدام البصمة.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone={hasRecoveryCodes ? 'sky' : 'amber'} size="xs">
                    {hasRecoveryCodes
                      ? recoveryCodesCount > 0
                        ? `متبقي ${recoveryCodesCount} أكواد`
                        : 'مفعّلة'
                      : 'غير مُنشأة'}
                  </StatusBadge>
                  {onRegenerateRecoveryCodes && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!isSuperAdmin || isRegeneratingRecovery}
                      loading={isRegeneratingRecovery}
                      leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                      onClick={() => void onRegenerateRecoveryCodes()}
                    >
                      {hasRecoveryCodes ? 'تجديد أكواد الاسترداد' : 'إنشاء 4 أكواد استرداد'}
                    </Button>
                  )}
                </div>
              </div>

              {latestRecoveryCodes.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-950/35 border border-amber-500/40 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-amber-300 font-bold text-xs">
                      احفظ هذه الأكواد في مكان آمن الآن (كل كود صالح لدخول واحد فقط):
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyTextToClipboard(latestRecoveryCodes.join('\n'));
                          if (ok) {
                            setCopiedRecoveryBatch(true);
                            showToast('تم نسخ أكواد الاسترداد');
                            setTimeout(() => setCopiedRecoveryBatch(false), 3000);
                          }
                        }}
                        className="text-[11px] font-bold text-emerald-300 hover:text-emerald-200 flex items-center gap-1 cursor-pointer"
                      >
                        {copiedRecoveryBatch ? <CheckCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedRecoveryBatch ? 'تم النسخ' : 'نسخ الكل'}</span>
                      </button>
                      {onDismissLatestRecoveryCodes && (
                        <button
                          type="button"
                          onClick={onDismissLatestRecoveryCodes}
                          className="text-[11px] font-bold text-[#93A1AA] hover:text-white cursor-pointer"
                        >
                          تم الحفظ
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 xs:grid-cols-2 gap-2" dir="ltr">
                    {latestRecoveryCodes.map((code) => (
                      <div
                        key={code}
                        className="px-3 py-2 rounded-xl bg-[#1E2B33] border border-[#334448] font-mono text-center font-bold text-amber-200 tracking-wider select-all"
                      >
                        {code}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </SectionCard>

          {/* Pre-Gate Simple Passcode Card */}
          <SectionCard padding="lg" className="space-y-4">
            <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>قفل البوابة المبدئي عن العملاء (اختياري)</span>
                </h3>
                <p className="text-[11px] text-[#93A1AA] mt-0.5">
                  معطّل افتراضياً للدخول السريع. فعّله فقط إذا أردت حجب شاشة الرتب الإدارية برمز مبدئي عن أجهزة العملاء.
                </p>
              </div>
              <StatusBadge tone={activePolicy.enforcePreGateLock ? 'amber' : 'emerald'} size="xs">
                {activePolicy.enforcePreGateLock ? 'مفعّل (خطوتان)' : 'دخول مباشر (خطوة واحدة)'}
              </StatusBadge>
            </div>

            {onUpdateSecurityPolicy && (
              <div className="flex items-center justify-between gap-3 py-2 border-b border-[#22353E] text-xs">
                <div>
                  <div className="font-bold text-white">تفعيل قفل إخفاء قائمة المشرفين عن العملاء</div>
                  <div className="text-[11px] text-[#93A1AA]">
                    عند التفعيل، لا يرسل الخادم قائمة حسابات الإدارة إلا بعد إدخال الرمز المبدئي الصحيح.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={activePolicy.enforcePreGateLock}
                  disabled={!isSuperAdmin || isSavingSecurityPolicy}
                  onClick={() => void onUpdateSecurityPolicy({ enforcePreGateLock: !activePolicy.enforcePreGateLock })}
                  className={`relative before:content-[''] before:absolute before:-inset-2 sm:before:hidden inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                    !isSuperAdmin || isSavingSecurityPolicy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                  } ${activePolicy.enforcePreGateLock ? 'bg-emerald-500 border-emerald-400' : 'bg-[#22353E] border-[#3E5358]'}`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      activePolicy.enforcePreGateLock ? '-translate-x-6' : '-translate-x-1'
                    }`}
                  />
                </button>
              </div>
            )}

            {portalPassUpdateSuccess && (
              <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold rounded-xl flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{portalPassUpdateSuccess}</span>
              </div>
            )}

            {portalPassUpdateError && (
              <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-semibold rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>{portalPassUpdateError}</span>
              </div>
            )}

            <form onSubmit={onSavePortalPasscode} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3 text-xs">
              <div className="flex-1">
                <label className="block text-[#C5CDD2] font-bold mb-1">الرمز المبدئي البسيط (4 خانات فأكثر)</label>
                <div className="relative">
                  <input
                    type={showPortalPassInput ? 'text' : 'password'}
                    required
                    minLength={4}
                    disabled={!isSuperAdmin}
                    value={portalPasscodeInput}
                    onChange={(e) => setPortalPasscodeInput(e.target.value)}
                    placeholder="أدخل الرمز المبدئي الجديد..."
                    dir="ltr"
                    className="kh-input font-mono text-left pl-10 disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPortalPassInput((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#93A1AA] hover:text-amber-300 p-1 cursor-pointer"
                    aria-label={showPortalPassInput ? 'إخفاء الرمز' : 'إظهار الرمز'}
                  >
                    {showPortalPassInput ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Button type="submit" variant="luxury" size="md" disabled={!isSuperAdmin}>
                  {isSuperAdmin ? 'حفظ وتحديث الرمز المبدئي' : 'مخصص للمدير العام فقط'}
                </Button>

                {hasCustomPortalPasscode && isSuperAdmin && (
                  <Button type="button" variant="outline" size="md" onClick={onClearPortalPasscode}>
                    ربط بكلمة المرور الموحدة
                  </Button>
                )}
              </div>
            </form>
          </SectionCard>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Master Password Card */}
            <SectionCard padding="lg" className="space-y-4">
              <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>كلمة المرور الموحدة للمدير العام الأعلى</span>
                </h3>
                <StatusBadge tone="emerald" size="xs">scrypt مشفر</StatusBadge>
              </div>

              <p className="text-[11px] text-[#93A1AA] leading-relaxed">
                الحد الأدنى وفق السياسة الحالية هو <strong className="text-white tabular-nums">{activePolicy.minPasswordLength}</strong> خانات
                {activePolicy.requireStrongPasswords ? ' مع إلزام الحروف الإنجليزية والأرقام.' : '.'}
              </p>

              {masterGateUpdateSuccess && (
                <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{masterGateUpdateSuccess}</span>
                </div>
              )}

              {masterGateUpdateError && (
                <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>{masterGateUpdateError}</span>
                </div>
              )}

              <form onSubmit={onChangeMasterGatePassword} className="space-y-3 text-xs">
                <div>
                  <label className="block text-[#C5CDD2] font-bold mb-1">كلمة المرور الحالية</label>
                  <input
                    type="password"
                    required
                    disabled={!isSuperAdmin}
                    value={currentMasterGatePassInput}
                    onChange={(e) => setCurrentMasterGatePassInput(e.target.value)}
                    placeholder="أدخل كلمة المرور الحالية للتأكيد..."
                    className="kh-input font-mono disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[#C5CDD2] font-bold">كلمة المرور الجديدة</label>
                    {isSuperAdmin && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleGenerateUnifiedPassword}
                          className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer font-bold"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>توليد رمز سهل</span>
                        </button>
                        {newMasterGatePassInput.trim() && (
                          <button
                            type="button"
                            onClick={handleCopyGeneratedMasterPass}
                            className="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer font-bold"
                          >
                            {copiedGeneratedPass ? <CheckCheck className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedGeneratedPass ? 'تم النسخ' : 'نسخ'}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    disabled={!isSuperAdmin}
                    value={newMasterGatePassInput}
                    onChange={(e) => setNewMasterGatePassInput(e.target.value)}
                    placeholder={`${activePolicy.minPasswordLength} خانات على الأقل...`}
                    dir="ltr"
                    className="kh-input font-mono text-left disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  {newMasterGatePassInput.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-[#1E2B33] overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            passwordStrength.tone === 'emerald'
                              ? 'bg-emerald-500'
                              : passwordStrength.tone === 'amber'
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${passwordStrength.percent}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-[#93A1AA]">
                        <span>قوة كلمة المرور</span>
                        <span className="font-bold text-white">{passwordStrength.label}</span>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[#C5CDD2] font-bold mb-1">تأكيد كلمة المرور الجديدة</label>
                  <input
                    type={newMasterGatePassInput.startsWith('Ghorzah@') ? 'text' : 'password'}
                    required
                    disabled={!isSuperAdmin}
                    value={confirmMasterGatePassInput}
                    onChange={(e) => setConfirmMasterGatePassInput(e.target.value)}
                    placeholder="أعد إدخال كلمة المرور الجديدة..."
                    dir="ltr"
                    className="kh-input font-mono text-left disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
                <Button type="submit" variant="luxury" size="md" fullWidth disabled={!isSuperAdmin}>
                  {isSuperAdmin ? 'حفظ وتثبيت كلمة مرور المدير العام' : 'مخصص للمدير العام فقط'}
                </Button>
              </form>
            </SectionCard>

            {/* 2FA PIN & Master MFA Key Card */}
            <SectionCard padding="lg" className="space-y-5">
              <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Fingerprint className="w-4 h-4 text-amber-400" />
                  <span>التحقق الثنائي (PIN) ومفتاح MFA المركزي</span>
                </h3>
                <StatusBadge tone={pinRequired ? 'emerald' : 'neutral'} size="xs">
                  {pinRequired ? 'PIN إلزامي' : 'دخول مباشر'}
                </StatusBadge>
              </div>

              {onTogglePinRequired && (
                <div className="p-3 rounded-xl bg-[#1E2B33] border border-[#334448] flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-white">طلب رمز PIN عند الدخول والعمليات الحساسة</div>
                    <p className="text-[10px] text-[#93A1AA] mt-0.5 leading-relaxed">
                      عند إيقافه يكفي الدخول بكلمة المرور فقط، وعند تفعيله يُطلب رمز PIN (4-8 أرقام) كطبقة ثانية.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pinRequired}
                    disabled={!isSuperAdmin || isTogglingPinRequired}
                    onClick={() => onTogglePinRequired(!pinRequired)}
                    className={`relative before:content-[''] before:absolute before:-inset-2 sm:before:hidden inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                      !isSuperAdmin || isTogglingPinRequired ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    } ${pinRequired ? 'bg-emerald-500 border-emerald-400' : 'bg-[#22353E] border-[#3E5358]'}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        pinRequired ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              )}

              <form onSubmit={onChangeAdminPin} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[#C5CDD2] font-bold mb-1">
                      {hasPinConfigured ? 'تحديث رمز PIN (4-8 أرقام)' : 'تعيين رمز PIN جديد'}
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      required
                      disabled={!canManageSettings}
                      value={newAdminPin}
                      onChange={(e) => setNewAdminPin(e.target.value)}
                      placeholder="••••••"
                      className="kh-input font-mono tracking-widest text-center disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[#C5CDD2] font-bold mb-1">تأكيد رمز PIN</label>
                    <input
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      required
                      disabled={!canManageSettings}
                      value={confirmAdminPin}
                      onChange={(e) => setConfirmAdminPin(e.target.value)}
                      placeholder="••••••"
                      className="kh-input font-mono tracking-widest text-center disabled:opacity-50"
                    />
                  </div>
                </div>
                <Button type="submit" variant="outline" size="md" fullWidth disabled={!canManageSettings}>
                  {canManageSettings ? 'حفظ رمز PIN الاختياري' : 'محجوب أمنياً'}
                </Button>
              </form>

              <div className="pt-3 border-t border-[#334448]">
                <form onSubmit={onChangeMasterKey} className="space-y-3 text-xs">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[#C5CDD2] font-bold flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5 text-amber-400" />
                        <span>مفتاح التشفير MFA الاحتياطي</span>
                      </label>
                      {canManageSettings && (
                        <button
                          type="button"
                          onClick={onGenerateRandomKey}
                          className="text-[10px] text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer font-bold"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>توليد آلي</span>
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      required
                      disabled={!canManageSettings}
                      value={newMasterKey}
                      onChange={(e) => setNewMasterKey(e.target.value.toUpperCase())}
                      placeholder="SEC-XXXX-XXXX-KSA"
                      className="kh-input font-mono uppercase tracking-wider text-center disabled:opacity-50"
                    />
                  </div>
                  <Button type="submit" variant="secondary" size="md" fullWidth disabled={!canManageSettings}>
                    {canManageSettings ? 'تحديث وحفظ Master MFA Key' : 'محجوب أمنياً'}
                  </Button>
                </form>
              </div>
            </SectionCard>
          </div>

          {/* Per-Role Credentials Overrides */}
          <SectionCard padding="lg" className="space-y-4">
            <div className="border-b border-[#334448] pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <span>تخصيص عوامل التحقق حسب الرتبة (كلمة مرور / PIN / MFA)</span>
              </h3>
              <p className="text-[11px] text-[#93A1AA] mt-0.5">
                يمكنك تعيين كلمة مرور أو رمز PIN مستقل لكل رتبة، أو تخصيص كلمة مرور فردية لكل حساب إداري من تبويب «الأدوار وحسابات الإدارة».
              </p>
            </div>

            {roleFactorSuccess && (
              <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold rounded-xl flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{roleFactorSuccess}</span>
              </div>
            )}

            {roleFactorError && (
              <div className="p-2.5 bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-semibold rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>{roleFactorError}</span>
              </div>
            )}

            <form onSubmit={onChangeRoleFactor} className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
              <div className="space-y-3">
                <div>
                  <label className="block text-[#C5CDD2] font-bold mb-1">1. اختر الرتبة الإدارية:</label>
                  <div className="grid grid-cols-1 xs:grid-cols-3 gap-1 p-1 bg-[#1E2B33] rounded-xl border border-[#334448] text-[11px]">
                    {(['SUPER_ADMIN', 'ADMIN', 'STAFF'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        disabled={!isSuperAdmin}
                        onClick={() => {
                          setRoleToUpdatePassword(r);
                          clearRoleFactorFeedback();
                        }}
                        className={`py-2 px-2 min-h-[40px] sm:min-h-[38px] rounded-lg font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                          roleToUpdatePassword === r
                            ? r === 'SUPER_ADMIN'
                              ? 'bg-amber-600 text-white'
                              : r === 'ADMIN'
                              ? 'bg-sky-600 text-white'
                              : 'bg-emerald-600 text-white'
                            : 'text-[#93A1AA] hover:text-white'
                        }`}
                      >
                        {r === 'SUPER_ADMIN' ? (
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        ) : r === 'ADMIN' ? (
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Award className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{r === 'SUPER_ADMIN' ? 'المدير العام' : r === 'ADMIN' ? 'مدير العمليات' : 'مشرف الدعم'}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[#C5CDD2] font-bold mb-1">2. اختر عامل التحقق:</label>
                  <div className="grid grid-cols-1 xs:grid-cols-3 gap-1 p-1 bg-[#1E2B33] rounded-xl border border-[#334448] text-[11px]">
                    {(
                      [
                        { id: 'password', label: 'كلمة المرور', icon: <KeyRound className="w-3.5 h-3.5 shrink-0" /> },
                        { id: 'pin', label: 'رمز PIN', icon: <Key className="w-3.5 h-3.5 shrink-0" /> },
                        { id: 'mfaKey', label: 'مفتاح MFA', icon: <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> }
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        disabled={!isSuperAdmin}
                        onClick={() => setRoleFactorToUpdate(f.id)}
                        className={`py-2 px-2 min-h-[40px] sm:min-h-[38px] rounded-lg font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                          roleFactorToUpdate === f.id
                            ? 'bg-[#22353E] text-amber-300 border border-[#3E5358]'
                            : 'text-[#93A1AA] hover:text-white border border-transparent'
                        }`}
                      >
                        {f.icon}
                        <span>{f.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[#C5CDD2] font-bold mb-1">
                    القيمة الجديدة ({ROLE_LABELS[roleToUpdatePassword].title})
                  </label>
                  <input
                    type={roleFactorToUpdate === 'pin' ? 'password' : 'text'}
                    inputMode={roleFactorToUpdate === 'pin' ? 'numeric' : 'text'}
                    required
                    disabled={!isSuperAdmin}
                    value={newRoleFactorValue}
                    onChange={(e) => setNewRoleFactorValue(e.target.value)}
                    placeholder="أدخل القيمة الجديدة..."
                    className="kh-input font-mono disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-[#C5CDD2] font-bold mb-1">تأكيد القيمة الجديدة</label>
                  <input
                    type={roleFactorToUpdate === 'pin' ? 'password' : 'text'}
                    inputMode={roleFactorToUpdate === 'pin' ? 'numeric' : 'text'}
                    required
                    disabled={!isSuperAdmin}
                    value={confirmRoleFactorValue}
                    onChange={(e) => setConfirmRoleFactorValue(e.target.value)}
                    placeholder="أعد إدخال القيمة للتأكيد..."
                    className="kh-input font-mono disabled:opacity-50"
                  />
                </div>
                <Button type="submit" variant="luxury" size="md" fullWidth disabled={!isSuperAdmin}>
                  {isSuperAdmin ? `حفظ التحديث لـ (${ROLE_LABELS[roleToUpdatePassword].title})` : 'مخصص للمدير العام فقط'}
                </Button>
              </div>
            </form>
          </SectionCard>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: ENTERPRISE POLICIES & SESSIONS                                 */}
      {/* ===================================================================== */}
      {settingsTab === 'policies' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Brute Force & Password Policy Card */}
            <SectionCard padding="lg" className="space-y-5">
              <div className="border-b border-[#334448] pb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-400" />
                    <span>سياسة الحظر ومعايير كلمات المرور</span>
                  </h3>
                  <p className="text-[11px] text-[#93A1AA] mt-0.5">
                    تُطبق هذه القواعد على الخادم فوراً لجميع محاولات الدخول وإنشاء الحسابات.
                  </p>
                </div>
                {isSavingSecurityPolicy && <StatusBadge tone="amber" size="xs">جاري الحفظ...</StatusBadge>}
              </div>

              <div className="space-y-4 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[#C5CDD2] font-bold">الحد الأقصى للمحاولات الفاشلة قبل القفل المؤقت:</span>
                    <span className="text-amber-400 font-bold tabular-nums">{activePolicy.maxLoginAttempts} محاولات</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[3, 5, 8, 10].map((val) => (
                      <OptionTile
                        key={val}
                        selected={activePolicy.maxLoginAttempts === val}
                        tone="amber"
                        disabled={!isSuperAdmin || isSavingSecurityPolicy}
                        onClick={() => void onUpdateSecurityPolicy?.({ maxLoginAttempts: val })}
                        className="!text-center py-2 min-h-[42px] sm:min-h-0 tabular-nums font-bold"
                      >
                        {val}
                      </OptionTile>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[#C5CDD2] font-bold">مدة التعليق المؤقت عند استنفاد المحاولات:</span>
                    <span className="text-amber-400 font-bold tabular-nums">
                      {activePolicy.lockoutDurationSeconds >= 60
                        ? `${Math.round(activePolicy.lockoutDurationSeconds / 60)} دقيقة`
                        : `${activePolicy.lockoutDurationSeconds} ثانية`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { sec: 60, label: '1 دقيقة' },
                      { sec: 300, label: '5 دقائق' },
                      { sec: 900, label: '15 دقيقة' },
                      { sec: 1800, label: '30 دقيقة' }
                    ].map((opt) => (
                      <OptionTile
                        key={opt.sec}
                        selected={activePolicy.lockoutDurationSeconds === opt.sec}
                        tone="amber"
                        disabled={!isSuperAdmin || isSavingSecurityPolicy}
                        onClick={() => void onUpdateSecurityPolicy?.({ lockoutDurationSeconds: opt.sec })}
                        className="!text-center py-2 min-h-[42px] sm:min-h-0 tabular-nums font-bold"
                      >
                        {opt.label}
                      </OptionTile>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[#C5CDD2] font-bold">الحد الأدنى لطول كلمات المرور الجديدة:</span>
                    <span className="text-amber-400 font-bold tabular-nums">{activePolicy.minPasswordLength} خانات</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[4, 6, 8, 10].map((len) => (
                      <OptionTile
                        key={len}
                        selected={activePolicy.minPasswordLength === len}
                        tone="sky"
                        disabled={!isSuperAdmin || isSavingSecurityPolicy}
                        onClick={() => void onUpdateSecurityPolicy?.({ minPasswordLength: len })}
                        className="!text-center py-2 min-h-[42px] sm:min-h-0 tabular-nums font-bold"
                      >
                        {len} خانات
                      </OptionTile>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#22353E] flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-white">إلزام مزيج حروف إنجليزية وأرقام</div>
                    <div className="text-[11px] text-[#93A1AA]">
                      يمنع تعيين كلمات مرور ضعيفة أو رقمية بحتة عند إنشاء حسابات جديدة.
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={activePolicy.requireStrongPasswords}
                    disabled={!isSuperAdmin || isSavingSecurityPolicy}
                    onClick={() =>
                      void onUpdateSecurityPolicy?.({ requireStrongPasswords: !activePolicy.requireStrongPasswords })
                    }
                    className={`relative before:content-[''] before:absolute before:-inset-2 sm:before:hidden inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                      !isSuperAdmin || isSavingSecurityPolicy ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                    } ${activePolicy.requireStrongPasswords ? 'bg-emerald-500 border-emerald-400' : 'bg-[#22353E] border-[#3E5358]'}`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        activePolicy.requireStrongPasswords ? '-translate-x-6' : '-translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </SectionCard>

            {/* Session Lifetimes & Watchdog Card */}
            <SectionCard padding="lg" className="space-y-5">
              <div className="border-b border-[#334448] pb-3">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>عمر الجلسات ومؤقت الخمول التلقائي</span>
                </h3>
                <p className="text-[11px] text-[#93A1AA] mt-0.5">
                  ضبط مدة صلاحية جلسات الإدارة والمشاغل وإغلاق الشاشة عند عدم التفاعل.
                </p>
              </div>

              {inactivitySaveSuccess && (
                <div className="p-2.5 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{inactivitySaveSuccess}</span>
                </div>
              )}

              <div className="space-y-4 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[#C5CDD2] font-bold">مدة صلاحية جلسة الإدارة الموقعة:</span>
                    <span className="text-amber-400 font-bold tabular-nums">{activePolicy.adminSessionHours} ساعات</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[4, 8, 12, 24].map((hrs) => (
                      <OptionTile
                        key={hrs}
                        selected={activePolicy.adminSessionHours === hrs}
                        tone="amber"
                        disabled={!isSuperAdmin || isSavingSecurityPolicy}
                        onClick={() => void onUpdateSecurityPolicy?.({ adminSessionHours: hrs })}
                        className="!text-center py-2 min-h-[42px] sm:min-h-0 tabular-nums font-bold"
                      >
                        {hrs} س
                      </OptionTile>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[#C5CDD2] font-bold">مدة صلاحية جلسات المشاغل:</span>
                    <span className="text-sky-300 font-bold tabular-nums">{activePolicy.workshopSessionHours} ساعات</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[4, 8, 12, 24].map((hrs) => (
                      <OptionTile
                        key={hrs}
                        selected={activePolicy.workshopSessionHours === hrs}
                        tone="sky"
                        disabled={!isSuperAdmin || isSavingSecurityPolicy}
                        onClick={() => void onUpdateSecurityPolicy?.({ workshopSessionHours: hrs })}
                        className="!text-center py-2 min-h-[42px] sm:min-h-0 tabular-nums font-bold"
                      >
                        {hrs} س
                      </OptionTile>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[#C5CDD2] font-bold">مهلة الخمول قبل القفل التلقائي للشاشة:</span>
                    <span className="text-amber-400 font-bold tabular-nums">
                      {inactivityMinutes <= 0 ? 'معطّل (مريح)' : `${inactivityMinutes} دقيقة`}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {[0, 15, 30, 60, 120].map((mins) => (
                      <OptionTile
                        key={mins}
                        selected={inactivityMinutes === mins}
                        tone="amber"
                        disabled={!canManageSettings}
                        onClick={() => {
                          onUpdateInactivityMinutes(mins);
                          if (isSuperAdmin && onUpdateSecurityPolicy) {
                            void onUpdateSecurityPolicy({ inactivityTimeoutMinutes: mins });
                          }
                        }}
                        className="!text-center py-2 px-1 min-h-[42px] sm:min-h-0 tabular-nums font-bold flex flex-col items-center justify-center"
                      >
                        <span>{mins === 0 ? 'معطّل' : `${mins} د`}</span>
                        {mins === 0 && <span className="text-[9px] text-emerald-400 font-normal">مريح</span>}
                      </OptionTile>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#22353E] flex flex-wrap items-center justify-between gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onManualLockSession}
                    leftIcon={<Lock className="w-3.5 h-3.5 text-amber-400" />}
                  >
                    قفل الشاشة الآن
                  </Button>
                  {isSuperAdmin && onRevokeAllSessions && (
                    <Button
                      variant="danger"
                      size="sm"
                      loading={isRevokingSessions}
                      onClick={() => void onRevokeAllSessions()}
                      leftIcon={<ShieldOff className="w-3.5 h-3.5" />}
                      className="!bg-rose-900/40 hover:!bg-rose-900/60 !border-rose-700/60 !text-rose-200"
                    >
                      إنهاء جميع الجلسات الأخرى فوراً
                    </Button>
                  )}
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Active Server Lockouts Panel */}
          <SectionCard padding="lg" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#334448] pb-3">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Unlock className="w-4 h-4 text-emerald-400" />
                  <span>حالة أقفال الحظر المؤقت على الخادم ({activeLockoutsCount})</span>
                </h3>
                <p className="text-[11px] text-[#93A1AA] mt-0.5">
                  العناوين أو النطاقات المعلقة حالياً بسبب تكرار كلمات مرور خاطئة.
                </p>
              </div>
              <Button
                variant="success"
                size="sm"
                disabled={!canManageSettings}
                onClick={onClearLockouts}
                leftIcon={<Unlock className="w-3.5 h-3.5" />}
                className="!bg-emerald-600/20 hover:!bg-emerald-600/30 !text-emerald-300 !border-emerald-500/40"
              >
                فك كافة أقفال الخادم والمتصفح
              </Button>
            </div>

            {activeLockoutsCount === 0 ? (
              <div className="py-4 text-xs text-[#93A1AA] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>لا توجد أي جلسات أو نطاقات محظورة حالياً على الخادم.</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {(securityOverview?.metrics.activeLockouts || []).map((lk, idx) => (
                  <div
                    key={`${lk.scope}-${idx}`}
                    className="p-3 rounded-xl bg-[#1E2B33] border border-rose-500/35 flex items-center justify-between gap-2"
                  >
                    <span className="font-mono text-white truncate">{lk.scope}</span>
                    <StatusBadge tone="rose" size="xs">
                      {lk.remainingSeconds} ث متبقية
                    </StatusBadge>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* RBAC & Admin Accounts now has its own dedicated top-level screen (mode === 'admins') */}

      {/* ===================================================================== */}
      {/* TAB 5: SECURITY EVENTS & DANGER ZONE                                  */}
      {/* ===================================================================== */}
      {settingsTab === 'telemetry' && (
        <div className="space-y-6">
          <SectionCard padding="lg" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#334448] pb-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>سجل أحداث الأمان والحماية ({filteredSecurityEvents.length})</span>
                </h3>
                <p className="text-[11px] text-[#93A1AA] mt-0.5">
                  رصد فوري لمحاولات الدخول الفاشلة، اختراق البوابة المبدئية، أو محاولات تجاوز عزل المشاغل على الخادم.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedTabs<'all' | 'admin_failed' | 'failed_login' | 'cross_tenant_access_denied'>
                  size="sm"
                  value={securityEventFilter}
                  onChange={setSecurityEventFilter}
                  items={[
                    { id: 'all', label: 'الكل' },
                    { id: 'admin_failed', label: 'بوابة الإدارة' },
                    { id: 'failed_login', label: 'دخول المشاغل' },
                    { id: 'cross_tenant_access_denied', label: 'تجاوز العزل' }
                  ]}
                />
                {onRefreshSecurityOverview && (
                  <Button
                    variant="outline"
                    size="sm"
                    loading={isLoadingSecurityOverview}
                    onClick={onRefreshSecurityOverview}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5 text-sky-400" />}
                  >
                    تحديث
                  </Button>
                )}
              </div>
            </div>

            {filteredSecurityEvents.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="w-6 h-6 text-emerald-400" />}
                title="لا توجد أحداث أمنية مريبة مسجلة"
                description="جميع محاولات الدخول والوصول ضمن الوضع الطبيعي دون اختراقات أو حظر."
                className="!bg-[#1E2B33]"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredSecurityEvents.map((ev) => {
                  const meta = formatSecurityEventType(ev.type);
                  return (
                    <div
                      key={ev.id}
                      className="p-3.5 rounded-2xl bg-[#1E2B33] border border-[#334448] space-y-2 text-xs flex flex-col justify-between"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusBadge tone={meta.tone} size="xs">{meta.label}</StatusBadge>
                        <span className="text-[11px] text-[#93A1AA] tabular-nums">
                          {formatDateTimeAr(ev.timestamp)}
                        </span>
                      </div>
                      <p className="text-[#C5CDD2] leading-relaxed">{ev.details}</p>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#22353E] text-[11px]">
                        <span className="font-mono text-amber-300 truncate">{ev.identifier || '—'}</span>
                        <span className="font-mono text-[#C5CDD2] tabular-nums shrink-0" dir="ltr">
                          {ev.ip || '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {/* Danger Zone */}
          <div className="bg-rose-950/20 rounded-2xl border border-rose-900/40 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400 border-b border-rose-900/40 pb-3">
              <AlertOctagon className="w-5 h-5 shrink-0" />
              <div>
                <h3 className="text-sm font-black text-rose-200">منطقة العمليات الحساسة الكبرى (Danger Zone)</h3>
                <p className="text-xs text-rose-300/80">
                  العمليات المدرجة هنا تتطلب تأكيداً صريحاً قبل التنفيذ ولا يمكن التراجع عنها.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="p-4 bg-[#1E2B33] rounded-2xl border border-rose-950 flex flex-col justify-between gap-3">
                <div>
                  <div className="font-bold text-xs text-white">تصفير أقفال الحظر وإعادة مهلة الخمول</div>
                  <p className="text-[11px] text-[#93A1AA] mt-1">
                    رفع أقفال المحاولات الفاشلة المؤقتة وإعادة ضبط مؤقت الخمول إلى 15 دقيقة دون المساس بكلمات المرور المشفرة.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="md"
                  fullWidth
                  disabled={!canManageSettings}
                  onClick={onResetDefaults}
                  leftIcon={!canManageSettings ? <Lock className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  className="!bg-rose-900/40 hover:!bg-rose-900/60 !border-rose-700/60 !text-rose-200"
                >
                  {canManageSettings ? 'تصفير الأقفال وإعادة المهلة' : 'محجوب أمنياً'}
                </Button>
              </div>

              <div className="p-4 bg-[#1E2B33] rounded-2xl border border-rose-950 flex flex-col justify-between gap-3">
                <div>
                  <div className="font-bold text-xs text-white">تصفير وإعادة تعيين شامل للمنصة (Purge All)</div>
                  <p className="text-[11px] text-[#93A1AA] mt-1">
                    مسح شامل وفوري لكافة المشاغل المسجلة وحسابات المستخدمين والطلبيات وإعادة المنصة لنقطة الصفر.
                  </p>
                </div>
                <Button
                  variant="danger"
                  size="md"
                  fullWidth
                  disabled={!canPurgePlatform}
                  onClick={onPurgePlatform}
                  leftIcon={!canPurgePlatform ? <Lock className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  title={!canPurgePlatform ? 'محجوب أمنياً: يتطلب صلاحية المدير العام الأعلى' : 'تصفير شامل للمنصة'}
                >
                  {canPurgePlatform ? 'تصفير النظام بالكامل' : 'محجوب (يتطلب المدير العام)'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
