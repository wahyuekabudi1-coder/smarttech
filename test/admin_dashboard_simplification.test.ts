import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { adminStore } from '../src/server/adminStore';

const read = (rel: string) => fs.readFileSync(path.resolve(rel), 'utf8');

console.log('Running Admin Dashboard Simplification (5-menu) verification...');

// 1. Sidebar strictly has 5 primary menus: Beranda, Leads & Pelanggan, Proyek, Keuangan, Pengaturan
const layoutSrc = read('src/components/admin/AdminLayout.tsx');
const expectedNavItems = [
  { label: "label: 'Home'", path: "path: '/admin/dashboard'", idLabel: "overview: 'Beranda'" },
  { label: "label: 'Leads & Customers'", path: "path: '/admin/leads'", idLabel: "'leads-sales': 'Leads & Pelanggan'" },
  { label: "label: 'Projects'", path: "path: '/admin/projects'", idLabel: "projects: 'Proyek'" },
  { label: "label: 'Finance'", path: "path: '/admin/finance'", idLabel: "finance: 'Keuangan'" },
  { label: "label: 'Settings'", path: "path: '/admin/settings'", idLabel: "settings: 'Pengaturan'" },
];
for (const item of expectedNavItems) {
  assert.ok(layoutSrc.includes(item.label), `AdminLayout must include sidebar item ${item.label}`);
  assert.ok(layoutSrc.includes(item.path), `AdminLayout must route sidebar item to ${item.path}`);
  assert.ok(layoutSrc.includes(item.idLabel), `AdminLayout must define Indonesian label ${item.idLabel}`);
}

const navMatches = layoutSrc.match(/label:\s*'[^']+',\s*\n\s*icon:/g) || [];
assert.equal(
  navMatches.length,
  5,
  `AdminLayout must have strictly 5 primary sidebar items, found ${navMatches.length}`
);

// Ensure legacy sidebar menus are gone
for (const legacy of [
  "label: 'CRM & Leads'",
  "label: 'Leads & Sales'",
  "label: 'Marketing & Referral'",
  "label: 'Website & Demo'",
  "label: 'Product Demos'",
  "label: 'Promotions'",
  "label: 'System'",
]) {
  assert.ok(!layoutSrc.includes(legacy), `AdminLayout must NOT contain legacy sidebar item ${legacy}`);
}

assert.ok(layoutSrc.includes('Notification Center'), 'Notifications must live in Notification Center, not sidebar');
assert.ok(layoutSrc.includes('safe-top'), 'Mobile admin header must respect safe-top');
assert.ok(layoutSrc.includes('min-w-[44px] min-h-[44px]'), 'Mobile admin buttons must satisfy >=44px touch target');
assert.ok(layoutSrc.includes('w-[min(22rem,calc(100vw-2rem))]'), 'Notification dropdown must stay within mobile viewport');

// 2. Beranda (DashboardView) simplified operational focus
const dashSrc = read('src/components/admin/DashboardView.tsx');
for (const required of [
  'Beranda',
  'Leads Baru',
  'Perlu Dihubungi',
  'Proyek Berjalan',
  'Tagihan Belum Lunas',
  'Leads Perlu Dihubungi',
  'Hubungi via WhatsApp',
  'buildDemoConfirmationWhatsAppMessage',
  'buildValidatedWhatsAppUrl',
  'resolveLeadDemoCategory',
  'CalendarView',
  'ReportsView',
]) {
  assert.ok(dashSrc.includes(required), `DashboardView Beranda must include "${required}"`);
}
assert.ok(
  !dashSrc.includes('/api/upload-logo'),
  'Logo upload widget must remain moved out of Beranda into Settings'
);

// 3. Leads & Pelanggan unified hub + 5 simple statuses + 6 core fields + WhatsApp safety
const leadsHubSrc = read('src/components/admin/LeadsSalesHubView.tsx');
for (const required of ['Leads & Pelanggan', 'Leads', 'Pelanggan', 'LeadsView', 'ClientsView']) {
  assert.ok(leadsHubSrc.includes(required), `LeadsSalesHubView must include "${required}"`);
}

