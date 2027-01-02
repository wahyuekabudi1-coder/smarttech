import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { ArrowLeft, ArrowRight, ShieldAlert } from 'lucide-react';
import { LanguageProvider, useLanguage } from './i18n';
import type { AdminNotification, LeadSourceCategory, PermissionKey } from './types';
import { initLeadAttribution, recordLeadTouchpoint } from './lib/leadTracking';
import { applyRouteSeoToDocument } from './lib/seo';
import {
  adminFetch,
  checkAdminSessionStatus,
  clearAdminSession,
  getAdminUser,
  hasAdminPermission,
  isMarketingUser,
  isSuperAdminUser,
  lockoutAdminSession,
  onAdminUnauthorized,
  type AdminUserInfo,
} from './lib/adminAuthClient';

import { Header } from './components/public/Header';
import { Hero } from './components/public/Hero';
import { EngineeringBanner } from './components/public/EngineeringBanner';
import { ServicesSection } from './components/public/ServicesSection';
import { PricingSection, type SelectedPricingPayload } from './components/public/PricingSection';
import type { SelectedDigitalMarketingPayload } from './components/public/DigitalMarketingPricingSection';
import type { SelectedMobileAppPayload } from './components/public/MobileAppPricingSection';
import type { SelectedServicePayload } from './components/public/ServicesCategoryPage';
import type { MobilePlatformOption } from './data/pricingPackages';
import { Footer } from './components/public/Footer';
import { DemoShowcaseSection } from './components/public/DemoShowcaseSection';
import { FloatingCustomerSupport } from './components/public/FloatingCustomerSupport';
import { DEMO_WEBSITES, type DemoWebsiteConfig } from './data/demoWebsites';
import type { MobileAppShowcaseItem } from './data/mobileDemos';
import { ProcessTestimonialsSection } from './components/public/ProcessTestimonialsSection';
import { TechnologyWave } from './components/public/TechVisualMotifs';
import type { ActiveImpersonationBanner, AdminPrimarySection } from './components/admin/AdminLayout';
import type { PortalImpersonationMeta } from './components/portal/PortalDashboard';
import { Toast, type ToastData } from './components/common/Toast';
import { PageBreadcrumb } from './components/common/PageBreadcrumb';
import {
  getInitialLogoVersion,
  persistLogoVersion,
  setActiveBrandLogoUrl,
} from './lib/imageOptimization';
import type { MarketingAccountPublic, PortfolioMediaOverride } from './types';
import { loadDemoFullProfile } from './data/demoFullProfileLoader';

// Lazy-loaded Private Demo Gate & Private Demo Bundles (never shipped eagerly on initial bundle)
const DemoAccessGate = React.lazy(() =>
  import('./components/public/DemoAccessGate').then((m) => ({ default: m.DemoAccessGate }))
);
const DemoAccessPage = React.lazy(() =>
  import('./components/public/DemoAccessPage').then((m) => ({ default: m.DemoAccessPage }))
);
const DemoWebsiteView = React.lazy(() =>
  import('./components/demo/DemoWebsiteView').then((m) => ({ default: m.DemoWebsiteView }))
);
const ElaneBoutiqueApp = React.lazy(() =>
  import('./components/elane-boutique/ElaneBoutiqueApp').then((m) => ({
    default: m.ElaneBoutiqueApp,
  }))
);
const TumpangGoApp = React.lazy(() =>
  import('./components/mobile-demos/TumpangGoApp').then((m) => ({ default: m.TumpangGoApp }))
);
const MarketplaceApp = React.lazy(() =>
  import('./components/mobile-demos/MarketplaceApp').then((m) => ({ default: m.MarketplaceApp }))
);
const SmartPosApp = React.lazy(() =>
  import('./components/demo/smartpos/SmartPosApp').then((m) => ({ default: m.SmartPosApp }))
);

// Lazy-loaded secondary public routes & modals
const PortfolioSection = React.lazy(() =>
  import('./components/public/PortfolioSection').then((m) => ({ default: m.PortfolioSection }))
);
const AboutSection = React.lazy(() =>
  import('./components/public/AboutSection').then((m) => ({ default: m.AboutSection }))
);
const InquirySection = React.lazy(() =>
  import('./components/public/InquirySection').then((m) => ({ default: m.InquirySection }))
);
const ServicesCategoryPage = React.lazy(() =>
  import('./components/public/ServicesCategoryPage').then((m) => ({
    default: m.ServicesCategoryPage,
  }))
);
const DigitalMarketingPricingSection = React.lazy(() =>
  import('./components/public/DigitalMarketingPricingSection').then((m) => ({
    default: m.DigitalMarketingPricingSection,
  }))
);
const MobileAppPricingSection = React.lazy(() =>
  import('./components/public/MobileAppPricingSection').then((m) => ({
    default: m.MobileAppPricingSection,
  }))
);
const ServiceDetailModal = React.lazy(() =>
  import('./components/public/ServiceDetailModal').then((m) => ({ default: m.ServiceDetailModal }))
);
const PortfolioDetailModal = React.lazy(() =>
  import('./components/public/PortfolioDetailModal').then((m) => ({
    default: m.PortfolioDetailModal,
  }))
);
const PrivacyPolicyView = React.lazy(() =>
  import('./components/public/PrivacyPolicyView').then((m) => ({ default: m.PrivacyPolicyView }))
);

