import React, { Suspense, useEffect, useState } from 'react';
import type { PortfolioMediaOverride } from '../../types';
import { useLanguage } from '../../i18n';

export type WebsiteDemoTab = 'catalog' | 'approvals' | 'access-168h' | 'public-content';

interface WebsiteDemoHubViewProps {
  initialTab?: WebsiteDemoTab;
  onNavigate: (path: string) => void;
  onPortfolioUpdated?: (portfolioImages: Record<string, PortfolioMediaOverride>) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onStatusChanged?: () => void;
}

const DemoManagementView = React.lazy(() =>
  import('./DemoManagementView').then((m) => ({ default: m.DemoManagementView }))
);
const DemoApprovalRequestsView = React.lazy(() =>
  import('./DemoApprovalRequestsView').then((m) => ({ default: m.DemoApprovalRequestsView }))
);
const DemoLeadsView = React.lazy(() =>
  import('./DemoLeadsView').then((m) => ({ default: m.DemoLeadsView }))
);
const SettingsView = React.lazy(() =>
  import('./SettingsView').then((m) => ({ default: m.SettingsView }))
);

const TabFallback = () => (
  <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500 animate-pulse">
    Memuat data demo produk...
  </div>
);

export const WebsiteDemoHubView: React.FC<WebsiteDemoHubViewProps> = ({
  initialTab = 'catalog',
  onNavigate,
  onPortfolioUpdated,
  onToast,
  onStatusChanged,
}) => {
  const { bi } = useLanguage();
  const [activeTab, setActiveTab] = useState<WebsiteDemoTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Unified Demo Produk hub — public website content moved to Pengaturan
  const tabs: Array<{ id: WebsiteDemoTab; label: string }> = [
    { id: 'catalog', label: bi('Daftar Demo', 'Demo Catalog') },
    { id: 'approvals', label: bi('Permintaan & Kode Akses', 'Requests & Access Codes') },
    { id: 'access-168h', label: bi('Masa Berlaku & Riwayat', 'Access Window & History') },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Demo Produk', 'Product Demos')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Satu tempat untuk katalog produk demo, persetujuan permintaan customer, kode akses, dan masa berlaku.',
              'One place for demo product catalog, customer request approvals, access codes, and expiry tracking.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/admin/settings?mode=public-content')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] transition-colors cursor-pointer whitespace-nowrap"
          >
            {bi('Atur Harga & Konten Web', 'Edit Pricing & Web Content')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/demos')}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#171E24] hover:bg-[#2F70F2] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            {bi('Lihat Halaman Demo', 'View Public Demos')}
          </button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label={bi('Submenu Demo Produk', 'Product Demos Submenu')}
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
              onClick={() => setActiveTab(tab.id)}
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

      <Suspense fallback={<TabFallback />}>
        {activeTab === 'catalog' && (
          <DemoManagementView
            onNavigate={onNavigate}
            showToast={(msg, type = 'success') =>
              onToast(
                type === 'error' ? bi('Perhatian', 'Notice') : bi('Berhasil', 'Success'),
                msg,
                type
              )
            }
          />
        )}

        {activeTab === 'approvals' && (
          <DemoApprovalRequestsView
            onNavigate={onNavigate}
            showToast={(msg, type = 'success') =>
              onToast(
                type === 'error' ? bi('Perhatian', 'Notice') : bi('Berhasil', 'Success'),
                msg,
                type
              )
            }
            onStatusChanged={onStatusChanged}
          />
        )}

        {activeTab === 'access-168h' && (
          <DemoLeadsView
            onNavigate={onNavigate}
            showToast={(msg, type = 'success') =>
              onToast(
                type === 'error' ? bi('Perhatian', 'Notice') : bi('Berhasil', 'Success'),
                msg,
                type
              )
            }
          />
        )}

        {activeTab === 'public-content' && (
          <SettingsView
            sectionMode="public-content"
            onPortfolioUpdated={onPortfolioUpdated}
            onNavigate={onNavigate}
            onToast={onToast}
          />
        )}
      </Suspense>
    </div>
  );
};
