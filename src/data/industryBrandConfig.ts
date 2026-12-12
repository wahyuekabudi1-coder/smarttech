import type React from 'react';
import type { DemoFooterLayout } from './demoFullWebsiteTypes';

export type BrandWordmarkStyle =
  | 'editorial-serif'
  | 'athletic-condensed'
  | 'tech-geometric'
  | 'organic-humanist'
  | 'luxury-tracked'
  | 'clinical-clean';

export type BrandCardStyle =
  | 'hairline-flat'
  | 'elevated-soft'
  | 'tinted-panel'
  | 'dark-framed';

export type AboutLayoutVariant =
  | 'split-editorial'
  | 'centered-manifesto'
  | 'metrics-top'
  | 'asymmetric-card';

export type OffersLayoutVariant =
  | 'three-column'
  | 'featured-lead'
  | 'horizontal-bands';

export type ProcessLayoutVariant =
  | 'four-column-grid'
  | 'numbered-timeline'
  | 'two-by-two-cards';

export type GalleryLayoutVariant =
  | 'four-grid'
  | 'bento-feature'
  | 'editorial-stagger';

export type ReviewsLayoutVariant =
  | 'summary-left'
  | 'summary-top-strip'
  | 'editorial-quotes';

export interface IndustryBrandPalette {
  /** Official 5-color industry specification swatch tokens */
  specSwatches: [string, string, string, string, string];
  primary: string;
  primaryInk: string;
  secondary: string;
  accent: string;
  accentInk: string;
  canvas: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  bodyInk: string;
  mutedInk: string;
  border: string;
  isDarkCanvas: boolean;
  navBg: string;
  navInk: string;
  navMuted: string;
  navBorder: string;
  footerBg: string;
  footerInk: string;
  footerMuted: string;
  footerBorder: string;
  checkoutBannerBg: string;
  checkoutBannerInk: string;
  starColor: string;
}

export interface IndustryBrandConfig {
  slug: string;
  demoNumber: number;
  businessName: string;
  industryCategory: string;
  character: string;
  wordmarkStyle: BrandWordmarkStyle;
  palette: IndustryBrandPalette;
  typography: {
    headingFont: string;
    bodyFont: string;
    wordmarkTracking: string;
    wordmarkUppercase: boolean;
  };
  shape: {
    cardRadius: string;
    buttonRadius: string;
    cardStyle: BrandCardStyle;
  };
  layouts: {
    about: AboutLayoutVariant;
    offers: OffersLayoutVariant;
    process: ProcessLayoutVariant;
    gallery: GalleryLayoutVariant;
    reviews: ReviewsLayoutVariant;
    footer: DemoFooterLayout;
  };
}

