/**
 * ÉLANE BOUTIQUE — Frontend-Only Fashion Rental & Online Boutique Demo Data
 *
 * Three strictly separated fashion categories:
 * 1. Wedding Collection — Bridal & Groom Attire ONLY
 * 2. Party Wear & Family Collection — Coordinated Family Matching & Event Guest Outfits
 * 3. Chinese Traditional Wear — Red Cheongsam, Qipao, Chinese Bridal, Groom & Family Sets
 *
 * All products, prices, codes, and appointment availability are frontend sample data.
 */

export type ElaneCategorySlug =
  | 'wedding-collection'
  | 'party-wear-family'
  | 'chinese-collection';

export type ElaneColorTone =
  | 'Warm Ivory'
  | 'Midnight Black'
  | 'Pearl Champagne'
  | 'Burgundy'
  | 'Champagne Gold'
  | 'Soft Sage'
  | 'Imperial Crimson';

export interface ElaneProductGalleryView {
  id: string;
  label: string;
  image: string;
  objectPosition: string;
  scaleClass?: string;
}

export interface ElaneProduct {
  id: string;
  slug: string;
  code: string;
  name: string;
  category: ElaneCategorySlug;
  categoryLabel: string;
  subcategory: string;
  shortDescription: string;
  description: string;
  editorialNote: string;
  rentalPrice: number | null;
  purchasePrice: number | null;
  availableForRent: boolean;
  availableForBuy: boolean;
  availabilityStatus: 'Available' | 'Limited Stock' | 'By Appointment';
  sizes: string[];
  colors: { name: ElaneColorTone; hex: string }[];
  material: string;
  careInstructions: string[];
  silhouette: string;
  featured: boolean;
  newArrival: boolean;
  primaryImage: string;
  primaryImagePosition: string;
  gallery: ElaneProductGalleryView[];
}

export interface ElaneCategoryMeta {
  slug: ElaneCategorySlug;
  route: string;
  name: string;
  navLabel: string;
  eyebrow: string;
  targetAudience: string;
  attireSummary: string;
  headline: string;
  subheadline: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  semHighlights: string[];
  subcategories: string[];
  heroImage: string;
  heroImageAlt: string;
  heroImagePosition: string;
  cardImage: string;
  cardImageAlt: string;
  cardImagePosition: string;
  editorialCta: string;
}

export type AppointmentSessionId = 'session-1' | 'session-2' | 'session-3';

export interface AppointmentSessionDef {
  id: AppointmentSessionId;
  code: string;
  label: string;
  timeRange: string;
  periodLabel: string;
  description: string;
}

export interface ElaneCartItem {
  key: string;
  productId: string;
  name: string;
  code: string;
  categoryLabel: string;
  image: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
}

export interface ElaneDemoBooking {
  reference: string;
  customerName: string;
  email: string;
  whatsapp: string;
  productId: string;
  productName: string;
  productCode: string;
  productImage: string;
  selectedSize: string;
  appointmentDate: string; // YYYY-MM-DD
  sessionId: AppointmentSessionId;
  sessionLabel: string;
  sessionTime: string;
  rentalPrice: number;
  notes: string;
  createdAt: string;
}

export interface ElaneDemoOrder {
  orderReference: string;
  customerName: string;
  email: string;
  whatsapp: string;
  address: string;
  city: string;
  postalCode: string;
  notes: string;
  items: ElaneCartItem[];
  subtotal: number;
  shippingCost: number;
  grandTotal: number;
  createdAt: string;
}

export const ELANE_BRAND = {
  name: 'ÉLANE BOUTIQUE',
  wordmark: 'ÉLANE',
  submark: 'BOUTIQUE',
  tagline: 'Dress Beautifully. Celebrate Every Moment.',
  positioning: 'Premium Fashion Rental & Boutique',
  demoBannerNotice:
    'Frontend Showcase Demo — Sample collection data & simulated transactions for Smart Tech Digital Indonesia.',
  palette: {
    burgundy: '#6D263D',
    burgundyDark: '#531C2E',
    champagneGold: '#C7A46A',
    warmIvory: '#F8F5EF',
    softBeige: '#E8DFD2',
    deepBrown: '#382B29',
    pureWhite: '#FFFFFF',
  },
} as const;

export const ELANE_IMAGES = {
  heroEditorial: '/images/demo/boutique/elane_hero_editorial_1797127873114.jpg',
  // 1. Wedding Collection (Bride & Groom Exclusive Imagery)
  weddingCouple: '/images/demo/boutique/elane_wedding_couple_1797128539465.jpg',
  weddingBridalGown:
    '/images/demo/boutique/elane_wedding_bridal_gown_1797127874655.jpg',
  weddingReceptionDress:
    '/images/demo/boutique/elane_wedding_reception_dress_1797127873745.jpg',
  weddingGroomSuit: '/images/demo/boutique/elane_groom_suit_1797128541685.jpg',
  // 2. Party Wear & Family Collection (Coordinated Family Exclusive Imagery)
  familyBurgundySet:
    '/images/demo/boutique/elane_family_burgundy_1797128544198.jpg',
  familyChampagneSet:
    '/images/demo/boutique/elane_family_champagne_1797128544810.jpg',
  // 3. Chinese Traditional Wear (Chinese Heritage Exclusive Imagery)
  chineseImperialQipao:
    '/images/demo/boutique/elane_chinese_imperial_qipao_1797127873780.jpg',
  chineseGroomFamily:
    '/images/demo/boutique/elane_chinese_groom_family_1797128544700.jpg',
} as const;

