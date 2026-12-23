import assert from 'node:assert/strict';
import type { Lead, ManagedDemo } from '../src/types.ts';
import {
  buildDemoConfirmationWhatsAppMessage,
  buildValidatedWhatsAppUrl,
  isValidWhatsAppPhone,
  normalizeWhatsAppPhone,
  resolveLeadDemoCategory,
} from '../src/lib/demoRequestWhatsApp.ts';
import {
  buildWhatsAppAccessCodeTemplate,
  buildWhatsAppDeepLink,
} from '../src/server/demoAccessAuth.ts';
import { AdminStore } from '../src/server/adminStore.ts';

function makeBaseLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: 'LEAD-TEST-001',
    name: 'Budi Santoso',
    company: 'PT Uji Coba',
    email: 'budi@example.com',
    whatsapp: '081234567890',
    phone: '081234567890',
    source: 'Website Demo Registration',
    formType: 'private_demo_registration',
    status: 'New Lead',
    assignedMarketing: 'Unassigned',
    createdAt: '2026-04-01T08:00:00.000Z',
    updatedAt: '2026-04-01T08:00:00.000Z',
    notes: [],
    activities: [],
    ...overrides,
  };
}

function makeIsolatedStore(): AdminStore {
  const store = Object.create(AdminStore.prototype) as any;
  store.data = {
    leads: [],
    clients: [],
    consultations: [],
    projects: [],
    invoices: [],
    payments: [],
    quotations: [],
    activityLogs: [],
    notifications: [],
    demoRegistrations: [],
    demoAccessCodes: [],
    demoAccessSessions: [],
    demoAccessExtensions: [],
    demoApprovalAudit: [],
    managedDemos: [],
    marketingTeam: [],
  };
  store.saveData = () => undefined;
  return store as AdminStore;
}

