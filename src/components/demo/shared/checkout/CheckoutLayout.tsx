import React from 'react';
import { ArrowLeft } from 'lucide-react';
import type { DemoWebsiteConfig } from '../../../../data/demoWebsites';
import { getIndustryBrand } from '../../../../data/industryBrandConfig';
import { getDemoArchitectureBlueprint } from '../../layouts/demoArchitectureBlueprints';
import { DemoBrandMark } from '../DemoBrandMark';

interface CheckoutLayoutProps {
  config: DemoWebsiteConfig;
  title: string;
  activeStep: 1 | 2 | 3 | 4;
  onBackToDemo: () => void;
  onOpenHistory: () => void;
  historyCount: number;
  children: React.ReactNode;
}

export const CheckoutLayout: React.FC<CheckoutLayoutProps> = ({
  config,
  title,
  activeStep,
  onBackToDemo,
  onOpenHistory,
  historyCount,
  children,
}) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);
  const steps = blueprint.checkoutSteps.map((label, idx) => ({
    num: (idx + 1) as 1 | 2 | 3 | 4,
    label,
  }));
  const pageBg = brand.palette.isDarkCanvas ? '#F8FAFC' : brand.palette.surfaceAlt;

  return (
    <div
      className="min-h-screen text-slate-900"
      style={{
        backgroundColor: pageBg,
        fontFamily: brand.typography.bodyFont,
      }}
    >
      {/* Permanent Sandbox Compliance Banner */}
      <div className="bg-amber-950 text-amber-100 border-b border-amber-800/80 px-4 py-2 text-[11px]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold tracking-wide">
            <span className="inline-block w-2 h-2 rounded-full bg-amber-400" />
            <span>DEMO TRANSACTION – NO REAL PAYMENT</span>
          </div>
          <span className="text-amber-200/90">
            Lingkungan simulasi lokal {config.businessName}. Tidak memproses pembayaran nyata atau menyimpan data kartu.
          </span>
        </div>
      </div>

      {/* Branded Checkout Header */}
      <header
        className="border-b"
        style={{
          backgroundColor: brand.palette.navBg,
          color: brand.palette.navInk,
          borderColor: brand.palette.navBorder,
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <DemoBrandMark
              slug={config.slug}
              businessName={config.businessName}
              subtitle={config.categoryTitle}
              size="md"
              tone="on-nav"
            />
            <div
              className="hidden md:block h-7 w-px shrink-0"
              style={{ backgroundColor: brand.palette.navBorder }}
            />
            <h1
              className="hidden md:block text-base sm:text-lg font-bold truncate"
              style={{
                fontFamily: brand.typography.headingFont,
                color: brand.palette.navInk,
              }}
            >
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-1.5 px-3 py-2 border text-xs font-semibold cursor-pointer transition-opacity hover:opacity-85"
              style={{
                borderRadius: brand.shape.buttonRadius,
                borderColor: brand.palette.navBorder,
                color: brand.palette.navInk,
                backgroundColor: 'transparent',
              }}
            >
              <span className="material-symbols-outlined text-sm">receipt_long</span>
              <span>Riwayat ({historyCount})</span>
            </button>
            <button
              type="button"
              onClick={onBackToDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold cursor-pointer transition-opacity hover:opacity-90"
              style={{
                borderRadius: brand.shape.buttonRadius,
                backgroundColor: brand.palette.primary,
                color: brand.palette.primaryInk,
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Kembali ke Demo</span>
            </button>
          </div>
        </div>

        {/* Mobile Title */}
        <div className="md:hidden max-w-7xl mx-auto px-4 sm:px-6 pb-2">
          <h1
            className="text-base font-bold truncate"
            style={{
              fontFamily: brand.typography.headingFont,
              color: brand.palette.navInk,
            }}
          >
            {title}
          </h1>
        </div>

        {/* 4-Step Industry-Native Progress Indicator */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {steps.map((st) => {
              const isDone = activeStep > st.num;
              const isCurrent = activeStep === st.num;
              return (
                <div
                  key={st.num}
                  className="flex items-center gap-2.5 px-3 py-2 border text-xs transition-all"
                  style={{
                    borderRadius: brand.shape.cardRadius,
                    backgroundColor: isCurrent
                      ? brand.palette.primary
                      : isDone
                        ? '#ECFDF5'
                        : 'transparent',
                    borderColor: isCurrent
                      ? brand.palette.primary
                      : isDone
                        ? '#A7F3D0'
                        : brand.palette.navBorder,
                    color: isCurrent
                      ? brand.palette.primaryInk
                      : isDone
                        ? '#065F46'
                        : brand.palette.navMuted,
                    fontWeight: isCurrent ? 700 : isDone ? 600 : 500,
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isCurrent
                        ? brand.palette.primaryInk
                        : isDone
                          ? '#059669'
                          : brand.palette.navBorder,
                      color: isCurrent
                        ? brand.palette.primary
                        : isDone
                          ? '#FFFFFF'
                          : brand.palette.navInk,
                    }}
                  >
                    {isDone ? '✓' : st.num}
                  </span>
                  <span className="truncate">{st.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">{children}</main>
    </div>
  );
};
