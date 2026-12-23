import React, { Suspense } from 'react';
import { useLanguage } from '../../i18n';

export type LeadsSalesTab =
  | 'all-leads'
  | 'new-leads'
  | 'followup'
  | 'demo-requests'
  | 'proposals'
  | 'pipeline'
  | 'consultations'
  | 'clients';

interface LeadsSalesHubViewProps {
  activeTab: LeadsSalesTab;
  pendingDemoApprovalsCount?: number;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onStatusChanged?: () => void;
}

// Lazy-load each sub-view so opening Pelanggan only loads the active tab
const LeadsView = React.lazy(() =>
  import('./LeadsView').then((m) => ({ default: m.LeadsView }))
);
const DemoApprovalRequestsView = React.lazy(() =>
  import('./DemoApprovalRequestsView').then((m) => ({ default: m.DemoApprovalRequestsView }))
);
const DemoLeadsView = React.lazy(() =>
  import('./DemoLeadsView').then((m) => ({ default: m.DemoLeadsView }))
);
const ProposalsView = React.lazy(() =>
  import('./ProposalsView').then((m) => ({ default: m.ProposalsView }))
);
const ConsultationsView = React.lazy(() =>
  import('./ConsultationsView').then((m) => ({ default: m.ConsultationsView }))
);
const ClientsView = React.lazy(() =>
  import('./ClientsView').then((m) => ({ default: m.ClientsView }))
);

const TABS: Array<{
  id: LeadsSalesTab;
  label: string;
  labelId: string;
  path: string;
}> = [
  { id: 'all-leads', label: 'All', labelId: 'Semua', path: '/admin/leads' },
  { id: 'new-leads', label: 'New', labelId: 'Baru Masuk', path: '/admin/leads?filter=new' },
  { id: 'followup', label: 'Follow-Up', labelId: 'Perlu Dihubungi', path: '/admin/leads?filter=followup' },
  { id: 'consultations', label: 'Consultations', labelId: 'Konsultasi', path: '/admin/consultations' },
  { id: 'proposals', label: 'Proposals', labelId: 'Penawaran', path: '/admin/proposals' },
  { id: 'clients', label: 'Active Customers', labelId: 'Klien Aktif', path: '/admin/clients' },
];

const TabFallback = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 animate-pulse">
    Memuat data pelanggan...
  </div>
);

export const LeadsSalesHubView: React.FC<LeadsSalesHubViewProps> = ({
  activeTab,
  pendingDemoApprovalsCount = 0,
  onNavigate,
  onToast,
  onStatusChanged,
}) => {
  const { bi } = useLanguage();

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Pelanggan', 'Customers')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Satu tempat untuk mengelola prospek, konsultasi, penawaran, dan klien aktif.',
              'One place to manage prospects, consultations, proposals, and active customers.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/admin/demo-approvals')}
          className="self-start sm:self-auto min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] transition-colors cursor-pointer whitespace-nowrap"
        >
          {bi('Permintaan Demo', 'Demo Requests')}
          {pendingDemoApprovalsCount > 0 ? ` (${pendingDemoApprovalsCount})` : ''} &rarr;
        </button>
      </div>

      <div
        role="tablist"
        aria-label={bi('Submenu Pelanggan', 'Customers Submenu')}
        className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto max-w-full no-scrollbar"
      >
        {TABS.map((tab) => {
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
              {bi(tab.labelId, tab.label)}
            </button>
          );
        })}
      </div>

      <Suspense fallback={<TabFallback />}>
        {activeTab === 'all-leads' && (
          <LeadsView mode="list" preset="all" onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'new-leads' && (
          <LeadsView mode="list" preset="new" onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'followup' && (
          <LeadsView mode="list" preset="followup" onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'demo-requests' && (
          <DemoApprovalRequestsView
            onNavigate={onNavigate}
            showToast={(msg, type = 'success') =>
              onToast(
                type === 'error' ? bi('Perhatian', 'Attention') : bi('Berhasil', 'Success'),
                msg,
                type
              )
            }
            onStatusChanged={onStatusChanged}
          />
        )}
        {activeTab === 'proposals' && (
          <ProposalsView mode="list" onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'pipeline' && (
          <DemoLeadsView
            onNavigate={onNavigate}
            showToast={(msg, type = 'success') =>
              onToast(
                type === 'error' ? bi('Perhatian', 'Attention') : bi('Berhasil', 'Success'),
                msg,
                type
              )
            }
          />
        )}
        {activeTab === 'consultations' && (
          <ConsultationsView mode="list" onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'clients' && (
          <ClientsView mode="list" onNavigate={onNavigate} onToast={onToast} />
        )}
      </Suspense>
    </div>
  );
};
