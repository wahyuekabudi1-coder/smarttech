import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { ArrowLeft, ArrowRight, ShieldAlert } from 'lucide-react';
import type { Language } from './i18n';
import type { AdminNotification, LeadSourceCategory, PermissionKey } from './types';
import { initLeadAttribution, recordLeadTouchpoint } from './lib/leadTracking';
import { applyRouteSeoToDocument } from './lib/seo';
import {
  adminFetch,
  checkAdminSessionStatus,
  clearAdminSession,
  getAdminUser,
  hasAdminPermission,
  lockoutAdminSession,
  onAdminUnauthorized,
  type AdminUserInfo,
} from './lib/adminAuthClient';

import { Header } from './components/public/Header';
import { Hero } from './components/public/Hero';
import { EngineeringBanner } from './components/public/EngineeringBanner';
import { ServicesSection } from './components/public/ServicesSection';
import { PortfolioSection } from './components/public/PortfolioSection';
import { PricingSection, type SelectedPricingPayload } from './components/public/PricingSection';
import {
  DigitalMarketingPricingSection,
  type SelectedDigitalMarketingPayload,
} from './components/public/DigitalMarketingPricingSection';
import {
  MobileAppPricingSection,
  type SelectedMobileAppPayload,
} from './components/public/MobileAppPricingSection';
import {
  ServicesCategoryPage,
  type SelectedServicePayload,
} from './components/public/ServicesCategoryPage';
import type { MobilePlatformOption } from './data/pricingPackages';
import { AboutSection } from './components/public/AboutSection';
import { InquirySection } from './components/public/InquirySection';
import { Footer } from './components/public/Footer';
import { ServiceDetailModal } from './components/public/ServiceDetailModal';
import { PortfolioDetailModal } from './components/public/PortfolioDetailModal';
import { DemoShowcaseSection } from './components/public/DemoShowcaseSection';
import { DemoAccessGate } from './components/public/DemoAccessGate';
import { PrivacyPolicyView } from './components/public/PrivacyPolicyView';
import { FloatingCustomerSupport } from './components/public/FloatingCustomerSupport';
import { DEMO_WEBSITES, type DemoWebsiteConfig } from './data/demoWebsites';

// Private demo bundles are strictly lazy-loaded ONLY inside DemoAccessGate after server authorization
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

const DemoBundleLoadingFallback: React.FC = () => (
  <div className="min-h-screen bg-[#F0F7FF] flex items-center justify-center p-6 font-sans">
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-8 py-9 max-w-sm w-full text-center">
      <div className="w-10 h-10 rounded-full border-4 border-[#2F70F2]/20 border-t-[#2F70F2] animate-spin mx-auto mb-4" />
      <div className="text-sm font-bold text-[#171E24]">Memuat Private Demo...</div>
    </div>
  </div>
);
import type { MobileAppShowcaseItem } from './data/mobileDemos';
import { ProcessTestimonialsSection } from './components/public/ProcessTestimonialsSection';

import { AdminLogin } from './components/admin/AdminLogin';
import {
  AdminLayout,
  type ActiveImpersonationBanner,
  type AdminPrimarySection,
} from './components/admin/AdminLayout';
import { DashboardView } from './components/admin/DashboardView';
import { LeadsSalesHubView } from './components/admin/LeadsSalesHubView';
import { ProjectsHubView } from './components/admin/ProjectsHubView';
import { FinanceHubView } from './components/admin/FinanceHubView';
import { WebsiteDemoHubView } from './components/admin/WebsiteDemoHubView';
import { LeadsView } from './components/admin/LeadsView';
import { ConsultationsView } from './components/admin/ConsultationsView';
import { ClientsView } from './components/admin/ClientsView';
import { ProposalsView } from './components/admin/ProposalsView';
import { ProjectsView } from './components/admin/ProjectsView';
import { InvoicesView } from './components/admin/InvoicesView';
import { SettingsView } from './components/admin/SettingsView';
import { MarketingHubView } from './components/admin/MarketingHubView';
import { ProjectMonitorView } from './components/admin/ProjectMonitorView';
import { SupportCenterView } from './components/admin/SupportCenterView';
import { TeamManagementView } from './components/admin/TeamManagementView';
import { ActivityMonitorView } from './components/admin/ActivityMonitorView';
import { NotificationCenterView } from './components/admin/NotificationCenterView';
import { SystemHealthView } from './components/admin/SystemHealthView';
import { UsersRolesView } from './components/admin/UsersRolesView';
import { AuditLogsView } from './components/admin/AuditLogsView';

