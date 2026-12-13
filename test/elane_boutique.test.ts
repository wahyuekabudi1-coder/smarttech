import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  APPOINTMENT_SESSIONS,
  ELANE_BRAND,
  ELANE_CATEGORIES,
  ELANE_CATEGORY_ORDER,
  ELANE_IMAGES,
  ELANE_PRODUCTS,
  getElaneProductsByCategory,
  getSimulatedSessionAvailability,
} from '../src/data/elaneBoutique';

const rootDir = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

// 1. Brand identity & Classic Modern palette preserved
assert.equal(ELANE_BRAND.name, 'ÉLANE BOUTIQUE');
assert.equal(ELANE_BRAND.tagline, 'Dress Beautifully. Celebrate Every Moment.');
assert.equal(ELANE_BRAND.palette.burgundy, '#6D263D');
assert.equal(ELANE_BRAND.palette.champagneGold, '#C7A46A');
assert.equal(ELANE_BRAND.palette.warmIvory, '#F8F5EF');
assert.equal(ELANE_BRAND.palette.softBeige, '#E8DFD2');
assert.equal(ELANE_BRAND.palette.deepBrown, '#382B29');

// 2. Three strictly separated categories in exact order
assert.deepEqual(ELANE_CATEGORY_ORDER, [
  'wedding-collection',
  'party-wear-family',
  'chinese-collection',
]);

// Exact headlines & CTAs
assert.equal(
  ELANE_CATEGORIES['wedding-collection'].headline,
  'The Perfect Attire for Your Wedding Day.'
);
assert.equal(
  ELANE_CATEGORIES['wedding-collection'].editorialCta,
  'Explore Wedding Collection'
);
assert.equal(
  ELANE_CATEGORIES['party-wear-family'].headline,
  'Celebrate Together in Beautifully Coordinated Outfits.'
);
assert.equal(
  ELANE_CATEGORIES['party-wear-family'].editorialCta,
  'Explore Family Collection'
);
assert.equal(
  ELANE_CATEGORIES['chinese-collection'].headline,
  'Celebrate Tradition with Timeless Chinese Elegance.'
);
assert.equal(
  ELANE_CATEGORIES['chinese-collection'].editorialCta,
  'Explore Chinese Collection'
);

// 8 subcategories each
for (const slug of ELANE_CATEGORY_ORDER) {
  assert.equal(
    ELANE_CATEGORIES[slug].subcategories.length,
    8,
    `${slug} should define 8 subcategories`
  );
  assert.ok(ELANE_CATEGORIES[slug].heroImageAlt.length > 20);
  assert.ok(ELANE_CATEGORIES[slug].cardImageAlt.length > 20);
}

// Unique SEO metadata & keywords per category
const seoTitles = new Set(
  ELANE_CATEGORY_ORDER.map((s) => ELANE_CATEGORIES[s].seoTitle)
);
const seoDescs = new Set(
  ELANE_CATEGORY_ORDER.map((s) => ELANE_CATEGORIES[s].seoDescription)
);
const routes = new Set(
  ELANE_CATEGORY_ORDER.map((s) => ELANE_CATEGORIES[s].route)
);
const catHeroImages = new Set(
  ELANE_CATEGORY_ORDER.map((s) => ELANE_CATEGORIES[s].heroImage)
);
assert.equal(seoTitles.size, 3);
assert.equal(seoDescs.size, 3);
assert.equal(routes.size, 3);
assert.equal(catHeroImages.size, 3);

assert.ok(
  ELANE_CATEGORIES['wedding-collection'].seoKeywords.includes(
    'groom wedding suit rental'
  )
);
assert.ok(
  ELANE_CATEGORIES['party-wear-family'].seoKeywords.includes(
    'family matching outfits'
  )
);
assert.ok(
  ELANE_CATEGORIES['chinese-collection'].seoKeywords.includes(
    'cheongsam rental'
  )
);

