import React, { useState } from 'react';
import type { AdminNotification } from '../../types';
import type { AdminUserInfo } from '../../lib/adminAuthClient';

interface BreadcrumbItem {
  label: string;
  path: string;
}

interface AdminLayoutProps {
  currentView: string;
  breadcrumbs: BreadcrumbItem[];
  onNavigate: (path: string) => void;
  logoVersion: number;
  adminUser?: AdminUserInfo | null;
  onLogout?: () => void;
  notifications?: AdminNotification[];
  unreadCount?: number;
  onMarkAllRead?: () => void;
  onNotificationClick?: (notif: AdminNotification) => void;
  children: React.ReactNode;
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
  onMarkAllRead,
  onNotificationClick,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', path: '/admin/dashboard' },
    { id: 'leads', label: 'Leads', icon: 'person_search', path: '/admin/leads', badge: unreadCount },
    { id: 'consultations', label: 'Permintaan Konsultasi', icon: 'contact_support', path: '/admin/consultations' },
    { id: 'clients', label: 'Calon Klien & Klien', icon: 'groups', path: '/admin/clients' },
    { id: 'proposals', label: 'Proposal & Penawaran', icon: 'description', path: '/admin/proposals' },
    { id: 'projects', label: 'Proyek', icon: 'rocket_launch', path: '/admin/projects' },
    { id: 'invoices', label: 'Tagihan & Pembayaran', icon: 'receipt_long', path: '/admin/invoices' },
    { id: 'calendar', label: 'Jadwal', icon: 'calendar_today', path: '/admin/calendar' },
    { id: 'documents', label: 'Dokumen', icon: 'folder_open', path: '/admin/documents' },
    { id: 'reports', label: 'Laporan', icon: 'bar_chart', path: '/admin/reports' },
    { id: 'settings', label: 'Pengaturan', icon: 'settings', path: '/admin/settings' },
  ];

  const initials = (adminUser?.name || 'ST')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-ice text-slate-800 flex flex-col md:flex-row antialiased font-body">
      {/* Mobile Header */}
      <div className="md:hidden bg-navy text-white p-4 flex items-center justify-between border-b border-blue-900 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <img
            src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
            alt="Smart Tech"
            className="h-8 w-auto object-contain"
            onError={(e) => {
              (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
            }}
          />
          <div>
            <span className="font-bold text-base tracking-tight">Smart Tech</span>
            <span className="text-[10px] text-blue-soft block font-mono">ADMIN SYSTEM</span>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
        >
          <span className="material-symbols-outlined text-2xl">
            {sidebarOpen ? 'close' : 'menu'}
          </span>
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'flex' : 'hidden'
        } md:flex flex-col w-full md:w-64 bg-navy text-white shrink-0 border-r border-blue-950 min-h-screen sticky top-0 h-screen z-20`}
      >
        {/* Brand */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center p-1.5 shrink-0">
              <img
                src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
                alt="Smart Tech Logo"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
                }}
              />
            </div>
            <div>
              <h1 className="font-heading font-extrabold text-lg tracking-tight text-white leading-tight">
                Smart Tech
              </h1>
              <span className="font-mono text-[10px] text-blue-soft font-semibold uppercase tracking-wider">
                Admin Workspace
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = currentView.startsWith(item.id);
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSidebarOpen(false);
                  onNavigate(item.path);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm transition-all text-left cursor-pointer ${
                  isActive
                    ? 'bg-blue text-white shadow-sm font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/10 font-medium'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="material-symbols-outlined text-lg shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge && item.badge > 0 ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-400 text-navy shrink-0">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-white/10 space-y-2 bg-[#0f172a]">
          <button
            onClick={() => onNavigate('/portal')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-blue-soft hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">lock_open</span>
            <span>Buka Client Portal</span>
          </button>
          <button
            onClick={() => onNavigate('/')}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">open_in_new</span>
            <span>Lihat Website Publik</span>
          </button>
          <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 px-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-blue flex items-center justify-center text-white font-bold text-xs shrink-0">
                {initials}
              </div>
              <div className="truncate text-left">
                <p className="text-xs font-bold text-white truncate">
                  {adminUser?.name || 'Administrator'}
                </p>
                <p className="text-[10px] text-blue-soft truncate">
                  {adminUser?.email || 'admin@smarttech.id'}
                </p>
              </div>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Keluar dari Admin"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-base">logout</span>
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-ice">
        {/* Topbar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-xs">
          <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
            {breadcrumbs.map((c, i) => (
              <React.Fragment key={i}>
                {i === breadcrumbs.length - 1 ? (
                  <span className="text-slate-900 font-bold">{c.label}</span>
                ) : (
                  <>
                    <button
                      onClick={() => onNavigate(c.path)}
                      className="hover:text-blue transition-colors cursor-pointer"
                    >
                      {c.label}
                    </button>
                    <span className="text-slate-400">/</span>
                  </>
                )}
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {/* Internal Admin Notification Center */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifDropdownOpen((prev) => !prev)}
                className="relative p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-navy transition-colors cursor-pointer"
                aria-label="Notifikasi Lead Baru"
              >
                <span className="material-symbols-outlined text-xl block">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notifDropdownOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                    <div>
                      <h4 className="font-heading font-bold text-xs text-navy">
                        Notifikasi Lead &amp; Sistem
                      </h4>
                      <span className="text-[10px] text-slate-500 font-mono">
                        {unreadCount} belum dibaca
                      </span>
                    </div>
                    {unreadCount > 0 && onMarkAllRead && (
                      <button
                        type="button"
                        onClick={() => {
                          onMarkAllRead();
                        }}
                        className="text-[11px] font-semibold text-blue hover:underline cursor-pointer"
                      >
                        Tandai semua dibaca
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        Belum ada notifikasi baru.
                      </div>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifDropdownOpen(false);
                            if (onNotificationClick) {
                              onNotificationClick(n);
                            } else if (n.leadId) {
                              onNavigate(`/admin/leads/${n.leadId}`);
                            }
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 cursor-pointer ${
                            !n.read ? 'bg-blue-50/40' : ''
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                              !n.read ? 'bg-blue' : 'bg-slate-300'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-xs text-navy truncate">
                                {n.title}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400 shrink-0">
                                {new Date(n.createdAt).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                              {n.message}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => onNavigate('/admin/leads/new')}
              className="inline-flex items-center gap-1.5 bg-blue hover:bg-blue-hover text-white text-xs font-semibold px-3 py-2 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">person_add</span>
              <span className="hidden sm:inline">Lead Baru</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-6 md:p-8 flex-1">{children}</div>
      </main>
    </div>
  );
};
