import React from 'react';
import { getIndustryBrand } from '../../../data/industryBrandConfig';

/**
 * 24 bespoke inline SVG brand emblems — one tailored visual identity mark per simulated business.
 */
const BrandGlyph: React.FC<{ slug: string; stroke: string; accent: string }> = ({
  slug,
  stroke,
  accent,
}) => {
  switch (slug) {
    case 'toko-baju': // AURA Atelier: minimalist architectural A-monogram frame
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="28" height="28" stroke={accent} strokeWidth="1.5" />
          <path d="M9 23L16 8L23 23M12 18.5H20" stroke={stroke} strokeWidth="1.8" strokeLinecap="square" />
        </svg>
      );
    case 'toko-sepatu': // STRIDE Lab: kinetic forward speed wing
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M5 22L14 10H26L18 18H27L12 24H5Z" fill={stroke} />
          <path d="M18 8H27L24 12H15L18 8Z" fill={accent} />
        </svg>
      );
    case 'elektronik': // TECHNOVA Store: precision processor node
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <rect x="8" y="8" width="16" height="16" rx="2" stroke={stroke} strokeWidth="2" />
          <rect x="13" y="13" width="6" height="6" fill={accent} />
          <path d="M12 4V8M20 4V8M12 24V28M20 24V28M4 12H8M4 20H8M24 12H28M24 20H28" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'supermarket': // FRESHMART: botanical double leaf
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M7 22C7 12 15 6 25 6C25 16 19 24 9 24" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M8 24L20 12" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <circle cx="10" cy="11" r="2.5" fill={accent} />
        </svg>
      );
    case 'skincare': // Lumina Botanica: clean botanical droplet & halo
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M16 5C16 5 8 13.5 8 19.5C8 24 11.6 27 16 27C20.4 27 24 24 24 19.5C24 13.5 16 5 16 5Z" stroke={stroke} strokeWidth="1.8" />
          <circle cx="16" cy="19.5" r="3.2" fill={accent} />
        </svg>
      );
    case 'furniture': // KAYU Living: timber mortise & minimalist arch chair
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M7 25V12C7 8.5 10 6 16 6C22 6 25 8.5 25 12V25" stroke={stroke} strokeWidth="2" strokeLinecap="square" />
          <path d="M7 17H25M12 17V25M20 17V25" stroke={accent} strokeWidth="1.8" />
        </svg>
      );
    case 'bengkel': // AutoSpeed Garage: precision tachometer gauge
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M6 22A11 11 0 1 1 26 22" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M16 18L22 11" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="16" cy="18" r="2.5" fill={stroke} />
        </svg>
      );
    case 'detailing': // GlossPro Auto Care: liquid gloss diamond shield
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M16 4L26 9V17C26 22.5 21.5 26.2 16 28C10.5 26.2 6 22.5 6 17V9L16 4Z" stroke={stroke} strokeWidth="2" />
          <path d="M16 10L18.5 15.5L24 17L18.5 18.5L16 24L13.5 18.5L8 17L13.5 15.5L16 10Z" fill={accent} />
        </svg>
      );
    case 'rental-mobil': // DRIVEON Rent: road horizon & motion arc
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" stroke={stroke} strokeWidth="2" />
          <path d="M9 21L14 11H18L23 21" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          <path d="M16 13V19" stroke={stroke} strokeWidth="1.8" strokeDasharray="2 2" />
        </svg>
      );
    case 'airport-transfer': // PRIME Transfer: executive aviation wing crest
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M4 13H12L16 19L20 13H28L23 21H9L4 13Z" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M13 10L16 7L19 10" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'hotel-resort': // GRAND ARUNA Resort: rising coastal sun & sanctuary arch
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M6 23H26" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M9 23V15C9 11.1 12.1 8 16 8C19.9 8 23 11.1 23 15V23" stroke={stroke} strokeWidth="1.8" />
          <circle cx="16" cy="15" r="3" fill={accent} />
        </svg>
      );
    case 'villa-homestay': // VILLA NATURE: tropical pavilion roof & leaf
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M5 17L16 7L27 17" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9 15V24H23V15" stroke={stroke} strokeWidth="1.8" />
          <path d="M16 24V17C16 17 19.5 16.5 20.5 19" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'restoran': // Nusantara Bistro: heritage culinary bowl & spice flame
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M6 17H26C26 22 21.5 25 16 25C10.5 25 6 22 6 17Z" stroke={stroke} strokeWidth="2" />
          <path d="M16 6C18.5 8.5 18.5 11.5 16 13.5C13.5 11.5 13.5 8.5 16 6Z" fill={accent} />
          <path d="M11 10C12 11.2 12 12.6 11 13.6M21 10C22 11.2 22 12.6 21 13.6" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'kafe': // Kopi Seduh Jiwa: artisan pour-over cup & coffee bean
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M7 13H21V19C21 22.3 18.3 25 15 25H13C9.7 25 7 22.3 7 19V13Z" stroke={stroke} strokeWidth="2" />
          <path d="M21 15H24C25.4 15 26.5 16.1 26.5 17.5C26.5 18.9 25.4 20 24 20H21" stroke={stroke} strokeWidth="1.8" />
          <path d="M12 8C13 9.2 13 10.2 12 11M16 7C17 8.4 17 9.6 16 11" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'travel-agency': // EXPLORE Indonesia: refined compass rose
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" stroke={stroke} strokeWidth="1.8" />
          <path d="M16 7L19 16L16 25L13 16L16 7Z" stroke={accent} strokeWidth="1.6" fill={accent} fillOpacity="0.28" />
          <circle cx="16" cy="16" r="1.8" fill={stroke} />
        </svg>
      );
    case 'adventure-tour': // ADVENTURE X: twin expedition peaks
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M4 24L13 9L19 18L22.5 13L28 24H4Z" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M11 13L13 15L15.5 13" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'properti': // Grand Horizon Property: skyline monolith & roof line
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M5 25V14L13 8V25M13 14L20 10V25M20 16L27 13V25M4 25H28" stroke={stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <rect x="8.5" y="16" width="2" height="3" fill={accent} />
          <rect x="15.5" y="16" width="2" height="3" fill={accent} />
        </svg>
      );
    case 'developer-properti': // HORIZON Residence: architectural frame H-monogram
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M6 6H26V26H6V6Z" stroke={accent} strokeWidth="1.5" />
          <path d="M11 10V22M21 10V22M11 16H21" stroke={stroke} strokeWidth="2.1" />
        </svg>
      );
    case 'klinik-medis': // MEDICARE Clinic: clinical trust shield & cross
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <rect x="5" y="5" width="22" height="22" rx="6" stroke={stroke} strokeWidth="1.8" />
          <path d="M16 10V22M10 16H22" stroke={accent} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'klinik-gigi': // DENTALUX: radiant dental smile arc & prism spark
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" stroke={stroke} strokeWidth="1.8" />
          <path d="M10.5 17C12 20.5 20 20.5 21.5 17" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M21 9L22 11.5L24.5 12.5L22 13.5L21 16L20 13.5L17.5 12.5L20 11.5L21 9Z" fill={accent} />
        </svg>
      );
    case 'kursus-online': // SKILLUP Academy: ascending growth chevron & node
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M7 22L16 12L25 22" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 15L16 9.5L21 15" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="16" cy="22" r="2.2" fill={accent} />
        </svg>
      );
    case 'kursus-bahasa': // GLOBAL Learning: globe meridian mark
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <circle cx="16" cy="16" r="10.5" stroke={stroke} strokeWidth="1.8" />
          <ellipse cx="16" cy="16" rx="5" ry="10.5" stroke={stroke} strokeWidth="1.6" />
          <path d="M6 16H26" stroke={accent} strokeWidth="2" />
        </svg>
      );
    case 'wedding-organizer': // EVERAFTER Wedding: intertwined rings & petal
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <circle cx="13" cy="17" r="6.5" stroke={stroke} strokeWidth="1.6" />
          <circle cx="19.5" cy="17" r="6.5" stroke={accent} strokeWidth="1.6" />
          <path d="M16 7L17.5 10L16 12L14.5 10L16 7Z" fill={accent} />
        </svg>
      );
    case 'event-venue': // GRAND HALL: classical architectural colonnade
    default:
      return (
        <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
          <path d="M5 11L16 6L27 11H5Z" stroke={accent} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8 14V23M13.5 14V23M18.5 14V23M24 14V23M5 25H27" stroke={stroke} strokeWidth="2" strokeLinecap="square" />
        </svg>
      );
  }
};

