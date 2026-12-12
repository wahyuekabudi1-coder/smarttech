import React from 'react';
import type { DemoWebsiteConfig } from '../../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../../data/demoFullWebsiteTypes';
import { getIndustryBrand } from '../../../data/industryBrandConfig';
import { getDemoArchitectureBlueprint } from '../layouts/demoArchitectureBlueprints';
import { DemoBrandMark } from '../shared/DemoBrandMark';

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

interface IndustryFooterProps {
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify: (msg: string) => void;
}

/**
 * 8 Distinct Industry-Specific Website Footer Architectures.
 * Matches Section 6 of the prompt: Fashion House, Full E-Commerce Retail,
 * Automotive Workshop, Luxury Hospitality, Warm Gastronomy, Travel Expedition,
 * Clinical Healthcare, and Structured Education / Corporate.
 */
export const IndustryFooter: React.FC<IndustryFooterProps> = ({
  config,
  profile,
  onConsult,
  onNotify,
}) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape } = brand;
  const cols = blueprint.footerColumnTitles;

  const triggerSocial = (label: string) => {
    onNotify(`Kanal sosial simulasi ${label} — ${config.businessName} (Demo Showcase).`);
  };

  // =========================================================================
  // 1. FASHION HOUSE / BEAUTY / FURNITURE / WEDDING — Editorial Atelier Footer
  // =========================================================================
  if (blueprint.footerVariant === 'fashion-house-editorial') {
    return (
      <footer
        className="border-t"
        style={{
          backgroundColor: palette.footerBg,
          color: palette.footerInk,
          borderColor: palette.footerBorder,
          fontFamily: typography.bodyFont,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-12">
          <div className="text-center max-w-xl mx-auto space-y-4">
            <div className="flex justify-center">
              <DemoBrandMark slug={config.slug} businessName={config.businessName} size="lg" tone="on-dark" />
            </div>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: palette.footerMuted }}>
              {profile.footer.description}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-10 border-t border-b py-10 text-xs" style={{ borderColor: palette.footerBorder }}>
            <div className="space-y-3">
              <div className="uppercase tracking-[0.2em] font-semibold" style={{ color: palette.accent }}>
                {cols.services}
              </div>
              <ul className="space-y-2">
                {profile.footer.serviceLinks.map((item) => (
                  <li key={item}>
                    <button
                      type="button"
                      onClick={() => scrollToId('demo-workspace')}
                      className="hover:opacity-100 opacity-80 cursor-pointer text-left"
                    >
                      {item}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="uppercase tracking-[0.2em] font-semibold" style={{ color: palette.accent }}>
                {cols.navigation}
              </div>
              <ul className="space-y-2">
                {profile.footer.quickLinks.map((lnk) => (
                  <li key={lnk.label}>
                    <button
                      type="button"
                      onClick={() => scrollToId(lnk.targetId)}
                      className="hover:opacity-100 opacity-80 cursor-pointer text-left"
                    >
                      {lnk.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="uppercase tracking-[0.2em] font-semibold" style={{ color: palette.accent }}>
                {cols.info}
              </div>
              <p className="leading-relaxed" style={{ color: palette.footerMuted }}>{profile.contact.address}</p>
              <p style={{ color: palette.footerMuted }}>{profile.contact.hours}</p>
              <p className="font-mono" style={{ color: palette.footerInk }}>{profile.contact.email}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                {profile.contact.socials.map((soc) => (
                  <button
                    key={soc.platform}
                    type="button"
                    onClick={() => triggerSocial(`${soc.platform} ${soc.handle}`)}
                    className="underline underline-offset-4 opacity-80 hover:opacity-100 cursor-pointer"
                  >
                    {soc.platform}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-[11px]" style={{ color: palette.footerMuted }}>
            <span>{profile.footer.copyright}</span>
            <button
              type="button"
              onClick={() => onConsult('Konsultasi Proyek')}
              className="underline underline-offset-4 cursor-pointer"
              style={{ color: palette.footerInk }}
            >
              Bangun Website Serupa dengan Smart Tech Digital Indonesia →
            </button>
          </div>
        </div>
      </footer>
    );
  }

  // =========================================================================
  // 2. AUTOMOTIVE WORKSHOP / DETAILING / RENTAL — Bold Industrial Garage Footer
  // =========================================================================
  if (blueprint.footerVariant === 'automotive-workshop-pro') {
    return (
      <footer
        className="border-t-2"
        style={{
          backgroundColor: palette.footerBg,
          color: palette.footerInk,
          borderColor: palette.primary,
          fontFamily: typography.bodyFont,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-4 space-y-4">
              <DemoBrandMark slug={config.slug} businessName={config.businessName} size="md" tone="on-dark" />
              <p className="text-xs leading-relaxed" style={{ color: palette.footerMuted }}>
                {profile.footer.description}
              </p>
              <button
                type="button"
                onClick={() => scrollToId('demo-workspace')}
                className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
              >
                {blueprint.headerCtaLabel}
              </button>
            </div>

            <div className="lg:col-span-3 space-y-3 text-xs">
              <div className="font-bold uppercase tracking-wider" style={{ fontFamily: typography.headingFont, color: palette.accent }}>
                {cols.services}
              </div>
              <ul className="space-y-2">
                {profile.footer.serviceLinks.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => scrollToId('demo-workspace')} className="opacity-80 hover:opacity-100 cursor-pointer text-left">
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-3 text-xs">
              <div className="font-bold uppercase tracking-wider" style={{ fontFamily: typography.headingFont, color: palette.accent }}>
                {cols.navigation}
              </div>
              <ul className="space-y-2">
                {profile.footer.quickLinks.map((lnk) => (
                  <li key={lnk.label}>
                    <button type="button" onClick={() => scrollToId(lnk.targetId)} className="opacity-80 hover:opacity-100 cursor-pointer text-left">
                      {lnk.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-2.5 text-xs p-5 border" style={{ borderColor: palette.footerBorder, borderRadius: shape.cardRadius }}>
              <div className="font-bold uppercase tracking-wider" style={{ fontFamily: typography.headingFont }}>
                {cols.info}
              </div>
              <p style={{ color: palette.footerMuted }}>{profile.contact.address}</p>
              <p className="font-mono" style={{ color: palette.footerInk }}>{profile.contact.hours}</p>
              <p className="font-mono text-[11px]" style={{ color: palette.footerMuted }}>{profile.contact.email}</p>
            </div>
          </div>

          <div className="pt-6 border-t flex flex-wrap items-center justify-between gap-4 text-[11px]" style={{ borderColor: palette.footerBorder, color: palette.footerMuted }}>
            <span>{profile.footer.copyright}</span>
            <button type="button" onClick={() => onConsult('Konsultasi Proyek')} className="font-semibold cursor-pointer" style={{ color: palette.footerInk }}>
              Konsultasi Sistem Otomotif dengan Smart Tech →
            </button>
          </div>
        </div>
      </footer>
    );
  }

  // =========================================================================
  // 3. HOSPITALITY & GASTRONOMY — Luxury Sanctuary / Warm Bistro Footer
  // =========================================================================
  if (
    blueprint.footerVariant === 'hospitality-resort-luxury' ||
    blueprint.footerVariant === 'gastronomy-bistro-warm'
  ) {
    return (
      <footer
        className="border-t"
        style={{
          backgroundColor: palette.footerBg,
          color: palette.footerInk,
          borderColor: palette.footerBorder,
          fontFamily: typography.bodyFont,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
          <div className="flex flex-wrap items-center justify-between gap-6 pb-8 border-b" style={{ borderColor: palette.footerBorder }}>
            <DemoBrandMark slug={config.slug} businessName={config.businessName} subtitle={config.tagline} size="md" tone="on-dark" />
            <div className="flex flex-wrap gap-3">
              {profile.contact.socials.map((soc) => (
                <button
                  key={soc.platform}
                  type="button"
                  onClick={() => triggerSocial(`${soc.platform} ${soc.handle}`)}
                  className="px-3.5 py-1.5 border text-xs cursor-pointer hover:opacity-80"
                  style={{ borderColor: palette.footerBorder, borderRadius: shape.buttonRadius }}
                >
                  {soc.platform}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 text-xs">
            <div className="md:col-span-4 space-y-3">
              <div className="uppercase tracking-[0.18em] font-semibold" style={{ color: palette.accent }}>
                {cols.info}
              </div>
              <p className="leading-relaxed" style={{ color: palette.footerMuted }}>{profile.contact.address}</p>
              <p className="font-semibold">{profile.contact.hours}</p>
              <p className="font-mono" style={{ color: palette.footerMuted }}>{profile.contact.email}</p>
            </div>

            <div className="md:col-span-4 space-y-3">
              <div className="uppercase tracking-[0.18em] font-semibold" style={{ color: palette.accent }}>
                {cols.services}
              </div>
              <ul className="grid grid-cols-1 gap-2">
                {profile.footer.serviceLinks.map((s) => (
                  <li key={s}>
                    <button type="button" onClick={() => scrollToId('demo-workspace')} className="opacity-85 hover:opacity-100 cursor-pointer text-left">
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-4 space-y-3">
              <div className="uppercase tracking-[0.18em] font-semibold" style={{ color: palette.accent }}>
                {cols.navigation}
              </div>
              <ul className="grid grid-cols-2 gap-2">
                {profile.footer.quickLinks.map((lnk) => (
                  <li key={lnk.label}>
                    <button type="button" onClick={() => scrollToId(lnk.targetId)} className="opacity-85 hover:opacity-100 cursor-pointer text-left">
                      {lnk.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t flex flex-wrap items-center justify-between gap-4 text-[11px]" style={{ borderColor: palette.footerBorder, color: palette.footerMuted }}>
            <span>{profile.footer.copyright}</span>
            <button type="button" onClick={() => onConsult('Konsultasi Proyek')} className="underline underline-offset-4 cursor-pointer" style={{ color: palette.footerInk }}>
              Wujudkan Website Hospitality &amp; F&amp;B Anda →
            </button>
          </div>
        </div>
      </footer>
    );
  }

  // =========================================================================
  // 4. E-COMMERCE / TRAVEL / HEALTHCARE / EDUCATION & CORPORATE FOOTERS
  // =========================================================================
  return (
    <footer
      className="border-t"
      style={{
        backgroundColor: palette.footerBg,
        color: palette.footerInk,
        borderColor: palette.footerBorder,
        fontFamily: typography.bodyFont,
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 text-xs">
          <div className="lg:col-span-4 space-y-4">
            <DemoBrandMark slug={config.slug} businessName={config.businessName} size="md" tone="on-dark" />
            <p className="leading-relaxed" style={{ color: palette.footerMuted }}>
              {profile.footer.description}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              {profile.contact.socials.map((soc) => (
                <button
                  key={soc.platform}
                  type="button"
                  onClick={() => triggerSocial(`${soc.platform} ${soc.handle}`)}
                  className="text-[11px] font-semibold underline underline-offset-4 opacity-80 hover:opacity-100 cursor-pointer"
                >
                  {soc.platform}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <div className="font-bold uppercase tracking-wider" style={{ color: palette.accent }}>
              {cols.services}
            </div>
            <ul className="space-y-2">
              {profile.footer.serviceLinks.map((s) => (
                <li key={s}>
                  <button type="button" onClick={() => scrollToId('demo-workspace')} className="opacity-85 hover:opacity-100 cursor-pointer text-left">
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <div className="font-bold uppercase tracking-wider" style={{ color: palette.accent }}>
              {cols.navigation}
            </div>
            <ul className="space-y-2">
              {profile.footer.quickLinks.map((lnk) => (
                <li key={lnk.label}>
                  <button type="button" onClick={() => scrollToId(lnk.targetId)} className="opacity-85 hover:opacity-100 cursor-pointer text-left">
                    {lnk.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <div className="font-bold uppercase tracking-wider" style={{ color: palette.accent }}>
              {cols.info}
            </div>
            <p className="leading-relaxed" style={{ color: palette.footerMuted }}>{profile.contact.address}</p>
            <p style={{ color: palette.footerMuted }}>{profile.contact.hours}</p>
            <p className="font-mono" style={{ color: palette.footerInk }}>{profile.contact.email}</p>
          </div>
        </div>

        <div className="pt-6 border-t flex flex-wrap items-center justify-between gap-4 text-[11px]" style={{ borderColor: palette.footerBorder, color: palette.footerMuted }}>
          <span>{profile.footer.copyright}</span>
          <button
            type="button"
            onClick={() => onConsult('Konsultasi Proyek')}
            className="font-semibold underline underline-offset-4 cursor-pointer"
            style={{ color: palette.footerInk }}
          >
            Konsultasi Pengembangan Website dengan Smart Tech Digital Indonesia →
          </button>
        </div>
      </div>
    </footer>
  );
};
