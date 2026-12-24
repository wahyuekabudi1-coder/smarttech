import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PRICING_PACKAGES,
  MOBILE_APP_PACKAGES,
  MOBILE_APP_PROCESS_STEPS,
  MOBILE_APP_OPTIONAL_SERVICES,
  MOBILE_APP_THIRD_PARTY_COSTS,
  DIGITAL_MARKETING_PACKAGES,
  GOOGLE_ADS_INVESTMENT_GUIDE,
  PRICING_COMPARISON_ROWS,
  SOLUTION_GUIDE_ITEMS,
  COMMERCIAL_TERMS,
  getPackageForDemoSlug,
} from '../src/data/pricingPackages';
import {
  WEBSITE_DEVELOPMENT_SERVICES,
  MOBILE_APPLICATION_SERVICES,
  DIGITAL_MARKETING_SERVICES,
  WEBSITE_DEVELOPMENT_FAQ,
  MOBILE_APPLICATION_FAQ,
  DIGITAL_MARKETING_FAQ,
} from '../src/data/servicesCatalog';
import { DEMO_WEBSITES } from '../src/data/demoWebsites';
import app, { adminStore } from '../server.ts';

async function runPricingAndServicesVerification() {
  console.log('Running Smart Tech Digital Indonesia Services & Pricing Restructuring Tests...\n');

  const storePath = path.join(
    process.env.SMARTTECH_DATA_DIR ? path.resolve(process.env.SMARTTECH_DATA_DIR) : path.resolve('data'),
    'admin_store.json'
  );
  const originalStoreBackup = fs.existsSync(storePath) ? fs.readFileSync(storePath, 'utf8') : null;

  try {
    // 1. Website Development Pricing (4 one-time project packages)
    assert.equal(PRICING_PACKAGES.length, 4, 'Must have exactly 4 Website Development packages');
    assert.deepEqual(
      PRICING_PACKAGES.map((p) => p.name),
      ['Essential', 'Professional', 'Business', 'Enterprise'],
      'Website Development package order must be Essential, Professional, Business, Enterprise'
    );

    const expectedWebSpecs = [
      {
        id: 'essential',
        name: 'Essential',
        priceDisplay: 'Rp2.900.000',
        startingPrice: 2900000,
        ctaLabel: 'Get Started',
        isPopular: false,
      },
      {
        id: 'professional',
        name: 'Professional',
        priceDisplay: 'Rp5.900.000',
        startingPrice: 5900000,
        ctaLabel: 'Get Started',
        isPopular: false,
      },
      {
        id: 'business',
        name: 'Business',
        priceDisplay: 'Rp11.900.000',
        startingPrice: 11900000,
        ctaLabel: 'Discuss Your Project',
        isPopular: true,
        badgeLabel: 'MOST POPULAR',
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        priceDisplay: 'Mulai Rp25.000.000',
        startingPrice: 25000000,
        ctaLabel: 'Request Enterprise Proposal',
        isPopular: false,
      },
    ];

    for (let i = 0; i < expectedWebSpecs.length; i++) {
      const pkg = PRICING_PACKAGES[i];
      const exp = expectedWebSpecs[i];
      assert.equal(pkg.id, exp.id);
      assert.equal(pkg.name, exp.name);
      assert.equal(pkg.priceDisplay, exp.priceDisplay);
      assert.equal(pkg.startingPrice, exp.startingPrice);
      assert.equal(pkg.ctaLabel, exp.ctaLabel);
      assert.equal(pkg.isPopular, exp.isPopular);
      assert.equal(pkg.serviceCategory, 'website-development');
      assert.equal(pkg.billingPeriod, 'one-time');
      assert.equal(pkg.isActive, true);
      if (exp.badgeLabel) {
        assert.equal(pkg.badgeLabel, exp.badgeLabel);
      }
      for (const slug of pkg.relevantDemoSlugs) {
        assert.ok(DEMO_WEBSITES[slug], `Relevant demo slug "${slug}" must exist in DEMO_WEBSITES`);
      }
    }
    assert.ok(
      PRICING_PACKAGES[3].commercialNote?.includes('analisis kebutuhan'),
      'Enterprise must include transparent final pricing note'
    );
    console.log('✓ Test 1: Website Development Pricing (4 one-time tiers, MOST POPULAR Business, updated CTAs) verified');

    // 2. Digital Marketing Pricing — Google Ads Management (4 monthly Management Fee Only tiers)
    assert.equal(DIGITAL_MARKETING_PACKAGES.length, 4, 'Must have exactly 4 Google Ads Management packages');
    const expectedDmSpecs = [
      {
        id: 'dm-starter',
        name: 'Starter',
        priceDisplay: 'Rp1.500.000',
        startingPrice: 1500000,
        billingPeriod: '/ bulan',
        campaignQuota: '1 Campaign',
        ctaLabel: 'Choose Starter',
        isPopular: false,
      },
      {
        id: 'dm-professional',
        name: 'Professional',
        priceDisplay: 'Rp2.250.000',
        startingPrice: 2250000,
        billingPeriod: '/ bulan',
        campaignQuota: '2–4 Campaign',
        ctaLabel: 'Choose Professional',
        isPopular: false,
      },
      {
        id: 'dm-business',
        name: 'Business',
        priceDisplay: 'Rp3.000.000',
        startingPrice: 3000000,
        billingPeriod: '/ bulan',
        campaignQuota: '5–10 Campaign',
        ctaLabel: 'Choose Business',
        isPopular: true,
        badgeLabel: 'MOST POPULAR',
      },
      {
        id: 'dm-enterprise',
        name: 'Enterprise',
        priceDisplay: 'Rp7.500.000',
        startingPrice: 7500000,
        billingPeriod: '/ bulan',
        campaignQuota: '11–20 Campaign',
        ctaLabel: 'Choose Enterprise',
        isPopular: false,
      },
    ];

    for (let i = 0; i < expectedDmSpecs.length; i++) {
      const pkg = DIGITAL_MARKETING_PACKAGES[i];
      const exp = expectedDmSpecs[i];
      assert.equal(pkg.id, exp.id);
      assert.equal(pkg.name, exp.name);
      assert.equal(pkg.priceDisplay, exp.priceDisplay);
      assert.equal(pkg.startingPrice, exp.startingPrice);
      assert.equal(pkg.billingPeriod, exp.billingPeriod);
      assert.equal(pkg.campaignQuota, exp.campaignQuota);
      assert.equal(pkg.ctaLabel, exp.ctaLabel);
      assert.equal(pkg.isPopular, exp.isPopular);
      assert.equal(pkg.serviceCategory, 'digital-marketing');
      assert.equal(pkg.managementFeeLabel, 'Management Fee Only');
      assert.equal(pkg.adBudgetNotice, 'Advertising Budget Not Included');
      if (exp.badgeLabel) {
        assert.equal(pkg.badgeLabel, exp.badgeLabel);
      }
    }

    assert.equal(GOOGLE_ADS_INVESTMENT_GUIDE.title, 'Understanding Your Google Ads Investment');
    assert.equal(GOOGLE_ADS_INVESTMENT_GUIDE.components.length, 2);
    assert.equal(GOOGLE_ADS_INVESTMENT_GUIDE.excludedCosts.length, 4);
    assert.equal(
      GOOGLE_ADS_INVESTMENT_GUIDE.headlineNotice,
      'Management Fee Only — Advertising Budget Not Included.'
    );
    console.log('✓ Test 2: Digital Marketing Pricing (4 Google Ads tiers, Management Fee Only & Investment Guide) verified');

    // 2.5 Mobile Application Development Pricing (4 tiers + exact 3-platform matrix + 7 steps + 6 optional services + 7 third-party exclusions)
    assert.equal(MOBILE_APP_PACKAGES.length, 4, 'Must have exactly 4 Mobile Application packages');
    const expectedMobileSpecs = [
      {
        id: 'mobile-starter',
        name: 'Business Starter',
        priceDisplay: 'Rp25.000.000',
        startingPrice: 25000000,
        defaultPlatform: 'Android',
        android: 'Rp25.000.000',
        ios: 'Rp30.000.000',
        both: 'Rp38.000.000',
        isPopular: false,
      },
      {
        id: 'mobile-professional',
        name: 'Business Professional',
        priceDisplay: 'Rp45.000.000',
        startingPrice: 45000000,
        defaultPlatform: 'Android + iOS',
        android: 'Rp35.000.000',
        ios: 'Rp38.000.000',
        both: 'Rp45.000.000',
        isPopular: false,
      },
      {
        id: 'mobile-enterprise-pro',
        name: 'Enterprise Professional',
        priceDisplay: 'Rp75.000.000',
        startingPrice: 75000000,
        defaultPlatform: 'Android + iOS',
        android: 'Rp60.000.000',
        ios: 'Rp65.000.000',
        both: 'Rp75.000.000',
        isPopular: true,
        badgeLabel: 'MOST POPULAR',
      },
      {
        id: 'mobile-enterprise-custom',
        name: 'Enterprise Custom Solution',
        priceDisplay: 'Mulai Rp125.000.000',
        startingPrice: 125000000,
        defaultPlatform: 'Android + iOS',
        android: 'Custom',
        ios: 'Custom',
        both: 'Mulai Rp125.000.000',
        isPopular: false,
      },
    ];

    for (let i = 0; i < expectedMobileSpecs.length; i++) {
      const pkg = MOBILE_APP_PACKAGES[i];
      const exp = expectedMobileSpecs[i];
      assert.equal(pkg.id, exp.id);
      assert.equal(pkg.name, exp.name);
      assert.equal(pkg.priceDisplay, exp.priceDisplay);
      assert.equal(pkg.startingPrice, exp.startingPrice);
      assert.equal(pkg.defaultPlatform, exp.defaultPlatform);
      assert.equal(pkg.platformPrices.Android.display, exp.android);
      assert.equal(pkg.platformPrices.iOS.display, exp.ios);
      assert.equal(pkg.platformPrices['Android + iOS'].display, exp.both);
      assert.equal(pkg.isPopular, exp.isPopular);
      assert.equal(pkg.serviceCategory, 'mobile-application');
      if (exp.badgeLabel) {
        assert.equal(pkg.badgeLabel, exp.badgeLabel);
      }
    }
    assert.equal(MOBILE_APP_PROCESS_STEPS.length, 7, 'Must have 7 Mobile App development process steps');
    assert.equal(MOBILE_APP_OPTIONAL_SERVICES.length, 6, 'Must have 6 optional mobile support services');
    assert.equal(MOBILE_APP_THIRD_PARTY_COSTS.excludedItems.length, 7, 'Must list 7 excluded third-party cost items');
    assert.ok(
      MOBILE_APP_THIRD_PARTY_COSTS.title.includes('Development Fee Only — Third-Party Costs Not Included')
    );
    console.log('✓ Test 2.5: Mobile Application Pricing (4 tiers, 12-cell platform table, 7 steps, 6 add-ons, 7 exclusions) verified');

    // 3. Separated Services Catalog (8 Website Development + 11 Mobile Application + 8 Digital Marketing) & Dedicated FAQs (6 + 10 + 7)
    assert.equal(WEBSITE_DEVELOPMENT_SERVICES.length, 8, 'Must have 8 Website Development services');
    assert.equal(MOBILE_APPLICATION_SERVICES.length, 11, 'Must have 11 Mobile Application services');
    assert.equal(DIGITAL_MARKETING_SERVICES.length, 8, 'Must have 8 Digital Marketing services');
    assert.equal(WEBSITE_DEVELOPMENT_FAQ.length, 6, 'Must have 6 Website Development FAQs');
    assert.equal(MOBILE_APPLICATION_FAQ.length, 10, 'Must have 10 Mobile Application FAQs');
    assert.equal(DIGITAL_MARKETING_FAQ.length, 7, 'Must have 7 Digital Marketing FAQs');

    for (const expectedTitle of [
      'Company Profile Website',
      'Business Website',
      'E-Commerce Website',
      'Custom Web Application',
      'Booking & Reservation System',
      'Admin Dashboard & Business Management',
      'API Integration',
      'Website Maintenance',
    ]) {
      assert.ok(
        WEBSITE_DEVELOPMENT_SERVICES.some((s) => s.title === expectedTitle),
        `Website Development must include "${expectedTitle}"`
      );
    }

    for (const expectedDmTitle of [
      'Google Ads Management',
      'Google Search Ads',
      'Google Display Ads',
      'YouTube Ads',
      'Google Ads Optimization',
      'SEO Management',
      'Social Media Marketing',
      'Digital Marketing Strategy',
    ]) {
      assert.ok(
        DIGITAL_MARKETING_SERVICES.some((s) => s.title === expectedDmTitle),
        `Digital Marketing must include "${expectedDmTitle}"`
      );
    }

    const pricingDataSrc = fs.readFileSync(path.resolve('src/data/pricingPackages.ts'), 'utf8');
    const servicesDataSrc = fs.readFileSync(path.resolve('src/data/servicesCatalog.ts'), 'utf8');
    assert.ok(!pricingDataSrc.toLowerCase().includes('unlimited'), 'Pricing copy must not make unlimited claims');
    assert.ok(!servicesDataSrc.toLowerCase().includes('unlimited'), 'Services copy must not make unlimited claims');
    assert.ok(!servicesDataSrc.toLowerCase().includes('jaminan omzet'), 'Services copy must not promise guaranteed revenue');
    console.log('✓ Test 3: 8 Website, 11 Mobile Application, 8 Digital Marketing services, and 6+10+7 FAQs verified');

    // 4. Verify comparison matrix, SEO guide, commercial terms & 24 demo mapping
    assert.ok(PRICING_COMPARISON_ROWS.length >= 10);
    assert.equal(SOLUTION_GUIDE_ITEMS.length, 4);
    assert.ok(COMMERCIAL_TERMS.length >= 6);
    const allDemos = Object.values(DEMO_WEBSITES);
    assert.equal(allDemos.length, 24, '24 demo catalog remains intact');
    for (const demo of allDemos) {
      const mapped = getPackageForDemoSlug(demo.slug);
      assert.ok(PRICING_PACKAGES.some((p) => p.id === mapped.id));
    }
    console.log('✓ Test 4: Comparison matrix, commercial terms, and 24-demo single-source pricing mapping verified');

    // 5. Verify UI components, routes, consultation prefill, and zero WhatsApp leaks
    const pricingSrc = fs.readFileSync(path.resolve('src/components/public/PricingSection.tsx'), 'utf8');
    const mobilePricingSrc = fs.readFileSync(
      path.resolve('src/components/public/MobileAppPricingSection.tsx'),
      'utf8'
    );
    const dmPricingSrc = fs.readFileSync(
      path.resolve('src/components/public/DigitalMarketingPricingSection.tsx'),
      'utf8'
    );
    const servicesPageSrc = fs.readFileSync(
      path.resolve('src/components/public/ServicesCategoryPage.tsx'),
      'utf8'
    );
    const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
    const inquirySrc = fs.readFileSync(path.resolve('src/components/public/InquirySection.tsx'), 'utf8');

    assert.ok(pricingSrc.includes('lg:grid-cols-4') && pricingSrc.includes('WEBSITE_DEVELOPMENT_FAQ'));
    assert.ok(
      mobilePricingSrc.includes('lg:grid-cols-4') &&
        mobilePricingSrc.includes('Mobile Application Platform Pricing') &&
        mobilePricingSrc.includes('Our Mobile Application Development Process') &&
        mobilePricingSrc.includes('Optional Services & Additional Support') &&
        mobilePricingSrc.includes('MOBILE_APP_THIRD_PARTY_COSTS') &&
        mobilePricingSrc.includes('MOBILE_APPLICATION_FAQ')
    );
    assert.ok(
      dmPricingSrc.includes('lg:grid-cols-4') &&
        dmPricingSrc.includes('Google Ads Management Pricing') &&
        dmPricingSrc.includes('Management Fee Only') &&
        dmPricingSrc.includes('Advertising Budget Not Included') &&
        dmPricingSrc.includes('GOOGLE_ADS_INVESTMENT_GUIDE') &&
        dmPricingSrc.includes('DIGITAL_MARKETING_FAQ')
    );
    assert.ok(
      servicesPageSrc.includes('/api/services?category=') &&
        servicesPageSrc.includes('WEBSITE_DEVELOPMENT_FAQ') &&
        servicesPageSrc.includes('MOBILE_APPLICATION_FAQ') &&
        servicesPageSrc.includes('DIGITAL_MARKETING_FAQ')
    );
    for (const src of [pricingSrc, mobilePricingSrc, dmPricingSrc, servicesPageSrc]) {
      assert.ok(!src.includes('wa.me') && !src.includes('6281298765432'), 'Zero public WhatsApp leaks');
    }
    assert.ok(
      appSrc.includes("'/services/website-development'") &&
        appSrc.includes("'/services/mobile-application-development'") &&
        appSrc.includes("'/services/digital-marketing'") &&
        appSrc.includes("'/pricing/website-development'") &&
        appSrc.includes("'/pricing/mobile-application-development'") &&
        appSrc.includes("'/pricing/digital-marketing'") &&
        appSrc.includes('handleSelectMobileAppPackage') &&
        appSrc.includes('handleSelectDigitalMarketingPackage') &&
        appSrc.includes('handleSelectServiceItem'),
      'App.tsx must wire all 6 dedicated Services & Pricing routes and consultation handlers'
    );
    assert.ok(
      inquirySrc.includes('prefillServiceLine') &&
        inquirySrc.includes('prefillSelectedPlatform') &&
        inquirySrc.includes('Development Fee Only — Third-Party Costs Not Included') &&
        inquirySrc.includes('advertisingBudget') &&
        inquirySrc.includes('Management Fee Only — Advertising Budget Not Included'),
      'InquirySection must support Website, Mobile Application (with platform selector), and Digital Marketing prefills'
    );
    console.log('✓ Test 5: All 3 business lines UI, 6 routes, consultation prefill, and zero-WA checks verified');

    // 6. Live API, Auth Protection (401), Admin Sync & CRM Lead Storage E2E Verification
    const server = app.listen(0);
    const port = (server.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // Public GET /api/pricing (Website Development)
      const webRes = await fetch(`${baseUrl}/api/pricing`);
      assert.equal(webRes.status, 200);
      const webJson = await webRes.json();
      assert.equal(webJson.success, true);
      assert.equal(webJson.data.length, 4);
      assert.equal(webJson.data[0].priceDisplay, 'Rp2.900.000');
      assert.equal(webJson.data[3].priceDisplay, 'Mulai Rp25.000.000');

      // Public GET /api/pricing/mobile-application
      const mobRes = await fetch(`${baseUrl}/api/pricing/mobile-application`);
      assert.equal(mobRes.status, 200);
      const mobJson = await mobRes.json();
      assert.equal(mobJson.success, true);
      assert.equal(mobJson.data.length, 4);
      assert.equal(mobJson.data[0].priceDisplay, 'Rp25.000.000');
      assert.equal(mobJson.data[1].priceDisplay, 'Rp45.000.000');
      assert.equal(mobJson.data[2].priceDisplay, 'Rp75.000.000');
      assert.equal(mobJson.data[3].priceDisplay, 'Mulai Rp125.000.000');

      // Public GET /api/pricing/digital-marketing (Google Ads Management)
      const dmRes = await fetch(`${baseUrl}/api/pricing/digital-marketing`);
      assert.equal(dmRes.status, 200);
      const dmJson = await dmRes.json();
      assert.equal(dmJson.success, true);
      assert.equal(dmJson.data.length, 4);
      assert.equal(dmJson.data[0].priceDisplay, 'Rp1.500.000');
      assert.equal(dmJson.data[1].priceDisplay, 'Rp2.250.000');
      assert.equal(dmJson.data[2].priceDisplay, 'Rp3.000.000');
      assert.equal(dmJson.data[3].priceDisplay, 'Rp7.500.000');

      // Public GET /api/services?category=...
      const srvWebRes = await fetch(`${baseUrl}/api/services?category=website-development`);
      assert.equal(srvWebRes.status, 200);
      const srvWebJson = await srvWebRes.json();
      assert.equal(srvWebJson.data.length, 8);

      const srvMobRes = await fetch(`${baseUrl}/api/services?category=mobile-application`);
      assert.equal(srvMobRes.status, 200);
      const srvMobJson = await srvMobRes.json();
      assert.equal(srvMobJson.data.length, 11);

      const srvDmRes = await fetch(`${baseUrl}/api/services?category=digital-marketing`);
      assert.equal(srvDmRes.status, 200);
      const srvDmJson = await srvDmRes.json();
      assert.equal(srvDmJson.data.length, 8);

      // Unauthorized access to all Admin pricing & services routes must return 401
      for (const ep of [
        '/api/admin/pricing',
        '/api/admin/pricing/mobile-application',
        '/api/admin/pricing/digital-marketing',
        '/api/admin/services',
      ]) {
        const res = await fetch(`${baseUrl}${ep}`);
        assert.equal(res.status, 401, `GET ${ep} must require admin authentication`);
      }

      // Submit Website Development Enterprise lead into CRM
      const webLeadRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.99.0.1' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: 'Hendra Wijaya',
          company: 'PT Prima Logistik Nusantara',
          industry: 'Other',
          serviceLine: 'Website Development',
          serviceSubcategory: 'Website Development',
          serviceInterest: 'Custom Website / Web Application',
          requestType: 'Minta Penawaran Harga',
          selectedPackage: 'Enterprise',
          selectedPackagePrice: 'Mulai Rp25.000.000',
          additionalFeatures: ['Domain & Hosting', 'Kontrak Maintenance Berkala'],
          enterpriseSystemNeeds: 'ERP Operasional & Portal Multi-Cabang',
          enterpriseIntegrations: 'API Akuntansi & Payment Gateway',
          description: '12 cabang operasional dengan 80 user aktif.',
          whatsapp: '081299887766',
          email: 'hendra@primalogistik.co.id',
          budget: 'Rp20–50 juta',
          timeline: 'Dalam 1–3 bulan',
          followUpPreference: 'Email',
          communicationConsent: true,
          leadSource: 'Pricing',
        }),
      });
      assert.equal(webLeadRes.status, 201);
      const webLeadJson = await webLeadRes.json();
      const savedWebLead = adminStore.getLeadById(webLeadJson.data.id);
      assert.ok(savedWebLead?.description?.includes('Kategori Layanan: Website Development'));
      assert.ok(savedWebLead?.description?.includes('ERP Operasional & Portal Multi-Cabang'));

      // Submit Mobile Application Development lead into CRM with selectedPlatform
      const mobLeadRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.99.0.3' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: 'Dimas Pratama',
          company: 'PT Sentosa Distribusi',
          industry: 'Retail / E-commerce',
          serviceLine: 'Mobile Application Development',
          serviceSubcategory: 'Mobile Application Development',
          selectedPlatform: 'iOS',
          serviceInterest: 'Mobile Application Development',
          requestType: 'Minta Penawaran Harga',
          selectedPackage: 'Enterprise Professional',
          selectedPackagePrice: 'Rp65.000.000',
          description: 'Aplikasi order distributor & loyalty pelanggan.',
          whatsapp: '081277665544',
          email: 'dimas@sentosadistribusi.co.id',
          budget: 'Rp50–100 juta',
          timeline: 'Dalam 1–3 bulan',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
          leadSource: 'Pricing',
        }),
      });
      assert.equal(mobLeadRes.status, 201);
      const mobLeadJson = await mobLeadRes.json();
      const savedMobLead = adminStore.getLeadById(mobLeadJson.data.id);
      assert.ok(savedMobLead?.description?.includes('Kategori Layanan: Mobile Application Development'));
      assert.ok(savedMobLead?.description?.includes('Platform Aplikasi: iOS'));

      // Submit Digital Marketing Google Ads lead into CRM with separate Advertising Budget
      const dmLeadRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.99.0.2' },
        body: JSON.stringify({
          formVersion: 'v2',
          name: 'Rina Kusuma',
          company: 'Klinik Estetika Medika',
          industry: 'Healthcare',
          serviceLine: 'Digital Marketing',
          serviceSubcategory: 'Google Ads Management',
          serviceInterest: 'Digital Marketing',
          requestType: 'Minta Penawaran Harga',
          selectedPackage: 'Business',
          selectedPackagePrice: 'Rp3.000.000 / bulan',
          campaignQuota: '5–10 Campaign',
          advertisingBudget: 'Rp10–25 juta / bulan',
          description: 'Fokus Google Search Ads dan remarketing pasien area Surabaya.',
          whatsapp: '081355667788',
          email: 'rina@estetikamedika.id',
          budget: 'Rp3–5 juta',
          timeline: 'Secepatnya',
          followUpPreference: 'WhatsApp',
          communicationConsent: true,
          leadSource: 'Pricing',
        }),
      });
      assert.equal(dmLeadRes.status, 201);
      const dmLeadJson = await dmLeadRes.json();
      const savedDmLead = adminStore.getLeadById(dmLeadJson.data.id);
      assert.ok(savedDmLead?.description?.includes('Kategori Layanan: Digital Marketing'));
      assert.ok(savedDmLead?.description?.includes('Kapasitas Campaign: 5–10 Campaign'));
      assert.ok(savedDmLead?.description?.includes('Estimasi Advertising Budget (Terpisah dari Management Fee): Rp10–25 juta / bulan'));

      // Verify Admin store update & reset reflect immediately on public Mobile App & Digital Marketing APIs
      const modifiedMob = mobJson.data.map((p: any) =>
        p.id === 'mobile-starter' ? { ...p, priceDisplay: 'Rp26.000.000', startingPrice: 26000000 } : p
      );
      adminStore.updateMobileAppPackages(modifiedMob, 'TestAdmin');
      const mobUpdatedRes = await fetch(`${baseUrl}/api/pricing/mobile-application`);
      const mobUpdatedJson = await mobUpdatedRes.json();
      assert.equal(mobUpdatedJson.data[0].priceDisplay, 'Rp26.000.000');

      adminStore.resetMobileAppPackages('TestAdmin');
      const mobRestoredRes = await fetch(`${baseUrl}/api/pricing/mobile-application`);
      const mobRestoredJson = await mobRestoredRes.json();
      assert.equal(mobRestoredJson.data[0].priceDisplay, 'Rp25.000.000');

      const modifiedDm = dmJson.data.map((p: any) =>
        p.id === 'dm-starter' ? { ...p, priceDisplay: 'Rp1.750.000', startingPrice: 1750000 } : p
      );
      adminStore.updateDigitalMarketingPackages(modifiedDm, 'TestAdmin');
      const dmUpdatedRes = await fetch(`${baseUrl}/api/pricing/digital-marketing`);
      const dmUpdatedJson = await dmUpdatedRes.json();
      assert.equal(dmUpdatedJson.data[0].priceDisplay, 'Rp1.750.000');
      assert.equal(dmUpdatedJson.data[0].managementFeeLabel, 'Management Fee Only');

      adminStore.resetDigitalMarketingPackages('TestAdmin');
      const dmRestoredRes = await fetch(`${baseUrl}/api/pricing/digital-marketing`);
      const dmRestoredJson = await dmRestoredRes.json();
      assert.equal(dmRestoredJson.data[0].priceDisplay, 'Rp1.500.000');

      console.log('✓ Test 6: Public APIs, Admin 401 auth guards, live Admin sync, and all 3 lines CRM persistence verified');
    } finally {
      server.close();
    }

    console.log('\n✅ ALL SMART TECH DIGITAL INDONESIA SERVICES & PRICING TESTS PASSED!');
  } finally {
    if (originalStoreBackup !== null) {
      fs.writeFileSync(storePath, originalStoreBackup, 'utf8');
    }
  }
}

runPricingAndServicesVerification().catch((err) => {
  console.error('❌ Pricing & Services verification failed:', err);
  process.exit(1);
});
