import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { DemoWebsiteConfig } from '../../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../../data/demoFullWebsiteTypes';
import {
  getIndustryBrand,
  type IndustryBrandConfig,
} from '../../../data/industryBrandConfig';
import { DemoBrandMark } from './DemoBrandMark';
import { DemoImage } from './DemoPrimitives';

function scrollToSection(targetId: string) {
  const el = document.getElementById(targetId);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function getCardStyleProps(brand: IndustryBrandConfig, elevated = false): React.CSSProperties {
  const { palette, shape } = brand;
  const base: React.CSSProperties = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderRadius: shape.cardRadius,
    color: palette.ink,
  };
  if (shape.cardStyle === 'elevated-soft' || elevated) {
    return {
      ...base,
      boxShadow: palette.isDarkCanvas
        ? '0 8px 28px rgba(0, 0, 0, 0.35)'
        : '0 6px 24px rgba(15, 23, 42, 0.05)',
    };
  }
  if (shape.cardStyle === 'tinted-panel') {
    return {
      ...base,
      backgroundColor: palette.surface,
    };
  }
  return base;
}

function getPrimaryBtnStyle(brand: IndustryBrandConfig): React.CSSProperties {
  return {
    backgroundColor: brand.palette.primary,
    color: brand.palette.primaryInk,
    borderRadius: brand.shape.buttonRadius,
  };
}

function getAccentBtnStyle(brand: IndustryBrandConfig): React.CSSProperties {
  return {
    backgroundColor: brand.palette.accent,
    color: brand.palette.accentInk,
    borderRadius: brand.shape.buttonRadius,
  };
}

