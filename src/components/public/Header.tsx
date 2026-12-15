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
  description: string;
  href: string;
  icon: DropdownIconKey;
}

interface NavItemConfig {
  id: NavId;
  href: string;
  label: string;
  children?: DropdownChild[];
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'home', href: '/', label: 'Home' },
  {
    id: 'services',
    href: '/services/website-development',
    label: 'Services',
    children: [
      {
        label: 'Website Development',
        description: 'Company profile, e-commerce, booking & custom web app',
        href: '/services/website-development',
        icon: 'code',
      },
      {
        label: 'Mobile Application Development',
        description: 'Aplikasi Android & iOS custom, backend & admin dashboard',
        href: '/services/mobile-application-development',
        icon: 'smartphone',
      },
      {
        label: 'Digital Marketing',
        description: 'Google Ads Management, SEO & strategi iklan terukur',
        href: '/services/digital-marketing',
        icon: 'campaign',
      },
    ],
  },
  {
    id: 'pricing',
    href: '/pricing/website-development',
    label: 'Pricing',
    children: [
      {
        label: 'Website Development Pricing',
        description: 'Paket pembuatan website & sistem (one-time project)',
        href: '/pricing/website-development',
        icon: 'web',
      },
      {
        label: 'Mobile Application Development Pricing',
        description: 'Paket Android, iOS & Android + iOS dengan perbandingan platform',
        href: '/pricing/mobile-application-development',
        icon: 'mobile_pricing',
      },
      {
        label: 'Digital Marketing Pricing',
        description: 'Google Ads Management Fee bulanan (budget terpisah)',
        href: '/pricing/digital-marketing',
        icon: 'marketing_pricing',
      },
    ],
  },
  { id: 'demos', href: '#inspirasi', label: 'Demo Website & Aplikasi' },
  { id: 'about', href: '/about', label: 'About Us' },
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

