import React, { useState } from 'react';
import {
  PortalQuickAccessPanel,
  type QuickAccessPortalType,
} from './PortalQuickAccessPanel';

interface FooterProps {
  onNavigate: (path: string) => void;
  logoVersion: number;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, logoVersion }) => {
  const [copyrightClicks, setCopyrightClicks] = useState<number>(0);
  const [quickPanelOpen, setQuickPanelOpen] = useState<boolean>(false);
  const [quickPortalTarget, setQuickPortalTarget] = useState<QuickAccessPortalType | null>(null);

  const handleCopyrightClick = () => {
    setCopyrightClicks((prev) => {
      const next = prev + 1;
      if (next >= 14) {
        setQuickPanelOpen(false);
        setQuickPortalTarget(null);
        return 0; // reset hitungan ke 0
      }
      if (next === 10) {
        setQuickPortalTarget(null);
        setQuickPanelOpen(true);
      }
      return next;
    });
  };

  const isPortalVisible = copyrightClicks >= 10 && copyrightClicks <= 13;

  const openQuickPortal = (portal: QuickAccessPortalType) => {
    setQuickPortalTarget(portal);
    setQuickPanelOpen(true);
  };

  const handleOpenPortalLogin = (portal: QuickAccessPortalType) => {
    if (portal === 'admin') {
      onNavigate('/admin/dashboard');
    } else {
      onNavigate('/portal');
    }
  };

  const handleAnchorLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    if (href === '/') {
      if (window.location.pathname === '/') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        onNavigate('/');
      }
      return;
    }
    if (href.startsWith('#')) {
      if (window.location.pathname === '/') {
        const el = document.querySelector(href);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      } else {
        onNavigate(`/${href}`);
      }
    } else {
      onNavigate(href);
    }
  };

  return (
    <footer className="bg-navy text-white pt-14 pb-10 border-t border-white/10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-white/10">
          {/* Column 1: Official Brand Name & Description */}
          <div className="lg:col-span-4 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-[#172554] ring-1 ring-white/15 flex items-center justify-center p-1.5 shrink-0">
                <img
                  src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
                  alt="Logo Smart Tech Digital Indonesia"
                  width="36"
                  height="36"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain block"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
                  }}
                />
              </div>
              <span className="font-heading font-bold text-base sm:text-lg text-white tracking-tight">
                Smart Tech Digital Indonesia
              </span>
            </div>
            <p className="text-slate-300 text-xs sm:text-sm max-w-xs leading-relaxed">
              Perusahaan teknologi yang menghadirkan Website Development, Mobile Application Development (Android &amp; iOS), serta Digital Marketing profesional untuk pertumbuhan bisnis di Indonesia.
            </p>
          </div>

          {/* Column 2: Navigasi (Mirrors Header Order) */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-slate-400">
              Navigasi
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              <li>
                <a href="/" onClick={(e) => handleAnchorLink(e, '/')} className="hover:text-white transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="/services/website-development" onClick={(e) => handleAnchorLink(e, '/services/website-development')} className="hover:text-white transition-colors">
                  Services
                </a>
              </li>
              <li>
                <a href="/pricing/website-development" onClick={(e) => handleAnchorLink(e, '/pricing/website-development')} className="hover:text-white transition-colors">
                  Pricing
                </a>
              </li>
              <li>
                <a href="/demos" onClick={(e) => handleAnchorLink(e, '/demos')} className="hover:text-white transition-colors">
                  Demo Website &amp; Aplikasi
                </a>
              </li>
              <li>
                <a href="/portfolio" onClick={(e) => handleAnchorLink(e, '/portfolio')} className="hover:text-white transition-colors">
                  Portfolio
                </a>
              </li>
              <li>
                <a href="/about" onClick={(e) => handleAnchorLink(e, '/about')} className="hover:text-white transition-colors">
                  About
                </a>
              </li>
              <li>
                <a href="/konsultasi" onClick={(e) => handleAnchorLink(e, '/konsultasi')} className="hover:text-white transition-colors">
                  Contact
                </a>
              </li>
              <li>
                <a href="/privacy" onClick={(e) => handleAnchorLink(e, '/privacy')} className="hover:text-white transition-colors">
                  Privacy Policy
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Layanan & Pricing */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-slate-400">
              Layanan &amp; Harga
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              <li>
                <a href="/services/website-development" onClick={(e) => handleAnchorLink(e, '/services/website-development')} className="hover:text-white transition-colors">
                  Website Development
                </a>
              </li>
              <li>
                <a href="/services/mobile-application-development" onClick={(e) => handleAnchorLink(e, '/services/mobile-application-development')} className="hover:text-white transition-colors">
                  Mobile Application Development
                </a>
              </li>
              <li>
                <a href="/services/digital-marketing" onClick={(e) => handleAnchorLink(e, '/services/digital-marketing')} className="hover:text-white transition-colors">
                  Digital Marketing
                </a>
              </li>
              <li>
                <a href="/pricing/website-development" onClick={(e) => handleAnchorLink(e, '/pricing/website-development')} className="hover:text-white transition-colors">
                  Website Development Pricing
                </a>
              </li>
              <li>
                <a href="/pricing/mobile-application-development" onClick={(e) => handleAnchorLink(e, '/pricing/mobile-application-development')} className="hover:text-white transition-colors">
                  Mobile Application Development Pricing
                </a>
              </li>
              <li>
                <a href="/pricing/digital-marketing" onClick={(e) => handleAnchorLink(e, '/pricing/digital-marketing')} className="hover:text-white transition-colors">
                  Digital Marketing Pricing
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Informasi Perusahaan & Conditional Hidden Portal */}
          <div className="lg:col-span-3 space-y-3">
            {isPortalVisible ? (
              <div
                id="hidden-portal-access"
                className="p-4 rounded-xl bg-white/5 border border-blue/40 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-blue-soft font-semibold">
                    Portal Quick Access
                  </span>
                  <span className="text-[10px] text-slate-300">
                    Klik {copyrightClicks}/13
                  </span>
                </div>
                <p className="text-slate-300 text-xs leading-relaxed">
                  Pilih portal untuk melihat informasi login atau masuk langsung. Klik copyright ke-14 untuk menyembunyikan.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    id="btn-portal-admin"
                    onClick={() => openQuickPortal('admin')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">admin_panel_settings</span>
                    <span>Admin Portal</span>
                  </button>
                  <button
                    type="button"
                    id="btn-portal-client"
                    onClick={() => openQuickPortal('client')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-sm">lock_open</span>
                    <span>Client Portal</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-slate-400">
                  Informasi Perusahaan
                </h4>
                <div className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                  <p className="font-medium text-white">Smart Tech Digital Indonesia</p>
                  <p className="leading-relaxed">
                    Malang, Jawa Timur, Indonesia
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-blue-soft text-base" aria-hidden="true">
                      mail
                    </span>
                    <a
                      href="mailto:halo@smarttech.id"
                      className="hover:text-white transition-colors font-mono text-xs sm:text-sm"
                    >
                      halo@smarttech.id
                    </a>
                  </div>
                  <div className="pt-1">
                    <a
                      href="/konsultasi"
                      onClick={(e) => handleAnchorLink(e, '/konsultasi')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-soft hover:text-white transition-colors"
                    >
                      <span>Mulai Konsultasi Proyek</span>
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                        arrow_forward
                      </span>
                    </a>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Bottom Copyright Row (Preserving Hidden Portal Trigger 10-13 / Reset 14) */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <button
            type="button"
            id="copyright-trigger"
            onClick={handleCopyrightClick}
            className="hover:text-slate-300 transition-colors text-left select-none cursor-default focus:outline-hidden font-mono"
            aria-label="Copyright PT. Smarttech Digital Indonesia"
          >
            © {new Date().getFullYear()}{' '}
            <span className="font-semibold text-slate-300">PT. Smarttech Digital Indonesia</span>. All rights reserved.
          </button>
          <span className="font-mono text-[11px] text-slate-500">
            Hak Kepemilikan Kode Penuh · NDA Resmi
          </span>
        </div>
      </div>
      <PortalQuickAccessPanel
        isOpen={quickPanelOpen}
        initialPortal={quickPortalTarget}
        onClose={() => setQuickPanelOpen(false)}
        onOpenPortalLogin={handleOpenPortalLogin}
      />
    </footer>
  );
};