export interface DemoBrandMarkProps {
  slug: string;
  businessName: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'on-nav' | 'on-dark' | 'on-light';
  showWordmark?: boolean;
}

export const DemoBrandMark: React.FC<DemoBrandMarkProps> = ({
  slug,
  businessName,
  subtitle,
  size = 'md',
  tone = 'on-nav',
  showWordmark = true,
}) => {
  const brand = getIndustryBrand(slug);

  const iconBoxSize =
    size === 'sm' ? 'w-7 h-7 p-1' : size === 'lg' ? 'w-11 h-11 p-1.5' : 'w-9 h-9 p-1.5';
  const textSize =
    size === 'sm' ? 'text-sm sm:text-base' : size === 'lg' ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg';

  const inkColor =
    tone === 'on-nav'
      ? brand.palette.navInk
      : tone === 'on-dark'
        ? brand.palette.footerInk
        : brand.palette.isDarkCanvas
          ? '#111827'
          : brand.palette.ink;

  const mutedColor =
    tone === 'on-nav'
      ? brand.palette.navMuted
      : tone === 'on-dark'
        ? brand.palette.footerMuted
        : brand.palette.isDarkCanvas
          ? '#475569'
          : brand.palette.mutedInk;

  const emblemBg =
    tone === 'on-light' ? brand.palette.primary : 'rgba(255, 255, 255, 0.08)';
  const glyphStroke =
    tone === 'on-light' ? brand.palette.primaryInk : inkColor;
  const glyphAccent =
    tone === 'on-light'
      ? brand.palette.accent === brand.palette.primary
        ? brand.palette.specSwatches[2]
        : brand.palette.accent
      : brand.palette.accent;

  return (
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <span
        className={`${iconBoxSize} shrink-0 inline-flex items-center justify-center border`}
        style={{
          backgroundColor: emblemBg,
          borderColor: tone === 'on-light' ? brand.palette.primary : brand.palette.accent,
          borderRadius: brand.shape.buttonRadius === '9999px' ? '0.625rem' : brand.shape.cardRadius,
        }}
      >
        <BrandGlyph slug={slug} stroke={glyphStroke} accent={glyphAccent} />
      </span>

      {showWordmark && (
        <span className="min-w-0 flex flex-col">
          <span
            className={`${textSize} font-bold leading-none whitespace-nowrap truncate`}
            style={{
              fontFamily: brand.typography.headingFont,
              letterSpacing: brand.typography.wordmarkTracking,
              textTransform: brand.typography.wordmarkUppercase ? 'uppercase' : 'none',
              color: inkColor,
            }}
          >
            {businessName}
          </span>
          {subtitle && (
            <span
              className="text-[11px] leading-tight mt-0.5 truncate"
              style={{ color: mutedColor }}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
};
