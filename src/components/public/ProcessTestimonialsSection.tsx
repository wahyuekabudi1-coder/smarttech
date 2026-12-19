import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type Language } from '../../i18n';
import { SoftNetwork } from './TechVisualMotifs';

interface ProcessTestimonialsSectionProps {
  currentLang: Language;
}

interface VerifiedTestimonial {
  id: string;
  clientName: string;
  role: string;
  roleEn: string;
  company: string;
  project: string;
  quote: string;
  quoteEn: string;
}

const VERIFIED_TESTIMONIALS: VerifiedTestimonial[] = [
  {
    id: 'TST-01',
    clientName: 'Budi Santoso',
    role: 'Managing Director',
    roleEn: 'Managing Director',
    company: 'PT Nusantara Retailindo',
    project: 'OmniCommerce Headless Platform',
    quote:
      'Arsitektur headless dan performa sub-detik terbukti tangguh melayani transaksi retail harian kami. Waktu muat katalog belanja terpangkas signifikan di perangkat mobile.',
    quoteEn:
      'The headless architecture and sub-second performance reliably handle our daily retail transactions. Catalog load times dropped significantly on mobile devices.',
  },
  {
    id: 'TST-02',
    clientName: 'Siti Rahmawati',
    role: 'Operations Director',
    roleEn: 'Operations Director',
    company: 'Karya Creative Agency',
    project: 'Custom SaaS & Asset Approval',
    quote:
      'Sistem approval aset kustom mempercepat alur kerja revisi tim desainer dan klien eksternal. Struktur hak akses RBAC dan notifikasi otomatis berjalan rapi.',
    quoteEn:
      'The custom asset approval system accelerated revision workflows between our design team and external clients. Role-based permissions and automated notifications run seamlessly.',
  },
  {
    id: 'TST-03',
    clientName: 'dr. Hendra Gunawan',
    role: 'Direktur Medis',
    roleEn: 'Medical Director',
    company: 'PT Medika Inovasi Digital',
    project: 'HealthFlow Clinic Platform',
    quote:
      'Keamanan data rekam medis terenkripsi dan integrasi antrean poli klinik berjalan sesuai regulasi. Mengeliminasi antrean fisik dan mempermudah reservasi pasien.',
    quoteEn:
      'Encrypted medical record security and clinic queue integration operate in full regulatory compliance, eliminating physical wait lines and simplifying patient reservations.',
  },
  {
    id: 'TST-04',
    clientName: 'Dewi Lestari',
    role: 'Head of Logistics',
    roleEn: 'Head of Logistics',
    company: 'PT Logix Global Solusindo',
    project: 'Logix ERP Core',
    quote:
      'Sinkronisasi mutasi barang multi-gudang secara realtime memangkas waktu rekonsiliasi stok harian dari 4 jam menjadi hanya 15 menit dengan akurasi tinggi.',
    quoteEn:
      'Real-time multi-warehouse stock synchronization cut our daily inventory reconciliation time from 4 hours down to just 15 minutes with high accuracy.',
  },
  {
    id: 'TST-05',
    clientName: 'Hendra Wijaya',
    role: 'Technical Lead',
    roleEn: 'Technical Lead',
    company: 'PT FinTekno Pratama',
    project: 'FinPay Gateway Portal',
    quote:
      'Dashboard verifikasi kriptografis HMAC webhook dan rekonsiliasi status transaksi perbankan bekerja presisi tanpa kendala kegagalan mutasi ganda.',
    quoteEn:
      'The cryptographic HMAC webhook verification dashboard and banking transaction reconciliation run accurately without duplicate settlement issues.',
  },
  {
    id: 'TST-06',
    clientName: 'Ahmad Fauzi',
    role: 'Head of Operations',
    roleEn: 'Head of Operations',
    company: 'PT Mega Solusi',
    project: 'Multi-Branch Inventory System',
    quote:
      'Sistem pencatatan persediaan multi-cabang terintegrasi langsung dengan operasional tim gudang lapangan, transparan dari approval hingga serah terima.',
    quoteEn:
      'Our multi-branch inventory tracking integrates directly with field warehouse operations, delivering full transparency from approval through handover.',
  },
];

