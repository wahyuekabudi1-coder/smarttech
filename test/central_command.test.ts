import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

process.env.NODE_ENV = 'test';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'owner-test@smarttech.id';
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'SuperOwnerTestPass!2026';
process.env.SESSION_SECRET =
  process.env.SESSION_SECRET || 'smarttech-test-session-secret-minimum-32-chars-ok';

const TEST_DATA_DIR = process.env.SMARTTECH_DATA_DIR
  ? path.resolve(process.env.SMARTTECH_DATA_DIR)
  : path.resolve('data');
const ADMIN_STORE_PATH = path.join(TEST_DATA_DIR, 'admin_store.json');
const PROCESSED_EVENTS_PATH = path.join(TEST_DATA_DIR, 'processed_events.json');
const backupAdminStore = fs.existsSync(ADMIN_STORE_PATH)
  ? fs.readFileSync(ADMIN_STORE_PATH, 'utf8')
  : null;
const backupProcessedEvents = fs.existsSync(PROCESSED_EVENTS_PATH)
  ? fs.readFileSync(PROCESSED_EVENTS_PATH, 'utf8')
  : null;

function restoreDataBackups() {
  if (backupAdminStore !== null) {
    fs.writeFileSync(ADMIN_STORE_PATH, backupAdminStore, 'utf8');
  }
  if (backupProcessedEvents !== null) {
    fs.writeFileSync(PROCESSED_EVENTS_PATH, backupProcessedEvents, 'utf8');
  }
}

function extractCookie(setCookieHeaders: string[], name: string): string | null {
  for (const h of setCookieHeaders) {
    const prefix = `${name}=`;
    if (h.startsWith(prefix)) {
      return h.split(';')[0];
    }
  }
  return null;
}

function getSetCookies(res: Response): string[] {
  const anyHeaders = res.headers as any;
  if (typeof anyHeaders.getSetCookie === 'function') {
    return anyHeaders.getSetCookie();
  }
  const single = res.headers.get('set-cookie');
  return single ? [single] : [];
}

