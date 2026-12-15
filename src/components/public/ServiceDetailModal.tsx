import React from 'react';
import { ArrowRight } from 'lucide-react';
import { PRICING_PACKAGE_BY_ID } from '../../data/pricingPackages';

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
  if (!serviceKey) return null;

  const essential = PRICING_PACKAGE_BY_ID.essential;
  const professional = PRICING_PACKAGE_BY_ID.professional;
  const business = PRICING_PACKAGE_BY_ID.business;
  const enterprise = PRICING_PACKAGE_BY_ID.enterprise;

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
      title: 'Website Company Profile',
      categoryKey: 'website',
      price: `${essential.priceDisplay} – ${professional.priceDisplay}`,
      timeline: professional.timeline,
      deliverables: [
        'Halaman responsif optimal untuk Mobile, Tablet, dan Desktop',
        'Desain UI kustom selaras identitas visual perusahaan',
        'Fondasi SEO on-page, struktur heading & OpenGraph siap bagikan',
        'Formulir kontak & lead capture terintegrasi CRM',
        'Serah terima penuh source code dan konfigurasi domain',
      ],
      techStack: 'React, TypeScript, Tailwind CSS, Cloud Edge Hosting',
    },
    ecommerce: {
      title: 'Website E-Commerce & Marketplace',
      categoryKey: 'ecommerce',
      price: business.priceDisplay,
      timeline: business.timeline,
      deliverables: [
        'Katalog produk terstruktur dengan filter, pencarian & varian',
        'Keranjang belanja, perhitungan ongkir & checkout terintegrasi',
        'Integrasi payment gateway (QRIS, Virtual Account, E-Wallet) sesuai scope',
        'Dashboard admin untuk pengelolaan stok, pesanan & invoice digital',
        'Training penggunaan tim operasional & garansi teknis resmi',
      ],
      techStack: 'React, TypeScript, Node.js, Relational Database, Payment Gateway',
    },
    marketplace: {
      title: 'Sistem Booking & Reservasi',
      categoryKey: 'marketplace',
      price: business.priceDisplay,
      timeline: business.timeline,
      deliverables: [
        'Kalender ketersediaan jadwal real-time anti bentrok',
        'Pemilihan layanan, kamar, armada, atau dokter/teknisi',
        'Konfirmasi reservasi otomatis & pembayaran DP / lunas sesuai scope',
        'Dashboard admin untuk manajemen slot, jadwal & pelanggan',
        'Riwayat transaksi & bukti pemesanan digital otomatis',
      ],
      techStack: 'React, TypeScript, Node.js, Database Integration, Calendar Engine',
    },
    webapp: {
      title: 'Custom Web Application',
      categoryKey: 'webapp',
      price: enterprise.priceDisplay,
      timeline: enterprise.timeline,
      deliverables: [
        'Arsitektur aplikasi kustom sesuai SOP (ERP, CRM, Portal Klien, LMS)',
        'Hak akses bertingkat (Role-Based Access Control) & audit trail',
        'Advanced database terstruktur dan laporan eksekutif ekspor PDF/Excel',
        'Integrasi API eksternal & keamanan standar produksi',
        'Dokumentasi teknis lengkap, QA testing & dukungan SLA',
      ],
      techStack: 'TypeScript, React, Node.js, PostgreSQL / Cloud DB, REST API',
    },
    ai: {
      title: 'Digitalisasi Operasional Bisnis',
      categoryKey: 'webapp',
      price: business.priceDisplay,
      timeline: business.timeline,
      deliverables: [
        'Digitalisasi formulir, approval bertingkat & pencatatan operasional',
        'Dashboard pemantauan kinerja lintas divisi secara terpusat',
        'Otomasi notifikasi & integrasi webhook ke sistem yang sudah ada',
        'Pengurangan proses manual berbasis spreadsheet tersebar',
      ],
      techStack: 'Node.js, TypeScript, Workflow Automation, Database & API Integration',
    },
    maintenance: {
      title: 'SEO & Digital Marketing',
      categoryKey: 'website',
      price: essential.priceDisplay,
      timeline: 'Setup Awal & Pendampingan Berkelanjutan',
      deliverables: [
        'Audit & optimasi Technical SEO (metadata, schema, sitemap, kecepatan)',
        'Optimasi Core Web Vitals agar website cepat diakses di mobile',
        'Konfigurasi analitik & pelacakan konversi kampanye digital',
        'Pemeliharaan berkala, pembaruan keamanan & backup rutin',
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-neutral-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs text-blue font-semibold">
              Spesifikasi Layanan
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail layanan"
              className="text-neutral-muted hover:text-navy cursor-pointer p-1"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          <div>
            <h3 className="font-heading font-bold text-2xl text-navy">{s.title}</h3>
            <div className="flex flex-wrap items-center gap-3 mt-2 font-mono text-xs text-neutral-muted">
              <span>
                Referensi Paket: <strong className="text-blue font-bold">{s.price}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Estimasi: <strong className="text-navy font-semibold">{s.timeline}</strong>
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-neutral-border">
            <h4 className="font-mono text-xs text-neutral-muted font-semibold">
              Deliverables &amp; Fitur Utama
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
            <span className="text-navy font-semibold">Arsitektur:</span> {s.techStack}
          </div>

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg text-xs font-semibold text-neutral-muted hover:text-navy cursor-pointer"
            >
              Tutup
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectService(s.title, s.categoryKey);
              }}
              className="inline-flex items-center gap-1.5 bg-blue hover:bg-blue-hover text-white font-semibold text-xs px-5 py-2.5 rounded-lg transition-colors cursor-pointer"
            >
              <span>Diskusikan Kebutuhan Anda</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
