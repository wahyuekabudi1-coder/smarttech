import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Code2,
  Globe,
  Layers,
  Megaphone,
  Menu,
  Smartphone,
  TrendingUp,
  X,
} from 'lucide-react';
import { type Language } from '../../i18n';
import { recordLeadTouchpoint } from '../../lib/leadTracking';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

interface HeaderProps {
  currentLang: Language;
  onSetLang: (lang: Language) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
  currentPath?: string;
}

type NavId = 'home' | 'services' | 'pricing' | 'demos' | 'about' | 'consultation';

type DropdownIconKey =
  | 'code'
  | 'smartphone'
  | 'campaign'
  | 'web'
  | 'mobile_pricing'
  | 'marketing_pricing';

interface DropdownChild {
  label: string;
  labelId: string;
  description: string;
  descriptionEn: string;
  href: string;
  icon: DropdownIconKey;
}

interface NavItemConfig {
  id: NavId;
  href: string;
  label: string;
  labelId: string;
  labelEn: string;
  children?: DropdownChild[];
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'home', href: '/', label: 'Home', labelId: 'Beranda', labelEn: 'Home' },
  {
    id: 'services',
    href: '/services/website-development',
    label: 'Services',
    labelId: 'Layanan',
    labelEn: 'Services',
    children: [
      {
        label: 'Website Development',
        labelId: 'Pengembangan Website',
        description: 'Company profile, e-commerce, sistem booking & aplikasi web kustom',
        descriptionEn: 'Company profile, e-commerce, booking systems & custom web apps',
        href: '/services/website-development',
        icon: 'code',
      },
      {
        label: 'Mobile Application Development',
        labelId: 'Pengembangan Aplikasi Mobile',
        description: 'Aplikasi Android & iOS kustom, backend & dashboard admin',
        descriptionEn: 'Custom Android & iOS apps, backend APIs & admin dashboards',
        href: '/services/mobile-application-development',
        icon: 'smartphone',
      },
      {
        label: 'Digital Marketing',
        labelId: 'Digital Marketing',
        description: 'Google Ads Management, SEO & strategi iklan terukur',
        descriptionEn: 'Google Ads Management, SEO & measurable campaign strategy',
        href: '/services/digital-marketing',
        icon: 'campaign',
      },
    ],
  },
  {
    id: 'pricing',
    href: '/pricing/website-development',
    label: 'Pricing',
    labelId: 'Harga',
    labelEn: 'Pricing',
    children: [
      {
        label: 'Website Development Pricing',
        labelId: 'Harga Pengembangan Website',
        description: 'Paket pembuatan website & sistem (biaya proyek satu kali)',
        descriptionEn: 'Website & web system packages (one-time project fee)',
        href: '/pricing/website-development',
        icon: 'web',
      },
      {
        label: 'Mobile Application Development Pricing',
        labelId: 'Harga Aplikasi Mobile',
        description: 'Paket Android, iOS & Android + iOS dengan perbandingan platform',
        descriptionEn: 'Android, iOS & cross-platform packages with comparison',
        href: '/pricing/mobile-application-development',
        icon: 'mobile_pricing',
      },
      {
        label: 'Digital Marketing Pricing',
        labelId: 'Harga Digital Marketing',
        description: 'Biaya manajemen Google Ads bulanan (anggaran iklan terpisah)',
        descriptionEn: 'Monthly Google Ads management fee (ad spend billed separately)',
        href: '/pricing/digital-marketing',
        icon: 'marketing_pricing',
      },
    ],
  },
  {
    id: 'demos',
    href: '#inspirasi',
    label: 'Demo Website & Aplikasi',
    labelId: 'Demo Website & Aplikasi',
    labelEn: 'Website & App Demos',
  },
  {
    id: 'about',
    href: '/about',
    label: 'About Us',
    labelId: 'Tentang Kami',
    labelEn: 'About Us',
  },
];

