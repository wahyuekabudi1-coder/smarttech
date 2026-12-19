#!/usr/bin/env tsx
/**
 * Safe CRM Leads Cleanup CLI — PT. SmartTech Digital Indonesia
 *
 * GOLDEN RULE:
 *   REAL CUSTOMER LEADS -> KEEP
 *   SYSTEM-GENERATED DEMO / SEED / TEST LEADS -> DELETE (only with concrete proof)
 *   IF UNCERTAIN -> KEEP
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
  console.log('\n================================================================');
  console.log(' CRM LEADS CLEANUP REPORT — PT. SmartTech Digital Indonesia');
  console.log('================================================================');
  console.log(`Mode             : ${report.dryRun ? 'DRY-RUN (NO CHANGES MADE)' : 'EXECUTED'}`);
  console.log(`Storage          : ${report.storageMode}`);
  console.log(`Timestamp        : ${report.executedAt}`);
  console.log(`Actor            : ${report.executedBy}`);
  if (report.backupId) console.log(`Backup ID        : ${report.backupId}`);
  if (report.backupPath) console.log(`Backup File      : ${report.backupPath}`);
  console.log('----------------------------------------------------------------');
  console.log(`1. Total Leads Before Cleanup      : ${report.totalBefore}`);
  console.log(`2. Real Customer Leads Kept        : ${report.realCustomerKept}`);
  console.log(
    `3. Proven Dummy/Test Leads ${report.dryRun ? 'Found ' : 'Deleted'} : ${
      report.dryRun ? report.audit.provenDummyCount : report.provenDummyDeleted
    }`
  );
  console.log(`4. Uncertain Leads Kept            : ${report.uncertainKept}`);
  console.log(`5. Total Leads After Cleanup       : ${report.totalAfter}`);
  console.log('----------------------------------------------------------------');

  if (report.audit.realCustomerLeads.length > 0) {
    console.log('\n[A] REAL CUSTOMER LEADS (KEPT):');
    for (const l of report.audit.realCustomerLeads) {
      console.log(
        `  - ${l.id} | ${l.name} | ${l.email} | WA: ${l.whatsapp || '-'} | Source: ${l.source || '-'} | Status: ${l.status || '-'}`
      );
    }
  }

  if (report.audit.uncertainLeads.length > 0) {
    console.log('\n[C] UNCERTAIN LEADS (KEPT):');
    for (const l of report.audit.uncertainLeads) {
      console.log(
        `  - ${l.id} | ${l.name} | ${l.email} | Source: ${l.source || '-'} | Reason: ${l.reason}`
      );
    }
  }

  if (report.audit.provenDummyLeads.length > 0) {
    const grouped = new Map<string, { count: number; reason: string; evidenceRef?: string }>();
    for (const l of report.audit.provenDummyLeads) {
      const key = `${l.email || l.name} (${l.evidenceRef || l.reason})`;
      const existing = grouped.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        grouped.set(key, { count: 1, reason: l.reason, evidenceRef: l.evidenceRef });
      }
    }
    console.log(
      `\n[B] PROVEN DUMMY / SEED / TEST LEADS (${report.dryRun ? 'CANDIDATES TO DELETE' : 'DELETED'}):`
    );
    for (const [key, info] of grouped.entries()) {
      console.log(`  - ${info.count}x ${key}`);
    }
  }
  console.log('================================================================\n');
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