export const ProcessTestimonialsSection: React.FC<ProcessTestimonialsSectionProps> = ({
  currentLang,
}) => {
  const isId = currentLang === 'id';
  const [pageIndex, setPageIndex] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(2);
  const [isPaused, setIsPaused] = useState(false);

  const steps = isId
    ? [
        {
          number: '01',
          title: 'Konsultasi',
          desc: 'Diskusi tujuan bisnis, pemetaan kebutuhan fitur, serta penyusunan ruang lingkup proyek yang transparan.',
        },
        {
          number: '02',
          title: 'Perencanaan & Desain',
          desc: 'Merancang arsitektur informasi, tampilan antarmuka modern, dan alur pengguna sebelum tahap pengkodean.',
        },
        {
          number: '03',
          title: 'Pengembangan & Pengujian',
          desc: 'Membangun sistem modular yang cepat dan aman disertai pengujian kualitas menyeluruh di berbagai perangkat.',
        },
        {
          number: '04',
          title: 'Peluncuran & Dukungan',
          desc: 'Deploy ke domain produksi, serah terima penuh hak milik kode, serta pendampingan teknis sesuai paket.',
        },
      ]
    : [
        {
          number: '01',
          title: 'Consultation',
          desc: 'Align on business goals, core workflows, and a transparent scope before development begins.',
        },
        {
          number: '02',
          title: 'Planning & Design',
          desc: 'Structure information architecture, clean UI layouts, and user flows for approval.',
        },
        {
          number: '03',
          title: 'Development & Testing',
          desc: 'Engineer modular, fast, secure code backed by thorough cross-device QA verification.',
        },
        {
          number: '04',
          title: 'Launch & Support',
          desc: 'Deploy cleanly to production with full code handover and post-launch support.',
        },
      ];

  useEffect(() => {
    const syncItemsPerPage = () => {
      setItemsPerPage(window.innerWidth >= 1024 ? 2 : 1);
    };
    syncItemsPerPage();
    window.addEventListener('resize', syncItemsPerPage);
    return () => window.removeEventListener('resize', syncItemsPerPage);
  }, []);

  const totalPages = Math.ceil(VERIFIED_TESTIMONIALS.length / itemsPerPage);
  const safePageIndex = pageIndex % totalPages;

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || isPaused || totalPages <= 1) return;
    const timer = setInterval(() => {
      setPageIndex((prev) => (prev + 1) % totalPages);
    }, 6000);
    return () => clearInterval(timer);
  }, [isPaused, totalPages]);

  const visibleTestimonials = VERIFIED_TESTIMONIALS.slice(
    safePageIndex * itemsPerPage,
    safePageIndex * itemsPerPage + itemsPerPage
  );

  return (
    <section
      id="proses"
      className="relative py-12 sm:py-16 lg:py-20 bg-white border-t border-neutral-border overflow-x-clip"
    >
      <SoftNetwork variant="section" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Part 1: Compact 4-Step Horizontal Work Process */}
        <div>
          <div className="max-w-2xl mb-8 sm:mb-10">
            <p className="font-mono text-xs text-blue font-semibold tracking-wider mb-1.5">
              {isId ? 'Proses Kerja Terstruktur' : 'Structured Work Process'}
            </p>
            <h2 className="type-h2 text-navy">
              {isId
                ? 'Empat Langkah Jelas dari Konsultasi Hingga Peluncuran'
                : 'Four Clear Steps from Discovery to Launch'}
            </h2>
          </div>

          <div className="relative">
            {/* Subtle connected network timeline rail on desktop */}
            <SoftNetwork variant="process-rail" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 relative">
              {steps.map((step) => (
                <div key={step.number} className="space-y-2.5">
                  <div className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-ice border border-neutral-border font-metric text-xs font-bold text-blue">
                    {step.number}
                  </div>
                  <h3 className="font-heading font-bold text-base text-navy leading-snug pt-1">
                    {step.title}
                  </h3>
                  <p className="text-neutral-muted text-xs sm:text-[13px] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Part 2: Harmonious Verified Client Testimonials Carousel */}
        <div
          id="testimoni"
          className="mt-14 pt-12 border-t border-neutral-border"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <p className="font-mono text-xs text-blue font-semibold tracking-wider mb-1">
                {isId ? 'Ulasan Klien' : 'Client Feedback'}
              </p>
              <h3 className="font-heading font-bold text-xl sm:text-2xl text-navy tracking-tight">
                {isId
                  ? 'Dipercaya Mitra Bisnis Lintas Industri'
                  : 'Trusted by Partners Across Industries'}
              </h3>
            </div>

            {/* Compact Carousel Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  setPageIndex((prev) => (prev - 1 + totalPages) % totalPages)
                }
                aria-label={isId ? 'Testimoni sebelumnya' : 'Previous testimonials'}
                className="w-11 h-11 rounded-lg border border-neutral-border bg-white hover:border-blue text-navy hover:text-blue flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setPageIndex((prev) => (prev + 1) % totalPages)}
                aria-label={isId ? 'Testimoni berikutnya' : 'Next testimonials'}
                className="w-11 h-11 rounded-lg border border-neutral-border bg-white hover:border-blue text-navy hover:text-blue flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 2-Column Editorial Quote Carousel */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {visibleTestimonials.map((item) => (
              <blockquote
                key={item.id}
                className="rounded-xl bg-ice/60 border border-neutral-border p-6 flex flex-col justify-between gap-5"
              >
                <p className="text-navy text-sm sm:text-[15px] leading-relaxed">
                  “{isId ? item.quote : item.quoteEn}”
                </p>

                <footer className="pt-4 border-t border-neutral-border/80 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-heading font-bold text-sm text-navy truncate">
                      {item.clientName}
                    </div>
                    <div className="text-xs text-neutral-muted truncate">
                      {isId ? item.role : item.roleEn} · {item.company}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-neutral-muted shrink-0 hidden sm:inline">
                    {item.project}
                  </span>
                </footer>
              </blockquote>
            ))}
          </div>

          {/* Minimal Slide Indicators */}
          <div className="flex items-center justify-center gap-1.5 mt-6">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPageIndex(idx)}
                aria-label={isId ? `Halaman testimoni ${idx + 1}` : `Testimonials page ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                  safePageIndex === idx ? 'w-6 bg-blue' : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
