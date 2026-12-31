import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { DEMO_WEBSITES, type DemoWebsiteConfig } from '../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../data/demoFullWebsiteTypes';
import {
  getCachedDemoFullProfile,
  loadDemoFullProfile,
} from '../../data/demoFullProfileLoader';
import { buildScopedBrandCssVars, getIndustryBrand } from '../../data/industryBrandConfig';
import { recordLeadTouchpoint } from '../../lib/leadTracking';
import {
  DemoToast,
  SmartTechDemoBar,
  type IndustryDemoProps,
  type SimulationSummary,
} from './shared/DemoPrimitives';
import { DemoExperienceComposer } from './layouts/DemoExperienceComposer';
import {
  clearDemoTransactions,
  loadDemoTransactions,
} from './transactions/transactionStore';
import type { DemoTransaction } from './transactions/transactionTypes';

// Lazy-load Checkout & History flows only when user opens checkout or transaction history
const DemoCheckoutFlow = lazy(() =>
  import('./shared/checkout/DemoCheckoutFlow').then((m) => ({ default: m.DemoCheckoutFlow }))
);
const TransactionHistory = lazy(() =>
  import('./shared/checkout/TransactionHistory').then((m) => ({ default: m.TransactionHistory }))
);

// Lazy-loaded industry-specific demo modules (10 categories / 24 bespoke business web apps)
const FashionDemo = lazy(() =>
  import('./ecommerce/FashionShoesDemos').then((m) => ({ default: m.FashionDemo }))
);
const ShoesDemo = lazy(() =>
  import('./ecommerce/FashionShoesDemos').then((m) => ({ default: m.ShoesDemo }))
);
const ElectronicsDemo = lazy(() =>
  import('./ecommerce/TechGroceryDemos').then((m) => ({ default: m.ElectronicsDemo }))
);
const GroceryDemo = lazy(() =>
  import('./ecommerce/TechGroceryDemos').then((m) => ({ default: m.GroceryDemo }))
);
const BeautyDemo = lazy(() =>
  import('./ecommerce/BeautyFurnitureDemos').then((m) => ({ default: m.BeautyDemo }))
);
const FurnitureDemo = lazy(() =>
  import('./ecommerce/BeautyFurnitureDemos').then((m) => ({ default: m.FurnitureDemo }))
);
const WorkshopDemo = lazy(() =>
  import('./automotive/AutomotiveDemos').then((m) => ({ default: m.WorkshopDemo }))
);
const DetailingDemo = lazy(() =>
  import('./automotive/AutomotiveDemos').then((m) => ({ default: m.DetailingDemo }))
);
const CarRentalDemo = lazy(() =>
  import('./transportation/TransportationDemos').then((m) => ({ default: m.CarRentalDemo }))
);
const AirportTransferDemo = lazy(() =>
  import('./transportation/TransportationDemos').then((m) => ({ default: m.AirportTransferDemo }))
);
const HotelDemo = lazy(() =>
  import('./hospitality/HospitalityDemos').then((m) => ({ default: m.HotelDemo }))
);
const VillaDemo = lazy(() =>
  import('./hospitality/HospitalityDemos').then((m) => ({ default: m.VillaDemo }))
);
const RestaurantDemo = lazy(() =>
  import('./food/FoodDemos').then((m) => ({ default: m.RestaurantDemo }))
);
const CoffeeShopDemo = lazy(() =>
  import('./food/FoodDemos').then((m) => ({ default: m.CoffeeShopDemo }))
);
const TravelAgencyDemo = lazy(() =>
  import('./travel/TravelDemos').then((m) => ({ default: m.TravelAgencyDemo }))
);
const AdventureDemo = lazy(() =>
  import('./travel/TravelDemos').then((m) => ({ default: m.AdventureDemo }))
);
const PropertyMarketplaceDemo = lazy(() =>
  import('./property/PropertyDemos').then((m) => ({ default: m.PropertyMarketplaceDemo }))
);
const PropertyDeveloperDemo = lazy(() =>
  import('./property/PropertyDemos').then((m) => ({ default: m.PropertyDeveloperDemo }))
);
const MedicalClinicDemo = lazy(() =>
  import('./health/HealthDemos').then((m) => ({ default: m.MedicalClinicDemo }))
);
const DentalClinicDemo = lazy(() =>
  import('./health/HealthDemos').then((m) => ({ default: m.DentalClinicDemo }))
);
const OnlineCourseDemo = lazy(() =>
  import('./education/EducationDemos').then((m) => ({ default: m.OnlineCourseDemo }))
);
const HybridSchoolApp = lazy(() =>
  import('./education/hybrid/HybridSchoolApp').then((m) => ({ default: m.HybridSchoolApp }))
);
const TrainingCenterDemo = lazy(() =>
  import('./education/EducationDemos').then((m) => ({ default: m.TrainingCenterDemo }))
);
const WeddingOrganizerDemo = lazy(() =>
  import('./events/EventDemos').then((m) => ({ default: m.WeddingOrganizerDemo }))
);
const EventVenueDemo = lazy(() =>
  import('./events/EventDemos').then((m) => ({ default: m.EventVenueDemo }))
);

