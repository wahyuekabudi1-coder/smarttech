import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  pool,
  isPostgresConfigured,
  isServerlessRuntime,
  getDatabaseIdentityDiagnostics,
  getOwnerDemoDbHealthState,
  initializeDatabaseSchema,
  seedPostgresFromJson,
  syncNormalizedTables,
  persistLeadTransaction,
  persistAdminStoreSnapshot,
  fetchDemoAccessTablesFromPostgres,
  fetchOwnerDemoCodesFromPostgres,
  fetchOwnerDemoCodeStringsFromPostgres,
  fetchOwnerDemoCodeByCodeFromPostgres,
  insertOwnerDemoCodeInPostgres,
  claimOwnerDemoCodeInPostgres,
  revokeOwnerDemoCodeInPostgres,
  upsertMediaAssetInPostgres,
  deleteMediaAssetInPostgres,
  fetchMediaAssetsFromPostgres,
  upsertLeadAndActivitiesInPostgres,
  deleteLeadInPostgres,
  fetchLeadsAndActivitiesFromPostgres,
  fetchDemoRequestByIdFromPostgres,
  fetchDemoRequestsFromPostgres,
  fetchDemoSessionByIdFromPostgres,
  fetchDemoCodesBySlugFromPostgres,
  claimDemoAccessCodeInPostgres,
  upsertDemoRequestInPostgres,
  upsertDemoSessionInPostgres,
  recordDemoVisitInPostgres,
  revokeDemoSessionInPostgres,
  insertDemoAccessAuditLogInPostgres,
  fetchDemoAccessAuditLogsFromPostgres,
  resetDemoRequestToPendingInPostgres,
} from './db.ts';
import {
  createCanonicalContohLead,
  isSampleContohLead,
  SAMPLE_CONTOH_LEAD_ID,
} from '../lib/crmSampleLead.ts';
import { buildPortalActivationWhatsAppMessage } from '../lib/demoRequestWhatsApp.ts';
import type {
  LeadStatus,
  LeadSourceCategory,
  LeadFormType,
  LeadUtmParams,
  LeadNote,
  LeadActivity,
  LeadFollowUpRecord,
  Lead,
  AdminNotification,
  LeadAnalyticsData,
  ManagedDemo,
  DemoApprovalStatus,
  DemoAccessStatus,
  DemoAccessCodeStatus,
  DemoAccessCodeRecord,
  DemoAccessSessionRecord,
  OwnerDemoCodeRecord,
  QuickDemoCodeDisplayStatus,
  DemoAccessPath,
  DemoAccessAuditLogRecord,
  DemoSalesPipelineStatus,
  DemoAccessExtensionRecord,
  DemoApprovalAuditEntry,
  DemoCustomerNotificationRecord,
  DemoRegistrationRecord,
  DemoMarketingStatus,
  DemoMarketingAssignmentHistoryEntry,
  DemoMarketingFollowUpNote,
  DemoAnalyticsEvent,
  DemoAnalyticsEventType,
  DataDeletionRequest,
  DemoLeadsAnalyticsSummary,
  MediaAssetCategory,
  MediaAssetRecord,
  PortfolioMediaOverride,
  PublicMediaConfig,
  ReferralAttributionSource,
  MarketingAccountStatus,
  MarketingAccount,
  MarketingAccountPublic,
  MarketingReferralEventType,
  MarketingReferralEvent,
  CommissionStatus,
  MarketingCommission,
  MarketingCommissionPayment,
  ReferralSettings,
  MarketingPerformanceSummary,
  StaffRole,
  PermissionKey,
  StaffUserRecord,
  StaffUserPublic,
  RolePermissionEntry,
  ImpersonationSessionRecord,
  ImpersonationActivityEntry,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketStatus,
  SupportTicketMessage,
  SupportTicketRecord,
  SupportTicketAttachmentMeta,
  SystemIncidentRecord,
  CommandOverviewData,
  ClientLoginHistoryEntry,
} from '../types.ts';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_METADATA,
  buildDefaultRolePermissionEntries,
  normalizeStaffRole,
  sanitizePermissionsList,
} from './commandPermissions.ts';
import { DEMO_LIST } from '../data/demoWebsites.ts';

const BUILT_IN_DEMO_SLUGS = new Set(DEMO_LIST.map((d) => d.slug.toLowerCase()));
const BUILTIN_SPECIAL_ROUTES = new Set([
  '/elane-boutique',
  '/app-demo/tumpanggo',
  '/app-demo/marketplace',
  '/demo/smartpos',
]);

function isBuiltinWorkingDemoRoute(rawRoute?: string | null): boolean {
  const cleaned = String(rawRoute || '').trim().replace(/\/+$/, '').toLowerCase();
  if (!cleaned) return false;
  if (BUILTIN_SPECIAL_ROUTES.has(cleaned)) return true;
  if (cleaned.startsWith('/demo/')) {
    const slug = cleaned.slice('/demo/'.length);
    if (!slug || slug.includes('/')) return false;
    return BUILT_IN_DEMO_SLUGS.has(slug);
  }
  return false;
}
import {
  DEMO_ACCESS_DURATION_HOURS,
  DEMO_SESSION_TTL_MS,
  QUICK_DEMO_ACCESS_DURATION_HOURS,
  DEMO_CODE_EXPIRATION_HOURS_DEFAULT,
  DEMO_EXPIRING_SOON_WINDOW_MS,
  formatJakartaDateTime,
  generateSecureDemoAccessCode,
  normalizeAccessCodeInput,
  verifyDemoAccessCodeHash,
  buildWhatsAppAccessCodeTemplate,
  buildWhatsAppDeepLink,
  revokeDemoSession,
  isDemoSessionRevoked,
} from './demoAccessAuth.ts';
import { getDemoCategoryForSlug } from '../lib/demoCategoryMap.ts';
import { validateDemoProductAccessUrl } from '../lib/demoRequestWhatsApp.ts';
import {
  PRICING_PACKAGES,
  MOBILE_APP_PACKAGES,
  DIGITAL_MARKETING_PACKAGES,
  PRICING_DATA_VERSION,
  type PricingPackageConfig,
  type MobileAppPackageConfig,
  type DigitalMarketingPackageConfig,
} from '../data/pricingPackages.ts';
import {
  DEFAULT_SERVICE_CATALOG,
  MOBILE_APPLICATION_SERVICES,
  SERVICE_CATALOG_VERSION,
  type ServiceCatalogItem,
  type ServiceLineCategory,
} from '../data/servicesCatalog.ts';

export type {
  LeadStatus,
  LeadSourceCategory,
  LeadUtmParams,
  LeadNote,
  LeadActivity,
  LeadFollowUpRecord,
  Lead,
  AdminNotification,
  LeadAnalyticsData,
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = process.env.SMARTTECH_DATA_DIR
  ? path.resolve(process.env.SMARTTECH_DATA_DIR)
  : path.resolve(__dirname, '../../data');
const STORE_FILE = path.join(DATA_DIR, 'admin_store.json');

// ============================================================================
// DATA INTERFACES
// ============================================================================

export interface StoredAdminCredential {
  email: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: string;
  credentialVersion?: number;
  passwordUpdatedAt?: string;
}

export interface StoredAdminSession {
  id: string;
  userId?: string;
  adminEmail: string;
  adminName: string;
  role: StaffRole | 'admin';
  permissions?: PermissionKey[];
  tokenHash: string;
  credentialVersion: number;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  expiresAt: string;
  lastActivityAt: string;
  revokedAt?: string | null;
  revokeReason?: string | null;
}

export interface StoredPortalSession {
  id: string;
  clientId: string;
  tokenHash: string;
  authMethod: 'portal_email' | 'portal_code';
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  expiresAt: string;
  lastActivityAt: string;
  revokedAt?: string | null;
  revokeReason?: string | null;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  user: string;
  module:
    | 'Lead'
    | 'Consultation'
    | 'Client'
    | 'Proposal'
    | 'Project'
    | 'Invoice'
    | 'Settings'
    | 'Portal'
    | 'Auth'
    | 'Demo'
    | 'Marketing'
    | 'Commission'
    | 'Support'
    | 'Command'
    | 'RBAC'
    | 'Impersonation'
    | 'System'
    | 'Finance';
  action: string;
  details: string;
}

export interface StoredMarketingSession {
  id: string;
  marketingId: string;
  email: string;
  tokenHash: string;
  createdAt: string;
  expiresAt: string;
  revokedAt?: string | null;
}

export interface Consultation {
  id: string;
  name: string;
  email: string;
  phone: string;
  company?: string;
  category: string;
  categoryName: string;
  budget: string;
  budgetRange: string;
  message: string;
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  status:
    | 'Baru Masuk'
    | 'Ditinjau'
    | 'Dihubungi'
    | 'Jadwal Konsultasi'
    | 'Proposal Dibuat'
    | 'Menunggu Persetujuan'
    | 'Kesepakatan'
    | 'Proyek Dimulai'
    | 'Ditunda'
    | 'Ditolak'
    | 'Ditutup';
  consultationDate?: string;
  consultationNotes?: string;
  assignedTo: string;
  leadId?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  clientId?: string;
  proposalId?: string;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
  history: Array<{ date: string; user: string; status: string; note: string }>;
}

export interface Client {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  industry: string;
  type: 'Calon Klien' | 'Klien Aktif' | 'Klien Selesai';
  address: string;
  portalAccessCode: string;
  totalValue: number;
  projectsCount: number;
  notes: string;
  leadId?: string;
  consultationId?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  lastPortalAccessAt?: string;
  loginHistory?: ClientLoginHistoryEntry[];
  meetings: Array<{ id: string; date: string; title: string; notes: string; pic: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface Proposal {
  id: string;
  consultationId?: string;
  leadId?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  clientId: string;
  clientName: string;
  clientCompany: string;
  title: string;
  summary: string;
  scopeOfWork: string[];
  deliverables: string[];
  techStack: string[];
  totalPrice: number;
  paymentTerms: {
    dpPercentage: number;
    dpAmount: number;
    terminPercentage: number;
    terminAmount: number;
    settlementPercentage: number;
    settlementAmount: number;
    description: string;
  };
  timeline: string;
  estimatedStartDate: string;
  status: 'Draft' | 'Terkirim' | 'Revisi Klien' | 'Disetujui' | 'Ditolak' | 'Dikonversi ke Proyek';
  revisionsCount: number;
  revisionsHistory: Array<{ version: number; date: string; changeNote: string; price: number; user: string }>;
  approvedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMilestone {
  id: string;
  title: string;
  phase: number;
  status: 'Menunggu' | 'Sedang Berjalan' | 'Review Klien' | 'Selesai';
  dueDate: string;
  desc: string;
  deliverables: string[];
  approvedByClient?: boolean;
}

export interface ProjectTask {
  id: string;
  milestoneId: string;
  title: string;
  assignee: string;
  status: 'To Do' | 'In Progress' | 'Done';
  priority: 'Tinggi' | 'Sedang' | 'Rendah';
  dueDate: string;
}

export interface ProjectRevision {
  id: string;
  submittedDate: string;
  requestedBy: string;
  title: string;
  description: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  resolutionNote?: string;
}

export interface ProjectFile {
  id: string;
  name: string;
  category: 'Contract' | 'FSD / Spec' | 'Design' | 'Source / Deployment';
  size: string;
  url: string;
  uploadedAt: string;
  allowedForClient: boolean;
}

export interface Project {
  id: string;
  name: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  proposalId?: string;
  leadId?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  pic: string;
  teamMembers: Array<{ name: string; role: string }>;
  startDate: string;
  deadline: string;
  progressPercentage: number;
  status:
    | 'Kickoff'
    | 'Pengerjaan'
    | 'Review Klien'
    | 'Revisi'
    | 'Pelunasan'
    | 'Serah Terima'
    | 'Selesai';
  stage?: 'Planning' | 'Design' | 'Development' | 'Testing' | 'Review' | 'Deployment' | 'Completed';
  milestones: ProjectMilestone[];
  tasks: ProjectTask[];
  revisions: ProjectRevision[];
  files: ProjectFile[];
  activityLog: Array<{ date: string; user: string; action: string; note?: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  projectId?: string;
  projectName?: string;
  clientId: string;
  clientName: string;
  clientEmail: string;
  leadId?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  title: string;
  type: 'DP (Uang Muka)' | 'Termin Berkala' | 'Pelunasan Akhir' | 'Tagihan Custom';
  amount: number;
  paidAmount?: number;
  refundedAmount?: number;
  dueDate: string;
  status: 'Menunggu Pembayaran' | 'Lunas' | 'Jatuh Tempo' | 'Dibatalkan' | 'Refund';
  paymentUrl?: string;
  paymentMethod?: string;
  paidAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: 'Konsultasi' | 'Milestone' | 'Review Klien' | 'Deadline' | 'Kickoff Proyek';
  date: string;
  time: string;
  clientName: string;
  relatedId?: string;
  relatedType?: 'consultation' | 'project';
  status: 'Terkonfirmasi' | 'Menunggu' | 'Selesai';
  location: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  type: 'Kontrak Resmi' | 'FSD Spesifikasi' | 'SRS Teknis' | 'Berita Acara (BAST)' | 'Invoice';
  relatedProject?: string;
  relatedClient: string;
  fileSize: string;
  accessLevel: 'Internal Admin' | 'Dibagikan ke Klien';
  url: string;
  updatedAt: string;
}

export interface SystemSettings {
  studioName: string;
  studioEmail: string;
  studioPhone: string;
  studioAddress: string;
  websiteUrl: string;
  bankInfo: {
    bankName: string;
    accountNo: string;
    accountName: string;
  };
  artopaySandbox: boolean;
  defaultDpPercentage: number;
  enablePortalDemoAccess?: boolean;
  logoUrl?: string;
  logoVersion?: number;
  logoVariants?: Record<string, string>;
  profileImageUrl?: string;
  profileImageVariants?: Record<string, string>;
  teamMembers: Array<{ name: string; role: string; email: string }>;
}

export interface AdminStoreData {
  leads: Lead[];
  notifications?: AdminNotification[];
  adminCredential?: StoredAdminCredential | null;
  adminCredentialVersion?: number;
  adminSigningSecret?: string;
  consumedRecoveryTokenHashes?: string[];
  adminSessions?: StoredAdminSession[];
  portalSessions?: StoredPortalSession[];
  clientTestCredential?: StoredAdminCredential | null;
  consultations: Consultation[];
  clients: Client[];
  proposals: Proposal[];
  projects: Project[];
  invoices: Invoice[];
  calendarEvents: CalendarEvent[];
  documents: DocumentItem[];
  activityLogs: ActivityLog[];
  settings: SystemSettings;
  pricingPackages?: PricingPackageConfig[];
  mobileAppPackages?: MobileAppPackageConfig[];
  digitalMarketingPackages?: DigitalMarketingPackageConfig[];
  pricingVersion?: number;
  serviceCatalog?: ServiceCatalogItem[];
  serviceCatalogVersion?: number;
  demoRegistry?: ManagedDemo[];
  demoRegistrations?: DemoRegistrationRecord[];
  demoAccessCodes?: DemoAccessCodeRecord[];
  demoAccessSessions?: DemoAccessSessionRecord[];
  ownerDemoCodes?: OwnerDemoCodeRecord[];
  demoAccessAuditLogs?: DemoAccessAuditLogRecord[];
  demoAnalyticsEvents?: DemoAnalyticsEvent[];
  dataDeletionRequests?: DataDeletionRequest[];
  mediaAssets?: MediaAssetRecord[];
  portfolioImages?: Record<string, PortfolioMediaOverride>;
  marketingAccounts?: MarketingAccount[];
  marketingSessions?: StoredMarketingSession[];
  marketingReferrals?: MarketingReferralEvent[];
  marketingCommissions?: MarketingCommission[];
  marketingCommissionPayments?: MarketingCommissionPayment[];
  referralSettings?: ReferralSettings;
  staffUsers?: StaffUserRecord[];
  rolePermissions?: RolePermissionEntry[];
  impersonationSessions?: ImpersonationSessionRecord[];
  supportTickets?: SupportTicketRecord[];
  systemIncidents?: SystemIncidentRecord[];
}

// ============================================================================
// ADMIN STORE IMPLEMENTATION
// ============================================================================

export class AdminStore {
  private data: AdminStoreData;
  private pgSaveInFlight: Promise<void> | null = null;
  private pgSaveDirty = false;
  private pgSaveNeedsNormalized = false;
  private pgInitPromise: Promise<void> | null = null;
  private pgSyncInFlight: Promise<void> | null = null;
  private lastSyncTime = 0;
  private lastMetaCheckAt = 0;
  private leadsReconcileInFlight: Promise<void> | null = null;
  private lastLeadsReconcileAt = 0;
  private inFlightOwnerCodeRedemptions = new Set<string>();
  private inFlightConfirmDemoRequests = new Map<
    string,
    Promise<{
      success: boolean;
      statusCode?: number;
      error?: string;
      alreadyActive?: boolean;
      registration?: DemoRegistrationRecord;
      code?: string;
      codeId?: string;
      codeStatus?: QuickDemoCodeDisplayStatus;
      createdAt?: string;
      expiresAt?: string;
    }>
  >();

  constructor() {
    this.data = this.loadOrInit();
    // On Vercel/serverless, do NOT fire the full 25-table DDL/app_state sync eagerly on module import!
    // Targeted hot routes (/api/owner-demo-codes/*, /api/demo-access/*) query their own indexed
    // tables directly without contending with cold-start schema migrations.
    // Full app_state routes lazily trigger initPostgresStore() via waitForReady().
    if (isPostgresConfigured && !isServerlessRuntime()) {
      this.pgInitPromise = this.initPostgresStore();
    }
  }

  private async reconcileDemoAccessTablesFromPostgres(): Promise<void> {
    if (!pool) return;
    const pgTables = await fetchDemoAccessTablesFromPostgres();
    if (!pgTables) return;
    this.ensureDemoCollections();

    if (pgTables.codes.length > 0) {
      const mergedCodes = new Map<string, DemoAccessCodeRecord>();
      for (const localCode of this.data.demoAccessCodes || []) {
        mergedCodes.set(localCode.id, localCode);
      }
      for (const pgCode of pgTables.codes) {
        mergedCodes.set(pgCode.id, {
          ...pgCode,
          status: pgCode.status as DemoAccessCodeRecord['status'],
        });
      }
      this.data.demoAccessCodes = Array.from(mergedCodes.values()).sort(
        (a, b) => Date.parse(b.issuedAt || '') - Date.parse(a.issuedAt || '')
      );
    }

    if (pgTables.sessions.length > 0) {
      const mergedSessions = new Map<string, DemoAccessSessionRecord>();
      for (const localSess of this.data.demoAccessSessions || []) {
        mergedSessions.set(localSess.id, localSess);
      }
      for (const pgSess of pgTables.sessions) {
        mergedSessions.set(pgSess.id, {
          ...pgSess,
          status: pgSess.status as DemoAccessSessionRecord['status'],
        });
      }
      this.data.demoAccessSessions = Array.from(mergedSessions.values()).sort(
        (a, b) => Date.parse(b.startedAt || '') - Date.parse(a.startedAt || '')
      );
    }

    const pgOwnerCodes = await fetchOwnerDemoCodesFromPostgres();
    if (pgOwnerCodes && pgOwnerCodes.length > 0) {
      const mergedOwnerCodes = new Map<string, OwnerDemoCodeRecord>();
      for (const localOdc of this.data.ownerDemoCodes || []) {
        mergedOwnerCodes.set(String(localOdc.code || '').trim().toUpperCase(), localOdc);
      }
      for (const pgOdc of pgOwnerCodes) {
        const key = String(pgOdc.code || '').trim().toUpperCase();
        const existing = mergedOwnerCodes.get(key);
        if (existing && existing.status === 'REVOKED' && pgOdc.status !== 'REVOKED') {
          continue;
        }
        if (existing && existing.status === 'USED' && pgOdc.status === 'ACTIVE') {
          continue;
        }
        mergedOwnerCodes.set(key, {
          ...existing,
          ...pgOdc,
          code: key,
          sourceType: pgOdc.sourceType ?? existing?.sourceType,
          notes: pgOdc.notes ?? existing?.notes,
          marketingId: pgOdc.marketingId ?? existing?.marketingId,
          referralCode: pgOdc.referralCode ?? existing?.referralCode,
          isMultiUse: pgOdc.isMultiUse ?? existing?.isMultiUse,
          usageCount: Math.max(Number(pgOdc.usageCount || 0), Number(existing?.usageCount || 0)),
          lastUsedAt: pgOdc.lastUsedAt ?? existing?.lastUsedAt,
          demoAccessStatus: pgOdc.demoAccessStatus as DemoAccessStatus | undefined,
        });
      }
      this.data.ownerDemoCodes = Array.from(mergedOwnerCodes.values()).sort(
        (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
      );
    }

    await this.reconcileDemoRequestsFromPostgres();
  }

  private static getLatestResetTimestampMs(reg?: Partial<DemoRegistrationRecord> | null): number {
    if (!reg) return 0;
    let maxMs = 0;
    const directReset = (reg as any).resetAt;
    if (typeof directReset === 'string' && directReset) {
      const ms = Date.parse(directReset);
      if (Number.isFinite(ms) && ms > maxMs) maxMs = ms;
    }
    if (Array.isArray(reg.approvalHistory)) {
      for (const entry of reg.approvalHistory) {
        if (entry?.action === 'Reset to Pending' && entry?.timestamp) {
          const ms = Date.parse(entry.timestamp);
          if (Number.isFinite(ms) && ms > maxMs) maxMs = ms;
        }
      }
    }
    return maxMs;
  }

  private static stripResetPendingFields(reg: DemoRegistrationRecord): DemoRegistrationRecord {
    const clean: any = { ...reg };
    clean.approvalStatus = 'Pending Approval';
    clean.accessStatus = 'Not Granted';
    clean.codeStatus = 'Not Issued';
    if (!clean.pipelineStatus || clean.pipelineStatus === 'Demo Access Granted') {
      clean.pipelineStatus = 'New Demo Request';
    }
    delete clean.approvedAt;
    delete clean.approvedBy;
    delete clean.grantedAt;
    delete clean.expiresAt;
    delete clean.demoAccessStartedAt;
    delete clean.accessGrantTokenHash;
    delete clean.activeCodeId;
    delete clean.codeIssuedAt;
    delete clean.codeIssuedBy;
    delete clean.codeExpiresAt;
    delete clean.codeRedeemedAt;
    delete clean.activeSessionId;
    delete clean.activeQuickCode;
    delete clean.activeQuickCodeId;
    delete clean.activeQuickCodeCreatedAt;
    delete clean.activeQuickCodeExpiresAt;
    delete clean.activeQuickCodeStatus;
    delete clean.revokedAt;
    delete clean.revokedBy;
    delete clean.revokeReason;
    if (clean.marketingStatus === 'Demo Disetujui') {
      delete clean.marketingStatus;
    }
    return clean as DemoRegistrationRecord;
  }

  private static mergeDemoRequestRecord(
    localReq: DemoRegistrationRecord | undefined,
    pgReq: DemoRegistrationRecord
  ): DemoRegistrationRecord {
    if (!localReq) {
      return pgReq.approvalStatus === 'Pending Approval'
        ? AdminStore.stripResetPendingFields(pgReq)
        : pgReq;
    }
    const localResetMs = AdminStore.getLatestResetTimestampMs(localReq);
    const pgResetMs = AdminStore.getLatestResetTimestampMs(pgReq);
    const localApprovedMs = localReq.approvedAt ? Date.parse(localReq.approvedAt) || 0 : 0;
    const pgApprovedMs = pgReq.approvedAt ? Date.parse(pgReq.approvedAt) || 0 : 0;

    // Never allow a stale Approved record to overwrite a newer Reset to Pending
    if (
      localReq.approvalStatus === 'Pending Approval' &&
      pgReq.approvalStatus === 'Approved' &&
      localResetMs > 0 &&
      localResetMs >= pgApprovedMs
    ) {
      return AdminStore.stripResetPendingFields(localReq);
    }
    if (
      pgReq.approvalStatus === 'Pending Approval' &&
      localReq.approvalStatus === 'Approved' &&
      pgResetMs > 0 &&
      pgResetMs >= localApprovedMs
    ) {
      return AdminStore.stripResetPendingFields(pgReq);
    }

    const merged: DemoRegistrationRecord = {
      ...localReq,
      ...pgReq,
      customerNotes: pgReq.customerNotes ?? localReq.customerNotes,
    };

    if (merged.approvalStatus === 'Pending Approval') {
      return AdminStore.stripResetPendingFields(merged);
    }
    return merged;
  }

  public async reconcileDemoRequestsFromPostgres(): Promise<void> {
    if (!pool) return;
    const pgRequests = await fetchDemoRequestsFromPostgres(1000);
    if (!pgRequests || pgRequests.length === 0) return;
    this.ensureDemoCollections();
    const merged = new Map<string, DemoRegistrationRecord>();
    for (const localReq of this.data.demoRegistrations || []) {
      if (localReq?.id) merged.set(localReq.id, localReq);
    }
    for (const pgReq of pgRequests) {
      if (!pgReq?.id) continue;
      const existing = merged.get(pgReq.id);
      merged.set(pgReq.id, AdminStore.mergeDemoRequestRecord(existing, pgReq as DemoRegistrationRecord));
    }
    this.data.demoRegistrations = Array.from(merged.values()).sort(
      (a, b) => Date.parse(b.registeredAt || '') - Date.parse(a.registeredAt || '')
    );
  }

  private async initPostgresStore() {
    if (!pool) return;
    try {
      await initializeDatabaseSchema();
      const res = await pool.query('SELECT value, updated_at FROM app_state WHERE key = $1', ['admin_store']);
      if (res.rows.length > 0 && res.rows[0].value) {
        const pgData = res.rows[0].value;
        if (pgData && Array.isArray(pgData.consultations)) {
          this.data = pgData;
          const migratedPgAssets = this.migrateLegacyDemoAssets(this.data);
          await this.reconcileDemoAccessTablesFromPostgres();
          if (res.rows[0].updated_at) {
            this.lastSyncTime = new Date(res.rows[0].updated_at).getTime();
          }
          // Sync to disk as local cache
          try {
            fs.writeFileSync(STORE_FILE, JSON.stringify(this.data, null, 2), 'utf8');
          } catch (_) {}
          if (migratedPgAssets) {
            try {
              const updatedTs = await persistAdminStoreSnapshot(this.data, { skipNormalizedSync: true });
              if (updatedTs) {
                this.lastSyncTime = updatedTs;
              }
            } catch (migErr: any) {
              console.warn('[AdminStore] Failed persisting migrated demo assets to PostgreSQL:', migErr?.message);
            }
          }
          console.log('[AdminStore] Successfully synchronized state from PostgreSQL.');
          return;
        }
      }
      // If PostgreSQL was empty, seed with existing local data and read DB's authoritative timestamp
      await seedPostgresFromJson(this.data, [], []);
      const metaRes = await pool.query('SELECT updated_at FROM app_state WHERE key = $1', ['admin_store']);
      if (metaRes.rows[0]?.updated_at) {
        this.lastSyncTime = new Date(metaRes.rows[0].updated_at).getTime();
      }
    } catch (err) {
      this.pgInitPromise = null;
      console.error('[AdminStore] Failed to initialize PostgreSQL store sync:', err);
    }
  }

  private async withPgTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    label: string
  ): Promise<{ timedOut: boolean; value?: T }> {
    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      return await Promise.race([
        promise.then((value) => ({ timedOut: false, value })),
        new Promise<{ timedOut: boolean }>((resolve) => {
          timer = setTimeout(() => {
            console.warn(`[AdminStore] Timed out after ${timeoutMs}ms waiting for ${label}`);
            resolve({ timedOut: true });
          }, timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  public async waitForReady(): Promise<void> {
    if (!this.pgInitPromise && pool && isPostgresConfigured) {
      this.pgInitPromise = this.initPostgresStore();
    }
    if (this.pgInitPromise) {
      await this.withPgTimeout(this.pgInitPromise, 7500, 'pgInitPromise');
    }
  }

  /**
   * Drains all queued writes to PostgreSQL and waits until the latest snapshot + normalized tables are committed.
   * Critical for serverless runtimes (e.g. Vercel) so codes/redemptions are NEVER lost when an invocation freezes.
   */
  public async flushToStorage(): Promise<void> {
    await this.waitForReady();
    if (!pool) return;
    const deadline = Date.now() + 10000;
    while ((this.pgSaveInFlight || this.pgSaveDirty) && Date.now() < deadline) {
      if (!this.pgSaveInFlight && this.pgSaveDirty) {
        this.schedulePostgresFlush();
      }
      if (this.pgSaveInFlight) {
        const remaining = Math.max(500, deadline - Date.now());
        const res = await this.withPgTimeout(this.pgSaveInFlight, remaining, 'pgSaveInFlight');
        if (res.timedOut) break;
      }
    }
  }

  /**
   * Validates if PostgreSQL state has been updated by another instance and refreshes if stale.
   * When force=true (used by Private Demo Access validation/issuance routes), always reads fresh DB state
   * and reconciles normalized demo_access_codes / demo_access_sessions tables.
   */
  public async syncFromPostgresIfStale(force = false): Promise<void> {
    if (!pool) return;
    await this.waitForReady();
    // Wait for any pending local write to finish first so we never clobber an uncommitted local mutation
    if (this.pgSaveInFlight || this.pgSaveDirty) {
      await this.flushToStorage();
    }
    const now = Date.now();
    // Short 3-second TTL coalesce for non-forced reads prevents concurrent page loads from saturating
    // Vercel serverless pools (max: 3). force=true (demo code issuance/redemption) ALWAYS checks DB.
    if (!force && this.lastSyncTime > 0 && now - this.lastMetaCheckAt < 3000) {
      return;
    }
    if (!force && this.pgSyncInFlight) {
      return this.pgSyncInFlight;
    }
    const runSync = async (): Promise<void> => {
      try {
        const syncWork = (async () => {
          const metaRes = await pool!.query('SELECT updated_at FROM app_state WHERE key = $1', ['admin_store']);
          this.lastMetaCheckAt = Date.now();
          if (metaRes.rows.length > 0 && metaRes.rows[0].updated_at) {
            const rowTime = new Date(metaRes.rows[0].updated_at).getTime();
            if (force || rowTime > this.lastSyncTime) {
              const res = await pool!.query('SELECT value, updated_at FROM app_state WHERE key = $1', ['admin_store']);
              if (res.rows.length > 0 && res.rows[0].value) {
                const pgData = res.rows[0].value;
                if (pgData && Array.isArray(pgData.consultations)) {
                  const preservedSessions = this.data.adminSessions;
                  const preservedPortalSessions = this.data.portalSessions;
                  const preservedOwnerDemoCodes = Array.isArray(this.data.ownerDemoCodes)
                    ? [...this.data.ownerDemoCodes]
                    : [];
                  const preservedDemoRegistrations = Array.isArray(this.data.demoRegistrations)
                    ? [...this.data.demoRegistrations]
                    : [];
                  this.data = pgData;
                  const migratedOnSync = this.migrateLegacyDemoAssets(this.data);
                  if (!Array.isArray(this.data.adminSessions) && Array.isArray(preservedSessions)) {
                    this.data.adminSessions = preservedSessions;
                  }
                  if (!Array.isArray(this.data.portalSessions) && Array.isArray(preservedPortalSessions)) {
                    this.data.portalSessions = preservedPortalSessions;
                  }
                  if (preservedDemoRegistrations.length > 0 && Array.isArray(this.data.demoRegistrations)) {
                    const localById = new Map(preservedDemoRegistrations.map((r) => [r.id, r]));
                    this.data.demoRegistrations = this.data.demoRegistrations.map((pgReg) =>
                      AdminStore.mergeDemoRequestRecord(localById.get(pgReg.id), pgReg)
                    );
                  }
                  if (preservedOwnerDemoCodes.length > 0) {
                    const mergedOwnerCodes = new Map<string, OwnerDemoCodeRecord>();
                    for (const pgOdc of this.data.ownerDemoCodes || []) {
                      const key = String(pgOdc.code || '').trim().toUpperCase();
                      if (key) mergedOwnerCodes.set(key, pgOdc);
                    }
                    const statusRank = (st?: string) => {
                      const upper = String(st || '').trim().toUpperCase();
                      if (upper === 'REVOKED') return 4;
                      if (upper === 'USED') return 3;
                      if (upper === 'INACTIVE') return 2;
                      return 1;
                    };
                    for (const localOdc of preservedOwnerDemoCodes) {
                      const key = String(localOdc.code || '').trim().toUpperCase();
                      if (!key) continue;
                      const existing = mergedOwnerCodes.get(key);
                      if (!existing || statusRank(localOdc.status) > statusRank(existing.status)) {
                        mergedOwnerCodes.set(key, localOdc);
                      }
                    }
                    this.data.ownerDemoCodes = Array.from(mergedOwnerCodes.values()).sort(
                      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
                    );
                  }
                  if (force) {
                    await this.reconcileDemoAccessTablesFromPostgres();
                  }
                  this.lastSyncTime = res.rows[0].updated_at
                    ? new Date(res.rows[0].updated_at).getTime()
                    : rowTime;
                  this.lastMetaCheckAt = Date.now();
                  // Skip blocking synchronous full-store disk mirror on serverless runtimes
                  if (!isServerlessRuntime()) {
                    try {
                      fs.writeFileSync(STORE_FILE, JSON.stringify(this.data), 'utf8');
                    } catch (_) {}
                  }
                  if (migratedOnSync) {
                    try {
                      const updatedTs = await persistAdminStoreSnapshot(this.data, { skipNormalizedSync: true });
                      if (updatedTs) {
                        this.lastSyncTime = updatedTs;
                      }
                    } catch (_) {}
                  }
                }
              }
            }
          } else if (force) {
            await this.reconcileDemoAccessTablesFromPostgres();
          }
        })();
        await this.withPgTimeout(syncWork, 7500, 'syncFromPostgresIfStale');
      } catch (_) {
        // Graceful fallback to in-memory state during transient network issues
      }
    };
    const promise = runSync().finally(() => {
      if (this.pgSyncInFlight === promise) {
        this.pgSyncInFlight = null;
      }
    });
    if (!force) {
      this.pgSyncInFlight = promise;
    }
    return promise;
  }

  private loadOrInit(): AdminStoreData {
    if (!fs.existsSync(DATA_DIR)) {
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      } catch (_) {}
    }

    if (fs.existsSync(STORE_FILE)) {
      try {
        const raw = fs.readFileSync(STORE_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (!parsed.leads || !Array.isArray(parsed.leads)) {
          parsed.leads = this.getSeedLeads();
          this.saveData(parsed);
        }
        if (!parsed.notifications || !Array.isArray(parsed.notifications)) {
          parsed.notifications = [];
        }
        if (!parsed.adminSessions || !Array.isArray(parsed.adminSessions)) {
          parsed.adminSessions = [];
        }
        let needsPersist = false;
        if (
          !parsed.pricingPackages ||
          !Array.isArray(parsed.pricingPackages) ||
          parsed.pricingPackages.length === 0 ||
          parsed.pricingVersion !== PRICING_DATA_VERSION
        ) {
          parsed.pricingPackages = this.cloneDefaultPricingPackages();
          parsed.digitalMarketingPackages = this.cloneDefaultDigitalMarketingPackages();
          parsed.pricingVersion = PRICING_DATA_VERSION;
          needsPersist = true;
        }
        if (
          !parsed.digitalMarketingPackages ||
          !Array.isArray(parsed.digitalMarketingPackages) ||
          parsed.digitalMarketingPackages.length === 0
        ) {
          parsed.digitalMarketingPackages = this.cloneDefaultDigitalMarketingPackages();
          needsPersist = true;
        }
        if (
          !parsed.serviceCatalog ||
          !Array.isArray(parsed.serviceCatalog) ||
          parsed.serviceCatalog.length === 0 ||
          parsed.serviceCatalogVersion !== SERVICE_CATALOG_VERSION
        ) {
          parsed.serviceCatalog = this.cloneDefaultServiceCatalog();
          parsed.serviceCatalogVersion = SERVICE_CATALOG_VERSION;
          needsPersist = true;
        }
        if (this.migrateLegacyDemoAssets(parsed)) {
          needsPersist = true;
        }
        if (this.ensureMarketingCollections(parsed)) {
          needsPersist = true;
        }
        if (this.ensureCommandCollections(parsed)) {
          needsPersist = true;
        }
        if (needsPersist) {
          this.saveData(parsed);
        }
        return parsed;
      } catch (err) {
        console.error('[AdminStore] Error reading store, re-initializing seed data:', err);
      }
    }

    const initial = this.getSeedData();
    this.saveData(initial);
    return initial;
  }

  private schedulePostgresFlush() {
    if (!pool || this.pgSaveInFlight) return;
    this.pgSaveInFlight = (async () => {
      try {
        while (this.pgSaveDirty) {
          this.pgSaveDirty = false;
          const needsNormalized = this.pgSaveNeedsNormalized;
          this.pgSaveNeedsNormalized = false;
          const snapshot = this.data;
          const updatedTs = await persistAdminStoreSnapshot(snapshot, {
            skipNormalizedSync: !needsNormalized,
          });
          if (updatedTs) {
            this.lastSyncTime = updatedTs;
          }
        }
      } catch (err: any) {
        console.error('[AdminStore] PostgreSQL persist error:', err?.message || err);
      } finally {
        this.pgSaveInFlight = null;
        if (this.pgSaveDirty) {
          this.schedulePostgresFlush();
        }
      }
    })();
  }

  private saveData(dataToSave?: AdminStoreData, options?: { skipNormalizedSync?: boolean }) {
    const target = dataToSave || this.data;
    try {
      fs.writeFileSync(STORE_FILE, JSON.stringify(target, null, 2), 'utf8');
    } catch (err) {
      // In serverless readonly environments (like Vercel AWS Lambda /var/task), local write might fail gracefully
      // PostgreSQL is the primary persistent storage in production
    }

    // Queue PostgreSQL persistence without ever dropping concurrent/back-to-back writes
    if (pool) {
      this.pgSaveDirty = true;
      if (!options?.skipNormalizedSync) {
        this.pgSaveNeedsNormalized = true;
      }
      this.schedulePostgresFlush();
    }
  }

  public logActivity(
    user: string,
    module: ActivityLog['module'],
    action: string,
    details: string,
    options?: { skipNormalizedSync?: boolean }
  ) {
    const entry: ActivityLog = {
      id: `LOG-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      user,
      module,
      action,
      details
    };
    this.data.activityLogs.unshift(entry);
    if (this.data.activityLogs.length > 200) {
      this.data.activityLogs = this.data.activityLogs.slice(0, 200);
    }
    const skipNormalized = options?.skipNormalizedSync ?? module === 'Auth';
    this.saveData(undefined, { skipNormalizedSync: skipNormalized });
    if (pool && skipNormalized) {
      pool
        .query(
          `INSERT INTO activity_logs (id, timestamp, "user", module, action, details)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO NOTHING`,
          [entry.id, entry.timestamp, entry.user, entry.module, entry.action, entry.details || null]
        )
        .catch(() => undefined);
    }
    return entry;
  }

  // ==========================================================================
  // DASHBOARD KPI & FOLLOW-UPS
  // ==========================================================================
  public getDashboardSummary() {
    const totalConsultations = this.data.consultations.length;
    const newConsultations = this.data.consultations.filter(c => c.status === 'Baru Masuk' || c.status === 'Ditinjau').length;
    const activeProjects = this.data.projects.filter(p => p.status !== 'Selesai').length;
    const pendingProposals = this.data.proposals.filter(p => p.status === 'Terkirim' || p.status === 'Revisi Klien').length;
    
    // Revenue calculations
    let totalRevenue = 0;
    let pendingInvoicesAmount = 0;
    let unpaidInvoices = 0;
    for (const inv of this.data.invoices) {
      if (inv.status === 'Lunas') {
        totalRevenue += inv.amount;
      } else if (inv.status === 'Menunggu Pembayaran' || inv.status === 'Jatuh Tempo') {
        pendingInvoicesAmount += inv.amount;
        unpaidInvoices += 1;
      }
    }

    const estimatedRevenue = this.data.proposals
      .filter(p => p.status === 'Disetujui' || p.status === 'Dikonversi ke Proyek' || p.status === 'Terkirim')
      .reduce((acc, p) => acc + (p.totalPrice || 0), 0);

    // Exclude canonical SAMPLE DATA (CONTOH) from all dashboard KPIs, conversion metrics & follow-up alerts
    const allLeads = (this.data.leads || []).filter((l) => !isSampleContohLead(l));
    const unfollowedStatuses = new Set(['New Lead', 'Uncontacted', 'Baru', 'Belum Dihubungi']);
    const unfollowedLeads = allLeads.filter(l => unfollowedStatuses.has(l.status)).length;
    const notifications = this.data.notifications || [];
    const unreadNotifications = notifications.filter(n => !n.read);

    // Follow-ups needed (urgent tasks, pending proposals, upcoming calendar)
    const followUps: Array<{ id: string; type: string; title: string; client: string; priority: string; url: string; time: string }> = [];

    // Follow up 0: Unfollowed New Leads
    for (const l of allLeads.filter(x => unfollowedStatuses.has(x.status)).slice(0, 3)) {
      followUps.push({
        id: l.id,
        type: 'Lead Baru',
        title: `Follow-up: ${l.serviceInterest || 'Konsultasi Digital'}`,
        client: `${l.name}${l.company ? ` (${l.company})` : ''}`,
        priority: 'Tinggi',
        url: `/admin/leads/${l.id}`,
        time: l.createdAt
      });
    }

    // Follow up 1: Baru Masuk Consultations
    for (const c of this.data.consultations.filter(x => x.status === 'Baru Masuk' || x.priority === 'Tinggi').slice(0, 3)) {
      followUps.push({
        id: c.id,
        type: 'Permintaan Konsultasi',
        title: `Tinjau & Hubungi: ${c.categoryName}`,
        client: `${c.name} (${c.company || 'Personal'})`,
        priority: c.priority,
        url: `/admin/consultations/${c.id}`,
        time: c.createdAt
      });
    }

    // Follow up 2: Pending Invoices
    for (const inv of this.data.invoices.filter(i => i.status === 'Menunggu Pembayaran').slice(0, 2)) {
      followUps.push({
        id: inv.id,
        type: 'Tagihan Pembayaran',
        title: `Menunggu Pembayaran: ${inv.title}`,
        client: inv.clientName,
        priority: 'Tinggi',
        url: `/admin/invoices/${inv.id}`,
        time: inv.dueDate
      });
    }

    // Follow up 3: Proposals awaiting decision
    for (const prop of this.data.proposals.filter(p => p.status === 'Terkirim').slice(0, 2)) {
      followUps.push({
        id: prop.id,
        type: 'Proposal Penawaran',
        title: `Menunggu Persetujuan Klien: ${prop.title}`,
        client: prop.clientCompany || prop.clientName,
        priority: 'Sedang',
        url: `/admin/proposals/${prop.id}`,
        time: prop.updatedAt
      });
    }

    const activeProjectsList = this.data.projects
      .filter(p => {
        const st = String(p.status);
        return st !== 'Selesai' && st !== 'Handover Selesai';
      })
      .slice(0, 5);

    const demoRegs = this.data.demoRegistrations || [];
    const pendingDemoRequests = demoRegs
      .filter(r => r.approvalStatus === 'Pending Approval' || r.approvalStatus === 'Under Review')
      .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime());

    const followUpStatuses = new Set([
      'New Lead',
      'New',
      'Uncontacted',
      'Baru',
      'Belum Dihubungi',
      'Follow-up Required',
      'Waiting for Response',
      'Follow-up Lagi',
    ]);
    const followUpLeads = allLeads
      .filter(l => followUpStatuses.has(l.status))
      .slice(0, 6);

    const pendingProposalsList = this.data.proposals
      .filter(p => p.status === 'Terkirim' || p.status === 'Revisi Klien')
      .slice(0, 5);

    const unpaidInvoicesList = this.data.invoices
      .filter(i => {
        const st = String(i.status);
        return st === 'Menunggu Pembayaran' || st === 'Terlambat' || st === 'Jatuh Tempo';
      })
      .sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')))
      .slice(0, 5);

    const upcomingEvents = (this.data.calendarEvents || []).slice(0, 5);

    const projectSummary = (p: any) => ({
      id: p.id,
      name: p.name,
      title: p.title || p.name,
      clientName: p.clientName,
      status: p.status,
      progress: p.progress,
      dueDate: p.dueDate,
      deadline: p.deadline,
    });
    const compactLeadSummary = (l: Lead) => ({
      id: l.id,
      name: l.name,
      company: l.company,
      email: l.email,
      whatsapp: l.whatsapp,
      phone: l.phone,
      status: l.status,
      source: l.source,
      serviceInterest: l.serviceInterest,
      requestType: l.requestType,
      demoId: l.demoId,
      demoName: l.demoName,
      demoSlug: l.demoSlug,
      demoRequestId: l.demoRequestId,
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
    });

    const compactFollowUpLeads = followUpLeads.map(compactLeadSummary);
    const compactRecentLeads = allLeads.slice(0, 6).map(compactLeadSummary);
    const compactActiveProjects = activeProjectsList.map(projectSummary);

    const nowMsDash = Date.now();
    const ownerCodesDash = this.data.ownerDemoCodes || [];
    let activeDemoCodes = 0;
    let expiredDemoCodes = 0;
    for (const c of ownerCodesDash) {
      if (c.status === 'REVOKED' || c.status === 'USED') continue;
      const maxHrs = c.demoRequestId || c.sourceType === 'manual_admin'
        ? DEMO_ACCESS_DURATION_HOURS
        : QUICK_DEMO_ACCESS_DURATION_HOURS;
      const createdMs = c.createdAt ? Date.parse(c.createdAt) : nowMsDash;
      const expMs = c.expiresAt
        ? Date.parse(c.expiresAt)
        : (Number.isFinite(createdMs) ? createdMs : nowMsDash) + maxHrs * 60 * 60 * 1000;
      if (Number.isFinite(expMs) && nowMsDash >= expMs) {
        expiredDemoCodes += 1;
      } else {
        activeDemoCodes += 1;
      }
    }

    return {
      kpi: {
        totalConsultations,
        newConsultations,
        activeProjects,
        pendingProposals,
        totalRevenue,
        collectedRevenue: totalRevenue,
        estimatedRevenue: estimatedRevenue || totalRevenue,
        unpaidInvoices,
        pendingInvoicesAmount,
        totalClients: this.data.clients.length,
        totalCustomers: this.data.clients.length,
        activeClients: this.data.clients.filter(c => c.type === 'Klien Aktif').length,
        totalLeads: allLeads.length,
        newLeads: unfollowedLeads,
        unfollowedLeads,
        followUpPending: allLeads.filter(l => followUpStatuses.has(l.status)).length,
        pendingDemoApprovals: pendingDemoRequests.length,
        activeDemoCodes,
        expiredDemoCodes,
        unreadNotifications: unreadNotifications.length
      },
      followUps,
      pendingDemoRequests: pendingDemoRequests.slice(0, 5).map(r => ({
        id: r.id,
        leadId: r.leadId,
        fullName: r.fullName,
        businessName: r.businessName,
        demoName: r.demoName,
        demoSlug: r.demoSlug,
        whatsapp: r.whatsapp,
        approvalStatus: r.approvalStatus,
        registeredAt: r.registeredAt,
      })),
      followUpLeads: compactFollowUpLeads,
      pendingProposalsList,
      unpaidInvoicesList: unpaidInvoicesList.map((i) => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        title: i.title,
        clientName: i.clientName,
        amount: i.amount,
        status: i.status,
        dueDate: i.dueDate,
      })),
      recentLeads: compactRecentLeads,
      recentActivity: this.data.activityLogs.slice(0, 8),
      recentConsultations: this.data.consultations.slice(0, 5),
      activeProjects: compactActiveProjects,
      activeProjectsList: compactActiveProjects,
      upcomingEvents,
      unreadNotifications: unreadNotifications.slice(0, 10)
    };
  }

  // ==========================================================================
  // ADMIN CREDENTIAL & INTERNAL NOTIFICATIONS
  // ==========================================================================
  public getAdminCredential(): StoredAdminCredential | null {
    return this.data.adminCredential || null;
  }

  public setAdminCredential(cred: StoredAdminCredential): void {
    this.data.adminCredential = cred;
    if (typeof cred.credentialVersion === 'number') {
      this.data.adminCredentialVersion = cred.credentialVersion;
    }
    this.saveData();
  }

  public getAdminCredentialVersion(): number {
    return (
      this.data.adminCredentialVersion ??
      this.data.adminCredential?.credentialVersion ??
      1
    );
  }

  public bumpAdminCredentialVersion(): number {
    const nextVersion = this.getAdminCredentialVersion() + 1;
    this.data.adminCredentialVersion = nextVersion;
    if (this.data.adminCredential) {
      this.data.adminCredential.credentialVersion = nextVersion;
      this.data.adminCredential.passwordUpdatedAt = new Date().toISOString();
    }
    this.saveData();
    return nextVersion;
  }

  public getAdminSigningSecret(): string | null {
    const existing = this.data.adminSigningSecret;
    return typeof existing === 'string' && existing.length >= 32 ? existing : null;
  }

  public setAdminSigningSecret(secret: string): void {
    this.data.adminSigningSecret = secret;
    this.saveData();
  }

  public getOrCreateAdminSigningSecret(): string {
    const existing = this.getAdminSigningSecret();
    if (existing) return existing;
    const generated = crypto.randomBytes(48).toString('hex');
    this.data.adminSigningSecret = generated;
    this.saveData();
    return generated;
  }

  public getConsumedRecoveryTokenHashes(): string[] {
    return Array.isArray(this.data.consumedRecoveryTokenHashes)
      ? this.data.consumedRecoveryTokenHashes
      : [];
  }

  public markRecoveryTokenHashConsumed(tokenHash: string): void {
    if (!tokenHash) return;
    const current = this.getConsumedRecoveryTokenHashes();
    if (!current.includes(tokenHash)) {
      this.data.consumedRecoveryTokenHashes = [tokenHash, ...current].slice(0, 50);
      this.saveData();
    }
  }

  public getClientTestCredential(): StoredAdminCredential | null {
    return this.data.clientTestCredential || null;
  }

  public setClientTestCredential(cred: StoredAdminCredential): void {
    this.data.clientTestCredential = cred;
    this.saveData();
  }

  public upsertAdminSession(session: StoredAdminSession): void {
    const existing = Array.isArray(this.data.adminSessions) ? this.data.adminSessions : [];
    const now = Date.now();
    // Prune sessions expired > 24h ago to keep store tidy
    const filtered = existing.filter((s) => {
      if (s.id === session.id || s.tokenHash === session.tokenHash) return false;
      const expMs = Date.parse(s.expiresAt);
      return Number.isFinite(expMs) && expMs > now - 24 * 60 * 60 * 1000;
    });
    this.data.adminSessions = [session, ...filtered].slice(0, 100);
    this.saveData();
  }

  public findAdminSessionByTokenHash(tokenHash: string): StoredAdminSession | null {
    const list = Array.isArray(this.data.adminSessions) ? this.data.adminSessions : [];
    return list.find((s) => s.tokenHash === tokenHash) || null;
  }

  public touchAdminSession(sessionId: string, lastActivityIso: string): void {
    const list = Array.isArray(this.data.adminSessions) ? this.data.adminSessions : [];
    const target = list.find((s) => s.id === sessionId);
    if (target) {
      target.lastActivityAt = lastActivityIso;
      this.saveData();
    }
  }

  public revokeAdminSessionByTokenHash(tokenHash: string, reason = 'logout'): void {
    const list = Array.isArray(this.data.adminSessions) ? this.data.adminSessions : [];
    const target = list.find((s) => s.tokenHash === tokenHash);
    if (target && !target.revokedAt) {
      target.revokedAt = new Date().toISOString();
      target.revokeReason = reason;
      this.saveData();
    }
  }

  public revokeAllAdminSessions(reason = 'password_reset'): void {
    const list = Array.isArray(this.data.adminSessions) ? this.data.adminSessions : [];
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const s of list) {
      if (!s.revokedAt) {
        s.revokedAt = nowIso;
        s.revokeReason = reason;
        changed = true;
      }
    }
    if (changed) {
      this.saveData();
    }
  }

  public upsertPortalSession(session: StoredPortalSession): void {
    const existing = Array.isArray(this.data.portalSessions) ? this.data.portalSessions : [];
    const now = Date.now();
    const filtered = existing.filter((s) => {
      if (s.id === session.id || s.tokenHash === session.tokenHash) return false;
      const expMs = Date.parse(s.expiresAt);
      return Number.isFinite(expMs) && expMs > now - 24 * 60 * 60 * 1000;
    });
    this.data.portalSessions = [session, ...filtered].slice(0, 500);
    this.saveData();
  }

  public findPortalSessionByTokenHash(tokenHash: string): StoredPortalSession | null {
    const list = Array.isArray(this.data.portalSessions) ? this.data.portalSessions : [];
    return list.find((s) => s.tokenHash === tokenHash) || null;
  }

  public touchPortalSession(sessionId: string, lastActivityIso: string): void {
    const list = Array.isArray(this.data.portalSessions) ? this.data.portalSessions : [];
    const target = list.find((s) => s.id === sessionId);
    if (target) {
      target.lastActivityAt = lastActivityIso;
      this.saveData();
    }
  }

  public revokePortalSessionByTokenHash(tokenHash: string, reason = 'logout'): void {
    const list = Array.isArray(this.data.portalSessions) ? this.data.portalSessions : [];
    const target = list.find((s) => s.tokenHash === tokenHash);
    if (target && !target.revokedAt) {
      target.revokedAt = new Date().toISOString();
      target.revokeReason = reason;
      this.saveData();
    }
  }

  public revokeAllPortalSessionsForClient(clientId: string, reason = 'access_revoked'): void {
    const list = Array.isArray(this.data.portalSessions) ? this.data.portalSessions : [];
    const nowIso = new Date().toISOString();
    let changed = false;
    for (const s of list) {
      if (s.clientId === clientId && !s.revokedAt) {
        s.revokedAt = nowIso;
        s.revokeReason = reason;
        changed = true;
      }
    }
    if (changed) {
      this.saveData();
    }
  }

  public getNotifications(limit = 30): AdminNotification[] {
    if (!this.data.notifications) this.data.notifications = [];
    return this.data.notifications.slice(0, limit);
  }

  private getUniqueDemoPendingNotifications(): AdminNotification[] {
    if (!this.data.notifications) this.data.notifications = [];
    const seen = new Set<string>();
    const result: AdminNotification[] = [];
    for (const n of this.data.notifications) {
      if (n.type !== 'demo_pending_approval') continue;
      const key = n.requestId ? `req:${n.requestId}` : `id:${n.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(n);
    }
    return result;
  }

  public getDemoOnlyNotifications(limit = 50): AdminNotification[] {
    return this.getUniqueDemoPendingNotifications().slice(0, limit);
  }

  public getDemoOnlyUnreadCount(): number {
    return this.getUniqueDemoPendingNotifications().filter((n) => !n.read).length;
  }

  public hasDemoNotification(id: string): boolean {
    if (!this.data.notifications) return false;
    return this.data.notifications.some(
      (n) => n.type === 'demo_pending_approval' && n.id === id
    );
  }

  public markDemoNotificationsRead(id?: string): number {
    if (!this.data.notifications) return 0;
    const targetRequestId = id
      ? this.data.notifications.find(
          (n) => n.type === 'demo_pending_approval' && n.id === id
        )?.requestId
      : undefined;
    let count = 0;
    for (const n of this.data.notifications) {
      if (n.type !== 'demo_pending_approval') continue;
      if (id && n.id !== id && !(targetRequestId && n.requestId === targetRequestId)) continue;
      if (!n.read) {
        n.read = true;
        count++;
      }
    }
    if (count > 0) this.saveData();
    return count;
  }

  public createNotification(payload: Omit<AdminNotification, 'id' | 'read' | 'createdAt'>): AdminNotification {
    if (!this.data.notifications) this.data.notifications = [];
    if (payload.type === 'demo_pending_approval' && payload.requestId) {
      const existing = this.data.notifications.find(
        (n) => n.type === 'demo_pending_approval' && n.requestId === payload.requestId
      );
      if (existing) {
        return existing;
      }
    }
    const notif: AdminNotification = {
      id: `NTF-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      ...payload,
      read: false,
      createdAt: new Date().toISOString()
    };
    this.data.notifications.unshift(notif);
    if (this.data.notifications.length > 100) {
      this.data.notifications = this.data.notifications.slice(0, 100);
    }
    return notif;
  }

  public markNotificationRead(id: string): boolean {
    if (!this.data.notifications) return false;
    const item = this.data.notifications.find(n => n.id === id);
    if (!item) return false;
    item.read = true;
    this.saveData();
    return true;
  }

  public markAllNotificationsRead(): number {
    if (!this.data.notifications) return 0;
    let count = 0;
    for (const n of this.data.notifications) {
      if (!n.read) {
        n.read = true;
        count++;
      }
    }
    if (count > 0) this.saveData();
    return count;
  }

  // ==========================================================================
  // LEADS MANAGEMENT CRUD, FOLLOW-UP & ANALYTICS
  // ==========================================================================
  private generateLeadActivityId(): string {
    return `LACT-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  }

  public async reconcileLeadsFromPostgres(force = false): Promise<void> {
    if (!pool) return;
    const now = Date.now();
    // 10s TTL coalesce avoids repeated full-table leads + lead_activities scans
    // on rapid or concurrent Admin reads against Neon serverless pools (max: 3).
    if (!force && this.lastLeadsReconcileAt > 0 && now - this.lastLeadsReconcileAt < 10_000) {
      return;
    }
    if (!force && this.leadsReconcileInFlight) {
      return this.leadsReconcileInFlight;
    }

    const run = (async () => {
      try {
        const pgLeads = await fetchLeadsAndActivitiesFromPostgres();
        if (!pgLeads || !Array.isArray(pgLeads.leads)) return;
        if (!this.data.leads) this.data.leads = [];

        const existingMap = new Map(this.data.leads.map((l) => [l.id, l]));
        for (const pgLead of pgLeads.leads) {
          const local = existingMap.get(pgLead.id);
          if (!local) {
            this.data.leads.push(pgLead);
          } else {
            const pgUpdated = new Date(pgLead.updatedAt || pgLead.createdAt || 0).getTime();
            const localUpdated = new Date(local.updatedAt || local.createdAt || 0).getTime();
            if (pgUpdated >= localUpdated) {
              const preservedDemo = {
                demoId: local.demoId,
                demoName: local.demoName,
                demoSlug: local.demoSlug,
                demoUrl: local.demoUrl,
                registrationDate: local.registrationDate,
                registrationTime: local.registrationTime,
                accessStatus: local.accessStatus,
                demoAccessHistory: local.demoAccessHistory,
              };
              Object.assign(local, pgLead);
              for (const [k, v] of Object.entries(preservedDemo)) {
                if (v !== undefined && (local as any)[k] === undefined) {
                  (local as any)[k] = v;
                }
              }
            } else if (
              pgLeads.activitiesByLeadId[pgLead.id] &&
              pgLeads.activitiesByLeadId[pgLead.id].length > (local.activities?.length || 0)
            ) {
              local.activities = pgLeads.activitiesByLeadId[pgLead.id];
            }
          }
        }
        this.data.leads.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.lastLeadsReconcileAt = Date.now();
      } finally {
        if (this.leadsReconcileInFlight === run) {
          this.leadsReconcileInFlight = null;
        }
      }
    })();

    if (!force) {
      this.leadsReconcileInFlight = run;
    }
    await run;
  }

  public reloadFromLocalDisk(): void {
    if (!fs.existsSync(STORE_FILE)) return;
    try {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.leads)) {
        this.data = parsed;
      }
    } catch (_) {}
  }

  /**
   * Removes exact cleaned IDs across CRM Leads & Demo collections in memory and ensures
   * the single canonical CONTOH sample lead is synced without duplicating.
   */
  public applyCleanupResultToMemory(payload: {
    deletedLeadIds?: string[];
    deletedDemoRegistrationIds?: string[];
    deletedDemoSessionIds?: string[];
    deletedDemoCodeIds?: string[];
    deletedOwnerDemoCodeIds?: string[];
    sampleLead?: Lead | null;
  }): void {
    const leadIdSet = new Set((payload.deletedLeadIds || []).map(String));
    if (leadIdSet.size > 0) {
      this.data.leads = (this.data.leads || []).filter((l) => !leadIdSet.has(String(l.id)));
      if (Array.isArray(this.data.notifications)) {
        this.data.notifications = this.data.notifications.map((n) =>
          n && n.leadId && leadIdSet.has(String(n.leadId)) ? { ...n, leadId: undefined } : n
        );
      }
    }

    const regIdSet = new Set((payload.deletedDemoRegistrationIds || []).map(String));
    if (regIdSet.size > 0 && Array.isArray(this.data.demoRegistrations)) {
      this.data.demoRegistrations = this.data.demoRegistrations.filter(
        (r) => !regIdSet.has(String(r.id))
      );
    }

    const sessIdSet = new Set((payload.deletedDemoSessionIds || []).map(String));
    if (sessIdSet.size > 0 && Array.isArray(this.data.demoAccessSessions)) {
      this.data.demoAccessSessions = this.data.demoAccessSessions.filter(
        (s) => !sessIdSet.has(String(s.id))
      );
    }

    const codeIdSet = new Set((payload.deletedDemoCodeIds || []).map(String));
    if (codeIdSet.size > 0 && Array.isArray(this.data.demoAccessCodes)) {
      this.data.demoAccessCodes = this.data.demoAccessCodes.filter(
        (c) => !codeIdSet.has(String(c.id))
      );
    }

    const ownerCodeIdSet = new Set((payload.deletedOwnerDemoCodeIds || []).map(String));
    if (ownerCodeIdSet.size > 0 && Array.isArray(this.data.ownerDemoCodes)) {
      this.data.ownerDemoCodes = this.data.ownerDemoCodes.filter(
        (c) => !ownerCodeIdSet.has(String(c.id))
      );
    }

    if (payload.sampleLead) {
      const nonSample = (this.data.leads || []).filter(
        (l) => !isSampleContohLead(l) && l.id !== SAMPLE_CONTOH_LEAD_ID
      );
      this.data.leads = [...nonSample, payload.sampleLead || createCanonicalContohLead()];
    }
  }

  public purgeLeadsFromMemoryByIds(ids: string[]): number {
    if (!Array.isArray(ids) || ids.length === 0) return 0;
    const before = Array.isArray(this.data.leads) ? this.data.leads.length : 0;
    this.applyCleanupResultToMemory({ deletedLeadIds: ids });
    return before - (this.data.leads?.length || 0);
  }

  public getAllLeads(query?: {
    status?: string;
    search?: string;
    marketing?: string;
    source?: string;
    service?: string;
    dateFrom?: string;
    dateTo?: string;
    formType?: string;
  }): Lead[] {
    let list = [...(this.data.leads || [])];
    if (query?.status && query.status !== 'Semua' && query.status !== 'all') {
      list = list.filter((l) => l.status === query.status);
    }
    if (query?.marketing && query.marketing !== 'Semua' && query.marketing !== 'all') {
      list = list.filter((l) => l.assignedMarketing === query.marketing);
    }
    if (query?.source && query.source !== 'Semua' && query.source !== 'all') {
      list = list.filter((l) => l.source === query.source);
    }
    if (query?.service && query.service !== 'Semua' && query.service !== 'all') {
      list = list.filter((l) => l.serviceInterest === query.service);
    }
    if (query?.formType && query.formType !== 'Semua' && query.formType !== 'all') {
      list = list.filter((l) => l.formType === query.formType);
    }
    if (query?.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom.trim())) {
      const fromMs = new Date(`${query.dateFrom.trim()}T00:00:00.000Z`).getTime();
      if (!Number.isNaN(fromMs)) {
        list = list.filter((l) => {
          const ts = new Date(l.createdAt).getTime();
          return !Number.isNaN(ts) && ts >= fromMs;
        });
      }
    }
    if (query?.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo.trim())) {
      const toMs = new Date(`${query.dateTo.trim()}T23:59:59.999Z`).getTime();
      if (!Number.isNaN(toMs)) {
        list = list.filter((l) => {
          const ts = new Date(l.createdAt).getTime();
          return !Number.isNaN(ts) && ts <= toMs;
        });
      }
    }
    if (query?.search && query.search.trim()) {
      const q = query.search.toLowerCase().trim();
      const qDigits = q.replace(/\D/g, '');
      const qCanonical = qDigits.startsWith('0') ? `62${qDigits.slice(1)}` : qDigits;
      list = list.filter((l) => {
        const waDigits = (l.whatsapp || '').replace(/\D/g, '');
        const waCanonical = waDigits.startsWith('0') ? `62${waDigits.slice(1)}` : waDigits;
        const phoneDigits = (l.phone || '').replace(/\D/g, '');
        const phoneCanonical = phoneDigits.startsWith('0') ? `62${phoneDigits.slice(1)}` : phoneDigits;
        return (
          l.name.toLowerCase().includes(q) ||
          (l.company && l.company.toLowerCase().includes(q)) ||
          (l.whatsapp && l.whatsapp.toLowerCase().includes(q)) ||
          (qDigits.length >= 4 &&
            (waDigits.includes(qDigits) ||
              waCanonical.includes(qCanonical) ||
              phoneDigits.includes(qDigits) ||
              phoneCanonical.includes(qCanonical))) ||
          (l.phone && l.phone.toLowerCase().includes(q)) ||
          (l.email && l.email.toLowerCase().includes(q)) ||
          (l.address && l.address.toLowerCase().includes(q)) ||
          (l.serviceInterest && l.serviceInterest.toLowerCase().includes(q)) ||
          (l.industry && l.industry.toLowerCase().includes(q)) ||
          (l.interestSource && l.interestSource.toLowerCase().includes(q)) ||
          (l.sourcePage && l.sourcePage.toLowerCase().includes(q)) ||
          l.id.toLowerCase().includes(q)
        );
      });
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getLeadFilterOptions(): { sources: string[]; services: string[]; statuses: string[] } {
    const leads = this.data.leads || [];
    const sources = new Set<string>([
      'Website Demo Request',
      'Website Demo Registration',
      'Consultation',
      'Quote Request',
      'Contact Form',
      'Digital Marketing & SEO',
      'Homepage',
      'Services',
      'Pricing',
      'Portfolio',
      'Demo Showcase',
      'Direct Traffic',
      'Google Ads',
      'Organic Search',
      'Referral',
      'Manual',
      'Other',
    ]);
    const services = new Set<string>([
      'Website Company Profile',
      'Custom Website / Web Application',
      'E-commerce Website',
      'Mobile Application Development',
      'Sistem Informasi / Dashboard',
      'Digital Marketing',
      'SEO Optimization',
      'Website Redesign',
      'Website Development',
    ]);
    const statuses = new Set<string>([
      'New Lead',
      'Contacted',
      'Follow-up',
      'Negotiation',
      'Won',
      'Lost',
    ]);
    for (const l of leads) {
      if (l.source) sources.add(l.source);
      if (l.serviceInterest) services.add(l.serviceInterest);
      if (l.status) statuses.add(l.status);
    }
    return {
      sources: Array.from(sources),
      services: Array.from(services),
      statuses: Array.from(statuses),
    };
  }

  public getLeadById(id: string): Lead | undefined {
    return (this.data.leads || []).find((l) => l.id === id);
  }

  public findLeadBySubmissionId(submissionId: string): Lead | undefined {
    if (!submissionId) return undefined;
    return (this.data.leads || []).find((l) => l.submissionId && l.submissionId === submissionId);
  }

  public createLead(
    payload: Partial<Lead>,
    actor = 'Website',
    options?: { deferPersist?: boolean }
  ): Lead {
    if (!this.data.leads) this.data.leads = [];
    const existingNums = this.data.leads.map((l) => {
      const m = l.id.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    });
    const nextNum = Math.max(this.data.leads.length, ...existingNums) + 1;
    const id = `LEAD-${new Date().getFullYear()}-${String(nextNum).padStart(3, '0')}`;
    const now = new Date().toISOString();

    const communicationConsent =
      payload.communicationConsent !== undefined
        ? Boolean(payload.communicationConsent)
        : payload.consentGiven !== false;
    const marketingConsent = Boolean(payload.marketingConsent);
    const resolvedSourcePage = (payload.sourcePage || payload.landingPage || '').trim();

    // Server-side referral attribution resolution (never trusts arbitrary marketingId if invalid)
    let resolvedAttr: {
      marketingId: string;
      referralCode: string;
      referralSource: ReferralAttributionSource;
      referralAttributedAt: string;
      marketingName: string;
    } | null = null;
    if (payload.referralCode && payload.referralCode.trim()) {
      const mkt = this.resolveMarketingByReferralCode(payload.referralCode, true);
      if (mkt) {
        resolvedAttr = {
          marketingId: mkt.id,
          referralCode: mkt.referralCode,
          referralSource: payload.referralSource || 'referral_link',
          referralAttributedAt: payload.referralAttributedAt || now,
          marketingName: mkt.name,
        };
      }
    } else if (payload.marketingId) {
      const mkt = this.getMarketingAccountById(payload.marketingId);
      if (mkt && mkt.status === 'active') {
        resolvedAttr = {
          marketingId: mkt.id,
          referralCode: mkt.referralCode,
          referralSource: payload.referralSource || 'admin_assigned',
          referralAttributedAt: payload.referralAttributedAt || now,
          marketingName: mkt.name,
        };
      }
    }

    const assignedMarketingName =
      payload.assignedMarketing && payload.assignedMarketing !== 'Belum Ditugaskan'
        ? payload.assignedMarketing
        : resolvedAttr
          ? resolvedAttr.marketingName
          : 'Belum Ditugaskan';

    const lead: Lead = {
      id,
      name: (payload.name || '').trim(),
      company: (payload.company || '').trim(),
      industry: (payload.industry || '').trim(),
      serviceInterest: (payload.serviceInterest || '').trim(),
      requestType: (payload.requestType || '').trim(),
      description: (payload.description || '').trim(),
      email: (payload.email || '').trim(),
      whatsapp: (payload.whatsapp || '').trim(),
      phone: (payload.phone || '').trim(),
      address: (payload.address || '').trim(),
      budget: (payload.budget || '').trim(),
      timeline: (payload.timeline || '').trim(),
      followUpPreference: (payload.followUpPreference || '').trim(),
      source: (payload.source as LeadSourceCategory) || 'Direct Traffic',
      sourcePage: resolvedSourcePage,
      formType: (payload.formType as LeadFormType) || undefined,
      interestSource: (payload.interestSource || '').trim(),
      utm: payload.utm || {},
      landingPage: (payload.landingPage || resolvedSourcePage || '').trim(),
      referrer: (payload.referrer || '').trim(),
      status: (payload.status as LeadStatus) || 'New Lead',
      assignedMarketing: assignedMarketingName,
      marketingId: resolvedAttr?.marketingId,
      referralCode: resolvedAttr?.referralCode,
      referralSource: resolvedAttr?.referralSource,
      referralAttributedAt: resolvedAttr?.referralAttributedAt,
      nextFollowUpDate: payload.nextFollowUpDate || '',
      nextFollowUpTime: payload.nextFollowUpTime || '',
      notes: payload.notes || [],
      activities: [
        {
          id: this.generateLeadActivityId(),
          leadId: id,
          activityType: 'created',
          channel: 'Website',
          date: now,
          user: actor,
          action: 'New Lead Masuk',
          note: `Lead diterima dari sumber "${payload.source || 'Direct Traffic'}"${resolvedSourcePage ? ` (${resolvedSourcePage})` : ''}${payload.serviceInterest ? ` • Layanan: ${payload.serviceInterest}` : ''}${payload.interestSource ? ` • Ketertarikan: ${payload.interestSource}` : ''}${resolvedAttr ? ` • Referral: ${resolvedAttr.referralCode} (${resolvedAttr.marketingName})` : ''}`,
        },
      ],
      followUpHistory: payload.followUpHistory || [],
      consentGiven: communicationConsent,
      communicationConsent,
      communicationConsentAt: communicationConsent ? (payload.communicationConsentAt || now) : undefined,
      marketingConsent,
      marketingConsentAt: marketingConsent ? (payload.marketingConsentAt || now) : undefined,
      submissionId: payload.submissionId || undefined,
      consultationId: payload.consultationId,
      clientId: payload.clientId,
      website: (payload.website || '').trim() || undefined,
      demoId: payload.demoId,
      demoName: payload.demoName,
      demoSlug: payload.demoSlug,
      demoUrl: payload.demoUrl,
      registrationDate: payload.registrationDate,
      registrationTime: payload.registrationTime,
      accessStatus: payload.accessStatus,
      demoAccessHistory: payload.demoAccessHistory,
      createdAt: now,
      updatedAt: now,
    };

    this.data.leads.unshift(lead);

    if (resolvedAttr && payload.formType !== 'private_demo_registration') {
      this.recordMarketingReferralEvent({
        marketingId: resolvedAttr.marketingId,
        referralCode: resolvedAttr.referralCode,
        eventType: resolvedAttr.referralSource === 'manual_input' ? 'manual_entry' : 'lead_submit',
        leadId: lead.id,
        sourcePage: resolvedSourcePage || undefined,
        landingPage: lead.landingPage || undefined,
      });
    }

    // Create internal admin notification (skip for private demo registrations, which emit a single demo_pending_approval alert)
    const notif =
      payload.formType === 'private_demo_registration'
        ? undefined
        : this.createNotification({
            type: 'new_lead',
            title: `New Lead: ${lead.name}${lead.company ? ` (${lead.company})` : ''}`,
            message: `${lead.requestType || 'Permintaan baru'} untuk ${lead.serviceInterest || 'Solusi Digital'} via ${lead.source}.`,
            leadId: lead.id,
            leadName: lead.name,
            serviceInterest: lead.serviceInterest || 'Umum',
            leadSource: lead.source,
          });

    const actLog: ActivityLog = {
      id: `LOG-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      user: actor,
      module: 'Lead',
      action: 'New Lead Masuk',
      details: `${lead.id} - ${lead.name}${lead.company ? ` (${lead.company})` : ''} • Layanan: ${lead.serviceInterest || '-'} • Sumber: ${lead.source}`,
    };
    this.data.activityLogs.unshift(actLog);
    if (this.data.activityLogs.length > 200) {
      this.data.activityLogs = this.data.activityLogs.slice(0, 200);
    }

    // Persist locally and transactionally to PostgreSQL (unless caller defers persistence to batch related records)
    if (!options?.deferPersist) {
      try {
        fs.writeFileSync(STORE_FILE, JSON.stringify(this.data, null, 2), 'utf8');
      } catch (_) {}

      if (pool) {
        persistLeadTransaction(lead, notif, actLog, this.data).catch((err) => {
          console.error('[AdminStore] persistLeadTransaction async error:', err?.message);
          this.saveData();
        });
      }
    }

    return lead;
  }

  public updateLead(id: string, payload: Partial<Lead>, actor = 'Admin'): Lead | undefined {
    const lead = this.getLeadById(id);
    if (!lead) return undefined;

    const prevStatus = lead.status;
    const prevMarketing = lead.assignedMarketing;
    const prevFollowUp = lead.nextFollowUpDate;
    const prevDemoName = lead.demoName || '';
    const prevDemoSlug = lead.demoSlug || '';
    const trackedFields: Array<{ key: keyof Lead; label: string }> = [
      { key: 'name', label: 'Nama' },
      { key: 'email', label: 'Email' },
      { key: 'whatsapp', label: 'WhatsApp' },
      { key: 'phone', label: 'Telepon' },
      { key: 'company', label: 'Perusahaan' },
      { key: 'industry', label: 'Kategori Bisnis' },
      { key: 'serviceInterest', label: 'Layanan' },
      { key: 'demoName', label: 'Kategori Demo' },
      { key: 'demoSlug', label: 'Slug Demo' },
      { key: 'requestType', label: 'Jenis Permintaan' },
      { key: 'budget', label: 'Anggaran' },
      { key: 'timeline', label: 'Timeline' },
      { key: 'source', label: 'Sumber' },
      { key: 'sourcePage', label: 'Halaman Asal' },
      { key: 'description', label: 'Kebutuhan/Pesan' },
    ];
    const changedFieldLabels: string[] = [];
    for (const f of trackedFields) {
      if (payload[f.key] !== undefined && String(payload[f.key] ?? '').trim() !== String(lead[f.key] ?? '').trim()) {
        changedFieldLabels.push(f.label);
      }
    }

    const now = new Date().toISOString();

    // Prevent arbitrary overwrite of immutable identifiers, consent audit logs, or original customer demo history
    const safeUpdates: Partial<Lead> = { ...payload };
    delete (safeUpdates as any).id;
    delete (safeUpdates as any).createdAt;
    delete (safeUpdates as any).activities;
    delete (safeUpdates as any).notes;
    delete (safeUpdates as any).followUpHistory;
    delete (safeUpdates as any).demoAccessHistory;

    Object.assign(lead, {
      ...safeUpdates,
      updatedAt: now,
    });

    const newDemoName = lead.demoName || '';
    const newDemoSlug = lead.demoSlug || '';
    if (
      (payload.demoName !== undefined && newDemoName.trim() !== prevDemoName.trim()) ||
      (payload.demoSlug !== undefined && newDemoSlug.trim() !== prevDemoSlug.trim())
    ) {
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'update',
        channel: 'Admin CRM',
        date: now,
        user: actor,
        action: 'Perubahan Kategori Demo (Manual)',
        note: `Kategori demo diubah secara manual dari "${prevDemoName || '-'}${prevDemoSlug ? ` (${prevDemoSlug})` : ''}" menjadi "${newDemoName || '-'}${newDemoSlug ? ` (${newDemoSlug})` : ''}". Riwayat permintaan asli customer tetap dipertahankan.`,
      });
    }

    if (payload.status && payload.status !== prevStatus) {
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'status_change',
        date: now,
        user: actor,
        action: 'Perubahan Status',
        note: `Status diubah dari "${prevStatus}" menjadi "${payload.status}"`,
      });
      this.logActivity(actor, 'Lead', 'Perubahan Status Lead', `${lead.id} (${lead.name}): ${prevStatus} -> ${payload.status}`);
    }

    if (payload.assignedMarketing && payload.assignedMarketing !== prevMarketing) {
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'update',
        date: now,
        user: actor,
        action: 'Penugasan PIC',
        note: `PIC dialihkan ke ${payload.assignedMarketing}`,
      });
      this.logActivity(actor, 'Lead', 'Penugasan PIC Lead', `${lead.id} (${lead.name}): Ditugaskan ke ${payload.assignedMarketing}`);
    }

    if (payload.nextFollowUpDate !== undefined && payload.nextFollowUpDate !== prevFollowUp) {
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'follow_up',
        channel: 'Schedule',
        date: now,
        user: actor,
        action: 'Jadwal Follow-up',
        note: payload.nextFollowUpDate
          ? `Dijadwalkan follow-up pada ${payload.nextFollowUpDate}${payload.nextFollowUpTime ? ` pukul ${payload.nextFollowUpTime}` : ''}`
          : 'Jadwal follow-up dihapus',
      });
      this.logActivity(actor, 'Lead', 'Jadwal Follow-up', `${lead.id} (${lead.name}): ${payload.nextFollowUpDate || 'Dihapus'}`);
    }

    if (changedFieldLabels.length > 0) {
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'update',
        date: now,
        user: actor,
        action: 'Pembaruan Informasi Lead',
        note: `Informasi diperbarui: ${changedFieldLabels.join(', ')}`,
      });
      this.logActivity(actor, 'Lead', 'Edit Informasi Lead', `${lead.id} (${lead.name}): ${changedFieldLabels.join(', ')}`);
    }

    this.saveData();
    if (pool) {
      upsertLeadAndActivitiesInPostgres(lead).catch(() => {});
    }
    return lead;
  }

  public addLeadNote(id: string, notePayload: { author: string; type: LeadNote['type']; content: string }): LeadNote | undefined {
    const lead = this.getLeadById(id);
    if (!lead) return undefined;

    const now = new Date().toISOString();
    const noteItem: LeadNote = {
      id: `NOTE-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      date: now,
      author: notePayload.author || 'Marketing',
      type: notePayload.type || 'Catatan',
      content: notePayload.content.trim(),
    };

    if (!lead.notes) lead.notes = [];
    lead.notes.unshift(noteItem);
    lead.updatedAt = now;

    lead.activities.unshift({
      id: this.generateLeadActivityId(),
      leadId: lead.id,
      activityType: 'note',
      channel: noteItem.type,
      date: now,
      user: noteItem.author,
      action: `Catatan Follow-up (${noteItem.type})`,
      note: noteItem.content.slice(0, 240) + (noteItem.content.length > 240 ? '...' : ''),
    });

    this.saveData();
    if (pool) {
      upsertLeadAndActivitiesInPostgres(lead).catch(() => {});
    }
    this.logActivity(noteItem.author, 'Lead', `Catatan ${noteItem.type}`, `${lead.id} (${lead.name}): ${noteItem.content.slice(0, 60)}`);
    return noteItem;
  }

  public addLeadActivity(
    id: string,
    payload: {
      user: string;
      action: string;
      note?: string;
      activityType?: LeadActivity['activityType'];
      channel?: string;
      metadata?: Record<string, unknown>;
    }
  ): LeadActivity | undefined {
    const lead = this.getLeadById(id);
    if (!lead) return undefined;
    const now = new Date().toISOString();
    const entry: LeadActivity = {
      id: this.generateLeadActivityId(),
      leadId: lead.id,
      activityType: payload.activityType || 'activity',
      channel: payload.channel,
      date: now,
      user: payload.user || 'Admin',
      action: payload.action.trim(),
      note: payload.note?.trim() || undefined,
      metadata: payload.metadata,
    };
    if (!Array.isArray(lead.activities)) lead.activities = [];
    lead.activities.unshift(entry);
    lead.updatedAt = now;
    this.saveData();
    if (pool) {
      upsertLeadAndActivitiesInPostgres(lead).catch(() => {});
    }
    this.logActivity(entry.user, 'Lead', entry.action, `${lead.id} (${lead.name})${entry.note ? `: ${entry.note.slice(0, 80)}` : ''}`);
    return entry;
  }

  public addLeadFollowUp(id: string, record: LeadFollowUpRecord, autoMarkContacted = false): LeadFollowUpRecord | undefined {
    const lead = this.getLeadById(id);
    if (!lead) return undefined;

    const now = new Date().toISOString();
    if (!lead.followUpHistory) lead.followUpHistory = [];
    lead.followUpHistory.unshift(record);
    lead.updatedAt = now;

    if (autoMarkContacted && (lead.status === 'New Lead' || lead.status === 'Uncontacted' || lead.status === 'Baru' || lead.status === 'Belum Dihubungi')) {
      const prevStatus = lead.status;
      lead.status = 'Contacted';
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'status_change',
        channel: record.channel,
        date: now,
        user: record.author,
        action: 'Perubahan Status Otomatis',
        note: `Status diubah dari "${prevStatus}" menjadi "Contacted" setelah follow-up ${record.channel}`,
      });
    }

    lead.activities.unshift({
      id: this.generateLeadActivityId(),
      leadId: lead.id,
      activityType: 'follow_up',
      channel: record.channel,
      date: now,
      user: record.author,
      action: `Follow-up ${record.channel} (${record.status})`,
      note: record.subject
        ? `${record.subject} -> ${record.recipient}`
        : `${record.recipient}: ${record.message.slice(0, 90)}${record.message.length > 90 ? '...' : ''}`,
    });

    this.saveData();
    if (pool) {
      upsertLeadAndActivitiesInPostgres(lead).catch(() => {});
    }
    this.logActivity(record.author, 'Lead', `Follow-up ${record.channel}`, `${lead.id} (${lead.name}) -> ${record.recipient} [${record.status}]`);
    return record;
  }

  public convertLeadToConsultation(leadId: string, actor = 'Admin'): { lead: Lead; consultation: Consultation; alreadyConverted: boolean } {
    const lead = this.getLeadById(leadId);
    if (!lead) {
      throw new Error('Data Lead tidak ditemukan');
    }

    // Cegah duplikasi jika sudah pernah dikonversi
    if (lead.consultationId) {
      const existing = this.getConsultationById(lead.consultationId);
      if (existing) {
        return { lead, consultation: existing, alreadyConverted: true };
      }
    }

    // Buat konsultasi baru secara seamless dengan menjaga atribusi referral
    const consultation = this.createConsultation({
      name: lead.name,
      email: lead.email || 'belum-diisi@domain.id',
      phone: lead.whatsapp || lead.phone || '-',
      company: lead.company || lead.address || '',
      category: 'webapp',
      categoryName: lead.serviceInterest || 'Aplikasi Bisnis & Rekayasa Sistem',
      budget: lead.budget || '15-30',
      budgetRange: lead.budget || 'Rp 15.000.000 – Rp 30.000.000',
      message: lead.description
        ? `${lead.description} (Sumber Lead: ${lead.source}${lead.interestSource ? ` • ${lead.interestSource}` : ''})`
        : `Lead dikonversi dari CRM Leads (${lead.source}). Alamat/Domisili: ${lead.address || '-'}. No WA: ${lead.whatsapp}`,
      priority: 'Tinggi',
      status: 'Baru Masuk',
      assignedTo: lead.assignedMarketing && lead.assignedMarketing !== 'Belum Ditugaskan' ? lead.assignedMarketing : 'Aditya Pratama (Technical Lead)',
      leadId: lead.id,
      marketingId: lead.marketingId,
      referralCode: lead.referralCode,
      referralSource: lead.referralSource,
      referralAttributedAt: lead.referralAttributedAt,
    }, actor);

    const legacyStatuses = new Set(['Baru', 'Belum Dihubungi', 'Sudah Dihubungi', 'Tertarik', 'Follow-up Lagi', 'Tidak Tertarik', 'Menjadi Klien']);
    lead.consultationId = consultation.id;
    lead.status = legacyStatuses.has(lead.status) ? 'Tertarik' : 'Consultation Scheduled';
    lead.updatedAt = new Date().toISOString();
    lead.activities.unshift({
      id: this.generateLeadActivityId(),
      leadId: lead.id,
      activityType: 'conversion',
      date: new Date().toISOString(),
      user: actor,
      action: 'Konversi ke Konsultasi',
      note: `Berhasil diteruskan ke alur konsultasi resmi: ${consultation.id}`,
    });

    this.saveData();
    if (pool) {
      upsertLeadAndActivitiesInPostgres(lead).catch(() => {});
    }
    this.logActivity(actor, 'Lead', 'Konversi Lead ke Konsultasi', `${lead.name} diteruskan ke Konsultasi ${consultation.id}`);
    return { lead, consultation, alreadyConverted: false };
  }

  public deleteLead(id: string, actor = 'Admin'): boolean {
    if (!this.data.leads) return false;
    const idx = this.data.leads.findIndex((l) => l.id === id);
    if (idx === -1) return false;

    const removed = this.data.leads.splice(idx, 1)[0];
    if (Array.isArray(this.data.notifications)) {
      for (const notif of this.data.notifications) {
        if (notif.leadId === id) {
          notif.leadId = undefined;
        }
      }
    }
    this.saveData();
    if (pool) {
      deleteLeadInPostgres(id).catch(() => {});
    }
    this.logActivity(actor, 'Lead', 'Hapus Data Lead', `Lead ${removed.name} (${removed.id}) dihapus`);
    return true;
  }

  public getLeadAnalytics(fromDate?: string, toDate?: string): LeadAnalyticsData {
    // Exclude canonical SAMPLE DATA (CONTOH) from all CRM analytics & conversion rates
    const allLeads = (this.data.leads || []).filter((l) => !isSampleContohLead(l));
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfWeek = startOfToday - 6 * 86400000;
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toMs = toDate ? new Date(`${toDate}T23:59:59.999`).getTime() : null;

    const filtered = allLeads.filter(l => {
      const ts = new Date(l.createdAt).getTime();
      if (fromMs && !Number.isNaN(fromMs) && ts < fromMs) return false;
      if (toMs && !Number.isNaN(toMs) && ts > toMs) return false;
      return true;
    });

    const unfollowedSet = new Set(['New Lead', 'Uncontacted', 'Baru', 'Belum Dihubungi']);
    const wonSet = new Set(['Won', 'Menjadi Klien']);
    const lostSet = new Set(['Lost', 'Tidak Tertarik', 'Not Qualified']);

    let todayLeads = 0;
    let weekLeads = 0;
    let monthLeads = 0;
    let unfollowedLeads = 0;
    let wonLeads = 0;
    let lostLeads = 0;

    const serviceMap: Record<string, number> = {};
    const sourceMap: Record<string, number> = {};
    const budgetMap: Record<string, number> = {};
    const statusMap: Record<string, number> = {};
    const dayMap: Record<string, number> = {};

    for (const l of allLeads) {
      const ts = new Date(l.createdAt).getTime();
      if (ts >= startOfToday) todayLeads++;
      if (ts >= startOfWeek) weekLeads++;
      if (ts >= startOfMonth) monthLeads++;
    }

    for (const l of filtered) {
      if (unfollowedSet.has(l.status)) unfollowedLeads++;
      if (wonSet.has(l.status)) wonLeads++;
      if (lostSet.has(l.status)) lostLeads++;

      const srv = l.serviceInterest || 'Belum Ditentukan';
      serviceMap[srv] = (serviceMap[srv] || 0) + 1;

      const src = l.source || 'Direct Traffic';
      sourceMap[src] = (sourceMap[src] || 0) + 1;

      const bud = l.budget || 'Belum menentukan';
      budgetMap[bud] = (budgetMap[bud] || 0) + 1;

      const st = l.status || 'New Lead';
      statusMap[st] = (statusMap[st] || 0) + 1;

      const dayKey = new Date(l.createdAt).toISOString().slice(0, 10);
      dayMap[dayKey] = (dayMap[dayKey] || 0) + 1;
    }

    const sortEntries = (obj: Record<string, number>) =>
      Object.entries(obj)
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count);

    // Build last 14 days trend (or date range)
    const dailyTrend: Array<{ date: string; count: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(startOfToday - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      dailyTrend.push({ date: key, count: dayMap[key] || 0 });
    }

    const totalLeads = filtered.length;
    const conversionRate = totalLeads > 0 ? Math.round((wonLeads / totalLeads) * 1000) / 10 : 0;

    return {
      dateRange: { from: fromDate || null, to: toDate || null },
      totals: {
        totalLeads,
        todayLeads,
        weekLeads,
        monthLeads,
        unfollowedLeads,
        wonLeads,
        lostLeads,
        conversionRate
      },
      byService: sortEntries(serviceMap),
      bySource: sortEntries(sourceMap),
      byBudget: sortEntries(budgetMap),
      byStatus: sortEntries(statusMap),
      dailyTrend
    };
  }

  // ==========================================================================
  // CONSULTATIONS CRUD & WORKFLOW
  // ==========================================================================
  public getAllConsultations(query?: { status?: string; search?: string; priority?: string }) {
    let list = [...this.data.consultations];
    if (query?.status && query.status !== 'all') {
      list = list.filter(c => c.status === query.status);
    }
    if (query?.priority && query.priority !== 'all') {
      list = list.filter(c => c.priority === query.priority);
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      list = list.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.company && c.company.toLowerCase().includes(q)) ||
        c.id.toLowerCase().includes(q)
      );
    }
    return list;
  }

  public getConsultationById(id: string) {
    return this.data.consultations.find(c => c.id === id);
  }

  public createConsultation(payload: Partial<Consultation>, actor = 'Admin') {
    const id = `CNS-2026-${String(this.data.consultations.length + 1).padStart(3, '0')}`;
    const linkedLead = payload.leadId ? this.getLeadById(payload.leadId) : undefined;
    const attr = this.resolveEntityAttribution({
      marketingId: payload.marketingId || linkedLead?.marketingId,
      referralCode: payload.referralCode || linkedLead?.referralCode,
      referralSource: payload.referralSource || linkedLead?.referralSource,
      referralAttributedAt: payload.referralAttributedAt || linkedLead?.referralAttributedAt,
    });
    const item: Consultation = {
      id,
      name: payload.name || 'Calon Klien',
      email: payload.email || '',
      phone: payload.phone || '',
      company: payload.company || '',
      category: payload.category || 'website',
      categoryName: payload.categoryName || 'Website & Landing Page',
      budget: payload.budget || '15-30',
      budgetRange: payload.budgetRange || 'Rp 15.000.000 – Rp 30.000.000',
      message: payload.message || '-',
      priority: payload.priority || 'Sedang',
      status: payload.status || 'Baru Masuk',
      consultationDate: payload.consultationDate,
      consultationNotes: payload.consultationNotes || '',
      assignedTo: payload.assignedTo || 'Aditya Pratama (Technical Lead)',
      leadId: payload.leadId || linkedLead?.id,
      marketingId: attr?.marketingId,
      referralCode: attr?.referralCode,
      referralSource: attr?.referralSource,
      referralAttributedAt: attr?.referralAttributedAt,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [
        {
          date: new Date().toISOString(),
          user: actor,
          status: payload.status || 'Baru Masuk',
          note: 'Permintaan konsultasi berhasil didaftarkan ke sistem.'
        }
      ]
    };

    this.data.consultations.unshift(item);
    this.logActivity(actor, 'Consultation', 'Buat Konsultasi Baru', `${item.id}: ${item.name} (${item.categoryName})`);
    this.saveData();
    return item;
  }

  public updateConsultation(id: string, payload: Partial<Consultation>, actor = 'Admin') {
    const idx = this.data.consultations.findIndex(c => c.id === id);
    if (idx === -1) return null;

    const existing = this.data.consultations[idx];
    const prevStatus = existing.status;
    const newStatus = payload.status || existing.status;

    const history = [...existing.history];
    if (newStatus !== prevStatus) {
      history.unshift({
        date: new Date().toISOString(),
        user: actor,
        status: newStatus,
        note: payload.consultationNotes || `Status diubah dari "${prevStatus}" menjadi "${newStatus}"`
      });
    }

    const updated: Consultation = {
      ...existing,
      ...payload,
      status: newStatus,
      updatedAt: new Date().toISOString(),
      history
    };

    this.data.consultations[idx] = updated;
    this.logActivity(actor, 'Consultation', 'Update Konsultasi', `${id}: Status ${newStatus}`);
    this.saveData();
    return updated;
  }

  public deleteConsultation(id: string, actor = 'Admin') {
    const idx = this.data.consultations.findIndex(c => c.id === id);
    if (idx === -1) return false;
    this.data.consultations.splice(idx, 1);
    this.logActivity(actor, 'Consultation', 'Hapus Konsultasi', `Menghapus konsultasi ${id}`);
    this.saveData();
    return true;
  }

  // ==========================================================================
  // CLIENTS CRM
  // ==========================================================================
  public getAllClients(search?: string) {
    if (!search) return this.data.clients;
    const q = search.toLowerCase();
    return this.data.clients.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  }

  public getClientById(id: string) {
    return this.data.clients.find(c => c.id === id);
  }

  public getClientByAccessCode(code: string) {
    if (!code || !code.trim()) return undefined;
    return this.data.clients.find(c => c.portalAccessCode.toLowerCase() === code.trim().toLowerCase());
  }

  public createClient(payload: Partial<Client>, actor = 'Admin') {
    const id = `CLI-${String(this.data.clients.length + 1).padStart(3, '0')}`;
    const code = `${payload.company ? payload.company.substring(0, 3).toUpperCase() : 'CLI'}-${Math.floor(1000 + Math.random() * 9000)}`;

    const linkedConsultation = payload.consultationId
      ? this.getConsultationById(payload.consultationId)
      : undefined;
    let linkedLead = payload.leadId
      ? this.getLeadById(payload.leadId)
      : linkedConsultation?.leadId
        ? this.getLeadById(linkedConsultation.leadId)
        : undefined;

    if (!linkedLead && (payload.email || payload.phone)) {
      const cleanEmail = (payload.email || '').trim().toLowerCase();
      const canonicalPhone = this.normalizeWhatsAppCanonical(payload.phone || '');
      linkedLead = (this.data.leads || []).find((l) => {
        const lEmail = (l.email || '').trim().toLowerCase();
        const lWa = this.normalizeWhatsAppCanonical(l.whatsapp || l.phone || '');
        return Boolean((cleanEmail && lEmail === cleanEmail) || (canonicalPhone && lWa === canonicalPhone));
      });
    }

    const attr = this.resolveEntityAttribution({
      marketingId: payload.marketingId || linkedConsultation?.marketingId || linkedLead?.marketingId,
      referralCode: payload.referralCode || linkedConsultation?.referralCode || linkedLead?.referralCode,
      referralSource: payload.referralSource || linkedConsultation?.referralSource || linkedLead?.referralSource,
      referralAttributedAt: payload.referralAttributedAt || linkedConsultation?.referralAttributedAt || linkedLead?.referralAttributedAt,
    });

    const item: Client = {
      id,
      name: payload.name || 'Nama Klien',
      company: payload.company || 'Perusahaan Klien',
      email: payload.email || '',
      phone: payload.phone || '',
      industry: payload.industry || 'Teknologi & Bisnis',
      type: payload.type || 'Calon Klien',
      address: payload.address || 'Jakarta, Indonesia',
      portalAccessCode: payload.portalAccessCode || code,
      totalValue: payload.totalValue || 0,
      projectsCount: payload.projectsCount || 0,
      notes: payload.notes || '',
      leadId: payload.leadId || linkedLead?.id || linkedConsultation?.leadId,
      consultationId: payload.consultationId || linkedConsultation?.id,
      marketingId: attr?.marketingId,
      referralCode: attr?.referralCode,
      referralSource: attr?.referralSource,
      referralAttributedAt: attr?.referralAttributedAt,
      meetings: payload.meetings || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.clients.unshift(item);

    if (linkedLead) {
      linkedLead.clientId = item.id;
      if (attr && !linkedLead.marketingId) {
        linkedLead.marketingId = attr.marketingId;
        linkedLead.referralCode = attr.referralCode;
        linkedLead.referralSource = attr.referralSource;
        linkedLead.referralAttributedAt = attr.referralAttributedAt;
      }
      linkedLead.updatedAt = new Date().toISOString();
    }
    if (linkedConsultation && !linkedConsultation.clientId) {
      linkedConsultation.clientId = item.id;
      linkedConsultation.updatedAt = new Date().toISOString();
    }

    if (item.type === 'Klien Aktif') {
      this.createNotification({
        type: 'new_client',
        title: `Klien Resmi Baru: ${item.company}`,
        message: `${item.name} (${item.company}) resmi terdaftar sebagai Klien Aktif dengan kode akses portal ${item.portalAccessCode}.`,
        priority: 'normal',
        entityType: 'client',
        entityId: item.id,
        linkUrl: `/admin/clients/${item.id}`,
      });
    }

    this.logActivity(actor, 'Client', 'Tambah Klien Baru', `${item.id}: ${item.name} (${item.company})${item.referralCode ? ` [Ref: ${item.referralCode}]` : ''}`);
    this.saveData();
    return item;
  }

  public convertLeadToClient(
    leadId: string,
    actor = 'Admin',
    options?: {
      name?: string;
      company?: string;
      email?: string;
      phone?: string;
      productName?: string;
      packageName?: string;
      dealValue?: number;
      projectNotes?: string;
      createProject?: boolean;
      projectTargetDate?: string;
      portalUrl?: string;
    }
  ): {
    lead: Lead;
    client: Client;
    alreadyConverted: boolean;
    project?: Project;
    portalActivationMessage?: string;
  } {
    const lead = this.getLeadById(leadId);
    if (!lead) {
      throw new Error('Data Lead tidak ditemukan');
    }

    const portalUrl = options?.portalUrl || 'https://www.smarttechindo.com/portal';
    const buildSafePortalMsg = (c: Client, prodName?: string) => {
      try {
        return buildPortalActivationWhatsAppMessage({
          fullName: c.name,
          companyName: c.company,
          portalAccessCode: c.portalAccessCode,
          portalUrl,
          productName: prodName,
        });
      } catch {
        return undefined;
      }
    };

    if (lead.clientId) {
      const existing = this.getClientById(lead.clientId);
      if (existing) {
        const existingProject = (this.data.projects || []).find(
          (p) => p.clientId === existing.id
        );
        return {
          lead,
          client: existing,
          alreadyConverted: true,
          project: existingProject,
          portalActivationMessage: buildSafePortalMsg(existing, options?.productName || existingProject?.name),
        };
      }
    }

    const cleanName = String(options?.name || lead.name || '').trim() || lead.name;
    const cleanCompany = String(options?.company || lead.company || cleanName).trim() || cleanName;
    const cleanEmail = String(options?.email || lead.email || `${lead.id.toLowerCase()}@klien.smarttechindo.com`).trim().toLowerCase();
    const cleanPhone = String(options?.phone || lead.whatsapp || lead.phone || '-').trim() || '-';
    const productName = String(options?.productName || lead.demoName || lead.serviceInterest || '').trim();
    const packageName = String(options?.packageName || '').trim();
    const dealValue = typeof options?.dealValue === 'number' && Number.isFinite(options.dealValue) && options.dealValue >= 0
      ? options.dealValue
      : undefined;
    const projectNotes = String(options?.projectNotes || '').trim();

    const noteParts: string[] = [`Dikonversi dari Lead ${lead.id}`];
    if (lead.referralCode) noteParts.push(`Referral: ${lead.referralCode}`);
    if (productName) noteParts.push(`Produk/Layanan: ${productName}`);
    if (packageName) noteParts.push(`Paket: ${packageName}`);
    if (typeof dealValue === 'number' && dealValue > 0) noteParts.push(`Nilai Deal: Rp ${dealValue.toLocaleString('id-ID')}`);
    if (projectNotes) noteParts.push(`Catatan Proyek: ${projectNotes}`);

    // Prevent duplicate client creation by matching normalized email if already registered
    const duplicateClient = cleanEmail
      ? (this.data.clients || []).find((c) => (c.email || '').trim().toLowerCase() === cleanEmail)
      : undefined;
    const client = duplicateClient || this.createClient({
      name: cleanName,
      company: cleanCompany,
      email: cleanEmail,
      phone: cleanPhone,
      industry: lead.industry || 'Teknologi & Bisnis',
      type: 'Klien Aktif',
      address: lead.address || 'Jakarta, Indonesia',
      notes: noteParts.join(' · '),
      leadId: lead.id,
      consultationId: lead.consultationId,
      marketingId: lead.marketingId,
      referralCode: lead.referralCode,
      referralSource: lead.referralSource,
      referralAttributedAt: lead.referralAttributedAt,
    }, actor);

    const now = new Date().toISOString();
    lead.clientId = client.id;
    lead.status = 'Won';
    lead.updatedAt = now;
    if (typeof dealValue === 'number' && dealValue > 0) {
      lead.dealValue = dealValue;
    }
    lead.activities.unshift({
      id: this.generateLeadActivityId(),
      leadId: lead.id,
      activityType: 'conversion',
      date: now,
      user: actor,
      action: 'Konversi Menjadi Klien',
      note: `Lead resmi dikonversi menjadi Klien ${client.id} (${client.company}).${productName ? ` Layanan: ${productName}.` : ''}${packageName ? ` Paket: ${packageName}.` : ''}${lead.referralCode ? ` Referral: ${lead.referralCode}.` : ''}`,
    });

    // Optional transactional-style initial project creation (idempotent per client + project name)
    let createdProject: Project | undefined = (this.data.projects || []).find(
      (p) => p.clientId === client.id && (p.leadId === lead.id || (productName && p.name === productName))
    );
    if (options?.createProject && !createdProject) {
      createdProject = this.createProject({
        name: productName || `Proyek ${cleanCompany}`,
        clientId: client.id,
        clientName: cleanCompany,
        clientEmail: cleanEmail,
        leadId: lead.id,
        marketingId: lead.marketingId,
        referralCode: lead.referralCode,
        referralSource: lead.referralSource,
        referralAttributedAt: lead.referralAttributedAt,
        deadline: options.projectTargetDate || '30 Desember 2026',
        progressPercentage: 0,
        status: 'Kickoff',
      }, actor);
    }

    this.saveData();
    if (pool) {
      upsertLeadAndActivitiesInPostgres(lead).catch(() => {});
    }
    return {
      lead,
      client,
      alreadyConverted: Boolean(duplicateClient),
      project: createdProject,
      portalActivationMessage: buildSafePortalMsg(client, productName || createdProject?.name),
    };
  }

  public updateClient(id: string, payload: Partial<Client>, actor = 'Admin') {
    const idx = this.data.clients.findIndex(c => c.id === id);
    if (idx === -1) return null;
    const updated: Client = {
      ...this.data.clients[idx],
      ...payload,
      updatedAt: new Date().toISOString()
    };
    this.data.clients[idx] = updated;
    this.logActivity(actor, 'Client', 'Update Data Klien', `${id}: ${updated.name}`);
    this.saveData();
    return updated;
  }

  public deleteClient(id: string, actor = 'Admin') {
    const idx = this.data.clients.findIndex(c => c.id === id);
    if (idx === -1) return false;
    this.data.clients.splice(idx, 1);
    this.logActivity(actor, 'Client', 'Hapus Klien', `Menghapus klien ${id}`);
    this.saveData();
    return true;
  }

  // ==========================================================================
  // PROPOSALS
  // ==========================================================================
  public getAllProposals() {
    return this.data.proposals;
  }

  public getProposalById(id: string) {
    return this.data.proposals.find(p => p.id === id);
  }

  public createProposal(payload: Partial<Proposal>, actor = 'Admin') {
    const id = `PROP-2026-${String(this.data.proposals.length + 1).padStart(3, '0')}`;
    const price = Number(payload.totalPrice) || 25000000;
    const dpPct = payload.paymentTerms?.dpPercentage || 50;
    const settlementPct = payload.paymentTerms?.settlementPercentage || 50;

    const linkedClient = payload.clientId ? this.getClientById(payload.clientId) : undefined;
    const linkedCons = payload.consultationId ? this.getConsultationById(payload.consultationId) : undefined;
    const attr = this.resolveEntityAttribution({
      marketingId: payload.marketingId || linkedClient?.marketingId || linkedCons?.marketingId,
      referralCode: payload.referralCode || linkedClient?.referralCode || linkedCons?.referralCode,
      referralSource: payload.referralSource || linkedClient?.referralSource || linkedCons?.referralSource,
      referralAttributedAt: payload.referralAttributedAt || linkedClient?.referralAttributedAt || linkedCons?.referralAttributedAt,
    });

    const item: Proposal = {
      id,
      consultationId: payload.consultationId,
      leadId: payload.leadId || linkedClient?.leadId || linkedCons?.leadId,
      marketingId: attr?.marketingId,
      referralCode: attr?.referralCode,
      referralSource: attr?.referralSource,
      referralAttributedAt: attr?.referralAttributedAt,
      clientId: payload.clientId || 'CLI-001',
      clientName: payload.clientName || 'Klien',
      clientCompany: payload.clientCompany || 'Perusahaan',
      title: payload.title || 'Proposal Solusi Digital Smart Tech',
      summary: payload.summary || 'Dokumen penawaran resmi rancangan software dan infrastruktur sistem.',
      scopeOfWork: payload.scopeOfWork && payload.scopeOfWork.length ? payload.scopeOfWork : [
        'Discovery & Arsitektur Sistem Kustom',
        'UI/UX Design System Figma & Prototype',
        'Pengembangan Frontend & Backend Berstandar Enterprise',
        'Integrasi Payment Gateway & Webhook Automations',
        'Quality Assurance, Load Test, & Serah Terima 100% Hak Milik'
      ],
      deliverables: payload.deliverables && payload.deliverables.length ? payload.deliverables : [
        'Aplikasi Web Responsif (Desktop & Mobile)',
        'Dashboard Admin & Role-based Access Control',
        'Dokumentasi API Swagger & Manual Book',
        'Repository Git & Konfigurasi Server Cloud'
      ],
      techStack: payload.techStack && payload.techStack.length ? payload.techStack : ['Next.js 15', 'TypeScript', 'PostgreSQL', 'Tailwind CSS', 'Docker'],
      totalPrice: price,
      paymentTerms: {
        dpPercentage: dpPct,
        dpAmount: (price * dpPct) / 100,
        terminPercentage: payload.paymentTerms?.terminPercentage || 0,
        terminAmount: payload.paymentTerms?.terminAmount || 0,
        settlementPercentage: settlementPct,
        settlementAmount: (price * settlementPct) / 100,
        description: payload.paymentTerms?.description || `DP ${dpPct}% saat kickoff, Pelunasan ${settlementPct}% saat serah terima proyek.`
      },
      timeline: payload.timeline || '4 – 6 Minggu Kerja',
      estimatedStartDate: payload.estimatedStartDate || new Date().toISOString().slice(0, 10),
      status: payload.status || 'Draft',
      revisionsCount: 0,
      revisionsHistory: [
        {
          version: 1,
          date: new Date().toISOString(),
          changeNote: 'Inisialisasi dokumen penawaran resmi v1.0',
          price,
          user: actor
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.proposals.unshift(item);

    // If associated with a consultation, link it
    if (payload.consultationId) {
      const c = this.getConsultationById(payload.consultationId);
      if (c) {
        c.proposalId = item.id;
        c.status = 'Proposal Dibuat';
        c.updatedAt = new Date().toISOString();
      }
    }

    this.logActivity(actor, 'Proposal', 'Buat Proposal Baru', `${item.id}: ${item.title} (Rp ${item.totalPrice.toLocaleString('id-ID')})`);
    this.saveData();
    return item;
  }

  public updateProposal(id: string, payload: Partial<Proposal>, actor = 'Admin') {
    const idx = this.data.proposals.findIndex(p => p.id === id);
    if (idx === -1) return null;

    const existing = this.data.proposals[idx];
    const newPrice = payload.totalPrice !== undefined ? Number(payload.totalPrice) : existing.totalPrice;
    
    const revisionsHistory = [...existing.revisionsHistory];
    let revisionsCount = existing.revisionsCount;
    if (payload.status === 'Revisi Klien' || (payload.totalPrice && payload.totalPrice !== existing.totalPrice)) {
      revisionsCount += 1;
      revisionsHistory.unshift({
        version: revisionsCount + 1,
        date: new Date().toISOString(),
        changeNote: payload.summary || `Revisi versi ${revisionsCount + 1}`,
        price: newPrice,
        user: actor
      });
    }

    const updated: Proposal = {
      ...existing,
      ...payload,
      totalPrice: newPrice,
      revisionsCount,
      revisionsHistory,
      updatedAt: new Date().toISOString()
    };

    this.data.proposals[idx] = updated;
    this.logActivity(actor, 'Proposal', 'Update Proposal', `${id}: Status ${updated.status}`);
    this.saveData();
    return updated;
  }

  public deleteProposal(id: string, actor = 'Admin') {
    const idx = this.data.proposals.findIndex(p => p.id === id);
    if (idx === -1) return false;
    this.data.proposals.splice(idx, 1);
    this.logActivity(actor, 'Proposal', 'Hapus Proposal', `Menghapus proposal ${id}`);
    this.saveData();
    return true;
  }

  /**
   * Approves a proposal and automatically provisions:
   * 1. Active Project
   * 2. DP Invoice with payment gateway readiness
   * 3. Initial Milestones & Client Portal access
   */
  public convertProposalToProject(proposalId: string, actor = 'Admin') {
    const proposal = this.getProposalById(proposalId);
    if (!proposal) throw new Error('Proposal tidak ditemukan');

    if (proposal.status === 'Dikonversi ke Proyek') {
      throw new Error('Proposal ini sudah pernah disetujui dan dikonversi menjadi proyek aktif sebelumnya.');
    }
    const existingProj = this.data.projects.find(p => p.proposalId === proposalId);
    if (existingProj) {
      throw new Error(`Proyek aktif untuk proposal ini sudah ada (${existingProj.id}).`);
    }

    proposal.status = 'Dikonversi ke Proyek';
    proposal.approvedAt = new Date().toISOString();
    proposal.updatedAt = new Date().toISOString();

    const linkedClient = this.getClientById(proposal.clientId);
    const attr = this.resolveEntityAttribution({
      marketingId: proposal.marketingId || linkedClient?.marketingId,
      referralCode: proposal.referralCode || linkedClient?.referralCode,
      referralSource: proposal.referralSource || linkedClient?.referralSource,
      referralAttributedAt: proposal.referralAttributedAt || linkedClient?.referralAttributedAt,
    });
    const resolvedLeadId = proposal.leadId || linkedClient?.leadId;

    // 1. Create Project
    const projectId = `PRJ-2026-${String(this.data.projects.length + 1).padStart(2, '0')}`;
    const project: Project = {
      id: projectId,
      name: proposal.title,
      clientId: proposal.clientId,
      clientName: proposal.clientName,
      clientEmail: linkedClient?.email || '',
      proposalId: proposal.id,
      leadId: resolvedLeadId,
      marketingId: attr?.marketingId,
      referralCode: attr?.referralCode,
      referralSource: attr?.referralSource,
      referralAttributedAt: attr?.referralAttributedAt,
      pic: 'Aditya Pratama (Technical Lead)',
      teamMembers: [
        { name: 'Aditya Pratama', role: 'Lead Architect' },
        { name: 'Sarah Lestari', role: 'Lead UI/UX' },
        { name: 'Dimas Wicaksono', role: 'Fullstack Engineer' }
      ],
      startDate: new Date().toISOString().slice(0, 10),
      deadline: '28 November 2026',
      progressPercentage: 15,
      status: 'Kickoff',
      milestones: [
        {
          id: `${projectId}-M1`,
          title: 'Discovery & Requirement Analysis (FSD)',
          phase: 1,
          status: 'Sedang Berjalan',
          dueDate: new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10),
          desc: 'Penyusunan arsitektur data & scope deliverables disetujui bersama klien.',
          deliverables: ['Dokumen FSD v1.0', 'Diagram ERD Database', 'Wireframe Flow']
        },
        {
          id: `${projectId}-M2`,
          title: 'UI/UX Design System & Prototype Interaktif',
          phase: 2,
          status: 'Menunggu',
          dueDate: new Date(Date.now() + 86400000 * 18).toISOString().slice(0, 10),
          desc: 'Penyusunan desain UI/UX interaktif Figma untuk desktop dan mobile.',
          deliverables: ['Design System', 'Figma Prototype Siap Uji']
        },
        {
          id: `${projectId}-M3`,
          title: 'Core Development & Integrasi Gateway Payment',
          phase: 3,
          status: 'Menunggu',
          dueDate: new Date(Date.now() + 86400000 * 35).toISOString().slice(0, 10),
          desc: 'Pengerjaan kode modul inti, autentikasi, database, dan webhook payment gateway.',
          deliverables: ['Backend API Endpoint', 'Frontend Interactive', 'Integrasi Gateway']
        },
        {
          id: `${projectId}-M4`,
          title: 'Quality Assurance, Load Test & Serah Terima Final',
          phase: 4,
          status: 'Menunggu',
          dueDate: new Date(Date.now() + 86400000 * 45).toISOString().slice(0, 10),
          desc: 'Audit performa Core Web Vitals, pengujian keamanan, dan serah terima 100% hak milik kode.',
          deliverables: ['Laporan Uji QA', 'Akses Repo Git Penuh', 'Deployment Cloud Berjalan']
        }
      ],
      tasks: [
        { id: `TSK-1`, milestoneId: `${projectId}-M1`, title: 'Kickoff Meeting Teknis', assignee: 'Aditya Pratama', status: 'Done', priority: 'Tinggi', dueDate: new Date().toISOString().slice(0, 10) },
        { id: `TSK-2`, milestoneId: `${projectId}-M1`, title: 'Finalisasi FSD & Scope Deliverables', assignee: 'Aditya Pratama', status: 'In Progress', priority: 'Tinggi', dueDate: new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10) },
        { id: `TSK-3`, milestoneId: `${projectId}-M2`, title: 'Penyusunan Desain UI/UX Figma', assignee: 'Sarah Lestari', status: 'To Do', priority: 'Sedang', dueDate: new Date(Date.now() + 86400000 * 14).toISOString().slice(0, 10) }
      ],
      revisions: [],
      files: [
        {
          id: 'FIL-01',
          name: `FSD_${proposal.title.replace(/\s+/g, '_')}_v1.0.pdf`,
          category: 'FSD / Spec',
          size: '1.8 MB',
          url: '/images/smart-tech-logo.png',
          uploadedAt: new Date().toISOString().slice(0, 10),
          allowedForClient: true
        }
      ],
      activityLog: [
        {
          date: new Date().toISOString(),
          user: actor,
          action: 'Proyek Resmi Dimulai',
          note: `Dikonversi dari proposal ${proposal.id} yang telah disetujui.`
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.projects.unshift(project);

    // 2. Create DP Invoice (preserving referral attribution)
    const invoiceId = `INV-2026-${String(this.data.invoices.length + 1).padStart(3, '0')}`;
    const dpInvoice: Invoice = {
      id: invoiceId,
      invoiceNumber: invoiceId,
      projectId: project.id,
      projectName: project.name,
      clientId: proposal.clientId,
      clientName: proposal.clientName,
      clientEmail: project.clientEmail,
      leadId: resolvedLeadId,
      marketingId: attr?.marketingId,
      referralCode: attr?.referralCode,
      referralSource: attr?.referralSource,
      referralAttributedAt: attr?.referralAttributedAt,
      title: `DP ${proposal.paymentTerms.dpPercentage}% - Kickoff Proyek ${project.name}`,
      type: 'DP (Uang Muka)',
      amount: proposal.paymentTerms.dpAmount,
      dueDate: new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10),
      status: 'Menunggu Pembayaran',
      paymentMethod: 'Transfer Bank Manual / Termin Kontrak',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: `Invoice pembayaran tahap 1 uang muka (DP) sesuai kontrak proposal ${proposal.id}.`
    };

    this.data.invoices.unshift(dpInvoice);

    // 3. Update Client status & stats
    if (linkedClient) {
      linkedClient.type = 'Klien Aktif';
      linkedClient.totalValue += proposal.totalPrice;
      linkedClient.projectsCount += 1;
      linkedClient.updatedAt = new Date().toISOString();
    }

    // 4. Update Consultation if linked
    if (proposal.consultationId) {
      const c = this.getConsultationById(proposal.consultationId);
      if (c) {
        c.status = 'Proyek Dimulai';
        c.projectId = project.id;
        c.updatedAt = new Date().toISOString();
      }
    }

    // 5. Mark linked Lead as Won when project starts
    if (resolvedLeadId) {
      const linkedLead = this.getLeadById(resolvedLeadId);
      if (linkedLead) {
        linkedLead.clientId = proposal.clientId;
        linkedLead.status = 'Won';
        linkedLead.updatedAt = new Date().toISOString();
      }
    }

    this.logActivity(actor, 'Project', 'Proyek Dibuat dari Proposal', `Proposal ${proposal.id} -> Proyek ${project.id} & Invoice ${dpInvoice.id}`);
    this.saveData();

    return { project, invoice: dpInvoice, proposal };
  }

  // ==========================================================================
  // PROJECTS CRUD & MANAGEMENT
  // ==========================================================================
  public getAllProjects(search?: string) {
    if (!search) return this.data.projects;
    const q = search.toLowerCase();
    return this.data.projects.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.clientName.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q)
    );
  }

  public getProjectById(id: string) {
    return this.data.projects.find(p => p.id === id);
  }

  public createProject(payload: Partial<Project>, actor = 'Admin') {
    const id = `PRJ-2026-${String(this.data.projects.length + 1).padStart(2, '0')}`;
    const linkedProposal = payload.proposalId ? this.getProposalById(payload.proposalId) : undefined;
    const linkedClient = payload.clientId ? this.getClientById(payload.clientId) : undefined;
    const attr = this.resolveEntityAttribution({
      marketingId: payload.marketingId || linkedProposal?.marketingId || linkedClient?.marketingId,
      referralCode: payload.referralCode || linkedProposal?.referralCode || linkedClient?.referralCode,
      referralSource: payload.referralSource || linkedProposal?.referralSource || linkedClient?.referralSource,
      referralAttributedAt: payload.referralAttributedAt || linkedProposal?.referralAttributedAt || linkedClient?.referralAttributedAt,
    });
    const item: Project = {
      id,
      name: payload.name || 'Proyek Baru',
      clientId: payload.clientId || 'CLI-001',
      clientName: payload.clientName || 'PT Nusantara Retailindo',
      clientEmail: payload.clientEmail || '',
      proposalId: payload.proposalId,
      leadId: payload.leadId || linkedProposal?.leadId || linkedClient?.leadId,
      marketingId: attr?.marketingId,
      referralCode: attr?.referralCode,
      referralSource: attr?.referralSource,
      referralAttributedAt: attr?.referralAttributedAt,
      pic: payload.pic || 'Aditya Pratama (Technical Lead)',
      teamMembers: payload.teamMembers || [
        { name: 'Aditya Pratama', role: 'Lead Architect' },
        { name: 'Dimas Wicaksono', role: 'Senior Engineer' }
      ],
      startDate: payload.startDate || new Date().toISOString().slice(0, 10),
      deadline: payload.deadline || '30 Desember 2026',
      progressPercentage: payload.progressPercentage || 0,
      status: payload.status || 'Kickoff',
      milestones: payload.milestones || [],
      tasks: payload.tasks || [],
      revisions: payload.revisions || [],
      files: payload.files || [],
      activityLog: [
        {
          date: new Date().toISOString(),
          user: actor,
          action: 'Proyek Baru Dibuat',
          note: 'Proyek didaftarkan langsung oleh Admin.'
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.data.projects.unshift(item);
    this.logActivity(actor, 'Project', 'Buat Proyek Baru', `${item.id}: ${item.name}`);
    this.saveData();
    return item;
  }

  public updateProject(id: string, payload: Partial<Project>, actor = 'Admin') {
    const idx = this.data.projects.findIndex(p => p.id === id);
    if (idx === -1) return null;

    const existing = this.data.projects[idx];
    const prevStatus = existing.status;
    const newStatus = payload.status || existing.status;

    const activityLog = [...existing.activityLog];
    if (newStatus !== prevStatus) {
      activityLog.unshift({
        date: new Date().toISOString(),
        user: actor,
        action: 'Perubahan Status Proyek',
        note: `Status proyek diubah dari "${prevStatus}" menjadi "${newStatus}".`
      });
    }

    const updated: Project = {
      ...existing,
      ...payload,
      status: newStatus,
      activityLog,
      updatedAt: new Date().toISOString()
    };

    this.data.projects[idx] = updated;
    this.logActivity(actor, 'Project', 'Update Proyek', `${id}: ${updated.name} (${newStatus})`);
    this.saveData();
    return updated;
  }

  public deleteProject(id: string, actor = 'Admin') {
    const idx = this.data.projects.findIndex(p => p.id === id);
    if (idx === -1) return false;
    const removed = this.data.projects.splice(idx, 1)[0];
    this.logActivity(actor, 'Project', 'Hapus Proyek', `${id}: ${removed.name}`);
    this.saveData();
    return true;
  }

  public addProjectMilestone(projectId: string, milestone: Partial<ProjectMilestone>, actor = 'Admin') {
    const proj = this.getProjectById(projectId);
    if (!proj) return null;

    const newMilestone: ProjectMilestone = {
      id: `${projectId}-M${proj.milestones.length + 1}`,
      title: milestone.title || 'Milestone Baru',
      phase: milestone.phase || proj.milestones.length + 1,
      status: milestone.status || 'Menunggu',
      dueDate: milestone.dueDate || new Date().toISOString().slice(0, 10),
      desc: milestone.desc || '',
      deliverables: milestone.deliverables || []
    };

    proj.milestones.push(newMilestone);
    proj.activityLog.unshift({
      date: new Date().toISOString(),
      user: actor,
      action: 'Tambah Milestone',
      note: `Menambahkan milestone: ${newMilestone.title}`
    });
    proj.updatedAt = new Date().toISOString();

    this.logActivity(actor, 'Project', 'Tambah Milestone', `${projectId}: ${newMilestone.title}`);
    this.saveData();
    return newMilestone;
  }

  public addProjectTask(projectId: string, task: Partial<ProjectTask>, actor = 'Admin') {
    const proj = this.getProjectById(projectId);
    if (!proj) return null;

    const newTask: ProjectTask = {
      id: `TSK-${Date.now().toString(36)}`,
      milestoneId: task.milestoneId || (proj.milestones[0]?.id || 'M1'),
      title: task.title || 'Tugas Baru',
      assignee: task.assignee || proj.pic,
      status: task.status || 'To Do',
      priority: task.priority || 'Sedang',
      dueDate: task.dueDate || proj.deadline
    };

    proj.tasks.push(newTask);
    proj.updatedAt = new Date().toISOString();
    this.saveData();
    return newTask;
  }

  public addProjectRevision(projectId: string, revision: Partial<ProjectRevision>, actor = 'Client') {
    const proj = this.getProjectById(projectId);
    if (!proj) return null;

    const newRev: ProjectRevision = {
      id: `REV-${proj.revisions.length + 1}`,
      submittedDate: new Date().toISOString().slice(0, 10),
      requestedBy: actor,
      title: revision.title || 'Catatan Revisi Klien',
      description: revision.description || '-',
      status: 'Open'
    };

    proj.revisions.unshift(newRev);
    proj.status = 'Revisi';
    proj.activityLog.unshift({
      date: new Date().toISOString(),
      user: actor,
      action: 'Pengajuan Revisi',
      note: `Revisi baru diajukan: "${newRev.title}"`
    });
    proj.updatedAt = new Date().toISOString();

    this.logActivity(actor, 'Project', 'Pengajuan Revisi', `${projectId}: ${newRev.title}`);
    this.saveData();
    return newRev;
  }

  // ==========================================================================
  // INVOICES & PAYMENTS
  // ==========================================================================
  public getAllInvoices() {
    return this.data.invoices;
  }

  public getInvoiceById(id: string) {
    return this.data.invoices.find(i => i.id === id);
  }

  public createInvoice(payload: Partial<Invoice>, actor = 'Admin') {
    if (payload.invoiceNumber && this.data.invoices.some(i => i.invoiceNumber === payload.invoiceNumber)) {
      throw new Error(`Nomor invoice ${payload.invoiceNumber} sudah terdaftar di sistem.`);
    }
    if (payload.projectId && payload.type === 'DP (Uang Muka)' && this.data.invoices.some(i => i.projectId === payload.projectId && i.type === 'DP (Uang Muka)')) {
      throw new Error(`Tagihan DP untuk proyek ini sudah diterbitkan sebelumnya.`);
    }
    const id = payload.invoiceNumber || `INV-2026-${String(this.data.invoices.length + 1).padStart(3, '0')}`;
    const amount = Number(payload.amount) || 5000000;

    const linkedProject = payload.projectId ? this.getProjectById(payload.projectId) : undefined;
    const linkedClient = payload.clientId ? this.getClientById(payload.clientId) : undefined;
    const attr = this.resolveEntityAttribution({
      marketingId: payload.marketingId || linkedProject?.marketingId || linkedClient?.marketingId,
      referralCode: payload.referralCode || linkedProject?.referralCode || linkedClient?.referralCode,
      referralSource: payload.referralSource || linkedProject?.referralSource || linkedClient?.referralSource,
      referralAttributedAt: payload.referralAttributedAt || linkedProject?.referralAttributedAt || linkedClient?.referralAttributedAt,
    });

    const initialStatus = payload.status || 'Menunggu Pembayaran';
    const nowIso = new Date().toISOString();
    const initialPaidAmount =
      initialStatus === 'Lunas'
        ? (typeof payload.paidAmount === 'number' && payload.paidAmount > 0 ? payload.paidAmount : amount)
        : (typeof payload.paidAmount === 'number' && payload.paidAmount > 0 ? payload.paidAmount : 0);

    const item: Invoice = {
      id,
      invoiceNumber: id,
      projectId: payload.projectId,
      projectName: payload.projectName || linkedProject?.name || 'Proyek Smart Tech',
      clientId: payload.clientId || 'CLI-001',
      clientName: payload.clientName || linkedClient?.name || 'Klien',
      clientEmail: payload.clientEmail || linkedClient?.email || '',
      leadId: payload.leadId || linkedProject?.leadId || linkedClient?.leadId,
      marketingId: attr?.marketingId,
      referralCode: attr?.referralCode,
      referralSource: attr?.referralSource,
      referralAttributedAt: attr?.referralAttributedAt,
      title: payload.title || 'Tagihan Layanan Smart Tech',
      type: payload.type || 'DP (Uang Muka)',
      amount,
      paidAmount: initialPaidAmount,
      dueDate: payload.dueDate || new Date(Date.now() + 86400000 * 7).toISOString().slice(0, 10),
      status: initialStatus,
      paymentMethod: payload.paymentMethod || 'Transfer Bank Manual',
      paymentUrl: payload.paymentUrl || undefined,
      paidAt: initialStatus === 'Lunas' ? (payload.paidAt || nowIso) : undefined,
      notes: payload.notes || '',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.data.invoices.unshift(item);
    this.logActivity(actor, 'Invoice', 'Buat Tagihan Baru', `${item.id}: ${item.title} (Rp ${item.amount.toLocaleString('id-ID')})`);

    if (initialPaidAmount > 0) {
      this.recordPaymentCommission(
        {
          invoiceId: item.id,
          clientId: item.clientId,
          projectId: item.projectId,
          grossAmount: item.amount,
          netPaymentReceived: initialPaidAmount,
          transactionRef: `INV:${item.id}:FULL`,
          paymentStageLabel: item.type,
          actor,
        },
        { deferSave: true }
      );
    }

    this.saveData();
    return item;
  }

  public updateInvoice(id: string, payload: Partial<Invoice>, actor = 'Admin') {
    const idx = this.data.invoices.findIndex(i => i.id === id);
    if (idx === -1) return null;

    const existing = this.data.invoices[idx];
    const prevStatus = existing.status;
    const newStatus = payload.status || existing.status;
    const prevPaidAmount = Number(existing.paidAmount || (prevStatus === 'Lunas' ? existing.amount : 0));
    const nowIso = new Date().toISOString();

    let nextPaidAmount = payload.paidAmount !== undefined ? Number(payload.paidAmount) : prevPaidAmount;
    if (newStatus === 'Lunas' && payload.paidAmount === undefined) {
      nextPaidAmount = existing.amount;
    }

    const updated: Invoice = {
      ...existing,
      ...payload,
      status: newStatus,
      paidAmount: nextPaidAmount,
      refundedAmount:
        newStatus === 'Refund' || newStatus === 'Dibatalkan'
          ? (payload.refundedAmount ?? (prevPaidAmount > 0 ? prevPaidAmount : existing.refundedAmount))
          : existing.refundedAmount,
      paidAt: newStatus === 'Lunas' && !existing.paidAt ? nowIso : existing.paidAt,
      updatedAt: nowIso
    };

    this.data.invoices[idx] = updated;
    this.logActivity(actor, 'Invoice', 'Update Tagihan', `${id}: Status ${newStatus}`);

    // Commission trigger on newly received payment when transitioning to Lunas
    if (newStatus === 'Lunas' && prevStatus !== 'Lunas') {
      this.createNotification({
        type: 'payment_received',
        title: `Pembayaran Lunas: ${updated.invoiceNumber}`,
        message: `Pembayaran sebesar Rp ${nextPaidAmount.toLocaleString('id-ID')} dari ${updated.clientName} (${updated.title}) telah diterima.`,
        priority: 'normal',
        entityType: 'invoice',
        entityId: updated.id,
        linkUrl: `/admin/finance`,
      });
      const netDelta = Math.max(0, nextPaidAmount - prevPaidAmount);
      if (netDelta > 0) {
        this.recordPaymentCommission(
          {
            invoiceId: updated.id,
            clientId: updated.clientId,
            projectId: updated.projectId,
            grossAmount: updated.amount,
            netPaymentReceived: netDelta,
            transactionRef: prevPaidAmount > 0 ? `INV:${updated.id}:SETTLEMENT` : `INV:${updated.id}:FULL`,
            paymentStageLabel: prevPaidAmount > 0 ? `Pelunasan Sisa (${updated.type})` : updated.type,
            actor,
          },
          { deferSave: true }
        );
      }
    }

    // Refund or Cancelled invoice cancels/reverses associated commissions
    if ((newStatus === 'Dibatalkan' || newStatus === 'Refund') && prevStatus !== newStatus) {
      const targetCommStatus: CommissionStatus = newStatus === 'Refund' ? 'Refunded' : 'Cancelled';
      this.cancelCommissionsForInvoice(
        updated.id,
        targetCommStatus,
        `Invoice ${updated.id} diubah status menjadi ${newStatus}`,
        actor,
        { deferSave: true }
      );
    }

    this.saveData();
    return updated;
  }

  public recordInvoicePayment(
    invoiceId: string,
    params: {
      amount: number;
      paymentMethod?: string;
      paymentDate?: string;
      stageLabel?: string;
      transactionRef?: string;
      notes?: string;
    },
    actor = 'Admin'
  ): { invoice: Invoice; commission: MarketingCommission | null } | null {
    const idx = this.data.invoices.findIndex((i) => i.id === invoiceId);
    if (idx === -1) return null;

    const existing = this.data.invoices[idx];
    if (existing.status === 'Dibatalkan' || existing.status === 'Refund') {
      throw new Error(`Invoice ${invoiceId} berstatus ${existing.status} dan tidak dapat menerima pembayaran.`);
    }

    const paymentAmount = Math.round(Number(params.amount) || 0);
    if (paymentAmount <= 0) {
      throw new Error('Nominal pembayaran harus lebih dari Rp 0.');
    }

    const prevPaid = Number(existing.paidAmount || (existing.status === 'Lunas' ? existing.amount : 0));
    const remaining = Math.max(0, existing.amount - prevPaid);
    if (remaining === 0) {
      throw new Error(`Invoice ${invoiceId} sudah lunas sepenuhnya.`);
    }
    const acceptedNetPayment = Math.min(paymentAmount, remaining);
    const totalPaidAfter = prevPaid + acceptedNetPayment;
    const isNowFull = totalPaidAfter >= existing.amount;
    const nowIso = new Date().toISOString();

    const updated: Invoice = {
      ...existing,
      paidAmount: totalPaidAfter,
      status: isNowFull ? 'Lunas' : existing.status,
      paymentMethod: params.paymentMethod || existing.paymentMethod || 'Transfer Bank Manual',
      paidAt: isNowFull ? (params.paymentDate || nowIso) : existing.paidAt,
      notes: params.notes ? `${existing.notes ? existing.notes + ' | ' : ''}${params.notes}` : existing.notes,
      updatedAt: nowIso,
    };

    this.data.invoices[idx] = updated;
    const txRef =
      (params.transactionRef || '').trim() ||
      `INV:${updated.id}:PARTIAL:${prevPaid}:${totalPaidAfter}`;
    const stageLabel =
      (params.stageLabel || '').trim() ||
      (isNowFull && prevPaid > 0
        ? `Pelunasan Tahap Akhir (${updated.type})`
        : isNowFull
          ? updated.type
          : `Pembayaran Bertahap (${updated.type})`);

    const commission = this.recordPaymentCommission(
      {
        invoiceId: updated.id,
        clientId: updated.clientId,
        projectId: updated.projectId,
        grossAmount: updated.amount,
        netPaymentReceived: acceptedNetPayment,
        transactionRef: txRef,
        paymentStageLabel: stageLabel,
        actor,
      },
      { deferSave: true }
    );

    this.logActivity(
      actor,
      'Invoice',
      isNowFull ? 'Pelunasan Invoice' : 'Pembayaran Bertahap Invoice',
      `${updated.id}: diterima Rp ${acceptedNetPayment.toLocaleString('id-ID')} (Total dibayar Rp ${totalPaidAfter.toLocaleString('id-ID')} / Rp ${updated.amount.toLocaleString('id-ID')})`
    );
    this.saveData();
    return { invoice: updated, commission };
  }

  public deleteInvoice(id: string, actor = 'Admin') {
    const idx = this.data.invoices.findIndex(i => i.id === id);
    if (idx === -1) return false;
    this.cancelCommissionsForInvoice(id, 'Cancelled', `Invoice ${id} dihapus oleh admin`, actor, { deferSave: true });
    this.data.invoices.splice(idx, 1);
    this.logActivity(actor, 'Invoice', 'Hapus Tagihan', `Menghapus invoice ${id}`);
    this.saveData();
    return true;
  }

  // ==========================================================================
  // CALENDAR & EVENTS
  // ==========================================================================
  public getAllEvents() {
    return this.data.calendarEvents;
  }

  public createEvent(payload: Partial<CalendarEvent>, actor = 'Admin') {
    const id = `EVT-${Date.now().toString(36)}`;
    const event: CalendarEvent = {
      id,
      title: payload.title || 'Agenda Baru',
      type: payload.type || 'Konsultasi',
      date: payload.date || new Date().toISOString().slice(0, 10),
      time: payload.time || '10:00 WIB',
      clientName: payload.clientName || 'Klien',
      relatedId: payload.relatedId,
      relatedType: payload.relatedType,
      status: payload.status || 'Terkonfirmasi',
      location: payload.location || 'Google Meet / Online'
    };
    this.data.calendarEvents.push(event);
    this.logActivity(actor, 'Settings', 'Tambah Agenda Jadwal', `${event.title} (${event.date})`);
    this.saveData();
    return event;
  }

  public deleteEvent(id: string, actor = 'Admin') {
    const idx = this.data.calendarEvents.findIndex(e => e.id === id);
    if (idx === -1) return false;
    this.data.calendarEvents.splice(idx, 1);
    this.logActivity(actor, 'Settings', 'Hapus Agenda Jadwal', `Hapus agenda ${id}`);
    this.saveData();
    return true;
  }

  // ==========================================================================
  // DOCUMENTS
  // ==========================================================================
  public getAllDocuments() {
    return this.data.documents;
  }

  public createDocument(payload: Partial<DocumentItem>, actor = 'Admin') {
    const id = `DOC-${String(this.data.documents.length + 1).padStart(3, '0')}`;
    const doc: DocumentItem = {
      id,
      title: payload.title || 'Dokumen Baru.pdf',
      type: payload.type || 'FSD Spesifikasi',
      relatedProject: payload.relatedProject || 'Umum',
      relatedClient: payload.relatedClient || 'Smart Tech',
      fileSize: payload.fileSize || '1.2 MB',
      accessLevel: payload.accessLevel || 'Dibagikan ke Klien',
      url: payload.url || '/images/smart-tech-logo.png',
      updatedAt: new Date().toISOString().slice(0, 10)
    };
    this.data.documents.unshift(doc);
    this.logActivity(actor, 'Settings', 'Unggah Dokumen', `${doc.id}: ${doc.title}`);
    this.saveData();
    return doc;
  }

  public deleteDocument(id: string, actor = 'Admin') {
    const idx = this.data.documents.findIndex(d => d.id === id);
    if (idx === -1) return false;
    this.data.documents.splice(idx, 1);
    this.logActivity(actor, 'Settings', 'Hapus Dokumen', `Hapus dokumen ${id}`);
    this.saveData();
    return true;
  }

  // ==========================================================================
  // REPORTS
  // ==========================================================================
  public getReports() {
    const totalConsultations = this.data.consultations.length;
    const closedProjects = this.data.consultations.filter(c => c.status === 'Proyek Dimulai' || c.status === 'Kesepakatan').length;
    const conversionRate = totalConsultations > 0 ? Math.round((closedProjects / totalConsultations) * 100) : 0;

    const totalRevenue = this.data.invoices
      .filter(i => i.status === 'Lunas')
      .reduce((acc, i) => acc + i.amount, 0);

    const projectedRevenue = this.data.proposals
      .filter(p => p.status === 'Disetujui' || p.status === 'Dikonversi ke Proyek')
      .reduce((acc, p) => acc + p.totalPrice, 0);

    // Distribution by Category
    const categoryStats: Record<string, number> = {};
    for (const c of this.data.consultations) {
      categoryStats[c.categoryName] = (categoryStats[c.categoryName] || 0) + 1;
    }

    return {
      conversionRate,
      totalConsultations,
      closedProjects,
      totalRevenue,
      projectedRevenue,
      categoryStats,
      projectsStatus: {
        kickoff: this.data.projects.filter(p => p.status === 'Kickoff').length,
        inProgress: this.data.projects.filter(p => p.status === 'Pengerjaan').length,
        review: this.data.projects.filter(p => p.status === 'Review Klien' || p.status === 'Revisi').length,
        completed: this.data.projects.filter(p => p.status === 'Selesai' || p.status === 'Serah Terima').length
      }
    };
  }

  // ==========================================================================
  // SETTINGS & LOGS
  // ==========================================================================
  public getSettings() {
    return this.data.settings;
  }

  public updateSettings(payload: Partial<SystemSettings>, actor = 'Admin') {
    this.data.settings = {
      ...this.data.settings,
      ...payload
    };
    this.logActivity(actor, 'Settings', 'Update Pengaturan Sistem', 'Memperbarui profil studio & konfigurasi');
    this.saveData();
    return this.data.settings;
  }

  public getActivityLogs(limit = 100) {
    return this.data.activityLogs.slice(0, limit);
  }

  // ==========================================================================
  // PERMANENT CLOUDFLARE R2 / MEDIA ASSET REGISTRY (URLs & Metadata in PostgreSQL)
  // ==========================================================================
  private ensureMediaCollections(): void {
    if (!Array.isArray(this.data.mediaAssets)) {
      this.data.mediaAssets = [];
    }
    if (!this.data.portfolioImages || typeof this.data.portfolioImages !== 'object') {
      this.data.portfolioImages = {};
    }
  }

  public async reconcileMediaAssetsFromPostgres(): Promise<void> {
    if (!pool) return;
    const pgAssets = await fetchMediaAssetsFromPostgres();
    if (!pgAssets || pgAssets.length === 0) return;
    this.ensureMediaCollections();

    const byId = new Map<string, MediaAssetRecord>();
    for (const item of this.data.mediaAssets || []) {
      byId.set(item.id, item);
    }
    for (const pgItem of pgAssets) {
      byId.set(pgItem.id, pgItem);
    }
    this.data.mediaAssets = Array.from(byId.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 500);

    // Ensure active logo/profile/portfolio pointers stay synced even after cold start / redeploy
    const latestLogo = this.data.mediaAssets.find((m) => m.category === 'logo');
    if (latestLogo && !this.data.settings.logoUrl) {
      this.data.settings.logoUrl = latestLogo.url;
      this.data.settings.logoVariants = latestLogo.variants;
      this.data.settings.logoVersion = new Date(latestLogo.updatedAt).getTime() || 1;
    }
    const latestProfile = this.data.mediaAssets.find((m) => m.category === 'profile');
    if (latestProfile && !this.data.settings.profileImageUrl) {
      this.data.settings.profileImageUrl = latestProfile.url;
      this.data.settings.profileImageVariants = latestProfile.variants;
    }
    for (const asset of this.data.mediaAssets) {
      if (asset.category === 'portfolio' && asset.entityKey && !this.data.portfolioImages![asset.entityKey]) {
        this.data.portfolioImages![asset.entityKey] = {
          url: asset.url,
          variants: asset.variants,
          objectKey: asset.objectKey,
          updatedAt: asset.updatedAt,
        };
      }
    }
  }

  public getMediaAssets(category?: MediaAssetCategory | string): MediaAssetRecord[] {
    this.ensureMediaCollections();
    const list = this.data.mediaAssets || [];
    if (!category || category === 'all') return list;
    return list.filter((m) => m.category === category);
  }

  public getPublicMediaConfig(): PublicMediaConfig {
    this.ensureMediaCollections();
    const logoUrl =
      typeof this.data.settings.logoUrl === 'string' && this.data.settings.logoUrl.trim()
        ? this.data.settings.logoUrl.trim()
        : '/images/smart-tech-logo.png';
    const logoVersion =
      typeof this.data.settings.logoVersion === 'number' &&
      Number.isFinite(this.data.settings.logoVersion) &&
      this.data.settings.logoVersion > 0
        ? this.data.settings.logoVersion
        : 1;
    return {
      logoUrl,
      logoVersion,
      logoVariants: this.data.settings.logoVariants,
      profileImageUrl: this.data.settings.profileImageUrl,
      portfolioImages: { ...(this.data.portfolioImages || {}) },
    };
  }

  public async recordUploadedMedia(
    asset: MediaAssetRecord,
    actor = 'Admin'
  ): Promise<{ asset: MediaAssetRecord; previousUrl?: string }> {
    this.ensureMediaCollections();
    let previousUrl: string | undefined;

    // Capture in-memory rollback snapshot before mutating state
    const prevMediaAssets = [...(this.data.mediaAssets || [])];
    const prevSettings = { ...this.data.settings };
    const prevPortfolioImages = { ...(this.data.portfolioImages || {}) };
    let prevDemoSnapshot: {
      index: number;
      thumbnail: string;
      thumbnailVariants?: Record<string, string>;
      updatedAt: string;
    } | null = null;

    // 1. Insert metadata record into media library (newest first, max 500)
    this.data.mediaAssets = [
      asset,
      ...prevMediaAssets.filter((item) => item.id !== asset.id),
    ].slice(0, 500);

    // 2. Bind permanent URL to its domain entity ONLY now that upload succeeded
    if (asset.category === 'logo') {
      previousUrl = this.data.settings.logoUrl;
      this.data.settings.logoUrl = asset.url;
      this.data.settings.logoVariants = asset.variants;
      this.data.settings.logoVersion = Date.now();
    } else if (asset.category === 'profile') {
      previousUrl = this.data.settings.profileImageUrl;
      this.data.settings.profileImageUrl = asset.url;
      this.data.settings.profileImageVariants = asset.variants;
    } else if (asset.category === 'portfolio' && asset.entityKey) {
      previousUrl = this.data.portfolioImages![asset.entityKey]?.url;
      this.data.portfolioImages![asset.entityKey] = {
        url: asset.url,
        variants: asset.variants,
        objectKey: asset.objectKey,
        updatedAt: asset.updatedAt,
      };
    } else if (asset.category === 'demo' && asset.entityKey) {
      this.ensureDemoCollections();
      const targetIndex = (this.data.demoRegistry || []).findIndex(
        (d) =>
          d.id.toUpperCase() === asset.entityKey!.toUpperCase() ||
          d.slug.toLowerCase() === asset.entityKey!.toLowerCase()
      );
      if (targetIndex >= 0) {
        const targetDemo = this.data.demoRegistry![targetIndex];
        prevDemoSnapshot = {
          index: targetIndex,
          thumbnail: targetDemo.thumbnail,
          thumbnailVariants: targetDemo.thumbnailVariants,
          updatedAt: targetDemo.updatedAt,
        };
        previousUrl = targetDemo.thumbnail;
        targetDemo.thumbnail = asset.url;
        targetDemo.thumbnailVariants = asset.variants;
        targetDemo.updatedAt = asset.updatedAt;
      }
    }

    // 3. Persist normalized media_assets table & app_state snapshot in PostgreSQL
    try {
      if (isPostgresConfigured) {
        const pgOk = await upsertMediaAssetInPostgres(asset);
        if (!pgOk) {
          throw new Error('Gagal menyimpan metadata gambar ke tabel media_assets PostgreSQL.');
        }
      }

      this.logActivity(
        actor,
        asset.category === 'demo' ? 'Demo' : 'Settings',
        `Upload Media (${asset.category})`,
        `${asset.originalFilename} -> ${asset.url} (${asset.storageProvider}, ${Math.round(asset.sizeBytes / 1024)} KB)`
      );

      this.saveData();
      await this.flushToStorage();
    } catch (err) {
      // Restore in-memory state cleanly so caller can roll back newly uploaded storage object
      this.data.mediaAssets = prevMediaAssets;
      this.data.settings = prevSettings;
      this.data.portfolioImages = prevPortfolioImages;
      if (prevDemoSnapshot && this.data.demoRegistry?.[prevDemoSnapshot.index]) {
        const targetDemo = this.data.demoRegistry[prevDemoSnapshot.index];
        targetDemo.thumbnail = prevDemoSnapshot.thumbnail;
        targetDemo.thumbnailVariants = prevDemoSnapshot.thumbnailVariants;
        targetDemo.updatedAt = prevDemoSnapshot.updatedAt;
      }
      throw err;
    }

    return { asset, previousUrl };
  }

  public async deleteMediaAsset(
    assetId: string,
    actor = 'Admin'
  ): Promise<MediaAssetRecord | null> {
    this.ensureMediaCollections();
    const list = this.data.mediaAssets || [];
    const target = list.find((item) => item.id === assetId);
    if (!target) return null;

    this.data.mediaAssets = list.filter((item) => item.id !== assetId);

    // If deleting the active logo, fall back to static /public logo (or next latest logo asset)
    if (target.category === 'logo' && this.data.settings.logoUrl === target.url) {
      const nextLogo = this.data.mediaAssets.find((item) => item.category === 'logo');
      if (nextLogo) {
        this.data.settings.logoUrl = nextLogo.url;
        this.data.settings.logoVariants = nextLogo.variants;
      } else {
        this.data.settings.logoUrl = '/images/smart-tech-logo.png';
        this.data.settings.logoVariants = undefined;
      }
      this.data.settings.logoVersion = Date.now();
    }

    if (target.category === 'profile' && this.data.settings.profileImageUrl === target.url) {
      const nextProfile = this.data.mediaAssets.find((item) => item.category === 'profile');
      this.data.settings.profileImageUrl = nextProfile?.url;
      this.data.settings.profileImageVariants = nextProfile?.variants;
    }

    if (
      target.category === 'portfolio' &&
      target.entityKey &&
      this.data.portfolioImages?.[target.entityKey]?.url === target.url
    ) {
      const nextPortfolio = this.data.mediaAssets.find(
        (item) => item.category === 'portfolio' && item.entityKey === target.entityKey
      );
      if (nextPortfolio) {
        this.data.portfolioImages[target.entityKey] = {
          url: nextPortfolio.url,
          variants: nextPortfolio.variants,
          objectKey: nextPortfolio.objectKey,
          updatedAt: nextPortfolio.updatedAt,
        };
      } else {
        delete this.data.portfolioImages[target.entityKey];
      }
    }

    this.logActivity(
      actor,
      target.category === 'demo' ? 'Demo' : 'Settings',
      `Hapus Media (${target.category})`,
      `${target.originalFilename} (${target.id})`
    );

    this.saveData();
    await deleteMediaAssetInPostgres(assetId);
    await this.flushToStorage();

    return target;
  }

  // ==========================================================================
  // PRICING PACKAGES MANAGEMENT (Admin Configurable, Single Source of Truth)
  // ==========================================================================
  private cloneDefaultPricingPackages(): PricingPackageConfig[] {
    return PRICING_PACKAGES.map((pkg) => ({
      ...pkg,
      highlights: [...pkg.highlights],
      allFeatures: [...pkg.allFeatures],
      serviceBoundaries: [...pkg.serviceBoundaries],
      deliverables: [...pkg.deliverables],
      addOns: pkg.addOns.map((a) => ({ ...a })),
      relevantDemoSlugs: [...pkg.relevantDemoSlugs],
    }));
  }

  public getPricingPackages(includeInactive = false): PricingPackageConfig[] {
    if (
      !this.data.pricingPackages ||
      !Array.isArray(this.data.pricingPackages) ||
      this.data.pricingPackages.length === 0 ||
      (this.data.pricingVersion ?? 0) < 3
    ) {
      this.data.pricingPackages = this.cloneDefaultPricingPackages();
    }
    this.data.pricingVersion = PRICING_DATA_VERSION;

    const sorted = [...this.data.pricingPackages].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    return includeInactive ? sorted : sorted.filter((pkg) => pkg.isActive !== false);
  }

  public updatePricingPackages(packages: PricingPackageConfig[], actor = 'Admin'): PricingPackageConfig[] {
    const normalized = packages
      .map((pkg, idx) => ({
        ...pkg,
        order: Number.isFinite(pkg.order) && pkg.order > 0 ? Math.round(pkg.order) : idx + 1,
        isActive: pkg.isActive !== false,
      }))
      .sort((a, b) => a.order - b.order);

    this.data.pricingPackages = normalized;
    this.data.pricingVersion = PRICING_DATA_VERSION;
    this.logActivity(
      actor,
      'Settings',
      'Update Paket & Harga Layanan',
      `Memperbarui ${normalized.length} paket layanan publik (${normalized.filter((p) => p.isActive).length} aktif)`
    );
    this.saveData();
    return normalized;
  }

  public resetPricingPackages(actor = 'Admin'): PricingPackageConfig[] {
    this.data.pricingPackages = this.cloneDefaultPricingPackages();
    this.data.pricingVersion = PRICING_DATA_VERSION;
    this.logActivity(
      actor,
      'Settings',
      'Reset Paket & Harga Website Development',
      'Mengembalikan 4 paket Website Development ke konfigurasi standar'
    );
    this.saveData();
    return this.getPricingPackages(true);
  }

  // ==========================================================================
  // DIGITAL MARKETING PRICING MANAGEMENT (Google Ads Management Fee Only)
  // ==========================================================================
  private cloneDefaultDigitalMarketingPackages(): DigitalMarketingPackageConfig[] {
    return DIGITAL_MARKETING_PACKAGES.map((pkg) => ({
      ...pkg,
      features: [...pkg.features],
    }));
  }

  public getDigitalMarketingPackages(includeInactive = false): DigitalMarketingPackageConfig[] {
    if (
      !this.data.digitalMarketingPackages ||
      !Array.isArray(this.data.digitalMarketingPackages) ||
      this.data.digitalMarketingPackages.length === 0 ||
      (this.data.pricingVersion ?? 0) < 3
    ) {
      this.data.digitalMarketingPackages = this.cloneDefaultDigitalMarketingPackages();
    }

    const sorted = [...this.data.digitalMarketingPackages].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    return includeInactive ? sorted : sorted.filter((pkg) => pkg.isActive !== false);
  }

  public updateDigitalMarketingPackages(
    packages: DigitalMarketingPackageConfig[],
    actor = 'Admin'
  ): DigitalMarketingPackageConfig[] {
    const normalized = packages
      .map((pkg, idx) => ({
        ...pkg,
        serviceCategory: 'digital-marketing' as const,
        managementFeeLabel: 'Management Fee Only',
        adBudgetNotice: 'Advertising Budget Not Included',
        order: Number.isFinite(pkg.order) && pkg.order > 0 ? Math.round(pkg.order) : idx + 1,
        isActive: pkg.isActive !== false,
      }))
      .sort((a, b) => a.order - b.order);

    this.data.digitalMarketingPackages = normalized;
    this.logActivity(
      actor,
      'Settings',
      'Update Paket Google Ads Management',
      `Memperbarui ${normalized.length} paket Digital Marketing (${normalized.filter((p) => p.isActive).length} aktif)`
    );
    this.saveData();
    return normalized;
  }

  public resetDigitalMarketingPackages(actor = 'Admin'): DigitalMarketingPackageConfig[] {
    this.data.digitalMarketingPackages = this.cloneDefaultDigitalMarketingPackages();
    this.logActivity(
      actor,
      'Settings',
      'Reset Paket Google Ads Management',
      'Mengembalikan 4 paket Digital Marketing (Google Ads Management) ke konfigurasi standar'
    );
    this.saveData();
    return this.getDigitalMarketingPackages(true);
  }

  // ==========================================================================
  // MOBILE APPLICATION DEVELOPMENT PRICING MANAGEMENT
  // ==========================================================================
  private cloneDefaultMobileAppPackages(): MobileAppPackageConfig[] {
    return MOBILE_APP_PACKAGES.map((pkg) => ({
      ...pkg,
      features: [...pkg.features],
      platformPrices: {
        Android: { ...pkg.platformPrices.Android },
        iOS: { ...pkg.platformPrices.iOS },
        'Android + iOS': { ...pkg.platformPrices['Android + iOS'] },
      },
    }));
  }

  public getMobileAppPackages(includeInactive = false): MobileAppPackageConfig[] {
    if (
      !this.data.mobileAppPackages ||
      !Array.isArray(this.data.mobileAppPackages) ||
      this.data.mobileAppPackages.length === 0
    ) {
      this.data.mobileAppPackages = this.cloneDefaultMobileAppPackages();
    }

    const sorted = [...this.data.mobileAppPackages].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
    return includeInactive ? sorted : sorted.filter((pkg) => pkg.isActive !== false);
  }

  public updateMobileAppPackages(
    packages: MobileAppPackageConfig[],
    actor = 'Admin'
  ): MobileAppPackageConfig[] {
    const normalized = packages
      .map((pkg, idx) => ({
        ...pkg,
        serviceCategory: 'mobile-application' as const,
        billingPeriod: 'one-time' as const,
        order: Number.isFinite(pkg.order) && pkg.order > 0 ? Math.round(pkg.order) : idx + 1,
        isActive: pkg.isActive !== false,
      }))
      .sort((a, b) => a.order - b.order);

    this.data.mobileAppPackages = normalized;
    this.logActivity(
      actor,
      'Settings',
      'Update Paket Mobile Application Development',
      `Memperbarui ${normalized.length} paket Mobile Application Development (${normalized.filter((p) => p.isActive).length} aktif)`
    );
    this.saveData();
    return normalized;
  }

  public resetMobileAppPackages(actor = 'Admin'): MobileAppPackageConfig[] {
    this.data.mobileAppPackages = this.cloneDefaultMobileAppPackages();
    this.logActivity(
      actor,
      'Settings',
      'Reset Paket Mobile Application Development',
      'Mengembalikan 4 paket Mobile Application Development ke konfigurasi standar'
    );
    this.saveData();
    return this.getMobileAppPackages(true);
  }

  // ==========================================================================
  // SERVICES CATALOG MANAGEMENT (Website Dev, Mobile App & Digital Marketing)
  // ==========================================================================
  private cloneDefaultServiceCatalog(): ServiceCatalogItem[] {
    return DEFAULT_SERVICE_CATALOG.map((item) => ({
      ...item,
      features: [...item.features],
      benefits: item.benefits ? [...item.benefits] : undefined,
    }));
  }

  private getCategorySortRank(cat: ServiceLineCategory): number {
    if (cat === 'website-development') return 1;
    if (cat === 'mobile-application') return 2;
    return 3;
  }

  public getServiceCatalog(
    category?: ServiceLineCategory,
    includeInactive = false
  ): ServiceCatalogItem[] {
    if (
      !this.data.serviceCatalog ||
      !Array.isArray(this.data.serviceCatalog) ||
      this.data.serviceCatalog.length === 0
    ) {
      this.data.serviceCatalog = this.cloneDefaultServiceCatalog();
      this.data.serviceCatalogVersion = SERVICE_CATALOG_VERSION;
    } else if ((this.data.serviceCatalogVersion ?? 0) < SERVICE_CATALOG_VERSION) {
      // Non-destructive migration: preserve existing Website Dev & Digital Marketing items while adding Mobile App capabilities
      const existingIds = new Set(this.data.serviceCatalog.map((i) => i.id));
      const missingMobile = MOBILE_APPLICATION_SERVICES.filter((m) => !existingIds.has(m.id)).map((item) => ({
        ...item,
        features: [...item.features],
        benefits: item.benefits ? [...item.benefits] : undefined,
      }));
      if (missingMobile.length > 0) {
        this.data.serviceCatalog = [...this.data.serviceCatalog, ...missingMobile];
      }
      this.data.serviceCatalogVersion = SERVICE_CATALOG_VERSION;
    }

    let list = [...this.data.serviceCatalog].sort((a, b) => {
      const rankDiff = this.getCategorySortRank(a.category) - this.getCategorySortRank(b.category);
      if (rankDiff !== 0) return rankDiff;
      return (a.order ?? 99) - (b.order ?? 99);
    });
    if (category) {
      list = list.filter((item) => item.category === category);
    }
    return includeInactive ? list : list.filter((item) => item.isActive !== false);
  }

  public updateServiceCatalog(
    items: ServiceCatalogItem[],
    actor = 'Admin'
  ): ServiceCatalogItem[] {
    const normalized = items
      .map((item, idx) => ({
        ...item,
        order: Number.isFinite(item.order) && item.order > 0 ? Math.round(item.order) : idx + 1,
        isActive: item.isActive !== false,
      }))
      .sort((a, b) => {
        const rankDiff = this.getCategorySortRank(a.category) - this.getCategorySortRank(b.category);
        if (rankDiff !== 0) return rankDiff;
        return a.order - b.order;
      });

    this.data.serviceCatalog = normalized;
    this.data.serviceCatalogVersion = SERVICE_CATALOG_VERSION;
    this.logActivity(
      actor,
      'Settings',
      'Update Katalog Layanan',
      `Memperbarui ${normalized.length} layanan (${normalized.filter((s) => s.isActive).length} aktif)`
    );
    this.saveData();
    return normalized;
  }

  public resetServiceCatalog(actor = 'Admin'): ServiceCatalogItem[] {
    this.data.serviceCatalog = this.cloneDefaultServiceCatalog();
    this.data.serviceCatalogVersion = SERVICE_CATALOG_VERSION;
    this.logActivity(
      actor,
      'Settings',
      'Reset Katalog Layanan',
      'Mengembalikan seluruh layanan Website Development, Mobile Application Development & Digital Marketing ke standar'
    );
    this.saveData();
    return this.getServiceCatalog(undefined, true);
  }

  // ==========================================================================
  // SEED DATA GENERATOR
  // ==========================================================================
  private getSeedData(): AdminStoreData {
    return {
      leads: this.getSeedLeads(),
      pricingPackages: this.cloneDefaultPricingPackages(),
      mobileAppPackages: this.cloneDefaultMobileAppPackages(),
      digitalMarketingPackages: this.cloneDefaultDigitalMarketingPackages(),
      pricingVersion: PRICING_DATA_VERSION,
      serviceCatalog: this.cloneDefaultServiceCatalog(),
      serviceCatalogVersion: SERVICE_CATALOG_VERSION,
      marketingAccounts: [],
      marketingSessions: [],
      marketingReferrals: [],
      marketingCommissions: [],
      marketingCommissionPayments: [],
      referralSettings: {
        defaultCommissionRate: 10,
        attributionWindowDays: 30,
        allowManualReferralCode: true,
        updatedAt: new Date().toISOString(),
        updatedBy: 'System',
      },
      consultations: [
        {
          id: 'CNS-2026-001',
          name: 'Budi Santoso',
          email: 'budi@nusantaragroup.id',
          phone: '+62 812-9876-5432',
          company: 'PT Nusantara Retailindo',
          category: 'ecommerce',
          categoryName: 'Toko Online & E-Commerce',
          budget: '15-30',
          budgetRange: 'Rp 25.000.000 – Rp 35.000.000',
          message: 'Membutuhkan platform OmniCommerce headless dengan integrasi payment gateway dan WhatsApp order notification.',
          priority: 'Tinggi',
          status: 'Proyek Dimulai',
          consultationDate: '2026-10-04T10:00:00Z',
          consultationNotes: 'Diskusi requirement FSD berjalan lancar. Klien menyetujui proposal arsitektur headless.',
          assignedTo: 'Aditya Pratama (Technical Lead)',
          clientId: 'CLI-001',
          proposalId: 'PROP-2026-001',
          projectId: 'PRJ-2026-01',
          createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
          updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
          history: [
            { date: new Date(Date.now() - 86400000 * 12).toISOString(), user: 'Sistem', status: 'Baru Masuk', note: 'Permintaan konsultasi diterima dari website publik.' },
            { date: new Date(Date.now() - 86400000 * 11).toISOString(), user: 'Aditya Pratama', status: 'Ditinjau', note: 'Kebutuhan teknis masuk dalam spesifikasi arsitektur enterprise.' },
            { date: new Date(Date.now() - 86400000 * 9).toISOString(), user: 'Aditya Pratama', status: 'Jadwal Konsultasi', note: 'Discovery call meeting teknis dijadwalkan via Google Meet.' },
            { date: new Date(Date.now() - 86400000 * 6).toISOString(), user: 'Aditya Pratama', status: 'Proposal Dibuat', note: 'Proposal PROP-2026-001 berhasil dikirim ke klien.' },
            { date: new Date(Date.now() - 86400000 * 3).toISOString(), user: 'Budi Santoso (Klien)', status: 'Kesepakatan', note: 'Proposal disetujui, invoice DP diterbitkan.' },
            { date: new Date(Date.now() - 86400000 * 2).toISOString(), user: 'Aditya Pratama', status: 'Proyek Dimulai', note: 'DP telah diverifikasi, sprint kickoff fase 1 dimulai.' }
          ]
        },
        {
          id: 'CNS-2026-002',
          name: 'Siti Rahmawati',
          email: 'siti@karyacreative.com',
          phone: '+62 856-7890-1234',
          company: 'Karya Creative Agency',
          category: 'webapp',
          categoryName: 'Aplikasi Bisnis / Internal Tool',
          budget: '15-30',
          budgetRange: 'Rp 15.000.000 – Rp 25.000.000',
          message: 'Perlu dashboard sistem approval manajemen aset kreatif, tracking deadline revisi, dan portal kolaborasi vendor.',
          priority: 'Tinggi',
          status: 'Menunggu Persetujuan',
          consultationDate: '2026-10-11T14:00:00Z',
          consultationNotes: 'Proposal penawaran v1.0 sudah dikirimkan via email & WhatsApp. Klien sedang mengkaji klausul SLA.',
          assignedTo: 'Aditya Pratama (Technical Lead)',
          clientId: 'CLI-002',
          proposalId: 'PROP-2026-002',
          createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
          updatedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
          history: [
            { date: new Date(Date.now() - 86400000 * 4).toISOString(), user: 'Sistem', status: 'Baru Masuk', note: 'Permintaan masuk dari formulir konsultasi.' },
            { date: new Date(Date.now() - 86400000 * 3).toISOString(), user: 'Aditya Pratama', status: 'Dihubungi', note: 'Follow up via WhatsApp resmi.' },
            { date: new Date(Date.now() - 86400000 * 1).toISOString(), user: 'Aditya Pratama', status: 'Menunggu Persetujuan', note: 'Proposal PROP-2026-002 dikirimkan ke PIC.' }
          ]
        },
        {
          id: 'CNS-2026-003',
          name: 'Hendrawan Pratama',
          email: 'hendra@megaprolog.co.id',
          phone: '+62 813-1122-3344',
          company: 'PT Megaprolog Logistik',
          category: 'marketplace',
          categoryName: 'Booking & Marketplace',
          budget: '30-50',
          budgetRange: 'Rp 35.000.000 – Rp 50.000.000+',
          message: 'Membutuhkan platform marketplace armada truk logistik dengan dispatch realtime, pelacakan GPS, dan otomasi invoice.',
          priority: 'Tinggi',
          status: 'Ditinjau',
          consultationDate: '2026-10-15T13:30:00Z',
          consultationNotes: 'Skala enterprise, membutuhkan arsitektur event-driven dan cloud auto-scaling.',
          assignedTo: 'Rangga Prawira (Cloud Architect)',
          createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
          updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
          history: [
            { date: new Date(Date.now() - 3600000 * 6).toISOString(), user: 'Sistem', status: 'Baru Masuk', note: 'Inquiry diterima via form landing page.' },
            { date: new Date(Date.now() - 3600000 * 2).toISOString(), user: 'Aditya Pratama', status: 'Ditinjau', note: 'Ditugaskan ke Cloud Architect untuk analisis arsitektur armada.' }
          ]
        },
        {
          id: 'CNS-2026-004',
          name: 'dr. Melinda Kusuma',
          email: 'melinda@kliniksehatprima.id',
          phone: '+62 818-4455-6677',
          company: 'Klinik Sehat Prima',
          category: 'website',
          categoryName: 'Website (Landing Page / Company Profile)',
          budget: '5-15',
          budgetRange: 'Rp 6.000.000 – Rp 12.000.000',
          message: 'Website profil klinik spesialis dengan sistem booking janji temu dokter dokter dan integrasi WhatsApp.',
          priority: 'Sedang',
          status: 'Baru Masuk',
          assignedTo: 'Sarah Lestari (Product Lead)',
          createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
          updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
          history: [
            { date: new Date(Date.now() - 3600000 * 2).toISOString(), user: 'Sistem', status: 'Baru Masuk', note: 'Inquiry baru menunggu peninjauan awal Technical Lead.' }
          ]
        }
      ],
      clients: [
        {
          id: 'CLI-001',
          name: 'Budi Santoso',
          company: 'PT Nusantara Retailindo',
          email: 'budi@nusantaragroup.id',
          phone: '+62 812-9876-5432',
          industry: 'Retail & Consumer Goods',
          type: 'Klien Aktif',
          address: 'Gedung Menara Batavia Lt. 15, Jl. KH Mas Mansyur, Jakarta Pusat',
          portalAccessCode: 'NTR-2026',
          totalValue: 25000000,
          projectsCount: 1,
          notes: 'Klien prioritas skala retail enterprise. Komunikasi utama melalui WhatsApp dan Zoom koordinasi mingguan.',
          meetings: [
            { id: 'M-1', date: '2026-10-04', title: 'Discovery & Requirement Analysis FSD', notes: 'Menyepakati spesifikasi arsitektur headless eCommerce.', pic: 'Aditya Pratama' },
            { id: 'M-2', date: '2026-10-11', title: 'Review UI/UX Design System Figma', notes: 'Design disetujui tanpa revisi mayor, langsung lanjut sprint coding.', pic: 'Sarah Lestari' }
          ],
          createdAt: '2026-10-01T08:00:00Z',
          updatedAt: '2026-10-12T10:00:00Z'
        },
        {
          id: 'CLI-002',
          name: 'Siti Rahmawati',
          company: 'Karya Creative Agency',
          email: 'siti@karyacreative.com',
          phone: '+62 856-7890-1234',
          industry: 'Media & Digital Agency',
          type: 'Calon Klien',
          address: 'Ruko Golden Plaza Blok C-12, Fatmawati, Jakarta Selatan',
          portalAccessCode: 'KRY-7788',
          totalValue: 18000000,
          projectsCount: 0,
          notes: 'Menunggu persetujuan dewan direksi untuk proposal sistem approval aset kreatif.',
          meetings: [
            { id: 'M-3', date: '2026-10-10', title: 'Presentasi Solusi Dashboard Internal', notes: 'Demo arsitektur RBAC dan workflow persetujuan.', pic: 'Aditya Pratama' }
          ],
          createdAt: '2026-10-08T09:00:00Z',
          updatedAt: '2026-10-11T16:00:00Z'
        }
      ],
      proposals: [
        {
          id: 'PROP-2026-001',
          consultationId: 'CNS-2026-001',
          clientId: 'CLI-001',
          clientName: 'Budi Santoso',
          clientCompany: 'PT Nusantara Retailindo',
          title: 'Pengembangan OmniCommerce Headless Platform',
          summary: 'Pembangunan platform e-commerce enterprise dengan arsitektur headless, payment gateway ArtoPay, dan otomasi omnichannel.',
          scopeOfWork: [
            'Arsitektur Headless Next.js 15 & PostgreSQL RLS',
            'UI/UX Design System Figma & Responsive Prototype',
            'Integrasi ArtoPay Gateway Webhook (QRIS, VA, Kartu)',
            'Kalkulator Ongkir Kurir Terpadu (JNE, SiCepat, J&T)',
            'Dashboard Manajemen Pesanan & Notifikasi WhatsApp Realtime',
            'Deployment Cloud Production & Garansi Bug 90 Hari'
          ],
          deliverables: [
            'Web Aplikasi Toko Online Responsif',
            'Admin Dashboard Manajemen Produk & Transaksi',
            'Dokumentasi API Swagger & Manual Book Penggunaan',
            '100% Hak Milik Repository Git Source Code'
          ],
          techStack: ['Next.js 15', 'TypeScript', 'Tailwind CSS', 'PostgreSQL', 'Docker', 'ArtoPay'],
          totalPrice: 25000000,
          paymentTerms: {
            dpPercentage: 50,
            dpAmount: 12500000,
            terminPercentage: 30,
            terminAmount: 7500000,
            settlementPercentage: 20,
            settlementAmount: 5000000,
            description: 'DP 50% saat kickoff, Termin 30% setelah prototype disetujui, Pelunasan 20% saat serah terima.'
          },
          timeline: '6 – 8 Minggu Kerja',
          estimatedStartDate: '2026-10-04',
          status: 'Disetujui',
          revisionsCount: 1,
          revisionsHistory: [
            { version: 1, date: '2026-10-05T08:00:00Z', changeNote: 'Draft awal penawaran eCommerce', price: 28000000, user: 'Aditya Pratama' },
            { version: 2, date: '2026-10-06T14:00:00Z', changeNote: 'Penyesuaian termin pembayaran dan diskon kemitraan', price: 25000000, user: 'Aditya Pratama' }
          ],
          approvedAt: '2026-10-06T17:00:00Z',
          createdAt: '2026-10-05T08:00:00Z',
          updatedAt: '2026-10-06T17:00:00Z'
        },
        {
          id: 'PROP-2026-002',
          consultationId: 'CNS-2026-002',
          clientId: 'CLI-002',
          clientName: 'Siti Rahmawati',
          clientCompany: 'Karya Creative Agency',
          title: 'Pengembangan Custom SaaS Dashboard & Asset Approval',
          summary: 'Sistem operasional internal untuk manajemen antrean produksi kreatif, approval aset multi-level, dan audit trail.',
          scopeOfWork: [
            'Perancangan Role-Based Access Control (Admin, Desainer, Klien)',
            'Modul Kanban Approval Asset & Komentar Revisi Realtime',
            'Integrasi Notifikasi Bot WhatsApp & Email Dispatch',
            'Fitur Ekspor Laporan KPI Kinerja Tim (PDF & Excel)'
          ],
          deliverables: [
            'Aplikasi Dashboard Web Kustom',
            'Portal Khusus Review Klien Eksternal',
            'Full Source Code & Database Setup'
          ],
          techStack: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Tailwind CSS'],
          totalPrice: 18000000,
          paymentTerms: {
            dpPercentage: 50,
            dpAmount: 9000000,
            terminPercentage: 0,
            terminAmount: 0,
            settlementPercentage: 50,
            settlementAmount: 9000000,
            description: 'DP 50% di awal kontrak, Pelunasan 50% saat serah terima.'
          },
          timeline: '4 – 5 Minggu Kerja',
          estimatedStartDate: '2026-10-20',
          status: 'Terkirim',
          revisionsCount: 0,
          revisionsHistory: [
            { version: 1, date: '2026-10-11T10:00:00Z', changeNote: 'Penyusunan penawaran sistem approval', price: 18000000, user: 'Aditya Pratama' }
          ],
          createdAt: '2026-10-11T10:00:00Z',
          updatedAt: '2026-10-11T10:00:00Z'
        }
      ],
      projects: [
        {
          id: 'PRJ-2026-01',
          name: 'OmniCommerce Headless Platform',
          clientId: 'CLI-001',
          clientName: 'PT Nusantara Retailindo',
          clientEmail: 'budi@nusantaragroup.id',
          proposalId: 'PROP-2026-001',
          pic: 'Aditya Pratama (Technical Lead)',
          teamMembers: [
            { name: 'Aditya Pratama', role: 'Lead Architect' },
            { name: 'Sarah Lestari', role: 'Lead UI/UX' },
            { name: 'Dimas Wicaksono', role: 'Senior Engineer' }
          ],
          startDate: '2026-10-04',
          deadline: '2026-11-28',
          progressPercentage: 75,
          status: 'Pengerjaan',
          milestones: [
            {
              id: 'PRJ-01-M1',
              title: 'Discovery & Requirement Analysis (FSD)',
              phase: 1,
              status: 'Selesai',
              dueDate: '2026-10-08',
              desc: 'Penyusunan arsitektur data & scope deliverables disetujui bersama klien.',
              deliverables: ['Dokumen FSD v1.2', 'Database Schema Diagram'],
              approvedByClient: true
            },
            {
              id: 'PRJ-01-M2',
              title: 'UI/UX Design System & Interactive Prototype',
              phase: 2,
              status: 'Selesai',
              dueDate: '2026-10-18',
              desc: 'Design system Figma disetujui untuk tampilan desktop dan mobile.',
              deliverables: ['Figma Prototype', 'Komponen UI Design System'],
              approvedByClient: true
            },
            {
              id: 'PRJ-01-M3',
              title: 'Core Development & ArtoPay Gateway Integration',
              phase: 3,
              status: 'Sedang Berjalan',
              dueDate: '2026-11-08',
              desc: 'Integrasi webhook ArtoPay, keranjang belanja, checkout QRIS/VA, dan database order.',
              deliverables: ['Engine Checkout', 'Webhook Gateway', 'Portal Admin Produk']
            },
            {
              id: 'PRJ-01-M4',
              title: 'Quality Assurance, Load Test & Cloud Deployment',
              phase: 4,
              status: 'Menunggu',
              dueDate: '2026-11-28',
              desc: 'Audit performa Core Web Vitals, pengujian keamanan, dan serah terima 100% hak milik kode.',
              deliverables: ['Laporan QA 99.9% Uptime', 'Akses Repo Git Penuh', 'Handover BAST']
            }
          ],
          tasks: [
            { id: 'T-01', milestoneId: 'PRJ-01-M3', title: 'Implementasi Webhook Signature Validator ArtoPay', assignee: 'Aditya Pratama', status: 'Done', priority: 'Tinggi', dueDate: '2026-10-14' },
            { id: 'T-02', milestoneId: 'PRJ-01-M3', title: 'Pengembangan Filter Kategori & Search Realtime', assignee: 'Dimas Wicaksono', status: 'In Progress', priority: 'Sedang', dueDate: '2026-10-22' },
            { id: 'T-03', milestoneId: 'PRJ-01-M3', title: 'Integrasi WhatsApp Order Confirmation Gateway', assignee: 'Dimas Wicaksono', status: 'In Progress', priority: 'Sedang', dueDate: '2026-10-25' },
            { id: 'T-04', milestoneId: 'PRJ-01-M4', title: 'Load Testing Simulasi 1000 Transaksi Konkuren', assignee: 'Aditya Pratama', status: 'To Do', priority: 'Tinggi', dueDate: '2026-11-15' }
          ],
          revisions: [
            {
              id: 'REV-01',
              submittedDate: '2026-10-12',
              requestedBy: 'Budi Santoso (Klien)',
              title: 'Penambahan Kolom Nomor Resi Otomatis pada Email Pelanggan',
              description: 'Klien meminta format template email konfirmasi pengiriman menyertakan tombol lacak langsung ke kurir.',
              status: 'Resolved',
              resolutionNote: 'Sudah diimplementasikan pada sprint 2 dan telah disetujui klien.'
            }
          ],
          files: [
            { id: 'F-01', name: 'FSD_OmniCommerce_v1.2.pdf', category: 'FSD / Spec', size: '2.4 MB', url: '/images/smart-tech-logo.png', uploadedAt: '2026-10-06', allowedForClient: true },
            { id: 'F-02', name: 'Database_Schema_PostgreSQL.sql', category: 'Source / Deployment', size: '145 KB', url: '/images/smart-tech-logo.png', uploadedAt: '2026-10-12', allowedForClient: true },
            { id: 'F-03', name: 'API_Documentation_Swagger.json', category: 'FSD / Spec', size: '68 KB', url: '/images/smart-tech-logo.png', uploadedAt: '2026-10-15', allowedForClient: true }
          ],
          activityLog: [
            { date: '2026-10-04T09:00:00Z', user: 'Aditya Pratama', action: 'Proyek Resmi Dimulai', note: 'Kickoff meeting dan alokasi tim engineer.' },
            { date: '2026-10-08T16:00:00Z', user: 'Sarah Lestari', action: 'Milestone 1 Selesai', note: 'Dokumen FSD v1.2 disetujui klien.' },
            { date: '2026-10-18T14:00:00Z', user: 'Sarah Lestari', action: 'Milestone 2 Selesai', note: 'Design system dan prototype Figma 100% tervalidasi.' }
          ],
          createdAt: '2026-10-04T08:00:00Z',
          updatedAt: '2026-10-18T14:00:00Z'
        }
      ],
      invoices: [
        {
          id: 'INV-2026-001',
          invoiceNumber: 'INV-2026-001',
          projectId: 'PRJ-2026-01',
          projectName: 'OmniCommerce Headless Platform',
          clientId: 'CLI-001',
          clientName: 'PT Nusantara Retailindo',
          clientEmail: 'budi@nusantaragroup.id',
          title: 'DP Tahap 1 (50%) - Kickoff Pengembangan',
          type: 'DP (Uang Muka)',
          amount: 12500000,
          dueDate: '2026-10-07',
          status: 'Lunas',
          paymentUrl: 'https://checkout-sandbox.artopay.id/pay/INV-2026-001',
          paymentMethod: 'BCA Virtual Account (ArtoPay)',
          paidAt: '2026-10-06T15:30:00Z',
          notes: 'Pembayaran DP uang muka proyek telah terverifikasi otomatis.',
          createdAt: '2026-10-04T09:00:00Z',
          updatedAt: '2026-10-06T15:30:00Z'
        },
        {
          id: 'INV-2026-002',
          invoiceNumber: 'INV-2026-002',
          projectId: 'PRJ-2026-01',
          projectName: 'OmniCommerce Headless Platform',
          clientId: 'CLI-001',
          clientName: 'PT Nusantara Retailindo',
          clientEmail: 'budi@nusantaragroup.id',
          title: 'Termin 2 (30%) - Progress Prototype & Core Engine',
          type: 'Termin Berkala',
          amount: 7500000,
          dueDate: '2026-10-21',
          status: 'Lunas',
          paymentUrl: 'https://checkout-sandbox.artopay.id/pay/INV-2026-002',
          paymentMethod: 'QRIS Dinamis (ArtoPay)',
          paidAt: '2026-10-18T10:15:00Z',
          notes: 'Pembayaran termin kedua progress pembangunan sistem.',
          createdAt: '2026-10-14T11:00:00Z',
          updatedAt: '2026-10-18T10:15:00Z'
        },
        {
          id: 'INV-2026-003',
          invoiceNumber: 'INV-2026-003',
          projectId: 'PRJ-2026-01',
          projectName: 'OmniCommerce Headless Platform',
          clientId: 'CLI-001',
          clientName: 'PT Nusantara Retailindo',
          clientEmail: 'budi@nusantaragroup.id',
          title: 'Pelunasan Akhir (20%) - Handover & Go-Live',
          type: 'Pelunasan Akhir',
          amount: 5000000,
          dueDate: '2026-11-28',
          status: 'Menunggu Pembayaran',
          paymentMethod: 'Transfer Bank Manual (BCA)',
          notes: 'Tagihan pelunasan akhir sebelum penyerahan hak akses server production.',
          createdAt: '2026-10-18T11:00:00Z',
          updatedAt: '2026-10-18T11:00:00Z'
        }
      ],
      calendarEvents: [
        {
          id: 'EVT-01',
          title: 'Discovery Meeting Teknis: PT Nusantara Retailindo',
          type: 'Konsultasi',
          date: '2026-10-14',
          time: '10:00 – 11:30 WIB',
          clientName: 'Budi Santoso',
          relatedId: 'CNS-2026-001',
          relatedType: 'consultation',
          status: 'Selesai',
          location: 'Google Meet (meet.google.com/smt-tech-demo)'
        },
        {
          id: 'EVT-02',
          title: 'Presentasi Proposal: Karya Creative Agency',
          type: 'Review Klien',
          date: '2026-10-16',
          time: '14:00 – 15:00 WIB',
          clientName: 'Siti Rahmawati',
          relatedId: 'PROP-2026-002',
          relatedType: 'consultation',
          status: 'Terkonfirmasi',
          location: 'Office Meeting / Hybrid'
        },
        {
          id: 'EVT-03',
          title: 'Demo Mingguan Milestone 3: OmniCommerce Headless',
          type: 'Milestone',
          date: '2026-10-24',
          time: '15:30 – 16:30 WIB',
          clientName: 'PT Nusantara Retailindo',
          relatedId: 'PRJ-2026-01',
          relatedType: 'project',
          status: 'Terkonfirmasi',
          location: 'Staging Server Demo'
        },
        {
          id: 'EVT-04',
          title: 'Target Go-Live & Serah Terima: OmniCommerce Platform',
          type: 'Deadline',
          date: '2026-11-28',
          time: '09:00 – 17:00 WIB',
          clientName: 'PT Nusantara Retailindo',
          relatedId: 'PRJ-2026-01',
          relatedType: 'project',
          status: 'Menunggu',
          location: 'Cloud Production Deployment'
        }
      ],
      documents: [
        {
          id: 'DOC-001',
          title: 'Kontrak_Kemitraan_Pengembangan_Software_PT_Nusantara.pdf',
          type: 'Kontrak Resmi',
          relatedProject: 'OmniCommerce Headless Platform',
          relatedClient: 'PT Nusantara Retailindo',
          fileSize: '3.1 MB',
          accessLevel: 'Dibagikan ke Klien',
          url: '/images/smart-tech-logo.png',
          updatedAt: '2026-10-06'
        },
        {
          id: 'DOC-002',
          title: 'Functional_Specification_Document_FSD_v1.2.pdf',
          type: 'FSD Spesifikasi',
          relatedProject: 'OmniCommerce Headless Platform',
          relatedClient: 'PT Nusantara Retailindo',
          fileSize: '2.4 MB',
          accessLevel: 'Dibagikan ke Klien',
          url: '/images/smart-tech-logo.png',
          updatedAt: '2026-10-08'
        },
        {
          id: 'DOC-003',
          title: 'Proposal_Penawaran_Resmi_PROP-2026-002.pdf',
          type: 'Kontrak Resmi',
          relatedProject: 'Custom SaaS Dashboard',
          relatedClient: 'Karya Creative Agency',
          fileSize: '1.9 MB',
          accessLevel: 'Dibagikan ke Klien',
          url: '/images/smart-tech-logo.png',
          updatedAt: '2026-10-11'
        },
        {
          id: 'DOC-004',
          title: 'Standard_Operating_Procedure_Security_Audit.pdf',
          type: 'SRS Teknis',
          relatedProject: 'Internal Smart Tech',
          relatedClient: 'Smart Tech Studio',
          fileSize: '840 KB',
          accessLevel: 'Internal Admin',
          url: '/images/smart-tech-logo.png',
          updatedAt: '2026-10-13'
        }
      ],
      activityLogs: [
        {
          id: 'LOG-001',
          timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
          user: 'Aditya Pratama (Admin)',
          module: 'Consultation',
          action: 'Tinjau Inquiry',
          details: 'Menugaskan inquiry dr. Melinda Kusuma ke Product Lead.'
        },
        {
          id: 'LOG-002',
          timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
          user: 'Sistem Gateway',
          module: 'Invoice',
          action: 'Verifikasi Pembayaran',
          details: 'Invoice INV-2026-002 sebesar Rp 7.500.000 terverifikasi LUNAS via QRIS ArtoPay.'
        },
        {
          id: 'LOG-003',
          timestamp: new Date(Date.now() - 3600000 * 18).toISOString(),
          user: 'Sarah Lestari (Designer)',
          module: 'Project',
          action: 'Update Milestone',
          details: 'Milestone 2 (UI/UX Design System) ditandai Selesai.'
        },
        {
          id: 'LOG-004',
          timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
          user: 'Budi Santoso (Klien)',
          module: 'Portal',
          action: 'Akses Client Portal',
          details: 'Klien login ke portal dengan kode akses NTR-2026.'
        }
      ],
      settings: {
        studioName: 'Smart Tech',
        studioEmail: 'info@smarttechindo.com',
        studioPhone: '',
        studioAddress: 'Equity Tower Lt. 22, SCBD, Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan',
        websiteUrl: 'https://smarttech.id',
        bankInfo: {
          bankName: 'Bank Central Asia (BCA)',
          accountNo: '8820-192-881',
          accountName: 'PT SMART TECH REKAYASA DIGITAL'
        },
        artopaySandbox: true,
        defaultDpPercentage: 50,
        teamMembers: [
          { name: 'Aditya Pratama', role: 'Head of Engineering / Technical Lead', email: 'aditya@smarttech.id' },
          { name: 'Sarah Lestari', role: 'Lead UI/UX Product Designer', email: 'sarah@smarttech.id' },
          { name: 'Dimas Wicaksono', role: 'Senior Fullstack Engineer', email: 'dimas@smarttech.id' },
          { name: 'Rangga Prawira', role: 'DevOps & Cloud Architect', email: 'rangga@smarttech.id' }
        ]
      }
    };
  }

  private getSeedLeads(): Lead[] {
    // Never seed hardcoded dummy leads into CRM — only authentic customer leads may exist in CRM.
    return [];
  }

  // ============================================================================
  // DEMO ACCESS GATE, REGISTRY, LEAD DEDUPLICATION & ANALYTICS
  // ============================================================================

  private normalizeWhatsAppCanonical(raw: string): string {
    const digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('8')) return `62${digits}`;
    return digits;
  }

  private normalizeDemoAssetUrl(rawUrl?: string): string {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) return '';
    if (!trimmed.includes('/src/assets/images/')) return trimmed;
    const fileName = trimmed.split('/src/assets/images/').pop() || '';
    if (fileName.startsWith('elane_')) {
      return `/images/demo/boutique/${fileName}`;
    }
    if (fileName.startsWith('tumpang') || fileName.startsWith('marketplace')) {
      return `/images/demo/mobile/${fileName}`;
    }
    return trimmed;
  }

  private migrateLegacyDemoAssets(targetData?: AdminStoreData): boolean {
    const store = targetData || this.data;
    if (!store || !Array.isArray(store.demoRegistry)) return false;
    let changed = false;
    for (const demo of store.demoRegistry) {
      if (demo && typeof demo.thumbnail === 'string') {
        const normalized = this.normalizeDemoAssetUrl(demo.thumbnail);
        if (normalized && normalized !== demo.thumbnail) {
          demo.thumbnail = normalized;
          changed = true;
        }
      }
    }
    return changed;
  }

  private buildDefaultDemoRegistry(): ManagedDemo[] {
    const now = new Date().toISOString();
    const aliasMap: Record<string, string[]> = {
      restoran: ['restaurant'],
      'hotel-resort': ['hotel'],
      'event-venue': ['event', 'venue-event'],
      'wedding-organizer': ['wedding'],
      'developer-properti': ['company-profile'],
      'toko-baju': ['fashion-store'],
    };

    const items: ManagedDemo[] = [
      {
        id: 'DEMO001',
        name: 'Fashion Rental & Boutique (ÉLANE BOUTIQUE)',
        category: 'E-Commerce & Fashion Rental',
        shortDescription:
          'A premium custom fashion boutique website featuring Wedding Collection, Party Wear & Family Collection, Chinese Traditional Wear, online shopping cart, and 3-session rental appointment booking.',
        slug: 'fashion-boutique',
        aliases: ['elane-boutique', 'fashion-rental'],
        targetRoute: '/elane-boutique',
        thumbnail: '/images/demo/boutique/elane_hero_editorial_1797127873114.jpg',
        accentColor: '#6D263D',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
    ];

    DEMO_LIST.forEach((demo, idx) => {
      const num = idx + 2;
      items.push({
        id: `DEMO${String(num).padStart(3, '0')}`,
        name: `${demo.categoryTitle} — ${demo.businessName}`,
        category: demo.industryLabel,
        shortDescription: demo.shortDescription,
        slug: demo.slug,
        aliases: aliasMap[demo.slug] || [],
        targetRoute: `/demo/${demo.slug}`,
        thumbnail: demo.heroImage,
        accentColor: demo.accentColor,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    });

    // Flagship Mobile Application Demos (Demo Aplikasi)
    items.push(
      {
        id: 'DEMO026',
        name: 'TumpangGo — Local Business Super App',
        category: 'Demo Aplikasi · Local Super App',
        shortDescription:
          'Aplikasi super-app ekosistem lokal dengan 3 layanan terintegrasi: Tumpang Food (pesan makan UMKM), Tumpang Pay (PPOB pulsa, data, PLN, tagihan), dan Tumpang Niaga (marketplace produk UMKM).',
        slug: 'tumpanggo',
        aliases: ['tumpang-go', 'local-super-app', 'tumpanggo-app'],
        targetRoute: '/app-demo/tumpanggo',
        thumbnail: '/images/demo/mobile/tumpanggo_app_showcase_1797130702453.jpg',
        accentColor: '#047857',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'DEMO027',
        name: 'Marketplace & E-Commerce Application',
        category: 'Demo Aplikasi · Marketplace & E-Commerce',
        shortDescription:
          'Demo aplikasi mobile marketplace multi-vendor lengkap: Beranda, Kategori, Pencarian, Detail Produk, Keranjang, Checkout, Simulasi Pembayaran, Riwayat Pesanan, Profil, Dashboard Penjual, dan Dashboard Admin.',
        slug: 'marketplace-app',
        aliases: ['marketplace-ecommerce', 'ecommerce-app', 'marketplace-mobile'],
        targetRoute: '/app-demo/marketplace',
        thumbnail: '/images/demo/mobile/marketplace_app_showcase_1797130703584.jpg',
        accentColor: '#2563EB',
        active: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'DEMO028',
        name: 'SMARTPOS — Digital Point of Sale & Accounting System',
        category: 'POS & Accounting',
        shortDescription:
          'Sistem Point of Sale & akuntansi double-entry terintegrasi untuk bisnis ritel, F&B, dan multi-cabang. Dilengkapi kasir POS, manajemen produk & inventori, riwayat transaksi, laporan penjualan, jurnal otomatis, buku besar, laba rugi/neraca, manajemen merchant & role pengguna dengan satu kode akses demo untuk Website dan Android APK.',
        slug: 'smartpos',
        aliases: ['smart-pos', 'pos-accounting'],
        targetRoute: '/demo/smartpos',
        thumbnail: '/images/demo/mobile/smartpos_app_showcase.jpg',
        accentColor: '#176B50',
        active: true,
        createdAt: now,
        updatedAt: now,
      }
    );

    return items;
  }

  private ensureDemoCollections(): void {
    const defaults = this.buildDefaultDemoRegistry();
    if (!Array.isArray(this.data.demoRegistry) || this.data.demoRegistry.length === 0) {
      this.data.demoRegistry = defaults;
    } else {
      // Ensure required flagship demos (fashion-boutique, tumpanggo, marketplace-app, smartpos) always exist
      const requiredSlugs = ['fashion-boutique', 'tumpanggo', 'marketplace-app', 'smartpos'];
      for (const reqSlug of requiredSlugs) {
        if (!this.data.demoRegistry.some((d) => d.slug === reqSlug)) {
          const found = defaults.find((d) => d.slug === reqSlug);
          if (found) {
            if (reqSlug === 'fashion-boutique') {
              this.data.demoRegistry.unshift(found);
            } else {
              this.data.demoRegistry.push(found);
            }
          }
        }
      }
      // Ensure canonical short aliases remain present for seeded demos
      const defaultBySlug = new Map(defaults.map((d) => [d.slug, d]));
      for (const existing of this.data.demoRegistry) {
        const def = defaultBySlug.get(existing.slug);
        if (def && Array.isArray(def.aliases) && def.aliases.length > 0) {
          existing.aliases = Array.from(new Set([...(existing.aliases || []), ...def.aliases]));
        }
        // Keep Online Course demo (kursus-online / DEMO022) metadata synced to CendekiaEdu
        // while preserving its exact ID and slug for full backward compatibility with issued codes.
        if (existing.slug === 'kursus-online' && def && existing.name !== def.name) {
          existing.name = def.name;
          existing.category = def.category;
          existing.shortDescription = def.shortDescription;
          existing.thumbnail = def.thumbnail;
          existing.accentColor = def.accentColor;
        }
      }
      this.migrateLegacyDemoAssets(this.data);
    }
    if (!Array.isArray(this.data.demoRegistrations)) {
      this.data.demoRegistrations = [];
    }
    if (!Array.isArray(this.data.demoAccessCodes)) {
      this.data.demoAccessCodes = [];
    }
    if (!Array.isArray(this.data.demoAccessSessions)) {
      this.data.demoAccessSessions = [];
    }
    if (!Array.isArray(this.data.ownerDemoCodes)) {
      this.data.ownerDemoCodes = [];
    }
    if (!Array.isArray(this.data.demoAccessAuditLogs)) {
      this.data.demoAccessAuditLogs = [];
    }
    if (!Array.isArray(this.data.demoAnalyticsEvents)) {
      this.data.demoAnalyticsEvents = [];
    }
    if (!Array.isArray(this.data.dataDeletionRequests)) {
      this.data.dataDeletionRequests = [];
    }
  }

  public resolveDemoBySlug(rawSlug: string): ManagedDemo | undefined {
    this.ensureDemoCollections();
    const cleaned = String(rawSlug || '')
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');
    if (!cleaned) return undefined;

    return this.data.demoRegistry!.find(
      (d) =>
        d.slug.toLowerCase() === cleaned ||
        d.id.toLowerCase() === cleaned ||
        (Array.isArray(d.aliases) &&
          d.aliases.some((a) => a.toLowerCase() === cleaned))
    );
  }

  public getDemoProductOrigin(preferredOrigin?: string | null): string {
    const envOrigin = String(process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
    if (envOrigin && /^https?:\/\//i.test(envOrigin)) {
      return envOrigin;
    }
    const pref = String(preferredOrigin || '').trim().replace(/\/+$/, '');
    if (pref && /^https?:\/\//i.test(pref)) {
      return pref;
    }
    return this.getPublicReferralBaseUrl();
  }

  /**
   * Resolves the authoritative demo product access URL strictly from the database
   * (`demoRegistry`) by exact `demoId` or `demoSlug`.
   * - Detects conflicts if both `demoId` and `demoSlug` are provided and point to different products.
   * - NEVER guesses URLs from product name or category group label.
   * - NEVER falls back to SmartTech homepage.
   * - Newly created custom products require an explicit valid `demoUrl` before WhatsApp confirmation can be built.
   */
  public resolveDemoProductAccessUrl(params: {
    demoId?: string | null;
    demoSlug?: string | null;
    preferredOrigin?: string | null;
  }): {
    valid: boolean;
    demo?: ManagedDemo;
    url: string;
    source: 'demoUrl' | 'targetRoute' | 'missing';
    error?: string;
  } {
    this.ensureDemoCollections();
    const cleanId = String(params.demoId || '').trim().toLowerCase();
    const cleanSlug = String(params.demoSlug || '').trim().toLowerCase();

    if (!cleanId && !cleanSlug) {
      return {
        valid: false,
        url: '',
        source: 'missing',
        error:
          'Produk demo tidak memiliki ID atau slug valid pada database. Pesan WhatsApp tidak dibuat agar tidak mengirim tautan yang salah.',
      };
    }

    const demoById = cleanId
      ? this.data.demoRegistry!.find((d) => d.id.toLowerCase() === cleanId)
      : undefined;
    const demoBySlug =
      cleanSlug && cleanSlug !== 'all'
        ? this.resolveDemoBySlug(cleanSlug)
        : undefined;

    if (demoById && demoBySlug && demoById.id !== demoBySlug.id) {
      return {
        valid: false,
        url: '',
        source: 'missing',
        error: `Konflik data produk demo: demoId (${params.demoId}) mengarah ke "${demoById.name}", tetapi demoSlug (${params.demoSlug}) mengarah ke "${demoBySlug.name}". Pesan WhatsApp diblokir agar tidak salah tautan.`,
      };
    }

    const demo = demoById || demoBySlug;

    if (!demo) {
      return {
        valid: false,
        url: '',
        source: 'missing',
        error:
          'Konfigurasi produk demo tidak ditemukan di database. Pesan WhatsApp tidak dibuat agar tidak mengirim URL tebakan.',
      };
    }

    const origin = this.getDemoProductOrigin(params.preferredOrigin);

    const resolveCandidate = (
      raw: string,
      source: 'demoUrl' | 'targetRoute'
    ): { valid: boolean; demo: ManagedDemo; url: string; source: 'demoUrl' | 'targetRoute'; error?: string } => {
      const trimmed = raw.trim();
      if (!trimmed) {
        return {
          valid: false,
          demo,
          url: '',
          source,
          error: `URL demo untuk produk "${demo.name}" belum dikonfigurasi di database. Lengkapi URL di menu Manajemen Demo sebelum mengirim konfirmasi WhatsApp.`,
        };
      }
      if (/^https?:\/\//i.test(trimmed)) {
        const checked = validateDemoProductAccessUrl(trimmed, { appOrigin: origin });
        return checked.valid
          ? { valid: true, demo, url: checked.url, source }
          : {
              valid: false,
              demo,
              url: '',
              source,
              error:
                checked.error ||
                `URL demo untuk produk "${demo.name}" tidak valid. Pesan WhatsApp diblokir.`,
            };
      }
      if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
        const fullUrl = `${origin}${trimmed}`;
        const checked = validateDemoProductAccessUrl(fullUrl, { appOrigin: origin });
        return checked.valid
          ? { valid: true, demo, url: checked.url, source }
          : {
              valid: false,
              demo,
              url: '',
              source,
              error:
                checked.error ||
                `Rute demo untuk produk "${demo.name}" mengarah ke halaman umum, bukan website demo produk.`,
            };
      }
      return {
        valid: false,
        demo,
        url: '',
        source,
        error: `Format URL demo untuk produk "${demo.name}" tidak valid (harus diawali https://, http://, atau /).`,
      };
    };

    if (typeof demo.demoUrl === 'string' && demo.demoUrl.trim()) {
      return resolveCandidate(demo.demoUrl, 'demoUrl');
    }

    if (typeof demo.targetRoute === 'string' && demo.targetRoute.trim()) {
      // Only treat targetRoute as a valid live URL if it maps to a real built-in product page.
      // Newly added custom products MUST have an explicit demoUrl configured in Manajemen Demo.
      if (!isBuiltinWorkingDemoRoute(demo.targetRoute)) {
        return {
          valid: false,
          demo,
          url: '',
          source: 'missing',
          error: `URL demo untuk produk baru "${demo.name}" (${demo.id}) belum dikonfigurasi. Buka menu Manajemen Demo dan isi URL website demo produk sebelum membuat pesan WhatsApp konfirmasi.`,
        };
      }
      return resolveCandidate(demo.targetRoute, 'targetRoute');
    }

    return {
      valid: false,
      demo,
      url: '',
      source: 'missing',
      error: `URL demo untuk produk "${demo.name}" (${demo.id}) belum tersedia di database. Konfigurasikan URL demo produk di menu Manajemen Demo sebelum membuat pesan WhatsApp konfirmasi.`,
    };
  }

  public getManagedDemos(includeInactive = true): Array<
    ManagedDemo & {
      registrationsCount: number;
      visitorsCount: number;
      conversionRate: number;
    }
  > {
    this.ensureDemoCollections();
    const regs = this.data.demoRegistrations!;
    const events = this.data.demoAnalyticsEvents!;

    const list = includeInactive
      ? this.data.demoRegistry!
      : this.data.demoRegistry!.filter((d) => d.active);

    return list.map((demo) => {
      const demoRegs = regs.filter(
        (r) => r.demoId === demo.id || r.demoSlug === demo.slug
      );
      const uniqueVisitors = new Set(
        events
          .filter(
            (e) =>
              (e.demoId === demo.id || e.demoSlug === demo.slug) &&
              (e.eventType === 'link_opened' || e.eventType === 'registration_viewed')
          )
          .map((e) => e.visitorKey)
      );
      const visitorsCount = Math.max(uniqueVisitors.size, demoRegs.length);
      const registrationsCount = demoRegs.length;
      const conversionRate =
        visitorsCount > 0
          ? Number(((registrationsCount / visitorsCount) * 100).toFixed(1))
          : 0;

      return {
        ...demo,
        registrationsCount,
        visitorsCount,
        conversionRate,
      };
    });
  }

  private findDuplicateDemoUrlOwner(
    candidateUrl: string,
    origin: string,
    excludeId?: string
  ): ManagedDemo | undefined {
    const normalizeUrl = (value: string): string => {
      try {
        const u = new URL(value);
        const path = u.pathname.replace(/\/+$/, '').toLowerCase() || '/';
        return `${u.protocol.toLowerCase()}//${u.host.toLowerCase()}${path}${u.search}`;
      } catch {
        return value.trim().replace(/\/+$/, '').toLowerCase();
      }
    };
    const isSameAppHost = (host: string): boolean => {
      const h = host.toLowerCase().replace(/^www\./, '');
      if (h === 'smarttech.id' || h === 'localhost' || h === '127.0.0.1' || h.startsWith('localhost:') || h.startsWith('127.0.0.1:')) {
        return true;
      }
      try {
        return h === new URL(origin).host.toLowerCase().replace(/^www\./, '');
      } catch {
        return false;
      }
    };

    const normCandidate = normalizeUrl(candidateUrl);
    let candidatePath = '';
    let candidateIsAppHost = false;
    try {
      const parsed = new URL(candidateUrl);
      candidatePath = parsed.pathname.replace(/\/+$/, '').toLowerCase();
      candidateIsAppHost = isSameAppHost(parsed.host);
    } catch {
      // leave empty
    }

    return this.data.demoRegistry!.find((existing) => {
      if (excludeId && existing.id === excludeId) return false;
      const exUrl = this.resolveDemoProductAccessUrl({
        demoId: existing.id,
        demoSlug: existing.slug,
        preferredOrigin: origin,
      });
      if (exUrl.valid && normalizeUrl(exUrl.url) === normCandidate) {
        return true;
      }
      if (existing.demoUrl && /^https?:\/\//i.test(existing.demoUrl.trim())) {
        if (normalizeUrl(existing.demoUrl.trim()) === normCandidate) {
          return true;
        }
      }
      // Block cross-origin collisions against built-in SmartTech routes (e.g. Preview localhost vs www.smarttech.id)
      if (candidateIsAppHost && candidatePath && existing.targetRoute) {
        const exPath = existing.targetRoute.trim().replace(/\/+$/, '').toLowerCase();
        if (exPath && exPath === candidatePath) {
          return true;
        }
      }
      return false;
    });
  }

  public createManagedDemo(
    payload: {
      name: string;
      category: string;
      shortDescription: string;
      slug: string;
      thumbnail?: string;
      targetRoute?: string;
      demoUrl?: string;
      apkUrl?: string;
      apkVersion?: string;
      apkFileSize?: string;
      accentColor?: string;
      active?: boolean;
    },
    actor = 'Admin'
  ): { success: boolean; demo?: ManagedDemo; error?: string } {
    this.ensureDemoCollections();
    const cleanSlug = payload.slug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!cleanSlug || cleanSlug.length < 2) {
      return { success: false, error: 'Slug demo harus terdiri dari huruf kecil, angka, atau tanda hubung.' };
    }
    if (this.resolveDemoBySlug(cleanSlug)) {
      return { success: false, error: `Slug "${cleanSlug}" sudah digunakan oleh demo lain.` };
    }

    let validatedDemoUrl: string | undefined;
    if (typeof payload.demoUrl === 'string' && payload.demoUrl.trim()) {
      const origin = this.getDemoProductOrigin();
      const rawUrl = payload.demoUrl.trim();
      const candidate = /^https?:\/\//i.test(rawUrl)
        ? rawUrl
        : rawUrl.startsWith('/') && !rawUrl.startsWith('//') && !rawUrl.includes('..')
          ? `${origin}${rawUrl}`
          : '';
      const check = validateDemoProductAccessUrl(candidate, { appOrigin: origin });
      if (!check.valid) {
        return {
          success: false,
          error: check.error || 'URL demo produk tidak valid atau mengarah ke homepage utama.',
        };
      }
      const dupUrlOwner = this.findDuplicateDemoUrlOwner(check.url, origin);
      if (dupUrlOwner) {
        return {
          success: false,
          error: `URL demo tersebut sudah digunakan oleh produk ${dupUrlOwner.name} (${dupUrlOwner.id}). Setiap produk wajib memiliki URL demo unik.`,
        };
      }
      validatedDemoUrl = /^https?:\/\//i.test(rawUrl) ? check.url : rawUrl;
    }

    let validatedApkUrl: string | undefined;
    if (typeof payload.apkUrl === 'string' && payload.apkUrl.trim()) {
      const rawApk = payload.apkUrl.trim();
      if (/^https:\/\//i.test(rawApk) || /^\/downloads\/[a-zA-Z0-9._/-]+$/i.test(rawApk)) {
        validatedApkUrl = rawApk;
      } else {
        return {
          success: false,
          error: 'URL download APK harus menggunakan HTTPS (https://...) atau jalur lokal /downloads/... yang valid.',
        };
      }
    }

    const existingIds = new Set(this.data.demoRegistry!.map((d) => d.id.toUpperCase()));
    const existingNums = this.data.demoRegistry!.map((d) => {
      const m = d.id.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    });
    let nextNum = Math.max(this.data.demoRegistry!.length, ...existingNums) + 1;
    let candidateId = `DEMO${String(nextNum).padStart(3, '0')}`;
    while (existingIds.has(candidateId.toUpperCase())) {
      nextNum += 1;
      candidateId = `DEMO${String(nextNum).padStart(3, '0')}`;
    }

    const rawTargetRoute = (payload.targetRoute || '').trim();
    const resolvedTargetRoute = isBuiltinWorkingDemoRoute(rawTargetRoute)
      ? rawTargetRoute
      : isBuiltinWorkingDemoRoute(`/demo/${cleanSlug}`)
        ? `/demo/${cleanSlug}`
        : '';

    const now = new Date().toISOString();

    const demo: ManagedDemo = {
      id: candidateId,
      name: payload.name.trim(),
      category: payload.category.trim(),
      shortDescription: payload.shortDescription.trim(),
      slug: cleanSlug,
      aliases: [],
      targetRoute: resolvedTargetRoute,
      demoUrl: validatedDemoUrl,
      apkUrl: validatedApkUrl,
      apkVersion: typeof payload.apkVersion === 'string' && payload.apkVersion.trim() ? payload.apkVersion.trim() : undefined,
      apkFileSize: typeof payload.apkFileSize === 'string' && payload.apkFileSize.trim() ? payload.apkFileSize.trim() : undefined,
      thumbnail:
        this.normalizeDemoAssetUrl(payload.thumbnail) ||
        '/images/demo/boutique/elane_hero_editorial_1797127873114.jpg',
      accentColor: (payload.accentColor || '').trim() || '#2F70F2',
      active: payload.active !== false,
      createdAt: now,
      updatedAt: now,
    };

    this.data.demoRegistry!.push(demo);
    this.logActivity(
      actor,
      'Demo',
      'Tambah Demo Baru',
      `${demo.id} — ${demo.name} (/demo/${demo.slug})`
    );
    this.saveData();
    return { success: true, demo };
  }

  public updateManagedDemo(
    id: string,
    payload: Partial<ManagedDemo>,
    actor = 'Admin'
  ): { success: boolean; demo?: ManagedDemo; error?: string } {
    this.ensureDemoCollections();
    const demo = this.data.demoRegistry!.find((d) => d.id === id);
    if (!demo) {
      return { success: false, error: 'Demo tidak ditemukan.' };
    }

    if (typeof payload.slug === 'string' && payload.slug.trim()) {
      const cleanSlug = payload.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (!cleanSlug || cleanSlug.length < 2) {
        return { success: false, error: 'Format slug tidak valid.' };
      }
      const conflict = this.resolveDemoBySlug(cleanSlug);
      if (conflict && conflict.id !== demo.id) {
        return { success: false, error: `Slug "${cleanSlug}" sudah digunakan oleh ${conflict.name}.` };
      }
      demo.slug = cleanSlug;
    }

    if (typeof payload.name === 'string' && payload.name.trim()) {
      demo.name = payload.name.trim();
    }
    if (typeof payload.category === 'string' && payload.category.trim()) {
      demo.category = payload.category.trim();
    }
    if (typeof payload.shortDescription === 'string') {
      demo.shortDescription = payload.shortDescription.trim();
    }
    if (typeof payload.thumbnail === 'string' && payload.thumbnail.trim()) {
      demo.thumbnail = this.normalizeDemoAssetUrl(payload.thumbnail);
    }
    if (payload.thumbnailVariants && typeof payload.thumbnailVariants === 'object') {
      demo.thumbnailVariants = payload.thumbnailVariants;
    }
    if (typeof payload.demoUrl === 'string') {
      const rawUrl = payload.demoUrl.trim();
      if (!rawUrl) {
        demo.demoUrl = undefined;
      } else {
        const origin = this.getDemoProductOrigin();
        const candidate = /^https?:\/\//i.test(rawUrl)
          ? rawUrl
          : rawUrl.startsWith('/') && !rawUrl.startsWith('//') && !rawUrl.includes('..')
            ? `${origin}${rawUrl}`
            : '';
        const check = validateDemoProductAccessUrl(candidate, { appOrigin: origin });
        if (!check.valid) {
          return {
            success: false,
            error: check.error || 'URL demo produk tidak valid atau mengarah ke homepage utama.',
          };
        }
        const dupUrlOwner = this.findDuplicateDemoUrlOwner(check.url, origin, demo.id);
        if (dupUrlOwner) {
          return {
            success: false,
            error: `URL demo tersebut sudah digunakan oleh produk ${dupUrlOwner.name} (${dupUrlOwner.id}). Setiap produk wajib memiliki URL demo unik.`,
          };
        }
        demo.demoUrl = /^https?:\/\//i.test(rawUrl) ? check.url : rawUrl;
      }
    }
    if (typeof payload.apkUrl === 'string') {
      const rawApk = payload.apkUrl.trim();
      if (!rawApk) {
        demo.apkUrl = undefined;
      } else if (/^https:\/\//i.test(rawApk) || /^\/downloads\/[a-zA-Z0-9._/-]+$/i.test(rawApk)) {
        demo.apkUrl = rawApk;
      } else {
        return {
          success: false,
          error: 'URL download APK harus menggunakan HTTPS (https://...) atau jalur lokal /downloads/... yang valid.',
        };
      }
    }
    if (typeof payload.apkVersion === 'string') {
      demo.apkVersion = payload.apkVersion.trim() || undefined;
    }
    if (typeof payload.apkFileSize === 'string') {
      demo.apkFileSize = payload.apkFileSize.trim() || undefined;
    }
    if (demo.targetRoute && !isBuiltinWorkingDemoRoute(demo.targetRoute)) {
      demo.targetRoute = '';
    }
    if (typeof payload.active === 'boolean') {
      demo.active = payload.active;
    }

    demo.updatedAt = new Date().toISOString();
    this.logActivity(
      actor,
      'Demo',
      'Perbarui Konfigurasi Demo',
      `${demo.id} — ${demo.name} (/demo/${demo.slug}, aktif: ${demo.active ? 'Ya' : 'Tidak'})`
    );
    this.saveData();
    return { success: true, demo };
  }

  public recordDemoAnalyticsEvent(params: {
    eventType: DemoAnalyticsEventType;
    demoId: string;
    demoSlug: string;
    visitorKey: string;
    leadId?: string;
  }): DemoAnalyticsEvent {
    this.ensureDemoCollections();
    const now = new Date();
    const event: DemoAnalyticsEvent = {
      id: `DEVT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      eventType: params.eventType,
      demoId: params.demoId,
      demoSlug: params.demoSlug,
      visitorKey: params.visitorKey,
      leadId: params.leadId,
      date: now.toISOString().slice(0, 10),
      timestamp: now.toISOString(),
    };

    this.data.demoAnalyticsEvents!.unshift(event);
    if (this.data.demoAnalyticsEvents!.length > 10000) {
      this.data.demoAnalyticsEvents = this.data.demoAnalyticsEvents!.slice(0, 10000);
    }
    this.saveData();
    return event;
  }

  // ==========================================================================
  // 168-HOUR DEMO ACCESS LIFECYCLE, EXPIRATION & SALES PIPELINE ENGINE
  // ==========================================================================
  private normalizePipelineStatus(raw?: string): DemoSalesPipelineStatus {
    const valid: DemoSalesPipelineStatus[] = [
      'New Demo Request',
      'Demo Access Granted',
      'Demo Viewed',
      'Follow-up Required',
      'Contacted',
      'Interested',
      'Qualified',
      'Proposal Sent',
      'Negotiation',
      'Converted / Won',
      'Lost / Not Interested',
    ];
    if (raw && valid.includes(raw as DemoSalesPipelineStatus)) {
      return raw as DemoSalesPipelineStatus;
    }
    if (raw === 'Converted' || raw === 'Won' || raw === 'Menjadi Klien') return 'Converted / Won';
    if (raw === 'Lost' || raw === 'Not Interested' || raw === 'Tidak Tertarik') return 'Lost / Not Interested';
    if (raw === 'Tertarik') return 'Interested';
    if (raw === 'Sudah Dihubungi') return 'Contacted';
    return 'Demo Access Granted';
  }

  public evaluateDemoGrantStatus(
    reg: DemoRegistrationRecord,
    nowMs = Date.now()
  ): {
    approvalStatus: DemoApprovalStatus;
    codeStatus: DemoAccessCodeStatus;
    accessStatus: DemoAccessStatus;
    remainingMs: number;
    codeRemainingMs: number;
    grantedAt?: string;
    demoAccessStartedAt?: string;
    expiresAt?: string;
  } {
    const approvalStatus: DemoApprovalStatus =
      reg.approvalStatus ||
      (reg.grantedAt ? 'Approved' : 'Pending Approval');

    // Strictly NO active demo access unless Admin has explicitly approved the request
    if (approvalStatus !== 'Approved') {
      return {
        approvalStatus,
        codeStatus: reg.codeStatus || 'Not Issued',
        accessStatus: 'Not Granted',
        remainingMs: 0,
        codeRemainingMs: 0,
        grantedAt: undefined,
        demoAccessStartedAt: undefined,
        expiresAt: undefined,
      };
    }

    // Evaluate Access Code redemption status
    let codeStatus: DemoAccessCodeStatus = reg.codeStatus || (reg.grantedAt ? 'Redeemed' : 'Not Issued');
    let codeRemainingMs = 0;
    if (codeStatus === 'Active' && reg.codeExpiresAt) {
      const codeExpMs = Date.parse(reg.codeExpiresAt);
      if (Number.isFinite(codeExpMs)) {
        codeRemainingMs = Math.max(0, codeExpMs - nowMs);
        if (codeRemainingMs <= 0) {
          codeStatus = 'Expired';
        }
      }
    }

    if (reg.revokedAt) {
      return {
        approvalStatus,
        codeStatus: codeStatus === 'Active' ? 'Revoked' : codeStatus,
        accessStatus: 'Revoked',
        remainingMs: 0,
        codeRemainingMs: 0,
        grantedAt: reg.grantedAt,
        demoAccessStartedAt: reg.demoAccessStartedAt,
        expiresAt: reg.expiresAt,
      };
    }

    // CRITICAL: Do NOT start or grant demo access merely because Admin clicked Approve!
    // Access activates ONLY after the prospect redeems their valid access code.
    const startedAt = reg.demoAccessStartedAt || reg.codeRedeemedAt || (reg.codeStatus === undefined ? reg.grantedAt : undefined);
    if (!startedAt) {
      return {
        approvalStatus,
        codeStatus,
        accessStatus: 'Awaiting Redemption',
        remainingMs: 0,
        codeRemainingMs,
        grantedAt: undefined,
        demoAccessStartedAt: undefined,
        expiresAt: undefined,
      };
    }

    const durationHours = reg.demoDurationHours || DEMO_ACCESS_DURATION_HOURS;
    const startedMs = Date.parse(startedAt) || nowMs;
    const expiresAt =
      reg.expiresAt || new Date(startedMs + durationHours * 60 * 60 * 1000).toISOString();
    const expiresMs = Date.parse(expiresAt) || startedMs + durationHours * 60 * 60 * 1000;

    const remainingMs = Math.max(0, expiresMs - nowMs);
    if (remainingMs <= 0) {
      return {
        approvalStatus,
        codeStatus: 'Redeemed',
        accessStatus: 'Expired',
        remainingMs: 0,
        codeRemainingMs: 0,
        grantedAt: startedAt,
        demoAccessStartedAt: startedAt,
        expiresAt,
      };
    }
    const expiringSoonWindowMs =
      durationHours <= 12 ? 60 * 60 * 1000 : DEMO_EXPIRING_SOON_WINDOW_MS;
    if (remainingMs <= expiringSoonWindowMs) {
      return {
        approvalStatus,
        codeStatus: 'Redeemed',
        accessStatus: 'Expiring Soon',
        remainingMs,
        codeRemainingMs: 0,
        grantedAt: startedAt,
        demoAccessStartedAt: startedAt,
        expiresAt,
      };
    }
    if (Array.isArray(reg.extensions) && reg.extensions.length > 0) {
      return {
        approvalStatus,
        codeStatus: 'Redeemed',
        accessStatus: 'Extended',
        remainingMs,
        codeRemainingMs: 0,
        grantedAt: startedAt,
        demoAccessStartedAt: startedAt,
        expiresAt,
      };
    }
    return {
      approvalStatus,
      codeStatus: 'Redeemed',
      accessStatus: 'Active',
      remainingMs,
      codeRemainingMs: 0,
      grantedAt: startedAt,
      demoAccessStartedAt: startedAt,
      expiresAt,
    };
  }

  public syncDemoExpirationNotifications(nowMs = Date.now()): void {
    this.ensureDemoCollections();
    const regs = this.data.demoRegistrations!;
    const codes = this.data.demoAccessCodes!;
    const sessions = this.data.demoAccessSessions!;
    const nowIso = new Date(nowMs).toISOString();
    let changed = false;

    // 1. Only auto-expire unredeemed codes if an explicit expiration deadline was configured
    for (const codeRec of codes) {
      if (codeRec.status === 'Active' && codeRec.expiresAt) {
        const expMs = Date.parse(codeRec.expiresAt);
        if (Number.isFinite(expMs) && nowMs >= expMs) {
          codeRec.status = 'Expired';
          changed = true;
        }
      }
    }

    // 2. Auto-expire active demo sessions past their 168h server clock deadline
    for (const sess of sessions) {
      if (sess.status === 'Active' && sess.expiresAt && nowMs >= Date.parse(sess.expiresAt)) {
        sess.status = 'Expired';
        changed = true;
      }
    }

    const earlyPipelineStages = new Set<DemoSalesPipelineStatus>([
      'New Demo Request',
      'Demo Access Granted',
      'Demo Viewed',
    ]);

    const leadById = new Map<string, Lead>();
    for (const l of this.data.leads || []) {
      leadById.set(l.id, l);
    }

    for (const reg of regs) {
      if (!reg.approvalStatus) {
        reg.approvalStatus = reg.grantedAt ? 'Approved' : 'Pending Approval';
      }
      if (!Array.isArray(reg.extensions)) {
        reg.extensions = [];
      }
      if (!Array.isArray(reg.adminNotes)) {
        reg.adminNotes = [];
      }
      if (!Array.isArray(reg.approvalHistory)) {
        reg.approvalHistory = [];
      }
      if (typeof reg.totalAccessCount !== 'number') {
        reg.totalAccessCount = 0;
      }
      if (!reg.pipelineStatus) {
        reg.pipelineStatus =
          reg.approvalStatus === 'Approved' ? 'Demo Access Granted' : 'New Demo Request';
      }

      const evalRes = this.evaluateDemoGrantStatus(reg, nowMs);
      if (reg.accessStatus !== evalRes.accessStatus) {
        reg.accessStatus = evalRes.accessStatus;
        changed = true;
      }
      if (reg.codeStatus !== evalRes.codeStatus) {
        reg.codeStatus = evalRes.codeStatus;
        changed = true;
      }

      const lead = leadById.get(reg.leadId);
      if (lead && lead.demoSlug === reg.demoSlug && lead.accessStatus !== evalRes.accessStatus) {
        lead.accessStatus = evalRes.accessStatus;
        changed = true;
      }

      // Never run demo expiration notifications unless approved AND code was actually redeemed
      if (evalRes.approvalStatus !== 'Approved' || !evalRes.expiresAt || !evalRes.demoAccessStartedAt) {
        continue;
      }

      // Condition A: Expiring Soon (<= 24 hours left)
      if (evalRes.accessStatus === 'Expiring Soon' && !reg.notifiedExpiringSoonAt) {
        reg.notifiedExpiringSoonAt = nowIso;
        if (earlyPipelineStages.has(reg.pipelineStatus)) {
          reg.pipelineStatus = 'Follow-up Required';
          if (lead && earlyPipelineStages.has(this.normalizePipelineStatus(lead.status))) {
            lead.status = 'Follow-up Required';
            lead.updatedAt = nowIso;
          }
        }
        changed = true;
      }

      // Condition B: Expired (> 168 hours passed since code redemption)
      // Note: Expiration NEVER marks the sales pipeline as Lost!
      if (evalRes.accessStatus === 'Expired' && !reg.notifiedExpiredAt) {
        reg.notifiedExpiredAt = nowIso;
        if (earlyPipelineStages.has(reg.pipelineStatus)) {
          reg.pipelineStatus = 'Follow-up Required';
          if (lead && earlyPipelineStages.has(this.normalizePipelineStatus(lead.status))) {
            lead.status = 'Follow-up Required';
            lead.updatedAt = nowIso;
          }
        }
        if (lead) {
          lead.activities.unshift({
            date: nowIso,
            user: 'System',
            action: 'Masa Akses Demo Berakhir (168 Jam)',
            note: `Akses demo "${reg.demoName}" (${reg.id}) otomatis kedaluwarsa. Siap untuk follow-up Sales.`,
          });
        }
        changed = true;
      }
    }

    if (changed) {
      this.saveData();
    }
  }

  public getDemoRegistrationById(requestId: string): DemoRegistrationRecord | undefined {
    this.ensureDemoCollections();
    return this.data.demoRegistrations!.find((r) => r.id === requestId);
  }

  public getPendingDemoApprovalsCount(): number {
    this.ensureDemoCollections();
    return this.data.demoRegistrations!.filter((r) => {
      const st = r.approvalStatus || (r.grantedAt ? 'Approved' : 'Pending Approval');
      return st === 'Pending Approval' || st === 'Under Review';
    }).length;
  }

  public findDemoRequestByIdAndEmail(
    requestId: string,
    email: string,
    canonicalSlug: string
  ): DemoRegistrationRecord | null {
    this.ensureDemoCollections();
    const cleanId = (requestId || '').trim().toUpperCase();
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanId || !cleanEmail) return null;

    const reg = this.data.demoRegistrations!.find(
      (r) => r.id.toUpperCase() === cleanId && r.demoSlug === canonicalSlug
    );
    if (!reg) return null;

    const a = Buffer.from(reg.email.trim().toLowerCase(), 'utf8');
    const b = Buffer.from(cleanEmail, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    return reg;
  }

  public verifyDemoGrantAccess(
    requestId: string,
    canonicalSlug: string,
    nowMs = Date.now(),
    expectedSessionId?: string
  ): {
    allowed: boolean;
    approvalStatus: DemoApprovalStatus | 'NotFound';
    codeStatus: DemoAccessCodeStatus | 'NotFound';
    accessStatus: DemoAccessStatus | 'NotFound';
    remainingMs: number;
    codeRemainingMs: number;
    registration?: DemoRegistrationRecord;
  } {
    this.syncDemoExpirationNotifications(nowMs);
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg || reg.demoSlug !== canonicalSlug) {
      return {
        allowed: false,
        approvalStatus: 'NotFound',
        codeStatus: 'NotFound',
        accessStatus: 'NotFound',
        remainingMs: 0,
        codeRemainingMs: 0,
      };
    }

    const evalRes = this.evaluateDemoGrantStatus(reg, nowMs);

    // Strictly require a redeemed demo code AND matching active redeemed session (never pre-redemption reg.sessionId)
    let sessionValid =
      Boolean(reg.codeRedeemedAt) &&
      evalRes.codeStatus === 'Redeemed' &&
      Boolean(reg.activeSessionId);
    if (
      (expectedSessionId && isDemoSessionRevoked(expectedSessionId)) ||
      (reg.activeSessionId && isDemoSessionRevoked(reg.activeSessionId))
    ) {
      sessionValid = false;
    }
    if (expectedSessionId && reg.activeSessionId && reg.activeSessionId !== expectedSessionId) {
      sessionValid = false;
    }
    if (reg.activeSessionId) {
      const sess = (this.data.demoAccessSessions || []).find((s) => s.id === reg.activeSessionId);
      if (sess) {
        if (sess.status !== 'Active' || sess.revokedAt || sess.demoSlug !== canonicalSlug) {
          sessionValid = false;
        }
        if (expectedSessionId && sess.id !== expectedSessionId) {
          sessionValid = false;
        }
      }
    }
    // Defense-in-depth: if linked to a Sales-generated DEMOSDI### code that was revoked, deny immediately
    const linkedOwnerCode = (this.data.ownerDemoCodes || []).find(
      (c) =>
        (c.usedRequestId && c.usedRequestId === reg.id) ||
        (reg.activeSessionId && c.usedSessionId === reg.activeSessionId)
    );
    if (linkedOwnerCode && linkedOwnerCode.status === 'REVOKED') {
      sessionValid = false;
    }

    const allowed =
      sessionValid &&
      evalRes.approvalStatus === 'Approved' &&
      (evalRes.accessStatus === 'Active' ||
        evalRes.accessStatus === 'Expiring Soon' ||
        evalRes.accessStatus === 'Extended');

    return {
      allowed,
      approvalStatus: evalRes.approvalStatus,
      codeStatus: evalRes.codeStatus,
      accessStatus: evalRes.accessStatus,
      remainingMs: evalRes.remainingMs,
      codeRemainingMs: evalRes.codeRemainingMs,
      registration: reg,
    };
  }

  /**
   * High-performance authoritative verification for Private Demo Access.
   * Uses ONLY 2 indexed single-row PostgreSQL primary-key lookups (request + session) in parallel
   * instead of full 19-table syncFromPostgresIfStale(true).
   * Enforces strict tenant isolation (expectedLeadId + canonicalSlug + expectedSessionId).
   */
  public async verifyDemoGrantAccessFast(params: {
    requestId: string;
    canonicalSlug: string;
    expectedSessionId?: string;
    expectedLeadId?: string;
    nowMs?: number;
  }): Promise<{
    allowed: boolean;
    tenantMismatch?: boolean;
    approvalStatus: DemoApprovalStatus | 'NotFound';
    codeStatus: DemoAccessCodeStatus | 'NotFound';
    accessStatus: DemoAccessStatus | 'NotFound';
    remainingMs: number;
    codeRemainingMs: number;
    registration?: DemoRegistrationRecord;
    session?: DemoAccessSessionRecord;
  }> {
    this.ensureDemoCollections();
    const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
    const { requestId, canonicalSlug, expectedSessionId, expectedLeadId } = params;

    if (pool && requestId) {
      try {
        const [pgReg, pgSess] = await Promise.all([
          fetchDemoRequestByIdFromPostgres(requestId),
          expectedSessionId ? fetchDemoSessionByIdFromPostgres(expectedSessionId) : Promise.resolve(null),
        ]);
        if (pgReg) {
          const idx = this.data.demoRegistrations!.findIndex((r) => r.id === pgReg.id);
          if (idx >= 0) this.data.demoRegistrations![idx] = pgReg;
          else this.data.demoRegistrations!.unshift(pgReg);
        }
        if (pgSess) {
          const sIdx = this.data.demoAccessSessions!.findIndex((s) => s.id === pgSess.id);
          if (sIdx >= 0) this.data.demoAccessSessions![sIdx] = pgSess as DemoAccessSessionRecord;
          else this.data.demoAccessSessions!.unshift(pgSess as DemoAccessSessionRecord);
        }
      } catch {
        // Fallback cleanly to local memory cache on transient DB read glitch
      }
    }

    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) {
      return {
        allowed: false,
        approvalStatus: 'NotFound',
        codeStatus: 'NotFound',
        accessStatus: 'NotFound',
        remainingMs: 0,
        codeRemainingMs: 0,
      };
    }

    const activeSid = expectedSessionId || reg.activeSessionId;
    const sess = activeSid
      ? (this.data.demoAccessSessions || []).find((s) => s.id === activeSid)
      : undefined;

    // Strict tenant & exact demo category/slug isolation (NO wildcard '*' access allowed)
    if (
      (expectedLeadId && reg.leadId !== expectedLeadId) ||
      reg.demoSlug !== canonicalSlug ||
      canonicalSlug === '*'
    ) {
      return {
        allowed: false,
        tenantMismatch: true,
        approvalStatus: reg.approvalStatus || 'Pending Approval',
        codeStatus: reg.codeStatus || 'Not Issued',
        accessStatus: 'Revoked',
        remainingMs: 0,
        codeRemainingMs: 0,
        registration: reg,
      };
    }

    const evalRes = this.evaluateDemoGrantStatus(reg, nowMs);

    const isRedeemedActiveGrant =
      evalRes.approvalStatus === 'Approved' &&
      evalRes.codeStatus === 'Redeemed' &&
      Boolean(reg.codeRedeemedAt) &&
      (evalRes.accessStatus === 'Active' ||
        evalRes.accessStatus === 'Expiring Soon' ||
        evalRes.accessStatus === 'Extended');

    let sessionValid = true;
    let sessionExpired = false;
    if (
      (expectedSessionId && isDemoSessionRevoked(expectedSessionId)) ||
      (reg.activeSessionId && isDemoSessionRevoked(reg.activeSessionId))
    ) {
      sessionValid = false;
    }
    if (isRedeemedActiveGrant) {
      // Strictly require exact match with reg.activeSessionId (NEVER accept pre-redemption tracking reg.sessionId)
      if (!reg.activeSessionId || !expectedSessionId || reg.activeSessionId !== expectedSessionId) {
        sessionValid = false;
      }
      if (sess) {
        const sessExpMs = Date.parse(sess.expiresAt);
        if (Number.isFinite(sessExpMs) && nowMs >= sessExpMs) {
          sessionExpired = true;
          sessionValid = false;
        } else if (
          sess.status !== 'Active' ||
          Boolean(sess.revokedAt) ||
          sess.demoSlug === '*' ||
          sess.demoSlug !== canonicalSlug ||
          (expectedLeadId && sess.leadId !== expectedLeadId)
        ) {
          sessionValid = false;
        }
      }
      // Defense-in-depth: if linked to an Admin-generated DEMOSDI### code that was revoked or expired, deny immediately
      const linkedCodeId = sess?.codeId || reg.activeCodeId;
      const linkedOwnerCode = (this.data.ownerDemoCodes || []).find(
        (c) =>
          (linkedCodeId && c.id === linkedCodeId) ||
          (c.usedRequestId && c.usedRequestId === reg.id) ||
          (reg.activeSessionId && c.usedSessionId === reg.activeSessionId)
      );
      if (linkedOwnerCode) {
        if (linkedOwnerCode.status === 'REVOKED') {
          sessionValid = false;
        } else if (linkedOwnerCode.expiresAt) {
          const codeExpMs = Date.parse(linkedOwnerCode.expiresAt);
          if (Number.isFinite(codeExpMs) && nowMs >= codeExpMs) {
            sessionExpired = true;
            sessionValid = false;
          }
        }
      }
    } else if (sess && (sess.status !== 'Active' || Boolean(sess.revokedAt))) {
      sessionValid = false;
    }

    const effectiveAccessStatus: DemoAccessStatus = sessionExpired
      ? 'Expired'
      : isRedeemedActiveGrant && !sessionValid
        ? 'Revoked'
        : evalRes.accessStatus;

    const allowed = isRedeemedActiveGrant && sessionValid && !sessionExpired;
    const sessRemainingMs =
      sess && Number.isFinite(Date.parse(sess.expiresAt))
        ? Math.max(0, Date.parse(sess.expiresAt) - nowMs)
        : evalRes.remainingMs;
    const effectiveRemainingMs = allowed ? Math.min(evalRes.remainingMs, sessRemainingMs) : 0;

    return {
      allowed,
      approvalStatus: evalRes.approvalStatus,
      codeStatus: evalRes.codeStatus,
      accessStatus: effectiveAccessStatus,
      remainingMs: effectiveRemainingMs,
      codeRemainingMs: evalRes.codeRemainingMs,
      registration: reg,
      session: sess,
    };
  }

  /**
   * Lightweight non-blocking visit recorder for granted demo sessions.
   * Updates memory counters and fires a targeted single-row SQL UPDATE (never flushes 19 tables).
   */
  public recordDemoGrantVisitFast(
    requestId: string,
    sessionId?: string,
    nowMs = Date.now()
  ): DemoRegistrationRecord | null {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg || reg.approvalStatus !== 'Approved' || !reg.demoAccessStartedAt) return null;

    const nowIso = new Date(nowMs).toISOString();
    reg.totalAccessCount = (reg.totalAccessCount || 0) + 1;
    reg.lastAccessedAt = nowIso;
    if (!reg.firstAccessedAt) {
      reg.firstAccessedAt = nowIso;
    }

    const sid = sessionId || reg.activeSessionId;
    if (sid) {
      const sess = this.data.demoAccessSessions!.find((s) => s.id === sid);
      if (sess) {
        sess.accessCount = (sess.accessCount || 0) + 1;
        sess.lastAccessedAt = nowIso;
      }
    }

    if (pool) {
      recordDemoVisitInPostgres(reg.id, sid, nowIso).catch(() => undefined);
    }
    return reg;
  }

  /**
   * Immediately revokes a demo session upon explicit customer logout across memory & PostgreSQL.
   */
  public async logoutDemoSession(params: {
    sessionId?: string;
    requestId?: string;
    demoSlug?: string;
    leadId?: string;
  }): Promise<{ revoked: boolean; sessionId?: string }> {
    this.ensureDemoCollections();
    const nowIso = new Date().toISOString();
    const targetSid = params.sessionId;
    let reg = params.requestId ? this.getDemoRegistrationById(params.requestId) : undefined;

    if (targetSid) {
      revokeDemoSession(targetSid);
      const sess = this.data.demoAccessSessions!.find((s) => s.id === targetSid);
      if (sess) {
        sess.status = 'Revoked';
        sess.revokedAt = nowIso;
        if (!reg) reg = this.getDemoRegistrationById(sess.requestId);
      }
      if (pool) {
        await revokeDemoSessionInPostgres(targetSid, nowIso);
      }
    }

    if (reg) {
      if (reg.activeSessionId) {
        revokeDemoSession(reg.activeSessionId);
        if (pool && reg.activeSessionId !== targetSid) {
          await revokeDemoSessionInPostgres(reg.activeSessionId, nowIso);
        }
      }
      if (reg.sessionId) {
        revokeDemoSession(reg.sessionId);
      }
      reg.activeSessionId = undefined;
      reg.sessionId = undefined;
    }

    this.recordDemoAccessAuditLog({
      accessPath: 'SESSION',
      customerName: reg?.fullName,
      customerEmail: reg?.email,
      leadId: params.leadId || reg?.leadId,
      requestId: params.requestId || reg?.id,
      demoId: reg?.demoId,
      demoSlug: params.demoSlug || reg?.demoSlug || 'unknown',
      verificationStatus: 'LOGGED_OUT',
      reason: 'user_logout',
      sessionId: targetSid,
      accessedAt: nowIso,
    });

    if (!pool) {
      this.saveData(undefined, { skipNormalizedSync: true });
    }
    return { revoked: true, sessionId: targetSid };
  }

  /**
   * Records a structured audit log entry for every Private Demo Access event
   * (never stores raw PINs, raw session tokens, or unhashed secrets).
   */
  public recordDemoAccessAuditLog(
    entry: Omit<DemoAccessAuditLogRecord, 'id' | 'accessedAt'> & { accessedAt?: string },
    options?: { deferDbWrite?: boolean }
  ): DemoAccessAuditLogRecord {
    this.ensureDemoCollections();
    const record: DemoAccessAuditLogRecord = {
      id: `DAUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      codeRef: entry.codeRef,
      accessPath: entry.accessPath || 'UNKNOWN',
      customerName: entry.customerName,
      customerEmail: entry.customerEmail,
      leadId: entry.leadId,
      requestId: entry.requestId,
      demoId: entry.demoId,
      demoSlug: entry.demoSlug || 'unknown',
      verificationStatus: entry.verificationStatus,
      reason: entry.reason,
      sessionId: entry.sessionId,
      sessionExpiresAt: entry.sessionExpiresAt,
      accessedAt: entry.accessedAt || new Date().toISOString(),
    };
    this.data.demoAccessAuditLogs!.unshift(record);
    if (this.data.demoAccessAuditLogs!.length > 500) {
      this.data.demoAccessAuditLogs = this.data.demoAccessAuditLogs!.slice(0, 500);
    }
    if (pool && !options?.deferDbWrite) {
      insertDemoAccessAuditLogInPostgres(record).catch(() => undefined);
    }
    return record;
  }

  public async listDemoAccessAuditLogs(limit = 100): Promise<DemoAccessAuditLogRecord[]> {
    this.ensureDemoCollections();
    if (pool) {
      const pgRows = await fetchDemoAccessAuditLogsFromPostgres(limit);
      if (Array.isArray(pgRows)) {
        return pgRows as DemoAccessAuditLogRecord[];
      }
    }
    return (this.data.demoAccessAuditLogs || []).slice(0, limit);
  }

  /**
   * Fast Path 2 (REQUEST_APPROVED) code redemption using indexed PostgreSQL queries
   * and atomic conditional UPDATE (eliminating 19-table sync/flush on hot redemption path).
   */
  public async redeemDemoAccessCodeFast(params: {
    code: string;
    canonicalSlug: string;
    demoId?: string;
    nowMs?: number;
  }): Promise<{
    success: boolean;
    errorCode?: 'invalid' | 'wrong_demo' | 'already_used' | 'expired' | 'revoked' | 'not_approved';
    reason?: 'invalid_format' | 'not_found' | 'wrong_demo' | 'already_used' | 'expired' | 'revoked' | 'not_approved';
    statusCode?: number;
    error?: string;
    registration?: DemoRegistrationRecord;
    session?: DemoAccessSessionRecord;
    codeId?: string;
  }> {
    this.ensureDemoCollections();
    const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Hydrate codes & requests from PostgreSQL (or local disk when PostgreSQL is not configured)
    if (pool) {
      const pgCodes = await fetchDemoCodesBySlugFromPostgres(params.canonicalSlug);
      if (Array.isArray(pgCodes) && pgCodes.length > 0) {
        const byId = new Map((this.data.demoAccessCodes || []).map((c) => [c.id, c]));
        for (const c of pgCodes) {
          byId.set(c.id, c as DemoAccessCodeRecord);
        }
        this.data.demoAccessCodes = Array.from(byId.values());
      }
    } else {
      this.reloadDemoAccessFromDiskIfLocal();
    }

    const normalized = normalizeAccessCodeInput(params.code);
    if (normalized && normalized.length >= 8 && pool) {
      let matchedCandidate = this.data.demoAccessCodes!.find((c) =>
        verifyDemoAccessCodeHash(normalized, c.codeSalt, c.codeHash)
      );
      // If not found under target slug, hydrate request/codes from normalized tables once so wrong_demo is accurately detected
      if (!matchedCandidate) {
        const tables = await fetchDemoAccessTablesFromPostgres();
        if (tables?.codes) {
          const byId = new Map((this.data.demoAccessCodes || []).map((c) => [c.id, c]));
          for (const c of tables.codes) {
            byId.set(c.id, c as DemoAccessCodeRecord);
          }
          this.data.demoAccessCodes = Array.from(byId.values());
          matchedCandidate = this.data.demoAccessCodes!.find((c) =>
            verifyDemoAccessCodeHash(normalized, c.codeSalt, c.codeHash)
          );
        }
      }
      if (matchedCandidate) {
        const pgReg = await fetchDemoRequestByIdFromPostgres(matchedCandidate.requestId);
        if (pgReg) {
          const idx = this.data.demoRegistrations!.findIndex((r) => r.id === pgReg.id);
          if (idx >= 0) this.data.demoRegistrations![idx] = pgReg;
          else this.data.demoRegistrations!.unshift(pgReg);
        }
        if (matchedCandidate.status === 'Active') {
          const claimRes = await claimDemoAccessCodeInPostgres(matchedCandidate.id, nowIso);
          if (claimRes === 'already_used_or_inactive') {
            matchedCandidate.status = 'Redeemed';
          }
        }
      }
    }

    const result = this.redeemDemoAccessCode(params);
    const codeId = result.session?.codeId || result.registration?.activeCodeId;

    this.recordDemoAccessAuditLog({
      codeRef: codeId || 'ST-REDACTED',
      accessPath: 'REQUEST_APPROVED',
      customerName: result.registration?.fullName,
      customerEmail: result.registration?.email,
      leadId: result.registration?.leadId,
      requestId: result.registration?.id,
      demoId: result.registration?.demoId || params.demoId,
      demoSlug: params.canonicalSlug,
      verificationStatus: result.success
        ? 'GRANTED'
        : result.errorCode === 'expired'
          ? 'EXPIRED'
          : result.errorCode === 'revoked'
            ? 'REVOKED'
            : 'DENIED',
      reason: result.success ? 'code_redeemed' : result.reason || result.errorCode,
      sessionId: result.session?.id,
      sessionExpiresAt: result.session?.expiresAt,
      accessedAt: nowIso,
    });

    if (result.success && pool && result.registration && result.session) {
      const lead = this.getLeadById(result.registration.leadId);
      await Promise.all([
        upsertDemoRequestInPostgres(result.registration),
        upsertDemoSessionInPostgres(result.session),
        lead ? upsertLeadAndActivitiesInPostgres(lead) : Promise.resolve(false),
      ]).catch(() => undefined);
    }

    return { ...result, codeId };
  }

  public markDemoRequestUnderReview(
    requestId: string,
    actor = 'Admin'
  ): { success: boolean; registration?: DemoRegistrationRecord; error?: string } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan demo tidak ditemukan.' };
    if (reg.approvalStatus === 'Approved') {
      return { success: false, error: 'Pengajuan ini sudah disetujui sebelumnya.' };
    }
    if (reg.approvalStatus === 'Rejected') {
      return { success: false, error: 'Pengajuan ini sudah ditolak.' };
    }

    const nowIso = new Date().toISOString();
    reg.approvalStatus = 'Under Review';
    reg.reviewedAt = nowIso;
    reg.reviewedBy = actor;
    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}`,
      timestamp: nowIso,
      actor,
      action: 'Marked Under Review',
      note: 'Admin sedang memeriksa kelayakan pengajuan akses demo.',
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        date: nowIso,
        user: actor,
        action: 'Pengajuan Demo Ditinjau (Under Review)',
        note: `Pengajuan ${reg.id} (${reg.demoName}) sedang ditinjau oleh ${actor}.`,
      });
    }

    this.logActivity(actor, 'Demo', 'Tinjau Pengajuan Demo', `${reg.id} (${reg.fullName} — ${reg.demoName}) ditandai Under Review.`);
    this.saveData();
    return { success: true, registration: reg };
  }

  /**
   * Internal helper to invalidate all unredeemed active codes for a request
   * and issue a brand-new CSPRNG code (storing ONLY its salted SHA-256 hash).
   */
  private issueCodeForRequest(
    reg: DemoRegistrationRecord,
    actor: string,
    nowMs: number,
    codeExpirationHours?: number | null,
    note?: string,
    preferredOrigin?: string
  ): {
    plaintextCode: string;
    codeRecord: DemoAccessCodeRecord;
    whatsappMessage: string;
    whatsappUrl: string;
    whatsappError?: string;
    demoAccessUrl: string;
    replacedCount: number;
  } {
    this.ensureDemoCollections();
    const nowIso = new Date(nowMs).toISOString();
    let replacedCount = 0;

    // Cancel any previous unused Active codes for this request
    for (const existing of this.data.demoAccessCodes!) {
      if (existing.requestId === reg.id && existing.status === 'Active') {
        existing.status = 'Replaced';
        existing.revokedAt = nowIso;
        replacedCount++;
      }
    }

    // Unactivated codes MUST NOT expire automatically unless an explicit positive deadline is requested.
    const hasExplicitExpiry =
      typeof codeExpirationHours === 'number' &&
      Number.isFinite(codeExpirationHours) &&
      codeExpirationHours > 0;
    const clampedExpHours = hasExplicitExpiry
      ? Math.min(720, Math.max(1, Math.round(codeExpirationHours)))
      : 0;
    const codeExpiresAtIso = hasExplicitExpiry
      ? new Date(nowMs + clampedExpHours * 60 * 60 * 1000).toISOString()
      : undefined;

    const { plaintextCode, codeSalt, codeHash } = generateSecureDemoAccessCode();
    const codeRecord: DemoAccessCodeRecord = {
      id: `DCODE-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      requestId: reg.id,
      leadId: reg.leadId,
      demoId: reg.demoId,
      demoSlug: reg.demoSlug,
      email: reg.email,
      codeHash,
      codeSalt,
      status: 'Active',
      issuedAt: nowIso,
      issuedBy: actor,
      expiresAt: codeExpiresAtIso,
      note: note ? note.trim() : undefined,
    };

    this.data.demoAccessCodes!.unshift(codeRecord);

    reg.codeStatus = 'Active';
    reg.activeCodeId = codeRecord.id;
    reg.codeIssuedAt = nowIso;
    reg.codeIssuedBy = actor;
    reg.codeExpiresAt = codeExpiresAtIso;
    reg.accessGrantTokenHash = codeHash;

    const resolvedDemoUrl = this.resolveDemoProductAccessUrl({
      demoId: reg.demoId,
      demoSlug: reg.demoSlug,
      preferredOrigin,
    });
    let whatsappMessage = '';
    let whatsappUrl = '';
    let whatsappError: string | undefined;

    if (resolvedDemoUrl.valid) {
      try {
        whatsappMessage = buildWhatsAppAccessCodeTemplate({
          fullName: reg.fullName,
          demoName: reg.demoName,
          accessCode: plaintextCode,
          demoUrl: resolvedDemoUrl.url,
        });
        whatsappUrl = buildWhatsAppDeepLink(reg.whatsapp, whatsappMessage);
      } catch (err: any) {
        whatsappError =
          err?.message || 'Gagal menyiapkan pesan WhatsApp dengan URL demo produk.';
      }
    } else {
      whatsappError =
        resolvedDemoUrl.error ||
        'URL demo produk belum dikonfigurasi di database. Pesan WhatsApp tidak dibuat.';
    }

    return {
      plaintextCode,
      codeRecord,
      whatsappMessage,
      whatsappUrl,
      whatsappError,
      demoAccessUrl: resolvedDemoUrl.valid ? resolvedDemoUrl.url : '',
      replacedCount,
    };
  }

  public approveDemoRequest(
    requestId: string,
    actor = 'Admin',
    note?: string,
    approvedAtMs?: number,
    options?: { codeExpirationHours?: number; demoDurationHours?: number; preferredOrigin?: string }
  ): {
    success: boolean;
    registration?: DemoRegistrationRecord;
    lead?: Lead;
    plaintextCode?: string;
    codeRecord?: Omit<DemoAccessCodeRecord, 'codeHash' | 'codeSalt'>;
    whatsappMessage?: string;
    whatsappUrl?: string;
    whatsappError?: string;
    demoAccessUrl?: string;
    error?: string;
  } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan demo tidak ditemukan.' };

    const currentApproval = reg.approvalStatus || (reg.grantedAt ? 'Approved' : 'Pending Approval');
    if (currentApproval === 'Approved' && !reg.revokedAt) {
      return { success: false, error: 'Pengajuan akses demo ini sudah disetujui.' };
    }

    const nowMs = typeof approvedAtMs === 'number' ? approvedAtMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const codeExpHours = options?.codeExpirationHours ?? DEMO_CODE_EXPIRATION_HOURS_DEFAULT;
    const demoDurHours = Math.min(720, Math.max(1, Math.round(options?.demoDurationHours ?? DEMO_ACCESS_DURATION_HOURS)));

    reg.approvalStatus = 'Approved';
    reg.approvedAt = nowIso;
    reg.approvedBy = actor;
    reg.demoDurationHours = demoDurHours;
    // CRITICAL: Do NOT start 168h demo timer upon approval! Timer starts ONLY on code redemption.
    reg.demoAccessStartedAt = undefined;
    reg.grantedAt = undefined;
    reg.expiresAt = undefined;
    reg.codeRedeemedAt = undefined;
    reg.activeSessionId = undefined;
    reg.accessStatus = 'Awaiting Redemption';
    reg.rejectedAt = undefined;
    reg.rejectedBy = undefined;
    reg.rejectionReason = undefined;
    reg.revokedAt = undefined;
    reg.revokedBy = undefined;
    reg.revokeReason = undefined;
    reg.notifiedExpiredAt = undefined;
    reg.notifiedExpiringSoonAt = undefined;

    const issued = this.issueCodeForRequest(
      reg,
      actor,
      nowMs,
      codeExpHours,
      note,
      options?.preferredOrigin
    );

    const approvalCustomerMsg =
      'Pengajuan akses demo Anda telah disetujui. Tim Smart Tech akan mengirimkan kode akses khusus melalui WhatsApp untuk mengaktifkan masa penggunaan demo 7 × 24 jam.';
    reg.customerNotification = {
      status: 'recorded_in_system',
      channel: 'system',
      type: 'approved',
      message: approvalCustomerMsg,
      updatedAt: nowIso,
    };

    const cleanNote = (note || '').trim();
    const codeExpLabel = issued.codeRecord.expiresAt
      ? `Batas penukaran: ${formatJakartaDateTime(issued.codeRecord.expiresAt)}.`
      : 'Aktif hingga digunakan (tidak kedaluwarsa sebelum diaktifkan).';
    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${nowMs.toString(36).toUpperCase()}-C`,
      timestamp: nowIso,
      actor,
      action: 'Code Generated',
      note: `Kode akses unik (${issued.codeRecord.id}) diterbitkan. ${codeExpLabel}`,
    });
    reg.approvalHistory.unshift({
      id: `AUD-${nowMs.toString(36).toUpperCase()}-A`,
      timestamp: nowIso,
      actor,
      action: 'Approved',
      note: cleanNote
        ? `Disetujui. Menunggu penukaran kode oleh calon pelanggan. Catatan: ${cleanNote}`
        : `Disetujui. Menunggu penukaran kode oleh calon pelanggan.`,
    });

    if (cleanNote) {
      if (!Array.isArray(reg.adminNotes)) reg.adminNotes = [];
      reg.adminNotes.unshift({
        id: `NOTE-${nowMs.toString(36).toUpperCase()}`,
        date: nowIso,
        author: actor,
        content: `[Approval Note] ${cleanNote}`,
      });
    }

    if (reg.pipelineStatus === 'New Demo Request') {
      reg.pipelineStatus = 'Demo Access Granted';
    }

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.accessStatus = 'Awaiting Redemption';
      if (lead.status === 'New Demo Request' || lead.status === 'New' || lead.status === 'New Lead') {
        lead.status = 'Demo Access Granted';
      }
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        date: nowIso,
        user: actor,
        action: 'Pengajuan Demo Disetujui & Kode Akses Diterbitkan',
        note: `Pengajuan ${reg.id} (${reg.demoName}) disetujui. Kode akses unik (${issued.codeRecord.id}) diterbitkan. ${codeExpLabel} Kirim kode melalui WhatsApp kepada calon klien.`,
      });
    }

    this.logActivity(
      actor,
      'Demo',
      'Setujui Pengajuan & Terbitkan Kode',
      `${reg.id} (${reg.fullName} — ${reg.demoName}) disetujui. Kode ${issued.codeRecord.id} diterbitkan. ${codeExpLabel}`
    );
    this.saveData();

    const { codeHash: _h, codeSalt: _s, ...safeCodeRecord } = issued.codeRecord;
    return {
      success: true,
      registration: reg,
      lead,
      plaintextCode: issued.plaintextCode,
      codeRecord: safeCodeRecord,
      whatsappMessage: issued.whatsappMessage,
      whatsappUrl: issued.whatsappUrl,
      whatsappError: issued.whatsappError,
      demoAccessUrl: issued.demoAccessUrl,
    };
  }

  public regenerateDemoAccessCode(
    requestId: string,
    actor = 'Admin',
    options?: { codeExpirationHours?: number; note?: string; issuedAtMs?: number; preferredOrigin?: string }
  ): {
    success: boolean;
    registration?: DemoRegistrationRecord;
    plaintextCode?: string;
    codeRecord?: Omit<DemoAccessCodeRecord, 'codeHash' | 'codeSalt'>;
    whatsappMessage?: string;
    whatsappUrl?: string;
    whatsappError?: string;
    demoAccessUrl?: string;
    error?: string;
  } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan demo tidak ditemukan.' };
    if (reg.approvalStatus !== 'Approved') {
      return {
        success: false,
        error: 'Hanya pengajuan yang sudah disetujui (Approved) yang dapat diterbitkan kode akses baru.',
      };
    }

    const nowMs = typeof options?.issuedAtMs === 'number' ? options.issuedAtMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const codeExpHours = options?.codeExpirationHours ?? DEMO_CODE_EXPIRATION_HOURS_DEFAULT;

    // If previous session was revoked/expired, reset session state so new code can activate a fresh 168h window
    if (reg.revokedAt || reg.accessStatus === 'Expired' || reg.accessStatus === 'Revoked') {
      reg.revokedAt = undefined;
      reg.revokedBy = undefined;
      reg.revokeReason = undefined;
      reg.demoAccessStartedAt = undefined;
      reg.grantedAt = undefined;
      reg.expiresAt = undefined;
      reg.codeRedeemedAt = undefined;
      reg.activeSessionId = undefined;
      reg.notifiedExpiredAt = undefined;
      reg.notifiedExpiringSoonAt = undefined;
      reg.accessStatus = 'Awaiting Redemption';
    } else if (!reg.demoAccessStartedAt) {
      reg.accessStatus = 'Awaiting Redemption';
    } else {
      return {
        success: false,
        error: 'Sesi demo untuk pengajuan ini sedang aktif. Gunakan Extend Duration untuk memperpanjang durasi atau Revoke terlebih dahulu jika ingin menerbitkan kode baru.',
      };
    }

    const issued = this.issueCodeForRequest(
      reg,
      actor,
      nowMs,
      codeExpHours,
      options?.note,
      options?.preferredOrigin
    );
    const regenExpLabel = issued.codeRecord.expiresAt
      ? `Batas penukaran: ${formatJakartaDateTime(issued.codeRecord.expiresAt)}.`
      : 'Aktif hingga digunakan (tidak kedaluwarsa sebelum diaktifkan).';

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${nowMs.toString(36).toUpperCase()}-R`,
      timestamp: nowIso,
      actor,
      action: 'Code Regenerated',
      note: `Kode baru (${issued.codeRecord.id}) diterbitkan${issued.replacedCount > 0 ? ` (${issued.replacedCount} kode lama dibatalkan)` : ''}. ${regenExpLabel}${options?.note ? ` Catatan: ${options.note}` : ''}`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.accessStatus = 'Awaiting Redemption';
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        date: nowIso,
        user: actor,
        action: 'Kode Akses Demo Diterbitkan Ulang',
        note: `Kode akses baru (${issued.codeRecord.id}) diterbitkan untuk "${reg.demoName}". Kode lama yang belum digunakan otomatis dibatalkan.`,
      });
    }

    this.logActivity(
      actor,
      'Demo',
      'Terbitkan Ulang Kode Akses',
      `${reg.id} (${reg.fullName} — ${reg.demoName}): kode baru ${issued.codeRecord.id} diterbitkan, ${issued.replacedCount} kode lama dibatalkan.`
    );
    this.saveData();

    const { codeHash: _h, codeSalt: _s, ...safeCodeRecord } = issued.codeRecord;
    return {
      success: true,
      registration: reg,
      plaintextCode: issued.plaintextCode,
      codeRecord: safeCodeRecord,
      whatsappMessage: issued.whatsappMessage,
      whatsappUrl: issued.whatsappUrl,
      whatsappError: issued.whatsappError,
      demoAccessUrl: issued.demoAccessUrl,
    };
  }

  public redeemDemoAccessCode(params: {
    code: string;
    canonicalSlug: string;
    demoId?: string;
    nowMs?: number;
  }): {
    success: boolean;
    errorCode?: 'invalid' | 'wrong_demo' | 'already_used' | 'expired' | 'revoked' | 'not_approved';
    reason?: 'invalid_format' | 'not_found' | 'wrong_demo' | 'already_used' | 'expired' | 'revoked' | 'not_approved';
    statusCode?: number;
    error?: string;
    registration?: DemoRegistrationRecord;
    session?: DemoAccessSessionRecord;
  } {
    this.ensureDemoCollections();
    const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const normalized = normalizeAccessCodeInput(params.code);

    if (!normalized || normalized.length < 8) {
      return {
        success: false,
        errorCode: 'invalid',
        reason: 'invalid_format',
        statusCode: 401,
        error: 'Kode tidak valid. Format kode akses demo tidak sesuai (contoh: DEMOSDI482 atau ST-XXXX-XXXX-XXXX).',
      };
    }

    // Constant-time salted hash lookup across stored code records (NEVER reveals email or owner!)
    let matchedCode: DemoAccessCodeRecord | undefined;
    for (const candidate of this.data.demoAccessCodes!) {
      if (verifyDemoAccessCodeHash(normalized, candidate.codeSalt, candidate.codeHash)) {
        matchedCode = candidate;
        break;
      }
    }

    if (!matchedCode) {
      return {
        success: false,
        errorCode: 'invalid',
        reason: 'not_found',
        statusCode: 401,
        error: 'Kode tidak valid. Kode akses tidak ditemukan di sistem. Pastikan kode yang Anda masukkan sesuai dengan kode dari tim SmartTech.',
      };
    }

    // Resolve target demo & code's bound demo across both Demo ID and canonical slug/aliases
    const targetDemo =
      this.resolveDemoBySlug(params.canonicalSlug) ||
      (params.demoId
        ? (this.data.demoRegistry || []).find((d) => d.id.toUpperCase() === params.demoId!.toUpperCase())
        : undefined);
    const codeBoundDemo =
      this.resolveDemoBySlug(matchedCode.demoSlug) ||
      (this.data.demoRegistry || []).find((d) => d.id.toUpperCase() === (matchedCode!.demoId || '').toUpperCase());

    const isDemoMatch =
      matchedCode.demoSlug === params.canonicalSlug ||
      Boolean(targetDemo && matchedCode.demoSlug === targetDemo.slug) ||
      Boolean(targetDemo && matchedCode.demoId && matchedCode.demoId.toUpperCase() === targetDemo.id.toUpperCase()) ||
      Boolean(
        codeBoundDemo &&
          targetDemo &&
          (codeBoundDemo.id === targetDemo.id || codeBoundDemo.slug === targetDemo.slug)
      );

    // Check demo binding BEFORE revealing usage/expiry or consuming the code
    if (!isDemoMatch) {
      return {
        success: false,
        errorCode: 'wrong_demo',
        reason: 'wrong_demo',
        statusCode: 403,
        error: 'Kode tidak sesuai dengan kategori demo. Kode akses tidak cocok dengan halaman demo ini.',
      };
    }

    if (matchedCode.status === 'Redeemed') {
      return {
        success: false,
        errorCode: 'already_used',
        reason: 'already_used',
        statusCode: 409,
        error: 'Kode sudah digunakan. Setiap kode hanya berlaku untuk satu kali aktivasi.',
      };
    }

    if (matchedCode.status === 'Revoked' || matchedCode.status === 'Replaced') {
      return {
        success: false,
        errorCode: 'revoked',
        reason: 'revoked',
        statusCode: 403,
        error: 'Kode tidak valid. Kode akses ini sudah dicabut atau diganti dengan kode baru.',
      };
    }

    const reg = this.getDemoRegistrationById(matchedCode.requestId);
    if (!reg) {
      return {
        success: false,
        errorCode: 'revoked',
        reason: 'revoked',
        statusCode: 403,
        error: 'Akses untuk pengajuan ini tidak aktif atau telah dicabut. Silakan hubungi tim Sales SmartTech.',
      };
    }
    if (reg.revokedAt) {
      return {
        success: false,
        errorCode: 'revoked',
        reason: 'revoked',
        statusCode: 403,
        error: 'Akses untuk pengajuan ini telah dicabut oleh administrator. Silakan hubungi tim Sales SmartTech.',
      };
    }
    if (reg.approvalStatus !== 'Approved') {
      return {
        success: false,
        errorCode: 'not_approved',
        reason: 'not_approved',
        statusCode: 403,
        error: 'Kode belum disetujui. Pengajuan demo Anda masih menunggu persetujuan Admin SmartTech.',
      };
    }

    // Unactivated codes NEVER expire unless an explicit expiresAt timestamp was set and has passed
    const codeExpMs = matchedCode.expiresAt ? Date.parse(matchedCode.expiresAt) : NaN;
    if (matchedCode.status === 'Expired' || (Number.isFinite(codeExpMs) && nowMs >= codeExpMs)) {
      if (matchedCode.status !== 'Expired') {
        matchedCode.status = 'Expired';
        reg.codeStatus = 'Expired';
        if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
        reg.approvalHistory.unshift({
          id: `AUD-${nowMs.toString(36).toUpperCase()}-E`,
          timestamp: nowIso,
          actor: 'System',
          action: 'Code Expired',
          note: matchedCode.expiresAt
            ? `Kode akses (${matchedCode.id}) melewati batas waktu penukaran (${formatJakartaDateTime(matchedCode.expiresAt)}).`
            : `Kode akses (${matchedCode.id}) ditandai kedaluwarsa.`,
        });
        this.saveData();
      }
      return {
        success: false,
        errorCode: 'expired',
        reason: 'expired',
        statusCode: 410,
        error: 'Kode kedaluwarsa. Silakan hubungi tim Sales SmartTech untuk menerbitkan kode baru.',
      };
    }

    // VALID CODE -> Atomically mark Redeemed & START the 168-hour timer NOW!
    const durationHours = reg.demoDurationHours || DEMO_ACCESS_DURATION_HOURS;
    const demoExpiresAtIso = new Date(nowMs + durationHours * 60 * 60 * 1000).toISOString();

    matchedCode.status = 'Redeemed';
    matchedCode.redeemedAt = nowIso;

    const sessionRecord: DemoAccessSessionRecord = {
      id: `DSESS-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      requestId: reg.id,
      leadId: reg.leadId,
      codeId: matchedCode.id,
      demoId: reg.demoId,
      demoSlug: reg.demoSlug,
      status: 'Active',
      startedAt: nowIso,
      expiresAt: demoExpiresAtIso,
      lastAccessedAt: nowIso,
      accessCount: 1,
    };

    this.data.demoAccessSessions!.unshift(sessionRecord);

    reg.codeStatus = 'Redeemed';
    reg.codeRedeemedAt = nowIso;
    reg.demoAccessStartedAt = nowIso;
    reg.grantedAt = nowIso;
    reg.expiresAt = demoExpiresAtIso;
    reg.accessStatus = 'Active';
    reg.activeSessionId = sessionRecord.id;
    reg.sessionId = sessionRecord.id;
    reg.firstAccessedAt = reg.firstAccessedAt || nowIso;
    reg.lastAccessedAt = nowIso;
    reg.totalAccessCount = (reg.totalAccessCount || 0) + 1;
    reg.notifiedExpiredAt = undefined;
    reg.notifiedExpiringSoonAt = undefined;

    if (
      reg.pipelineStatus === 'New Demo Request' ||
      reg.pipelineStatus === 'Demo Access Granted'
    ) {
      reg.pipelineStatus = 'Demo Viewed';
    }

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${nowMs.toString(36).toUpperCase()}-U`,
      timestamp: nowIso,
      actor: reg.fullName,
      action: 'Code Redeemed',
      note: `Kode akses (${matchedCode.id}) berhasil ditukarkan. Sesi demo ${durationHours} jam dimulai hingga ${formatJakartaDateTime(demoExpiresAtIso)}.`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.accessStatus = 'Active';
      if (
        lead.status === 'New' ||
        lead.status === 'New Lead' ||
        lead.status === 'New Demo Request' ||
        lead.status === 'Demo Access Granted'
      ) {
        lead.status = 'Demo Viewed';
      }
      if (Array.isArray(lead.demoAccessHistory)) {
        const hist = lead.demoAccessHistory.find((h) => h.registrationId === reg.id);
        if (hist) {
          hist.grantedAt = nowIso;
          hist.expiresAt = demoExpiresAtIso;
        }
      }
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        date: nowIso,
        user: 'Private Demo Gate',
        action: 'Kode Akses Demo Diaktifkan',
        note: `${reg.fullName} mengaktifkan kode akses untuk "${reg.demoName}" (${reg.id}). Masa aktif ${durationHours} jam berakhir pada ${formatJakartaDateTime(demoExpiresAtIso)}.`,
      });
    }

    if (!reg.notifiedFirstAccessAt) {
      reg.notifiedFirstAccessAt = nowIso;
    }

    this.recordDemoAnalyticsEvent({
      eventType: 'demo_access_granted',
      demoId: reg.demoId,
      demoSlug: reg.demoSlug,
      visitorKey: sessionRecord.id,
      leadId: reg.leadId,
    });
    this.recordDemoAnalyticsEvent({
      eventType: 'demo_accessed',
      demoId: reg.demoId,
      demoSlug: reg.demoSlug,
      visitorKey: sessionRecord.id,
      leadId: reg.leadId,
    });

    this.logActivity(
      reg.fullName,
      'Demo',
      'Aktivasi Kode Akses Demo',
      `${reg.id} (${reg.demoName}): kode ${matchedCode.id} ditukarkan. Sesi ${sessionRecord.id} aktif hingga ${formatJakartaDateTime(demoExpiresAtIso)}.`
    );

    this.saveData();
    return {
      success: true,
      registration: reg,
      session: sessionRecord,
    };
  }

  private static sanitizeInvisibleDemoCodeChars(raw: string): string {
    return String(raw || '')
      .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
      .replace(/^[\s\u00A0\u3000]+|[\s\u00A0\u3000]+$/g, '')
      .toUpperCase();
  }

  public static isOwnerDemoCodeCandidate(raw: string): boolean {
    const cleaned = AdminStore.sanitizeInvisibleDemoCodeChars(raw);
    return /^(?:DEMO[\s\-_]*SDI|SDI(?:[\s\-_]*\d){3,7}$)/.test(cleaned);
  }

  /**
   * Owner Presentation Demo Code format: strictly "SDI" followed by 6 digits (000000–999999).
   * Example: SDI482731. No spaces, hyphens, or "OWNER" prefix.
   */
  public static normalizeOwnerPresentationCodeInput(raw: string): string | null {
    const cleaned = AdminStore.sanitizeInvisibleDemoCodeChars(raw);
    const match = cleaned.match(/^SDI(\d{6})$/);
    if (!match) return null;
    return `SDI${match[1]}`;
  }

  /**
   * Central Demo Code normalizer accepting BOTH non-colliding canonical namespaces:
   * - Owner Presentation Code (`OWNER_GENERATED`): `SDI######` (6 digits, global, max 3h)
   * - Customer Request / Legacy Code (`CUSTOMER_REQUEST` / `ADMIN_DIRECT`): `DEMOSDI###` (3–6 digits)
   */
  public static normalizeOwnerDemoCodeInput(raw: string): string | null {
    const cleaned = AdminStore.sanitizeInvisibleDemoCodeChars(raw);
    const ownerMatch = cleaned.match(/^SDI(\d{6})$/);
    if (ownerMatch) return `SDI${ownerMatch[1]}`;
    const customerMatch = cleaned.match(/^DEMOSDI(\d{3,6})$/);
    if (customerMatch) return `DEMOSDI${customerMatch[1]}`;
    return null;
  }

  public static isOwnerPresentationCodeFormat(raw?: string | null): boolean {
    if (!raw) return false;
    return /^SDI\d{6}$/.test(AdminStore.sanitizeInvisibleDemoCodeChars(String(raw)));
  }

  public static normalizeGenerationSource(
    rawSource?: string | null,
    hasDemoRequestId?: boolean,
    code?: string | null
  ): 'OWNER_GENERATED' | 'CUSTOMER_REQUEST' | 'ADMIN_DIRECT' {
    const upper = String(rawSource || '').trim().toUpperCase();
    if (upper === 'OWNER_GENERATED' || upper === 'OWNER_PRESENTATION') return 'OWNER_GENERATED';
    if (upper === 'CUSTOMER_REQUEST' || upper === 'REQUEST_DEMO') return 'CUSTOMER_REQUEST';
    if (upper === 'ADMIN_DIRECT' || upper === 'MANUAL_ADMIN' || upper === 'QUICK_MEETING') {
      if (AdminStore.isOwnerPresentationCodeFormat(code)) return 'OWNER_GENERATED';
      return 'ADMIN_DIRECT';
    }
    if (AdminStore.isOwnerPresentationCodeFormat(code)) return 'OWNER_GENERATED';
    return hasDemoRequestId ? 'CUSTOMER_REQUEST' : 'ADMIN_DIRECT';
  }

  /**
   * In non-serverless local JSON file mode (when PostgreSQL is not configured),
   * refreshes `ownerDemoCodes` from `STORE_FILE` on disk so separate local instances/processes
   * always read the same persisted codes.
   */
  private reloadOwnerDemoCodesFromDiskIfLocal(): void {
    if (pool || isServerlessRuntime()) return;
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.ownerDemoCodes)) {
        const merged = new Map<string, OwnerDemoCodeRecord>();
        for (const item of this.data.ownerDemoCodes || []) {
          const key = AdminStore.sanitizeInvisibleDemoCodeChars(String(item.code || ''));
          if (key) merged.set(key, item);
        }
        const statusRank = (st?: string) => {
          const upper = String(st || '').trim().toUpperCase();
          if (upper === 'REVOKED') return 4;
          if (upper === 'USED') return 3;
          if (upper === 'INACTIVE') return 2;
          return 1;
        };
        for (const diskItem of parsed.ownerDemoCodes as OwnerDemoCodeRecord[]) {
          const key = AdminStore.sanitizeInvisibleDemoCodeChars(String(diskItem.code || ''));
          if (!key) continue;
          const existing = merged.get(key);
          if (!existing) {
            merged.set(key, { ...diskItem, code: key });
            continue;
          }
          const diskRank = statusRank(diskItem.status);
          const memRank = statusRank(existing.status);
          const diskLastUsed = diskItem.lastUsedAt ? Date.parse(diskItem.lastUsedAt) : 0;
          const memLastUsed = existing.lastUsedAt ? Date.parse(existing.lastUsedAt) : 0;
          const diskExp = diskItem.expiresAt ? Date.parse(diskItem.expiresAt) : 0;
          const memExp = existing.expiresAt ? Date.parse(existing.expiresAt) : 0;
          const shouldTakeDisk =
            diskRank > memRank ||
            (diskRank === memRank &&
              ((diskItem.usageCount || 0) >= (existing.usageCount || 0) ||
                diskLastUsed >= memLastUsed ||
                diskExp !== memExp));
          if (shouldTakeDisk) {
            merged.set(key, {
              ...existing,
              ...diskItem,
              code: key,
              usageCount: Math.max(Number(diskItem.usageCount || 0), Number(existing.usageCount || 0)),
            });
          }
        }
        this.data.ownerDemoCodes = Array.from(merged.values()).sort(
          (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
        );
      }
    } catch {
      // Non-fatal local cache read
    }
  }

  private reloadDemoAccessFromDiskIfLocal(): void {
    if (pool || isServerlessRuntime()) return;
    try {
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.demoRegistrations)) {
        const mergedRegs = new Map<string, DemoRegistrationRecord>();
        for (const r of this.data.demoRegistrations || []) {
          if (r?.id) mergedRegs.set(r.id, r);
        }
        for (const diskR of parsed.demoRegistrations as DemoRegistrationRecord[]) {
          if (!diskR?.id) continue;
          const mem = mergedRegs.get(diskR.id);
          if (!mem) {
            mergedRegs.set(diskR.id, diskR);
          } else {
            const diskAccess = diskR.lastAccessedAt ? Date.parse(diskR.lastAccessedAt) : 0;
            const memAccess = mem.lastAccessedAt ? Date.parse(mem.lastAccessedAt) : 0;
            if (diskAccess >= memAccess || diskR.revokedAt || diskR.activeQuickCode) {
              mergedRegs.set(diskR.id, { ...mem, ...diskR });
            }
          }
        }
        this.data.demoRegistrations = Array.from(mergedRegs.values()).sort(
          (a, b) => Date.parse(b.registeredAt || '') - Date.parse(a.registeredAt || '')
        );
      }
      if (Array.isArray(parsed?.demoAccessCodes)) {
        const mergedCodes = new Map<string, DemoAccessCodeRecord>();
        for (const c of this.data.demoAccessCodes || []) {
          if (c?.id) mergedCodes.set(c.id, c);
        }
        for (const diskC of parsed.demoAccessCodes as DemoAccessCodeRecord[]) {
          if (!diskC?.id) continue;
          const mem = mergedCodes.get(diskC.id);
          if (!mem || diskC.status !== 'Active') {
            mergedCodes.set(diskC.id, diskC);
          }
        }
        this.data.demoAccessCodes = Array.from(mergedCodes.values()).sort(
          (a, b) => Date.parse(b.issuedAt || '') - Date.parse(a.issuedAt || '')
        );
      }
    } catch {
      // Non-fatal local cache read
    }
  }

  public listOwnerDemoCodes(): OwnerDemoCodeRecord[] {
    this.ensureDemoCollections();
    return [...(this.data.ownerDemoCodes || [])].sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
    );
  }

  /**
   * Serverless-fast authoritative list query directly against PostgreSQL `owner_demo_codes`,
   * bypassing full `app_state` hydration & 19-table sync.
   */
  public async listOwnerDemoCodesAsync(): Promise<OwnerDemoCodeRecord[]> {
    this.ensureDemoCollections();
    if (isServerlessRuntime() && !pool) {
      const dbErr: any = new Error(
        'PostgreSQL pool is unavailable in serverless runtime for owner_demo_codes.'
      );
      dbErr.code = 'ECONNREFUSED';
      dbErr.ownerDemoStage = 'database_not_configured';
      dbErr.ownerDemoFailureReason = 'DB_NOT_CONFIGURED';
      throw dbErr;
    }
    if (pool) {
      const pgRows = await fetchOwnerDemoCodesFromPostgres({ throwOnError: true });
      if (Array.isArray(pgRows)) {
        this.data.ownerDemoCodes = pgRows as OwnerDemoCodeRecord[];
        return [...this.data.ownerDemoCodes].sort(
          (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
        );
      }
    }
    this.reloadOwnerDemoCodesFromDiskIfLocal();
    return this.listOwnerDemoCodes();
  }

  public getOwnerDemoCodeByCode(rawCode: string): OwnerDemoCodeRecord | undefined {
    this.ensureDemoCollections();
    const canonical = AdminStore.normalizeOwnerDemoCodeInput(rawCode);
    if (!canonical) return undefined;
    return (this.data.ownerDemoCodes || []).find(
      (c) => String(c.code || '').trim().toUpperCase() === canonical
    );
  }

  /**
   * Path B — Sales/Admin Demo Code Generator.
   * Generates a unique single-use code strictly in `DEMOSDI###` format bound to:
   *  - customer identity (name, email, whatsapp, business)
   *  - target demo category (`demoCategory`)
   *  - issuing sales/admin identity & expiration timestamp
   * Immediately records prospect into CRM (`leads`) and audit log (`ISSUED`).
   * NEVER opens a demo, NEVER issues a demo session, and NEVER grants automatic access.
   */
  public async generateOwnerDemoCode(params: {
    ownerEmail: string;
    ownerName: string;
    customerName?: string;
    customerEmail?: string;
    customerWhatsapp?: string;
    customerBusiness?: string;
    demoCategory?: string;
    demoCategoryLabel?: string;
    expiresInDays?: number;
    nowMs?: number;
    leadId?: string;
    demoRequestId?: string;
    isManualAdminDemo?: boolean;
    isOwnerPresentation?: boolean;
    idempotencyKey?: string;
    requestId?: string;
    onStage?: (stage: string, meta?: Record<string, unknown>) => void;
    notes?: string;
    marketingId?: string;
    referralCode?: string;
  }): Promise<{
    success: boolean;
    statusCode?: number;
    errorCode?: string;
    error?: string;
    idempotentReplay?: boolean;
    record?: OwnerDemoCodeRecord;
  }> {
    this.ensureDemoCollections();
    if (!Array.isArray(this.data.leads)) this.data.leads = [];

    const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const safeOwnerEmail = (params.ownerEmail || '').trim() || 'owner@smarttech.id';
    const safeOwnerName = (params.ownerName || '').trim() || 'Admin SmartTech';

    // Optional prospect metadata (never blocks instant quick code generation during sales meetings)
    const cleanName = String(params.customerName || '').trim();
    const cleanEmail = String(params.customerEmail || '').trim().toLowerCase();
    const cleanWhatsapp = String(params.customerWhatsapp || '').trim();
    const cleanBusiness = String(params.customerBusiness || '').trim();
    const cleanWaDigits = cleanWhatsapp.replace(/\D/g, '');

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return {
        success: false,
        statusCode: 400,
        errorCode: 'VALIDATION_ERROR',
        error: 'Format email calon pelanggan tidak valid.',
      };
    }
    if (cleanWhatsapp && (cleanWaDigits.length < 8 || cleanWaDigits.length > 16)) {
      return {
        success: false,
        statusCode: 400,
        errorCode: 'VALIDATION_ERROR',
        error: 'Nomor WhatsApp calon pelanggan harus terdiri dari 8–16 digit.',
      };
    }

    // Centralized Demo Code generation supports clearly separated canonical sources:
    // 1. OWNER_GENERATED (hidden generator / Super Admin only: SDI######, GLOBAL scope, max 3 hours)
    // 2. CUSTOMER_REQUEST (bound to an approved DemoRegistrationRecord: DEMOSDI###, SINGLE_PRODUCT)
    // 3. ADMIN_DIRECT (direct Main Admin generation: DEMOSDI###, SINGLE_PRODUCT)
    const isRequestDemoBound = Boolean(params.demoRequestId);
    const isOwnerPresentation = Boolean(params.isOwnerPresentation) && !isRequestDemoBound;
    const isManualAdminDemo = Boolean(params.isManualAdminDemo) && !isRequestDemoBound && !isOwnerPresentation;
    const sourceType: 'OWNER_GENERATED' | 'CUSTOMER_REQUEST' | 'ADMIN_DIRECT' = isOwnerPresentation
      ? 'OWNER_GENERATED'
      : isRequestDemoBound
        ? 'CUSTOMER_REQUEST'
        : 'ADMIN_DIRECT';
    const scope: 'GLOBAL' | 'SINGLE_PRODUCT' = isOwnerPresentation ? 'GLOBAL' : 'SINGLE_PRODUCT';

    const cleanIdempotencyKey =
      typeof params.idempotencyKey === 'string' && params.idempotencyKey.trim()
        ? params.idempotencyKey.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 128)
        : undefined;
    params.onStage?.('CODE_GENERATION_STARTED', {
      sourceType,
      scope,
      hasIdempotencyKey: Boolean(cleanIdempotencyKey),
    });

    const requestedDays =
      typeof params.expiresInDays === 'number' && Number.isFinite(params.expiresInDays) && params.expiresInDays > 0
        ? Math.min(Math.floor(params.expiresInDays), 90)
        : DEMO_ACCESS_DURATION_HOURS / 24;
    // OWNER_GENERATED strictly enforces max 3 hours (QUICK_DEMO_ACCESS_DURATION_HOURS) from creation regardless of input
    const effectiveDurationHours = isOwnerPresentation
      ? QUICK_DEMO_ACCESS_DURATION_HOURS
      : requestedDays * 24;
    const durationSummaryId = isOwnerPresentation
      ? `${QUICK_DEMO_ACCESS_DURATION_HOURS} jam`
      : `${requestedDays} hari`;
    const boundCategory = isOwnerPresentation
      ? 'all'
      : String(params.demoCategory || '').trim() || undefined;
    const boundCategoryLabel = isOwnerPresentation
      ? 'Semua Produk Demo (Global)'
      : String(params.demoCategoryLabel || params.demoCategory || '').trim() || undefined;
    const multiCategoryLabel = boundCategoryLabel || boundCategory || 'Demo SmartTech';
    const cleanNotes = String(params.notes || '').trim() || undefined;
    const resolvedMarketing = params.marketingId
      ? (this.data.marketingAccounts || []).find((m) => m.id === params.marketingId)
      : params.referralCode
        ? this.resolveMarketingByReferralCode(params.referralCode, true)
        : undefined;
    const expiresAtIso = new Date(
      nowMs + effectiveDurationHours * 60 * 60 * 1000
    ).toISOString();

    // CRITICAL SERVERLESS GUARD: Never issue ephemeral RAM-only codes in serverless runtimes
    // (e.g. Vercel) when PostgreSQL is unavailable — otherwise Instance A returns 201 while
    // Instance B rejects the code with "Kode akses tidak ditemukan di sistem."
    if (isServerlessRuntime() && !pool) {
      const dbIdentity = getDatabaseIdentityDiagnostics();
      const dbHealth = getOwnerDemoDbHealthState();
      console.error('[OwnerDemoCode GENERATE] Blocked ephemeral RAM fallback on serverless without PostgreSQL:', {
        timestamp: nowIso,
        operation: 'OWNER_DEMO_CODE_GENERATE',
        codeRef: null,
        dbConnected: dbHealth.dbConnected,
        tableExists: dbHealth.tableExists,
        dbInsertSuccess: false,
        dbLookupFound: false,
        storageMode: dbIdentity.storageMode,
        environment: dbIdentity.environment,
        targetDemoSlug: null,
        httpStatus: 503,
        failureReason: 'DB_NOT_CONFIGURED',
        storage: dbIdentity,
      });
      return {
        success: false,
        statusCode: 503,
        errorCode: 'DB_NOT_CONFIGURED',
        error:
          'Koneksi database PostgreSQL belum aktif di server sehingga kode demo tidak dapat disimpan secara permanen. Hubungi administrator sistem.',
      };
    }

    // Fast path: when PostgreSQL is configured, query `owner_demo_codes` directly ONLY for small DEMOSDI### pool.
    // For OWNER_GENERATED (SDI######, 1,000,000 combinations), skip the full-table scan to eliminate timeout risk;
    // the transactional INSERT + partial unique index on idempotency_key + 23505 retry loop guarantee uniqueness & atomicity.
    const existingCodes = new Set<string>();
    if (pool) {
      if (!isOwnerPresentation) {
        try {
          const pgCodes = await fetchOwnerDemoCodeStringsFromPostgres();
          for (const c of pgCodes) {
            existingCodes.add(c.trim().toUpperCase());
          }
        } catch (err: any) {
          if (err && typeof err === 'object') {
            err.ownerDemoStage = 'ensure_table_or_select_codes';
          }
          throw err;
        }
      }
    } else {
      this.reloadOwnerDemoCodesFromDiskIfLocal();
      if (cleanIdempotencyKey) {
        const existingByKey = (this.data.ownerDemoCodes || []).find(
          (c) => c.idempotencyKey && c.idempotencyKey === cleanIdempotencyKey
        );
        if (existingByKey) {
          return {
            success: true,
            statusCode: 200,
            idempotentReplay: true,
            record: existingByKey,
          };
        }
      }
      for (const c of this.data.ownerDemoCodes || []) {
        existingCodes.add(String(c.code || '').trim().toUpperCase());
      }
    }

    let availableCodes: string[] = [];
    if (isOwnerPresentation) {
      // Strictly SDI + 6 random digits (e.g. SDI482731), cryptographically generated and collision-checked
      for (let i = 0; i < 60; i++) {
        const randSix = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
        const candidate = `SDI${randSix}`;
        if (!existingCodes.has(candidate) && !availableCodes.includes(candidate)) {
          availableCodes.push(candidate);
        }
      }
    } else {
      for (let i = 0; i < 1000; i++) {
        const digits = String(i).padStart(3, '0');
        const candidate = `DEMOSDI${digits}`;
        if (!existingCodes.has(candidate)) {
          availableCodes.push(candidate);
        }
      }

      // Automatically expand to 4–6 digit unique CSPRNG codes if 000–999 pool fills up
      if (availableCodes.length === 0) {
        for (let i = 0; i < 40; i++) {
          const randNum = crypto.randomInt(1000, 999999);
          const candidate = `DEMOSDI${randNum}`;
          if (!existingCodes.has(candidate)) {
            availableCodes.push(candidate);
          }
        }
      }
    }

    if (availableCodes.length === 0) {
      return {
        success: false,
        statusCode: 409,
        errorCode: 'CODE_POOL_EXHAUSTED',
        error: 'Tidak dapat menghasilkan kode unik saat ini. Silakan coba lagi.',
      };
    }

    const maxAttempts = Math.min(25, availableCodes.length);
    const hasOptionalProspect = Boolean(cleanName || cleanEmail || cleanWhatsapp || cleanBusiness);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const pickIdx = crypto.randomInt(0, availableCodes.length);
      const code = availableCodes.splice(pickIdx, 1)[0];

      // Only link to an ALREADY existing real CRM Lead if Admin provided matching contact info.
      // NEVER auto-insert synthetic/placeholder leads (e.g. prospect-demosdi###@demo.smarttechindo.com) into CRM.
      let lead: Lead | undefined;
      if (params.leadId) {
        lead = this.data.leads.find((l) => l.id === params.leadId);
      }
      if (!lead && !params.demoRequestId && hasOptionalProspect && (cleanEmail || cleanWhatsapp)) {
        const canonicalWa = cleanWhatsapp ? this.normalizeWhatsAppCanonical(cleanWhatsapp) : '';
        lead = this.data.leads.find((l) => {
          const lEmail = (l.email || '').trim().toLowerCase();
          const lWa = this.normalizeWhatsAppCanonical(l.whatsapp || l.phone || '');
          return (
            (cleanEmail && lEmail && lEmail === cleanEmail) ||
            (canonicalWa && lWa && lWa === canonicalWa)
          );
        });

        if (lead) {
          const leadActivity: LeadActivity = {
            id: this.generateLeadActivityId(),
            leadId: lead.id,
            activityType: 'demo',
            channel: 'Admin Quick Demo Code',
            date: nowIso,
            user: safeOwnerName,
            action: `Kode Demo Cepat Diterbitkan (${code})`,
            note: isOwnerPresentation
              ? `Admin ${safeOwnerName} (${safeOwnerEmail}) menerbitkan kode presentasi global ${code}. Berlaku maksimal ${durationSummaryId} sejak dibuat hingga ${formatJakartaDateTime(expiresAtIso)} untuk seluruh kategori demo.`
              : `Admin ${safeOwnerName} (${safeOwnerEmail}) menerbitkan kode ${code} (${multiCategoryLabel}). Berlaku selama ${durationSummaryId} sejak dibuat hingga ${formatJakartaDateTime(expiresAtIso)}.`,
          };
          if (cleanBusiness && !lead.company) lead.company = cleanBusiness;
          if (!lead.assignedMarketing || lead.assignedMarketing === 'Belum Ditugaskan') {
            lead.assignedMarketing = safeOwnerName;
          }
          if (!lead.accessStatus) {
            lead.accessStatus = 'Not Granted';
          }
          lead.updatedAt = nowIso;
          if (!Array.isArray(lead.notes)) lead.notes = [];
          lead.notes.unshift({
            id: `NT-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
            date: nowIso,
            author: safeOwnerName,
            type: 'Catatan',
            content: `Kode demo cepat ${code} (${multiCategoryLabel}) diterbitkan oleh Admin ${safeOwnerName} (${safeOwnerEmail}).`,
          });
          if (!Array.isArray(lead.activities)) lead.activities = [];
          lead.activities.unshift(leadActivity);
        }
      }

      const record: OwnerDemoCodeRecord = {
        id: `ODC-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        code,
        status: 'ACTIVE',
        createdByEmail: safeOwnerEmail,
        createdByName: safeOwnerName,
        createdAt: nowIso,
        expiresAt: expiresAtIso,
        demoCategory: boundCategory,
        demoCategoryLabel: multiCategoryLabel,
        customerName: cleanName || undefined,
        customerEmail: cleanEmail || undefined,
        customerWhatsapp: cleanWhatsapp || undefined,
        customerBusiness: cleanBusiness || undefined,
        leadId: params.leadId || lead?.id,
        demoRequestId: params.demoRequestId || undefined,
        demoAccessStatus: 'Not Granted',
        sourceType,
        scope,
        generationSource: sourceType,
        idempotencyKey: cleanIdempotencyKey,
        notes: cleanNotes,
        marketingId: resolvedMarketing?.id || params.marketingId,
        referralCode: resolvedMarketing?.referralCode || (params.referralCode ? params.referralCode.trim().toUpperCase() : undefined),
        isMultiUse: true,
        usageCount: 0,
      };

      let persistedRecord: OwnerDemoCodeRecord = record;

      if (pool) {
        let pgRes: Awaited<ReturnType<typeof insertOwnerDemoCodeInPostgres>>;
        try {
          pgRes = await insertOwnerDemoCodeInPostgres(record, {
            onStage: params.onStage,
          });
        } catch (err: any) {
          if (err && typeof err === 'object' && !err.ownerDemoStage) {
            err.ownerDemoStage = 'DATABASE_INSERT_STARTED';
          }
          throw err;
        }
        if (pgRes.duplicate) {
          continue;
        }
        if (!pgRes.inserted || !pgRes.verifiedReadBack || !pgRes.record) {
          const persistErr: any = new Error(
            'PostgreSQL did not confirm insertion and read-back verification of owner_demo_codes row.'
          );
          persistErr.ownerDemoStage = 'verify_insert_owner_demo_code';
          persistErr.ownerDemoFailureReason = 'INSERT_FAILED';
          throw persistErr;
        }
        const isReplay = Boolean(pgRes.idempotentReplay);
        persistedRecord = {
          ...record,
          ...pgRes.record,
          demoCategory: pgRes.record.demoCategory ?? boundCategory,
          demoCategoryLabel: pgRes.record.demoCategoryLabel || multiCategoryLabel,
          demoAccessStatus: (pgRes.record.demoAccessStatus as DemoAccessStatus | undefined) || record.demoAccessStatus,
          sourceType: pgRes.record.sourceType ?? record.sourceType,
          scope: pgRes.record.scope ?? record.scope,
          idempotencyKey: pgRes.record.idempotencyKey ?? record.idempotencyKey,
          notes: pgRes.record.notes ?? record.notes,
          marketingId: pgRes.record.marketingId ?? record.marketingId,
          referralCode: pgRes.record.referralCode ?? record.referralCode,
          isMultiUse: pgRes.record.isMultiUse ?? record.isMultiUse,
          usageCount: Math.max(Number(pgRes.record.usageCount || 0), Number(record.usageCount || 0)),
          lastUsedAt: pgRes.record.lastUsedAt ?? record.lastUsedAt,
        };
        this.data.ownerDemoCodes = [
          persistedRecord,
          ...(this.data.ownerDemoCodes || []).filter(
            (item) => item.id !== persistedRecord.id && String(item.code || '').trim().toUpperCase() !== persistedRecord.code
          ),
        ];

        // On idempotent replay, return the already-committed row without writing duplicate activity/audit logs
        if (isReplay) {
          return {
            success: true,
            statusCode: 200,
            idempotentReplay: true,
            record: persistedRecord,
          };
        }

        const prospectSummary = cleanName || cleanBusiness ? ` untuk ${cleanName || cleanBusiness}` : '';
        const logEntry: ActivityLog = {
          id: `LOG-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
          timestamp: nowIso,
          user: safeOwnerName,
          module: 'Demo',
          action: 'Generate Kode Demo Cepat',
          details: `Admin ${safeOwnerName} menerbitkan kode ${code} (${multiCategoryLabel})${prospectSummary}.`,
        };
        this.data.activityLogs.unshift(logEntry);
        if (this.data.activityLogs.length > 200) {
          this.data.activityLogs = this.data.activityLogs.slice(0, 200);
        }

        // Structured audit log (NEVER logs secrets, passwords, or auth tokens)
        const auditRecord = this.recordDemoAccessAuditLog(
          {
            codeRef: persistedRecord.code,
            accessPath: 'GENERATED',
            customerName: cleanName || undefined,
            customerEmail: cleanEmail || undefined,
            leadId: lead?.id,
            demoSlug: isOwnerPresentation ? 'global' : (boundCategory || 'single-product'),
            verificationStatus: 'ISSUED',
            reason: isOwnerPresentation ? 'owner_presentation_code_generated' : 'admin_quick_code_generated',
            accessedAt: nowIso,
          },
          { deferDbWrite: true }
        );

        const secondaryWrites: Array<Promise<unknown>> = [
          pool
            .query(
              `INSERT INTO activity_logs (id, timestamp, "user", module, action, details)
               VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT (id) DO NOTHING`,
              [logEntry.id, logEntry.timestamp, logEntry.user, logEntry.module, logEntry.action, logEntry.details]
            )
            .catch(() => undefined),
          insertDemoAccessAuditLogInPostgres(auditRecord).catch(() => undefined),
        ];
        if (lead) {
          secondaryWrites.push(upsertLeadAndActivitiesInPostgres(lead).catch(() => undefined));
        }

        const secondaryTimeoutMs = isServerlessRuntime() ? 1500 : 2500;
        const secondaryRes = await this.withPgTimeout(
          Promise.allSettled(secondaryWrites),
          secondaryTimeoutMs,
          'generate_owner_demo_secondary_writes'
        );
        if (secondaryRes.timedOut) {
          console.warn('[OwnerDemoCode] Secondary audit/log writes timed out after primary commit:', {
            requestId: params.requestId || null,
            codeRef: persistedRecord.code,
            timeoutMs: secondaryTimeoutMs,
          });
        }

        if (!isServerlessRuntime()) {
          try {
            fs.writeFileSync(STORE_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
          } catch {
            // Non-fatal local cache write
          }
        }
      } else {
        this.data.ownerDemoCodes!.unshift(persistedRecord);
        const prospectSummary = cleanName || cleanBusiness ? ` untuk ${cleanName || cleanBusiness}` : '';
        this.logActivity(
          safeOwnerName,
          'Demo',
          'Generate Kode Demo Cepat',
          `Admin ${safeOwnerName} menerbitkan kode ${code} (${multiCategoryLabel})${prospectSummary}.`,
          { skipNormalizedSync: true }
        );
        this.recordDemoAccessAuditLog({
          codeRef: persistedRecord.code,
          accessPath: 'GENERATED',
          customerName: cleanName || undefined,
          customerEmail: cleanEmail || undefined,
          leadId: lead?.id,
          demoSlug: isOwnerPresentation ? 'global' : (boundCategory || 'single-product'),
          verificationStatus: 'ISSUED',
          reason: isOwnerPresentation ? 'owner_presentation_code_generated' : 'admin_quick_code_generated',
          accessedAt: nowIso,
        });
        this.saveData(undefined, { skipNormalizedSync: true });
      }

      return {
        success: true,
        statusCode: 201,
        idempotentReplay: false,
        record: persistedRecord,
      };
    }

    return {
      success: false,
      statusCode: 409,
      errorCode: 'COLLISION_EXHAUSTED',
      error: 'Gagal menghasilkan kode DEMOSDI unik setelah beberapa percobaan.',
    };
  }

  /**
   * Resolves the live DEMOSDI### quick code linked strictly by unique ID (activeQuickCodeId / activeQuickCode / demoRequestId)
   * to a specific DemoRegistrationRecord. NEVER matches by customer name or phone number.
   */
  public getDemoRequestQuickCodeStatus(
    reg: DemoRegistrationRecord,
    nowMs = Date.now()
  ): {
    code?: string;
    codeId?: string;
    status?: QuickDemoCodeDisplayStatus;
    createdAt?: string;
    expiresAt?: string;
    isActive: boolean;
    isExpired: boolean;
  } {
    this.ensureDemoCollections();
    const list = this.data.ownerDemoCodes || [];

    const matched =
      (reg.activeQuickCodeId
        ? list.find((c) => c.id === reg.activeQuickCodeId)
        : undefined) ||
      (reg.activeQuickCode
        ? list.find(
            (c) =>
              String(c.code || '').trim().toUpperCase() ===
              String(reg.activeQuickCode || '').trim().toUpperCase()
          )
        : undefined) ||
      list.find((c) => {
        if (c.demoRequestId !== reg.id) return false;
        if (c.status !== 'ACTIVE') return false;
        const exp = c.expiresAt ? Date.parse(c.expiresAt) : NaN;
        return !Number.isFinite(exp) || nowMs <= exp;
      }) ||
      list.find((c) => c.demoRequestId === reg.id);

    const code = matched?.code || reg.activeQuickCode;
    const codeId = matched?.id || reg.activeQuickCodeId;
    const createdAt = matched?.createdAt || reg.activeQuickCodeCreatedAt;
    const expiresAt = matched?.expiresAt || reg.activeQuickCodeExpiresAt;

    if (!code) {
      return { isActive: false, isExpired: false };
    }

    const expMs = expiresAt ? Date.parse(expiresAt) : NaN;
    const isExpiredByTime = Number.isFinite(expMs) && nowMs > expMs;
    const rawStatus: QuickDemoCodeDisplayStatus =
      matched?.status || reg.activeQuickCodeStatus || 'ACTIVE';

    let effectiveStatus: QuickDemoCodeDisplayStatus = rawStatus;
    if (rawStatus === 'ACTIVE' && isExpiredByTime) {
      effectiveStatus = 'EXPIRED';
    }

    const isActive = effectiveStatus === 'ACTIVE' && !isExpiredByTime;
    const isExpired = effectiveStatus === 'EXPIRED' || isExpiredByTime;

    return {
      code,
      codeId,
      status: effectiveStatus,
      createdAt,
      expiresAt,
      isActive,
      isExpired,
    };
  }

  /**
   * Idempotent single-button workflow:
   * Customer Request Demo -> Validate -> Check Existing Active DEMOSDI### -> Generate (7 days) if none -> Link & Persist -> Update Status.
   * Uses a per-requestId in-flight lock to prevent duplicate codes on concurrent double-clicks.
   * NEVER creates dummy leads, NEVER returns success when generator fails, NEVER rotates an active code automatically.
   */
  public async confirmDemoRequestAndGenerateCode(
    requestId: string,
    actor: { email: string; name: string },
    options?: { note?: string; nowMs?: number }
  ): Promise<{
    success: boolean;
    statusCode?: number;
    error?: string;
    alreadyActive?: boolean;
    registration?: DemoRegistrationRecord;
    code?: string;
    codeId?: string;
    codeStatus?: QuickDemoCodeDisplayStatus;
    createdAt?: string;
    expiresAt?: string;
  }> {
    const cleanRequestId = String(requestId || '').trim();
    if (!cleanRequestId) {
      return {
        success: false,
        statusCode: 400,
        error: 'ID permintaan demo tidak valid.',
      };
    }

    const pendingPromise = this.inFlightConfirmDemoRequests.get(cleanRequestId);
    if (pendingPromise) {
      return pendingPromise;
    }

    const run = async () => {
      this.ensureDemoCollections();
      if (!pool) {
        this.reloadDemoAccessFromDiskIfLocal();
        this.reloadOwnerDemoCodesFromDiskIfLocal();
      }
      let reg = this.getDemoRegistrationById(cleanRequestId);
      if (!reg && pool) {
        const pgReg = await fetchDemoRequestByIdFromPostgres(cleanRequestId);
        if (pgReg) {
          this.data.demoRegistrations!.unshift(pgReg);
          reg = pgReg;
        }
      }
      if (!reg) {
        return {
          success: false,
          statusCode: 404,
          error: 'Permintaan demo tidak ditemukan.',
        };
      }

      const rawDemoName = String(reg.demoName || '').trim();
      const demoSlug = String(reg.demoSlug || '').trim();
      const invalidLabels = new Set([
        '',
        '-',
        '--',
        'n/a',
        'na',
        'none',
        'null',
        'undefined',
        'unknown',
        'default',
        'tidak diketahui',
        'belum dipilih',
      ]);
      if (!demoSlug || invalidLabels.has(rawDemoName.toLowerCase())) {
        return {
          success: false,
          statusCode: 400,
          error:
            'Kategori produk demo pada permintaan customer ini belum lengkap atau tidak valid. Mohon periksa data permintaan terlebih dahulu.',
        };
      }

      let demoName = rawDemoName;
      if (rawDemoName.toLowerCase() === demoSlug.toLowerCase()) {
        const canonicalOpt = getDemoCategoryForSlug(demoSlug);
        if (canonicalOpt?.labelId) {
          demoName = canonicalOpt.labelId;
        }
      }

      const nowMs = typeof options?.nowMs === 'number' ? options.nowMs : Date.now();
      const nowIso = new Date(nowMs).toISOString();

      // Strict state verification: Rejected requests cannot be approved via normal approval flow
      if (reg.approvalStatus === 'Rejected') {
        return {
          success: false,
          statusCode: 409,
          error: 'Permintaan ini sudah berstatus Rejected dan tidak dapat disetujui.',
        };
      }

      // Prevent duplicate code generation on repeated clicks or already-approved requests
      const existing = this.getDemoRequestQuickCodeStatus(reg, nowMs);
      if (existing.code && (existing.isActive || reg.approvalStatus === 'Approved')) {
        reg.activeQuickCode = existing.code;
        reg.activeQuickCodeId = existing.codeId;
        reg.activeQuickCodeCreatedAt = existing.createdAt;
        reg.activeQuickCodeExpiresAt = existing.expiresAt;
        reg.activeQuickCodeStatus = existing.status || 'ACTIVE';
        return {
          success: true,
          statusCode: 200,
          alreadyActive: true,
          registration: reg,
          code: existing.code,
          codeId: existing.codeId,
          codeStatus: (existing.status || 'ACTIVE') as QuickDemoCodeDisplayStatus,
          createdAt: existing.createdAt,
          expiresAt: existing.expiresAt,
        };
      }
      if (reg.approvalStatus === 'Approved') {
        const linked = (this.data.ownerDemoCodes || []).find(
          (c) => c.demoRequestId === reg.id
        );
        if (linked) {
          return {
            success: true,
            statusCode: 200,
            alreadyActive: true,
            registration: reg,
            code: linked.code,
            codeId: linked.id,
            codeStatus: (linked.status === 'REVOKED' ? 'REVOKED' : 'ACTIVE') as QuickDemoCodeDisplayStatus,
            createdAt: linked.createdAt,
            expiresAt: linked.expiresAt,
          };
        }
      }

      // Generate strictly using existing DEMOSDI### generator with exact 7-day validity & request category binding
      const genResult = await this.generateOwnerDemoCode({
        ownerEmail: actor.email,
        ownerName: actor.name,
        customerName: reg.fullName,
        customerEmail: reg.email,
        customerWhatsapp: reg.whatsapp,
        customerBusiness: reg.businessName,
        demoCategory: demoSlug,
        demoCategoryLabel: demoName,
        expiresInDays: 7,
        leadId: reg.leadId,
        demoRequestId: reg.id,
        nowMs,
      });

      if (!genResult.success || !genResult.record) {
        // Do NOT alter request status on generator failure!
        return {
          success: false,
          statusCode: genResult.statusCode || 500,
          error:
            genResult.error ||
            'Gagal membuat kode demo DEMOSDI###. Status permintaan tidak diubah.',
        };
      }

      const issued = genResult.record;

      reg.approvalStatus = 'Approved';
      reg.approvedAt = reg.approvedAt || nowIso;
      reg.approvedBy = actor.name || actor.email || 'Admin';
      reg.accessStatus = 'Awaiting Redemption';
      reg.codeStatus = 'Active';
      reg.demoDurationHours = DEMO_ACCESS_DURATION_HOURS;
      reg.codeIssuedAt = issued.createdAt;
      reg.codeIssuedBy = actor.name || actor.email || 'Admin';
      reg.codeExpiresAt = issued.expiresAt;
      reg.activeQuickCode = issued.code;
      reg.activeQuickCodeId = issued.id;
      reg.activeQuickCodeCreatedAt = issued.createdAt;
      reg.activeQuickCodeExpiresAt = issued.expiresAt;
      reg.activeQuickCodeStatus = 'ACTIVE';
      reg.marketingStatus = 'Demo Disetujui';
      reg.rejectedAt = undefined;
      reg.rejectedBy = undefined;
      reg.rejectionReason = undefined;

      if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
      const noteText = (options?.note || '').trim();
      reg.approvalHistory.unshift({
        id: `AUD-${nowMs.toString(36).toUpperCase()}-QD`,
        timestamp: nowIso,
        actor: actor.name || actor.email || 'Admin',
        action: 'Code Generated',
        note: `Permintaan dikonfirmasi & kode demo ${issued.code} (berlaku 7 hari hingga ${formatJakartaDateTime(issued.expiresAt || nowIso)}) diterbitkan untuk produk "${demoName}".${noteText ? ` Catatan: ${noteText}` : ''}`,
      });

      if (reg.pipelineStatus === 'New Demo Request') {
        reg.pipelineStatus = 'Demo Access Granted';
      }

      const lead = this.getLeadById(reg.leadId);
      if (lead) {
        lead.accessStatus = 'Awaiting Redemption';
        if (
          lead.status === 'New Demo Request' ||
          lead.status === 'New' ||
          lead.status === 'New Lead'
        ) {
          lead.status = 'Demo Access Granted';
        }
        lead.updatedAt = nowIso;
        if (!Array.isArray(lead.activities)) lead.activities = [];
        lead.activities.unshift({
          id: this.generateLeadActivityId(),
          leadId: lead.id,
          activityType: 'demo',
          channel: 'Admin Permintaan Demo',
          date: nowIso,
          user: actor.name || actor.email || 'Admin',
          action: `Permintaan Demo Dikonfirmasi (${issued.code})`,
          note: `Request ${reg.id} produk "${demoName}" dikonfirmasi. Kode ${issued.code} berlaku 7 hari hingga ${formatJakartaDateTime(issued.expiresAt || nowIso)}.`,
        });
      }

      this.saveData();

      return {
        success: true,
        statusCode: 200,
        alreadyActive: false,
        registration: reg,
        code: issued.code,
        codeId: issued.id,
        codeStatus: 'ACTIVE' as QuickDemoCodeDisplayStatus,
        createdAt: issued.createdAt,
        expiresAt: issued.expiresAt,
      };
    };

    const promise = run().finally(() => {
      this.inFlightConfirmDemoRequests.delete(cleanRequestId);
    });
    this.inFlightConfirmDemoRequests.set(cleanRequestId, promise);
    return promise;
  }

  /**
   * Admin / Sales revocation for any Sales-generated DEMOSDI### code.
   * Immediately marks the code REVOKED and terminates any active demo session created from it.
   */
  public getAllDemoCodesNormalized(filters?: {
    search?: string;
    email?: string;
    status?: string;
    sourceType?: string;
    category?: string;
    dateFrom?: string;
    dateTo?: string;
    preferredOrigin?: string;
  }, nowMsOverride?: number) {
    this.ensureDemoCollections();
    const nowMs = typeof nowMsOverride === 'number' ? nowMsOverride : Date.now();
    const searchQ = String(filters?.search || '').trim().toLowerCase();
    const emailQ = String(filters?.email || '').trim().toLowerCase();
    const statusFilter = String(filters?.status || '').trim().toUpperCase();
    const sourceFilterRaw = String(filters?.sourceType || '').trim().toUpperCase();
    const sourceFilter =
      sourceFilterRaw === 'OWNER_GENERATED' || sourceFilterRaw === 'OWNER_PRESENTATION'
        ? 'OWNER_GENERATED'
        : sourceFilterRaw === 'REQUEST_DEMO' || sourceFilterRaw === 'CUSTOMER_REQUEST'
          ? 'CUSTOMER_REQUEST'
          : sourceFilterRaw === 'MANUAL_ADMIN' ||
              sourceFilterRaw === 'QUICK_MEETING' ||
              sourceFilterRaw === 'ADMIN_DIRECT'
            ? 'ADMIN_DIRECT'
            : '';
    const categoryFilter = String(filters?.category || '').trim().toLowerCase();
    const dateFromMs = filters?.dateFrom ? Date.parse(`${filters.dateFrom}T00:00:00.000Z`) : NaN;
    const dateToMs = filters?.dateTo ? Date.parse(`${filters.dateTo}T23:59:59.999Z`) : NaN;

    const mapped = (this.data.ownerDemoCodes || []).map((c) => {
      const generationSource = AdminStore.normalizeGenerationSource(
        c.sourceType,
        Boolean(c.demoRequestId),
        c.code
      );
      const isOwnerGlobal =
        generationSource === 'OWNER_GENERATED' ||
        c.scope === 'GLOBAL' ||
        AdminStore.isOwnerPresentationCodeFormat(c.code);
      const scope: 'GLOBAL' | 'SINGLE_PRODUCT' = isOwnerGlobal ? 'GLOBAL' : 'SINGLE_PRODUCT';
      const createdMs = c.createdAt ? Date.parse(c.createdAt) : nowMs;
      const fallbackExpMs = isOwnerGlobal
        ? (Number.isFinite(createdMs) ? createdMs : nowMs) + 3 * 60 * 60 * 1000
        : (Number.isFinite(createdMs) ? createdMs : nowMs) + DEMO_ACCESS_DURATION_HOURS * 60 * 60 * 1000;
      const storedExpMs = c.expiresAt ? Date.parse(c.expiresAt) : fallbackExpMs;
      const ownerHardCapMs = (Number.isFinite(createdMs) ? createdMs : nowMs) + 3 * 60 * 60 * 1000;
      const effectiveExpMs = isOwnerGlobal
        ? Math.min(Number.isFinite(storedExpMs) ? storedExpMs : fallbackExpMs, ownerHardCapMs)
        : Number.isFinite(storedExpMs)
          ? storedExpMs
          : fallbackExpMs;
      const isExpired = c.status === 'ACTIVE' && nowMs >= effectiveExpMs;
      const displayStatus: 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'USED' =
        c.status === 'REVOKED'
          ? 'REVOKED'
          : isExpired
            ? 'EXPIRED'
            : c.status === 'USED'
              ? 'USED'
              : 'ACTIVE';
      const resolvedDemoUrl = isOwnerGlobal
        ? { valid: true, url: '', error: undefined, demo: undefined }
        : this.resolveDemoProductAccessUrl({
            demoSlug: c.demoCategory,
            preferredOrigin: filters?.preferredOrigin,
          });
      return {
        ...c,
        sourceType: generationSource,
        generationSource,
        scope,
        displayStatus,
        effectiveExpiresAt: new Date(effectiveExpMs).toISOString(),
        isExpired,
        isExpiringSoon:
          displayStatus === 'ACTIVE' &&
          effectiveExpMs - nowMs <= (isOwnerGlobal ? 30 * 60 * 1000 : 24 * 60 * 60 * 1000),
        resolvedDemoUrl: resolvedDemoUrl.valid ? resolvedDemoUrl.url : '',
        resolvedApkUrl: resolvedDemoUrl.valid ? resolvedDemoUrl.demo?.apkUrl || '' : '',
        demoUrlConfigured: isOwnerGlobal ? true : resolvedDemoUrl.valid,
        demoUrlWarning: isOwnerGlobal || resolvedDemoUrl.valid ? undefined : resolvedDemoUrl.error,
      };
    });

    const summary = {
      total: mapped.length,
      active: mapped.filter((c) => c.displayStatus === 'ACTIVE').length,
      expired: mapped.filter((c) => c.displayStatus === 'EXPIRED').length,
      revoked: mapped.filter((c) => c.displayStatus === 'REVOKED').length,
      used: mapped.filter((c) => c.displayStatus === 'USED').length,
      ownerGenerated: mapped.filter((c) => c.generationSource === 'OWNER_GENERATED').length,
      customerRequest: mapped.filter((c) => c.generationSource === 'CUSTOMER_REQUEST').length,
      adminDirect: mapped.filter((c) => c.generationSource === 'ADMIN_DIRECT').length,
    };

    const filtered = mapped.filter((c) => {
      if (statusFilter && statusFilter !== 'ALL' && c.displayStatus !== statusFilter) return false;
      if (sourceFilter && c.generationSource !== sourceFilter) return false;
      if (emailQ && !String(c.customerEmail || '').toLowerCase().includes(emailQ)) return false;
      if (categoryFilter && categoryFilter !== 'all') {
        const cat = String(c.demoCategory || '').toLowerCase();
        const label = String(c.demoCategoryLabel || '').toLowerCase();
        if (cat !== categoryFilter && !cat.includes(categoryFilter) && !label.includes(categoryFilter)) return false;
      }
      if (Number.isFinite(dateFromMs)) {
        const createdTs = Date.parse(c.createdAt || '');
        if (!Number.isFinite(createdTs) || createdTs < dateFromMs) return false;
      }
      if (Number.isFinite(dateToMs)) {
        const createdTs = Date.parse(c.createdAt || '');
        if (!Number.isFinite(createdTs) || createdTs > dateToMs) return false;
      }
      if (searchQ) {
        const hay = [
          c.id,
          c.code,
          c.customerName,
          c.customerEmail,
          c.customerWhatsapp,
          c.customerBusiness,
          c.demoCategoryLabel,
          c.demoCategory,
          c.createdByName,
          c.createdByEmail,
          c.referralCode,
          c.leadId,
          c.demoRequestId,
          c.generationSource,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return { items: filtered, summary };
  }

  public getDemoCodeUsageHistory(code: string): {
    record?: OwnerDemoCodeRecord & { generationSource: 'OWNER_GENERATED' | 'CUSTOMER_REQUEST' | 'ADMIN_DIRECT'; displayStatus: string };
    history: DemoAccessAuditLogRecord[];
  } {
    this.ensureDemoCollections();
    const canonical = AdminStore.normalizeOwnerDemoCodeInput(code) || String(code || '').trim().toUpperCase();
    const all = this.getAllDemoCodesNormalized();
    const found = all.items.find((c) => c.code.toUpperCase() === canonical);
    if (!found) return { history: [] };
    const history = (this.data.demoAccessAuditLogs || [])
      .filter((log) => String(log.codeRef || '').trim().toUpperCase() === canonical)
      .sort((a, b) => new Date(b.accessedAt).getTime() - new Date(a.accessedAt).getTime());
    return { record: found, history };
  }

  public async lookupOwnerDemoCode(code: string): Promise<OwnerDemoCodeRecord | undefined> {
    this.ensureDemoCollections();
    const canonical = AdminStore.normalizeOwnerDemoCodeInput(code);
    if (!canonical) return undefined;

    if (isServerlessRuntime() && !pool) {
      const dbErr: any = new Error(
        'PostgreSQL pool is unavailable in serverless runtime for owner_demo_codes.'
      );
      dbErr.code = 'ECONNREFUSED';
      dbErr.ownerDemoStage = 'database_not_configured';
      dbErr.ownerDemoFailureReason = 'DB_NOT_CONFIGURED';
      throw dbErr;
    }

    if (pool) {
      // Always query authoritative PostgreSQL record first so revocations, category, and expiry stay current.
      const pgRow = await fetchOwnerDemoCodeByCodeFromPostgres(canonical);
      if (!pgRow) {
        this.data.ownerDemoCodes = (this.data.ownerDemoCodes || []).filter(
          (c) => AdminStore.sanitizeInvisibleDemoCodeChars(String(c.code || '')) !== canonical
        );
        return undefined;
      }
      const typed = {
        ...pgRow,
        code: AdminStore.sanitizeInvisibleDemoCodeChars(String(pgRow.code || canonical)),
        demoAccessStatus: pgRow.demoAccessStatus as DemoAccessStatus | undefined,
      } as OwnerDemoCodeRecord;
      this.data.ownerDemoCodes = [
        typed,
        ...(this.data.ownerDemoCodes || []).filter(
          (c) =>
            c.id !== typed.id &&
            AdminStore.sanitizeInvisibleDemoCodeChars(String(c.code || '')) !== typed.code
        ),
      ];
      return typed;
    }

    this.reloadOwnerDemoCodesFromDiskIfLocal();
    return (this.data.ownerDemoCodes || []).find(
      (c) => AdminStore.sanitizeInvisibleDemoCodeChars(String(c.code || '')) === canonical
    );
  }

  public async lookupDemoAccessCodeByRawCode(
    rawCode: string
  ): Promise<{ demoSlug: string; demoId: string; status: string } | undefined> {
    this.ensureDemoCollections();
    const normalized = normalizeAccessCodeInput(rawCode);
    if (!normalized || normalized.length < 8) return undefined;

    if (pool) {
      const tables = await fetchDemoAccessTablesFromPostgres();
      if (tables?.codes) {
        const byId = new Map((this.data.demoAccessCodes || []).map((c) => [c.id, c]));
        for (const c of tables.codes) {
          byId.set(c.id, c as DemoAccessCodeRecord);
        }
        this.data.demoAccessCodes = Array.from(byId.values());
      }
    } else {
      this.reloadDemoAccessFromDiskIfLocal();
    }

    const matched = (this.data.demoAccessCodes || []).find((c) =>
      verifyDemoAccessCodeHash(normalized, c.codeSalt, c.codeHash)
    );
    if (!matched) return undefined;
    return {
      demoSlug: matched.demoSlug,
      demoId: matched.demoId,
      status: matched.status,
    };
  }

  public async revokeOwnerDemoCode(params: {
    code: string;
    actorEmail: string;
    actorName?: string;
    reason?: string;
    nowMs?: number;
  }): Promise<{
    success: boolean;
    statusCode?: number;
    error?: string;
    record?: OwnerDemoCodeRecord;
  }> {
    this.ensureDemoCollections();
    const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const cleaned = AdminStore.sanitizeInvisibleDemoCodeChars(String(params.code || ''));
    const canonical = AdminStore.normalizeOwnerDemoCodeInput(cleaned) || cleaned;

    let rec: OwnerDemoCodeRecord | undefined;
    if (pool) {
      const pgRow = await fetchOwnerDemoCodeByCodeFromPostgres(canonical);
      if (pgRow) {
        rec = pgRow as OwnerDemoCodeRecord;
        this.data.ownerDemoCodes = [
          rec,
          ...(this.data.ownerDemoCodes || []).filter(
            (c) =>
              c.id !== rec!.id &&
              AdminStore.sanitizeInvisibleDemoCodeChars(String(c.code || '')) !== canonical
          ),
        ];
      }
    } else {
      this.reloadOwnerDemoCodesFromDiskIfLocal();
      rec = (this.data.ownerDemoCodes || []).find(
        (c) => AdminStore.sanitizeInvisibleDemoCodeChars(String(c.code || '')) === canonical
      );
    }
    if (!rec) {
      return {
        success: false,
        statusCode: 404,
        error: 'Kode demo tidak ditemukan.',
      };
    }

    const actorLabel = params.actorName ? `${params.actorName} (${params.actorEmail})` : params.actorEmail;
    const safeReason = (params.reason || 'Dicabut oleh administrator').trim();

    rec.status = 'REVOKED';
    rec.revokedAt = nowIso;
    rec.revokedBy = actorLabel;
    rec.revokedReason = safeReason;
    rec.demoAccessStatus = 'Revoked';

    if (pool) {
      await revokeOwnerDemoCodeInPostgres({
        code: rec.code,
        revokedAt: nowIso,
        revokedBy: actorLabel,
        revokedReason: safeReason,
      });
    }

    // Immediately revoke ALL active demo sessions & registrations created from this code across all categories
    const revokedSessionIds = new Set<string>();
    if (rec.usedSessionId) revokedSessionIds.add(rec.usedSessionId);
    for (const sess of this.data.demoAccessSessions || []) {
      if (sess.codeId === rec.id || (rec.usedSessionId && sess.id === rec.usedSessionId)) {
        revokedSessionIds.add(sess.id);
        sess.status = 'Revoked';
        sess.revokedAt = nowIso;
      }
    }
    for (const sid of revokedSessionIds) {
      revokeDemoSession(sid);
      if (pool) {
        await revokeDemoSessionInPostgres(sid, nowIso).catch(() => undefined);
      }
    }
    const linkedRegistrations = (this.data.demoRegistrations || []).filter(
      (r) =>
        r.activeCodeId === rec!.id ||
        r.activeQuickCodeId === rec!.id ||
        (rec!.usedRequestId && r.id === rec!.usedRequestId) ||
        (rec!.demoRequestId && r.id === rec!.demoRequestId)
    );
    for (const linkedReg of linkedRegistrations) {
      linkedReg.revokedAt = nowIso;
      linkedReg.revokedBy = actorLabel;
      linkedReg.accessStatus = 'Revoked';
      linkedReg.codeStatus = 'Revoked';
      if (linkedReg.activeQuickCodeId === rec!.id || linkedReg.activeQuickCode === rec!.code) {
        linkedReg.activeQuickCodeStatus = 'REVOKED';
      }
      if (linkedReg.activeSessionId) {
        revokeDemoSession(linkedReg.activeSessionId);
        linkedReg.activeSessionId = undefined;
      }
      if (pool) {
        await upsertDemoRequestInPostgres(linkedReg).catch(() => undefined);
      }
    }

    const leadId = rec.usedLeadId || rec.leadId;
    if (leadId) {
      const lead = this.getLeadById(leadId);
      if (lead) {
        lead.accessStatus = 'Revoked';
        lead.updatedAt = nowIso;
        lead.activities.unshift({
          id: this.generateLeadActivityId(),
          leadId: lead.id,
          activityType: 'demo',
          channel: 'Admin Revocation',
          date: nowIso,
          user: actorLabel,
          action: `Kode Demo Dicabut (${rec.code})`,
          note: `Kode ${rec.code} dicabut oleh ${actorLabel}. Alasan: ${safeReason}.`,
        });
        if (pool) {
          upsertLeadAndActivitiesInPostgres(lead).catch(() => undefined);
        }
      }
    }

    this.recordDemoAccessAuditLog({
      codeRef: rec.code,
      accessPath: 'GENERATED',
      customerName: rec.usedByName || rec.customerName,
      customerEmail: rec.usedByEmail || rec.customerEmail,
      leadId,
      requestId: rec.usedRequestId,
      demoId: rec.usedDemoId,
      demoSlug: rec.usedDemoSlug || rec.demoCategory || 'unknown',
      verificationStatus: 'REVOKED',
      reason: 'admin_revoked',
      sessionId: rec.usedSessionId,
      accessedAt: nowIso,
    });

    this.logActivity(
      actorLabel,
      'Demo',
      'Cabut Kode Demo Sales',
      `Kode ${rec.code} dicabut oleh ${actorLabel} (${safeReason}).`,
      { skipNormalizedSync: true }
    );

    if (!pool) {
      this.saveData(undefined, { skipNormalizedSync: true });
    }

    return {
      success: true,
      statusCode: 200,
      record: rec,
    };
  }

  /**
   * Optional admin/test helper to configure an explicit expiration timestamp on a generated DEMOSDI### code.
   */
  public setOwnerDemoCodeExpiration(code: string, expiresAtIso: string | undefined): boolean {
    this.ensureDemoCollections();
    const canonical = AdminStore.normalizeOwnerDemoCodeInput(code);
    if (!canonical) return false;
    const rec = (this.data.ownerDemoCodes || []).find((c) => c.code === canonical);
    if (!rec) return false;
    rec.expiresAt = expiresAtIso;
    if (pool) {
      pool
        .query(`UPDATE owner_demo_codes SET expires_at = $2, updated_at = NOW() WHERE code = $1`, [
          canonical,
          expiresAtIso || null,
        ])
        .catch(() => undefined);
    } else {
      this.saveData(undefined, { skipNormalizedSync: true });
    }
    return true;
  }

  /**
   * Atomically redeems a Sales-Generated Demo Code (`DEMOSDI###`) from `owner_demo_codes`.
   * - Strictly enforces `DEMOSDI###` format (no spaces/hyphens).
   * - Validates existence, ACTIVE status (rejects REVOKED / USED), expiration (`expiresAt`),
   *   AND strict target demo category match (`demoCategory`) BEFORE consuming the code.
   * - Uses customer identity embedded at code generation (Path B) without requiring separate Request Demo,
   *   or links an existing Request Demo / inline customerInfo for legacy codes.
   * - Enforces atomic single-use concurrency protection (`ACTIVE` -> `USED`) across memory & PostgreSQL.
   */
  public async redeemOwnerDemoCode(params: {
    code: string;
    canonicalSlug: string;
    demoId?: string;
    registrationId?: string;
    preferredLeadId?: string;
    customerInfo?: {
      fullName: string;
      email: string;
      whatsapp: string;
      businessName: string;
    };
    nowMs?: number;
  }): Promise<{
    success: boolean;
    errorCode?: 'invalid' | 'already_used' | 'expired' | 'request_demo_required' | 'wrong_demo' | 'revoked' | 'inactive' | 'demo_unavailable' | 'server_error';
    reason?: 'invalid_format' | 'not_found' | 'already_used' | 'expired' | 'request_demo_required' | 'wrong_demo' | 'revoked' | 'inactive' | 'demo_unavailable' | 'db_not_configured';
    failureReason?:
      | 'DB_NOT_CONFIGURED'
      | 'NOT_FOUND'
      | 'EXPIRED'
      | 'REVOKED'
      | 'INACTIVE'
      | 'DEMO_UNAVAILABLE'
      | 'ALREADY_USED'
      | 'CATEGORY_MISMATCH'
      | 'INVALID_FORMAT'
      | 'REQUEST_DEMO_REQUIRED';
    dbLookupFound?: boolean;
    statusCode?: number;
    error?: string;
    ownerCode?: OwnerDemoCodeRecord;
    registration?: DemoRegistrationRecord;
    session?: DemoAccessSessionRecord;
  }> {
    this.ensureDemoCollections();
    const nowMs = typeof params.nowMs === 'number' ? params.nowMs : Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const canonicalCode = AdminStore.normalizeOwnerDemoCodeInput(params.code);

    const persistAuditSafely = async (
      entry: Omit<DemoAccessAuditLogRecord, 'id' | 'accessedAt'> & { accessedAt?: string }
    ) => {
      const auditRec = this.recordDemoAccessAuditLog(entry, { deferDbWrite: true });
      if (pool) {
        await this.withPgTimeout(
          insertDemoAccessAuditLogInPostgres(auditRec).catch(() => false),
          1500,
          'redeem_audit_log_write'
        );
      }
    };

    if (!canonicalCode) {
      await persistAuditSafely({
        codeRef: 'DEMO-CODE-INVALID',
        accessPath: 'GENERATED',
        demoId: params.demoId,
        demoSlug: params.canonicalSlug,
        verificationStatus: 'DENIED',
        reason: 'invalid_format',
        accessedAt: nowIso,
      });
      return {
        success: false,
        errorCode: 'invalid',
        reason: 'invalid_format',
        failureReason: 'INVALID_FORMAT',
        dbLookupFound: false,
        statusCode: 400,
        error: 'Kode tidak valid. Gunakan format resmi tanpa spasi seperti SDI482731 atau DEMOSDI482.',
      };
    }

    // CRITICAL SERVERLESS GUARD: Never misclassify missing PostgreSQL connection in serverless
    // as "Kode akses tidak ditemukan di sistem."
    if (isServerlessRuntime() && !pool) {
      const dbIdentity = getDatabaseIdentityDiagnostics();
      const dbHealth = getOwnerDemoDbHealthState();
      console.error('[OwnerDemoCode REDEEM] PostgreSQL pool unavailable in serverless runtime:', {
        timestamp: nowIso,
        operation: 'OWNER_DEMO_CODE_REDEEM',
        codeRef: canonicalCode,
        dbConnected: dbHealth.dbConnected,
        tableExists: dbHealth.tableExists,
        dbInsertSuccess: null,
        dbLookupFound: false,
        storageMode: dbIdentity.storageMode,
        environment: dbIdentity.environment,
        targetDemoSlug: params.canonicalSlug,
        httpStatus: 503,
        failureReason: 'DB_NOT_CONFIGURED',
        storage: dbIdentity,
      });
      return {
        success: false,
        errorCode: 'server_error',
        reason: 'db_not_configured',
        failureReason: 'DB_NOT_CONFIGURED',
        dbLookupFound: false,
        statusCode: 503,
        error: 'Koneksi database PostgreSQL sedang tidak tersedia saat memverifikasi kode demo. Silakan coba lagi.',
      };
    }

    const targetDemo =
      this.resolveDemoBySlug(params.canonicalSlug) ||
      (params.demoId
        ? (this.data.demoRegistry || []).find((d) => d.id.toUpperCase() === params.demoId!.toUpperCase())
        : undefined);

    try {
      let existingRecord: OwnerDemoCodeRecord | undefined;
      if (pool) {
        // PostgreSQL `owner_demo_codes` is the SINGLE authoritative source of truth.
        // Any PostgreSQL query/connection error propagates cleanly to HTTP 503/504 (never masked as not_found).
        const pgRow = await fetchOwnerDemoCodeByCodeFromPostgres(canonicalCode);
        if (pgRow) {
          const typedRow = {
            ...pgRow,
            code: AdminStore.sanitizeInvisibleDemoCodeChars(String(pgRow.code || canonicalCode)),
            demoAccessStatus: pgRow.demoAccessStatus as DemoAccessStatus | undefined,
          } as OwnerDemoCodeRecord;
          this.data.ownerDemoCodes = [
            typedRow,
            ...(this.data.ownerDemoCodes || []).filter(
              (c) =>
                AdminStore.sanitizeInvisibleDemoCodeChars(String(c.code || '')) !== typedRow.code &&
                c.id !== typedRow.id
            ),
          ];
          existingRecord = typedRow;
        }
      } else {
        // Always refresh from local JSON store so updates/revocations/new codes from restarts or sibling workers are reflected.
        this.reloadOwnerDemoCodesFromDiskIfLocal();
        this.reloadDemoAccessFromDiskIfLocal();
        existingRecord = (this.data.ownerDemoCodes || []).find(
          (c) => AdminStore.sanitizeInvisibleDemoCodeChars(String(c.code || '')) === canonicalCode
        );
      }

      if (!existingRecord) {
        await persistAuditSafely({
          codeRef: canonicalCode,
          accessPath: 'GENERATED',
          customerName: params.customerInfo?.fullName,
          customerEmail: params.customerInfo?.email,
          demoId: targetDemo?.id || params.demoId,
          demoSlug: params.canonicalSlug,
          verificationStatus: 'DENIED',
          reason: 'not_found',
          accessedAt: nowIso,
        });
        return {
          success: false,
          errorCode: 'invalid',
          reason: 'not_found',
          failureReason: 'NOT_FOUND',
          dbLookupFound: false,
          statusCode: 401,
          error: 'Kode tidak valid. Kode akses tidak ditemukan di sistem.',
        };
      }

      const normalizedStatus = String(existingRecord.status || '').trim().toUpperCase();
      if (normalizedStatus === 'REVOKED') {
        await persistAuditSafely({
          codeRef: canonicalCode,
          accessPath: 'GENERATED',
          customerName: existingRecord.customerName || params.customerInfo?.fullName,
          customerEmail: existingRecord.customerEmail || params.customerInfo?.email,
          leadId: existingRecord.leadId,
          demoId: targetDemo?.id || params.demoId,
          demoSlug: params.canonicalSlug,
          verificationStatus: 'REVOKED',
          reason: 'revoked',
          accessedAt: nowIso,
        });
        return {
          success: false,
          errorCode: 'revoked',
          reason: 'revoked',
          failureReason: 'REVOKED',
          dbLookupFound: true,
          statusCode: 403,
          error: 'Kode akses ini telah dicabut oleh administrator dan tidak lagi berlaku.',
        };
      }

      if (normalizedStatus === 'USED') {
        await persistAuditSafely({
          codeRef: canonicalCode,
          accessPath: 'GENERATED',
          customerName: existingRecord.customerName || params.customerInfo?.fullName,
          customerEmail: existingRecord.customerEmail || params.customerInfo?.email,
          leadId: existingRecord.leadId,
          demoId: targetDemo?.id || params.demoId,
          demoSlug: params.canonicalSlug,
          verificationStatus: 'DENIED',
          reason: 'already_used',
          accessedAt: nowIso,
        });
        return {
          success: false,
          errorCode: 'already_used',
          reason: 'already_used',
          failureReason: 'ALREADY_USED',
          dbLookupFound: true,
          statusCode: 409,
          error: 'Kode akses ini sudah tidak aktif (status USED). Silakan hubungi tim SmartTech untuk mendapatkan kode aktif.',
        };
      }

      if (normalizedStatus !== 'ACTIVE') {
        await persistAuditSafely({
          codeRef: canonicalCode,
          accessPath: 'GENERATED',
          customerName: existingRecord.customerName || params.customerInfo?.fullName,
          customerEmail: existingRecord.customerEmail || params.customerInfo?.email,
          leadId: existingRecord.leadId,
          demoId: targetDemo?.id || params.demoId,
          demoSlug: params.canonicalSlug,
          verificationStatus: 'DENIED',
          reason: 'inactive',
          accessedAt: nowIso,
        });
        return {
          success: false,
          errorCode: 'inactive',
          reason: 'inactive',
          failureReason: 'INACTIVE',
          dbLookupFound: true,
          statusCode: 403,
          error: 'Kode akses ini sedang tidak aktif. Silakan hubungi tim SmartTech.',
        };
      }

      if (!targetDemo || !targetDemo.active) {
        return {
          success: false,
          errorCode: 'demo_unavailable',
          reason: 'demo_unavailable',
          failureReason: 'DEMO_UNAVAILABLE',
          dbLookupFound: true,
          statusCode: 403,
          error: 'Produk demo yang terhubung dengan kode ini sedang tidak tersedia.',
        };
      }

      // Enforce the code's configured expiration date from creation (never reset/extended on reuse).
      // Both CUSTOMER_REQUEST and ADMIN_DIRECT codes are multi-use while ACTIVE and unexpired.
      const generationSource = AdminStore.normalizeGenerationSource(
        existingRecord.sourceType,
        Boolean(existingRecord.demoRequestId),
        existingRecord.code
      );
      const isOwnerGlobalCode =
        generationSource === 'OWNER_GENERATED' ||
        existingRecord.scope === 'GLOBAL' ||
        AdminStore.isOwnerPresentationCodeFormat(existingRecord.code);
      const isRequestDemoBoundCode =
        !isOwnerGlobalCode &&
        generationSource === 'CUSTOMER_REQUEST' &&
        Boolean(existingRecord.demoRequestId);
      const isManualAdminDemoCode =
        !isOwnerGlobalCode &&
        (generationSource === 'ADMIN_DIRECT' ||
          existingRecord.sourceType === 'manual_admin' ||
          existingRecord.sourceType === 'ADMIN_DIRECT');
      const createdMs = existingRecord.createdAt ? Date.parse(existingRecord.createdAt) : nowMs;
      const defaultMaxExpMs = isOwnerGlobalCode
        ? (Number.isFinite(createdMs) ? createdMs : nowMs) + 3 * 60 * 60 * 1000
        : (Number.isFinite(createdMs) ? createdMs : nowMs) + DEMO_ACCESS_DURATION_HOURS * 60 * 60 * 1000;
      const storedExpiresMs = existingRecord.expiresAt ? Date.parse(existingRecord.expiresAt) : defaultMaxExpMs;
      // Owner codes strictly capped at 3 hours from creation even if tampered
      const ownerHardCapMs = (Number.isFinite(createdMs) ? createdMs : nowMs) + 3 * 60 * 60 * 1000;
      const codeExpiresMs = isOwnerGlobalCode
        ? Math.min(Number.isFinite(storedExpiresMs) ? storedExpiresMs : defaultMaxExpMs, ownerHardCapMs)
        : Number.isFinite(storedExpiresMs)
          ? storedExpiresMs
          : defaultMaxExpMs;
      const maxDurationHours = Math.max(
        1,
        Math.round((codeExpiresMs - (Number.isFinite(createdMs) ? createdMs : nowMs)) / (60 * 60 * 1000))
      );
      const expiryLabelId = isOwnerGlobalCode
        ? '3 jam'
        : maxDurationHours >= 24
          ? `${Math.round(maxDurationHours / 24)} hari`
          : `${maxDurationHours} jam`;

      if (nowMs >= codeExpiresMs) {
        await persistAuditSafely({
          codeRef: canonicalCode,
          accessPath: 'GENERATED',
          customerName: existingRecord.customerName || params.customerInfo?.fullName,
          customerEmail: existingRecord.customerEmail || params.customerInfo?.email,
          leadId: existingRecord.leadId,
          demoId: targetDemo?.id || params.demoId,
          demoSlug: params.canonicalSlug,
          verificationStatus: 'EXPIRED',
          reason: 'expired',
          accessedAt: nowIso,
        });
        return {
          success: false,
          errorCode: 'expired',
          reason: 'expired',
          failureReason: 'EXPIRED',
          dbLookupFound: true,
          statusCode: 410,
          error: `Kode demo telah kedaluwarsa (melewati batas waktu ${expiryLabelId}). Silakan ajukan Request Demo melalui formulir yang tersedia.`,
        };
      }

      // For Request Demo bound codes (demoRequestId set):
      // 1. Resolve the original DemoRegistrationRecord directly (never create a synthetic DREQ-Q-* duplicate).
      // 2. Enforce strict category match — reject redemption on any other demo category.
      // 3. Reject if the original request was rejected or revoked by Admin.
      // Unbound Owner Presentation codes (no demoRequestId, OWNER_GENERATED) use the 3-hour global access rule.
      let reg = params.registrationId
        ? this.getDemoRegistrationById(params.registrationId)
        : undefined;

      if (!reg && params.registrationId && pool) {
        const pgReg = await fetchDemoRequestByIdFromPostgres(params.registrationId);
        if (pgReg) {
          this.data.demoRegistrations!.unshift(pgReg);
          reg = pgReg;
        }
      }

      if (isRequestDemoBoundCode) {
        const boundReqId = existingRecord.demoRequestId!;
        let boundReg = this.getDemoRegistrationById(boundReqId);
        if (!boundReg && pool) {
          const pgBoundReg = await fetchDemoRequestByIdFromPostgres(boundReqId);
          if (pgBoundReg) {
            this.data.demoRegistrations!.unshift(pgBoundReg);
            boundReg = pgBoundReg;
          }
        }

        const expectedCategoryRaw = String(
          existingRecord.demoCategory || boundReg?.demoSlug || ''
        )
          .trim()
          .toLowerCase();
        const targetSlugNorm = String(params.canonicalSlug || '').trim().toLowerCase();
        const expectedResolved = expectedCategoryRaw
          ? this.resolveDemoBySlug(expectedCategoryRaw)
          : undefined;
        const expectedSlugNorm = String(expectedResolved?.slug || expectedCategoryRaw)
          .trim()
          .toLowerCase();
        const targetResolvedSlugNorm = String(targetDemo?.slug || targetSlugNorm)
          .trim()
          .toLowerCase();

        const isCategoryMatch =
          Boolean(expectedSlugNorm) &&
          (expectedSlugNorm === targetSlugNorm ||
            expectedSlugNorm === targetResolvedSlugNorm ||
            expectedCategoryRaw === targetSlugNorm ||
            (expectedResolved?.id && targetDemo?.id && expectedResolved.id === targetDemo.id));

        if (!isCategoryMatch) {
          await persistAuditSafely({
            codeRef: canonicalCode,
            accessPath: 'GENERATED',
            customerName: existingRecord.customerName || boundReg?.fullName || params.customerInfo?.fullName,
            customerEmail: existingRecord.customerEmail || boundReg?.email || params.customerInfo?.email,
            leadId: existingRecord.leadId || boundReg?.leadId,
            requestId: boundReqId,
            demoId: targetDemo?.id || params.demoId,
            demoSlug: params.canonicalSlug,
            verificationStatus: 'DENIED',
            reason: 'wrong_demo',
            accessedAt: nowIso,
          });
          return {
            success: false,
            errorCode: 'wrong_demo',
            reason: 'wrong_demo',
            failureReason: 'CATEGORY_MISMATCH',
            dbLookupFound: true,
            statusCode: 403,
            error:
              'Kode demo ini hanya berlaku untuk kategori produk sesuai permintaan Anda. Silakan buka kategori demo yang benar.',
          };
        }

        if (!boundReg) {
          await persistAuditSafely({
            codeRef: canonicalCode,
            accessPath: 'GENERATED',
            customerName: existingRecord.customerName || params.customerInfo?.fullName,
            customerEmail: existingRecord.customerEmail || params.customerInfo?.email,
            leadId: existingRecord.leadId,
            requestId: boundReqId,
            demoId: targetDemo?.id || params.demoId,
            demoSlug: params.canonicalSlug,
            verificationStatus: 'DENIED',
            reason: 'not_found',
            accessedAt: nowIso,
          });
          return {
            success: false,
            errorCode: 'invalid',
            reason: 'not_found',
            failureReason: 'NOT_FOUND',
            dbLookupFound: true,
            statusCode: 404,
            error:
              'Permintaan demo asli yang terhubung dengan kode ini tidak ditemukan. Kode tidak dapat digunakan tanpa data permintaan asli.',
          };
        }

        reg = boundReg;
      } else if (isManualAdminDemoCode && existingRecord.demoCategory) {
        const expectedCatNorm = String(existingRecord.demoCategory).trim().toLowerCase();
        const targetSlugNorm = String(params.canonicalSlug || '').trim().toLowerCase();
        const expectedResolved = this.resolveDemoBySlug(expectedCatNorm);
        const expectedSlugNorm = String(expectedResolved?.slug || expectedCatNorm).trim().toLowerCase();
        const targetResolvedSlugNorm = String(targetDemo?.slug || targetSlugNorm).trim().toLowerCase();
        const allowLegacyWildcard =
          existingRecord.sourceType === 'manual_admin' && expectedCatNorm === 'all';
        const isCatMatch =
          allowLegacyWildcard ||
          expectedSlugNorm === targetSlugNorm ||
          expectedSlugNorm === targetResolvedSlugNorm ||
          expectedCatNorm === targetSlugNorm ||
          (expectedResolved?.id && targetDemo?.id && expectedResolved.id === targetDemo.id);
        if (!isCatMatch) {
          await persistAuditSafely({
            codeRef: canonicalCode,
            accessPath: 'GENERATED',
            customerName: existingRecord.customerName || params.customerInfo?.fullName,
            customerEmail: existingRecord.customerEmail || params.customerInfo?.email,
            leadId: existingRecord.leadId,
            demoId: targetDemo?.id || params.demoId,
            demoSlug: params.canonicalSlug,
            verificationStatus: 'DENIED',
            reason: 'wrong_demo',
            accessedAt: nowIso,
          });
          return {
            success: false,
            errorCode: 'wrong_demo',
            reason: 'wrong_demo',
            failureReason: 'CATEGORY_MISMATCH',
            dbLookupFound: true,
            statusCode: 403,
            error: `Kode demo ini hanya berlaku untuk kategori "${existingRecord.demoCategoryLabel || existingRecord.demoCategory}". Silakan buka kategori demo yang sesuai.`,
          };
        }
      } else if (reg && reg.demoSlug !== params.canonicalSlug) {
        reg = undefined;
      }

      if (reg && (reg.revokedAt || reg.approvalStatus === 'Rejected')) {
        await persistAuditSafely({
          codeRef: canonicalCode,
          accessPath: 'GENERATED',
          customerName: reg.fullName,
          customerEmail: reg.email,
          leadId: reg.leadId,
          requestId: reg.id,
          demoId: reg.demoId,
          demoSlug: params.canonicalSlug,
          verificationStatus: 'REVOKED',
          reason: 'revoked',
          accessedAt: nowIso,
        });
        return {
          success: false,
          errorCode: 'revoked',
          reason: 'revoked',
          failureReason: 'REVOKED',
          dbLookupFound: true,
          statusCode: 403,
          error: 'Kode tidak valid. Pengajuan demo ini telah dinonaktifkan atau ditolak oleh administrator.',
        };
      }

      const hasEmbeddedCustomer = Boolean(
        existingRecord.customerName?.trim() && existingRecord.customerEmail?.trim()
      );
      const hasInlineIdentity = Boolean(
        params.customerInfo &&
          params.customerInfo.fullName?.trim().length >= 2 &&
          params.customerInfo.email?.trim().includes('@') &&
          params.customerInfo.whatsapp?.trim().replace(/\D/g, '').length >= 8 &&
          params.customerInfo.businessName?.trim().length >= 2
      );

      if (!reg && targetDemo) {
        const sourceIdentity = hasEmbeddedCustomer
          ? {
              fullName: existingRecord.customerName!.trim(),
              email: existingRecord.customerEmail!.trim(),
              whatsapp: (existingRecord.customerWhatsapp || '-').trim(),
              businessName: (existingRecord.customerBusiness || existingRecord.customerName || 'Prospek Meeting').trim(),
            }
          : hasInlineIdentity
            ? {
                fullName: params.customerInfo!.fullName.trim(),
                email: params.customerInfo!.email.trim(),
                whatsapp: params.customerInfo!.whatsapp.trim(),
                businessName: params.customerInfo!.businessName.trim(),
              }
            : {
                fullName: existingRecord.customerName?.trim() || `Tamu Meeting (${canonicalCode})`,
                email: existingRecord.customerEmail?.trim() || `guest-${canonicalCode.toLowerCase()}@demo.smarttechindo.com`,
                whatsapp: existingRecord.customerWhatsapp?.trim() || '-',
                businessName: existingRecord.customerBusiness?.trim() || `Prospek Sales Meeting (${canonicalCode})`,
              };

        // Create a dedicated per-category DemoRegistrationRecord WITHOUT inserting a synthetic guest lead into CRM Leads.
        // Only link to a real existing CRM Lead if one already exists (via preferredLeadId / existingRecord.leadId / email match).
        const matchedRealLead =
          (params.preferredLeadId ? this.getLeadById(params.preferredLeadId) : undefined) ||
          (existingRecord.usedLeadId ? this.getLeadById(existingRecord.usedLeadId) : undefined) ||
          (existingRecord.leadId ? this.getLeadById(existingRecord.leadId) : undefined) ||
          (hasEmbeddedCustomer || hasInlineIdentity
            ? this.data.leads.find(
                (l) => (l.email || '').trim().toLowerCase() === sourceIdentity.email.toLowerCase()
              )
            : undefined);

        const consistentLeadId =
          matchedRealLead?.id ||
          params.preferredLeadId ||
          existingRecord.usedLeadId ||
          existingRecord.leadId ||
          `QDEMO-${canonicalCode}`;

        const uniqueRegId = `DREQ-Q-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const quickReg: DemoRegistrationRecord = {
          id: uniqueRegId,
          leadId: consistentLeadId,
          demoId: targetDemo.id,
          demoSlug: targetDemo.slug,
          demoName: targetDemo.name,
          fullName: sourceIdentity.fullName,
          email: sourceIdentity.email,
          whatsapp: sourceIdentity.whatsapp,
          businessName: sourceIdentity.businessName,
          businessCategory: targetDemo.category || targetDemo.name,
          selectedService: targetDemo.name,
          demoUrl: targetDemo.targetRoute || `/demo/${targetDemo.slug}`,
          registrationDate: nowIso.slice(0, 10),
          registrationTime: nowIso.slice(11, 19),
          registeredAt: nowIso,
          approvalStatus: 'Approved',
          approvedAt: nowIso,
          approvedBy: `Admin Quick Demo Code (${canonicalCode}) — ${existingRecord.createdByName}`,
          demoDurationHours: maxDurationHours,
          codeStatus: 'Redeemed',
          accessStatus: 'Active',
          pipelineStatus: 'Demo Viewed',
          approvalHistory: [],
          extensions: [],
          leadSource: 'Website Demo Registration',
          consentStatus: 'Consented',
          isRepeatContact: false,
          totalAccessCount: 0,
        };
        if (!Array.isArray(this.data.demoRegistrations)) {
          this.data.demoRegistrations = [];
        }
        this.data.demoRegistrations.unshift(quickReg);
        reg = quickReg;
      }

      const freshReg = this.getDemoRegistrationById(reg!.id) || reg!;
      // STRICT BUSINESS RULE: Session expiry MUST NOT exceed the code's original expiration from Admin creation.
      const durationHours = maxDurationHours;
      freshReg.demoDurationHours = durationHours;
      const demoExpiresAtIso = new Date(codeExpiresMs).toISOString();
      const sessionId = `DSESS-${nowMs.toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      // 3. Authoritative PostgreSQL check & usage audit update (keeps status = 'ACTIVE' and NEVER extends expires_at)
      let claimedPgRecord: typeof existingRecord | undefined;
      if (pool) {
        const pgClaim = await claimOwnerDemoCodeInPostgres({
          code: canonicalCode,
          usedAt: nowIso,
          usedByName: freshReg.fullName,
          usedByEmail: freshReg.email,
          usedByWhatsapp: freshReg.whatsapp,
          usedByBusiness: freshReg.businessName,
          usedDemoId: freshReg.demoId,
          usedDemoSlug: freshReg.demoSlug,
          usedDemoName: freshReg.demoName,
          usedRequestId: freshReg.id,
          usedLeadId: freshReg.leadId,
          usedSessionId: sessionId,
          demoAccessStatus: 'Active',
        });

        if (pgClaim.outcome === 'not_found') {
          return {
            success: false,
            errorCode: 'invalid',
            reason: 'not_found',
            failureReason: 'NOT_FOUND',
            dbLookupFound: false,
            statusCode: 401,
            error: 'Kode tidak valid. Kode akses tidak ditemukan di database.',
          };
        }
        if (pgClaim.outcome === 'revoked') {
          existingRecord.status = 'REVOKED';
          return {
            success: false,
            errorCode: 'revoked',
            reason: 'revoked',
            failureReason: 'REVOKED',
            dbLookupFound: true,
            statusCode: 403,
            error: 'Kode tidak valid. Kode akses ini telah dicabut oleh administrator.',
          };
        }
        if (pgClaim.outcome === 'expired') {
          return {
            success: false,
            errorCode: 'expired',
            reason: 'expired',
            failureReason: 'EXPIRED',
            dbLookupFound: true,
            statusCode: 410,
            error: `Kode demo telah kedaluwarsa (melewati batas waktu ${expiryLabelId}). Silakan ajukan Request Demo melalui formulir yang tersedia.`,
          };
        }
        if (pgClaim.outcome === 'already_used') {
          existingRecord.status = 'USED';
          return {
            success: false,
            errorCode: 'already_used',
            reason: 'already_used',
            failureReason: 'ALREADY_USED',
            dbLookupFound: true,
            statusCode: 409,
            error: 'Kode sudah digunakan.',
          };
        }
        if (pgClaim.record) {
          claimedPgRecord = {
            ...existingRecord,
            ...pgClaim.record,
            demoAccessStatus: (pgClaim.record.demoAccessStatus as DemoAccessStatus | undefined) || 'Active',
          };
        }
      }

      // 4. Keep code ACTIVE (NEVER mark USED on first category redeem, NEVER extend expiresAt)
      existingRecord.status = 'ACTIVE';
      existingRecord.usedAt = claimedPgRecord?.usedAt || existingRecord.usedAt || nowIso;
      existingRecord.usedByName = freshReg.fullName;
      existingRecord.usedByEmail = freshReg.email;
      existingRecord.usedByWhatsapp = freshReg.whatsapp;
      existingRecord.usedByBusiness = freshReg.businessName;
      existingRecord.usedDemoId = freshReg.demoId;
      existingRecord.usedDemoSlug = freshReg.demoSlug;
      existingRecord.usedDemoName = freshReg.demoName;
      existingRecord.usedRequestId = freshReg.id;
      existingRecord.usedLeadId = freshReg.leadId;
      existingRecord.usedSessionId = sessionId;
      existingRecord.demoAccessStatus = 'Active';
      existingRecord.sourceType = claimedPgRecord?.sourceType ?? existingRecord.sourceType;
      existingRecord.notes = claimedPgRecord?.notes ?? existingRecord.notes;
      existingRecord.marketingId = claimedPgRecord?.marketingId ?? existingRecord.marketingId;
      existingRecord.referralCode = claimedPgRecord?.referralCode ?? existingRecord.referralCode;
      existingRecord.isMultiUse = claimedPgRecord?.isMultiUse ?? existingRecord.isMultiUse;
      existingRecord.usageCount = Math.max(
        Number(claimedPgRecord?.usageCount || 0),
        (existingRecord.usageCount || 0) + 1
      );
      existingRecord.lastUsedAt = claimedPgRecord?.lastUsedAt || nowIso;

      // 5. Create active category-specific demo session (NEVER wildcard '*') capped strictly at codeExpiresMs
      const sessionRecord: DemoAccessSessionRecord = {
        id: sessionId,
        requestId: freshReg.id,
        leadId: freshReg.leadId,
        codeId: existingRecord.id,
        demoId: freshReg.demoId,
        demoSlug: freshReg.demoSlug,
        status: 'Active',
        startedAt: nowIso,
        expiresAt: demoExpiresAtIso,
        lastAccessedAt: nowIso,
        accessCount: 1,
      };
      this.data.demoAccessSessions!.unshift(sessionRecord);

      freshReg.approvalStatus = 'Approved';
      freshReg.approvedAt = freshReg.approvedAt || nowIso;
      if (!isRequestDemoBoundCode || !freshReg.approvedBy) {
        freshReg.approvedBy = `Admin Quick Demo Code (${canonicalCode}) — ${existingRecord.createdByName}`;
      }
      freshReg.codeStatus = 'Redeemed';
      freshReg.activeCodeId = existingRecord.id;
      freshReg.codeIssuedAt = existingRecord.createdAt;
      freshReg.codeRedeemedAt = freshReg.codeRedeemedAt || nowIso;
      freshReg.demoAccessStartedAt = freshReg.demoAccessStartedAt || nowIso;
      freshReg.grantedAt = freshReg.grantedAt || nowIso;
      freshReg.expiresAt = demoExpiresAtIso;
      freshReg.accessStatus = 'Active';
      freshReg.activeSessionId = sessionRecord.id;
      freshReg.sessionId = sessionRecord.id;
      freshReg.firstAccessedAt = freshReg.firstAccessedAt || nowIso;
      freshReg.lastAccessedAt = nowIso;
      freshReg.totalAccessCount = (freshReg.totalAccessCount || 0) + 1;
      freshReg.notifiedExpiredAt = undefined;
      freshReg.notifiedExpiringSoonAt = undefined;

      if (
        freshReg.pipelineStatus === 'New Demo Request' ||
        freshReg.pipelineStatus === 'Demo Access Granted'
      ) {
        freshReg.pipelineStatus = 'Demo Viewed';
      }

      if (!Array.isArray(freshReg.approvalHistory)) freshReg.approvalHistory = [];
      freshReg.approvalHistory.unshift({
        id: `AUD-${nowMs.toString(36).toUpperCase()}-Q`,
        timestamp: nowIso,
        actor: freshReg.fullName,
        action: 'Code Redeemed',
        note: `Akses demo diaktifkan melalui Kode Sales (${canonicalCode}) terbitan ${existingRecord.createdByName} (${existingRecord.createdByEmail}). Kategori: ${existingRecord.demoCategoryLabel || freshReg.selectedService}. Pelanggan: ${freshReg.fullName} (${freshReg.email} / ${freshReg.whatsapp}) — ${freshReg.businessName}. Waktu: ${formatJakartaDateTime(nowIso)}. Status akses: Active (${durationHours} jam hingga ${formatJakartaDateTime(demoExpiresAtIso)}).`,
      });

      // 6. Update CRM Lead with full code usage, customer identity, issuing sales, timestamp & demo access status
      const lead = this.getLeadById(freshReg.leadId);
      if (lead) {
        lead.accessStatus = 'Active';
        if (
          lead.status === 'New' ||
          lead.status === 'New Lead' ||
          lead.status === 'New Demo Request' ||
          lead.status === 'Demo Access Granted'
        ) {
          lead.status = 'Demo Viewed';
        }
        if (Array.isArray(lead.demoAccessHistory)) {
          const hist = lead.demoAccessHistory.find((h) => h.registrationId === freshReg.id);
          if (hist) {
            hist.grantedAt = nowIso;
            hist.expiresAt = demoExpiresAtIso;
          }
        }
        lead.updatedAt = nowIso;
        lead.activities.unshift({
          id: this.generateLeadActivityId(),
          leadId: lead.id,
          activityType: 'demo',
          channel: 'Sales Demo Code',
          date: nowIso,
          user: 'Private Demo Access Gate',
          action: `Kode Demo Sales Digunakan (${canonicalCode})`,
          note: `Kode: ${canonicalCode} | Sales Penerbit: ${existingRecord.createdByName} (${existingRecord.createdByEmail}) | Kategori: ${existingRecord.demoCategoryLabel || freshReg.selectedService} | Pelanggan: ${freshReg.fullName} (${freshReg.email}, WA: ${freshReg.whatsapp}, Bisnis: ${freshReg.businessName}) | Demo: "${freshReg.demoName}" (${freshReg.id}) | Waktu pakai: ${formatJakartaDateTime(nowIso)} | Status akses: Active (berlaku hingga ${formatJakartaDateTime(demoExpiresAtIso)}).`,
        });
      }

      if (!freshReg.notifiedFirstAccessAt) {
        freshReg.notifiedFirstAccessAt = nowIso;
      }

      this.recordDemoAnalyticsEvent({
        eventType: 'demo_access_granted',
        demoId: freshReg.demoId,
        demoSlug: freshReg.demoSlug,
        visitorKey: sessionRecord.id,
        leadId: freshReg.leadId,
      });
      this.recordDemoAnalyticsEvent({
        eventType: 'demo_accessed',
        demoId: freshReg.demoId,
        demoSlug: freshReg.demoSlug,
        visitorKey: sessionRecord.id,
        leadId: freshReg.leadId,
      });

      this.logActivity(
        freshReg.fullName,
        'Demo',
        'Aktivasi Demo via Kode Sales',
        `${freshReg.id} (${freshReg.demoName}): kode ${canonicalCode} dari ${existingRecord.createdByName} digunakan oleh ${freshReg.fullName} (${freshReg.email}). Sesi ${sessionRecord.id} aktif hingga ${formatJakartaDateTime(demoExpiresAtIso)}.`,
        { skipNormalizedSync: true }
      );

      const grantedAuditRec = this.recordDemoAccessAuditLog(
        {
          codeRef: canonicalCode,
          accessPath: 'GENERATED',
          customerName: freshReg.fullName,
          customerEmail: freshReg.email,
          leadId: freshReg.leadId,
          requestId: freshReg.id,
          demoId: freshReg.demoId,
          demoSlug: freshReg.demoSlug,
          verificationStatus: 'GRANTED',
          reason: 'sales_code_redeemed',
          sessionId: sessionRecord.id,
          sessionExpiresAt: demoExpiresAtIso,
          accessedAt: nowIso,
        },
        { deferDbWrite: true }
      );

      // Fast targeted PostgreSQL persistence (only affected rows — zero 19-table flush!)
      // Awaited cleanly before HTTP 200 so Vercel Serverless never freezes in-flight connections.
      if (pool) {
        await this.withPgTimeout(
          Promise.allSettled([
            upsertDemoRequestInPostgres(freshReg),
            upsertDemoSessionInPostgres(sessionRecord),
            lead ? upsertLeadAndActivitiesInPostgres(lead) : Promise.resolve(false),
            insertDemoAccessAuditLogInPostgres(grantedAuditRec),
          ]),
          2500,
          'redeem_owner_demo_secondary_writes'
        );
      } else {
        this.saveData(undefined, { skipNormalizedSync: true });
      }

      return {
        success: true,
        dbLookupFound: true,
        ownerCode: existingRecord,
        registration: freshReg,
        session: sessionRecord,
      };
    } finally {
      // No single-use lock needed: same DEMOSDI### code may be redeemed separately per category within 6 hours
    }
  }

  public getDemoAccessHistoryForRequest(requestId: string): {
    codes: Array<Omit<DemoAccessCodeRecord, 'codeHash' | 'codeSalt'>>;
    sessions: DemoAccessSessionRecord[];
  } {
    this.ensureDemoCollections();
    const codes = this.data.demoAccessCodes!
      .filter((c) => c.requestId === requestId)
      .map(({ codeHash: _h, codeSalt: _s, ...safe }) => safe);
    const sessions = this.data.demoAccessSessions!.filter((s) => s.requestId === requestId);
    return { codes, sessions };
  }

  public rejectDemoRequest(
    requestId: string,
    reason: string,
    actor = 'Admin'
  ): {
    success: boolean;
    registration?: DemoRegistrationRecord;
    lead?: Lead;
    error?: string;
  } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan demo tidak ditemukan.' };

    if (reg.approvalStatus === 'Approved') {
      return {
        success: false,
        error: 'Permintaan ini sudah disetujui sebelumnya dan tidak dapat ditolak.',
      };
    }

    const cleanReason = (reason || '').trim() || 'Permintaan belum dapat disetujui saat ini.';
    if (cleanReason.length > 500) {
      return {
        success: false,
        error: 'Alasan penolakan maksimal 500 karakter.',
      };
    }

    const nowIso = new Date().toISOString();
    reg.approvalStatus = 'Rejected';
    reg.rejectedAt = nowIso;
    reg.rejectedBy = actor;
    reg.rejectionReason = cleanReason;
    reg.accessStatus = 'Not Granted';
    reg.codeStatus = 'Not Issued';
    reg.grantedAt = undefined;
    reg.demoAccessStartedAt = undefined;
    reg.expiresAt = undefined;
    reg.approvedAt = undefined;
    reg.approvedBy = undefined;
    reg.accessGrantTokenHash = undefined;

    // Revoke any codes or sessions that might exist
    for (const c of this.data.demoAccessCodes!) {
      if (c.requestId === reg.id && c.status === 'Active') {
        c.status = 'Revoked';
        c.revokedAt = nowIso;
      }
    }
    for (const s of this.data.demoAccessSessions!) {
      if (s.requestId === reg.id && s.status === 'Active') {
        s.status = 'Revoked';
        s.revokedAt = nowIso;
        revokeDemoSession(s.id);
      }
    }

    const rejectCustomerMsg =
      'Terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo Anda belum dapat kami setujui. Silakan hubungi tim kami jika ingin mendapatkan informasi lebih lanjut.';
    reg.customerNotification = {
      status: 'recorded_in_system',
      channel: 'system',
      type: 'rejected',
      message: rejectCustomerMsg,
      updatedAt: nowIso,
    };

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}`,
      timestamp: nowIso,
      actor,
      action: 'Rejected',
      note: `Alasan penolakan: ${cleanReason}`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.accessStatus = 'Not Granted';
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        date: nowIso,
        user: actor,
        action: 'Pengajuan Demo Ditolak (Rejected)',
        note: `Pengajuan ${reg.id} (${reg.demoName}) ditolak oleh ${actor}. Alasan: ${cleanReason}`,
      });
    }

    this.recordDemoAnalyticsEvent({
      eventType: 'demo_access_rejected',
      demoId: reg.demoId,
      demoSlug: reg.demoSlug,
      visitorKey: reg.sessionId || reg.id,
      leadId: reg.leadId,
    });

    this.logActivity(
      actor,
      'Demo',
      'Tolak Pengajuan Demo',
      `${reg.id} (${reg.fullName} — ${reg.demoName}) ditolak. Alasan: ${cleanReason}`
    );
    this.saveData();
    return { success: true, registration: reg, lead };
  }

  /**
   * Super Admin recovery action: reverts an approved/issued demo request back to
   * 'Pending Approval', revokes all linked codes (including owner_demo_codes) and
   * active sessions so none can pass /api/demo-access/redeem, preserves all customer
   * data and audit history, and sends NO email or WhatsApp notification.
   */
  public async resetDemoRequestToPending(
    requestId: string,
    actor: { email: string; name?: string },
    options?: { reason?: string }
  ): Promise<{
    success: boolean;
    statusCode?: number;
    error?: string;
    registration?: DemoRegistrationRecord;
    revokedOwnerCodes: string[];
    revokedAccessCodeIds: string[];
    revokedSessionIds: string[];
  }> {
    const cleanRequestId = String(requestId || '').trim();
    if (!cleanRequestId) {
      return {
        success: false,
        statusCode: 400,
        error: 'ID permintaan demo tidak valid.',
        revokedOwnerCodes: [],
        revokedAccessCodeIds: [],
        revokedSessionIds: [],
      };
    }

    const rawReason = String(options?.reason || '').trim();
    if (rawReason.length > 500) {
      return {
        success: false,
        statusCode: 400,
        error: 'Alasan reset maksimal 500 karakter.',
        revokedOwnerCodes: [],
        revokedAccessCodeIds: [],
        revokedSessionIds: [],
      };
    }

    this.ensureDemoCollections();
    if (!pool) {
      this.reloadDemoAccessFromDiskIfLocal();
      this.reloadOwnerDemoCodesFromDiskIfLocal();
    }

    let reg = this.getDemoRegistrationById(cleanRequestId);
    if (!reg && pool) {
      const pgReg = await fetchDemoRequestByIdFromPostgres(cleanRequestId);
      if (pgReg) {
        this.data.demoRegistrations!.unshift(pgReg);
        reg = pgReg;
      }
    }
    if (!reg) {
      return {
        success: false,
        statusCode: 404,
        error: 'Permohonan demo tidak ditemukan.',
        revokedOwnerCodes: [],
        revokedAccessCodeIds: [],
        revokedSessionIds: [],
      };
    }

    const nowIso = new Date().toISOString();
    const actorLabel = actor.name ? `${actor.name} (${actor.email})` : actor.email;
    const safeReason =
      rawReason || `Reset approval ke Pending Approval oleh ${actorLabel}`;

    const previousStatus = reg.approvalStatus;
    const previousQuickCodeId = reg.activeQuickCodeId;
    const previousQuickCode = reg.activeQuickCode
      ? AdminStore.sanitizeInvisibleDemoCodeChars(String(reg.activeQuickCode))
      : '';
    const previousAccessCodeId = reg.activeCodeId;
    const previousSessionId = reg.activeSessionId;
    const leadActivityId = this.generateLeadActivityId();

    // Production PostgreSQL path: commit ALL tables + live app_state inside ONE atomic transaction!
    // Never return success if PostgreSQL did not commit cleanly.
    if (pool) {
      const prelimActivityLog: ActivityLog = {
        id: `LOG-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 4)}`,
        timestamp: nowIso,
        user: actorLabel,
        module: 'Demo',
        action: 'Reset Approval to Pending',
        details: `${reg.id} (${reg.fullName} — ${reg.demoName}) dikembalikan ke Pending Approval. Alasan: ${safeReason}`,
      };

      const txResult = await resetDemoRequestToPendingInPostgres({
        requestId: reg.id,
        nowIso,
        actorLabel,
        reason: safeReason,
        fallbackReg: reg,
        previousQuickCodeId,
        previousQuickCode,
        previousAccessCodeId,
        previousSessionId,
        leadActivityId,
        activityLogEntry: prelimActivityLog,
      });

      if (!txResult.committed) {
        throw new Error('Transaksi reset approval ke PostgreSQL gagal dikomit.');
      }

      // Revoke in-memory demo session tokens immediately
      for (const sid of txResult.revokedSessionIds) {
        revokeDemoSession(sid);
      }

      // Synchronize local in-memory state from the authoritative committed PostgreSQL transaction
      const revokedOwnerUpper = new Set(txResult.revokedOwnerCodes.map((c) => c.trim().toUpperCase()));
      for (const oc of this.data.ownerDemoCodes || []) {
        const key = String(oc.code || '').trim().toUpperCase();
        if (
          revokedOwnerUpper.has(key) ||
          oc.demoRequestId === reg.id ||
          oc.usedRequestId === reg.id
        ) {
          const st = String(oc.status || '').toUpperCase();
          if (st === 'ACTIVE' || st === 'USED') {
            oc.status = 'REVOKED';
            oc.revokedAt = oc.revokedAt || nowIso;
            oc.revokedBy = actorLabel;
            oc.revokedReason = safeReason;
            oc.demoAccessStatus = 'Revoked';
          }
        }
      }
      const revokedCodeSet = new Set(txResult.revokedAccessCodeIds);
      for (const c of this.data.demoAccessCodes || []) {
        if (revokedCodeSet.has(c.id) || (c.requestId === reg.id && (c.status === 'Active' || c.status === 'Redeemed'))) {
          c.status = 'Revoked';
          c.revokedAt = c.revokedAt || nowIso;
          c.note = c.note ? `${c.note} | ${safeReason}` : safeReason;
        }
      }
      const revokedSessSet = new Set(txResult.revokedSessionIds);
      for (const s of this.data.demoAccessSessions || []) {
        if (revokedSessSet.has(s.id) || (s.requestId === reg.id && s.status === 'Active')) {
          s.status = 'Revoked';
          s.revokedAt = s.revokedAt || nowIso;
        }
      }

      const idx = this.data.demoRegistrations!.findIndex((r) => r.id === reg!.id);
      const authoritativeReg = txResult.updatedRequest as DemoRegistrationRecord;
      if (idx >= 0) {
        this.data.demoRegistrations![idx] = authoritativeReg;
      } else {
        this.data.demoRegistrations!.unshift(authoritativeReg);
      }

      const lead = this.getLeadById(reg.leadId);
      if (lead) {
        lead.accessStatus = 'Not Granted';
        if (lead.status === 'Demo Access Granted') {
          lead.status = 'New Demo Request';
        }
        lead.updatedAt = nowIso;
        if (!Array.isArray(lead.activities)) lead.activities = [];
        lead.activities.unshift({
          id: leadActivityId,
          leadId: lead.id,
          activityType: 'demo',
          channel: 'Admin Permintaan Demo',
          date: nowIso,
          user: actorLabel,
          action: 'Reset Approval ke Pending Approval',
          note: `Permohonan ${reg.id} (${reg.demoName}) dikembalikan ke Pending Approval. Kode dicabut: ${txResult.revokedOwnerCodes.length + txResult.revokedAccessCodeIds.length}, sesi dicabut: ${txResult.revokedSessionIds.length}. Alasan: ${safeReason}`,
        });
      }

      if (!Array.isArray(this.data.activityLogs)) this.data.activityLogs = [];
      this.data.activityLogs.unshift(prelimActivityLog);
      if (this.data.activityLogs.length > 200) {
        this.data.activityLogs = this.data.activityLogs.slice(0, 200);
      }

      if (txResult.appStateUpdatedAt) {
        this.lastSyncTime = txResult.appStateUpdatedAt;
      }
      this.lastMetaCheckAt = Date.now();
      this.pgSaveDirty = false;
      this.pgSaveNeedsNormalized = false;

      if (!isServerlessRuntime()) {
        try {
          fs.writeFileSync(STORE_FILE, JSON.stringify(this.data, null, 2), 'utf8');
        } catch (_) {}
      }

      return {
        success: true,
        registration: authoritativeReg,
        revokedOwnerCodes: txResult.revokedOwnerCodes,
        revokedAccessCodeIds: txResult.revokedAccessCodeIds,
        revokedSessionIds: txResult.revokedSessionIds,
      };
    }

    // Local file fallback (non-PostgreSQL Preview environment)
    const revokedOwnerCodesSet = new Set<string>();
    const revokedAccessCodeIdsSet = new Set<string>();
    const revokedSessionIdsSet = new Set<string>();

    // 1. Revoke linked owner_demo_codes (ACTIVE & USED)
    for (const oc of this.data.ownerDemoCodes || []) {
      const matchesRequest =
        oc.demoRequestId === reg.id ||
        oc.usedRequestId === reg.id ||
        (previousQuickCodeId && oc.id === previousQuickCodeId) ||
        (previousQuickCode &&
          AdminStore.sanitizeInvisibleDemoCodeChars(String(oc.code || '')) ===
            previousQuickCode);
      if (!matchesRequest) continue;
      if (oc.usedSessionId) revokedSessionIdsSet.add(oc.usedSessionId);
      const st = String(oc.status || '').toUpperCase();
      if (st === 'ACTIVE' || st === 'USED') {
        oc.status = 'REVOKED';
        oc.revokedAt = oc.revokedAt || nowIso;
        oc.revokedBy = actorLabel;
        oc.revokedReason = safeReason;
        oc.demoAccessStatus = 'Revoked';
        revokedOwnerCodesSet.add(oc.code);
      }
    }

    // 2. Revoke linked hashed/legacy demo_access_codes
    for (const c of this.data.demoAccessCodes || []) {
      const matches =
        c.requestId === reg.id ||
        (previousAccessCodeId && c.id === previousAccessCodeId);
      if (!matches) continue;
      if (c.status === 'Active' || c.status === 'Redeemed') {
        c.status = 'Revoked';
        c.revokedAt = c.revokedAt || nowIso;
        c.note = c.note ? `${c.note} | ${safeReason}` : safeReason;
        revokedAccessCodeIdsSet.add(c.id);
      }
    }

    // 3. Revoke all active demo_access_sessions linked to this request or revoked codes
    if (previousSessionId) revokedSessionIdsSet.add(previousSessionId);
    for (const s of this.data.demoAccessSessions || []) {
      const matches =
        s.requestId === reg.id ||
        revokedSessionIdsSet.has(s.id) ||
        revokedAccessCodeIdsSet.has(s.codeId);
      if (!matches) continue;
      if (s.status === 'Active') {
        s.status = 'Revoked';
        s.revokedAt = s.revokedAt || nowIso;
        revokedSessionIdsSet.add(s.id);
      }
    }

    for (const sid of revokedSessionIdsSet) {
      revokeDemoSession(sid);
    }

    // 4. Reset approval/code/duration fields cleanly while preserving customer data & audit trail
    reg.approvalStatus = 'Pending Approval';
    reg.accessStatus = 'Not Granted';
    reg.codeStatus = 'Not Issued';
    reg.pipelineStatus = 'New Demo Request';
    (reg as any).resetAt = nowIso;
    (reg as any).updatedAt = nowIso;
    reg.approvedAt = undefined;
    reg.approvedBy = undefined;
    reg.grantedAt = undefined;
    reg.expiresAt = undefined;
    reg.demoAccessStartedAt = undefined;
    reg.accessGrantTokenHash = undefined;
    reg.activeCodeId = undefined;
    reg.codeIssuedAt = undefined;
    reg.codeIssuedBy = undefined;
    reg.codeExpiresAt = undefined;
    reg.codeRedeemedAt = undefined;
    reg.activeSessionId = undefined;
    reg.activeQuickCode = undefined;
    reg.activeQuickCodeId = undefined;
    reg.activeQuickCodeCreatedAt = undefined;
    reg.activeQuickCodeExpiresAt = undefined;
    reg.activeQuickCodeStatus = undefined;
    reg.revokedAt = undefined;
    reg.revokedBy = undefined;
    reg.revokeReason = undefined;
    if (reg.marketingStatus === 'Demo Disetujui') {
      reg.marketingStatus = undefined;
    }

    const revokedOwnerCodes = Array.from(revokedOwnerCodesSet);
    const revokedAccessCodeIds = Array.from(revokedAccessCodeIdsSet);
    const revokedSessionIds = Array.from(revokedSessionIdsSet);

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    const summaryParts: string[] = [
      `Status dikembalikan dari "${previousStatus}" ke "Pending Approval"`,
      `owner_demo_codes dicabut: ${revokedOwnerCodes.length}${revokedOwnerCodes.length ? ` (${revokedOwnerCodes.join(', ')})` : ''}`,
      `demo_access_codes dicabut: ${revokedAccessCodeIds.length}`,
      `sesi dicabut: ${revokedSessionIds.length}`,
    ];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}-RST`,
      timestamp: nowIso,
      actor: actorLabel,
      action: 'Reset to Pending',
      note: `${summaryParts.join(' · ')}. Alasan: ${safeReason}`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.accessStatus = 'Not Granted';
      if (lead.status === 'Demo Access Granted') {
        lead.status = 'New Demo Request';
      }
      lead.updatedAt = nowIso;
      if (!Array.isArray(lead.activities)) lead.activities = [];
      lead.activities.unshift({
        id: leadActivityId,
        leadId: lead.id,
        activityType: 'demo',
        channel: 'Admin Permintaan Demo',
        date: nowIso,
        user: actorLabel,
        action: 'Reset Approval ke Pending Approval',
        note: `Permohonan ${reg.id} (${reg.demoName}) dikembalikan ke Pending Approval. Kode dicabut: ${revokedOwnerCodes.length + revokedAccessCodeIds.length}, sesi dicabut: ${revokedSessionIds.length}. Alasan: ${safeReason}`,
      });
    }

    this.logActivity(
      actorLabel,
      'Demo',
      'Reset Approval to Pending',
      `${reg.id} (${reg.fullName} — ${reg.demoName}) dikembalikan ke Pending Approval. Kode dicabut: ${revokedOwnerCodes.length + revokedAccessCodeIds.length}, sesi dicabut: ${revokedSessionIds.length}.`
    );
    this.saveData();
    return {
      success: true,
      registration: reg,
      revokedOwnerCodes,
      revokedAccessCodeIds,
      revokedSessionIds,
    };
  }

  public addDemoRequestAdminNote(
    requestId: string,
    content: string,
    actor = 'Admin'
  ): { success: boolean; note?: { id: string; date: string; author: string; content: string }; error?: string } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan demo tidak ditemukan.' };
    const clean = (content || '').trim();
    if (clean.length < 2 || clean.length > 1000) {
      return { success: false, error: 'Catatan admin wajib diisi (2–1000 karakter).' };
    }

    const nowIso = new Date().toISOString();
    const noteObj = {
      id: `ANOTE-${Date.now().toString(36).toUpperCase()}`,
      date: nowIso,
      author: actor,
      content: clean,
    };
    if (!Array.isArray(reg.adminNotes)) reg.adminNotes = [];
    reg.adminNotes.unshift(noteObj);

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}`,
      timestamp: nowIso,
      actor,
      action: 'Admin Note Added',
      note: clean,
    });

    this.addLeadNote(reg.leadId, {
      author: actor,
      type: 'Catatan',
      content: `[Demo ${reg.id}] ${clean}`,
    });

    this.saveData();
    return { success: true, note: noteObj };
  }

  public updateDemoCustomerNotification(
    requestId: string,
    record: DemoCustomerNotificationRecord
  ): void {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return;
    reg.customerNotification = record;
    this.saveData();
  }

  public recordDemoGrantVisit(
    requestId: string,
    nowMs = Date.now()
  ): DemoRegistrationRecord | null {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg || reg.approvalStatus !== 'Approved' || !reg.demoAccessStartedAt) return null;

    const nowIso = new Date(nowMs).toISOString();
    const isFirstVisit = !reg.firstAccessedAt;

    reg.totalAccessCount = (reg.totalAccessCount || 0) + 1;
    reg.lastAccessedAt = nowIso;

    if (reg.activeSessionId) {
      const sess = this.data.demoAccessSessions!.find((s) => s.id === reg.activeSessionId);
      if (sess) {
        sess.accessCount = (sess.accessCount || 0) + 1;
        sess.lastAccessedAt = nowIso;
      }
    }

    if (isFirstVisit) {
      reg.firstAccessedAt = nowIso;
      if (
        reg.pipelineStatus === 'New Demo Request' ||
        reg.pipelineStatus === 'Demo Access Granted'
      ) {
        reg.pipelineStatus = 'Demo Viewed';
      }

      const lead = this.getLeadById(reg.leadId);
      if (lead) {
        if (
          lead.status === 'New' ||
          lead.status === 'New Lead' ||
          lead.status === 'New Demo Request' ||
          lead.status === 'Demo Access Granted'
        ) {
          lead.status = 'Demo Viewed';
          lead.updatedAt = nowIso;
        }
        lead.activities.unshift({
          date: nowIso,
          user: 'Demo Access Gate',
          action: 'Demo Pertama Kali Dibuka',
          note: `${reg.fullName} membuka demo "${reg.demoName}" (${reg.id}) pada ${formatJakartaDateTime(nowIso)}.`,
        });
      }

      if (!reg.notifiedFirstAccessAt) {
        reg.notifiedFirstAccessAt = nowIso;
      }
    }

    this.saveData(undefined, { skipNormalizedSync: !isFirstVisit });
    return reg;
  }

  public extendDemoAccess(
    requestId: string,
    params: { addedHours: number; reason: string },
    actor = 'Admin'
  ): { success: boolean; registration?: DemoRegistrationRecord; error?: string } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan akses demo tidak ditemukan.' };
    if (reg.approvalStatus !== 'Approved') {
      return {
        success: false,
        error: 'Hanya pengajuan yang sudah disetujui (Approved) yang dapat diperpanjang masa aksesnya.',
      };
    }
    if (!reg.demoAccessStartedAt && !reg.grantedAt) {
      return {
        success: false,
        error: 'Kode akses belum ditukarkan oleh calon klien. Gunakan Generate New Code jika ingin menerbitkan kode baru.',
      };
    }

    const cleanReason = (params.reason || '').trim();
    if (cleanReason.length < 5 || cleanReason.length > 500) {
      return {
        success: false,
        error: 'Alasan perpanjangan wajib diisi secara jelas (minimal 5 karakter).',
      };
    }

    const hours = Number(params.addedHours);
    if (!Number.isFinite(hours) || hours < 1 || hours > 720) {
      return {
        success: false,
        error: 'Durasi perpanjangan harus antara 1 hingga 720 jam.',
      };
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const prevExpiresAt = reg.expiresAt || nowIso;
    const prevExpiresMs = Date.parse(prevExpiresAt) || nowMs;
    const baseMs = Math.max(nowMs, prevExpiresMs);
    const newExpiresAt = new Date(baseMs + hours * 60 * 60 * 1000).toISOString();

    const extRecord: DemoAccessExtensionRecord = {
      id: `EXT-${Date.now().toString(36).toUpperCase()}`,
      extendedBy: actor,
      extendedAt: nowIso,
      previousExpiresAt: prevExpiresAt,
      newExpiresAt,
      addedHours: hours,
      reason: cleanReason,
    };

    if (!Array.isArray(reg.extensions)) reg.extensions = [];
    reg.extensions.unshift(extRecord);
    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}`,
      timestamp: nowIso,
      actor,
      action: 'Extended',
      note: `Diperpanjang +${hours} jam hingga ${formatJakartaDateTime(newExpiresAt)}. Alasan: ${cleanReason}`,
    });

    reg.expiresAt = newExpiresAt;
    reg.revokedAt = undefined;
    reg.revokedBy = undefined;
    reg.revokeReason = undefined;
    reg.notifiedExpiredAt = undefined;
    if (Date.parse(newExpiresAt) - nowMs > DEMO_EXPIRING_SOON_WINDOW_MS) {
      reg.notifiedExpiringSoonAt = undefined;
    }

    // Update active session record expiration as well
    if (reg.activeSessionId) {
      const sess = this.data.demoAccessSessions!.find((s) => s.id === reg.activeSessionId);
      if (sess) {
        sess.expiresAt = newExpiresAt;
        sess.status = 'Active';
        sess.revokedAt = undefined;
      }
    }

    const evalRes = this.evaluateDemoGrantStatus(reg, nowMs);
    reg.accessStatus = evalRes.accessStatus;

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.accessStatus = evalRes.accessStatus;
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        date: nowIso,
        user: actor,
        action: `Perpanjangan Akses Demo (+${hours} Jam)`,
        note: `Diperpanjang hingga ${formatJakartaDateTime(newExpiresAt)}. Alasan: ${cleanReason}`,
      });
    }

    this.logActivity(
      actor,
      'Demo',
      'Perpanjang Akses Demo',
      `${reg.id} (${reg.fullName} — ${reg.demoName}) diperpanjang +${hours} jam hingga ${formatJakartaDateTime(newExpiresAt)}. Alasan: ${cleanReason}`
    );
    this.saveData();
    return { success: true, registration: reg };
  }

  public revokeDemoAccess(
    requestId: string,
    reason: string,
    actor = 'Admin'
  ): { success: boolean; registration?: DemoRegistrationRecord; error?: string } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan akses demo tidak ditemukan.' };
    if (reg.approvalStatus !== 'Approved') {
      return {
        success: false,
        error: 'Hanya akses yang sudah disetujui yang dapat dicabut. Gunakan Reject untuk menolak pengajuan baru.',
      };
    }

    const cleanReason = (reason || '').trim() || 'Dicabut oleh Admin Smart Tech';
    const nowIso = new Date().toISOString();
    reg.revokedAt = nowIso;
    reg.revokedBy = actor;
    reg.revokeReason = cleanReason;
    reg.accessStatus = 'Revoked';

    // Immediately revoke any unredeemed codes & active sessions bound to this request
    for (const c of this.data.demoAccessCodes!) {
      if (c.requestId === reg.id && c.status === 'Active') {
        c.status = 'Revoked';
        c.revokedAt = nowIso;
      }
    }
    if (reg.codeStatus === 'Active') {
      reg.codeStatus = 'Revoked';
    }
    for (const s of this.data.demoAccessSessions!) {
      if (s.requestId === reg.id && s.status === 'Active') {
        s.status = 'Revoked';
        s.revokedAt = nowIso;
        revokeDemoSession(s.id);
        if (pool) {
          revokeDemoSessionInPostgres(s.id, nowIso).catch(() => undefined);
        }
      }
    }
    if (reg.sessionId) {
      revokeDemoSession(reg.sessionId);
      if (pool) {
        revokeDemoSessionInPostgres(reg.sessionId, nowIso).catch(() => undefined);
      }
    }

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}`,
      timestamp: nowIso,
      actor,
      action: 'Revoked',
      note: `Akses dicabut. Alasan: ${cleanReason}`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.accessStatus = 'Revoked';
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        date: nowIso,
        user: actor,
        action: 'Akses Demo Dicabut (Revoked)',
        note: `Akses demo "${reg.demoName}" (${reg.id}) dicabut. Alasan: ${cleanReason}`,
      });
    }

    this.recordDemoAccessAuditLog({
      codeRef: reg.activeCodeId,
      accessPath: 'SESSION',
      customerName: reg.fullName,
      customerEmail: reg.email,
      leadId: reg.leadId,
      requestId: reg.id,
      demoId: reg.demoId,
      demoSlug: reg.demoSlug,
      verificationStatus: 'REVOKED',
      reason: `admin_revoked:${cleanReason.slice(0, 80)}`,
      sessionId: reg.activeSessionId || reg.sessionId,
      accessedAt: nowIso,
    });

    this.logActivity(
      actor,
      'Demo',
      'Cabut Akses Demo',
      `${reg.id} (${reg.fullName} — ${reg.demoName}) dicabut. Alasan: ${cleanReason}`
    );
    if (pool) {
      upsertDemoRequestInPostgres(reg).catch(() => undefined);
    }
    this.saveData();
    return { success: true, registration: reg };
  }

  public updateDemoLeadPipeline(
    requestIdOrLeadId: string,
    nextStatus: LeadStatus,
    actor = 'Admin'
  ): { success: boolean; lead?: Lead; registration?: DemoRegistrationRecord; error?: string } {
    this.ensureDemoCollections();
    const byReq = this.getDemoRegistrationById(requestIdOrLeadId);
    const targetLeadId = byReq ? byReq.leadId : requestIdOrLeadId;
    const lead = this.getLeadById(targetLeadId);
    if (!lead) return { success: false, error: 'Lead tidak ditemukan.' };

    const normalized = this.normalizePipelineStatus(nextStatus);
    const updatedLead = this.updateLead(lead.id, { status: nextStatus }, actor);

    // Sync pipelineStatus across matching request(s) WITHOUT altering accessStatus
    for (const reg of this.data.demoRegistrations!) {
      if (byReq ? reg.id === byReq.id : reg.leadId === lead.id) {
        reg.pipelineStatus = normalized;
      }
    }
    this.saveData();
    return {
      success: true,
      lead: updatedLead || lead,
      registration: byReq || this.data.demoRegistrations!.find((r) => r.leadId === lead.id),
    };
  }

  public assignDemoLeadSales(
    requestIdOrLeadId: string,
    salesPic: string,
    actor = 'Admin'
  ): { success: boolean; lead?: Lead; registration?: DemoRegistrationRecord; error?: string } {
    this.ensureDemoCollections();
    const cleanPic = (salesPic || '').trim();
    if (!cleanPic || cleanPic.length < 2) {
      return { success: false, error: 'Nama Sales PIC wajib diisi.' };
    }

    const byReq = this.getDemoRegistrationById(requestIdOrLeadId);
    const targetLeadId = byReq ? byReq.leadId : requestIdOrLeadId;
    const lead = this.getLeadById(targetLeadId);
    if (!lead) return { success: false, error: 'Lead tidak ditemukan.' };

    const nowIso = new Date().toISOString();
    lead.assignedMarketing = cleanPic;
    lead.updatedAt = nowIso;
    lead.activities.unshift({
      date: nowIso,
      user: actor,
      action: 'Assign Sales PIC',
      note: `Sales PIC ditetapkan ke ${cleanPic}.`,
    });

    for (const reg of this.data.demoRegistrations!) {
      if (reg.leadId === lead.id) {
        reg.salesPic = cleanPic;
      }
    }

    this.logActivity(actor, 'Lead', 'Assign Sales PIC', `${lead.id} (${lead.name}) → ${cleanPic}`);
    this.saveData();
    return { success: true, lead, registration: byReq };
  }

  public resolveDemoMarketingStatus(reg: DemoRegistrationRecord): DemoMarketingStatus {
    if (reg.approvalStatus === 'Approved') {
      return 'Demo Disetujui';
    }
    if (reg.marketingStatus && reg.marketingStatus !== 'Demo Disetujui') {
      return reg.marketingStatus;
    }
    if (reg.approvalStatus === 'Rejected') {
      return 'Tidak Lanjut';
    }
    if (reg.assignedMarketingId || reg.assignedMarketingEmail) {
      return 'Sudah Ditugaskan';
    }
    return 'Baru Masuk';
  }

  public isDemoRequestAssignedToMarketing(
    reg: DemoRegistrationRecord,
    user: { userId?: string; email?: string }
  ): boolean {
    if (!reg || !user) return false;
    const assignedId = (reg.assignedMarketingId || '').trim();
    const userId = (user.userId || '').trim();
    if (assignedId && userId) {
      return assignedId === userId;
    }
    const assignedEmail = (reg.assignedMarketingEmail || '').trim().toLowerCase();
    const userEmail = (user.email || '').trim().toLowerCase();
    if (assignedEmail && userEmail) {
      return assignedEmail === userEmail;
    }
    return false;
  }

  public getMarketingStaffList(): Array<{
    id: string;
    name: string;
    email: string;
    phone?: string;
    status: 'active' | 'inactive';
  }> {
    return this.getStaffUsers()
      .filter((u) => u.role === 'MARKETING')
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        status: u.status,
      }));
  }

  public assignMarketingToDemoRequest(
    requestId: string,
    marketingUserId: string,
    actor: { name: string; email: string },
    note?: string
  ): {
    success: boolean;
    statusCode?: number;
    error?: string;
    registration?: DemoRegistrationRecord;
  } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) {
      return { success: false, statusCode: 404, error: 'Permintaan demo tidak ditemukan.' };
    }

    const cleanTargetId = String(marketingUserId || '').trim();
    if (!cleanTargetId) {
      return { success: false, statusCode: 400, error: 'Pilih akun marketing penanggung jawab.' };
    }

    const targetUser = this.getStaffUsers().find(
      (u) => u.id === cleanTargetId && u.role === 'MARKETING'
    );
    if (!targetUser) {
      return {
        success: false,
        statusCode: 404,
        error: 'Akun marketing tidak ditemukan.',
      };
    }
    if (targetUser.status !== 'active') {
      return {
        success: false,
        statusCode: 400,
        error: 'Akun marketing tersebut sedang nonaktif.',
      };
    }

    const nowIso = new Date().toISOString();
    const actorLabel = actor.name || actor.email || 'Admin Utama';
    const prevId = reg.assignedMarketingId;
    const prevName = reg.assignedMarketingName;

    if (!Array.isArray(reg.marketingAssignmentHistory)) {
      reg.marketingAssignmentHistory = [];
    }
    const historyEntry: DemoMarketingAssignmentHistoryEntry = {
      id: `MASG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      timestamp: nowIso,
      actor: actorLabel,
      previousMarketingId: prevId,
      previousMarketingName: prevName,
      newMarketingId: targetUser.id,
      newMarketingName: targetUser.name,
      newMarketingEmail: targetUser.email,
      note: note?.trim() || undefined,
    };
    reg.marketingAssignmentHistory.unshift(historyEntry);

    reg.assignedMarketingId = targetUser.id;
    reg.assignedMarketingName = targetUser.name;
    reg.assignedMarketingEmail = targetUser.email;
    reg.assignedMarketingAt = nowIso;
    reg.assignedMarketingBy = actorLabel;
    reg.salesPic = targetUser.name;

    const currentStatus = this.resolveDemoMarketingStatus(reg);
    if (currentStatus === 'Baru Masuk' || currentStatus === 'Belum Ditugaskan') {
      reg.marketingStatus = 'Sudah Ditugaskan';
    }

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}-ASG`,
      timestamp: nowIso,
      actor: actorLabel,
      action: prevName ? 'Marketing Reassigned' : 'Marketing Assigned',
      note: prevName
        ? `Penanggung jawab diganti dari ${prevName} ke ${targetUser.name} (${targetUser.email}).${note?.trim() ? ` Catatan: ${note.trim()}` : ''}`
        : `Ditugaskan ke marketing ${targetUser.name} (${targetUser.email}).${note?.trim() ? ` Catatan: ${note.trim()}` : ''}`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.assignedMarketing = targetUser.name;
      lead.updatedAt = nowIso;
      if (!Array.isArray(lead.activities)) lead.activities = [];
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'demo',
        channel: 'Admin Utama',
        date: nowIso,
        user: actorLabel,
        action: prevName ? 'Ganti Marketing Demo' : 'Tugaskan Marketing Demo',
        note: prevName
          ? `Request ${reg.id}: ${prevName} → ${targetUser.name}.`
          : `Request ${reg.id} ditugaskan ke ${targetUser.name}.`,
      });
    }

    this.logActivity(
      actorLabel,
      'Demo',
      prevName ? 'Ganti Marketing Demo' : 'Tugaskan Marketing Demo',
      `${reg.id} (${reg.fullName}) → ${targetUser.name}`
    );
    this.saveData();
    return { success: true, statusCode: 200, registration: reg };
  }

  public updateDemoRequestMarketingStatus(
    requestId: string,
    newStatus: DemoMarketingStatus,
    actor: { userId?: string; name: string; email: string; role: StaffRole },
    note?: string
  ): {
    success: boolean;
    statusCode?: number;
    error?: string;
    registration?: DemoRegistrationRecord;
  } {
    const ALLOWED_STATUSES: DemoMarketingStatus[] = [
      'Baru Masuk',
      'Belum Ditugaskan',
      'Sudah Ditugaskan',
      'Sedang Follow-up',
      'Menunggu Konfirmasi Admin',
      'Demo Disetujui',
      'Tidak Lanjut',
    ];
    if (!ALLOWED_STATUSES.includes(newStatus)) {
      return { success: false, statusCode: 400, error: 'Status demo tidak valid.' };
    }

    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) {
      return { success: false, statusCode: 404, error: 'Permintaan demo tidak ditemukan.' };
    }

    const isSuperAdmin = actor.role === 'SUPER_ADMIN';
    if (!isSuperAdmin && newStatus === 'Demo Disetujui') {
      return {
        success: false,
        statusCode: 403,
        error: 'Hanya Admin Utama yang dapat mengubah status menjadi Demo Disetujui.',
      };
    }
    if (!isSuperAdmin && (newStatus === 'Belum Ditugaskan' || newStatus === 'Baru Masuk')) {
      return {
        success: false,
        statusCode: 403,
        error: 'Marketing tidak dapat mengubah status penugasan.',
      };
    }
    if (actor.role === 'MARKETING' && !this.isDemoRequestAssignedToMarketing(reg, actor)) {
      return {
        success: false,
        statusCode: 403,
        error: 'Anda tidak memiliki akses ke permintaan demo ini.',
      };
    }

    const prevStatus = this.resolveDemoMarketingStatus(reg);
    reg.marketingStatus = newStatus;
    const nowIso = new Date().toISOString();
    const actorLabel = actor.name || actor.email || 'Staf';

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}-MST`,
      timestamp: nowIso,
      actor: actorLabel,
      action: 'Marketing Status Updated',
      note: `Status follow-up diubah: "${prevStatus}" → "${newStatus}".${note?.trim() ? ` Catatan: ${note.trim()}` : ''}`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      lead.updatedAt = nowIso;
      if (!Array.isArray(lead.activities)) lead.activities = [];
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'demo',
        channel: actor.role === 'MARKETING' ? 'Marketing' : 'Admin Utama',
        date: nowIso,
        user: actorLabel,
        action: `Status Demo: ${newStatus}`,
        note: `Request ${reg.id}: "${prevStatus}" → "${newStatus}".${note?.trim() ? ` ${note.trim()}` : ''}`,
      });
    }

    this.logActivity(
      actorLabel,
      'Demo',
      'Update Status Follow-up Demo',
      `${reg.id} (${reg.fullName}): ${prevStatus} → ${newStatus}`
    );
    this.saveData();
    return { success: true, statusCode: 200, registration: reg };
  }

  public addMarketingFollowUpNote(
    requestId: string,
    content: string,
    actor: { userId?: string; name: string; email: string; role: StaffRole },
    channel = 'WhatsApp'
  ): {
    success: boolean;
    statusCode?: number;
    error?: string;
    note?: DemoMarketingFollowUpNote;
  } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) {
      return { success: false, statusCode: 404, error: 'Permintaan demo tidak ditemukan.' };
    }
    if (actor.role === 'MARKETING' && !this.isDemoRequestAssignedToMarketing(reg, actor)) {
      return {
        success: false,
        statusCode: 403,
        error: 'Anda tidak memiliki akses ke permintaan demo ini.',
      };
    }

    const cleanContent = String(content || '').trim();
    if (cleanContent.length < 2 || cleanContent.length > 1000) {
      return {
        success: false,
        statusCode: 400,
        error: 'Catatan follow-up wajib diisi (2–1000 karakter).',
      };
    }

    const nowIso = new Date().toISOString();
    const actorLabel = actor.name || actor.email || 'Staf';
    const noteObj: DemoMarketingFollowUpNote = {
      id: `MFU-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      date: nowIso,
      authorId: actor.userId,
      authorName: actorLabel,
      authorEmail: actor.email,
      authorRole: actor.role,
      channel: String(channel || 'WhatsApp').trim().slice(0, 40),
      content: cleanContent,
    };

    if (!Array.isArray(reg.marketingFollowUpNotes)) reg.marketingFollowUpNotes = [];
    reg.marketingFollowUpNotes.unshift(noteObj);

    if (!Array.isArray(reg.adminNotes)) reg.adminNotes = [];
    reg.adminNotes.unshift({
      id: noteObj.id,
      date: nowIso,
      author: actorLabel,
      content: cleanContent,
    });

    if (!Array.isArray(reg.approvalHistory)) reg.approvalHistory = [];
    reg.approvalHistory.unshift({
      id: `AUD-${Date.now().toString(36).toUpperCase()}-MFU`,
      timestamp: nowIso,
      actor: actorLabel,
      action: 'Follow-up Note Added',
      note: `[${noteObj.channel}] ${cleanContent}`,
    });

    const lead = this.getLeadById(reg.leadId);
    if (lead) {
      if (!Array.isArray(lead.notes)) lead.notes = [];
      lead.notes.unshift({
        id: noteObj.id,
        date: nowIso,
        author: actorLabel,
        type: noteObj.channel === 'WhatsApp' ? 'WhatsApp' : 'Catatan',
        content: `[Demo ${reg.id}] ${cleanContent}`,
      });
      lead.updatedAt = nowIso;
    }

    this.saveData();
    return { success: true, statusCode: 201, note: noteObj };
  }

  public getMarketingDemoSummary(actor: {
    userId?: string;
    email?: string;
    role?: StaffRole;
  }): {
    totalAssigned: number;
    unassignedCount: number;
    needsFollowUp: number;
    contacted: number;
    waitingAdminConfirmation: number;
    approved: number;
    notContinuing: number;
    teamWorkload?: Array<{
      id: string;
      name: string;
      email: string;
      status: 'active' | 'inactive';
      totalAssigned: number;
      needsFollowUp: number;
      contacted: number;
      waitingAdminConfirmation: number;
      approved: number;
    }>;
  } {
    this.ensureDemoCollections();
    const isMarketing = actor.role === 'MARKETING';
    const allRegs = this.data.demoRegistrations || [];
    const scoped = isMarketing
      ? allRegs.filter((r) => this.isDemoRequestAssignedToMarketing(r, actor))
      : allRegs;

    let unassignedCount = 0;
    let needsFollowUp = 0;
    let contacted = 0;
    let waitingAdminConfirmation = 0;
    let approved = 0;
    let notContinuing = 0;

    for (const reg of scoped) {
      const st = this.resolveDemoMarketingStatus(reg);
      if (!reg.assignedMarketingId && !reg.assignedMarketingEmail && st !== 'Demo Disetujui') {
        unassignedCount++;
      }
      if (st === 'Baru Masuk' || st === 'Belum Ditugaskan' || st === 'Sudah Ditugaskan') {
        needsFollowUp++;
      } else if (st === 'Sedang Follow-up') {
        contacted++;
      } else if (st === 'Menunggu Konfirmasi Admin') {
        waitingAdminConfirmation++;
      } else if (st === 'Demo Disetujui') {
        approved++;
      } else if (st === 'Tidak Lanjut') {
        notContinuing++;
      }
    }

    const base = {
      totalAssigned: scoped.length,
      unassignedCount,
      needsFollowUp,
      contacted,
      waitingAdminConfirmation,
      approved,
      notContinuing,
    };

    if (isMarketing) {
      return base;
    }

    const marketingStaff = this.getMarketingStaffList();
    const teamWorkload = marketingStaff.map((m) => {
      const mine = allRegs.filter((r) =>
        this.isDemoRequestAssignedToMarketing(r, { userId: m.id, email: m.email })
      );
      let mNeeds = 0;
      let mContacted = 0;
      let mWaiting = 0;
      let mApproved = 0;
      for (const r of mine) {
        const st = this.resolveDemoMarketingStatus(r);
        if (st === 'Baru Masuk' || st === 'Belum Ditugaskan' || st === 'Sudah Ditugaskan') mNeeds++;
        else if (st === 'Sedang Follow-up') mContacted++;
        else if (st === 'Menunggu Konfirmasi Admin') mWaiting++;
        else if (st === 'Demo Disetujui') mApproved++;
      }
      return {
        id: m.id,
        name: m.name,
        email: m.email,
        status: m.status,
        totalAssigned: mine.length,
        needsFollowUp: mNeeds,
        contacted: mContacted,
        waitingAdminConfirmation: mWaiting,
        approved: mApproved,
      };
    });

    return {
      ...base,
      teamWorkload,
    };
  }

  public createProposalFromDemoLead(
    requestId: string,
    actor = 'Admin'
  ): { success: boolean; proposal?: Proposal; client?: Client; error?: string } {
    this.ensureDemoCollections();
    const reg = this.getDemoRegistrationById(requestId);
    if (!reg) return { success: false, error: 'Pengajuan demo tidak ditemukan.' };

    const lead = this.getLeadById(reg.leadId);
    if (!lead) return { success: false, error: 'Data CRM Lead tidak ditemukan.' };

    // Reuse existing client if email or company already matches, otherwise create new Client
    const existingClient = this.data.clients.find(
      (c) =>
        (c.email && c.email.toLowerCase() === reg.email.toLowerCase()) ||
        (c.company && c.company.toLowerCase() === reg.businessName.toLowerCase())
    );

    const client =
      existingClient ||
      this.createClient(
        {
          name: reg.fullName,
          company: reg.businessName,
          email: reg.email,
          phone: reg.whatsapp,
          industry: reg.businessCategory,
          type: 'Calon Klien',
          notes: `Dibuat dari Demo Lead ${reg.id} (${reg.demoName}).`,
          leadId: lead.id,
          marketingId: lead.marketingId,
          referralCode: lead.referralCode,
          referralSource: lead.referralSource,
          referralAttributedAt: lead.referralAttributedAt,
        },
        actor
      );

    const proposal = this.createProposal(
      {
        title: `Penawaran ${reg.selectedService} — ${reg.businessName} (Ref: ${reg.demoName})`,
        clientId: client.id,
        clientName: client.name,
        clientCompany: client.company || reg.businessName,
        leadId: lead.id,
        marketingId: client.marketingId || lead.marketingId,
        referralCode: client.referralCode || lead.referralCode,
        referralSource: client.referralSource || lead.referralSource,
        referralAttributedAt: client.referralAttributedAt || lead.referralAttributedAt,
        status: 'Draft',
        summary: `Penawaran pengembangan ${reg.selectedService} untuk ${reg.businessName} terinspirasi dari demo interaktif "${reg.demoName}" (${reg.demoId}).`,
        scopeOfWork: [
          `Custom UI/UX & arsitektur produksi sesuai demo ${reg.demoName}`,
          'Backend API, database terintegrasi, dan dashboard pengelolaan admin',
          'Responsive desktop & mobile + optimasi keamanan dan kecepatan',
        ],
        deliverables: [
          'Desain UI/UX final dan prototipe interaktif',
          'Aplikasi web produksi siap deploy beserta dokumentasi admin',
          'Sesi pelatihan admin dan dukungan pasca-peluncuran',
        ],
        techStack: ['React', 'TypeScript', 'Node.js', 'PostgreSQL'],
        totalPrice: 11900000,
        timeline: '30–45 Hari Kerja',
        paymentTerms: {
          dpPercentage: 50,
          dpAmount: 5950000,
          terminPercentage: 0,
          terminAmount: 0,
          settlementPercentage: 50,
          settlementAmount: 5950000,
          description: 'DP 50% saat kickoff proyek, pelunasan 50% setelah serah terima.',
        },
      },
      actor
    );

    // Move pipeline to Proposal Sent without changing accessStatus
    this.updateDemoLeadPipeline(reg.id, 'Proposal Sent', actor);
    lead.clientId = client.id;
    lead.activities.unshift({
      date: new Date().toISOString(),
      user: actor,
      action: 'Proposal Dibuat dari Demo Lead',
      note: `Proposal ${proposal.id} dibuat untuk ${client.company || client.name}.`,
    });
    this.saveData();

    return { success: true, proposal, client };
  }

  public registerDemoAccess(params: {
    fullName: string;
    email: string;
    whatsapp: string;
    businessName: string;
    businessCategory: string;
    businessWebsite?: string;
    selectedService: string;
    demo: ManagedDemo;
    demoUrl: string;
    sourcePage?: string;
    referrer?: string;
    visitorKey: string;
    referralCode?: string;
    referralSource?: ReferralAttributionSource;
    customerNotes?: string;
    submittedAtMs?: number;
  }): {
    lead: Lead;
    registration: DemoRegistrationRecord;
    isRepeatContact: boolean;
    isDuplicatePending?: boolean;
    referralStatus: 'valid' | 'invalid' | 'none';
    referralMarketingName?: string;
  } {
    this.ensureDemoCollections();
    if (!this.data.leads) this.data.leads = [];

    const nowMs = typeof params.submittedAtMs === 'number' ? params.submittedAtMs : Date.now();
    const now = new Date(nowMs);
    const nowIso = now.toISOString();
    const registrationDate = nowIso.slice(0, 10);
    const registrationTime = nowIso.slice(11, 19);
    const cleanEmail = params.email.trim().toLowerCase();
    const canonicalWa = this.normalizeWhatsAppCanonical(params.whatsapp);

    const resolvedMkt = params.referralCode?.trim()
      ? this.resolveMarketingByReferralCode(params.referralCode, true)
      : undefined;

    // Safe deduplication: check existing lead by normalized email OR normalized WhatsApp
    const existingLead = this.data.leads.find((l) => {
      const lEmail = (l.email || '').trim().toLowerCase();
      const lWa = this.normalizeWhatsAppCanonical(l.whatsapp || l.phone || '');
      return (
        (cleanEmail && lEmail && lEmail === cleanEmail) ||
        (canonicalWa && lWa && lWa === canonicalWa)
      );
    });

    // Deduplicate active pending requests for the same (leadId, demoSlug) without deleting history
    const targetSlugNorm = String(params.demo.slug || '').trim().toLowerCase();
    const targetDemoIdNorm = String(params.demo.id || '').trim().toUpperCase();
    if (existingLead) {
      const existingPending = (this.data.demoRegistrations || []).find((r) => {
        if (r.leadId !== existingLead.id) return false;
        if (r.revokedAt) return false;
        if (r.approvalStatus !== 'Pending Approval' && r.approvalStatus !== 'Under Review') {
          return false;
        }
        const rSlugNorm = String(r.demoSlug || '').trim().toLowerCase();
        const rDemoIdNorm = String(r.demoId || '').trim().toUpperCase();
        return rSlugNorm === targetSlugNorm || (Boolean(targetDemoIdNorm) && rDemoIdNorm === targetDemoIdNorm);
      });
      if (existingPending) {
        // Preserve existing pending request consistently; backfill customerNotes only if previously empty
        const incomingNote = params.customerNotes?.trim();
        if (incomingNote && !existingPending.customerNotes) {
          existingPending.customerNotes = incomingNote;
          this.saveData();
        }
        const cleanRefSubmitted = String(params.referralCode || '').trim();
        const referralStatus: 'valid' | 'invalid' | 'none' = !cleanRefSubmitted
          ? 'none'
          : resolvedMkt
            ? 'valid'
            : 'invalid';
        return {
          lead: existingLead,
          registration: existingPending,
          isRepeatContact: true,
          isDuplicatePending: true,
          referralStatus,
          referralMarketingName: resolvedMkt?.name,
        };
      }
    }

    const nextRegNum = this.data.demoRegistrations!.length + 1;
    const registrationId = `DREQ-${now.getUTCFullYear()}-${String(nextRegNum).padStart(4, '0')}`;
    const sessionId = crypto.randomBytes(16).toString('hex');

    // Note: grantedAt & expiresAt stay undefined until Admin explicitly approves the request!
    const historyEntry = {
      registrationId,
      demoId: params.demo.id,
      demoName: params.demo.name,
      demoSlug: params.demo.slug,
      demoUrl: params.demoUrl,
      registeredAt: nowIso,
      selectedService: params.selectedService,
    };

    const pendingCustomerMessage =
      'Terima kasih telah mengajukan akses demo Smart Tech Digital Indonesia. Pengajuan Anda sedang ditinjau oleh tim kami. Setelah disetujui, tim kami akan menghubungi Anda melalui WhatsApp untuk memberikan kode akses demo.';

    let lead: Lead;
    let isRepeatContact = false;

    if (existingLead) {
      isRepeatContact = true;
      lead = existingLead;
      if (!Array.isArray(lead.demoAccessHistory)) {
        lead.demoAccessHistory = [];
      }
      lead.demoAccessHistory.unshift(historyEntry);
      lead.demoId = params.demo.id;
      lead.demoName = params.demo.name;
      lead.demoSlug = params.demo.slug;
      lead.demoUrl = params.demoUrl;
      lead.requestType = `Pengajuan Demo: ${params.demo.name}`;
      lead.interestSource = `${params.demo.id}: ${params.demo.name} (${params.demo.slug})`;
      lead.registrationDate = registrationDate;
      lead.registrationTime = registrationTime;
      lead.accessStatus = 'Not Granted';
      if (!lead.marketingId && resolvedMkt) {
        lead.marketingId = resolvedMkt.id;
        lead.referralCode = resolvedMkt.referralCode;
        lead.referralSource = params.referralSource || 'referral_link';
        lead.referralAttributedAt = nowIso;
        if (!lead.assignedMarketing || lead.assignedMarketing === 'Belum Ditugaskan') {
          lead.assignedMarketing = resolvedMkt.name;
        }
      }
      if (!lead.sourcePage && (params.sourcePage || params.demoUrl)) {
        lead.sourcePage = params.sourcePage || params.demoUrl;
      }
      if (!lead.company && params.businessName.trim()) {
        lead.company = params.businessName.trim();
      }
      if (!lead.industry && params.businessCategory.trim()) {
        lead.industry = params.businessCategory.trim();
      }
      if (!lead.website && params.businessWebsite?.trim()) {
        lead.website = params.businessWebsite.trim();
      }
      if (params.selectedService.trim()) {
        lead.serviceInterest = params.selectedService.trim();
      }
      lead.updatedAt = nowIso;
      lead.activities.unshift({
        id: this.generateLeadActivityId(),
        leadId: lead.id,
        activityType: 'demo',
        channel: 'Private Demo Gate',
        date: nowIso,
        user: 'Demo Access Gate',
        action: 'Pengajuan Akses Demo Baru (Menunggu Persetujuan Admin)',
        note: `Prospek terdaftar mengajukan demo "${params.demo.name}" (${registrationId}). Status: Pending Approval.${lead.referralCode ? ` Referral: ${lead.referralCode}.` : ''}`,
      });

      this.createNotification({
        type: 'demo_pending_approval',
        title: `Persetujuan Demo Dibutuhkan: ${lead.name}`,
        message: `Kontak terdaftar mengajukan demo "${params.demo.name}" (${registrationId}). Silakan tinjau & setujui melalui Demo Approval Requests.`,
        leadId: lead.id,
        leadName: lead.name,
        requestId: registrationId,
        demoId: params.demo.id,
        demoName: params.demo.name,
        whatsapp: lead.whatsapp || params.whatsapp.trim(),
        serviceInterest: params.selectedService,
        leadSource: 'Website Demo Registration',
        linkUrl: `/admin/demo-approvals?requestId=${encodeURIComponent(registrationId)}`,
      });
    } else {
      lead = this.createLead(
        {
          name: params.fullName.trim(),
          email: cleanEmail,
          whatsapp: params.whatsapp.trim(),
          company: params.businessName.trim(),
          industry: params.businessCategory.trim() || params.demo.category,
          website: params.businessWebsite?.trim() || undefined,
          serviceInterest: params.selectedService.trim(),
          requestType: `Pengajuan Demo: ${params.demo.name}`,
          description: `Pengajuan akses demo "${params.demo.name}" (${params.demo.id} · ${params.demoUrl}). Status: Pending Approval. Kebutuhan: ${params.selectedService}.`,
          source: 'Website Demo Registration',
          sourcePage: params.sourcePage || params.demoUrl,
          formType: 'private_demo_registration',
          interestSource: `${params.demo.id}: ${params.demo.name} (${params.demo.slug})`,
          landingPage: params.sourcePage || params.demoUrl,
          referrer: params.referrer || '',
          referralCode: resolvedMkt?.referralCode,
          referralSource: resolvedMkt ? (params.referralSource || 'referral_link') : undefined,
          referralAttributedAt: resolvedMkt ? nowIso : undefined,
          status: 'New Demo Request',
          consentGiven: true,
          communicationConsent: true,
          communicationConsentAt: nowIso,
          demoId: params.demo.id,
          demoName: params.demo.name,
          demoSlug: params.demo.slug,
          demoUrl: params.demoUrl,
          registrationDate,
          registrationTime,
          accessStatus: 'Not Granted',
          demoAccessHistory: [historyEntry],
        },
        'Demo Access Gate',
        { deferPersist: true }
      );

      this.createNotification({
        type: 'demo_pending_approval',
        title: `Persetujuan Demo Dibutuhkan: ${lead.name}`,
        message: `Pengajuan akses demo "${params.demo.name}" (${registrationId})${params.businessName.trim() ? ` dari ${params.businessName.trim()}` : ''} menunggu persetujuan admin.`,
        leadId: lead.id,
        leadName: lead.name,
        requestId: registrationId,
        demoId: params.demo.id,
        demoName: params.demo.name,
        whatsapp: params.whatsapp.trim(),
        serviceInterest: params.selectedService,
        leadSource: 'Website Demo Registration',
        linkUrl: `/admin/demo-approvals?requestId=${encodeURIComponent(registrationId)}`,
      });
    }

    if (lead.marketingId && lead.referralCode) {
      this.recordMarketingReferralEvent({
        marketingId: lead.marketingId,
        referralCode: lead.referralCode,
        eventType: 'demo_register',
        leadId: lead.id,
        demoSlug: params.demo.slug,
        sourcePage: params.sourcePage || params.demoUrl,
        landingPage: params.demoUrl,
        visitorKey: params.visitorKey,
      });
    }

    const registration: DemoRegistrationRecord = {
      id: registrationId,
      leadId: lead.id,
      sessionId,
      fullName: params.fullName.trim(),
      email: cleanEmail,
      whatsapp: params.whatsapp.trim(),
      businessName: params.businessName.trim(),
      businessCategory: params.businessCategory.trim() || params.demo.category,
      businessWebsite: params.businessWebsite?.trim() || undefined,
      selectedService: params.selectedService.trim(),
      customerNotes: params.customerNotes?.trim() || undefined,
      demoId: params.demo.id,
      demoName: params.demo.name,
      demoSlug: params.demo.slug,
      demoUrl: params.demoUrl,
      registrationDate,
      registrationTime,
      registeredAt: nowIso,
      approvalStatus: 'Pending Approval',
      codeStatus: 'Not Issued',
      demoDurationHours: DEMO_ACCESS_DURATION_HOURS,
      demoAccessStartedAt: undefined,
      grantedAt: undefined,
      expiresAt: undefined,
      accessStatus: 'Not Granted',
      totalAccessCount: 0,
      extensions: [],
      adminNotes: [],
      approvalHistory: [
        {
          id: `AUD-${Date.now().toString(36).toUpperCase()}`,
          timestamp: nowIso,
          actor: params.fullName.trim(),
          action: 'Submitted',
          note: `Pengajuan akses demo "${params.demo.name}" dikirim. Menunggu persetujuan admin.`,
        },
      ],
      customerNotification: {
        status: 'recorded_in_system',
        channel: 'system',
        type: 'pending_approval',
        message: pendingCustomerMessage,
        updatedAt: nowIso,
      },
      salesPic: lead.assignedMarketing || 'Belum Ditugaskan',
      marketingStatus: 'Baru Masuk',
      marketingAssignmentHistory: [],
      marketingFollowUpNotes: [],
      pipelineStatus: isRepeatContact
        ? this.normalizePipelineStatus(lead.status)
        : 'New Demo Request',
      leadSource: 'Website Demo Registration',
      consentStatus: 'Consented',
      isRepeatContact,
    };

    this.data.demoRegistrations!.unshift(registration);

    // Track registration submission ONLY (demo_access_granted fires ONLY when admin approves!)
    this.recordDemoAnalyticsEvent({
      eventType: 'registration_completed',
      demoId: params.demo.id,
      demoSlug: params.demo.slug,
      visitorKey: params.visitorKey,
      leadId: lead.id,
    });

    this.saveData();
    const cleanRefSubmitted = String(params.referralCode || '').trim();
    const referralStatus: 'valid' | 'invalid' | 'none' = !cleanRefSubmitted
      ? 'none'
      : resolvedMkt
        ? 'valid'
        : 'invalid';
    return {
      lead,
      registration,
      isRepeatContact,
      referralStatus,
      referralMarketingName: resolvedMkt?.name,
    };
  }

  public getDemoLeadsData(filters?: {
    demoId?: string;
    dateFrom?: string;
    dateTo?: string;
    businessCategory?: string;
    selectedService?: string;
    salesPic?: string;
    approvalStatus?: string;
    accessStatus?: string;
    status?: string;
    marketingStatus?: string;
    assignedMarketingId?: string;
    assignedMarketingEmail?: string;
    search?: string;
    page?: number;
    limit?: number;
    compact?: boolean;
    preferredOrigin?: string;
  }, nowMsOverride?: number): {
    registrations: Array<
      DemoRegistrationRecord & {
        remainingMs: number;
        leadStatus: LeadStatus;
        notesCount: number;
        totalDemosAccessed: number;
        leadNotes: LeadNote[];
        leadActivities: LeadActivity[];
      }
    >;
    analytics: DemoLeadsAnalyticsSummary;
    filterOptions: {
      demos: Array<{ id: string; name: string; slug: string }>;
      categories: string[];
      services: string[];
      salesPics: string[];
    };
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasMore: boolean;
    };
  } {
    const nowMs = typeof nowMsOverride === 'number' ? nowMsOverride : Date.now();
    this.syncDemoExpirationNotifications(nowMs);
    const allRegs = this.data.demoRegistrations!;
    const allEvents = this.data.demoAnalyticsEvents!;
    const ownerCodes = this.data.ownerDemoCodes || [];

    const leadById = new Map<string, Lead>();
    for (const l of this.data.leads || []) {
      leadById.set(l.id, l);
    }

    // O(M) pre-index of ownerDemoCodes so per-registration lookup is O(1) instead of O(N*M)
    const codeById = new Map<string, OwnerDemoCodeRecord>();
    const codeByUpper = new Map<string, OwnerDemoCodeRecord>();
    const activeCodeByReqId = new Map<string, OwnerDemoCodeRecord>();
    const anyCodeByReqId = new Map<string, OwnerDemoCodeRecord>();
    for (const c of ownerCodes) {
      if (c.id && !codeById.has(c.id)) codeById.set(c.id, c);
      const upper = String(c.code || '').trim().toUpperCase();
      if (upper && !codeByUpper.has(upper)) codeByUpper.set(upper, c);
      if (c.demoRequestId) {
        if (!anyCodeByReqId.has(c.demoRequestId)) {
          anyCodeByReqId.set(c.demoRequestId, c);
        }
        if (c.status === 'ACTIVE' && !activeCodeByReqId.has(c.demoRequestId)) {
          const exp = c.expiresAt ? Date.parse(c.expiresAt) : NaN;
          if (!Number.isFinite(exp) || nowMs <= exp) {
            activeCodeByReqId.set(c.demoRequestId, c);
          }
        }
      }
    }

    const resolveQuickIndexed = (reg: DemoRegistrationRecord, approvalStatus?: DemoApprovalStatus) => {
      if (approvalStatus === 'Pending Approval' && !reg.activeQuickCode) {
        return { code: undefined, codeId: undefined, createdAt: undefined, expiresAt: undefined, status: undefined };
      }
      const matched =
        (reg.activeQuickCodeId ? codeById.get(reg.activeQuickCodeId) : undefined) ||
        (reg.activeQuickCode
          ? codeByUpper.get(String(reg.activeQuickCode || '').trim().toUpperCase())
          : undefined) ||
        (approvalStatus === 'Pending Approval'
          ? undefined
          : activeCodeByReqId.get(reg.id) || anyCodeByReqId.get(reg.id));

      const code = matched?.code || reg.activeQuickCode;
      const codeId = matched?.id || reg.activeQuickCodeId;
      const createdAt = matched?.createdAt || reg.activeQuickCodeCreatedAt;
      const expiresAt = matched?.expiresAt || reg.activeQuickCodeExpiresAt;

      if (!code) {
        return { code: undefined, codeId: undefined, createdAt: undefined, expiresAt: undefined, status: undefined };
      }

      const expMs = expiresAt ? Date.parse(expiresAt) : NaN;
      const isExpiredByTime = Number.isFinite(expMs) && nowMs > expMs;
      const rawStatus: QuickDemoCodeDisplayStatus =
        matched?.status || reg.activeQuickCodeStatus || 'ACTIVE';
      const status: QuickDemoCodeDisplayStatus =
        rawStatus === 'ACTIVE' && isExpiredByTime ? 'EXPIRED' : rawStatus;

      return { code, codeId, createdAt, expiresAt, status };
    };

    const isCompact = Boolean(filters?.compact);

    const enriched = allRegs.map((reg) => {
      const lead = leadById.get(reg.leadId);
      const evalRes = this.evaluateDemoGrantStatus(reg, nowMs);
      const pipelineStatus =
        reg.pipelineStatus ||
        (evalRes.approvalStatus === 'Approved'
          ? this.normalizePipelineStatus(lead?.status)
          : 'New Demo Request');
      const quick = resolveQuickIndexed(reg, evalRes.approvalStatus);
      const resolvedDemoUrl = this.resolveDemoProductAccessUrl({
        demoId: reg.demoId,
        demoSlug: reg.demoSlug,
        preferredOrigin: filters?.preferredOrigin,
      });
      return {
        ...reg,
        resolvedDemoUrl: resolvedDemoUrl.valid ? resolvedDemoUrl.url : '',
        resolvedApkUrl: resolvedDemoUrl.valid ? resolvedDemoUrl.demo?.apkUrl || '' : '',
        demoUrlConfigured: resolvedDemoUrl.valid,
        demoUrlWarning: resolvedDemoUrl.valid ? undefined : resolvedDemoUrl.error,
        approvalStatus: evalRes.approvalStatus,
        codeStatus: evalRes.codeStatus,
        codeRemainingMs: evalRes.codeRemainingMs,
        demoAccessStartedAt: evalRes.demoAccessStartedAt,
        grantedAt: evalRes.grantedAt,
        expiresAt: evalRes.expiresAt,
        accessStatus: evalRes.accessStatus,
        remainingMs: evalRes.remainingMs,
        activeQuickCode: quick.code,
        activeQuickCodeId: quick.codeId,
        activeQuickCodeCreatedAt: quick.createdAt,
        activeQuickCodeExpiresAt: quick.expiresAt,
        activeQuickCodeStatus: quick.status,
        salesPic: reg.assignedMarketingName || reg.salesPic || lead?.assignedMarketing || 'Belum Ditugaskan',
        marketingStatus: this.resolveDemoMarketingStatus(reg),
        pipelineStatus,
        leadStatus: (lead?.status || pipelineStatus) as LeadStatus,
        notesCount: (lead?.notes?.length || 0) + (reg.adminNotes?.length || 0),
        totalDemosAccessed: lead?.demoAccessHistory?.length || 1,
        leadNotes: isCompact ? [] : (lead?.notes || []),
        leadActivities: isCompact ? [] : (lead?.activities || []).slice(0, 15),
      };
    });

    // Apply all filters
    const filtered = enriched.filter((item) => {
      if (filters?.demoId && filters.demoId !== 'all') {
        if (item.demoId !== filters.demoId && item.demoSlug !== filters.demoId) {
          return false;
        }
      }
      if (filters?.dateFrom && item.registrationDate < filters.dateFrom) {
        return false;
      }
      if (filters?.dateTo && item.registrationDate > filters.dateTo) {
        return false;
      }
      if (
        filters?.businessCategory &&
        filters.businessCategory !== 'all' &&
        item.businessCategory.toLowerCase() !== filters.businessCategory.toLowerCase()
      ) {
        return false;
      }
      if (
        filters?.selectedService &&
        filters.selectedService !== 'all' &&
        item.selectedService.toLowerCase() !== filters.selectedService.toLowerCase()
      ) {
        return false;
      }
      if (
        filters?.salesPic &&
        filters.salesPic !== 'all' &&
        (item.salesPic || '').toLowerCase() !== filters.salesPic.toLowerCase()
      ) {
        return false;
      }
      if (
        filters?.approvalStatus &&
        filters.approvalStatus !== 'all' &&
        item.approvalStatus.toLowerCase() !== filters.approvalStatus.toLowerCase()
      ) {
        return false;
      }
      if (
        filters?.accessStatus &&
        filters.accessStatus !== 'all' &&
        item.accessStatus.toLowerCase() !== filters.accessStatus.toLowerCase()
      ) {
        return false;
      }
      if (
        filters?.assignedMarketingId ||
        filters?.assignedMarketingEmail
      ) {
        const matchesAssigned = this.isDemoRequestAssignedToMarketing(item, {
          userId: filters.assignedMarketingId,
          email: filters.assignedMarketingEmail,
        });
        if (!matchesAssigned) return false;
      }
      if (filters?.marketingStatus && filters.marketingStatus !== 'all') {
        if (
          this.resolveDemoMarketingStatus(item).toLowerCase() !==
          filters.marketingStatus.toLowerCase()
        ) {
          return false;
        }
      }
      if (filters?.status && filters.status !== 'all') {
        const target = filters.status.toLowerCase();
        if (
          item.pipelineStatus.toLowerCase() !== target &&
          item.leadStatus.toLowerCase() !== target &&
          this.resolveDemoMarketingStatus(item).toLowerCase() !== target
        ) {
          return false;
        }
      }
      if (filters?.search && filters.search.trim()) {
        const q = filters.search.trim().toLowerCase();
        const hay = [
          item.id,
          item.fullName,
          item.email,
          item.whatsapp,
          item.businessName,
          item.demoName,
          item.demoSlug,
          item.leadId,
          item.salesPic || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // KPI Summary Analytics Calculation (Approval + Access + Sales Pipeline)
    const uniqueVisitorKeys = new Set(
      allEvents
        .filter((e) => e.eventType === 'link_opened' || e.eventType === 'registration_viewed')
        .map((e) => e.visitorKey)
    );
    const totalRegistrations = enriched.length;
    const totalDemoRequests = enriched.length;
    const uniqueLeadIds = new Set(enriched.map((r) => r.leadId));
    const totalUniqueLeads = uniqueLeadIds.size;
    const totalDemoVisitors = Math.max(uniqueVisitorKeys.size, totalRegistrations);

    const pendingApprovalCount = enriched.filter(
      (r) => r.approvalStatus === 'Pending Approval'
    ).length;
    const underReviewCount = enriched.filter(
      (r) => r.approvalStatus === 'Under Review'
    ).length;
    const approvedRequestsCount = enriched.filter(
      (r) => r.approvalStatus === 'Approved'
    ).length;
    const rejectedRequestsCount = enriched.filter(
      (r) => r.approvalStatus === 'Rejected'
    ).length;

    const activeDemoAccess = enriched.filter(
      (r) =>
        r.approvalStatus === 'Approved' &&
        (r.accessStatus === 'Active' ||
          r.accessStatus === 'Extended' ||
          r.accessStatus === 'Expiring Soon')
    ).length;
    const expiringWithin24Hours = enriched.filter(
      (r) => r.approvalStatus === 'Approved' && r.accessStatus === 'Expiring Soon'
    ).length;
    const expiredDemoAccess = enriched.filter(
      (r) => r.approvalStatus === 'Approved' && r.accessStatus === 'Expired'
    ).length;
    const revokedDemoAccess = enriched.filter(
      (r) => r.approvalStatus === 'Approved' && r.accessStatus === 'Revoked'
    ).length;
    const totalDemoViewed = enriched.filter(
      (r) => r.approvalStatus === 'Approved' && (r.totalAccessCount || 0) > 0
    ).length;

    const followUpRequired = enriched.filter(
      (r) =>
        r.pipelineStatus === 'Follow-up Required' ||
        ((r.accessStatus === 'Expiring Soon' || r.accessStatus === 'Expired') &&
          ['New Demo Request', 'Demo Access Granted', 'Demo Viewed'].includes(r.pipelineStatus))
    ).length;

    const contactedStages = new Set<DemoSalesPipelineStatus>([
      'Contacted',
      'Interested',
      'Qualified',
      'Proposal Sent',
      'Negotiation',
      'Converted / Won',
    ]);
    const interestedStages = new Set<DemoSalesPipelineStatus>([
      'Interested',
      'Qualified',
      'Proposal Sent',
      'Negotiation',
      'Converted / Won',
    ]);
    const proposalStages = new Set<DemoSalesPipelineStatus>([
      'Proposal Sent',
      'Negotiation',
      'Converted / Won',
    ]);

    const leadsContacted = enriched.filter((r) => contactedStages.has(r.pipelineStatus)).length;
    const interestedLeads = enriched.filter((r) => interestedStages.has(r.pipelineStatus)).length;
    const proposalsSent = enriched.filter((r) => proposalStages.has(r.pipelineStatus)).length;
    const convertedClients = enriched.filter(
      (r) => r.pipelineStatus === 'Converted / Won'
    ).length;

    const conversionRate =
      totalDemoRequests > 0
        ? Number(((convertedClients / totalDemoRequests) * 100).toFixed(1))
        : 0;

    // Per-demo performance stats
    const demoStatMap = new Map<
      string,
      {
        demoId: string;
        demoName: string;
        demoSlug: string;
        visitorsSet: Set<string>;
        registrations: number;
        viewedCount: number;
        activeCount: number;
        expiredCount: number;
        convertedCount: number;
      }
    >();

    for (const demo of this.data.demoRegistry!) {
      demoStatMap.set(demo.id, {
        demoId: demo.id,
        demoName: demo.name,
        demoSlug: demo.slug,
        visitorsSet: new Set<string>(),
        registrations: 0,
        viewedCount: 0,
        activeCount: 0,
        expiredCount: 0,
        convertedCount: 0,
      });
    }

    for (const ev of allEvents) {
      if (ev.eventType === 'link_opened' || ev.eventType === 'registration_viewed') {
        const entry = demoStatMap.get(ev.demoId);
        if (entry) entry.visitorsSet.add(ev.visitorKey);
      }
    }

    for (const reg of enriched) {
      let entry = demoStatMap.get(reg.demoId);
      if (!entry) {
        entry = {
          demoId: reg.demoId,
          demoName: reg.demoName,
          demoSlug: reg.demoSlug,
          visitorsSet: new Set<string>(),
          registrations: 0,
          viewedCount: 0,
          activeCount: 0,
          expiredCount: 0,
          convertedCount: 0,
        };
        demoStatMap.set(reg.demoId, entry);
      }
      entry.registrations += 1;
      if ((reg.totalAccessCount || 0) > 0) entry.viewedCount += 1;
      if (
        reg.accessStatus === 'Active' ||
        reg.accessStatus === 'Extended' ||
        reg.accessStatus === 'Expiring Soon'
      ) {
        entry.activeCount += 1;
      }
      if (reg.accessStatus === 'Expired') entry.expiredCount += 1;
      if (reg.pipelineStatus === 'Converted / Won') entry.convertedCount += 1;
    }

    const registrationsByDemo = Array.from(demoStatMap.values())
      .map((item) => {
        const visitors = Math.max(item.visitorsSet.size, item.registrations);
        return {
          demoId: item.demoId,
          demoName: item.demoName,
          demoSlug: item.demoSlug,
          visitors,
          registrations: item.registrations,
          viewedCount: item.viewedCount,
          activeCount: item.activeCount,
          expiredCount: item.expiredCount,
          convertedCount: item.convertedCount,
          conversionRate:
            item.registrations > 0
              ? Number(((item.convertedCount / item.registrations) * 100).toFixed(1))
              : 0,
        };
      })
      .sort(
        (a, b) =>
          b.convertedCount - a.convertedCount ||
          b.registrations - a.registrations ||
          b.visitors - a.visitors
      );

    const topDemoCandidate = registrationsByDemo.find((d) => d.registrations > 0) || null;
    const topDemo = topDemoCandidate
      ? {
          demoId: topDemoCandidate.demoId,
          demoName: topDemoCandidate.demoName,
          demoSlug: topDemoCandidate.demoSlug,
          registrations: topDemoCandidate.registrations,
        }
      : null;

    // Registrations by date (last 14 active dates)
    const dateMap = new Map<string, { registrations: number; visitorsSet: Set<string> }>();
    for (const ev of allEvents) {
      if (ev.eventType === 'link_opened' || ev.eventType === 'registration_viewed') {
        const cur = dateMap.get(ev.date) || { registrations: 0, visitorsSet: new Set() };
        cur.visitorsSet.add(ev.visitorKey);
        dateMap.set(ev.date, cur);
      }
    }
    for (const reg of enriched) {
      const cur = dateMap.get(reg.registrationDate) || {
        registrations: 0,
        visitorsSet: new Set(),
      };
      cur.registrations += 1;
      dateMap.set(reg.registrationDate, cur);
    }

    const registrationsByDate = Array.from(dateMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, stats]) => ({
        date,
        registrations: stats.registrations,
        visitors: Math.max(stats.visitorsSet.size, stats.registrations),
      }));

    const eventCounts: Record<DemoAnalyticsEventType, number> = {
      link_opened: 0,
      registration_viewed: 0,
      registration_completed: 0,
      demo_access_granted: 0,
      demo_access_rejected: 0,
      demo_accessed: 0,
    };
    for (const ev of allEvents) {
      if (ev.eventType in eventCounts) {
        eventCounts[ev.eventType] += 1;
      }
    }

    const categories = Array.from(
      new Set(enriched.map((r) => r.businessCategory).filter(Boolean))
    ).sort();
    const services = Array.from(
      new Set(enriched.map((r) => r.selectedService).filter(Boolean))
    ).sort();
    const salesPics = Array.from(
      new Set([
        'Tim Sales Smart Tech',
        'Raka Pratama (Account Executive)',
        'Nadia Kusuma (Sales Consultant)',
        'Aditya Pratama (Technical Lead)',
        ...enriched.map((r) => r.salesPic || '').filter(Boolean),
      ])
    ).sort();

    const total = filtered.length;
    const hasPagination =
      (typeof filters?.page === 'number' && Number.isFinite(filters.page)) ||
      (typeof filters?.limit === 'number' && Number.isFinite(filters.limit));
    const safeLimit = hasPagination
      ? Math.min(100, Math.max(1, Math.floor(filters?.limit || 25)))
      : Math.max(total, 1);
    const totalPages = hasPagination ? Math.max(1, Math.ceil(total / safeLimit)) : 1;
    const safePage = hasPagination
      ? Math.min(totalPages, Math.max(1, Math.floor(filters?.page || 1)))
      : 1;
    const pagedRegistrations = hasPagination
      ? filtered.slice((safePage - 1) * safeLimit, safePage * safeLimit)
      : filtered;

    return {
      registrations: pagedRegistrations,
      analytics: {
        totalDemoVisitors,
        totalRegistrations,
        totalDemoRequests,
        totalUniqueLeads,
        pendingApprovalCount,
        underReviewCount,
        approvedRequestsCount,
        rejectedRequestsCount,
        activeDemoAccess,
        expiringWithin24Hours,
        expiredDemoAccess,
        revokedDemoAccess,
        totalDemoViewed,
        followUpRequired,
        leadsContacted,
        interestedLeads,
        proposalsSent,
        convertedClients,
        conversionRate,
        topDemo,
        registrationsByDemo,
        registrationsByDate,
        eventCounts,
      },
      filterOptions: {
        demos: this.data.demoRegistry!.map((d) => ({
          id: d.id,
          name: d.name,
          slug: d.slug,
        })),
        categories,
        services,
        salesPics,
      },
      pagination: {
        page: safePage,
        limit: hasPagination ? safeLimit : total,
        total,
        totalPages,
        hasMore: hasPagination ? safePage < totalPages : false,
      },
    };
  }

  public createDataDeletionRequest(params: {
    email: string;
    whatsapp?: string;
    reason?: string;
  }): DataDeletionRequest {
    this.ensureDemoCollections();
    const now = new Date().toISOString();
    const reqItem: DataDeletionRequest = {
      id: `DEL-${Date.now().toString(36).toUpperCase()}`,
      email: params.email.trim().toLowerCase(),
      whatsapp: params.whatsapp?.trim() || undefined,
      reason: params.reason?.trim() || undefined,
      status: 'Pending Review',
      requestedAt: now,
    };
    this.data.dataDeletionRequests!.unshift(reqItem);
    this.createNotification({
      type: 'system',
      title: `Permintaan Hapus Data (${reqItem.id})`,
      message: `Permintaan penghapusan data pribadi diterima untuk ${reqItem.email}.`,
    });
    this.logActivity(
      'Public Privacy Portal',
      'Lead',
      'Permintaan Penghapusan Data',
      `${reqItem.id} — ${reqItem.email}`
    );
    this.saveData();
    return reqItem;
  }

  // ==========================================================================
  // MARKETING REFERRAL & 10% COMMISSION MANAGEMENT ENGINE
  // ==========================================================================
  private ensureMarketingCollections(target: AdminStoreData = this.data): boolean {
    let changed = false;
    if (!Array.isArray(target.marketingAccounts)) {
      target.marketingAccounts = [];
      changed = true;
    }
    if (!Array.isArray(target.marketingSessions)) {
      target.marketingSessions = [];
      changed = true;
    }
    if (!Array.isArray(target.marketingReferrals)) {
      target.marketingReferrals = [];
      changed = true;
    }
    if (!Array.isArray(target.marketingCommissions)) {
      target.marketingCommissions = [];
      changed = true;
    }
    if (!Array.isArray(target.marketingCommissionPayments)) {
      target.marketingCommissionPayments = [];
      changed = true;
    }
    if (!target.referralSettings || typeof target.referralSettings !== 'object') {
      target.referralSettings = {
        defaultCommissionRate: 10,
        attributionWindowDays: 30,
        allowManualReferralCode: true,
        updatedAt: new Date().toISOString(),
        updatedBy: 'System',
      };
      changed = true;
    }
    return changed;
  }

  public getPublicReferralBaseUrl(): string {
    const envOrigin = (process.env.PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
    if (envOrigin) return envOrigin;
    const raw = (this.data.settings?.websiteUrl || '').trim().replace(/\/+$/, '');
    if (!raw || raw === 'https://smarttech.id' || raw === 'http://smarttech.id') {
      return 'https://www.smarttechindo.com';
    }
    return raw;
  }

  public sanitizeMarketingAccount(account: MarketingAccount): MarketingAccountPublic {
    const baseUrl = this.getPublicReferralBaseUrl();
    return {
      id: account.id,
      name: account.name,
      email: account.email,
      whatsapp: account.whatsapp,
      referralCode: account.referralCode,
      referralLink: `${baseUrl}/?ref=${encodeURIComponent(account.referralCode)}`,
      status: account.status,
      notes: account.notes,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt,
    };
  }

  private hashMarketingSecret(password: string, salt?: string): { salt: string; hash: string } {
    const usedSalt = salt || crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
    return { salt: usedSalt, hash: derived };
  }

  private verifyMarketingSecret(password: string, salt: string, expectedHash: string): boolean {
    if (!password || !salt || !expectedHash) return false;
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    const bufA = Buffer.from(derived, 'hex');
    const bufB = Buffer.from(expectedHash, 'hex');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  }

  public generateUniqueReferralCode(name: string, excludeId?: string): string {
    this.ensureMarketingCollections();
    const usedCodes = new Set(
      this.data.marketingAccounts!
        .filter((m) => m.id !== excludeId)
        .map((m) => m.referralCode.trim().toUpperCase())
    );
    const firstWord = (name || 'MKT')
      .trim()
      .split(/\s+/)[0]
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 10) || 'MKT';
    const baseCode = `${firstWord}10`;
    if (!usedCodes.has(baseCode)) {
      return baseCode;
    }
    let suffix = 2;
    while (usedCodes.has(`${baseCode}${suffix}`)) {
      suffix += 1;
    }
    return `${baseCode}${suffix}`;
  }

  private normalizeReferralCodeInput(rawCode: string): string {
    return rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }

  public resolveEntityAttribution(input: {
    marketingId?: string;
    referralCode?: string;
    referralSource?: ReferralAttributionSource;
    referralAttributedAt?: string;
  }): {
    marketingId: string;
    referralCode: string;
    referralSource: ReferralAttributionSource;
    referralAttributedAt: string;
  } | null {
    this.ensureMarketingCollections();
    const now = new Date().toISOString();
    if (input.marketingId) {
      const mkt = this.getMarketingAccountById(input.marketingId);
      if (mkt) {
        return {
          marketingId: mkt.id,
          referralCode: mkt.referralCode,
          referralSource: input.referralSource || 'referral_link',
          referralAttributedAt: input.referralAttributedAt || now,
        };
      }
    }
    if (input.referralCode && input.referralCode.trim()) {
      const mkt = this.resolveMarketingByReferralCode(input.referralCode, true);
      if (mkt) {
        return {
          marketingId: mkt.id,
          referralCode: mkt.referralCode,
          referralSource: input.referralSource || 'referral_link',
          referralAttributedAt: input.referralAttributedAt || now,
        };
      }
    }
    return null;
  }

  public getAllMarketingAccounts(): MarketingAccountPublic[] {
    this.ensureMarketingCollections();
    return this.data.marketingAccounts!.map((a) => this.sanitizeMarketingAccount(a));
  }

  public getMarketingAccountById(id: string): MarketingAccount | undefined {
    this.ensureMarketingCollections();
    return this.data.marketingAccounts!.find((a) => a.id === id);
  }

  public resolveMarketingByReferralCode(code: string, activeOnly = true): MarketingAccount | undefined {
    this.ensureMarketingCollections();
    const normalized = this.normalizeReferralCodeInput(code || '');
    if (!normalized) return undefined;
    return this.data.marketingAccounts!.find(
      (a) =>
        a.referralCode.trim().toUpperCase() === normalized &&
        (!activeOnly || a.status === 'active')
    );
  }

  public createMarketingAccount(
    payload: {
      name: string;
      email: string;
      whatsapp?: string;
      referralCode?: string;
      password: string;
      status?: MarketingAccountStatus;
      notes?: string;
    },
    actor = 'Admin'
  ): MarketingAccountPublic {
    this.ensureMarketingCollections();
    const cleanName = (payload.name || '').trim();
    const cleanEmail = (payload.email || '').trim().toLowerCase();
    const cleanPassword = payload.password || '';

    if (!cleanName || !cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Nama dan email marketing yang valid wajib diisi.');
    }
    if (cleanPassword.length < 6) {
      throw new Error('Password akun marketing minimal 6 karakter.');
    }
    if (this.data.marketingAccounts!.some((a) => a.email.toLowerCase() === cleanEmail)) {
      throw new Error(`Email ${cleanEmail} sudah terdaftar pada akun marketing lain.`);
    }

    let referralCode: string;
    if (payload.referralCode && payload.referralCode.trim()) {
      referralCode = this.normalizeReferralCodeInput(payload.referralCode);
      if (referralCode.length < 3 || referralCode.length > 24) {
        throw new Error('Kode referral harus terdiri dari 3–24 karakter alfanumerik.');
      }
      if (
        this.data.marketingAccounts!.some(
          (a) => a.referralCode.trim().toUpperCase() === referralCode
        )
      ) {
        throw new Error(`Kode referral "${referralCode}" sudah digunakan oleh marketing lain.`);
      }
    } else {
      referralCode = this.generateUniqueReferralCode(cleanName);
    }

    const existingNums = this.data.marketingAccounts!.map((a) => {
      const m = a.id.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    });
    const nextNum = Math.max(this.data.marketingAccounts!.length, ...existingNums) + 1;
    const id = `MKT-${String(nextNum).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const { salt, hash } = this.hashMarketingSecret(cleanPassword);

    const account: MarketingAccount = {
      id,
      name: cleanName,
      email: cleanEmail,
      whatsapp: (payload.whatsapp || '').trim(),
      referralCode,
      status: payload.status === 'inactive' ? 'inactive' : 'active',
      passwordHash: hash,
      passwordSalt: salt,
      notes: payload.notes?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };

    this.data.marketingAccounts!.unshift(account);
    this.logActivity(
      actor,
      'Marketing',
      'Tambah Akun Marketing',
      `${account.id} - ${account.name} (Kode: ${account.referralCode})`
    );
    this.saveData();
    return this.sanitizeMarketingAccount(account);
  }

  public updateMarketingAccount(
    id: string,
    payload: {
      name?: string;
      email?: string;
      whatsapp?: string;
      referralCode?: string;
      password?: string;
      status?: MarketingAccountStatus;
      notes?: string;
    },
    actor = 'Admin'
  ): MarketingAccountPublic | null {
    this.ensureMarketingCollections();
    const account = this.getMarketingAccountById(id);
    if (!account) return null;

    if (payload.email !== undefined) {
      const cleanEmail = payload.email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Email marketing tidak valid.');
      }
      if (
        this.data.marketingAccounts!.some(
          (a) => a.id !== id && a.email.toLowerCase() === cleanEmail
        )
      ) {
        throw new Error(`Email ${cleanEmail} sudah digunakan akun marketing lain.`);
      }
      account.email = cleanEmail;
    }

    if (payload.referralCode !== undefined && payload.referralCode.trim()) {
      const cleanCode = this.normalizeReferralCodeInput(payload.referralCode);
      if (cleanCode.length < 3 || cleanCode.length > 24) {
        throw new Error('Kode referral harus terdiri dari 3–24 karakter alfanumerik.');
      }
      if (
        this.data.marketingAccounts!.some(
          (a) => a.id !== id && a.referralCode.trim().toUpperCase() === cleanCode
        )
      ) {
        throw new Error(`Kode referral "${cleanCode}" sudah digunakan oleh marketing lain.`);
      }
      account.referralCode = cleanCode;
    }

    if (payload.name !== undefined && payload.name.trim()) {
      account.name = payload.name.trim();
    }
    if (payload.whatsapp !== undefined) {
      account.whatsapp = payload.whatsapp.trim();
    }
    if (payload.status === 'active' || payload.status === 'inactive') {
      account.status = payload.status;
      if (payload.status === 'inactive') {
        const nowIso = new Date().toISOString();
        for (const sess of this.data.marketingSessions || []) {
          if (sess.marketingId === id && !sess.revokedAt) {
            sess.revokedAt = nowIso;
          }
        }
      }
    }
    if (payload.notes !== undefined) {
      account.notes = payload.notes.trim() || undefined;
    }
    if (payload.password && payload.password.trim()) {
      if (payload.password.trim().length < 6) {
        throw new Error('Password baru minimal 6 karakter.');
      }
      const { salt, hash } = this.hashMarketingSecret(payload.password.trim());
      account.passwordSalt = salt;
      account.passwordHash = hash;
    }

    account.updatedAt = new Date().toISOString();
    this.logActivity(
      actor,
      'Marketing',
      'Update Akun Marketing',
      `${account.id} (${account.name}) • Status: ${account.status} • Kode: ${account.referralCode}`
    );
    this.saveData();
    return this.sanitizeMarketingAccount(account);
  }

  public authenticateMarketingUser(
    email: string,
    password: string
  ): { success: boolean; account?: MarketingAccountPublic; error?: string; code?: string } {
    this.ensureMarketingCollections();
    const cleanEmail = (email || '').trim().toLowerCase();
    const rawPass = password || '';
    if (!cleanEmail || !rawPass) {
      return { success: false, code: 'VALIDATION_ERROR', error: 'Email dan password wajib diisi.' };
    }
    const account = this.data.marketingAccounts!.find(
      (a) => a.email.trim().toLowerCase() === cleanEmail
    );
    if (!account || !this.verifyMarketingSecret(rawPass, account.passwordSalt, account.passwordHash)) {
      return {
        success: false,
        code: 'INVALID_CREDENTIALS',
        error: 'Email atau password marketing tidak sesuai.',
      };
    }
    if (account.status !== 'active') {
      return {
        success: false,
        code: 'MARKETING_ACCOUNT_INACTIVE',
        error: 'Akun marketing Anda sedang dinonaktifkan. Hubungi Administrator.',
      };
    }
    return { success: true, account: this.sanitizeMarketingAccount(account) };
  }

  public upsertMarketingSession(session: StoredMarketingSession): void {
    this.ensureMarketingCollections();
    const now = Date.now();
    const filtered = this.data.marketingSessions!.filter((s) => {
      if (s.id === session.id || s.tokenHash === session.tokenHash) return false;
      const exp = Date.parse(s.expiresAt);
      return Number.isFinite(exp) && exp > now - 24 * 60 * 60 * 1000;
    });
    this.data.marketingSessions = [session, ...filtered].slice(0, 200);
    this.saveData(undefined, { skipNormalizedSync: true });
  }

  public findMarketingSessionByTokenHash(tokenHash: string): StoredMarketingSession | null {
    this.ensureMarketingCollections();
    return this.data.marketingSessions!.find((s) => s.tokenHash === tokenHash) || null;
  }

  public revokeMarketingSessionByTokenHash(tokenHash: string): void {
    this.ensureMarketingCollections();
    const target = this.data.marketingSessions!.find((s) => s.tokenHash === tokenHash);
    if (target && !target.revokedAt) {
      target.revokedAt = new Date().toISOString();
      this.saveData(undefined, { skipNormalizedSync: true });
    }
  }

  // ==========================================================================
  // REFERRAL TRACKING & SETTINGS
  // ==========================================================================
  public getReferralSettings(): ReferralSettings {
    this.ensureMarketingCollections();
    return this.data.referralSettings!;
  }

  public updateReferralSettings(
    payload: Partial<ReferralSettings>,
    actor = 'Admin'
  ): ReferralSettings {
    this.ensureMarketingCollections();
    const current = this.data.referralSettings!;
    let nextRate = current.defaultCommissionRate;
    if (payload.defaultCommissionRate !== undefined) {
      const parsedRate = Number(payload.defaultCommissionRate);
      if (!Number.isFinite(parsedRate) || parsedRate < 0 || parsedRate > 100) {
        throw new Error('Persentase komisi harus berada di antara 0% hingga 100%.');
      }
      nextRate = Number(parsedRate.toFixed(2));
    }
    let nextWindow = current.attributionWindowDays;
    if (payload.attributionWindowDays !== undefined) {
      const parsedDays = Math.round(Number(payload.attributionWindowDays));
      if (!Number.isFinite(parsedDays) || parsedDays < 1 || parsedDays > 365) {
        throw new Error('Durasi atribusi referral harus di antara 1 hingga 365 hari.');
      }
      nextWindow = parsedDays;
    }

    const updated: ReferralSettings = {
      defaultCommissionRate: nextRate,
      attributionWindowDays: nextWindow,
      allowManualReferralCode:
        payload.allowManualReferralCode !== undefined
          ? Boolean(payload.allowManualReferralCode)
          : current.allowManualReferralCode,
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
    };

    this.data.referralSettings = updated;
    this.logActivity(
      actor,
      'Marketing',
      'Update Pengaturan Referral',
      `Komisi default: ${updated.defaultCommissionRate}% • Atribusi: ${updated.attributionWindowDays} hari`
    );
    this.saveData();
    return updated;
  }

  public recordMarketingReferralEvent(params: {
    marketingId: string;
    referralCode: string;
    eventType: MarketingReferralEventType;
    leadId?: string;
    demoSlug?: string;
    sourcePage?: string;
    landingPage?: string;
    visitorKey?: string;
  }): MarketingReferralEvent {
    this.ensureMarketingCollections();
    const evt: MarketingReferralEvent = {
      id: `REVT-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      marketingId: params.marketingId,
      referralCode: params.referralCode,
      eventType: params.eventType,
      leadId: params.leadId,
      demoSlug: params.demoSlug,
      sourcePage: params.sourcePage,
      landingPage: params.landingPage,
      visitorKey: params.visitorKey,
      createdAt: new Date().toISOString(),
    };
    this.data.marketingReferrals!.unshift(evt);
    if (this.data.marketingReferrals!.length > 2000) {
      this.data.marketingReferrals = this.data.marketingReferrals!.slice(0, 2000);
    }
    return evt;
  }

  public trackReferralClick(params: {
    referralCode: string;
    sourcePage?: string;
    landingPage?: string;
    visitorKey?: string;
  }): { tracked: boolean; marketingName?: string; referralCode?: string } {
    const account = this.resolveMarketingByReferralCode(params.referralCode, true);
    if (!account) {
      return { tracked: false };
    }
    const cleanVisitor = (params.visitorKey || '').trim();
    if (cleanVisitor) {
      const sixHoursAgo = Date.now() - 6 * 60 * 60 * 1000;
      const duplicateRecent = this.data.marketingReferrals!.some(
        (ev) =>
          ev.eventType === 'click' &&
          ev.marketingId === account.id &&
          ev.visitorKey === cleanVisitor &&
          Date.parse(ev.createdAt) >= sixHoursAgo
      );
      if (duplicateRecent) {
        return {
          tracked: true,
          marketingName: account.name,
          referralCode: account.referralCode,
        };
      }
    }

    this.recordMarketingReferralEvent({
      marketingId: account.id,
      referralCode: account.referralCode,
      eventType: 'click',
      sourcePage: params.sourcePage,
      landingPage: params.landingPage,
      visitorKey: cleanVisitor || undefined,
    });
    this.saveData();
    return {
      tracked: true,
      marketingName: account.name,
      referralCode: account.referralCode,
    };
  }

  // ==========================================================================
  // SERVER-AUTHORITATIVE 10% COMMISSION ENGINE
  // ==========================================================================
  private resolveAttributionForCommission(params: {
    invoiceId?: string;
    projectId?: string;
    clientId?: string;
    leadId?: string;
    orderCustomerEmail?: string;
    explicitReferralCode?: string;
  }): {
    marketingId: string;
    referralCode: string;
    leadId?: string;
    clientId?: string;
    clientName?: string;
    projectId?: string;
  } | null {
    const invoice = params.invoiceId ? this.getInvoiceById(params.invoiceId) : undefined;
    const project =
      params.projectId
        ? this.getProjectById(params.projectId)
        : invoice?.projectId
          ? this.getProjectById(invoice.projectId)
          : undefined;
    const client =
      params.clientId
        ? this.getClientById(params.clientId)
        : invoice?.clientId
          ? this.getClientById(invoice.clientId)
          : project?.clientId
            ? this.getClientById(project.clientId)
            : undefined;
    const leadId =
      params.leadId || invoice?.leadId || project?.leadId || client?.leadId;
    const lead = leadId ? this.getLeadById(leadId) : undefined;

    let matchingLead = lead;
    if (!matchingLead && params.orderCustomerEmail) {
      const cleanEmail = params.orderCustomerEmail.trim().toLowerCase();
      matchingLead = (this.data.leads || []).find(
        (l) => (l.email || '').trim().toLowerCase() === cleanEmail && Boolean(l.marketingId)
      );
    }

    const marketingId =
      invoice?.marketingId ||
      project?.marketingId ||
      client?.marketingId ||
      matchingLead?.marketingId ||
      (params.explicitReferralCode
        ? this.resolveMarketingByReferralCode(params.explicitReferralCode, false)?.id
        : undefined);

    if (!marketingId) return null;
    const account = this.getMarketingAccountById(marketingId);
    if (!account) return null;

    return {
      marketingId: account.id,
      referralCode: account.referralCode,
      leadId: matchingLead?.id || leadId,
      clientId: client?.id || invoice?.clientId || project?.clientId,
      clientName: client?.name || invoice?.clientName || project?.clientName || matchingLead?.name,
      projectId: project?.id || invoice?.projectId,
    };
  }

  public recordPaymentCommission(
    params: {
      invoiceId?: string;
      orderId?: string;
      clientId?: string;
      projectId?: string;
      leadId?: string;
      orderCustomerEmail?: string;
      explicitReferralCode?: string;
      grossAmount: number;
      netPaymentReceived: number;
      transactionRef: string;
      paymentStageLabel?: string;
      actor?: string;
    },
    options?: { deferSave?: boolean }
  ): MarketingCommission | null {
    this.ensureMarketingCollections();

    const cleanTxRef = (params.transactionRef || '').trim();
    if (!cleanTxRef) return null;

    // Strictly prevent duplicate commission on the exact same transaction
    const existing = this.data.marketingCommissions!.find(
      (c) =>
        c.transactionRef === cleanTxRef &&
        c.status !== 'Cancelled' &&
        c.status !== 'Refunded'
    );
    if (existing) {
      return existing;
    }

    const netPaid = Math.round(Number(params.netPaymentReceived) || 0);
    if (netPaid <= 0) return null;

    const attr = this.resolveAttributionForCommission({
      invoiceId: params.invoiceId,
      projectId: params.projectId,
      clientId: params.clientId,
      leadId: params.leadId,
      orderCustomerEmail: params.orderCustomerEmail,
      explicitReferralCode: params.explicitReferralCode,
    });
    if (!attr) return null;

    // Server-authoritative percentage from Admin Referral Settings (default 10%)
    const rate = Number(this.getReferralSettings().defaultCommissionRate ?? 10);
    const commissionAmount = Math.round((netPaid * rate) / 100);
    if (commissionAmount <= 0) return null;

    const existingNums = this.data.marketingCommissions!.map((c) => {
      const m = c.id.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    });
    const nextNum = Math.max(this.data.marketingCommissions!.length, ...existingNums) + 1;
    const now = new Date().toISOString();

    const commission: MarketingCommission = {
      id: `COM-2026-${String(nextNum).padStart(4, '0')}`,
      marketingId: attr.marketingId,
      referralCode: attr.referralCode,
      leadId: attr.leadId,
      clientId: attr.clientId,
      clientName: attr.clientName,
      projectId: attr.projectId,
      invoiceId: params.invoiceId,
      orderId: params.orderId,
      transactionRef: cleanTxRef,
      paymentStageLabel: params.paymentStageLabel || 'Pembayaran Klien',
      grossTransactionAmount: Math.round(Number(params.grossAmount) || netPaid),
      netPaymentReceived: netPaid,
      commissionRate: rate,
      commissionAmount,
      status: 'Pending',
      createdAt: now,
      updatedAt: now,
    };

    this.data.marketingCommissions!.unshift(commission);
    this.logActivity(
      params.actor || 'System',
      'Commission',
      'Komisi Baru Tercatat',
      `${commission.id} • ${commission.referralCode} • ${rate}% × Rp ${netPaid.toLocaleString('id-ID')} = Rp ${commissionAmount.toLocaleString('id-ID')} [${cleanTxRef}]`
    );

    if (!options?.deferSave) {
      this.saveData();
    }
    return commission;
  }

  public cancelCommissionsForInvoice(
    invoiceId: string,
    targetStatus: 'Cancelled' | 'Refunded',
    reason: string,
    actor = 'Admin',
    options?: { deferSave?: boolean }
  ): number {
    this.ensureMarketingCollections();
    const now = new Date().toISOString();
    let count = 0;
    for (const comm of this.data.marketingCommissions!) {
      if (
        comm.invoiceId === invoiceId &&
        comm.status !== 'Cancelled' &&
        comm.status !== 'Refunded'
      ) {
        comm.status = targetStatus;
        comm.cancelledAt = now;
        comm.cancelReason = reason;
        comm.updatedAt = now;
        count += 1;
        this.logActivity(
          actor,
          'Commission',
          `Komisi ${targetStatus}`,
          `${comm.id} (${comm.referralCode}, Rp ${comm.commissionAmount.toLocaleString('id-ID')}) dibatalkan: ${reason}`
        );
      }
    }
    if (count > 0 && !options?.deferSave) {
      this.saveData();
    }
    return count;
  }

  public cancelCommissionsForOrder(
    orderId: string,
    targetStatus: 'Cancelled' | 'Refunded',
    reason: string,
    actor = 'Webhook'
  ): number {
    this.ensureMarketingCollections();
    const now = new Date().toISOString();
    let count = 0;
    for (const comm of this.data.marketingCommissions!) {
      if (
        comm.orderId === orderId &&
        comm.status !== 'Cancelled' &&
        comm.status !== 'Refunded'
      ) {
        comm.status = targetStatus;
        comm.cancelledAt = now;
        comm.cancelReason = reason;
        comm.updatedAt = now;
        count += 1;
        this.logActivity(
          actor,
          'Commission',
          `Komisi ${targetStatus}`,
          `${comm.id} (Order ${orderId}) diubah ke ${targetStatus}: ${reason}`
        );
      }
    }
    if (count > 0) {
      this.saveData();
    }
    return count;
  }

  public approveCommission(
    commissionId: string,
    actor = 'Admin',
    notes?: string
  ): MarketingCommission | null {
    this.ensureMarketingCollections();
    const comm = this.data.marketingCommissions!.find((c) => c.id === commissionId);
    if (!comm) return null;
    if (comm.status === 'Paid') {
      throw new Error('Komisi yang sudah dibayarkan tidak dapat diubah ke Approved.');
    }
    if (comm.status === 'Cancelled' || comm.status === 'Refunded') {
      throw new Error(`Komisi berstatus ${comm.status} tidak dapat disetujui.`);
    }
    const now = new Date().toISOString();
    comm.status = 'Approved';
    comm.approvedAt = now;
    comm.approvedBy = actor;
    if (notes?.trim()) comm.notes = notes.trim();
    comm.updatedAt = now;
    this.logActivity(
      actor,
      'Commission',
      'Setujui Komisi',
      `${comm.id} (${comm.referralCode}) sebesar Rp ${comm.commissionAmount.toLocaleString('id-ID')} disetujui`
    );
    this.saveData();
    return comm;
  }

  public cancelCommission(
    commissionId: string,
    reason: string,
    actor = 'Admin'
  ): MarketingCommission | null {
    this.ensureMarketingCollections();
    const comm = this.data.marketingCommissions!.find((c) => c.id === commissionId);
    if (!comm) return null;
    if (comm.status === 'Paid') {
      throw new Error('Komisi yang sudah dibayarkan hanya dapat dikoreksi melalui refund invoice.');
    }
    const now = new Date().toISOString();
    comm.status = 'Cancelled';
    comm.cancelledAt = now;
    comm.cancelReason = reason?.trim() || 'Dibatalkan oleh Admin';
    comm.updatedAt = now;
    this.logActivity(
      actor,
      'Commission',
      'Batalkan Komisi',
      `${comm.id} (${comm.referralCode}): ${comm.cancelReason}`
    );
    this.saveData();
    return comm;
  }

  public payCommissions(
    params: {
      marketingId: string;
      commissionIds: string[];
      paymentDate?: string;
      paymentMethod: string;
      referenceNumber?: string;
      notes?: string;
    },
    actor = 'Admin'
  ): { payment: MarketingCommissionPayment; updatedCommissions: MarketingCommission[] } {
    this.ensureMarketingCollections();
    const mkt = this.getMarketingAccountById(params.marketingId);
    if (!mkt) {
      throw new Error('Akun marketing penerima tidak ditemukan.');
    }
    if (!Array.isArray(params.commissionIds) || params.commissionIds.length === 0) {
      throw new Error('Pilih minimal satu komisi yang akan dibayarkan.');
    }

    const targets: MarketingCommission[] = [];
    for (const cid of params.commissionIds) {
      const comm = this.data.marketingCommissions!.find((c) => c.id === cid);
      if (!comm) {
        throw new Error(`Komisi ${cid} tidak ditemukan.`);
      }
      if (comm.marketingId !== mkt.id) {
        throw new Error(`Komisi ${cid} bukan milik marketing ${mkt.name}.`);
      }
      if (comm.status !== 'Approved' && comm.status !== 'Pending') {
        throw new Error(`Komisi ${cid} berstatus ${comm.status} dan tidak memenuhi syarat pembayaran.`);
      }
      targets.push(comm);
    }

    // Server computes exact total from selected commission records
    const totalAmount = targets.reduce((sum, c) => sum + c.commissionAmount, 0);
    const now = new Date().toISOString();
    const payDate = params.paymentDate?.trim() || now.slice(0, 10);
    const paymentId = `CPAY-${Date.now().toString(36).toUpperCase()}`;

    const payment: MarketingCommissionPayment = {
      id: paymentId,
      marketingId: mkt.id,
      marketingName: mkt.name,
      commissionIds: targets.map((c) => c.id),
      amount: totalAmount,
      paymentDate: payDate,
      paymentMethod: params.paymentMethod?.trim() || 'Transfer Bank BCA',
      referenceNumber: params.referenceNumber?.trim() || undefined,
      notes: params.notes?.trim() || undefined,
      paidBy: actor,
      createdAt: now,
    };

    for (const comm of targets) {
      comm.status = 'Paid';
      comm.paymentId = payment.id;
      comm.paidAt = now;
      if (!comm.approvedAt) {
        comm.approvedAt = now;
        comm.approvedBy = actor;
      }
      comm.updatedAt = now;
    }

    this.data.marketingCommissionPayments!.unshift(payment);
    this.logActivity(
      actor,
      'Commission',
      'Pembayaran Komisi Marketing',
      `${payment.id} ke ${mkt.name}: Rp ${totalAmount.toLocaleString('id-ID')} (${targets.length} item komisi via ${payment.paymentMethod})`
    );
    this.saveData();
    return { payment, updatedCommissions: targets };
  }

  public getMarketingPerformanceSummaries(): MarketingPerformanceSummary[] {
    this.ensureMarketingCollections();
    const accounts = this.data.marketingAccounts || [];
    const referrals = this.data.marketingReferrals || [];
    const leads = (this.data.leads || []).filter((l) => !isSampleContohLead(l));
    const clients = this.data.clients || [];
    const commissions = this.data.marketingCommissions || [];

    return accounts.map((acc) => {
      const myClicks = referrals.filter(
        (r) => r.marketingId === acc.id && r.eventType === 'click'
      ).length;
      const myLeads = leads.filter((l) => l.marketingId === acc.id);
      const myDemoRegs = (this.data.demoRegistrations || []).filter((reg) => {
        const l = myLeads.find((x) => x.id === reg.leadId);
        return Boolean(l);
      });
      const myClients = clients.filter((c) => c.marketingId === acc.id);
      const myComms = commissions.filter((c) => c.marketingId === acc.id);

      const pendingCommission = myComms
        .filter((c) => c.status === 'Pending')
        .reduce((s, c) => s + c.commissionAmount, 0);
      const approvedCommission = myComms
        .filter((c) => c.status === 'Approved')
        .reduce((s, c) => s + c.commissionAmount, 0);
      const paidCommission = myComms
        .filter((c) => c.status === 'Paid')
        .reduce((s, c) => s + c.commissionAmount, 0);
      const cancelledCommission = myComms
        .filter((c) => c.status === 'Cancelled' || c.status === 'Refunded')
        .reduce((s, c) => s + c.commissionAmount, 0);
      const activeComms = myComms.filter(
        (c) => c.status !== 'Cancelled' && c.status !== 'Refunded'
      );
      const totalCommission = activeComms.reduce((s, c) => s + c.commissionAmount, 0);
      const totalTransactionValue = activeComms.reduce(
        (s, c) => s + c.netPaymentReceived,
        0
      );

      return {
        account: this.sanitizeMarketingAccount(acc),
        totalClicks: myClicks,
        totalLeads: myLeads.length,
        totalDemoRequests: Math.max(
          myDemoRegs.length,
          myLeads.filter((l) => Boolean(l.demoId || l.formType === 'private_demo_registration')).length
        ),
        totalConvertedClients: Math.max(
          myClients.length,
          myLeads.filter((l) => Boolean(l.clientId || l.status === 'Won' || l.status === 'Menjadi Klien')).length
        ),
        totalTransactionValue,
        totalCommission,
        pendingCommission,
        approvedCommission,
        paidCommission,
        cancelledCommission,
      };
    });
  }

  public getMarketingDashboardData(marketingId: string) {
    this.ensureMarketingCollections();
    const account = this.getMarketingAccountById(marketingId);
    if (!account) return null;

    const perf = this.getMarketingPerformanceSummaries().find(
      (p) => p.account.id === marketingId
    );
    const myLeads = (this.data.leads || [])
      .filter((l) => l.marketingId === marketingId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const myCommissions = (this.data.marketingCommissions || [])
      .filter((c) => c.marketingId === marketingId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const myPayments = (this.data.marketingCommissionPayments || [])
      .filter((p) => p.marketingId === marketingId)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const commissionByLeadId = new Map<string, MarketingCommission[]>();
    for (const comm of myCommissions) {
      const key = comm.leadId || comm.clientId || '';
      if (!key) continue;
      if (!commissionByLeadId.has(key)) commissionByLeadId.set(key, []);
      commissionByLeadId.get(key)!.push(comm);
    }

    const clientRows = myLeads.map((l) => {
      const linkedComms = [
        ...(commissionByLeadId.get(l.id) || []),
        ...(l.clientId ? commissionByLeadId.get(l.clientId) || [] : []),
      ];
      const activeComms = linkedComms.filter(
        (c) => c.status !== 'Cancelled' && c.status !== 'Refunded'
      );
      const commAmount = activeComms.reduce((s, c) => s + c.commissionAmount, 0);
      let commStatus: string = '-';
      if (linkedComms.length > 0) {
        if (linkedComms.some((c) => c.status === 'Paid')) commStatus = 'Paid';
        else if (linkedComms.some((c) => c.status === 'Approved')) commStatus = 'Approved';
        else if (linkedComms.some((c) => c.status === 'Pending')) commStatus = 'Pending';
        else commStatus = linkedComms[0].status;
      } else {
        commStatus = 'Pending';
      }

      return {
        id: l.id,
        date: l.createdAt,
        clientName: l.company ? `${l.name} (${l.company})` : l.name,
        service: l.serviceInterest || l.demoName || 'Konsultasi Digital',
        status: l.status,
        commissionStatus: commStatus,
        commissionAmount: commAmount,
        source: l.source,
      };
    });

    return {
      profile: this.sanitizeMarketingAccount(account),
      metrics: {
        totalClicks: perf?.totalClicks || 0,
        totalLeads: perf?.totalLeads || 0,
        totalDemoRequests: perf?.totalDemoRequests || 0,
        totalConvertedClients: perf?.totalConvertedClients || 0,
        totalTransactionValue: perf?.totalTransactionValue || 0,
        totalCommission: perf?.totalCommission || 0,
        pendingCommission: perf?.pendingCommission || 0,
        approvedCommission: perf?.approvedCommission || 0,
        paidCommission: perf?.paidCommission || 0,
        cancelledCommission: perf?.cancelledCommission || 0,
        commissionRate: this.getReferralSettings().defaultCommissionRate,
      },
      clientRows,
      commissions: myCommissions,
      payments: myPayments,
    };
  }

  public getAdminMarketingOverview(filters?: {
    marketingId?: string;
    status?: string;
    search?: string;
  }) {
    this.ensureMarketingCollections();
    const accounts = this.getAllMarketingAccounts();
    const performance = this.getMarketingPerformanceSummaries();
    const settings = this.getReferralSettings();

    const accountNameById = new Map(accounts.map((a) => [a.id, a.name]));

    let referrals = (this.data.marketingReferrals || []).map((r) => {
      const lead = r.leadId ? this.getLeadById(r.leadId) : undefined;
      return {
        ...r,
        marketingName: accountNameById.get(r.marketingId) || r.referralCode,
        leadName: lead?.name,
        leadCompany: lead?.company,
        leadStatus: lead?.status,
        serviceInterest: lead?.serviceInterest,
      };
    });

    let commissions = (this.data.marketingCommissions || []).map((c) => ({
      ...c,
      marketingName: accountNameById.get(c.marketingId) || c.referralCode,
    }));

    if (filters?.marketingId && filters.marketingId !== 'all') {
      referrals = referrals.filter((r) => r.marketingId === filters.marketingId);
      commissions = commissions.filter((c) => c.marketingId === filters.marketingId);
    }
    if (filters?.status && filters.status !== 'all') {
      commissions = commissions.filter((c) => c.status === filters.status);
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      commissions = commissions.filter(
        (c) =>
          c.id.toLowerCase().includes(q) ||
          c.referralCode.toLowerCase().includes(q) ||
          (c.clientName || '').toLowerCase().includes(q) ||
          (c.marketingName || '').toLowerCase().includes(q) ||
          c.transactionRef.toLowerCase().includes(q)
      );
    }

    const referredLeads = (this.data.leads || [])
      .filter((l) => Boolean(l.marketingId))
      .map((l) => ({
        id: l.id,
        name: l.name,
        company: l.company,
        serviceInterest: l.serviceInterest,
        source: l.source,
        status: l.status,
        marketingId: l.marketingId!,
        marketingName: accountNameById.get(l.marketingId!) || l.assignedMarketing || '-',
        referralCode: l.referralCode || '-',
        referralSource: l.referralSource || 'referral_link',
        createdAt: l.createdAt,
        clientId: l.clientId,
      }));

    return {
      accounts,
      performance,
      referrals: referrals.slice(0, 200),
      referredLeads,
      commissions,
      payments: this.data.marketingCommissionPayments || [],
      settings,
    };
  }

  // ==========================================================================
  // SMARTTECH CENTRAL COMMAND CENTER: RBAC, USERS, IMPERSONATION, SUPPORT, OPS
  // ==========================================================================
  private ensureCommandCollections(target: AdminStoreData = this.data): boolean {
    let changed = false;
    if (!Array.isArray(target.staffUsers)) {
      target.staffUsers = [];
      changed = true;
    }
    if (!Array.isArray(target.rolePermissions) || target.rolePermissions.length === 0) {
      target.rolePermissions = buildDefaultRolePermissionEntries();
      changed = true;
    } else {
      const byRole = new Map(target.rolePermissions.map((rp) => [rp.role, rp]));
      for (const def of buildDefaultRolePermissionEntries()) {
        if (!byRole.has(def.role)) {
          target.rolePermissions.push(def);
          changed = true;
        }
      }
      const sa = target.rolePermissions.find((rp) => rp.role === 'SUPER_ADMIN');
      if (sa) {
        sa.permissions = [...ALL_PERMISSIONS];
        sa.isSystemImmutable = true;
      }
    }
    if (!Array.isArray(target.impersonationSessions)) {
      target.impersonationSessions = [];
      changed = true;
    }
    if (!Array.isArray(target.supportTickets)) {
      target.supportTickets = [];
      changed = true;
    }
    if (!Array.isArray(target.systemIncidents)) {
      target.systemIncidents = [];
      changed = true;
    }
    return changed;
  }

  private hashStaffPassword(password: string, salt?: string): { salt: string; hash: string } {
    const usedSalt = salt || crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, usedSalt, 64).toString('hex');
    return { salt: usedSalt, hash };
  }

  public getRolePermissions(): RolePermissionEntry[] {
    this.ensureCommandCollections();
    return (this.data.rolePermissions || []).map((rp) => ({
      ...rp,
      permissions: rp.role === 'SUPER_ADMIN' ? [...ALL_PERMISSIONS] : [...rp.permissions],
    }));
  }

  public getPermissionsForRole(role: StaffRole): PermissionKey[] {
    if (role === 'SUPER_ADMIN') {
      return [...ALL_PERMISSIONS];
    }
    this.ensureCommandCollections();
    const found = (this.data.rolePermissions || []).find((rp) => rp.role === role);
    if (found && Array.isArray(found.permissions)) {
      return [...found.permissions];
    }
    return [...(DEFAULT_ROLE_PERMISSIONS[role] || [])];
  }

  public updateRolePermissions(
    roleInput: StaffRole | string,
    permissionsInput: unknown,
    actor = 'Owner / Super Admin'
  ): { success: boolean; error?: string; data?: RolePermissionEntry } {
    this.ensureCommandCollections();
    const role = normalizeStaffRole(roleInput);
    if (!role) {
      return { success: false, error: 'Role tidak valid.' };
    }
    if (role === 'SUPER_ADMIN') {
      return {
        success: false,
        error: 'Izin role SUPER_ADMIN bersifat permanen (Full Access) dan tidak dapat dikurangi.',
      };
    }
    const cleanPerms = sanitizePermissionsList(permissionsInput);
    const idx = (this.data.rolePermissions || []).findIndex((rp) => rp.role === role);
    const meta = ROLE_METADATA[role];
    const updated: RolePermissionEntry = {
      role,
      label: idx >= 0 ? this.data.rolePermissions![idx].label : meta.label,
      description: idx >= 0 ? this.data.rolePermissions![idx].description : meta.description,
      permissions: cleanPerms,
      isSystemImmutable: false,
      updatedAt: new Date().toISOString(),
      updatedBy: actor,
    };
    if (idx >= 0) {
      this.data.rolePermissions![idx] = updated;
    } else {
      this.data.rolePermissions!.push(updated);
    }
    this.logActivity(
      actor,
      'RBAC',
      `Update Role Permissions (${role})`,
      `Memperbarui ${cleanPerms.length} izin akses untuk role ${role}`
    );
    this.saveData();
    return { success: true, data: updated };
  }

  private sanitizeStaffUser(user: StaffUserRecord): StaffUserPublic {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      phone: user.phone,
      department: user.department,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  public getStaffUsers(): StaffUserPublic[] {
    this.ensureCommandCollections();
    return (this.data.staffUsers || [])
      .map((u) => this.sanitizeStaffUser(u))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  public getStaffUserById(id: string): StaffUserRecord | null {
    this.ensureCommandCollections();
    return (this.data.staffUsers || []).find((u) => u.id === id) || null;
  }

  public findStaffUserByEmail(email: string): StaffUserRecord | null {
    this.ensureCommandCollections();
    const clean = email.trim().toLowerCase();
    return (this.data.staffUsers || []).find((u) => u.email.trim().toLowerCase() === clean) || null;
  }

  public markStaffUserLastLogin(id: string): void {
    this.ensureCommandCollections();
    const target = (this.data.staffUsers || []).find((u) => u.id === id);
    if (target) {
      target.lastLoginAt = new Date().toISOString();
      this.saveData(undefined, { skipNormalizedSync: true });
    }
  }

  public createStaffUser(
    payload: {
      name: string;
      email: string;
      role: StaffRole;
      password: string;
      phone?: string;
      department?: string;
      status?: 'active' | 'inactive';
    },
    actor = 'Owner / Super Admin'
  ): { success: boolean; error?: string; user?: StaffUserPublic } {
    this.ensureCommandCollections();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!cleanEmail || !payload.name.trim()) {
      return { success: false, error: 'Nama dan email wajib diisi.' };
    }
    if (payload.password.length < 8) {
      return { success: false, error: 'Password minimal 8 karakter.' };
    }
    const envOwnerEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const storedOwnerEmail = this.data.adminCredential?.email?.trim().toLowerCase();
    if (
      cleanEmail === envOwnerEmail ||
      cleanEmail === storedOwnerEmail ||
      (this.data.staffUsers || []).some((u) => u.email.toLowerCase() === cleanEmail)
    ) {
      return { success: false, error: 'Email sudah terdaftar di sistem admin.' };
    }
    const { salt, hash } = this.hashStaffPassword(payload.password);
    const now = new Date().toISOString();
    const record: StaffUserRecord = {
      id: `USR-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase(),
      name: payload.name.trim(),
      email: cleanEmail,
      role: payload.role,
      status: payload.status === 'inactive' ? 'inactive' : 'active',
      passwordHash: hash,
      passwordSalt: salt,
      phone: payload.phone?.trim() || undefined,
      department: payload.department?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    };
    this.data.staffUsers!.unshift(record);
    this.logActivity(
      actor,
      'RBAC',
      'Tambah User Internal',
      `${record.name} (${record.email}) ditambahkan dengan role ${record.role}`
    );
    this.saveData();
    return { success: true, user: this.sanitizeStaffUser(record) };
  }

  public updateStaffUser(
    id: string,
    payload: {
      name?: string;
      role?: StaffRole;
      status?: 'active' | 'inactive';
      phone?: string;
      department?: string;
      password?: string;
    },
    actor = 'Owner / Super Admin'
  ): { success: boolean; error?: string; user?: StaffUserPublic } {
    this.ensureCommandCollections();
    const idx = (this.data.staffUsers || []).findIndex((u) => u.id === id);
    if (idx === -1) {
      return { success: false, error: 'User internal tidak ditemukan.' };
    }
    const current = this.data.staffUsers![idx];
    const nextRole = payload.role || current.role;
    const nextStatus = payload.status || current.status;
    let passwordHash = current.passwordHash;
    let passwordSalt = current.passwordSalt;
    if (payload.password && payload.password.trim()) {
      if (payload.password.trim().length < 8) {
        return { success: false, error: 'Password baru minimal 8 karakter.' };
      }
      const hashed = this.hashStaffPassword(payload.password.trim());
      passwordHash = hashed.hash;
      passwordSalt = hashed.salt;
    }

    const updated: StaffUserRecord = {
      ...current,
      name: payload.name ? payload.name.trim() : current.name,
      role: nextRole,
      status: nextStatus,
      phone: payload.phone !== undefined ? payload.phone.trim() || undefined : current.phone,
      department:
        payload.department !== undefined ? payload.department.trim() || undefined : current.department,
      passwordHash,
      passwordSalt,
      updatedAt: new Date().toISOString(),
    };
    this.data.staffUsers![idx] = updated;
    this.logActivity(
      actor,
      'RBAC',
      'Update User Internal',
      `${updated.email}: Role=${updated.role}, Status=${updated.status}`
    );
    this.saveData();
    return { success: true, user: this.sanitizeStaffUser(updated) };
  }

  public deleteStaffUser(id: string, actor = 'Owner / Super Admin'): { success: boolean; error?: string } {
    this.ensureCommandCollections();
    const idx = (this.data.staffUsers || []).findIndex((u) => u.id === id);
    if (idx === -1) {
      return { success: false, error: 'User internal tidak ditemukan.' };
    }
    const target = this.data.staffUsers![idx];
    this.data.staffUsers!.splice(idx, 1);
    this.logActivity(actor, 'RBAC', 'Hapus User Internal', `Menghapus user ${target.email} (${target.role})`);
    this.saveData();
    return { success: true };
  }

  // ==========================================================================
  // IMPERSONATION SESSIONS (SUPER ADMIN VIEW AS CLIENT)
  // ==========================================================================
  public createImpersonationSession(payload: Omit<ImpersonationSessionRecord, 'activities'>): ImpersonationSessionRecord {
    this.ensureCommandCollections();
    const record: ImpersonationSessionRecord = {
      ...payload,
      activities: [
        {
          id: `IMPACT-${Date.now().toString(36)}`,
          timestamp: payload.startedAt,
          action: 'IMPERSONATION_STARTED',
          path: '/portal',
          details: `Super Admin ${payload.superAdminEmail} membuka Client Portal sebagai ${payload.clientName} (${payload.clientId})`,
        },
      ],
    };
    this.data.impersonationSessions!.unshift(record);
    if (this.data.impersonationSessions!.length > 200) {
      this.data.impersonationSessions = this.data.impersonationSessions!.slice(0, 200);
    }
    this.recordClientPortalLogin(payload.clientId, {
      timestamp: payload.startedAt,
      method: 'impersonation_super_admin',
      actor: payload.superAdminEmail,
    });
    this.logActivity(
      payload.superAdminEmail,
      'Impersonation',
      'Mulai View as Client',
      `Mengakses portal klien ${payload.clientName} (${payload.clientId}) [Session ${record.id}]`
    );
    this.saveData();
    return record;
  }

  public findImpersonationSession(impId: string, tokenHash?: string): ImpersonationSessionRecord | null {
    this.ensureCommandCollections();
    const found = (this.data.impersonationSessions || []).find((s) => s.id === impId);
    if (!found) return null;
    if (tokenHash && found.tokenHash !== tokenHash) return null;
    return found;
  }

  public getActiveImpersonationSessions(): ImpersonationSessionRecord[] {
    this.ensureCommandCollections();
    const now = Date.now();
    return (this.data.impersonationSessions || []).filter(
      (s) => !s.endedAt && Date.parse(s.expiresAt) > now
    );
  }

  public logImpersonationActivity(
    impId: string,
    entry: Omit<ImpersonationActivityEntry, 'id' | 'timestamp'>
  ): void {
    this.ensureCommandCollections();
    const target = (this.data.impersonationSessions || []).find((s) => s.id === impId);
    if (!target) return;
    target.activities.unshift({
      id: `IMPACT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    });
    target.activities = target.activities.slice(0, 80);
    if (entry.blocked) {
      this.logActivity(
        target.superAdminEmail,
        'Impersonation',
        'Aksi Sensitif Diblokir (View Mode)',
        `${entry.action} diblokir pada sesi View as Client ${target.clientId}`
      );
    }
    this.saveData(undefined, { skipNormalizedSync: true });
  }

  public endImpersonationSession(
    impId: string,
    reason: 'manual_exit' | 'expired' | 'revoked' = 'manual_exit',
    actor?: string
  ): ImpersonationSessionRecord | null {
    this.ensureCommandCollections();
    const target = (this.data.impersonationSessions || []).find((s) => s.id === impId);
    if (!target) return null;
    if (!target.endedAt) {
      const nowIso = new Date().toISOString();
      target.endedAt = nowIso;
      target.endedReason = reason;
      target.activities.unshift({
        id: `IMPACT-${Date.now().toString(36)}`,
        timestamp: nowIso,
        action: 'IMPERSONATION_ENDED',
        details: `Sesi View as Client diakhiri (${reason}) oleh ${actor || target.superAdminEmail}`,
      });
      this.logActivity(
        actor || target.superAdminEmail,
        'Impersonation',
        'Keluar dari View as Client',
        `Sesi ${target.id} untuk klien ${target.clientName} diakhiri (${reason})`
      );
      this.saveData();
    }
    return target;
  }

  public recordClientPortalLogin(
    clientId: string,
    entry: Omit<ClientLoginHistoryEntry, 'id'>
  ): void {
    const client = this.getClientById(clientId);
    if (!client) return;
    if (!Array.isArray(client.loginHistory)) {
      client.loginHistory = [];
    }
    client.loginHistory.unshift({
      id: `CLOG-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      ...entry,
    });
    client.loginHistory = client.loginHistory.slice(0, 50);
    if (entry.method !== 'impersonation_super_admin') {
      client.lastPortalAccessAt = entry.timestamp;
    }
    this.saveData(undefined, { skipNormalizedSync: true });
  }

  // ==========================================================================
  // SUPPORT TICKET ENGINE (GLOBAL + FLOATING SUPPORT + PORTAL)
  // ==========================================================================
  public createSupportTicket(
    payload: {
      name: string;
      email: string;
      company?: string;
      phone?: string;
      clientId?: string;
      projectId?: string;
      category: SupportTicketCategory;
      subject: string;
      description: string;
      priority?: SupportTicketPriority;
      attachmentMeta?: SupportTicketAttachmentMeta;
      source?: SupportTicketRecord['source'];
    },
    actor = 'Customer Support Form'
  ): SupportTicketRecord {
    this.ensureCommandCollections();
    const now = new Date().toISOString();
    const cleanEmail = payload.email.trim().toLowerCase();
    const matchingClient =
      (payload.clientId ? this.getClientById(payload.clientId) : undefined) ||
      this.data.clients.find((c) => c.email.trim().toLowerCase() === cleanEmail);

    const seq = (this.data.supportTickets?.length || 0) + 1;
    const year = new Date().getUTCFullYear();
    const ticketNumber = `TKT-${year}-${String(seq).padStart(4, '0')}`;
    const id = `STKT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
    const priority: SupportTicketPriority =
      payload.priority ||
      (payload.category === 'Billing & Payment' || payload.category === 'Technical Support'
        ? 'High'
        : 'Normal');

    // Sync Sales Inquiry cleanly to CRM Leads if not already a recent lead
    let linkedLeadId: string | undefined;
    if (payload.category === 'Sales Inquiry') {
      const recentSame = (this.data.leads || []).find(
        (l) =>
          (l.email || '').toLowerCase() === cleanEmail &&
          Date.now() - Date.parse(l.createdAt) < 10 * 60 * 1000
      );
      if (recentSame) {
        linkedLeadId = recentSame.id;
      } else {
        const createdLead = this.createLead(
          {
            name: payload.name.trim(),
            email: cleanEmail,
            company: payload.company?.trim() || '',
            whatsapp: payload.phone?.trim() || '',
            serviceInterest: payload.subject.trim(),
            requestType: 'Sales Inquiry (Support Center)',
            description: payload.description.trim(),
            source: 'Contact Form',
            sourcePage: '/support',
            status: 'New Lead',
            consentGiven: true,
            communicationConsent: true,
          },
          actor
        );
        linkedLeadId = createdLead.id;
      }
    }

    const initialMessage: SupportTicketMessage = {
      id: `TMSG-${Date.now().toString(36)}`,
      ticketId: id,
      senderType: 'customer',
      senderName: payload.name.trim(),
      senderRole: matchingClient ? 'Klien' : 'Pengunjung',
      message: payload.description.trim(),
      isInternal: false,
      createdAt: now,
    };

    const ticket: SupportTicketRecord = {
      id,
      ticketNumber,
      name: payload.name.trim(),
      email: cleanEmail,
      company: payload.company?.trim() || matchingClient?.company || undefined,
      phone: payload.phone?.trim() || matchingClient?.phone || undefined,
      clientId: matchingClient?.id,
      projectId: payload.projectId,
      leadId: linkedLeadId,
      category: payload.category,
      subject: payload.subject.trim(),
      description: payload.description.trim(),
      priority,
      status: 'Submitted',
      attachmentMeta: payload.attachmentMeta,
      source: payload.source || 'floating_support',
      messages: [initialMessage],
      createdAt: now,
      updatedAt: now,
    };

    this.data.supportTickets!.unshift(ticket);
    this.createNotification({
      type: priority === 'Urgent' || priority === 'High' ? 'support_ticket_urgent' : 'support_ticket_new',
      title: `Tiket Support Baru ${ticket.ticketNumber}`,
      message: `${ticket.name}${ticket.company ? ` (${ticket.company})` : ''} — [${ticket.category}] ${ticket.subject}`,
      priority: priority === 'Urgent' ? 'critical' : priority === 'High' ? 'high' : 'normal',
      entityType: 'support_ticket',
      entityId: ticket.id,
      linkUrl: `/admin/support`,
    });
    this.logActivity(
      actor,
      'Support',
      'Tiket Support Dibuat',
      `${ticket.ticketNumber} (${ticket.category} · ${ticket.priority}): ${ticket.subject}`
    );
    this.saveData();
    return ticket;
  }

  public getAllSupportTickets(filters?: {
    status?: string;
    priority?: string;
    category?: string;
    assignedTo?: string;
    clientId?: string;
    search?: string;
  }): SupportTicketRecord[] {
    this.ensureCommandCollections();
    let list = [...(this.data.supportTickets || [])];
    if (filters?.status && filters.status !== 'all') {
      list = list.filter((t) => t.status === filters.status);
    }
    if (filters?.priority && filters.priority !== 'all') {
      list = list.filter((t) => t.priority === filters.priority);
    }
    if (filters?.category && filters.category !== 'all') {
      list = list.filter((t) => t.category === filters.category);
    }
    if (filters?.assignedTo && filters.assignedTo !== 'all') {
      list = list.filter((t) => t.assignedTo === filters.assignedTo);
    }
    if (filters?.clientId) {
      const client = this.getClientById(filters.clientId);
      const clientEmail = client?.email?.toLowerCase();
      list = list.filter(
        (t) => t.clientId === filters.clientId || (clientEmail && t.email.toLowerCase() === clientEmail)
      );
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.ticketNumber.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.email.toLowerCase().includes(q) ||
          (t.company || '').toLowerCase().includes(q)
      );
    }
    return list.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }

  public getSupportTicketById(id: string): SupportTicketRecord | null {
    this.ensureCommandCollections();
    return (
      (this.data.supportTickets || []).find(
        (t) => t.id === id || t.ticketNumber.toUpperCase() === id.trim().toUpperCase()
      ) || null
    );
  }

  public lookupPublicSupportTicket(
    ticketNumber: string,
    email: string
  ): Omit<SupportTicketRecord, 'messages'> & { messages: SupportTicketMessage[] } | null {
    this.ensureCommandCollections();
    const cleanNum = ticketNumber.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanNum || !cleanEmail) return null;
    const found = (this.data.supportTickets || []).find(
      (t) => t.ticketNumber.toUpperCase() === cleanNum && t.email.trim().toLowerCase() === cleanEmail
    );
    if (!found) return null;
    return {
      ...found,
      messages: (found.messages || []).filter((m) => !m.isInternal),
    };
  }

  public addSupportTicketReply(
    id: string,
    payload: {
      senderType: 'customer' | 'staff' | 'system';
      senderName: string;
      senderRole?: string;
      message: string;
      isInternal?: boolean;
      nextStatus?: SupportTicketStatus;
    }
  ): { ticket: SupportTicketRecord; reply: SupportTicketMessage } | null {
    this.ensureCommandCollections();
    const ticket = this.getSupportTicketById(id);
    if (!ticket) return null;
    const now = new Date().toISOString();
    const reply: SupportTicketMessage = {
      id: `TMSG-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      ticketId: ticket.id,
      senderType: payload.senderType,
      senderName: payload.senderName.trim(),
      senderRole: payload.senderRole,
      message: payload.message.trim(),
      isInternal: Boolean(payload.isInternal),
      createdAt: now,
    };
    ticket.messages.push(reply);
    if (payload.senderType === 'staff' && !payload.isInternal && !ticket.firstResponseAt) {
      ticket.firstResponseAt = now;
    }
    if (payload.nextStatus) {
      ticket.status = payload.nextStatus;
    } else if (payload.senderType === 'staff' && !payload.isInternal && ticket.status === 'Submitted') {
      ticket.status = 'In Progress';
    } else if (payload.senderType === 'customer' && ticket.status === 'Waiting for Customer') {
      ticket.status = 'In Progress';
    }
    if (ticket.status === 'Resolved' && !ticket.resolvedAt) {
      ticket.resolvedAt = now;
    }
    if (ticket.status === 'Closed' && !ticket.closedAt) {
      ticket.closedAt = now;
    }
    ticket.updatedAt = now;
    this.logActivity(
      payload.senderName,
      'Support',
      payload.isInternal ? 'Catatan Internal Tiket' : 'Balas Tiket Support',
      `${ticket.ticketNumber}: ${payload.message.trim().slice(0, 90)}`
    );
    this.saveData();
    return { ticket, reply };
  }

  public updateSupportTicket(
    id: string,
    payload: {
      status?: SupportTicketStatus;
      priority?: SupportTicketPriority;
      assignedTo?: string;
    },
    actor = 'Admin'
  ): SupportTicketRecord | null {
    this.ensureCommandCollections();
    const ticket = this.getSupportTicketById(id);
    if (!ticket) return null;
    const now = new Date().toISOString();
    if (payload.status) {
      ticket.status = payload.status;
      if (payload.status === 'Resolved' && !ticket.resolvedAt) ticket.resolvedAt = now;
      if (payload.status === 'Closed' && !ticket.closedAt) ticket.closedAt = now;
    }
    if (payload.priority) {
      ticket.priority = payload.priority;
    }
    if (payload.assignedTo !== undefined) {
      ticket.assignedTo = payload.assignedTo.trim() || undefined;
    }
    ticket.updatedAt = now;
    this.logActivity(
      actor,
      'Support',
      'Update Tiket Support',
      `${ticket.ticketNumber}: status=${ticket.status}, priority=${ticket.priority}${ticket.assignedTo ? `, PIC=${ticket.assignedTo}` : ''}`
    );
    this.saveData();
    return ticket;
  }

  public takeOverSupportTicket(id: string, superAdminName: string): SupportTicketRecord | null {
    this.ensureCommandCollections();
    const ticket = this.getSupportTicketById(id);
    if (!ticket) return null;
    const now = new Date().toISOString();
    ticket.takenOverBy = superAdminName;
    ticket.assignedTo = superAdminName;
    if (ticket.status === 'Submitted') {
      ticket.status = 'In Progress';
    }
    ticket.messages.push({
      id: `TMSG-${Date.now().toString(36)}`,
      ticketId: ticket.id,
      senderType: 'system',
      senderName: 'SmartTech Command Center',
      senderRole: 'SUPER_ADMIN',
      message: `Tiket diambil alih langsung oleh ${superAdminName} (Super Admin Takeover).`,
      isInternal: true,
      createdAt: now,
    });
    ticket.updatedAt = now;
    this.logActivity(
      superAdminName,
      'Support',
      'Super Admin Takeover Tiket',
      `Super Admin ${superAdminName} mengambil alih penanganan ${ticket.ticketNumber}`
    );
    this.saveData();
    return ticket;
  }

  // ==========================================================================
  // PROACTIVE ALERTS, SYSTEM INCIDENTS, CLIENT DOSSIER & COMMAND OVERVIEW
  // ==========================================================================
  public recordSystemIncident(payload: {
    severity: SystemIncidentRecord['severity'];
    service: string;
    message: string;
    details?: string;
  }): SystemIncidentRecord {
    this.ensureCommandCollections();
    const item: SystemIncidentRecord = {
      id: `INC-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`.toUpperCase(),
      severity: payload.severity,
      service: payload.service,
      message: payload.message,
      details: payload.details,
      resolved: false,
      createdAt: new Date().toISOString(),
    };
    this.data.systemIncidents!.unshift(item);
    if (this.data.systemIncidents!.length > 200) {
      this.data.systemIncidents = this.data.systemIncidents!.slice(0, 200);
    }
    if (payload.severity === 'error' || payload.severity === 'critical') {
      this.createNotification({
        type: 'system_failure',
        title: `Insiden Sistem (${payload.service})`,
        message: payload.message,
        priority: 'critical',
        entityType: 'system_incident',
        entityId: item.id,
        linkUrl: '/admin/system-health',
      });
    }
    this.saveData();
    return item;
  }

  public resolveSystemIncident(id: string, actor = 'Super Admin'): SystemIncidentRecord | null {
    this.ensureCommandCollections();
    const item = (this.data.systemIncidents || []).find((i) => i.id === id);
    if (!item) return null;
    item.resolved = true;
    item.resolvedAt = new Date().toISOString();
    this.logActivity(actor, 'System', 'Tandai Insiden Selesai', `${item.id}: ${item.service}`);
    this.saveData();
    return item;
  }

  public getSystemIncidents(): SystemIncidentRecord[] {
    this.ensureCommandCollections();
    return [...(this.data.systemIncidents || [])].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
    );
  }

  public syncCommandAlerts(): void {
    this.ensureCommandCollections();
    if (!this.data.notifications) this.data.notifications = [];
    const existingKeys = new Set(
      this.data.notifications
        .filter((n) => n.entityType && n.entityId)
        .map((n) => `${n.type}:${n.entityType}:${n.entityId}`)
    );
    const todayStr = new Date().toISOString().slice(0, 10);
    let added = false;

    for (const p of this.data.projects || []) {
      const isClosed = p.status === 'Selesai' || p.status === 'Serah Terima';
      if (!isClosed && p.deadline && p.deadline < todayStr) {
        const key = `project_overdue:project:${p.id}`;
        if (!existingKeys.has(key)) {
          this.createNotification({
            type: 'project_overdue',
            title: `Proyek Terlambat: ${p.name}`,
            message: `Deadline proyek ${p.name} (${p.clientName}) telah melewati batas waktu ${p.deadline}.`,
            priority: 'high',
            entityType: 'project',
            entityId: p.id,
            linkUrl: `/admin/projects/${p.id}`,
          });
          existingKeys.add(key);
          added = true;
        }
      }
    }

    for (const inv of this.data.invoices || []) {
      const isPending = inv.status === 'Menunggu Pembayaran' || inv.status === 'Jatuh Tempo';
      if (isPending && inv.dueDate && inv.dueDate < todayStr) {
        const key = `invoice_overdue:invoice:${inv.id}`;
        if (!existingKeys.has(key)) {
          this.createNotification({
            type: 'invoice_overdue',
            title: `Invoice Jatuh Tempo: ${inv.invoiceNumber}`,
            message: `Tagihan Rp ${inv.amount.toLocaleString('id-ID')} untuk ${inv.clientName} melewati jatuh tempo ${inv.dueDate}.`,
            priority: 'high',
            entityType: 'invoice',
            entityId: inv.id,
            linkUrl: `/admin/finance`,
          });
          existingKeys.add(key);
          added = true;
        }
      }
    }

    if (added) {
      this.saveData(undefined, { skipNormalizedSync: true });
    }
  }

  public mapProjectStage(
    p: Project
  ): 'Planning' | 'Design' | 'Development' | 'Testing' | 'Review' | 'Deployment' | 'Completed' {
    if (p.stage) return p.stage;
    switch (p.status) {
      case 'Kickoff':
        return 'Planning';
      case 'Pengerjaan':
        return 'Development';
      case 'Review Klien':
        return 'Review';
      case 'Revisi':
        return 'Testing';
      case 'Pelunasan':
      case 'Serah Terima':
        return 'Deployment';
      case 'Selesai':
        return 'Completed';
      default:
        return 'Planning';
    }
  }

  public getCommandProjectsMonitor() {
    const todayStr = new Date().toISOString().slice(0, 10);
    const nowMs = Date.now();
    return (this.data.projects || []).map((p) => {
      const tasks = Array.isArray(p.tasks) ? p.tasks : [];
      const milestones = Array.isArray(p.milestones) ? p.milestones : [];
      const completedTasks = tasks.filter((t) => t.status === 'Done').length;
      const completedMilestones = milestones.filter((m) => m.status === 'Selesai').length;
      const calculatedProgress =
        tasks.length > 0
          ? Math.round((completedTasks / tasks.length) * 100)
          : milestones.length > 0
            ? Math.round((completedMilestones / milestones.length) * 100)
            : p.progressPercentage || 0;
      const stage = this.mapProjectStage(p);
      const isCompleted = stage === 'Completed' || p.status === 'Selesai';
      const isOverdue = Boolean(!isCompleted && p.deadline && p.deadline < todayStr);
      const lastUpdateMs = Date.parse(p.updatedAt || p.createdAt);
      const daysSinceUpdate = Number.isFinite(lastUpdateMs)
        ? Math.floor((nowMs - lastUpdateMs) / 86400000)
        : 0;
      const isStale = Boolean(!isCompleted && daysSinceUpdate >= 7);

      return {
        ...p,
        title: p.name,
        stage,
        calculatedProgress,
        completedTasks,
        totalTasks: tasks.length,
        completedMilestones,
        totalMilestones: milestones.length,
        isOverdue,
        isStale,
        daysSinceUpdate,
      };
    });
  }

  public updateProjectStage(
    projectId: string,
    stage: NonNullable<Project['stage']>,
    actor = 'Admin'
  ) {
    const p = this.getProjectById(projectId);
    if (!p) return null;
    p.stage = stage;
    const statusMap: Record<NonNullable<Project['stage']>, Project['status']> = {
      Planning: 'Kickoff',
      Design: 'Pengerjaan',
      Development: 'Pengerjaan',
      Testing: 'Revisi',
      Review: 'Review Klien',
      Deployment: 'Serah Terima',
      Completed: 'Selesai',
    };
    p.status = statusMap[stage];
    if (stage === 'Completed') {
      p.progressPercentage = 100;
    }
    p.updatedAt = new Date().toISOString();
    p.activityLog.unshift({
      date: p.updatedAt,
      user: actor,
      action: `Ubah Stage ke ${stage}`,
      note: `Status proyek disesuaikan menjadi ${p.status}`,
    });
    this.logActivity(actor, 'Project', `Stage Proyek (${stage})`, `${p.id}: ${p.name}`);
    this.saveData();
    return p;
  }

  public getGlobalClientsSummary() {
    this.ensureCommandCollections();
    const todayStr = new Date().toISOString().slice(0, 10);
    return (this.data.clients || []).map((c) => {
      const clientProjects = (this.data.projects || []).filter((p) => p.clientId === c.id);
      const clientInvoices = (this.data.invoices || []).filter((i) => i.clientId === c.id);
      const clientTickets = (this.data.supportTickets || []).filter(
        (t) => t.clientId === c.id || t.email.toLowerCase() === c.email.toLowerCase()
      );
      const totalPaid = clientInvoices
        .filter((i) => i.status === 'Lunas')
        .reduce((sum, i) => sum + Number(i.paidAmount ?? i.amount ?? 0), 0);
      const overdueCount = clientInvoices.filter(
        (i) =>
          (i.status === 'Menunggu Pembayaran' || i.status === 'Jatuh Tempo') &&
          i.dueDate &&
          i.dueDate < todayStr
      ).length;

      return {
        ...c,
        activeProjectsCount: clientProjects.filter((p) => p.status !== 'Selesai').length,
        totalProjectsCount: clientProjects.length,
        totalPaid,
        overdueInvoicesCount: overdueCount,
        openTicketsCount: clientTickets.filter(
          (t) => t.status !== 'Resolved' && t.status !== 'Closed'
        ).length,
      };
    });
  }

  public getClientCommandDossier(clientId: string, checkoutOrders: any[] = []) {
    this.ensureCommandCollections();
    const client = this.getClientById(clientId);
    if (!client) return null;
    const cleanEmail = client.email.trim().toLowerCase();

    const projects = this.getCommandProjectsMonitor().filter((p) => p.clientId === client.id);
    const projectIds = new Set(projects.map((p) => p.id));

    const timeline = projects
      .flatMap((p) =>
        (p.milestones || []).map((m) => ({
          projectId: p.id,
          projectName: p.name,
          ...m,
        }))
      )
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

    const projectFiles = projects.flatMap((p) =>
      (p.files || []).map((f) => ({
        id: f.id,
        title: f.name,
        type: f.category,
        relatedProject: p.name,
        size: f.size,
        url: f.url,
        updatedAt: f.uploadedAt,
        source: 'project_file' as const,
      }))
    );
    const docs = (this.data.documents || [])
      .filter(
        (d) =>
          d.relatedClient.toLowerCase() === client.company.toLowerCase() ||
          d.relatedClient.toLowerCase() === client.name.toLowerCase() ||
          (d.relatedProject && projects.some((p) => p.name === d.relatedProject))
      )
      .map((d) => ({
        id: d.id,
        title: d.title,
        type: d.type,
        relatedProject: d.relatedProject || 'Umum',
        size: d.fileSize,
        url: d.url,
        updatedAt: d.updatedAt,
        source: 'document_vault' as const,
      }));

    const invoices = (this.data.invoices || []).filter((i) => i.clientId === client.id);
    const orders = checkoutOrders.filter(
      (o) => typeof o?.customerEmail === 'string' && o.customerEmail.trim().toLowerCase() === cleanEmail
    );
    const proposals = (this.data.proposals || []).filter((pr) => pr.clientId === client.id);
    const leads = (this.data.leads || []).filter(
      (l) => l.id === client.leadId || l.clientId === client.id || (l.email || '').toLowerCase() === cleanEmail
    );
    const consultations = (this.data.consultations || []).filter(
      (c) => c.id === client.consultationId || c.clientId === client.id || (c.email || '').toLowerCase() === cleanEmail
    );
    const supportTickets = (this.data.supportTickets || []).filter(
      (t) => t.clientId === client.id || t.email.toLowerCase() === cleanEmail
    );
    const impersonationHistory = (this.data.impersonationSessions || [])
      .filter((s) => s.clientId === client.id)
      .map(({ tokenHash: _omit, ...safeSession }) => safeSession);
    const portalActivities = [
      ...projects.flatMap((p) =>
        (p.activityLog || []).map((act, idx) => ({
          id: `${p.id}-ACT-${idx}`,
          timestamp: act.date,
          user: act.user,
          action: act.action,
          details: act.note || '',
          projectName: p.name,
        }))
      ),
      ...(this.data.activityLogs || [])
        .filter(
          (log) =>
            log.details.includes(client.id) ||
            log.details.includes(client.company) ||
            log.details.includes(client.name) ||
            Array.from(projectIds).some((pid) => log.details.includes(pid))
        )
        .map((log) => ({
          id: log.id,
          timestamp: log.timestamp,
          user: log.user,
          action: log.action,
          details: log.details,
          projectName: log.module,
        })),
    ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

    return {
      client,
      projects,
      timeline,
      documents: [...projectFiles, ...docs],
      invoices,
      orders,
      proposals,
      communications: {
        meetings: client.meetings || [],
        leads,
        consultations,
      },
      supportTickets,
      loginHistory: client.loginHistory || [],
      impersonationHistory,
      portalActivities: portalActivities.slice(0, 60),
    };
  }

  public getCommandOverview(checkoutOrders: any[] = []): CommandOverviewData {
    this.ensureCommandCollections();
    const todayStr = new Date().toISOString().slice(0, 10);
    const thirtyDaysAgoMs = Date.now() - 30 * 86400000;
    const projects = this.getCommandProjectsMonitor();
    const clients = this.data.clients || [];
    const leads = (this.data.leads || []).filter((l) => !isSampleContohLead(l));
    const consultations = this.data.consultations || [];
    const proposals = this.data.proposals || [];
    const demoRegs = this.data.demoRegistrations || [];
    const demoSessions = this.data.demoAccessSessions || [];
    const tickets = this.data.supportTickets || [];
    const invoices = this.data.invoices || [];
    const notifications = this.data.notifications || [];
    const staffUsers = this.data.staffUsers || [];

    const openTickets = tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Closed');
    const urgentTickets = openTickets.filter(
      (t) => t.priority === 'Urgent' || t.priority === 'High'
    );
    const unassignedTickets = openTickets.filter((t) => !t.assignedTo || !t.assignedTo.trim());

    const responseDurationsMin = tickets
      .filter((t) => t.firstResponseAt && t.createdAt)
      .map((t) => Math.max(0, Math.round((Date.parse(t.firstResponseAt!) - Date.parse(t.createdAt)) / 60000)))
      .filter((m) => Number.isFinite(m));
    const avgFirstResponseMinutes =
      responseDurationsMin.length > 0
        ? Math.round(responseDurationsMin.reduce((a, b) => a + b, 0) / responseDurationsMin.length)
        : 0;

    const unfollowedStatuses = new Set(['New Lead', 'New Demo Request', 'Uncontacted', 'Baru', 'Belum Dihubungi']);
    const followUpStatuses = new Set(['Contacted', 'Follow Up', 'Sudah Dihubungi', 'Follow-up Lagi', 'Tertarik', 'Qualified', 'Consultation Scheduled', 'Proposal Sent']);
    const wonLeads = leads.filter((l) => l.status === 'Won' || l.status === 'Menjadi Klien' || l.status === 'Converted').length;

    let totalInvoicedAmount = 0;
    let paidInvoiceRevenue = 0;
    let pendingInvoiceAmount = 0;
    let overdueInvoicesCount = 0;
    let overdueInvoicesAmount = 0;
    let paidInvoicesCount = 0;
    let unpaidInvoicesCount = 0;
    for (const inv of invoices) {
      totalInvoicedAmount += Number(inv.amount || 0);
      const invStatus = String(inv.status || '');
      if (invStatus === 'Lunas') {
        paidInvoicesCount += 1;
        paidInvoiceRevenue += Number(inv.paidAmount ?? inv.amount ?? 0);
      } else if (invStatus === 'Menunggu Pembayaran' || invStatus === 'Jatuh Tempo' || invStatus === 'Terlambat') {
        unpaidInvoicesCount += 1;
        pendingInvoiceAmount += Number(inv.amount || 0);
        if (invStatus === 'Jatuh Tempo' || invStatus === 'Terlambat' || (inv.dueDate && inv.dueDate < todayStr)) {
          overdueInvoicesCount += 1;
          overdueInvoicesAmount += Number(inv.amount || 0);
        }
      }
    }

    let paidCheckoutRevenue = 0;
    let pendingCheckoutAmount = 0;
    for (const ord of checkoutOrders) {
      if (ord?.status === 'PAID') {
        paidCheckoutRevenue += Number(ord.grossAmount || ord.baseAmount || 0);
      } else if (ord?.status === 'PENDING' || ord?.status === 'WAITING_VERIFICATION') {
        pendingCheckoutAmount += Number(ord.grossAmount || ord.baseAmount || 0);
      }
    }

    // Build honest Team Performance list from real staffUsers & configured studio teamMembers
    const directoryMap = new Map<string, { name: string; email: string; role: StaffRole | 'MARKETING' }>();
    for (const u of staffUsers) {
      directoryMap.set(u.email.toLowerCase(), { name: u.name, email: u.email, role: u.role });
    }
    for (const tm of this.data.settings?.teamMembers || []) {
      const em = (tm.email || '').toLowerCase();
      if (em && !directoryMap.has(em)) {
        const mappedRole = normalizeStaffRole(tm.role) || 'ADMIN';
        directoryMap.set(em, { name: tm.name, email: tm.email, role: mappedRole });
      }
    }

    const members = Array.from(directoryMap.values()).map((m) => {
      const mLower = m.name.toLowerCase();
      const mProjects = projects.filter(
        (p) =>
          p.pic?.toLowerCase().includes(mLower) ||
          (p.teamMembers || []).some((tm) => tm.name.toLowerCase().includes(mLower))
      );
      const mTasks = mProjects.flatMap((p) => p.tasks || []).filter((t) =>
        t.assignee?.toLowerCase().includes(mLower)
      );
      const pendingTasks = mTasks.filter((t) => t.status !== 'Done').length;
      const overdueTasks = mTasks.filter((t) => {
        if (t.status === 'Done') return false;
        return Boolean(t.dueDate && t.dueDate < todayStr);
      }).length;
      const projectUpdatesCount = mProjects.reduce(
        (acc, p) =>
          acc +
          (p.activityLog || []).filter((act) => (act.user || '').toLowerCase().includes(mLower)).length,
        0
      );
      const mTickets = tickets.filter((t) => t.assignedTo?.toLowerCase().includes(mLower));
      const mLeads = leads.filter((l) => l.assignedMarketing?.toLowerCase().includes(mLower));

      return {
        name: m.name,
        email: m.email,
        role: m.role,
        assignedProjects: mProjects.length,
        completedTasks: mTasks.filter((t) => t.status === 'Done').length,
        pendingTasks,
        overdueTasks,
        totalTasks: mTasks.length,
        projectUpdatesCount,
        assignedTickets: mTickets.length,
        resolvedTickets: mTickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length,
        assignedLeads: mLeads.length,
      };
    });

    const totalStaffCombined = staffUsers.length + (this.data.settings?.teamMembers?.length || 0);

    return {
      generatedAt: new Date().toISOString(),
      companyOverview: {
        totalClients: clients.length,
        activeClients: clients.filter((c) => c.type === 'Klien Aktif').length,
        newClients: clients.filter((c) => {
          const ms = Date.parse(c.createdAt || '');
          return Number.isFinite(ms) && ms >= thirtyDaysAgoMs;
        }).length,
        totalProjects: projects.length,
        activeProjects: projects.filter((p) => p.stage !== 'Completed' && p.status !== 'Selesai').length,
        completedProjects: projects.filter((p) => p.stage === 'Completed' || p.status === 'Selesai').length,
        overdueProjects: projects.filter((p) => p.isOverdue).length,
        staleProjects: projects.filter((p) => p.isStale).length,
        totalStaffUsers: totalStaffCombined,
        openSupportTickets: openTickets.length,
        urgentSupportTickets: urgentTickets.length,
        unreadNotifications: notifications.filter((n) => !n.read).length,
      },
      salesAndCrm: {
        totalLeads: leads.length,
        newLeadsToday: leads.filter((l) => (l.createdAt || '').startsWith(todayStr)).length,
        inFollowUpLeads: leads.filter((l) => followUpStatuses.has(l.status)).length,
        wonLeads,
        pendingFollowUpLeads: leads.filter((l) => unfollowedStatuses.has(l.status)).length,
        totalConsultations: consultations.length,
        pendingProposals: proposals.filter((p) => p.status === 'Terkirim' || p.status === 'Revisi Klien').length,
        approvedProposals: proposals.filter((p) => p.status === 'Disetujui' || p.status === 'Dikonversi ke Proyek').length,
        leadConversionRate: leads.length > 0 ? Math.round((wonLeads / leads.length) * 100) : 0,
        totalDemoRequests: demoRegs.length,
        pendingDemoApprovals: demoRegs.filter(
          (r) => r.approvalStatus === 'Pending Approval' || r.approvalStatus === 'Under Review'
        ).length,
        activeDemoSessions: demoSessions.filter(
          (s) => s.status === 'Active' && Date.parse(s.expiresAt) > Date.now()
        ).length,
        expiredDemoSessions: demoSessions.filter(
          (s) => s.status === 'Expired' || (s.status === 'Active' && Date.parse(s.expiresAt) <= Date.now())
        ).length,
      },
      clientService: {
        totalTickets: tickets.length,
        submittedTickets: tickets.filter((t) => t.status === 'Submitted').length,
        unassignedTickets: unassignedTickets.length,
        inProgressTickets: tickets.filter((t) => t.status === 'In Progress').length,
        waitingCustomerTickets: tickets.filter((t) => t.status === 'Waiting for Customer').length,
        resolvedTickets: tickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length,
        urgentHighTickets: urgentTickets.length,
        avgFirstResponseMinutes,
        activeImpersonations: this.getActiveImpersonationSessions().length,
      },
      finance: {
        totalInvoicesCount: invoices.length,
        paidInvoicesCount,
        unpaidInvoicesCount,
        totalInvoicedAmount,
        paidInvoiceRevenue,
        pendingInvoiceAmount,
        overdueInvoicesCount,
        overdueInvoicesAmount,
        totalCheckoutOrders: checkoutOrders.length,
        paidCheckoutRevenue,
        pendingCheckoutAmount,
        combinedCollectedRevenue: paidInvoiceRevenue + paidCheckoutRevenue,
      },
      teamPerformance: {
        totalStaffUsers: totalStaffCombined,
        activeStaffUsers: staffUsers.filter((u) => u.status === 'active').length + (this.data.settings?.teamMembers?.length || 0),
        members,
      },
    };
  }
}

export const adminStore = new AdminStore();