async function run() {
  console.log('Running SmartTech Central Command Center integration verification...');
  const { default: app } = await import('../server.ts');

  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const adminHeaders = (cookie: string, extra?: Record<string, string>) => ({
    'Content-Type': 'application/json',
    Origin: baseUrl,
    'X-Requested-With': 'SmartTechAdminClient',
    Cookie: cookie,
    ...(extra || {}),
  });

  try {
    // 1. Login as SUPER_ADMIN
    const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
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
    const loginJson = await loginRes.json();
    assert.equal(loginRes.status, 200, 'SUPER_ADMIN login must succeed');
    assert.equal(loginJson.user?.role, 'SUPER_ADMIN', 'Owner login must have SUPER_ADMIN role');
    const superAdminCookie = extractCookie(getSetCookies(loginRes), 'st_admin_session');
    assert.ok(superAdminCookie, 'st_admin_session cookie must be set');

    // 2. Public Support Center & Sales Inquiry -> CRM Sync
    const formLoadedAt = Date.now() - 2500;
    const salesTicketRes = await fetch(`${baseUrl}/api/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Budi Santoso Test',
        email: 'budi.sales.test@perusahaan.id',
        company: 'PT Uji Niaga',
        phone: '+62 812-3456-7890',
        category: 'Sales Inquiry',
        subject: 'Konsultasi ERP Gudang Multi Cabang',
        description: 'Kami butuh estimasi pembuatan sistem ERP gudang terintegrasi untuk 5 cabang.',
        formLoadedAt,
      }),
    });
    const salesTicketJson = await salesTicketRes.json();
    assert.equal(salesTicketRes.status, 201, 'Public Sales Inquiry support ticket must return 201');
    assert.ok(salesTicketJson.data?.ticketNumber, 'Server must generate ticketNumber');

    const techTicketRes = await fetch(`${baseUrl}/api/support/tickets`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Sinta Dewi Test',
        email: 'sinta.tech.test@perusahaan.id',
        category: 'Technical Support',
        subject: 'Kendala Akses Preview Staging',
        description: 'Mohon bantu periksa akses staging yang menampilkan timeout.',
        formLoadedAt,
      }),
    });
    const techTicketJson = await techTicketRes.json();
    assert.equal(techTicketRes.status, 201, 'Technical Support ticket must return 201');

    // Track public ticket & reply
    const trackRes = await fetch(`${baseUrl}/api/support/tickets/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketNumber: techTicketJson.data.ticketNumber,
        email: 'sinta.tech.test@perusahaan.id',
      }),
    });
    const trackJson = await trackRes.json();
    assert.equal(trackRes.status, 200, 'Public ticket tracking must work with matching email');
    assert.equal(trackJson.data.ticketNumber, techTicketJson.data.ticketNumber);

    const trackReplyRes = await fetch(`${baseUrl}/api/support/tickets/track/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketNumber: techTicketJson.data.ticketNumber,
        email: 'sinta.tech.test@perusahaan.id',
        message: 'Berikut informasi tambahan dari tim IT kami.',
      }),
    });
    assert.equal(trackReplyRes.status, 200, 'Customer reply via ticket tracker must succeed');

    // Verify Sales Inquiry synced into CRM Leads & Support queue
    const ticketsListRes = await fetch(`${baseUrl}/api/command/support/tickets`, {
      headers: adminHeaders(superAdminCookie),
    });
    const ticketsListJson = await ticketsListRes.json();
    assert.equal(ticketsListRes.status, 200);
    const createdSalesTicket = ticketsListJson.data.find(
      (t: any) => t.id === salesTicketJson.data.id
    );
    assert.ok(createdSalesTicket?.leadId, 'Sales Inquiry ticket must create & link a CRM Lead');

    // 3. Super Admin takes over Support Ticket
    const takeoverRes = await fetch(
      `${baseUrl}/api/command/support/tickets/${encodeURIComponent(techTicketJson.data.id)}/takeover`,
      {
        method: 'POST',
        headers: adminHeaders(superAdminCookie),
      }
    );
    const takeoverJson = await takeoverRes.json();
    assert.equal(takeoverRes.status, 200, 'SUPER_ADMIN ticket takeover must succeed');
    assert.ok(takeoverJson.data?.takenOverBy, 'takenOverBy must be recorded');

    // 4. Create SALES Staff User & Verify Backend RBAC Isolation
    const salesEmail = `sales-rbac-${Date.now()}@smarttech.id`;
    const salesPassword = 'SalesUserTest!2026';
    const createUserRes = await fetch(`${baseUrl}/api/command/users`, {
      method: 'POST',
      headers: adminHeaders(superAdminCookie),
      body: JSON.stringify({
        name: 'Andi Sales',
        email: salesEmail,
        role: 'SALES',
        department: 'Sales',
        password: salesPassword,
      }),
    });
    assert.equal(createUserRes.status, 201, 'SUPER_ADMIN must be able to create SALES user');

    const salesLoginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechAdminClient',
      },
      body: JSON.stringify({ email: salesEmail, password: salesPassword }),
    });
    const salesLoginJson = await salesLoginRes.json();
    assert.equal(salesLoginRes.status, 200, 'SALES user login must succeed');
    assert.equal(salesLoginJson.user?.role, 'SALES');
    const salesCookie = extractCookie(getSetCookies(salesLoginRes), 'st_admin_session');
    assert.ok(salesCookie, 'SALES cookie must be issued');

    // Permitted for SALES
    const salesOverviewRes = await fetch(`${baseUrl}/api/command/overview`, {
      headers: adminHeaders(salesCookie),
    });
    assert.equal(salesOverviewRes.status, 200, 'SALES can view command overview');

    // Denied for SALES (backend enforced!)
    const salesHealthRes = await fetch(`${baseUrl}/api/command/system-health`, {
      headers: adminHeaders(salesCookie),
    });
    assert.equal(salesHealthRes.status, 403, 'SALES must receive 403 on system-health');

    const salesCreateUserRes = await fetch(`${baseUrl}/api/command/users`, {
      method: 'POST',
      headers: adminHeaders(salesCookie),
      body: JSON.stringify({
        name: 'Unauthorized',
        email: 'unauth@smarttech.id',
        role: 'ADMIN',
        password: 'Password123!',
      }),
    });
    assert.equal(salesCreateUserRes.status, 403, 'SALES must receive 403 on creating staff user');

    const salesTakeoverRes = await fetch(
      `${baseUrl}/api/command/support/tickets/${encodeURIComponent(techTicketJson.data.id)}/takeover`,
      {
        method: 'POST',
        headers: adminHeaders(salesCookie),
      }
    );
    assert.equal(salesTakeoverRes.status, 403, 'SALES must receive 403 on SUPER_ADMIN takeover');

    // 5. Clients, Impersonation (VIEW CLIENT PORTAL), Read-Only Guards & Client Isolation
    const clientsRes = await fetch(`${baseUrl}/api/command/clients`, {
      headers: adminHeaders(superAdminCookie),
    });
    const clientsJson = await clientsRes.json();
    assert.equal(clientsRes.status, 200);
    assert.ok(Array.isArray(clientsJson.data) && clientsJson.data.length >= 1, 'Seeded clients must exist');

    const targetClient = clientsJson.data[0];
    const dossierRes = await fetch(
      `${baseUrl}/api/command/clients/${encodeURIComponent(targetClient.id)}`,
      { headers: adminHeaders(superAdminCookie) }
    );
    const dossierJson = await dossierRes.json();
    assert.equal(dossierRes.status, 200);
    assert.ok(dossierJson.data?.client, 'Client dossier must include client profile');
    assert.ok(Array.isArray(dossierJson.data?.impersonationHistory), 'Dossier must include impersonation history');
    for (const h of dossierJson.data.impersonationHistory) {
      assert.equal('tokenHash' in h, false, 'tokenHash must never be exposed in dossier');
    }

    // SALES blocked from impersonating client
    const salesImpRes = await fetch(
      `${baseUrl}/api/command/clients/${encodeURIComponent(targetClient.id)}/impersonate`,
      {
        method: 'POST',
        headers: adminHeaders(salesCookie),
      }
    );
    assert.equal(salesImpRes.status, 403, 'Non-SUPER_ADMIN must get 403 when trying View as Client');

    // SUPER_ADMIN starts impersonation
    const impStartRes = await fetch(
      `${baseUrl}/api/command/clients/${encodeURIComponent(targetClient.id)}/impersonate`,
      {
        method: 'POST',
        headers: adminHeaders(superAdminCookie),
      }
    );
    const impStartJson = await impStartRes.json();
    assert.equal(impStartRes.status, 201, 'SUPER_ADMIN View as Client must return 201');
    const impCookie = extractCookie(getSetCookies(impStartRes), 'st_impersonation_session');
    assert.ok(impCookie, 'st_impersonation_session cookie must be set');

    // Portal session hydrated exclusively with targetClient
    const portalSessRes = await fetch(`${baseUrl}/api/portal/session`, {
      headers: { Cookie: impCookie },
    });
    const portalSessJson = await portalSessRes.json();
    assert.equal(portalSessRes.status, 200);
    assert.equal(portalSessJson.authenticated, true);
    assert.equal(portalSessJson.mode, 'impersonation');
    assert.equal(portalSessJson.client?.id, targetClient.id);
    assert.equal(portalSessJson.impersonation?.active, true);

    // Sensitive mutations BLOCKED during View as Client
    const blockedTicketRes = await fetch(`${baseUrl}/api/portal/support/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        Cookie: impCookie,
      },
      body: JSON.stringify({
        category: 'Technical Support',
        subject: 'Blocked Impersonation Test',
        description: 'Should be blocked during View as Client.',
      }),
    });
    const blockedTicketJson = await blockedTicketRes.json();
    assert.equal(blockedTicketRes.status, 403);
    assert.equal(blockedTicketJson.code, 'IMPERSONATION_SENSITIVE_ACTION_BLOCKED');

    const blockedPwdRes = await fetch(`${baseUrl}/api/portal/security/password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: baseUrl,
        Cookie: impCookie,
      },
      body: JSON.stringify({ newPassword: 'TestBlockedPassword123!' }),
    });
    assert.equal(blockedPwdRes.status, 403);

    // Cross-client isolation test (if >= 2 clients with projects)
    const projectsRes = await fetch(`${baseUrl}/api/command/projects`, {
      headers: adminHeaders(superAdminCookie),
    });
    const projectsJson = await projectsRes.json();
    assert.equal(projectsRes.status, 200);
    const otherClientProj = (projectsJson.data || []).find(
      (p: any) => p.clientId !== targetClient.id
    );
    if (otherClientProj) {
      const crossRes = await fetch(
        `${baseUrl}/api/portal/project/${encodeURIComponent(otherClientProj.id)}`,
        { headers: { Cookie: impCookie } }
      );
      assert.equal(crossRes.status, 403, 'Impersonated portal must block access to other client project');
    }

    // Revoke impersonation via Central Command endpoint
    const revokeRes = await fetch(
      `${baseUrl}/api/command/impersonation/${encodeURIComponent(impStartJson.data.impersonationId)}/revoke`,
      {
        method: 'POST',
        headers: adminHeaders(superAdminCookie),
      }
    );
    assert.equal(revokeRes.status, 200, 'SUPER_ADMIN must be able to revoke active impersonation');

    // Verify revoked token no longer authenticates /api/portal/session
    const postRevokeSessRes = await fetch(`${baseUrl}/api/portal/session`, {
      headers: { Cookie: impCookie },
    });
    const postRevokeSessJson = await postRevokeSessRes.json();
    assert.equal(postRevokeSessJson.authenticated, false, 'Revoked impersonation must fail closed');

    // 6. Overview, Project Stage, Activities Filter, System Health (Zero Secrets) & Audit Logs
    const overviewRes = await fetch(`${baseUrl}/api/command/overview`, {
      headers: adminHeaders(superAdminCookie),
    });
    const overviewJson = await overviewRes.json();
    assert.equal(overviewRes.status, 200);
    assert.ok(typeof overviewJson.data.companyOverview.newClients === 'number');
    assert.ok(typeof overviewJson.data.salesAndCrm.inFollowUpLeads === 'number');
    assert.ok(typeof overviewJson.data.clientService.unassignedTickets === 'number');
    assert.ok(typeof overviewJson.data.finance.totalInvoicesCount === 'number');
    assert.ok(Array.isArray(overviewJson.data.teamPerformance.members));

    const filteredActRes = await fetch(
      `${baseUrl}/api/command/activities?module=Impersonation&role=SUPER_ADMIN`,
      { headers: adminHeaders(superAdminCookie) }
    );
    const filteredActJson = await filteredActRes.json();
    assert.equal(filteredActRes.status, 200);
    assert.ok(Array.isArray(filteredActJson.data.activities));
    for (const a of filteredActJson.data.activities) {
      assert.equal(a.module, 'Impersonation');
    }

    const healthRes = await fetch(`${baseUrl}/api/command/system-health`, {
      headers: adminHeaders(superAdminCookie),
    });
    const healthText = await healthRes.text();
    assert.equal(healthRes.status, 200);
    assert.equal(
      healthText.includes(process.env.ADMIN_PASSWORD!),
      false,
      'System health must NEVER leak ADMIN_PASSWORD'
    );
    assert.equal(
      healthText.includes(process.env.SESSION_SECRET!),
      false,
      'System health must NEVER leak SESSION_SECRET'
    );

    const auditRes = await fetch(`${baseUrl}/api/command/audit-logs`, {
      headers: adminHeaders(superAdminCookie),
    });
    const auditJson = await auditRes.json();
    assert.equal(auditRes.status, 200);
    for (const imp of auditJson.data.impersonationHistory || []) {
      assert.equal('tokenHash' in imp, false, 'Audit logs must NEVER expose tokenHash');
    }

    console.log('✅ All SmartTech Central Command Center integration tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    restoreDataBackups();
  }
}

run().catch((err) => {
  restoreDataBackups();
  console.error('❌ Central Command integration test failed:', err);
  process.exit(1);
});