export const INDUSTRY_BRAND_CONFIG: Record<string, IndustryBrandConfig> = {
  // =========================================================================
  // 1. RETAIL & E-COMMERCE (6 DEMOS)
  // =========================================================================

  // 01. Fashion Store — AURA Atelier
  'toko-baju': {
    slug: 'toko-baju',
    demoNumber: 1,
    businessName: 'AURA Atelier',
    industryCategory: 'Fashion Store',
    character: 'Modern fashion, editorial, premium retail',
    wordmarkStyle: 'editorial-serif',
    palette: {
      specSwatches: ['#171717', '#F7F4EF', '#D8C6B0', '#A8A29E', '#B58A5A'],
      primary: '#171717',
      primaryInk: '#FFFFFF',
      secondary: '#D8C6B0',
      accent: '#B58A5A',
      accentInk: '#FFFFFF',
      canvas: '#F7F4EF',
      surface: '#FFFFFF',
      surfaceAlt: '#EFE9DF',
      ink: '#171717',
      bodyInk: '#3D3A37',
      mutedInk: '#6E6863',
      border: '#D8C6B0',
      isDarkCanvas: false,
      navBg: '#F7F4EF',
      navInk: '#171717',
      navMuted: '#6E6863',
      navBorder: '#D8C6B0',
      footerBg: '#171717',
      footerInk: '#F7F4EF',
      footerMuted: '#A8A29E',
      footerBorder: '#2D2B29',
      checkoutBannerBg: '#171717',
      checkoutBannerInk: '#F7F4EF',
      starColor: '#B58A5A',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.16em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.25rem',
      buttonRadius: '0.25rem',
      cardStyle: 'hairline-flat',
    },
    layouts: {
      about: 'split-editorial',
      offers: 'featured-lead',
      process: 'numbered-timeline',
      gallery: 'editorial-stagger',
      reviews: 'editorial-quotes',
      footer: 'editorial-4col',
    },
  },

  // 02. Shoes Store — STRIDE Lab
  'toko-sepatu': {
    slug: 'toko-sepatu',
    demoNumber: 2,
    businessName: 'STRIDE Lab',
    industryCategory: 'Shoes Store',
    character: 'Sporty, energetic, urban',
    wordmarkStyle: 'athletic-condensed',
    palette: {
      specSwatches: ['#202124', '#FFFFFF', '#FF5A1F', '#E8EAED', '#B7F34A'],
      primary: '#FF5A1F',
      primaryInk: '#FFFFFF',
      secondary: '#202124',
      accent: '#B7F34A',
      accentInk: '#202124',
      canvas: '#202124',
      surface: '#2A2C30',
      surfaceAlt: '#18191C',
      ink: '#FFFFFF',
      bodyInk: '#E8EAED',
      mutedInk: '#B5BAC0',
      border: '#3C4043',
      isDarkCanvas: true,
      navBg: '#202124',
      navInk: '#FFFFFF',
      navMuted: '#C4C7CC',
      navBorder: '#3C4043',
      footerBg: '#141517',
      footerInk: '#FFFFFF',
      footerMuted: '#B5BAC0',
      footerBorder: '#2E3034',
      checkoutBannerBg: '#202124',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#FF5A1F',
    },
    typography: {
      headingFont: "'Oswald', 'Outfit', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.08em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.75rem',
      buttonRadius: '0.5rem',
      cardStyle: 'dark-framed',
    },
    layouts: {
      about: 'metrics-top',
      offers: 'three-column',
      process: 'four-column-grid',
      gallery: 'bento-feature',
      reviews: 'summary-left',
      footer: 'dark-enterprise',
    },
  },

  // 03. Electronics Store — TECHNOVA Store
  'elektronik': {
    slug: 'elektronik',
    demoNumber: 3,
    businessName: 'TECHNOVA Store',
    industryCategory: 'Electronics Store',
    character: 'Futuristic, modern technology',
    wordmarkStyle: 'tech-geometric',
    palette: {
      specSwatches: ['#101828', '#2563EB', '#06B6D4', '#DCE3EA', '#FFFFFF'],
      primary: '#2563EB',
      primaryInk: '#FFFFFF',
      secondary: '#101828',
      accent: '#06B6D4',
      accentInk: '#101828',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F3F6FA',
      ink: '#101828',
      bodyInk: '#344054',
      mutedInk: '#59677B',
      border: '#DCE3EA',
      isDarkCanvas: false,
      navBg: '#101828',
      navInk: '#FFFFFF',
      navMuted: '#DCE3EA',
      navBorder: '#1E293B',
      footerBg: '#101828',
      footerInk: '#FFFFFF',
      footerMuted: '#B8C4D4',
      footerBorder: '#1F2A3E',
      checkoutBannerBg: '#101828',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#2563EB',
    },
    typography: {
      headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.04em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.75rem',
      buttonRadius: '0.5rem',
      cardStyle: 'hairline-flat',
    },
    layouts: {
      about: 'asymmetric-card',
      offers: 'horizontal-bands',
      process: 'four-column-grid',
      gallery: 'bento-feature',
      reviews: 'summary-top-strip',
      footer: 'dark-enterprise',
    },
  },

  // 04. Grocery Store — FRESHMART
  'supermarket': {
    slug: 'supermarket',
    demoNumber: 4,
    businessName: 'FRESHMART',
    industryCategory: 'Grocery Store',
    character: 'Fresh, natural, healthy',
    wordmarkStyle: 'organic-humanist',
    palette: {
      specSwatches: ['#27864B', '#A3D977', '#FFF9E9', '#F5A623', '#174A32'],
      primary: '#27864B',
      primaryInk: '#FFFFFF',
      secondary: '#174A32',
      accent: '#F5A623',
      accentInk: '#174A32',
      canvas: '#FFF9E9',
      surface: '#FFFFFF',
      surfaceAlt: '#F3F8EB',
      ink: '#174A32',
      bodyInk: '#2F4F3E',
      mutedInk: '#4E6B5C',
      border: '#D5E8C4',
      isDarkCanvas: false,
      navBg: '#174A32',
      navInk: '#FFF9E9',
      navMuted: '#CBE6B5',
      navBorder: '#236345',
      footerBg: '#174A32',
      footerInk: '#FFF9E9',
      footerMuted: '#C2DEC9',
      footerBorder: '#245F42',
      checkoutBannerBg: '#174A32',
      checkoutBannerInk: '#FFF9E9',
      starColor: '#F5A623',
    },
    typography: {
      headingFont: "'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.02em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '1.25rem',
      buttonRadius: '9999px',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'metrics-top',
      offers: 'featured-lead',
      process: 'two-by-two-cards',
      gallery: 'four-grid',
      reviews: 'summary-left',
      footer: 'warm-showcase',
    },
  },

  // 05. Beauty & Skincare — Lumina Botanica
  'skincare': {
    slug: 'skincare',
    demoNumber: 5,
    businessName: 'Lumina Botanica',
    industryCategory: 'Beauty & Skincare',
    character: 'Beauty luxury, feminine, clean',
    wordmarkStyle: 'luxury-tracked',
    palette: {
      specSwatches: ['#F4DDE2', '#C98291', '#FFF9F5', '#D8BD91', '#59443D'],
      primary: '#59443D',
      primaryInk: '#FFF9F5',
      secondary: '#C98291',
      accent: '#C98291',
      accentInk: '#FFFFFF',
      canvas: '#FFF9F5',
      surface: '#FFFFFF',
      surfaceAlt: '#F9ECEE',
      ink: '#59443D',
      bodyInk: '#6B554E',
      mutedInk: '#8A736B',
      border: '#EDD4D9',
      isDarkCanvas: false,
      navBg: '#FFF9F5',
      navInk: '#59443D',
      navMuted: '#8A736B',
      navBorder: '#F4DDE2',
      footerBg: '#59443D',
      footerInk: '#FFF9F5',
      footerMuted: '#E9D6D2',
      footerBorder: '#70574F',
      checkoutBannerBg: '#59443D',
      checkoutBannerInk: '#FFF9F5',
      starColor: '#C98291',
    },
    typography: {
      headingFont: "'Cormorant Garamond', 'Playfair Display', serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.1em',
      wordmarkUppercase: false,
    },
    shape: {
      cardRadius: '1.25rem',
      buttonRadius: '9999px',
      cardStyle: 'tinted-panel',
    },
    layouts: {
      about: 'centered-manifesto',
      offers: 'three-column',
      process: 'numbered-timeline',
      gallery: 'editorial-stagger',
      reviews: 'editorial-quotes',
      footer: 'editorial-4col',
    },
  },

  // 06. Furniture Store — KAYU Living
  'furniture': {
    slug: 'furniture',
    demoNumber: 6,
    businessName: 'KAYU Living',
    industryCategory: 'Furniture Store',
    character: 'Scandinavian, modern interior, timeless',
    wordmarkStyle: 'editorial-serif',
    palette: {
      specSwatches: ['#F7F5F0', '#DCCDBA', '#80634C', '#9BA58A', '#42382F'],
      primary: '#42382F',
      primaryInk: '#F7F5F0',
      secondary: '#80634C',
      accent: '#80634C',
      accentInk: '#FFFFFF',
      canvas: '#F7F5F0',
      surface: '#FFFFFF',
      surfaceAlt: '#EFE9DF',
      ink: '#42382F',
      bodyInk: '#5B5046',
      mutedInk: '#776A5E',
      border: '#DCCDBA',
      isDarkCanvas: false,
      navBg: '#F7F5F0',
      navInk: '#42382F',
      navMuted: '#776A5E',
      navBorder: '#DCCDBA',
      footerBg: '#42382F',
      footerInk: '#F7F5F0',
      footerMuted: '#D6C8B8',
      footerBorder: '#5A4D41',
      checkoutBannerBg: '#42382F',
      checkoutBannerInk: '#F7F5F0',
      starColor: '#80634C',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.08em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.5rem',
      buttonRadius: '0.375rem',
      cardStyle: 'hairline-flat',
    },
    layouts: {
      about: 'split-editorial',
      offers: 'horizontal-bands',
      process: 'two-by-two-cards',
      gallery: 'bento-feature',
      reviews: 'summary-top-strip',
      footer: 'warm-showcase',
    },
  },

  // =========================================================================
  // 2. AUTOMOTIVE & WORKSHOP (2 DEMOS)
  // =========================================================================

  // 07. Automotive Workshop — AutoSpeed Garage
  'bengkel': {
    slug: 'bengkel',
    demoNumber: 7,
    businessName: 'AutoSpeed Garage',
    industryCategory: 'Automotive Workshop',
    character: 'Professional automotive engineering, powerful, technical',
    wordmarkStyle: 'athletic-condensed',
    palette: {
      specSwatches: ['#D72638', '#252A30', '#454C54', '#FFFFFF', '#C7CDD3'],
      primary: '#D72638',
      primaryInk: '#FFFFFF',
      secondary: '#454C54',
      accent: '#D72638',
      accentInk: '#FFFFFF',
      canvas: '#252A30',
      surface: '#2E343B',
      surfaceAlt: '#1E2227',
      ink: '#FFFFFF',
      bodyInk: '#E2E6EA',
      mutedInk: '#B8C0C8',
      border: '#454C54',
      isDarkCanvas: true,
      navBg: '#1D2126',
      navInk: '#FFFFFF',
      navMuted: '#C7CDD3',
      navBorder: '#454C54',
      footerBg: '#171A1F',
      footerInk: '#FFFFFF',
      footerMuted: '#B8C0C8',
      footerBorder: '#353B42',
      checkoutBannerBg: '#252A30',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#D72638',
    },
    typography: {
      headingFont: "'Oswald', 'Outfit', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.07em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.5rem',
      buttonRadius: '0.375rem',
      cardStyle: 'dark-framed',
    },
    layouts: {
      about: 'asymmetric-card',
      offers: 'three-column',
      process: 'four-column-grid',
      gallery: 'four-grid',
      reviews: 'summary-left',
      footer: 'dark-enterprise',
    },
  },

  // 08. Car Detailing & Car Wash — GlossPro Auto Care
  'detailing': {
    slug: 'detailing',
    demoNumber: 8,
    businessName: 'GlossPro Auto Care',
    industryCategory: 'Car Detailing & Car Wash',
    character: 'Premium automotive care, glossy, clean',
    wordmarkStyle: 'tech-geometric',
    palette: {
      specSwatches: ['#101C2C', '#BFC7D0', '#DFF4FA', '#27B6C8', '#FFFFFF'],
      primary: '#27B6C8',
      primaryInk: '#101C2C',
      secondary: '#101C2C',
      accent: '#27B6C8',
      accentInk: '#101C2C',
      canvas: '#101C2C',
      surface: '#16263B',
      surfaceAlt: '#0C1522',
      ink: '#FFFFFF',
      bodyInk: '#DFF4FA',
      mutedInk: '#BFC7D0',
      border: '#253952',
      isDarkCanvas: true,
      navBg: '#0D1724',
      navInk: '#FFFFFF',
      navMuted: '#BFC7D0',
      navBorder: '#21344D',
      footerBg: '#09111B',
      footerInk: '#FFFFFF',
      footerMuted: '#BFC7D0',
      footerBorder: '#1E2F45',
      checkoutBannerBg: '#101C2C',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#27B6C8',
    },
    typography: {
      headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.06em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.875rem',
      buttonRadius: '0.5rem',
      cardStyle: 'dark-framed',
    },
    layouts: {
      about: 'metrics-top',
      offers: 'featured-lead',
      process: 'numbered-timeline',
      gallery: 'bento-feature',
      reviews: 'summary-top-strip',
      footer: 'split-brand-grid',
    },
  },

  // =========================================================================
  // 3. TRANSPORTATION & RENTAL (2 DEMOS)
  // =========================================================================

  // 09. Car Rental — DRIVEON Rent
  'rental-mobil': {
    slug: 'rental-mobil',
    demoNumber: 9,
    businessName: 'DRIVEON Rent',
    industryCategory: 'Car Rental',
    character: 'Modern mobility, trustworthy, premium',
    wordmarkStyle: 'tech-geometric',
    palette: {
      specSwatches: ['#14213D', '#2563EB', '#D8DEE8', '#FFFFFF', '#D6AA55'],
      primary: '#14213D',
      primaryInk: '#FFFFFF',
      secondary: '#2563EB',
      accent: '#2563EB',
      accentInk: '#FFFFFF',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F3F6FA',
      ink: '#14213D',
      bodyInk: '#334155',
      mutedInk: '#5B697D',
      border: '#D8DEE8',
      isDarkCanvas: false,
      navBg: '#14213D',
      navInk: '#FFFFFF',
      navMuted: '#D8DEE8',
      navBorder: '#24355C',
      footerBg: '#14213D',
      footerInk: '#FFFFFF',
      footerMuted: '#C5D0E0',
      footerBorder: '#233459',
      checkoutBannerBg: '#14213D',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#D6AA55',
    },
    typography: {
      headingFont: "'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.05em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.875rem',
      buttonRadius: '0.5rem',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'split-editorial',
      offers: 'three-column',
      process: 'four-column-grid',
      gallery: 'four-grid',
      reviews: 'summary-left',
      footer: 'split-brand-grid',
    },
  },

  // 10. Airport Transfer & Chauffeur — PRIME Transfer
  'airport-transfer': {
    slug: 'airport-transfer',
    demoNumber: 10,
    businessName: 'PRIME Transfer',
    industryCategory: 'Airport Transfer & Chauffeur',
    character: 'Executive mobility, exclusive, luxury transportation',
    wordmarkStyle: 'luxury-tracked',
    palette: {
      specSwatches: ['#111827', '#C6A76B', '#F8F5EF', '#64748B', '#FFFFFF'],
      primary: '#C6A76B',
      primaryInk: '#111827',
      secondary: '#111827',
      accent: '#C6A76B',
      accentInk: '#111827',
      canvas: '#111827',
      surface: '#1A2233',
      surfaceAlt: '#0D131F',
      ink: '#F8F5EF',
      bodyInk: '#E2DDD4',
      mutedInk: '#A3AEBF',
      border: '#2A3548',
      isDarkCanvas: true,
      navBg: '#111827',
      navInk: '#F8F5EF',
      navMuted: '#C6A76B',
      navBorder: '#273144',
      footerBg: '#0B101B',
      footerInk: '#F8F5EF',
      footerMuted: '#A3AEBF',
      footerBorder: '#20293A',
      checkoutBannerBg: '#111827',
      checkoutBannerInk: '#F8F5EF',
      starColor: '#C6A76B',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.14em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.375rem',
      buttonRadius: '0.375rem',
      cardStyle: 'dark-framed',
    },
    layouts: {
      about: 'centered-manifesto',
      offers: 'horizontal-bands',
      process: 'numbered-timeline',
      gallery: 'editorial-stagger',
      reviews: 'editorial-quotes',
      footer: 'dark-enterprise',
    },
  },

  // =========================================================================
  // 4. HOTEL & HOSPITALITY (2 DEMOS)
  // =========================================================================

  // 11. Hotel & Resort — GRAND ARUNA Resort
  'hotel-resort': {
    slug: 'hotel-resort',
    demoNumber: 11,
    businessName: 'GRAND ARUNA Resort',
    industryCategory: 'Hotel & Resort',
    character: 'Soft luxury, hospitality, elegant, calming',
    wordmarkStyle: 'luxury-tracked',
    palette: {
      specSwatches: ['#E8D8B8', '#FAF7F0', '#A6AA91', '#9B8B7A', '#454C3B'],
      primary: '#454C3B',
      primaryInk: '#FAF7F0',
      secondary: '#9B8B7A',
      accent: '#8E7B67',
      accentInk: '#FFFFFF',
      canvas: '#FAF7F0',
      surface: '#FFFFFF',
      surfaceAlt: '#F3ECDE',
      ink: '#454C3B',
      bodyInk: '#595F4F',
      mutedInk: '#776D62',
      border: '#E2D4B8',
      isDarkCanvas: false,
      navBg: '#FAF7F0',
      navInk: '#454C3B',
      navMuted: '#776D62',
      navBorder: '#E8D8B8',
      footerBg: '#454C3B',
      footerInk: '#FAF7F0',
      footerMuted: '#D6D4C4',
      footerBorder: '#5A624E',
      checkoutBannerBg: '#454C3B',
      checkoutBannerInk: '#FAF7F0',
      starColor: '#9B8B7A',
    },
    typography: {
      headingFont: "'Cormorant Garamond', 'Playfair Display', serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.16em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.5rem',
      buttonRadius: '0.25rem',
      cardStyle: 'hairline-flat',
    },
    layouts: {
      about: 'centered-manifesto',
      offers: 'featured-lead',
      process: 'numbered-timeline',
      gallery: 'bento-feature',
      reviews: 'editorial-quotes',
      footer: 'editorial-4col',
    },
  },

  // 12. Villa & Homestay — VILLA NATURE
  'villa-homestay': {
    slug: 'villa-homestay',
    demoNumber: 12,
    businessName: 'VILLA NATURE',
    industryCategory: 'Villa & Homestay',
    character: 'Tropical luxury, natural, relaxing',
    wordmarkStyle: 'editorial-serif',
    palette: {
      specSwatches: ['#426B56', '#E8D8BC', '#FAF7F0', '#B97858', '#263F35'],
      primary: '#263F35',
      primaryInk: '#FAF7F0',
      secondary: '#426B56',
      accent: '#B97858',
      accentInk: '#FFFFFF',
      canvas: '#FAF7F0',
      surface: '#FFFFFF',
      surfaceAlt: '#F2EAD9',
      ink: '#263F35',
      bodyInk: '#3D574C',
      mutedInk: '#63756C',
      border: '#E2D3B8',
      isDarkCanvas: false,
      navBg: '#263F35',
      navInk: '#FAF7F0',
      navMuted: '#E8D8BC',
      navBorder: '#355547',
      footerBg: '#263F35',
      footerInk: '#FAF7F0',
      footerMuted: '#D2DFD7',
      footerBorder: '#37584A',
      checkoutBannerBg: '#263F35',
      checkoutBannerInk: '#FAF7F0',
      starColor: '#B97858',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.1em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '1rem',
      buttonRadius: '9999px',
      cardStyle: 'tinted-panel',
    },
    layouts: {
      about: 'split-editorial',
      offers: 'three-column',
      process: 'two-by-two-cards',
      gallery: 'editorial-stagger',
      reviews: 'summary-left',
      footer: 'warm-showcase',
    },
  },

  // =========================================================================
  // 5. FOOD & BEVERAGE (2 DEMOS)
  // =========================================================================

  // 13. Restaurant — Nusantara Bistro
  'restoran': {
    slug: 'restoran',
    demoNumber: 13,
    businessName: 'Nusantara Bistro',
    industryCategory: 'Restaurant',
    character: 'Appetite-driven, warm, delicious, premium dining',
    wordmarkStyle: 'editorial-serif',
    palette: {
      specSwatches: ['#C83E32', '#FFF2DC', '#687348', '#D98236', '#38251D'],
      primary: '#C83E32',
      primaryInk: '#FFFFFF',
      secondary: '#38251D',
      accent: '#D98236',
      accentInk: '#FFFFFF',
      canvas: '#FFF9EF',
      surface: '#FFFFFF',
      surfaceAlt: '#FFF2DC',
      ink: '#38251D',
      bodyInk: '#543C31',
      mutedInk: '#785B4D',
      border: '#EDD7B9',
      isDarkCanvas: false,
      navBg: '#38251D',
      navInk: '#FFF2DC',
      navMuted: '#E6C8A3',
      navBorder: '#52372B',
      footerBg: '#38251D',
      footerInk: '#FFF2DC',
      footerMuted: '#DFC5A7',
      footerBorder: '#52372B',
      checkoutBannerBg: '#38251D',
      checkoutBannerInk: '#FFF2DC',
      starColor: '#D98236',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.04em',
      wordmarkUppercase: false,
    },
    shape: {
      cardRadius: '0.875rem',
      buttonRadius: '0.5rem',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'asymmetric-card',
      offers: 'featured-lead',
      process: 'four-column-grid',
      gallery: 'bento-feature',
      reviews: 'editorial-quotes',
      footer: 'editorial-4col',
    },
  },

  // 14. Coffee Shop — Kopi Seduh Jiwa
  'kafe': {
    slug: 'kafe',
    demoNumber: 14,
    businessName: 'Kopi Seduh Jiwa',
    industryCategory: 'Coffee Shop',
    character: 'Artisan coffee, warm, cozy, modern cafe',
    wordmarkStyle: 'editorial-serif',
    palette: {
      specSwatches: ['#38251D', '#76533C', '#C9A982', '#F5EBDD', '#87917A'],
      primary: '#38251D',
      primaryInk: '#F5EBDD',
      secondary: '#76533C',
      accent: '#76533C',
      accentInk: '#FFFFFF',
      canvas: '#F5EBDD',
      surface: '#FCF8F2',
      surfaceAlt: '#ECE0CF',
      ink: '#38251D',
      bodyInk: '#533D32',
      mutedInk: '#755B4C',
      border: '#D9C3A8',
      isDarkCanvas: false,
      navBg: '#38251D',
      navInk: '#F5EBDD',
      navMuted: '#C9A982',
      navBorder: '#4E352A',
      footerBg: '#38251D',
      footerInk: '#F5EBDD',
      footerMuted: '#C9A982',
      footerBorder: '#50372B',
      checkoutBannerBg: '#38251D',
      checkoutBannerInk: '#F5EBDD',
      starColor: '#76533C',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.03em',
      wordmarkUppercase: false,
    },
    shape: {
      cardRadius: '1rem',
      buttonRadius: '9999px',
      cardStyle: 'tinted-panel',
    },
    layouts: {
      about: 'split-editorial',
      offers: 'horizontal-bands',
      process: 'two-by-two-cards',
      gallery: 'four-grid',
      reviews: 'summary-top-strip',
      footer: 'warm-showcase',
    },
  },

  // =========================================================================
  // 6. TRAVEL & TOURISM (2 DEMOS)
  // =========================================================================

  // 15. Travel Agency & Tour Packages — EXPLORE Indonesia
  'travel-agency': {
    slug: 'travel-agency',
    demoNumber: 15,
    businessName: 'EXPLORE Indonesia',
    industryCategory: 'Travel Agency & Tour Packages',
    character: 'Luxury travel, premium experience, international tourism',
    wordmarkStyle: 'luxury-tracked',
    palette: {
      specSwatches: ['#10243A', '#C6A66B', '#F8F5EF', '#547D91', '#242B32'],
      primary: '#10243A',
      primaryInk: '#F8F5EF',
      secondary: '#547D91',
      accent: '#A9874B',
      accentInk: '#FFFFFF',
      canvas: '#F8F5EF',
      surface: '#FFFFFF',
      surfaceAlt: '#EFEAE0',
      ink: '#10243A',
      bodyInk: '#2E3A47',
      mutedInk: '#546677',
      border: '#DED6C7',
      isDarkCanvas: false,
      navBg: '#10243A',
      navInk: '#F8F5EF',
      navMuted: '#C6A66B',
      navBorder: '#1E3A58',
      footerBg: '#10243A',
      footerInk: '#F8F5EF',
      footerMuted: '#B8C6D4',
      footerBorder: '#1E3A58',
      checkoutBannerBg: '#10243A',
      checkoutBannerInk: '#F8F5EF',
      starColor: '#C6A66B',
    },
    typography: {
      headingFont: "'Cormorant Garamond', 'Playfair Display', serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.12em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.75rem',
      buttonRadius: '0.375rem',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'metrics-top',
      offers: 'featured-lead',
      process: 'numbered-timeline',
      gallery: 'bento-feature',
      reviews: 'editorial-quotes',
      footer: 'split-brand-grid',
    },
  },

  // 16. Adventure & Outdoor — ADVENTURE X
  'adventure-tour': {
    slug: 'adventure-tour',
    demoNumber: 16,
    businessName: 'ADVENTURE X',
    industryCategory: 'Adventure & Outdoor',
    character: 'Adventurous, natural, energetic, exploration',
    wordmarkStyle: 'athletic-condensed',
    palette: {
      specSwatches: ['#244D3A', '#8A5A3B', '#E7D8B8', '#D97735', '#F8F6EF'],
      primary: '#244D3A',
      primaryInk: '#F8F6EF',
      secondary: '#8A5A3B',
      accent: '#D97735',
      accentInk: '#FFFFFF',
      canvas: '#F8F6EF',
      surface: '#FFFFFF',
      surfaceAlt: '#EFE7D6',
      ink: '#1E3B2D',
      bodyInk: '#3B4F44',
      mutedInk: '#636E64',
      border: '#DDD0B5',
      isDarkCanvas: false,
      navBg: '#244D3A',
      navInk: '#F8F6EF',
      navMuted: '#E7D8B8',
      navBorder: '#34664F',
      footerBg: '#1B3A2C',
      footerInk: '#F8F6EF',
      footerMuted: '#D6CEBA',
      footerBorder: '#2C5944',
      checkoutBannerBg: '#244D3A',
      checkoutBannerInk: '#F8F6EF',
      starColor: '#D97735',
    },
    typography: {
      headingFont: "'Oswald', 'Outfit', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.09em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.625rem',
      buttonRadius: '0.375rem',
      cardStyle: 'hairline-flat',
    },
    layouts: {
      about: 'asymmetric-card',
      offers: 'three-column',
      process: 'four-column-grid',
      gallery: 'editorial-stagger',
      reviews: 'summary-left',
      footer: 'dark-enterprise',
    },
  },

  // =========================================================================
  // 7. PROPERTY & REAL ESTATE (2 DEMOS)
  // =========================================================================

  // 17. Property Marketplace — Grand Horizon Property
  'properti': {
    slug: 'properti',
    demoNumber: 17,
    businessName: 'Grand Horizon Property',
    industryCategory: 'Property Marketplace',
    character: 'Modern property platform, trustworthy, sophisticated',
    wordmarkStyle: 'tech-geometric',
    palette: {
      specSwatches: ['#172B4D', '#3B82F6', '#FFFFFF', '#E7ECF2', '#C4A46A'],
      primary: '#172B4D',
      primaryInk: '#FFFFFF',
      secondary: '#3B82F6',
      accent: '#3B82F6',
      accentInk: '#FFFFFF',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F3F6FA',
      ink: '#172B4D',
      bodyInk: '#364A69',
      mutedInk: '#5E6F88',
      border: '#DCE3EC',
      isDarkCanvas: false,
      navBg: '#172B4D',
      navInk: '#FFFFFF',
      navMuted: '#D6E0EE',
      navBorder: '#263F6B',
      footerBg: '#172B4D',
      footerInk: '#FFFFFF',
      footerMuted: '#BFCBE0',
      footerBorder: '#243C66',
      checkoutBannerBg: '#172B4D',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#C4A46A',
    },
    typography: {
      headingFont: "'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.02em',
      wordmarkUppercase: false,
    },
    shape: {
      cardRadius: '0.875rem',
      buttonRadius: '0.5rem',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'split-editorial',
      offers: 'horizontal-bands',
      process: 'four-column-grid',
      gallery: 'four-grid',
      reviews: 'summary-top-strip',
      footer: 'split-brand-grid',
    },
  },

  // 18. Property Developer — HORIZON Residence
  'developer-properti': {
    slug: 'developer-properti',
    demoNumber: 18,
    businessName: 'HORIZON Residence',
    industryCategory: 'Property Developer',
    character: 'Architectural luxury, corporate, exclusive',
    wordmarkStyle: 'luxury-tracked',
    palette: {
      specSwatches: ['#252525', '#F7F5F0', '#A77C50', '#B7B1A8', '#473B31'],
      primary: '#252525',
      primaryInk: '#F7F5F0',
      secondary: '#473B31',
      accent: '#A77C50',
      accentInk: '#FFFFFF',
      canvas: '#F7F5F0',
      surface: '#FFFFFF',
      surfaceAlt: '#EFECE6',
      ink: '#252525',
      bodyInk: '#473B31',
      mutedInk: '#736A61',
      border: '#D8D2C8',
      isDarkCanvas: false,
      navBg: '#252525',
      navInk: '#F7F5F0',
      navMuted: '#C7BFB5',
      navBorder: '#3C3936',
      footerBg: '#252525',
      footerInk: '#F7F5F0',
      footerMuted: '#B7B1A8',
      footerBorder: '#3D3732',
      checkoutBannerBg: '#252525',
      checkoutBannerInk: '#F7F5F0',
      starColor: '#A77C50',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.14em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.25rem',
      buttonRadius: '0.25rem',
      cardStyle: 'hairline-flat',
    },
    layouts: {
      about: 'centered-manifesto',
      offers: 'featured-lead',
      process: 'numbered-timeline',
      gallery: 'bento-feature',
      reviews: 'editorial-quotes',
      footer: 'dark-enterprise',
    },
  },

  // =========================================================================
  // 8. HEALTH & WELLNESS (2 DEMOS)
  // =========================================================================

  // 19. Medical Clinic — MEDICARE Clinic
  'klinik-medis': {
    slug: 'klinik-medis',
    demoNumber: 19,
    businessName: 'MEDICARE Clinic',
    industryCategory: 'Medical Clinic',
    character: 'Clinical trust, clean, professional, reassuring',
    wordmarkStyle: 'clinical-clean',
    palette: {
      specSwatches: ['#247BA0', '#DCEFF7', '#FFFFFF', '#CDE9DF', '#17324D'],
      primary: '#247BA0',
      primaryInk: '#FFFFFF',
      secondary: '#17324D',
      accent: '#247BA0',
      accentInk: '#FFFFFF',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F0F8FC',
      ink: '#17324D',
      bodyInk: '#35506B',
      mutedInk: '#56708A',
      border: '#CDE4EE',
      isDarkCanvas: false,
      navBg: '#FFFFFF',
      navInk: '#17324D',
      navMuted: '#506C86',
      navBorder: '#DCEFF7',
      footerBg: '#17324D',
      footerInk: '#FFFFFF',
      footerMuted: '#C4DFEC',
      footerBorder: '#244A6E',
      checkoutBannerBg: '#17324D',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#247BA0',
    },
    typography: {
      headingFont: "'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.03em',
      wordmarkUppercase: false,
    },
    shape: {
      cardRadius: '1rem',
      buttonRadius: '0.625rem',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'metrics-top',
      offers: 'three-column',
      process: 'four-column-grid',
      gallery: 'four-grid',
      reviews: 'summary-left',
      footer: 'split-brand-grid',
    },
  },

  // 20. Dental Clinic — DENTALUX
  'klinik-gigi': {
    slug: 'klinik-gigi',
    demoNumber: 20,
    businessName: 'DENTALUX',
    industryCategory: 'Dental Clinic',
    character: 'Clean, bright, friendly, premium healthcare',
    wordmarkStyle: 'clinical-clean',
    palette: {
      specSwatches: ['#43BFC1', '#DDF4F0', '#FFFFFF', '#EFF3F5', '#235B60'],
      primary: '#235B60',
      primaryInk: '#FFFFFF',
      secondary: '#43BFC1',
      accent: '#2A8F92',
      accentInk: '#FFFFFF',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#EEF8F6',
      ink: '#235B60',
      bodyInk: '#3A666A',
      mutedInk: '#5A7F83',
      border: '#D2ECE7',
      isDarkCanvas: false,
      navBg: '#FFFFFF',
      navInk: '#235B60',
      navMuted: '#5A7F83',
      navBorder: '#DDF4F0',
      footerBg: '#235B60',
      footerInk: '#FFFFFF',
      footerMuted: '#C5E8E4',
      footerBorder: '#32767C',
      checkoutBannerBg: '#235B60',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#2A8F92',
    },
    typography: {
      headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.1em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '1.25rem',
      buttonRadius: '9999px',
      cardStyle: 'tinted-panel',
    },
    layouts: {
      about: 'split-editorial',
      offers: 'horizontal-bands',
      process: 'two-by-two-cards',
      gallery: 'editorial-stagger',
      reviews: 'summary-top-strip',
      footer: 'editorial-4col',
    },
  },

  // =========================================================================
  // 9. EDUCATION & LEARNING (2 DEMOS)
  // =========================================================================

  // 21. Online Course & LMS — SKILLUP Academy
  'kursus-online': {
    slug: 'kursus-online',
    demoNumber: 21,
    businessName: 'SKILLUP Academy',
    industryCategory: 'Online Course & LMS',
    character: 'Modern edtech, energetic, innovative',
    wordmarkStyle: 'tech-geometric',
    palette: {
      specSwatches: ['#3157C8', '#7656D6', '#F0EDFF', '#FFFFFF', '#1D2440'],
      primary: '#3157C8',
      primaryInk: '#FFFFFF',
      secondary: '#7656D6',
      accent: '#7656D6',
      accentInk: '#FFFFFF',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F0EDFF',
      ink: '#1D2440',
      bodyInk: '#3A4261',
      mutedInk: '#5F6887',
      border: '#DDD6FE',
      isDarkCanvas: false,
      navBg: '#1D2440',
      navInk: '#FFFFFF',
      navMuted: '#D6D2F7',
      navBorder: '#2D365E',
      footerBg: '#1D2440',
      footerInk: '#FFFFFF',
      footerMuted: '#C7C3EA',
      footerBorder: '#2F3963',
      checkoutBannerBg: '#1D2440',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#7656D6',
    },
    typography: {
      headingFont: "'Outfit', 'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.03em',
      wordmarkUppercase: false,
    },
    shape: {
      cardRadius: '1rem',
      buttonRadius: '0.625rem',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'asymmetric-card',
      offers: 'featured-lead',
      process: 'four-column-grid',
      gallery: 'bento-feature',
      reviews: 'summary-left',
      footer: 'dark-enterprise',
    },
  },

  // 22. Training & Language Center — GLOBAL Learning
  'kursus-bahasa': {
    slug: 'kursus-bahasa',
    demoNumber: 22,
    businessName: 'GLOBAL Learning',
    industryCategory: 'Training & Language Center',
    character: 'Educational, friendly, professional',
    wordmarkStyle: 'organic-humanist',
    palette: {
      specSwatches: ['#1E4E8C', '#79BCE8', '#F2C94C', '#FFFFFF', '#F3F6F9'],
      primary: '#1E4E8C',
      primaryInk: '#FFFFFF',
      secondary: '#79BCE8',
      accent: '#D4A517',
      accentInk: '#1E4E8C',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F3F6F9',
      ink: '#1E4E8C',
      bodyInk: '#334E6E',
      mutedInk: '#59718C',
      border: '#D5E2EE',
      isDarkCanvas: false,
      navBg: '#1E4E8C',
      navInk: '#FFFFFF',
      navMuted: '#CFE6F7',
      navBorder: '#2D62A8',
      footerBg: '#1E4E8C',
      footerInk: '#FFFFFF',
      footerMuted: '#C9DDF2',
      footerBorder: '#2F63A8',
      checkoutBannerBg: '#1E4E8C',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#D4A517',
    },
    typography: {
      headingFont: "'Plus Jakarta Sans', sans-serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.03em',
      wordmarkUppercase: false,
    },
    shape: {
      cardRadius: '1rem',
      buttonRadius: '9999px',
      cardStyle: 'elevated-soft',
    },
    layouts: {
      about: 'metrics-top',
      offers: 'three-column',
      process: 'two-by-two-cards',
      gallery: 'four-grid',
      reviews: 'summary-top-strip',
      footer: 'split-brand-grid',
    },
  },

  // =========================================================================
  // 10. EVENT & VENUE (2 DEMOS)
  // =========================================================================

  // 23. Wedding Organizer — EVERAFTER Wedding
  'wedding-organizer': {
    slug: 'wedding-organizer',
    demoNumber: 23,
    businessName: 'EVERAFTER Wedding',
    industryCategory: 'Wedding Organizer',
    character: 'Romantic luxury, elegant, timeless',
    wordmarkStyle: 'luxury-tracked',
    palette: {
      specSwatches: ['#D6A6A6', '#E6D2AE', '#FFF9F3', '#A77B83', '#4D3D3A'],
      primary: '#4D3D3A',
      primaryInk: '#FFF9F3',
      secondary: '#A77B83',
      accent: '#A77B83',
      accentInk: '#FFFFFF',
      canvas: '#FFF9F3',
      surface: '#FFFFFF',
      surfaceAlt: '#F7EFE7',
      ink: '#4D3D3A',
      bodyInk: '#63514D',
      mutedInk: '#85706C',
      border: '#E6D2AE',
      isDarkCanvas: false,
      navBg: '#FFF9F3',
      navInk: '#4D3D3A',
      navMuted: '#85706C',
      navBorder: '#E8D6C3',
      footerBg: '#4D3D3A',
      footerInk: '#FFF9F3',
      footerMuted: '#E6D2AE',
      footerBorder: '#66524E',
      checkoutBannerBg: '#4D3D3A',
      checkoutBannerInk: '#FFF9F3',
      starColor: '#A77B83',
    },
    typography: {
      headingFont: "'Cormorant Garamond', 'Playfair Display', serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.14em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.5rem',
      buttonRadius: '0.25rem',
      cardStyle: 'tinted-panel',
    },
    layouts: {
      about: 'centered-manifesto',
      offers: 'horizontal-bands',
      process: 'numbered-timeline',
      gallery: 'editorial-stagger',
      reviews: 'editorial-quotes',
      footer: 'editorial-4col',
    },
  },

  // 24. Event Venue & Meeting Space — GRAND HALL
  'event-venue': {
    slug: 'event-venue',
    demoNumber: 24,
    businessName: 'GRAND HALL',
    industryCategory: 'Event Venue & Meeting Space',
    character: 'Modern corporate, sophisticated, professional',
    wordmarkStyle: 'luxury-tracked',
    palette: {
      specSwatches: ['#17243A', '#58728A', '#D8E0E8', '#FFFFFF', '#B8794C'],
      primary: '#17243A',
      primaryInk: '#FFFFFF',
      secondary: '#58728A',
      accent: '#B8794C',
      accentInk: '#FFFFFF',
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      surfaceAlt: '#F1F5F8',
      ink: '#17243A',
      bodyInk: '#35485E',
      mutedInk: '#58728A',
      border: '#D8E0E8',
      isDarkCanvas: false,
      navBg: '#17243A',
      navInk: '#FFFFFF',
      navMuted: '#D8E0E8',
      navBorder: '#273957',
      footerBg: '#17243A',
      footerInk: '#FFFFFF',
      footerMuted: '#C5D2DF',
      footerBorder: '#283B5A',
      checkoutBannerBg: '#17243A',
      checkoutBannerInk: '#FFFFFF',
      starColor: '#B8794C',
    },
    typography: {
      headingFont: "'Playfair Display', Georgia, serif",
      bodyFont: "'DM Sans', sans-serif",
      wordmarkTracking: '0.14em',
      wordmarkUppercase: true,
    },
    shape: {
      cardRadius: '0.5rem',
      buttonRadius: '0.375rem',
      cardStyle: 'hairline-flat',
    },
    layouts: {
      about: 'asymmetric-card',
      offers: 'featured-lead',
      process: 'four-column-grid',
      gallery: 'bento-feature',
      reviews: 'summary-left',
      footer: 'dark-enterprise',
    },
  },
};

