import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Pool, PoolClient } from 'pg';
import type { Lead } from './adminStore.js';

export type LeadCleanupClassification = 'REAL_CUSTOMER' | 'PROVEN_DUMMY_TEST' | 'UNCERTAIN';

export interface LeadCleanupEvaluation {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  company: string;
  source: string;
  status: string;
  accessStatus: string;
  createdAt: string;
  classification: LeadCleanupClassification;
  reason: string;
  evidenceRef?: string;
}

export interface LeadCleanupAuditReport {
  generatedAt: string;
  totalBefore: number;
  realCustomerCount: number;
  provenDummyCount: number;
  uncertainCount: number;
  realCustomerLeads: LeadCleanupEvaluation[];
  provenDummyLeads: LeadCleanupEvaluation[];
  uncertainLeads: LeadCleanupEvaluation[];
}

export interface LeadCleanupExecutionReport {
  executed: boolean;
  dryRun: boolean;
  storageMode: 'postgres' | 'local_json';
  backupId?: string;
  backupPath?: string;
  executedAt: string;
  executedBy: string;
  totalBefore: number;
  realCustomerKept: number;
  provenDummyDeleted: number;
  uncertainKept: number;
  totalAfter: number;
  deletedIds: string[];
  keptRealCustomerIds: string[];
  keptUncertainIds: string[];
  audit: LeadCleanupAuditReport;
}

/**
 * Exact seed leads previously hardcoded in src/server/adminStore.ts (getSeedLeads).
 * Matched ONLY when BOTH email and name match the exact seed fixture.
 */
const PROVEN_SEED_FIXTURES: ReadonlyArray<{
  email: string;
  name: string;
  evidenceRef: string;
}> = [
  {
    email: 'ahmad.fauzi@megasolusi.com',
    name: 'Ahmad Fauzi',
    evidenceRef: 'src/server/adminStore.ts:getSeedLeads (LEAD-2026-001)',
  },
  {
    email: 'dewi@kreasiboutique.id',
    name: 'Dewi Lestari',
    evidenceRef: 'src/server/adminStore.ts:getSeedLeads (LEAD-2026-002)',
  },
];

/**
 * Exact automated test fixture emails provably hardcoded in test/*.test.ts.
 * Only records matching these exact developer/test emails are marked PROVEN_DUMMY_TEST.
 */
const PROVEN_TEST_EMAIL_EVIDENCE: ReadonlyMap<string, string> = new Map([
  ['rahmat@inovasimaju.id', 'test/audit.test.ts (Ir. Rahmat Hidayat)'],
  ['smoke@test.id', 'test/preview_smoke.test.ts (Smoke Test Client)'],
  ['siti@sentosakuliner.id', 'test/lead_crm.test.ts (Siti Rahmawati)'],
  ['budi.app@solusilogistik.id', 'test/crm_leads.test.ts (Budi Konsultasi App)'],
  ['andi.demo@karyamandiri.id', 'test/crm_leads.test.ts (Andi Demo Web)'],
  ['dimas@sentosadistribusi.co.id', 'test/pricing_section.test.ts (Dimas Pratama)'],
  ['hendra@primalogistik.co.id', 'test/pricing_section.test.ts (Hendra Wijaya)'],
  ['citra.quote@primaproperti.id', 'test/crm_leads.test.ts (Citra Penawaran Harga)'],
  ['eko.kontak@gmail.com', 'test/crm_leads.test.ts (Eko Pertanyaan Kontak)'],
  ['dewi.private@kulinerjaya.id', 'test/crm_leads.test.ts (Dewi Private Demo)'],
  ['hendra@gunawanbistro.id', 'test/owner_quick_demo_code.test.ts (Hendra Gunawan)'],
  ['siti@rahmacafe.id', 'test/owner_quick_demo_code.test.ts (Siti Rahma)'],
  ['rina@kusumabutik.co.id', 'test/owner_quick_demo_code.test.ts (Rina Kusuma)'],
  ['budi@wijayacorp.co.id', 'test/owner_quick_demo_code.test.ts (Budi Wijaya)'],
  ['budi.santoso.expired@resortnusantara.co.id', 'test/admin_quick_demo_6hour_access.test.ts (Budi Santoso Expired)'],
  ['exp@example.com', 'test/generated_demo_code_redemption_consistency.test.ts (Expired Test)'],
  ['rev@example.com', 'test/generated_demo_code_redemption_consistency.test.ts (Revoked Test)'],
  ['race@example.com', 'test/generated_demo_code_redemption_consistency.test.ts (Race Test)'],
  ['multi@example.com', 'test/generated_demo_code_redemption_consistency.test.ts (Multi-Category Test)'],
  ['customer@test.id', 'test/generated_demo_code_redemption_consistency.test.ts (Customer Test)'],
]);

