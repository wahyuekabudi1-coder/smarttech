import React, { useState } from 'react';
import { DemoManagementView } from './DemoManagementView';
import { DemoLeadsView } from './DemoLeadsView';
import { SettingsView } from './SettingsView';

import type { PortfolioMediaOverride } from '../../types';

export type WebsiteDemoTab = 'catalog' | 'access-168h' | 'public-content';

interface WebsiteDemoHubViewProps {
  initialTab?: WebsiteDemoTab;
  onNavigate: (path: string) => void;
  onPortfolioUpdated?: (portfolioImages: Record<string, PortfolioMediaOverride>) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const WebsiteDemoHubView: React.FC<WebsiteDemoHubViewProps> = ({
  initialTab = 'catalog',
  onNavigate,
  onPortfolioUpdated,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<WebsiteDemoTab>(initialTab);

  const tabs: Array<{ id: WebsiteDemoTab; label: string }> = [
    { id: 'catalog', label: 'Demo Website & Aplikasi' },
    { id: 'access-168h', label: 'Demo Access & 168 Jam' },
    { id: 'public-content', label: 'Layanan, Harga & Konten Publik' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            Website &amp; Demo
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Kelola katalog demo website &amp; aplikasi mobile, status aktif/nonaktif, masa akses 168 jam, serta layanan &amp; harga publik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/admin/demo-approvals')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] transition-colors cursor-pointer whitespace-nowrap"
          >
            Antrean Persetujuan Demo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/demos')}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#171E24] hover:bg-[#2F70F2] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            Lihat Showcase Publik
          </button>
        </div>
      </div>

      {/* Submenu Tabs */}
      <div
        role="tablist"
        aria-label="Submenu Website & Demo"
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

      {activeTab === 'catalog' && (
        <DemoManagementView
          onNavigate={onNavigate}
          showToast={(msg, type = 'success') =>
            onToast(type === 'error' ? 'Perhatian' : 'Berhasil', msg, type)
          }
        />
      )}

      {activeTab === 'access-168h' && (
        <DemoLeadsView
          onNavigate={onNavigate}
          showToast={(msg, type = 'success') =>
            onToast(type === 'error' ? 'Perhatian' : 'Berhasil', msg, type)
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
    </div>
  );
};
