import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, X } from 'lucide-react';
import {
  DEMO_CATEGORIES,
  DEMO_LIST,
  type DemoCategoryId,
  type DemoWebsiteConfig,
} from '../../../data/demoWebsites';
import { resolveResponsiveImage } from '../../../lib/imageOptimization';

export interface IndustryDemoProps {
  config: DemoWebsiteConfig;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify: (msg: string) => void;
  onSimulationDone: (summary: SimulationSummary) => void;
}

export interface SimulationSummary {
  title: string;
  referenceCode: string;
  customerName?: string;
  totalAmount?: number;
  details: { label: string; value: string }[];
  lineItems?: {
    name: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    meta?: string;
  }[];
  note?: string;
}

export function formatIDR(val: number): string {
  return 'Rp ' + Math.round(val).toLocaleString('id-ID');
}

export function generateSimCode(prefix: string): string {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${rand}`;
}

/**
 * Zero-broken-image visual component with domain-authentic SVG fallback.
 */
export const DemoImage: React.FC<{
  src: string;
  alt: string;
  className?: string;
  accentColor?: string;
  fallbackLabel?: string;
  priority?: boolean;
  sizes?: string;
  variants?: Record<string, string>;
}> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  accentColor = '#172554',
  fallbackLabel,
  priority = false,
  sizes,
  variants,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        className={`relative overflow-hidden flex flex-col items-center justify-center p-4 text-center select-none ${className}`}
        style={{
          background: `linear-gradient(135deg, ${accentColor} 0%, #0f172a 100%)`,
        }}
        role="img"
        aria-label={alt}
      >
        <svg
          className="w-10 h-10 text-white/30 mb-2"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
        <span className="text-white/90 text-xs font-semibold leading-snug max-w-[90%] line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  const resolved = resolveResponsiveImage(src, sizes, variants);
  const imgElement = (
    <img
      src={resolved?.fallbackSrc || src}
      srcSet={resolved?.imgSrcSet}
      sizes={resolved ? resolved.sizes : sizes}
      width={resolved?.width}
      height={resolved?.height}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      referrerPolicy="no-referrer"
      onError={() => {
        console.warn(`[DemoImage] Gagal memuat gambar: ${src}`);
        setFailed(true);
      }}
      className={className}
    />
  );

  if (resolved?.webpSrcSet) {
    return (
      <picture className="contents">
        <source type="image/webp" srcSet={resolved.webpSrcSet} sizes={resolved.sizes} />
        {imgElement}
      </picture>
    );
  }

  return imgElement;
};

/**
 * Legacy simulation notice bar retained for compatibility across the 24 interactive demo modules.
 * Simulation transparency is handled cleanly by SmartTechDemoBar, Reviews, Checkout, and Invoice.
 */
export const SimulationNoticeBar: React.FC<{
  businessName: string;
  categoryTitle: string;
  dark?: boolean;
}> = () => null;

/**
 * Top Smart Tech navigation bar above every demo with 10-category switcher across 24 demos.
 */
export const SmartTechDemoBar: React.FC<{
  config: DemoWebsiteConfig;
  onNavigate: (path: string) => void;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  historyCount?: number;
  onOpenHistory?: () => void;
}> = ({ config, onNavigate, onConsult, historyCount = 0, onOpenHistory }) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [selectedCat, setSelectedCat] = useState<DemoCategoryId | 'all'>(config.categoryId);

  const visibleDemos =
    selectedCat === 'all' ? DEMO_LIST : DEMO_LIST.filter((d) => d.categoryId === selectedCat);

  return (
    <div className="bg-slate-950 text-white border-b border-slate-800 text-xs sticky top-0 z-40 print:hidden">
      <div className="max-w-[1400px] mx-auto px-3 sm:px-5 h-12 flex items-center justify-between gap-3">
        {/* Left: Return to Smart Tech */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Kembali ke Smart Tech</span>
            <span className="sm:hidden">Kembali</span>
          </button>

          <span className="h-4 w-px bg-slate-800 hidden md:inline-block shrink-0" />

          {/* Demo Switcher Trigger */}
          <button
            type="button"
            onClick={() => setSwitcherOpen((o) => !o)}
            aria-expanded={switcherOpen}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-100 transition-colors cursor-pointer min-w-0"
          >
            <span className="font-mono text-[10px] text-blue-400 shrink-0">
              #{String(config.demoNumber).padStart(2, '0')}/24
            </span>
            <span className="font-semibold truncate max-w-[140px] sm:max-w-[210px]">
              {config.businessName} · {config.categoryTitle}
            </span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                switcherOpen ? 'rotate-180 text-white' : 'rotate-0'
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Right: History + Consult & Custom Demo CTAs */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-sm text-amber-400">receipt_long</span>
              <span className="hidden md:inline">Riwayat Transaksi</span>
              <span className="px-1.5 py-0.2 rounded bg-slate-800 font-mono text-[10px] text-amber-300">
                {historyCount}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onConsult('Minta Demo')}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Minta Demo Khusus</span>
          </button>
          <button
            type="button"
            onClick={() => onConsult('Konsultasi Proyek')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue hover:bg-blue-hover text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="hidden sm:inline">Konsultasikan Website Serupa</span>
            <span className="sm:hidden">Konsultasi</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expandable 24-Demo Switcher Panel (Inline dropdown, zero modal backdrop) */}
      {switcherOpen && (
        <div className="bg-slate-900 border-t border-slate-800 shadow-2xl">
          <div className="max-w-[1400px] mx-auto px-4 py-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-300">
                Pindah ke Demo Bisnis Lain (24 Demo · 10 Industri)
              </span>
              <button
                type="button"
                onClick={() => setSwitcherOpen(false)}
                className="text-slate-400 hover:text-white text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Tutup</span>
                <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>

            {/* Category filter strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCat('all')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCat === 'all'
                    ? 'bg-blue text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Semua (24)
              </button>
              {DEMO_CATEGORIES.map((cat) => {
                const count = DEMO_LIST.filter((d) => d.categoryId === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCat(cat.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedCat === cat.id
                        ? 'bg-blue text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {cat.shortName} ({count})
                  </button>
                );
              })}
            </div>

            {/* Demo buttons grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-60 overflow-y-auto pr-1">
              {visibleDemos.map((d) => {
                const active = d.slug === config.slug;
                return (
                  <button
                    key={d.slug}
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      onNavigate(`/demo/${d.slug}`);
                    }}
                    className={`text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                      active
                        ? 'bg-blue/20 border-blue text-white'
                        : 'bg-slate-800/70 border-slate-700/80 text-slate-200 hover:border-slate-500 hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-slate-400">
                      {String(d.demoNumber).padStart(2, '0')} · {d.industryLabel}
                    </div>
                    <div className="text-xs font-bold truncate mt-0.5">{d.businessName}</div>
                    <div className="text-[10px] text-slate-400 truncate">{d.categoryTitle}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Clean bottom toast for interactive feedback inside demos.
 */
export const DemoToast: React.FC<{ message: string | null }> = ({ message }) => {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2.5 max-w-sm"
    >
      <span className="material-symbols-outlined text-emerald-400 text-lg shrink-0">check_circle</span>
      <span className="text-xs font-medium leading-snug">{message}</span>
    </div>
  );
};

/**
 * Legacy footer hook retained for compatibility across all 24 demo modules.
 * Full business website sections and bespoke footers are rendered by DemoFullWebsiteSections.
 */
export const DemoFooter: React.FC<{
  businessName: string;
  tagline: string;
  dark?: boolean;
  accentColor?: string;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
}> = () => null;