function renderDropdownIcon(icon: DropdownIconKey) {
  const props = { className: 'w-[18px] h-[18px] shrink-0', 'aria-hidden': true as const };
  switch (icon) {
    case 'code':
      return <Code2 {...props} />;
    case 'smartphone':
      return <Smartphone {...props} />;
    case 'campaign':
      return <Megaphone {...props} />;
    case 'web':
      return <Globe {...props} />;
    case 'mobile_pricing':
      return <Layers {...props} />;
    case 'marketing_pricing':
      return <TrendingUp {...props} />;
  }
}

function normalizePathname(raw?: string): string {
  const path = raw ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  return path.split('?')[0].split('#')[0].replace(/\/$/, '') || '/';
}

function resolvePathNavId(pathname: string): NavId {
  const clean = normalizePathname(pathname);
  if (clean.startsWith('/services')) return 'services';
  if (clean.startsWith('/pricing') || clean === '/harga') return 'pricing';
  if (clean === '/about') return 'about';
  if (clean === '/konsultasi' || clean === '/kontak' || clean === '/consultation') {
    return 'consultation';
  }
  if (clean === '/demos' || clean.startsWith('/demo')) return 'demos';
  return 'home';
}

interface SignatureSegment {
  id: string;
  flexGrow: number;
  gradientClass: string;
  clipPath: string;
  diagonalBevel?: 'right-slant' | 'left-slant' | 'chevron';
  detail?: 'ticks' | 'circuit' | 'stripes' | 'terminal';
}

const TECH_SIGNATURE_SEGMENTS: readonly SignatureSegment[] = [
  {
    id: 'electric-blue',
    flexGrow: 23,
    gradientClass: 'bg-gradient-to-r from-[#1D4ED8] via-[#2563EB] via-75% to-[#38BDF8]',
    clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
    detail: 'ticks',
  },
  {
    id: 'ice-blue',
    flexGrow: 12,
    gradientClass: 'bg-gradient-to-r from-[#38BDF8] via-[#38BDF8] via-70% to-[#06B6D4]',
    clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
    diagonalBevel: 'right-slant',
  },
  {
    id: 'cyan-teal',
    flexGrow: 22,
    gradientClass: 'bg-gradient-to-r from-[#06B6D4] via-[#06B6D4] via-75% to-[#0D9488]',
    clipPath: 'polygon(14px 0, 100% 0, calc(100% - 14px) 100%, 0 100%)',
    diagonalBevel: 'right-slant',
    detail: 'circuit',
  },
  {
    id: 'teal-indigo',
    flexGrow: 13,
    gradientClass: 'bg-gradient-to-r from-[#0D9488] via-[#0D9488] via-65% to-[#6366F1]',
    clipPath: 'polygon(14px 0, calc(100% - 14px) 0, 100% 100%, 0 100%)',
    diagonalBevel: 'chevron',
  },
  {
    id: 'indigo-blue',
    flexGrow: 19,
    gradientClass: 'bg-gradient-to-r from-[#6366F1] via-[#6366F1] via-75% to-[#2563EB]',
    clipPath: 'polygon(0 0, 100% 0, calc(100% - 14px) 100%, 14px 100%)',
    diagonalBevel: 'left-slant',
    detail: 'stripes',
  },
  {
    id: 'violet-cap',
    flexGrow: 15,
    gradientClass: 'bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#7C3AED]',
    clipPath: 'polygon(14px 0, 100% 0, 100% 100%, 0 100%)',
    diagonalBevel: 'right-slant',
    detail: 'terminal',
  },
];

