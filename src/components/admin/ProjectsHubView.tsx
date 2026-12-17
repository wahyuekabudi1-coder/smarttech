import React from 'react';
import { ProjectsView } from './ProjectsView';
import { DocumentsView } from './DocumentsView';
import { ClientsView } from './ClientsView';
import { useLanguage } from '../../i18n';

export type ProjectsHubTab = 'projects' | 'documents' | 'clients';

interface ProjectsHubViewProps {
  activeTab: ProjectsHubTab;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const ProjectsHubView: React.FC<ProjectsHubViewProps> = ({
  activeTab,
  onNavigate,
  onToast,
}) => {
  const { bi } = useLanguage();
  const tabs: Array<{ id: ProjectsHubTab; label: string; path: string }> = [
    { id: 'projects', label: bi('Daftar Proyek', 'Project List'), path: '/admin/projects' },
    { id: 'documents', label: bi('Dokumen Proyek', 'Project Documents'), path: '/admin/documents' },
    { id: 'clients', label: bi('Klien Proyek', 'Project Clients'), path: '/admin/projects/clients' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Manajemen Proyek', 'Projects')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Pantau progres pengerjaan, status penyelesaian, tenggat waktu, dokumen terkait, dan informasi klien.',
              'Track project progress, delivery status, deadlines, related documents, and client details.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div
            role="tablist"
            aria-label={bi('Submenu Proyek', 'Projects Submenu')}
            className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto"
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
          <button
            type="button"
            onClick={() => onNavigate('/admin/projects/monitor')}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#172554] hover:bg-[#1e3a8a] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {bi('Monitor Proyek', 'Project Monitor')}
          </button>
        </div>
      </div>

      {activeTab === 'projects' && (
        <ProjectsView
          mode="list"
          onNavigate={onNavigate}
          onToast={(title, msg) => onToast(title, msg, 'success')}
        />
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
    </div>
  );
};
