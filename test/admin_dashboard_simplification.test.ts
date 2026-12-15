import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { adminStore } from '../src/server/adminStore';

const read = (rel: string) => fs.readFileSync(path.resolve(rel), 'utf8');

console.log('Running Admin Dashboard Simplification & Restructuring verification...');

// 1. Sidebar primary business-oriented menus (including dedicated CRM & Leads)
const layoutSrc = read('src/components/admin/AdminLayout.tsx');
const expectedNavLabels = [
  "label: 'Overview'",
  "label: 'CRM & Leads'",
  "label: 'Leads & Sales'",
  "label: 'Marketing & Referral'",
  "label: 'Projects'",
  "label: 'Finance'",
  "label: 'Website & Demo'",
  "label: 'Settings'",
];
for (const token of expectedNavLabels) {
  assert.ok(layoutSrc.includes(token), `AdminLayout must include sidebar item ${token}`);
}
const navMatches = layoutSrc.match(/label:\s*'[^']+',\s*\n\s*icon:/g) || [];
assert.equal(
  navMatches.length,
  8,
  `AdminLayout must have 8 primary sidebar items including Marketing & Referral, found ${navMatches.length}`
);
assert.ok(layoutSrc.includes('Notification Center'), 'Notifications must live in Notification Center, not sidebar');
assert.ok(layoutSrc.includes('safe-top'), 'Mobile admin header must respect safe-top');
assert.ok(layoutSrc.includes('min-w-[44px] min-h-[44px]'), 'Mobile admin buttons must satisfy >=44px touch target');
assert.ok(layoutSrc.includes('w-[min(22rem,calc(100vw-2rem))]'), 'Notification dropdown must stay within mobile viewport');

// 2. Overview Control Center priority order & decision-first metrics
const dashSrc = read('src/components/admin/DashboardView.tsx');
for (const required of [
  'Total Leads',
  'Leads Baru',
  'Follow-up Pending',
  'Demo Menunggu Persetujuan',
  'Proposal Terkirim',
  'Proyek Aktif',
  'Invoice Belum Dibayar',
  'Pendapatan',
  'Pengajuan Demo Menunggu Persetujuan',
  'Leads yang Perlu Di-follow-up',
  'Proposal Menunggu Respons',
  'Proyek Sedang Berjalan',
  'Invoice Belum Dibayar',
  'Aktivitas Terbaru',
  'Jadwal Penting',
  'Review Demo Request',
  'Contact Lead',
  'View Proposal',
  'View Project',
  'View Invoice',
  'CalendarView',
  'ReportsView',
  'type-h1',
  'type-metric-sm',
]) {
  assert.ok(dashSrc.includes(required), `DashboardView Overview must include "${required}"`);
}
assert.ok(
  !dashSrc.includes('/api/upload-logo'),
  'Logo upload widget must be moved out of Overview into Settings'
);

// 3. Leads & Sales consolidated hub tabs
const leadsHubSrc = read('src/components/admin/LeadsSalesHubView.tsx');
for (const tab of [
  'All Leads',
  'New Leads',
  'Follow-up',
  'Demo Requests',
  'Proposals',
  'Sales Pipeline',
  'Consultations',
  'Clients',
]) {
  assert.ok(leadsHubSrc.includes(tab), `LeadsSalesHubView must integrate "${tab}"`);
}

// 4. Projects consolidated hub + mobile cards + status filters
const projectsHubSrc = read('src/components/admin/ProjectsHubView.tsx');
assert.ok(projectsHubSrc.includes('ProjectsView') && projectsHubSrc.includes('DocumentsView'), 'ProjectsHubView must integrate Projects & Documents');
const projectsViewSrc = read('src/components/admin/ProjectsView.tsx');
for (const st of ['Planning', 'In Progress', 'Review', 'Completed', 'On Hold', 'md:hidden']) {
  assert.ok(projectsViewSrc.includes(st), `ProjectsView must include "${st}"`);
}

// 5. Finance consolidated hub + mobile cards
const financeSrc = read('src/components/admin/FinanceHubView.tsx');
for (const tok of ['Outstanding Payments', 'All Invoices', 'Payments & Riwayat', 'Revenue Diterima', 'Tandai Lunas', 'md:hidden']) {
  assert.ok(financeSrc.includes(tok), `FinanceHubView must include "${tok}"`);
}

// 6. Website & Demo consolidated hub
const webDemoSrc = read('src/components/admin/WebsiteDemoHubView.tsx');
for (const tok of ['DemoManagementView', 'DemoLeadsView', 'SettingsView', 'Demo Access & 168 Jam', 'Layanan, Harga & Konten Publik']) {
  assert.ok(webDemoSrc.includes(tok), `WebsiteDemoHubView must include "${tok}"`);
}

// 7. Settings consolidated hub (Company Profile + Logo Upload, Users & Roles, Client Portal & Security, Integrations, Audit Logs)
const settingsSrc = read('src/components/admin/SettingsView.tsx');
for (const tok of ['Company Profile', 'Users & Roles', 'Client Portal & Security', 'Integrations & System', 'Audit Logs', '/api/upload-logo']) {
  assert.ok(settingsSrc.includes(tok), `SettingsView must include "${tok}"`);
}

// 8. All legacy + new routes preserved in App.tsx
const appSrc = read('src/App.tsx');
for (const route of [
  "'/admin/dashboard'",
  "'/admin/leads'",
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
  "'/admin/calendar'",
  "'/admin/reports'",
  "'/admin/settings'",
]) {
  assert.ok(appSrc.includes(route), `App.tsx must preserve admin route ${route}`);
}

// 9. Backend getDashboardSummary returns enriched operational datasets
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

console.log('✅ All Admin Dashboard Simplification & Restructuring assertions passed!');
