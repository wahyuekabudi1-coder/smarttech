import React, { useEffect, useState } from 'react';
import { ChevronRight, Eye, Menu, Shield, X } from 'lucide-react';
import type { AdminNotification, PermissionKey } from '../../types';
import {
  hasAdminPermission,
  isSuperAdminUser,
  normalizeAdminRole,
  type AdminUserInfo,
} from '../../lib/adminAuthClient';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { useLanguage } from '../../i18n';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

interface BreadcrumbItem {
  label: string;
  path: string;
}

export type AdminPrimarySection =
  | 'overview'
  | 'crm-leads'
  | 'leads-sales'
  | 'marketing'
  | 'projects'
  | 'finance'
  | 'website-demo'
  | 'settings'
  | 'clients-command'
  | 'project-monitor'
  | 'support-center'
  | 'team-management'
  | 'activity-monitor'
  | 'notification-center'
  | 'system-health'
  | 'users-roles'
  | 'audit-logs';

export interface ActiveImpersonationBanner {
  id: string;
  clientId: string;
  clientName: string;
  clientCompany?: string;
  superAdminEmail: string;
  expiresAt: string;
}

interface AdminLayoutProps {
  currentView: AdminPrimarySection | string;
  breadcrumbs: BreadcrumbItem[];
  onNavigate: (path: string) => void;
  logoVersion: number;
  adminUser?: AdminUserInfo | null;
  onLogout?: () => void;
  onLockout?: () => Promise<boolean | void> | void;
  notifications?: AdminNotification[];
  unreadCount?: number;
  pendingDemoApprovalsCount?: number;
  onMarkAllRead?: () => void;
  onNotificationClick?: (notif: AdminNotification) => void;
  activeImpersonation?: ActiveImpersonationBanner | null;
  onExitImpersonation?: () => void;
  children: React.ReactNode;
}

interface SidebarNavItem {
  id: AdminPrimarySection;
  label: string;
  icon: string;
  path: string;
  counter?: number;
  permission?: PermissionKey;
}

