#!/usr/bin/env tsx
/**
 * Safe Total CRM Leads & Demo Data Cleanup CLI — PT. SmartTech Digital Indonesia
 *
 * GOLDEN RULE:
 *   1. REAL CUSTOMER LEADS -> KEEP
 *   2. DUMMY / TESTING / DEMO / SEED LEADS -> DELETE (only with concrete proof)
 *   3. SAMPLE CONTOH -> KEEP EXACTLY ONE (`LEAD-SAMPLE-CONTOH`)
 *   4. IF UNCERTAIN -> KEEP
 *
 * Usage:
 *   Dry-run (default, read-only):
 *     npx tsx scripts/cleanup-crm-leads.ts --dry-run
 *     DATABASE_URL="postgres://..." npx tsx scripts/cleanup-crm-leads.ts --dry-run
 *
 *   Execute (takes pre-deletion backup snapshot first, deletes ONLY proven dummy/test IDs):
 *     npx tsx scripts/cleanup-crm-leads.ts --execute
 *     DATABASE_URL="postgres://..." npx tsx scripts/cleanup-crm-leads.ts --execute
 */

import path from 'node:path';
import pg from 'pg';
import {
  runLocalJsonLeadCleanup,
  runPostgresLeadCleanup,
  type LeadCleanupExecutionReport,
} from '../src/server/crmLeadCleanup.ts';

const { Pool } = pg;

function resolveDatabaseUrl(): string | undefined {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.DATABASE_URL_UNPOOLED,
    process.env.POSTGRES_URL_NON_POOLING,
    process.env.NEON_DATABASE_URL,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim().length > 0) {
      return c.trim();
    }
  }
  return undefined;
}

