import React from 'react';
import { ArrowRight } from 'lucide-react';
import { PRICING_PACKAGE_BY_ID } from '../../data/pricingPackages';
import { localizeWebsitePackage } from '../../data/bilingualCatalogs';
import { useLanguage } from '../../i18n';

interface ServiceDetailModalProps {
  serviceKey: string | null;
  onClose: () => void;
  onSelectService: (title: string, categoryKey: string) => void;
}

export const ServiceDetailModal: React.FC<ServiceDetailModalProps> = ({
  serviceKey,
  onClose,
  onSelectService,
}) => {
  const { lang, bi, isId } = useLanguage();
  if (!serviceKey) return null;

  const essential = localizeWebsitePackage(PRICING_PACKAGE_BY_ID.essential, lang);
  const professional = localizeWebsitePackage(PRICING_PACKAGE_BY_ID.professional, lang);
  const business = localizeWebsitePackage(PRICING_PACKAGE_BY_ID.business, lang);
  const enterprise = localizeWebsitePackage(PRICING_PACKAGE_BY_ID.enterprise, lang);

  const details: Record<
    string,
    {
      title: string;
      categoryKey: string;
      price: string;
      timeline: string;
      deliverables: string[];
      techStack: string;
    }
  > = {
    website: {
      title: bi('Website Company Profile', 'Corporate & Company Profile Website'),
      categoryKey: 'website',
      price: `${essential.priceDisplay} – ${professional.priceDisplay}`,
      timeline: professional.timeline,
      deliverables: isId
        ? [
            'Halaman responsif optimal untuk Mobile, Tablet, dan Desktop',
            'Desain UI kustom selaras identitas visual perusahaan',
            'Fondasi SEO on-page, struktur heading & OpenGraph siap dibagikan',
            'Formulir kontak & lead capture terintegrasi CRM',
            'Serah terima penuh source code dan konfigurasi domain',
          ]
        : [
            'Responsive layouts optimized for mobile, tablet, and desktop',
            'Custom UI design aligned with your corporate brand identity',
            'On-page SEO foundation, semantic headings, and OpenGraph metadata',
            'Contact and lead-capture forms integrated with CRM',
            'Full source code handover and production domain configuration',
          ],
      techStack: 'React, TypeScript, Tailwind CSS, Cloud Edge Hosting',
    },
    ecommerce: {
      title: bi('Website E-Commerce & Marketplace', 'E-Commerce & Online Store Platform'),
      categoryKey: 'ecommerce',
      price: business.priceDisplay,
      timeline: business.timeline,
      deliverables: isId
        ? [
            'Katalog produk terstruktur dengan filter, pencarian & varian',
            'Keranjang belanja, perhitungan ongkir & checkout terintegrasi',
            'Integrasi payment gateway (QRIS, Virtual Account, E-Wallet) sesuai lingkup',
            'Dashboard admin untuk pengelolaan stok, pesanan & invoice digital',
            'Pelatihan tim operasional & garansi teknis resmi',
          ]
        : [
            'Structured product catalog with search, filters, and variants',
            'Shopping cart, shipping calculator, and seamless checkout flow',
            'Payment gateway integration (QRIS, Virtual Account, e-wallet) per scope',
            'Admin dashboard for inventory, order fulfillment, and digital invoicing',
            'Operational team training and official technical warranty',
          ],
      techStack: 'React, TypeScript, Node.js, Relational Database, Payment Gateway',
    },
    marketplace: {
      title: bi('Sistem Booking & Reservasi', 'Booking & Reservation System'),
      categoryKey: 'marketplace',
      price: business.priceDisplay,
      timeline: business.timeline,
      deliverables: isId
        ? [
            'Kalender ketersediaan jadwal real-time tanpa bentrok',
            'Pemilihan layanan, kamar, armada, atau dokter/teknisi',
            'Konfirmasi reservasi otomatis & pembayaran DP/lunas sesuai lingkup',
            'Dashboard admin untuk manajemen slot, jadwal & pelanggan',
            'Riwayat transaksi & bukti pemesanan digital otomatis',
          ]
        : [
            'Real-time availability calendar with conflict prevention',
            'Service, room, fleet, or specialist selection workflows',
            'Automated reservation confirmation and deposit/full payment support',
            'Admin dashboard for slot, schedule, and customer management',
            'Transaction history and automated digital booking receipts',
          ],
      techStack: 'React, TypeScript, Node.js, Database Integration, Calendar Engine',
    },
    webapp: {
      title: bi('Aplikasi Web Kustom', 'Custom Web Application'),
      categoryKey: 'webapp',
      price: enterprise.priceDisplay,
      timeline: enterprise.timeline,
      deliverables: isId
        ? [
            'Arsitektur aplikasi kustom sesuai SOP (ERP, CRM, Portal Klien, LMS)',
            'Hak akses bertingkat (Role-Based Access Control) & audit trail',
            'Basis data terstruktur dan laporan eksekutif ekspor PDF/Excel',
            'Integrasi API eksternal & keamanan standar produksi',
            'Dokumentasi teknis lengkap, QA testing & dukungan SLA',
          ]
        : [
            'Custom application architecture tailored to SOPs (ERP, CRM, Client Portal, LMS)',
            'Role-Based Access Control (RBAC) and immutable audit trails',
            'Structured database design with PDF/Excel executive reporting',
            'External API integrations with production-grade security controls',
            'Comprehensive technical documentation, QA testing, and SLA support',
          ],
      techStack: 'TypeScript, React, Node.js, PostgreSQL / Cloud DB, REST API',
    },
    ai: {
      title: bi('Digitalisasi Operasional Bisnis', 'Business Operations Digitalization'),
      categoryKey: 'webapp',
      price: business.priceDisplay,
      timeline: business.timeline,
      deliverables: isId
        ? [
            'Digitalisasi formulir, persetujuan bertingkat & pencatatan operasional',
            'Dashboard pemantauan kinerja lintas divisi secara terpusat',
            'Otomasi notifikasi & integrasi webhook ke sistem yang sudah ada',
            'Pengurangan proses manual berbasis spreadsheet terpisah',
          ]
        : [
            'Digitalization of forms, multi-level approvals, and operational records',
            'Centralized cross-department performance monitoring dashboard',
            'Automated notifications and webhook integrations with existing systems',
            'Elimination of fragmented manual spreadsheet processes',
          ],
      techStack: 'Node.js, TypeScript, Workflow Automation, Database & API Integration',
    },
    maintenance: {
      title: bi('SEO & Digital Marketing', 'SEO & Digital Marketing'),
      categoryKey: 'website',
      price: essential.priceDisplay,
      timeline: bi('Setup Awal & Pendampingan Berkelanjutan', 'Initial Setup & Ongoing Support'),
      deliverables: isId
        ? [
            'Audit & optimasi Technical SEO (metadata, schema, sitemap, kecepatan)',
            'Optimasi Core Web Vitals agar website cepat diakses di mobile',
            'Konfigurasi analitik & pelacakan konversi kampanye digital',
            'Pemeliharaan berkala, pembaruan keamanan & backup rutin',
          ]
        : [
            'Technical SEO audit and optimization (metadata, schema, sitemap, speed)',
            'Core Web Vitals optimization for fast mobile loading performance',
            'Analytics setup and digital campaign conversion tracking',
            'Scheduled maintenance, security updates, and routine backups',
          ],
      techStack: 'Technical SEO, Core Web Vitals, Analytics & Performance Monitoring',
    },
  };

  const s = details[serviceKey];
  if (!s) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-navy/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-neutral-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-blue font-semibold">
              {bi('Spesifikasi Layanan', 'Service Specification')}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={bi('Tutup detail layanan', 'Close service details')}
              className="min-w-[44px] min-h-[44px] w-11 h-11 -mr-1.5 rounded-xl text-neutral-muted hover:text-navy hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          <div>
            <h3 className="font-heading font-bold text-xl sm:text-2xl text-navy">{s.title}</h3>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 mt-2 font-mono text-xs text-neutral-muted">
              <span>
                {bi('Referensi Paket:', 'Package Reference:')}{' '}
                <strong className="text-blue font-bold">{s.price}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {bi('Estimasi:', 'Timeline:')}{' '}
                <strong className="text-navy font-semibold">{s.timeline}</strong>
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-neutral-border">
            <h4 className="font-mono text-xs text-neutral-muted font-semibold">
              {bi('Hasil & Fitur Utama', 'Key Deliverables & Features')}
            </h4>
            <ul className="text-xs text-slate-700 space-y-2">
              {s.deliverables.map((d, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-blue text-base shrink-0">check</span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-3 bg-ice rounded-lg border border-neutral-border font-mono text-xs text-neutral-muted">
            <span className="text-navy font-semibold">{bi('Arsitektur:', 'Architecture:')}</span>{' '}
            {s.techStack}
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-auto max-w-full min-h-[44px] px-4 py-2.5 rounded-lg text-xs font-semibold text-neutral-muted hover:text-navy hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {bi('Tutup', 'Close')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectService(s.title, s.categoryKey);
              }}
              className="w-auto max-w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 bg-blue hover:bg-blue-hover text-white font-semibold text-xs px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
            >
              <span>{bi('Diskusikan Kebutuhan Anda', 'Discuss Your Requirements')}</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
