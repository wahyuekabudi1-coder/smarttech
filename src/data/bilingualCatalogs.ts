import type { Language } from '../i18n';
import type {
  CommercialTermItem,
  DigitalMarketingPackageConfig,
  MobileAppPackageConfig,
  MobileOptionalService,
  MobileProcessStep,
  PricingComparisonRow,
  PricingPackageConfig,
  SolutionGuideItem,
} from './pricingPackages';
import {
  COMMERCIAL_TERMS,
  GOOGLE_ADS_INVESTMENT_GUIDE,
  MOBILE_APP_OPTIONAL_SERVICES,
  MOBILE_APP_OPTIONAL_SERVICES_NOTE,
  MOBILE_APP_PLATFORM_NOTE,
  MOBILE_APP_PROCESS_STEPS,
  MOBILE_APP_THIRD_PARTY_COSTS,
  PRICING_COMPARISON_ROWS,
  SOLUTION_GUIDE_ITEMS,
} from './pricingPackages';
import type {
  FaqItem,
  ServiceCatalogItem,
  ServiceCategorySeoDetail,
  ServiceLineCategory,
} from './servicesCatalog';
import {
  DIGITAL_MARKETING_FAQ,
  DIGITAL_MARKETING_HEADER,
  MOBILE_APPLICATION_FAQ,
  MOBILE_APPLICATION_HEADER,
  SERVICE_CATEGORY_SEO_DETAILS,
  WEBSITE_DEVELOPMENT_FAQ,
  WEBSITE_DEVELOPMENT_HEADER,
} from './servicesCatalog';
import type { DemoCategoryMeta } from './demoWebsites';
import type { MobileAppShowcaseItem } from './mobileDemos';

// ============================================================================
// WEBSITE DEVELOPMENT PRICING (ID & EN)
// ============================================================================
const WEB_PKG_EN: Record<
  string,
  Partial<
    Pick<
      PricingPackageConfig,
      | 'label'
      | 'priceDisplay'
      | 'description'
      | 'badgeLabel'
      | 'ctaLabel'
      | 'consultationActionLabel'
      | 'timeline'
      | 'idealFor'
      | 'commercialNote'
      | 'highlights'
      | 'allFeatures'
      | 'serviceBoundaries'
      | 'deliverables'
      | 'addOns'
    >
  >
> = {
  essential: {
    label: 'DIGITAL IDENTITY',
    description:
      'A professional business website for SMEs, growing practices, and companies establishing their digital presence.',
    ctaLabel: 'Get Started',
    consultationActionLabel: 'Get Started',
    timeline: '5 – 7 Business Days',
    idealFor:
      'SMEs, small businesses, independent professionals, and growing brands building a credible online presence.',
    highlights: [
      'Up to 5 custom website pages',
      'Responsive design across desktop, tablet, and mobile',
      'Visual layout tailored to your brand identity',
      'Home, About, Services, Contact & supporting pages',
      'WhatsApp integration, contact form & Google Maps',
      'Foundational On-Page SEO, SSL, deployment & 2 revisions',
    ],
    allFeatures: [
      'Up to 5 website pages',
      'Responsive design for desktop, tablet, and mobile',
      'Brand-aligned visual styling',
      'Home, About, Services, Contact, and supporting page',
      'WhatsApp integration',
      'Contact inquiry form',
      'Foundational On-Page SEO',
      'Google Maps embed if needed',
      'SSL certificate and deployment setup',
      '2 design revision rounds',
    ],
    serviceBoundaries: [
      'Up to 5 informational pages (does not include a full CMS, blog engine, or custom database)',
      'Does not include e-commerce checkout, automated booking workflows, or user authentication',
      'Domain and hosting are procured separately so full ownership remains under the client account',
      'Includes 2 design revision rounds during development within the agreed scope',
    ],
    deliverables: [
      'Live business website up to 5 pages with HTTPS/SSL configured',
      'Clean responsive layout verified across desktop, tablet, and mobile devices',
      'Active contact form and WhatsApp integration configured to your needs',
      'Full source code handover (100% client ownership) and initial deployment setup',
    ],
    addOns: [
      { name: 'Additional Content Page', price: 'From Rp450,000 / page' },
      { name: 'Brand-Aligned Professional Copywriting', price: 'From Rp750,000' },
      { name: 'Custom Domain Business Email Setup', price: 'From Rp350,000' },
      { name: 'Scheduled Maintenance & Backup Plan', price: 'From Rp500,000 / mo' },
    ],
  },
  professional: {
    label: 'COMPANY PROFILE & CMS',
    description:
      'A corporate company profile website for organizations that require structured content management and lead capture.',
    ctaLabel: 'Get Started',
    consultationActionLabel: 'Get Started',
    timeline: '10 – 14 Business Days',
    idealFor:
      'Growing companies, clinics, F&B brands, training centers, and service businesses that publish content and capture leads regularly.',
    highlights: [
      'Up to 10 brand-aligned corporate pages',
      'Streamlined CMS or content management dashboard',
      'Structured blog or articles section',
      'Lead capture forms with centralized lead storage',
      'On-Page SEO, Google Analytics & Search Console setup',
      'WhatsApp integration, dashboard training & 3 revisions',
    ],
    allFeatures: [
      'Up to 10 custom pages',
      'Professional brand-aligned visual design',
      'Streamlined CMS / content management dashboard',
      'Blog or articles module',
      'Lead capture forms',
      'Lead inquiry database storage',
      'On-Page SEO optimization',
      'Google Analytics integration',
      'Google Search Console verification',
      'WhatsApp integration',
      'Dashboard administrator training',
      '3 design revision rounds',
    ],
    serviceBoundaries: [
      'Includes a streamlined CMS for website pages, blog articles, and basic lead storage',
      'Does not include complex e-commerce transactions, multi-role admin permissions, or custom external APIs',
      'Domain, hosting, and paid third-party subscriptions are billed separately and transparently',
      'Includes 3 design revision rounds during the approved design stage',
    ],
    deliverables: [
      'Corporate website up to 10 pages designed to match your brand guidelines',
      'Content management dashboard to update pages, articles, and review incoming leads',
      'Verified Google Analytics, Google Search Console, and On-Page SEO configuration',
      'Full source code handover (100% client ownership) plus dashboard training session',
    ],
    addOns: [
      { name: 'Multi-Language Support (ID / EN)', price: 'From Rp1,250,000' },
      { name: 'Corporate Copywriting (5 Pages)', price: 'From Rp1,200,000' },
      { name: 'Simple Appointment Booking Form', price: 'From Rp1,800,000' },
      { name: 'Ongoing Maintenance & Optimization', price: 'From Rp750,000 / mo' },
    ],
  },
  business: {
    label: 'OPERATIONAL BUSINESS WEBSITE',
    description:
      'A full-stack business website equipped with operational features, database architecture, and management tools.',
    badgeLabel: 'MOST POPULAR',
    ctaLabel: 'Discuss Your Project',
    consultationActionLabel: 'Discuss Your Project',
    timeline: '21 – 35 Business Days',
    idealFor:
      'Retailers, restaurants, hotels, workshops, fleet rentals, and service companies requiring ordering, booking, database, and admin management.',
    highlights: [
      'Custom UI/UX design, frontend & backend engineering',
      'Structured database & operational admin dashboard',
      'Product or service catalog management',
      'Booking or ordering workflow tailored to scope',
      'Transaction management & agreed API integrations',
      'Technical SEO, role access, documentation & training',
    ],
    allFeatures: [
      'Custom UI/UX design',
      'Frontend and backend engineering',
      'Relational database setup',
      'Operational admin dashboard',
      'Product or service catalog management',
      'Booking or ordering system aligned with scope',
      'Transaction data management within scope',
      'Agreed third-party API integrations',
      'Technical SEO implementation',
      'Basic user access control',
      'User & admin documentation',
      'Administrator onboarding training',
    ],
    serviceBoundaries: [
      'Covers 1 primary operational workflow (catalog + booking or ordering) with standard role access',
      'External API and payment gateway integrations are delivered according to the agreed technical scope',
      'Cloud/VPS hosting, domain, third-party licenses, and payment gateway transaction fees are billed separately',
      'Revisions follow approved milestone checkpoints defined in the project scope document',
    ],
    deliverables: [
      'Full-stack business website (frontend, backend, database) deployed on client infrastructure',
      'Admin dashboard for managing products/services, orders, and transaction records',
      'Role-based access controls, Technical SEO setup, and agreed API integrations',
      'Full source code (100% ownership), usage documentation & administrator training',
    ],
    addOns: [
      { name: 'Additional Payment Gateway / Shipping API', price: 'From Rp1,800,000' },
      { name: 'Customer Member Portal & Order History', price: 'From Rp2,500,000' },
      { name: 'Automated Transaction Alerts (Email / Webhook)', price: 'From Rp1,800,000' },
      { name: 'Post-Warranty Maintenance & Monitoring', price: 'From Rp1,250,000 / mo' },
    ],
  },
  enterprise: {
    label: 'CUSTOM DIGITAL SYSTEM',
    priceDisplay: 'From Rp25,000,000',
    description:
      'Tailored enterprise web application development for organizations with complex workflows and system integrations.',
    ctaLabel: 'Request Enterprise Proposal',
    consultationActionLabel: 'Request Enterprise Proposal',
    timeline: '35 – 75+ Business Days (Milestone-Based)',
    idealFor:
      'Enterprises, property developers, healthcare networks, LMS institutions, and multi-division organizations requiring custom software.',
    commercialNote: 'Final pricing is determined through requirements analysis and formal quotation.',
    highlights: [
      'Business requirement analysis & system architecture',
      'Custom UI/UX, frontend, backend & database',
      'Multi-user roles, permissions & multi-level admin',
      'Enterprise API & external system integrations',
      'Operational workflows, reporting & analytics',
      'Technical documentation, training & SLA support',
    ],
    allFeatures: [
      'Business requirement discovery & analysis',
      'System architecture & database planning',
      'Custom UI/UX design system',
      'Full-stack frontend and backend development',
      'Structured database and data governance',
      'Multi-user access and granular role permissions',
      'Multi-level administration dashboard',
      'External API and enterprise system integration',
      'Custom operational modules and approval workflows',
      'Executive reporting and analytics dashboard',
      'Comprehensive technical documentation',
      'Team onboarding and user training',
      'Support and maintenance under agreed SLA',
    ],
    serviceBoundaries: [
      'Final quotation depends on business analysis, feature complexity, integrations, and formal FSD/BRD scope',
      'Delivered in structured milestones with formal sign-off at each stage',
      'Dedicated cloud infrastructure, software licenses, and paid third-party services are billed separately',
      'Long-term support and maintenance are governed by a separate Service Level Agreement (SLA)',
    ],
    deliverables: [
      'Business analysis document, system architecture blueprint, and database schema',
      'Full-stack custom web application with multi-user permissions & analytics dashboard',
      'Agreed external API / legacy integrations and QA test verification report',
      'Full source code (100% client ownership), technical documentation, training & SLA option',
    ],
    addOns: [
      { name: 'Security Audit & High-Traffic Load Testing', price: 'From Rp4,500,000' },
      { name: 'Custom ERP / Accounting / Legacy Integration', price: 'By Scope' },
      { name: 'Companion Progressive Web App (PWA)', price: 'By Scope' },
      { name: 'Annual SLA & Dedicated Support Retainer', price: 'Per SLA' },
    ],
  },
};