export const Header: React.FC<HeaderProps> = ({
  currentLang,
  onSetLang,
  onNavigate,
  logoVersion,
  currentPath: propPath,
}) => {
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

  // Sync active nav + solid scrolled header state cleanly without flicker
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

  // Solid light header when scrolled (zero transparency bleed-through), solid navy at top
  const useLightHeader = isScrolled && !mobileMenuOpen;

  return (
    <>
      <header
        data-scrolled={useLightHeader ? 'true' : 'false'}
        className={`fixed top-0 left-0 right-0 w-full z-40 safe-top transition-colors duration-200 ${
          useLightHeader
            ? 'bg-white border-b border-slate-200 shadow-sm'
            : 'bg-[#172554] border-b border-white/10'
        }`}
      >
        <div
          ref={navContainerRef}
          className="max-w-[1280px] mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2.5 sm:gap-4"
        >
          {/* Left: Official Brand Identity — Fixed crisp emblem tile, zero opacity/filter/shift */}
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', 'home')}
            className="flex items-center gap-2.5 group min-w-0 flex-1 lg:flex-initial"
            aria-label="Smart Tech Digital Indonesia Home"
          >
            <div
              className={`h-9 w-9 rounded-lg bg-[#172554] flex items-center justify-center p-1.5 shrink-0 ${
                useLightHeader ? 'shadow-xs ring-1 ring-[#172554]/10' : 'ring-1 ring-white/15'
              }`}
            >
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
            <span
              className={`font-heading font-bold text-[13px] sm:text-[14px] xl:text-base tracking-tight truncate sm:whitespace-nowrap transition-colors leading-none ${
                useLightHeader
                  ? 'text-[#172554] group-hover:text-blue'
                  : 'text-white group-hover:text-blue-soft'
              }`}
            >
              Smart Tech Digital Indonesia
            </span>
          </a>

          {/* Center: 5 Navigation Items in Required Order with Services & Pricing Dropdowns (Desktop) */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden lg:flex items-center lg:gap-4 xl:gap-7 text-[13px] font-medium shrink-0"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.id;
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isOpen = openDropdown === item.id;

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
                      className={`py-2 inline-flex items-center gap-1.5 leading-none transition-colors whitespace-nowrap shrink-0 relative cursor-pointer ${
                        useLightHeader
                          ? isActive || isOpen
                            ? 'text-[#172554] font-semibold'
                            : 'text-slate-600 hover:text-[#172554]'
                          : isActive || isOpen
                            ? 'text-white font-semibold'
                            : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                          isOpen
                            ? useLightHeader
                              ? 'rotate-180 text-blue'
                              : 'rotate-180 text-cyan-300'
                            : useLightHeader
                              ? 'rotate-0 text-slate-400'
                              : 'rotate-0 text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      {isActive && (
                        <span
                          className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue rounded-full"
                          aria-hidden="true"
                        />
                      )}
                    </button>

                    {/* Dropdown Panel — Opens strictly below parent item & bounded to viewport */}
                    {isOpen && (
                      <div
                        id={`desktop-submenu-${item.id}`}
                        role="menu"
                        aria-label={`Submenu ${item.label}`}
                        className="absolute left-0 top-full pt-2 w-[340px] max-w-[calc(100vw-2rem)] z-50"
                      >
                        <div className="rounded-xl bg-white border border-slate-200 shadow-xl p-2 space-y-1">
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
                                    {child.label}
                                  </div>
                                  <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                                    {child.description}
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
                  className={`py-2 inline-flex items-center leading-none transition-colors whitespace-nowrap shrink-0 relative ${
                    useLightHeader
                      ? isActive
                        ? 'text-[#172554] font-semibold'
                        : 'text-slate-600 hover:text-[#172554]'
                      : isActive
                        ? 'text-white font-semibold'
                        : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue rounded-full"
                      aria-hidden="true"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Right: Language Switcher + Primary CTA (sm+) + 44x44 Mobile Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className={`hidden sm:flex items-center text-[11px] font-mono ${
                useLightHeader ? 'text-slate-500' : 'text-slate-400'
              }`}
              role="group"
              aria-label="Pilih Bahasa"
            >
              <button
                type="button"
                onClick={() => onSetLang('id')}
                aria-pressed={currentLang === 'id'}
                className={`px-1.5 py-1 transition-colors cursor-pointer ${
                  currentLang === 'id'
                    ? useLightHeader
                      ? 'text-[#172554] font-semibold'
                      : 'text-white font-semibold'
                    : useLightHeader
                      ? 'hover:text-[#172554]'
                      : 'hover:text-slate-200'
                }`}
              >
                ID
              </button>
              <span aria-hidden="true" className={useLightHeader ? 'text-slate-300' : 'text-slate-600'}>
                /
              </span>
              <button
                type="button"
                onClick={() => onSetLang('en')}
                aria-pressed={currentLang === 'en'}
                className={`px-1.5 py-1 transition-colors cursor-pointer ${
                  currentLang === 'en'
                    ? useLightHeader
                      ? 'text-[#172554] font-semibold'
                      : 'text-white font-semibold'
                    : useLightHeader
                      ? 'hover:text-[#172554]'
                      : 'hover:text-slate-200'
                }`}
              >
                EN
              </button>
            </div>

            {/* Desktop & Tablet Consultation CTA (hidden < 640px to guarantee zero mobile header crowding; full-width CTA inside mobile drawer) */}
            <a
              href="/konsultasi"
              onClick={(e) => handleNavClick(e, '/konsultasi', 'consultation')}
              aria-current={activeNav === 'consultation' ? 'page' : undefined}
              className={`hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[40px] bg-blue hover:bg-blue-hover text-white font-semibold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeNav === 'consultation'
                  ? useLightHeader
                    ? 'ring-2 ring-blue/40 ring-offset-1 ring-offset-white'
                    : 'ring-2 ring-[#00D2D3]/70 ring-offset-1 ring-offset-[#172554]'
                  : ''
              }`}
            >
              <span>Consultation</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>

            {/* Hamburger Toggle for Mobile & Tablet — Guaranteed >= 44x44px Touch Target */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className={`lg:hidden min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                useLightHeader
                  ? 'bg-slate-50 text-[#172554] border-slate-200 hover:bg-slate-100'
                  : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
              }`}
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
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

        {/* Mobile & Tablet Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#172554] border-t border-white/12 px-4 sm:px-5 py-4 space-y-4 shadow-2xl max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain">
            <nav className="flex flex-col gap-1.5" aria-label="Navigasi Mobile">
              {NAV_ITEMS.map((item) => {
                const isActive = activeNav === item.id;
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const isExpanded = Boolean(mobileExpanded[item.id]);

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
                            ? 'bg-white/12 text-white font-semibold'
                            : 'text-slate-200 hover:text-white hover:bg-white/8 font-medium'
                        }`}
                      >
                        <span className="min-w-0 truncate">{item.label}</span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                            isExpanded ? 'rotate-180 text-cyan-300' : 'rotate-0 text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {isExpanded && (
                        <div
                          id={`mobile-submenu-${item.id}`}
                          className="mt-1.5 ml-2.5 pl-3 border-l border-white/15 space-y-1.5 py-1"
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
                                    ? 'bg-blue/30 text-white font-semibold'
                                    : 'text-slate-200 hover:text-white hover:bg-white/8'
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="text-[13px] font-semibold leading-snug">
                                    {child.label}
                                  </div>
                                  <div className="text-[11px] text-slate-300/85 mt-0.5 leading-snug">
                                    {child.description}
                                  </div>
                                </div>
                                <ChevronRight
                                  className="w-4 h-4 shrink-0 text-slate-400"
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
                        ? 'bg-white/12 text-white font-semibold'
                        : 'text-slate-200 hover:text-white hover:bg-white/8 font-medium'
                    }`}
                  >
                    <span className="min-w-0 truncate">{item.label}</span>
                    <ChevronRight
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#00D2D3]' : 'text-slate-400'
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
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue hover:bg-blue-hover text-white text-sm font-semibold transition-colors shadow-sm"
              >
                <span>Consultation</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-300">Bahasa / Language</span>
                <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300">
                  <button
                    type="button"
                    onClick={() => onSetLang('id')}
                    aria-pressed={currentLang === 'id'}
                    className={`min-w-[44px] min-h-[36px] px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                      currentLang === 'id'
                        ? 'bg-white/15 text-white font-semibold'
                        : 'hover:bg-white/8'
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
                        ? 'bg-white/15 text-white font-semibold'
                        : 'hover:bg-white/8'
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
