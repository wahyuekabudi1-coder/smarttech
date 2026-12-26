import {
  PRICING_PACKAGES,
  MOBILE_APP_PACKAGES,
  DIGITAL_MARKETING_PACKAGES,
} from '../data/pricingPackages';
import {
  WEBSITE_DEVELOPMENT_SERVICES,
  MOBILE_APPLICATION_SERVICES,
  DIGITAL_MARKETING_SERVICES,
  WEBSITE_DEVELOPMENT_FAQ,
  MOBILE_APPLICATION_FAQ,
  DIGITAL_MARKETING_FAQ,
  type FaqItem,
} from '../data/servicesCatalog';

export const SITE_ORIGIN = 'https://www.smarttechindo.com';
export const BRAND_NAME = 'Smart Tech Digital Indonesia';
export const OFFICIAL_EMAIL = 'info@smarttechindo.com';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/images/smart-tech-logo.png`;

export interface RouteSeoMetadata {
  canonicalPath: string;
  canonicalUrl: string;
  title: string;
  description: string;
  robots: string;
  ogType: 'website';
  ogImage: string;
  ogImageAlt: string;
  isPublicIndexable: boolean;
  isKnownRoute: boolean;
  jsonLd: Record<string, unknown> | null;
}

const KNOWN_PUBLIC_CANONICAL_MAP: Record<string, string> = {
  '/': '/',
  '/about': '/about',
  '/services': '/services/website-development',
  '/services/website-development': '/services/website-development',
  '/services/mobile-application-development': '/services/mobile-application-development',
  '/services/digital-marketing': '/services/digital-marketing',
  '/pricing': '/pricing/website-development',
  '/harga': '/pricing/website-development',
  '/pricing/website-development': '/pricing/website-development',
  '/pricing/mobile-application-development': '/pricing/mobile-application-development',
  '/pricing/digital-marketing': '/pricing/digital-marketing',
  '/konsultasi': '/konsultasi',
  '/kontak': '/konsultasi',
  '/consultation': '/konsultasi',
  '/demos': '/demos',
  '/portfolio': '/portfolio',
  '/privacy': '/privacy',
  '/privacy-policy': '/privacy',
};

export function normalizePathname(rawPath: string): string {
  const withoutQuery = (rawPath || '/').split('?')[0].split('#')[0];
  const collapsed = withoutQuery.replace(/\/+/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed || '/';
}

export function isPrivateOrGatedRoute(cleanPath: string): boolean {
  return (
    cleanPath === '/admin' ||
    cleanPath.startsWith('/admin/') ||
    cleanPath === '/portal' ||
    cleanPath.startsWith('/portal/') ||
    cleanPath === '/marketing' ||
    cleanPath.startsWith('/marketing/') ||
    (cleanPath.startsWith('/demo') && cleanPath !== '/demos') ||
    cleanPath === '/elane-boutique' ||
    cleanPath.startsWith('/elane-boutique/') ||
    cleanPath.startsWith('/app-demo/')
  );
}

export function isKnownPublicRoute(rawPath: string): boolean {
  const clean = normalizePathname(rawPath);
  return Object.prototype.hasOwnProperty.call(KNOWN_PUBLIC_CANONICAL_MAP, clean);
}

function buildCanonicalUrl(canonicalPath: string): string {
  if (canonicalPath === '/') return `${SITE_ORIGIN}/`;
  return `${SITE_ORIGIN}${canonicalPath}`;
}

function buildOrganizationSchema(): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: BRAND_NAME,
    url: `${SITE_ORIGIN}/`,
    logo: {
      '@type': 'ImageObject',
      url: DEFAULT_OG_IMAGE,
      width: 500,
      height: 500,
    },
    email: OFFICIAL_EMAIL,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Malang',
      addressRegion: 'Jawa Timur',
      addressCountry: 'ID',
    },
    areaServed: {
      '@type': 'Country',
      name: 'Indonesia',
    },
    knowsAbout: [
      'Jasa Pembuatan Website',
      'Website Development Indonesia',
      'Custom Web Application',
      'Mobile Application Development',
      'Jasa Pembuatan Aplikasi Android & iOS',
      'Jasa Digital Marketing',
      'SEO Optimization',
      'Google Ads Management',
      'Custom Software Development',
      'IT Solutions Indonesia',
    ],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: OFFICIAL_EMAIL,
        availableLanguage: ['Indonesian', 'English'],
      },
    ],
  };
}

function buildWebSiteSchema(): Record<string, unknown> {
  return {
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: BRAND_NAME,
    url: `${SITE_ORIGIN}/`,
    inLanguage: ['id', 'en'],
    publisher: {
      '@id': `${SITE_ORIGIN}/#organization`,
    },
  };
}