const WEB_PKG_ID_OVERRIDES: Record<string, Partial<Pick<PricingPackageConfig, 'ctaLabel' | 'consultationActionLabel' | 'badgeLabel'>>> = {
  essential: { ctaLabel: 'Mulai Sekarang', consultationActionLabel: 'Mulai Sekarang' },
  professional: { ctaLabel: 'Mulai Sekarang', consultationActionLabel: 'Mulai Sekarang' },
  business: {
    badgeLabel: 'PALING POPULER',
    ctaLabel: 'Diskusikan Proyek Anda',
    consultationActionLabel: 'Diskusikan Proyek Anda',
  },
  enterprise: {
    ctaLabel: 'Minta Proposal Enterprise',
    consultationActionLabel: 'Minta Proposal Enterprise',
  },
};

export function localizeWebsitePackage(
  pkg: PricingPackageConfig,
  lang: Language
): PricingPackageConfig {
  if (lang === 'id') {
    const ov = WEB_PKG_ID_OVERRIDES[pkg.id];
    return ov ? { ...pkg, ...ov } : pkg;
  }
  const en = WEB_PKG_EN[pkg.id];
  return en ? { ...pkg, ...en } : pkg;
}

export function getLocalizedPricingComparisonRows(lang: Language): PricingComparisonRow[] {
  if (lang === 'id') return PRICING_COMPARISON_ROWS;
  return [
    {
      category: 'Structure & Interface',
      feature: 'Number of Pages',
      essential: 'Up to 5 pages',
      professional: 'Up to 10 pages',
      business: 'Custom per project scope',
      enterprise: 'Enterprise-scale custom',
    },
    {
      category: 'Structure & Interface',
      feature: 'UI/UX & Responsiveness',
      essential: 'Brand-aligned (responsive)',
      professional: 'Professional brand-aligned (responsive)',
      business: 'Custom UI/UX design',
      enterprise: 'Custom UI/UX + architecture blueprint',
    },
    {
      category: 'Content & Management',
      feature: 'Content Management (CMS)',
      essential: 'Not included (static pages)',
      professional: 'Streamlined CMS / content dashboard',
      business: 'Admin dashboard + product/service catalog',
      enterprise: 'Multi-level administration dashboard',
    },
    {
      category: 'Content & Management',
      feature: 'Blog / Articles',
      essential: 'Not included',
      professional: 'Included',
      business: 'Optional per scope',
      enterprise: 'Custom per requirements',
    },
    {
      category: 'Systems & Operations',
      feature: 'Frontend, Backend & Database',
      essential: 'Website frontend',
      professional: 'Frontend + CMS & lead storage',
      business: 'Frontend, backend & database',
      enterprise: 'Full-stack architecture & data governance',
    },
    {
      category: 'Systems & Operations',
      feature: 'Booking, Orders & Transactions',
      essential: 'Not included',
      professional: 'Lead forms & lead database',
      business: 'Booking / ordering & transaction records',
      enterprise: 'Complex operational systems & workflows',
    },
    {
      category: 'Systems & Operations',
      feature: 'User Access Control',
      essential: 'Not included',
      professional: 'Content administrator',
      business: 'Standard role-based access',
      enterprise: 'Multi-user & granular role permissions',
    },
    {
      category: 'Integrations & SEO',
      feature: 'Integrations & APIs',
      essential: 'WhatsApp & Google Maps',
      professional: 'WhatsApp, Google Analytics & Search Console',
      business: 'Agreed third-party API integrations',
      enterprise: 'Enterprise API & external system integrations',
    },
    {
      category: 'Integrations & SEO',
      feature: 'SEO & Analytics',
      essential: 'Basic On-Page SEO + SSL',
      professional: 'On-Page SEO + Analytics & Search Console',
      business: 'Technical SEO',
      enterprise: 'Technical SEO + reporting & analytics dashboard',
    },
    {
      category: 'Delivery & Revisions',
      feature: 'Design Revision Allowance',
      essential: '2 design revisions',
      professional: '3 design revisions',
      business: 'Per agreed project milestones',
      enterprise: 'Per analysis & milestone approvals',
    },
    {
      category: 'Delivery & Revisions',
      feature: 'Documentation, Training & SLA',
      essential: 'Initial deployment configuration',
      professional: 'Dashboard onboarding training',
      business: 'Usage documentation & admin training',
      enterprise: 'Technical docs, training & SLA support',
    },
  ];
}

export function getLocalizedSolutionGuides(lang: Language): SolutionGuideItem[] {
  if (lang === 'id') return SOLUTION_GUIDE_ITEMS;
  return [
    {
      title: 'Company Profile Website',
      recommendedTier: 'Essential · Professional',
      summary:
        'Built to establish corporate credibility, present services clearly, and capture prospective client inquiries. Essential fits concise sites up to 5 pages, while Professional adds a streamlined CMS, blog, and lead database.',
    },
    {
      title: 'Operational Business Website',
      recommendedTier: 'Business',
      summary:
        'Designed for businesses needing more than a brochure site—including product or service catalogs, structured booking or ordering flows, transaction records, database storage, and an admin dashboard.',
    },
    {
      title: 'Custom Web System',
      recommendedTier: 'Business · Enterprise',
      summary:
        'Engineered around your unique operational SOPs with full-stack frontend, backend, relational database, access permissions, and API integrations agreed upfront during planning.',
    },
    {
      title: 'Enterprise Application Development',
      recommendedTier: 'Enterprise',
      summary:
        'Large-scale custom software starting from business analysis and system architecture—featuring multi-role permissions, external integrations, cross-department workflows, analytics dashboards, and SLA support.',
    },
  ];
}