export const ELANE_CATEGORIES: Record<ElaneCategorySlug, ElaneCategoryMeta> = {
  'wedding-collection': {
    slug: 'wedding-collection',
    route: '/elane-boutique/wedding-collection',
    name: 'Wedding Collection',
    navLabel: 'Wedding Collection',
    eyebrow: 'Collection 01 · Bride & Groom Attire',
    targetAudience: 'Bride & Groom (Pasangan Pengantin)',
    attireSummary:
      'Bridal wedding gowns, groom wedding suits & tuxedos, ceremony and reception attire.',
    headline: 'The Perfect Attire for Your Wedding Day.',
    subheadline:
      'Exclusively curated for brides and grooms — timeless French lace bridal gowns, bespoke groom tuxedos, and graceful ceremony-to-reception silhouettes.',
    description:
      'Discover an elegant collection of bridal and groom attire designed for your most meaningful celebration. From timeless bridal gowns to sophisticated groom outfits, find the perfect look for your wedding day.',
    seoTitle:
      'Wedding Collection — Bridal Gown & Groom Wedding Suit Rental | ÉLANE BOUTIQUE',
    seoDescription:
      'Explore wedding dress rental, bridal gown rental, groom wedding suit rental, and complete bride & groom wedding attire at ÉLANE BOUTIQUE.',
    seoKeywords: [
      'wedding dress rental',
      'bridal gown rental',
      'groom wedding suit rental',
      'wedding attire rental',
    ],
    semHighlights: [
      'Bridal Gowns & Groom Suits Exclusively',
      'Private Couple Fitting Appointments',
      'Ceremony, Reception & Pre-Wedding Looks',
    ],
    subcategories: [
      'Bridal Wedding Gowns',
      'Modern Wedding Dresses',
      'Traditional Bridal Dresses',
      'Wedding Reception Gowns',
      'Groom Wedding Suits',
      'Groom Traditional Attire',
      'Engagement & Pre-Wedding Outfits',
      'Wedding Ceremony Collection',
    ],
    heroImage: ELANE_IMAGES.weddingCouple,
    heroImageAlt:
      'Bride in ivory French lace wedding gown and groom in classic black tuxedo — ÉLANE BOUTIQUE Wedding Collection',
    heroImagePosition: 'object-[50%_18%]',
    cardImage: ELANE_IMAGES.weddingCouple,
    cardImageAlt:
      'Bride and groom wedding couple attire — ÉLANE BOUTIQUE Wedding Collection',
    cardImagePosition: 'object-[50%_18%]',
    editorialCta: 'Explore Wedding Collection',
  },
  'party-wear-family': {
    slug: 'party-wear-family',
    route: '/elane-boutique/party-wear-family',
    name: 'Party Wear & Family Collection',
    navLabel: 'Party Wear & Family',
    eyebrow: 'Collection 02 · Family Matching & Occasion Wear',
    targetAudience: 'Families, Relatives & Event Guests (Keluarga & Tamu Acara)',
    attireSummary:
      'Family matching outfits, coordinated parents & kids sets, bridesmaid/groomsmen & group celebration wear.',
    headline: 'Celebrate Together in Beautifully Coordinated Outfits.',
    subheadline:
      'Harmoniously matched family outfits for parents, children, and extended relatives attending weddings, milestone dinners, and formal family celebrations.',
    description:
      'Discover coordinated family occasion wear designed to bring elegance and harmony to every celebration. From matching family outfits to elegant formal attire, create a beautiful and memorable appearance together.',
    seoTitle:
      'Party Wear & Family Collection — Family Matching Outfits & Formal Wear Rental | ÉLANE BOUTIQUE',
    seoDescription:
      'Rent or purchase coordinated family matching outfits, family wedding outfit rental, matching family dresses, and family formal wear at ÉLANE BOUTIQUE.',
    seoKeywords: [
      'family matching outfits',
      'family wedding outfit rental',
      'family party wear',
      'matching family dresses',
      'family formal wear rental',
    ],
    semHighlights: [
      'Coordinated Parents & Kids Matching Sets',
      'Harmonious Wedding Guest & Group Palettes',
      'Flexible Family Fitting & Sizing Options',
    ],
    subcategories: [
      'Family Matching Outfits',
      'Family Wedding Guest Attire',
      'Mother & Daughter Matching Dresses',
      'Father & Son Matching Outfits',
      'Family Formal Wear',
      'Bridesmaid & Groomsmen Outfits',
      'Wedding Guest Dresses',
      'Group Celebration Outfits',
    ],
    heroImage: ELANE_IMAGES.familyBurgundySet,
    heroImageAlt:
      'Family wearing coordinated burgundy formal matching party outfits — ÉLANE BOUTIQUE Party Wear & Family Collection',
    heroImagePosition: 'object-[50%_16%]',
    cardImage: ELANE_IMAGES.familyBurgundySet,
    cardImageAlt:
      'Coordinated family matching outfits in burgundy and gold — ÉLANE BOUTIQUE Family Collection',
    cardImagePosition: 'object-[50%_16%]',
    editorialCta: 'Explore Family Collection',
  },
  'chinese-collection': {
    slug: 'chinese-collection',
    route: '/elane-boutique/chinese-collection',
    name: 'Chinese Traditional Wear',
    navLabel: 'Chinese Collection',
    eyebrow: 'Collection 03 · Heritage Chinese Couture',
    targetAudience:
      'Traditional Chinese Celebrations & Weddings (Busana Tradisional Chinese)',
    attireSummary:
      'Red Cheongsam, Traditional Qipao, Chinese Bridal & Groom Attire, and coordinated Chinese Family Sets.',
    headline: 'Celebrate Tradition with Timeless Chinese Elegance.',
    subheadline:
      'Authentic crimson red cheongsams, finely embroidered silk qipaos, imperial groom suits, and matching Chinese family attire for Sangjit, tea ceremonies, and festive gatherings.',
    description:
      'Explore a curated collection of traditional Chinese-inspired attire featuring elegant silhouettes, intricate embroidery, and iconic festive colors for weddings, celebrations, and special occasions.',
    seoTitle:
      'Chinese Traditional Wear — Red Cheongsam & Qipao Rental | ÉLANE BOUTIQUE',
    seoDescription:
      'Discover cheongsam rental, qipao rental, Chinese wedding dress rental, imperial groom attire, and Chinese traditional outfit rental at ÉLANE BOUTIQUE.',
    seoKeywords: [
      'cheongsam rental',
      'qipao rental',
      'chinese wedding dress rental',
      'red cheongsam',
      'chinese traditional outfit rental',
    ],
    semHighlights: [
      'Authentic Crimson Silk & Gold Embroidery',
      'Chinese Bridal, Groom & Family Heritage Sets',
      'Tailored Mandarin Collar Craftsmanship',
    ],
    subcategories: [
      'Red Cheongsam',
      'Traditional Qipao',
      'Chinese Wedding Attire',
      'Chinese Bridal Collection',
      'Chinese Groom Attire',
      'Chinese Family Matching Outfits',
      'Luxury Embroidered Dresses',
      'Festive Chinese Outfits',
    ],
    heroImage: ELANE_IMAGES.chineseImperialQipao,
    heroImageAlt:
      'Crimson red embroidered silk Cheongsam Qipao — ÉLANE BOUTIQUE Chinese Traditional Wear',
    heroImagePosition: 'object-[50%_15%]',
    cardImage: ELANE_IMAGES.chineseImperialQipao,
    cardImageAlt:
      'Model wearing red embroidered traditional Chinese Qipao Cheongsam — ÉLANE BOUTIQUE',
    cardImagePosition: 'object-[50%_15%]',
    editorialCta: 'Explore Chinese Collection',
  },
};

export const ELANE_CATEGORY_ORDER: ElaneCategorySlug[] = [
  'wedding-collection',
  'party-wear-family',
  'chinese-collection',
];

