import React, { useEffect, useRef, useState } from 'react';
import { type Language } from '../../i18n';
import { recordLeadTouchpoint } from '../../lib/leadTracking';

interface HeaderProps {
  currentLang: Language;
  onSetLang: (lang: Language) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
}

type NavId = 'home' | 'services' | 'pricing' | 'demos' | 'about' | 'contact';

interface DropdownChild {
  label: string;
  description: string;
  href: string;
  icon: string;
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
        icon: 'install_mobile',
      },
      {
        label: 'Digital Marketing Pricing',
        description: 'Google Ads Management Fee bulanan (budget terpisah)',
        href: '/pricing/digital-marketing',
        icon: 'monitoring',
      },
    ],
  },
  { id: 'demos', href: '#inspirasi', label: 'Demo Website' },
  { id: 'about', href: '/about', label: 'About' },
  { id: 'contact', href: '/konsultasi', label: 'Contact' },
];

function resolvePathNavId(pathname: string): NavId {
  const clean = pathname.replace(/\/$/, '') || '/';
  if (clean.startsWith('/services')) return 'services';
  if (clean.startsWith('/pricing') || clean === '/harga') return 'pricing';
  if (clean === '/about') return 'about';
  if (clean === '/konsultasi' || clean === '/kontak') return 'contact';
  if (clean === '/demos' || clean.startsWith('/demo')) return 'demos';
  return 'home';
}