function renderSegmentMicroDetail(
  detail?: SignatureSegment['detail'],
  diagonalBevel?: SignatureSegment['diagonalBevel']
) {
  return (
    <>
      {diagonalBevel && (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 6"
          width="16"
          height="6"
          preserveAspectRatio="none"
          className="pointer-events-none absolute left-0 top-0 h-[6px] w-4 opacity-75"
          fill="none"
        >
          {diagonalBevel === 'left-slant' ? (
            <line x1="0.8" y1="0" x2="14.8" y2="6" stroke="#E0F2FE" strokeWidth="1.1" />
          ) : (
            <line x1="14.4" y1="0" x2="0.4" y2="6" stroke="#E0F2FE" strokeWidth="1.1" />
          )}
        </svg>
      )}
      {detail === 'ticks' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-end pr-4 gap-1.5"
        >
          <span className="h-full w-px bg-white/30 rotate-[24deg]" />
          <span className="h-[3px] w-[3px] rounded-full bg-[#BAE6FD] shadow-[0_0_5px_rgba(186,230,253,0.95)]" />
          <span className="h-full w-px bg-white/25 rotate-[24deg]" />
        </div>
      )}
      {detail === 'circuit' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 96 6"
          width="96"
          height="6"
          className="pointer-events-none absolute left-4 top-0 h-[6px] w-24 opacity-85"
          fill="none"
        >
          <path
            d="M0 4.2H22L25.5 1.8H54L57.5 4.2H82"
            stroke="#CCFBF1"
            strokeOpacity="0.7"
            strokeWidth="0.9"
          />
          <circle cx="25.5" cy="1.8" r="1.1" fill="#E0F2FE" />
          <circle cx="57.5" cy="4.2" r="1.1" fill="#99F6E4" />
          <circle cx="82" cy="4.2" r="1.2" fill="#FFFFFF" fillOpacity="0.95" />
        </svg>
      )}
      {detail === 'stripes' && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-between px-4">
          <svg viewBox="0 0 56 6" width="56" height="6" className="h-[6px] w-14 opacity-65" fill="none">
            <path
              d="M2 6L6 0M10 6L14 0M18 6L22 0M26 6L30 0M34 6L38 0M42 6L46 0"
              stroke="#C7D2FE"
              strokeWidth="0.95"
            />
          </svg>
          <span className="h-[3px] w-1.5 rounded-full bg-[#93C5FD] shadow-[0_0_6px_rgba(147,197,253,0.95)]" />
        </div>
      )}
      {detail === 'terminal' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 6"
          width="64"
          height="6"
          className="pointer-events-none absolute right-2 top-0 h-[6px] w-16 opacity-85"
          fill="none"
        >
          <path
            d="M6 1.8H30L33.5 4.2H56"
            stroke="#DDD6FE"
            strokeOpacity="0.75"
            strokeWidth="0.9"
          />
          <circle cx="6" cy="1.8" r="1" fill="#93C5FD" />
          <circle cx="56" cy="4.2" r="1.3" fill="#EDE9FE" />
        </svg>
      )}
    </>
  );
}