const DEMO_COMPONENT_MAP: Record<string, React.LazyExoticComponent<React.FC<IndustryDemoProps>>> = {
  'toko-baju': FashionDemo,
  'toko-sepatu': ShoesDemo,
  'elektronik': ElectronicsDemo,
  'supermarket': GroceryDemo,
  'skincare': BeautyDemo,
  'furniture': FurnitureDemo,
  'bengkel': WorkshopDemo,
  'detailing': DetailingDemo,
  'rental-mobil': CarRentalDemo,
  'airport-transfer': AirportTransferDemo,
  'hotel-resort': HotelDemo,
  'villa-homestay': VillaDemo,
  'restoran': RestaurantDemo,
  'kafe': CoffeeShopDemo,
  'travel-agency': TravelAgencyDemo,
  'adventure-tour': AdventureDemo,
  'properti': PropertyMarketplaceDemo,
  'developer-properti': PropertyDeveloperDemo,
  'klinik-medis': MedicalClinicDemo,
  'klinik-gigi': DentalClinicDemo,
  'kursus-online': OnlineCourseDemo,
  'kursus-bahasa': TrainingCenterDemo,
  'wedding-organizer': WeddingOrganizerDemo,
  'event-venue': EventVenueDemo,
};

const SMART_TECH_UPSELL_COPY =
  'Ini adalah demo website interaktif. Ingin menerima pesanan, pembayaran, booking, dan pengelolaan data pelanggan secara otomatis? Konsultasikan pengembangan website full-stack dengan Smart Tech.';

interface DemoWebsiteViewProps {
  slug: string;
  subView?: string;
  onNavigate: (path: string) => void;
  onConsultFullStack: (
    demoSlug: string,
    businessName: string,
    categoryTitle: string,
    requestType?: 'Minta Demo' | 'Konsultasi Proyek'
  ) => void;
  logoVersion: number;
}

