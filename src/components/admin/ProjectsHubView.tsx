import React, { Suspense } from 'react';
import type { AdminUserInfo } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

export type ProjectsHubTab = 'projects' | 'monitor' | 'documents' | 'clients';

interface ProjectsHubViewProps {
  activeTab: ProjectsHubTab;
  adminUser?: AdminUserInfo | null;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const ProjectsView = React.lazy(() =>
  import('./ProjectsView').then((m) => ({ default: m.ProjectsView }))
);
const ProjectMonitorView = React.lazy(() =>
  import('./ProjectMonitorView').then((m) => ({ default: m.ProjectMonitorView }))
);
const DocumentsView = React.lazy(() =>
  import('./DocumentsView').then((m) => ({ default: m.DocumentsView }))
);
const ClientsView = React.lazy(() =>
  import('./ClientsView').then((m) => ({ default: m.ClientsView }))
);

const TabFallback = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 animate-pulse">
    Memuat data pekerjaan...
  </div>
);

export const ProjectsHubView: React.FC<ProjectsHubViewProps> = ({
  activeTab,
  adminUser,
  onNavigate,
  onToast,
}) => {
  const { bi } = useLanguage();
  // Unified Pekerjaan tabs — removed duplicate "Klien Proyek" tab (clients live under Pelanggan)
  const tabs: Array<{ id: ProjectsHubTab; label: string; path: string }> = [
    { id: 'projects', label: bi('Daftar Proyek', 'Project List'), path: '/admin/projects' },
    { id: 'monitor', label: bi('Pantau Progres', 'Progress Monitor'), path: '/admin/projects/monitor' },
    { id: 'documents', label: bi('Dokumen', 'Documents'), path: '/admin/documents' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Pekerjaan', 'Work')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Kelola daftar proyek, progres pengerjaan, penanggung jawab, tenggat waktu, dan dokumen.',
              'Manage projects, delivery progress, assignees, deadlines, and documents.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={bi('Submenu Pekerjaan', 'Work Submenu')}
          className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto self-start sm:self-auto"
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

      <Suspense fallback={<TabFallback />}>
        {activeTab === 'projects' && (
          <ProjectsView
            mode="list"
            onNavigate={onNavigate}
            onToast={(title, msg) => onToast(title, msg, 'success')}
          />
        )}
        {activeTab === 'monitor' && (
          <ProjectMonitorView adminUser={adminUser} onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'documents' && (
          <DocumentsView onToast={(title, msg) => onToast(title, msg, 'success')} />
        )}
        {activeTab === 'clients' && (
          <ClientsView
            mode="list"
            onNavigate={onNavigate}
            onToast={(title, msg) => onToast(title, msg, 'success')}
          />
        )}
      </Suspense>
    </div>
  );
};