export const Header: React.FC<HeaderProps> = ({
  currentLang,
  onSetLang,
  onNavigate,
  logoVersion,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<NavId | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<Record<string, boolean>>({
    services: false,
    pricing: false,
  });
  const [currentPath, setCurrentPath] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [activeNav, setActiveNav] = useState<NavId>(() =>
    resolvePathNavId(typeof window !== 'undefined' ? window.location.pathname : '/')
  );

  const navContainerRef = useRef<HTMLDivElement>(null);

  // Sync active nav with route changes and homepage scroll
  useEffect(() => {
    const syncActiveNav = () => {
      const cleanPath = window.location.pathname.replace(/\/$/, '') || '/';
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

    syncActiveNav();
    window.addEventListener('scroll', syncActiveNav, { passive: true });
    window.addEventListener('popstate', syncActiveNav);
    return () => {
      window.removeEventListener('scroll', syncActiveNav);
      window.removeEventListener('popstate', syncActiveNav);
    };
  }, []);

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
    <header className="fixed top-0 left-0 right-0 w-full z-40 bg-navy/95 backdrop-blur-md border-b border-white/10 transition-colors">
      <div
        ref={navContainerRef}
        className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4"
      >
        {/* Left: Official Full Brand Identity */}
        <a
          href="/"
          onClick={(e) => handleNavClick(e, '/', 'home')}
          className="flex items-center gap-2.5 group shrink-0 min-w-0"
          aria-label="Smart Tech Digital Indonesia Home"
        >
          <div className="h-9 w-9 rounded-lg bg-white/8 border border-white/12 flex items-center justify-center p-1.5 shrink-0">
            <img
              src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
              alt="Logo Smart Tech Digital Indonesia"
              className="w-full h-full object-contain"
              width="36"
              height="36"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
              }}
            />
          </div>
          <span className="font-heading font-bold text-sm sm:text-[15px] xl:text-base text-white tracking-tight whitespace-nowrap shrink-0 group-hover:text-blue-soft transition-colors">
            Smart Tech Digital Indonesia
          </span>
        </a>

        {/* Center: 6 Navigation Items in Required Order with Services & Pricing Dropdowns (Desktop) */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden lg:flex items-center gap-5 xl:gap-6 text-[13px] font-medium"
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
                  onMouseEnter={() => setOpenDropdown(item.id)}
                  onMouseLeave={() => setOpenDropdown(null)}
                >
                  <button
                    type="button"
                    onClick={() => setOpenDropdown((prev) => (prev === item.id ? null : item.id))}
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    className={`py-2 inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 relative cursor-pointer ${
                      isActive || isOpen
                        ? 'text-white font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`material-symbols-outlined text-[16px] transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-cyan-300' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    >
                      expand_more
                    </span>
                    {isActive && (
                      <span
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue rounded-full"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {/* Dropdown Panel */}
                  {isOpen && (
                    <div
                      role="menu"
                      aria-label={`Submenu ${item.label}`}
                      className="absolute left-0 top-full pt-2 w-[340px] z-50"
                    >
                      <div className="rounded-xl bg-white border border-slate-200 shadow-xl p-2 space-y-1">
                        {item.children.map((child) => {
                          const isChildActive = currentPath === child.href;
                          return (
                            <a
                              key={child.href}
                              role="menuitem"
                              href={child.href}
                              onClick={(e) => handleNavClick(e, child.href, item.id)}
                              className={`flex items-start gap-3 p-3 rounded-lg transition-colors ${
                                isChildActive
                                  ? 'bg-[#F0F7FF] text-navy'
                                  : 'text-slate-700 hover:bg-slate-50 hover:text-navy'
                              }`}
                            >
                              <div
                                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                  isChildActive
                                    ? 'bg-blue text-white'
                                    : 'bg-[#F0F7FF] text-blue'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                                  {child.icon}
                                </span>
                              </div>
                              <div className="min-w-0">
                                <div className="text-[13px] font-semibold text-navy leading-snug">
                                  {child.label}
                                </div>
                                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                                  {child.description}
                                </p>
                              </div>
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
                className={`py-2 transition-colors whitespace-nowrap shrink-0 relative ${
                  isActive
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

        {/* Right: Language Switcher + Primary CTA + Mobile Toggle */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div
            className="hidden sm:flex items-center text-[11px] font-mono text-slate-400"
            role="group"
            aria-label="Pilih Bahasa"
          >
            <button
              type="button"
              onClick={() => onSetLang('id')}
              className={`px-1.5 py-1 transition-colors cursor-pointer ${
                currentLang === 'id' ? 'text-white font-semibold' : 'hover:text-slate-200'
              }`}
            >
              ID
            </button>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <button
              type="button"
              onClick={() => onSetLang('en')}
              className={`px-1.5 py-1 transition-colors cursor-pointer ${
                currentLang === 'en' ? 'text-white font-semibold' : 'hover:text-slate-200'
              }`}
            >
              EN
            </button>
          </div>

          <a
            href="/konsultasi"
            onClick={(e) => handleNavClick(e, '/konsultasi', 'contact')}
            className="inline-flex items-center justify-center gap-1.5 bg-blue hover:bg-blue-hover text-white font-semibold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>{currentLang === 'en' ? 'Consultation' : 'Konsultasi'}</span>
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              arrow_forward
            </span>
          </a>

          {/* Hamburger Toggle for Mobile & Tablet */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden w-9 h-9 rounded-lg bg-white/8 flex items-center justify-center text-slate-200 hover:text-white border border-white/12 transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
          >
            <span className="material-symbols-outlined text-xl">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-navy border-b border-white/12 px-5 py-4 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto">
          <nav className="flex flex-col gap-1" aria-label="Navigasi Mobile">
            {NAV_ITEMS.map((item) => {
              const isActive = activeNav === item.id;
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isExpanded = Boolean(mobileExpanded[item.id]);

              if (hasChildren && item.children) {
                return (
                  <div key={item.id} className="rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setMobileExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      aria-expanded={isExpanded}
                      className={`w-full px-3 py-2.5 rounded-lg text-sm transition-colors flex items-center justify-between cursor-pointer ${
                        isActive || isExpanded
                          ? 'bg-white/10 text-white font-semibold'
                          : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`material-symbols-outlined text-lg transition-transform ${
                          isExpanded ? 'rotate-180 text-cyan-300' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      >
                        expand_more
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="mt-1 ml-3 pl-3 border-l border-white/15 space-y-1 py-1">
                        {item.children.map((child) => {
                          const isChildActive = currentPath === child.href;
                          return (
                            <a
                              key={child.href}
                              href={child.href}
                              onClick={(e) => handleNavClick(e, child.href, item.id)}
                              className={`block px-3 py-2 rounded-lg transition-colors ${
                                isChildActive
                                  ? 'bg-blue/25 text-white font-semibold'
                                  : 'text-slate-300 hover:text-white hover:bg-white/5'
                              }`}
                            >
                              <div className="text-xs font-semibold">{child.label}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {child.description}
                              </div>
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
                  className={`px-3 py-2.5 rounded-lg text-sm transition-colors flex items-center justify-between ${
                    isActive
                      ? 'bg-white/10 text-white font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 font-medium'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-blue" aria-hidden="true" />
                  )}
                </a>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 text-xs font-mono text-slate-400">
              <button
                type="button"
                onClick={() => onSetLang('id')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  currentLang === 'id' ? 'bg-white/15 text-white font-semibold' : ''
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => onSetLang('en')}
                className={`px-2.5 py-1 rounded cursor-pointer ${
                  currentLang === 'en' ? 'bg-white/15 text-white font-semibold' : ''
                }`}
              >
                EN
              </button>
            </div>
            <a
              href="/konsultasi"
              onClick={(e) => handleNavClick(e, '/konsultasi', 'contact')}
              className="flex-1 text-center py-2.5 px-4 rounded-lg bg-blue hover:bg-blue-hover text-white text-sm font-semibold transition-colors"
            >
              {currentLang === 'en' ? 'Consultation' : 'Konsultasi'}
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