export const ELANE_PRODUCTS: ElaneProduct[] = [
  // =========================================================================
  // 1. WEDDING COLLECTION — BRIDE & GROOM ATTIRE ONLY (Wedding-Exclusive Visuals)
  // =========================================================================
  {
    id: 'eln-wc-01',
    slug: 'aurora-bridal-gown',
    code: 'ELN-WC-01',
    name: 'Aurora Bridal Gown',
    category: 'wedding-collection',
    categoryLabel: 'Wedding Collection',
    subcategory: 'Bridal Wedding Gowns',
    shortDescription:
      'Timeless ivory French lace bridal gown with sculpted couture bodice and flowing cathedral train.',
    description:
      'Crafted exclusively for the bride’s ceremony entrance, the Aurora Bridal Gown unites hand-placed Chantilly lace with a luminous warm-ivory silk skirt that drapes effortlessly down the aisle.',
    editorialNote:
      'Designed for church ceremonies, garden vows, and classic ballroom weddings.',
    rentalPrice: 4800000,
    purchasePrice: 18500000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: [{ name: 'Warm Ivory', hex: '#F8F5EF' }],
    material: 'French Chantilly Lace, Silk Organza & Duchesse Satin Lining',
    careInstructions: [
      'Specialist bridal preservation cleaning only',
      'Handle delicate floral lace appliqués gently when dressing',
      'Hang from internal satin loops inside breathable bridal garment bag',
    ],
    silhouette: 'Classic A-Line Bridal Gown with Cathedral Train',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.weddingBridalGown,
    primaryImagePosition: 'object-[50%_14%]',
    gallery: [
      {
        id: 'full',
        label: 'Full Bridal Silhouette',
        image: ELANE_IMAGES.weddingBridalGown,
        objectPosition: 'object-[50%_14%]',
      },
      {
        id: 'lace',
        label: 'French Lace Bodice',
        image: ELANE_IMAGES.weddingBridalGown,
        objectPosition: 'object-[50%_24%]',
        scaleClass: 'scale-[1.36]',
      },
      {
        id: 'couple',
        label: 'Couple Styling',
        image: ELANE_IMAGES.weddingCouple,
        objectPosition: 'object-[50%_18%]',
      },
    ],
  },
  {
    id: 'eln-wc-02',
    slug: 'amara-luxury-wedding-dress',
    code: 'ELN-WC-02',
    name: 'Amara Luxury Wedding Dress',
    category: 'wedding-collection',
    categoryLabel: 'Wedding Collection',
    subcategory: 'Modern Wedding Dresses',
    shortDescription:
      'Contemporary bridal dress pairing architectural lace sleeves with sleek pearl-trimmed veil harmony.',
    description:
      'Designed for modern brides seeking understated grandeur, the Amara Luxury Wedding Dress balances high-neck botanical lace transparency with a tailored hourglass line that transitions gracefully from vows to portraits.',
    editorialNote:
      'Pairs seamlessly with our Classic Groom Tuxedo for coordinated bridal portraits.',
    rentalPrice: 5200000,
    purchasePrice: 19800000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: [
      { name: 'Warm Ivory', hex: '#F8F5EF' },
      { name: 'Pearl Champagne', hex: '#E8DFD2' },
    ],
    material: 'Embroidered Silk Tulle & Sculpted Italian Mikado Underlayer',
    careInstructions: [
      'Bridal couture dry clean only',
      'Steam lightly from reverse side before ceremony',
      'Keep stored upright in protective atelier garment carrier',
    ],
    silhouette: 'Modern Tailored Bridal Column with Soft Sweep Train',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.weddingCouple,
    primaryImagePosition: 'object-[36%_18%]',
    gallery: [
      {
        id: 'full',
        label: 'Bridal Couple Look',
        image: ELANE_IMAGES.weddingCouple,
        objectPosition: 'object-[50%_18%]',
      },
      {
        id: 'detail',
        label: 'High-Neck Lace Detail',
        image: ELANE_IMAGES.weddingCouple,
        objectPosition: 'object-[42%_24%]',
        scaleClass: 'scale-[1.4]',
      },
      {
        id: 'gown',
        label: 'Ceremony Drape',
        image: ELANE_IMAGES.weddingBridalGown,
        objectPosition: 'object-[50%_68%]',
        scaleClass: 'scale-[1.24]',
      },
    ],
  },
  {
    id: 'eln-wc-03',
    slug: 'seraphina-wedding-gown',
    code: 'ELN-WC-03',
    name: 'Seraphina Wedding Gown',
    category: 'wedding-collection',
    categoryLabel: 'Wedding Collection',
    subcategory: 'Traditional Bridal Dresses',
    shortDescription:
      'Archival couture bridal gown reserved exclusively for private atelier wedding rentals.',
    description:
      'Part of our heirloom bridal archive, the Seraphina Wedding Gown showcases structured corset tailoring and layered silk organza volume. Offered exclusively through scheduled bridal rental appointments.',
    editorialNote:
      'Atelier Rental Exclusive — includes dedicated private bridal fitting.',
    rentalPrice: 5600000,
    purchasePrice: null,
    availableForRent: true,
    availableForBuy: false,
    availabilityStatus: 'By Appointment',
    sizes: ['XS', 'S', 'M'],
    colors: [{ name: 'Warm Ivory', hex: '#F8F5EF' }],
    material: 'Heirloom Guipure Lace & Layered Silk Organza',
    careInstructions: [
      'Cleaned and pressed exclusively by ÉLANE bridal specialists',
      'Avoid fragrance or self-tanner contact prior to ceremony',
      'Return in original atelier garment carrier after wedding',
    ],
    silhouette: 'Regal Couture Bridal Gown',
    featured: false,
    newArrival: false,
    primaryImage: ELANE_IMAGES.weddingBridalGown,
    primaryImagePosition: 'object-[50%_24%]',
    gallery: [
      {
        id: 'full',
        label: 'Atelier Portrait',
        image: ELANE_IMAGES.weddingBridalGown,
        objectPosition: 'object-[50%_22%]',
        scaleClass: 'scale-[1.12]',
      },
      {
        id: 'bodice',
        label: 'Corset Lacework',
        image: ELANE_IMAGES.weddingBridalGown,
        objectPosition: 'object-[50%_18%]',
        scaleClass: 'scale-[1.45]',
      },
      {
        id: 'train',
        label: 'Silk Skirt Volume',
        image: ELANE_IMAGES.weddingBridalGown,
        objectPosition: 'object-[50%_78%]',
        scaleClass: 'scale-[1.25]',
      },
    ],
  },
  {
    id: 'eln-wc-04',
    slug: 'royal-groom-suit',
    code: 'ELN-WC-04',
    name: 'Royal Groom Suit',
    category: 'wedding-collection',
    categoryLabel: 'Wedding Collection',
    subcategory: 'Groom Wedding Suits',
    shortDescription:
      'Impeccably tailored midnight-black groom wedding suit with satin peak lapel and refined trouser drape.',
    description:
      'Tailored for poised wedding entrances, the Royal Groom Suit is cut from fine Super 150s Italian wool with hand-finished satin lapels, silk pocket trim, and balanced shoulder architecture for all-day ceremony comfort.',
    editorialNote:
      'Includes jacket, tailored formal trousers, and ivory pocket square.',
    rentalPrice: 2450000,
    purchasePrice: 9600000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [{ name: 'Midnight Black', hex: '#1B1F26' }],
    material: 'Super 150s Fine Merino Wool with Silk Satin Peak Lapels',
    careInstructions: [
      'Specialist menswear tailoring dry clean only',
      'Hang on contoured cedar suit hanger after wear',
      'Steam lightly to relax natural wool creases',
    ],
    silhouette: 'Structured Modern Tailored Groom Suit',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.weddingGroomSuit,
    primaryImagePosition: 'object-[50%_14%]',
    gallery: [
      {
        id: 'full',
        label: 'Full Groom Suit',
        image: ELANE_IMAGES.weddingGroomSuit,
        objectPosition: 'object-[50%_14%]',
      },
      {
        id: 'lapel',
        label: 'Satin Peak Lapel',
        image: ELANE_IMAGES.weddingGroomSuit,
        objectPosition: 'object-[50%_24%]',
        scaleClass: 'scale-[1.38]',
      },
      {
        id: 'couple',
        label: 'Paired with Bride',
        image: ELANE_IMAGES.weddingCouple,
        objectPosition: 'object-[64%_18%]',
      },
    ],
  },
  {
    id: 'eln-wc-05',
    slug: 'classic-groom-tuxedo',
    code: 'ELN-WC-05',
    name: 'Classic Groom Tuxedo',
    category: 'wedding-collection',
    categoryLabel: 'Wedding Collection',
    subcategory: 'Groom Traditional Attire',
    shortDescription:
      'Black-tie groom tuxedo featuring crisp silk bow tie styling and ceremonial evening elegance.',
    description:
      'A timeless cornerstone of wedding formalwear, the Classic Groom Tuxedo pairs deep midnight barathea wool with luminous grosgrain lapel trim and crisp pleated evening shirting for formal ceremonies and receptions.',
    editorialNote:
      'Tailored for black-tie receptions, evening vows, and formal bridal portraits.',
    rentalPrice: 2750000,
    purchasePrice: 10900000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [{ name: 'Midnight Black', hex: '#1B1F26' }],
    material: 'Formal Barathea Wool with Silk Grosgrain Facing',
    careInstructions: [
      'Formal menswear dry clean only',
      'Brush lightly with soft garment brush before storing',
      'Store inside breathable cotton suit bag',
    ],
    silhouette: 'Classic Black-Tie Groom Tuxedo',
    featured: false,
    newArrival: true,
    primaryImage: ELANE_IMAGES.weddingGroomSuit,
    primaryImagePosition: 'object-[50%_24%]',
    gallery: [
      {
        id: 'full',
        label: 'Tuxedo Cut',
        image: ELANE_IMAGES.weddingGroomSuit,
        objectPosition: 'object-[50%_22%]',
        scaleClass: 'scale-[1.12]',
      },
      {
        id: 'collar',
        label: 'Bow Tie & Lapel Detail',
        image: ELANE_IMAGES.weddingGroomSuit,
        objectPosition: 'object-[50%_18%]',
        scaleClass: 'scale-[1.45]',
      },
      {
        id: 'couple',
        label: 'Wedding Portrait',
        image: ELANE_IMAGES.weddingCouple,
        objectPosition: 'object-[62%_20%]',
      },
    ],
  },
  {
    id: 'eln-wc-06',
    slug: 'elegant-wedding-reception-dress',
    code: 'ELN-WC-06',
    name: 'Elegant Wedding Reception Dress',
    category: 'wedding-collection',
    categoryLabel: 'Wedding Collection',
    subcategory: 'Wedding Reception Gowns',
    shortDescription:
      'Luminous pearl-champagne off-shoulder bridal reception dress designed for graceful dinner toasts.',
    description:
      'Created specifically for the bride’s second look at evening wedding receptions, this pearl-champagne charmeuse gown frames the neckline with soft silk draping while allowing effortless movement throughout dinner and first dance.',
    editorialNote:
      'Ideal bridal reception change or intimate civil ceremony dress.',
    rentalPrice: 3600000,
    purchasePrice: 13900000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: [{ name: 'Pearl Champagne', hex: '#E8DFD2' }],
    material: 'Liquid Pearl-Champagne Silk Charmeuse with Corseted Interior',
    careInstructions: [
      'Delicate silk dry clean only',
      'Steam vertically at low temperature prior to reception',
      'Store draped inside breathable ivory garment bag',
    ],
    silhouette: 'Off-Shoulder Draped Bridal Reception Gown',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.weddingReceptionDress,
    primaryImagePosition: 'object-[50%_15%]',
    gallery: [
      {
        id: 'full',
        label: 'Full Reception Gown',
        image: ELANE_IMAGES.weddingReceptionDress,
        objectPosition: 'object-[50%_15%]',
      },
      {
        id: 'neckline',
        label: 'Off-Shoulder Drape',
        image: ELANE_IMAGES.weddingReceptionDress,
        objectPosition: 'object-[50%_20%]',
        scaleClass: 'scale-[1.36]',
      },
      {
        id: 'skirt',
        label: 'Charmeuse Sweep',
        image: ELANE_IMAGES.weddingReceptionDress,
        objectPosition: 'object-[50%_74%]',
        scaleClass: 'scale-[1.28]',
      },
    ],
  },

  // =========================================================================
  // 2. PARTY WEAR & FAMILY COLLECTION — COORDINATED FAMILY & GUEST ATTIRE ONLY
  // =========================================================================
  {
    id: 'eln-pf-01',
    slug: 'royal-burgundy-family-set',
    code: 'ELN-PF-01',
    name: 'Royal Burgundy Family Set',
    category: 'party-wear-family',
    categoryLabel: 'Party Wear & Family Collection',
    subcategory: 'Family Matching Outfits',
    shortDescription:
      'Signature coordinated 4-piece family set in deep burgundy silk and champagne gold trim for parents and children.',
    description:
      'Designed so the entire family arrives in effortless harmony, the Royal Burgundy Family Set pairs a flowing embroidered mother’s evening dress, tailored burgundy-charcoal father’s formal suit, matching daughter’s satin party dress, and coordinated son’s vest-blazer ensemble.',
    editorialNote:
      'Our signature Family Matching Set for weddings, milestone anniversaries, and formal portraits.',
    rentalPrice: 3850000,
    purchasePrice: 14800000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['Family S', 'Family M', 'Family L', 'Custom Family Mix'],
    colors: [
      { name: 'Burgundy', hex: '#6D263D' },
      { name: 'Champagne Gold', hex: '#C7A46A' },
    ],
    material: 'Heavyweight Mulberry Silk Satin, Tailored Wool Blend & Gold Embroidery',
    careInstructions: [
      'Dry clean all coordinated garments together to maintain uniform dye depth',
      'Steam lightly from reverse before family portrait session',
      'Store each piece on padded hangers inside shared family garment carrier',
    ],
    silhouette: 'Coordinated 4-Member Formal Family Ensemble',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.familyBurgundySet,
    primaryImagePosition: 'object-[50%_16%]',
    gallery: [
      {
        id: 'full',
        label: 'Complete Family Look',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[50%_16%]',
      },
      {
        id: 'parents',
        label: 'Parents Coordination',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[50%_20%]',
        scaleClass: 'scale-[1.32]',
      },
      {
        id: 'kids',
        label: 'Children Matching Details',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[58%_68%]',
        scaleClass: 'scale-[1.35]',
      },
    ],
  },
  {
    id: 'eln-pf-02',
    slug: 'champagne-gold-family-collection',
    code: 'ELN-PF-02',
    name: 'Champagne Gold Family Collection',
    category: 'party-wear-family',
    categoryLabel: 'Party Wear & Family Collection',
    subcategory: 'Family Wedding Guest Attire',
    shortDescription:
      'Multi-generational family wedding guest ensemble in luminous champagne gold satin and warm taupe tailoring.',
    description:
      'Crafted for extended families attending formal weddings and receptions, the Champagne Gold Family Collection harmonizes pleated champagne evening dresses with warm taupe-champagne tailored suits across adults, teens, and children.',
    editorialNote:
      'Especially popular for bride & groom parents, siblings, and family photo sessions.',
    rentalPrice: 4250000,
    purchasePrice: 16200000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['Family S', 'Family M', 'Family L', 'Extended Family Set'],
    colors: [
      { name: 'Champagne Gold', hex: '#C7A46A' },
      { name: 'Pearl Champagne', hex: '#E8DFD2' },
    ],
    material: 'Pleated Champagne Satin, Beaded Lace Bodices & Fine Taupe Wool',
    careInstructions: [
      'Delicate formal dry clean only',
      'Avoid pinning heavy corsages through pleated silk panels',
      'Hang pleated dresses full-length to preserve crisp vertical lines',
    ],
    silhouette: 'Multi-Generational Coordinated Family Wedding Attire',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.familyChampagneSet,
    primaryImagePosition: 'object-[50%_20%]',
    gallery: [
      {
        id: 'full',
        label: 'Extended Family Ensemble',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[50%_20%]',
      },
      {
        id: 'women',
        label: 'Pleated Champagne Dresses',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[32%_40%]',
        scaleClass: 'scale-[1.38]',
      },
      {
        id: 'men',
        label: 'Coordinated Taupe Suits',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[70%_40%]',
        scaleClass: 'scale-[1.36]',
      },
    ],
  },
  {
    id: 'eln-pf-03',
    slug: 'elegant-sage-family-outfit',
    code: 'ELN-PF-03',
    name: 'Elegant Sage Family Outfit',
    category: 'party-wear-family',
    categoryLabel: 'Party Wear & Family Collection',
    subcategory: 'Family Formal Wear',
    shortDescription:
      'Soft sage and champagne-beige coordinated formal family outfits suited for garden parties and daytime receptions.',
    description:
      'Combining airy pleated sage chiffon silhouettes with warm neutral tailored suiting, the Elegant Sage Family Outfit brings serene visual harmony to daytime celebrations, intimate engagements, and family gatherings.',
    editorialNote:
      'Light, breathable fabrics selected for comfortable all-day family wear.',
    rentalPrice: 3450000,
    purchasePrice: 12900000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['Family S', 'Family M', 'Family L', 'Custom Family Mix'],
    colors: [
      { name: 'Soft Sage', hex: '#A9B29E' },
      { name: 'Champagne Gold', hex: '#C7A46A' },
    ],
    material: 'Pleated Silk Chiffon & Lightweight Neutral Tropical Wool',
    careInstructions: [
      'Gentle dry clean or specialist steam refresh',
      'Store in breathable dust covers between celebrations',
      'Keep pleated skirts hanging freely',
    ],
    silhouette: 'Coordinated Daytime Formal Family Set',
    featured: false,
    newArrival: true,
    primaryImage: ELANE_IMAGES.familyChampagneSet,
    primaryImagePosition: 'object-[64%_28%]',
    gallery: [
      {
        id: 'full',
        label: 'Sage & Champagne Palette',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[64%_28%]',
        scaleClass: 'scale-[1.16]',
      },
      {
        id: 'detail',
        label: 'Pleated Chiffon Detail',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[64%_46%]',
        scaleClass: 'scale-[1.45]',
      },
      {
        id: 'group',
        label: 'Full Family Grouping',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[50%_20%]',
      },
    ],
  },
  {
    id: 'eln-pf-04',
    slug: 'mother-and-daughter-celebration-dress',
    code: 'ELN-PF-04',
    name: 'Mother & Daughter Celebration Dress',
    category: 'party-wear-family',
    categoryLabel: 'Party Wear & Family Collection',
    subcategory: 'Mother & Daughter Matching Dresses',
    shortDescription:
      'Matching deep burgundy satin mother-and-daughter party dresses with delicate gold botanical embroidery.',
    description:
      'Tailored as a keepsake duo for milestone birthdays and family weddings, this Mother & Daughter Celebration Dress pairing coordinates a floor-length burgundy silk gown with a charming champagne-sashed children’s party dress. Available exclusively for purchase.',
    editorialNote:
      'Boutique Purchase Exclusive — keepsake matching mother & daughter set.',
    rentalPrice: null,
    purchasePrice: 6900000,
    availableForRent: false,
    availableForBuy: true,
    availabilityStatus: 'Limited Stock',
    sizes: ['XS + Kids 4-6', 'S + Kids 6-8', 'M + Kids 8-10', 'L + Kids 8-10'],
    colors: [{ name: 'Burgundy', hex: '#6D263D' }],
    material: 'Rich Burgundy Silk Satin with Soft Cotton Lining for Comfort',
    careInstructions: [
      'Gentle silk dry clean only',
      'Iron or steam softly from reverse side',
      'Store hung together in protective boutique garment bag',
    ],
    silhouette: 'Matching Mother Gown & Daughter Party Dress Duo',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.familyBurgundySet,
    primaryImagePosition: 'object-[32%_24%]',
    gallery: [
      {
        id: 'duo',
        label: 'Mother & Daughter Duo',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[32%_24%]',
        scaleClass: 'scale-[1.22]',
      },
      {
        id: 'embroidery',
        label: 'Gold Floral Trim',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[34%_30%]',
        scaleClass: 'scale-[1.5]',
      },
      {
        id: 'family',
        label: 'Styled with Full Family',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[50%_16%]',
      },
    ],
  },
  {
    id: 'eln-pf-05',
    slug: 'father-and-son-formal-set',
    code: 'ELN-PF-05',
    name: 'Father & Son Formal Set',
    category: 'party-wear-family',
    categoryLabel: 'Party Wear & Family Collection',
    subcategory: 'Father & Son Matching Outfits',
    shortDescription:
      'Coordinated burgundy-accented formal suit for father and tailored three-piece mini vest suit for son.',
    description:
      'Crafted for dapper family appearances at wedding receptions and gala dinners, the Father & Son Formal Set matches rich burgundy tailoring and silk neckwear across adult and junior sizing with comfortable stretch linings.',
    editorialNote:
      'Includes father’s jacket, trousers & silk tie plus son’s matching vest, blazer, trousers & bow tie.',
    rentalPrice: 2350000,
    purchasePrice: 8900000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['M + Kids 4-6', 'L + Kids 6-8', 'XL + Kids 8-10'],
    colors: [
      { name: 'Burgundy', hex: '#6D263D' },
      { name: 'Champagne Gold', hex: '#C7A46A' },
    ],
    material: 'Fine Structured Wool Blend with Breathable Satin Lining',
    careInstructions: [
      'Dry clean suits to preserve lapel structure',
      'Hang jackets on broad-shouldered hangers',
      'Spot clean junior bow tie gently if needed',
    ],
    silhouette: 'Matching Father Suit & Junior 3-Piece Formal Set',
    featured: false,
    newArrival: true,
    primaryImage: ELANE_IMAGES.familyBurgundySet,
    primaryImagePosition: 'object-[72%_24%]',
    gallery: [
      {
        id: 'duo',
        label: 'Father & Son Pairing',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[72%_26%]',
        scaleClass: 'scale-[1.24]',
      },
      {
        id: 'junior',
        label: 'Junior 3-Piece Tailoring',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[80%_64%]',
        scaleClass: 'scale-[1.45]',
      },
      {
        id: 'full',
        label: 'Complete Family Palette',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[50%_16%]',
      },
    ],
  },
  {
    id: 'eln-pf-06',
    slug: 'classic-family-wedding-attire',
    code: 'ELN-PF-06',
    name: 'Classic Family Wedding Attire',
    category: 'party-wear-family',
    categoryLabel: 'Party Wear & Family Collection',
    subcategory: 'Bridesmaid & Groomsmen Outfits',
    shortDescription:
      'Coordinated bridesmaid dresses and groomsmen suits curated for cohesive wedding party photography — atelier rental edition.',
    description:
      'Designed specifically for wedding entourages and immediate relatives, Classic Family Wedding Attire provides unified champagne-taupe tones across draped gowns and structured suits. Maintained exclusively for boutique group rental fittings.',
    editorialNote:
      'Atelier Rental Exclusive — ideal for bridesmaid, groomsmen, and sibling groups.',
    rentalPrice: 2950000,
    purchasePrice: null,
    availableForRent: true,
    availableForBuy: false,
    availabilityStatus: 'By Appointment',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: [{ name: 'Pearl Champagne', hex: '#E8DFD2' }],
    material: 'Draped Champagne Charmeuse & Coordinated Tailored Suiting',
    careInstructions: [
      'Atelier dry cleaning and pressing included with rental',
      'Schedule a group fitting session for exact hem coordination',
      'Return complete entourage set in original garment carriers',
    ],
    silhouette: 'Unified Bridesmaid, Groomsmen & Relative Attire',
    featured: false,
    newArrival: false,
    primaryImage: ELANE_IMAGES.familyChampagneSet,
    primaryImagePosition: 'object-[46%_22%]',
    gallery: [
      {
        id: 'group',
        label: 'Coordinated Entourage',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[46%_22%]',
        scaleClass: 'scale-[1.15]',
      },
      {
        id: 'drape',
        label: 'Draped Satin Detail',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[38%_34%]',
        scaleClass: 'scale-[1.45]',
      },
      {
        id: 'full',
        label: 'Full Salon View',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[50%_20%]',
      },
    ],
  },
  {
    id: 'eln-pf-07',
    slug: 'luxury-family-matching-collection',
    code: 'ELN-PF-07',
    name: 'Luxury Family Matching Collection',
    category: 'party-wear-family',
    categoryLabel: 'Party Wear & Family Collection',
    subcategory: 'Group Celebration Outfits',
    shortDescription:
      'Bespoke-feel group celebration collection uniting burgundy eveningwear and tailored suits for large family milestones.',
    description:
      'Created for milestone family galas, silver anniversaries, and grand wedding receptions, the Luxury Family Matching Collection offers cohesive burgundy and warm gold styling scalable from nuclear families to extended multi-family groups.',
    editorialNote:
      'Available for coordinated rental appointments or full family purchase.',
    rentalPrice: 4600000,
    purchasePrice: 17500000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Limited Stock',
    sizes: ['Family 4-Set', 'Family 6-Set', 'Custom Group Set'],
    colors: [
      { name: 'Burgundy', hex: '#6D263D' },
      { name: 'Champagne Gold', hex: '#C7A46A' },
    ],
    material: 'Couture Burgundy Silk, Gold Leaf Embroidery & Fine Suiting Wool',
    careInstructions: [
      'Specialist formalwear dry clean only',
      'Store coordinated pieces away from direct sunlight',
      'Steam lightly prior to event entrance',
    ],
    silhouette: 'Grand Coordinated Group Celebration Collection',
    featured: false,
    newArrival: true,
    primaryImage: ELANE_IMAGES.familyBurgundySet,
    primaryImagePosition: 'object-[50%_28%]',
    gallery: [
      {
        id: 'full',
        label: 'Luxury Family Group',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[50%_24%]',
        scaleClass: 'scale-[1.1]',
      },
      {
        id: 'champagne',
        label: 'Alternate Champagne Palette',
        image: ELANE_IMAGES.familyChampagneSet,
        objectPosition: 'object-[50%_20%]',
      },
      {
        id: 'detail',
        label: 'Fabric & Trim Finish',
        image: ELANE_IMAGES.familyBurgundySet,
        objectPosition: 'object-[45%_32%]',
        scaleClass: 'scale-[1.4]',
      },
    ],
  },

  // =========================================================================
  // 3. CHINESE TRADITIONAL WEAR — CHEONGSAM, QIPAO, BRIDAL, GROOM & FAMILY
  // =========================================================================
  {
    id: 'eln-cc-01',
    slug: 'ruby-imperial-qipao',
    code: 'ELN-CC-01',
    name: 'Ruby Imperial Qipao',
    category: 'chinese-collection',
    categoryLabel: 'Chinese Traditional Wear',
    subcategory: 'Traditional Qipao',
    shortDescription:
      'Imperial crimson silk brocade qipao featuring structured Mandarin collar and golden phoenix embroidery.',
    description:
      'Honoring heritage craftsmanship through a refined modern cut, the Ruby Imperial Qipao is tailored from rich crimson mulberry silk brocade adorned with luminous gold-thread peony and phoenix motifs, complete with traditional silk frog closures.',
    editorialNote:
      'Crafted for Sangjit engagements, tea ceremonies, and festive Lunar New Year galas.',
    rentalPrice: 2150000,
    purchasePrice: 8400000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: [{ name: 'Imperial Crimson', hex: '#8E1B24' }],
    material:
      'Woven Crimson Silk Brocade with Hand-Guided Gold Metallic Embroidery',
    careInstructions: [
      'Specialist heritage silk dry clean only',
      'Protect metallic embroidery threads from snagging',
      'Hang upright on padded silk hanger away from direct sunlight',
    ],
    silhouette: 'Tailored High-Collar Traditional Qipao',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.chineseImperialQipao,
    primaryImagePosition: 'object-[50%_14%]',
    gallery: [
      {
        id: 'full',
        label: 'Full Qipao Silhouette',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_14%]',
      },
      {
        id: 'collar',
        label: 'Mandarin Collar & Gold Thread',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_20%]',
        scaleClass: 'scale-[1.38]',
      },
      {
        id: 'embroidery',
        label: 'Phoenix & Peony Motif',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_58%]',
        scaleClass: 'scale-[1.35]',
      },
    ],
  },
  {
    id: 'eln-cc-02',
    slug: 'scarlet-blossom-cheongsam',
    code: 'ELN-CC-02',
    name: 'Scarlet Blossom Cheongsam',
    category: 'chinese-collection',
    categoryLabel: 'Chinese Traditional Wear',
    subcategory: 'Red Cheongsam',
    shortDescription:
      'Fitted scarlet silk cheongsam enriched with auspicious floral embroidery — atelier rental edition.',
    description:
      'Embodying poised heritage elegance, the Scarlet Blossom Cheongsam highlights delicate golden blossom needlework across a sculpted traditional cheongsam line with piped Mandarin collar. Offered through our private boutique rental service.',
    editorialNote:
      'Atelier Rental Exclusive — favored for tea ceremonies and festive family dinners.',
    rentalPrice: 1850000,
    purchasePrice: null,
    availableForRent: true,
    availableForBuy: false,
    availabilityStatus: 'By Appointment',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: [{ name: 'Imperial Crimson', hex: '#8E1B24' }],
    material: 'Fine Scarlet Silk Satin with Artisanal Floral Threadwork',
    careInstructions: [
      'Professional atelier care included with every rental',
      'Avoid direct steam on hand-knotted silk frog buttons',
      'Return with original protective satin cover',
    ],
    silhouette: 'Classic Tailored Red Cheongsam',
    featured: false,
    newArrival: false,
    primaryImage: ELANE_IMAGES.chineseImperialQipao,
    primaryImagePosition: 'object-[50%_22%]',
    gallery: [
      {
        id: 'full',
        label: 'Portrait Framing',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_22%]',
        scaleClass: 'scale-[1.12]',
      },
      {
        id: 'motif',
        label: 'Blossom Embroidery',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_38%]',
        scaleClass: 'scale-[1.45]',
      },
      {
        id: 'hem',
        label: 'Tailored Hemline',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_78%]',
        scaleClass: 'scale-[1.28]',
      },
    ],
  },
  {
    id: 'eln-cc-03',
    slug: 'golden-phoenix-chinese-dress',
    code: 'ELN-CC-03',
    name: 'Golden Phoenix Chinese Dress',
    category: 'chinese-collection',
    categoryLabel: 'Chinese Traditional Wear',
    subcategory: 'Chinese Wedding Attire',
    shortDescription:
      'Ceremonial crimson Chinese wedding dress embellished with regal gold phoenix embroidery for Sangjit & tea ceremonies.',
    description:
      'Crafted as a showpiece for Chinese wedding traditions, the Golden Phoenix Chinese Dress marries ceremonial crimson silk with rich metallic gold phoenix needlework symbolizing harmony, union, and enduring prosperity.',
    editorialNote:
      'Available for private fitting rentals or heirloom wardrobe ownership.',
    rentalPrice: 2850000,
    purchasePrice: 10800000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Limited Stock',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: [
      { name: 'Imperial Crimson', hex: '#8E1B24' },
      { name: 'Champagne Gold', hex: '#C7A46A' },
    ],
    material: 'Ceremonial Crimson Jacquard Silk with Gold Thread Embroidery',
    careInstructions: [
      'Heirloom dry clean only by silk embroidery specialists',
      'Store flat with acid-free tissue between embroidered panels',
      'Keep in cool, dry wardrobe away from humidity',
    ],
    silhouette: 'Regal Ceremonial Chinese Wedding Dress',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.chineseGroomFamily,
    primaryImagePosition: 'object-[76%_24%]',
    gallery: [
      {
        id: 'full',
        label: 'Ceremonial Bridal Dress',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[76%_24%]',
        scaleClass: 'scale-[1.25]',
      },
      {
        id: 'phoenix',
        label: 'Golden Phoenix Embroidery',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[76%_38%]',
        scaleClass: 'scale-[1.52]',
      },
      {
        id: 'ensemble',
        label: 'Full Heritage Ensemble',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[50%_20%]',
      },
    ],
  },
  {
    id: 'eln-cc-04',
    slug: 'red-bridal-cheongsam',
    code: 'ELN-CC-04',
    name: 'Red Bridal Cheongsam',
    category: 'chinese-collection',
    categoryLabel: 'Chinese Traditional Wear',
    subcategory: 'Chinese Bridal Collection',
    shortDescription:
      'Heirloom crimson bridal cheongsam adorned with intricate golden peony work for traditional Chinese wedding rituals.',
    description:
      'Tailored for Chinese bridal mornings, tea ceremonies, and banquet entrances, the Red Bridal Cheongsam features sculpted cap sleeves, luminous gold-thread bodice embroidery, and a graceful floor-length A-line heritage skirt.',
    editorialNote:
      'Coordinates directly with our Imperial Groom Suit for Chinese wedding ceremonies.',
    rentalPrice: 3100000,
    purchasePrice: 12200000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: [{ name: 'Imperial Crimson', hex: '#8E1B24' }],
    material: 'Double-Woven Crimson Silk Satin with Gold Bullion Embroidery',
    careInstructions: [
      'Specialist bridal embroidery dry clean only',
      'Store padded to protect embroidered Mandarin collar',
      'Avoid jewelry snagging on metallic floral threadwork',
    ],
    silhouette: 'Floor-Length Ceremonial Bridal Cheongsam',
    featured: false,
    newArrival: true,
    primaryImage: ELANE_IMAGES.chineseImperialQipao,
    primaryImagePosition: 'object-[50%_32%]',
    gallery: [
      {
        id: 'full',
        label: 'Bridal Cheongsam View',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_30%]',
        scaleClass: 'scale-[1.14]',
      },
      {
        id: 'couple',
        label: 'Styled with Imperial Groom',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[64%_22%]',
        scaleClass: 'scale-[1.18]',
      },
      {
        id: 'detail',
        label: 'Gold Threadwork Close-Up',
        image: ELANE_IMAGES.chineseImperialQipao,
        objectPosition: 'object-[50%_46%]',
        scaleClass: 'scale-[1.46]',
      },
    ],
  },
  {
    id: 'eln-cc-05',
    slug: 'imperial-groom-suit',
    code: 'ELN-CC-05',
    name: 'Imperial Groom Suit',
    category: 'chinese-collection',
    categoryLabel: 'Chinese Traditional Wear',
    subcategory: 'Chinese Groom Attire',
    shortDescription:
      'Distinguished crimson-and-black woven silk brocade Zhongshan Tang groom jacket with tailored formal trousers.',
    description:
      'Created for grooms honoring Chinese wedding heritage, the Imperial Groom Suit pairs a richly woven crimson-and-obsidian silk jacquard Mandarin collar tunic with traditional frog-button placket and sleek black tailored wool trousers.',
    editorialNote:
      'Crafted to pair seamlessly with the Red Bridal Cheongsam or Golden Phoenix Chinese Dress.',
    rentalPrice: 2350000,
    purchasePrice: 9200000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: [
      { name: 'Imperial Crimson', hex: '#8E1B24' },
      { name: 'Midnight Black', hex: '#1B1F26' },
    ],
    material: 'Crimson-Black Silk Jacquard Brocade & Fine Black Wool Trousers',
    careInstructions: [
      'Specialist silk jacquard dry clean only',
      'Hang jacket on structured wooden hanger to preserve Mandarin collar',
      'Steam lightly from inside lining only',
    ],
    silhouette: 'Tailored Imperial Chinese Groom Tang Suit',
    featured: false,
    newArrival: true,
    primaryImage: ELANE_IMAGES.chineseGroomFamily,
    primaryImagePosition: 'object-[52%_20%]',
    gallery: [
      {
        id: 'groom',
        label: 'Imperial Groom Suit',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[52%_22%]',
        scaleClass: 'scale-[1.24]',
      },
      {
        id: 'placket',
        label: 'Mandarin Collar & Brocade',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[52%_36%]',
        scaleClass: 'scale-[1.52]',
      },
      {
        id: 'ensemble',
        label: 'Full Couple & Family Context',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[50%_20%]',
      },
    ],
  },
  {
    id: 'eln-cc-06',
    slug: 'chinese-family-celebration-set',
    code: 'ELN-CC-06',
    name: 'Chinese Family Celebration Set',
    category: 'chinese-collection',
    categoryLabel: 'Chinese Traditional Wear',
    subcategory: 'Chinese Family Matching Outfits',
    shortDescription:
      'Coordinated crimson red and gold heritage family set for parents and children celebrating Lunar New Year or Sangjit.',
    description:
      'Bring generations together in unmistakable festive elegance. The Chinese Family Celebration Set coordinates father’s crimson-black Tang jacket, mother’s golden-embroidered qipao, daughter’s floral crimson cheongsam, and son’s matching traditional Tang tunic.',
    editorialNote:
      'Complete Chinese heritage family look for Lunar New Year portraits, Sangjit, and family banquets.',
    rentalPrice: 3950000,
    purchasePrice: 15400000,
    availableForRent: true,
    availableForBuy: true,
    availabilityStatus: 'Available',
    sizes: ['Family S', 'Family M', 'Family L', 'Custom Family Mix'],
    colors: [
      { name: 'Imperial Crimson', hex: '#8E1B24' },
      { name: 'Champagne Gold', hex: '#C7A46A' },
    ],
    material: 'Crimson Silk Brocade, Gold Floral Embroidery & Soft Cotton Lining',
    careInstructions: [
      'Specialist silk dry clean for all coordinated family garments',
      'Keep embroidered children’s pieces folded gently in tissue',
      'Store away from moisture and direct sunlight',
    ],
    silhouette: 'Coordinated 4-Member Traditional Chinese Family Set',
    featured: true,
    newArrival: true,
    primaryImage: ELANE_IMAGES.chineseGroomFamily,
    primaryImagePosition: 'object-[50%_20%]',
    gallery: [
      {
        id: 'full',
        label: 'Complete Chinese Family Set',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[50%_20%]',
      },
      {
        id: 'kids',
        label: 'Children Traditional Cheongsam & Tang',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[26%_56%]',
        scaleClass: 'scale-[1.45]',
      },
      {
        id: 'parents',
        label: 'Parents Heritage Detail',
        image: ELANE_IMAGES.chineseGroomFamily,
        objectPosition: 'object-[64%_28%]',
        scaleClass: 'scale-[1.32]',
      },
    ],
  },
];

