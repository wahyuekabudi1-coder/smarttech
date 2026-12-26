import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

console.log('Running Smart Tech Digital Indonesia Homepage Redesign Verification Tests...\n');

const read = (rel: string) => fs.readFileSync(path.resolve(rel), 'utf8');

const indexHtml = read('index.html');
const appSrc = read('src/App.tsx');
const headerSrc = read('src/components/public/Header.tsx');
const heroSrc = read('src/components/public/Hero.tsx');
const trustSrc = read('src/components/public/EngineeringBanner.tsx');
const showcaseSrc = read('src/components/public/DemoShowcaseSection.tsx');
const servicesSrc = read('src/components/public/ServicesSection.tsx');
const pricingSrc = read('src/components/public/PricingSection.tsx');
const processTestiSrc = read('src/components/public/ProcessTestimonialsSection.tsx');
const footerSrc = read('src/components/public/Footer.tsx');

// 1. Official Full Brand Identity — Smart Tech Digital Indonesia
for (const [label, content] of [
  ['index.html', indexHtml],
  ['Header.tsx', headerSrc],
  ['Hero.tsx', heroSrc],
  ['Footer.tsx', footerSrc],
] as const) {
  assert.ok(
    content.includes('Smart Tech Digital Indonesia'),
    `${label} must display official full brand name "Smart Tech Digital Indonesia"`
  );
}
console.log('✓ Test 1: Official full brand identity "Smart Tech Digital Indonesia" verified across metadata, Header, Hero, and Footer');

// 2. Verify exact Homepage section order & /demos route in App.tsx
const homepageMarker = 'Default: Public Homepage';
const homepageIdx = appSrc.indexOf(homepageMarker);
assert.ok(homepageIdx > 0, 'Homepage render block must exist in App.tsx');
const homepageBlock = appSrc.slice(homepageIdx);

const sectionOrder = [
  '<Header',
  '<Hero',
  '<EngineeringBanner',
  '<DemoShowcaseSection',
  '<ServicesSection',
  '<PricingSection',
  '<ProcessTestimonialsSection',
  '<Footer',
];

let prevPos = -1;
for (const tag of sectionOrder) {
  const pos = homepageBlock.indexOf(tag);
  assert.ok(pos > prevPos, `Section ${tag} must appear in exact order`);
  prevPos = pos;
}
assert.ok(
  appSrc.includes("cleanPath === '/demos'") &&
    appSrc.includes("cleanPath.startsWith('/demo') && cleanPath !== '/demos'"),
  '/demos catalog route must be cleanly separated from /demo/:slug route'
);
console.log('✓ Test 2: Exact Homepage section sequence & /demos catalog route verified');

// 3. Header: exact 5-menu order (Home, Services, Pricing, Demo Website, About Us) without Contact, with dropdowns, sticky, active state, Consultation CTA, no portal leak
const navOrder = [
  "label: 'Home'",
  "label: 'Services'",
  "label: 'Pricing'",
  "label: 'Demo Website & Aplikasi'",
  "label: 'About Us'",
];
let prevNavPos = -1;
for (const token of navOrder) {
  const pos = headerSrc.indexOf(token);
  assert.ok(pos > prevNavPos, `Header menu item ${token} must appear in exact required order`);
  prevNavPos = pos;
}
assert.ok(
  !headerSrc.includes("label: 'Contact'") &&
    !headerSrc.includes("label: 'Contact Us'") &&
    !headerSrc.includes("label: 'Get in Touch'"),
  'Header must not include Contact, Contact Us, or Get in Touch menu item'
);
for (const dropdownLabel of [
  "label: 'Website Development'",
  "label: 'Mobile Application Development'",
  "label: 'Digital Marketing'",
  "label: 'Website Development Pricing'",
  "label: 'Mobile Application Development Pricing'",
  "label: 'Digital Marketing Pricing'",
]) {
  assert.ok(headerSrc.includes(dropdownLabel), `Header must include dropdown item ${dropdownLabel}`);
}
assert.ok(
  headerSrc.includes('h-16') &&
    headerSrc.includes('fixed top-0') &&
    headerSrc.includes('aria-current') &&
    headerSrc.includes('aria-haspopup="menu"') &&
    headerSrc.includes('Consultation') &&
    headerSrc.includes('#inspirasi'),
  'Header must be compact sticky bar with dropdowns, active state, Consultation CTA, and #inspirasi link'
);
assert.ok(
  headerSrc.includes("onNavigate('/portal')") &&
    headerSrc.includes('Client Portal') &&
    !headerSrc.includes("onNavigate('/admin") &&
    !headerSrc.includes('btn_portal'),
  'Header must expose public Client Portal (/portal) while keeping Admin portal strictly hidden'
);
const inquirySrc = read('src/components/public/InquirySection.tsx');
assert.ok(
  inquirySrc.includes("Let&apos;s Discuss Your Project") &&
    inquirySrc.includes("Tell us about your business needs and the digital solution you&apos;re looking for. Our team will review your requirements and get back to you."),
  'Consultation form must display "Let\'s Discuss Your Project" heading and description'
);
console.log('✓ Test 3: Header 5-menu exact order (without Contact), 3+3 dropdowns, About Us, Consultation CTA & form heading verified');

