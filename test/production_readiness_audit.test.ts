import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'owner-audit@smarttech.id';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'SuperOwnerAuditPass!2026';
process.env.SESSION_SECRET =
  process.env.SESSION_SECRET || 'smarttech-audit-session-secret-minimum-32-chars-ok';

const TEST_DATA_DIR = process.env.SMARTTECH_DATA_DIR
  ? path.resolve(process.env.SMARTTECH_DATA_DIR)
  : path.resolve('data');
const ADMIN_STORE_PATH = path.join(TEST_DATA_DIR, 'admin_store.json');
const PROCESSED_EVENTS_PATH = path.join(TEST_DATA_DIR, 'processed_events.json');
const ORDERS_PATH = path.join(TEST_DATA_DIR, 'orders.json');

const backupAdminStore = fs.existsSync(ADMIN_STORE_PATH)
  ? fs.readFileSync(ADMIN_STORE_PATH, 'utf8')
  : null;
const backupProcessedEvents = fs.existsSync(PROCESSED_EVENTS_PATH)
  ? fs.readFileSync(PROCESSED_EVENTS_PATH, 'utf8')
  : null;
const backupOrders = fs.existsSync(ORDERS_PATH)
  ? fs.readFileSync(ORDERS_PATH, 'utf8')
  : null;

function restoreDataBackups() {
  if (backupAdminStore !== null) {
    fs.writeFileSync(ADMIN_STORE_PATH, backupAdminStore, 'utf8');
  }
  if (backupProcessedEvents !== null) {
    fs.writeFileSync(PROCESSED_EVENTS_PATH, backupProcessedEvents, 'utf8');
  }
  if (backupOrders !== null) {
    fs.writeFileSync(ORDERS_PATH, backupOrders, 'utf8');
  }
}

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as any;
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

function extractCookiePair(setCookieHeaders: string[], name: string): string | null {
  for (const h of setCookieHeaders) {
    const prefix = `${name}=`;
    if (h.startsWith(prefix)) {
      return h.split(';')[0];
    }
  }
  return null;
}

function extractRawSetCookieLine(setCookieHeaders: string[], name: string): string | null {
  for (const h of setCookieHeaders) {
    if (h.startsWith(`${name}=`)) return h;
  }
  return null;
}