export const DemoWebsiteView: React.FC<DemoWebsiteViewProps> = ({
  slug,
  subView,
  onNavigate,
  onConsultFullStack,
}) => {
  const config: DemoWebsiteConfig = DEMO_WEBSITES[slug] || DEMO_WEBSITES['toko-baju'];
  const [fullProfile, setFullProfile] = useState<DemoFullWebsiteProfile | null>(() =>
    getCachedDemoFullProfile(config.slug)
  );
  const brand = getIndustryBrand(config.slug);
  const ActiveDemoComponent = DEMO_COMPONENT_MAP[config.slug] || FashionDemo;

  useEffect(() => {
    let cancelled = false;
    const cached = getCachedDemoFullProfile(config.slug);
    if (cached) {
      setFullProfile(cached);
      return;
    }
    loadDemoFullProfile(config.slug).then((loaded) => {
      if (!cancelled) setFullProfile(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [config.slug]);

  // Full-page view states (zero blocking modal backdrops)
  const [viewStep, setViewStep] = useState<'catalog' | 'checkout' | 'upselling' | 'history'>(
    subView === 'checkout' || subView === 'booking'
      ? 'checkout'
      : subView === 'history'
        ? 'history'
        : 'catalog'
  );
  const [draftSummary, setDraftSummary] = useState<SimulationSummary | null>(null);
  const [selectedTx, setSelectedTx] = useState<DemoTransaction | null>(null);
  const [checkoutInitialMode, setCheckoutInitialMode] = useState<'checkout' | 'result' | 'invoice'>('checkout');
  const [historyList, setHistoryList] = useState<DemoTransaction[]>(() =>
    loadDemoTransactions(config.slug)
  );
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    recordLeadTouchpoint('Demo Showcase', `Demo: ${config.categoryTitle} (${config.businessName})`);
    setViewStep(
      subView === 'checkout' || subView === 'booking'
        ? 'checkout'
        : subView === 'history'
          ? 'history'
          : 'catalog'
    );
    setDraftSummary(null);
    setSelectedTx(null);
    setCheckoutInitialMode('checkout');
    setHistoryList(loadDemoTransactions(config.slug));
    setNotificationMsg(null);
    window.scrollTo(0, 0);
  }, [slug, subView, config.slug, config.categoryTitle, config.businessName]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showNotification = (msg: string) => {
    setNotificationMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setNotificationMsg(null);
    }, 3500);
  };

  const handleConsult = (requestType: 'Minta Demo' | 'Konsultasi Proyek' = 'Konsultasi Proyek') => {
    onConsultFullStack(config.slug, config.businessName, config.categoryTitle, requestType);
  };

  // Every industry demo forwards its completed cart/booking/reservation into the full Checkout & Payment flow
  const handleStartCheckout = (summary: SimulationSummary) => {
    setDraftSummary(summary);
    setSelectedTx(null);
    setCheckoutInitialMode('checkout');
    setViewStep('checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTransactionRecorded = () => {
    setHistoryList(loadDemoTransactions(config.slug));
  };

  const handlePaidReached = (tx: DemoTransaction) => {
    setSelectedTx(tx);
    setHistoryList(loadDemoTransactions(config.slug));
    setViewStep('upselling');
  };

  const handleOpenHistory = () => {
    setHistoryList(loadDemoTransactions(config.slug));
    setViewStep('history');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      data-demo-brand={config.slug}
      style={{
        ...buildScopedBrandCssVars(brand),
        backgroundColor: brand.palette.canvas,
        fontFamily: brand.typography.bodyFont,
      }}
    >
      {/* Persistent Smart Tech Demo Navigation, 24-Demo Switcher & Per-Demo Transaction History */}
      <SmartTechDemoBar
        config={config}
        onNavigate={onNavigate}
        onConsult={handleConsult}
        historyCount={historyList.length}
        onOpenHistory={handleOpenHistory}
      />

      {viewStep === 'history' ? (
        <main
          className="flex-1 py-10 px-4 sm:px-6 space-y-8"
          style={{
            backgroundColor: brand.palette.isDarkCanvas ? '#F8FAFC' : brand.palette.surfaceAlt,
          }}
        >
          <Suspense
            fallback={
              <div className="max-w-3xl mx-auto py-16 text-center text-sm text-slate-500">
                Memuat riwayat transaksi...
              </div>
            }
          >
            <TransactionHistory
              demoSlug={config.slug}
              businessName={config.businessName}
              categoryTitle={config.categoryTitle}
              transactions={historyList}
              onViewInvoice={(tx) => {
                setSelectedTx(tx);
                setCheckoutInitialMode('invoice');
                setViewStep('upselling');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onResumeTransaction={(tx) => {
                setSelectedTx(tx);
                setCheckoutInitialMode('checkout');
                setViewStep('checkout');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onClearHistory={() => {
                clearDemoTransactions(config.slug);
                setHistoryList([]);
                showNotification(`Riwayat transaksi simulasi ${config.businessName} dibersihkan.`);
              }}
              onBackToDemo={() => {
                setViewStep('catalog');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </Suspense>

          <div className="max-w-5xl mx-auto rounded-2xl bg-navy text-white p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
              {SMART_TECH_UPSELL_COPY}
            </p>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleConsult('Minta Demo')}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/20 cursor-pointer"
              >
                Minta Demo Khusus
              </button>
              <button
                type="button"
                onClick={() => handleConsult('Konsultasi Proyek')}
                className="px-4 py-2.5 rounded-xl bg-blue hover:bg-blue-hover text-white text-xs font-bold cursor-pointer"
              >
                Konsultasikan Website Full-Stack
              </button>
            </div>
          </div>
        </main>
      ) : viewStep === 'checkout' || viewStep === 'upselling' ? (
        <Suspense
          fallback={
            <div className="flex-1 flex flex-col items-center justify-center py-24 px-4 text-center space-y-3">
              <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-blue animate-spin" />
              <div className="text-sm font-bold">Memuat Halaman Checkout...</div>
            </div>
          }
        >
          <DemoCheckoutFlow
            key={`${config.slug}-${selectedTx?.id || 'new'}-${checkoutInitialMode}`}
            config={config}
            draftSummary={draftSummary}
            initialTransaction={selectedTx}
            initialViewMode={
              viewStep === 'upselling'
                ? checkoutInitialMode === 'invoice'
                  ? 'invoice'
                  : 'result'
                : 'checkout'
            }
            historyCount={historyList.length}
            onBackToDemo={() => {
              setViewStep('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenHistory={handleOpenHistory}
            onTransactionRecorded={handleTransactionRecorded}
            onPaidReached={handlePaidReached}
            onConsult={handleConsult}
            onNotify={showNotification}
          />
        </Suspense>
      ) : config.slug === 'kursus-online' ? (
        <Suspense
          fallback={
            <div className="flex-1 flex flex-col items-center justify-center py-24 px-4 text-center space-y-3">
              <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-blue-700 animate-spin" />
              <div className="text-sm font-bold">Memuat CendekiaEdu Hybrid Learning Platform...</div>
            </div>
          }
        >
          <HybridSchoolApp onConsult={handleConsult} onNotify={showNotification} />
        </Suspense>
      ) : !fullProfile ? (
        <div className="flex-1 flex flex-col items-center justify-center py-24 px-4 text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-blue animate-spin" />
          <div className="text-sm font-bold">
            Menyiapkan Pengalaman {config.businessName}...
          </div>
          <div className="text-xs opacity-70">
            {config.categoryTitle} · {config.industryLabel}
          </div>
        </div>
      ) : (
        /* 24 Unique Industry-Specific Website Experiences: Bespoke Header -> Bespoke Hero -> Custom IA Section Order (with live interactive workspace) -> Bespoke Reviews -> Bespoke Footer */
        <DemoExperienceComposer
          key={`exp-${config.slug}`}
          config={config}
          profile={fullProfile}
          onConsult={handleConsult}
          onNotify={showNotification}
          workspaceNode={
            <Suspense
              fallback={
                <div className="flex-1 flex flex-col items-center justify-center py-24 px-4 text-center space-y-3">
                  <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-blue animate-spin" />
                  <div className="text-sm font-bold">
                    Memuat Pengalaman Interaktif {config.businessName}...
                  </div>
                  <div className="text-xs opacity-70">
                    {config.categoryTitle} · {config.industryLabel}
                  </div>
                </div>
              }
            >
              <ActiveDemoComponent
                key={config.slug}
                config={config}
                onConsult={handleConsult}
                onNotify={showNotification}
                onSimulationDone={handleStartCheckout}
              />
            </Suspense>
          }
        />
      )}

      <DemoToast message={notificationMsg} />
    </div>
  );
};
