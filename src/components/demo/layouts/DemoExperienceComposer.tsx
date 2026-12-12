import React from 'react';
import type { DemoWebsiteConfig } from '../../../data/demoWebsites';
import type { DemoFullWebsiteProfile } from '../../../data/demoFullWebsiteTypes';
import { getIndustryBrand } from '../../../data/industryBrandConfig';
import {
  getDemoArchitectureBlueprint,
  type DemoSectionKey,
} from './demoArchitectureBlueprints';
import { IndustryHeader } from '../headers/IndustryHeaders';
import { IndustryHero } from '../heroes/IndustryHeroes';
import { IndustryReviewSection } from '../reviews/IndustryReviews';
import { IndustryFooter } from '../footers/IndustryFooters';
import {
  IndustryAboutSection,
  IndustryContactSection,
  IndustryFaqSection,
  IndustryGallerySection,
  IndustryOffersSection,
  IndustryProcessSection,
} from './IndustrySectionRenderers';

interface DemoExperienceComposerProps {
  config: DemoWebsiteConfig;
  profile: DemoFullWebsiteProfile;
  workspaceNode: React.ReactNode;
  onConsult: (requestType?: 'Minta Demo' | 'Konsultasi Proyek') => void;
  onNotify: (msg: string) => void;
}

/**
 * Per-Demo Website Experience Composer.
 * Assembles each of the 24 demos using its own unique:
 * - Industry-specific Header (IndustryHeader)
 * - Industry-specific Hero composition (IndustryHero)
 * - Custom Information Architecture section order (interleaving the live interactive workspace where it belongs!)
 * - Industry-native Customer Review presentation (IndustryReviewSection)
 * - Industry-native Footer architecture (IndustryFooter)
 */
export const DemoExperienceComposer: React.FC<DemoExperienceComposerProps> = ({
  config,
  profile,
  workspaceNode,
  onConsult,
  onNotify,
}) => {
  const brand = getIndustryBrand(config.slug);
  const blueprint = getDemoArchitectureBlueprint(config.slug);

  const renderSection = (sectionKey: DemoSectionKey) => {
    switch (sectionKey) {
      case 'workspace':
        return (
          <div
            key="workspace"
            id="demo-workspace"
            className="scroll-mt-16"
            data-workspace-slug={config.slug}
          >
            {workspaceNode}
          </div>
        );
      case 'about':
        return (
          <IndustryAboutSection
            key="about"
            config={config}
            profile={profile}
            onConsult={onConsult}
            onNotify={onNotify}
          />
        );
      case 'offers':
        return (
          <IndustryOffersSection
            key="offers"
            config={config}
            profile={profile}
            onConsult={onConsult}
            onNotify={onNotify}
          />
        );
      case 'process':
        return (
          <IndustryProcessSection
            key="process"
            config={config}
            profile={profile}
            onConsult={onConsult}
            onNotify={onNotify}
          />
        );
      case 'gallery':
        return (
          <IndustryGallerySection
            key="gallery"
            config={config}
            profile={profile}
            onConsult={onConsult}
            onNotify={onNotify}
          />
        );
      case 'reviews':
        return (
          <IndustryReviewSection
            key="reviews"
            config={config}
            profile={profile}
          />
        );
      case 'faq':
        return (
          <IndustryFaqSection
            key="faq"
            config={config}
            profile={profile}
            onConsult={onConsult}
            onNotify={onNotify}
          />
        );
      case 'contact':
        return (
          <IndustryContactSection
            key="contact"
            config={config}
            profile={profile}
            onConsult={onConsult}
            onNotify={onNotify}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="flex-1 flex flex-col"
      data-demo-architecture={blueprint.headerVariant}
      data-demo-hero={blueprint.heroVariant}
      style={{
        backgroundColor: brand.palette.canvas,
        color: brand.palette.ink,
        fontFamily: brand.typography.bodyFont,
      }}
    >
      <IndustryHeader config={config} profile={profile} />
      <IndustryHero config={config} profile={profile} />

      <main className="flex-1">
        {blueprint.sectionOrder.map((key) => renderSection(key))}
      </main>

      <IndustryFooter
        config={config}
        profile={profile}
        onConsult={onConsult}
        onNotify={onNotify}
      />
    </div>
  );
};
