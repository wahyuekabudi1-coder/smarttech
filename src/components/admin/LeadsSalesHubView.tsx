import React from 'react';
import { LeadsView } from './LeadsView';
import { DemoApprovalRequestsView } from './DemoApprovalRequestsView';
import { DemoLeadsView } from './DemoLeadsView';
import { ProposalsView } from './ProposalsView';
import { ConsultationsView } from './ConsultationsView';
import { ClientsView } from './ClientsView';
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

const TABS: Array<{
  id: LeadsSalesTab;
  label: string;
  labelId: string;
  path: string;
}> = [
  { id: 'all-leads', label: 'All Leads', labelId: 'Semua Prospek', path: '/admin/leads' },
  { id: 'new-leads', label: 'New Leads', labelId: 'Prospek Baru', path: '/admin/leads?filter=new' },
  { id: 'followup', label: 'Follow-up', labelId: 'Tindak Lanjut', path: '/admin/leads?filter=followup' },
  { id: 'demo-requests', label: 'Demo Requests', labelId: 'Pengajuan Demo', path: '/admin/demo-approvals' },
  { id: 'proposals', label: 'Proposals', labelId: 'Proposal', path: '/admin/proposals' },
  { id: 'pipeline', label: 'Sales Pipeline', labelId: 'Pipeline Penjualan', path: '/admin/demo-leads' },
  { id: 'consultations', label: 'Consultations', labelId: 'Konsultasi', path: '/admin/consultations' },
  { id: 'clients', label: 'Clients', labelId: 'Klien', path: '/admin/clients' },
];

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
      {/* Unified Leads & Sales Header + Single-Line Scrollable Tab Bar */}
      <div className="space-y-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Prospek & Penjualan', 'Leads & Sales')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Kelola calon pelanggan, persetujuan demo 168 jam, proposal penawaran, pipeline penjualan, hingga konversi klien dalam satu tempat.',
              'Manage prospects, 168-hour demo approvals, proposals, sales pipeline, and client conversions in one place.'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={bi('Submenu Prospek & Penjualan', 'Leads & Sales Submenu')}
          className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto no-scrollbar"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const showCount = tab.id === 'demo-requests' && pendingDemoApprovalsCount > 0;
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
                {showCount && (
                  <span
                    className={`font-mono tabular-nums text-[11px] font-bold ${
                      isActive ? 'text-white/95' : 'text-amber-700'
                    }`}
                  >
                    ({pendingDemoApprovalsCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Submodule Content */}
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
    </div>
  );
};
