import React from 'react';
import { type Language, translations } from '../../i18n';
import { resolveResponsiveImage } from '../../lib/imageOptimization';
import type { PortfolioMediaOverride } from '../../types';
import { PrecisionCircuitFrame } from './TechVisualMotifs';

interface PortfolioSectionProps {
  currentLang: Language;
  onOpenProject: (key: string) => void;
  portfolioImages?: Record<string, PortfolioMediaOverride>;
  asPage?: boolean;
}

export const PortfolioSection: React.FC<PortfolioSectionProps> = ({
  currentLang,
  onOpenProject,
  portfolioImages,
  asPage = false,
}) => {
  const t = translations[currentLang];
  const isId = currentLang === 'id';
  const HeadingTag = asPage ? 'h1' : 'h2';

  const projects = [
    {
      key: 'omnicommerce',
      tag: isId ? 'Platform E-Commerce' : 'E-Commerce Platform',
      title: 'OmniCommerce Engine',
      desc: isId
        ? 'Platform retail multi-channel dengan pencarian sub-detik dan sinkronisasi pembayaran otomatis.'
        : 'Multi-channel retail platform with sub-second catalog search and automated payment synchronization.',
      stat: isId ? 'Latensi < 85ms' : 'Latency < 85ms',
      image:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuA3wyt7kB-1v5b3v1mfAKHLdomzey2Fn1xoIL9SzxrffvCStZaaA2yH41k8JsyV43jvpAwDfgqUgi1hJmhqM5InAdGnlEYz7Kj1Yu0uT-WhYhBrnxFBCjkiym0a-bR7VQjhYxIf0ObBi2P5L2ifF0DWBzXIzfV0QlAqeswW21uaP7eF67yvnwfkcmuoUWZY5VNgmmeY4BATSuegv4CmkRggV9BCc4yLU0Ft0HOmvYWMVZZmSwJ6no1q_A',
    },
    {
      key: 'healthflow',
      tag: isId ? 'Booking & Telemedisin' : 'Booking & Telemedicine',
      title: 'HealthFlow Clinic',
      desc: isId
        ? 'Sistem reservasi dokter realtime, rekam medis terenkripsi, dan pengingat otomatis WhatsApp.'
        : 'Real-time doctor appointment scheduling, encrypted medical records, and automated WhatsApp reminders.',
      stat: isId ? 'Keamanan Data AES-256' : 'AES-256 Data Security',
      image:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuCR1s_50ZOIaQ4ikDh3-DeJSyHsF1MmLo9rsQW_6bywacWszsuk-5DKlhGyBkCr0Vf-vELOXWZdt0QLrwc43wkuZBqp937-twzbx46wETQ0xSRe1Nml6b4jkacrSUha8-h4x5_jUT54_y8uiuaEhDcQRaDVuP-KFDfFX-x_ISxilTggp2YV9l--jg0PXrCzH6nKB5b377gY8_1jdpACkEJiGc143ptvquCgj_L7MBg-xHpUBLh1ar-VnA',
    },
    {
      key: 'logix',
      tag: isId ? 'Aplikasi Bisnis / ERP' : 'Business Application / ERP',
      title: 'Logix ERP Core',
      desc: isId
        ? 'Sistem manajemen rantai pasok dan inventaris multi-gudang dengan kontrol akses ketat (RBAC).'
        : 'Supply chain and multi-warehouse inventory management platform with strict role-based access control (RBAC).',
      stat: isId ? 'Sinkronisasi Multi-Gudang' : 'Multi-Warehouse Sync',
      image:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuDg5FFLn9LJ2gFk9MvTa2ssf8qViQBczvAs4QSfbsuWrPYR1eFrp-m6CeKuepcpAJDqkrGXWOlRzoy1SJtVupkYYX9fZ2k6-K3KRzDH_N7WDbIzDA3hhvw-chY7fmFDypnMBISgB8bSHRKsVnmEvJTryuaYBKg_oaVapKhZfMj7KEteiGT7ie6IKHDhqbu0oTjDtWyErrfDHTBvP2kK5daQH4xhXJZinCVtYjQuOYiCZTn7Jc8UdSz6PA',
    },
    {
      key: 'finpay',
      tag: isId ? 'Infrastruktur Fintech' : 'Fintech Infrastructure',
      title: 'FinPay Gateway Portal',
      desc: isId
        ? 'Portal rekonsiliasi transaksi pembayaran otomatis dengan integrasi perbankan & webhook aman.'
        : 'Automated payment reconciliation portal with direct banking integrations and verified webhook security.',
      stat: isId ? 'Buku Besar Zero-Loss' : 'Zero-Loss Ledger',
      image: '/screen.png',
    },
  ];

  return (
    <section id="portfolio" className="relative overflow-hidden py-12 sm:py-16 lg:py-20 bg-white border-t border-neutral-border">
      <PrecisionCircuitFrame variant="section" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-12">
          <div>
            <span className="font-mono text-xs text-blue font-semibold uppercase tracking-wider block mb-2">
              {t.portfolio_tag}
            </span>
            <HeadingTag className="font-heading font-bold text-3xl sm:text-4xl text-navy tracking-tight">
              {t.portfolio_title}
            </HeadingTag>
            <p className="text-neutral-muted text-base mt-2">
              {t.portfolio_subtitle}
            </p>
          </div>
          <span className="font-mono text-xs text-neutral-muted">
            {isId
              ? 'Semua proyek disertai source code & dokumentasi'
              : 'All projects include full source code & documentation'}
          </span>
        </div>

        {/* 4 Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {projects.map((p) => {
            const override = portfolioImages?.[p.key];
            const effectiveSrc = override?.url || p.image;
            const resolved = resolveResponsiveImage(
              effectiveSrc,
              '(max-width: 768px) 94vw, 48vw',
              override?.variants
            );
            return (
              <div
                key={p.key}
                className="bg-ice rounded-2xl border border-neutral-border overflow-hidden group hover:border-blue transition-all shadow-xs hover:shadow-md flex flex-col"
              >
                <div className="h-52 sm:h-64 lg:h-72 overflow-hidden relative bg-neutral-subtle">
                  <picture className="contents">
                    {resolved?.webpSrcSet && (
                      <source
                        type="image/webp"
                        srcSet={resolved.webpSrcSet}
                        sizes={resolved.sizes}
                      />
                    )}
                    <img
                      src={resolved?.fallbackSrc || effectiveSrc}
                      alt={
                        isId
                          ? `${p.title} — ${p.tag} oleh Smart Tech Digital Indonesia`
                          : `${p.title} — ${p.tag} by Smart Tech Digital Indonesia`
                      }
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        const step = Number(img.dataset.fallbackStep || '0');
                        if (step === 0 && effectiveSrc !== p.image) {
                          img.dataset.fallbackStep = '1';
                          img.src = p.image;
                          return;
                        }
                        if (step < 2) {
                          img.dataset.fallbackStep = '2';
                          img.dataset.fallbackApplied = '1';
                          img.src =
                            'https://lh3.googleusercontent.com/aida-public/AB6AXuA3wyt7kB-1v5b3v1mfAKHLdomzey2Fn1xoIL9SzxrffvCStZaaA2yH41k8JsyV43jvpAwDfgqUgi1hJmhqM5InAdGnlEYz7Kj1Yu0uT-WhYhBrnxFBCjkiym0a-bR7VQjhYxIf0ObBi2P5L2ifF0DWBzXIzfV0QlAqeswW21uaP7eF67yvnwfkcmuoUWZY5VNgmmeY4BATSuegv4CmkRggV9BCc4yLU0Ft0HOmvYWMVZZmSwJ6no1q_A';
                        }
                      }}
                    />
                  </picture>
                  <PrecisionCircuitFrame variant="card-corners" />
                  <div className="absolute top-4 left-4 z-10 font-mono text-[11px] bg-white text-navy font-semibold px-3 py-1 rounded-md border border-neutral-border shadow-xs">
                    {p.tag}
                  </div>
                </div>
              <div className="p-4 sm:p-6 flex flex-col justify-between flex-1 gap-4 bg-white">
                <div>
                  <h3 className="font-heading font-bold text-xl text-navy">{p.title}</h3>
                  <p className="text-neutral-muted text-sm mt-1">{p.desc}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-border">
                  <span className="font-mono text-xs text-blue font-semibold">{p.stat}</span>
                  <button
                    type="button"
                    onClick={() => onOpenProject(p.key)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-mono text-navy hover:text-blue font-semibold cursor-pointer"
                  >
                    <span>{t.portfolio_btn}</span>
                    <span className="material-symbols-outlined text-sm shrink-0">open_in_new</span>
                  </button>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