/**
 * Exact 3 Daily Rental Appointment Time Sessions (Selectable Cards — never dropdown).
 */
export const APPOINTMENT_SESSIONS: AppointmentSessionDef[] = [
  {
    id: 'session-1',
    code: 'SESSION 1',
    label: 'Morning Private Session',
    timeRange: '08:00 – 10:00',
    periodLabel: 'Morning',
    description:
      'Calm morning boutique lighting ideal for lace & silk color evaluation.',
  },
  {
    id: 'session-2',
    code: 'SESSION 2',
    label: 'Midday Styling Session',
    timeRange: '12:00 – 14:00',
    periodLabel: 'Midday',
    description:
      'Dedicated two-hour private fitting with styling & size consultation.',
  },
  {
    id: 'session-3',
    code: 'SESSION 3',
    label: 'Evening Atelier Session',
    timeRange: '18:00 – 20:00',
    periodLabel: 'Evening',
    description:
      'Evening ambiance tailored for viewing formal silhouettes & embroidery finishes.',
  },
];

export const SIMULATED_SHIPPING_FEE = 45000;

export function formatElanePrice(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

export function getElaneProductBySlug(slug: string): ElaneProduct | undefined {
  return ELANE_PRODUCTS.find((p) => p.slug === slug);
}

export function getElaneProductById(id: string): ElaneProduct | undefined {
  return ELANE_PRODUCTS.find((p) => p.id === id);
}

export function getElaneProductsByCategory(
  category: ElaneCategorySlug
): ElaneProduct[] {
  return ELANE_PRODUCTS.filter((p) => p.category === category);
}

/**
 * Returns today's local date string formatted as YYYY-MM-DD.
 */
export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns tomorrow's local date string formatted as YYYY-MM-DD (default initial selection).
 */
export function getDefaultAppointmentDate(): string {
  const next = new Date();
  next.setDate(next.getDate() + 1);
  const y = next.getFullYear();
  const m = String(next.getMonth() + 1).padStart(2, '0');
  const d = String(next.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Deterministic simulated per-date availability for the 3 daily appointment sessions.
 * Never claims real-time backend availability.
 */
export function getSimulatedSessionAvailability(
  dateStr: string,
  bookedInDemoSession: Record<string, AppointmentSessionId[]> = {}
): Record<
  AppointmentSessionId,
  { available: boolean; reason: 'open' | 'simulated-full' | 'booked-this-visit' }
> {
  const dateParts = dateStr.split('-').map((n) => parseInt(n, 10));
  const year = dateParts[0] || 2026;
  const month = dateParts[1] || 1;
  const day = dateParts[2] || 1;
  const seed = (year * 31 + month * 17 + day * 13) % 7;

  const baseUnavailable = new Set<AppointmentSessionId>();
  if (seed === 0) {
    baseUnavailable.add('session-2');
  } else if (seed === 1) {
    baseUnavailable.add('session-1');
  } else if (seed === 2) {
    baseUnavailable.add('session-3');
  } else if (seed === 3) {
    baseUnavailable.add('session-1');
    baseUnavailable.add('session-2');
  } else if (seed === 4) {
    // All 3 open
  } else if (seed === 5) {
    baseUnavailable.add('session-2');
    baseUnavailable.add('session-3');
  } else {
    baseUnavailable.add('session-3');
  }

  const userBooked = new Set(bookedInDemoSession[dateStr] || []);

  const result = {} as Record<
    AppointmentSessionId,
    { available: boolean; reason: 'open' | 'simulated-full' | 'booked-this-visit' }
  >;

  for (const s of APPOINTMENT_SESSIONS) {
    if (userBooked.has(s.id)) {
      result[s.id] = { available: false, reason: 'booked-this-visit' };
    } else if (baseUnavailable.has(s.id)) {
      result[s.id] = { available: false, reason: 'simulated-full' };
    } else {
      result[s.id] = { available: true, reason: 'open' };
    }
  }

  return result;
}

export function formatDisplayDate(dateStr: string): string {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