interface CommandNavItem {
  id: AdminPrimarySection;
  icon: string;
  path: string;
  label: string;
  permission: PermissionKey;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentView,
  breadcrumbs,
  onNavigate,
  logoVersion,
  adminUser,
  onLogout,
  onLockout,
  notifications = [],
  unreadCount = 0,
  pendingDemoApprovalsCount = 0,
  onMarkAllRead,
  onNotificationClick,
  activeImpersonation,
  onExitImpersonation,
  children,
}) => {
  const { bi, lang, translateRole } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [confirmLockoutOpen, setConfirmLockoutOpen] = useState(false);
  const [lockoutSubmitting, setLockoutSubmitting] = useState(false);

  const normalizedRole = normalizeAdminRole(adminUser?.role);
  const superAdmin = isSuperAdminUser(adminUser);

  const navLabelMapId: Record<AdminPrimarySection, string> = {
    overview: 'Ringkasan',
    'crm-leads': 'CRM & Prospek',
    'leads-sales': 'Prospek & Penjualan',
    projects: 'Proyek',
    finance: 'Keuangan',
    'website-demo': 'Website & Demo',
    marketing: 'Pemasaran & Referral',
    settings: 'Pengaturan',
    'clients-command': 'Manajemen Klien',
    'project-monitor': 'Pemantauan Proyek',
    'support-center': 'Layanan Bantuan',
    'team-management': 'Manajemen Tim',
    'activity-monitor': 'Pemantauan Aktivitas',
    'notification-center': 'Notifikasi & Peringatan',
    'system-health': 'Kesehatan Sistem',
    'users-roles': 'Pengguna & Hak Akses',
    'audit-logs': 'Log Audit',
  };

  const navLabelMapEn: Partial<Record<AdminPrimarySection, string>> = {
    'notification-center': 'Alerts & Notifications',
  };

  const getLocalizedNavLabel = (id: AdminPrimarySection, fallbackEn: string) =>
    lang === 'id' ? navLabelMapId[id] || fallbackEn : navLabelMapEn[id] || fallbackEn;

  // Close mobile drawer or Lockout confirmation on Escape
  useEffect(() => {
    if (!sidebarOpen && !confirmLockoutOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
        if (!lockoutSubmitting) {
          setConfirmLockoutOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen, confirmLockoutOpen, lockoutSubmitting]);

  const handleConfirmLockout = async () => {
    if (!onLockout || lockoutSubmitting) return;
    setLockoutSubmitting(true);
    try {
      const ok = await onLockout();
      if (ok !== false) {
        setConfirmLockoutOpen(false);
      }
    } finally {
      setLockoutSubmitting(false);
    }
  };

  // Primary 8 business-oriented admin menus
  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: 'space_dashboard',
      path: '/admin/dashboard',
      permission: 'command.overview',
    },
    {
      id: 'crm-leads',
      label: 'CRM & Leads',
      icon: 'contact_phone',
      path: '/admin/crm-leads',
      counter: unreadCount > 0 ? unreadCount : undefined,
      permission: 'crm.view',
    },
    {
      id: 'leads-sales',
      label: 'Leads & Sales',
      icon: 'groups',
      path: '/admin/leads',
      counter: pendingDemoApprovalsCount > 0 ? pendingDemoApprovalsCount : unreadCount,
      permission: 'crm.view',
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: 'rocket_launch',
      path: '/admin/projects',
      permission: 'projects.view',
    },
    {
      id: 'finance',
      label: 'Finance',
      icon: 'receipt_long',
      path: '/admin/finance',
      permission: 'finance.view',
    },
    {
      id: 'website-demo',
      label: 'Website & Demo',
      icon: 'web',
      path: '/admin/website-demo',
      permission: 'demo.view',
    },
    {
      id: 'marketing',
      label: 'Marketing & Referral',
      icon: 'campaign',
      path: '/admin/marketing',
      permission: 'crm.view',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'settings',
      path: '/admin/settings',
      permission: 'settings.manage',
    },
  ];

  // Central Command monitoring & governance modules
  const commandItems: CommandNavItem[] = [
    {
      id: 'clients-command',
      icon: 'business_center',
      path: '/admin/clients',
      label: 'Client Management',
      permission: 'clients.view',
    },
    {
      id: 'project-monitor',
      icon: 'monitoring',
      path: '/admin/projects/monitor',
      label: 'Project Monitor',
      permission: 'projects.view',
    },
    {
      id: 'support-center',
      icon: 'support_agent',
      path: '/admin/support',
      label: 'Support Center',
      permission: 'support.view',
    },
    {
      id: 'team-management',
      icon: 'badge',
      path: '/admin/team',
      label: 'Team Management',
      permission: 'team.view',
    },
    {
      id: 'activity-monitor',
      icon: 'history',
      path: '/admin/activity',
      label: 'Activity Monitor',
      permission: 'activity.view',
    },
    {
      id: 'notification-center',
      icon: 'notifications_active',
      path: '/admin/notifications',
      label: 'Alerts & Notifikasi',
      permission: 'notifications.view',
    },
    {
      id: 'system-health',
      icon: 'health_and_safety',
      path: '/admin/system-health',
      label: 'System Health',
      permission: 'system_health.view',
    },
    {
      id: 'users-roles',
      icon: 'admin_panel_settings',
      path: '/admin/users-roles',
      label: 'User & Role Access',
      permission: 'users_roles.manage',
    },
    {
      id: 'audit-logs',
      icon: 'fact_check',
      path: '/admin/audit-logs',
      label: 'Audit Logs',
      permission: 'audit_logs.view',
    },
  ];

  const visiblePrimaryItems = navItems.filter(
    (item) => !item.permission || hasAdminPermission(adminUser, item.permission)
  );
  const visibleCommandItems = commandItems.filter((item) =>
    hasAdminPermission(adminUser, item.permission)
  );

  const initials = (adminUser?.name || 'ST')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <>
      {/* Brand Lockup */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/admin/dashboard');
          }}
          className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-lg bg-[#172554] ring-1 ring-white/15 flex items-center justify-center p-1.5 shrink-0">
            <img
              src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
              alt="Smart Tech Digital Indonesia"
              width="36"
              height="36"
              decoding="async"
              className="w-full h-full object-contain select-none"
              onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
            />
          </div>
          <div className="min-w-0">
            <span className="font-heading font-bold text-base tracking-tight text-white block truncate leading-tight">
              Smart Tech
            </span>
            <span className="text-[11px] text-[#93C5FD] font-semibold block truncate">
              {superAdmin
                ? bi('Pusat Komando', 'Central Command')
                : bi('Pusat Kendali', 'Control Center')}
            </span>
          </div>
        </button>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label={bi('Tutup navigasi admin', 'Close admin navigation')}
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Scrollable Navigation */}
      <nav aria-label={bi('Menu Utama Admin', 'Admin Main Menu')} className="flex-1 px-3 py-3 space-y-4 overflow-y-auto">
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[10px] font-mono uppercase tracking-wider text-slate-400">
            {bi('Ruang Kerja Utama', 'Main Workspace')}
          </div>
          {visiblePrimaryItems.map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  onNavigate(item.path);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm transition-colors text-left cursor-pointer ${
                  isActive
                    ? 'bg-[#2F70F2] text-white font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/8 font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`material-symbols-outlined text-[19px] shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="truncate whitespace-nowrap">
                    {getLocalizedNavLabel(item.id, item.label)}
                  </span>
                </span>
                {item.counter && item.counter > 0 ? (
                  <span
                    className={`font-mono tabular-nums text-[11px] font-bold shrink-0 ${
                      isActive ? 'text-white/95' : 'text-[#00D2D3]'
                    }`}
                  >
                    {item.counter > 99 ? '99+' : item.counter}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {visibleCommandItems.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-white/10">
            <div className="px-3 pb-1 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#93C5FD]">
              <Shield className="w-3 h-3 shrink-0" />
              <span>{bi('Pusat Komando', 'Central Command')}</span>
            </div>
            {visibleCommandItems.map((item) => {
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSidebarOpen(false);
                    onNavigate(item.path);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                    isActive
                      ? 'bg-[#2F70F2] text-white font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-white/8 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`material-symbols-outlined text-[18px] shrink-0 ${
                        isActive ? 'text-white' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    >
                      {item.icon}
                    </span>
                    <span className="truncate whitespace-nowrap">
                      {getLocalizedNavLabel(item.id, item.label)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Compact Sidebar Footer */}
      <div className="p-3 border-t border-white/10 space-y-1.5 bg-[#11171C]">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/portal');
          }}
          className="w-full min-h-[38px] flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors text-left cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-slate-400" aria-hidden="true">
            lock_open
          </span>
          <span className="truncate">{bi('Portal Klien', 'Client Portal')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/');
          }}
          className="w-full min-h-[38px] flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors text-left cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-slate-400" aria-hidden="true">
            open_in_new
          </span>
          <span className="truncate">{bi('Website Publik', 'Public Website')}</span>
        </button>

        <div className="pt-2 mt-1 border-t border-white/10 flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#2F70F2] flex items-center justify-center text-white font-heading font-bold text-xs shrink-0">
              {initials}
            </div>
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-semibold text-white truncate">
                  {adminUser?.name || 'Administrator'}
                </p>
              </div>
              <p className="text-[10px] font-mono text-[#93C5FD] truncate">
                {translateRole(normalizedRole)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {onLockout && (
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen(false);
                  setConfirmLockoutOpen(true);
                }}
                title={bi('Kunci Dashboard Admin', 'Lockout — Lock Admin Dashboard')}
                aria-label={bi('Kunci Dashboard Admin', 'Lockout Admin Dashboard')}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-amber-300 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-lg">lock</span>
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title={bi('Keluar dari Admin', 'Sign Out from Admin')}
                aria-label={bi('Keluar dari Admin', 'Sign Out from Admin')}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-lg">logout</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] flex flex-col md:flex-row antialiased font-body">
      {/* Mobile Sticky Header */}
      <div className="md:hidden bg-[#171E24] text-white px-4 h-16 safe-top flex items-center justify-between gap-3 border-b border-white/10 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-[#172554] ring-1 ring-white/15 p-1.5 shrink-0">
            <img
              src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
              alt="Smart Tech"
              width="36"
              height="36"
              decoding="async"
              className="h-full w-full object-contain select-none"
              onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
            />
          </span>
          <div className="min-w-0">
            <span className="font-heading font-bold text-sm tracking-tight block truncate leading-tight">
              Smart Tech
            </span>
            <span className="text-[11px] text-slate-400 block truncate">
              {breadcrumbs[breadcrumbs.length - 1]?.label || bi('Ringkasan', 'Overview')}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-label={
            sidebarOpen
              ? bi('Tutup menu admin', 'Close admin menu')
              : bi('Buka menu admin', 'Open admin menu')
          }
          aria-expanded={sidebarOpen}
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
        >
          {sidebarOpen ? (
            <X className="w-6 h-6" aria-hidden="true" />
          ) : (
            <Menu className="w-6 h-6" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {sidebarOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-[#171E24]/60 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex flex-col w-[min(18rem,85vw)] max-w-xs bg-[#171E24] text-white h-full shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:flex flex-col w-64 bg-[#171E24] text-white shrink-0 border-r border-slate-800/80 sticky top-0 h-screen z-20">
        {renderSidebarContent(false)}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#F0F7FF]">
        {/* Active View As Client Notice Bar */}
        {activeImpersonation && (
          <div className="bg-amber-500 text-[#0B1433] px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold border-b border-amber-600">
            <span className="inline-flex items-center gap-2">
              <Eye className="w-4 h-4 shrink-0" />
              <span>
                {bi('Sesi Lihat sebagai Klien aktif untuk', 'Active View as Client session for')}{' '}
                <strong>{activeImpersonation.clientCompany || activeImpersonation.clientName}</strong>
              </span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/portal')}
                className="px-2.5 py-1 rounded bg-[#0B1433] text-white text-[11px] font-semibold cursor-pointer"
              >
                {bi('Buka Portal Klien', 'Open Client Portal')}
              </button>
              {onExitImpersonation && (
                <button
                  type="button"
                  onClick={onExitImpersonation}
                  className="px-2.5 py-1 rounded bg-white/80 hover:bg-white text-[#0B1433] text-[11px] font-bold cursor-pointer"
                >
                  {bi('Keluar Mode', 'Exit View Mode')}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Sticky Topbar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-16 md:top-0 z-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-slate-500 font-medium min-w-0 truncate"
          >
            {breadcrumbs.map((c, i) => (
              <React.Fragment key={`${c.path}-${i}`}>
                {i === breadcrumbs.length - 1 ? (
                  <span className="font-heading text-[#171E24] font-bold truncate">
                    {c.label}
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate(c.path)}
                      className="hover:text-[#2F70F2] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {c.label}
                    </button>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-300 shrink-0" aria-hidden="true" />
                  </>
                )}
              </React.Fragment>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher variant="light" size="sm" />

            {/* Notification Center Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifDropdownOpen((prev) => !prev)}
                className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-200 bg-white hover:bg-[#F0F7FF] text-slate-600 hover:text-[#171E24] transition-colors cursor-pointer"
                aria-label={bi('Pusat Notifikasi', 'Notification Center')}
                aria-expanded={notifDropdownOpen}
              >
                <span className="material-symbols-outlined text-xl block">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white font-mono tabular-nums text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifDropdownOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] sm:w-96 bg-white rounded-xl border border-slate-200 shadow-xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-[#F0F7FF]/60">
                      <div>
                        <h4 className="font-heading font-bold text-xs text-[#171E24]">
                          {bi('Pusat Notifikasi', 'Notification Center')}
                        </h4>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {unreadCount} {bi('belum dibaca', 'unread')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && onMarkAllRead && (
                          <button
                            type="button"
                            onClick={() => onMarkAllRead()}
                            className="text-[11px] font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {bi('Tandai dibaca', 'Mark all read')}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setNotifDropdownOpen(false);
                            onNavigate('/admin/notifications');
                          }}
                          className="text-[11px] font-semibold text-[#172554] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {bi('Semua', 'View All')}
                        </button>
                      </div>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          {bi('Tidak ada notifikasi baru.', 'No new notifications.')}
                        </div>
                      ) : (
                        notifications.slice(0, 15).map((n) => {
                          const isPendingApproval = n.type === 'demo_pending_approval';
                          const isDemoApproved = n.type === 'demo_approved';
                          const isDemoRejected = n.type === 'demo_rejected';
                          const isApprovalAlert =
                            isPendingApproval || isDemoApproved || isDemoRejected;
                          const isExpiring = n.type === 'demo_expiring';
                          const isExpired = n.type === 'demo_expired';
                          const isDemoAccessed = n.type === 'demo_accessed';
                          const isDemoAlert =
                            isExpiring || isExpired || isDemoAccessed || isApprovalAlert;
                          const expLabel = n.expiresAt
                            ? new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
                                timeZone: 'Asia/Jakarta',
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false,
                              }).format(new Date(n.expiresAt)) + ' WIB'
                            : '';

                          return (
                            <div
                              key={n.id}
                              className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                                !n.read ? 'bg-[#F0F7FF]/70' : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-xs text-[#171E24] truncate">
                                  {n.title}
                                </span>
                                <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                                  {new Date(n.createdAt).toLocaleTimeString(
                                    lang === 'id' ? 'id-ID' : 'en-US',
                                    {
                                      timeZone: 'Asia/Jakarta',
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    }
                                  )}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                                {n.message}
                              </p>
                              {isDemoAlert && (
                                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                                  {n.demoName && (
                                    <span className="font-medium text-[#171E24]">{n.demoName}</span>
                                  )}
                                  {n.whatsapp && <span className="font-mono">{n.whatsapp}</span>}
                                  {expLabel && (
                                    <span
                                      className={
                                        isExpired
                                          ? 'text-red-600 font-semibold'
                                          : 'text-amber-700 font-semibold'
                                      }
                                    >
                                      {bi('Berakhir:', 'Exp:')} {expLabel}
                                    </span>
                                  )}
                                </div>
                              )}
                              <div className="mt-2 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotifDropdownOpen(false);
                                    if (n.linkUrl) {
                                      if (onNotificationClick)
                                        onNotificationClick({ ...n, leadId: undefined });
                                      onNavigate(n.linkUrl);
                                    } else if (isApprovalAlert) {
                                      if (onNotificationClick)
                                        onNotificationClick({ ...n, leadId: undefined });
                                      onNavigate('/admin/demo-approvals');
                                    } else if (isDemoAlert) {
                                      if (onNotificationClick)
                                        onNotificationClick({ ...n, leadId: undefined });
                                      onNavigate('/admin/demo-leads');
                                    } else if (onNotificationClick) {
                                      onNotificationClick(n);
                                    } else if (n.leadId) {
                                      onNavigate(`/admin/leads/${n.leadId}`);
                                    }
                                  }}
                                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                                    isPendingApproval || isExpiring || isExpired || n.priority === 'critical' || n.priority === 'high'
                                      ? 'bg-[#2F70F2] text-white hover:bg-[#255ED4]'
                                      : 'bg-slate-100 text-[#171E24] hover:bg-slate-200'
                                  }`}
                                >
                                  {isPendingApproval
                                    ? bi('Tinjau Pengajuan Demo', 'Review Demo Request')
                                    : isExpiring || isExpired
                                    ? bi('Tindak Lanjuti', 'Follow Up')
                                    : bi('Lihat Detail', 'View Details')}
                                </button>
                                {isDemoAlert && n.whatsapp && (
                                  <a
                                    href={`https://wa.me/${(n.whatsapp || '')
                                      .replace(/\D/g, '')
                                      .replace(/^0/, '62')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                  >
                                    WhatsApp
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {onLockout && (
              <button
                type="button"
                onClick={() => setConfirmLockoutOpen(true)}
                aria-label={bi('Kunci Sesi', 'Lockout')}
                data-testid="admin-lockout-btn"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  lock
                </span>
                <span className="hidden sm:inline">{bi('Kunci', 'Lockout')}</span>
              </button>
            )}

            {hasAdminPermission(adminUser, 'crm.manage') && (
              <button
                type="button"
                onClick={() => onNavigate('/admin/leads/new')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  person_add
                </span>
                <span className="hidden sm:inline">{bi('Prospek Baru', 'New Lead')}</span>
              </button>
            )}
          </div>
        </header>

        {/* Page Content */}
        <div className="p-4 sm:p-6 lg:p-8 flex-1 min-w-0">{children}</div>
      </main>

      {/* Manual Lockout Confirmation Dialog */}
      {confirmLockoutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#171E24]/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lockout-dialog-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-2xl">lock</span>
                </div>
                <div className="min-w-0 space-y-1">
                  <h3
                    id="lockout-dialog-title"
                    className="font-heading font-bold text-base text-[#171E24]"
                  >
                    {bi('Kunci Dashboard Admin', 'Lockout Admin Dashboard')}
                  </h3>
                  <p className="text-sm font-medium text-[#171E24]">
                    {bi(
                      'Apakah Anda yakin ingin mengunci Dashboard Admin?',
                      'Are you sure you want to lock the Admin Dashboard?'
                    )}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {bi(
                      'Sesi administrator aktif akan diakhiri dan Anda harus memasukkan kembali email serta kata sandi untuk membuka dashboard.',
                      'Your active administrator session will end and you will need to re-enter your email and password to unlock the dashboard.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={lockoutSubmitting}
                  onClick={() => setConfirmLockoutOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {bi('Batal', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={lockoutSubmitting}
                  onClick={handleConfirmLockout}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-base">
                    {lockoutSubmitting ? 'progress_activity' : 'lock'}
                  </span>
                  <span>
                    {lockoutSubmitting
                      ? bi('Mengunci...', 'Locking...')
                      : bi('Ya, Kunci Dashboard', 'Yes, Lock Dashboard')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
