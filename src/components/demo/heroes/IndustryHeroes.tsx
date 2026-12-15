import React from 'react';
import type { DemoWebsiteConfig } from '../../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../../data/demoFullWebsiteTypes';
import { getIndustryBrand } from '../../../data/industryBrandConfig';
import { getDemoArchitectureBlueprint } from '../layouts/demoArchitectureBlueprints';
import { DemoImage, formatIDR } from '../shared/DemoPrimitives';

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

interface IndustryHeroProps {
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
}

/**
 * 24 Industry-Specific Hero Compositions.
 * Deliberately varies framing, typography scale, image geometry, and interactive anchors
 * across all 24 industries — zero recycled left-text / right-image template.
 */
export const IndustryHero: React.FC<IndustryHeroProps> = ({ config, profile }) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const { palette, typography, shape } = brand;

  const secondaryScroll = () => scrollToId(blueprint.heroSecondaryTarget);
  const workspaceScroll = () => scrollToId('demo-workspace');

  switch (blueprint.heroVariant) {
    // =========================================================================
    // 01. FASHION — Full-Screen Editorial Campaign Photography
    // =========================================================================
    case 'fashion-fullscreen-editorial':
      return (
        <section id="demo-hero" className="relative min-h-[540px] lg:min-h-[600px] flex items-end overflow-hidden bg-[#171717]">
          <DemoImage
            src={config.heroImage}
            alt={config.businessName}
            accentColor={palette.primary}
            priority
            sizes="100vw"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10" />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-14 pt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-8 text-white space-y-5">
              <p className="text-xs tracking-[0.26em] uppercase text-[#D8C6B0]">
                Autumn / Resort Capsule · {config.businessName}
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-6xl font-medium leading-[1.06] text-balance"
                style={{ fontFamily: typography.headingFont }}
              >
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                {config.heroSubtitle}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs uppercase tracking-[0.18em] font-semibold cursor-pointer transition-opacity hover:opacity-90"
                  style={{ backgroundColor: '#F7F4EF', color: '#171717', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs uppercase tracking-[0.18em] font-semibold text-white border border-white/50 hover:bg-white/10 cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-4 lg:text-right text-white/80 space-y-2 border-t lg:border-t-0 lg:border-l border-white/25 pt-4 lg:pt-0 lg:pl-6">
              {config.stats.map((s) => (
                <div key={s.label} className="text-xs">
                  <span className="text-[#D8C6B0]">{s.label}</span>
                  <span className="mx-2 opacity-50">/</span>
                  <span className="font-semibold text-white">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 02. SHOES — Sporty High-Energy Product Campaign
    // =========================================================================
    case 'shoes-sporty-campaign':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#202124', color: '#FFFFFF' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: '#B7F34A' }}>
                  HyperCushion™ Carbon Series · {config.businessName}
                </div>
                <h1
                  className="text-4xl sm:text-5xl lg:text-6xl font-bold uppercase leading-[0.98] tracking-tight text-balance"
                  style={{ fontFamily: typography.headingFont }}
                >
                  {config.heroHeadline}
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
                  {config.heroSubtitle}
                </p>
              </div>
              <div className="space-y-6">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={workspaceScroll}
                    className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider cursor-pointer transition-opacity hover:opacity-90"
                    style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroPrimaryCta}
                  </button>
                  <button
                    type="button"
                    onClick={secondaryScroll}
                    className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider border border-white/30 text-white hover:bg-white/10 cursor-pointer"
                    style={{ borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroSecondaryCta}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/15">
                  {config.stats.map((s) => (
                    <div key={s.label}>
                      <div className="text-lg font-bold tabular-nums" style={{ fontFamily: typography.headingFont, color: '#B7F34A' }}>
                        {s.value}
                      </div>
                      <div className="text-[11px] text-slate-400">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="lg:col-span-6 relative min-h-[340px] lg:min-h-[440px] overflow-hidden border border-white/15" style={{ borderRadius: shape.cardRadius }}>
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor={palette.primary}
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-4 left-4 right-4 bg-[#202124]/90 backdrop-blur px-4 py-3 flex items-center justify-between text-xs border border-white/15">
                <span className="font-bold uppercase tracking-wider text-white">AeroGlide Carbon Runner Pro</span>
                <span className="font-mono font-bold tabular-nums" style={{ color: '#FF5A1F' }}>
                  {formatIDR(config.items[0].price)}
                </span>
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 03. ELECTRONICS — Centered Futuristic Dark Product Showcase
    // =========================================================================
    case 'electronics-futuristic-stage':
      return (
        <section id="demo-hero" style={{ backgroundColor: palette.canvas, color: palette.ink }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-12 text-center space-y-8">
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="text-xs font-mono tracking-[0.2em] uppercase" style={{ color: palette.accent }}>
                Authorized Flagship Hardware · {config.businessName}
              </div>
              <h1
                className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-balance"
                style={{ fontFamily: typography.headingFont }}
              >
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base max-w-2xl mx-auto leading-relaxed" style={{ color: palette.bodyInk }}>
                {config.heroSubtitle}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
                  style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3 text-xs font-bold border cursor-pointer"
                  style={{ borderColor: palette.border, color: palette.ink, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>

            <div className="relative aspect-[21/9] max-h-[380px] w-full overflow-hidden border" style={{ borderColor: palette.border, borderRadius: shape.cardRadius }}>
              <DemoImage
                src={config.heroImage}
                alt={config.businessName}
                accentColor={palette.primary}
                priority
                sizes="100vw"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101828] via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                {config.stats.map((s) => (
                  <div key={s.label} className="px-4 py-3 bg-[#101828]/85 backdrop-blur border border-white/10" style={{ borderRadius: shape.cardRadius }}>
                    <div className="text-[11px] font-mono" style={{ color: palette.accent }}>{s.label}</div>
                    <div className="text-sm font-bold text-white mt-0.5">{s.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 04. GROCERY — Fresh Category Visual Mosaic
    // =========================================================================
    case 'grocery-fresh-mosaic':
      return (
        <section id="demo-hero" style={{ backgroundColor: palette.canvas, color: palette.ink }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-4">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: palette.primary }}>
                  Pengiriman Segar Slot 2 Jam · {config.businessName}
                </div>
                <h1
                  className="text-3xl sm:text-5xl font-extrabold leading-[1.1] text-balance"
                  style={{ fontFamily: typography.headingFont, color: palette.ink }}
                >
                  {config.heroHeadline}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>
                  {config.heroSubtitle}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={workspaceScroll}
                    className="px-6 py-3 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
                    style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroPrimaryCta}
                  </button>
                  <button
                    type="button"
                    onClick={secondaryScroll}
                    className="px-6 py-3 text-xs font-bold border cursor-pointer"
                    style={{ borderColor: palette.border, color: palette.ink, backgroundColor: palette.surface, borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroSecondaryCta}
                  </button>
                </div>
              </div>
              <div className="lg:col-span-6 grid grid-cols-2 gap-3">
                {config.items.slice(0, 4).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={workspaceScroll}
                    className="group relative aspect-[4/3] overflow-hidden border text-left cursor-pointer"
                    style={{ borderColor: palette.border, borderRadius: shape.cardRadius }}
                  >
                    <DemoImage src={item.image} alt={item.name} accentColor={palette.primary} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      <div className="text-[11px] font-semibold text-[#A3D977]">{item.category}</div>
                      <div className="text-xs font-bold truncate">{item.name}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 05. BEAUTY & SKINCARE — Asymmetric Editorial Portrait
    // =========================================================================
    case 'beauty-asymmetric-portrait':
      return (
        <section id="demo-hero" style={{ backgroundColor: palette.canvas, color: palette.ink }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 order-2 lg:order-1">
              <div className="aspect-[4/5] max-h-[480px] w-full overflow-hidden border" style={{ borderColor: palette.border, borderRadius: shape.cardRadius }}>
                <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor={palette.accent} className="w-full h-full object-cover" />
              </div>
            </div>
            <div className="lg:col-span-7 order-1 lg:order-2 space-y-6">
              <p className="text-xs uppercase tracking-[0.22em] font-semibold" style={{ color: palette.accent }}>
                Clean Clinical Skincare · {config.businessName}
              </p>
              <h1
                className="text-4xl sm:text-5xl font-medium leading-[1.08] text-balance"
                style={{ fontFamily: typography.headingFont }}
              >
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed max-w-xl" style={{ color: palette.bodyInk }}>
                {config.heroSubtitle}
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-semibold tracking-wider uppercase cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-semibold tracking-wider uppercase border cursor-pointer"
                  style={{ borderColor: palette.border, color: palette.ink, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-4 pt-6 border-t" style={{ borderColor: palette.border }}>
                {config.stats.map((s) => (
                  <div key={s.label}>
                    <div className="text-sm font-bold" style={{ color: palette.primary }}>{s.value}</div>
                    <div className="text-[11px]" style={{ color: palette.mutedInk }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 06. FURNITURE — Full-Bleed Architectural Interior + Anchored Card
    // =========================================================================
    case 'furniture-interior-fullbleed':
      return (
        <section id="demo-hero" className="relative min-h-[520px] flex items-end" style={{ backgroundColor: '#42382F' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor={palette.primary} className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-12 pt-24 flex justify-end">
            <div
              className="max-w-xl p-7 sm:p-9 space-y-4 border"
              style={{ backgroundColor: '#F7F5F0', color: '#42382F', borderColor: '#DCCDBA', borderRadius: shape.cardRadius }}
            >
              <div className="text-xs uppercase tracking-[0.2em]" style={{ color: '#80634C' }}>
                Handcrafted Solid Teak · {config.businessName}
              </div>
              <h1 className="text-3xl sm:text-4xl font-semibold leading-tight text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm leading-relaxed text-[#5C4E42]">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3 text-xs font-semibold tracking-wider uppercase cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-5 py-3 text-xs font-semibold tracking-wider uppercase border cursor-pointer"
                  style={{ borderColor: '#80634C', color: '#42382F', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 07. WORKSHOP — Cinematic Industrial Garage Hero
    // =========================================================================
    case 'workshop-industrial-cinematic':
      return (
        <section id="demo-hero" className="relative overflow-hidden" style={{ backgroundColor: '#252A30', color: '#FFFFFF' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor={palette.primary} className="absolute inset-0 w-full h-full object-cover opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#252A30] via-[#252A30]/90 to-[#252A30]/45" />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20 space-y-10">
            <div className="max-w-2xl space-y-5">
              <div className="text-xs font-mono font-bold uppercase tracking-[0.2em]" style={{ color: '#D72638' }}>
                Multi-Brand OBD-II Diagnostic Center · {config.businessName}
              </div>
              <h1
                className="text-4xl sm:text-5xl lg:text-6xl font-bold uppercase leading-[1.02] text-balance"
                style={{ fontFamily: typography.headingFont }}
              >
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#C7CDD3] leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider border border-white/30 text-white hover:bg-white/10 cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-6">
              {config.stats.map((s) => (
                <div key={s.label} className="bg-[#1C2025]/85 border border-white/10 px-5 py-4">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#C7CDD3]">{s.label}</div>
                  <div className="text-lg font-bold text-white mt-1" style={{ fontFamily: typography.headingFont }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 08. DETAILING — Dark Obsidian Specular Studio Hero
    // =========================================================================
    case 'detailing-specular-studio':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#101C2C', color: '#FFFFFF' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-14 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
              <div className="lg:col-span-8 space-y-3">
                <div className="text-xs font-mono uppercase tracking-[0.22em]" style={{ color: '#27B6C8' }}>
                  9H Nano Ceramic &amp; Dust-Free Bay · {config.businessName}
                </div>
                <h1 className="text-3xl sm:text-5xl font-bold leading-tight text-balance" style={{ fontFamily: typography.headingFont }}>
                  {config.heroHeadline}
                </h1>
              </div>
              <div className="lg:col-span-4 lg:text-right space-y-3">
                <p className="text-xs sm:text-sm text-[#BFC7D0] leading-relaxed">{config.heroSubtitle}</p>
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
              </div>
            </div>
            <div className="relative aspect-[16/7] min-h-[260px] w-full overflow-hidden border" style={{ borderColor: 'rgba(39,182,200,0.35)', borderRadius: shape.cardRadius }}>
              <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor={palette.primary} className="w-full h-full object-cover" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#101C2C] to-transparent h-24" />
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 09. CAR RENTAL — Fleet & Quick Mobility Search Panel Overlay
    // =========================================================================
    case 'rental-fleet-search':
      return (
        <section id="demo-hero" className="relative" style={{ backgroundColor: '#14213D', color: '#FFFFFF' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor={palette.primary} className="absolute inset-0 w-full h-full object-cover opacity-35" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#14213D]/85 via-[#14213D]/80 to-[#14213D]" />
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-18 space-y-8">
            <div className="max-w-2xl space-y-3">
              <div className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: '#D6AA55' }}>
                Self-Drive &amp; Chauffeur Fleet · {config.businessName}
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{config.heroSubtitle}</p>
            </div>
            <div className="bg-white text-[#14213D] p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center" style={{ borderRadius: shape.cardRadius }}>
              {config.items.slice(0, 3).map((fleet) => (
                <div key={fleet.id} className="border-r last:border-r-0 border-slate-200 pr-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">{fleet.category}</div>
                  <div className="text-sm font-bold text-[#14213D] truncate">{fleet.name}</div>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">{formatIDR(fleet.price)} / hari</div>
                </div>
              ))}
              <button
                type="button"
                onClick={workspaceScroll}
                className="w-full py-3.5 px-5 text-xs font-bold cursor-pointer"
                style={{ backgroundColor: '#2563EB', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
              >
                {blueprint.heroPrimaryCta} →
              </button>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 10. AIRPORT TRANSFER — Executive Black-Tie Chauffeur Panoramic
    // =========================================================================
    case 'transfer-chauffeur-panoramic':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#111827', color: '#F8F5EF' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="text-xs uppercase tracking-[0.26em]" style={{ color: '#C6A76B' }}>
                Executive Aviation Transfer · {config.businessName}
              </div>
              <h1 className="text-4xl sm:text-5xl font-medium leading-[1.08] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
                  style={{ backgroundColor: '#C6A76B', color: '#111827', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-semibold uppercase tracking-widest border border-[#C6A76B]/50 text-[#F8F5EF] cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="aspect-[16/10] overflow-hidden border border-[#C6A76B]/40" style={{ borderRadius: shape.cardRadius }}>
                <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#C6A76B" className="w-full h-full object-cover" />
              </div>
              <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-white/10 text-xs">
                {config.stats.map((s) => (
                  <div key={s.label}>
                    <div className="font-bold text-[#C6A76B]">{s.value}</div>
                    <div className="text-slate-400 text-[11px]">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 11. HOTEL & RESORT — Centered Luxury Coastal Panorama
    // =========================================================================
    case 'hotel-coastal-panorama':
      return (
        <section id="demo-hero" className="relative min-h-[540px] flex items-center justify-center text-center" style={{ backgroundColor: '#2C3227' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor={palette.primary} className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/40 to-black/70" />
          <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-20 text-white space-y-5">
            <p className="text-xs uppercase tracking-[0.3em] text-[#E8D8B8]">
              Nusa Dua Oceanfront Sanctuary · {config.businessName}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-medium leading-[1.08] text-balance" style={{ fontFamily: typography.headingFont }}>
              {config.heroHeadline}
            </h1>
            <p className="text-sm sm:text-base text-white/85 max-w-xl mx-auto leading-relaxed">{config.heroSubtitle}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-3">
              <button
                type="button"
                onClick={workspaceScroll}
                className="px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] cursor-pointer"
                style={{ backgroundColor: '#FAF7F0', color: '#454C3B', borderRadius: shape.buttonRadius }}
              >
                {blueprint.heroPrimaryCta}
              </button>
              <button
                type="button"
                onClick={secondaryScroll}
                className="px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] border border-white/60 text-white cursor-pointer"
                style={{ borderRadius: shape.buttonRadius }}
              >
                {blueprint.heroSecondaryCta}
              </button>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 12. VILLA & HOMESTAY — Layered Tropical Sanctuary Photography
    // =========================================================================
    case 'villa-layered-sanctuary':
      return (
        <section id="demo-hero" style={{ backgroundColor: palette.canvas, color: palette.ink }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-5">
              <div className="text-xs uppercase tracking-[0.22em] font-semibold" style={{ color: '#B97858' }}>
                Private Tropical Sanctuary · Ubud &amp; Canggu
              </div>
              <h1 className="text-4xl sm:text-5xl font-medium leading-[1.1] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base leading-relaxed" style={{ color: palette.bodyInk }}>{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3.5 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-semibold border cursor-pointer"
                  style={{ borderColor: palette.border, color: palette.ink, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-7 grid grid-cols-12 gap-4 items-stretch">
              <div className="col-span-8 aspect-[4/3] overflow-hidden border" style={{ borderColor: palette.border, borderRadius: shape.cardRadius }}>
                <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor={palette.primary} className="w-full h-full object-cover" />
              </div>
              <div className="col-span-4 flex flex-col gap-4">
                <div className="flex-1 overflow-hidden border" style={{ borderColor: palette.border, borderRadius: shape.cardRadius }}>
                  <DemoImage src={config.items[0].image} alt={config.items[0].name} accentColor={palette.primary} className="w-full h-full object-cover" />
                </div>
                <div className="p-4 border" style={{ backgroundColor: palette.surface, borderColor: palette.border, borderRadius: shape.cardRadius }}>
                  <div className="text-xs font-bold" style={{ color: palette.primary }}>100% Private Pool</div>
                  <div className="text-[11px] mt-0.5" style={{ color: palette.mutedInk }}>Ubud Valley &amp; Canggu</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 13. RESTAURANT — Full-Width Gastronomic Culinary Hero
    // =========================================================================
    case 'restaurant-culinary-fullwidth':
      return (
        <section id="demo-hero" className="relative min-h-[520px] flex items-end" style={{ backgroundColor: '#38251D' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#C83E32" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#241611] via-[#241611]/55 to-black/20" />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-14 pt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end text-[#FFF2DC]">
            <div className="lg:col-span-8 space-y-4">
              <div className="text-xs uppercase tracking-[0.24em] text-[#D98236] font-semibold">
                Modern Heritage Indonesian Gastronomy · 100% Halal
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.06] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#FFF2DC]/85 max-w-xl leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{ backgroundColor: '#C83E32', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider border border-[#FFF2DC]/50 text-[#FFF2DC] cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-4 bg-[#38251D]/90 backdrop-blur border border-[#D98236]/40 p-5 space-y-2" style={{ borderRadius: shape.cardRadius }}>
              <div className="text-[11px] uppercase tracking-widest text-[#D98236]">Chef&apos;s Signature Tonight</div>
              <div className="text-base font-bold" style={{ fontFamily: typography.headingFont }}>{config.items[0].name}</div>
              <div className="text-xs text-[#FFF2DC]/80">{config.items[0].description}</div>
              <div className="text-sm font-mono font-bold text-[#D98236] pt-1">{formatIDR(config.items[0].price)}</div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 14. COFFEE SHOP — Artisan Roastery Storytelling Split
    // =========================================================================
    case 'cafe-roastery-story':
      return (
        <section id="demo-hero" style={{ backgroundColor: palette.canvas, color: palette.ink }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between p-7 sm:p-10 border" style={{ backgroundColor: '#38251D', color: '#F5EBDD', borderColor: '#52382C', borderRadius: shape.cardRadius }}>
              <div className="space-y-4">
                <div className="text-xs uppercase tracking-[0.22em]" style={{ color: '#C9A982' }}>
                  Small-Batch Specialty Roastery · {config.businessName}
                </div>
                <h1 className="text-3xl sm:text-5xl font-bold leading-[1.08] text-balance" style={{ fontFamily: typography.headingFont }}>
                  {config.heroHeadline}
                </h1>
                <p className="text-sm sm:text-base text-[#E6D7C3] leading-relaxed max-w-xl">{config.heroSubtitle}</p>
              </div>
              <div className="space-y-5 pt-8">
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={workspaceScroll}
                    className="px-6 py-3 text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: '#C9A982', color: '#38251D', borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroPrimaryCta}
                  </button>
                  <button
                    type="button"
                    onClick={secondaryScroll}
                    className="px-6 py-3 text-xs font-semibold border border-[#C9A982]/40 text-[#F5EBDD] cursor-pointer"
                    style={{ borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroSecondaryCta}
                  </button>
                </div>
                <div className="text-xs text-[#C9A982] flex flex-wrap gap-x-4 gap-y-1 pt-4 border-t border-white/10">
                  <span>Gayo Anaerob</span>
                  <span>·</span>
                  <span>Kintamani Washed</span>
                  <span>·</span>
                  <span>Toraja Sapan</span>
                </div>
              </div>
            </div>
            <div className="lg:col-span-5 min-h-[340px] overflow-hidden border" style={{ borderColor: palette.border, borderRadius: shape.cardRadius }}>
              <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#38251D" className="w-full h-full object-cover" />
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 15. TRAVEL AGENCY — Luxury Destination Cinematic Hero
    // =========================================================================
    case 'travel-destination-cinematic':
      return (
        <section id="demo-hero" className="relative min-h-[540px] flex items-end" style={{ backgroundColor: '#10243A' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#10243A" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#10243A] via-[#10243A]/45 to-black/15" />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-14 pt-24 space-y-8 text-[#F8F5EF]">
            <div className="max-w-2xl space-y-4">
              <div className="text-xs uppercase tracking-[0.26em]" style={{ color: '#C6A66B' }}>
                Curated Archipelago Journeys · ASITA Licensed
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-medium leading-[1.06] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#E2E8F0] leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
                  style={{ backgroundColor: '#C6A66B', color: '#10243A', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-semibold uppercase tracking-widest border border-white/40 text-white cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/15 text-xs">
              {config.items.map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  onClick={workspaceScroll}
                  className="text-left p-3 bg-[#10243A]/75 hover:bg-[#10243A] border border-white/15 cursor-pointer transition-colors"
                >
                  <div className="text-[11px] font-mono text-[#C6A66B]">{trip.category}</div>
                  <div className="font-semibold text-white truncate mt-0.5">{trip.name}</div>
                </button>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 16. ADVENTURE TOUR — Rugged Outdoor Landscape Hero
    // =========================================================================
    case 'adventure-mountain-landscape':
      return (
        <section id="demo-hero" className="relative min-h-[520px] flex items-center" style={{ backgroundColor: '#1B3A2B', color: '#F8F6EF' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#244D3A" className="absolute inset-0 w-full h-full object-cover opacity-50" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#193528]/95 via-[#193528]/65 to-transparent" />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 py-16 space-y-6">
            <div className="max-w-2xl space-y-4">
              <div className="text-xs font-mono font-bold uppercase tracking-[0.22em]" style={{ color: '#E7D8B8' }}>
                APGI &amp; UIAA Certified Expeditions · {config.businessName}
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold uppercase leading-[1.0] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#E7D8B8] leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{ backgroundColor: '#D97735', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider border border-[#E7D8B8]/50 text-[#F8F6EF] cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 17. PROPERTY MARKETPLACE — Property Search & Featured Listing Hero
    // =========================================================================
    case 'property-featured-search':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#F4F7FA', color: '#172B4D' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: '#3B82F6' }}>
                SHM &amp; PBG Verified Listings · 12+ Bank KPR
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.08] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3.5 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: '#172B4D', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-bold border border-slate-300 bg-white text-[#172B4D] cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-6 bg-white border border-slate-200 overflow-hidden shadow-sm" style={{ borderRadius: shape.cardRadius }}>
              <div className="aspect-[16/10] relative">
                <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.items[0].name} accentColor="#172B4D" className="w-full h-full object-cover" />
              </div>
              <div className="p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#C4A46A]">Featured Verified Listing</div>
                  <div className="text-base font-bold text-[#172B4D]">{config.items[0].name}</div>
                </div>
                <div className="text-right">
                  <div className="text-base font-extrabold font-mono text-[#172B4D] tabular-nums">{formatIDR(config.items[0].price)}</div>
                  <div className="text-[11px] text-slate-500">SHM · Siap KPR</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 18. PROPERTY DEVELOPER — Monumental Architectural Hero
    // =========================================================================
    case 'developer-masterplan-arch':
      return (
        <section id="demo-hero" className="relative min-h-[540px] flex items-end" style={{ backgroundColor: '#252525' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#A77C50" className="absolute inset-0 w-full h-full object-cover opacity-75" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#191919] via-[#191919]/35 to-transparent" />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-14 pt-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end text-[#F7F5F0]">
            <div className="lg:col-span-8 space-y-4">
              <div className="text-xs uppercase tracking-[0.28em]" style={{ color: '#A77C50' }}>
                45-Hectare Architectural Township · {config.businessName}
              </div>
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-medium leading-[1.06] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-bold uppercase tracking-widest cursor-pointer"
                  style={{ backgroundColor: '#A77C50', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-semibold uppercase tracking-widest border border-white/40 text-white cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-4 grid grid-cols-3 lg:grid-cols-1 gap-3 border-t lg:border-t-0 lg:border-l border-white/20 pt-4 lg:pt-0 lg:pl-6">
              {config.stats.map((s) => (
                <div key={s.label}>
                  <div className="text-lg font-semibold text-[#A77C50]" style={{ fontFamily: typography.headingFont }}>{s.value}</div>
                  <div className="text-[11px] text-[#B7B1A8]">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 19. MEDICAL CLINIC — Calm Accessible Healthcare Hero
    // =========================================================================
    case 'clinic-healthcare-calm':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#DCEFF7', color: '#17324D' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: '#247BA0' }}>
                Akreditasi Paripurna Kemenkes · 4 Cabang Aktif
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.1] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#35536F] leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3.5 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: '#247BA0', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-bold bg-white border border-[#BBDCEB] text-[#17324D] cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
              <div className="sm:col-span-2 aspect-[16/9] overflow-hidden border border-white/80" style={{ borderRadius: shape.cardRadius }}>
                <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#247BA0" className="w-full h-full object-cover" />
              </div>
              {config.stats.slice(0, 2).map((s) => (
                <div key={s.label} className="bg-white p-4 border border-[#CBE4F0]" style={{ borderRadius: shape.cardRadius }}>
                  <div className="text-base font-extrabold text-[#247BA0]">{s.value}</div>
                  <div className="text-xs text-[#4C6882]">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 20. DENTAL CLINIC — Clean Aesthetic Studio Hero
    // =========================================================================
    case 'dental-aesthetic-studio':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#FFFFFF', color: '#235B60' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 order-2 lg:order-1 aspect-[4/3] overflow-hidden border border-[#DDF4F0]" style={{ borderRadius: shape.cardRadius }}>
              <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#43BFC1" className="w-full h-full object-cover" />
            </div>
            <div className="lg:col-span-7 order-1 lg:order-2 space-y-5">
              <div className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: '#43BFC1' }}>
                3D Intraoral Scan · Class-B Sterilization
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold leading-[1.1] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#4A6B6E] leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3.5 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: '#235B60', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-bold border border-[#43BFC1] text-[#235B60] bg-[#DDF4F0]/50 cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 21. ONLINE COURSE — Modern SaaS Learning Platform Hero
    // =========================================================================
    case 'course-lms-platform':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#F0EDFF', color: '#1D2440' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-5">
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: '#7656D6' }}>
                  Interactive Career LMS · 42.000+ Alumni Aktif
                </div>
                <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.08] text-balance" style={{ fontFamily: typography.headingFont }}>
                  {config.heroHeadline}
                </h1>
                <p className="text-sm sm:text-base text-[#464D6B] leading-relaxed max-w-xl">{config.heroSubtitle}</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={workspaceScroll}
                    className="px-6 py-3.5 text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: '#3157C8', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroPrimaryCta}
                  </button>
                  <button
                    type="button"
                    onClick={secondaryScroll}
                    className="px-6 py-3.5 text-xs font-bold bg-white border border-[#D4CEF7] text-[#1D2440] cursor-pointer"
                    style={{ borderRadius: shape.buttonRadius }}
                  >
                    {blueprint.heroSecondaryCta}
                  </button>
                </div>
              </div>
              <div className="lg:col-span-5 bg-white border border-[#DDD7FA] p-4 space-y-4" style={{ borderRadius: shape.cardRadius }}>
                <div className="aspect-[16/10] overflow-hidden" style={{ borderRadius: '0.5rem' }}>
                  <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#3157C8" className="w-full h-full object-cover" />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {config.items.slice(0, 4).map((c) => (
                    <div key={c.id} className="px-3 py-2 bg-[#F8F7FF] border border-[#E7E3FC]">
                      <div className="font-bold text-[#3157C8]">{c.category}</div>
                      <div className="text-[11px] text-slate-600 truncate">{c.name}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 22. TRAINING & LANGUAGE CENTER — Academic International Hero
    // =========================================================================
    case 'language-academy-split':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#1E4E8C', color: '#FFFFFF' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-18 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color: '#F2C94C' }}>
                Accredited Language &amp; Executive Training · Avg. IELTS 7.5
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.1] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#DCEBFA] leading-relaxed max-w-xl">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-6 py-3.5 text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: '#F2C94C', color: '#173257', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-bold border border-white/40 text-white cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="lg:col-span-5 space-y-4">
              <div className="aspect-[4/3] overflow-hidden border border-white/20" style={{ borderRadius: shape.cardRadius }}>
                <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#1E4E8C" className="w-full h-full object-cover" />
              </div>
              <div className="grid grid-cols-3 gap-2 text-center bg-white/10 p-3 text-xs" style={{ borderRadius: shape.cardRadius }}>
                {config.stats.map((s) => (
                  <div key={s.label}>
                    <div className="font-bold text-[#F2C94C]">{s.value}</div>
                    <div className="text-[10px] text-[#DCEBFA]">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 23. WEDDING ORGANIZER — Romantic Framed Editorial Hero
    // =========================================================================
    case 'wedding-romantic-framed':
      return (
        <section id="demo-hero" style={{ backgroundColor: '#FFF9F3', color: '#4D3D3A' }}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 text-center space-y-8">
            <div className="max-w-3xl mx-auto space-y-4">
              <p className="text-xs uppercase tracking-[0.28em]" style={{ color: '#A77B83' }}>
                Bespoke Wedding Atelier · 340+ Celebrations Crafted
              </p>
              <h1
                className="text-4xl sm:text-5xl lg:text-6xl font-medium italic leading-[1.08] text-balance"
                style={{ fontFamily: typography.headingFont }}
              >
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#6D5B57] max-w-xl mx-auto leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] cursor-pointer"
                  style={{ backgroundColor: palette.primary, color: palette.primaryInk, borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] border cursor-pointer"
                  style={{ borderColor: '#D6A6A6', color: '#4D3D3A', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="max-w-5xl mx-auto p-3 border bg-white" style={{ borderColor: '#E6D2AE', borderRadius: shape.cardRadius }}>
              <div className="aspect-[16/8] min-h-[260px] overflow-hidden">
                <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#A77B83" className="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        </section>
      );

    // =========================================================================
    // 24. EVENT VENUE — Grand Corporate Ballroom Showcase
    // =========================================================================
    case 'venue-grand-ballroom':
    default:
      return (
        <section id="demo-hero" className="relative min-h-[540px] flex items-end" style={{ backgroundColor: '#17243A' }}>
          <DemoImage priority sizes="100vw" src={config.heroImage} alt={config.businessName} accentColor="#17243A" className="absolute inset-0 w-full h-full object-cover opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#17243A] via-[#17243A]/55 to-transparent" />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 pb-14 pt-24 space-y-8 text-white">
            <div className="max-w-3xl space-y-4">
              <div className="text-xs uppercase tracking-[0.24em] font-semibold" style={{ color: '#B8794C' }}>
                Convention Center, Ballroom &amp; Executive Suites · {config.businessName}
              </div>
              <h1 className="text-4xl sm:text-5xl font-bold leading-[1.08] text-balance" style={{ fontFamily: typography.headingFont }}>
                {config.heroHeadline}
              </h1>
              <p className="text-sm sm:text-base text-[#D8E0E8] max-w-2xl leading-relaxed">{config.heroSubtitle}</p>
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={workspaceScroll}
                  className="px-7 py-3.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  style={{ backgroundColor: '#B8794C', color: '#FFFFFF', borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroPrimaryCta}
                </button>
                <button
                  type="button"
                  onClick={secondaryScroll}
                  className="px-6 py-3.5 text-xs font-semibold uppercase tracking-wider border border-white/40 text-white cursor-pointer"
                  style={{ borderRadius: shape.buttonRadius }}
                >
                  {blueprint.heroSecondaryCta}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/20 pt-5">
              {config.stats.map((s) => (
                <div key={s.label}>
                  <div className="text-lg font-bold text-[#E6B894]">{s.value}</div>
                  <div className="text-xs text-[#D8E0E8]">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <span className="sr-only">{profile.slug}</span>
        </section>
      );
  }
};
