import React from 'react';
import type { DemoWebsiteConfig } from '../../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../../data/demoFullWebsiteTypes';
import { getIndustryBrand } from '../../../data/industryBrandConfig';
import { getDemoArchitectureBlueprint } from '../layouts/demoArchitectureBlueprints';

const StarRow: React.FC<{ count: number; color: string }> = ({ count, color }) => (
  <span className="inline-flex items-center gap-0.5" style={{ color }} aria-label={`${count} dari 5 bintang`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <svg
        key={n}
        className="w-3.5 h-3.5"
        viewBox="0 0 20 20"
        fill={n <= count ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.955a1 1 0 00.95.69h4.16c.969 0 1.371 1.24.588 1.81l-3.366 2.446a1 1 0 00-.364 1.118l1.286 3.955c.3.921-.755 1.688-1.54 1.118l-3.366-2.446a1 1 0 00-1.176 0l-3.366 2.446c-.784.57-1.838-.197-1.539-1.118l1.285-3.955a1 1 0 00-.364-1.118L2.065 9.382c-.783-.57-.38-1.81.588-1.81h4.16a1 1 0 00.95-.69l1.286-3.955z" />
      </svg>
    ))}
  </span>
);

/**
 * 11 Distinct Industry-Native Customer Review Components.
 * Every variant clearly identifies its entries as simulated showcase data.
 */