/**
 * Synthetic Quick Demo Code placeholder emails and names previously auto-inserted into leads
 * by generateOwnerDemoCode() and redeemOwnerDemoCode().
 */
const SYNTHETIC_QUICK_DEMO_EMAIL_REGEX = /^(guest|prospect)-demosdi\d{3}@demo\.smarttechindo\.com$/i;
const SYNTHETIC_QUICK_DEMO_NAME_REGEX = /^(Tamu Meeting|Prospek) \(?DEMOSDI\d{3}\)?$/i;

/**
 * Pure deterministic classifier for CRM Leads.
 *
 * GOLDEN PRINCIPLE:
 * - REAL CUSTOMER LEADS -> KEEP
 * - SYSTEM-GENERATED DEMO / SEED / TEST LEADS -> DELETE (only with concrete proof)
 * - UNCERTAIN -> KEEP (NEVER delete on Pending/Not Granted status, unusual name/phone, or no transaction)
 */
export function classifyLeadForCleanup(lead: Partial<Lead> & { id: string }): LeadCleanupEvaluation {
  const id = String(lead.id || '').trim();
  const name = String(lead.name || '').trim();
  const email = String(lead.email || '').trim().toLowerCase();
  const whatsapp = String(lead.whatsapp || lead.phone || '').trim();
  const company = String(lead.company || '').trim();
  const source = String(lead.source || '').trim();
  const status = String(lead.status || '').trim();
  const accessStatus = String(lead.accessStatus || '').trim();
  const createdAt = String(lead.createdAt || '').trim();

  const base: Omit<LeadCleanupEvaluation, 'classification' | 'reason' | 'evidenceRef'> = {
    id,
    name,
    email,
    whatsapp,
    company,
    source,
    status,
    accessStatus,
    createdAt,
  };

  // 1. Proven hardcoded seed leads from src/server/adminStore.ts:getSeedLeads()
  for (const seed of PROVEN_SEED_FIXTURES) {
    if (email === seed.email && name.toLowerCase() === seed.name.toLowerCase()) {
      return {
        ...base,
        classification: 'PROVEN_DUMMY_TEST',
        reason: 'Hardcoded initial seed lead from getSeedLeads()',
        evidenceRef: seed.evidenceRef,
      };
    }
  }

  // 2. Proven synthetic Quick Demo Code guest/prospect placeholder leads
  if (SYNTHETIC_QUICK_DEMO_EMAIL_REGEX.test(email)) {
    return {
      ...base,
      classification: 'PROVEN_DUMMY_TEST',
      reason: 'System-generated placeholder email from Quick Demo Code generator/redeem',
      evidenceRef: 'src/server/adminStore.ts (guest/prospect-demosdi###@demo.smarttechindo.com)',
    };
  }
  if (
    SYNTHETIC_QUICK_DEMO_NAME_REGEX.test(name) &&
    (!email || email.endsWith('@demo.smarttechindo.com'))
  ) {
    return {
      ...base,
      classification: 'PROVEN_DUMMY_TEST',
      reason: 'System-generated placeholder lead name from Quick Demo Code redeem',
      evidenceRef: 'src/server/adminStore.ts (Tamu Meeting DEMOSDI###)',
    };
  }

  // 3. Proven automated test suite fixture emails
  const testEvidence = PROVEN_TEST_EMAIL_EVIDENCE.get(email);
  if (testEvidence) {
    return {
      ...base,
      classification: 'PROVEN_DUMMY_TEST',
      reason: 'Automated test suite fixture record',
      evidenceRef: testEvidence,
    };
  }

  // 4. Real customer indicators (website forms, sales interactions, real external contact info)
  const realCustomerSources = new Set([
    'Website Demo Registration',
    'Website',
    'Website Contact Form',
    'Website Consultation',
    'Website Pricing Quote',
    'WhatsApp',
    'Referral',
    'Manual Admin',
    'Sales Direct Demo',
  ]);
  const hasRealEmail = Boolean(email && email.includes('@') && !email.endsWith('@demo.smarttechindo.com'));
  const hasPhoneDigits = whatsapp.replace(/\D/g, '').length >= 7;
  const hasRealActivities = Array.isArray(lead.activities) && lead.activities.length > 0;
  const hasRealNotes = Array.isArray(lead.notes) && lead.notes.length > 0;

  if (
    realCustomerSources.has(source) ||
    lead.formType === 'demo_request' ||
    lead.formType === 'private_demo_registration' ||
    lead.formType === 'consultation' ||
    lead.formType === 'contact' ||
    lead.formType === 'quote_request' ||
    lead.formType === 'digital_marketing_seo' ||
    lead.formType === 'manual' ||
    (hasRealEmail && hasPhoneDigits) ||
    hasRealActivities ||
    hasRealNotes
  ) {
    return {
      ...base,
      classification: 'REAL_CUSTOMER',
      reason: 'Real customer/prospect lead with authentic contact or website/sales source (KEEP)',
    };
  }

  // 5. Fallback: IF UNCERTAIN -> KEEP
  return {
    ...base,
    classification: 'UNCERTAIN',
    reason: 'Insufficient proof of system/test origin — preserved under IF UNCERTAIN, KEEP policy',
  };
}