export function getLocalizedCommercialTerms(lang: Language): CommercialTermItem[] {
  if (lang === 'id') return COMMERCIAL_TERMS;
  return [
    {
      title: 'One-Time Development Fee',
      detail:
        'All Website Development package prices are one-time development fees based on the agreed project scope—not recurring website rental charges.',
    },
    {
      title: 'Transparent Domain & Hosting',
      detail:
        'Domain registration and hosting are not automatically bundled in the development fee. You may use your own accounts or have us configure them separately so full ownership remains with your company.',
    },
    {
      title: 'Third-Party Services & Payment Gateways',
      detail:
        'Third-party costs such as paid software licenses, cloud/VPS servers, business email, paid APIs, and payment gateway transaction fees are billed separately by their respective providers.',
    },
    {
      title: 'Out-of-Scope Enhancements',
      detail:
        'Requests for additional modules or features beyond the signed scope are quoted transparently in writing prior to implementation.',
    },
    {
      title: 'Post-Warranty Maintenance & Support',
      detail:
        'Ongoing maintenance, scheduled feature updates, and extended technical support after the warranty period can be arranged through a separate maintenance contract or SLA.',
    },
    {
      title: 'Taxes, Timelines & Revisions',
      detail:
        'Applicable taxes follow prevailing regulations. Project timelines depend on agreed scope and content readiness, and design revisions follow each package allowance.',
    },
  ];
}

// ============================================================================
// MOBILE APPLICATION PRICING (ID & EN)
// ============================================================================
const MOBILE_PKG_EN: Record<
  string,
  Partial<
    Pick<
      MobileAppPackageConfig,
      'priceDisplay' | 'description' | 'features' | 'badgeLabel' | 'ctaLabel' | 'commercialNote' | 'platformPrices'
    >
  >
> = {
  'mobile-starter': {
    description:
      'A custom mobile application for businesses launching on Android with structured backend, database, and essential admin dashboard.',
    features: [
      'Custom mobile application',
      'Up to 10–12 screens',
      'Custom UI/UX design',
      'User registration and login',
      'Backend API and database',
      'Essential admin dashboard',
      'Basic API integration',
      'Application QA testing',
      'Google Play Store publication assistance',
    ],
    ctaLabel: 'Get Started',
  },
  'mobile-professional': {
    description:
      'A structured Android & iOS mobile solution with multi-user roles, push notifications, API integrations, and analytics for growing businesses.',
    features: [
      'Up to 20 screens',
      'Professional UI/UX design',
      'Custom backend and database',
      'Web admin dashboard',
      'Multi-user system',
      'Push notifications',
      'API integration',
      'Basic reporting and analytics',
      'Application QA testing',
      'Google Play Store and Apple App Store publication assistance',
    ],
    ctaLabel: 'Get Started',
  },
  'mobile-enterprise-pro': {
    description:
      'Enterprise-grade Android & iOS mobile architecture featuring multi-role access, payment gateway integration, real-time notifications, and full admin controls.',
    features: [
      'Up to 35 screens',
      'Advanced UI/UX design',
      'Multi-role and multi-level access control',
      'Custom backend architecture',
      'Comprehensive admin dashboard',
      'Payment gateway integration',
      'Real-time notifications',
      'External system integration',
      'Reporting and analytics',
      'Advanced QA and security testing',
      'Store deployment and release management',
    ],
    badgeLabel: 'MOST POPULAR',
    ctaLabel: 'Discuss Your Project',
  },
  'mobile-enterprise-custom': {
    priceDisplay: 'From Rp125,000,000',
    platformPrices: {
      Android: { price: null, display: 'Custom' },
      iOS: { price: null, display: 'Custom' },
      'Android + iOS': { price: 125000000, display: 'From Rp125,000,000' },
    },
    description:
      'Fully tailored mobile application engineering for enterprises requiring multi-branch operations, ERP/CRM integrations, real-time tracking, and advanced security.',
    features: [
      'Fully customized application development',
      'Custom system architecture',
      'Advanced multi-role permission system',
      'Multi-branch operations management',
      'ERP/CRM system integration',
      'Real-time tracking capabilities',
      'Complex transaction workflows',
      'Custom backend infrastructure',
      'Advanced security implementation',
      'Comprehensive technical documentation',
      'Deployment and technical handover',
    ],
    ctaLabel: 'Request a Consultation',
    commercialNote:
      'Final pricing is determined based on requirement analysis, system architecture, and technical complexity.',
  },
};

const MOBILE_PKG_ID_OVERRIDES: Record<string, Partial<Pick<MobileAppPackageConfig, 'ctaLabel' | 'badgeLabel'>>> = {
  'mobile-starter': { ctaLabel: 'Mulai Sekarang' },
  'mobile-professional': { ctaLabel: 'Mulai Sekarang' },
  'mobile-enterprise-pro': { badgeLabel: 'PALING POPULER', ctaLabel: 'Diskusikan Proyek Anda' },
  'mobile-enterprise-custom': { ctaLabel: 'Ajukan Konsultasi' },
};

export function localizeMobilePackage(
  pkg: MobileAppPackageConfig,
  lang: Language
): MobileAppPackageConfig {
  if (lang === 'id') {
    const ov = MOBILE_PKG_ID_OVERRIDES[pkg.id];
    return ov ? { ...pkg, ...ov } : pkg;
  }
  const en = MOBILE_PKG_EN[pkg.id];
  return en ? { ...pkg, ...en } : pkg;
}

export function getLocalizedMobileProcessSteps(lang: Language): MobileProcessStep[] {
  if (lang === 'id') return MOBILE_APP_PROCESS_STEPS;
  return [
    {
      number: '01',
      title: 'Discovery & Requirement Analysis',
      description:
        'Mapping business objectives, user journeys, functional requirements, target platforms, and measurable project scope.',
      icon: 'manage_search',
    },
    {
      number: '02',
      title: 'UI/UX Design',
      description:
        'Crafting wireframes, screen architecture, reusable design systems, and high-fidelity prototypes aligned with your brand.',
      icon: 'design_services',
    },
    {
      number: '03',
      title: 'System Architecture & Backend Development',
      description:
        'Engineering server architecture, relational database schemas, secure APIs, authentication, and centralized admin dashboards.',
      icon: 'dns',
    },
    {
      number: '04',
      title: 'Mobile Application Development',
      description:
        'Developing Android and/or iOS applications to match approved UI/UX specifications, API contracts, and business logic.',
      icon: 'developer_mode',
    },
    {
      number: '05',
      title: 'Quality Assurance & Testing',
      description:
        'Comprehensive functional QA, stability validation, access security checks, and cross-device compatibility verification.',
      icon: 'verified',
    },
    {
      number: '06',
      title: 'Deployment to Google Play Store & Apple App Store',
      description:
        'Preparing production builds, release configuration, and submission assistance under your official developer accounts.',
      icon: 'publish',
    },
    {
      number: '07',
      title: 'Post-Launch Support',
      description:
        'Technical documentation handover, initial operational assistance, and optional ongoing maintenance agreements.',
      icon: 'support_agent',
    },
  ];
}

export function getLocalizedMobileOptionalServices(lang: Language): MobileOptionalService[] {
  if (lang === 'id') return MOBILE_APP_OPTIONAL_SERVICES;
  return [
    {
      name: 'Basic Maintenance',
      price: 'Rp1,500,000 / month',
      category: 'Maintenance',
      note: 'Routine baseline maintenance and stability monitoring within the agreed support scope.',
    },
    {
      name: 'Business Maintenance',
      price: 'Rp3,000,000 / month',
      category: 'Maintenance',
      note: 'Scheduled maintenance, OS compatibility updates, and regular technical support.',
    },
    {
      name: 'Professional Maintenance',
      price: 'Rp5,000,000 / month',
      category: 'Maintenance',
      note: 'Priority maintenance for enterprise mobile applications with defined working hours and SLA.',
    },
    {
      name: 'Feature Enhancement',
      price: 'By estimation',
      category: 'Enhancement',
      note: 'Development or expansion of new features outside the initial signed project scope.',
    },
    {
      name: 'Additional Module Development',
      price: 'By complexity',
      category: 'Enhancement',
      note: 'Engineering new operational modules or advanced third-party system integrations.',
    },
    {
      name: 'Store Publication Assistance',
      price: 'Rp1,500,000 / platform',
      category: 'Deployment',
      note: 'Assistance for additional store releases or resubmissions to Google Play / Apple App Store.',
    },
  ];
}

