import React from 'react';
import { Crown, Shield, Award, Building2 } from 'lucide-react';
import { AdminRole } from '../types';

interface RoleInsigniaProps {
  role: AdminRole | string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showSpecular?: boolean;
  className?: string;
}

export const ROLE_THEMES: Record<string, {
  name: string;
  level: string;
  accentColor: string;
  textColor: string;
  subtextColor: string;
  borderColor: string;
  gradientBg: string;
  glowShadow: string;
  specularColor: string;
  icon: React.ElementType;
}> = {
  SUPER_ADMIN: {
    name: 'المدير العام الأعلى',
    level: 'المستوى 3 · سيادي',
    accentColor: '#B87542',
    textColor: 'text-[#C0AA96]',
    subtextColor: 'text-[#B99879]',
    borderColor: 'border-[#B87542]/45',
    gradientBg: 'bg-[#B87542]/18',
    glowShadow: 'shadow-none',
    specularColor: 'bg-[#B87542]',
    icon: Crown
  },
  ADMIN: {
    name: 'مدير العمليات',
    level: 'المستوى 2 · تشغيلي',
    accentColor: '#224A4F',
    textColor: 'text-[#89C4CC]',
    subtextColor: 'text-[#89C4CC]/90',
    borderColor: 'border-[#224A4F]',
    gradientBg: 'bg-[#143C42]/75',
    glowShadow: 'shadow-none',
    specularColor: 'bg-[#224A4F]',
    icon: Shield
  },
  STAFF: {
    name: 'مشرف الدعم والمتابعة',
    level: 'المستوى 1 · رقابي',
    accentColor: '#65B58F',
    textColor: 'text-[#65B58F]',
    subtextColor: 'text-[#65B58F]/90',
    borderColor: 'border-[#65B58F]/45',
    gradientBg: 'bg-[#65B58F]/14',
    glowShadow: 'shadow-none',
    specularColor: 'bg-[#65B58F]',
    icon: Award
  }
};

const DEFAULT_THEME = {
  name: 'مشترك مشغل',
  level: 'مستخدم مشغل',
  accentColor: '#C5CDD2',
  textColor: 'text-[#C5CDD2]',
  subtextColor: 'text-[#93A1AA]',
  borderColor: 'border-[#334448]',
  gradientBg: 'bg-[#1D2B33]',
  glowShadow: 'shadow-none',
  specularColor: 'bg-[#C5CDD2]',
  icon: Building2
};

export const RoleInsignia: React.FC<RoleInsigniaProps> = ({
  role,
  size = 'md',
  className = ''
}) => {
  const theme = ROLE_THEMES[role] || DEFAULT_THEME;
  const IconComp = theme.icon;

  const sizeStyles = {
    xs: {
      box: 'w-5 h-5 rounded-md border',
      icon: 'w-2.5 h-2.5 stroke-[2]',
    },
    sm: {
      box: 'w-6 h-6 rounded-lg border',
      icon: 'w-3 h-3 stroke-[2]',
    },
    md: {
      box: 'w-8 h-8 rounded-xl border',
      icon: 'w-4 h-4 stroke-[2]',
    },
    lg: {
      box: 'w-10 h-10 rounded-xl border',
      icon: 'w-5 h-5 stroke-[1.9]',
    },
    xl: {
      box: 'w-14 h-14 rounded-2xl border',
      icon: 'w-7 h-7 stroke-[1.8]',
    }
  }[size];

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center transition-colors ${sizeStyles.box} ${theme.gradientBg} ${theme.borderColor} ${className}`}
      title={theme.name}
    >
      <IconComp className={`${sizeStyles.icon} ${theme.textColor}`} />
    </div>
  );
};

export const LuxuriousRoleBadge: React.FC<{
  role: AdminRole | string;
  size?: 'sm' | 'md';
  showSubtitle?: boolean;
}> = ({ role, size = 'md', showSubtitle = true }) => {
  const theme = ROLE_THEMES[role] || DEFAULT_THEME;

  return (
    <div className="flex items-center gap-2.5 text-right">
      <RoleInsignia role={role} size={size} />
      <div className="min-w-0">
        <div className="text-xs font-black text-white tracking-tight leading-tight truncate">
          {theme.name}
        </div>
        {showSubtitle && (
          <div className={`text-[10px] font-mono font-medium tracking-wide ${theme.subtextColor} truncate`}>
            {theme.level}
          </div>
        )}
      </div>
    </div>
  );
};
