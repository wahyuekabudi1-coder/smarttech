import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Pool, PoolClient } from 'pg';
import type { Lead } from '../types.ts';
import {
  createCanonicalContohLead,
  isSampleContohLead,
  SAMPLE_CONTOH_LEAD_ID,
} from '../lib/crmSampleLead.ts';

export type LeadCleanupClassification =
  | 'REAL_CUSTOMER'
  | 'PROVEN_DUMMY_TEST'
  | 'SAMPLE_CONTOH'
  | 'UNCERTAIN';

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

export interface DemoCleanupEvaluation {
  id: string;
  entityType: 'demo_registration' | 'demo_session' | 'demo_access_code' | 'owner_demo_code';
  leadId?: string;
  name?: string;
  email?: string;
  code?: string;
  demoSlug?: string;
  classification: 'REAL_CUSTOMER' | 'PROVEN_DUMMY_TEST' | 'UNCERTAIN';
  reason: string;
  evidenceRef?: string;
}

export interface LeadCleanupAuditReport {
  generatedAt: string;
  totalBefore: number;
  realCustomerCount: number;
  provenDummyCount: number;
  sampleContohCount: number;
  uncertainCount: number;
  realCustomerLeads: LeadCleanupEvaluation[];
  provenDummyLeads: LeadCleanupEvaluation[];
  sampleContohLeads: LeadCleanupEvaluation[];
  uncertainLeads: LeadCleanupEvaluation[];
  demoDataAudit: {
    demoRegistrationsBefore: number;
    realDemoRegistrationsCount: number;
    dummyDemoRegistrationsCount: number;
    dummyDemoRegistrationIds: string[];
    demoSessionsBefore: number;
    dummyDemoSessionIds: string[];
    demoAccessCodesBefore: number;
    dummyDemoAccessCodeIds: string[];
    ownerDemoCodesBefore: number;
    dummyOwnerDemoCodeIds: string[];
    dummyDemoDetails: DemoCleanupEvaluation[];
  };
}

