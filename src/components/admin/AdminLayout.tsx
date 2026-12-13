import React, { useEffect, useState } from 'react';
import type { AdminNotification } from '../../types';
import type { AdminUserInfo } from '../../lib/adminAuthClient';

interface BreadcrumbItem {
  label: string;
  path: string;
}

export type AdminPrimarySection =
  | 'overview'
  | 'leads-sales'
  | 'projects'
  | 'finance'
  | 'website-demo'
  | 'settings';

interface AdminLayoutProps {
  currentView: AdminPrimarySection | string;
  breadcrumbs: BreadcrumbItem[];
  onNavigate: (path: string) => void;
  logoVersion: number;
  adminUser?: AdminUserInfo | null;
  onLogout?: () => void;
  notifications?: AdminNotification[];
  unreadCount?: number;
  pendingDemoApprovalsCount?: number;
  onMarkAllRead?: () => void;
  onNotificationClick?: (notif: AdminNotification) => void;
  children: React.ReactNode;
}

interface SidebarNavItem {
  id: AdminPrimarySection;
  label: string;
  icon: string;
  path: string;
  counter?: number;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  currentView,
  breadcrumbs,
  onNavigate,
  logoVersion,
  adminUser,
  onLogout,
  notifications = [],
  unreadCount = 0,
  pendingDemoApprovalsCount = 0,
  onMarkAllRead,
  onNotificationClick,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen]);

  // Exactly 6 primary business-oriented admin menus
  const navItems: SidebarNavItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: 'space_dashboard',
      path: '/admin/dashboard',
    },
    {
      id: 'leads-sales',
      label: 'Leads & Sales',
      icon: 'groups',
      path: '/admin/leads',
      counter: pendingDemoApprovalsCount > 0 ? pendingDemoApprovalsCount : unreadCount,
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: 'rocket_launch',
      path: '/admin/projects',
    },
    {
      id: 'finance',
      label: 'Finance',
      icon: 'receipt_long',
      path: '/admin/finance',
    },
    {
      id: 'website-demo',
      label: 'Website & Demo',
      icon: 'web',
      path: '/admin/website-demo',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'settings',
      path: '/admin/settings',
    },
  ];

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
              src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
              alt="Smart Tech Digital Indonesia"
              className="w-full h-full object-contain select-none"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
              }}
            />
          </div>
          <div className="min-w-0">
            <span className="font-heading font-bold text-base tracking-tight text-white block truncate leading-tight">
              Smart Tech
            </span>
            <span className="text-[11px] text-slate-400 block truncate">
              Control Center
            </span>
          </div>
        </button>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup navigasi admin"
            className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        )}
      </div>

      {/* Primary 6-Menu Navigation */}
      <nav aria-label="Menu Utama Admin" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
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
              className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm transition-colors text-left cursor-pointer ${
                isActive
                  ? 'bg-[#2F70F2] text-white font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/8 font-medium'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  className={`material-symbols-outlined text-[20px] shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="truncate whitespace-nowrap">{item.label}</span>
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
      </nav>

      {/* Compact Sidebar Footer */}
      <div className="p-3 border-t border-white/10 space-y-1.5 bg-[#11171C]">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/portal');
          }}
          className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors text-left cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-slate-400" aria-hidden="true">
            lock_open
          </span>
          <span className="truncate">Client Portal</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            onNavigate('/');
          }}
          className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/8 transition-colors text-left cursor-pointer"
        >
          <span className="material-symbols-outlined text-base text-slate-400" aria-hidden="true">
            open_in_new
          </span>
          <span className="truncate">Website Publik</span>
        </button>

        <div className="pt-2 mt-1 border-t border-white/10 flex items-center justify-between gap-2 px-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#2F70F2] flex items-center justify-center text-white font-heading font-bold text-xs shrink-0">
              {initials}
            </div>
            <div className="min-w-0 text-left">
              <p className="text-xs font-semibold text-white truncate">
                {adminUser?.name || 'Administrator'}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {adminUser?.email || 'admin@smarttech.id'}
              </p>
            </div>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title="Keluar dari Admin"
              aria-label="Keluar dari Admin"
              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-lg">logout</span>
            </button>
          )}
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] flex flex-col md:flex-row antialiased font-body">
      {/* Mobile Sticky Header */}
      <div className="md:hidden bg-[#171E24] text-white px-4 py-2.5 safe-top flex items-center justify-between gap-3 border-b border-white/10 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-[#172554] ring-1 ring-white/15 p-1.5 shrink-0">
            <img
              src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
              alt="Smart Tech"
              className="h-full w-full object-contain select-none"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
              }}
            />
          </span>
          <div className="min-w-0">
            <span className="font-heading font-bold text-sm tracking-tight block truncate leading-tight">
              Smart Tech
            </span>
            <span className="text-[11px] text-slate-400 block truncate">
              {breadcrumbs[breadcrumbs.length - 1]?.label || 'Overview'}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((prev) => !prev)}
          aria-label={sidebarOpen ? 'Tutup menu admin' : 'Buka menu admin'}
          aria-expanded={sidebarOpen}
          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
        >
          <span className="material-symbols-outlined text-2xl">
            {sidebarOpen ? 'close' : 'menu'}
          </span>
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

      {/* Desktop Fixed Sidebar (6 Core Items) */}
      <aside className="hidden md:flex flex-col w-64 bg-[#171E24] text-white shrink-0 border-r border-slate-800/80 sticky top-0 h-screen z-20">
        {renderSidebarContent(false)}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#F0F7FF]">
        {/* Sticky Topbar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-[61px] md:top-0 z-10">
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
                    <span className="text-slate-300 shrink-0" aria-hidden="true">
                      /
                    </span>
                  </>
                )}
              </React.Fragment>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {/* Notification Center (Instead of Separate Sidebar Menu) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifDropdownOpen((prev) => !prev)}
                className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-slate-200 bg-white hover:bg-[#F0F7FF] text-slate-600 hover:text-[#171E24] transition-colors cursor-pointer"
                aria-label="Notification Center"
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
                          Notification Center
                        </h4>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {unreadCount} belum dibaca
                        </span>
                      </div>
                      {unreadCount > 0 && onMarkAllRead && (
                        <button
                          type="button"
                          onClick={() => onMarkAllRead()}
                          className="text-[11px] font-semibold text-[#2F70F2] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Tandai dibaca
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          Tidak ada notifikasi baru.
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
                            ? new Intl.DateTimeFormat('id-ID', {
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
                                  {new Date(n.createdAt).toLocaleTimeString('id-ID', {
                                    timeZone: 'Asia/Jakarta',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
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
                                      Exp: {expLabel}
                                    </span>
                                  )}
                                </div>
                              )}
                              <div className="mt-2 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNotifDropdownOpen(false);
                                    if (isApprovalAlert) {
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
                                    isPendingApproval || isExpiring || isExpired
                                      ? 'bg-[#2F70F2] text-white hover:bg-[#255ED4]'
                                      : 'bg-slate-100 text-[#171E24] hover:bg-slate-200'
                                  }`}
                                >
                                  {isPendingApproval
                                    ? 'Review Demo Request'
                                    : isExpiring || isExpired
                                    ? 'Follow Up'
                                    : 'Lihat Detail'}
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

            <button
              type="button"
              onClick={() => onNavigate('/admin/leads/new')}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                person_add
              </span>
              <span className="hidden sm:inline">Lead Baru</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-4 sm:p-6 lg:p-8 flex-1 min-w-0">{children}</div>
      </main>
    </div>
  );
};
