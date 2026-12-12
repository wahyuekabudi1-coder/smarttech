import React, { useState, useEffect, useCallback } from 'react';
import type { Language } from './i18n';
import type { AdminNotification, LeadSourceCategory } from './types';
import { initLeadAttribution, recordLeadTouchpoint } from './lib/leadTracking';
import {
  adminFetch,
  clearAdminSession,
  getAdminUser,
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
import { DemoWebsiteView } from './components/demo/DemoWebsiteView';
import { DEMO_WEBSITES, type DemoWebsiteConfig } from './data/demoWebsites';
import { ProcessTestimonialsSection } from './components/public/ProcessTestimonialsSection';

import { AdminLogin } from './components/admin/AdminLogin';
import { AdminLayout } from './components/admin/AdminLayout';
import { DashboardView } from './components/admin/DashboardView';
import { LeadsView } from './components/admin/LeadsView';
import { ConsultationsView } from './components/admin/ConsultationsView';
import { ClientsView } from './components/admin/ClientsView';
import { ProposalsView } from './components/admin/ProposalsView';
import { ProjectsView } from './components/admin/ProjectsView';
import { InvoicesView } from './components/admin/InvoicesView';
import { CalendarView } from './components/admin/CalendarView';
import { DocumentsView } from './components/admin/DocumentsView';
import { ReportsView } from './components/admin/ReportsView';
import { SettingsView } from './components/admin/SettingsView';

import { PortalLogin } from './components/portal/PortalLogin';
import { PortalDashboard } from './components/portal/PortalDashboard';

import { Toast, type ToastData } from './components/common/Toast';

export const App: React.FC = () => {
  const [currentPath, setCurrentPath] = useState(window.location.pathname || '/');
  const [currentLang, setCurrentLang] = useState<Language>('id');
  const [logoVersion, setLogoVersion] = useState<number>(Date.now());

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
  const [adminNotifications, setAdminNotifications] = useState<AdminNotification[]>([]);
  const [adminUnreadCount, setAdminUnreadCount] = useState<number>(0);

  // Portal State
  const [portalClient, setPortalClient] = useState<any>(null);
  const [portalProject, setPortalProject] = useState<any>(null);
  const [portalAccessCode, setPortalAccessCode] = useState<string>('');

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
    if (window.location.pathname !== path) {
      window.history.pushState(null, '', path);
    }
    setCurrentPath(path);
    window.scrollTo(0, 0);
  };

  // Initialize UTM & referrer attribution on first load
  useEffect(() => {
    initLeadAttribution();
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Route-level SEO metadata (Title & Meta Description)
  useEffect(() => {
    const clean = currentPath.replace(/\/$/, '') || '/';
    let title = 'Smart Tech Digital Indonesia — Website, Mobile Application & Digital Marketing';
    let desc =
      'Smart Tech Digital Indonesia menyediakan layanan Website Development, Mobile Application Development (Android & iOS), dan Digital Marketing (Google Ads Management & SEO) dengan harga transparan.';

    if (clean === '/services/website-development') {
      title = 'Website Development Services | Smart Tech Digital Indonesia';
      desc =
        'Layanan pembuatan website profesional, e-commerce, sistem booking, dashboard admin, integrasi API, dan aplikasi web custom untuk bisnis di Indonesia.';
    } else if (clean === '/services/mobile-application-development') {
      title = 'Mobile Application Development Services (Android & iOS) | Smart Tech Digital Indonesia';
      desc =
        'Custom Android & iOS Application Development untuk bisnis dan perusahaan: UI/UX design, backend API, push notification, integrasi sistem, dan publikasi App Store & Google Play.';
    } else if (clean === '/services/digital-marketing') {
      title = 'Digital Marketing & Google Ads Services | Smart Tech Digital Indonesia';
      desc =
        'Layanan Google Ads Management, Google Search Ads, Display Ads, YouTube Ads, SEO Management, dan strategi digital marketing terukur untuk bisnis Anda.';
    } else if (clean === '/pricing/website-development' || clean === '/pricing' || clean === '/harga') {
      title = 'Website Development Pricing | Smart Tech Digital Indonesia';
      desc =
        'Daftar harga paket pembuatan website Essential (Rp2.900.000), Professional (Rp5.900.000), Business (Rp11.900.000), dan Enterprise (Mulai Rp25.000.000).';
    } else if (clean === '/pricing/mobile-application-development') {
      title = 'Mobile Application Development Pricing (Android & iOS) | Smart Tech Digital Indonesia';
      desc =
        'Paket pengembangan aplikasi mobile Android & iOS: Business Starter (Rp25.000.000), Business Professional (Rp45.000.000), Enterprise Professional (Rp75.000.000), dan Enterprise Custom Solution (Mulai Rp125.000.000).';
    } else if (clean === '/pricing/digital-marketing') {
      title = 'Google Ads Management Pricing — Digital Marketing | Smart Tech Digital Indonesia';
      desc =
        'Paket jasa pengelolaan Google Ads bulanan mulai Rp1.500.000/bulan (Management Fee Only — Advertising Budget Not Included) untuk 1 hingga 20 campaign.';
    } else if (clean === '/konsultasi' || clean === '/kontak') {
      title = 'Konsultasi Website, Aplikasi Mobile & Digital Marketing | Smart Tech Digital Indonesia';
      desc =
        'Jadwalkan konsultasi proyek Website Development, Mobile Application Development, atau strategi Google Ads Management bersama tim Smart Tech Digital Indonesia.';
    } else if (clean === '/about') {
      title = 'Tentang Kami | Smart Tech Digital Indonesia';
      desc =
        'Kenali Smart Tech Digital Indonesia, partner pengembangan website, aplikasi mobile Android & iOS, sistem bisnis custom, dan digital marketing terukur di Indonesia.';
    } else if (clean === '/demos') {
      title = '24 Demo Website Bisnis Interaktif | Smart Tech Digital Indonesia';
      desc =
        'Jelajahi 24 website demo industri lengkap dengan desain kustom dan alur transaksi interaktif karya Smart Tech Digital Indonesia.';
    }

    document.title = title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', desc);
    }
  }, [currentPath]);

  // Subscribe to global 401 handler for Admin session expiry
  useEffect(() => {
    return onAdminUnauthorized(() => {
      setAdminUser(null);
      setAdminNotifications([]);
      setAdminUnreadCount(0);
      addToast('Sesi Admin Berakhir', 'Silakan login kembali untuk mengakses dashboard admin.', 'info');
    });
  }, [addToast]);

  // Fetch & poll admin notifications while authenticated on /admin/*
  const fetchAdminNotifications = useCallback(async () => {
    if (!adminUser) return;
    try {
      const res = await adminFetch('/api/admin/notifications');
      if (!res.ok) return;
      const data = await res.json();
      if (data.success) {
        setAdminNotifications(data.data || []);
        setAdminUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore transient network errors
    }
  }, [adminUser]);

  useEffect(() => {
    if (!adminUser || !currentPath.startsWith('/admin')) return;
    fetchAdminNotifications();
    const timer = setInterval(fetchAdminNotifications, 25000);
    return () => clearInterval(timer);
  }, [adminUser, currentPath, fetchAdminNotifications]);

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
    if (notif.leadId) {
      navigate(`/admin/leads/${notif.leadId}`);
    }
  };

  const handleAdminLogout = async () => {
    try {
      await adminFetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    clearAdminSession();
    setAdminUser(null);
    setAdminNotifications([]);
    setAdminUnreadCount(0);
    addToast('Logout Berhasil', 'Sesi administrator telah diakhiri dengan aman.', 'info');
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
  const cleanPath = currentPath.replace(/\/$/, '') || '/';

  // 1. Client Portal
  if (cleanPath === '/portal' || cleanPath === '/portal/login') {
    if (portalClient) {
      return (
        <>
          <PortalDashboard
            client={portalClient}
            initialProject={portalProject}
            accessCode={portalAccessCode}
            onLogout={() => {
              setPortalClient(null);
              setPortalProject(null);
              setPortalAccessCode('');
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
          onLoginSuccess={(client, activeProj, code) => {
            setPortalClient(client);
            setPortalProject(activeProj);
            setPortalAccessCode(code);
            addToast('Login Berhasil', `Selamat datang, ${client.name || client.company}!`);
          }}
          onNavigate={navigate}
          logoVersion={logoVersion}
        />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 1.5 Interactive Business Demo Websites (Zero Modal Full Page — Free Access Without Form)
  if (cleanPath.startsWith('/demo') && cleanPath !== '/demos') {
    const parts = cleanPath.split('/').filter(Boolean); // e.g. ['demo', 'toko-baju', 'checkout']
    const slug = parts[1] || 'toko-baju';
    const subView = parts[2] || '';

    return (
      <>
        <DemoWebsiteView
          slug={slug}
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
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // 2. Admin Workspace (Protected by Server-Side Admin Authentication)
  if (cleanPath.startsWith('/admin')) {
    if (!adminUser) {
      return (
        <>
          <AdminLogin
            onAuthenticated={(user) => {
              setAdminUser(user);
              addToast('Login Berhasil', `Selamat datang di Smart Tech CRM, ${user.name}.`);
            }}
            onNavigate={navigate}
            logoVersion={logoVersion}
          />
          <Toast toasts={toasts} onDismiss={dismissToast} />
        </>
      );
    }

    let adminView = 'dashboard';
    let breadcrumbs = [{ label: 'Admin', path: '/admin/dashboard' }];
    let subContent = null;

    if (cleanPath === '/admin' || cleanPath === '/admin/dashboard') {
      adminView = 'dashboard';
      breadcrumbs.push({ label: 'Dashboard', path: '/admin/dashboard' });
      subContent = (
        <DashboardView
          onNavigate={navigate}
          onLogoUpdated={(v) => {
            setLogoVersion(v);
            addToast('Logo Diperbarui', 'Logo resmi Smart Tech baru berhasil diterapkan.');
          }}
          logoVersion={logoVersion}
        />
      );
    } else if (cleanPath === '/admin/leads') {
      adminView = 'leads';
      breadcrumbs.push({ label: 'Leads', path: '/admin/leads' });
      subContent = <LeadsView mode="list" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/leads/new') {
      adminView = 'leads';
      breadcrumbs.push({ label: 'Leads', path: '/admin/leads' }, { label: 'Baru', path: cleanPath });
      subContent = <LeadsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/leads\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/leads\/([^/]+)\/edit$/)!;
      adminView = 'leads';
      breadcrumbs.push({ label: 'Leads', path: '/admin/leads' }, { label: 'Edit', path: cleanPath });
      subContent = <LeadsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/leads\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/leads\/([^/]+)$/)!;
      adminView = 'leads';
      breadcrumbs.push({ label: 'Leads', path: '/admin/leads' }, { label: match[1], path: cleanPath });
      subContent = <LeadsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/consultations') {
      adminView = 'consultations';
      breadcrumbs.push({ label: 'Permintaan Konsultasi', path: '/admin/consultations' });
      subContent = <ConsultationsView mode="list" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/consultations/new') {
      adminView = 'consultations';
      breadcrumbs.push({ label: 'Permintaan Konsultasi', path: '/admin/consultations' }, { label: 'Baru', path: cleanPath });
      subContent = <ConsultationsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/consultations\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/consultations\/([^/]+)\/edit$/)!;
      adminView = 'consultations';
      breadcrumbs.push({ label: 'Permintaan Konsultasi', path: '/admin/consultations' }, { label: 'Edit', path: cleanPath });
      subContent = <ConsultationsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/consultations\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/consultations\/([^/]+)$/)!;
      adminView = 'consultations';
      breadcrumbs.push({ label: 'Permintaan Konsultasi', path: '/admin/consultations' }, { label: match[1], path: cleanPath });
      subContent = <ConsultationsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/clients') {
      adminView = 'clients';
      breadcrumbs.push({ label: 'Calon Klien & Klien', path: '/admin/clients' });
      subContent = <ClientsView mode="list" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/clients/new') {
      adminView = 'clients';
      breadcrumbs.push({ label: 'Calon Klien & Klien', path: '/admin/clients' }, { label: 'Baru', path: cleanPath });
      subContent = <ClientsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/clients\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/clients\/([^/]+)\/edit$/)!;
      adminView = 'clients';
      breadcrumbs.push({ label: 'Calon Klien & Klien', path: '/admin/clients' }, { label: 'Edit', path: cleanPath });
      subContent = <ClientsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/clients\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/clients\/([^/]+)$/)!;
      adminView = 'clients';
      breadcrumbs.push({ label: 'Calon Klien & Klien', path: '/admin/clients' }, { label: match[1], path: cleanPath });
      subContent = <ClientsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/proposals') {
      adminView = 'proposals';
      breadcrumbs.push({ label: 'Proposal & Penawaran', path: '/admin/proposals' });
      subContent = <ProposalsView mode="list" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/proposals/new') {
      adminView = 'proposals';
      breadcrumbs.push({ label: 'Proposal & Penawaran', path: '/admin/proposals' }, { label: 'Baru', path: cleanPath });
      subContent = <ProposalsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/proposals\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/proposals\/([^/]+)\/edit$/)!;
      adminView = 'proposals';
      breadcrumbs.push({ label: 'Proposal & Penawaran', path: '/admin/proposals' }, { label: 'Edit', path: cleanPath });
      subContent = <ProposalsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/proposals\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/proposals\/([^/]+)$/)!;
      adminView = 'proposals';
      breadcrumbs.push({ label: 'Proposal & Penawaran', path: '/admin/proposals' }, { label: match[1], path: cleanPath });
      subContent = <ProposalsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects') {
      adminView = 'projects';
      breadcrumbs.push({ label: 'Proyek', path: '/admin/projects' });
      subContent = <ProjectsView mode="list" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/projects/new') {
      adminView = 'projects';
      breadcrumbs.push({ label: 'Proyek', path: '/admin/projects' }, { label: 'Baru', path: cleanPath });
      subContent = <ProjectsView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/projects\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/projects\/([^/]+)\/edit$/)!;
      adminView = 'projects';
      breadcrumbs.push({ label: 'Proyek', path: '/admin/projects' }, { label: 'Edit', path: cleanPath });
      subContent = <ProjectsView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/projects\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/projects\/([^/]+)$/)!;
      adminView = 'projects';
      breadcrumbs.push({ label: 'Proyek', path: '/admin/projects' }, { label: match[1], path: cleanPath });
      subContent = <ProjectsView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/invoices') {
      adminView = 'invoices';
      breadcrumbs.push({ label: 'Tagihan & Pembayaran', path: '/admin/invoices' });
      subContent = <InvoicesView mode="list" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/invoices/new') {
      adminView = 'invoices';
      breadcrumbs.push({ label: 'Tagihan & Pembayaran', path: '/admin/invoices' }, { label: 'Baru', path: cleanPath });
      subContent = <InvoicesView mode="new" onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/invoices\/([^/]+)\/edit$/)) {
      const match = cleanPath.match(/^\/admin\/invoices\/([^/]+)\/edit$/)!;
      adminView = 'invoices';
      breadcrumbs.push({ label: 'Tagihan & Pembayaran', path: '/admin/invoices' }, { label: 'Edit', path: cleanPath });
      subContent = <InvoicesView mode="edit" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath.match(/^\/admin\/invoices\/([^/]+)$/)) {
      const match = cleanPath.match(/^\/admin\/invoices\/([^/]+)$/)!;
      adminView = 'invoices';
      breadcrumbs.push({ label: 'Tagihan & Pembayaran', path: '/admin/invoices' }, { label: match[1], path: cleanPath });
      subContent = <InvoicesView mode="detail" id={match[1]} onNavigate={navigate} onToast={addToast} />;
    } else if (cleanPath === '/admin/calendar') {
      adminView = 'calendar';
      breadcrumbs.push({ label: 'Jadwal', path: '/admin/calendar' });
      subContent = <CalendarView onToast={addToast} />;
    } else if (cleanPath === '/admin/documents') {
      adminView = 'documents';
      breadcrumbs.push({ label: 'Dokumen', path: '/admin/documents' });
      subContent = <DocumentsView onToast={addToast} />;
    } else if (cleanPath === '/admin/reports') {
      adminView = 'reports';
      breadcrumbs.push({ label: 'Laporan', path: '/admin/reports' });
      subContent = <ReportsView />;
    } else if (cleanPath === '/admin/settings') {
      adminView = 'settings';
      breadcrumbs.push({ label: 'Pengaturan', path: '/admin/settings' });
      subContent = <SettingsView onToast={addToast} />;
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
          notifications={adminNotifications}
          unreadCount={adminUnreadCount}
          onMarkAllRead={handleMarkAllNotificationsRead}
          onNotificationClick={handleNotificationClick}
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
        />
        <main className="pt-24 pb-16">
          <PortfolioSection
            currentLang={currentLang}
            onOpenProject={(key) => setActiveProjectKey(key)}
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
              <button
                type="button"
                onClick={() => {
                  recordLeadTouchpoint('Portfolio', 'Halaman Portfolio Smart Tech');
                  setPrefillCategory('webapp');
                  setPrefillRequestType('Konsultasi Proyek');
                  setPrefillLeadSource('Portfolio');
                  setPrefillInterestSource('Portfolio Smart Tech');
                  setPrefillMessage('Tertarik mendiskusikan implementasi sistem serupa dengan arsitektur portfolio Smart Tech.');
                  navigate('/konsultasi');
                }}
                className="inline-flex items-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm sm:text-base px-6 py-3.5 rounded-xl shadow-md transition-all shrink-0 cursor-pointer"
              >
                <span>Diskusikan Kebutuhan Anda</span>
                <span className="material-symbols-outlined text-base">arrow_forward</span>
              </button>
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
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 5. Dedicated Public Route: Konsultasi / Form Leads 2 Tahap
  if (cleanPath === '/konsultasi' || cleanPath === '/kontak') {
    return (
      <div className="bg-ice text-navy font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
        />
        <main className="pt-24 pb-16">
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

  // 5.5 Dedicated Public Route: Full 24-Demo Catalog (/demos)
  if (cleanPath === '/demos') {
    return (
      <div className="bg-ice text-navy font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
        <Header
          currentLang={currentLang}
          onSetLang={setCurrentLang}
          onNavigate={navigate}
          logoVersion={logoVersion}
        />
        <main className="pt-16">
          <DemoShowcaseSection
            currentLang={currentLang}
            onNavigate={navigate}
            onConsultSimilar={handleConsultSimilarDemo}
            onRequestCustomDemo={handleRequestCustomDemo}
            compactHomepage={false}
          />
        </main>
        <Footer onNavigate={navigate} logoVersion={logoVersion} />
        <Toast toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  // 6. Default: Public Homepage (8-Section Redesigned Structure)
  return (
    <div className="bg-ice text-navy font-body antialiased min-h-screen selection:bg-blue-soft selection:text-blue">
      {/* Section 1 — Header / Navigation */}
      <Header
        currentLang={currentLang}
        onSetLang={setCurrentLang}
        onNavigate={navigate}
        logoVersion={logoVersion}
      />

      <main>
        {/* Section 2 — Hero Section */}
        <Hero currentLang={currentLang} onNavigate={navigate} />

        {/* Section 3 — Trust Bar */}
        <EngineeringBanner />

        {/* Section 4 — Website Demo Showcase */}
        <DemoShowcaseSection
          currentLang={currentLang}
          onNavigate={navigate}
          onConsultSimilar={handleConsultSimilarDemo}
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

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