const StarRow: React.FC<{ count: number; color: string; size?: 'sm' | 'md' }> = ({
  count,
  color,
  size = 'sm',
}) => (
  <div
    className="inline-flex items-center gap-0.5"
    style={{ color }}
    aria-label={`${count} dari 5 bintang`}
  >
    {[1, 2, 3, 4, 5].map((n) => (
      <svg
        key={n}
        className={size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'}
        viewBox="0 0 20 20"
        fill={n <= count ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.955a1 1 0 00.95.69h4.16c.969 0 1.371 1.24.588 1.81l-3.366 2.446a1 1 0 00-.364 1.118l1.286 3.955c.3.921-.755 1.688-1.54 1.118l-3.366-2.446a1 1 0 00-1.176 0l-3.366 2.446c-.784.57-1.838-.197-1.539-1.118l1.285-3.955a1 1 0 00-.364-1.118L2.065 9.382c-.783-.57-.38-1.81.588-1.81h4.16a1 1 0 00.95-.69l1.286-3.955z" />
      </svg>
    ))}
  </div>
);

/**
 * Industry-branded 3-zone website navigation bar featuring each business's
 * custom SVG emblem, typography, exact palette, and full-page section links.
 */
export const DemoWebsiteNavBar: React.FC<{
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
}> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const { palette, typography } = brand;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const primaryLinks = profile.navLinks.slice(0, 7);

  return (
    <div
      className="border-b print:hidden"
      style={{
        backgroundColor: palette.navBg,
        color: palette.navInk,
        borderColor: palette.navBorder,
        fontFamily: typography.bodyFont,
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Bespoke SVG Brand Mark & Wordmark */}
        <button
          type="button"
          onClick={() => scrollToSection('demo-hero')}
          className="text-left cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 rounded"
        >
          <DemoBrandMark
            slug={config.slug}
            businessName={config.businessName}
            size="sm"
            tone="on-nav"
          />
        </button>

        {/* Zone 2: Clean single-line section links */}
        <nav
          aria-label={`Navigasi website ${config.businessName}`}
          className="hidden lg:flex items-center gap-5 text-xs font-medium"
        >
          {primaryLinks.map((link) => (
            <button
              key={link.targetId + link.label}
              type="button"
              onClick={() => scrollToSection(link.targetId)}
              style={{ color: palette.navMuted }}
              className="hover:opacity-100 opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer py-1 underline-offset-4 hover:underline"
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary jump CTA + responsive mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollToSection('demo-hero')}
            style={
              palette.navBg.toLowerCase() === palette.primary.toLowerCase()
                ? getAccentBtnStyle(brand)
                : getPrimaryBtnStyle(brand)
            }
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {profile.primaryCtaLabel}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigasi halaman demo"
            style={{
              borderColor: palette.navBorder,
              color: palette.navInk,
              borderRadius: brand.shape.buttonRadius === '9999px' ? '0.625rem' : brand.shape.buttonRadius,
            }}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 border cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {/* Responsive inline mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label={`Menu mobile ${config.businessName}`}
          className="lg:hidden border-t px-4 py-3 space-y-2"
          style={{ borderColor: palette.navBorder }}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {profile.navLinks.map((link) => (
              <button
                key={link.targetId + link.label}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  scrollToSection(link.targetId);
                }}
                style={{ color: palette.navInk }}
                className="text-left px-3 py-2.5 rounded-lg text-xs font-medium hover:opacity-80 cursor-pointer"
              >
                {link.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              scrollToSection('demo-hero');
            }}
            style={
              palette.navBg.toLowerCase() === palette.primary.toLowerCase()
                ? getAccentBtnStyle(brand)
                : getPrimaryBtnStyle(brand)
            }
            className="w-full py-2.5 px-4 text-xs font-semibold cursor-pointer"
          >
            {profile.primaryCtaLabel}
          </button>
        </nav>
      )}
    </div>
  );
};

/**
 * Full website experience sections with 24 industry-specific brand palettes,
 * varied layout compositions (About, Offers, Process, Gallery, Reviews, Footer),
 * interactive FAQ, local contact form, and Smart Tech consultation handoff.
 */
export const DemoFullWebsiteSections: React.FC<{
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify: (msg: string) => void;
}> = ({ config, profile, onConsult, onNotify }) => {
  const brand = getIndustryBrand(config.slug);
  const { palette, typography, shape, layouts } = brand;

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activeGalleryIdx, setActiveGalleryIdx] = useState<number | null>(null);
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryEmail, setInquiryEmail] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquirySent, setInquirySent] = useState(false);

  const resolveGalleryImage = (imageIndex: number) => {
    if (imageIndex < 0) return config.heroImage;
    return config.items[imageIndex]?.image || config.heroImage;
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryName.trim() || !inquiryEmail.trim() || !inquiryMessage.trim()) {
      onNotify('Lengkapi nama, email, dan pesan simulasi Anda terlebih dahulu.');
      return;
    }
    if (!inquiryEmail.includes('@')) {
      onNotify('Masukkan format email simulasi yang valid.');
      return;
    }
    setInquirySent(true);
    onNotify(
      `Pesan simulasi terkirim ke tim ${config.businessName}. Data hanya bersifat lokal pada mode demo.`
    );
  };

  const handleOfferClick = (offerTitle: string, promoCode?: string) => {
    scrollToSection('demo-hero');
    if (promoCode) {
      onNotify(
        `Promo "${offerTitle}" (Kode simulasi: ${promoCode}) siap dicoba pada katalog/checkout.`
      );
    } else {
      onNotify(`Menuju penawaran utama ${config.businessName} untuk "${offerTitle}".`);
    }
  };

  const handleSocialClick = (platform: string, handle: string) => {
    onNotify(
      `Tautan sosial media simulasi: ${platform} (${handle}) — akun contoh demo ${config.businessName}.`
    );
  };

  const cardStyle = getCardStyleProps(brand);
  const primaryBtn = getPrimaryBtnStyle(brand);
  const accentLabelColor = palette.isDarkCanvas ? palette.accent : palette.primary;

  return (
    <div
      style={{
        fontFamily: typography.bodyFont,
        backgroundColor: palette.canvas,
        color: palette.ink,
      }}
      className="w-full overflow-x-clip"
    >
      {/* ================================================================= */}
      {/* SECTION 3: ABOUT / BUSINESS INTRODUCTION (4 LAYOUT VARIANTS)      */}
      {/* ================================================================= */}
      <section
        id="demo-about"
        className="border-t py-16 sm:py-20 scroll-mt-16"
        style={{ backgroundColor: palette.canvas, borderColor: palette.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          {layouts.about === 'centered-manifesto' ? (
            <>
              <div className="max-w-3xl mx-auto text-center space-y-5">
                <div
                  className="text-xs font-semibold tracking-widest uppercase"
                  style={{ color: accentLabelColor }}
                >
                  {profile.about.kicker}
                </div>
                <h2
                  className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight"
                  style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
                >
                  {profile.about.headline}
                </h2>
                <div className="space-y-4 text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>
                  {profile.about.paragraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
                <div
                  className="pt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs"
                  style={{ color: palette.mutedInk }}
                >
                  <span className="font-semibold" style={{ color: palette.ink }}>
                    {profile.about.established}
                  </span>
                  {profile.about.credentials.map((cred) => (
                    <React.Fragment key={cred}>
                      <span aria-hidden="true">·</span>
                      <span>{cred}</span>
                    </React.Fragment>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {profile.about.highlights.map((item) => (
                  <div key={item.name} className="border p-6 space-y-2" style={cardStyle}>
                    <div className="text-xs font-semibold" style={{ color: accentLabelColor }}>
                      {item.role}
                    </div>
                    <h3
                      className="text-lg font-bold"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      {item.name}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.mutedInk }}>
                      {item.note}
                    </p>
                  </div>
                ))}
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t text-center"
                style={{ borderColor: palette.border }}
              >
                {profile.about.metrics.map((m) => (
                  <div key={m.label} className="space-y-1">
                    <div
                      className="text-3xl sm:text-4xl font-bold tabular-nums"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      {m.value}
                    </div>
                    <div className="text-xs sm:text-sm" style={{ color: palette.mutedInk }}>
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : layouts.about === 'metrics-top' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {profile.about.metrics.map((m) => (
                  <div key={m.label} className="border p-6 space-y-1" style={cardStyle}>
                    <div
                      className="text-3xl sm:text-4xl font-bold tabular-nums"
                      style={{ fontFamily: typography.headingFont, color: accentLabelColor }}
                    >
                      {m.value}
                    </div>
                    <div className="text-xs sm:text-sm" style={{ color: palette.mutedInk }}>
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-6 space-y-4">
                  <div className="text-xs font-semibold tracking-wide" style={{ color: accentLabelColor }}>
                    {profile.about.kicker}
                  </div>
                  <h2
                    className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight"
                    style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
                  >
                    {profile.about.headline}
                  </h2>
                  <div className="space-y-3 text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>
                    {profile.about.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                  <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs" style={{ color: palette.mutedInk }}>
                    <span className="font-semibold" style={{ color: palette.ink }}>
                      {profile.about.established}
                    </span>
                    {profile.about.credentials.map((cred) => (
                      <React.Fragment key={cred}>
                        <span aria-hidden="true">·</span>
                        <span>{cred}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-3">
                  <h3
                    className="text-base font-bold"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    {profile.about.highlightTitle}
                  </h3>
                  <div className="space-y-3">
                    {profile.about.highlights.map((item) => (
                      <div key={item.name} className="border p-4 sm:p-5 space-y-1" style={cardStyle}>
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-sm font-bold" style={{ color: palette.ink }}>
                            {item.name}
                          </span>
                          <span className="text-xs font-semibold shrink-0" style={{ color: accentLabelColor }}>
                            {item.role}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>
                          {item.note}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : layouts.about === 'asymmetric-card' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div
                className="lg:col-span-7 border p-7 sm:p-9 flex flex-col justify-between gap-8"
                style={cardStyle}
              >
                <div className="space-y-4">
                  <div className="text-xs font-semibold tracking-wide" style={{ color: accentLabelColor }}>
                    {profile.about.kicker}
                  </div>
                  <h2
                    className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight"
                    style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
                  >
                    {profile.about.headline}
                  </h2>
                  <div className="space-y-3 text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>
                    {profile.about.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </div>
                <div
                  className="grid grid-cols-3 gap-4 pt-6 border-t"
                  style={{ borderColor: palette.border }}
                >
                  {profile.about.metrics.map((m) => (
                    <div key={m.label}>
                      <div
                        className="text-xl sm:text-2xl font-bold tabular-nums"
                        style={{ fontFamily: typography.headingFont, color: accentLabelColor }}
                      >
                        {m.value}
                      </div>
                      <div className="text-[11px] sm:text-xs mt-0.5" style={{ color: palette.mutedInk }}>
                        {m.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                <div
                  className="p-6 sm:p-7 space-y-2"
                  style={{
                    backgroundColor: palette.primary,
                    color: palette.primaryInk,
                    borderRadius: shape.cardRadius,
                  }}
                >
                  <div className="text-xs font-semibold opacity-80">{profile.about.established}</div>
                  <div className="text-lg font-bold" style={{ fontFamily: typography.headingFont }}>
                    {profile.about.highlightTitle}
                  </div>
                  <div className="text-xs opacity-85 leading-relaxed">
                    {profile.about.credentials.join(' · ')}
                  </div>
                </div>

                {profile.about.highlights.map((item) => (
                  <div key={item.name} className="border p-5 space-y-1 flex-1" style={cardStyle}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-bold" style={{ color: palette.ink }}>
                        {item.name}
                      </span>
                      <span className="text-xs font-semibold" style={{ color: accentLabelColor }}>
                        {item.role}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>
                      {item.note}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* split-editorial */
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <div className="text-xs font-semibold tracking-wide" style={{ color: accentLabelColor }}>
                    {profile.about.kicker}
                  </div>
                  <h2
                    className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight tracking-tight"
                    style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
                  >
                    {profile.about.headline}
                  </h2>
                  <div className="space-y-4 text-sm sm:text-base leading-relaxed max-w-2xl" style={{ color: palette.bodyInk }}>
                    {profile.about.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                  <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs" style={{ color: palette.mutedInk }}>
                    <span className="font-semibold" style={{ color: palette.ink }}>
                      {profile.about.established}
                    </span>
                    {profile.about.credentials.map((cred) => (
                      <React.Fragment key={cred}>
                        <span aria-hidden="true">·</span>
                        <span>{cred}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 border p-6 sm:p-7 space-y-5" style={cardStyle}>
                  <div className="space-y-1">
                    <h3
                      className="text-base sm:text-lg font-bold"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      {profile.about.highlightTitle}
                    </h3>
                    <p className="text-xs" style={{ color: palette.mutedInk }}>
                      Standar operasional &amp; keunggulan {config.businessName}
                    </p>
                  </div>
                  <div className="divide-y" style={{ borderColor: palette.border }}>
                    {profile.about.highlights.map((item) => (
                      <div
                        key={item.name}
                        className="py-3.5 first:pt-0 last:pb-0 space-y-1"
                        style={{ borderColor: palette.border }}
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-sm font-semibold" style={{ color: palette.ink }}>
                            {item.name}
                          </span>
                          <span className="text-xs font-semibold shrink-0" style={{ color: accentLabelColor }}>
                            {item.role}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>
                          {item.note}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t"
                style={{ borderColor: palette.border }}
              >
                {profile.about.metrics.map((m) => (
                  <div key={m.label} className="space-y-1">
                    <div
                      className="text-2xl sm:text-3xl font-bold tabular-nums tracking-tight"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      {m.value}
                    </div>
                    <div className="text-xs sm:text-sm" style={{ color: palette.mutedInk }}>
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 5: FEATURED CONTENT / SPECIAL OFFERS (3 LAYOUT VARIANTS)  */}
      {/* ================================================================= */}
      <section
        id="demo-offers"
        className="border-t py-16 sm:py-20 scroll-mt-16"
        style={{ backgroundColor: palette.surfaceAlt, borderColor: palette.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
            >
              {profile.offersHeading}
            </h2>
            <p className="text-sm sm:text-base" style={{ color: palette.mutedInk }}>
              {profile.offersSubtitle}
            </p>
          </div>

          {layouts.offers === 'featured-lead' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {profile.featuredOffers[0] && (
                <article
                  className="lg:col-span-6 p-7 sm:p-8 flex flex-col justify-between gap-8"
                  style={{
                    backgroundColor: palette.primary,
                    color: palette.primaryInk,
                    borderRadius: shape.cardRadius,
                  }}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs opacity-85">
                      <span className="font-mono tabular-nums">01 · Penawaran Utama</span>
                      <span className="font-semibold">{profile.featuredOffers[0].highlight}</span>
                    </div>
                    <h3
                      className="text-2xl sm:text-3xl font-bold leading-snug"
                      style={{ fontFamily: typography.headingFont }}
                    >
                      {profile.featuredOffers[0].title}
                    </h3>
                    <p className="text-sm sm:text-base opacity-90 leading-relaxed">
                      {profile.featuredOffers[0].subtitle}
                    </p>
                  </div>
                  <div className="pt-5 border-t border-white/20 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs opacity-80">{profile.featuredOffers[0].validInfo}</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleOfferClick(
                          profile.featuredOffers[0].title,
                          profile.featuredOffers[0].promoCode
                        )
                      }
                      style={getAccentBtnStyle(brand)}
                      className="px-4 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
                    >
                      {profile.featuredOffers[0].actionLabel}
                    </button>
                  </div>
                </article>
              )}

              <div className="lg:col-span-6 flex flex-col gap-6">
                {profile.featuredOffers.slice(1).map((offer, idx) => (
                  <article
                    key={offer.title}
                    className="border p-6 flex-1 flex flex-col justify-between gap-5"
                    style={cardStyle}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono tabular-nums" style={{ color: palette.mutedInk }}>
                          0{idx + 2}
                        </span>
                        <span className="font-semibold" style={{ color: accentLabelColor }}>
                          {offer.highlight}
                        </span>
                      </div>
                      <h3
                        className="text-lg font-bold leading-snug"
                        style={{ fontFamily: typography.headingFont, color: palette.ink }}
                      >
                        {offer.title}
                      </h3>
                      <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                        {offer.subtitle}
                      </p>
                    </div>
                    <div
                      className="pt-4 border-t flex items-center justify-between gap-3"
                      style={{ borderColor: palette.border }}
                    >
                      <span className="text-xs truncate" style={{ color: palette.mutedInk }}>
                        {offer.validInfo}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOfferClick(offer.title, offer.promoCode)}
                        style={primaryBtn}
                        className="px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {offer.actionLabel}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : layouts.offers === 'horizontal-bands' ? (
            <div className="border divide-y overflow-hidden" style={cardStyle}>
              {profile.featuredOffers.map((offer, idx) => (
                <article
                  key={offer.title}
                  className="p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6"
                  style={{ borderColor: palette.border }}
                >
                  <div className="flex items-start gap-5 max-w-2xl">
                    <span
                      className="font-mono text-lg font-bold tabular-nums shrink-0 pt-0.5"
                      style={{ color: accentLabelColor }}
                    >
                      0{idx + 1}
                    </span>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold" style={{ color: accentLabelColor }}>
                          {offer.highlight}
                        </span>
                        <span aria-hidden="true" style={{ color: palette.mutedInk }}>·</span>
                        <span style={{ color: palette.mutedInk }}>{offer.validInfo}</span>
                      </div>
                      <h3
                        className="text-lg sm:text-xl font-bold"
                        style={{ fontFamily: typography.headingFont, color: palette.ink }}
                      >
                        {offer.title}
                      </h3>
                      <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                        {offer.subtitle}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOfferClick(offer.title, offer.promoCode)}
                    style={primaryBtn}
                    className="self-start md:self-center px-4 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {offer.actionLabel}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {profile.featuredOffers.map((offer, idx) => (
                <article
                  key={offer.title}
                  className="border p-6 flex flex-col justify-between gap-6"
                  style={cardStyle}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums" style={{ color: palette.mutedInk }}>
                        0{idx + 1}
                      </span>
                      <span className="font-semibold" style={{ color: accentLabelColor }}>
                        {offer.highlight}
                      </span>
                    </div>
                    <h3
                      className="text-lg font-bold leading-snug"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      {offer.title}
                    </h3>
                    <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                      {offer.subtitle}
                    </p>
                  </div>
                  <div
                    className="pt-4 border-t flex items-center justify-between gap-3"
                    style={{ borderColor: palette.border }}
                  >
                    <span className="text-xs truncate" style={{ color: palette.mutedInk }}>
                      {offer.validInfo}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOfferClick(offer.title, offer.promoCode)}
                      style={primaryBtn}
                      className="px-3.5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {offer.actionLabel}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 6: HOW IT WORKS / BUSINESS PROCESS (3 LAYOUT VARIANTS)    */}
      {/* ================================================================= */}
      <section
        id="demo-process"
        className="border-t py-16 sm:py-20 scroll-mt-16"
        style={{ backgroundColor: palette.canvas, borderColor: palette.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
              >
                {profile.processHeading}
              </h2>
              <p className="text-sm sm:text-base" style={{ color: palette.mutedInk }}>
                {profile.processSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('demo-hero')}
              style={primaryBtn}
              className="self-start md:self-auto px-4 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer"
            >
              {profile.primaryCtaLabel}
            </button>
          </div>

          {layouts.process === 'numbered-timeline' ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pt-2">
              {profile.processSteps.map((step) => (
                <div
                  key={step.step}
                  className="pt-5 border-t space-y-3"
                  style={{ borderColor: palette.accent }}
                >
                  <div
                    className="text-3xl font-bold font-mono tabular-nums"
                    style={{ color: accentLabelColor }}
                  >
                    {step.step}
                  </div>
                  <h3
                    className="text-base sm:text-lg font-bold"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          ) : layouts.process === 'two-by-two-cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {profile.processSteps.map((step) => (
                <div key={step.step} className="border p-6 flex items-start gap-5" style={cardStyle}>
                  <span
                    className="w-11 h-11 shrink-0 flex items-center justify-center font-mono text-sm font-bold tabular-nums"
                    style={{
                      backgroundColor: palette.primary,
                      color: palette.primaryInk,
                      borderRadius: shape.buttonRadius === '9999px' ? '9999px' : shape.cardRadius,
                    }}
                  >
                    {step.step}
                  </span>
                  <div className="space-y-1.5">
                    <h3
                      className="text-base sm:text-lg font-bold"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      {step.title}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                      {step.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {profile.processSteps.map((step) => (
                <div key={step.step} className="border p-6 space-y-3" style={cardStyle}>
                  <div
                    className="text-2xl font-bold font-mono tabular-nums"
                    style={{ color: accentLabelColor }}
                  >
                    {step.step}.
                  </div>
                  <h3
                    className="text-base font-bold"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 7: GALLERY / PORTFOLIO / VISUAL SHOWCASE (3 VARIANTS)     */}
      {/* ================================================================= */}
      <section
        id="demo-gallery"
        className="border-t py-16 sm:py-20 scroll-mt-16"
        style={{ backgroundColor: palette.surfaceAlt, borderColor: palette.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
            >
              {profile.galleryHeading}
            </h2>
            <p className="text-sm sm:text-base" style={{ color: palette.mutedInk }}>
              {profile.gallerySubtitle}
            </p>
          </div>

          {layouts.gallery === 'bento-feature' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {profile.galleryItems.map((item, idx) => {
                const isLead = idx === 0;
                const isSelected = activeGalleryIdx === idx;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setActiveGalleryIdx(isSelected ? null : idx)}
                    className={`group text-left border overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer ${
                      isLead ? 'lg:col-span-6 lg:row-span-2 flex flex-col' : 'lg:col-span-3'
                    }`}
                    style={{
                      ...cardStyle,
                      outline: isSelected ? `2px solid ${palette.accent}` : 'none',
                    }}
                  >
                    <div
                      className={`w-full overflow-hidden ${
                        isLead ? 'aspect-[4/3] lg:flex-1 lg:min-h-[260px]' : 'aspect-[4/3]'
                      }`}
                    >
                      <DemoImage
                        src={resolveGalleryImage(item.imageIndex)}
                        alt={`${item.title} — ${config.businessName}`}
                        accentColor={palette.primary}
                        fallbackLabel={item.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4 sm:p-5 space-y-1.5">
                      <div className="text-xs font-semibold" style={{ color: accentLabelColor }}>
                        {item.tag}
                      </div>
                      <h3
                        className={`${isLead ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'} font-bold`}
                        style={{ fontFamily: typography.headingFont, color: palette.ink }}
                      >
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>
                        {item.caption}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : layouts.gallery === 'editorial-stagger' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {profile.galleryItems.map((item, idx) => {
                const isSelected = activeGalleryIdx === idx;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setActiveGalleryIdx(isSelected ? null : idx)}
                    className="group text-left border overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer grid grid-cols-1 sm:grid-cols-12"
                    style={{
                      ...cardStyle,
                      outline: isSelected ? `2px solid ${palette.accent}` : 'none',
                    }}
                  >
                    <div className="sm:col-span-6 aspect-[4/3] sm:aspect-auto sm:h-full overflow-hidden">
                      <DemoImage
                        src={resolveGalleryImage(item.imageIndex)}
                        alt={`${item.title} — ${config.businessName}`}
                        accentColor={palette.primary}
                        fallbackLabel={item.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="sm:col-span-6 p-5 sm:p-6 flex flex-col justify-center space-y-2">
                      <div className="text-xs font-semibold" style={{ color: accentLabelColor }}>
                        {item.tag}
                      </div>
                      <h3
                        className="text-base sm:text-lg font-bold"
                        style={{ fontFamily: typography.headingFont, color: palette.ink }}
                      >
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.mutedInk }}>
                        {item.caption}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {profile.galleryItems.map((item, idx) => {
                const isSelected = activeGalleryIdx === idx;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setActiveGalleryIdx(isSelected ? null : idx)}
                    className="group text-left border overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                    style={{
                      ...cardStyle,
                      outline: isSelected ? `2px solid ${palette.accent}` : 'none',
                    }}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden">
                      <DemoImage
                        src={resolveGalleryImage(item.imageIndex)}
                        alt={`${item.title} — ${config.businessName}`}
                        accentColor={palette.primary}
                        fallbackLabel={item.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4 space-y-1.5">
                      <div className="text-xs font-semibold" style={{ color: accentLabelColor }}>
                        {item.tag}
                      </div>
                      <h3
                        className="text-sm sm:text-base font-bold"
                        style={{ fontFamily: typography.headingFont, color: palette.ink }}
                      >
                        {item.title}
                      </h3>
                      <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>
                        {item.caption}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeGalleryIdx !== null && profile.galleryItems[activeGalleryIdx] && (
            <div
              className="border p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
              style={cardStyle}
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold" style={{ color: accentLabelColor }}>
                  Sorotan Galeri · {profile.galleryItems[activeGalleryIdx].tag}
                </div>
                <div className="text-base font-bold" style={{ color: palette.ink }}>
                  {profile.galleryItems[activeGalleryIdx].title}
                </div>
                <p className="text-xs sm:text-sm" style={{ color: palette.bodyInk }}>
                  {profile.galleryItems[activeGalleryIdx].caption}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollToSection('demo-hero')}
                  style={primaryBtn}
                  className="px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Lihat di Penawaran Utama
                </button>
                <button
                  type="button"
                  onClick={() => setActiveGalleryIdx(null)}
                  style={{
                    borderColor: palette.border,
                    color: palette.ink,
                    borderRadius: shape.buttonRadius,
                  }}
                  className="px-3 py-2 text-xs font-medium border cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 8: CUSTOMER REVIEWS / TESTIMONIALS (3 LAYOUT VARIANTS)    */}
      {/* ================================================================= */}
      <section
        id="demo-reviews"
        className="border-t py-16 sm:py-20 scroll-mt-16"
        style={{ backgroundColor: palette.canvas, borderColor: palette.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="space-y-2 max-w-2xl">
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
            >
              {profile.reviewsHeading}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: palette.mutedInk }}>
              {profile.reviewsSummary.disclaimerLabel}
            </p>
          </div>

          {layouts.reviews === 'summary-top-strip' ? (
            <div className="space-y-6">
              <div
                className="border p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
                style={cardStyle}
              >
                <div className="md:col-span-4 flex items-baseline gap-3">
                  <span
                    className="text-4xl sm:text-5xl font-bold tabular-nums"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    {profile.reviewsSummary.average}
                  </span>
                  <div className="space-y-1">
                    <StarRow count={5} color={palette.starColor} size="md" />
                    <div className="text-xs tabular-nums" style={{ color: palette.mutedInk }}>
                      {profile.reviewsSummary.totalCount.toLocaleString('id-ID')} ulasan simulasi
                    </div>
                  </div>
                </div>
                <div className="md:col-span-5 space-y-2">
                  {profile.reviewsSummary.breakdown.map((row) => (
                    <div key={row.stars} className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="w-12 shrink-0" style={{ color: palette.bodyInk }}>
                        {row.stars} Bintang
                      </span>
                      <div
                        className="flex-1 h-2 rounded-full overflow-hidden"
                        style={{ backgroundColor: palette.surfaceAlt }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${row.pct}%`, backgroundColor: palette.starColor }}
                        />
                      </div>
                      <span className="w-9 text-right" style={{ color: palette.mutedInk }}>
                        {row.pct}%
                      </span>
                    </div>
                  ))}
                </div>
                <div className="md:col-span-3 text-xs leading-relaxed" style={{ color: palette.mutedInk }}>
                  Seluruh nama, skor, dan ulasan merupakan data simulasi demo untuk menampilkan sistem testimoni bisnis.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {profile.reviews.map((rev) => (
                  <article
                    key={rev.name + rev.date}
                    className="border p-5 flex flex-col justify-between gap-4"
                    style={cardStyle}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <StarRow count={rev.rating} color={palette.starColor} />
                        <span className="text-xs" style={{ color: palette.mutedInk }}>
                          {rev.date}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>
                    <div
                      className="pt-3 border-t flex items-center gap-3"
                      style={{ borderColor: palette.border }}
                    >
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: palette.primary,
                          color: palette.primaryInk,
                        }}
                        aria-hidden="true"
                      >
                        {rev.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate" style={{ color: palette.ink }}>
                          {rev.name}
                        </div>
                        <div className="text-xs truncate" style={{ color: palette.mutedInk }}>
                          {rev.context} · Simulasi
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : layouts.reviews === 'editorial-quotes' ? (
            <div className="space-y-8">
              <div
                className="pb-6 border-b flex flex-wrap items-center justify-between gap-4"
                style={{ borderColor: palette.border }}
              >
                <div className="flex items-center gap-4">
                  <span
                    className="text-4xl font-bold tabular-nums"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    {profile.reviewsSummary.average} / 5.0
                  </span>
                  <StarRow count={5} color={palette.starColor} size="md" />
                </div>
                <div className="text-xs tabular-nums" style={{ color: palette.mutedInk }}>
                  {profile.reviewsSummary.totalCount.toLocaleString('id-ID')} ulasan simulasi · 5★ ({profile.reviewsSummary.breakdown[0]?.pct || 92}%)
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {profile.reviews.map((rev) => (
                  <article
                    key={rev.name + rev.date}
                    className="border p-6 sm:p-7 flex flex-col justify-between gap-6"
                    style={cardStyle}
                  >
                    <p
                      className="text-base sm:text-lg leading-relaxed italic"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                    <div
                      className="pt-4 border-t flex items-center justify-between gap-3"
                      style={{ borderColor: palette.border }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                          style={{
                            backgroundColor: palette.primary,
                            color: palette.primaryInk,
                          }}
                          aria-hidden="true"
                        >
                          {rev.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate" style={{ color: palette.ink }}>
                            {rev.name}
                          </div>
                          <div className="text-xs truncate" style={{ color: palette.mutedInk }}>
                            {rev.context} · {rev.date} · Simulasi
                          </div>
                        </div>
                      </div>
                      <StarRow count={rev.rating} color={palette.starColor} />
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            /* summary-left */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-4 border p-6 space-y-5" style={cardStyle}>
                <div className="flex items-baseline gap-3">
                  <span
                    className="text-4xl sm:text-5xl font-bold tabular-nums"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    {profile.reviewsSummary.average}
                  </span>
                  <div className="space-y-1">
                    <StarRow count={5} color={palette.starColor} size="md" />
                    <div className="text-xs tabular-nums" style={{ color: palette.mutedInk }}>
                      {profile.reviewsSummary.totalCount.toLocaleString('id-ID')} ulasan simulasi
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-2">
                  {profile.reviewsSummary.breakdown.map((row) => (
                    <div key={row.stars} className="flex items-center gap-3 text-xs tabular-nums">
                      <span className="w-12 shrink-0" style={{ color: palette.bodyInk }}>
                        {row.stars} Bintang
                      </span>
                      <div
                        className="flex-1 h-2 rounded-full overflow-hidden"
                        style={{ backgroundColor: palette.surfaceAlt }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${row.pct}%`, backgroundColor: palette.starColor }}
                        />
                      </div>
                      <span className="w-9 text-right" style={{ color: palette.mutedInk }}>
                        {row.pct}%
                      </span>
                    </div>
                  ))}
                </div>

                <div
                  className="pt-4 border-t text-xs leading-relaxed"
                  style={{ borderColor: palette.border, color: palette.mutedInk }}
                >
                  Catatan Transparansi: Nama, skor, dan komentar pada bagian ini adalah data simulasi demo untuk menampilkan tata letak ulasan pelanggan.
                </div>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {profile.reviews.map((rev) => (
                  <article
                    key={rev.name + rev.date}
                    className="border p-5 flex flex-col justify-between gap-4"
                    style={cardStyle}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <StarRow count={rev.rating} color={palette.starColor} />
                        <span className="text-xs" style={{ color: palette.mutedInk }}>
                          {rev.date}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>
                    <div
                      className="pt-3 border-t flex items-center gap-3"
                      style={{ borderColor: palette.border }}
                    >
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                        style={{
                          backgroundColor: palette.primary,
                          color: palette.primaryInk,
                        }}
                        aria-hidden="true"
                      >
                        {rev.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate" style={{ color: palette.ink }}>
                          {rev.name}
                        </div>
                        <div className="text-xs truncate" style={{ color: palette.mutedInk }}>
                          {rev.context} · Simulasi
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 9: INTERACTIVE FAQ ACCORDION                              */}
      {/* ================================================================= */}
      <section
        id="demo-faq"
        className="border-t py-16 sm:py-20 scroll-mt-16"
        style={{ backgroundColor: palette.surfaceAlt, borderColor: palette.border }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-2">
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
            >
              {profile.faqHeading}
            </h2>
            <p className="text-sm" style={{ color: palette.mutedInk }}>
              Jawaban cepat seputar layanan, kebijakan, dan proses pemesanan di {config.businessName}.
            </p>
          </div>

          <div className="border divide-y overflow-hidden" style={cardStyle}>
            {profile.faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `faq-panel-${config.slug}-${idx}`;
              return (
                <div key={faq.question} style={{ borderColor: palette.border }}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full text-left px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4 cursor-pointer transition-colors"
                    style={{ color: palette.ink }}
                  >
                    <span className="text-sm sm:text-base font-semibold leading-snug">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : 'rotate-0'
                      }`}
                      style={{ color: accentLabelColor }}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      className="px-5 sm:px-6 pb-5 text-sm leading-relaxed"
                      style={{ color: palette.bodyInk }}
                    >
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 10: CONTACT / FINAL CTA                                   */}
      {/* ================================================================= */}
      <section
        id="demo-contact"
        className="border-t py-16 sm:py-20 scroll-mt-16"
        style={{ backgroundColor: palette.canvas, borderColor: palette.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <div className="text-xs font-semibold" style={{ color: accentLabelColor }}>
                  Kontak &amp; Lokasi {config.businessName}
                </div>
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight"
                  style={{ fontFamily: typography.headingFont, color: palette.ink, textWrap: 'balance' }}
                >
                  {profile.contact.formHeadline}
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                  {profile.contact.formSubtitle}
                </p>
              </div>

              <dl className="space-y-4 text-sm pt-4 border-t" style={{ borderColor: palette.border }}>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: palette.mutedInk }}>
                    Alamat
                  </dt>
                  <dd className="mt-0.5 font-medium" style={{ color: palette.ink }}>
                    {profile.contact.address}
                    <span className="block text-xs font-normal" style={{ color: palette.mutedInk }}>
                      {profile.contact.city}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold" style={{ color: palette.mutedInk }}>
                    Jam Operasional
                  </dt>
                  <dd className="mt-0.5 font-medium" style={{ color: palette.ink }}>
                    {profile.contact.hours}
                  </dd>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <dt className="text-xs font-semibold" style={{ color: palette.mutedInk }}>
                      Email Simulasi
                    </dt>
                    <dd className="mt-0.5 font-medium break-all" style={{ color: palette.ink }}>
                      {profile.contact.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold" style={{ color: palette.mutedInk }}>
                      Telepon Kantor
                    </dt>
                    <dd className="mt-0.5 font-medium tabular-nums" style={{ color: palette.ink }}>
                      {profile.contact.phoneDisplay}
                    </dd>
                  </div>
                </div>
              </dl>

              <div className="space-y-2">
                <div className="text-xs font-semibold" style={{ color: palette.mutedInk }}>
                  Media Sosial Simulasi
                </div>
                <div className="flex flex-wrap gap-3">
                  {profile.contact.socials.map((soc) => (
                    <button
                      key={soc.platform}
                      type="button"
                      onClick={() => handleSocialClick(soc.platform, soc.handle)}
                      style={{ color: accentLabelColor }}
                      className="text-xs font-medium underline underline-offset-4 cursor-pointer hover:opacity-80"
                    >
                      {soc.platform} · {soc.handle}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 border p-6 sm:p-8" style={cardStyle}>
              {inquirySent ? (
                <div className="py-8 text-center space-y-4">
                  <span
                    className="material-symbols-outlined text-4xl"
                    style={{ color: accentLabelColor }}
                  >
                    check_circle
                  </span>
                  <h3
                    className="text-xl font-bold"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    Pesan Simulasi Anda Diterima
                  </h3>
                  <p className="text-sm max-w-md mx-auto" style={{ color: palette.bodyInk }}>
                    Terima kasih, <strong>{inquiryName}</strong>. Pesan untuk{' '}
                    <strong>{config.businessName}</strong> hanya disimulasikan secara lokal di halaman demo ini.
                  </p>
                  <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setInquirySent(false);
                        setInquiryMessage('');
                      }}
                      style={{
                        borderColor: palette.border,
                        color: palette.ink,
                        borderRadius: shape.buttonRadius,
                      }}
                      className="px-4 py-2 text-xs font-semibold border cursor-pointer"
                    >
                      Kirim Pesan Simulasi Lain
                    </button>
                    <button
                      type="button"
                      onClick={() => onConsult('Konsultasi Proyek')}
                      style={primaryBtn}
                      className="px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Bangun Website Seperti Ini
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3
                      className="text-base sm:text-lg font-bold"
                      style={{ fontFamily: typography.headingFont, color: palette.ink }}
                    >
                      Kirim Pertanyaan ke {config.businessName}
                    </h3>
                    <span className="text-xs" style={{ color: palette.mutedInk }}>
                      Form Simulasi Lokal
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`inq-name-${config.slug}`}
                        className="block text-xs font-medium"
                        style={{ color: palette.bodyInk }}
                      >
                        Nama Lengkap
                      </label>
                      <input
                        id={`inq-name-${config.slug}`}
                        type="text"
                        value={inquiryName}
                        onChange={(e) => setInquiryName(e.target.value)}
                        placeholder="Nama Anda"
                        style={{
                          backgroundColor: palette.canvas,
                          borderColor: palette.border,
                          color: palette.ink,
                          borderRadius: shape.buttonRadius === '9999px' ? '0.625rem' : shape.buttonRadius,
                        }}
                        className="w-full px-3.5 py-2.5 border text-sm focus:outline-none focus:ring-2"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`inq-email-${config.slug}`}
                        className="block text-xs font-medium"
                        style={{ color: palette.bodyInk }}
                      >
                        Email
                      </label>
                      <input
                        id={`inq-email-${config.slug}`}
                        type="email"
                        value={inquiryEmail}
                        onChange={(e) => setInquiryEmail(e.target.value)}
                        placeholder="nama@email.com"
                        style={{
                          backgroundColor: palette.canvas,
                          borderColor: palette.border,
                          color: palette.ink,
                          borderRadius: shape.buttonRadius === '9999px' ? '0.625rem' : shape.buttonRadius,
                        }}
                        className="w-full px-3.5 py-2.5 border text-sm focus:outline-none focus:ring-2"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`inq-msg-${config.slug}`}
                      className="block text-xs font-medium"
                      style={{ color: palette.bodyInk }}
                    >
                      Pertanyaan atau Kebutuhan Anda
                    </label>
                    <textarea
                      id={`inq-msg-${config.slug}`}
                      rows={3}
                      value={inquiryMessage}
                      onChange={(e) => setInquiryMessage(e.target.value)}
                      placeholder={profile.contact.formPlaceholder}
                      style={{
                        backgroundColor: palette.canvas,
                        borderColor: palette.border,
                        color: palette.ink,
                        borderRadius: shape.buttonRadius === '9999px' ? '0.625rem' : shape.buttonRadius,
                      }}
                      className="w-full px-3.5 py-2.5 border text-sm focus:outline-none focus:ring-2"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <span className="text-xs" style={{ color: palette.mutedInk }}>
                      Simulasi lokal · Tidak mengirim email nyata.
                    </span>
                    <button
                      type="submit"
                      style={primaryBtn}
                      className="px-5 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
                    >
                      Kirim Pesan Simulasi
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Smart Tech Digital Indonesia Showcase Consultation Handoff */}
          <div
            className="p-6 sm:p-7 border flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
            style={{
              backgroundColor: palette.footerBg,
              color: palette.footerInk,
              borderColor: palette.footerBorder,
              borderRadius: shape.cardRadius,
            }}
          >
            <div className="space-y-1 max-w-2xl">
              <div className="text-xs font-semibold" style={{ color: palette.accent }}>
                Smart Tech Digital Indonesia · Showcase Demo Interaktif
              </div>
              <p className="text-sm sm:text-base font-semibold">
                Ingin memiliki website {config.categoryTitle} lengkap dengan transaksi &amp; CRM seperti {config.businessName}?
              </p>
              <p className="text-xs leading-relaxed" style={{ color: palette.footerMuted }}>
                Seluruh identitas visual, alur pemesanan, pembayaran online, dan manajemen pelanggan dirancang khusus sesuai karakter bisnis Anda.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onConsult('Minta Demo')}
                style={{
                  borderColor: palette.footerBorder,
                  color: palette.footerInk,
                  borderRadius: shape.buttonRadius,
                }}
                className="px-4 py-2.5 text-xs font-semibold border hover:opacity-85 transition-opacity cursor-pointer whitespace-nowrap"
              >
                Minta Demo Khusus
              </button>
              <button
                type="button"
                onClick={() => onConsult('Konsultasi Proyek')}
                style={getAccentBtnStyle(brand)}
                className="px-4 py-2.5 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                Konsultasikan Website Serupa
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 11: COMPLETE BESPOKE BUSINESS FOOTER (4 LAYOUT VARIANTS)  */}
      {/* ================================================================= */}
      <BespokeDemoFooter
        config={config}
        profile={profile}
        brand={brand}
        onConsult={onConsult}
        onNotify={onNotify}
        onSocialClick={handleSocialClick}
      />
    </div>
  );
};

const BespokeDemoFooter: React.FC<{
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
  brand: IndustryBrandConfig;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify: (msg: string) => void;
  onSocialClick: (platform: string, handle: string) => void;
}> = ({ config, profile, brand, onConsult, onNotify, onSocialClick }) => {
  const { palette, layouts, shape } = brand;

  const handleServiceLinkClick = (serviceName: string) => {
    scrollToSection('demo-hero');
    onNotify(`Menampilkan penawaran "${serviceName}" pada demo ${config.businessName}.`);
  };

  // Layout 1: Editorial 4-Column Classic
  if (layouts.footer === 'editorial-4col') {
    return (
      <footer
        className="border-t"
        style={{
          backgroundColor: palette.footerBg,
          color: palette.footerInk,
          borderColor: palette.footerBorder,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-4 space-y-4">
              <DemoBrandMark
                slug={config.slug}
                businessName={config.businessName}
                size="md"
                tone="on-dark"
              />
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.footerMuted }}>
                {profile.footer.description}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
                {profile.contact.socials.map((soc) => (
                  <button
                    key={soc.platform}
                    type="button"
                    onClick={() => onSocialClick(soc.platform, soc.handle)}
                    style={{ color: palette.footerMuted }}
                    className="text-xs hover:underline underline-offset-4 cursor-pointer"
                  >
                    {soc.platform}
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-semibold tracking-wide">Navigasi</h3>
              <ul className="space-y-2 text-xs">
                {profile.footer.quickLinks.map((lnk) => (
                  <li key={lnk.label}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(lnk.targetId)}
                      style={{ color: palette.footerMuted }}
                      className="hover:opacity-100 opacity-90 transition-opacity cursor-pointer"
                    >
                      {lnk.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold tracking-wide">Layanan &amp; Kategori</h3>
              <ul className="space-y-2 text-xs">
                {profile.footer.serviceLinks.map((svc) => (
                  <li key={svc}>
                    <button
                      type="button"
                      onClick={() => handleServiceLinkClick(svc)}
                      style={{ color: palette.footerMuted }}
                      className="hover:opacity-100 opacity-90 transition-opacity cursor-pointer text-left"
                    >
                      {svc}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-semibold tracking-wide">Informasi &amp; Lokasi</h3>
              <div className="space-y-2 text-xs leading-relaxed" style={{ color: palette.footerMuted }}>
                <p>
                  {profile.contact.address}
                  <br />
                  {profile.contact.city}
                </p>
                <p>{profile.contact.hours}</p>
                <p>{profile.contact.email}</p>
                <p className="tabular-nums">{profile.contact.phoneDisplay}</p>
              </div>
            </div>
          </div>

          <div
            className="pt-6 border-t flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
            style={{ borderColor: palette.footerBorder, color: palette.footerMuted }}
          >
            <div className="space-y-1">
              <div className="font-medium" style={{ color: palette.footerInk }}>
                {profile.footer.copyright}
              </div>
              <div>{profile.footer.legalNote}</div>
            </div>
            <button
              type="button"
              onClick={() => onConsult('Konsultasi Proyek')}
              style={{ color: palette.footerInk }}
              className="text-xs font-semibold hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Konsultasi dengan Smart Tech Digital Indonesia →
            </button>
          </div>
        </div>
      </footer>
    );
  }

  // Layout 2: Warm Artisan Showcase
  if (layouts.footer === 'warm-showcase') {
    return (
      <footer
        className="border-t"
        style={{
          backgroundColor: palette.footerBg,
          color: palette.footerInk,
          borderColor: palette.footerBorder,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
          <div
            className="pb-8 border-b flex flex-col lg:flex-row lg:items-end justify-between gap-6"
            style={{ borderColor: palette.footerBorder }}
          >
            <div className="space-y-3 max-w-xl">
              <DemoBrandMark
                slug={config.slug}
                businessName={config.businessName}
                size="lg"
                tone="on-dark"
              />
              <p className="text-sm leading-relaxed" style={{ color: palette.footerMuted }}>
                {profile.footer.description}
              </p>
            </div>
            <div className="text-xs space-y-1 lg:text-right" style={{ color: palette.footerMuted }}>
              <div className="font-semibold" style={{ color: palette.footerInk }}>
                {profile.contact.hours}
              </div>
              <div>
                {profile.contact.address} · {profile.contact.city}
              </div>
              <div>
                {profile.contact.email} · {profile.contact.phoneDisplay}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold">Jelajahi Halaman</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {profile.footer.quickLinks.map((lnk) => (
                  <button
                    key={lnk.label}
                    type="button"
                    onClick={() => scrollToSection(lnk.targetId)}
                    style={{ color: palette.footerMuted }}
                    className="text-left hover:opacity-100 opacity-90 cursor-pointer"
                  >
                    {lnk.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold">Kategori Pilihan</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {profile.footer.serviceLinks.map((svc) => (
                  <button
                    key={svc}
                    type="button"
                    onClick={() => handleServiceLinkClick(svc)}
                    style={{ color: palette.footerMuted }}
                    className="text-left hover:opacity-100 opacity-90 cursor-pointer"
                  >
                    {svc}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-semibold">Ikuti Kami (Simulasi)</h3>
              <ul className="space-y-2 text-xs">
                {profile.contact.socials.map((soc) => (
                  <li key={soc.platform}>
                    <button
                      type="button"
                      onClick={() => onSocialClick(soc.platform, soc.handle)}
                      style={{ color: palette.footerMuted }}
                      className="hover:opacity-100 opacity-90 cursor-pointer"
                    >
                      {soc.platform} — {soc.handle}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div
            className="pt-6 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
            style={{ borderColor: palette.footerBorder, color: palette.footerMuted }}
          >
            <div>
              <span className="font-medium" style={{ color: palette.footerInk }}>
                {profile.footer.copyright}
              </span>{' '}
              <span>{profile.footer.legalNote}</span>
            </div>
            <button
              type="button"
              onClick={() => onConsult('Minta Demo')}
              style={{ color: palette.footerInk }}
              className="text-xs font-semibold hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Minta Demo Khusus →
            </button>
          </div>
        </div>
      </footer>
    );
  }

  // Layout 3: Split Brand & Structured Grid
  if (layouts.footer === 'split-brand-grid') {
    return (
      <footer
        className="border-t"
        style={{
          backgroundColor: palette.footerBg,
          color: palette.footerInk,
          borderColor: palette.footerBorder,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <DemoBrandMark
                slug={config.slug}
                businessName={config.businessName}
                subtitle={config.categoryTitle}
                size="md"
                tone="on-dark"
              />
              <p className="text-xs sm:text-sm leading-relaxed max-w-md" style={{ color: palette.footerMuted }}>
                {profile.footer.description}
              </p>
              <div className="text-xs space-y-1 pt-1" style={{ color: palette.footerMuted }}>
                <div>
                  {profile.contact.address}, {profile.contact.city}
                </div>
                <div>{profile.contact.hours}</div>
                <div>
                  {profile.contact.email} · {profile.contact.phoneDisplay}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
              <div className="space-y-3">
                <h3 className="text-xs font-semibold">Menu Cepat</h3>
                <ul className="space-y-2 text-xs">
                  {profile.footer.quickLinks.map((lnk) => (
                    <li key={lnk.label}>
                      <button
                        type="button"
                        onClick={() => scrollToSection(lnk.targetId)}
                        style={{ color: palette.footerMuted }}
                        className="hover:opacity-100 opacity-90 cursor-pointer"
                      >
                        {lnk.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold">Layanan Utama</h3>
                <ul className="space-y-2 text-xs">
                  {profile.footer.serviceLinks.map((svc) => (
                    <li key={svc}>
                      <button
                        type="button"
                        onClick={() => handleServiceLinkClick(svc)}
                        style={{ color: palette.footerMuted }}
                        className="hover:opacity-100 opacity-90 cursor-pointer text-left"
                      >
                        {svc}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 col-span-2 sm:col-span-1">
                <h3 className="text-xs font-semibold">Kanal Resmi</h3>
                <ul className="space-y-2 text-xs">
                  {profile.contact.socials.map((soc) => (
                    <li key={soc.platform}>
                      <button
                        type="button"
                        onClick={() => onSocialClick(soc.platform, soc.handle)}
                        style={{ color: palette.footerMuted }}
                        className="hover:opacity-100 opacity-90 cursor-pointer text-left"
                      >
                        {soc.platform}
                        <span className="block opacity-75">{soc.handle}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div
            className="pt-6 border-t flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
            style={{ borderColor: palette.footerBorder, color: palette.footerMuted }}
          >
            <div>
              <div className="font-medium" style={{ color: palette.footerInk }}>
                {profile.footer.copyright}
              </div>
              <div className="mt-0.5">{profile.footer.legalNote}</div>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onConsult('Minta Demo')}
                style={{ color: palette.footerMuted }}
                className="text-xs font-medium hover:opacity-100 cursor-pointer"
              >
                Minta Demo Khusus
              </button>
              <button
                type="button"
                onClick={() => onConsult('Konsultasi Proyek')}
                style={{ color: palette.footerInk }}
                className="text-xs font-semibold hover:underline underline-offset-4 cursor-pointer"
              >
                Konsultasi Proyek →
              </button>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  // Layout 4: Dark Enterprise Architecture
  return (
    <footer
      className="border-t"
      style={{
        backgroundColor: palette.footerBg,
        color: palette.footerInk,
        borderColor: palette.footerBorder,
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-3">
            <DemoBrandMark
              slug={config.slug}
              businessName={config.businessName}
              size="md"
              tone="on-dark"
            />
            <p className="text-xs leading-relaxed" style={{ color: palette.footerMuted }}>
              {profile.footer.description}
            </p>
            <div className="pt-2 text-xs space-y-1" style={{ color: palette.footerMuted }}>
              <div className="font-medium" style={{ color: palette.footerInk }}>
                {profile.contact.hours}
              </div>
              <div>{profile.contact.address}</div>
              <div>{profile.contact.city}</div>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold">Navigasi Website</h3>
            <ul className="space-y-2 text-xs">
              {profile.footer.quickLinks.map((lnk) => (
                <li key={lnk.label}>
                  <button
                    type="button"
                    onClick={() => scrollToSection(lnk.targetId)}
                    style={{ color: palette.footerMuted }}
                    className="hover:opacity-100 opacity-90 cursor-pointer"
                  >
                    {lnk.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold">Produk &amp; Layanan</h3>
            <ul className="space-y-2 text-xs">
              {profile.footer.serviceLinks.map((svc) => (
                <li key={svc}>
                  <button
                    type="button"
                    onClick={() => handleServiceLinkClick(svc)}
                    style={{ color: palette.footerMuted }}
                    className="hover:opacity-100 opacity-90 cursor-pointer text-left"
                  >
                    {svc}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold">Kontak &amp; Sosial</h3>
            <div className="space-y-2 text-xs" style={{ color: palette.footerMuted }}>
              <div className="break-all">{profile.contact.email}</div>
              <div className="tabular-nums">{profile.contact.phoneDisplay}</div>
              <div className="pt-2 space-y-1.5">
                {profile.contact.socials.map((soc) => (
                  <button
                    key={soc.platform}
                    type="button"
                    onClick={() => onSocialClick(soc.platform, soc.handle)}
                    style={{ color: palette.footerMuted }}
                    className="block hover:opacity-100 opacity-90 cursor-pointer text-left"
                  >
                    {soc.platform} · {soc.handle}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div
          className="pt-6 border-t flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs"
          style={{ borderColor: palette.footerBorder, color: palette.footerMuted }}
        >
          <div className="space-y-0.5">
            <div className="font-medium" style={{ color: palette.footerInk }}>
              {profile.footer.copyright}
            </div>
            <div>{profile.footer.legalNote}</div>
          </div>
          <button
            type="button"
            onClick={() => onConsult('Konsultasi Proyek')}
            style={{
              backgroundColor: palette.accent,
              color: palette.accentInk,
              borderRadius: shape.buttonRadius,
            }}
            className="px-4 py-2 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            Buat Website Serupa · Smart Tech
          </button>
        </div>
      </div>
    </footer>
  );
};