function runTests() {
  let passed = 0;
  const results: string[] = [];

  const test = (name: string, fn: () => void) => {
    fn();
    passed++;
    results.push(`PASS: ${name}`);
  };

  // 1. Mandatory 6 categories
  const sixCategories = [
    { name: 'E-Commerce', slug: 'retail-ecommerce', id: 'DEMO101', customer: 'Andi Wijaya', phone: '081200000101' },
    { name: 'Learning Management System', slug: 'education-learning', id: 'DEMO102', customer: 'Siti Rahma', phone: '081200000102' },
    { name: 'Hotel Management', slug: 'hotel-hospitality', id: 'DEMO103', customer: 'Dedi Kurniawan', phone: '081200000103' },
    { name: 'Travel Management', slug: 'travel-tourism', id: 'DEMO104', customer: 'Rina Lestari', phone: '081200000104' },
    { name: 'Accounting Software', slug: 'accounting-software', id: 'DEMO105', customer: 'Hendra Gunawan', phone: '081200000105' },
    { name: 'POS / Kasir', slug: 'pos-kasir', id: 'DEMO106', customer: 'Dewi Pratama', phone: '081200000106' },
  ];

  for (const cat of sixCategories) {
    test(`Category exact match: ${cat.name}`, () => {
      const lead = makeBaseLead({
        name: cat.customer,
        whatsapp: cat.phone,
        demoId: cat.id,
        demoName: cat.name,
        demoSlug: cat.slug,
        // Intentionally conflicting serviceInterest to verify demoName takes strict priority
        serviceInterest: 'Website Development',
        requestType: `Pengajuan Demo: ${cat.name}`,
      });

      const resolved = resolveLeadDemoCategory(lead);
      assert.equal(resolved.valid, true);
      assert.equal(resolved.isDemoRequest, true);
      assert.equal(resolved.categoryLabel, cat.name);
      assert.equal(resolved.demoSlug, cat.slug);
      assert.equal(resolved.sourceField, 'demoName');

      const message = buildDemoConfirmationWhatsAppMessage({
        fullName: cat.customer,
        demoCategoryLabel: resolved.categoryLabel,
        lang: 'id',
      });
      assert.ok(message.includes(`Halo ${cat.customer},`));
      assert.ok(message.includes(`produk *${cat.name}*`));
      assert.ok(message.includes('*Smart Tech Digital Indonesia*'));
      assert.ok(!message.includes('Solusi Digital Smart Tech'));
      assert.ok(!message.includes('Website Development'));

      // Ensure no other category leaks into this message
      for (const other of sixCategories) {
        if (other.name !== cat.name) {
          assert.ok(
            !message.includes(other.name),
            `Unexpected category "${other.name}" leaked into "${cat.name}" message`
          );
        }
      }

      const wa = buildValidatedWhatsAppUrl({
        whatsapp: cat.phone,
        fullName: cat.customer,
        demoCategoryLabel: resolved.categoryLabel,
        message,
        requireCategory: true,
      });
      assert.equal(wa.valid, true);
      assert.ok(wa.waUrl.startsWith(`https://wa.me/${normalizeWhatsAppPhone(cat.phone)}?text=`));
      const decoded = decodeURIComponent(wa.waUrl.split('?text=')[1] || '');
      assert.equal(decoded, message);
    });
  }

  // 2. Two different customers with different categories (no cross-contamination)
  test('Two customers with different categories remain isolated', () => {
    const leadA = makeBaseLead({
      id: 'LEAD-A',
      name: 'Customer E-Commerce',
      whatsapp: '081111111111',
      demoName: 'E-Commerce',
      demoSlug: 'retail-ecommerce',
    });
    const leadB = makeBaseLead({
      id: 'LEAD-B',
      name: 'Customer LMS',
      whatsapp: '082222222222',
      demoName: 'Learning Management System',
      demoSlug: 'education-learning',
    });

    const msgA = buildDemoConfirmationWhatsAppMessage({
      fullName: leadA.name,
      demoCategoryLabel: resolveLeadDemoCategory(leadA).categoryLabel,
      lang: 'id',
    });
    const msgB = buildDemoConfirmationWhatsAppMessage({
      fullName: leadB.name,
      demoCategoryLabel: resolveLeadDemoCategory(leadB).categoryLabel,
      lang: 'id',
    });

    assert.ok(msgA.includes('produk *E-Commerce*'));
    assert.ok(!msgA.includes('Learning Management System'));
    assert.ok(msgB.includes('produk *Learning Management System*'));
    assert.ok(!msgB.includes('E-Commerce'));
  });

  // 3. Customer submitting >1 category (multi-demo demoAccessHistory)
  test('Multi-demo customer uses latest requested category and preserves history', () => {
    const multiLead = makeBaseLead({
      id: 'LEAD-MULTI',
      name: 'Raka Pratama',
      whatsapp: '081333333333',
      demoName: undefined,
      demoSlug: undefined,
      demoAccessHistory: [
        {
          registrationId: 'DREQ-2026-0001',
          demoId: 'DEMO101',
          demoName: 'E-Commerce',
          demoSlug: 'retail-ecommerce',
          demoUrl: 'https://demo.smarttechindo.com/ecommerce',
          registeredAt: '2026-04-01T08:00:00.000Z',
        },
        {
          registrationId: 'DREQ-2026-0002',
          demoId: 'DEMO103',
          demoName: 'Hotel Management',
          demoSlug: 'hotel-hospitality',
          demoUrl: 'https://demo.smarttechindo.com/hotel',
          registeredAt: '2026-04-05T10:00:00.000Z',
        },
      ],
    });

    const resolved = resolveLeadDemoCategory(multiLead);
    assert.equal(resolved.valid, true);
    assert.equal(resolved.sourceField, 'demoAccessHistory');
    assert.equal(resolved.categoryLabel, 'Hotel Management');
    assert.equal(resolved.allRequestedDemos.length, 2);
    assert.equal(resolved.allRequestedDemos[0].demoName, 'Hotel Management');
    assert.equal(resolved.allRequestedDemos[1].demoName, 'E-Commerce');
  });

  // 4. Empty, placeholder, or unrecognized slug category -> reject, NEVER guess
  test('Empty / placeholder / invalid demo categories are rejected without guessing', () => {
    const invalidCases: Array<Partial<Lead>> = [
      { demoName: '', demoSlug: '' },
      { demoName: '-', demoSlug: '' },
      { demoName: 'unknown', demoSlug: '' },
      { demoName: 'Solusi Digital Smart Tech', demoSlug: '' },
      { demoName: '', demoSlug: 'non-existent-random-slug-xyz' },
    ];

    for (const c of invalidCases) {
      const lead = makeBaseLead({
        serviceInterest: 'Website Development', // Must NOT fall back to this on a Demo Request!
        ...c,
      });
      const resolved = resolveLeadDemoCategory(lead);
      assert.equal(resolved.isDemoRequest, true);
      assert.equal(resolved.valid, false);
      assert.equal(resolved.categoryLabel, '');
      assert.equal(resolved.sourceField, 'missing');

      const wa = buildValidatedWhatsAppUrl({
        whatsapp: lead.whatsapp,
        fullName: lead.name,
        demoCategoryLabel: c.demoName || '',
        message: 'Test message',
        requireCategory: true,
      });
      assert.equal(wa.valid, false);
      assert.equal(wa.waUrl, '');
    }

    assert.throws(() =>
      buildDemoConfirmationWhatsAppMessage({
        fullName: 'Budi',
        demoCategoryLabel: '',
        lang: 'id',
      })
    );
    assert.throws(() =>
      buildWhatsAppAccessCodeTemplate({
        fullName: 'Budi',
        demoName: '',
        accessCode: 'SMRT-1234',
        demoUrl: 'https://demo.smarttechindo.com/test',
        codeExpiresAtIso: '2026-04-12T00:00:00.000Z',
      })
    );
  });

  // 5. Swapped label/slug safety
  test('Swapped demoName matching raw slug resolves canonical category label', () => {
    const lead = makeBaseLead({
      demoName: 'retail-ecommerce',
      demoSlug: 'retail-ecommerce',
    });
    const resolved = resolveLeadDemoCategory(lead);
    assert.equal(resolved.valid, true);
    assert.notEqual(resolved.categoryLabel, 'retail-ecommerce');
    assert.ok(resolved.categoryLabel.length > 0);
  });

  // 6. Invalid WhatsApp numbers rejected
  test('Invalid WhatsApp numbers are rejected cleanly', () => {
    for (const badPhone of ['', '123', 'abc', '12345678901234567']) {
      assert.equal(isValidWhatsAppPhone(badPhone), false, `Expected "${badPhone}" to be invalid`);
      assert.equal(buildWhatsAppDeepLink(badPhone, 'Halo'), '');
      const res = buildValidatedWhatsAppUrl({
        whatsapp: badPhone,
        fullName: 'Budi',
        demoCategoryLabel: 'E-Commerce',
        message: 'Halo Budi, produk *E-Commerce*',
        requireCategory: true,
      });
      assert.equal(res.valid, false);
      assert.equal(res.waUrl, '');
    }
    assert.equal(isValidWhatsAppPhone('081234567890'), true);
    assert.equal(isValidWhatsAppPhone('+62 812-3456-7890'), true);
    assert.equal(normalizeWhatsAppPhone('0812-3456-7890'), '6281234567890');
  });

  // 7. Access code template uses exact product name & signature
  test('buildWhatsAppAccessCodeTemplate includes exact product name and signature', () => {
    const msg = buildWhatsAppAccessCodeTemplate({
      fullName: 'Siti Rahma',
      demoName: 'Learning Management System',
      accessCode: 'SMRT-ABCD-1234',
      demoUrl: 'https://demo.smarttechindo.com/lms',
      codeExpiresAtIso: '2026-04-12T08:00:00.000Z',
    });
    assert.ok(msg.includes('Halo Siti Rahma,'));
    assert.ok(msg.includes('produk *Learning Management System*'));
    assert.ok(msg.includes('SMRT-ABCD-1234'));
    assert.ok(msg.includes('*Smart Tech Digital Indonesia*'));
    const link = buildWhatsAppDeepLink('081234567890', msg);
    assert.ok(link.startsWith('https://wa.me/6281234567890?text='));
  });

  // 8. Isolated AdminStore: repeat demo request updates requestType/interestSource & preserves history
  //    + manual override logs audit entry and refuses to overwrite demoAccessHistory
  test('Isolated AdminStore repeat request sync & manual override audit trail', () => {
    const store = makeIsolatedStore();
    const demoEcom: ManagedDemo = {
      id: 'DEMO101',
      name: 'E-Commerce',
      slug: 'retail-ecommerce',
      category: 'E-Commerce',
      shortDescription: 'Demo E-Commerce',
      fullDescription: 'Demo E-Commerce lengkap',
      demoUrl: 'https://demo.smarttechindo.com/ecommerce',
      thumbnail: '',
      screenshots: [],
      features: [],
      targetBusiness: 'Retail',
      status: 'Active',
      viewCount: 0,
      createdAt: '2026-04-01T00:00:00.000Z',
      updatedAt: '2026-04-01T00:00:00.000Z',
    };
    const demoHotel: ManagedDemo = {
      ...demoEcom,
      id: 'DEMO103',
      name: 'Hotel Management',
      slug: 'hotel-hospitality',
      category: 'Hotel Management',
      demoUrl: 'https://demo.smarttechindo.com/hotel',
    };

    const first = store.registerDemoAccess({
      fullName: 'Raka Pratama',
      businessName: 'PT Raka',
      businessCategory: 'Retail',
      email: 'raka@example.com',
      whatsapp: '081333333333',
      selectedService: 'E-Commerce',
      demo: demoEcom,
      demoUrl: demoEcom.demoUrl,
      visitorKey: 'visitor-1',
      submittedAtMs: Date.parse('2026-04-01T08:00:00.000Z'),
    });
    assert.equal(first.isRepeatContact, false);
    assert.equal(first.lead.demoName, 'E-Commerce');
    assert.equal(first.lead.requestType, 'Pengajuan Demo: E-Commerce');
    assert.equal(first.lead.interestSource, 'DEMO101: E-Commerce (retail-ecommerce)');

    const second = store.registerDemoAccess({
      fullName: 'Raka Pratama',
      businessName: 'PT Raka',
      businessCategory: 'Hospitality',
      email: 'raka@example.com',
      whatsapp: '081333333333',
      selectedService: 'Hotel Management',
      demo: demoHotel,
      demoUrl: demoHotel.demoUrl,
      visitorKey: 'visitor-1',
      submittedAtMs: Date.parse('2026-04-02T09:00:00.000Z'),
    });
    assert.equal(second.isRepeatContact, true);
    assert.equal(second.lead.demoName, 'Hotel Management');
    assert.equal(second.lead.demoSlug, 'hotel-hospitality');
    assert.equal(second.lead.requestType, 'Pengajuan Demo: Hotel Management');
    assert.equal(second.lead.interestSource, 'DEMO103: Hotel Management (hotel-hospitality)');
    assert.equal(second.lead.demoAccessHistory?.length, 2);

    // Attempt manual override + malicious/accidental demoAccessHistory overwrite
    const updated = store.updateLead(
      second.lead.id,
      {
        demoName: 'Travel Management',
        demoSlug: 'travel-tourism',
        demoAccessHistory: [], // Must be ignored/protected!
      },
      'Admin Tester'
    );
    assert.ok(updated);
    assert.equal(updated!.demoName, 'Travel Management');
    assert.equal(updated!.demoSlug, 'travel-tourism');
    assert.equal(updated!.demoAccessHistory?.length, 2, 'Original demoAccessHistory must stay intact');

    const auditEntry = updated!.activities.find((a) => a.action === 'Perubahan Kategori Demo (Manual)');
    assert.ok(auditEntry, 'Audit entry for manual demo category change must be logged');
    assert.equal(auditEntry!.user, 'Admin Tester');
    assert.ok(auditEntry!.note.includes('Hotel Management'));
    assert.ok(auditEntry!.note.includes('Travel Management'));
  });

  console.log(`\n${results.join('\n')}\n\nTOTAL PASSED: ${passed}`);
}

runTests();
