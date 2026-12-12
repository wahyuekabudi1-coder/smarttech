export type DemoThemeStyle =
  | 'editorial-luxury'
  | 'street-dark'
  | 'tech-precision'
  | 'fresh-organic'
  | 'botanical-soft'
  | 'warm-artisan'
  | 'industrial-garage'
  | 'executive-noir'
  | 'coastal-resort'
  | 'heritage-culinary'
  | 'clinical-medical'
  | 'edtech-modern';

export type DemoFooterLayout =
  | 'editorial-4col'
  | 'split-brand-grid'
  | 'warm-showcase'
  | 'dark-enterprise';

export interface DemoNavLink {
  label: string;
  targetId: string;
}

export interface DemoAboutData {
  kicker: string;
  headline: string;
  paragraphs: string[];
  established: string;
  credentials: string[];
  metrics: { value: string; label: string }[];
  highlightTitle: string;
  highlights: { name: string; role: string; note: string }[];
}

export interface DemoFeaturedOffer {
  title: string;
  subtitle: string;
  highlight: string;
  validInfo: string;
  actionLabel: string;
  promoCode?: string;
}

export interface DemoProcessStep {
  step: string;
  title: string;
  description: string;
}

export interface DemoGalleryItem {
  title: string;
  caption: string;
  tag: string;
  /** -1 uses config.heroImage, 0..3 uses config.items[index].image */
  imageIndex: number;
}

export interface DemoSimulatedReview {
  name: string;
  initials: string;
  context: string;
  rating: number;
  date: string;
  comment: string;
  avatarBg: string;
}

export interface DemoReviewsSummary {
  average: string;
  totalCount: number;
  breakdown: { stars: number; pct: number }[];
  disclaimerLabel: string;
}

export interface DemoFaqItem {
  question: string;
  answer: string;
}

export interface DemoContactInfo {
  address: string;
  city: string;
  hours: string;
  email: string;
  phoneDisplay: string;
  socials: { platform: string; handle: string }[];
  formHeadline: string;
  formSubtitle: string;
  formPlaceholder: string;
}

export interface DemoFooterConfig {
  description: string;
  serviceLinks: string[];
  quickLinks: DemoNavLink[];
  copyright: string;
  legalNote: string;
}

export interface DemoFullWebsiteProfile {
  slug: string;
  themeStyle: DemoThemeStyle;
  footerLayout: DemoFooterLayout;
  navLinks: DemoNavLink[];
  primaryCtaLabel: string;
  about: DemoAboutData;
  offersHeading: string;
  offersSubtitle: string;
  featuredOffers: DemoFeaturedOffer[];
  processHeading: string;
  processSubtitle: string;
  processSteps: DemoProcessStep[];
  galleryHeading: string;
  gallerySubtitle: string;
  galleryItems: DemoGalleryItem[];
  reviewsHeading: string;
  reviewsSummary: DemoReviewsSummary;
  reviews: DemoSimulatedReview[];
  faqHeading: string;
  faqs: DemoFaqItem[];
  contact: DemoContactInfo;
  footer: DemoFooterConfig;
}