// Lazy-loaded Admin Dashboard Workspace (24 views isolated from public & demo initial bundles)
const AdminLogin = React.lazy(() =>
  import('./components/admin/AdminLogin').then((m) => ({ default: m.AdminLogin }))
);
const AdminLayout = React.lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const DashboardView = React.lazy(() =>
  import('./components/admin/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const LeadsSalesHubView = React.lazy(() =>
  import('./components/admin/LeadsSalesHubView').then((m) => ({ default: m.LeadsSalesHubView }))
);
const DemoAccessAdminHub = React.lazy(() =>
  import('./components/admin/DemoAccessAdminHub').then((m) => ({ default: m.DemoAccessAdminHub }))
);
const ProjectsHubView = React.lazy(() =>
  import('./components/admin/ProjectsHubView').then((m) => ({ default: m.ProjectsHubView }))
);
const FinanceHubView = React.lazy(() =>
  import('./components/admin/FinanceHubView').then((m) => ({ default: m.FinanceHubView }))
);
const WebsiteDemoHubView = React.lazy(() =>
  import('./components/admin/WebsiteDemoHubView').then((m) => ({ default: m.WebsiteDemoHubView }))
);
const MarketingDemoDashboardView = React.lazy(() =>
  import('./components/admin/MarketingDemoDashboardView').then((m) => ({
    default: m.MarketingDemoDashboardView,
  }))
);
const LeadsView = React.lazy(() =>
  import('./components/admin/LeadsView').then((m) => ({ default: m.LeadsView }))
);
const ConsultationsView = React.lazy(() =>
  import('./components/admin/ConsultationsView').then((m) => ({ default: m.ConsultationsView }))
);
const ClientsView = React.lazy(() =>
  import('./components/admin/ClientsView').then((m) => ({ default: m.ClientsView }))
);
const ProposalsView = React.lazy(() =>
  import('./components/admin/ProposalsView').then((m) => ({ default: m.ProposalsView }))
);
const ProjectsView = React.lazy(() =>
  import('./components/admin/ProjectsView').then((m) => ({ default: m.ProjectsView }))
);
const InvoicesView = React.lazy(() =>
  import('./components/admin/InvoicesView').then((m) => ({ default: m.InvoicesView }))
);
const SettingsView = React.lazy(() =>
  import('./components/admin/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const MarketingHubView = React.lazy(() =>
  import('./components/admin/MarketingHubView').then((m) => ({ default: m.MarketingHubView }))
);
const TeamManagementView = React.lazy(() =>
  import('./components/admin/TeamManagementView').then((m) => ({ default: m.TeamManagementView }))
);
const UsersRolesView = React.lazy(() =>
  import('./components/admin/UsersRolesView').then((m) => ({ default: m.UsersRolesView }))
);
const SystemHubView = React.lazy(() =>
  import('./components/admin/SystemHubView').then((m) => ({ default: m.SystemHubView }))
);

// Lazy-loaded Client Portal & Marketing Portal
const PortalLogin = React.lazy(() =>
  import('./components/portal/PortalLogin').then((m) => ({ default: m.PortalLogin }))
);
const PortalDashboard = React.lazy(() =>
  import('./components/portal/PortalDashboard').then((m) => ({ default: m.PortalDashboard }))
);
const MarketingLogin = React.lazy(() =>
  import('./components/marketing/MarketingLogin').then((m) => ({ default: m.MarketingLogin }))
);
const MarketingDashboard = React.lazy(() =>
  import('./components/marketing/MarketingDashboard').then((m) => ({
    default: m.MarketingDashboard,
  }))
);

function prefetchDemoBundle(demo: { slug: string; targetRoute: string }): void {
  if (demo.targetRoute === '/elane-boutique') {
    void import('./components/elane-boutique/ElaneBoutiqueApp');
    return;
  }
  if (demo.targetRoute === '/app-demo/tumpanggo') {
    void import('./components/mobile-demos/TumpangGoApp');
    return;
  }
  if (demo.targetRoute === '/app-demo/marketplace') {
    void import('./components/mobile-demos/MarketplaceApp');
    return;
  }
  if (demo.targetRoute === '/demo/smartpos') {
    void import('./components/demo/smartpos/SmartPosApp');
    return;
  }
  void import('./components/demo/DemoWebsiteView');
  void loadDemoFullProfile(demo.slug);
}

const DemoBundleLoadingFallback: React.FC = () => {
  const { bi } = useLanguage();
  return (
    <div className="min-h-screen bg-[#F0F7FF] flex items-center justify-center p-6 font-sans">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-8 py-9 max-w-sm w-full text-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#2F70F2]/20 border-t-[#2F70F2] animate-spin mx-auto mb-4" />
        <div className="text-sm font-bold text-[#171E24]">
          {bi('Memuat Private Demo...', 'Loading Private Demo...')}
        </div>
      </div>
    </div>
  );
};

const RouteLoadingFallback: React.FC = () => (
  <div className="min-h-[60vh] bg-[#F0F7FF] flex items-center justify-center p-6 font-sans">
    <div className="w-9 h-9 rounded-full border-4 border-[#2F70F2]/20 border-t-[#2F70F2] animate-spin" />
  </div>
);

const AppContent: React.FC = () => {
  const [currentPath, setCurrentPath] = useState(
    `${window.location.pathname || '/'}${window.location.search || ''}`
  );
  const { lang: currentLang, setLang: setCurrentLang, bi, t } = useLanguage();
  const [logoVersion, setLogoVersion] = useState<number>(() => getInitialLogoVersion());
  const [portfolioImages, setPortfolioImages] = useState<Record<string, PortfolioMediaOverride>>({});

  // Hydrate permanent Supabase Storage / PostgreSQL media URLs non-blockingly with /public fallback
  // Skipped on private demo entry routes to eliminate non-essential network traffic during demo startup
  const mediaConfigLoadedRef = useRef<boolean>(false);
  useEffect(() => {
    const p = currentPath.split('?')[0].split('#')[0].replace(/\/$/, '') || '/';
    const isPrivateDemoRoute =
      (p.startsWith('/demo') && p !== '/demos') ||
      p === '/private-demo' ||
      p.startsWith('/private-demo/') ||
      p === '/elane-boutique' ||
      p.startsWith('/elane-boutique/') ||
      p.startsWith('/app-demo/');
    if (isPrivateDemoRoute || mediaConfigLoadedRef.current) return;
    mediaConfigLoadedRef.current = true;

    let cancelled = false;
    fetch('/api/public/media-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.success || !json.data) return;
        const { logoUrl, logoVersion: serverLogoVersion, portfolioImages: serverPortfolio } = json.data;
        if (typeof logoUrl === 'string' && logoUrl.trim()) {
          setActiveBrandLogoUrl(logoUrl);
        }
        if (typeof serverLogoVersion === 'number' && serverLogoVersion > 0) {
          persistLogoVersion(serverLogoVersion);
          setLogoVersion(serverLogoVersion);
        }
        if (serverPortfolio && typeof serverPortfolio === 'object') {
          setPortfolioImages(serverPortfolio);
        }
      })
      .catch(() => {
        // Fallback silently to /public static assets
      });
    return () => {
      cancelled = true;
    };
  }, [currentPath]);

  // Public Modals
  const [activeServiceKey, setActiveServiceKey] = useState<string | null>(null);
  const [activeProjectKey, setActiveProjectKey] = useState<string | null>(null);

  // Inquiry Form pre-fills & Attribution
  const [prefillCategory, setPrefillCategory] = useState<string>('website');
  const [prefillIndustry, setPrefillIndustry] = useState<string>('');
  const [prefillServiceInterest, setPrefillServiceInterest] = useState<string>('');
  const [prefillMessage, setPrefillMessage] = useState<string>('');
  const [prefillRequestType, setPrefillRequestType] = useState<string>('Konsultasi Proyek');
  const [prefillLeadSource, setPrefillLeadSource] = useState<LeadSourceCategory | undefined>(undefined);
  const [prefillInterestSource, setPrefillInterestSource] = useState<string>('');
  const [prefillPackageName, setPrefillPackageName] = useState<string>('');
  const [prefillPackagePrice, setPrefillPackagePrice] = useState<string>('');
  const [prefillBudget, setPrefillBudget] = useState<string>('');
  const [prefillIsEnterprise, setPrefillIsEnterprise] = useState<boolean>(false);
  const [prefillServiceLine, setPrefillServiceLine] = useState<
    'Website Development' | 'Mobile Application Development' | 'Digital Marketing' | ''
  >('');
  const [prefillServiceSubcategory, setPrefillServiceSubcategory] = useState<string>('');
  const [prefillCampaignQuota, setPrefillCampaignQuota] = useState<string>('');
  const [prefillSelectedPlatform, setPrefillSelectedPlatform] = useState<MobilePlatformOption | ''>('');

  // Admin Auth & Notifications
  const [adminUser, setAdminUser] = useState<AdminUserInfo | null>(() => getAdminUser());
  const [adminAuthState, setAdminAuthState] = useState<
    'checking' | 'authenticated' | 'unauthenticated' | 'error'
  >(() => {
    if (getAdminUser()) return 'authenticated';
    return (window.location.pathname || '').startsWith('/admin') ? 'checking' : 'unauthenticated';
  });
  const [adminSessionError, setAdminSessionError] = useState<string>('');
  const [adminSessionNotice, setAdminSessionNotice] = useState<string>('');
  const adminAuthenticatedRef = useRef<boolean>(Boolean(getAdminUser()));
  const isFetchingNotifsRef = useRef<boolean>(false);
  const wasOnAdminRouteRef = useRef<boolean>((window.location.pathname || '').startsWith('/admin'));
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);
  const [adminUnreadCount, setAdminUnreadCount] = useState<number>(0);
  const [pendingDemoApprovalsCount, setPendingDemoApprovalsCount] = useState<number>(0);
  const [activeAdminImpersonation, setActiveAdminImpersonation] =
    useState<ActiveImpersonationBanner | null>(null);

  // Portal State
  const [portalClient, setPortalClient] = useState<any>(null);
  const [portalProject, setPortalProject] = useState<any>(null);
  const [portalProjects, setPortalProjects] = useState<any[]>([]);
  const [portalInvoices, setPortalInvoices] = useState<any[]>([]);
  const [portalTickets, setPortalTickets] = useState<any[]>([]);
  const [portalMode, setPortalMode] = useState<'client' | 'impersonation'>('client');
  const [portalImpersonation, setPortalImpersonation] = useState<PortalImpersonationMeta | undefined>(
    undefined
  );
  const [portalChecking, setPortalChecking] = useState<boolean>(false);

  // Marketing Portal Session State (strictly in React memory)
  const [marketingToken, setMarketingToken] = useState<string | null>(null);
  const [marketingUser, setMarketingUser] = useState<MarketingAccountPublic | null>(null);

  // Server-signed Demo Access Session Token (held strictly in memory + HttpOnly cookie)
  const [demoAccessToken, setDemoAccessToken] = useState<string | null>(null);

  // Toast Queue
  const [toasts, setToasts] = useState<ToastData[]>([]);

  const addToast = useCallback(
    (title: string, message: string, type: 'success' | 'info' | 'error' = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const navigate = (path: string) => {
    const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (currentFull !== path) {
      window.history.pushState(null, '', path);
    }
    if (path.split('?')[0].startsWith('/admin') && !adminUser) {
      setAdminAuthState('checking');
    }
    setCurrentPath(path);
    const hashIdx = path.indexOf('#');
    if (hashIdx !== -1) {
      const targetId = path.slice(hashIdx);
      setTimeout(() => {
        const el = document.querySelector(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo(0, 0);
    }
  };

  // Initialize UTM & referrer attribution on first load
  useEffect(() => {
    initLeadAttribution();
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Route-level SEO metadata (Title, Meta Description, Canonical, Robots, OpenGraph, Twitter & JSON-LD)
  useEffect(() => {
    applyRouteSeoToDocument(currentPath, currentLang);
  }, [currentPath, currentLang]);

  const verifyCurrentAdminSession = useCallback(async (options?: { background?: boolean }) => {
    const isBackground = Boolean(options?.background);
    if (!isBackground) {
      setAdminAuthState('checking');
    }
    setAdminSessionError('');
    const result = await checkAdminSessionStatus();
    if (result.status === 'authenticated' && result.user) {
      adminAuthenticatedRef.current = true;
      setAdminUser(result.user);
      setAdminAuthState('authenticated');
      setAdminSessionNotice('');
      setAdminSessionError('');
    } else if (result.status === 'unauthenticated') {
      adminAuthenticatedRef.current = false;
      setAdminUser(null);
      setAdminAuthState('unauthenticated');
      if (result.code && result.code !== 'ADMIN_AUTH_REQUIRED' && result.message) {
        setAdminSessionNotice(result.message);
      }
    } else if (!isBackground) {
      setAdminSessionError(
        result.message || 'Gagal memverifikasi sesi administrator dengan server.'
      );
      setAdminAuthState('error');
    }
  }, []);

  // Verify existing HttpOnly cookie session on initial load / refresh or navigation into /admin/*
  useEffect(() => {
    const isOnAdmin = currentPath.split('?')[0].startsWith('/admin');
    const enteredAdminFromPublic = isOnAdmin && !wasOnAdminRouteRef.current;
    wasOnAdminRouteRef.current = isOnAdmin;

    if (!isOnAdmin) return;
    if (adminUser) {
      adminAuthenticatedRef.current = true;
      if (adminAuthState !== 'authenticated') {
        setAdminAuthState('authenticated');
      }
      if (enteredAdminFromPublic) {
        verifyCurrentAdminSession({ background: true });
      }
      return;
    }

    if (adminAuthState === 'checking' || enteredAdminFromPublic) {
      verifyCurrentAdminSession();
    }
  }, [currentPath, adminUser, adminAuthState, verifyCurrentAdminSession]);

  // Subscribe to global 401 handler ONLY for confirmed admin session termination
  useEffect(() => {
    return onAdminUnauthorized((event) => {
      adminAuthenticatedRef.current = false;
      setAdminUser(null);
      setAdminAuthState('unauthenticated');
      setAdminNotifications([]);
      setAdminUnreadCount(0);
      setPendingDemoApprovalsCount(0);
      if (event.message) {
        setAdminSessionNotice(event.message);
      }
      addToast(
        bi('Sesi Admin Berakhir', 'Admin Session Ended'),
        event.message ||
          bi(
            'Silakan masuk kembali untuk mengakses dashboard admin.',
            'Please sign in again to access the admin dashboard.'
          ),
        'info'
      );
    });
  }, [addToast, bi]);

  // Fetch & poll admin notifications while authenticated on /admin/*
  const fetchAdminNotifications = useCallback(async () => {
    if (!adminAuthenticatedRef.current || !adminUser || isFetchingNotifsRef.current) return;
    isFetchingNotifsRef.current = true;
    try {
      const res = await adminFetch('/api/admin/demo-notifications?limit=50');
      if (!res.ok || !adminAuthenticatedRef.current) return;
      const data = await res.json();
      if (data.success && adminAuthenticatedRef.current) {
        setAdminNotifications(data.data || []);
        setAdminUnreadCount(data.unreadCount || 0);
        setPendingDemoApprovalsCount(data.pendingCount || 0);
      }
    } catch {
      // Network/transient errors must never trigger logout
    } finally {
      isFetchingNotifsRef.current = false;
    }
  }, [adminUser]);

  const fetchActiveImpersonation = useCallback(async () => {
    if (!adminAuthenticatedRef.current || !adminUser) return;
    try {
      const res = await adminFetch('/api/command/impersonation/active');
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.active && json.data) {
        setActiveAdminImpersonation(json.data as ActiveImpersonationBanner);
      } else {
        setActiveAdminImpersonation(null);
      }
    } catch {
      // ignore non-blocking poll errors
    }
  }, [adminUser]);

  const handleExitAdminImpersonation = useCallback(async () => {
    try {
      await fetch('/api/command/impersonation/exit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'SmartTechAdminClient' },
      });
    } catch {
      // ignore
    }
    setActiveAdminImpersonation(null);
    if (portalMode === 'impersonation') {
      setPortalClient(null);
      setPortalProject(null);
      setPortalProjects([]);
      setPortalInvoices([]);
      setPortalTickets([]);
      setPortalMode('client');
      setPortalImpersonation(undefined);
    }
    addToast(
      bi('Mode View as Client Diakhiri', 'View as Client Mode Ended'),
      bi('Anda kembali ke SmartTech Central Command.', 'You have returned to SmartTech Central Command.'),
      'info'
    );
  }, [addToast, bi, portalMode]);

  const isOnAdminRoute = currentPath.split('?')[0].startsWith('/admin');
  useEffect(() => {
    if (adminAuthState !== 'authenticated' || !adminUser || !isOnAdminRoute) return;
    fetchAdminNotifications();
    fetchActiveImpersonation();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchAdminNotifications();
    }, 30000);
    const onVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        fetchAdminNotifications();
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      clearInterval(timer);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [adminAuthState, adminUser, isOnAdminRoute, fetchAdminNotifications, fetchActiveImpersonation]);

  const handleMarkAllNotificationsRead = async () => {
    try {
      await adminFetch('/api/admin/demo-notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      setAdminNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      setAdminUnreadCount(0);
      fetchAdminNotifications();
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (notif: AdminNotification) => {
    try {
      if (!notif.read) {
        setAdminNotifications((prev) =>
          prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
        );
        setAdminUnreadCount((prev) => Math.max(0, prev - 1));
        await adminFetch('/api/admin/demo-notifications/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: notif.id }),
        });
        fetchAdminNotifications();
      }
    } catch {
      // ignore
    }
    if (notif.requestId) {
      navigate(`/admin/demo-approvals?requestId=${encodeURIComponent(notif.requestId)}`);
    } else if (notif.linkUrl) {
      navigate(notif.linkUrl);
    } else {
      navigate('/admin/demo-approvals');
    }
  };

  const handleAdminLogout = async () => {
    adminAuthenticatedRef.current = false;
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'SmartTechAdminClient' },
      });
    } catch {
      // ignore
    }
    clearAdminSession();
    setAdminUser(null);
    setAdminAuthState('unauthenticated');
    setAdminSessionNotice('');
    setAdminSessionError('');
    setAdminNotifications([]);
    setAdminUnreadCount(0);
    setPendingDemoApprovalsCount(0);
    setActiveAdminImpersonation(null);
    addToast(
      bi('Berhasil Keluar', 'Signed Out'),
      bi('Sesi administrator telah diakhiri dengan aman.', 'Your administrator session has been safely ended.'),
      'info'
    );
  };

  const handleAdminLockout = async (): Promise<boolean> => {
    const result = await lockoutAdminSession();
    if (!result.success) {
      addToast(
        bi('Gagal Mengunci Dashboard', 'Failed to Lock Dashboard'),
        result.message ||
          bi(
            'Server atau database sementara tidak tersedia. Silakan coba lagi.',
            'The server or database is temporarily unavailable. Please try again.'
          ),
        'error'
      );
      return false;
    }

    adminAuthenticatedRef.current = false;
    setAdminUser(null);
    setAdminAuthState('unauthenticated');
    setAdminSessionNotice(
      result.message ||
        bi(
          'Dashboard Admin telah dikunci (Lockout). Silakan masuk kembali untuk membuka akses.',
          'The Admin Dashboard has been locked. Please sign in again to restore access.'
        )
    );
    setAdminSessionError('');
    setAdminNotifications([]);
    setAdminUnreadCount(0);
    setPendingDemoApprovalsCount(0);
    setActiveAdminImpersonation(null);
    addToast(
      bi('Dashboard Dikunci', 'Dashboard Locked'),
      bi('Akses Dashboard Admin telah dikunci secara manual.', 'Admin Dashboard access has been manually locked.'),
      'info'
    );
    return true;
  };

  const handleSelectPackage = (
    packageName: string,
    category: string,
    source: LeadSourceCategory = 'Pricing',
    requestType = 'Minta Penawaran Harga'
  ) => {
    recordLeadTouchpoint(source, packageName);
    setPrefillServiceLine('Website Development');
    setPrefillServiceSubcategory(packageName);
    setPrefillCampaignQuota('');
    setPrefillSelectedPlatform('');
    setPrefillCategory(category);
    setPrefillServiceInterest('');
    setPrefillPackageName('');
    setPrefillPackagePrice('');
    setPrefillBudget('');
    setPrefillIsEnterprise(false);
    setPrefillRequestType(requestType);
    setPrefillLeadSource(source);
    setPrefillInterestSource(packageName);
    setPrefillMessage(
      bi(
        `Saya tertarik dengan ${packageName}. Mohon informasi estimasi jadwal pengerjaan dan detail scope.`,
        `I am interested in ${packageName}. Please share the estimated timeline and scope details.`
      )
    );
    navigate('/konsultasi');
  };

  const handleSelectPricingPackage = (selection: SelectedPricingPayload) => {
    const isCustomConsult = selection.packageId === 'custom';
    const label = isCustomConsult
      ? selection.packageName
      : `Website Development — Paket ${selection.packageName} (${selection.priceDisplay})`;

    recordLeadTouchpoint('Pricing', label);
    setPrefillServiceLine('Website Development');
    setPrefillServiceSubcategory('Website Development');
    setPrefillCampaignQuota('');
    setPrefillSelectedPlatform('');
    setPrefillCategory(selection.category);
    setPrefillServiceInterest(selection.serviceInterestLabel);
    setPrefillPackageName(isCustomConsult ? '' : selection.packageName);
    setPrefillPackagePrice(isCustomConsult ? '' : selection.priceDisplay);
    setPrefillBudget(selection.budgetOption || '');
    setPrefillIsEnterprise(Boolean(selection.isEnterprise));
    setPrefillRequestType(selection.requestType);
    setPrefillLeadSource('Pricing');
    setPrefillInterestSource(label);
    setPrefillMessage(
      selection.isEnterprise
        ? bi(
            `Permintaan Penawaran Enterprise Website Development (${selection.priceDisplay}). Silakan lengkapi kebutuhan sistem, jenis integrasi, dan gambaran proyek perusahaan Anda di bawah ini.`,
            `Enterprise Website Development Quotation Request (${selection.priceDisplay}). Please provide your system requirements, integration needs, and project overview below.`
          )
        : isCustomConsult
        ? bi(
            'Permintaan konsultasi pemilihan paket Website Development yang paling sesuai dengan kebutuhan bisnis.',
            'Consultation request to select the most suitable Website Development package for our business needs.'
          )
        : bi(
            `Website Development — Paket ${selection.packageName} (${selection.priceDisplay}). Anda tetap dapat menyesuaikan layanan atau menambahkan fitur tambahan di bawah ini.`,
            `Website Development — ${selection.packageName} Package (${selection.priceDisplay}). You may still customize services or add optional features below.`
          )
    );
    navigate('/konsultasi');
  };

  const handleSelectMobileAppPackage = (selection: SelectedMobileAppPayload) => {
    const isCustomConsult = selection.packageId === 'custom';
    const label = isCustomConsult
      ? `Mobile Application Development — Konsultasi (${selection.selectedPlatform})`
      : `Mobile Application Development — ${selection.packageName} (${selection.selectedPlatform} · ${selection.priceDisplay})`;

    recordLeadTouchpoint('Pricing', label);
    setPrefillServiceLine('Mobile Application Development');
    setPrefillServiceSubcategory('Mobile Application Development');
    setPrefillCampaignQuota('');
    setPrefillSelectedPlatform(selection.selectedPlatform);
    setPrefillCategory('webapp');
    setPrefillServiceInterest('Mobile Application Development');
    setPrefillPackageName(isCustomConsult ? '' : selection.packageName);
    setPrefillPackagePrice(isCustomConsult ? '' : selection.priceDisplay);
    setPrefillBudget(selection.budgetOption || '');
    setPrefillIsEnterprise(Boolean(selection.isEnterprise));
    setPrefillRequestType(selection.requestType);
    setPrefillLeadSource('Pricing');
    setPrefillInterestSource(label);
    setPrefillMessage(
      isCustomConsult
        ? bi(
            `Konsultasi Mobile Application Development (${selection.selectedPlatform}). Mohon jelaskan alur bisnis, integrasi sistem, dan platform target perusahaan Anda.`,
            `Mobile Application Development Consultation (${selection.selectedPlatform}). Please describe your business workflow, system integrations, and target platforms.`
          )
        : bi(
            `Mobile Application Development — ${selection.packageName} untuk platform ${selection.selectedPlatform} (${selection.priceDisplay}). Catatan: Biaya Pengembangan Saja — Biaya Pihak Ketiga Tidak Termasuk.`,
            `Mobile Application Development — ${selection.packageName} for ${selection.selectedPlatform} (${selection.priceDisplay}). Note: Development Fee Only — Third-Party Costs Not Included.`
          )
    );
    navigate('/konsultasi');
  };

  const handleSelectDigitalMarketingPackage = (selection: SelectedDigitalMarketingPayload) => {
    const isCustomConsult = selection.packageId === 'custom';
    const label = isCustomConsult
      ? 'Digital Marketing — Konsultasi Google Ads Management'
      : `Digital Marketing — Google Ads Management Paket ${selection.packageName} (${selection.priceDisplay} · ${selection.campaignQuota})`;

    recordLeadTouchpoint('Pricing', label);
    setPrefillServiceLine('Digital Marketing');
    setPrefillServiceSubcategory(selection.subcategory || 'Google Ads Management');
    setPrefillCampaignQuota(isCustomConsult ? '' : selection.campaignQuota);
    setPrefillSelectedPlatform('');
    setPrefillCategory('marketing');
    setPrefillServiceInterest('Digital Marketing');
    setPrefillPackageName(isCustomConsult ? '' : selection.packageName);
    setPrefillPackagePrice(isCustomConsult ? '' : selection.priceDisplay);
    setPrefillBudget(
      selection.packageId === 'dm-starter'
        ? 'Di bawah Rp3 juta'
        : selection.packageId === 'dm-professional'
        ? 'Di bawah Rp3 juta'
        : selection.packageId === 'dm-business'
        ? 'Rp3–5 juta'
        : selection.packageId === 'dm-enterprise'
        ? 'Rp5–10 juta'
        : ''
    );
    setPrefillIsEnterprise(false);
    setPrefillRequestType(isCustomConsult ? 'Konsultasi Proyek' : 'Minta Penawaran Harga');
    setPrefillLeadSource('Pricing');
    setPrefillInterestSource(label);
    setPrefillMessage(
      isCustomConsult
        ? bi(
            'Konsultasi strategi Digital Marketing & Google Ads Management. Hanya Biaya Manajemen — Anggaran Iklan dibayarkan langsung ke Google oleh klien.',
            'Digital Marketing & Google Ads Management strategy consultation. Management Fee Only — Advertising budget is paid directly to Google by the client.'
          )
        : bi(
            `Google Ads Management — Paket ${selection.packageName} (${selection.priceDisplay}, ${selection.campaignQuota}). Catatan: Hanya Biaya Manajemen — Anggaran Iklan Tidak Termasuk (dibayarkan terpisah langsung ke Google).`,
            `Google Ads Management — ${selection.packageName} Package (${selection.priceDisplay}, ${selection.campaignQuota}). Note: Management Fee Only — Advertising Budget Not Included (paid directly to Google).`
          )
    );
    navigate('/konsultasi');
  };

  const handleSelectServiceItem = (payload: SelectedServicePayload) => {
    const label = `${payload.serviceLine} — ${payload.serviceSubcategory}`;
    recordLeadTouchpoint('Services', label);
    setPrefillServiceLine(payload.serviceLine);
    setPrefillServiceSubcategory(payload.serviceSubcategory);
    setPrefillCampaignQuota('');
    setPrefillSelectedPlatform(
      payload.serviceLine === 'Mobile Application Development' ? 'Android + iOS' : ''
    );
    setPrefillCategory(
      payload.serviceLine === 'Digital Marketing'
        ? 'marketing'
        : payload.serviceLine === 'Mobile Application Development'
          ? 'webapp'
          : 'website'
    );
    setPrefillServiceInterest(payload.serviceInterestLabel);
    setPrefillPackageName('');
    setPrefillPackagePrice('');
    setPrefillBudget('');
    setPrefillIsEnterprise(false);
    setPrefillRequestType('Konsultasi Proyek');
    setPrefillLeadSource('Services');
    setPrefillInterestSource(label);
    setPrefillMessage(
      payload.serviceLine === 'Digital Marketing'
        ? bi(
            `Konsultasi layanan ${payload.serviceSubcategory} (Digital Marketing). Mohon lengkapi detail bisnis dan estimasi anggaran iklan terpisah di bawah ini.`,
            `${payload.serviceSubcategory} (Digital Marketing) consultation. Please share your business details and estimated separate advertising budget below.`
          )
        : payload.serviceLine === 'Mobile Application Development'
          ? bi(
              `Konsultasi layanan ${payload.serviceSubcategory} (Mobile Application Development). Mohon pilih platform target (Android, iOS, atau Android + iOS) dan jelaskan kebutuhan bisnis Anda.`,
              `${payload.serviceSubcategory} (Mobile Application Development) consultation. Please select your target platform (Android, iOS, or Android + iOS) and describe your business requirements.`
            )
          : bi(
              `Konsultasi layanan ${payload.serviceSubcategory} (Website Development). Mohon ceritakan gambaran proyek dan kebutuhan utama perusahaan Anda.`,
              `${payload.serviceSubcategory} (Website Development) consultation. Please tell us about your project overview and core business requirements.`
            )
    );
    navigate('/konsultasi');
  };

  // Route Parsing
  const cleanPath = currentPath.split('?')[0].split('#')[0].replace(/\/$/, '') || '/';

  // Hydrate /portal session (supports Super Admin View as Client HttpOnly impersonation cookie)
  useEffect(() => {
    if (cleanPath !== '/portal' && cleanPath !== '/portal/login') return;
    let cancelled = false;
    setPortalChecking(true);
    fetch('/api/portal/session', {
      credentials: 'same-origin',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        if (json.authenticated && json.client) {
          setPortalClient(json.client);
          setPortalProject(json.activeProject || null);
          setPortalProjects(Array.isArray(json.projects) ? json.projects : []);
          setPortalInvoices(Array.isArray(json.invoices) ? json.invoices : []);
          setPortalTickets(Array.isArray(json.supportTickets) ? json.supportTickets : []);
          setPortalMode(json.mode === 'impersonation' ? 'impersonation' : 'client');
          setPortalImpersonation(json.impersonation?.active ? json.impersonation : undefined);
        } else {
          setPortalClient(null);
          setPortalProject(null);
          setPortalProjects([]);
          setPortalInvoices([]);
          setPortalTickets([]);
          setPortalMode('client');
          setPortalImpersonation(undefined);
        }
      })
      .catch(() => {
        // ignore non-blocking session check failure
      })
      .finally(() => {
        if (!cancelled) setPortalChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cleanPath]);

  // 0.4 Privacy Policy & Data Deletion Portal
  if (cleanPath === '/privacy' || cleanPath === '/privacy-policy') {
    return (
      <>
        <Suspense fallback={<RouteLoadingFallback />}>
          <PrivacyPolicyView onNavigate={navigate} logoVersion={logoVersion} />
        </Suspense>
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 0.4b Common Demo Access Code Entry Point (/demo-access)
  if (cleanPath === '/demo-access') {
    return (
      <>
        <Suspense fallback={<RouteLoadingFallback />}>
          <DemoAccessPage
            onTokenIssued={setDemoAccessToken}
            onNavigate={navigate}
            logoVersion={logoVersion}
          />
        </Suspense>
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 0.5 Standalone Custom Fashion Rental & Online Boutique Demo (ÉLANE BOUTIQUE — Gated by Server-Verified Private Demo Access)
  if (cleanPath === '/elane-boutique' || cleanPath.startsWith('/elane-boutique/')) {
    return (
      <>
        <Suspense fallback={<DemoBundleLoadingFallback />}>
          <DemoAccessGate
            key="fashion-boutique"
            slugOrAlias="fashion-boutique"
            demoToken={demoAccessToken}
            onTokenIssued={setDemoAccessToken}
            onTokenCleared={() => setDemoAccessToken(null)}
            onPrefetchDemo={prefetchDemoBundle}
            onNavigate={navigate}
            logoVersion={logoVersion}
          >
            {() => (
              <Suspense fallback={<DemoBundleLoadingFallback />}>
                <ElaneBoutiqueApp
                  currentPath={currentPath}
                  onNavigate={navigate}
                />
              </Suspense>
            )}
          </DemoAccessGate>
        </Suspense>
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 0.6 Standalone Mobile App Demos (Protected by Server-Verified Private Demo Access — No Direct URL Bypass, including all subpaths)
  if (cleanPath === '/app-demo' || cleanPath.startsWith('/app-demo/')) {
    const appParts = cleanPath.split('/').filter(Boolean); // e.g. ['app-demo', 'tumpanggo', 'checkout']
    const rawAppSlug = appParts[1] || 'tumpanggo';
    const appSlug =
      rawAppSlug === 'tumpanggo'
        ? 'tumpanggo'
        : rawAppSlug === 'marketplace'
          ? 'marketplace-app'
          : rawAppSlug;
    return (
      <>
        <Suspense fallback={<DemoBundleLoadingFallback />}>
          <DemoAccessGate
            key={appSlug}
            slugOrAlias={appSlug}
            demoToken={demoAccessToken}
            onTokenIssued={setDemoAccessToken}
            onTokenCleared={() => setDemoAccessToken(null)}
            onPrefetchDemo={prefetchDemoBundle}
            onNavigate={navigate}
            logoVersion={logoVersion}
          >
            {() => (
              <Suspense fallback={<DemoBundleLoadingFallback />}>
                {appSlug === 'tumpanggo' ? (
                  <TumpangGoApp
                    onNavigate={navigate}
                    onConsultMobileApp={(appName) => {
                      recordLeadTouchpoint('Demo Showcase', `Demo Aplikasi: ${appName}`);
                      setPrefillServiceLine('Mobile Application Development');
                      setPrefillServiceSubcategory('Mobile Application Development');
                      setPrefillSelectedPlatform('Android + iOS');
                      setPrefillCategory('webapp');
                      setPrefillServiceInterest('Mobile Application Development');
                      setPrefillRequestType('Konsultasi Proyek');
                      setPrefillLeadSource('Demo Showcase');
                      setPrefillInterestSource(`Demo Aplikasi: ${appName}`);
                      setPrefillMessage(
                        bi(
                          `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) untuk bisnis kami.`,
                          `Interested in developing a mobile application similar to ${appName} (Android & iOS) for our business.`
                        )
                      );
                      navigate('/konsultasi');
                    }}
                  />
                ) : (
                  <MarketplaceApp
                    onNavigate={navigate}
                    onConsultMobileApp={(appName) => {
                      recordLeadTouchpoint('Demo Showcase', `Demo Aplikasi: ${appName}`);
                      setPrefillServiceLine('Mobile Application Development');
                      setPrefillServiceSubcategory('Mobile Application Development');
                      setPrefillSelectedPlatform('Android + iOS');
                      setPrefillCategory('webapp');
                      setPrefillServiceInterest('Mobile Application Development');
                      setPrefillRequestType('Konsultasi Proyek');
                      setPrefillLeadSource('Demo Showcase');
                      setPrefillInterestSource(`Demo Aplikasi: ${appName}`);
                      setPrefillMessage(
                        bi(
                          `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) lengkap dengan Dashboard Penjual & Admin.`,
                          `Interested in developing a mobile application similar to ${appName} (Android & iOS) complete with Seller & Admin Dashboards.`
                        )
                      );
                      navigate('/konsultasi');
                    }}
                  />
                )}
              </Suspense>
            )}
          </DemoAccessGate>
        </Suspense>
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 1. Client Portal
  if (cleanPath === '/portal' || cleanPath === '/portal/login') {
    if (portalChecking && !portalClient) {
      return (
        <>
          <div className="min-h-screen bg-[#F0F7FF] flex items-center justify-center p-6 font-body">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-8 py-9 max-w-sm w-full text-center space-y-3">
              <div className="w-10 h-10 rounded-full border-4 border-[#2F70F2]/20 border-t-[#2F70F2] animate-spin mx-auto" />
              <div className="font-heading font-bold text-sm text-[#171E24]">
                {bi('Memuat Portal Klien...', 'Loading Client Portal...')}
              </div>
            </div>
          </div>
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }
    if (portalClient) {
      return (
        <>
          <Suspense fallback={<RouteLoadingFallback />}>
            <PortalDashboard
              client={portalClient}
              initialProject={portalProject}
              projectsList={portalProjects}
              initialInvoices={portalInvoices}
              initialSupportTickets={portalTickets}
              mode={portalMode}
              impersonation={portalImpersonation}
              onExitImpersonation={() => {
                const targetClientId = portalClient?.id;
                setActiveAdminImpersonation(null);
                setPortalClient(null);
                setPortalProject(null);
                setPortalProjects([]);
                setPortalInvoices([]);
                setPortalTickets([]);
                setPortalMode('client');
                setPortalImpersonation(undefined);
                navigate(targetClientId ? `/admin/clients/${targetClientId}` : '/admin/clients');
              }}
              onLogout={() => {
                setPortalClient(null);
                setPortalProject(null);
                setPortalProjects([]);
                setPortalInvoices([]);
                setPortalTickets([]);
                setPortalMode('client');
                setPortalImpersonation(undefined);
                navigate('/portal');
              }}
              onNavigate={navigate}
              onToast={addToast}
              logoVersion={logoVersion}
            />
          </Suspense>
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }
    return (
      <>
        <Suspense fallback={<RouteLoadingFallback />}>
          <PortalLogin
            onLoginSuccess={(client, activeProj, extra) => {
              setPortalClient(client);
              setPortalProject(activeProj);
              setPortalProjects(extra?.projects || (activeProj ? [activeProj] : []));
              setPortalInvoices(extra?.invoices || []);
              setPortalTickets(extra?.supportTickets || []);
              setPortalMode('client');
              setPortalImpersonation(undefined);
              addToast(
                bi('Berhasil Masuk', 'Sign In Successful'),
                bi(`Selamat datang, ${client.name || client.company}!`, `Welcome, ${client.name || client.company}!`)
              );
            }}
            onNavigate={navigate}
            logoVersion={logoVersion}
          />
        </Suspense>
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 1.2 Isolated Marketing Referral Dashboard (/marketing, /marketing/login)
  if (cleanPath === '/marketing' || cleanPath === '/marketing/login') {
    if (marketingToken && marketingUser) {
      return (
        <>
          <Suspense fallback={<RouteLoadingFallback />}>
            <MarketingDashboard
              token={marketingToken}
              user={marketingUser}
              onLogout={() => {
                setMarketingToken(null);
                setMarketingUser(null);
                navigate('/marketing/login');
              }}
              onNavigate={navigate}
              onToast={addToast}
              logoVersion={logoVersion}
            />
          </Suspense>
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }
    return (
      <>
        <Suspense fallback={<RouteLoadingFallback />}>
          <MarketingLogin
            onLoginSuccess={(token, user) => {
              setMarketingToken(token);
              setMarketingUser(user);
              addToast(
                bi('Berhasil Masuk', 'Sign In Successful'),
                bi(`Selamat datang, ${user.name}!`, `Welcome, ${user.name}!`)
              );
              navigate('/marketing');
            }}
            onNavigate={navigate}
            logoVersion={logoVersion}
          />
        </Suspense>
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 1.5 Interactive Business Demo Websites (/demo/* and /private-demo/* — Mandatory Server-Verified Access Gate)
  const isPrivateDemoRoute =
    (cleanPath.startsWith('/demo') && cleanPath !== '/demos') ||
    cleanPath === '/private-demo' ||
    cleanPath.startsWith('/private-demo/');
  if (isPrivateDemoRoute) {
    const parts = cleanPath.split('/').filter(Boolean); // e.g. ['demo', 'fashion-boutique', 'wedding-collection'] or ['private-demo', 'toko-baju']
    const slug = parts[1] || 'toko-baju';
    const subView = parts[2] || '';
    const querySuffix = currentPath.includes('?') ? `?${currentPath.split('?')[1]}` : '';

    return (
      <>
        <Suspense fallback={<DemoBundleLoadingFallback />}>
          <DemoAccessGate
            key={slug}
            slugOrAlias={slug}
            demoToken={demoAccessToken}
            onTokenIssued={setDemoAccessToken}
            onTokenCleared={() => setDemoAccessToken(null)}
            onPrefetchDemo={prefetchDemoBundle}
            onNavigate={navigate}
            logoVersion={logoVersion}
          >
            {(resolvedDemo) => {
              if (resolvedDemo.targetRoute === '/elane-boutique') {
                const restSegments = parts.slice(2).join('/');
                const mappedElanePath = restSegments
                  ? `/elane-boutique/${restSegments}${querySuffix}`
                  : `/elane-boutique${querySuffix}`;
                return (
                  <Suspense fallback={<DemoBundleLoadingFallback />}>
                    <ElaneBoutiqueApp
                      currentPath={mappedElanePath}
                      onNavigate={navigate}
                    />
                  </Suspense>
                );
              }

            if (resolvedDemo.targetRoute === '/app-demo/tumpanggo') {
              return (
                <Suspense fallback={<DemoBundleLoadingFallback />}>
                  <TumpangGoApp
                    onNavigate={navigate}
                    onConsultMobileApp={(appName) => {
                      recordLeadTouchpoint('Demo Showcase', `Demo Aplikasi: ${appName}`);
                      setPrefillServiceLine('Mobile Application Development');
                      setPrefillServiceSubcategory('Mobile Application Development');
                      setPrefillSelectedPlatform('Android + iOS');
                      setPrefillCategory('webapp');
                      setPrefillServiceInterest('Mobile Application Development');
                      setPrefillRequestType('Konsultasi Proyek');
                      setPrefillLeadSource('Demo Showcase');
                      setPrefillInterestSource(`Demo Aplikasi: ${appName}`);
                      setPrefillMessage(
                        bi(
                          `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) untuk bisnis kami.`,
                          `Interested in developing a mobile application similar to ${appName} (Android & iOS) for our business.`
                        )
                      );
                      navigate('/konsultasi');
                    }}
                  />
                </Suspense>
              );
            }

            if (resolvedDemo.targetRoute === '/app-demo/marketplace') {
              return (
                <Suspense fallback={<DemoBundleLoadingFallback />}>
                  <MarketplaceApp
                    onNavigate={navigate}
                    onConsultMobileApp={(appName) => {
                      recordLeadTouchpoint('Demo Showcase', `Demo Aplikasi: ${appName}`);
                      setPrefillServiceLine('Mobile Application Development');
                      setPrefillServiceSubcategory('Mobile Application Development');
                      setPrefillSelectedPlatform('Android + iOS');
                      setPrefillCategory('webapp');
                      setPrefillServiceInterest('Mobile Application Development');
                      setPrefillRequestType('Konsultasi Proyek');
                      setPrefillLeadSource('Demo Showcase');
                      setPrefillInterestSource(`Demo Aplikasi: ${appName}`);
                      setPrefillMessage(
                        bi(
                          `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) lengkap dengan Dashboard Penjual & Admin.`,
                          `Interested in developing a mobile application similar to ${appName} (Android & iOS) complete with Seller & Admin Dashboards.`
                        )
                      );
                      navigate('/konsultasi');
                    }}
                  />
                </Suspense>
              );
            }

            if (resolvedDemo.targetRoute === '/demo/smartpos') {
              return (
                <Suspense fallback={<DemoBundleLoadingFallback />}>
                  <SmartPosApp
                    onNavigate={navigate}
                    onConsultApp={(appName) => {
                      recordLeadTouchpoint('Demo Showcase', `Demo Aplikasi: ${appName}`);
                      setPrefillServiceLine('Mobile Application Development');
                      setPrefillServiceSubcategory('Mobile Application Development');
                      setPrefillSelectedPlatform('Android');
                      setPrefillCategory('webapp');
                      setPrefillServiceInterest('POS & Accounting System');
                      setPrefillRequestType('Konsultasi Proyek');
                      setPrefillLeadSource('Demo Showcase');
                      setPrefillInterestSource(`Demo Aplikasi: ${appName}`);
                      setPrefillMessage(
                        bi(
                          `Tertarik mengembangkan sistem ${appName} (Website Demo & Aplikasi Android) untuk operasional bisnis kami.`,
                          `Interested in developing a ${appName} system (Web & Android App) for our business operations.`
                        )
                      );
                      navigate('/konsultasi');
                    }}
                  />
                </Suspense>
              );
            }

            return (
              <Suspense fallback={<DemoBundleLoadingFallback />}>
                <DemoWebsiteView
                  slug={resolvedDemo.slug}
                  subView={subView}
                  onNavigate={navigate}
                  onConsultFullStack={(demoSlug, businessName, categoryTitle, requestType = 'Konsultasi Proyek') => {
                    const cfg = DEMO_WEBSITES[demoSlug];
                    const demoInterestLabel = `Demo: ${categoryTitle} (${businessName})`;
                    recordLeadTouchpoint('Demo Showcase', demoInterestLabel);
                    setPrefillCategory(cfg?.leadCategoryKey || 'website');
                    setPrefillIndustry(cfg?.leadFormIndustry || '');
                    setPrefillServiceInterest(cfg?.leadFormService || '');
                    setPrefillRequestType(requestType);
                    setPrefillLeadSource('Demo Showcase');
                    setPrefillInterestSource(demoInterestLabel);
                    setPrefillMessage(
                      requestType === 'Minta Demo'
                        ? bi(
                            `Permintaan Demo Khusus terinspirasi dari ${categoryTitle} (${businessName} — ${cfg?.industryLabel || 'Bisnis'}).`,
                            `Custom Demo Request inspired by ${categoryTitle} (${businessName} — ${cfg?.industryLabel || 'Business'}).`
                          )
                        : bi(
                            `Tertarik mengembangkan website full-stack seperti Demo: ${categoryTitle} (${businessName}) dengan integrasi transaksi & database otomatis.`,
                            `Interested in building a full-stack website like Demo: ${categoryTitle} (${businessName}) with automated transaction and database integration.`
                          )
                    );
                    navigate('/konsultasi');
                  }}
                  logoVersion={logoVersion}
                />
              </Suspense>
            );
          }}
          </DemoAccessGate>
        </Suspense>
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 2. Admin Workspace (Protected by Server-Side Persistent Admin Session)
  if (cleanPath.startsWith('/admin')) {
    if (adminAuthState === 'checking') {
      return (
        <>
          <div className="min-h-[100dvh] bg-[#F0F7FF] flex items-center justify-center p-6 font-body">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-8 py-9 max-w-sm w-full text-center space-y-3">
              <div className="w-11 h-11 rounded-full border-4 border-[#2F70F2]/20 border-t-[#2F70F2] animate-spin mx-auto" />
              <div className="font-heading font-bold text-sm text-[#171E24]">
                {bi('Memeriksa Sesi Administrator...', 'Verifying Administrator Session...')}
              </div>
              <p className="text-xs text-slate-500">
                {bi(
                  'Memvalidasi sesi aman Anda dengan server Smart Tech.',
                  'Validating your secure session with the Smart Tech server.'
                )}
              </p>
            </div>
          </div>
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }

    if (adminAuthState === 'error' && !adminUser) {
      return (
        <>
          <div className="min-h-[100dvh] bg-[#F0F7FF] flex items-center justify-center p-4 font-body">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-md w-full text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-2xl">cloud_off</span>
              </div>
              <div className="space-y-1.5">
                <h2 className="font-heading font-extrabold text-lg text-[#171E24]">
                  {bi('Verifikasi Sesi Terganggu', 'Session Verification Interrupted')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {adminSessionError ||
                    bi(
                      'Server sementara tidak merespons saat memeriksa sesi admin Anda.',
                      'The server is temporarily unresponsive while checking your admin session.'
                    )}
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => verifyCurrentAdminSession()}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  {bi('Coba Lagi', 'Try Again')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminSessionError('');
                    setAdminAuthState('unauthenticated');
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {bi('Buka Halaman Login', 'Open Sign-In Page')}
                </button>
              </div>
            </div>
          </div>
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }

    if (!adminUser) {
      return (
        <>
          <Suspense fallback={<RouteLoadingFallback />}>
            <AdminLogin
              onAuthenticated={(user) => {
                adminAuthenticatedRef.current = true;
                setAdminUser(user);
                setAdminAuthState('authenticated');
                setAdminSessionNotice('');
                setAdminSessionError('');
                addToast(
                  bi('Berhasil Masuk', 'Sign In Successful'),
                  bi(`Selamat datang di Smart Tech CRM, ${user.name}.`, `Welcome to Smart Tech CRM, ${user.name}.`)
                );
                if (isMarketingUser(user)) {
                  navigate('/admin/marketing-demo');
                }
              }}
              onNavigate={navigate}
              logoVersion={logoVersion}
              sessionNotice={adminSessionNotice}
            />
          </Suspense>
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }

    let adminView: AdminPrimarySection = 'overview';
    let breadcrumbs = [{ label: bi('Beranda', 'Home'), path: '/admin/dashboard' }];
    let subContent: React.ReactNode = null;
    let requiredPerm: PermissionKey | null = null;
    const queryParams = new URLSearchParams(currentPath.includes('?') ? currentPath.split('?')[1] : '');
    const leadFilterParam = queryParams.get('filter');
    const settingsModeParam = queryParams.get('mode');

    const isMarketingAccount = isMarketingUser(adminUser);

    if (cleanPath === '/admin/marketing-demo' || (isMarketingAccount && cleanPath.startsWith('/admin'))) {
      adminView = 'marketing-demo';
      requiredPerm = 'demo.view';
      breadcrumbs = [{ label: bi('Dashboard Marketing', 'Marketing Dashboard'), path: '/admin/marketing-demo' }];
      subContent = (
        <MarketingDemoDashboardView
          adminUser={adminUser}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin' || cleanPath === '/admin/dashboard') {
      adminView = 'overview';
      requiredPerm = 'command.overview';
      breadcrumbs = [{ label: bi('Beranda', 'Home'), path: '/admin/dashboard' }];
      subContent = (
        <DashboardView
          initialTab="summary"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin/calendar') {
      adminView = 'overview';
      requiredPerm = 'command.overview';
      breadcrumbs.push({ label: bi('Jadwal', 'Schedule'), path: '/admin/calendar' });
      subContent = (
        <DashboardView
          initialTab="schedule"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin/reports') {
      adminView = 'overview';
      requiredPerm = 'command.overview';
      breadcrumbs.push({ label: bi('Laporan', 'Reports'), path: '/admin/reports' });
      subContent = (
        <DashboardView
          initialTab="reports"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin/crm-leads') {
      // Unified alias -> Pelanggan (single place for CRM & Leads)
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push({ label: bi('Pelanggan', 'Customers'), path: '/admin/leads' });
      subContent = (
        <LeadsSalesHubView
          activeTab="all-leads"
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/crm-leads/new') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Pelanggan', 'Customers'), path: '/admin/leads' },
        { label: bi('Tambah Pelanggan', 'Add Customer'), path: cleanPath }
      );
      subContent = (
        <LeadsView
          mode="new"
          basePath="/admin/leads"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath.match(/^\/admin\/crm-leads\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/crm-leads\/([^/]+)\/edit$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Pelanggan', 'Customers'), path: '/admin/leads' },
        { label: match[1], path: `/admin/leads/${match[1]}` },
        { label: bi('Ubah Data', 'Edit'), path: cleanPath }
      );
      subContent = (
        <LeadsView
          mode="edit"
          id={match[1]}
          basePath="/admin/leads"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath.match(/^\/admin\/crm-leads\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/crm-leads\/([^/]+)$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: bi('Pelanggan', 'Customers'), path: '/admin/leads' },
        { label: match[1], path: cleanPath }
      );
      subContent = (
        <LeadsView
          mode="detail"
          id={match[1]}
          basePath="/admin/leads"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin/leads') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      const activeSalesTab =
        leadFilterParam === 'new'
          ? 'new-leads'
          : leadFilterParam === 'followup'
          ? 'followup'
          : 'all-leads';
      breadcrumbs.push({ label: bi('Leads & Pelanggan', 'Leads & Customers'), path: '/admin/leads' });
      if (activeSalesTab === 'new-leads') {
        breadcrumbs.push({ label: bi('Baru Masuk', 'New Leads'), path: '/admin/leads?filter=new' });
      } else if (activeSalesTab === 'followup') {
        breadcrumbs.push({ label: bi('Perlu Dihubungi', 'Follow-up'), path: '/admin/leads?filter=followup' });
      }
      subContent = (
        <LeadsSalesHubView
          activeTab={activeSalesTab}
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/leads/new') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Leads & Pelanggan', 'Leads & Customers'), path: '/admin/leads' },
        { label: bi('Tambah Lead', 'New Lead'), path: cleanPath }
      );
      subContent = <LeadsView mode="new" basePath="/admin/leads" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/leads\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/leads\/([^/]+)\/edit$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Leads & Pelanggan', 'Leads & Customers'), path: '/admin/leads' },
        { label: match[1], path: `/admin/leads/${match[1]}` },
        { label: bi('Ubah Lead', 'Edit Lead'), path: cleanPath }
      );
      subContent = <LeadsView mode="edit" id={match[1]} basePath="/admin/leads" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/leads\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/leads\/([^/]+)$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: bi('Leads & Pelanggan', 'Leads & Customers'), path: '/admin/leads' },
        { label: match[1], path: cleanPath }
      );
      subContent = <LeadsView mode="detail" id={match[1]} basePath="/admin/leads" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/demo-approvals') {
      adminView = 'leads-sales';
      requiredPerm = 'demo.view';
      const queryPart = currentPath.includes('?') ? currentPath.split('?')[1] : '';
      const focusRequestId = new URLSearchParams(queryPart).get('requestId') || undefined;
      breadcrumbs.push(
        { label: bi('Demo Access', 'Demo Access'), path: '/admin/demo-approvals' },
        { label: bi('Demo Requests', 'Demo Requests'), path: '/admin/demo-approvals' }
      );
      subContent = (
        <DemoAccessAdminHub
          initialTab="requests"
          focusRequestId={focusRequestId}
          adminUser={adminUser}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/demo-codes') {
      adminView = 'leads-sales';
      requiredPerm = 'demo.view';
      breadcrumbs.push(
        { label: bi('Demo Access', 'Demo Access'), path: '/admin/demo-approvals' },
        { label: bi('Demo Codes', 'Demo Codes'), path: '/admin/demo-codes' }
      );
      subContent = (
        <DemoAccessAdminHub
          initialTab="codes"
          adminUser={adminUser}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/demo-generate') {
      adminView = 'leads-sales';
      requiredPerm = 'demo.view';
      breadcrumbs.push(
        { label: bi('Demo Access', 'Demo Access'), path: '/admin/demo-approvals' },
        { label: bi('Admin Generate', 'Admin Generate'), path: '/admin/demo-generate' }
      );
      subContent = (
        <DemoAccessAdminHub
          initialTab="generate"
          adminUser={adminUser}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/demo-notifications') {
      adminView = 'leads-sales';
      requiredPerm = 'demo.view';
      breadcrumbs.push(
        { label: bi('Demo Access', 'Demo Access'), path: '/admin/demo-approvals' },
        { label: bi('Demo Requests', 'Demo Requests'), path: '/admin/demo-approvals' }
      );
      subContent = (
        <DemoAccessAdminHub
          initialTab="requests"
          adminUser={adminUser}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/demo-leads') {
      // Consolidated inside Demo Produk hub
      adminView = 'website-demo';
      requiredPerm = 'demo.view';
      breadcrumbs.push(
        { label: bi('Demo Produk', 'Product Demos'), path: '/admin/website-demo' },
        { label: bi('Masa Berlaku & Riwayat', 'Access Window & History'), path: '/admin/demo-leads' }
      );
      subContent = (
        <WebsiteDemoHubView
          initialTab="access-168h"
          onNavigate={navigate}
          onPortfolioUpdated={(nextPortfolio) => setPortfolioImages(nextPortfolio)}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/consultations') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/leads' },
        { label: bi('Konsultasi', 'Consultations'), path: '/admin/consultations' }
      );
      subContent = (
        <LeadsSalesHubView
          activeTab="consultations"
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/consultations/new') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/leads' },
        { label: bi('Konsultasi Baru', 'New Consultation'), path: cleanPath }
      );
      subContent = <ConsultationsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/consultations\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/consultations\/([^/]+)\/edit$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/leads' },
        { label: bi('Ubah Konsultasi', 'Edit Consultation'), path: cleanPath }
      );
      subContent = <ConsultationsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/consultations\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/consultations\/([^/]+)$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/leads' },
        { label: match[1], path: cleanPath }
      );
      subContent = <ConsultationsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/clients') {
      adminView = 'leads-sales';
      requiredPerm = 'clients.view';
      breadcrumbs.push(
        { label: bi('CRM & Sales Management', 'CRM & Sales Management'), path: '/admin/leads' },
        { label: bi('Customers', 'Customers'), path: '/admin/clients' }
      );
      subContent = (
        <LeadsSalesHubView
          activeTab="clients"
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/clients/new') {
      adminView = 'clients-command';
      requiredPerm = 'clients.manage';
      breadcrumbs.push(
        { label: bi('Manajemen Klien', 'Client Management'), path: '/admin/clients' },
        { label: bi('Klien Baru', 'New Client'), path: cleanPath }
      );
      subContent = (
        <ClientsView
          mode="new"
          onNavigate={navigate}
          onToast={addToast}
          onImpersonationStarted={fetchActiveImpersonation}
        />
      );
    } else if (cleanPath.match(/^\/admin\/clients\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/clients\/([^/]+)\/edit$/)!;
      adminView = 'clients-command';
      requiredPerm = 'clients.manage';
      breadcrumbs.push(
        { label: bi('Manajemen Klien', 'Client Management'), path: '/admin/clients' },
        { label: bi('Ubah Klien', 'Edit Client'), path: cleanPath }
      );
      subContent = (
        <ClientsView
          mode="edit"
          id={match[1]}
          onNavigate={navigate}
          onToast={addToast}
          onImpersonationStarted={fetchActiveImpersonation}
        />
      );
    } else if (cleanPath.match(/^\/admin\/clients\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/clients\/([^/]+)$/)!;
      adminView = 'clients-command';
      requiredPerm = 'clients.view';
      breadcrumbs.push(
        { label: bi('Manajemen Klien', 'Client Management'), path: '/admin/clients' },
        { label: match[1], path: cleanPath }
      );
      subContent = (
        <ClientsView
          mode="detail"
          id={match[1]}
          onNavigate={navigate}
          onToast={addToast}
          onImpersonationStarted={fetchActiveImpersonation}
        />
      );
    } else if (cleanPath === '/admin/proposals') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/leads' },
        { label: bi('Proposal', 'Proposals'), path: '/admin/proposals' }
      );
      subContent = (
        <LeadsSalesHubView
          activeTab="proposals"
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/proposals/new') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/proposals' },
        { label: bi('Proposal Baru', 'New Proposal'), path: cleanPath }
      );
      subContent = <ProposalsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/proposals\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/proposals\/([^/]+)\/edit$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/proposals' },
        { label: bi('Ubah Proposal', 'Edit Proposal'), path: cleanPath }
      );
      subContent = <ProposalsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/proposals\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/proposals\/([^/]+)$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: bi('Prospek & Penjualan', 'Leads & Sales'), path: '/admin/proposals' },
        { label: match[1], path: cleanPath }
      );
      subContent = <ProposalsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects') {
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push({ label: bi('Proyek', 'Projects'), path: '/admin/projects' });
      subContent = <ProjectsHubView activeTab="projects" adminUser={adminUser} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects/monitor') {
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: bi('Proyek', 'Projects'), path: '/admin/projects' },
        { label: bi('Pantau Progres', 'Progress Monitor'), path: '/admin/projects/monitor' }
      );
      subContent = (
        <ProjectsHubView activeTab="monitor" adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/projects/clients') {
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: bi('Proyek', 'Projects'), path: '/admin/projects' },
        { label: bi('Klien Proyek', 'Project Clients'), path: '/admin/projects/clients' }
      );
      subContent = <ProjectsHubView activeTab="clients" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/documents') {
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: bi('Proyek', 'Projects'), path: '/admin/projects' },
        { label: bi('Dokumen Proyek', 'Project Documents'), path: '/admin/documents' }
      );
      subContent = <ProjectsHubView activeTab="documents" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects/new') {
      adminView = 'projects';
      requiredPerm = 'projects.manage';
      breadcrumbs.push(
        { label: bi('Proyek', 'Projects'), path: '/admin/projects' },
        { label: bi('Proyek Baru', 'New Project'), path: cleanPath }
      );
      subContent = <ProjectsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/projects\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/projects\/([^/]+)\/edit$/)!;
      adminView = 'projects';
      requiredPerm = 'projects.manage';
      breadcrumbs.push(
        { label: bi('Proyek', 'Projects'), path: '/admin/projects' },
        { label: bi('Ubah Proyek', 'Edit Project'), path: cleanPath }
      );
      subContent = <ProjectsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/projects\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/projects\/([^/]+)$/)!;
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: bi('Proyek', 'Projects'), path: '/admin/projects' },
        { label: match[1], path: cleanPath }
      );
      subContent = <ProjectsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/finance' || cleanPath === '/admin/invoices') {
      adminView = 'finance';
      requiredPerm = 'finance.view';
      breadcrumbs.push({ label: bi('Keuangan', 'Finance'), path: '/admin/finance' });
      subContent = <FinanceHubView onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/invoices/new') {
      adminView = 'finance';
      requiredPerm = 'finance.manage';
      breadcrumbs.push(
        { label: bi('Keuangan', 'Finance'), path: '/admin/finance' },
        { label: bi('Invoice Baru', 'New Invoice'), path: cleanPath }
      );
      subContent = <InvoicesView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/invoices\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/invoices\/([^/]+)\/edit$/)!;
      adminView = 'finance';
      requiredPerm = 'finance.manage';
      breadcrumbs.push(
        { label: bi('Keuangan', 'Finance'), path: '/admin/finance' },
        { label: bi('Ubah Invoice', 'Edit Invoice'), path: cleanPath }
      );
      subContent = <InvoicesView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/invoices\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/invoices\/([^/]+)$/)!;
      adminView = 'finance';
      requiredPerm = 'finance.view';
      breadcrumbs.push(
        { label: bi('Keuangan', 'Finance'), path: '/admin/finance' },
        { label: match[1], path: cleanPath }
      );
      subContent = <InvoicesView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/website-demo' || cleanPath === '/admin/demos') {
      adminView = 'website-demo';
      requiredPerm = 'demo.view';
      breadcrumbs.push({ label: bi('Demo Produk', 'Product Demos'), path: '/admin/website-demo' });
      subContent = (
        <WebsiteDemoHubView
          onNavigate={navigate}
          onPortfolioUpdated={(nextPortfolio) => setPortfolioImages(nextPortfolio)}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/marketing') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: bi('CRM & Sales Management', 'CRM & Sales Management'), path: '/admin/leads' },
        { label: bi('Marketing Referral', 'Marketing Referral'), path: '/admin/marketing' }
      );
      subContent = (
        <LeadsSalesHubView
          activeTab="marketing-referral"
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/support') {
      adminView = 'system-health';
      requiredPerm = 'support.view';
      breadcrumbs.push(
        { label: bi('Sistem', 'System'), path: '/admin/system-health' },
        { label: bi('Bantuan', 'Support'), path: '/admin/support' }
      );
      subContent = (
        <SystemHubView activeTab="support" adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/team') {
      adminView = 'settings';
      requiredPerm = 'team.view';
      breadcrumbs.push(
        { label: bi('Pengaturan', 'Settings'), path: '/admin/settings' },
        { label: bi('Tim Internal', 'Internal Team'), path: '/admin/team' }
      );
      subContent = (
        <TeamManagementView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/activity') {
      adminView = 'system-health';
      requiredPerm = 'activity.view';
      breadcrumbs.push(
        { label: bi('Sistem', 'System'), path: '/admin/system-health' },
        { label: bi('Aktivitas', 'Activity Log'), path: '/admin/activity' }
      );
      subContent = (
        <SystemHubView activeTab="activity" adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/notifications') {
      adminView = 'system-health';
      requiredPerm = 'notifications.view';
      breadcrumbs.push(
        { label: bi('Sistem', 'System'), path: '/admin/system-health' },
        { label: bi('Notifikasi', 'Notifications'), path: '/admin/notifications' }
      );
      subContent = (
        <SystemHubView
          activeTab="notifications"
          adminUser={adminUser}
          onNavigate={navigate}
          onToast={addToast}
          onNotificationsUpdated={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/system-health') {
      adminView = 'system-health';
      requiredPerm = 'system_health.view';
      breadcrumbs.push({ label: bi('Sistem', 'System'), path: '/admin/system-health' });
      subContent = (
        <SystemHubView activeTab="health" adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/users-roles') {
      adminView = 'settings';
      requiredPerm = 'users_roles.manage';
      breadcrumbs.push(
        { label: bi('Pengaturan', 'Settings'), path: '/admin/settings' },
        { label: bi('Pengguna & Role', 'Users & Roles'), path: '/admin/users-roles' }
      );
      subContent = (
        <UsersRolesView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/audit-logs') {
      adminView = 'system-health';
      requiredPerm = 'audit_logs.view';
      breadcrumbs.push(
        { label: bi('Sistem', 'System'), path: '/admin/system-health' },
        { label: bi('Audit Log', 'Audit Log'), path: '/admin/audit-logs' }
      );
      subContent = (
        <SystemHubView activeTab="audit" adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/settings') {
      adminView = 'settings';
      requiredPerm = 'settings.manage';
      const isPublicContentMode = settingsModeParam === 'public-content';
      breadcrumbs.push(
        { label: bi('Pengaturan', 'Settings'), path: '/admin/settings' },
        ...(isPublicContentMode
          ? [{ label: bi('Harga & Konten Website', 'Pricing & Web Content'), path: '/admin/settings?mode=public-content' }]
          : [])
      );
      subContent = (
        <SettingsView
          sectionMode={isPublicContentMode ? 'public-content' : 'settings'}
          adminUser={adminUser}
          logoVersion={logoVersion}
          onLogoUpdated={(v, nextUrl) => {
            if (nextUrl) {
              setActiveBrandLogoUrl(nextUrl);
            }
            persistLogoVersion(v);
            setLogoVersion(v);
            addToast(
              bi('Logo Diperbarui', 'Logo Updated'),
              bi(
                'Logo resmi Smart Tech baru berhasil diterapkan.',
                'The new official Smart Tech logo has been applied.'
              )
            );
          }}
          onPortfolioUpdated={(nextPortfolio) => setPortfolioImages(nextPortfolio)}
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else {
      // Fallback for any unknown /admin/* route -> Overview Control Center
      adminView = 'overview';
      requiredPerm = 'command.overview';
      breadcrumbs.push({ label: bi('Ringkasan', 'Overview'), path: '/admin/dashboard' });
      subContent = (
        <DashboardView
          initialTab="summary"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    }

    const superAdminOnlyRoute =
      adminView === 'system-health' &&
      (cleanPath === '/admin/system-health' ||
        cleanPath === '/admin/activity' ||
        cleanPath === '/admin/audit-logs');
    const isSuperAdminAccount = isSuperAdminUser(adminUser);

    if ((superAdminOnlyRoute && !isSuperAdminAccount) || (requiredPerm && !hasAdminPermission(adminUser, requiredPerm))) {
      subContent = (
        <div className="max-w-xl mx-auto my-12 bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-heading font-extrabold text-lg text-[#171E24]">
            {bi('Akses Ditolak (403)', 'Access Denied (403)')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {bi(
              'Peran akun Anda tidak memiliki izin yang diperlukan untuk membuka halaman ini:',
              'Your account role does not have the required permission to view this page:'
            )}{' '}
            <code className="font-mono font-bold">{adminUser.role}</code> /{' '}
            <code className="font-mono font-bold">{requiredPerm}</code>.
          </p>
          <button
            type="button"
            onClick={() => navigate(isMarketingAccount ? '/admin/marketing-demo' : '/admin/dashboard')}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
          >
            {isMarketingAccount
              ? bi('Kembali ke Dashboard Marketing', 'Return to Marketing Dashboard')
              : bi('Kembali ke Control Center', 'Return to Control Center')}
          </button>
        </div>
      );
    }

    return (
      <>
        <Suspense fallback={<RouteLoadingFallback />}>
          <AdminLayout
            currentView={adminView}
            breadcrumbs={breadcrumbs}
            onNavigate={navigate}
            logoVersion={logoVersion}
            adminUser={adminUser}
            onLogout={handleAdminLogout}
            onLockout={handleAdminLockout}
            notifications={adminNotifications}
            unreadCount={adminUnreadCount}
            pendingDemoApprovalsCount={pendingDemoApprovalsCount}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onNotificationClick={handleNotificationClick}
            activeImpersonation={activeAdminImpersonation}
            onExitImpersonation={handleExitAdminImpersonation}
          >
            <Suspense fallback={<RouteLoadingFallback />}>{subContent}</Suspense>
          </AdminLayout>
        </Suspense>
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 3. Dedicated Public Route: Portfolio
  if (cleanPath === '/portfolio') {
    return (
      <div className="bg-ice text-navy font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main className="pt-20 pb-16">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-4">
            <PageBreadcrumb
              items={[
                { label: t.nav_home, href: '/' },
                { label: t.nav_portfolio },
              ]}
              onNavigate={navigate}
            />
          </div>
          <Suspense fallback={<RouteLoadingFallback />}>
            <PortfolioSection
              currentLang={currentLang}
              onOpenProject={(key) => setActiveProjectKey(key)}
              portfolioImages={portfolioImages}
              asPage={true}
            />
          </Suspense>
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12">
            <div className="relative overflow-hidden bg-navy rounded-3xl p-6 sm:p-8 lg:p-10 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xl">
              <TechnologyWave surface="dark" />
              <div className="relative z-10">
                <span className="font-mono text-xs uppercase tracking-wider text-blue-soft font-semibold block mb-1">
                  {bi('Arsitektur Siap Kustom', 'Custom-Ready Architecture')}
                </span>
                <h3 className="font-heading font-bold text-2xl sm:text-3xl text-white">
                  {bi('Tertarik Membangun Sistem Serupa?', 'Interested in Building a Similar System?')}
                </h3>
                <p className="text-slate-300 text-sm mt-1 max-w-xl">
                  {bi(
                    'Diskusikan kebutuhan sistem digital bisnis Anda bersama Technical Lead Smart Tech. Kami siapkan estimasi arsitektur, jadwal pengerjaan, dan transparansi ruang lingkup.',
                    'Discuss your business digital requirements with our Technical Lead. We provide clear architecture planning, delivery timelines, and transparent project scope.'
                  )}
                </p>
              </div>
              <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
                <a
                  href="/demos"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/demos');
                  }}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm px-5 py-3 rounded-xl transition-all shrink-0 cursor-pointer"
                >
                  <span>{bi('Lihat Demo Interaktif', 'Explore Interactive Demos')}</span>
                </a>
                <a
                  href="/konsultasi"
                  onClick={(e) => {
                    e.preventDefault();
                    recordLeadTouchpoint('Portfolio', 'Halaman Portfolio Smart Tech');
                    setPrefillCategory('webapp');
                    setPrefillRequestType('Konsultasi Proyek');
                    setPrefillLeadSource('Portfolio');
                    setPrefillInterestSource('Portfolio Smart Tech');
                    setPrefillMessage(
                      bi(
                        'Tertarik mendiskusikan implementasi sistem serupa dengan arsitektur portofolio Smart Tech.',
                        'Interested in discussing a custom system similar to Smart Tech portfolio architectures.'
                      )
                    );
                    navigate('/konsultasi');
                  }}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm sm:text-base px-5 sm:px-6 py-3 rounded-xl shadow-md transition-all shrink-0 cursor-pointer"
                >
                  <span>{bi('Diskusikan Kebutuhan Anda', 'Discuss Your Requirements')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />

        <Suspense fallback={null}>
          <PortfolioDetailModal
            projectKey={activeProjectKey}
            onClose={() => setActiveProjectKey(null)}
            onDiscussArchitecture={(projectTitle, projectCategory) => {
              const label = projectTitle ? `Portfolio: ${projectTitle} (${projectCategory})` : 'Portfolio Smart Tech';
              recordLeadTouchpoint('Portfolio', label);
              setActiveProjectKey(null);
              setPrefillCategory('webapp');
              setPrefillRequestType('Konsultasi Proyek');
              setPrefillLeadSource('Portfolio');
              setPrefillInterestSource(label);
              setPrefillMessage(
                bi(
                  `Tertarik mendiskusikan implementasi sistem serupa dengan ${label}.`,
                  `Interested in discussing a similar system implementation to ${label}.`
                )
              );
              navigate('/konsultasi');
            }}
          />
        </Suspense>

        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 4. Dedicated Public Route: About / Tentang Kami
  if (cleanPath === '/about') {
    return (
      <div className="bg-white text-[#171E24] font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main className="pt-16">
          <Suspense fallback={<RouteLoadingFallback />}>
            <AboutSection
              currentLang={currentLang}
              onNavigate={navigate}
              onConsult={(requestType = 'Konsultasi Proyek', interestContext = 'Halaman About Us') => {
                recordLeadTouchpoint('Consultation', interestContext);
                setPrefillServiceLine('Website Development');
                setPrefillServiceSubcategory('');
                setPrefillCampaignQuota('');
                setPrefillSelectedPlatform('');
                setPrefillPackageName('');
                setPrefillPackagePrice('');
                setPrefillBudget('');
                setPrefillIsEnterprise(false);
                setPrefillCategory('website');
                setPrefillRequestType(requestType);
                setPrefillLeadSource('Consultation');
                setPrefillInterestSource(interestContext);
                setPrefillMessage(
                  bi(
                    'Saya ingin berdiskusi dengan tim Smart Tech Digital Indonesia mengenai kebutuhan solusi digital bisnis kami.',
                    'I would like to discuss our business digital solution needs with the Smart Tech Digital Indonesia team.'
                  )
                );
                navigate('/konsultasi');
              }}
            />
          </Suspense>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 4.2 Dedicated Public Routes: Services — Website Development, Mobile Application Development & Digital Marketing
  if (cleanPath === '/services/website-development' || cleanPath === '/services') {
    return (
      <div className="bg-[#F0F7FF] text-[#171E24] font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main>
          <Suspense fallback={<RouteLoadingFallback />}>
            <ServicesCategoryPage
              category="website-development"
              currentLang={currentLang}
              onSelectService={handleSelectServiceItem}
              onNavigate={navigate}
            />
          </Suspense>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (cleanPath === '/services/mobile-application-development') {
    return (
      <div className="bg-[#F0F7FF] text-[#171E24] font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main>
          <Suspense fallback={<RouteLoadingFallback />}>
            <ServicesCategoryPage
              category="mobile-application"
              currentLang={currentLang}
              onSelectService={handleSelectServiceItem}
              onNavigate={navigate}
            />
          </Suspense>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (cleanPath === '/services/digital-marketing') {
    return (
      <div className="bg-[#F0F7FF] text-[#171E24] font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main>
          <Suspense fallback={<RouteLoadingFallback />}>
            <ServicesCategoryPage
              category="digital-marketing"
              currentLang={currentLang}
              onSelectService={handleSelectServiceItem}
              onNavigate={navigate}
            />
          </Suspense>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 4.5 Dedicated SEO Public Routes: Website Development, Mobile Application & Digital Marketing Pricing
  if (
    cleanPath === '/pricing/website-development' ||
    cleanPath === '/pricing' ||
    cleanPath === '/harga'
  ) {
    return (
      <div className="bg-[#F0F7FF] text-[#171E24] font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main className="pt-16">
          <PricingSection
            currentLang={currentLang}
            onNavigate={navigate}
            onSelectPackage={handleSelectPricingPackage}
            asPage={true}
          />
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (cleanPath === '/pricing/mobile-application-development') {
    return (
      <div className="bg-[#F0F7FF] text-[#171E24] font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main className="pt-16">
          <Suspense fallback={<RouteLoadingFallback />}>
            <MobileAppPricingSection
              currentLang={currentLang}
              onNavigate={navigate}
              onSelectPackage={handleSelectMobileAppPackage}
              asPage={true}
            />
          </Suspense>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (cleanPath === '/pricing/digital-marketing') {
    return (
      <div className="bg-[#F0F7FF] text-[#171E24] font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main className="pt-16">
          <Suspense fallback={<RouteLoadingFallback />}>
            <DigitalMarketingPricingSection
              currentLang={currentLang}
              onNavigate={navigate}
              onSelectPackage={handleSelectDigitalMarketingPackage}
              asPage={true}
            />
          </Suspense>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 5. Dedicated Public Route: Konsultasi / Form Leads 2 Tahap
  if (cleanPath === '/konsultasi' || cleanPath === '/kontak' || cleanPath === '/consultation') {
    return (
      <div className="bg-ice text-navy font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main className="pt-20 pb-16">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-4">
            <PageBreadcrumb
              items={[
                { label: t.nav_home, href: '/' },
                { label: t.nav_consultation },
              ]}
              onNavigate={navigate}
            />
          </div>
          <Suspense fallback={<RouteLoadingFallback />}>
            <InquirySection
              currentLang={currentLang}
              prefillCategory={prefillCategory}
              prefillIndustry={prefillIndustry}
              prefillServiceInterest={prefillServiceInterest}
              prefillMessage={prefillMessage}
              prefillRequestType={prefillRequestType}
              prefillLeadSource={prefillLeadSource}
              prefillInterestSource={prefillInterestSource}
              prefillPackageName={prefillPackageName}
              prefillPackagePrice={prefillPackagePrice}
              prefillBudget={prefillBudget}
              prefillIsEnterprise={prefillIsEnterprise}
              prefillServiceLine={prefillServiceLine}
              prefillServiceSubcategory={prefillServiceSubcategory}
              prefillCampaignQuota={prefillCampaignQuota}
              prefillSelectedPlatform={prefillSelectedPlatform}
              onSuccessToast={addToast}
            />
          </Suspense>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  const handleConsultSimilarDemo = (demo: DemoWebsiteConfig) => {
    const demoInterestLabel = `Demo: ${demo.categoryTitle} (${demo.businessName})`;
    recordLeadTouchpoint('Demo Showcase', demoInterestLabel);
    setPrefillCategory(demo.leadCategoryKey);
    setPrefillIndustry(demo.leadFormIndustry);
    setPrefillServiceInterest(demo.leadFormService);
    setPrefillRequestType('Konsultasi Proyek');
    setPrefillLeadSource('Demo Showcase');
    setPrefillInterestSource(demoInterestLabel);
    setPrefillMessage(
      bi(
        `Tertarik mengembangkan website bisnis seperti Demo #${String(demo.demoNumber).padStart(2, '0')}: ${demo.categoryTitle} (${demo.businessName}).`,
        `Interested in developing a business website like Demo #${String(demo.demoNumber).padStart(2, '0')}: ${demo.categoryTitle} (${demo.businessName}).`
      )
    );
    navigate('/konsultasi');
  };

  const handleRequestCustomDemo = () => {
    setPrefillCategory('webapp');
    setPrefillIndustry('');
    setPrefillServiceInterest('Custom Website / Web Application');
    setPrefillRequestType('Minta Demo');
    setPrefillLeadSource('Demo Showcase');
    setPrefillInterestSource('Permintaan Demo Khusus — Demo Showcase');
    setPrefillMessage(
      bi(
        'Saya ingin meminta demo website khusus yang disesuaikan dengan alur bisnis kami.',
        'I would like to request a custom website demo tailored to our business workflows.'
      )
    );
    navigate('/konsultasi');
  };

  const handleConsultMobileAppDemo = (app: MobileAppShowcaseItem) => {
    setPrefillServiceLine('Mobile Application Development');
    setPrefillServiceSubcategory('Mobile Application Development');
    setPrefillSelectedPlatform('Android + iOS');
    setPrefillCategory('webapp');
    setPrefillIndustry('');
    setPrefillServiceInterest('Mobile Application Development');
    setPrefillRequestType('Konsultasi Proyek');
    setPrefillLeadSource('Demo Showcase');
    setPrefillInterestSource(`Demo Aplikasi: ${app.name}`);
    setPrefillMessage(
      bi(
        `Tertarik mengembangkan aplikasi mobile seperti ${app.name} (${app.subtitle}).`,
        `Interested in developing a mobile application like ${app.name} (${app.subtitle}).`
      )
    );
    navigate('/konsultasi');
  };

  // 5.5 Dedicated Public Route: Full Demo Showcase (/demos — Demo Website & Demo Aplikasi)
  if (cleanPath === '/demos') {
    return (
      <div className="bg-ice text-navy font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />
        <main className="pt-16">
          <DemoShowcaseSection
            currentLang={currentLang}
            onNavigate={navigate}
            onConsultSimilar={handleConsultSimilarDemo}
            onConsultMobileApp={handleConsultMobileAppDemo}
            onRequestCustomDemo={handleRequestCustomDemo}
            compactHomepage={false}
            asPage={true}
          />
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 6. Default: Public Homepage (8-Section Redesigned Structure)
  if (cleanPath === '/') {
    return (
      <div className="bg-ice text-navy font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        {/* Section 1 — Header / Navigation */}
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
          currentPath={cleanPath}
        />

        <main>
          {/* Section 2 — Hero Section */}
          <Hero currentLang={currentLang} onNavigate={navigate} />

          {/* Section 3 — Trust Bar */}
          <EngineeringBanner />

          {/* Section 4 — Demo Website & Demo Aplikasi Showcase */}
          <DemoShowcaseSection
            currentLang={currentLang}
            onNavigate={navigate}
            onConsultSimilar={handleConsultSimilarDemo}
            onConsultMobileApp={handleConsultMobileAppDemo}
            onRequestCustomDemo={handleRequestCustomDemo}
            compactHomepage={true}
          />

          {/* Section 5 — Layanan & Solusi Digital */}
          <ServicesSection
            currentLang={currentLang}
            onOpenDetail={(key) => setActiveServiceKey(key)}
            onNavigate={navigate}
          />

          {/* Section 6 — Pricing / Pilihan Paket (4-Column Horizontal Grid) */}
          <PricingSection
            currentLang={currentLang}
            onNavigate={navigate}
            onSelectPackage={handleSelectPricingPackage}
          />

          {/* Section 7 — Work Process + Client Testimonials (Unified Section) */}
          <ProcessTestimonialsSection currentLang={currentLang} />
        </main>

        {/* Section 8 — Footer */}
        <Footer onNavigate={navigate} logoVersion={logoVersion} />

        {/* Service Detail Modal */}
        {activeServiceKey && (
          <Suspense fallback={null}>
            <ServiceDetailModal
              serviceKey={activeServiceKey}
              onClose={() => setActiveServiceKey(null)}
              onSelectService={(title, cat) =>
                handleSelectPackage(title, cat, 'Services', 'Konsultasi Proyek')
              }
            />
          </Suspense>
        )}

        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 7. 404 Not Found Page for Unmatched Routes (Prevents Soft-404 Indexing)
  return (
    <div className="bg-ice text-navy font-body antialiased min-h-screen flex flex-col justify-between selection:bg-blue-soft selection:text-blue">
      <Header
        currentLang={currentLang}
        onSetLang={setCurrentLang}
        onNavigate={navigate}
        logoVersion={logoVersion}
        currentPath={cleanPath}
      />
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 pt-28 pb-20">
        <div className="max-w-xl w-full bg-white rounded-2xl border border-neutral-border p-8 sm:p-10 text-center shadow-sm space-y-5">
          <p className="font-mono text-xs font-bold tracking-widest text-blue uppercase">
            Error 404
          </p>
          <h1 className="type-display text-navy">
            {bi('Halaman Tidak Ditemukan', 'Page Not Found')}
          </h1>
          <p className="text-sm sm:text-base text-neutral-muted leading-relaxed">
            {bi(
              'Alamat halaman yang Anda buka tidak tersedia atau telah dipindahkan. Anda dapat kembali ke beranda atau menjelajahi layanan Smart Tech Digital Indonesia di bawah ini.',
              'The page you requested is unavailable or has been moved. You can return to the homepage or explore Smart Tech Digital Indonesia services below.'
            )}
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue hover:bg-blue-hover text-white text-sm font-semibold transition-colors"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Kembali ke Beranda', 'Back to Home')}</span>
            </a>
            <a
              href="/services/website-development"
              onClick={(e) => {
                e.preventDefault();
                navigate('/services/website-development');
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-ice hover:bg-slate-100 border border-neutral-border text-navy text-sm font-semibold transition-colors"
            >
              <span>{bi('Lihat Layanan', 'View Services')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </a>
            <a
              href="/konsultasi"
              onClick={(e) => {
                e.preventDefault();
                navigate('/konsultasi');
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-ice hover:bg-slate-100 border border-neutral-border text-navy text-sm font-semibold transition-colors"
            >
              <span>{t.nav_consultation}</span>
            </a>
          </div>
        </div>
      </main>
      <Footer onNavigate={navigate} logoVersion={logoVersion} />
      <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export const App: React.FC = () => (
  <LanguageProvider>
    <AppContent />
  </LanguageProvider>
);