export const Header: React.FC<HeaderProps> = ({
  currentLang,
  onSetLang,
  onNavigate,
  logoVersion,
  currentPath: propPath,
}) => {
  const isId = currentLang === 'id';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<NavId | null>(null);
  const [isScrolled, setIsScrolled] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.scrollY > 16 : false
  );
  const [mobileExpanded, setMobileExpanded] = useState<Record<string, boolean>>({
    services: false,
    pricing: false,
  });
  const [currentPath, setCurrentPath] = useState<string>(() => normalizePathname(propPath));
  const [activeNav, setActiveNav] = useState<NavId>(() => resolvePathNavId(normalizePathname(propPath)));

  const navContainerRef = useRef<HTMLDivElement>(null);
  const hoverOpenedAtRef = useRef<number>(0);

  // Sync immediately when parent route changes (handles pushState navigation across all pages)
  useEffect(() => {
    const clean = normalizePathname(propPath);
    setCurrentPath(clean);
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    setMobileExpanded({ services: false, pricing: false });
    if (clean !== '/') {
      setActiveNav(resolvePathNavId(clean));
    } else {
      setActiveNav('home');
    }
  }, [propPath]);

  // Sync active nav + solid Deep Navy scrolled elevation without flicker
  useEffect(() => {
    const syncHeaderState = () => {
      setIsScrolled(window.scrollY > 16);

      const cleanPath = normalizePathname(propPath ?? window.location.pathname);
      setCurrentPath(cleanPath);
      if (cleanPath !== '/') {
        setActiveNav(resolvePathNavId(cleanPath));
        return;
      }

      const scrollOffset = window.scrollY + 130;
      const sections: { id: NavId; selector: string }[] = [
        { id: 'demos', selector: '#inspirasi' },
        { id: 'services', selector: '#layanan' },
        { id: 'pricing', selector: '#harga' },
      ];

      let matched: NavId = 'home';
      for (const sec of sections) {
        const el = document.querySelector<HTMLElement>(sec.selector);
        if (el && el.offsetTop <= scrollOffset) {
          matched = sec.id;
        }
      }
      setActiveNav(matched);
    };

    syncHeaderState();
    window.addEventListener('scroll', syncHeaderState, { passive: true });
    window.addEventListener('popstate', syncHeaderState);
    return () => {
      window.removeEventListener('scroll', syncHeaderState);
      window.removeEventListener('popstate', syncHeaderState);
    };
  }, [propPath]);

  // Lock body scroll cleanly when mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  // Close desktop dropdown on outside click or Escape key
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (navContainerRef.current && !navContainerRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
    navId?: NavId
  ) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setOpenDropdown(null);

    if (navId) {
      setActiveNav(navId);
    }

    if (href === '/konsultasi') {
      recordLeadTouchpoint('Consultation', 'Header CTA — Konsultasi');
    } else if (href.startsWith('/services/')) {
      recordLeadTouchpoint('Services', `Header — ${href}`);
    } else if (href.startsWith('/pricing/')) {
      recordLeadTouchpoint('Pricing', `Header — ${href}`);
    }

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
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      } else {
        onNavigate(`/${href}`);
      }
    } else {
      onNavigate(href);
    }
  };

  return (
    <>
      <header
        data-scrolled={isScrolled ? 'true' : 'false'}
        className={`fixed top-0 left-0 right-0 w-full z-40 safe-top bg-gradient-to-r from-[#0B1433] via-[#172554] to-[#111D47] transition-shadow duration-200 ${
          isScrolled
            ? 'shadow-[0_10px_30px_-8px_rgba(7,14,38,0.65)]'
            : 'shadow-[0_4px_20px_-6px_rgba(7,14,38,0.4)]'
        }`}
      >
        {/* Subtle Architectural Ambient Layer: Top Metallic Hairline, Soft Midnight Highlight & Corner Micro-Circuit Traces */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#38BDF8]/35 to-transparent" />
          <div className="absolute -left-16 top-0 h-16 w-72 bg-gradient-to-r from-[#2563EB]/16 via-[#38BDF8]/6 to-transparent" />
          <div className="absolute -right-12 top-0 h-16 w-64 bg-gradient-to-l from-[#6366F1]/14 via-[#2563EB]/6 to-transparent" />

          {/* Far-left corner subtle digital circuit hairline (desktop xl+ only, clear of brand) */}
          <svg
            viewBox="0 0 96 64"
            width="96"
            height="64"
            className="hidden xl:block absolute left-0 top-0 h-16 w-24 opacity-25"
            fill="none"
          >
            <path d="M0 14H22L30 22H48" stroke="#38BDF8" strokeWidth="0.9" />
            <circle cx="48" cy="22" r="1.5" fill="#38BDF8" />
            <path d="M0 48H14L20 42" stroke="#6366F1" strokeWidth="0.8" />
            <circle cx="20" cy="42" r="1.3" fill="#6366F1" />
          </svg>

          {/* Far-right corner subtle digital circuit hairline (desktop xl+ only, clear of CTA) */}
          <svg
            viewBox="0 0 96 64"
            width="96"
            height="64"
            className="hidden xl:block absolute right-0 top-0 h-16 w-24 opacity-25"
            fill="none"
          >
            <path d="M96 18H72L64 26H46" stroke="#6366F1" strokeWidth="0.9" />
            <circle cx="46" cy="26" r="1.5" fill="#38BDF8" />
            <path d="M96 46H80L74 40" stroke="#38BDF8" strokeWidth="0.8" />
            <circle cx="74" cy="40" r="1.3" fill="#60A5FA" />
          </svg>
        </div>

        <div
          ref={navContainerRef}
          className="relative max-w-[1280px] mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2.5 sm:gap-4"
        >
          {/* Left: Official Brand Identity — Original logo file & blue color preserved inside precision metallic bezel */}
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', 'home')}
            className="flex items-center gap-2.5 sm:gap-3 group min-w-0 flex-1 lg:flex-initial"
            aria-label="Smart Tech Digital Indonesia Home"
          >
            <div className="h-9 w-9 rounded-lg bg-[#172554] flex items-center justify-center p-1.5 shrink-0 ring-1 ring-[#38BDF8]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_0_16px_rgba(37,99,235,0.22)] group-hover:ring-[#38BDF8]/60 transition-shadow">
              <img
                src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
                alt="Logo Smart Tech Digital Indonesia"
                className="w-full h-full object-contain block"
                width="36"
                height="36"
                loading="eager"
                fetchPriority="high"
                decoding="async"
                onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
              />
            </div>
            <div className="min-w-0 flex items-center gap-2">
              <span className="font-heading font-bold text-[13px] sm:text-[14px] xl:text-base tracking-tight truncate sm:whitespace-nowrap transition-colors leading-none text-white group-hover:text-[#93C5FD]">
                Smart Tech Digital Indonesia
              </span>
            </div>
          </a>

          {/* Center: 5 Navigation Items inside precision dark metallic rail */}
          <nav
            aria-label={isId ? 'Navigasi Utama' : 'Main Navigation'}
            className="hidden lg:flex items-center lg:gap-4 xl:gap-7 lg:text-[12px] xl:text-[13px] font-medium shrink-0 px-2 xl:px-3.5 py-1 rounded-xl bg-[#0B1433]/55 border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.id;
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isOpen = openDropdown === item.id;
              const displayLabel = isId ? item.labelId : item.labelEn;

              if (hasChildren && item.children) {
                return (
                  <div
                    key={item.id}
                    className="relative"
                    onMouseEnter={() => {
                      if (openDropdown !== item.id) {
                        hoverOpenedAtRef.current = Date.now();
                        setOpenDropdown(item.id);
                      }
                    }}
                    onMouseLeave={() => setOpenDropdown(null)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setOpenDropdown((prev) => (prev === item.id ? null : prev));
                      }
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          openDropdown === item.id &&
                          Date.now() - hoverOpenedAtRef.current < 350
                        ) {
                          return;
                        }
                        setOpenDropdown((prev) => (prev === item.id ? null : item.id));
                      }}
                      aria-expanded={isOpen}
                      aria-haspopup="menu"
                      aria-controls={`desktop-submenu-${item.id}`}
                      className={`group/nav px-1.5 xl:px-2.5 py-2 rounded-lg inline-flex items-center gap-1.5 leading-none transition-all duration-200 whitespace-nowrap shrink-0 relative cursor-pointer ${
                        isActive || isOpen
                          ? 'text-white font-semibold bg-[#2563EB]/25 ring-1 ring-[#38BDF8]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_0_12px_rgba(37,99,235,0.28)]'
                          : 'text-slate-100/95 hover:text-[#60A5FA] hover:bg-[#2563EB]/12'
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="w-1 h-1 rounded-full bg-[#38BDF8] shadow-[0_0_6px_rgba(56,189,248,0.9)] shrink-0"
                        />
                      )}
                      <span>{displayLabel}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-all duration-200 ${
                          isOpen
                            ? 'rotate-180 text-[#60A5FA]'
                            : isActive
                              ? 'rotate-0 text-[#60A5FA]'
                              : 'rotate-0 text-slate-300 group-hover/nav:text-[#60A5FA]'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`absolute bottom-0 left-2 right-2 h-[2px] bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#06B6D4] rounded-full transition-transform duration-200 origin-left ${
                          isActive || isOpen
                            ? 'scale-x-100 shadow-[0_0_8px_rgba(56,189,248,0.65)]'
                            : 'scale-x-0 group-hover/nav:scale-x-100'
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {/* Dropdown Panel — Opens strictly below parent item & bounded to viewport */}
                    {isOpen && (
                      <div
                        id={`desktop-submenu-${item.id}`}
                        role="menu"
                        aria-label={isId ? `Submenu ${displayLabel}` : `${displayLabel} submenu`}
                        className="absolute left-0 top-full pt-2.5 w-[340px] max-w-[calc(100vw-2rem)] z-50"
                      >
                        <div className="rounded-xl bg-white border border-slate-200 shadow-2xl p-2 space-y-1">
                          {item.children.map((child) => {
                            const isChildActive = currentPath === child.href;
                            return (
                              <a
                                key={child.href}
                                role="menuitem"
                                href={child.href}
                                aria-current={isChildActive ? 'page' : undefined}
                                onClick={(e) => handleNavClick(e, child.href, item.id)}
                                className={`group/item flex items-center gap-3 p-3 rounded-lg transition-colors ${
                                  isChildActive
                                    ? 'bg-[#F0F7FF] text-navy'
                                    : 'text-slate-700 hover:bg-slate-50 hover:text-navy'
                                }`}
                              >
                                <div
                                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                                    isChildActive
                                      ? 'bg-blue text-white'
                                      : 'bg-[#F0F7FF] text-blue'
                                  }`}
                                >
                                  {renderDropdownIcon(child.icon)}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="text-[13px] font-semibold text-navy leading-snug">
                                    {isId ? child.labelId : child.label}
                                  </div>
                                  <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                                    {isId ? child.description : child.descriptionEn}
                                  </p>
                                </div>
                                <ChevronRight
                                  className={`w-4 h-4 shrink-0 transition-colors ${
                                    isChildActive
                                      ? 'text-blue'
                                      : 'text-slate-300 group-hover/item:text-blue'
                                  }`}
                                  aria-hidden="true"
                                />
                              </a>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.href, item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group/nav px-1.5 xl:px-2.5 py-2 rounded-lg inline-flex items-center gap-1.5 leading-none transition-all duration-200 whitespace-nowrap shrink-0 relative ${
                    isActive
                      ? 'text-white font-semibold bg-[#2563EB]/25 ring-1 ring-[#38BDF8]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_0_12px_rgba(37,99,235,0.28)]'
                      : 'text-slate-100/95 hover:text-[#60A5FA] hover:bg-[#2563EB]/12'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="w-1 h-1 rounded-full bg-[#38BDF8] shadow-[0_0_6px_rgba(56,189,248,0.9)] shrink-0"
                    />
                  )}
                  <span>{displayLabel}</span>
                  <span
                    className={`absolute bottom-0 left-2 right-2 h-[2px] bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#06B6D4] rounded-full transition-transform duration-200 origin-left ${
                      isActive
                        ? 'scale-x-100 shadow-[0_0_8px_rgba(56,189,248,0.65)]'
                        : 'scale-x-0 group-hover/nav:scale-x-100'
                    }`}
                    aria-hidden="true"
                  />
                </a>
              );
            })}
          </nav>

          {/* Right: Language Toggle + Metallic Electric Blue CTA (sm+) + 44x44 Mobile Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className="hidden sm:flex items-center text-[11px] font-mono text-slate-300 bg-[#0B1433]/65 border border-white/10 rounded-lg p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              role="group"
              aria-label={isId ? 'Pilih Bahasa' : 'Select Language'}
            >
              <button
                type="button"
                onClick={() => onSetLang('id')}
                aria-pressed={currentLang === 'id'}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  currentLang === 'id'
                    ? 'bg-[#2563EB]/30 text-white font-semibold border border-[#38BDF8]/40'
                    : 'text-slate-300 hover:text-[#60A5FA]'
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => onSetLang('en')}
                aria-pressed={currentLang === 'en'}
                className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                  currentLang === 'en'
                    ? 'bg-[#2563EB]/30 text-white font-semibold border border-[#38BDF8]/40'
                    : 'text-slate-300 hover:text-[#60A5FA]'
                }`}
              >
                EN
              </button>
            </div>

            {/* Desktop & Tablet Consultation CTA (hidden < 640px to guarantee zero mobile header crowding) */}
            <a
              href="/konsultasi"
              onClick={(e) => handleNavClick(e, '/konsultasi', 'consultation')}
              aria-current={activeNav === 'consultation' ? 'page' : undefined}
              className={`group/cta hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[40px] bg-gradient-to-r from-[#2563EB] via-[#2563EB] to-[#1D4ED8] hover:from-[#3B82F6] hover:via-[#2563EB] hover:to-[#1D4ED8] text-white font-semibold text-xs sm:text-sm px-4 py-2 rounded-lg border border-[#60A5FA]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_16px_rgba(37,99,235,0.35)] transition-all whitespace-nowrap shrink-0 ${
                activeNav === 'consultation'
                  ? 'ring-2 ring-[#38BDF8]/80 ring-offset-1 ring-offset-[#172554]'
                  : ''
              }`}
            >
              <span>{isId ? 'Konsultasi' : 'Consultation'}</span>
              <ArrowRight
                className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-0.5"
                aria-hidden="true"
              />
            </a>

            {/* Hamburger Toggle for Mobile & Tablet — Guaranteed >= 44x44px Touch Target */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg flex items-center justify-center border border-[#38BDF8]/25 bg-[#0B1433]/65 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#2563EB]/30 hover:border-[#38BDF8]/60 transition-colors cursor-pointer shrink-0"
              aria-label={
                mobileMenuOpen
                  ? isId
                    ? 'Tutup menu navigasi'
                    : 'Close navigation menu'
                  : isId
                    ? 'Buka menu navigasi'
                    : 'Open navigation menu'
              }
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Smart Tech Digital Identity: Premium Technology Signature Bar */}
        <div
          aria-hidden="true"
          data-testid="technology-accent-strip"
          className="relative w-full bg-[#070E26] border-t border-white/10 shadow-[0_3px_14px_rgba(37,99,235,0.36),0_1px_5px_rgba(6,182,212,0.24)]"
        >
          {/* Thin luminous metallic highlight line */}
          <div className="h-px w-full bg-gradient-to-r from-[#2563EB]/30 via-[#38BDF8]/65 to-[#7C3AED]/35" />

          {/* Asymmetric Diagonal Geometric & Micro-Circuit Ribbon */}
          <div className="relative h-[6px] w-full flex overflow-hidden">
            {TECH_SIGNATURE_SEGMENTS.map((segment, index) => (
              <div
                key={segment.id}
                style={{
                  flex: `${segment.flexGrow} 1 0%`,
                  clipPath: segment.clipPath,
                  marginLeft: index > 0 ? '-10px' : undefined,
                }}
                className={`relative h-full min-w-0 overflow-hidden ${segment.gradientClass}`}
              >
                {renderSegmentMicroDetail(segment.detail, segment.diagonalBevel)}
              </div>
            ))}

            {/* Subtle top glass/metallic specular sheen across entire ribbon */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-b from-white/30 to-transparent" />
          </div>

          {/* Subtle bottom cyan/electric-blue ambient glow seam */}
          <div className="h-px w-full bg-gradient-to-r from-[#2563EB]/40 via-[#38BDF8]/70 to-[#7C3AED]/40" />
        </div>

        {/* Mobile & Tablet Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-gradient-to-b from-[#172554] to-[#0B1433] border-t border-white/10 px-4 sm:px-5 py-4 space-y-4 shadow-2xl max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain">
            <nav className="flex flex-col gap-1.5" aria-label={isId ? 'Navigasi Mobile' : 'Mobile Navigation'}>
              {NAV_ITEMS.map((item) => {
                const isActive = activeNav === item.id;
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const isExpanded = Boolean(mobileExpanded[item.id]);
                const displayLabel = isId ? item.labelId : item.labelEn;

                if (hasChildren && item.children) {
                  return (
                    <div key={item.id} className="rounded-xl overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setMobileExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        aria-expanded={isExpanded}
                        aria-controls={`mobile-submenu-${item.id}`}
                        className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2 cursor-pointer text-left ${
                          isActive || isExpanded
                            ? 'bg-[#2563EB]/20 text-white font-semibold border border-[#2563EB]/40'
                            : 'text-slate-100 hover:text-[#60A5FA] hover:bg-white/8 font-medium'
                        }`}
                      >
                        <span className="min-w-0 truncate">{displayLabel}</span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-[#60A5FA]' : 'rotate-0 text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {isExpanded && (
                        <div
                          id={`mobile-submenu-${item.id}`}
                          className="mt-1.5 ml-2.5 pl-3 border-l border-[#2563EB]/40 space-y-1.5 py-1"
                        >
                          {item.children.map((child) => {
                            const isChildActive = currentPath === child.href;
                            return (
                              <a
                                key={child.href}
                                href={child.href}
                                aria-current={isChildActive ? 'page' : undefined}
                                onClick={(e) => handleNavClick(e, child.href, item.id)}
                                className={`flex items-center justify-between gap-2 min-h-[44px] px-3 py-2.5 rounded-lg transition-colors ${
                                  isChildActive
                                    ? 'bg-[#2563EB]/25 text-white font-semibold'
                                    : 'text-slate-100 hover:text-[#60A5FA] hover:bg-white/8'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="text-[13px] font-semibold leading-snug">
                                    {isId ? child.labelId : child.label}
                                  </div>
                                  <div className="text-[11px] text-slate-300/85 mt-0.5 leading-snug">
                                    {isId ? child.description : child.descriptionEn}
                                  </div>
                                </div>
                                <ChevronRight
                                  className={`w-4 h-4 shrink-0 ${
                                    isChildActive ? 'text-[#60A5FA]' : 'text-slate-400'
                                  }`}
                                  aria-hidden="true"
                                />
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <a
                    key={item.id}
                    href={item.href}
                    onClick={(e) => handleNavClick(e, item.href, item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`min-h-[46px] px-3.5 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-[#2563EB]/20 text-white font-semibold border border-[#2563EB]/40'
                        : 'text-slate-100 hover:text-[#60A5FA] hover:bg-white/8 font-medium'
                    }`}
                  >
                    <span className="min-w-0 truncate">{displayLabel}</span>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#60A5FA]' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                  </a>
                );
              })}
            </nav>

            <div className="pt-3 border-t border-white/12 flex flex-col gap-3">
              <a
                href="/konsultasi"
                onClick={(e) => handleNavClick(e, '/konsultasi', 'consultation')}
                aria-current={activeNav === 'consultation' ? 'page' : undefined}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors shadow-sm"
              >
                <span>{isId ? 'Konsultasi' : 'Consultation'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-300">{isId ? 'Bahasa' : 'Language'}</span>
                <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300">
                  <button
                    type="button"
                    onClick={() => onSetLang('id')}
                    aria-pressed={currentLang === 'id'}
                    className={`min-w-[44px] min-h-[36px] px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      currentLang === 'id'
                        ? 'bg-[#2563EB]/25 text-white font-semibold border border-[#2563EB]/40'
                        : 'hover:text-[#60A5FA] hover:bg-white/8'
                    }`}
                  >
                    ID
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetLang('en')}
                    aria-pressed={currentLang === 'en'}
                    className={`min-w-[44px] min-h-[36px] px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      currentLang === 'en'
                        ? 'bg-[#2563EB]/25 text-white font-semibold border border-[#2563EB]/40'
                        : 'hover:text-[#60A5FA] hover:bg-white/8'
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Drawer Backdrop — tap outside to close */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
        />
      )}
    </>
  );
};