export function getLocalizedMobileThirdPartyCosts(lang: Language) {
  if (lang === 'id') {
    return {
      title: 'Khusus Biaya Pengembangan — Biaya Pihak Ketiga Tidak Termasuk',
      ownershipNotice:
        'Akun Google Play Console dan Apple Developer Program dimiliki serta didaftarkan atas nama klien. Layanan pihak ketiga, infrastruktur, langganan, dan biaya transaksi dibayarkan secara terpisah.',
      excludedItems: MOBILE_APP_THIRD_PARTY_COSTS.excludedItems,
    };
  }
  return {
    title: 'Development Fee Only — Third-Party Costs Not Included',
    ownershipNotice:
      'Google Play Console and Apple Developer accounts must be owned by the client. Third-party services, infrastructure, subscriptions, and transaction fees are billed separately.',
    excludedItems: [
      'Google Play Console developer account.',
      'Apple Developer Program annual membership.',
      'Cloud servers and hosting infrastructure.',
      'Domain registration.',
      'Paid third-party APIs and external services.',
      'Payment gateway transaction fees.',
      'Ongoing maintenance beyond the agreed warranty or support period.',
    ],
  };
}

export function getLocalizedMobileNotes(lang: Language) {
  return {
    platformNote:
      lang === 'id'
        ? 'Harga paket mencerminkan konfigurasi platform dan ruang lingkup proyek yang disepakati. Pilihan harga platform alternatif tersedia pada tabel perbandingan di bawah ini.'
        : MOBILE_APP_PLATFORM_NOTE,
    optionalServicesNote:
      lang === 'id'
        ? MOBILE_APP_OPTIONAL_SERVICES_NOTE
        : 'Optional service fees are separate from application development fees. For maintenance plans, exact scope, working hours, fix limits, response times, and support terms are governed by the applicable service agreement.',
  };
}

// ============================================================================
// DIGITAL MARKETING PRICING (ID & EN)
// ============================================================================
const DM_PKG_ID: Record<
  string,
  Partial<
    Pick<
      DigitalMarketingPackageConfig,
      'description' | 'managementFeeLabel' | 'adBudgetNotice' | 'badgeLabel' | 'ctaLabel'
    >
  >
> = {
  'dm-starter': {
    description:
      'Untuk bisnis yang memulai kampanye Google Ads dengan pengelolaan terstruktur dan profesional.',
    managementFeeLabel: 'Khusus Biaya Pengelolaan',
    adBudgetNotice: 'Belum Termasuk Anggaran Iklan',
    ctaLabel: 'Pilih Starter',
  },
  'dm-professional': {
    description:
      'Untuk bisnis yang membutuhkan pengelolaan beberapa kampanye sekaligus dengan optimasi rutin.',
    managementFeeLabel: 'Khusus Biaya Pengelolaan',
    adBudgetNotice: 'Belum Termasuk Anggaran Iklan',
    ctaLabel: 'Pilih Professional',
  },
  'dm-business': {
    description:
      'Untuk bisnis berkembang yang membutuhkan koordinasi pengelolaan berbagai kampanye iklan secara terpadu.',
    managementFeeLabel: 'Khusus Biaya Pengelolaan',
    adBudgetNotice: 'Belum Termasuk Anggaran Iklan',
    badgeLabel: 'PALING POPULER',
    ctaLabel: 'Pilih Business',
  },
  'dm-enterprise': {
    description:
      'Untuk perusahaan yang membutuhkan pengelolaan kampanye Google Ads skala besar lintas lini atau wilayah.',
    managementFeeLabel: 'Khusus Biaya Pengelolaan',
    adBudgetNotice: 'Belum Termasuk Anggaran Iklan',
    ctaLabel: 'Pilih Enterprise',
  },
};

const DM_PKG_EN: Record<
  string,
  Partial<Pick<DigitalMarketingPackageConfig, 'billingPeriod' | 'features'>>
> = {
  'dm-starter': {
    billingPeriod: '/ month',
    features: [
      'Management of 1 active Google Ads campaign',
      'Core keyword research & focused ad group structure',
      'Location, schedule & audience targeting configuration',
      'Routine monitoring & negative keyword filtering',
      'Monthly performance report on your own Google Ads account',
    ],
  },
  'dm-professional': {
    billingPeriod: '/ month',
    features: [
      'Management of 2–4 active Google Ads campaigns',
      'Dedicated campaign structure per product or service line',
      'Keyword optimization, ad copy refinement & bid adjustments',
      'Search terms audit & periodic conversion evaluation',
      'Monthly performance report & optimization recommendations',
    ],
  },
  'dm-business': {
    billingPeriod: '/ month',
    features: [
      'Coordinated management of 5–10 Google Ads campaigns',
      'Combination of Search, Display, or YouTube aligned with strategy',
      'Bidding optimization, audience segmentation & ad variation testing',
      'Regular multi-campaign performance evaluation',
      'Structured performance reports & scheduled review discussions',
    ],
  },
  'dm-enterprise': {
    billingPeriod: '/ month',
    features: [
      'Enterprise-scale management of 11–20 Google Ads campaigns',
      'Multi-product, multi-region, or multi-branch campaign coordination',
      'Structured optimization across Search, Display & YouTube Ads',
      'Periodic account audits, conversion tracking & budget reviews',
      'Executive reporting & scheduled strategic alignment',
    ],
  },
};

export function localizeDigitalMarketingPackage(
  pkg: DigitalMarketingPackageConfig,
  lang: Language
): DigitalMarketingPackageConfig {
  if (lang === 'id') {
    const idOv = DM_PKG_ID[pkg.id];
    return idOv ? { ...pkg, ...idOv } : pkg;
  }
  const enOv = DM_PKG_EN[pkg.id];
  return enOv ? { ...pkg, ...enOv } : pkg;
}

export function getLocalizedGoogleAdsGuide(lang: Language) {
  if (lang === 'id') {
    return {
      title: 'Memahami Struktur Investasi Google Ads Anda',
      headlineNotice: 'Khusus Biaya Pengelolaan — Anggaran Iklan Tidak Termasuk.',
      explanation:
        'Anggaran iklan terpisah sepenuhnya dari biaya pengelolaan kami. Anda tetap memegang kendali penuh atas akun Google Ads Anda dan membayar langsung ke Google sesuai pengeluaran iklan.',
      components: [
        {
          number: '01',
          title: 'Biaya Pengelolaan (Management Fee)',
          detail: GOOGLE_ADS_INVESTMENT_GUIDE.components[0].detail,
        },
        {
          number: '02',
          title: 'Anggaran Iklan (Advertising Budget)',
          detail: GOOGLE_ADS_INVESTMENT_GUIDE.components[1].detail,
        },
      ],
      excludedCostsTitle: GOOGLE_ADS_INVESTMENT_GUIDE.excludedCostsTitle,
      excludedCosts: [
        'Anggaran iklan Google Ads.',
        'Saldo atau tagihan iklan Google.',
        'Pembuatan landing page atau website.',
        'Biaya layanan pihak ketiga jika diperlukan.',
      ],
    };
  }
  return {
    title: GOOGLE_ADS_INVESTMENT_GUIDE.title,
    headlineNotice: GOOGLE_ADS_INVESTMENT_GUIDE.headlineNotice,
    explanation: GOOGLE_ADS_INVESTMENT_GUIDE.explanation,
    components: [
      {
        number: '01',
        title: 'Management Fee',
        detail:
          'A monthly professional service fee paid to Smart Tech Digital Indonesia for campaign planning, setup, routine monitoring, optimization, and structured Google Ads reporting.',
      },
      {
        number: '02',
        title: 'Advertising Budget',
        detail:
          'Ad spend paid directly by the client to Google via the client’s own Google Ads account. Budget allocation remains completely flexible based on your strategy and business targets.',
      },
    ],
    excludedCostsTitle: 'Costs Not Included in the Management Fee',
    excludedCosts: [
      'Google Ads advertising budget.',
      'Google Ads billing balances or ad spend invoices.',
      'Landing page or website development.',
      'Third-party software or tool subscriptions if required.',
    ],
  };
}

