import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserPlus,
  KeyRound,
  Trash2,
  Download,
  PauseCircle,
  PlayCircle,
  Scissors,
  Crown,
  UserCheck
} from 'lucide-react';
import { TailorShop } from '../../types';
import { RegisteredAccount } from '../../utils/authStorage';
import { exportUsersToCsv } from '../../utils/adminExportUtils';
import {
  Button,
  EmptyState,
  FilterToolbar,
  SectionCard,
  Select,
  StatCard,
  StatusBadge
} from '../ui/DesignSystem';
import {
  AdminActionMenu,
  AdminPageHeader,
  AdminTablePagination
} from './AdminUiPrimitives';

interface UsersTabProps {
  shops: TailorShop[];
  registeredAccounts: RegisteredAccount[];
  filteredUsers: RegisteredAccount[];
  userSearchQuery: string;
  setUserSearchQuery: (v: string) => void;
  userRoleFilter: string;
  setUserRoleFilter: (v: string) => void;
  userShopFilter: string;
  setUserShopFilter: (v: string) => void;
  canEditUsers: boolean;
  canExportBackups: boolean;
  onOpenCreateUser: () => void;
  onEditUserPassword: (account: { id: string; name: string; username: string }) => void;
  onToggleUserActive: (account: RegisteredAccount) => void;
  onRequestDeleteUser: (account: RegisteredAccount) => void;
  showToast: (msg: string) => void;
}

const ROLE_META: Record<string, { label: string; tone: 'amber' | 'sky' | 'emerald' }> = {
  owner: { label: 'مالك الورشة', tone: 'amber' },
  tailor: { label: 'خياط / مقصّدار', tone: 'sky' },
  receptionist: { label: 'استقبال ومبيعات', tone: 'emerald' }
};