export function getIndustryBrand(slug: string): IndustryBrandConfig {
  return INDUSTRY_BRAND_CONFIG[slug] || INDUSTRY_BRAND_CONFIG['toko-baju'];
}

/**
 * Generates isolated CSS custom properties scoped strictly to a single demo root element,
 * preventing any style leakage between demos or into the Smart Tech main application.
 */
export function buildScopedBrandCssVars(brand: IndustryBrandConfig): React.CSSProperties {
  return {
    ['--demo-primary' as string]: brand.palette.primary,
    ['--demo-primary-ink' as string]: brand.palette.primaryInk,
    ['--demo-secondary' as string]: brand.palette.secondary,
    ['--demo-accent' as string]: brand.palette.accent,
    ['--demo-accent-ink' as string]: brand.palette.accentInk,
    ['--demo-canvas' as string]: brand.palette.canvas,
    ['--demo-surface' as string]: brand.palette.surface,
    ['--demo-surface-alt' as string]: brand.palette.surfaceAlt,
    ['--demo-ink' as string]: brand.palette.ink,
    ['--demo-body-ink' as string]: brand.palette.bodyInk,
    ['--demo-muted-ink' as string]: brand.palette.mutedInk,
    ['--demo-border' as string]: brand.palette.border,
    ['--demo-footer-bg' as string]: brand.palette.footerBg,
    ['--demo-footer-ink' as string]: brand.palette.footerInk,
    ['--demo-heading-font' as string]: brand.typography.headingFont,
    ['--demo-body-font' as string]: brand.typography.bodyFont,
    ['--demo-radius-card' as string]: brand.shape.cardRadius,
    ['--demo-radius-btn' as string]: brand.shape.buttonRadius,
  };
}