// ============================================================================
// SERVICES CATALOG, HEADERS, SEO DETAILS & FAQS (ID & EN)
// ============================================================================
export function getLocalizedServiceHeader(category: ServiceLineCategory, lang: Language) {
  if (category === 'website-development') {
    if (lang === 'id') {
      return {
        ...WEBSITE_DEVELOPMENT_HEADER,
        title: 'Pengembangan Website & Solusi Web Custom',
        primaryCta: 'Diskusikan Proyek Anda',
      };
    }
    return {
      eyebrow: 'Website Development · Custom Web Solutions Indonesia',
      title: 'Website Development & Custom Web Solutions',
      description:
        'Professional corporate websites, e-commerce platforms, booking systems, and custom web applications engineered to be fast, secure, SEO-ready, and scalable for your business.',
      primaryCta: 'Discuss Your Project',
    };
  }
  if (category === 'mobile-application') {
    if (lang === 'id') {
      return {
        ...MOBILE_APPLICATION_HEADER,
        title: 'Pengembangan Aplikasi Mobile',
        subtitle: 'Pengembangan Aplikasi Android & iOS Custom',
        primaryCta: 'Diskusikan Proyek Aplikasi Anda',
        positioningHighlights: [
          'Pengembangan aplikasi mobile custom',
          'Desain UI/UX profesional',
          'Pengembangan backend dan database',
          'Integrasi API dan pihak ketiga',
          'Pengembangan admin dashboard',
          'Pengujian QA dan publikasi ke store',
          'Dukungan teknis dan pemeliharaan',
        ],
      };
    }
    return {
      eyebrow: 'Android & iOS Mobile Application Development',
      title: 'Mobile Application Development',
      subtitle: 'Custom Android & iOS Application Development',
      description:
        'Secure, structured, and scalable custom Android and iOS mobile applications—covering UI/UX design, backend & database engineering, admin dashboards, QA testing, and official store release assistance.',
      primaryCta: 'Discuss Your Application Project',
      positioningHighlights: MOBILE_APPLICATION_HEADER.positioningHighlights,
    };
  }
  if (lang === 'id') {
    return {
      ...DIGITAL_MARKETING_HEADER,
      title: 'Digital Marketing & Solusi Periklanan',
      primaryCta: 'Diskusikan Strategi Pemasaran Anda',
    };
  }
  return {
    eyebrow: 'Digital Marketing · Google Ads & SEO Optimization',
    title: 'Digital Marketing & Advertising Solutions',
    description:
      'Measurable digital marketing services, Google Ads Management (Search, Display, YouTube), and structured website SEO to help your business reach high-intent prospects transparently.',
    primaryCta: 'Discuss Your Marketing Strategy',
    scopeDisclaimer:
      'Scope notice: The Digital Marketing services above can be commissioned individually or under an agreed retainer. Google Ads Management packages specifically cover Google Ads campaign management per package terms and do not bundle all marketing services simultaneously.',
  };
}

const SERVICE_EN_MAP: Record<
  string,
  Pick<ServiceCatalogItem, 'title' | 'description' | 'features' | 'benefits' | 'ctaLabel'>