export const UsersTab: React.FC<UsersTabProps> = ({
  shops,
  registeredAccounts,
  filteredUsers,
  userSearchQuery,
  setUserSearchQuery,
  userRoleFilter,
  setUserRoleFilter,
  userShopFilter,
  setUserShopFilter,
  canEditUsers,
  canExportBackups,
  onOpenCreateUser,
  onEditUserPassword,
  onToggleUserActive,
  onRequestDeleteUser,
  showToast
}) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [userSearchQuery, userRoleFilter, userShopFilter]);

  const shopByIdMap = useMemo(() => {
    const map: Record<string, TailorShop> = {};
    shops.forEach((s) => {
      map[s.id] = s;
    });
    return map;
  }, [shops]);

  const shopNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    shops.forEach((s) => {
      map[s.id] = s.name;
    });
    return map;
  }, [shops]);

  const roleCounts = useMemo(() => {
    let owners = 0;
    let tailors = 0;
    let receptionists = 0;
    registeredAccounts.forEach((u) => {
      if (u.role === 'owner') owners++;
      else if (u.role === 'tailor') tailors++;
      else receptionists++;
    });
    return { owners, tailors, receptionists };
  }, [registeredAccounts]);

  const paginatedUsers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, page, pageSize]);

  const buildRowActions = (acc: RegisteredAccount) => {
    const isActive = acc.isActive !== false;
    return [
      {
        id: 'toggle-active',
        label: isActive ? 'إيقاف الحساب مؤقتاً' : 'إعادة تفعيل الحساب',
        icon: isActive ? (
          <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
        ) : (
          <PlayCircle className="w-3.5 h-3.5 text-emerald-400" />
        ),
        hidden: !canEditUsers,
        onClick: () => onToggleUserActive(acc)
      },
      {
        id: 'delete',
        label: 'حذف الحساب نهائياً',
        icon: <Trash2 className="w-3.5 h-3.5 text-rose-400" />,
        hidden: !canEditUsers,
        danger: true,
        onClick: () => onRequestDeleteUser(acc)
      }
    ];
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      <AdminPageHeader
        icon={<Users className="w-5 h-5" />}
        title="حسابات الورش"
        description="إدارة حسابات ملاك الورش، الخياطين، وموظفي الاستقبال، مع ضبط كلمات المرور وحالة التفعيل."
        badge={
          <span className="text-xs font-bold text-[#93A1AA] tabular-nums">
            ({registeredAccounts.length})
          </span>
        }
        secondaryActions={
          canExportBackups ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const ok = exportUsersToCsv(filteredUsers, shopByIdMap);
                showToast(
                  ok
                    ? `تم تصدير (${filteredUsers.length}) حساب إلى CSV بنجاح`
                    : 'تعذر تصدير الحسابات'
                );
              }}
              leftIcon={<Download className="w-3.5 h-3.5 text-amber-400" />}
            >
              تصدير CSV
            </Button>
          ) : undefined
        }
        primaryAction={
          canEditUsers ? (
            <Button
              variant="luxury"
              size="sm"
              onClick={onOpenCreateUser}
              leftIcon={<UserPlus className="w-4 h-4" />}
            >
              إضافة مستخدم
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="إجمالي الحسابات"
          value={<span className="tabular-nums">{registeredAccounts.length}</span>}
          icon={<Users className="w-4 h-4" />}
          tone="amber"
          className="atelier-stagger-1"
          onClick={() => setUserRoleFilter('all')}
        />
        <StatCard
          label="ملاك الورش"
          value={<span className="tabular-nums text-amber-300">{roleCounts.owners}</span>}
          icon={<Crown className="w-4 h-4" />}
          tone="amber"
          className="atelier-stagger-2"
          onClick={() => setUserRoleFilter('owner')}
        />
        <StatCard
          label="الخياطون"
          value={<span className="tabular-nums text-sky-300">{roleCounts.tailors}</span>}
          icon={<Scissors className="w-4 h-4" />}
          tone="sky"
          className="atelier-stagger-3"
          onClick={() => setUserRoleFilter('tailor')}
        />
        <StatCard
          label="الاستقبال والمبيعات"
          value={<span className="tabular-nums text-emerald-400">{roleCounts.receptionists}</span>}
          icon={<UserCheck className="w-4 h-4" />}
          tone="emerald"
          className="atelier-stagger-4"
          onClick={() => setUserRoleFilter('receptionist')}
        />
      </div>

      <FilterToolbar
        searchValue={userSearchQuery}
        onSearchChange={setUserSearchQuery}
        searchPlaceholder="ابحث بالاسم، اسم المستخدم، رقم الجوال، أو البريد الإلكتروني..."
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={userShopFilter}
              onChange={(e) => setUserShopFilter(e.target.value)}
              className="kh-input !w-auto min-h-[38px] text-xs font-bold"
            >
              <option value="all">كل الورش</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>

            <Select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="kh-input !w-auto min-h-[38px] text-xs font-bold"
            >
              <option value="all">كل الأدوار</option>
              <option value="owner">مالك ورشة</option>
              <option value="tailor">خياط</option>
              <option value="receptionist">استقبال</option>
            </Select>
          </div>
        }
      />

      {filteredUsers.length === 0 ? (
        <SectionCard padding="lg">
          <EmptyState
            icon={<Users className="w-6 h-6 text-amber-400" />}
            title="لا توجد حسابات مطابقة للبحث"
            description="جرّب تغيير معايير البحث أو الورشة أو الدور الوظيفي."
            action={
              userSearchQuery || userRoleFilter !== 'all' || userShopFilter !== 'all' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setUserSearchQuery('');
                    setUserRoleFilter('all');
                    setUserShopFilter('all');
                  }}
                >
                  إعادة ضبط الفلاتر
                </Button>
              ) : undefined
            }
          />
        </SectionCard>
      ) : (
        <SectionCard padding="md" className="space-y-4 overflow-visible">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {paginatedUsers.map((acc) => {
              const roleInfo = ROLE_META[acc.role] || { label: acc.role, tone: 'sky' as const };
              const isActive = acc.isActive !== false;
              const avatarTone =
                roleInfo.tone === 'amber'
                  ? 'bg-[#E5944D]/12 border-[#E5944D]/35 text-[#F2B366]'
                  : roleInfo.tone === 'emerald'
                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                  : 'bg-sky-500/12 border-sky-500/30 text-sky-300';
              return (
                <div
                  key={acc.id}
                  className="rounded-2xl border border-[#334448] bg-[#0F1B23] p-4 flex flex-col justify-between gap-3 hover:border-amber-500/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl border font-black text-xs flex items-center justify-center shrink-0 ${avatarTone}`}
                      >
                        {acc.name.trim().charAt(0) || 'م'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-sm text-white truncate">{acc.name}</div>
                        <div dir="ltr" className="font-mono text-[11px] text-[#93A1AA] text-right mt-0.5">
                          @{acc.username}
                        </div>
                      </div>
                    </div>
                    <StatusBadge tone={isActive ? 'emerald' : 'rose'} size="xs" className="shrink-0">
                      {isActive ? 'نشط' : 'موقوف'}
                    </StatusBadge>
                  </div>

                  <div className="rounded-xl bg-[#13222B] border border-[#283B45] p-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge tone={roleInfo.tone} size="xs">
                        {roleInfo.label}
                      </StatusBadge>
                      <span className="font-semibold text-[#C5CDD2] truncate">
                        {(acc.shopId && shopNameMap[acc.shopId]) || acc.shopId || '—'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#22343E] text-[11px]">
                      <div dir="ltr" className="font-mono text-[#C5CDD2] tabular-nums">
                        {acc.phone || '—'}
                      </div>
                      {acc.email && (
                        <div dir="ltr" className="font-mono text-[10px] text-[#93A1AA] truncate max-w-[180px]">
                          {acc.email}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#22343E]">
                    {canEditUsers ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onEditUserPassword({
                            id: acc.id,
                            name: acc.name,
                            username: acc.username
                          })
                        }
                        leftIcon={<KeyRound className="w-3.5 h-3.5 text-amber-400" />}
                        className="flex-1 whitespace-nowrap"
                      >
                        كلمة المرور
                      </Button>
                    ) : (
                      <span className="text-[11px] text-[#93A1AA]">عرض فقط</span>
                    )}
                    <AdminActionMenu
                      items={buildRowActions(acc)}
                      triggerLabel={`خيارات ${acc.name}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <AdminTablePagination
            totalItems={filteredUsers.length}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        </SectionCard>
      )}
    </div>
  );
};