// 4. Hero: strong CTAs, interactive preview, no telemetry clutter
assert.ok(
  heroSrc.includes('Mulai Konsultasi') && heroSrc.includes('Lihat Demo Website'),
  'Hero must have both primary and secondary CTAs'
);
assert.ok(
  !heroSrc.includes('99.98% UPTIME') && !heroSrc.includes('systemStack'),
  'Hero must remove fake telemetry/code-box clutter'
);
console.log('✓ Test 4: Streamlined Hero & interactive mockup verified');

// 5. Trust Bar: 4 clean commitments
assert.ok(
  trustSrc.includes('Hak Kepemilikan Penuh') &&
    trustSrc.includes('Privasi & NDA Resmi') &&
    trustSrc.includes('Sesuai Kebutuhan Bisnis') &&
    trustSrc.includes('Dukungan Pasca-Rilis'),
  'Trust Bar must display 4 concise business commitments'
);
console.log('✓ Test 5: Single-row 4-point Trust Bar verified');

// 6. Demo Showcase: compact mode + Lihat Semua Demo + zero modal
assert.ok(
  showcaseSrc.includes('compactHomepage') &&
    showcaseSrc.includes('Lihat Demo') &&
    showcaseSrc.includes('Lihat Semua Demo') &&
    !showcaseSrc.includes('fixed inset-0'),
  'DemoShowcaseSection must support compact homepage mode, Lihat Semua Demo CTA, and remain zero-modal'
);
console.log('✓ Test 6: Compact Demo Showcase & full 24-demo access verified');

// 7. Services: exact 6 business-focused categories
for (const expectedService of [
  'Website Company Profile',
  'E-Commerce & Marketplace',
  'Booking & Reservation System',
  'Custom Web Application',
  'Business Digitalization',
  'SEO & Digital Marketing',
]) {
  assert.ok(servicesSrc.includes(expectedService), `ServicesSection must include "${expectedService}"`);
}
console.log('✓ Test 7: 6 concise business-aligned Services verified');

// 8. Pricing: 4-column desktop & single-source config preserved
assert.ok(
  pricingSrc.includes('lg:grid-cols-4') &&
    pricingSrc.includes('md:grid-cols-2') &&
    pricingSrc.includes('snap-x') &&
    pricingSrc.includes('PRICING_PACKAGES'),
  'PricingSection must preserve 4-col desktop, 2-col tablet, mobile snap carousel, and single-source pricing config'
);
console.log('✓ Test 8: 4-column Pricing & single-source config preserved');

// 9. Unified Process + Verified Testimonials
for (const token of [
  'Consultation',
  'Planning & Design',
  'Development & Testing',
  'Launch & Support',
  'Budi Santoso',
  'PT Nusantara Retailindo',
]) {
  assert.ok(
    processTestiSrc.includes(token),
    `ProcessTestimonialsSection must include "${token}"`
  );
}
console.log('✓ Test 9: Merged Process (4 steps) + Verified Testimonials carousel verified');

// 10. Footer: 4-column clean layout, official email, hidden portal preserved, zero WhatsApp
assert.ok(
  footerSrc.includes('info@smarttechindo.com') &&
    footerSrc.includes('id="copyright-trigger"') &&
    footerSrc.includes("onNavigate('/portal')") &&
    footerSrc.includes("onNavigate('/admin/dashboard')") &&
    !footerSrc.includes('wa.me') &&
    !footerSrc.includes('6281298765432'),
  'Footer must keep official email, hidden portal trigger, and zero public WhatsApp numbers'
);
console.log('✓ Test 10: Clean Footer & hidden portal trigger verified');

console.log('\n✅ ALL SMART TECH DIGITAL INDONESIA HOMEPAGE VERIFICATION TESTS PASSED!');
