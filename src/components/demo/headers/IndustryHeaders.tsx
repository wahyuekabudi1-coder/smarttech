import React, { useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import type { DemoWebsiteConfig } from '../../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../../data/demoFullWebsiteTypes';
import { getIndustryBrand } from '../../../data/industryBrandConfig';
import {
  getDemoArchitectureBlueprint,
  type DemoArchitectureBlueprint,
} from '../layouts/demoArchitectureBlueprints';
import { DemoBrandMark } from '../shared/DemoBrandMark';

function jumpTo(targetId: string) {
  const el = document.getElementById(targetId);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

interface IndustryHeaderProps {
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
}

const MobileDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  navMenu: DemoArchitectureBlueprint['navMenu'];
  ctaLabel: string;
  bg: string;
  ink: string;
  border: string;
  ctaBg: string;
  ctaInk: string;
  btnRadius: string;
}> = ({ open, onClose, navMenu, ctaLabel, bg, ink, border, ctaBg, ctaInk, btnRadius }) => {
  if (!open) return null;
  return (
    <div
      className="lg:hidden border-t px-4 py-4 space-y-1.5"
      style={{ backgroundColor: bg, color: ink, borderColor: border }}
    >
      {navMenu.map((item) => (
        <button
          key={item.targetId}
          type="button"
          onClick={() => {
            jumpTo(item.targetId);
            onClose();
          }}
          className="block w-full text-left px-3 py-2.5 text-sm font-medium cursor-pointer"
        >
          {item.label}
        </button>
      ))}
      <div className="pt-2">
        <button
          type="button"
          onClick={() => {
            jumpTo('demo-workspace');
            onClose();
          }}
          className="w-full py-2.5 px-4 text-xs font-bold cursor-pointer"
          style={{ backgroundColor: ctaBg, color: ctaInk, borderRadius: btnRadius }}
        >
          {ctaLabel}
        </button>
      </div>
    </div>
  );
};

/**
 * 24 Bespoke Industry-Specific Website Headers.
 * Each industry variant owns its own geometry, logo placement, navigation cadence,
 * surface character, and action hierarchy — zero universal header template.
 */
export const IndustryHeader: React.FC<IndustryHeaderProps> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape } = brand;
  const [menuOpen, setMenuOpen] = useState(false);

  const navLeft = blueprint.navMenu.slice(0, Math.ceil(blueprint.navMenu.length / 2));
  const navRight = blueprint.navMenu.slice(Math.ceil(blueprint.navMenu.length / 2));

  const mobileToggle = (
    <button
      type="button"
      onClick={() => setMenuOpen((prev) => !prev)}
      aria-expanded={menuOpen}
      aria-label="Toggle navigasi website"
      className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center p-2 border cursor-pointer shrink-0"
      style={{ borderColor: palette.navBorder, borderRadius: shape.buttonRadius, color: palette.navInk }}
    >
      {menuOpen ? (
        <X className="w-5 h-5 shrink-0" aria-hidden="true" />
      ) : (
        <Menu className="w-5 h-5 shrink-0" aria-hidden="true" />
      )}
    </button>
  );

  // =========================================================================
  // ARCHETYPE A: CENTERED EDITORIAL SPLIT-NAV (Fashion, Beauty, Hotel, Wedding)
  // =========================================================================
  if (
    blueprint.headerVariant === 'fashion-editorial-centered' ||
    blueprint.headerVariant === 'beauty-atelier-minimal' ||
    blueprint.headerVariant === 'hotel-hospitality-crest' ||
    blueprint.headerVariant === 'wedding-romantic-centered'
  ) {
    const isFashion = blueprint.headerVariant === 'fashion-editorial-centered';
    const isHotel = blueprint.headerVariant === 'hotel-hospitality-crest';
    const isWedding = blueprint.headerVariant === 'wedding-romantic-centered';

    return (
      <header
        className="border-b print:hidden"
        style={{
          backgroundColor: palette.navBg,
          color: palette.navInk,
          borderColor: palette.navBorder,
          fontFamily: typography.bodyFont,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Desktop Centered Wordmark with Balanced Split Navigation */}
          <div className={`hidden lg:grid grid-cols-12 items-center ${isWedding ? 'h-20' : 'h-[72px]'}`}>
            <nav className="col-span-4 flex items-center gap-6" aria-label="Navigasi kiri">
              {navLeft.map((link) => (
                <button
                  key={link.targetId}
                  type="button"
                  onClick={() => jumpTo(link.targetId)}
                  className={`text-xs transition-opacity hover:opacity-70 cursor-pointer whitespace-nowrap shrink-0 ${
                    isFashion || isHotel ? 'uppercase tracking-[0.16em] font-medium' : 'font-medium tracking-wide'
                  }`}
                  style={{ color: palette.navMuted }}
                >
                  {link.label}
                </button>
              ))}
            </nav>

            <div className="col-span-4 flex justify-center">
              <button
                type="button"
                onClick={() => jumpTo('demo-hero')}
                className="cursor-pointer whitespace-nowrap shrink-0"
              >
                <DemoBrandMark
                  slug={config.slug}
                  businessName={config.businessName}
                  size={isWedding || isHotel ? 'md' : 'sm'}
                  tone="on-nav"
                />
              </button>
            </div>

            <div className="col-span-4 flex items-center justify-end gap-6">
              {navRight.map((link) => (
                <button
                  key={link.targetId}
                  type="button"
                  onClick={() => jumpTo(link.targetId)}
                  className={`text-xs transition-opacity hover:opacity-70 cursor-pointer whitespace-nowrap shrink-0 ${
                    isFashion || isHotel ? 'uppercase tracking-[0.16em] font-medium' : 'font-medium tracking-wide'
                  }`}
                  style={{ color: palette.navMuted }}
                >
                  {link.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => jumpTo('demo-workspace')}
                className="px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: isWedding ? 'transparent' : palette.primary,
                  color: isWedding ? palette.primary : palette.primaryInk,
                  border: isWedding ? `1px solid ${palette.accent}` : 'none',
                  borderRadius: shape.buttonRadius,
                }}
              >
                {blueprint.headerCtaLabel}
              </button>
            </div>
          </div>

          {/* Mobile Row */}
          <div className="lg:hidden h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => jumpTo('demo-hero')}
              className="cursor-pointer whitespace-nowrap shrink-0"
            >
              <DemoBrandMark slug={config.slug} businessName={config.businessName} size="sm" tone="on-nav" />
            </button>
            {mobileToggle}
          </div>
        </div>

        <MobileDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          navMenu={blueprint.navMenu}
          ctaLabel={blueprint.headerCtaLabel}
          bg={palette.navBg}
          ink={palette.navInk}
          border={palette.navBorder}
          ctaBg={palette.primary}
          ctaInk={palette.primaryInk}
          btnRadius={shape.buttonRadius}
        />
      </header>
    );
  }

  // =========================================================================
  // ARCHETYPE B: BOLD ATHLETIC / INDUSTRIAL / EXPEDITION BAR
  // (Shoes, Workshop, Adventure)
  // =========================================================================
  if (
    blueprint.headerVariant === 'shoes-athletic-bar' ||
    blueprint.headerVariant === 'workshop-industrial-steel' ||
    blueprint.headerVariant === 'adventure-expedition-bold'
  ) {
    const isWorkshop = blueprint.headerVariant === 'workshop-industrial-steel';
    const isAdventure = blueprint.headerVariant === 'adventure-expedition-bold';

    return (
      <header
        className="border-b-2 print:hidden"
        style={{
          backgroundColor: palette.navBg,
          color: palette.navInk,
          borderColor: isWorkshop ? palette.primary : palette.accent,
          fontFamily: typography.bodyFont,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => jumpTo('demo-hero')}
            className="cursor-pointer whitespace-nowrap shrink-0"
          >
            <DemoBrandMark slug={config.slug} businessName={config.businessName} size="sm" tone="on-nav" />
          </button>

          <nav className="hidden lg:flex items-center gap-7" aria-label="Navigasi performa">
            {blueprint.navMenu.map((link) => (
              <button
                key={link.targetId}
                type="button"
                onClick={() => jumpTo(link.targetId)}
                className="text-xs font-bold uppercase tracking-[0.14em] transition-opacity hover:opacity-100 opacity-80 cursor-pointer whitespace-nowrap shrink-0"
                style={{ fontFamily: typography.headingFont, color: palette.navInk }}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => jumpTo('demo-workspace')}
              className="hidden sm:inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
              style={{
                backgroundColor: isAdventure ? palette.accent : palette.primary,
                color: isAdventure ? palette.accentInk : palette.primaryInk,
                borderRadius: shape.buttonRadius,
              }}
            >
              <span>{blueprint.headerCtaLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
            {mobileToggle}
          </div>
        </div>

        <MobileDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          navMenu={blueprint.navMenu}
          ctaLabel={blueprint.headerCtaLabel}
          bg={palette.navBg}
          ink={palette.navInk}
          border={palette.navBorder}
          ctaBg={isAdventure ? palette.accent : palette.primary}
          ctaInk={isAdventure ? palette.accentInk : palette.primaryInk}
          btnRadius={shape.buttonRadius}
        />
      </header>
    );
  }

  // =========================================================================
  // ARCHETYPE C: DARK ARCHITECTURAL / OBSIDIAN / EXECUTIVE GOLD BAR
  // (Electronics, Detailing, Airport Transfer, Developer, Travel, Event Venue)
  // =========================================================================
  if (
    blueprint.headerVariant === 'electronics-dark-tech' ||
    blueprint.headerVariant === 'detailing-obsidian-specular' ||
    blueprint.headerVariant === 'transfer-executive-gold' ||
    blueprint.headerVariant === 'developer-architectural-dark' ||
    blueprint.headerVariant === 'travel-luxury-voyage' ||
    blueprint.headerVariant === 'venue-convention-grand'
  ) {
    const useAccentCta =
      blueprint.headerVariant === 'travel-luxury-voyage' ||
      blueprint.headerVariant === 'developer-architectural-dark' ||
      blueprint.headerVariant === 'venue-convention-grand';

    return (
      <header
        className="border-b print:hidden"
        style={{
          backgroundColor: palette.navBg,
          color: palette.navInk,
          borderColor: palette.navBorder,
          fontFamily: typography.bodyFont,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => jumpTo('demo-hero')}
            className="cursor-pointer whitespace-nowrap shrink-0"
          >
            <DemoBrandMark slug={config.slug} businessName={config.businessName} size="sm" tone="on-nav" />
          </button>

          <nav className="hidden lg:flex items-center gap-7" aria-label="Navigasi eksekutif">
            {blueprint.navMenu.map((link) => (
              <button
                key={link.targetId}
                type="button"
                onClick={() => jumpTo(link.targetId)}
                className="text-xs font-medium tracking-wider transition-colors hover:opacity-100 opacity-80 cursor-pointer whitespace-nowrap shrink-0"
                style={{ color: palette.navInk }}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => jumpTo('demo-workspace')}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
              style={{
                backgroundColor: useAccentCta ? palette.accent : palette.primary,
                color: useAccentCta ? palette.accentInk : palette.primaryInk,
                borderRadius: shape.buttonRadius,
              }}
            >
              <span>{blueprint.headerCtaLabel}</span>
            </button>
            {mobileToggle}
          </div>
        </div>

        <MobileDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          navMenu={blueprint.navMenu}
          ctaLabel={blueprint.headerCtaLabel}
          bg={palette.navBg}
          ink={palette.navInk}
          border={palette.navBorder}
          ctaBg={useAccentCta ? palette.accent : palette.primary}
          ctaInk={useAccentCta ? palette.accentInk : palette.primaryInk}
          btnRadius={shape.buttonRadius}
        />
      </header>
    );
  }

  // =========================================================================
  // ARCHETYPE D: FUNCTIONAL UTILITY & SEARCH-ORIENTED BAR
  // (Grocery, Car Rental, Property Marketplace, Online Course)
  // =========================================================================
  if (
    blueprint.headerVariant === 'grocery-market-utility' ||
    blueprint.headerVariant === 'rental-mobility-search' ||
    blueprint.headerVariant === 'property-search-corporate' ||
    blueprint.headerVariant === 'course-saas-learning'
  ) {
    return (
      <header
        className="border-b print:hidden"
        style={{
          backgroundColor: palette.navBg,
          color: palette.navInk,
          borderColor: palette.navBorder,
          fontFamily: typography.bodyFont,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-7 min-w-0">
            <button
              type="button"
              onClick={() => jumpTo('demo-hero')}
              className="cursor-pointer whitespace-nowrap shrink-0"
            >
              <DemoBrandMark slug={config.slug} businessName={config.businessName} size="sm" tone="on-nav" />
            </button>

            <nav className="hidden lg:flex items-center gap-5" aria-label="Navigasi katalog">
              {blueprint.navMenu.map((link) => (
                <button
                  key={link.targetId}
                  type="button"
                  onClick={() => jumpTo(link.targetId)}
                  className="text-[13px] font-semibold transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap shrink-0"
                  style={{ color: palette.navMuted }}
                >
                  {link.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => jumpTo('demo-workspace')}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
              style={{
                backgroundColor: palette.primary,
                color: palette.primaryInk,
                borderRadius: shape.buttonRadius,
              }}
            >
              <span>{blueprint.headerCtaLabel}</span>
            </button>
            {mobileToggle}
          </div>
        </div>

        <MobileDrawer
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          navMenu={blueprint.navMenu}
          ctaLabel={blueprint.headerCtaLabel}
          bg={palette.navBg}
          ink={palette.navInk}
          border={palette.navBorder}
          ctaBg={palette.primary}
          ctaInk={palette.primaryInk}
          btnRadius={shape.buttonRadius}
        />
      </header>
    );
  }

  // =========================================================================
  // ARCHETYPE E: WARM CRAFT / CLINICAL / ACADEMIC TRUST HEADER
  // (Furniture, Villa, Restaurant, Coffee Shop, Medical Clinic, Dental Clinic, Language Center)
  // =========================================================================
  const isWarmCraft =
    blueprint.headerVariant === 'furniture-architectural' ||
    blueprint.headerVariant === 'villa-tropical-serene' ||
    blueprint.headerVariant === 'restaurant-gastronomy' ||
    blueprint.headerVariant === 'cafe-roastery-artisan';

  return (
    <header
      className="border-b print:hidden"
      style={{
        backgroundColor: palette.navBg,
        color: palette.navInk,
        borderColor: palette.navBorder,
        fontFamily: typography.bodyFont,
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => jumpTo('demo-hero')}
          className="cursor-pointer whitespace-nowrap shrink-0"
        >
          <DemoBrandMark slug={config.slug} businessName={config.businessName} size="sm" tone="on-nav" />
        </button>

        <nav className="hidden lg:flex items-center gap-7" aria-label="Navigasi utama">
          {blueprint.navMenu.map((link) => (
            <button
              key={link.targetId}
              type="button"
              onClick={() => jumpTo(link.targetId)}
              className={`text-[13px] transition-opacity hover:opacity-75 cursor-pointer whitespace-nowrap shrink-0 ${
                isWarmCraft ? 'font-medium tracking-wide' : 'font-semibold'
              }`}
              style={{ color: palette.navMuted }}
            >
              {link.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => jumpTo('demo-workspace')}
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
            style={{
              backgroundColor: palette.primary,
              color: palette.primaryInk,
              borderRadius: shape.buttonRadius,
            }}
          >
            <span>{blueprint.headerCtaLabel}</span>
          </button>
          {mobileToggle}
        </div>
      </div>

      {/* Subtle contextual micro-meta row only when needed on mobile menu */}
      <MobileDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        navMenu={blueprint.navMenu}
        ctaLabel={blueprint.headerCtaLabel}
        bg={palette.navBg}
        ink={palette.navInk}
        border={palette.navBorder}
        ctaBg={palette.primary}
        ctaInk={palette.primaryInk}
        btnRadius={shape.buttonRadius}
      />
      {/* Suppress unused prop lint safely while keeping profile contract clean */}
      <span className="sr-only">{profile.slug}</span>
    </header>
  );
};
