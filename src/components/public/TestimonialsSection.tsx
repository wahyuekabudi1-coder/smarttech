import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../../i18n';
import { SoftNetwork } from './TechVisualMotifs';

interface TestimonialItem {
  id: string;
  clientName: string;
  role: string;
  company: string;
  industry: string;
  project: string;
  quote: string;
  deliverableBadge: string;
}

export const TestimonialsSection: React.FC = () => {
  const { isId, bi } = useLanguage();

  const testimonials: TestimonialItem[] = [
    {
      id: 'TST-01',
      clientName: 'Budi Santoso',
      role: 'Managing Director',
      company: 'PT Nusantara Retailindo',
      industry: bi('Ritel & Produk Konsumen', 'Retail & Consumer Goods'),
      project: 'OmniCommerce Headless Platform',
      quote: bi(
        'Arsitektur headless dan performa sub-detik terbukti tangguh melayani transaksi ritel harian kami. Waktu muat katalog belanja terpangkas signifikan di perangkat mobile.',
        'The headless architecture and sub-second performance reliably power our daily retail transactions. Mobile catalog load times dropped significantly.'
      ),
      deliverableBadge: 'Next.js 15 & ArtoPay Webhook',
    },
    {
      id: 'TST-02',
      clientName: 'Siti Rahmawati',
      role: 'Operations Director',
      company: 'Karya Creative Agency',
      industry: bi('Media & Agensi Kreatif', 'Media & Creative Agency'),
      project: 'Custom SaaS & Asset Approval',
      quote: bi(
        'Sistem persetujuan aset kustom mempercepat alur kerja revisi tim desainer dan klien eksternal. Struktur hak akses RBAC dan notifikasi otomatis berjalan rapi.',
        'The custom asset approval system accelerated revision cycles between our design team and external clients, with structured RBAC permissions and automated alerts.'
      ),
      deliverableBadge: 'Kanban Approval & WhatsApp Dispatch',
    },
    {
      id: 'TST-03',
      clientName: 'dr. Hendra Gunawan',
      role: bi('Direktur Medis', 'Medical Director'),
      company: 'PT Medika Inovasi Digital',
      industry: bi('Kesehatan & Farmasi', 'Healthcare & Pharmacy'),
      project: 'HealthFlow Clinic Platform',
      quote: bi(
        'Keamanan data rekam medis terenkripsi dan integrasi antrean poli klinik berjalan sesuai regulasi. Mengurangi antrean fisik dan mempermudah reservasi pasien.',
        'Encrypted medical records and clinic queue integration operate smoothly in full compliance with healthcare standards, cutting physical lines and simplifying patient booking.'
      ),
      deliverableBadge: 'AES-256 Medical Records & Booking',
    },
    {
      id: 'TST-04',
      clientName: 'Dewi Lestari',
      role: 'Head of Logistics',
      company: 'PT Logix Global Solusindo',
      industry: bi('Rantai Pasok & Logistik', 'Supply Chain & Logistics'),
      project: 'Logix ERP Core',
      quote: bi(
        'Sinkronisasi mutasi barang multi-gudang secara real-time memangkas waktu rekonsiliasi stok harian dari 4 jam menjadi hanya 15 menit dengan akurasi tinggi.',
        'Real-time multi-warehouse stock synchronization cut our daily inventory reconciliation from 4 hours down to just 15 minutes with exceptional accuracy.'
      ),
      deliverableBadge: 'Multi-Warehouse Sync & Immutable Audit',
    },
    {
      id: 'TST-05',
      clientName: 'Hendra Wijaya',
      role: 'Technical Lead',
      company: 'PT FinTekno Pratama',
      industry: 'Fintech & Payment Gateway',
      project: 'FinPay Gateway Portal',
      quote: bi(
        'Dashboard verifikasi kriptografis HMAC webhook dan rekonsiliasi status transaksi perbankan bekerja presisi tanpa kendala mutasi ganda.',
        'The cryptographic HMAC webhook verification dashboard and banking reconciliation engine operate with high precision and zero duplicate ledger mismatches.'
      ),
      deliverableBadge: 'HMAC-SHA256 Webhook Ledger',
    },
    {
      id: 'TST-06',
      clientName: 'Ahmad Fauzi',
      role: 'Head of Operations',
      company: 'PT Mega Solusi',
      industry: bi('Distribusi & Perdagangan', 'Distribution & Trade'),
      project: 'Multi-Branch Inventory System',
      quote: bi(
        'Sistem pencatatan persediaan multi-cabang terintegrasi langsung dengan operasional tim gudang lapangan, transparan dari persetujuan hingga serah terima.',
        'The multi-branch inventory platform connects directly with our field warehouse teams, keeping everything transparent from approval to handover.'
      ),
      deliverableBadge: 'Multi-Branch Inventory & Approval Workflow',
    },
  ];

  // Carousel state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Responsive items per view: Desktop = 4, Tablet = 2, Mobile = 1
  const [cardsPerView, setCardsPerView] = useState(4);

  useEffect(() => {
    const updateCardsPerView = () => {
      if (window.innerWidth < 640) {
        setCardsPerView(1);
      } else if (window.innerWidth < 1024) {
        setCardsPerView(2);
      } else {
        setCardsPerView(4);
      }
    };

    updateCardsPerView();
    window.addEventListener('resize', updateCardsPerView);
    return () => window.removeEventListener('resize', updateCardsPerView);
  }, []);

  const maxIndex = Math.max(0, testimonials.length - cardsPerView);

  // Auto-scroll effect
  useEffect(() => {
    // Check user preference for reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || isPaused || maxIndex <= 0) {
      return;
    }

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 4500);

    return () => clearInterval(interval);
  }, [isPaused, maxIndex]);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  };

  return (
    <section id="testimoni" className="relative py-12 sm:py-16 lg:py-20 bg-ice border-t border-neutral-border overflow-hidden">
      <SoftNetwork variant="section" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Header with Title & Navigation Controls */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <span className="font-mono text-xs text-blue font-semibold uppercase tracking-wider block mb-2">
              {bi('Bukti Pengalaman Klien', 'Client Feedback')}
            </span>
            <h2 className="font-heading font-bold text-3xl sm:text-4xl text-navy tracking-tight">
              {bi('Testimoni Klien Smart Tech', 'What Our Clients Say')}
            </h2>
            <p className="text-neutral-muted text-base mt-2 max-w-xl">
              {bi(
                'Ulasan nyata dari mitra bisnis yang telah mempercayakan perancangan dan pengembangan sistem digital mereka kepada kami.',
                'Verified reviews from business partners who trusted us with designing and engineering their digital systems.'
              )}
            </p>
          </div>

          {/* Navigation Controls (Arrows & Slide Indicators) */}
          <div className="flex items-center gap-3 shrink-0 self-start sm:self-auto">
            <button
              onClick={handlePrev}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-neutral-border hover:border-blue text-navy hover:text-blue flex items-center justify-center transition-colors shadow-xs cursor-pointer active:scale-95"
              aria-label={bi('Testimoni Sebelumnya', 'Previous Testimonial')}
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              onClick={handleNext}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-white border border-neutral-border hover:border-blue text-navy hover:text-blue flex items-center justify-center transition-colors shadow-xs cursor-pointer active:scale-95"
              aria-label={bi('Testimoni Berikutnya', 'Next Testimonial')}
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Carousel Viewport Container */}
        <div
          ref={containerRef}
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
          className="relative overflow-hidden pt-1 pb-2"
        >
          <div
            className="flex transition-transform duration-500 ease-out gap-6"
            style={{
              transform: `translateX(-${currentIndex * (100 / cardsPerView + (cardsPerView > 1 ? 1.5 / cardsPerView : 0))}%)`,
            }}
          >
            {testimonials.map((t) => (
              <div
                key={t.id}
                className="shrink-0 flex flex-col justify-between bg-white rounded-2xl p-6 border border-neutral-border shadow-xs hover:shadow-md hover:border-blue transition-all"
                style={{
                  width: `calc(${100 / cardsPerView}% - ${(cardsPerView - 1) * (24 / cardsPerView)}px)`,
                }}
              >
                <div>
                  {/* Badge & Verified Marker */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="font-mono text-[10px] bg-blue-soft text-blue px-2 py-0.5 rounded font-semibold border border-blue-border truncate">
                      {t.deliverableBadge}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600 font-semibold shrink-0">
                      <span className="material-symbols-outlined text-xs">verified</span>
                      <span>{bi('Mitra Resmi', 'Verified Partner')}</span>
                    </span>
                  </div>

                  {/* Testimonial Quote */}
                  <p className="text-navy text-sm leading-relaxed mb-6 italic">
                    "{t.quote}"
                  </p>
                </div>

                {/* Author Info */}
                <div className="pt-4 border-t border-neutral-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-navy text-white flex items-center justify-center font-heading font-bold text-sm shrink-0">
                      {t.clientName.charAt(0)}
                    </div>
                    <div className="overflow-hidden">
                      <div className="font-heading font-bold text-sm text-navy truncate">
                        {t.clientName}
                      </div>
                      <div className="text-xs text-neutral-muted truncate">
                        {t.role}, {t.company}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Indicator Dots */}
        <div className="flex justify-center items-center gap-2 mt-8">
          {Array.from({ length: maxIndex + 1 }).map((_, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                currentIndex === idx ? 'w-8 bg-blue' : 'w-2 bg-slate-300 hover:bg-slate-400'
              }`}
              aria-label={isId ? `Ke slide ${idx + 1}` : `Go to slide ${idx + 1}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