const leadsViewSrc = read('src/components/admin/LeadsView.tsx');
for (const statusLabel of ['Baru Masuk', 'Sudah Dihubungi', 'Negosiasi', 'Menjadi Pelanggan', 'Tidak Lanjut']) {
  assert.ok(leadsViewSrc.includes(statusLabel), `LeadsView must include simple status "${statusLabel}"`);
}
for (const fieldHeader of ['Nama Pelanggan', 'No. WhatsApp', 'Email', 'Layanan Diminati', 'Tanggal Masuk', 'Status']) {
  assert.ok(leadsViewSrc.includes(fieldHeader), `LeadsView must display required column "${fieldHeader}"`);
}
for (const waToken of [
  'Hubungi via WhatsApp',
  'buildDefaultWhatsAppTemplate',
  'buildDemoConfirmationWhatsAppMessage',
  'buildValidatedWhatsAppUrl',
  'resolveLeadDemoCategory',
  'md:hidden',
]) {
  assert.ok(leadsViewSrc.includes(waToken), `LeadsView must preserve "${waToken}"`);
}

// 4. Proyek hub + mobile cards + status filters
const projectsHubSrc = read('src/components/admin/ProjectsHubView.tsx');
assert.ok(
  projectsHubSrc.includes("bi('Proyek', 'Projects')") &&
    projectsHubSrc.includes('ProjectsView') &&
    projectsHubSrc.includes('DocumentsView'),
  'ProjectsHubView must be titled Proyek and integrate Projects & Documents'
);
const projectsViewSrc = read('src/components/admin/ProjectsView.tsx');
for (const st of ['Planning', 'In Progress', 'Review', 'Completed', 'On Hold', 'md:hidden']) {
  assert.ok(projectsViewSrc.includes(st), `ProjectsView must include "${st}"`);
}

// 5. Keuangan hub + mobile cards + simplified labels
const financeSrc = read('src/components/admin/FinanceHubView.tsx');
for (const tok of ['Keuangan', 'Belum Lunas', 'Semua Tagihan', 'Sudah Lunas', 'Pembayaran Online', 'Tandai Lunas', 'md:hidden']) {
  assert.ok(financeSrc.includes(tok), `FinanceHubView must include "${tok}"`);
}

// 6. ClientsView mobile cards preserved
const clientsSrc = read('src/components/admin/ClientsView.tsx');
assert.ok(clientsSrc.includes('md:hidden'), 'ClientsView must provide mobile card layout');

// 7. Pengaturan hub retains company profile, security, logs, upload & links to secondary tools
const settingsSrc = read('src/components/admin/SettingsView.tsx');
for (const tok of [
  'Company Profile',
  'Users & Roles',
  'Client Portal & Security',
  'Integrations & System',
  'Audit Logs',
  '/api/upload-logo',
  '/admin/website-demo',
  '/admin/marketing',
  '/admin/team',
  '/admin/system-health',
]) {
  assert.ok(settingsSrc.includes(tok), `SettingsView must include "${tok}"`);
}

// 8. All legacy + new routes preserved in App.tsx
const appSrc = read('src/App.tsx');
for (const route of [
  "'/admin/dashboard'",
  "'/admin/leads'",
  "'/admin/crm-leads'",
  "'/admin/demo-approvals'",
  "'/admin/demo-leads'",
  "'/admin/proposals'",
  "'/admin/consultations'",
  "'/admin/clients'",
  "'/admin/projects'",
  "'/admin/documents'",
  "'/admin/finance'",
  "'/admin/invoices'",
  "'/admin/website-demo'",
  "'/admin/demos'",
  "'/admin/marketing'",
  "'/admin/calendar'",
  "'/admin/reports'",
  "'/admin/settings'",
  "'/admin/system-health'",
  "'/admin/audit-logs'",
]) {
  assert.ok(appSrc.includes(route), `App.tsx must preserve admin route ${route}`);
}

// 9. Backend getDashboardSummary returns enriched operational datasets (read-only)
const summary = adminStore.getDashboardSummary();
assert.ok(typeof summary.kpi.totalLeads === 'number', 'kpi.totalLeads must be numeric');
assert.ok(typeof summary.kpi.followUpPending === 'number', 'kpi.followUpPending must be numeric');
assert.ok(typeof summary.kpi.pendingDemoApprovals === 'number', 'kpi.pendingDemoApprovals must be numeric');
assert.ok(Array.isArray(summary.pendingDemoRequests), 'pendingDemoRequests must be an array');
assert.ok(Array.isArray(summary.followUpLeads), 'followUpLeads must be an array');
assert.ok(Array.isArray(summary.pendingProposalsList), 'pendingProposalsList must be an array');
assert.ok(Array.isArray(summary.unpaidInvoicesList), 'unpaidInvoicesList must be an array');
assert.ok(Array.isArray(summary.upcomingEvents), 'upcomingEvents must be an array');
assert.ok(Array.isArray(summary.recentActivity), 'recentActivity must be an array');

console.log('✅ All Admin Dashboard Simplification (5-menu) assertions passed!');