function printReport(report: LeadCleanupExecutionReport): void {
  const d = report.audit.demoDataAudit;
  console.log('\n====================================================================');
  console.log(' TOTAL CRM LEADS & DEMO DATA CLEANUP REPORT — PT. SmartTech Digital');
  console.log('====================================================================');
  console.log(`Mode             : ${report.dryRun ? 'DRY-RUN (NO CHANGES MADE)' : 'EXECUTED'}`);
  console.log(`Database Target  : ${report.databaseTarget}`);
  console.log(`Timestamp        : ${report.executedAt}`);
  console.log(`Actor            : ${report.executedBy}`);
  console.log(`Sample CONTOH ID : ${report.sampleLeadId}`);
  if (report.backupId) console.log(`Backup ID        : ${report.backupId}`);
  if (report.backupPath) console.log(`Backup File      : ${report.backupPath}`);
  console.log('--------------------------------------------------------------------');
  console.log('| Kategori                | Sebelum | Dihapus | Sesudah |');
  console.log('|-------------------------|--------:|--------:|--------:|');
  console.log(
    `| Real Customer Leads     | ${String(report.audit.realCustomerCount).padStart(7)} | ${String(0).padStart(7)} | ${String(report.realCustomerKept).padStart(7)} |`
  );
  console.log(
    `| Dummy / Testing / Demo  | ${String(report.audit.provenDummyCount).padStart(7)} | ${String(report.dryRun ? 0 : report.provenDummyDeleted).padStart(7)} | ${String(report.dryRun ? report.audit.provenDummyCount : 0).padStart(7)} |`
  );
  console.log(
    `| Sample CONTOH           | ${String(report.sampleContohBefore).padStart(7)} | ${String(0).padStart(7)} | ${String(report.sampleContohAfter).padStart(7)} |`
  );
  if (report.audit.uncertainCount > 0) {
    console.log(
      `| Uncertain (Kept)        | ${String(report.audit.uncertainCount).padStart(7)} | ${String(0).padStart(7)} | ${String(report.uncertainKept).padStart(7)} |`
    );
  }
  console.log('--------------------------------------------------------------------');
  console.log(
    `Demo Registrations : ${d.demoRegistrationsBefore} before | ${d.realDemoRegistrationsCount} real kept | ${report.dryRun ? d.dummyDemoRegistrationsCount + ' dummy found' : report.deletedDemoRegistrationIds.length + ' dummy deleted'}`
  );
  console.log(
    `Demo Sessions      : ${d.demoSessionsBefore} before | ${report.dryRun ? d.dummyDemoSessionIds.length + ' dummy found' : report.deletedDemoSessionIds.length + ' dummy deleted'}`
  );
  console.log(
    `Owner Demo Codes   : ${d.ownerDemoCodesBefore} before | ${report.dryRun ? d.dummyOwnerDemoCodeIds.length + ' dummy found' : report.deletedOwnerDemoCodeIds.length + ' dummy deleted'}`
  );
  console.log('--------------------------------------------------------------------');

  if (report.audit.realCustomerLeads.length > 0) {
    console.log('\n[1] REAL CUSTOMER LEADS (KEPT):');
    for (const l of report.audit.realCustomerLeads) {
      console.log(
        `  - ${l.id} | ${l.name} | ${l.email} | WA: ${l.whatsapp || '-'} | Source: ${l.source || '-'} | Status: ${l.status || '-'}`
      );
    }
  }

  if (report.audit.sampleContohLeads.length > 0) {
    console.log('\n[3] SAMPLE CONTOH (KEPT = 1):');
    for (const s of report.audit.sampleContohLeads) {
      console.log(`  - ${s.id} | ${s.name} | Label: ${s.company} | Status: ${s.status}`);
    }
  } else {
    console.log(`\n[3] SAMPLE CONTOH: Akan dibuat otomatis sebagai ${report.sampleLeadId} saat --execute.`);
  }

  if (report.audit.provenDummyLeads.length > 0) {
    console.log(
      `\n[2] PROVEN DUMMY LEADS (${report.dryRun ? 'TARGET DELETE IDs' : 'DELETED IDs'} — ${report.audit.provenDummyLeads.length}):`
    );
    for (const l of report.audit.provenDummyLeads) {
      console.log(`  - ${l.id} | ${l.name} | ${l.email} (${l.evidenceRef || l.reason})`);
    }
  }

  if (d.dummyDemoDetails.length > 0) {
    console.log(
      `\n[2B] PROVEN DUMMY DEMO RECORDS (${report.dryRun ? 'TARGET DELETE IDs' : 'DELETED IDs'} — ${d.dummyDemoDetails.length}):`
    );
    for (const item of d.dummyDemoDetails) {
      console.log(
        `  - [${item.entityType}] ${item.id} | ${item.name || item.code || item.demoSlug || '-'} | ${item.email || item.leadId || '-'} (${item.evidenceRef || item.reason})`
      );
    }
  }

  console.log('====================================================================\n');
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const execute = args.has('--execute');
  const dryRun = !execute;
  const actor = process.env.CLEANUP_ACTOR || 'CLI Super Admin';

  const dbUrl = resolveDatabaseUrl();
  if (dbUrl && !args.has('--local-only')) {
    const isLocalHost = dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1');
    const pool = new Pool({
      connectionString: dbUrl,
      ssl: isLocalHost ? false : { rejectUnauthorized: false },
      max: 2,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 10000,
    });
    try {
      const report = await runPostgresLeadCleanup(pool, { dryRun, actor });
      printReport(report);
    } finally {
      await pool.end();
    }
    return;
  }

  const storeFilePath = path.resolve(process.cwd(), 'data', 'admin_store.json');
  const backupDirPath = path.resolve(process.cwd(), 'data', 'backups');
  const report = runLocalJsonLeadCleanup({
    storeFilePath,
    backupDirPath,
    dryRun,
    actor,
  });
  printReport(report);
}

main().catch((err) => {
  console.error('[CRM Cleanup Error]', err instanceof Error ? err.message : err);
  process.exit(1);
});