function buildBreadcrumbSchema(items: Array<{ name: string; url: string }>): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function buildFaqSchema(faqs: FaqItem[]): Record<string, unknown> {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

function buildServiceOffersSchema(
  serviceName: string,
  description: string,
  canonicalUrl: string,
  items: Array<{ name: string; description: string; price?: number; priceCurrency?: string }>
): Record<string, unknown> {
  return {
    '@type': 'Service',
    name: serviceName,
    description,
    url: canonicalUrl,
    serviceType: serviceName,
    provider: {
      '@id': `${SITE_ORIGIN}/#organization`,
    },
    areaServed: {
      '@type': 'Country',
      name: 'Indonesia',
    },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: serviceName,
      itemListElement: items.map((item) => {
        const offer: Record<string, unknown> = {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: item.name,
            description: item.description,
          },
        };
        if (typeof item.price === 'number' && item.price > 0) {
          offer.price = item.price;
          offer.priceCurrency = item.priceCurrency || 'IDR';
        }
        return offer;
      }),
    },
  };
}

export function getRouteSeoMetadata(rawPath: string, lang: 'id' | 'en' = 'id'): RouteSeoMetadata {
  const clean = normalizePathname(rawPath);
  const isEn = lang === 'en';

  if (isPrivateOrGatedRoute(clean)) {
    let privateTitle = isEn
      ? `Restricted Access | ${BRAND_NAME}`
      : `Akses Terbatas | ${BRAND_NAME}`;
    if (clean.startsWith('/admin')) {
      privateTitle = `Admin Portal | ${BRAND_NAME}`;
    } else if (clean.startsWith('/portal')) {
      privateTitle = `Client Portal | ${BRAND_NAME}`;
    } else if (clean.startsWith('/marketing')) {
      privateTitle = `Marketing Portal | ${BRAND_NAME}`;
    } else if (clean.startsWith('/elane-boutique')) {
      privateTitle = `ÉLANE BOUTIQUE Demo | ${BRAND_NAME}`;
    } else if (clean.startsWith('/app-demo')) {
      privateTitle = isEn
        ? `Mobile App Demo | ${BRAND_NAME}`
        : `Demo Aplikasi Mobile | ${BRAND_NAME}`;
    } else if (clean.startsWith('/demo')) {
      privateTitle = isEn
        ? `Business Website Demo | ${BRAND_NAME}`
        : `Demo Website Bisnis | ${BRAND_NAME}`;
    }

    return {
      canonicalPath: clean,
      canonicalUrl: buildCanonicalUrl(clean),
      title: privateTitle,
      description: isEn
        ? `Private portal and interactive demo preview by ${BRAND_NAME}.`
        : `Halaman portal dan preview demo privat milik ${BRAND_NAME}.`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: `Logo ${BRAND_NAME}`,
      isPublicIndexable: false,
      isKnownRoute: true,
      jsonLd: null,
    };
  }

  const canonicalPath = KNOWN_PUBLIC_CANONICAL_MAP[clean];
  if (!canonicalPath) {
    return {
      canonicalPath: clean,
      canonicalUrl: buildCanonicalUrl(clean),
      title: isEn
        ? `Page Not Found (404) | ${BRAND_NAME}`
        : `Halaman Tidak Ditemukan (404) | ${BRAND_NAME}`,
      description: isEn
        ? `The page you are looking for is not available on the official website of ${BRAND_NAME}.`
        : `Halaman yang Anda cari tidak tersedia di situs resmi ${BRAND_NAME}.`,
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      ogImageAlt: `Logo ${BRAND_NAME}`,
      isPublicIndexable: false,
      isKnownRoute: false,
      jsonLd: null,
    };
  }

  const canonicalUrl = buildCanonicalUrl(canonicalPath);
  const organization = buildOrganizationSchema();
  const website = buildWebSiteSchema();

  switch (canonicalPath) {
    case '/': {
      const title = isEn
        ? `${BRAND_NAME} — Website, Mobile App & IT Solutions`
        : `${BRAND_NAME} — Jasa Website, Aplikasi & IT Solutions`;
      const description = isEn
        ? 'Smart Tech Digital Indonesia provides professional website development, custom software development, Android & iOS mobile applications, and measurable digital marketing.'
        : 'Smart Tech Digital Indonesia menyediakan jasa pembuatan website profesional, custom software development, aplikasi mobile Android & iOS, dan digital marketing.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            website,
            {
              '@type': 'WebPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: title,
              description,
              isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
              about: { '@id': `${SITE_ORIGIN}/#organization` },
              inLanguage: 'id',
            },
            buildBreadcrumbSchema([{ name: 'Home', url: `${SITE_ORIGIN}/` }]),
          ],
        },
      };
    }

    case '/services/website-development': {
      const title = `Jasa Pembuatan Website & Custom Web | ${BRAND_NAME}`;
      const description =
        'Jasa pembuatan website perusahaan, e-commerce, sistem booking, dan custom web application oleh jasa web developer berpengalaman. Konsultasi proyek sekarang.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            buildServiceOffersSchema(
              'Website Development & Custom Web Solutions',
              description,
              canonicalUrl,
              WEBSITE_DEVELOPMENT_SERVICES.map((s) => ({
                name: s.title,
                description: s.description,
              }))
            ),
            buildFaqSchema(WEBSITE_DEVELOPMENT_FAQ),
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Website Development Services', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/services/mobile-application-development': {
      const title = `Jasa Pembuatan Aplikasi Android & iOS | ${BRAND_NAME}`;
      const description =
        'Jasa pembuatan aplikasi mobile Android dan iOS custom lengkap dengan UI/UX, backend API, database, admin dashboard, QA testing, dan rilis resmi ke store.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            buildServiceOffersSchema(
              'Mobile Application Development (Android & iOS)',
              description,
              canonicalUrl,
              MOBILE_APPLICATION_SERVICES.map((s) => ({
                name: s.title,
                description: s.description,
              }))
            ),
            buildFaqSchema(MOBILE_APPLICATION_FAQ),
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Mobile Application Development Services', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/services/digital-marketing': {
      const title = `Jasa Digital Marketing, SEO & Google Ads | ${BRAND_NAME}`;
      const description =
        'Jasa digital marketing, optimasi SEO website, dan manajemen Google Ads (Search, Display, YouTube) dengan laporan terukur dan anggaran iklan transparan.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            buildServiceOffersSchema(
              'Digital Marketing & Google Ads Solutions',
              description,
              canonicalUrl,
              DIGITAL_MARKETING_SERVICES.map((s) => ({
                name: s.title,
                description: s.description,
              }))
            ),
            buildFaqSchema(DIGITAL_MARKETING_FAQ),
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Digital Marketing Services', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/pricing/website-development': {
      const title = `Harga Jasa Pembuatan Website Perusahaan | ${BRAND_NAME}`;
      const description =
        'Daftar harga jasa pembuatan website mulai Rp2.900.000 (Essential), Rp5.900.000 (Professional), Rp11.900.000 (Business), hingga paket Enterprise custom.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            buildServiceOffersSchema(
              'Website Development Pricing Packages',
              description,
              canonicalUrl,
              PRICING_PACKAGES.map((pkg) => ({
                name: `Paket ${pkg.name} Website Development`,
                description: pkg.description,
                price: pkg.startingPrice,
                priceCurrency: 'IDR',
              }))
            ),
            buildFaqSchema(WEBSITE_DEVELOPMENT_FAQ),
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Website Development Pricing', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/pricing/mobile-application-development': {
      const title = `Harga Pembuatan Aplikasi Android & iOS | ${BRAND_NAME}`;
      const description =
        'Biaya jasa pembuatan aplikasi mobile Android & iOS mulai Rp25.000.000 hingga Enterprise Custom Solution, termasuk backend, database, dan dashboard admin.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            buildServiceOffersSchema(
              'Mobile Application Development Pricing Packages',
              description,
              canonicalUrl,
              MOBILE_APP_PACKAGES.map((pkg) => ({
                name: pkg.name,
                description: pkg.description,
                price: pkg.startingPrice ?? undefined,
                priceCurrency: 'IDR',
              }))
            ),
            buildFaqSchema(MOBILE_APPLICATION_FAQ),
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Mobile Application Pricing', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/pricing/digital-marketing': {
      const title = `Harga Jasa Google Ads & Digital Marketing | ${BRAND_NAME}`;
      const description =
        'Paket biaya jasa Google Ads management bulanan mulai Rp1.500.000/bulan (Management Fee Only — Advertising Budget Not Included) untuk bisnis di Indonesia.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            buildServiceOffersSchema(
              'Google Ads Management Pricing Packages',
              description,
              canonicalUrl,
              DIGITAL_MARKETING_PACKAGES.map((pkg) => ({
                name: `Google Ads Management ${pkg.name} (${pkg.campaignQuota})`,
                description: pkg.description,
                price: pkg.startingPrice,
                priceCurrency: 'IDR',
              }))
            ),
            buildFaqSchema(DIGITAL_MARKETING_FAQ),
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Digital Marketing Pricing', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/demos': {
      const title = `Demo Website & Aplikasi Mobile Bisnis | ${BRAND_NAME}`;
      const description =
        'Coba langsung 25+ demo website lintas industri (toko online, klinik, hotel, properti) serta demo aplikasi mobile TumpangGo & Marketplace sebelum membangun.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            {
              '@type': 'CollectionPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: title,
              description,
              isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
            },
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Demo Website & Aplikasi', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/about': {
      const title = isEn
        ? `About Us — Software & IT Solutions | ${BRAND_NAME}`
        : `Tentang Kami — Solusi Software & IT | ${BRAND_NAME}`;
      const description = isEn
        ? 'Your IT consulting and custom software development partner in Indonesia for websites, web applications, Android & iOS mobile apps, and digital marketing.'
        : 'Partner IT consulting dan custom software development di Indonesia untuk pembuatan website, web application, aplikasi mobile Android & iOS, dan digital marketing.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            {
              '@type': 'AboutPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: title,
              description,
              mainEntity: { '@id': `${SITE_ORIGIN}/#organization` },
            },
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'About Us', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/portfolio': {
      const title = `Portfolio Sistem Web & Aplikasi Bisnis | ${BRAND_NAME}`;
      const description =
        'Studi kasus arsitektur software development dan web application: e-commerce headless, sistem reservasi klinik, ERP logistik multi-gudang, dan portal fintech.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            {
              '@type': 'CollectionPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: title,
              description,
            },
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Portfolio', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/konsultasi': {
      const title = `Konsultasi Proyek & Penawaran Harga | ${BRAND_NAME}`;
      const description =
        'Jadwalkan konsultasi proyek jasa website, custom software, aplikasi Android & iOS, atau Google Ads & SEO bersama konsultan Smart Tech Digital Indonesia.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            {
              '@type': 'ContactPage',
              '@id': `${canonicalUrl}#webpage`,
              url: canonicalUrl,
              name: title,
              description,
              mainEntity: { '@id': `${SITE_ORIGIN}/#organization` },
            },
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Konsultasi', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    case '/privacy': {
      const title = `Kebijakan Privasi & Perlindungan Data | ${BRAND_NAME}`;
      const description =
        'Kebijakan privasi, tata kelola data prospek dan akses demo, serta formulir permohonan penghapusan data pribadi sesuai UU PDP di Smart Tech Digital Indonesia.';
      return {
        canonicalPath,
        canonicalUrl,
        title,
        description,
        robots: 'index, follow',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            organization,
            buildBreadcrumbSchema([
              { name: 'Home', url: `${SITE_ORIGIN}/` },
              { name: 'Privacy Policy', url: canonicalUrl },
            ]),
          ],
        },
      };
    }

    default: {
      return {
        canonicalPath,
        canonicalUrl,
        title: BRAND_NAME,
        description:
          'Smart Tech Digital Indonesia — Website Development, Mobile Application Development & Digital Marketing.',
        robots: 'index, follow',
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE,
        ogImageAlt: `Logo ${BRAND_NAME}`,
        isPublicIndexable: true,
        isKnownRoute: true,
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [organization, website],
        },
      };
    }
  }
}

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLdScript(data: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('smarttech-jsonld');
  if (!data) {
    if (existing) existing.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'smarttech-jsonld';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function applyRouteSeoToDocument(
  rawPath: string,
  lang: 'id' | 'en' = 'id'
): RouteSeoMetadata {
  const seo = getRouteSeoMetadata(rawPath, lang);
  if (typeof document === 'undefined') return seo;

  document.documentElement.lang = lang;
  document.title = seo.title;
  upsertMetaTag('name', 'description', seo.description);
  upsertMetaTag('name', 'robots', seo.robots);
  upsertCanonicalLink(seo.canonicalUrl);

  upsertMetaTag('property', 'og:type', seo.ogType);
  upsertMetaTag('property', 'og:site_name', BRAND_NAME);
  upsertMetaTag('property', 'og:locale', lang === 'en' ? 'en_US' : 'id_ID');
  upsertMetaTag('property', 'og:title', seo.title);
  upsertMetaTag('property', 'og:description', seo.description);
  upsertMetaTag('property', 'og:url', seo.canonicalUrl);
  upsertMetaTag('property', 'og:image', seo.ogImage);
  upsertMetaTag('property', 'og:image:alt', seo.ogImageAlt);

  upsertMetaTag('name', 'twitter:card', 'summary');
  upsertMetaTag('name', 'twitter:title', seo.title);
  upsertMetaTag('name', 'twitter:description', seo.description);
  upsertMetaTag('name', 'twitter:image', seo.ogImage);

  upsertJsonLdScript(seo.jsonLd);
  return seo;
}
