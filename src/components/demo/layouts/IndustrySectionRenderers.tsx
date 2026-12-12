import React, { useState } from 'react';
import type { DemoWebsiteConfig } from '../../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../../data/demoFullWebsiteTypes';
import { getIndustryBrand } from '../../../data/industryBrandConfig';
import { getDemoArchitectureBlueprint } from './demoArchitectureBlueprints';
import { DemoImage } from '../shared/DemoPrimitives';

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

interface SectionBaseProps {
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify: (msg: string) => void;
}

// ============================================================================
// ABOUT / BRAND STORY SECTION (distinct industry layouts)
// ============================================================================
export const IndustryAboutSection: React.FC<SectionBaseProps> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape, layouts } = brand;
  const heading = blueprint.sectionLabels.aboutHeading || profile.about.headline;

  if (layouts.about === 'centered-manifesto') {
    return (
      <section
        id="demo-about"
        className="py-16 sm:py-20 border-t scroll-mt-16"
        style={{ backgroundColor: palette.canvas, color: palette.ink, borderColor: palette.border }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <div className="text-xs uppercase tracking-[0.24em]" style={{ color: palette.accent }}>
            {profile.about.kicker} · {profile.about.established}
          </div>
          <h2 className="text-3xl sm:text-4xl font-medium leading-tight text-balance" style={{ fontFamily: typography.headingFont }}>
            {heading}
          </h2>
          <div className="space-y-4 text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>
            {profile.about.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t" style={{ borderColor: palette.border }}>
            {profile.about.metrics.map((m) => (
              <div key={m.label}>
                <div className="text-2xl sm:text-3xl font-semibold tabular-nums" style={{ fontFamily: typography.headingFont, color: palette.primary }}>
                  {m.value}
                </div>
                <div className="text-xs mt-1" style={{ color: palette.mutedInk }}>{m.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (layouts.about === 'metrics-top') {
    return (
      <section
        id="demo-about"
        className="py-16 sm:py-20 border-t scroll-mt-16"
        style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {profile.about.metrics.map((m) => (
              <div key={m.label} className="p-6 border" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
                <div className="text-3xl font-extrabold tabular-nums" style={{ fontFamily: typography.headingFont, color: palette.primary }}>
                  {m.value}
                </div>
                <div className="text-xs mt-1" style={{ color: palette.mutedInk }}>{m.label}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.accent }}>
                {profile.about.kicker}
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold leading-tight" style={{ fontFamily: typography.headingFont }}>
                {heading}
              </h2>
              <div className="text-xs pt-1" style={{ color: palette.mutedInk }}>
                {profile.about.credentials.join(' · ')}
              </div>
            </div>
            <div className="lg:col-span-7 space-y-4">
              {profile.about.paragraphs.map((p, i) => (
                <p key={i} className="text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>{p}</p>
              ))}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {profile.about.highlights.map((h) => (
                  <div key={h.name} className="p-4 border space-y-1" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
                    <div className="text-xs font-bold" style={{ color: palette.ink }}>{h.name}</div>
                    <div className="text-[11px] font-semibold" style={{ color: palette.accent }}>{h.role}</div>
                    <div className="text-[11px] leading-relaxed" style={{ color: palette.mutedInk }}>{h.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="demo-about"
      className="py-16 sm:py-20 border-t scroll-mt-16"
      style={{ backgroundColor: palette.canvas, color: palette.ink, borderColor: palette.border }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
            {profile.about.kicker} · {profile.about.established}
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold leading-tight text-balance" style={{ fontFamily: typography.headingFont }}>
            {heading}
          </h2>
          <div className="space-y-3.5 text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>
            {profile.about.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t" style={{ borderColor: palette.border }}>
            {profile.about.metrics.map((m) => (
              <div key={m.label}>
                <div className="text-2xl font-bold tabular-nums" style={{ fontFamily: typography.headingFont, color: palette.primary }}>{m.value}</div>
                <div className="text-xs" style={{ color: palette.mutedInk }}>{m.label}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 p-6 sm:p-7 border space-y-4" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.primary }}>
            {profile.about.highlightTitle || `Standar ${config.businessName}`}
          </div>
          <ul className="space-y-3.5 text-sm" style={{ color: palette.bodyInk }}>
            {profile.about.highlights.map((h, i) => (
              <li key={h.name} className="flex items-start gap-3 pb-3 border-b last:border-b-0 last:pb-0" style={{ borderColor: palette.border }}>
                <span className="font-mono text-xs font-bold shrink-0 pt-0.5" style={{ color: palette.accent }}>0{i + 1}</span>
                <div className="space-y-0.5">
                  <div className="font-bold text-xs sm:text-sm" style={{ color: palette.ink }}>
                    {h.name} <span className="font-normal text-xs" style={{ color: palette.mutedInk }}>· {h.role}</span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>{h.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// FEATURED OFFERS / PACKAGES SECTION
// ============================================================================
export const IndustryOffersSection: React.FC<SectionBaseProps> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape, layouts } = brand;
  const heading = blueprint.sectionLabels.offersHeading || profile.offersHeading;

  return (
    <section
      id="demo-offers"
      className="py-16 sm:py-20 border-t scroll-mt-16"
      style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
              Featured Highlights · {config.businessName}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-balance" style={{ fontFamily: typography.headingFont }}>
              {heading}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: palette.mutedInk }}>{profile.offersSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => scrollToId('demo-workspace')}
            className="text-xs font-bold underline underline-offset-4 cursor-pointer"
            style={{ color: palette.primary }}
          >
            Lihat Seluruh Pilihan →
          </button>
        </div>

        {layouts.offers === 'horizontal-bands' ? (
          <div className="divide-y border-t border-b" style={{ borderColor: palette.border }}>
            {profile.featuredOffers.map((offer, idx) => (
              <div key={offer.title} className="py-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-1 font-mono text-xs font-bold" style={{ color: palette.accent }}>0{idx + 1}</div>
                <div className="md:col-span-4">
                  <div className="text-[11px] uppercase tracking-wider" style={{ color: palette.mutedInk }}>
                    {offer.highlight} · {offer.validInfo}
                  </div>
                  <h3 className="text-lg font-bold mt-0.5" style={{ fontFamily: typography.headingFont }}>{offer.title}</h3>
                </div>
                <p className="md:col-span-5 text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>{offer.subtitle}</p>
                <div className="md:col-span-2 md:text-right">
                  <button
                    type="button"
                    onClick={() => scrollToId('demo-workspace')}
                    className="px-4 py-2 text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                  >
                    {offer.actionLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {profile.featuredOffers.map((offer, idx) => {
              const highlightLead = layouts.offers === 'featured-lead' && idx === 0;
              return (
                <article
                  key={offer.title}
                  className="p-6 sm:p-7 border flex flex-col justify-between gap-6"
                  style={{
                    backgroundColor: highlightLead ? palette.primary : palette.surface,
                    color: highlightLead ? palette.primaryInk : palette.ink,
                    borderColor: highlightLead ? palette.primary : palette.border,
                    borderRadius: shape.cardRadius,
                  }}
                >
                  <div className="space-y-3">
                    <div
                      className="text-[11px] font-bold uppercase tracking-wider"
                      style={{ color: highlightLead ? palette.secondary : palette.accent }}
                    >
                      {offer.highlight} · {offer.validInfo}
                    </div>
                    <h3 className="text-xl font-bold leading-snug" style={{ fontFamily: typography.headingFont }}>
                      {offer.title}
                    </h3>
                    <p
                      className="text-xs sm:text-sm leading-relaxed"
                      style={{ color: highlightLead ? palette.primaryInk : palette.bodyInk, opacity: highlightLead ? 0.9 : 1 }}
                    >
                      {offer.subtitle}
                    </p>
                    {offer.promoCode && (
                      <div className="text-[11px] font-mono opacity-80">
                        Kode Simulasi: <strong>{offer.promoCode}</strong>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToId('demo-workspace')}
                    className="w-full py-2.5 px-4 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: highlightLead ? palette.primaryInk : palette.primary,
                      color: highlightLead ? palette.primary : palette.primaryInk,
                      borderRadius: shape.buttonRadius,
                    }}
                  >
                    {offer.actionLabel}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

// ============================================================================
// BUSINESS PROCESS / HOW IT WORKS SECTION
// ============================================================================
export const IndustryProcessSection: React.FC<SectionBaseProps> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape, layouts } = brand;
  const heading = blueprint.sectionLabels.processHeading || profile.processHeading;

  return (
    <section
      id="demo-process"
      className="py-16 sm:py-20 border-t scroll-mt-16"
      style={{ backgroundColor: palette.canvas, color: palette.ink, borderColor: palette.border }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
            Alur Layanan · 4 Tahap Transparan
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-balance" style={{ fontFamily: typography.headingFont }}>
            {heading}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: palette.mutedInk }}>{profile.processSubtitle}</p>
        </div>

        <div
          className={
            layouts.process === 'two-by-two-cards'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-6'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'
          }
        >
          {profile.processSteps.map((step) => (
            <div
              key={step.step}
              className="p-6 border space-y-3"
              style={{
                backgroundColor: palette.surface,
                borderColor: palette.border,
                borderRadius: shape.cardRadius,
              }}
            >
              <div className="text-xs font-mono font-bold" style={{ color: palette.accent }}>
                STEP {step.step}
              </div>
              <h3 className="text-base font-bold" style={{ fontFamily: typography.headingFont }}>
                {step.title}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// GALLERY / PORTFOLIO / VISUAL SHOWCASE SECTION
// ============================================================================
export const IndustryGallerySection: React.FC<SectionBaseProps> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape, layouts } = brand;
  const heading = blueprint.sectionLabels.galleryHeading || profile.galleryHeading;

  const resolveImage = (idx: number) =>
    idx === -1 ? config.heroImage : config.items[idx]?.image || config.heroImage;

  return (
    <section
      id="demo-gallery"
      className="py-16 sm:py-20 border-t scroll-mt-16"
      style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
              Visual Showcase · {config.businessName}
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-balance" style={{ fontFamily: typography.headingFont }}>
              {heading}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: palette.mutedInk }}>{profile.gallerySubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => scrollToId('demo-workspace')}
            className="text-xs font-bold underline underline-offset-4 cursor-pointer"
            style={{ color: palette.primary }}
          >
            Pilih &amp; Pesan Sekarang →
          </button>
        </div>

        {layouts.gallery === 'bento-feature' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {profile.galleryItems.slice(0, 4).map((g, idx) => (
              <figure
                key={g.title}
                className={`${idx === 0 ? 'lg:col-span-7 aspect-[16/10]' : idx === 1 ? 'lg:col-span-5 aspect-[4/3]' : 'lg:col-span-6 aspect-[16/9]'} relative overflow-hidden border group`}
                style={{ borderColor: palette.border, borderRadius: shape.cardRadius }}
              >
                <DemoImage
                  src={resolveImage(g.imageIndex)}
                  alt={g.title}
                  accentColor={palette.primary}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <figcaption className="absolute bottom-4 left-4 right-4 text-white">
                  <div className="text-[11px] font-mono text-white/80">{g.tag}</div>
                  <div className="text-base font-bold" style={{ fontFamily: typography.headingFont }}>{g.title}</div>
                  <div className="text-xs text-white/80 line-clamp-1">{g.caption}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {profile.galleryItems.map((g) => (
              <figure
                key={g.title}
                className="overflow-hidden border flex flex-col"
                style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <DemoImage
                    src={resolveImage(g.imageIndex)}
                    alt={g.title}
                    accentColor={palette.primary}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <figcaption className="p-4 space-y-1 flex-1">
                  <div className="text-[11px] font-semibold" style={{ color: palette.accent }}>{g.tag}</div>
                  <div className="text-sm font-bold" style={{ fontFamily: typography.headingFont }}>{g.title}</div>
                  <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>{g.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

// ============================================================================
// FAQ ACCORDION SECTION
// ============================================================================
export const IndustryFaqSection: React.FC<SectionBaseProps> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape } = brand;
  const heading = blueprint.sectionLabels.faqHeading || profile.faqHeading;
  const [openIdx, setOpenIdx] = useState<number>(0);

  return (
    <section
      id="demo-faq"
      className="py-16 sm:py-20 border-t scroll-mt-16"
      style={{ backgroundColor: palette.canvas, color: palette.ink, borderColor: palette.border }}
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
            Pusat Informasi · {config.businessName}
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold" style={{ fontFamily: typography.headingFont }}>
            {heading}
          </h2>
        </div>

        <div className="divide-y border-t border-b" style={{ borderColor: palette.border }}>
          {profile.faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={faq.question} className="py-4">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                  className="w-full flex items-center justify-between gap-4 text-left py-2 cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  <span className="text-sm sm:text-base font-bold" style={{ color: palette.ink }}>
                    {faq.question}
                  </span>
                  <span className="material-symbols-outlined text-lg shrink-0" style={{ color: palette.accent }} aria-hidden="true">
                    {isOpen ? 'remove' : 'add'}
                  </span>
                </button>
                {isOpen && (
                  <p className="pt-2 pb-3 text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

// ============================================================================
// CONTACT & FINAL CTA SECTION (Zero public WhatsApp, simulated contact form)
// ============================================================================
export const IndustryContactSection: React.FC<SectionBaseProps> = ({
  config,
  profile,
  onConsult,
  onNotify,
}) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape } = brand;
  const heading = blueprint.sectionLabels.contactHeading || profile.contact.formHeadline;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      onNotify('Mohon isi nama dan email Anda pada formulir simulasi.');
      return;
    }
    setSent(true);
    onNotify(`Pesan simulasi untuk ${config.businessName} berhasil dikirim.`);
  };

  return (
    <section
      id="demo-contact"
      className="py-16 sm:py-20 border-t scroll-mt-16"
      style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
            Lokasi &amp; Informasi Bisnis (Simulasi)
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-balance" style={{ fontFamily: typography.headingFont }}>
            {heading}
          </h2>
          <div className="space-y-3 text-sm" style={{ color: palette.bodyInk }}>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.mutedInk }}>Alamat</div>
              <div>{profile.contact.address} · {profile.contact.city}</div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.mutedInk }}>Jam Operasional</div>
              <div>{profile.contact.hours}</div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: palette.mutedInk }}>Email Layanan</div>
              <div className="font-mono">{profile.contact.email}</div>
            </div>
          </div>

          <div className="pt-4 border-t space-y-3" style={{ borderColor: palette.border }}>
            <p className="text-xs leading-relaxed" style={{ color: palette.mutedInk }}>
              Ingin website bisnis {config.categoryTitle} seperti ini dibangun secara custom oleh Smart Tech Digital Indonesia?
            </p>
            <button
              type="button"
              onClick={() => onConsult('Konsultasi Proyek')}
              className="px-5 py-2.5 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
              style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
            >
              Konsultasikan Website Full-Stack →
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 border" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
          {sent ? (
            <div className="py-10 text-center space-y-3">
              <div className="text-lg font-bold" style={{ fontFamily: typography.headingFont }}>
                Pesan Simulasi Diterima oleh {config.businessName}
              </div>
              <p className="text-xs sm:text-sm max-w-md mx-auto" style={{ color: palette.bodyInk }}>
                Formulir ini berjalan dalam mode simulasi demo lokal Smart Tech Digital Indonesia.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setName('');
                  setEmail('');
                  setMessage('');
                }}
                className="px-4 py-2 text-xs font-bold border cursor-pointer"
                style={{ borderColor: palette.border, borderRadius: shape.buttonRadius }}
              >
                Kirim Pesan Simulasi Lain
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <div className="text-sm font-bold" style={{ fontFamily: typography.headingFont }}>
                  {profile.contact.formHeadline}
                </div>
                <p className="text-xs" style={{ color: palette.mutedInk }}>{profile.contact.formSubtitle}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: palette.mutedInk }}>Nama Lengkap</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama Anda"
                    className="w-full px-3.5 py-2.5 text-sm border bg-transparent"
                    style={{ borderColor: palette.border, borderRadius: shape.buttonRadius }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: palette.mutedInk }}>Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    className="w-full px-3.5 py-2.5 text-sm border bg-transparent"
                    style={{ borderColor: palette.border, borderRadius: shape.buttonRadius }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: palette.mutedInk }}>Kebutuhan / Pertanyaan</label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={profile.contact.formPlaceholder}
                  className="w-full px-3.5 py-2.5 text-sm border bg-transparent"
                  style={{ borderColor: palette.border, borderRadius: shape.buttonRadius }}
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
                style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
              >
                Kirim Pesan Simulasi
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