import { PortalLogin } from './components/portal/PortalLogin';
import { PortalDashboard, type PortalImpersonationMeta } from './components/portal/PortalDashboard';
import { MarketingLogin } from './components/marketing/MarketingLogin';
import { MarketingDashboard } from './components/marketing/MarketingDashboard';

import { Toast, type ToastData } from './components/common/Toast';
import { PageBreadcrumb } from './components/common/PageBreadcrumb';
import {
  getInitialLogoVersion,
  persistLogoVersion,
  setActiveBrandLogoUrl,
} from './lib/imageOptimization';
import type { MarketingAccountPublic, PortfolioMediaOverride } from './types';

export const App: React.FC = () => {
  const [currentPath, setCurrentPath] = useState(
    `${window.location.pathname || '/'}${window.location.search || ''}`
  );
  const [currentLang, setCurrentLang] = useState<Language>('id');
  const [logoVersion, setLogoVersion] = useState<number>(() => getInitialLogoVersion());
  const [portfolioImages, setPortfolioImages] = useState<Record<string, PortfolioMediaOverride>>({});

  // Hydrate permanent Supabase Storage / PostgreSQL media URLs non-blockingly with /public fallback
  useEffect(() => {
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
  }, []);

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
  const [portalAccessCode, setPortalAccessCode] = useState<string>('');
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
    applyRouteSeoToDocument(currentPath);
  }, [currentPath]);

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
        'Sesi Admin Berakhir',
        event.message || 'Silakan login kembali untuk mengakses dashboard admin.',
        'info'
      );
    });
  }, [addToast]);

  // Fetch & poll admin notifications while authenticated on /admin/*
  const fetchAdminNotifications = useCallback(async () => {
    if (!adminAuthenticatedRef.current || !adminUser || isFetchingNotifsRef.current) return;
    isFetchingNotifsRef.current = true;
    try {
      const res = await adminFetch('/api/admin/notifications');
      if (!res.ok || !adminAuthenticatedRef.current) return;
      const data = await res.json();
      if (data.success && adminAuthenticatedRef.current) {
        setAdminNotifications(data.data || []);
        setAdminUnreadCount(data.unreadCount || 0);
        setPendingDemoApprovalsCount(data.pendingDemoApprovalsCount || 0);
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
      setPortalAccessCode('');
      setPortalMode('client');
      setPortalImpersonation(undefined);
    }
    addToast('Mode View as Client Diakhiri', 'Anda kembali ke SmartTech Central Command.', 'info');
  }, [addToast, portalMode]);

  useEffect(() => {
    const clean = currentPath.split('?')[0];
    if (adminAuthState !== 'authenticated' || !adminUser || !clean.startsWith('/admin')) return;
    fetchAdminNotifications();
    fetchActiveImpersonation();
    const timer = setInterval(fetchAdminNotifications, 25000);
    return () => clearInterval(timer);
  }, [adminAuthState, adminUser, currentPath, fetchAdminNotifications, fetchActiveImpersonation]);

  const handleMarkAllNotificationsRead = async () => {
    try {
      await adminFetch('/api/admin/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      fetchAdminNotifications();
    } catch {
      // ignore
    }
  };

  const handleNotificationClick = async (notif: AdminNotification) => {
    try {
      if (!notif.read) {
        await adminFetch('/api/admin/notifications/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: notif.id }),
        });
        fetchAdminNotifications();
      }
    } catch {
      // ignore
    }
    if (notif.linkUrl) {
      navigate(notif.linkUrl);
    } else if (notif.leadId) {
      navigate(`/admin/leads/${notif.leadId}`);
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
    addToast('Logout Berhasil', 'Sesi administrator telah diakhiri dengan aman.', 'info');
  };

  const handleAdminLockout = async (): Promise<boolean> => {
    const result = await lockoutAdminSession();
    if (!result.success) {
      addToast(
        'Gagal Mengunci Dashboard',
        result.message || 'Server atau database sementara tidak tersedia. Silakan coba lagi.',
        'error'
      );
      return false;
    }

    adminAuthenticatedRef.current = false;
    setAdminUser(null);
    setAdminAuthState('unauthenticated');
    setAdminSessionNotice(
      result.message ||
        'Dashboard Admin telah dikunci (Lockout). Silakan login kembali untuk membuka akses.'
    );
    setAdminSessionError('');
    setAdminNotifications([]);
    setAdminUnreadCount(0);
    setPendingDemoApprovalsCount(0);
    setActiveAdminImpersonation(null);
    addToast('Dashboard Dikunci', 'Akses Dashboard Admin telah dikunci secara manual.', 'info');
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
      `Saya tertarik dengan ${packageName}. Mohon informasi estimasi jadwal pengerjaan dan detail scope.`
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
        ? `Permintaan Penawaran Enterprise Website Development (${selection.priceDisplay}). Silakan lengkapi kebutuhan sistem, jenis integrasi, dan gambaran proyek perusahaan Anda di bawah ini.`
        : isCustomConsult
        ? 'Permintaan konsultasi pemilihan paket Website Development yang paling sesuai dengan kebutuhan bisnis.'
        : `Website Development — Paket ${selection.packageName} (${selection.priceDisplay}). Anda tetap dapat menyesuaikan layanan atau menambahkan fitur tambahan di bawah ini.`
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
        ? `Konsultasi Mobile Application Development (${selection.selectedPlatform}). Mohon jelaskan alur bisnis, integrasi sistem, dan platform target perusahaan Anda.`
        : `Mobile Application Development — ${selection.packageName} untuk platform ${selection.selectedPlatform} (${selection.priceDisplay}). Catatan: Development Fee Only — Third-Party Costs Not Included.`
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
        ? 'Konsultasi strategi Digital Marketing & Google Ads Management. Management Fee Only — Advertising Budget dibayarkan langsung ke Google oleh klien.'
        : `Google Ads Management — Paket ${selection.packageName} (${selection.priceDisplay}, ${selection.campaignQuota}). Catatan: Management Fee Only — Advertising Budget Not Included (dibayarkan terpisah langsung ke Google).`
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
        ? `Konsultasi layanan ${payload.serviceSubcategory} (Digital Marketing). Mohon lengkapi detail bisnis dan estimasi advertising budget terpisah di bawah ini.`
        : payload.serviceLine === 'Mobile Application Development'
          ? `Konsultasi layanan ${payload.serviceSubcategory} (Mobile Application Development). Mohon pilih platform target (Android, iOS, atau Android + iOS) dan jelaskan kebutuhan bisnis Anda.`
          : `Konsultasi layanan ${payload.serviceSubcategory} (Website Development). Mohon ceritakan gambaran proyek dan kebutuhan utama perusahaan Anda.`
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
      headers: portalAccessCode && portalMode === 'client' ? { 'x-portal-code': portalAccessCode } : undefined,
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
          setPortalAccessCode(json.accessCode || '');
          setPortalMode(json.mode === 'impersonation' ? 'impersonation' : 'client');
          setPortalImpersonation(json.impersonation?.active ? json.impersonation : undefined);
        } else if (portalMode === 'impersonation') {
          setPortalClient(null);
          setPortalProject(null);
          setPortalProjects([]);
          setPortalInvoices([]);
          setPortalTickets([]);
          setPortalAccessCode('');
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
        <PrivacyPolicyView onNavigate={navigate} logoVersion={logoVersion} />
        <FloatingCustomerSupport currentPath={cleanPath} onSuccessToast={addToast} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 0.5 Standalone Custom Fashion Rental & Online Boutique Demo (ÉLANE BOUTIQUE — Gated by Server-Verified Private Demo Access)
  if (cleanPath === '/elane-boutique' || cleanPath.startsWith('/elane-boutique/')) {
    return (
      <>
        <DemoAccessGate
          slugOrAlias="fashion-boutique"
          demoToken={demoAccessToken}
          onTokenIssued={setDemoAccessToken}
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
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 0.6 Standalone Mobile App Demos (Protected by Server-Verified Private Demo Access — No Direct URL Bypass)
  if (cleanPath === '/app-demo/tumpanggo' || cleanPath === '/app-demo/marketplace') {
    const appSlug = cleanPath === '/app-demo/tumpanggo' ? 'tumpanggo' : 'marketplace-app';
    return (
      <>
        <DemoAccessGate
          slugOrAlias={appSlug}
          demoToken={demoAccessToken}
          onTokenIssued={setDemoAccessToken}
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
                      `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) untuk bisnis kami.`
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
                      `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) lengkap dengan Dashboard Penjual & Admin.`
                    );
                    navigate('/konsultasi');
                  }}
                />
              )}
            </Suspense>
          )}
        </DemoAccessGate>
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
                Memuat Client Portal...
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
          <PortalDashboard
            client={portalClient}
            initialProject={portalProject}
            projectsList={portalProjects}
            initialInvoices={portalInvoices}
            initialSupportTickets={portalTickets}
            accessCode={portalAccessCode}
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
              setPortalAccessCode('');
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
              setPortalAccessCode('');
              setPortalMode('client');
              setPortalImpersonation(undefined);
              navigate('/portal');
            }}
            onNavigate={navigate}
            onToast={addToast}
            logoVersion={logoVersion}
          />
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }
    return (
      <>
        <PortalLogin
          onLoginSuccess={(client, activeProj, code, extra) => {
            setPortalClient(client);
            setPortalProject(activeProj);
            setPortalProjects(extra?.projects || (activeProj ? [activeProj] : []));
            setPortalInvoices(extra?.invoices || []);
            setPortalTickets(extra?.supportTickets || []);
            setPortalAccessCode(code);
            setPortalMode('client');
            setPortalImpersonation(undefined);
            addToast('Login Berhasil', `Selamat datang, ${client.name || client.company}!`);
          }}
          onNavigate={navigate}
          logoVersion={logoVersion}
        />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 1.2 Isolated Marketing Referral Dashboard (/marketing, /marketing/login)
  if (cleanPath === '/marketing' || cleanPath === '/marketing/login') {
    if (marketingToken && marketingUser) {
      return (
        <>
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
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }
    return (
      <>
        <MarketingLogin
          onLoginSuccess={(token, user) => {
            setMarketingToken(token);
            setMarketingUser(user);
            addToast('Login Berhasil', `Selamat datang, ${user.name}!`);
            navigate('/marketing');
          }}
          onNavigate={navigate}
          logoVersion={logoVersion}
        />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 1.5 Interactive Business Demo Websites (Mandatory Server-Verified Registration Gate)
  if (cleanPath.startsWith('/demo') && cleanPath !== '/demos') {
    const parts = cleanPath.split('/').filter(Boolean); // e.g. ['demo', 'fashion-boutique', 'wedding-collection']
    const slug = parts[1] || 'toko-baju';
    const subView = parts[2] || '';
    const querySuffix = currentPath.includes('?') ? `?${currentPath.split('?')[1]}` : '';

    return (
      <>
        <DemoAccessGate
          slugOrAlias={slug}
          demoToken={demoAccessToken}
          onTokenIssued={setDemoAccessToken}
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
                        `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) untuk bisnis kami.`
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
                        `Tertarik mengembangkan aplikasi mobile seperti ${appName} (Android & iOS) lengkap dengan Dashboard Penjual & Admin.`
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
                        ? `Permintaan Demo Khusus terinspirasi dari ${categoryTitle} (${businessName} — ${cfg?.industryLabel || 'Bisnis'}).`
                        : `Tertarik mengembangkan website full-stack seperti Demo: ${categoryTitle} (${businessName}) dengan integrasi transaksi & database otomatis.`
                    );
                    navigate('/konsultasi');
                  }}
                  logoVersion={logoVersion}
                />
              </Suspense>
            );
          }}
        </DemoAccessGate>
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
                Memeriksa Sesi Administrator...
              </div>
              <p className="text-xs text-slate-500">
                Memvalidasi sesi aman Anda dengan server Smart Tech.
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
                  Verifikasi Sesi Terganggu
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {adminSessionError ||
                    'Server sementara tidak merespons saat memeriksa sesi admin Anda.'}
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => verifyCurrentAdminSession()}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Coba Lagi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminSessionError('');
                    setAdminAuthState('unauthenticated');
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Buka Halaman Login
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
          <AdminLogin
            onAuthenticated={(user) => {
              adminAuthenticatedRef.current = true;
              setAdminUser(user);
              setAdminAuthState('authenticated');
              setAdminSessionNotice('');
              setAdminSessionError('');
              addToast('Login Berhasil', `Selamat datang di Smart Tech CRM, ${user.name}.`);
            }}
            onNavigate={navigate}
            logoVersion={logoVersion}
            sessionNotice={adminSessionNotice}
          />
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }

    let adminView: AdminPrimarySection = 'overview';
    let breadcrumbs = [{ label: 'Control Center', path: '/admin/dashboard' }];
    let subContent: React.ReactNode = null;
    let requiredPerm: PermissionKey | null = null;
    const queryParams = new URLSearchParams(currentPath.includes('?') ? currentPath.split('?')[1] : '');
    const leadFilterParam = queryParams.get('filter');

    if (cleanPath === '/admin' || cleanPath === '/admin/dashboard') {
      adminView = 'overview';
      requiredPerm = 'command.overview';
      breadcrumbs.push({ label: 'Overview', path: '/admin/dashboard' });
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
      breadcrumbs.push(
        { label: 'Overview', path: '/admin/dashboard' },
        { label: 'Jadwal Penting', path: '/admin/calendar' }
      );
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
      breadcrumbs.push(
        { label: 'Overview', path: '/admin/dashboard' },
        { label: 'Laporan Bisnis', path: '/admin/reports' }
      );
      subContent = (
        <DashboardView
          initialTab="reports"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin/crm-leads') {
      adminView = 'crm-leads';
      requiredPerm = 'crm.view';
      breadcrumbs.push({ label: 'CRM & Leads', path: '/admin/crm-leads' });
      subContent = (
        <LeadsView
          mode="list"
          basePath="/admin/crm-leads"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin/crm-leads/new') {
      adminView = 'crm-leads';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: 'CRM & Leads', path: '/admin/crm-leads' },
        { label: 'Tambah Lead', path: cleanPath }
      );
      subContent = (
        <LeadsView
          mode="new"
          basePath="/admin/crm-leads"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath.match(/^\/admin\/crm-leads\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/crm-leads\/([^/]+)\/edit$/)!;
      adminView = 'crm-leads';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: 'CRM & Leads', path: '/admin/crm-leads' },
        { label: match[1], path: `/admin/crm-leads/${match[1]}` },
        { label: 'Edit Lead', path: cleanPath }
      );
      subContent = (
        <LeadsView
          mode="edit"
          id={match[1]}
          basePath="/admin/crm-leads"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    } else if (cleanPath.match(/^\/admin\/crm-leads\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/crm-leads\/([^/]+)$/)!;
      adminView = 'crm-leads';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: 'CRM & Leads', path: '/admin/crm-leads' },
        { label: match[1], path: cleanPath }
      );
      subContent = (
        <LeadsView
          mode="detail"
          id={match[1]}
          basePath="/admin/crm-leads"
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
      breadcrumbs.push({ label: 'Leads & Sales', path: '/admin/leads' });
      if (activeSalesTab === 'new-leads') {
        breadcrumbs.push({ label: 'New Leads', path: '/admin/leads?filter=new' });
      } else if (activeSalesTab === 'followup') {
        breadcrumbs.push({ label: 'Follow-up', path: '/admin/leads?filter=followup' });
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
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: 'Lead Baru', path: cleanPath }
      );
      subContent = <LeadsView mode="new" basePath="/admin/leads" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/leads\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/leads\/([^/]+)\/edit$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: match[1], path: `/admin/leads/${match[1]}` },
        { label: 'Edit Lead', path: cleanPath }
      );
      subContent = <LeadsView mode="edit" id={match[1]} basePath="/admin/leads" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/leads\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/leads\/([^/]+)$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: match[1], path: cleanPath }
      );
      subContent = <LeadsView mode="detail" id={match[1]} basePath="/admin/leads" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/demo-approvals') {
      adminView = 'leads-sales';
      requiredPerm = 'demo.view';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: 'Demo Requests', path: '/admin/demo-approvals' }
      );
      subContent = (
        <LeadsSalesHubView
          activeTab="demo-requests"
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/demo-leads') {
      adminView = 'leads-sales';
      requiredPerm = 'demo.view';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: 'Sales Pipeline', path: '/admin/demo-leads' }
      );
      subContent = (
        <LeadsSalesHubView
          activeTab="pipeline"
          pendingDemoApprovalsCount={pendingDemoApprovalsCount}
          onNavigate={navigate}
          onToast={addToast}
          onStatusChanged={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/consultations') {
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: 'Consultations', path: '/admin/consultations' }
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
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: 'Konsultasi Baru', path: cleanPath }
      );
      subContent = <ConsultationsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/consultations\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/consultations\/([^/]+)\/edit$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: 'Edit Konsultasi', path: cleanPath }
      );
      subContent = <ConsultationsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/consultations\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/consultations\/([^/]+)$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: match[1], path: cleanPath }
      );
      subContent = <ConsultationsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/clients') {
      adminView = 'clients-command';
      requiredPerm = 'clients.view';
      breadcrumbs.push({ label: 'Client Management', path: '/admin/clients' });
      subContent = (
        <ClientsView
          mode="list"
          onNavigate={navigate}
          onToast={addToast}
          onImpersonationStarted={fetchActiveImpersonation}
        />
      );
    } else if (cleanPath === '/admin/clients/new') {
      adminView = 'clients-command';
      requiredPerm = 'clients.manage';
      breadcrumbs.push(
        { label: 'Client Management', path: '/admin/clients' },
        { label: 'Klien Baru', path: cleanPath }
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
        { label: 'Client Management', path: '/admin/clients' },
        { label: 'Edit Klien', path: cleanPath }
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
        { label: 'Client Management', path: '/admin/clients' },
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
        { label: 'Leads & Sales', path: '/admin/leads' },
        { label: 'Proposals', path: '/admin/proposals' }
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
        { label: 'Leads & Sales', path: '/admin/proposals' },
        { label: 'Proposal Baru', path: cleanPath }
      );
      subContent = <ProposalsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/proposals\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/proposals\/([^/]+)\/edit$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.manage';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/proposals' },
        { label: 'Edit Proposal', path: cleanPath }
      );
      subContent = <ProposalsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/proposals\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/proposals\/([^/]+)$/)!;
      adminView = 'leads-sales';
      requiredPerm = 'crm.view';
      breadcrumbs.push(
        { label: 'Leads & Sales', path: '/admin/proposals' },
        { label: match[1], path: cleanPath }
      );
      subContent = <ProposalsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects') {
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push({ label: 'Projects', path: '/admin/projects' });
      subContent = <ProjectsHubView activeTab="projects" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects/monitor') {
      adminView = 'project-monitor';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: 'Projects', path: '/admin/projects' },
        { label: 'Project Monitor', path: '/admin/projects/monitor' }
      );
      subContent = (
        <ProjectMonitorView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/projects/clients') {
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: 'Projects', path: '/admin/projects' },
        { label: 'Klien Proyek', path: '/admin/projects/clients' }
      );
      subContent = <ProjectsHubView activeTab="clients" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/documents') {
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: 'Projects', path: '/admin/projects' },
        { label: 'Dokumen Proyek', path: '/admin/documents' }
      );
      subContent = <ProjectsHubView activeTab="documents" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects/new') {
      adminView = 'projects';
      requiredPerm = 'projects.manage';
      breadcrumbs.push(
        { label: 'Projects', path: '/admin/projects' },
        { label: 'Proyek Baru', path: cleanPath }
      );
      subContent = <ProjectsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/projects\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/projects\/([^/]+)\/edit$/)!;
      adminView = 'projects';
      requiredPerm = 'projects.manage';
      breadcrumbs.push(
        { label: 'Projects', path: '/admin/projects' },
        { label: 'Edit Proyek', path: cleanPath }
      );
      subContent = <ProjectsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/projects\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/projects\/([^/]+)$/)!;
      adminView = 'projects';
      requiredPerm = 'projects.view';
      breadcrumbs.push(
        { label: 'Projects', path: '/admin/projects' },
        { label: match[1], path: cleanPath }
      );
      subContent = <ProjectsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/finance' || cleanPath === '/admin/invoices') {
      adminView = 'finance';
      requiredPerm = 'finance.view';
      breadcrumbs.push({ label: 'Finance', path: '/admin/finance' });
      subContent = <FinanceHubView onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/invoices/new') {
      adminView = 'finance';
      requiredPerm = 'finance.manage';
      breadcrumbs.push(
        { label: 'Finance', path: '/admin/finance' },
        { label: 'Invoice Baru', path: cleanPath }
      );
      subContent = <InvoicesView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/invoices\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/invoices\/([^/]+)\/edit$/)!;
      adminView = 'finance';
      requiredPerm = 'finance.manage';
      breadcrumbs.push(
        { label: 'Finance', path: '/admin/finance' },
        { label: 'Edit Invoice', path: cleanPath }
      );
      subContent = <InvoicesView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/invoices\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/invoices\/([^/]+)$/)!;
      adminView = 'finance';
      requiredPerm = 'finance.view';
      breadcrumbs.push(
        { label: 'Finance', path: '/admin/finance' },
        { label: match[1], path: cleanPath }
      );
      subContent = <InvoicesView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/website-demo' || cleanPath === '/admin/demos') {
      adminView = 'website-demo';
      requiredPerm = 'demo.view';
      breadcrumbs.push({ label: 'Website & Demo', path: '/admin/website-demo' });
      subContent = (
        <WebsiteDemoHubView
          onNavigate={navigate}
          onPortfolioUpdated={(nextPortfolio) => setPortfolioImages(nextPortfolio)}
          onToast={addToast}
        />
      );
    } else if (cleanPath === '/admin/marketing') {
      adminView = 'marketing';
      requiredPerm = 'crm.view';
      breadcrumbs.push({ label: 'Marketing & Referral', path: '/admin/marketing' });
      subContent = <MarketingHubView onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/support') {
      adminView = 'support-center';
      requiredPerm = 'support.view';
      breadcrumbs.push({ label: 'Support Center', path: '/admin/support' });
      subContent = (
        <SupportCenterView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/team') {
      adminView = 'team-management';
      requiredPerm = 'team.view';
      breadcrumbs.push({ label: 'Team Performance', path: '/admin/team' });
      subContent = (
        <TeamManagementView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/activity') {
      adminView = 'activity-monitor';
      requiredPerm = 'activity.view';
      breadcrumbs.push({ label: 'Activity Monitor', path: '/admin/activity' });
      subContent = (
        <ActivityMonitorView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/notifications') {
      adminView = 'notification-center';
      requiredPerm = 'notifications.view';
      breadcrumbs.push({ label: 'Notification Center', path: '/admin/notifications' });
      subContent = (
        <NotificationCenterView
          adminUser={adminUser}
          onNavigate={navigate}
          onToast={addToast}
          onNotificationsUpdated={fetchAdminNotifications}
        />
      );
    } else if (cleanPath === '/admin/system-health') {
      adminView = 'system-health';
      requiredPerm = 'system_health.view';
      breadcrumbs.push({ label: 'System Health', path: '/admin/system-health' });
      subContent = (
        <SystemHealthView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/users-roles') {
      adminView = 'users-roles';
      requiredPerm = 'users_roles.manage';
      breadcrumbs.push({ label: 'Users & Roles', path: '/admin/users-roles' });
      subContent = (
        <UsersRolesView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/audit-logs') {
      adminView = 'audit-logs';
      requiredPerm = 'audit_logs.view';
      breadcrumbs.push({ label: 'Audit Logs', path: '/admin/audit-logs' });
      subContent = (
        <AuditLogsView adminUser={adminUser} onNavigate={navigate} onToast={addToast} />
      );
    } else if (cleanPath === '/admin/settings') {
      adminView = 'settings';
      requiredPerm = 'settings.manage';
      breadcrumbs.push({ label: 'Settings', path: '/admin/settings' });
      subContent = (
        <SettingsView
          sectionMode="settings"
          adminUser={adminUser}
          logoVersion={logoVersion}
          onLogoUpdated={(v, nextUrl) => {
            if (nextUrl) {
              setActiveBrandLogoUrl(nextUrl);
            }
            persistLogoVersion(v);
            setLogoVersion(v);
            addToast('Logo Diperbarui', 'Logo resmi Smart Tech baru berhasil diterapkan.');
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
      breadcrumbs.push({ label: 'Overview', path: '/admin/dashboard' });
      subContent = (
        <DashboardView
          initialTab="summary"
          onNavigate={navigate}
          onToast={addToast}
        />
      );
    }

    if (requiredPerm && !hasAdminPermission(adminUser, requiredPerm)) {
      subContent = (
        <div className="max-w-xl mx-auto my-12 bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-heading font-extrabold text-lg text-[#171E24]">
            Akses Ditolak (403)
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Role akun Anda (<code className="font-mono font-bold">{adminUser.role}</code>) tidak memiliki izin{' '}
            <code className="font-mono font-bold">{requiredPerm}</code> untuk membuka halaman ini.
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin/dashboard')}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
          >
            Kembali ke Control Center
          </button>
        </div>
      );
    }

    return (
      <>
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
          {subContent}
        </AdminLayout>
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
                { label: 'Home', href: '/' },
                { label: 'Portfolio' },
              ]}
              onNavigate={navigate}
            />
          </div>
          <PortfolioSection
            currentLang={currentLang}
            onOpenProject={(key) => setActiveProjectKey(key)}
            portfolioImages={portfolioImages}
            asPage={true}
          />
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12">
            <div className="bg-navy rounded-3xl p-8 sm:p-10 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-blue-soft font-semibold block mb-1">
                  Arsitektur Siap Kustom
                </span>
                <h3 className="font-heading font-bold text-2xl sm:text-3xl text-white">
                  Tertarik Membangun Sistem Serupa?
                </h3>
                <p className="text-slate-300 text-sm mt-1 max-w-xl">
                  Diskusikan kebutuhan sistem digital bisnis Anda bersama Technical Lead Smart Tech. Kami siapkan estimasi arsitektur, timeline, dan transparansi ruang lingkup.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <a
                  href="/demos"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/demos');
                  }}
                  className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm px-5 py-3.5 rounded-xl transition-all shrink-0 cursor-pointer"
                >
                  <span>Lihat Demo Interaktif</span>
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
                    setPrefillMessage('Tertarik mendiskusikan implementasi sistem serupa dengan arsitektur portfolio Smart Tech.');
                    navigate('/konsultasi');
                  }}
                  className="inline-flex items-center justify-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm sm:text-base px-6 py-3.5 rounded-xl shadow-md transition-all shrink-0 cursor-pointer"
                >
                  <span>Diskusikan Kebutuhan Anda</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />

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
            setPrefillMessage(`Tertarik mendiskusikan implementasi sistem serupa dengan ${label}.`);
            navigate('/konsultasi');
          }}
        />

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
                'Saya ingin berdiskusi dengan tim Smart Tech Digital Indonesia mengenai kebutuhan solusi digital bisnis kami.'
              );
              navigate('/konsultasi');
            }}
          />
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
          <ServicesCategoryPage
            category="website-development"
            currentLang={currentLang}
            onSelectService={handleSelectServiceItem}
            onNavigate={navigate}
          />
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
          <ServicesCategoryPage
            category="mobile-application"
            currentLang={currentLang}
            onSelectService={handleSelectServiceItem}
            onNavigate={navigate}
          />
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
          <ServicesCategoryPage
            category="digital-marketing"
            currentLang={currentLang}
            onSelectService={handleSelectServiceItem}
            onNavigate={navigate}
          />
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
          <MobileAppPricingSection
            currentLang={currentLang}
            onNavigate={navigate}
            onSelectPackage={handleSelectMobileAppPackage}
            asPage={true}
          />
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
          <DigitalMarketingPricingSection
            currentLang={currentLang}
            onNavigate={navigate}
            onSelectPackage={handleSelectDigitalMarketingPackage}
            asPage={true}
          />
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
                { label: 'Home', href: '/' },
                { label: 'Consultation' },
              ]}
              onNavigate={navigate}
            />
          </div>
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
      `Tertarik mengembangkan website bisnis seperti Demo #${String(demo.demoNumber).padStart(2, '0')}: ${demo.categoryTitle} (${demo.businessName}).`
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
      'Saya ingin meminta demo website khusus yang disesuaikan dengan alur bisnis kami.'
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
      `Tertarik mengembangkan aplikasi mobile seperti ${app.name} (${app.subtitle}).`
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
        <ServiceDetailModal
          serviceKey={activeServiceKey}
          onClose={() => setActiveServiceKey(null)}
          onSelectService={(title, cat) =>
            handleSelectPackage(title, cat, 'Services', 'Konsultasi Proyek')
          }
        />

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
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm sm:text-base text-neutral-muted leading-relaxed">
            Alamat halaman yang Anda buka tidak tersedia atau telah dipindahkan. Anda dapat kembali ke beranda atau menjelajahi layanan Smart Tech Digital Indonesia di bawah ini.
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
              <span>Kembali ke Beranda</span>
            </a>
            <a
              href="/services/website-development"
              onClick={(e) => {
                e.preventDefault();
                navigate('/services/website-development');
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-ice hover:bg-slate-100 border border-neutral-border text-navy text-sm font-semibold transition-colors"
            >
              <span>Lihat Layanan</span>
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
              <span>Konsultasi</span>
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