export function auditCrmLeads(leads: Array<Partial<Lead> & { id: string }>): LeadCleanupAuditReport {
  const realCustomerLeads: LeadCleanupEvaluation[] = [];
  const provenDummyLeads: LeadCleanupEvaluation[] = [];
  const uncertainLeads: LeadCleanupEvaluation[] = [];

  for (const lead of leads) {
    if (!lead || !lead.id) continue;
    const evaluation = classifyLeadForCleanup(lead);
    if (evaluation.classification === 'PROVEN_DUMMY_TEST') {
      provenDummyLeads.push(evaluation);
    } else if (evaluation.classification === 'REAL_CUSTOMER') {
      realCustomerLeads.push(evaluation);
    } else {
      uncertainLeads.push(evaluation);
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    totalBefore: realCustomerLeads.length + provenDummyLeads.length + uncertainLeads.length,
    realCustomerCount: realCustomerLeads.length,
    provenDummyCount: provenDummyLeads.length,
    uncertainCount: uncertainLeads.length,
    realCustomerLeads,
    provenDummyLeads,
    uncertainLeads,
  };
}

function mapPgLeadRowToPartialLead(row: Record<string, any>): Partial<Lead> & { id: string } {
  return {
    id: String(row.id),
    name: row.name || '',
    email: row.email || '',
    whatsapp: row.whatsapp || '',
    phone: row.phone || '',
    company: row.company || '',
    source: row.source || '',
    formType: row.form_type || undefined,
    status: row.status || '',
    accessStatus: row.access_status || '',
    notes: Array.isArray(row.notes_json) ? row.notes_json : [],
    activities: [],
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : '',
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : '',
  };
}

/**
 * Audits and optionally executes safe, transactional PostgreSQL CRM lead cleanup.
 *
 * Safeguards:
 * - Reads BOTH normalized `leads` table AND `app_state` (`key = 'admin_store'`) JSONB snapshot
 *   so cleaned dummy leads cannot re-hydrate on serverless cold starts.
 * - Takes an atomic JSONB backup snapshot in `crm_lead_cleanup_backups` BEFORE deleting.
 * - Uses strictly parameterized `WHERE id = ANY($1::text[])` with ONLY proven dummy IDs
 *   (NEVER broad LIKE patterns, NEVER truncates or wipes tables).
 * - Unlinks `admin_notifications.lead_id` cleanly (`SET lead_id = NULL`) before deleting.
 * - Verifies all REAL_CUSTOMER and UNCERTAIN lead IDs remain intact before COMMIT; rolls back on any error.
 */
export async function runPostgresLeadCleanup(
  pgPool: Pool,
  options: { dryRun: boolean; actor?: string }
): Promise<LeadCleanupExecutionReport> {
  const executedAt = new Date().toISOString();
  const executedBy = (options.actor || 'Super Admin').trim() || 'Super Admin';
  const client: PoolClient = await pgPool.connect();

  try {
    // Read normalized leads table
    let pgLeadRows: Record<string, any>[] = [];
    try {
      const leadsRes = await client.query('SELECT * FROM leads ORDER BY created_at DESC');
      pgLeadRows = leadsRes.rows || [];
    } catch (err: any) {
      if (err?.code !== '42P01') throw err;
    }

    // Read app_state snapshot if present
    let appStateValue: Record<string, any> | null = null;
    try {
      const stateRes = await client.query('SELECT value FROM app_state WHERE key = $1', ['admin_store']);
      if (stateRes.rows.length > 0 && stateRes.rows[0]?.value && typeof stateRes.rows[0].value === 'object') {
        appStateValue = stateRes.rows[0].value;
      }
    } catch (err: any) {
      if (err?.code !== '42P01') throw err;
    }

    // Merge leads across normalized table and app_state snapshot by ID
    const mergedById = new Map<string, Partial<Lead> & { id: string }>();
    if (appStateValue && Array.isArray(appStateValue.leads)) {
      for (const raw of appStateValue.leads) {
        if (raw && raw.id) {
          mergedById.set(String(raw.id), raw);
        }
      }
    }
    for (const row of pgLeadRows) {
      const mapped = mapPgLeadRowToPartialLead(row);
      const existing = mergedById.get(mapped.id);
      mergedById.set(mapped.id, existing ? { ...existing, ...mapped } : mapped);
    }

    const allLeads = Array.from(mergedById.values());
    const audit = auditCrmLeads(allLeads);
    const deleteIds = audit.provenDummyLeads.map((l) => l.id);
    const keptRealCustomerIds = audit.realCustomerLeads.map((l) => l.id);
    const keptUncertainIds = audit.uncertainLeads.map((l) => l.id);

    if (options.dryRun || deleteIds.length === 0) {
      return {
        executed: false,
        dryRun: options.dryRun,
        storageMode: 'postgres',
        executedAt,
        executedBy,
        totalBefore: audit.totalBefore,
        realCustomerKept: audit.realCustomerCount,
        provenDummyDeleted: 0,
        uncertainKept: audit.uncertainCount,
        totalAfter: audit.totalBefore,
        deletedIds: [],
        keptRealCustomerIds,
        keptUncertainIds,
        audit,
      };
    }

    const backupId = `CLN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const deleteIdSet = new Set(deleteIds);
    const backupRows = allLeads.filter((l) => deleteIdSet.has(l.id));

    await client.query('BEGIN');
    try {
      // 1. Backup table & pre-deletion snapshot of exact deleted rows
      await client.query(`
        CREATE TABLE IF NOT EXISTS crm_lead_cleanup_backups (
          id VARCHAR(64) PRIMARY KEY,
          executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          executed_by VARCHAR(255) NOT NULL,
          total_before INTEGER NOT NULL,
          deleted_count INTEGER NOT NULL,
          deleted_ids JSONB NOT NULL,
          backup_json JSONB NOT NULL
        )
      `);

      await client.query(
        `INSERT INTO crm_lead_cleanup_backups
          (id, executed_at, executed_by, total_before, deleted_count, deleted_ids, backup_json)
         VALUES ($1, $2::timestamptz, $3, $4, $5, $6::jsonb, $7::jsonb)`,
        [
          backupId,
          executedAt,
          executedBy,
          audit.totalBefore,
          deleteIds.length,
          JSON.stringify(deleteIds),
          JSON.stringify(backupRows),
        ]
      );

      // 2. Safely unlink FK references on admin_notifications (parameterized exact ID list)
      try {
        await client.query(
          'UPDATE admin_notifications SET lead_id = NULL WHERE lead_id = ANY($1::text[])',
          [deleteIds]
        );
      } catch (err: any) {
        if (err?.code !== '42P01') throw err;
      }

      // 3. Delete ONLY proven dummy leads from normalized `leads` table (cascades `lead_activities`)
      let deletedFromNormalizedTable = 0;
      try {
        const delRes = await client.query('DELETE FROM leads WHERE id = ANY($1::text[])', [deleteIds]);
        deletedFromNormalizedTable = delRes.rowCount || 0;
      } catch (err: any) {
        if (err?.code !== '42P01') throw err;
      }

      // 4. Sync `app_state` (`key = 'admin_store'`) JSONB snapshot atomically inside same transaction
      try {
        const lockedStateRes = await client.query(
          'SELECT value FROM app_state WHERE key = $1 FOR UPDATE',
          ['admin_store']
        );
        if (lockedStateRes.rows.length > 0 && lockedStateRes.rows[0]?.value) {
          const stateObj = { ...lockedStateRes.rows[0].value };
          if (Array.isArray(stateObj.leads)) {
            stateObj.leads = stateObj.leads.filter((l: any) => !l || !deleteIdSet.has(String(l.id)));
          }
          if (Array.isArray(stateObj.notifications)) {
            stateObj.notifications = stateObj.notifications.map((n: any) =>
              n && n.leadId && deleteIdSet.has(String(n.leadId)) ? { ...n, leadId: undefined } : n
            );
          }
          await client.query(
            'UPDATE app_state SET value = $1::jsonb, updated_at = NOW() WHERE key = $2',
            [JSON.stringify(stateObj), 'admin_store']
          );
        }
      } catch (err: any) {
        if (err?.code !== '42P01') throw err;
      }

      // 5. Post-delete verification inside transaction: ensure every kept lead ID still exists
      const expectedKeptIds = [...keptRealCustomerIds, ...keptUncertainIds];
      if (expectedKeptIds.length > 0 && pgLeadRows.length > 0) {
        const existingPgIds = new Set(pgLeadRows.map((r) => String(r.id)));
        const expectedInPg = expectedKeptIds.filter((id) => existingPgIds.has(id));
        if (expectedInPg.length > 0) {
          const verifyRes = await client.query(
            'SELECT COUNT(*)::int AS cnt FROM leads WHERE id = ANY($1::text[])',
            [expectedInPg]
          );
          const remainingVerified = Number(verifyRes.rows[0]?.cnt || 0);
          if (remainingVerified !== expectedInPg.length) {
            throw new Error(
              `Post-cleanup safety verification failed: expected ${expectedInPg.length} preserved leads in PostgreSQL, found ${remainingVerified}. Rolling back.`
            );
          }
        }
      }

      await client.query('COMMIT');

      const totalAfter = expectedKeptIds.length;
      return {
        executed: true,
        dryRun: false,
        storageMode: 'postgres',
        backupId,
        executedAt,
        executedBy,
        totalBefore: audit.totalBefore,
        realCustomerKept: audit.realCustomerCount,
        provenDummyDeleted: Math.max(deletedFromNormalizedTable, deleteIds.length),
        uncertainKept: audit.uncertainCount,
        totalAfter,
        deletedIds: deleteIds,
        keptRealCustomerIds,
        keptUncertainIds,
        audit,
      };
    } catch (txErr) {
      await client.query('ROLLBACK').catch(() => {});
      throw txErr;
    }
  } finally {
    client.release();
  }
}

/**
 * Audits and optionally executes safe local JSON store cleanup (`data/admin_store.json`)
 * with an immutable pre-deletion JSON backup snapshot in `data/backups/`.
 */
export function runLocalJsonLeadCleanup(options: {
  storeFilePath: string;
  backupDirPath: string;
  dryRun: boolean;
  actor?: string;
}): LeadCleanupExecutionReport {
  const executedAt = new Date().toISOString();
  const executedBy = (options.actor || 'Super Admin').trim() || 'Super Admin';

  if (!fs.existsSync(options.storeFilePath)) {
    const emptyAudit = auditCrmLeads([]);
    return {
      executed: false,
      dryRun: options.dryRun,
      storageMode: 'local_json',
      executedAt,
      executedBy,
      totalBefore: 0,
      realCustomerKept: 0,
      provenDummyDeleted: 0,
      uncertainKept: 0,
      totalAfter: 0,
      deletedIds: [],
      keptRealCustomerIds: [],
      keptUncertainIds: [],
      audit: emptyAudit,
    };
  }

  const raw = fs.readFileSync(options.storeFilePath, 'utf8');
  const parsed = JSON.parse(raw);
  const currentLeads: Array<Partial<Lead> & { id: string }> = Array.isArray(parsed.leads)
    ? parsed.leads
    : [];

  const audit = auditCrmLeads(currentLeads);
  const deleteIds = audit.provenDummyLeads.map((l) => l.id);
  const keptRealCustomerIds = audit.realCustomerLeads.map((l) => l.id);
  const keptUncertainIds = audit.uncertainLeads.map((l) => l.id);

  if (options.dryRun || deleteIds.length === 0) {
    return {
      executed: false,
      dryRun: options.dryRun,
      storageMode: 'local_json',
      executedAt,
      executedBy,
      totalBefore: audit.totalBefore,
      realCustomerKept: audit.realCustomerCount,
      provenDummyDeleted: 0,
      uncertainKept: audit.uncertainCount,
      totalAfter: audit.totalBefore,
      deletedIds: [],
      keptRealCustomerIds,
      keptUncertainIds,
      audit,
    };
  }

  const deleteIdSet = new Set(deleteIds);
  const backupId = `CLN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  // 1. Write full immutable backup snapshot BEFORE modifying store
  fs.mkdirSync(options.backupDirPath, { recursive: true });
  const backupFileName = `crm_leads_backup_${backupId}.json`;
  const backupPath = path.join(options.backupDirPath, backupFileName);
  const backupPayload = {
    backupId,
    executedAt,
    executedBy,
    totalBefore: audit.totalBefore,
    deletedCount: deleteIds.length,
    deletedIds: deleteIds,
    allLeadsBeforeCleanup: currentLeads,
    deletedLeadRecords: currentLeads.filter((l) => deleteIdSet.has(l.id)),
  };
  fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2), 'utf8');

  // 2. Remove ONLY proven dummy leads from leads array & unlink dangling notification leadIds
  const remainingLeads = currentLeads.filter((l) => !deleteIdSet.has(l.id));

  // Verify every REAL_CUSTOMER and UNCERTAIN lead ID survived intact
  const remainingIdSet = new Set(remainingLeads.map((l) => l.id));
  for (const keepId of [...keptRealCustomerIds, ...keptUncertainIds]) {
    if (!remainingIdSet.has(keepId)) {
      throw new Error(`Safety abort: preserved lead ${keepId} missing after filter.`);
    }
  }

  parsed.leads = remainingLeads;
  if (Array.isArray(parsed.notifications)) {
    parsed.notifications = parsed.notifications.map((n: any) =>
      n && n.leadId && deleteIdSet.has(String(n.leadId)) ? { ...n, leadId: undefined } : n
    );
  }

  // 3. Atomic write (write temp file then rename)
  const tmpFile = `${options.storeFilePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), 'utf8');
  fs.renameSync(tmpFile, options.storeFilePath);

  return {
    executed: true,
    dryRun: false,
    storageMode: 'local_json',
    backupId,
    backupPath,
    executedAt,
    executedBy,
    totalBefore: audit.totalBefore,
    realCustomerKept: audit.realCustomerCount,
    provenDummyDeleted: deleteIds.length,
    uncertainKept: audit.uncertainCount,
    totalAfter: remainingLeads.length,
    deletedIds: deleteIds,
    keptRealCustomerIds,
    keptUncertainIds,
    audit,
  };
}
