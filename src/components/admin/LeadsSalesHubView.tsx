import React, { Suspense } from 'react';
import { useLanguage } from '../../i18n';

export type LeadsSalesTab =
  | 'all-leads'
  | 'new-leads'
  | 'followup'
  | 'demo-requests'
  | 'demo-codes'
  | 'marketing-referral'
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

const LeadsView = React.lazy(() =>
  import('./LeadsView').then((m) => ({ default: m.LeadsView }))
);
const DemoApprovalRequestsView = React.lazy(() =>
  import('./DemoApprovalRequestsView').then((m) => ({ default: m.DemoApprovalRequestsView }))
);
const DemoCodesView = React.lazy(() =>
  import('./DemoCodesView').then((m) => ({ default: m.DemoCodesView }))
);
const MarketingHubView = React.lazy(() =>
  import('./MarketingHubView').then((m) => ({ default: m.MarketingHubView }))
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
  { id: 'demo-requests', label: 'Demo Requests', labelId: 'Demo Requests', path: '/admin/demo-approvals' },
  { id: 'all-leads', label: 'Leads', labelId: 'Leads', path: '/admin/leads' },
  { id: 'demo-codes', label: 'Demo Codes', labelId: 'Demo Codes', path: '/admin/demo-codes' },
  { id: 'marketing-referral', label: 'Marketing Referral', labelId: 'Marketing Referral', path: '/admin/marketing' },
  { id: 'clients', label: 'Customers', labelId: 'Customers', path: '/admin/clients' },
];

const TabFallback = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 animate-pulse">
    Memuat data...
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
  const isLeadsTab =
    activeTab === 'all-leads' || activeTab === 'new-leads' || activeTab === 'followup';

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('CRM & Sales Management', 'CRM & Sales Management')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Satu alur terpadu: Request Demo, Leads, Kode Demo, Marketing Referral, dan Customers.',
              'One unified flow: Demo Requests, Leads, Demo Codes, Marketing Referral, and Customers.'
            )}
          </p>
        </div>

        <div className="overflow-x-auto pb-1">
          <div
            role="tablist"
            aria-label={bi('Menu CRM & Sales Management', 'CRM & Sales Management Tabs')}
            className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl min-w-max"
          >
            {TABS.map((tab) => {
              const isActive =
                tab.id === 'all-leads' ? isLeadsTab : activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onNavigate(tab.path)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-[#2F70F2] text-white'
                      : 'text-slate-600 hover:text-[#171E24] hover:bg-[#F0F7FF]'
                  }`}
                >
                  <span>{bi(tab.labelId, tab.label)}</span>
                  {tab.id === 'demo-requests' && pendingDemoApprovalsCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                        isActive ? 'bg-white/20 text-white' : 'bg-blue-100 text-[#2F70F2]'
                      }`}
                    >
                      {pendingDemoApprovalsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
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
        {activeTab === 'demo-codes' && (
          <DemoCodesView onNavigate={onNavigate} onToast={onToast} />
        )}
        {activeTab === 'marketing-referral' && (
          <MarketingHubView onNavigate={onNavigate} onToast={onToast} />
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