export interface LeadCleanupExecutionReport {
  executed: boolean;
  dryRun: boolean;
  storageMode: 'postgres' | 'local_json';
  databaseTarget: string;
  backupId?: string;
  backupPath?: string;
  sampleLeadId: string;
  executedAt: string;
  executedBy: string;
  totalBefore: number;
  realCustomerKept: number;
  provenDummyDeleted: number;
  sampleContohBefore: number;
  sampleContohAfter: number;
  uncertainKept: number;
  totalAfter: number;
  deletedIds: string[];
  deletedDemoRegistrationIds: string[];
  deletedDemoSessionIds: string[];
  deletedDemoCodeIds: string[];
  deletedOwnerDemoCodeIds: string[];
  keptRealCustomerIds: string[];
  keptUncertainIds: string[];
  keptRealDemoRegistrationIds: string[];
  sampleLead?: Lead;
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
 * and demo_access_requests by generateOwnerDemoCode() and redeemOwnerDemoCode().
 */
const SYNTHETIC_QUICK_DEMO_EMAIL_REGEX = /^(guest|prospect)-demosdi\d{3}@demo\.smarttechindo\.com$/i;
const SYNTHETIC_QUICK_DEMO_NAME_REGEX = /^(Tamu Meeting|Prospek) \(?DEMOSDI\d{3}\)?$/i;

function matchProvenDummyIdentity(params: {
  name?: string;
  email?: string;
}): { isDummy: boolean; reason?: string; evidenceRef?: string } {
  const name = String(params.name || '').trim();
  const email = String(params.email || '').trim().toLowerCase();

  for (const seed of PROVEN_SEED_FIXTURES) {
    if (email === seed.email && name.toLowerCase() === seed.name.toLowerCase()) {
      return {
        isDummy: true,
        reason: 'Hardcoded initial seed fixture from getSeedLeads()',
        evidenceRef: seed.evidenceRef,
      };
    }
  }

  if (SYNTHETIC_QUICK_DEMO_EMAIL_REGEX.test(email)) {
    return {
      isDummy: true,
      reason: 'System-generated placeholder email from Quick Demo Code generator/redeem',
      evidenceRef: 'src/server/adminStore.ts (guest/prospect-demosdi###@demo.smarttechindo.com)',
    };
  }

  if (
    SYNTHETIC_QUICK_DEMO_NAME_REGEX.test(name) &&
    (!email || email.endsWith('@demo.smarttechindo.com'))
  ) {
    return {
      isDummy: true,
      reason: 'System-generated placeholder identity from Quick Demo Code redeem',
      evidenceRef: 'src/server/adminStore.ts (Tamu Meeting DEMOSDI###)',
    };
  }

  const testEvidence = PROVEN_TEST_EMAIL_EVIDENCE.get(email);
  if (testEvidence) {
    return {
      isDummy: true,
      reason: 'Automated test suite fixture record',
      evidenceRef: testEvidence,
    };
  }

  return { isDummy: false };
}

/**
 * Pure deterministic classifier for CRM Leads.
 *
 * GOLDEN PRINCIPLE:
 * - REAL CUSTOMER LEADS -> KEEP
 * - SAMPLE CONTOH -> KEEP EXACTLY ONE canonical sample record
 * - PROVEN SYSTEM-GENERATED DEMO / SEED / TEST LEADS -> DELETE (only with concrete proof)
 * - UNCERTAIN -> KEEP (NEVER delete on Pending/Not Granted/New/Contacted/Follow-up status or unusual names)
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

  // 0. Canonical CONTOH Sample Data
  if (isSampleContohLead(lead)) {
    return {
      ...base,
      classification: 'SAMPLE_CONTOH',
      reason: 'Canonical SAMPLE DATA reference record (CONTOH)',
      evidenceRef: SAMPLE_CONTOH_LEAD_ID,
    };
  }

  // 1. Proven seed, synthetic Quick Demo, or automated test fixture
  const dummyMatch = matchProvenDummyIdentity({ name, email });
  if (dummyMatch.isDummy) {
    return {
      ...base,
      classification: 'PROVEN_DUMMY_TEST',
      reason: dummyMatch.reason || 'Proven system-generated dummy/test record',
      evidenceRef: dummyMatch.evidenceRef,
    };
  }

  // 2. Real customer indicators (website forms, sales interactions, real external contact info)
  const realCustomerSources = new Set([
    'Website Demo Registration',
    'Website Demo Request',
    'Website',
    'Website Contact Form',
    'Contact Form',
    'Website Consultation',
    'Consultation',
    'Quote Request',
    'Website Pricing Quote',
    'Digital Marketing & SEO',
    'WhatsApp',
    'Referral',
    'Manual Admin',
    'Manual',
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

  // 3. Fallback: IF UNCERTAIN -> KEEP
  return {
    ...base,
    classification: 'UNCERTAIN',
    reason: 'Insufficient proof of system/test origin — preserved under IF UNCERTAIN, KEEP policy',
  };
}

export interface DemoCollectionsSnapshot {
  demoRegistrations?: Array<Record<string, any>>;
  demoAccessSessions?: Array<Record<string, any>>;
  demoAccessCodes?: Array<Record<string, any>>;
  ownerDemoCodes?: Array<Record<string, any>>;
}

export function auditCrmLeads(
  leads: Array<Partial<Lead> & { id: string }>,
  demoCollections?: DemoCollectionsSnapshot
): LeadCleanupAuditReport {
  const realCustomerLeads: LeadCleanupEvaluation[] = [];
  const provenDummyLeads: LeadCleanupEvaluation[] = [];
  const sampleContohLeads: LeadCleanupEvaluation[] = [];
  const uncertainLeads: LeadCleanupEvaluation[] = [];

  for (const lead of leads) {
    if (!lead || !lead.id) continue;
    const evaluation = classifyLeadForCleanup(lead);
    if (evaluation.classification === 'PROVEN_DUMMY_TEST') {
      provenDummyLeads.push(evaluation);
    } else if (evaluation.classification === 'SAMPLE_CONTOH') {
      sampleContohLeads.push(evaluation);
    } else if (evaluation.classification === 'REAL_CUSTOMER') {
      realCustomerLeads.push(evaluation);
    } else {
      uncertainLeads.push(evaluation);
    }
  }

  // If duplicate CONTOH sample leads somehow exist, keep canonical LEAD-SAMPLE-CONTOH and mark duplicates for deletion
  if (sampleContohLeads.length > 1) {
    const canonicalIdx = sampleContohLeads.findIndex((s) => s.id === SAMPLE_CONTOH_LEAD_ID);
    const keepIdx = canonicalIdx >= 0 ? canonicalIdx : 0;
    const kept = sampleContohLeads[keepIdx];
    const extras = sampleContohLeads.filter((_, idx) => idx !== keepIdx);
    sampleContohLeads.length = 0;
    sampleContohLeads.push(kept);
    for (const extra of extras) {
      provenDummyLeads.push({
        ...extra,
        classification: 'PROVEN_DUMMY_TEST',
        reason: 'Duplicate sample CONTOH lead (only 1 canonical CONTOH is allowed)',
        evidenceRef: SAMPLE_CONTOH_LEAD_ID,
      });
    }
  }

  const deletedLeadIdSet = new Set(provenDummyLeads.map((l) => l.id));
  const realLeadIdSet = new Set([
    ...realCustomerLeads.map((l) => l.id),
    ...uncertainLeads.map((l) => l.id),
  ]);

  // Audit demo registrations, demo sessions, demo access codes, and dummy owner demo codes
  const demoRegs = Array.isArray(demoCollections?.demoRegistrations)
    ? demoCollections!.demoRegistrations!
    : [];
  const demoSessions = Array.isArray(demoCollections?.demoAccessSessions)
    ? demoCollections!.demoAccessSessions!
    : [];
  const demoCodes = Array.isArray(demoCollections?.demoAccessCodes)
    ? demoCollections!.demoAccessCodes!
    : [];
  const ownerCodes = Array.isArray(demoCollections?.ownerDemoCodes)
    ? demoCollections!.ownerDemoCodes!
    : [];

  const dummyDemoRegistrationIds: string[] = [];
  const realDemoRegistrationIds: string[] = [];
  const dummyDemoDetails: DemoCleanupEvaluation[] = [];

  for (const reg of demoRegs) {
    const id = String(reg.id || '').trim();
    if (!id) continue;
    const leadId = String(reg.leadId || reg.lead_id || '').trim();
    const fullName = String(reg.fullName || reg.full_name || '').trim();
    const email = String(reg.email || '').trim().toLowerCase();
    const demoSlug = String(reg.demoSlug || reg.demo_slug || '').trim();

    // Never delete if linked to a preserved real customer lead AND identity is not a proven test/synthetic fixture
    const dummyIdentity = matchProvenDummyIdentity({ name: fullName, email });
    if (dummyIdentity.isDummy || (leadId && deletedLeadIdSet.has(leadId) && !realLeadIdSet.has(leadId))) {
      dummyDemoRegistrationIds.push(id);
      dummyDemoDetails.push({
        id,
        entityType: 'demo_registration',
        leadId: leadId || undefined,
        name: fullName,
        email,
        demoSlug,
        classification: 'PROVEN_DUMMY_TEST',
        reason:
          dummyIdentity.reason ||
          `Linked to deleted proven dummy/test lead (${leadId})`,
        evidenceRef: dummyIdentity.evidenceRef || leadId,
      });
    } else {
      realDemoRegistrationIds.push(id);
    }
  }

  const dummyDemoRegIdSet = new Set(dummyDemoRegistrationIds);
  const realDemoRegIdSet = new Set(realDemoRegistrationIds);

  const dummyDemoSessionIds: string[] = [];
  for (const sess of demoSessions) {
    const id = String(sess.id || '').trim();
    if (!id) continue;
    const reqId = String(sess.requestId || sess.request_id || '').trim();
    const leadId = String(sess.leadId || sess.lead_id || '').trim();
    if (realDemoRegIdSet.has(reqId) || realLeadIdSet.has(leadId)) {
      continue;
    }
    if ((reqId && dummyDemoRegIdSet.has(reqId)) || (leadId && deletedLeadIdSet.has(leadId))) {
      dummyDemoSessionIds.push(id);
      dummyDemoDetails.push({
        id,
        entityType: 'demo_session',
        leadId: leadId || undefined,
        demoSlug: String(sess.demoSlug || sess.demo_slug || ''),
        classification: 'PROVEN_DUMMY_TEST',
        reason: `Demo session linked to deleted dummy registration (${reqId || leadId})`,
        evidenceRef: reqId || leadId,
      });
    }
  }

  const dummyDemoAccessCodeIds: string[] = [];
  for (const codeRec of demoCodes) {
    const id = String(codeRec.id || '').trim();
    if (!id) continue;
    const reqId = String(codeRec.requestId || codeRec.request_id || '').trim();
    const leadId = String(codeRec.leadId || codeRec.lead_id || '').trim();
    if (realDemoRegIdSet.has(reqId) || realLeadIdSet.has(leadId)) {
      continue;
    }
    if ((reqId && dummyDemoRegIdSet.has(reqId)) || (leadId && deletedLeadIdSet.has(leadId))) {
      dummyDemoAccessCodeIds.push(id);
      dummyDemoDetails.push({
        id,
        entityType: 'demo_access_code',
        leadId: leadId || undefined,
        demoSlug: String(codeRec.demoSlug || codeRec.demo_slug || ''),
        classification: 'PROVEN_DUMMY_TEST',
        reason: `Demo access code linked to deleted dummy registration (${reqId || leadId})`,
        evidenceRef: reqId || leadId,
      });
    }
  }

  const dummyOwnerDemoCodeIds: string[] = [];
  for (const odc of ownerCodes) {
    const id = String(odc.id || '').trim();
    if (!id) continue;
    const usedEmail = String(odc.usedByEmail || odc.used_by_email || '').trim().toLowerCase();
    const customerEmail = String(odc.customerEmail || odc.customer_email || '').trim().toLowerCase();
    const usedName = String(odc.usedByName || odc.used_by_name || '').trim();
    const customerName = String(odc.customerName || odc.customer_name || '').trim();
    const usedReqId = String(odc.usedRequestId || odc.used_request_id || '').trim();
    const usedLeadId = String(odc.usedLeadId || odc.used_lead_id || '').trim();
    const leadId = String(odc.leadId || odc.lead_id || '').trim();

    if (
      (usedLeadId && realLeadIdSet.has(usedLeadId)) ||
      (leadId && realLeadIdSet.has(leadId)) ||
      (usedReqId && realDemoRegIdSet.has(usedReqId))
    ) {
      continue;
    }

    const usedDummy = matchProvenDummyIdentity({ name: usedName, email: usedEmail });
    const custDummy = matchProvenDummyIdentity({ name: customerName, email: customerEmail });
    if (
      usedDummy.isDummy ||
      custDummy.isDummy ||
      (usedReqId && dummyDemoRegIdSet.has(usedReqId)) ||
      (usedLeadId && deletedLeadIdSet.has(usedLeadId)) ||
      (leadId && deletedLeadIdSet.has(leadId))
    ) {
      dummyOwnerDemoCodeIds.push(id);
      dummyDemoDetails.push({
        id,
        entityType: 'owner_demo_code',
        code: String(odc.code || ''),
        email: usedEmail || customerEmail || undefined,
        classification: 'PROVEN_DUMMY_TEST',
        reason:
          usedDummy.reason ||
          custDummy.reason ||
          `Owner demo code tied to deleted dummy/test lead (${usedReqId || usedLeadId || leadId})`,
        evidenceRef: usedDummy.evidenceRef || custDummy.evidenceRef || String(odc.code || id),
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    totalBefore:
      realCustomerLeads.length +
      provenDummyLeads.length +
      sampleContohLeads.length +
      uncertainLeads.length,
    realCustomerCount: realCustomerLeads.length,
    provenDummyCount: provenDummyLeads.length,
    sampleContohCount: sampleContohLeads.length,
    uncertainCount: uncertainLeads.length,
    realCustomerLeads,
    provenDummyLeads,
    sampleContohLeads,
    uncertainLeads,
    demoDataAudit: {
      demoRegistrationsBefore: demoRegs.length,
      realDemoRegistrationsCount: realDemoRegistrationIds.length,
      dummyDemoRegistrationsCount: dummyDemoRegistrationIds.length,
      dummyDemoRegistrationIds,
      demoSessionsBefore: demoSessions.length,
      dummyDemoSessionIds,
      demoAccessCodesBefore: demoCodes.length,
      dummyDemoAccessCodeIds,
      ownerDemoCodesBefore: ownerCodes.length,
      dummyOwnerDemoCodeIds,
      dummyDemoDetails,
    },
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
    description: row.description || '',
    source: row.source || '',
    formType: row.form_type || undefined,
    status: row.status || '',
    accessStatus: row.access_status || '',
    notes: Array.isArray(row.notes) ? row.notes : Array.isArray(row.notes_json) ? row.notes_json : [],
    activities: Array.isArray(row.activities) ? row.activities : [],
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : '',
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : '',
  };
}

async function upsertCanonicalSampleLeadInPg(client: PoolClient, sampleLead: Lead): Promise<void> {
  await client.query(
    `INSERT INTO leads (
      id, name, company, industry, service_interest, request_type, description,
      email, whatsapp, phone, address, source, form_type, interest_source,
      status, assigned_marketing, consent_given, communication_consent,
      marketing_consent, notes, activities, follow_up_history, created_at, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7,
      $8, $9, $10, $11, $12, $13, $14,
      $15, $16, $17, $18,
      $19, $20::jsonb, $21::jsonb, $22::jsonb, $23::timestamptz, $24::timestamptz
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      company = EXCLUDED.company,
      industry = EXCLUDED.industry,
      service_interest = EXCLUDED.service_interest,
      request_type = EXCLUDED.request_type,
      description = EXCLUDED.description,
      email = EXCLUDED.email,
      whatsapp = EXCLUDED.whatsapp,
      phone = EXCLUDED.phone,
      source = EXCLUDED.source,
      form_type = EXCLUDED.form_type,
      interest_source = EXCLUDED.interest_source,
      status = EXCLUDED.status,
      assigned_marketing = EXCLUDED.assigned_marketing,
      consent_given = EXCLUDED.consent_given,
      notes = EXCLUDED.notes,
      activities = EXCLUDED.activities,
      updated_at = EXCLUDED.updated_at`,
    [
      sampleLead.id,
      sampleLead.name,
      sampleLead.company || 'SAMPLE DATA',
      sampleLead.industry || 'Referensi CRM',
      sampleLead.serviceInterest || 'Referensi Tampilan CRM (Sample)',
      sampleLead.requestType || 'SAMPLE DATA',
      sampleLead.description || 'Data contoh untuk referensi tampilan CRM Leads.',
      sampleLead.email || null,
      sampleLead.whatsapp || '-',
      sampleLead.phone || null,
      sampleLead.address || '-',
      sampleLead.source || 'Other',
      sampleLead.formType || 'other',
      sampleLead.interestSource || 'SAMPLE DATA',
      sampleLead.status || 'Contoh',
      sampleLead.assignedMarketing || 'Belum Ditugaskan',
      false,
      false,
      false,
      JSON.stringify(sampleLead.notes || []),
      JSON.stringify(sampleLead.activities || []),
      JSON.stringify([]),
      sampleLead.createdAt,
      sampleLead.updatedAt,
    ]
  );
}

/**
 * Audits and optionally executes safe, transactional PostgreSQL CRM & Demo Data cleanup.
 *
 * Safeguards:
 * - Reads BOTH normalized PostgreSQL tables (`leads`, `demo_access_requests`, `demo_access_sessions`,
 *   `demo_access_codes`, `owner_demo_codes`) AND `app_state` (`key = 'admin_store'`) JSONB snapshot.
 * - Takes an atomic pre-deletion JSONB backup snapshot in `crm_lead_cleanup_backups`.
 * - Deletes ONLY exact proven dummy/test/demo IDs via parameterized `WHERE id = ANY($1::text[])`.
 * - Preserves ALL real customer leads & uncertain leads and ensures strictly ONE canonical `CONTOH` sample lead.
 * - Verifies preserved real customer leads + single `CONTOH` inside the transaction before `COMMIT`.
 */
export async function runPostgresLeadCleanup(
  pgPool: Pool,
  options: { dryRun: boolean; actor?: string }
): Promise<LeadCleanupExecutionReport> {
  const executedAt = new Date().toISOString();
  const executedBy = (options.actor || 'Super Admin').trim() || 'Super Admin';
  const client: PoolClient = await pgPool.connect();

  try {
    let databaseTarget = 'PostgreSQL';
    try {
      const dbMeta = await client.query('SELECT current_database() AS db_name');
      if (dbMeta.rows[0]?.db_name) {
        databaseTarget = `PostgreSQL (${dbMeta.rows[0].db_name})`;
      }
    } catch (_) {}

    const safeSelect = async (sql: string, params?: any[]): Promise<Record<string, any>[]> => {
      try {
        const res = await client.query(sql, params);
        return res.rows || [];
      } catch (err: any) {
        if (err?.code === '42P01') return [];
        throw err;
      }
    };

    const pgLeadRows = await safeSelect('SELECT * FROM leads ORDER BY created_at DESC');
    const pgDemoRegRows = await safeSelect('SELECT * FROM demo_access_requests ORDER BY registered_at DESC');
    const pgDemoSessRows = await safeSelect('SELECT * FROM demo_access_sessions ORDER BY started_at DESC');
    const pgDemoCodeRows = await safeSelect('SELECT * FROM demo_access_codes ORDER BY issued_at DESC');
    const pgOwnerCodeRows = await safeSelect('SELECT * FROM owner_demo_codes ORDER BY created_at DESC');

    let appStateValue: Record<string, any> | null = null;
    try {
      const stateRes = await client.query('SELECT value FROM app_state WHERE key = $1', ['admin_store']);
      if (stateRes.rows.length > 0 && stateRes.rows[0]?.value && typeof stateRes.rows[0].value === 'object') {
        appStateValue = stateRes.rows[0].value;
      }
    } catch (err: any) {
      if (err?.code !== '42P01') throw err;
    }

    // Merge leads across normalized table & app_state
    const mergedLeads = new Map<string, Partial<Lead> & { id: string }>();
    if (appStateValue && Array.isArray(appStateValue.leads)) {
      for (const raw of appStateValue.leads) {
        if (raw && raw.id) mergedLeads.set(String(raw.id), raw);
      }
    }
    for (const row of pgLeadRows) {
      const mapped = mapPgLeadRowToPartialLead(row);
      const existing = mergedLeads.get(mapped.id);
      mergedLeads.set(mapped.id, existing ? { ...existing, ...mapped } : mapped);
    }

    // Merge demo collections across normalized tables & app_state
    const mergeById = (stateArr: any, pgRows: Record<string, any>[]) => {
      const m = new Map<string, Record<string, any>>();
      if (Array.isArray(stateArr)) {
        for (const item of stateArr) {
          if (item && item.id) m.set(String(item.id), item);
        }
      }
      for (const row of pgRows) {
        if (row && row.id) {
          const prev = m.get(String(row.id));
          m.set(String(row.id), prev ? { ...prev, ...row } : row);
        }
      }
      return Array.from(m.values());
    };

    const allLeads = Array.from(mergedLeads.values());
    const allDemoRegs = mergeById(appStateValue?.demoRegistrations, pgDemoRegRows);
    const allDemoSessions = mergeById(appStateValue?.demoAccessSessions, pgDemoSessRows);
    const allDemoCodes = mergeById(appStateValue?.demoAccessCodes, pgDemoCodeRows);
    const allOwnerCodes = mergeById(appStateValue?.ownerDemoCodes, pgOwnerCodeRows);

    const audit = auditCrmLeads(allLeads, {
      demoRegistrations: allDemoRegs,
      demoAccessSessions: allDemoSessions,
      demoAccessCodes: allDemoCodes,
      ownerDemoCodes: allOwnerCodes,
    });

    const deleteLeadIds = audit.provenDummyLeads.map((l) => l.id);
    const deleteDemoRegIds = audit.demoDataAudit.dummyDemoRegistrationIds;
    const deleteDemoSessIds = audit.demoDataAudit.dummyDemoSessionIds;
    const deleteDemoCodeIds = audit.demoDataAudit.dummyDemoAccessCodeIds;
    const deleteOwnerCodeIds = audit.demoDataAudit.dummyOwnerDemoCodeIds;

    const keptRealCustomerIds = audit.realCustomerLeads.map((l) => l.id);
    const keptUncertainIds = audit.uncertainLeads.map((l) => l.id);
    const keptRealDemoRegistrationIds = allDemoRegs
      .map((r) => String(r.id))
      .filter((id) => !deleteDemoRegIds.includes(id));

    const needsSampleEnsure =
      audit.sampleContohCount !== 1 ||
      !allLeads.some((l) => l.id === SAMPLE_CONTOH_LEAD_ID);

    const hasMutations =
      deleteLeadIds.length > 0 ||
      deleteDemoRegIds.length > 0 ||
      deleteDemoSessIds.length > 0 ||
      deleteDemoCodeIds.length > 0 ||
      deleteOwnerCodeIds.length > 0 ||
      needsSampleEnsure;

    if (options.dryRun || !hasMutations) {
      return {
        executed: false,
        dryRun: options.dryRun,
        storageMode: 'postgres',
        databaseTarget,
        sampleLeadId: SAMPLE_CONTOH_LEAD_ID,
        executedAt,
        executedBy,
        totalBefore: audit.totalBefore,
        realCustomerKept: audit.realCustomerCount,
        provenDummyDeleted: 0,
        sampleContohBefore: audit.sampleContohCount,
        sampleContohAfter: audit.sampleContohCount,
        uncertainKept: audit.uncertainCount,
        totalAfter: audit.totalBefore,
        deletedIds: [],
        deletedDemoRegistrationIds: [],
        deletedDemoSessionIds: [],
        deletedDemoCodeIds: [],
        deletedOwnerDemoCodeIds: [],
        keptRealCustomerIds,
        keptUncertainIds,
        keptRealDemoRegistrationIds,
        audit,
      };
    }

    const backupId = `CLN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const deleteLeadIdSet = new Set(deleteLeadIds);
    const deleteDemoRegIdSet = new Set(deleteDemoRegIds);
    const deleteDemoSessIdSet = new Set(deleteDemoSessIds);
    const deleteDemoCodeIdSet = new Set(deleteDemoCodeIds);
    const deleteOwnerCodeIdSet = new Set(deleteOwnerCodeIds);
    const canonicalSample = createCanonicalContohLead();

    const backupSnapshot = {
      leads: allLeads.filter((l) => deleteLeadIdSet.has(l.id)),
      demoRegistrations: allDemoRegs.filter((r) => deleteDemoRegIdSet.has(String(r.id))),
      demoAccessSessions: allDemoSessions.filter((s) => deleteDemoSessIdSet.has(String(s.id))),
      demoAccessCodes: allDemoCodes.filter((c) => deleteDemoCodeIdSet.has(String(c.id))),
      ownerDemoCodes: allOwnerCodes.filter((c) => deleteOwnerCodeIdSet.has(String(c.id))),
    };

    await client.query('BEGIN');
    try {
      // 1. Pre-deletion immutable backup snapshot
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
          deleteLeadIds.length,
          JSON.stringify({
            leads: deleteLeadIds,
            demoRegistrations: deleteDemoRegIds,
            demoAccessSessions: deleteDemoSessIds,
            demoAccessCodes: deleteDemoCodeIds,
            ownerDemoCodes: deleteOwnerCodeIds,
          }),
          JSON.stringify(backupSnapshot),
        ]
      );

      // 2. Unlink FK references on admin_notifications & delete ONLY proven dummy leads
      if (deleteLeadIds.length > 0) {
        try {
          await client.query(
            'UPDATE admin_notifications SET lead_id = NULL WHERE lead_id = ANY($1::text[])',
            [deleteLeadIds]
          );
        } catch (err: any) {
          if (err?.code !== '42P01') throw err;
        }
        try {
          await client.query('DELETE FROM leads WHERE id = ANY($1::text[])', [deleteLeadIds]);
        } catch (err: any) {
          if (err?.code !== '42P01') throw err;
        }
      }

      // 3. Delete ONLY proven dummy demo sessions, codes, registrations & owner demo codes
      if (deleteDemoSessIds.length > 0) {
        try {
          await client.query('DELETE FROM demo_access_sessions WHERE id = ANY($1::text[])', [
            deleteDemoSessIds,
          ]);
        } catch (err: any) {
          if (err?.code !== '42P01') throw err;
        }
      }
      if (deleteDemoCodeIds.length > 0) {
        try {
          await client.query('DELETE FROM demo_access_codes WHERE id = ANY($1::text[])', [
            deleteDemoCodeIds,
          ]);
        } catch (err: any) {
          if (err?.code !== '42P01') throw err;
        }
      }
      if (deleteDemoRegIds.length > 0) {
        try {
          await client.query('DELETE FROM demo_access_requests WHERE id = ANY($1::text[])', [
            deleteDemoRegIds,
          ]);
        } catch (err: any) {
          if (err?.code !== '42P01') throw err;
        }
      }
      if (deleteOwnerCodeIds.length > 0) {
        try {
          await client.query('DELETE FROM owner_demo_codes WHERE id = ANY($1::text[])', [
            deleteOwnerCodeIds,
          ]);
        } catch (err: any) {
          if (err?.code !== '42P01') throw err;
        }
      }

      // 4. Upsert strictly ONE canonical CONTOH sample lead in normalized `leads` table
      try {
        await upsertCanonicalSampleLeadInPg(client, canonicalSample);
      } catch (err: any) {
        if (err?.code !== '42P01') throw err;
      }

      // 5. Sync `app_state` (`key = 'admin_store'`) atomically inside the same transaction
      try {
        const lockedStateRes = await client.query(
          'SELECT value FROM app_state WHERE key = $1 FOR UPDATE',
          ['admin_store']
        );
        if (lockedStateRes.rows.length > 0 && lockedStateRes.rows[0]?.value) {
          const stateObj = { ...lockedStateRes.rows[0].value };
          const cleanedLeads = Array.isArray(stateObj.leads)
            ? stateObj.leads.filter(
                (l: any) =>
                  l &&
                  !deleteLeadIdSet.has(String(l.id)) &&
                  !isSampleContohLead(l) &&
                  String(l.id) !== SAMPLE_CONTOH_LEAD_ID
              )
            : [];
          stateObj.leads = [...cleanedLeads, canonicalSample];

          if (Array.isArray(stateObj.notifications)) {
            stateObj.notifications = stateObj.notifications.map((n: any) =>
              n && n.leadId && deleteLeadIdSet.has(String(n.leadId))
                ? { ...n, leadId: undefined }
                : n
            );
          }
          if (Array.isArray(stateObj.demoRegistrations)) {
            stateObj.demoRegistrations = stateObj.demoRegistrations.filter(
              (r: any) => r && !deleteDemoRegIdSet.has(String(r.id))
            );
          }
          if (Array.isArray(stateObj.demoAccessSessions)) {
            stateObj.demoAccessSessions = stateObj.demoAccessSessions.filter(
              (s: any) => s && !deleteDemoSessIdSet.has(String(s.id))
            );
          }
          if (Array.isArray(stateObj.demoAccessCodes)) {
            stateObj.demoAccessCodes = stateObj.demoAccessCodes.filter(
              (c: any) => c && !deleteDemoCodeIdSet.has(String(c.id))
            );
          }
          if (Array.isArray(stateObj.ownerDemoCodes)) {
            stateObj.ownerDemoCodes = stateObj.ownerDemoCodes.filter(
              (c: any) => c && !deleteOwnerCodeIdSet.has(String(c.id))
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

      // 6. Post-delete verification inside transaction: ensure EVERY real & uncertain lead survived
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

      const totalAfter = expectedKeptIds.length + 1;
      return {
        executed: true,
        dryRun: false,
        storageMode: 'postgres',
        databaseTarget,
        backupId,
        sampleLeadId: SAMPLE_CONTOH_LEAD_ID,
        executedAt,
        executedBy,
        totalBefore: audit.totalBefore,
        realCustomerKept: audit.realCustomerCount,
        provenDummyDeleted: deleteLeadIds.length,
        sampleContohBefore: audit.sampleContohCount,
        sampleContohAfter: 1,
        uncertainKept: audit.uncertainCount,
        totalAfter,
        deletedIds: deleteLeadIds,
        deletedDemoRegistrationIds: deleteDemoRegIds,
        deletedDemoSessionIds: deleteDemoSessIds,
        deletedDemoCodeIds: deleteDemoCodeIds,
        deletedOwnerDemoCodeIds: deleteOwnerCodeIds,
        keptRealCustomerIds,
        keptUncertainIds,
        keptRealDemoRegistrationIds,
        sampleLead: canonicalSample,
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
 * across CRM Leads & Demo collections with an immutable pre-deletion backup snapshot in `data/backups/`,
 * ensuring strictly ONE canonical CONTOH sample lead remains alongside all real customer leads.
 */
export function runLocalJsonLeadCleanup(options: {
  storeFilePath: string;
  backupDirPath: string;
  dryRun: boolean;
  actor?: string;
}): LeadCleanupExecutionReport {
  const executedAt = new Date().toISOString();
  const executedBy = (options.actor || 'Super Admin').trim() || 'Super Admin';
  const databaseTarget = `Local JSON (${path.relative(process.cwd(), options.storeFilePath) || options.storeFilePath})`;

  if (!fs.existsSync(options.storeFilePath)) {
    const emptyAudit = auditCrmLeads([]);
    return {
      executed: false,
      dryRun: options.dryRun,
      storageMode: 'local_json',
      databaseTarget,
      sampleLeadId: SAMPLE_CONTOH_LEAD_ID,
      executedAt,
      executedBy,
      totalBefore: 0,
      realCustomerKept: 0,
      provenDummyDeleted: 0,
      sampleContohBefore: 0,
      sampleContohAfter: 0,
      uncertainKept: 0,
      totalAfter: 0,
      deletedIds: [],
      deletedDemoRegistrationIds: [],
      deletedDemoSessionIds: [],
      deletedDemoCodeIds: [],
      deletedOwnerDemoCodeIds: [],
      keptRealCustomerIds: [],
      keptUncertainIds: [],
      keptRealDemoRegistrationIds: [],
      audit: emptyAudit,
    };
  }

  const raw = fs.readFileSync(options.storeFilePath, 'utf8');
  const parsed = JSON.parse(raw);
  const currentLeads: Array<Partial<Lead> & { id: string }> = Array.isArray(parsed.leads)
    ? parsed.leads
    : [];

  const audit = auditCrmLeads(currentLeads, {
    demoRegistrations: parsed.demoRegistrations,
    demoAccessSessions: parsed.demoAccessSessions,
    demoAccessCodes: parsed.demoAccessCodes,
    ownerDemoCodes: parsed.ownerDemoCodes,
  });

  const deleteLeadIds = audit.provenDummyLeads.map((l) => l.id);
  const deleteDemoRegIds = audit.demoDataAudit.dummyDemoRegistrationIds;
  const deleteDemoSessIds = audit.demoDataAudit.dummyDemoSessionIds;
  const deleteDemoCodeIds = audit.demoDataAudit.dummyDemoAccessCodeIds;
  const deleteOwnerCodeIds = audit.demoDataAudit.dummyOwnerDemoCodeIds;

  const keptRealCustomerIds = audit.realCustomerLeads.map((l) => l.id);
  const keptUncertainIds = audit.uncertainLeads.map((l) => l.id);
  const keptRealDemoRegistrationIds = (Array.isArray(parsed.demoRegistrations) ? parsed.demoRegistrations : [])
    .map((r: any) => String(r.id))
    .filter((id: string) => !deleteDemoRegIds.includes(id));

  const needsSampleEnsure =
    audit.sampleContohCount !== 1 ||
    !currentLeads.some((l) => l.id === SAMPLE_CONTOH_LEAD_ID);

  const hasMutations =
    deleteLeadIds.length > 0 ||
    deleteDemoRegIds.length > 0 ||
    deleteDemoSessIds.length > 0 ||
    deleteDemoCodeIds.length > 0 ||
    deleteOwnerCodeIds.length > 0 ||
    needsSampleEnsure;

  if (options.dryRun || !hasMutations) {
    return {
      executed: false,
      dryRun: options.dryRun,
      storageMode: 'local_json',
      databaseTarget,
      sampleLeadId: SAMPLE_CONTOH_LEAD_ID,
      executedAt,
      executedBy,
      totalBefore: audit.totalBefore,
      realCustomerKept: audit.realCustomerCount,
      provenDummyDeleted: 0,
      sampleContohBefore: audit.sampleContohCount,
      sampleContohAfter: audit.sampleContohCount,
      uncertainKept: audit.uncertainCount,
      totalAfter: audit.totalBefore,
      deletedIds: [],
      deletedDemoRegistrationIds: [],
      deletedDemoSessionIds: [],
      deletedDemoCodeIds: [],
      deletedOwnerDemoCodeIds: [],
      keptRealCustomerIds,
      keptUncertainIds,
      keptRealDemoRegistrationIds,
      audit,
    };
  }

  const deleteLeadIdSet = new Set(deleteLeadIds);
  const deleteDemoRegIdSet = new Set(deleteDemoRegIds);
  const deleteDemoSessIdSet = new Set(deleteDemoSessIds);
  const deleteDemoCodeIdSet = new Set(deleteDemoCodeIds);
  const deleteOwnerCodeIdSet = new Set(deleteOwnerCodeIds);
  const canonicalSample = createCanonicalContohLead();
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
    deletedLeadIds: deleteLeadIds,
    deletedDemoRegistrationIds: deleteDemoRegIds,
    deletedDemoSessionIds: deleteDemoSessIds,
    deletedDemoCodeIds: deleteDemoCodeIds,
    deletedOwnerDemoCodeIds: deleteOwnerCodeIds,
    allLeadsBeforeCleanup: currentLeads,
    deletedLeadRecords: currentLeads.filter((l) => deleteLeadIdSet.has(l.id)),
    deletedDemoRegistrations: (parsed.demoRegistrations || []).filter((r: any) =>
      deleteDemoRegIdSet.has(String(r.id))
    ),
    deletedDemoAccessSessions: (parsed.demoAccessSessions || []).filter((s: any) =>
      deleteDemoSessIdSet.has(String(s.id))
    ),
    deletedDemoAccessCodes: (parsed.demoAccessCodes || []).filter((c: any) =>
      deleteDemoCodeIdSet.has(String(c.id))
    ),
    deletedOwnerDemoCodes: (parsed.ownerDemoCodes || []).filter((c: any) =>
      deleteOwnerCodeIdSet.has(String(c.id))
    ),
  };
  fs.writeFileSync(backupPath, JSON.stringify(backupPayload, null, 2), 'utf8');

  // 2. Remove ONLY proven dummy leads & ensure strictly ONE canonical CONTOH sample lead
  const preservedNonSampleLeads = currentLeads.filter(
    (l) =>
      !deleteLeadIdSet.has(l.id) &&
      !isSampleContohLead(l) &&
      l.id !== SAMPLE_CONTOH_LEAD_ID
  );

  // Verify every REAL_CUSTOMER and UNCERTAIN lead ID survived intact
  const remainingIdSet = new Set(preservedNonSampleLeads.map((l) => l.id));
  for (const keepId of [...keptRealCustomerIds, ...keptUncertainIds]) {
    if (!remainingIdSet.has(keepId)) {
      throw new Error(`Safety abort: preserved lead ${keepId} missing after filter.`);
    }
  }

  const finalLeads = [...preservedNonSampleLeads, canonicalSample];
  parsed.leads = finalLeads;

  if (Array.isArray(parsed.notifications)) {
    parsed.notifications = parsed.notifications.map((n: any) =>
      n && n.leadId && deleteLeadIdSet.has(String(n.leadId)) ? { ...n, leadId: undefined } : n
    );
  }
  if (Array.isArray(parsed.demoRegistrations)) {
    parsed.demoRegistrations = parsed.demoRegistrations.filter(
      (r: any) => r && !deleteDemoRegIdSet.has(String(r.id))
    );
  }
  if (Array.isArray(parsed.demoAccessSessions)) {
    parsed.demoAccessSessions = parsed.demoAccessSessions.filter(
      (s: any) => s && !deleteDemoSessIdSet.has(String(s.id))
    );
  }
  if (Array.isArray(parsed.demoAccessCodes)) {
    parsed.demoAccessCodes = parsed.demoAccessCodes.filter(
      (c: any) => c && !deleteDemoCodeIdSet.has(String(c.id))
    );
  }
  if (Array.isArray(parsed.ownerDemoCodes)) {
    parsed.ownerDemoCodes = parsed.ownerDemoCodes.filter(
      (c: any) => c && !deleteOwnerCodeIdSet.has(String(c.id))
    );
  }

  // Record audit log entry in local store activityLogs
  if (!Array.isArray(parsed.activityLogs)) parsed.activityLogs = [];
  parsed.activityLogs.unshift({
    id: `ACT-${Date.now().toString(36).toUpperCase()}`,
    timestamp: executedAt,
    user: executedBy,
    module: 'Lead',
    action: 'Cleanup Total CRM Leads & Demo Data',
    details: `Backup ${backupId}: ${deleteLeadIds.length} dummy leads, ${deleteDemoRegIds.length} dummy demo regs, ${deleteDemoSessIds.length} dummy sessions, ${deleteOwnerCodeIds.length} dummy owner codes dihapus. Real leads dipertahankan: ${keptRealCustomerIds.length}. Sample CONTOH: ${SAMPLE_CONTOH_LEAD_ID}.`,
  });

  // 3. Atomic write (write temp file then rename)
  const tmpFile = `${options.storeFilePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), 'utf8');
  fs.renameSync(tmpFile, options.storeFilePath);

  return {
    executed: true,
    dryRun: false,
    storageMode: 'local_json',
    databaseTarget,
    backupId,
    backupPath,
    sampleLeadId: SAMPLE_CONTOH_LEAD_ID,
    executedAt,
    executedBy,
    totalBefore: audit.totalBefore,
    realCustomerKept: audit.realCustomerCount,
    provenDummyDeleted: deleteLeadIds.length,
    sampleContohBefore: audit.sampleContohCount,
    sampleContohAfter: 1,
    uncertainKept: audit.uncertainCount,
    totalAfter: finalLeads.length,
    deletedIds: deleteLeadIds,
    deletedDemoRegistrationIds: deleteDemoRegIds,
    deletedDemoSessionIds: deleteDemoSessIds,
    deletedDemoCodeIds: deleteDemoCodeIds,
    deletedOwnerDemoCodeIds: deleteOwnerCodeIds,
    keptRealCustomerIds,
    keptUncertainIds,
    keptRealDemoRegistrationIds,
    sampleLead: canonicalSample,
    audit,
  };
}