> = {
  'wd-company-profile': {
    title: 'Company Profile Website',
    description:
      'Professional corporate websites designed to showcase your brand identity, services, company information, and business credibility.',
    features: [
      'Structured Home, About, Services, Portfolio, and Contact pages',
      'Responsive design across desktop, tablet, and mobile devices',
      'Contact forms, WhatsApp integration, and foundational On-Page SEO',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'wd-business-website': {
    title: 'Business Website',
    description:
      'Tailored business websites equipped with structured pages and operational features aligned with company workflows.',
    features: [
      'Structured content management and product/service catalogs',
      'Lead capture forms with database storage and core analytics',
      'Custom UI/UX design aligned with your brand and target audience',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'wd-ecommerce': {
    title: 'E-Commerce Website',
    description:
      'Online store platforms with product catalogs, shopping carts, checkout flows, and structured transaction management.',
    features: [
      'Comprehensive catalog with categories, search, and product variants',
      'Shopping cart, checkout workflow, and transaction recording',
      'Admin dashboard for managing products and order statuses',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'wd-custom-webapp': {
    title: 'Custom Web Application',
    description:
      'Full-stack web applications combining frontend, backend, database architecture, dashboards, and bespoke business workflows.',
    features: [
      'Business requirement analysis and system architecture design',
      'Full-stack frontend, backend, and relational database engineering',
      'Multi-user access, role permissions, and custom operational workflows',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'wd-booking-reservation': {
    title: 'Booking & Reservation System',
    description:
      'Online booking and reservation systems built for hotels, travel agencies, rentals, clinics, and service-based businesses.',
    features: [
      'Structured selection of dates, services, rooms, or fleet units',
      'Automated booking confirmation and slot availability management',
      'Customer booking history and centralized schedule administration',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'wd-admin-dashboard': {
    title: 'Admin Dashboard & Business Management',
    description:
      'Centralized web dashboards for managing operational data, users, transactions, reporting, and day-to-day workflows.',
    features: [
      'Unified management of operations, customers, and transaction records',
      'Role-based user access controls across company divisions',
      'Executive summaries and business performance analytics',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'wd-api-integration': {
    title: 'API Integration',
    description:
      'Secure system integration with external platforms and third-party services tailored to your project requirements.',
    features: [
      'Integration with payment gateways, logistics couriers, or internal systems',
      'Reliable, documented data synchronization across applications',
      'Implemented cleanly according to agreed technical specifications',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'wd-maintenance': {
    title: 'Website Maintenance',
    description:
      'Scheduled website maintenance, system updates, bug resolution, and ongoing technical support under agreed service terms.',
    features: [
      'Periodic system updates and website stability verification',
      'Technical bug fixes and foundational security monitoring',
      'Structured technical support under a maintenance contract or SLA',
    ],
    ctaLabel: 'Discuss Your Project',
  },
  'dm-google-ads-management': {
    title: 'Google Ads Management',
    description:
      'End-to-end Google Ads campaign management designed to grow qualified reach, traffic, leads, and sales opportunities.',
    benefits: [
      'Campaigns structured and managed systematically by advertising specialists',
      'Full ownership of your Google Ads account and direct control over ad spend',
    ],
    features: [
      'Campaign structure setup, ad groups, and audience targeting',
      'Routine monitoring, bid adjustments, and periodic performance reporting',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'dm-google-search-ads': {
    title: 'Google Search Ads',
    description:
      'Search campaign management built around high-intent keywords and your target market profile.',
    benefits: [
      'Reach prospective buyers right when they search for your products or services',
      'Protect ad spend through relevant keyword selection and negative keyword filtering',
    ],
    features: [
      'High-intent keyword research and compelling search ad copywriting',
      'Search terms evaluation and ongoing ad relevance refinement',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'dm-google-display-ads': {
    title: 'Google Display Ads',
    description:
      'Visual display campaign management to expand brand awareness and audience reach across Google partner networks.',
    benefits: [
      'Grow brand visibility across relevant websites in the Google Display Network',
      'Support remarketing initiatives to re-engage interested visitors',
    ],
    features: [
      'Audience segmentation, placement controls, and frequency capping',
      'Banner performance monitoring and display targeting optimization',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'dm-youtube-ads': {
    title: 'YouTube Ads',
    description:
      'Targeted video advertising campaign management across the YouTube network.',
    benefits: [
      'Communicate product value visually to well-segmented audiences',
      'Strengthen brand recall for product launches and service promotions',
    ],
    features: [
      'Video ad format setup (in-stream, in-feed) and interest segmentation',
      'View-rate evaluation, reach tracking, and cost-efficiency optimization',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'dm-google-ads-optimization': {
    title: 'Google Ads Optimization',
    description:
      'Comprehensive evaluation of campaign performance, keywords, targeting, and bidding aligned with your advertising goals.',
    benefits: [
      'Reduce wasted clicks from irrelevant search queries',
      'Align bidding strategies and targeting with actual campaign data',
    ],
    features: [
      'Account structure audit, Quality Score review, negative keywords, and ad extensions',
      'Regular actionable recommendations backed by campaign metrics',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'dm-seo-management': {
    title: 'SEO Management',
    description:
      'Website structure and content optimization to build stronger long-term organic visibility in search engines.',
    benefits: [
      'Build sustainable organic search visibility for your corporate website',
      'Improve crawlability and structural clarity for search engines',
    ],
    features: [
      'On-Page SEO audit, semantic heading hierarchy, metadata, and XML sitemap',
      'Content refinement recommendations and Google Search Console monitoring',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'dm-social-media-marketing': {
    title: 'Social Media Marketing',
    description:
      'Social media marketing strategy and channel management tailored to your agreed engagement scope.',
    benefits: [
      'Maintain consistent brand communication across key social channels',
      'Support audience engagement and product awareness',
    ],
    features: [
      'Content calendar planning and campaign messaging alignment',
      'Audience engagement review based on the agreed service scope',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'dm-digital-strategy': {
    title: 'Digital Marketing Strategy',
    description:
      'Data-informed digital marketing planning tailored to your target market, business goals, and growth stage.',
    benefits: [
      'Establish a realistic, measurable digital channel roadmap',
      'Avoid unfocused ad spending without clear campaign objectives',
    ],
    features: [
      'Target audience mapping, acquisition funnel planning, and channel prioritization',
      'Marketing activity recommendations and clear performance indicators',
    ],
    ctaLabel: 'Discuss Your Marketing Strategy',
  },
  'mob-android-dev': {
    title: 'Custom Android Application Development',
    description:
      'Production-grade custom Android applications engineered for business operations, customer engagement, and enterprise ecosystems.',
    benefits: [
      'Reliably reach Indonesia’s broad Android user base',
      'Tailored directly to your operational flows and business requirements',
    ],
    features: [
      'Clean, maintainable Android application architecture',
      'Performance optimization across diverse Android screen sizes and devices',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-ios-dev': {
    title: 'Custom iOS Application Development',
    description:
      'Bespoke iOS applications crafted to Apple interface standards with strong data security and smooth user experiences.',
    benefits: [
      'Deliver a refined experience for iPhone customer segments',
      'Built to comply with Apple design guidelines and App Store review standards',
    ],
    features: [
      'Precision UI aligned with Apple Human Interface Guidelines',
      'Full integration with secure backend services and authentication',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-cross-platform': {
    title: 'Cross-Platform Mobile Application Development',
    description:
      'Unified Android and iOS application development delivering consistent interfaces and streamlined long-term code maintenance.',
    benefits: [
      'Launch simultaneously on Android and iOS with a cohesive user experience',
      'Streamline feature updates across both mobile platforms',
    ],
    features: [
      'Shared design standards and business logic for Android & iOS',
      'Connected to a centralized backend API and relational database',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-uiux-design': {
    title: 'Professional UI/UX Design',
    description:
      'User experience research, user flows, wireframes, and modern interface design completed before engineering begins.',
    benefits: [
      'Minimize user friction through clear, intuitive navigation flows',
      'Align application visuals with your corporate brand identity',
    ],
    features: [
      'User journey mapping, screen architecture, and interactive prototypes',
      'Consistent component design system ready for future feature expansion',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-backend-database': {
    title: 'Backend & Database Development',
    description:
      'Scalable server architecture, API endpoints, authentication controls, and secure relational database engineering.',
    benefits: [
      'Safeguard transaction reliability, data integrity, and access security',
      'Enable seamless integration across mobile apps, web portals, and internal tools',
    ],
    features: [
      'Relational database modeling and well-structured REST API endpoints',
      'Multi-role authorization, credential encryption, and server-side validation',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-admin-dashboard': {
    title: 'Admin Dashboard Development',
    description:
      'Web-based control panels for managing users, content, transactions, branches, notifications, and operational reporting.',
    benefits: [
      'Give internal teams centralized operational visibility and control',
      'Accelerate management decisions with structured data summaries',
    ],
    features: [
      'Operational record management, staff permissions, and activity monitoring',
      'Executive summaries and data export aligned with project scope',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-api-integration': {
    title: 'API & Third-Party Integration',
    description:
      'Connecting your mobile application with ERP, CRM, shipping providers, maps, identity services, and external APIs.',
    benefits: [
      'Unify mobile app data flows with existing enterprise systems',
      'Eliminate repetitive manual data entry across departments',
    ],
    features: [
      'Verified REST API and webhook integrations with third-party platforms',
      'Reliable synchronization backed by structured error logging',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-payment-gateway': {
    title: 'Payment Gateway Integration',
    description:
      'Secure in-app digital payment integration supporting automated checkout, status verification, and financial reconciliation.',
    benefits: [
      'Enable customers to complete payments directly inside your mobile app',
      'Automated transaction verification through signed webhook callbacks',
    ],
    features: [
      'Support for payment methods provided by your chosen payment gateway',
      'Automated transaction state handling and payment history logging',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-qa-testing': {
    title: 'Application Testing & Quality Assurance',
    description:
      'Systematic functional testing, stability verification, access security checks, and device compatibility QA before launch.',
    benefits: [
      'Reduce the risk of critical defects once live with real users',
      'Verify every module against the agreed functional specification',
    ],
    features: [
      'User Acceptance Testing (UAT), API validation, and UI checks',
      'Performance verification and defect resolution prior to store submission',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-store-deployment': {
    title: 'Google Play Store & Apple App Store Deployment',
    description:
      'End-to-end release builds, store metadata preparation, signing setup, and publication assistance to official app stores.',
    benefits: [
      'Ensure store submissions comply with Google Play and App Store guidelines',
      'Developer accounts remain 100% owned and controlled by the client',
    ],
    features: [
      'Production build packaging (AAB/IPA) and store listing readiness',
      'Review assistance until your application is approved and live',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
  'mob-support-maintenance': {
    title: 'Technical Support & Maintenance',
    description:
      'Scheduled technical maintenance, stability monitoring, OS update compatibility, and ongoing enhancements under separate plans.',
    benefits: [
      'Keep your mobile app compatible with new Android and iOS OS releases',
      'Structured technical support aligned with your selected maintenance tier',
    ],
    features: [
      'Structured maintenance plans available (Basic, Business, Professional)',
      'Clear scope, support hours, fix allowances, and response times per agreement',
    ],
    ctaLabel: 'Discuss Your Application Project',
  },
};

export function localizeServiceItem(
  item: ServiceCatalogItem,
  lang: Language
): ServiceCatalogItem {
  if (lang === 'id') {
    const idCta =
      item.category === 'digital-marketing'
        ? 'Diskusikan Strategi Pemasaran Anda'
        : item.category === 'mobile-application'
        ? 'Diskusikan Proyek Aplikasi Anda'
        : 'Diskusikan Proyek Anda';
    return { ...item, ctaLabel: idCta };
  }
  const en = SERVICE_EN_MAP[item.id];
  return en ? { ...item, ...en } : item;
}

export function getLocalizedServiceSeoDetail(
  category: ServiceLineCategory,
  lang: Language
): ServiceCategorySeoDetail {
  if (lang === 'id') return SERVICE_CATEGORY_SEO_DETAILS[category];
  if (category === 'website-development') {
    return {
      problemsHeading: 'Business Challenges Solved by Website Development',
      problemsSolved: [
        {
          problem: 'Outdated corporate website or slow loading experience on smartphones',
          solution:
            'We build modern, responsive interfaces across all devices with credible visual hierarchy and optimized loading performance.',
        },
        {
          problem: 'Low visibility when prospective clients search on Google',
          solution:
            'Semantic heading structure, unique route metadata, XML sitemaps, and structured content establish a strong On-Page SEO foundation.',
        },
        {
          problem: 'Orders, catalogs, and inquiries still handled manually via chat',
          solution:
            'Streamline operations through structured e-commerce, booking & reservation systems, and centralized admin dashboards.',
        },
        {
          problem: 'Disconnected business tools and scattered internal spreadsheets',
          solution:
            'Custom web applications and API integrations unify workflows, user permissions, and executive reporting.',
        },
      ],
      audienceHeading: 'Who This Service Is Built For',
      targetAudience: [
        'B2B enterprises & corporations needing a credible corporate company profile',
        'Retailers & brands launching independent e-commerce storefronts',
        'Clinics, hotels, rentals, travel agencies, and service providers needing online reservations',
        'Growing companies requiring custom web applications, ERP/CRM modules, or client portals',
      ],
      workflowHeading: 'Website & Custom Web Application Delivery Process',
      workflowSteps: [
        {
          step: '01',
          title: 'Consultation & Requirement Mapping',
          detail: 'Aligning on business goals, target audience, core features, and page architecture.',
        },
        {
          step: '02',
          title: 'Architecture & UI/UX Design',
          detail: 'Defining sitemaps, navigation wireframes, and visual designs prior to engineering.',
        },
        {
          step: '03',
          title: 'Frontend, Backend & SEO Engineering',
          detail: 'Building clean modular code, database/API integrations, lead forms, and On-Page SEO.',
        },
        {
          step: '04',
          title: 'QA Testing, Launch & Handover',
          detail: 'Cross-device verification, production domain launch, and full ownership handover.',
        },
      ],
    };
  }
  if (category === 'mobile-application') {
    return {
      problemsHeading: 'Business Challenges Solved by Mobile Application Development',
      problemsSolved: [
        {
          problem: 'Customers or field teams struggle to access desktop-only web systems',
          solution:
            'Custom Android & iOS applications deliver mobile-first convenience designed specifically for on-the-go interactions.',
        },
        {
          problem: 'Mobile app records fall out of sync with office systems or branch inventory',
          solution:
            'We engineer centralized backends, relational databases, and REST APIs so mobile and web data remain synchronized.',
        },
        {
          problem: 'Difficulty overseeing transactions, multi-role users, and branch activity',
          solution:
            'Every mobile package includes a web admin dashboard for comprehensive operational visibility and control.',
        },
        {
          problem: 'Technical hurdles submitting apps to Google Play Store & Apple App Store',
          solution:
            'We handle QA testing, production AAB/IPA packaging, and store review assistance while developer accounts remain 100% yours.',
        },
      ],
      audienceHeading: 'Who This Service Is Built For',
      targetAudience: [
        'Service platforms & marketplaces launching customer-facing Android and iOS apps',
        'Distribution, logistics, and multi-branch companies equipping field & sales teams',
        'Corporations integrating mobile apps with ERP, CRM, or payment gateways',
        'Validated businesses investing in long-term proprietary software assets',
      ],
      workflowHeading: 'Android & iOS Application Delivery Process',
      workflowSteps: [
        {
          step: '01',
          title: 'Discovery & Requirement Analysis',
          detail: 'Defining user roles, target platforms (Android, iOS, or both), and clear scope.',
        },
        {
          step: '02',
          title: 'UI/UX Wireframes & Prototypes',
          detail: 'Designing intuitive, brand-aligned screen flows before development starts.',
        },
        {
          step: '03',
          title: 'App, Backend & Admin Engineering',
          detail: 'Building the mobile app, API servers, secure database, and web admin panel.',
        },
        {
          step: '04',
          title: 'QA Testing, Store Deployment & Maintenance',
          detail: 'End-to-end UAT, store release assistance, and optional scheduled maintenance plans.',
        },
      ],
    };
  }
  return {
    problemsHeading: 'Business Challenges Solved by Digital Marketing & SEO',
    problemsSolved: [
      {
        problem: 'Google Ads spend wasted without structured keywords and negative keyword controls',
        solution:
          'Structured Google Ads Management focuses impressions on high-intent commercial searches.',
      },
      {
        problem: 'Active website fails to rank organically for relevant business searches',
        solution:
          'SEO Management resolves on-page technical issues, content hierarchy, metadata, and Search Console health.',
      },
      {
        problem: 'Lack of transparency between agency management fees and actual ad spend',
        solution:
          'Strict separation between our Management Fee and your Advertising Budget paid directly to Google in your own account.',
      },
      {
        problem: 'Hard to evaluate campaign effectiveness across Search, Display, and YouTube',
        solution:
          'Clear periodic reporting summarizing clicks, impressions, spend efficiency, and concrete next steps.',
      },
    ],
    audienceHeading: 'Who This Service Is Built For',
    targetAudience: [
      'B2B companies & professional service firms targeting active Google Search intent',
      'E-commerce, clinic, property, and retail brands seeking measurable lead generation',
      'Brands building targeted awareness via Google Display Network and YouTube Ads',
      'Website owners investing in long-term organic search visibility through SEO Management',
    ],
    workflowHeading: 'Campaign Management & SEO Workflow',
    workflowSteps: [
      {
        step: '01',
        title: 'Website, Account & Keyword Audit',
        detail: 'Evaluating landing pages, audience profiles, and high-potential search terms.',
      },
      {
        step: '02',
        title: 'Campaign Architecture / On-Page SEO',
        detail: 'Structuring ad groups, negative keywords, ad copy, or technical metadata improvements.',
      },
      {
        step: '03',
        title: 'Launch & Routine Monitoring',
        detail: 'Running campaigns with full client budget control and ongoing search-term reviews.',
      },
      {
        step: '04',
        title: 'Data Reporting & Continuous Optimization',
        detail: 'Delivering transparent performance reports with bidding and targeting refinements.',
      },
    ],
  };
}

export function getLocalizedFaqs(category: ServiceLineCategory, lang: Language): FaqItem[] {
  if (lang === 'id') {
    if (category === 'website-development') return WEBSITE_DEVELOPMENT_FAQ;
    if (category === 'mobile-application') return MOBILE_APPLICATION_FAQ;
    return DIGITAL_MARKETING_FAQ;
  }
  if (category === 'website-development') {
    return [
      {
        question: 'How much does website development cost?',
        answer:
          'Website development pricing at Smart Tech Digital Indonesia is transparent with a one-time fee: Essential at Rp2,900,000 (concise company profile), Professional at Rp5,900,000 (corporate website + CMS), Business at Rp11,900,000 (e-commerce/booking system & admin dashboard), and Enterprise starting from Rp25,000,000 for custom web applications.',
      },
      {
        question: 'How long does it take to build a website?',
        answer:
          'Delivery timelines depend on package scope and content readiness. Typically, Essential takes 5–7 business days, Professional 10–14 business days, Business 21–35 business days, and Enterprise follows milestone schedules agreed during discovery.',
      },
      {
        question: 'Can the website scale as our company grows?',
        answer:
          'Yes. Every website and custom web application is engineered with modular, documented code so you can add pages, integrate new APIs, or expand operational modules as your business evolves.',
      },
      {
        question: 'Are domain and hosting included in the package price?',
        answer:
          'Package fees cover one-time development and do not automatically bundle domain or hosting. You may use your own accounts or let us assist with separate procurement and configuration so 100% ownership stays with your company.',
      },
      {
        question: 'Are an admin dashboard and foundational SEO included?',
        answer:
          'Admin dashboard capabilities align with the chosen tier (streamlined CMS in Professional, operational dashboard in Business, multi-role admin in Enterprise). All tiers include clean semantic headings, mobile responsiveness, and foundational search-engine metadata.',
      },
      {
        question: 'Do you offer ongoing maintenance and feature enhancements?',
        answer:
          'Yes. After launch, you can opt into scheduled Website Maintenance or a dedicated SLA. Additional pages or features outside the initial scope are transparently quoted in writing before work starts.',
      },
    ];
  }
  if (category === 'mobile-application') {
    return [
      {
        question: 'Do you build applications for both Android and iOS?',
        answer:
          'Yes. Smart Tech Digital Indonesia develops custom mobile applications for Android, iOS, or both (Android + iOS) depending on your selected package and platform strategy.',
      },
      {
        question: 'How does pricing differ between Android and iOS?',
        answer:
          'Each tier has transparent platform pricing shown in our comparison table. For example, Business Starter: Android Rp25,000,000, iOS Rp30,000,000, Android + iOS Rp38,000,000; Business Professional: Android Rp35,000,000, iOS Rp38,000,000, Android + iOS Rp45,000,000; Enterprise Professional: Android Rp60,000,000, iOS Rp65,000,000, Android + iOS Rp75,000,000.',
      },
      {
        question: 'Are the backend and database included?',
        answer:
          'Yes. Every mobile application package includes backend API development, database setup, and an admin dashboard aligned with the tier scope.',
      },
      {
        question: 'Who owns the Google Play Console developer account?',
        answer:
          'The Google Play Console account must be registered and owned by the client. Developer account registration fees are third-party costs separate from the development fee.',
      },
      {
        question: 'Who owns the Apple Developer account?',
        answer:
          'The Apple Developer Program account must be owned and managed by the client. The annual Apple Developer Program fee is paid directly to Apple and is not included in development packages.',
      },
      {
        question: 'Are cloud server and hosting fees included?',
        answer:
          'No. Cloud servers, hosting, domains, paid third-party APIs, and payment gateway transaction fees are billed separately so full infrastructure ownership remains with the client.',
      },
      {
        question: 'Can a payment gateway be integrated into the app?',
        answer:
          'Yes. Payment gateway integration is included in Enterprise Professional and Enterprise Custom Solution, or can be scoped as an additional module. Transaction fees are charged separately by the payment provider.',
      },
      {
        question: 'Is post-launch maintenance available?',
        answer:
          'Yes. Clients can subscribe to optional maintenance plans: Basic Maintenance (Rp1,500,000/month), Business Maintenance (Rp3,000,000/month), or Professional Maintenance (Rp5,000,000/month), governed by agreed SLA terms.',
      },
      {
        question: 'Are additional features billed separately?',
        answer:
          'Yes. Feature Enhancements or Additional Module Development beyond the signed scope are separate engagements estimated transparently based on complexity.',
      },
      {
        question: 'How long does mobile application development take?',
        answer:
          'Timelines depend on screen count, target platforms (Android, iOS, or both), backend complexity, external integrations, and requirement readiness. Formal milestone schedules are finalized during Discovery & Requirement Analysis.',
      },
    ];
  }
  return [
    {
      question: 'What digital marketing services do you provide?',
      answer:
        'Smart Tech Digital Indonesia offers Google Ads Management (Search, Display, and YouTube Ads), Google Ads Optimization, SEO Management (on-page structure, content, and Search Console), Social Media Marketing, and Digital Marketing Strategy per agreed scope.',
    },
    {
      question: 'What is the difference between SEO and Google Ads?',
      answer:
        'SEO focuses on technical structure, content quality, and relevance to grow organic Google visibility progressively. Google Ads is paid advertising that displays your business immediately across Google Search, partner sites, or YouTube based on your ad budget.',
    },
    {
      question: 'How long does SEO take to show results?',
      answer:
        'SEO progress is gradual and depends on keyword competition, technical site health, content quality, and ongoing updates. We build sustainable foundations aligned with Google guidelines without making unrealistic ranking guarantees.',
    },
    {
      question: 'Does the Google Ads package fee include advertising spend?',
      answer:
        'No. All Google Ads Management tiers (Starter Rp1,500,000/month through Enterprise Rp7,500,000/month) are Management Fee Only. Your Google advertising budget is paid separately.',
    },
    {
      question: 'Who pays the advertising budget and owns the Google Ads account?',
      answer:
        'Clients pay advertising spend directly to Google through their own Google Ads account. You retain 100% ownership of the account, historical campaign data, and complete budget control.',
    },
    {
      question: 'Will we receive performance reports, and are landing pages included?',
      answer:
        'Yes, you receive periodic performance reports covering impressions, clicks, spend utilization, and optimization recommendations. Landing page or website creation is not bundled in Google Ads packages and is available separately under Website Development.',
    },
    {
      question: 'Can we upgrade our package or adjust campaign counts later?',
      answer:
        'Certainly. You can upgrade on the next billing cycle based on tier quotas (Starter: 1 Campaign, Professional: 2–4 Campaigns, Business: 5–10 Campaigns, Enterprise: 11–20 Campaigns), or request a custom quote for 20+ campaigns.',
    },
  ];
}

// ============================================================================
// DEMO CATEGORIES & MOBILE SHOWCASE LOCALIZATION
// ============================================================================
const DEMO_CAT_EN: Record<string, { name: string; shortName: string; description: string }> = {
  'retail-ecommerce': {
    name: 'Retail & E-Commerce',
    shortName: 'Retail & E-Commerce',
    description: 'Online storefronts with variants, product comparisons, cart, shipping & checkout.',
  },
  'automotive-workshop': {
    name: 'Automotive & Workshop',
    shortName: 'Automotive',
    description: 'Vehicle service booking, mechanic selection, detailing packages & service history.',
  },
  'transportation-rental': {
    name: 'Transportation & Rental',
    shortName: 'Transportation',
    description: 'Fleet rentals with automated duration pricing & executive airport transfer booking.',
  },
  'hotel-hospitality': {
    name: 'Hotel & Hospitality',
    shortName: 'Hotel & Villa',
    description: 'Room availability search, stay date calendars & luxury resort reservations.',
  },
  'food-beverage': {
    name: 'Food & Beverage',
    shortName: 'F&B & Cafe',
    description: 'Interactive digital menus, order customization, table reservations & loyalty points.',
  },
  'travel-tourism': {
    name: 'Travel & Tourism',
    shortName: 'Travel & Tour',
    description: 'Multi-day travel packages, itineraries, open/private trips & outdoor activities.',
  },
  'property-real-estate': {
    name: 'Property & Real Estate',
    shortName: 'Property',
    description: 'Property search portals, mortgage calculators, comparisons & interactive site plans.',
  },
  'health-wellness': {
    name: 'Health & Wellness',
    shortName: 'Clinic & Medical',
    description: 'Doctor schedules, branch consultation booking, dental care & queue numbers.',
  },
  'education-learning': {
    name: 'Education & Learning',
    shortName: 'Education & LMS',
    description: 'Online course platforms, video modules, quizzes, certificates & placement tests.',
  },
  'event-venue': {
    name: 'Event & Venue',
    shortName: 'Event & Venue',
    description: 'Wedding organizer packages, budget calculators & ballroom/meeting room booking.',
  },
};

export function localizeDemoCategory(cat: DemoCategoryMeta, lang: Language): DemoCategoryMeta {
  if (lang === 'id') return cat;
  const en = DEMO_CAT_EN[cat.id];
  return en ? { ...cat, ...en } : cat;
}

export function localizeMobileShowcaseItem(
  item: MobileAppShowcaseItem,
  lang: Language
): MobileAppShowcaseItem {
  if (lang === 'id') return item;
  if (item.id === 'tumpanggo') {
    return {
      ...item,
      subtitle: 'One Local Ecosystem: Tumpang Food, Tumpang Pay & Tumpang Niaga',
      categoryLabel: 'Local Super App · Food, Bills & SMEs',
      shortDescription:
        'A regional super-app concept combining local culinary delivery, daily digital bill payments (mobile top-up, data plans, electricity tokens, utilities), and an SME marketplace in one unified balance and history.',
      highlights: [
        'Tumpang Food: Local culinary ordering, cart, checkout & live order tracking',
        'Tumpang Pay: Mobile credit, data packages, PLN electricity tokens & bill payments',
        'Tumpang Niaga: Local SME marketplace, seller profiles & order management',
      ],
    };
  }
  if (item.id === 'smartpos') {
    return {
      ...item,
      subtitle: 'POS Cashier, Inventory, Multi-Merchant & Double-Entry Accounting with One Demo Code',
      categoryLabel: 'Business Management · POS & Accounting',
      shortDescription:
        'Integrated Point of Sale and double-entry accounting system for retail, F&B, and multi-branch businesses. Includes fast cashier checkout, stock & opname control, automated balanced journals, P&L and balance sheet reports, merchant & role management under one shared Demo Access code.',
      highlights: [
        'POS Cashier & Transactions: Cash/QRIS/Card checkout, receipts & void with automatic reversal',
        'Products, Inventory & Stock Opname: Inbound/outbound tracking, low-stock alerts & ledger cards',
        'Double-Entry Accounting: Automated balanced journals, general ledger, P&L & balance sheet',
      ],
    };
  }
  return {
    ...item,
    subtitle: 'Integrated Buyer App, Seller Dashboard & Admin Control Panel',
    categoryLabel: 'Multi-Vendor Marketplace · Mobile Commerce',
    shortDescription:
      'A modern multi-vendor e-commerce mobile application featuring curated catalogs, smart search, product details, cart, checkout, payment simulation, order tracking, plus Seller and Admin panels.',
    highlights: [
      'Buyer App: Home showcase, categories, smart search, product detail, cart & checkout',
      'Seller Dashboard: Add products, manage inventory & process incoming orders',
      'Admin Dashboard: Store verification, transaction monitoring & platform commission',
    ],
  };
}