async function run() {
  console.log('Running SmartTech Central Command Center Production Readiness Audit Suite...');

  const { default: app } = await import('../server.ts');
  const { default: vercelHandler, normalizeVercelRequestUrl } = await import('../api/index.ts');
  const {
    validateSessionSecretConfig,
    getAdminAuthStatus,
    issueImpersonationToken,
    verifyImpersonationToken,
  } = await import('../src/server/adminAuth.ts');
  const { isPortalDemoAccessEnabled } = await import('../src/server/portalAccessInfo.ts');
  const { adminStore } = await import('../src/server/adminStore.ts');

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Mount Vercel handler on its own ephemeral HTTP server to test real Vercel rewrite behavior
  const vercelServer = http.createServer((req, res) => vercelHandler(req, res));
  await new Promise<void>((resolve) => vercelServer.listen(0, '127.0.0.1', () => resolve()));
  const vercelPort = (vercelServer.address() as AddressInfo).port;
  const vercelUrl = `http://127.0.0.1:${vercelPort}`;

  const adminHeaders = (cookie: string, extra?: Record<string, string>) => ({
    'Content-Type': 'application/json',
    Origin: baseUrl,
    'X-Requested-With': 'SmartTechAdminClient',
    Cookie: cookie,
    ...(extra || {}),
  });

  try {
    // =========================================================================
    // A. VERCEL ROUTING & REMOVED UNATHENTICATED LEGACY ENDPOINTS
    // =========================================================================
    console.log('1) Auditing Vercel API routing & legacy endpoint removal...');
    const vHealthRes = await fetch(`${vercelUrl}/api/index?__vercel_path=health`);
    assert.equal(vHealthRes.status, 200, 'Vercel rewrite ?__vercel_path=health must return 200');

    const vCmdUnauthRes = await fetch(`${vercelUrl}/api/index?__vercel_path=command/overview`);
    assert.equal(vCmdUnauthRes.status, 401, 'Vercel rewrite ?__vercel_path=command/overview unauth must return 401');

    const vLegacyPortalRes = await fetch(`${vercelUrl}/api/index?__vercel_path=client/portal`);
    assert.equal(vLegacyPortalRes.status, 404, 'Removed /api/client/portal must return 404 via Vercel rewrite');

    const directLegacyPortalRes = await fetch(`${baseUrl}/api/client/portal`);
    assert.equal(directLegacyPortalRes.status, 404, 'Direct /api/client/portal must return 404');

    assert.equal(
      normalizeVercelRequestUrl({ url: 'http://[::1' }),
      '/api/http://[::1',
      'Invalid URL fallback should remain /api-prefixed'
    );

    // =========================================================================
    // B. SUPER ADMIN AUTHENTICATION, COOKIES, CSRF & PRIVILEGE BOUNDARIES
    // =========================================================================
    console.log('2) Auditing unauthenticated access, cookies, CSRF & privilege escalation...');
    for (const protectedPath of [
      '/api/admin/dashboard',
      '/api/command/overview',
      '/api/orders',
      '/api/admin/leads',
    ]) {
      const r = await fetch(`${baseUrl}${protectedPath}`);
      assert.equal(r.status, 401, `Unauthenticated ${protectedPath} must return 401`);
    }

    // Public forms cannot escalate or mint admin/staff accounts
    const publicLeadRes = await fetch(`${baseUrl}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Public Prospect',
        email: 'prospect-audit@example.com',
        whatsapp: '+6281234567890',
        serviceInterest: 'Website Development',
        role: 'SUPER_ADMIN',
        isAdmin: true,
        formLoadedAt: Date.now() - 2500,
      }),
    });
    const publicLeadJson = await publicLeadRes.json();
    assert.equal(publicLeadRes.status, 201);
    assert.equal(Boolean(publicLeadJson.token), false, 'Public lead form must not issue auth tokens');
    assert.equal(Boolean(publicLeadJson.user), false, 'Public lead form must not return user session');

    const publicTicketRes = await fetch(`${baseUrl}/api/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Ticket User',
        email: 'ticket-audit@example.com',
        category: 'General Inquiry',
        subject: 'Audit Public Ticket Test',
        description: 'Memastikan form publik tidak bisa membuat akun admin.',
        role: 'SUPER_ADMIN',
        formLoadedAt: Date.now() - 2500,
      }),
    });
    const publicTicketJson = await publicTicketRes.json();
    assert.equal(publicTicketRes.status, 201);
    assert.equal(Boolean(publicTicketJson.token), false);

    // Demo registration must not grant admin privileges or tokens
    const activeDemos = adminStore.getManagedDemos(false);
    if (activeDemos.length > 0) {
      const demoRegRes = await fetch(`${baseUrl}/api/demo-access/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: activeDemos[0].slug,
          fullName: 'Demo Visitor Audit',
          email: 'demovisitor-audit@example.com',
          whatsapp: '+6281299988877',
          businessName: 'CV Demo Audit',
          businessCategory: 'Retail',
          consent: true,
          role: 'SUPER_ADMIN',
        }),
      });
      const demoRegJson = await demoRegRes.json();
      assert.equal(demoRegRes.status, 201);
      assert.equal(Boolean(demoRegJson.user?.role === 'SUPER_ADMIN'), false);
    }

    // Super Admin Login & Cookie attributes (HTTP vs Vercel HTTPS proxy)
    const ownerLoginHttpRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechAdminClient',
      },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(ownerLoginHttpRes.status, 200);
    const ownerLoginJson = await ownerLoginHttpRes.json();
    assert.equal(ownerLoginJson.user?.role, 'SUPER_ADMIN');
    const httpSetCookies = getSetCookies(ownerLoginHttpRes);
    const httpCookieLine = extractRawSetCookieLine(httpSetCookies, 'st_admin_session') || '';
    assert.ok(httpCookieLine.includes('HttpOnly'), 'HTTP cookie must be HttpOnly');
    assert.ok(httpCookieLine.includes('SameSite=Lax'), 'HTTP cookie must be SameSite=Lax');
    const superAdminCookie = extractCookiePair(httpSetCookies, 'st_admin_session')!;
    assert.ok(superAdminCookie);

    const ownerLoginHttpsRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechAdminClient',
        'x-forwarded-proto': 'https',
      },
      body: JSON.stringify({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      }),
    });
    assert.equal(ownerLoginHttpsRes.status, 200);
    const httpsCookieLine = extractRawSetCookieLine(getSetCookies(ownerLoginHttpsRes), 'st_admin_session') || '';
    assert.ok(httpsCookieLine.includes('HttpOnly'), 'HTTPS cookie must include HttpOnly');
    assert.ok(httpsCookieLine.includes('Secure'), 'HTTPS cookie must include Secure');
    assert.ok(httpsCookieLine.includes('SameSite=None'), 'HTTPS cookie must include SameSite=None');
    assert.ok(httpsCookieLine.includes('Partitioned'), 'HTTPS cookie must include Partitioned');

    // Tampered HMAC signatures must fail closed
    const tamperedAdminCookie = `${superAdminCookie.slice(0, -4)}XXXX`;
    const tamperedAdminRes = await fetch(`${baseUrl}/api/command/overview`, {
      headers: adminHeaders(tamperedAdminCookie),
    });
    assert.equal(tamperedAdminRes.status, 401, 'Tampered admin session signature must be rejected');

    // CSRF cross-origin & Sec-Fetch-Site rejection
    const csrfOriginRes = await fetch(`${baseUrl}/api/command/users`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie, {
        Origin: 'https://evil.example',
      }),
      body: JSON.stringify({ name: 'X', email: 'x@smarttech.id', role: 'SALES', password: 'Password123!' }),
    });
    const csrfOriginJson = await csrfOriginRes.json();
    assert.equal(csrfOriginRes.status, 403);
    assert.equal(csrfOriginJson.code, 'ADMIN_CSRF_INVALID');

    const csrfFetchSiteRes = await fetch(`${baseUrl}/api/command/users`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie, {
        'Sec-Fetch-Site': 'cross-site',
      }),
      body: JSON.stringify({ name: 'X', email: 'x@smarttech.id', role: 'SALES', password: 'Password123!' }),
    });
    assert.equal(csrfFetchSiteRes.status, 403);

    // Create SALES, ADMIN, SUPPORT staff users & test self-escalation + SUPER_ADMIN-only guards
    const ts = Date.now();
    const staffSpecs: Array<{ role: 'SALES' | 'ADMIN' | 'SUPPORT'; email: string; pass: string; id?: string; cookie?: string }> = [
      { role: 'SALES', email: `audit-sales-${ts}@smarttech.id`, pass: 'SalesAuditPass!2026' },
      { role: 'ADMIN', email: `audit-admin-${ts}@smarttech.id`, pass: 'AdminAuditPass!2026' },
      { role: 'SUPPORT', email: `audit-support-${ts}@smarttech.id`, pass: 'SupportAuditPass!2026' },
    ];

    for (const spec of staffSpecs) {
      const cr = await fetch(`${baseUrl}/api/command/users`, {
        method: 'POST',
        headers: adminHeaders(superAdminCookie),
        body: JSON.stringify({
          name: `Audit ${spec.role}`,
          email: spec.email,
          role: spec.role,
          department: spec.role,
          password: spec.pass,
        }),
      });
      const crJson = await cr.json();
      assert.equal(cr.status, 201, `Creating ${spec.role} staff must return 201`);
      spec.id = crJson.data.id;

      const lr = await fetch(`${baseUrl}/api/admin/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechAdminClient',
        },
        body: JSON.stringify({ email: spec.email, password: spec.pass }),
      });
      assert.equal(lr.status, 200, `${spec.role} login must succeed`);
      spec.cookie = extractCookiePair(getSetCookies(lr), 'st_admin_session')!;
      assert.ok(spec.cookie);

      // Verify none can create users, escalate own role, modify role matrix, impersonate, or takeover tickets
      const createOtherRes = await fetch(`${baseUrl}/api/command/users`, {
        method: 'POST',
        headers: adminHeaders(spec.cookie),
        body: JSON.stringify({
          name: 'Rogue Admin',
          email: `rogue-${spec.role}-${ts}@smarttech.id`,
          role: 'SUPER_ADMIN',
          password: 'RoguePassword123!',
        }),
      });
      assert.equal(createOtherRes.status, 403, `${spec.role} must NOT be able to create users`);

      const selfEscRes = await fetch(`${baseUrl}/api/command/users/${encodeURIComponent(spec.id!)}`, {
        method: 'PUT',
        headers: adminHeaders(spec.cookie),
        body: JSON.stringify({ role: 'SUPER_ADMIN' }),
      });
      assert.equal(selfEscRes.status, 403, `${spec.role} must NOT self-escalate to SUPER_ADMIN`);

      const roleMatrixRes = await fetch(`${baseUrl}/api/command/roles/${spec.role}`, {
        method: 'PUT',
        headers: adminHeaders(spec.cookie),
        body: JSON.stringify({ permissions: ['users_roles.manage', 'impersonate.client'] }),
      });
      assert.equal(roleMatrixRes.status, 403, `${spec.role} must NOT edit role permissions`);

      const impTryRes = await fetch(`${baseUrl}/api/command/clients/CLI-001/impersonate`, {
        method: 'POST',
        headers: adminHeaders(spec.cookie),
      });
      assert.equal(impTryRes.status, 403, `${spec.role} must NOT start impersonation`);

      const revokeTryRes = await fetch(`${baseUrl}/api/command/impersonation/IMP-FAKE/revoke`, {
        method: 'POST',
        headers: adminHeaders(spec.cookie),
      });
      assert.equal(revokeTryRes.status, 403, `${spec.role} must NOT revoke impersonation`);

      const takeoverTryRes = await fetch(`${baseUrl}/api/command/support/tickets/TKT-FAKE/takeover`, {
        method: 'POST',
        headers: adminHeaders(spec.cookie),
      });
      assert.equal(takeoverTryRes.status, 403, `${spec.role} must NOT take over support tickets`);
    }

    // OWNER-SUPER-ADMIN protected from edit or delete even by SUPER_ADMIN
    const ownerEditRes = await fetch(`${baseUrl}/api/command/users/OWNER-SUPER-ADMIN`, {
      method: 'PUT',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({ role: 'ADMIN' }),
    });
    assert.equal(ownerEditRes.status, 403, 'OWNER-SUPER-ADMIN must not be editable');

    const ownerDelRes = await fetch(`${baseUrl}/api/command/users/OWNER-SUPER-ADMIN`, {
      method: 'DELETE',
      headers: adminHeaders(superAdminCookie),
    });
    assert.equal(ownerDelRes.status, 403, 'OWNER-SUPER-ADMIN must not be deletable');

    // =========================================================================
    // C. TWO-CLIENT DATA ISOLATION & 10-STEP END-TO-END SCENARIO
    // =========================================================================
    console.log('3) Setting up Client A & Client B isolation fixtures...');
    const createClientA = await fetch(`${baseUrl}/api/admin/clients`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        name: 'Klien Alpha Audit',
        company: 'PT Alpha Solusi Audit',
        email: `alpha-audit-${ts}@clienta.id`,
        phone: '+628111000111',
      }),
    });
    const clientA = (await createClientA.json()).data;
    assert.ok(clientA?.id && clientA?.portalAccessCode);

    const createClientB = await fetch(`${baseUrl}/api/admin/clients`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        name: 'Klien Beta Audit',
        company: 'PT Beta Niaga Audit',
        email: `beta-audit-${ts}@clientb.id`,
        phone: '+628111000222',
      }),
    });
    const clientB = (await createClientB.json()).data;
    assert.ok(clientB?.id && clientB?.portalAccessCode);

    const createProjA = await fetch(`${baseUrl}/api/admin/projects`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        name: 'Alpha Portal ERP',
        clientId: clientA.id,
        clientName: clientA.name,
        progress: 65,
        status: 'In Progress',
        deadline: '2026-12-20',
        files: [
          {
            id: 'DOC-A-PUBLIC',
            name: 'Alpha_Blueprint.pdf',
            category: 'FSD',
            size: '1.2 MB',
            uploadedAt: new Date().toISOString(),
            url: '/files/alpha_blueprint.pdf',
            allowedForClient: true,
          },
          {
            id: 'DOC-A-INTERNAL',
            name: 'Alpha_Internal_Cost.xlsx',
            category: 'Internal',
            size: '450 KB',
            uploadedAt: new Date().toISOString(),
            url: '/files/alpha_internal.xlsx',
            allowedForClient: false,
          },
        ],
      }),
    });
    const projA = (await createProjA.json()).data;
    assert.ok(projA?.id);

    const createProjB = await fetch(`${baseUrl}/api/admin/projects`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        name: 'Beta Storefront App',
        clientId: clientB.id,
        clientName: clientB.name,
        progress: 40,
        status: 'In Progress',
        deadline: '2026-12-28',
        files: [
          {
            id: 'DOC-B-PUBLIC',
            name: 'Beta_Design.pdf',
            category: 'UI/UX',
            size: '3.1 MB',
            uploadedAt: new Date().toISOString(),
            url: '/files/beta_design.pdf',
            allowedForClient: true,
          },
        ],
      }),
    });
    const projB = (await createProjB.json()).data;
    assert.ok(projB?.id);

    const createInvA = await fetch(`${baseUrl}/api/admin/invoices`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        clientId: clientA.id,
        clientName: clientA.name,
        projectId: projA.id,
        projectName: projA.name,
        title: 'Termin 1 Alpha ERP',
        amount: 15000000,
        status: 'Menunggu Pembayaran',
        dueDate: '2026-12-25',
      }),
    });
    const invA = (await createInvA.json()).data;
    assert.ok(invA?.id);

    const createInvB = await fetch(`${baseUrl}/api/admin/invoices`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        clientId: clientB.id,
        clientName: clientB.name,
        projectId: projB.id,
        projectName: projB.name,
        title: 'Termin 1 Beta App',
        amount: 9500000,
        status: 'Menunggu Pembayaran',
        dueDate: '2026-12-26',
      }),
    });
    const invB = (await createInvB.json()).data;
    assert.ok(invB?.id);

    const createTktA = await fetch(`${baseUrl}/api/command/support/tickets`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        name: clientA.name,
        email: clientA.email,
        company: clientA.company,
        clientId: clientA.id,
        projectId: projA.id,
        category: 'Technical Support',
        subject: 'Alpha Ticket Audit',
        description: 'Pertanyaan teknis seputar integrasi Alpha ERP.',
      }),
    });
    const tktA = (await createTktA.json()).data;
    assert.ok(tktA?.id);

    // Add internal staff note to Ticket A to ensure clients & impersonation filter it out
    await fetch(`${baseUrl}/api/command/support/tickets/${encodeURIComponent(tktA.id)}/reply`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        message: 'INTERNAL_SECRET_NOTE: margin project 45%',
        isInternal: true,
      }),
    });

    const createTktB = await fetch(`${baseUrl}/api/command/support/tickets`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        name: clientB.name,
        email: clientB.email,
        company: clientB.company,
        clientId: clientB.id,
        projectId: projB.id,
        category: 'Billing',
        subject: 'Beta Ticket Audit',
        description: 'Pertanyaan billing untuk Beta Storefront.',
      }),
    });
    const tktB = (await createTktB.json()).data;
    assert.ok(tktB?.id);

    // Client A direct portal login & cross-client isolation verification
    console.log('4) Testing Client A & Client B portal isolation...');
    const unauthProjProbe = await fetch(`${baseUrl}/api/portal/project/NONEXISTENT-999`);
    assert.equal(unauthProjProbe.status, 401, 'Unauthenticated non-existent project probe must return 401, not 404');

    const unauthFeedbackProbe = await fetch(`${baseUrl}/api/portal/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: 'NONEXISTENT-999', title: 'Test' }),
    });
    assert.equal(unauthFeedbackProbe.status, 401, 'Unauthenticated feedback probe must return 401');

    const loginARes = await fetch(`${baseUrl}/api/portal/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: clientA.portalAccessCode }),
    });
    const loginAJson = await loginARes.json();
    assert.equal(loginARes.status, 200);
    assert.equal(loginAJson.accessCode, undefined, 'Client login must not return portalAccessCode');
    const clientACookie = extractCookiePair(getSetCookies(loginARes), 'st_portal_session')!;
    assert.ok(clientACookie, 'Client A login must set st_portal_session cookie');
    assert.equal(loginAJson.client.id, clientA.id);
    assert.ok(loginAJson.projects.every((p: any) => p.clientId === clientA.id));
    assert.ok(loginAJson.invoices.every((i: any) => i.clientId === clientA.id));
    assert.ok(loginAJson.supportTickets.every((t: any) => t.clientId === clientA.id));
    assert.equal(
      JSON.stringify(loginAJson.supportTickets).includes('INTERNAL_SECRET_NOTE'),
      false,
      'Internal ticket notes must NOT leak to Client A'
    );

    const aCrossProjRes = await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projB.id)}`, {
      headers: { Cookie: clientACookie },
    });
    assert.equal(aCrossProjRes.status, 403, 'Client A must be blocked (403) from Client B project');

    const aCrossFeedbackRes = await fetch(`${baseUrl}/api/portal/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: clientACookie,
        Origin: baseUrl,
        'X-Requested-With': 'SmartTechPortalClient',
      },
      body: JSON.stringify({ projectId: projB.id, title: 'Cross client feedback attack' }),
    });
    assert.equal(aCrossFeedbackRes.status, 403, 'Client A must be blocked (403) from posting feedback on Client B project');

    // =========================================================================
    // D. 10-STEP END-TO-END SCENARIO (SUPER ADMIN + IMPERSONATION + EXIT + CLIENT B)
    // =========================================================================
    console.log('5) Running 10-step real E2E Super Admin & Client scenario...');
    // Step 1 & 2: Central Command Overview & all modules wired
    for (const cmdEndpoint of [
      '/api/command/overview',
      '/api/command/finance',
      '/api/command/team',
      '/api/command/activities',
      '/api/command/notifications',
      '/api/command/system-health',
    ]) {
      const r = await fetch(`${baseUrl}${cmdEndpoint}`, { headers: adminHeaders(superAdminCookie) });
      assert.equal(r.status, 200, `Command module ${cmdEndpoint} must respond 200`);
    }

    // Step 3 & 4: List clients & open Client A Dossier
    const cmdClientsRes = await fetch(`${baseUrl}/api/command/clients`, {
      headers: adminHeaders(superAdminCookie),
    });
    const cmdClientsJson = await cmdClientsRes.json();
    assert.ok(cmdClientsJson.data.some((c: any) => c.id === clientA.id));
    assert.ok(cmdClientsJson.data.some((c: any) => c.id === clientB.id));

    const dossierBeforeRes = await fetch(`${baseUrl}/api/command/clients/${encodeURIComponent(clientA.id)}`, {
      headers: adminHeaders(superAdminCookie),
    });
    const dossierBeforeJson = await dossierBeforeRes.json();
    const clientALastPortalBefore = dossierBeforeJson.data.client.lastPortalAccessAt || null;

    // Step 5: Start View as Client on Client A
    const startImpRes = await fetch(`${baseUrl}/api/command/clients/${encodeURIComponent(clientA.id)}/impersonate`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
    });
    assert.equal(startImpRes.status, 201);
    const startImpJson = await startImpRes.json();
    const impSetCookies = getSetCookies(startImpRes);
    const impCookie = extractCookiePair(impSetCookies, 'st_impersonation_session')!;
    assert.ok(impCookie, 'Impersonation cookie must be set');

    // Verify tampered impersonation cookie rejected
    const tamperedImpCookie = `${impCookie.slice(0, -4)}ZZZZ`;
    const tamperedPortalRes = await fetch(`${baseUrl}/api/portal/session`, {
      headers: { Cookie: tamperedImpCookie },
    });
    assert.equal((await tamperedPortalRes.json()).authenticated, false, 'Tampered impersonation cookie must fail closed');

    // Verify lastPortalAccessAt of Client A was NOT overwritten by impersonation
    const dossierAfterImpRes = await fetch(`${baseUrl}/api/command/clients/${encodeURIComponent(clientA.id)}`, {
      headers: adminHeaders(superAdminCookie),
    });
    const dossierAfterImpJson = await dossierAfterImpRes.json();
    assert.equal(
      dossierAfterImpJson.data.client.lastPortalAccessAt || null,
      clientALastPortalBefore,
      'Impersonation must NOT pollute client.lastPortalAccessAt'
    );
    assert.equal(
      dossierAfterImpJson.data.client.loginHistory?.[0]?.method,
      'impersonation_super_admin',
      'Login history must clearly label impersonation_super_admin'
    );
    assert.equal(
      dossierAfterImpJson.data.client.loginHistory?.[0]?.actor?.toLowerCase(),
      process.env.ADMIN_EMAIL!.toLowerCase(),
      'Login history entry must record Super Admin email as actor'
    );

    // Step 6 & 7: Verify portal session, project progress, document fileUrl, invoices & tickets, and blocked sensitive actions
    const impPortalRes = await fetch(`${baseUrl}/api/portal/session`, {
      headers: { Cookie: impCookie },
    });
    const impPortalJson = await impPortalRes.json();
    assert.equal(impPortalJson.authenticated, true);
    assert.equal(impPortalJson.mode, 'impersonation');
    assert.equal(impPortalJson.client.id, clientA.id);
    assert.equal(impPortalJson.projects.length, 1);
    assert.equal(impPortalJson.invoices.length, 1);
    assert.equal(impPortalJson.supportTickets.length, 1);
    assert.equal(
      JSON.stringify(impPortalJson.supportTickets).includes('INTERNAL_SECRET_NOTE'),
      false,
      'Internal notes must remain hidden in portal session view'
    );

    const impProjRes = await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projA.id)}`, {
      headers: { Cookie: impCookie },
    });
    const impProjJson = await impProjRes.json();
    assert.equal(impProjRes.status, 200);
    assert.equal(impProjJson.data.documents.length, 1, 'Only client-allowed documents should be returned');
    assert.equal(impProjJson.data.documents[0].fileUrl, '/files/alpha_blueprint.pdf', 'Document fileUrl must be populated');

    // Cross-client project blocked during impersonation
    const impCrossProjRes = await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projB.id)}`, {
      headers: { Cookie: impCookie },
    });
    assert.equal(impCrossProjRes.status, 403);

    // Sensitive actions blocked during View as Client
    const impFeedbackBlocked = await fetch(`${baseUrl}/api/portal/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: baseUrl, Cookie: impCookie },
      body: JSON.stringify({ projectId: projA.id, title: 'Blocked Mutation' }),
    });
    assert.equal(impFeedbackBlocked.status, 403);

    const impCheckoutBlocked = await fetch(`${baseUrl}/api/checkout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: impCookie },
      body: JSON.stringify({
        customerName: clientA.name,
        customerEmail: clientA.email,
        items: [{ id: 'pkg-1', name: 'Package', price: 100000, quantity: 1 }],
      }),
    });
    assert.equal(impCheckoutBlocked.status, 403);

    // Step 8: Exit View as Client & verify old cookie + expired token rejected
    const activeCheckBeforeExit = await fetch(`${baseUrl}/api/command/impersonation/active`, {
      headers: { Cookie: `${superAdminCookie}; ${impCookie}` },
    });
    assert.equal((await activeCheckBeforeExit.json()).active, true);

    const exitRes = await fetch(`${baseUrl}/api/portal/impersonation/exit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: `http://127.0.0.1:${port}`,
        'X-Requested-With': 'SmartTechAdminClient',
        Cookie: impCookie,
      },
    });
    assert.equal(exitRes.status, 200);

    const postExitPortal = await fetch(`${baseUrl}/api/portal/session`, {
      headers: { Cookie: impCookie },
    });
    assert.equal((await postExitPortal.json()).authenticated, false, 'Exited impersonation token must be rejected');

    const postExitActive = await fetch(`${baseUrl}/api/command/impersonation/active`, {
      headers: { Cookie: `${superAdminCookie}; ${impCookie}` },
    });
    assert.equal((await postExitActive.json()).active, false);

    // Expired impersonation token rejection
    const expiredImp = issueImpersonationToken({
      impId: 'IMP-EXPIRED-AUDIT',
      superAdminEmail: process.env.ADMIN_EMAIL!,
      superAdminName: 'Owner / Super Admin',
      clientId: clientA.id,
      nowMs: Date.now() - 2 * 60 * 60 * 1000,
    });
    const expiredVerify = verifyImpersonationToken(expiredImp.token);
    assert.equal(expiredVerify.valid, false, 'Expired impersonation token must be rejected');

    // Step 9: Check Audit Logs & Super Admin attribution
    const auditLogsRes = await fetch(`${baseUrl}/api/command/audit-logs`, {
      headers: adminHeaders(superAdminCookie),
    });
    const auditLogsJson = await auditLogsRes.json();
    assert.equal(auditLogsRes.status, 200);
    const impAuditRecord = (auditLogsJson.data.impersonationHistory || []).find(
      (s: any) => s.id === startImpJson.data.impersonationId
    );
    assert.ok(impAuditRecord, 'Impersonation record must appear in audit logs');
    assert.equal(impAuditRecord.endedReason, 'manual_exit');
    assert.equal('tokenHash' in impAuditRecord, false, 'tokenHash must be stripped from audit logs');
    assert.ok(
      impAuditRecord.activities.some((a: any) => a.action === 'BLOCKED_PORTAL_REVISION_MUTATION'),
      'Blocked sensitive action during impersonation must be recorded in audit history'
    );

    const healthRaw = await (
      await fetch(`${baseUrl}/api/command/system-health`, { headers: adminHeaders(superAdminCookie) })
    ).text();
    assert.equal(healthRaw.includes(process.env.ADMIN_PASSWORD!), false, 'Health endpoint must never expose ADMIN_PASSWORD');
    assert.equal(healthRaw.includes(process.env.SESSION_SECRET!), false, 'Health endpoint must never expose SESSION_SECRET');

    // Step 10: Client B login & verify full isolation from Client A
    const loginBRes = await fetch(`${baseUrl}/api/portal/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: clientB.portalAccessCode }),
    });
    const loginBJson = await loginBRes.json();
    assert.equal(loginBRes.status, 200);
    assert.equal(loginBJson.accessCode, undefined, 'Client B login must not return portalAccessCode');
    const clientBCookie = extractCookiePair(getSetCookies(loginBRes), 'st_portal_session')!;
    assert.ok(clientBCookie, 'Client B login must set st_portal_session cookie');
    assert.equal(loginBJson.client.id, clientB.id);
    assert.ok(loginBJson.projects.every((p: any) => p.clientId === clientB.id));
    assert.ok(loginBJson.invoices.every((i: any) => i.clientId === clientB.id));
    assert.ok(loginBJson.supportTickets.every((t: any) => t.clientId === clientB.id));

    const bCrossProjRes = await fetch(`${baseUrl}/api/portal/project/${encodeURIComponent(projA.id)}`, {
      headers: { Cookie: clientBCookie },
    });
    assert.equal(bCrossProjRes.status, 403, 'Client B must be blocked (403) from Client A project');

    // =========================================================================
    // E. PRODUCTION ENVIRONMENT GUARDS SIMULATION (VERCEL_ENV=production)
    // =========================================================================
    console.log('6) Auditing production configuration guards (VERCEL_ENV=production simulation)...');
    const prevNodeEnv = process.env.NODE_ENV;
    const prevVercelEnv = process.env.VERCEL_ENV;
    const prevSessionSecret = process.env.SESSION_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      process.env.VERCEL_ENV = 'production';
      process.env.SESSION_SECRET = 'short';

      const badSecretCheck = validateSessionSecretConfig();
      assert.equal(badSecretCheck.valid, false, 'Short SESSION_SECRET must fail validation in production');
      assert.equal(badSecretCheck.code, 'SESSION_SECRET_NOT_CONFIGURED');

      const prodStatus = await getAdminAuthStatus();
      assert.equal(prodStatus.sessionSecretConfigured, false);

      assert.equal(
        isPortalDemoAccessEnabled(),
        false,
        'Portal demo access must be disabled by default in production'
      );

      const prodSimRes = await fetch(`${baseUrl}/api/payment/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-key': 'sandbox_test_token' },
        body: JSON.stringify({ orderId: 'ORD-1' }),
      });
      assert.equal(prodSimRes.status, 403, '/api/payment/simulate must return 403 in production');
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      if (prevVercelEnv === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = prevVercelEnv;
      if (prevSessionSecret === undefined) delete process.env.SESSION_SECRET;
      else process.env.SESSION_SECRET = prevSessionSecret;
    }

    console.log('✅ All Production Readiness Audit local security, isolation & E2E tests passed!');
  } finally {
    await new Promise<void>((resolve) => vercelServer.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreDataBackups();
  }
}

run().catch((err) => {
  restoreDataBackups();
  console.error('❌ Production Readiness Audit suite failed:', err);
  process.exit(1);
});
