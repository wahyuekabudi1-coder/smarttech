import React, { Suspense } from 'react';
import { Shield } from 'lucide-react';
import type { AdminUserInfo } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

export type SystemHubTab = 'health' | 'activity' | 'audit' | 'support' | 'notifications';

interface SystemHubViewProps {
  activeTab: SystemHubTab;
  adminUser?: AdminUserInfo | null;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onNotificationsUpdated?: () => void;
}

// Lazy-load each technical module so non-active tabs cost zero initial bundle/API overhead
const SystemHealthView = React.lazy(() =>
  import('./SystemHealthView').then((m) => ({ default: m.SystemHealthView }))
);
const ActivityMonitorView = React.lazy(() =>
  import('./ActivityMonitorView').then((m) => ({ default: m.ActivityMonitorView }))
);
const AuditLogsView = React.lazy(() =>
  import('./AuditLogsView').then((m) => ({ default: m.AuditLogsView }))
);
const SupportCenterView = React.lazy(() =>
  import('./SupportCenterView').then((m) => ({ default: m.SupportCenterView }))
);
const NotificationCenterView = React.lazy(() =>
  import('./NotificationCenterView').then((m) => ({ default: m.NotificationCenterView }))
);

const TabLoadingFallback = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 animate-pulse">
    Memuat modul sistem...
  </div>
);

export const SystemHubView: React.FC<SystemHubViewProps> = ({
  activeTab,
  adminUser,
  onNavigate,
  onToast,
  onNotificationsUpdated,
}) => {
  const { bi } = useLanguage();

  const tabs: Array<{ id: SystemHubTab; label: string; path: string }> = [
    { id: 'health', label: bi('Kesehatan Sistem', 'System Health'), path: '/admin/system-health' },
    { id: 'activity', label: bi('Aktivitas', 'Activity Log'), path: '/admin/activity' },
    { id: 'audit', label: bi('Audit Log', 'Audit Log'), path: '/admin/audit-logs' },
    { id: 'support', label: bi('Bantuan', 'Support'), path: '/admin/support' },
    { id: 'notifications', label: bi('Notifikasi', 'Notifications'), path: '/admin/notifications' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="space-y-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-bold text-[#172554] mb-1">
            <Shield className="w-3.5 h-3.5 text-[#2F70F2]" aria-hidden="true" />
            <span>{bi('Khusus Super Admin', 'Super Admin Only')}</span>
          </div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Sistem & Pemantauan', 'System & Monitoring')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Kesehatan API & database, riwayat aktivitas, audit log, dan pusat notifikasi teknis.',
              'API & database health, activity logs, audit trail, and technical notifications.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={bi('Submenu Sistem', 'System Submenu')}
          className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto max-w-full"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onNavigate(tab.path)}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#2F70F2] text-white'
                    : 'text-slate-600 hover:text-[#171E24] hover:bg-[#F0F7FF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <Suspense fallback={<TabLoadingFallback />}>
        {activeTab === 'health' && (
          <SystemHealthView adminUser={adminUser} onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'activity' && (
          <ActivityMonitorView adminUser={adminUser} onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'audit' && (
          <AuditLogsView adminUser={adminUser} onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'support' && (
          <SupportCenterView adminUser={adminUser} onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'notifications' && (
          <NotificationCenterView
            adminUser={adminUser}
            onNavigate={onNavigate}
            onToast={onToast}
            onNotificationsUpdated={onNotificationsUpdated}
          />
        )}
      </Suspense>
    </div>
  );
};