export const IndustryReviewSection: React.FC<{
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
}> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape } = brand;
  const heading = blueprint.sectionLabels.reviewsHeading || profile.reviewsHeading;
  const totalLabel = `${profile.reviewsSummary.totalCount.toLocaleString('id-ID')} ulasan simulasi`;

  switch (blueprint.reviewVariant) {
    // =========================================================================
    // 1. FASHION / BEAUTY / FURNITURE — Editorial Magazine Client Stories
    // =========================================================================
    case 'fashion-editorial-stories':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.canvas, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
            <div className="flex flex-wrap items-end justify-between gap-6 border-b pb-6" style={{ borderColor: palette.border }}>
              <div className="space-y-2">
                <div className="text-xs uppercase tracking-[0.2em]" style={{ color: palette.accent }}>
                  {profile.reviewsSummary.disclaimerLabel}
                </div>
                <h2 className="text-3xl sm:text-4xl font-medium" style={{ fontFamily: typography.headingFont }}>
                  {heading}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-3xl font-medium tabular-nums" style={{ fontFamily: typography.headingFont }}>
                  {profile.reviewsSummary.average} / 5.0
                </div>
                <div className="text-xs" style={{ color: palette.mutedInk }}>
                  {totalLabel}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="pt-6 border-t space-y-4"
                  style={{ borderColor: palette.border }}
                >
                  <div className="flex items-center justify-between gap-4 text-xs" style={{ color: palette.mutedInk }}>
                    <span className="font-mono">0{idx + 1} · {rev.context}</span>
                    <StarRow count={rev.rating} color={palette.starColor} />
                  </div>
                  <blockquote
                    className="text-xl sm:text-2xl leading-snug font-normal italic"
                    style={{ fontFamily: typography.headingFont, color: palette.ink }}
                  >
                    &ldquo;{rev.comment}&rdquo;
                  </blockquote>
                  <div className="flex items-center justify-between text-xs pt-2" style={{ color: palette.mutedInk }}>
                    <span className="font-semibold" style={{ color: palette.ink }}>
                      {rev.name}
                    </span>
                    <span>{rev.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 2. WORKSHOP / DETAILING / RENTAL — Technical Service & Driver Records
    // =========================================================================
    case 'workshop-service-records':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-8 space-y-2">
                <div className="text-xs font-mono uppercase tracking-[0.18em]" style={{ color: palette.accent }}>
                  {profile.reviewsSummary.disclaimerLabel}
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight" style={{ fontFamily: typography.headingFont }}>
                  {heading}
                </h2>
              </div>
              <div className="lg:col-span-4 lg:text-right flex lg:justify-end items-baseline gap-3">
                <span className="text-4xl font-bold tabular-nums" style={{ fontFamily: typography.headingFont, color: palette.primary }}>
                  {profile.reviewsSummary.average}
                </span>
                <div className="text-left text-xs">
                  <StarRow count={5} color={palette.starColor} />
                  <div style={{ color: palette.mutedInk }}>{totalLabel}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-6 border flex flex-col justify-between gap-5"
                  style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    borderRadius: shape.cardRadius,
                  }}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b text-xs" style={{ borderColor: palette.border }}>
                      <span className="font-mono font-bold" style={{ color: palette.accent }}>
                        {rev.context}
                      </span>
                      <StarRow count={rev.rating} color={palette.starColor} />
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-8 h-8 flex items-center justify-center font-mono text-xs font-bold shrink-0"
                        style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                      >
                        {rev.initials}
                      </span>
                      <div>
                        <div className="font-bold" style={{ color: palette.ink }}>{rev.name}</div>
                        <div style={{ color: palette.mutedInk }}>{rev.context}</div>
                      </div>
                    </div>
                    <span className="font-mono text-[11px]" style={{ color: palette.mutedInk }}>{rev.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 3. HOTEL & VILLA — Serene Hospitality Guestbook
    // =========================================================================
    case 'hospitality-guestbook':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
              <div className="text-xs uppercase tracking-[0.22em]" style={{ color: palette.accent }}>
                Guestbook · {config.businessName}
              </div>
              <h2 className="text-3xl sm:text-4xl font-medium leading-tight" style={{ fontFamily: typography.headingFont }}>
                {heading}
              </h2>
              <div className="p-6 border space-y-3" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
                <div className="text-4xl font-medium tabular-nums" style={{ fontFamily: typography.headingFont, color: palette.primary }}>
                  {profile.reviewsSummary.average}
                </div>
                <StarRow count={5} color={palette.starColor} />
                <div className="text-xs font-semibold">{totalLabel}</div>
                <p className="text-[11px] leading-relaxed" style={{ color: palette.mutedInk }}>
                  {profile.reviewsSummary.disclaimerLabel}
                </p>
              </div>
            </div>
            <div className="lg:col-span-8 space-y-5">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-7 border space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: palette.mutedInk }}>
                    <span className="uppercase tracking-widest font-semibold" style={{ color: palette.primary }}>
                      {rev.context}
                    </span>
                    <StarRow count={rev.rating} color={palette.starColor} />
                  </div>
                  <p className="text-base leading-relaxed" style={{ color: palette.bodyInk }}>
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div className="text-xs flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: palette.border, color: palette.mutedInk }}>
                    <span className="font-semibold" style={{ color: palette.ink }}>
                      {rev.name}
                    </span>
                    <span>{rev.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 4. RESTAURANT & COFFEE SHOP — Warm Gastronomy & Dining Critique
    // =========================================================================
    case 'gastronomy-dining-critique':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.canvas, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="text-xs uppercase tracking-[0.2em]" style={{ color: palette.accent }}>
                {profile.reviewsSummary.disclaimerLabel}
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold" style={{ fontFamily: typography.headingFont }}>
                {heading}
              </h2>
              <div className="inline-flex items-center gap-3 text-xs font-semibold pt-1">
                <StarRow count={5} color={palette.starColor} />
                <span className="tabular-nums">{profile.reviewsSummary.average} / 5.0</span>
                <span aria-hidden="true">·</span>
                <span style={{ color: palette.mutedInk }}>{totalLabel}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-6 border flex flex-col justify-between gap-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}
                >
                  <div className="space-y-3">
                    <StarRow count={rev.rating} color={palette.starColor} />
                    <div className="text-xs font-bold" style={{ color: palette.primary }}>
                      {rev.context}
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                  <div className="pt-3 border-t text-xs" style={{ borderColor: palette.border }}>
                    <div className="font-bold" style={{ color: palette.ink }}>{rev.name}</div>
                    <div className="text-[11px]" style={{ color: palette.mutedInk }}>{rev.date}</div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 5. TRAVEL AGENCY & ADVENTURE — Traveler Field Journal
    // =========================================================================
    case 'traveler-field-journal':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="text-xs uppercase tracking-[0.22em] font-semibold" style={{ color: palette.accent }}>
                  {profile.reviewsSummary.disclaimerLabel}
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold" style={{ fontFamily: typography.headingFont }}>
                  {heading}
                </h2>
              </div>
              <div className="px-5 py-3 border flex items-center gap-3" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
                <span className="text-2xl font-bold tabular-nums" style={{ fontFamily: typography.headingFont, color: palette.primary }}>
                  {profile.reviewsSummary.average}
                </span>
                <div className="text-xs">
                  <StarRow count={5} color={palette.starColor} />
                  <div style={{ color: palette.mutedInk }}>{totalLabel}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-6 sm:p-7 border space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}
                >
                  <div className="flex items-center justify-between text-xs font-mono" style={{ color: palette.mutedInk }}>
                    <span>LOG #{idx + 1} · {rev.date}</span>
                    <span className="font-semibold" style={{ color: palette.primary }}>{rev.context}</span>
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div className="flex items-center justify-between pt-3 border-t text-xs" style={{ borderColor: palette.border }}>
                    <span className="font-bold" style={{ color: palette.ink }}>{rev.name}</span>
                    <StarRow count={rev.rating} color={palette.starColor} />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 6. MEDICAL & DENTAL CLINIC — Calm Clinical Patient Feedback
    // =========================================================================
    case 'clinical-patient-care':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="flex flex-wrap items-center justify-between gap-6 p-6 border" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
              <div className="space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.primary }}>
                  {profile.reviewsSummary.disclaimerLabel}
                </div>
                <h2 className="text-2xl sm:text-3xl font-bold" style={{ fontFamily: typography.headingFont }}>
                  {heading}
                </h2>
              </div>
              <div className="text-right">
                <div className="text-3xl font-extrabold tabular-nums" style={{ color: palette.primary }}>
                  {profile.reviewsSummary.average}
                </div>
                <div className="text-[11px]" style={{ color: palette.mutedInk }}>{totalLabel}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-6 border space-y-3"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs font-bold" style={{ color: palette.primary }}>{rev.context}</div>
                    <StarRow count={rev.rating} color={palette.starColor} />
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div className="text-xs pt-2 flex items-center justify-between" style={{ color: palette.mutedInk }}>
                    <span className="font-semibold" style={{ color: palette.ink }}>{rev.name}</span>
                    <span>{rev.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 7. EDUCATION & LANGUAGE — Student Outcome & Score Cards
    // =========================================================================
    case 'student-outcome-cards':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.canvas, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.accent }}>
                  {profile.reviewsSummary.disclaimerLabel}
                </div>
                <h2 className="text-3xl sm:text-4xl font-extrabold" style={{ fontFamily: typography.headingFont }}>
                  {heading}
                </h2>
              </div>
              <div className="text-xs font-semibold tabular-nums" style={{ color: palette.mutedInk }}>
                Skor Kepuasan Alumni: <strong style={{ color: palette.primary }}>{profile.reviewsSummary.average} / 5.0</strong> ({totalLabel})
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-6 border flex flex-col justify-between gap-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}
                >
                  <div className="space-y-3">
                    <div className="text-xs font-bold pb-2 border-b" style={{ borderColor: palette.border, color: palette.primary }}>
                      {rev.context}
                    </div>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                  <div className="space-y-1.5 pt-2">
                    <StarRow count={rev.rating} color={palette.starColor} />
                    <div className="text-xs font-bold" style={{ color: palette.ink }}>{rev.name}</div>
                    <div className="text-[11px]" style={{ color: palette.mutedInk }}>{rev.date}</div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 8. WEDDING ORGANIZER — Romantic Couple Stories & Love Notes
    // =========================================================================
    case 'romantic-couple-letters':
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: '#FFF9F3', color: '#4D3D3A', borderColor: '#E6D2AE' }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <div className="text-xs uppercase tracking-[0.26em]" style={{ color: '#A77B83' }}>
                {profile.reviewsSummary.disclaimerLabel}
              </div>
              <h2 className="text-3xl sm:text-5xl font-medium italic" style={{ fontFamily: typography.headingFont }}>
                {heading}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-8 bg-white border text-center space-y-4"
                  style={{ borderColor: '#E6D2AE', borderRadius: shape.cardRadius }}
                >
                  <div className="text-[11px] uppercase tracking-[0.22em]" style={{ color: '#A77B83' }}>
                    {rev.context}
                  </div>
                  <blockquote
                    className="text-lg sm:text-xl italic leading-relaxed"
                    style={{ fontFamily: typography.headingFont, color: '#4D3D3A' }}
                  >
                    &ldquo;{rev.comment}&rdquo;
                  </blockquote>
                  <div className="pt-2 space-y-1">
                    <div className="text-xs font-bold tracking-wider uppercase">{rev.name}</div>
                    <div className="text-[11px] text-[#8A7570]">{rev.date}</div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 9. SHOES & ELECTRONICS / GROCERY / CORPORATE EXECUTIVE PROOF
    // =========================================================================
    case 'gear-verified-specs':
    case 'grocery-household-notes':
    case 'corporate-executive-proof':
    default:
      return (
        <section
          id="demo-reviews"
          className="py-16 sm:py-20 border-t scroll-mt-16"
          style={{ backgroundColor: palette.surfaceAlt, color: palette.ink, borderColor: palette.border }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="space-y-2">
                <div className="text-xs font-mono uppercase tracking-wider" style={{ color: palette.accent }}>
                  {profile.reviewsSummary.disclaimerLabel}
                </div>
                <h2 className="text-3xl sm:text-4xl font-bold" style={{ fontFamily: typography.headingFont }}>
                  {heading}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-3xl font-extrabold tabular-nums" style={{ color: palette.primary }}>
                  {profile.reviewsSummary.average}
                </span>
                <div className="text-xs">
                  <StarRow count={5} color={palette.starColor} />
                  <div style={{ color: palette.mutedInk }}>{totalLabel}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {profile.reviews.map((rev, idx) => (
                <article
                  key={`${rev.name}-${idx}`}
                  className="p-6 border space-y-4"
                  style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold" style={{ color: palette.accent }}>{rev.context}</span>
                    <StarRow count={rev.rating} color={palette.starColor} />
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: palette.bodyInk }}>
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                  <div className="flex items-center justify-between pt-3 border-t text-xs" style={{ borderColor: palette.border }}>
                    <span className="font-bold" style={{ color: palette.ink }}>{rev.name}</span>
                    <span style={{ color: palette.mutedInk }}>{rev.date}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      );
  }
};
