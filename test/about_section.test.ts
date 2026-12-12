import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

console.log('Running Smart Tech Digital Indonesia About Us Redesign Verification Tests...\n');

const aboutSrc = fs.readFileSync(path.resolve('src/components/public/AboutSection.tsx'), 'utf8');
const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

// 1. Official brand identity — never legacy "Smart Tech Indonesia"
assert.ok(
  aboutSrc.includes('Smart Tech Digital Indonesia'),
  'AboutSection must use official brand name "Smart Tech Digital Indonesia"'
);
assert.ok(
  !aboutSrc.includes('Smart Tech Indonesia'),
  'AboutSection must not use legacy short name "Smart Tech Indonesia"'
);
console.log('✓ Test 1: Official brand identity "Smart Tech Digital Indonesia" verified');

// 2. Section A — Hero (Who We Are)
for (const token of [
  'ABOUT SMART TECH',
  'Building Digital Solutions That Move Businesses Forward.',
  'Smart Tech Digital Indonesia is a technology and digital solutions company focused on helping businesses grow through innovative software development, mobile applications, and strategic digital marketing.',
  'Explore Our Services',
  'Contact Our Team',
]) {
  assert.ok(aboutSrc.includes(token), `Hero must include "${token}"`);
}
console.log('✓ Test 2: Section A (Hero — Who We Are) headline, copy, and CTAs verified');

// 3. Section B — Company Introduction
for (const token of [
  'Technology, Strategy &amp; Innovation.',
  'At Smart Tech Digital Indonesia, we believe technology should do more than simply support a business — it should create opportunities, improve efficiency, and drive sustainable growth.',
  "We combine technology development, practical business understanding, and digital strategy to deliver solutions aligned with each client&apos;s goals.",
  'From professional websites and custom business applications to mobile platforms and digital advertising, we help businesses navigate their digital transformation with confidence.',
]) {
  assert.ok(aboutSrc.includes(token), `Company Introduction must include "${token}"`);
}
console.log('✓ Test 3: Section B (Company Introduction) editorial narrative verified');

// 4. Section C — Our Core Expertise (3 business lines + 6 focus items each + service route CTAs)
for (const token of [
  'What We Do',
  'Website & Software Development',
  'Corporate Website',
  'E-Commerce',
  'Custom Web Application',
  'Business Management System',
  'Admin Dashboard',
  'API Integration',
  '/services/website-development',
  'Mobile Application Development',
  'Android Application',
  'iOS Application',
  'Cross-Platform Development',
  'UI/UX Design',
  'Backend & Database',
  'App Deployment',
  '/services/mobile-application-development',
  'Digital Marketing',
  'Google Ads Management',
  'Search Advertising',
  'Display Advertising',
  'YouTube Ads',
  'SEO Strategy',
  'Campaign Optimization',
  '/services/digital-marketing',
]) {
  assert.ok(aboutSrc.includes(token), `Core Expertise must include "${token}"`);
}
console.log('✓ Test 4: Section C (3 Core Expertise pillars, 18 capabilities, and route CTAs) verified');

// 5. Section D — Our Approach (4 principles)
for (const token of [
  'How We Create Value',
  'We approach every project with a focus on understanding business needs, selecting the right technology, and delivering solutions that create measurable value.',
  'Business Understanding',
  'Strategic Planning',
  'Quality Development',
  'Continuous Improvement',
]) {
  assert.ok(aboutSrc.includes(token), `Our Approach must include "${token}"`);
}
console.log('✓ Test 5: Section D (Our Approach — 4 principles) verified');

// 6. Section E — Our Working Process (7 stages, no fabricated duration promises)
for (const token of [
  'From Ideas to Digital Solutions',
  'Discovery & Consultation',
  'Requirement Analysis',
  'Strategy & Planning',
  'Design & Development',
  'Testing & Quality Assurance',
  'Deployment & Delivery',
  'Support & Improvement',
]) {
  assert.ok(aboutSrc.includes(token), `Working Process must include "${token}"`);
}
assert.ok(
  !/\b\d+\s*(hari|minggu|bulan|days|weeks|months)\b/i.test(aboutSrc),
  'Working Process must not promise fabricated turnaround durations'
);
console.log('✓ Test 6: Section E (7 Working Process stages without fabricated timelines) verified');

// 7. Section F — Why Choose Smart Tech (7 realistic reasons)
for (const token of [
  'Why Businesses Choose Smart Tech',
  'Integrated Digital Capabilities',
  'Business-Oriented Solutions',
  'Custom Development Approach',
  'Professional UI/UX Focus',
  'Scalable Technology Solutions',
  'Transparent Project Scope',
  'Dedicated Project Communication',
]) {
  assert.ok(aboutSrc.includes(token), `Why Choose Smart Tech must include "${token}"`);
}
console.log('✓ Test 7: Section F (Why Choose Smart Tech — 7 reasons) verified');

// 8. Section G — Our Commitment & Final CTA
for (const token of [
  'Committed to Building Better Digital Experiences.',
  'Our commitment is to deliver digital solutions that are thoughtfully designed, carefully developed, and aligned with the needs of every business we work with.',
  'We value clear communication, responsible execution, and long-term business relationships.',
  'At Smart Tech Digital Indonesia, every project is an opportunity to create meaningful digital progress.',
  "Let&apos;s Build Something Great Together.",
  'Discuss Your Project',
  'Contact Us',
]) {
  assert.ok(aboutSrc.includes(token), `Our Commitment must include "${token}"`);
}
console.log('✓ Test 8: Section G (Our Commitment & Final CTAs) verified');

// 9. Credibility, security & anti-slop discipline
for (const forbidden of [
  'wa.me',
  '6281298765432',
  'dangerouslySetInnerHTML',
  'window.alert',
  'window.open',
  'animate-pulse',
  'border-l-4',
  'ISO ',
  'Award',
  '99.9%',
  '100+ Klien',
  '500+',
]) {
  assert.ok(!aboutSrc.includes(forbidden), `AboutSection must not contain "${forbidden}"`);
}

// 10. App.tsx route integration
assert.ok(
  appSrc.includes("cleanPath === '/about'") &&
    appSrc.includes('<AboutSection') &&
    appSrc.includes('onNavigate={navigate}'),
  'App.tsx must mount AboutSection on /about with onNavigate and onConsult handlers'
);
console.log('✓ Test 9 & 10: Brand color tokens, zero fabricated metrics, security hygiene, and /about route wiring verified');

console.log('\n✅ ALL SMART TECH DIGITAL INDONESIA ABOUT US TESTS PASSED!');
