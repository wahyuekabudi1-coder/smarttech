import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import {
  PortalQuickAccessPanel,
  type QuickAccessPortalType,
} from './PortalQuickAccessPanel';
import { OwnerQuickDemoModal } from './OwnerQuickDemoModal';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';
import { useLanguage } from '../../i18n';

interface FooterProps {
  onNavigate: (path: string) => void;
  logoVersion: number;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate, logoVersion }) => {
  const { bi, isId } = useLanguage();
  const [copyrightClicks, setCopyrightClicks] = useState<number>(0);
  const [quickPanelOpen, setQuickPanelOpen] = useState<boolean>(false);
  const [quickPortalTarget, setQuickPortalTarget] = useState<QuickAccessPortalType | null>(null);
  const [ownerDemoAuthorized, setOwnerDemoAuthorized] = useState<boolean>(false);
  const [ownerDemoModalOpen, setOwnerDemoModalOpen] = useState<boolean>(false);

  const handleCopyrightClick = () => {
    setCopyrightClicks((prev) => {
      const next = prev + 1;
      if (next >= 14) {
        setQuickPanelOpen(false);
        setQuickPortalTarget(null);
        setOwnerDemoAuthorized(false);
        setOwnerDemoModalOpen(false);
        return 0; // reset hitungan ke 0
      }
      if (next === 10) {
        setQuickPortalTarget(null);
        setQuickPanelOpen(true);
      }
      return next;
    });
  };

  // Verify OWNER / SUPER_ADMIN session strictly via backend on the 13th copyright click
  useEffect(() => {
    if (copyrightClicks !== 13) {
      setOwnerDemoAuthorized(false);
      return;
    }
    let cancelled = false;
    fetch('/api/owner-demo-codes/access', {
      method: 'GET',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'SmartTechOwnerClient',
      },
    })
      .then((res) => res.json().catch(() => null))
      .then((json) => {
        if (!cancelled) {
          setOwnerDemoAuthorized(Boolean(json?.success && json?.authorized === true));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOwnerDemoAuthorized(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [copyrightClicks]);

  const isPortalVisible = copyrightClicks >= 10 && copyrightClicks <= 13;
  const isOwnerGenerateVisible = copyrightClicks === 13 && ownerDemoAuthorized;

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
            <a
              href="/"
              onClick={(e) => handleAnchorLink(e, '/')}
              className="inline-flex items-center gap-2.5 group"
              aria-label="Smart Tech Digital Indonesia Home"
            >
              <div className="h-9 w-9 rounded-lg bg-[#172554] ring-1 ring-white/15 flex items-center justify-center p-1.5 shrink-0">
                <img
                  src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
                  alt="Logo Smart Tech Digital Indonesia"
                  width="36"
                  height="36"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-contain block"
                  onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
                />
              </div>
              <span className="font-heading font-bold text-base sm:text-lg text-white group-hover:text-blue-soft tracking-tight transition-colors">
                Smart Tech Digital Indonesia
              </span>
            </a>
            <p className="text-slate-300 text-xs sm:text-sm max-w-xs leading-relaxed">
              {bi(
                'Perusahaan teknologi yang menghadirkan Pengembangan Website, Pengembangan Aplikasi Mobile (Android & iOS), serta Digital Marketing profesional untuk pertumbuhan bisnis di Indonesia.',
                'A technology company delivering professional Website Development, Mobile Application Development (Android & iOS), and Digital Marketing solutions for growing businesses.'
              )}
            </p>
          </div>

          {/* Column 2: Navigasi (Mirrors Header Order & Consistent Labels) */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-slate-400">
              {bi('Navigasi', 'Navigation')}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              <li>
                <a href="/" onClick={(e) => handleAnchorLink(e, '/')} className="hover:text-white transition-colors">
                  {bi('Beranda', 'Home')}
                </a>
              </li>
              <li>
                <a href="/services/website-development" onClick={(e) => handleAnchorLink(e, '/services/website-development')} className="hover:text-white transition-colors">
                  {bi('Layanan', 'Services')}
                </a>
              </li>
              <li>
                <a href="/pricing/website-development" onClick={(e) => handleAnchorLink(e, '/pricing/website-development')} className="hover:text-white transition-colors">
                  {bi('Harga', 'Pricing')}
                </a>
              </li>
              <li>
                <a href="/demos" onClick={(e) => handleAnchorLink(e, '/demos')} className="hover:text-white transition-colors">
                  {bi('Demo Website & Aplikasi', 'Website & App Demos')}
                </a>
              </li>
              <li>
                <a href="/portfolio" onClick={(e) => handleAnchorLink(e, '/portfolio')} className="hover:text-white transition-colors">
                  {bi('Portofolio', 'Portfolio')}
                </a>
              </li>
              <li>
                <a href="/about" onClick={(e) => handleAnchorLink(e, '/about')} className="hover:text-white transition-colors">
                  {bi('Tentang Kami', 'About Us')}
                </a>
              </li>
              <li>
                <a href="/konsultasi" onClick={(e) => handleAnchorLink(e, '/konsultasi')} className="hover:text-white transition-colors">
                  {bi('Konsultasi', 'Consultation')}
                </a>
              </li>
              <li>
                <a href="/privacy" onClick={(e) => handleAnchorLink(e, '/privacy')} className="hover:text-white transition-colors">
                  {bi('Kebijakan Privasi', 'Privacy Policy')}
                </a>
              </li>
              <li>
                <a href="/marketing/login" onClick={(e) => handleAnchorLink(e, '/marketing/login')} className="hover:text-white transition-colors">
                  {bi('Portal Marketing', 'Marketing Portal')}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Layanan & Pricing */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-slate-400">
              {bi('Layanan & Harga', 'Services & Pricing')}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              <li>
                <a href="/services/website-development" onClick={(e) => handleAnchorLink(e, '/services/website-development')} className="hover:text-white transition-colors">
                  {bi('Pengembangan Website', 'Website Development')}
                </a>
              </li>
              <li>
                <a href="/services/mobile-application-development" onClick={(e) => handleAnchorLink(e, '/services/mobile-application-development')} className="hover:text-white transition-colors">
                  {bi('Pengembangan Aplikasi Mobile', 'Mobile Application Development')}
                </a>
              </li>
              <li>
                <a href="/services/digital-marketing" onClick={(e) => handleAnchorLink(e, '/services/digital-marketing')} className="hover:text-white transition-colors">
                  Digital Marketing
                </a>
              </li>
              <li>
                <a href="/pricing/website-development" onClick={(e) => handleAnchorLink(e, '/pricing/website-development')} className="hover:text-white transition-colors">
                  {bi('Harga Pengembangan Website', 'Website Development Pricing')}
                </a>
              </li>
              <li>
                <a href="/pricing/mobile-application-development" onClick={(e) => handleAnchorLink(e, '/pricing/mobile-application-development')} className="hover:text-white transition-colors">
                  {bi('Harga Aplikasi Mobile', 'Mobile Application Development Pricing')}
                </a>
              </li>
              <li>
                <a href="/pricing/digital-marketing" onClick={(e) => handleAnchorLink(e, '/pricing/digital-marketing')} className="hover:text-white transition-colors">
                  {bi('Harga Digital Marketing', 'Digital Marketing Pricing')}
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
                    {bi('Akses Cepat Portal', 'Portal Quick Access')}
                  </span>
                  <span className="text-[10px] text-slate-300">
                    {isId ? `Klik ${copyrightClicks}/13` : `Clicks ${copyrightClicks}/13`}
                  </span>
                </div>
                <p className="text-slate-300 text-xs leading-relaxed">
                  {bi(
                    'Pilih portal untuk melihat informasi login atau masuk langsung. Klik copyright ke-14 untuk menyembunyikan.',
                    'Choose a portal to view login details or sign in directly. Click the copyright a 14th time to hide.'
                  )}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    id="btn-portal-admin"
                    onClick={() => openQuickPortal('admin')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{bi('Portal Admin', 'Admin Portal')}</span>
                  </button>
                  <button
                    type="button"
                    id="btn-portal-client"
                    onClick={() => openQuickPortal('client')}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{bi('Portal Klien', 'Client Portal')}</span>
                  </button>
                  {isOwnerGenerateVisible && (
                    <button
                      type="button"
                      id="btn-owner-generate-demo"
                      onClick={() => {
                        setQuickPanelOpen(false);
                        setOwnerDemoModalOpen(true);
                      }}
                      className="min-h-[44px] sm:min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors cursor-pointer touch-manipulation"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Generate Demo</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <h4 className="font-heading font-semibold text-xs uppercase tracking-wider text-slate-400">
                  {bi('Informasi Perusahaan', 'Company Information')}
                </h4>
                <div className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                  <p className="font-medium text-white">Smart Tech Digital Indonesia</p>
                  <p className="leading-relaxed">
                    {bi('Malang, Jawa Timur, Indonesia', 'Malang, East Java, Indonesia')}
                  </p>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-blue-soft shrink-0" aria-hidden="true" />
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
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-soft hover:text-white transition-colors"
                    >
                      <span>{bi('Mulai Konsultasi Proyek', 'Start a Project Consultation')}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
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
            className="hover:text-slate-300 transition-colors text-left select-none cursor-default focus:outline-hidden font-mono touch-manipulation"
            aria-label="Copyright PT. Smarttech Digital Indonesia"
          >
            © {new Date().getFullYear()}{' '}
            <span className="font-semibold text-slate-300">PT. Smarttech Digital Indonesia</span>.{' '}
            {bi('Hak cipta dilindungi.', 'All rights reserved.')}
          </button>
          <span className="font-mono text-[11px] text-slate-500">
            {bi('Hak Kepemilikan Kode Penuh · NDA Resmi', 'Full Source Code Ownership · Official NDA')}
          </span>
        </div>
      </div>
      <PortalQuickAccessPanel
        isOpen={quickPanelOpen}
        initialPortal={quickPortalTarget}
        onClose={() => setQuickPanelOpen(false)}
        onOpenPortalLogin={handleOpenPortalLogin}
      />
      <OwnerQuickDemoModal
        isOpen={ownerDemoModalOpen && ownerDemoAuthorized}
        onClose={() => setOwnerDemoModalOpen(false)}
      />
    </footer>
  );
};