// Verify all image assets use public /images/demo/boutique/ paths and exist on disk under public/
for (const imgPath of Object.values(ELANE_IMAGES)) {
  assert.ok(
    imgPath.startsWith('/images/demo/boutique/'),
    `Expected /images/demo/boutique/ path, got: ${imgPath}`
  );
  const fullPath = path.join(rootDir, 'public', imgPath.replace(/^\//, ''));
  assert.ok(fs.existsSync(fullPath), `Missing image asset in public/: ${fullPath}`);
}

// Verify ZERO cross-category image mixing (no bridal photo in Family Wear, etc.)
const weddingImages = new Set(
  getElaneProductsByCategory('wedding-collection').flatMap((p) => [
    p.primaryImage,
    ...p.gallery.map((g) => g.image),
  ])
);
const familyImages = new Set(
  getElaneProductsByCategory('party-wear-family').flatMap((p) => [
    p.primaryImage,
    ...p.gallery.map((g) => g.image),
  ])
);
const chineseImages = new Set(
  getElaneProductsByCategory('chinese-collection').flatMap((p) => [
    p.primaryImage,
    ...p.gallery.map((g) => g.image),
  ])
);

for (const img of weddingImages) {
  assert.ok(
    !familyImages.has(img),
    `Bridal/Wedding image ${img} must NOT appear in Party Wear & Family`
  );
  assert.ok(
    !chineseImages.has(img),
    `Wedding image ${img} must NOT appear in Chinese Traditional Wear`
  );
}
for (const img of familyImages) {
  assert.ok(
    !chineseImages.has(img),
    `Family Wear image ${img} must NOT appear in Chinese Traditional Wear`
  );
}

// 3. Verify ALL required demo products are in their exact categories
const weddingNames = getElaneProductsByCategory('wedding-collection').map(
  (p) => p.name
);
for (const name of [
  'Aurora Bridal Gown',
  'Amara Luxury Wedding Dress',
  'Seraphina Wedding Gown',
  'Royal Groom Suit',
  'Classic Groom Tuxedo',
  'Elegant Wedding Reception Dress',
]) {
  assert.ok(
    weddingNames.includes(name),
    `Missing Wedding Collection product: ${name}`
  );
}
// Ensure NO family sets exist inside Wedding Collection
for (const prod of getElaneProductsByCategory('wedding-collection')) {
  assert.ok(
    !/family/i.test(prod.name) && !/family/i.test(prod.subcategory),
    `Wedding Collection must not contain family sets: ${prod.name}`
  );
}

const familyNames = getElaneProductsByCategory('party-wear-family').map(
  (p) => p.name
);
for (const name of [
  'Royal Burgundy Family Set',
  'Champagne Gold Family Collection',
  'Elegant Sage Family Outfit',
  'Mother & Daughter Celebration Dress',
  'Father & Son Formal Set',
  'Classic Family Wedding Attire',
  'Luxury Family Matching Collection',
]) {
  assert.ok(
    familyNames.includes(name),
    `Missing Party Wear & Family product: ${name}`
  );
}

const chineseNames = getElaneProductsByCategory('chinese-collection').map(
  (p) => p.name
);
for (const name of [
  'Ruby Imperial Qipao',
  'Scarlet Blossom Cheongsam',
  'Golden Phoenix Chinese Dress',
  'Red Bridal Cheongsam',
  'Imperial Groom Suit',
  'Chinese Family Celebration Set',
]) {
  assert.ok(
    chineseNames.includes(name),
    `Missing Chinese Traditional Wear product: ${name}`
  );
}

// Mixed rent/buy flags still preserved
assert.ok(
  ELANE_PRODUCTS.some((p) => p.availableForRent && p.availableForBuy)
);
assert.ok(
  ELANE_PRODUCTS.some((p) => p.availableForRent && !p.availableForBuy)
);
assert.ok(
  ELANE_PRODUCTS.some((p) => !p.availableForRent && p.availableForBuy)
);

// 4. Exact 3 Daily Rental Appointment Sessions unchanged
assert.equal(APPOINTMENT_SESSIONS.length, 3);
assert.deepEqual(
  APPOINTMENT_SESSIONS.map((s) => `${s.code} ${s.timeRange}`),
  [
    'SESSION 1 08:00 – 10:00',
    'SESSION 2 12:00 – 14:00',
    'SESSION 3 18:00 – 20:00',
  ]
);

const availBooked = getSimulatedSessionAvailability('2026-12-20', {
  '2026-12-20': ['session-1'],
});
assert.equal(availBooked['session-1'].available, false);
assert.equal(availBooked['session-1'].reason, 'booked-this-visit');

// 5. Header navigation exact order & labels
const headerSrc = readSrc('src/components/elane-boutique/ElaneHeader.tsx');
const idxHome = headerSrc.indexOf('>Home<') !== -1 ? headerSrc.indexOf('>Home<') : headerSrc.indexOf('Home');
const idxWedding = headerSrc.indexOf('Wedding Collection');
const idxFamily = headerSrc.indexOf('Party Wear &amp; Family');
const idxChinese = headerSrc.indexOf('Chinese Collection');
const idxShop = headerSrc.indexOf('<span>Shop</span>');
const idxHow = headerSrc.indexOf('How It Works');
const idxAbout = headerSrc.indexOf('About Us');
assert.ok(
  idxHome < idxWedding &&
    idxWedding < idxFamily &&
    idxFamily < idxChinese &&
    idxChinese < idxShop &&
    idxShop < idxHow &&
    idxHow < idxAbout,
  'Header menu must follow exact order: Home -> Wedding Collection -> Party Wear & Family -> Chinese Collection -> Shop -> How It Works -> About Us'
);

// 6. Unchanged Buy, Rent, Checkout, and Frontend-Only Purity
const rentalSrc = readSrc(
  'src/components/elane-boutique/ElaneRentalAppointmentPage.tsx'
);
assert.ok(
  rentalSrc.includes(
    'This is a demo booking. No real appointment has been created.'
  )
);
const checkoutSrc = readSrc(
  'src/components/elane-boutique/ElaneCheckoutPage.tsx'
);
assert.ok(checkoutSrc.includes('Place Demo Order'));
assert.ok(!checkoutSrc.includes('/api/'));

const appShellSrc = readSrc(
  'src/components/elane-boutique/ElaneBoutiqueApp.tsx'
);
assert.ok(appShellSrc.includes('/elane-boutique/party-wear-family'));
assert.ok(!appShellSrc.includes('localStorage'));
assert.ok(!appShellSrc.includes('fetch('));

console.log('elane_boutique.test.ts (3-Category Revision): ALL ASSERTIONS PASSED');
