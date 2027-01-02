export type DemoSalesPipelineStatus =
  | 'New Demo Request'
  | 'Demo Access Granted'
  | 'Demo Viewed'
  | 'Follow-up Required'
  | 'Contacted'
  | 'Interested'
  | 'Qualified'
  | 'Proposal Sent'
  | 'Negotiation'
  | 'Converted / Won'
  | 'Lost / Not Interested';

export type DemoApprovalStatus =
  | 'Pending Approval'
  | 'Under Review'
  | 'Approved'
  | 'Rejected';

export type DemoAccessCodeStatus =
  | 'Not Issued'
  | 'Active'
  | 'Redeemed'
  | 'Expired'
  | 'Revoked'
  | 'Replaced';

export type DemoAccessStatus =
  | 'Not Granted'
  | 'Awaiting Redemption'
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Revoked'
  | 'Extended';

export type CrmPrimaryLeadStatus =
  | 'New Lead'
  | 'Contacted'
  | 'Follow-up'
  | 'Negotiation'
  | 'Won'
  | 'Lost';

export type LeadStatus =
  | CrmPrimaryLeadStatus
  | DemoSalesPipelineStatus
  | 'New'
  | 'Uncontacted'
  | 'Waiting for Response'
  | 'Consultation Scheduled'
  | 'Consultation Completed'
  | 'Converted'
  | 'Not Interested'
  | 'Not Qualified'
  // Legacy statuses preserved for backward compatibility with existing records/tests
  | 'Baru'
  | 'Belum Dihubungi'
  | 'Sudah Dihubungi'
  | 'Tertarik'
  | 'Follow-up Lagi'
  | 'Tidak Tertarik'
  | 'Menjadi Klien'
  | 'Contoh';

export type LeadSourceCategory =
  | 'Website Demo Request'
  | 'Website Demo Registration'
  | 'Quote Request'
  | 'Contact Form'
  | 'Digital Marketing & SEO'
  | 'Homepage'
  | 'Services'
  | 'Pricing'
  | 'Portfolio'
  | 'Demo Showcase'
  | 'Sales Direct Demo'
  | 'Consultation'
  | 'Google Ads'
  | 'Organic Search'
  | 'Direct Traffic'
  | 'Referral'
  | 'Other'
  // Legacy sources preserved for backward compatibility
  | 'Website'
  | 'Manual'
  | 'Rujukan';

export type LeadFormType =
  | 'demo_request'
  | 'private_demo_registration'
  | 'consultation'
  | 'quote_request'
  | 'contact'
  | 'digital_marketing_seo'
  | 'manual'
  | 'other';

export interface LeadUtmParams {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

export interface LeadNote {
  id: string;
  date: string;
  author: string;
  type: 'Telepon' | 'WhatsApp' | 'Email' | 'Meeting' | 'Catatan';
  content: string;
}

export interface LeadActivity {
  id?: string;
  leadId?: string;
  activityType?: 'created' | 'status_change' | 'note' | 'follow_up' | 'update' | 'demo' | 'conversion' | 'activity';
  channel?: string;
  date: string;
  user: string;
  action: string;
  note?: string;
  metadata?: Record<string, unknown>;
}

export interface LeadFollowUpRecord {
  id: string;
  date: string;
  channel: 'WhatsApp' | 'Email' | 'ConfirmationEmail' | 'Schedule';
  author: string;
  recipient: string;
  subject?: string;
  message: string;
  status: 'sent' | 'opened_link' | 'queued_local' | 'scheduled' | 'failed';
  provider?: string;
  error?: string;
}

export interface Lead {
  id: string;
  name: string;
  company?: string;
  industry?: string;
  serviceInterest?: string;
  requestType?: string;
  description?: string;
  email?: string;
  whatsapp: string;
  phone?: string;
  address?: string;
  budget?: string;
  timeline?: string;
  followUpPreference?: string;
  source: LeadSourceCategory;
  sourcePage?: string;
  formType?: LeadFormType;
  interestSource?: string;
  utm?: LeadUtmParams;
  landingPage?: string;
  referrer?: string;
  status: LeadStatus;
  assignedMarketing?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  nextFollowUpDate?: string;
  nextFollowUpTime?: string;
  notes: LeadNote[];
  activities: LeadActivity[];
  followUpHistory?: LeadFollowUpRecord[];
  consentGiven: boolean;
  communicationConsent?: boolean;
  communicationConsentAt?: string;
  marketingConsent?: boolean;
  marketingConsentAt?: string;
  submissionId?: string;
  consultationId?: string;
  clientId?: string;
  dealValue?: number;
  website?: string;
  demoId?: string;
  demoName?: string;
  demoSlug?: string;
  demoUrl?: string;
  registrationDate?: string;
  registrationTime?: string;
  accessStatus?: DemoAccessStatus | 'Granted';
  demoAccessHistory?: Array<{
    registrationId: string;
    demoId: string;
    demoName: string;
    demoSlug: string;
    demoUrl: string;
    registeredAt: string;
    grantedAt?: string;
    expiresAt?: string;
    selectedService?: string;
  }>;
  demoRequestId?: string;
  demoApprovalStatus?: 'Pending Approval' | 'Under Review' | 'Approved' | 'Rejected';
  demoRequestedAt?: string;
  isSample?: boolean;
  sampleLabel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminNotification {
  id: string;
  type:
    | 'new_lead'
    | 'follow_up_due'
    | 'system'
    | 'demo_pending_approval'
    | 'demo_approved'
    | 'demo_rejected'
    | 'demo_expiring'
    | 'demo_expired'
    | 'demo_accessed'
    | 'new_client'
    | 'support_ticket_new'
    | 'support_ticket_urgent'
    | 'project_overdue'
    | 'invoice_overdue'
    | 'payment_received'
    | 'system_failure';
  title: string;
  message: string;
  leadId?: string;
  leadName?: string;
  requestId?: string;
  demoId?: string;
  demoName?: string;
  whatsapp?: string;
  expiresAt?: string;
  serviceInterest?: string;
  leadSource?: string;
  priority?: 'low' | 'normal' | 'high' | 'critical';
  linkUrl?: string;
  entityType?: string;
  entityId?: string;
  read: boolean;
  createdAt: string;
}

export interface LeadAnalyticsData {
  dateRange: {
    from: string | null;
    to: string | null;
  };
  totals: {
    totalLeads: number;
    todayLeads: number;
    weekLeads: number;
    monthLeads: number;
    unfollowedLeads: number;
    wonLeads: number;
    lostLeads: number;
    conversionRate: number;
  };
  byService: Array<{ label: string; count: number }>;
  bySource: Array<{ label: string; count: number }>;
  byBudget: Array<{ label: string; count: number }>;
  byStatus: Array<{ label: string; count: number }>;
  dailyTrend: Array<{ date: string; count: number }>;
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
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  leadId?: string;
  clientId?: string;
  proposalId?: string;
  projectId?: string;
  createdAt: string;
  updatedAt: string;
  history: Array<{ date: string; user: string; status: string; note: string }>;
}

export interface ClientLoginHistoryEntry {
  id: string;
  timestamp: string;
  method: 'portal_code' | 'portal_email' | 'impersonation_super_admin';
  actor: string;
  ipAddress?: string;
  userAgent?: string;
  projectId?: string;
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
  validUntil: string;
  pdfUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  status: 'Menunggu' | 'Sedang Berjalan' | 'Selesai';
  paymentTrigger?: string;
}

export interface ProjectTask {
  id: string;
  milestoneId?: string;
  title: string;
  assignee: string;
  status: 'Todo' | 'In Progress' | 'Done';
  priority: 'Rendah' | 'Sedang' | 'Tinggi';
}

export interface ProjectRevision {
  id: string;
  date: string;
  requestedBy: string;
  title: string;
  description: string;
  status: 'Menunggu Review' | 'Diproses' | 'Selesai';
}

export interface ProjectFile {
  id: string;
  name: string;
  category: 'FSD' | 'Design' | 'SourceCode' | 'BAST' | 'Lainnya';
  fileUrl: string;
  size: string;
  uploadedAt: string;
  allowedForClient: boolean;
}

export interface Project {
  id: string;
  proposalId?: string;
  leadId?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  clientId: string;
  clientName: string;
  title: string;
  name?: string;
  category: string;
  techStack: string[];
  totalBudget: number;
  startDate: string;
  deadline: string;
  progressPercentage: number;
  status: 'Kickoff' | 'Development' | 'Testing & QA' | 'UAT' | 'Handover Selesai' | 'Maintenance';
  stage?: 'Planning' | 'Design' | 'Development' | 'Testing' | 'Review' | 'Deployment' | 'Completed';
  milestones: Milestone[];
  tasks: ProjectTask[];
  revisions: ProjectRevision[];
  files: ProjectFile[];
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber?: string;
  projectId: string;
  projectTitle: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  leadId?: string;
  marketingId?: string;
  referralCode?: string;
  referralSource?: ReferralAttributionSource;
  referralAttributedAt?: string;
  title: string;
  type: 'DP (Down Payment)' | 'Termin Berkala' | 'Pelunasan Akhir' | 'Maintenance Bulanan';
  amount: number;
  paidAmount?: number;
  refundedAmount?: number;
  dueDate: string;
  status: 'Menunggu Pembayaran' | 'Lunas' | 'Terlambat' | 'Jatuh Tempo' | 'Dibatalkan' | 'Refund';
  paymentDate?: string;
  paidAt?: string;
  paymentMethod?: string;
  paymentUrl?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: 'Konsultasi' | 'Meeting Teknis' | 'Sprint Review' | 'Deadline Milestone' | 'Handover';
  date: string;
  time: string;
  clientName?: string;
  projectId?: string;
  location: string;
  description: string;
}

export interface DocumentItem {
  id: string;
  title: string;
  type: 'Kontrak / PKS' | 'NDA' | 'FSD & SRS' | 'Arsitektur Teknis' | 'BAST Serah Terima';
  projectId?: string;
  projectTitle?: string;
  clientName: string;
  fileUrl: string;
  size: string;
  version: string;
  updatedAt: string;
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

export interface ManagedDemo {
  id: string; // e.g., DEMO001
  name: string;
  category: string;
  shortDescription: string;
  slug: string; // canonical unique slug, e.g., fashion-boutique
  aliases?: string[]; // short shareable aliases, e.g., ['restaurant'] -> restoran
  targetRoute: string; // internal SPA render key or '/elane-boutique'
  demoUrl?: string; // optional explicit full URL configured in DB for WhatsApp confirmations
  apkUrl?: string; // optional real Android APK download URL (only active when configured)
  apkVersion?: string; // e.g., v1.0.0
  apkFileSize?: string; // e.g., 14.2 MB
  thumbnail: string;
  thumbnailVariants?: Record<string, string>;
  accentColor?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DemoAccessExtensionRecord {
  id: string;
  extendedBy: string;
  extendedAt: string; // UTC ISO
  previousExpiresAt: string; // UTC ISO
  newExpiresAt: string; // UTC ISO
  addedHours: number;
  reason: string;
}

export interface DemoApprovalAuditEntry {
  id: string;
  timestamp: string; // UTC ISO
  actor: string;
  action:
    | 'Submitted'
    | 'Marked Under Review'
    | 'Approved'
    | 'Rejected'
    | 'Code Generated'
    | 'Code Regenerated'
    | 'Code Redeemed'
    | 'Code Expired'
    | 'Extended'
    | 'Revoked'
    | 'Reset to Pending'
    | 'Admin Note Added'
    | 'Sales Assigned'
    | 'Marketing Assigned'
    | 'Marketing Reassigned'
    | 'Marketing Status Updated'
    | 'Follow-up Note Added';
  note?: string;
}

export interface DemoAccessCodeRecord {
  id: string; // e.g. DCODE-...
  requestId: string;
  leadId: string;
  demoId: string;
  demoSlug: string;
  email: string;
  codeHash: string; // Salted SHA-256 hash ONLY — NEVER plaintext!
  codeSalt: string;
  status: Exclude<DemoAccessCodeStatus, 'Not Issued'>;
  issuedAt: string; // UTC ISO
  issuedBy: string;
  expiresAt?: string | null; // Optional UTC ISO; undefined/null = active until redeemed (no auto-expiry before activation)
  redeemedAt?: string; // UTC ISO
  revokedAt?: string; // UTC ISO
  note?: string;
}

export interface DemoAccessSessionRecord {
  id: string; // e.g. DSESS-...
  requestId: string;
  leadId: string;
  codeId: string;
  demoId: string;
  demoSlug: string;
  status: 'Active' | 'Expired' | 'Revoked';
  startedAt: string; // UTC ISO (code redemption timestamp)
  expiresAt: string; // UTC ISO (startedAt + 168h default)
  lastAccessedAt?: string; // UTC ISO
  revokedAt?: string; // UTC ISO
  accessCount: number;
}

export type OwnerDemoCodeStatus = 'ACTIVE' | 'USED' | 'REVOKED';
export type QuickDemoCodeDisplayStatus = OwnerDemoCodeStatus | 'EXPIRED';

export type DemoCodeGenerationSource = 'OWNER_GENERATED' | 'CUSTOMER_REQUEST' | 'ADMIN_DIRECT';
export type DemoCodeScope = 'GLOBAL' | 'SINGLE_PRODUCT';

export interface OwnerDemoCodeRecord {
  id: string; // e.g. ODC-...
  code: string; // Owner: "SDI######" (6 digits, global, 3h) | Customer: "DEMOSDI###" (3 digits, single product)
  scope?: DemoCodeScope;
  status: OwnerDemoCodeStatus;
  createdByEmail: string;
  createdByName: string;
  createdAt: string; // UTC ISO
  expiresAt?: string; // UTC ISO expiration for generated code
  demoCategory?: string; // Canonical demo slug or category key
  demoCategoryLabel?: string;
  customerName?: string;
  customerEmail?: string;
  customerWhatsapp?: string;
  customerBusiness?: string;
  leadId?: string; // CRM lead created/linked when code is generated
  demoRequestId?: string; // Explicit link to DemoRegistrationRecord ID (e.g. DREQ-2026-0001)
  revokedAt?: string; // UTC ISO
  revokedBy?: string;
  revokedReason?: string;
  usedAt?: string; // UTC ISO
  usedByName?: string;
  usedByEmail?: string;
  usedByWhatsapp?: string;
  usedByBusiness?: string;
  usedDemoId?: string;
  usedDemoSlug?: string;
  usedDemoName?: string;
  usedRequestId?: string;
  usedLeadId?: string;
  usedSessionId?: string;
  demoAccessStatus?: DemoAccessStatus;
  sourceType?: DemoCodeGenerationSource | 'request_demo' | 'manual_admin' | 'quick_meeting';
  generationSource?: DemoCodeGenerationSource;
  idempotencyKey?: string;
  notes?: string;
  marketingId?: string;
  referralCode?: string;
  isMultiUse?: boolean;
  usageCount?: number;
  lastUsedAt?: string;
}

export type DemoAccessPath = 'GENERATED' | 'REQUEST_APPROVED' | 'SESSION' | 'UNKNOWN';

export interface DemoAccessAuditLogRecord {
  id: string;
  codeRef?: string; // Safe code identifier (e.g. "DEMOSDI482" or "DCODE-..."), never raw PIN/tokens
  accessPath: DemoAccessPath;
  customerName?: string;
  customerEmail?: string;
  leadId?: string;
  requestId?: string;
  demoId?: string;
  demoSlug: string;
  verificationStatus: 'ISSUED' | 'GRANTED' | 'DENIED' | 'REVOKED' | 'EXPIRED' | 'LOGGED_OUT';
  reason?: string;
  sessionId?: string;
  sessionExpiresAt?: string;
  accessedAt: string; // UTC ISO
}

export interface DemoCustomerNotificationRecord {
  status: 'sent' | 'recorded_in_system';
  channel: 'email' | 'system';
  type: 'pending_approval' | 'approved' | 'rejected';
  message: string;
  updatedAt: string; // UTC ISO
  provider?: string;
}

export interface DemoRegistrationRecord {
  id: string; // Request ID, e.g. DREQ-2026-0001
  leadId: string;
  sessionId?: string; // Server-side opaque session identifier (never placed in URL)
  activeSessionId?: string; // ID of active DemoAccessSessionRecord created ONLY on code redemption
  accessGrantTokenHash?: string; // SHA-256 hash of unique access code / grant token
  fullName: string;
  email: string;
  whatsapp: string;
  businessName: string;
  businessCategory: string;
  businessWebsite?: string;
  selectedService: string;
  customerNotes?: string;
  demoId: string;
  demoName: string;
  demoSlug: string;
  demoUrl: string;
  registrationDate: string; // YYYY-MM-DD (UTC)
  registrationTime: string; // HH:mm:ss (UTC)
  registeredAt: string; // UTC ISO
  // Separated Approval Lifecycle (Pending Approval | Under Review | Approved | Rejected)
  approvalStatus: DemoApprovalStatus;
  reviewedAt?: string;
  reviewedBy?: string;
  approvedAt?: string; // UTC ISO — set ONLY when admin approves
  approvedBy?: string;
  rejectedAt?: string; // UTC ISO — set ONLY when admin rejects
  rejectedBy?: string;
  rejectionReason?: string;
  adminNotes?: Array<{ id: string; date: string; author: string; content: string }>;
  approvalHistory?: DemoApprovalAuditEntry[];
  customerNotification?: DemoCustomerNotificationRecord;
  // Separated Access Code Lifecycle (Hash-only in storage; default 24h redemption window)
  codeStatus?: DemoAccessCodeStatus;
  activeCodeId?: string;
  codeIssuedAt?: string; // UTC ISO
  codeIssuedBy?: string;
  codeExpiresAt?: string; // UTC ISO (redemption deadline)
  codeRedeemedAt?: string; // UTC ISO (when prospect activated code)
  // Linked DEMOSDI### quick code (6h validity, persists across page refresh, separate redeem per category)
  activeQuickCode?: string;
  activeQuickCodeId?: string;
  activeQuickCodeCreatedAt?: string;
  activeQuickCodeExpiresAt?: string;
  activeQuickCodeStatus?: QuickDemoCodeDisplayStatus;
  demoDurationHours?: number; // Default 168 (7 × 24h)
  // Separated Demo Access Session Validity (168h timer starts ONLY when code is redeemed!)
  demoAccessStartedAt?: string; // UTC ISO (set ONLY on code redemption)
  grantedAt?: string; // UTC ISO (set ONLY when session becomes active on redemption)
  expiresAt?: string; // UTC ISO (demoAccessStartedAt + 168h, undefined until redeemed)
  accessStatus: DemoAccessStatus;
  firstAccessedAt?: string; // UTC ISO
  lastAccessedAt?: string; // UTC ISO
  totalAccessCount: number;
  revokedAt?: string;
  revokedBy?: string;
  revokeReason?: string;
  extensions: DemoAccessExtensionRecord[];
  salesPic?: string;
  // Demo Leads & Marketing Management fields (optional for full backward compatibility)
  assignedMarketingId?: string;
  assignedMarketingName?: string;
  assignedMarketingEmail?: string;
  assignedMarketingAt?: string;
  assignedMarketingBy?: string;
  marketingStatus?: DemoMarketingStatus;
  marketingAssignmentHistory?: DemoMarketingAssignmentHistoryEntry[];
  marketingFollowUpNotes?: DemoMarketingFollowUpNote[];
  pipelineStatus: DemoSalesPipelineStatus;
  notifiedExpiringSoonAt?: string;
  notifiedExpiredAt?: string;
  notifiedFirstAccessAt?: string;
  leadSource: 'Website Demo Registration';
  consentStatus: 'Consented';
  isRepeatContact: boolean;
}

export type DemoMarketingStatus =
  | 'Baru Masuk'
  | 'Belum Ditugaskan'
  | 'Sudah Ditugaskan'
  | 'Sedang Follow-up'
  | 'Menunggu Konfirmasi Admin'
  | 'Demo Disetujui'
  | 'Tidak Lanjut';

export interface DemoMarketingAssignmentHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  previousMarketingId?: string;
  previousMarketingName?: string;
  newMarketingId: string;
  newMarketingName: string;
  newMarketingEmail?: string;
  note?: string;
}

export interface DemoMarketingFollowUpNote {
  id: string;
  date: string;
  authorId?: string;
  authorName: string;
  authorEmail?: string;
  authorRole?: string;
  channel?: string;
  content: string;
}

export type DemoAnalyticsEventType =
  | 'link_opened'
  | 'registration_viewed'
  | 'registration_completed'
  | 'demo_access_granted'
  | 'demo_access_rejected'
  | 'demo_accessed';

export interface DemoAnalyticsEvent {
  id: string;
  eventType: DemoAnalyticsEventType;
  demoId: string;
  demoSlug: string;
  visitorKey: string;
  leadId?: string;
  date: string; // YYYY-MM-DD
  timestamp: string;
}

export interface DataDeletionRequest {
  id: string;
  email: string;
  whatsapp?: string;
  reason?: string;
  status: 'Pending Review' | 'Completed';
  requestedAt: string;
}

export interface DemoLeadsAnalyticsSummary {
  totalDemoVisitors: number;
  totalRegistrations: number;
  totalDemoRequests: number;
  totalUniqueLeads: number;
  pendingApprovalCount: number;
  underReviewCount: number;
  approvedRequestsCount: number;
  rejectedRequestsCount: number;
  activeDemoAccess: number;
  expiringWithin24Hours: number;
  expiredDemoAccess: number;
  revokedDemoAccess: number;
  totalDemoViewed: number;
  followUpRequired: number;
  leadsContacted: number;
  interestedLeads: number;
  proposalsSent: number;
  convertedClients: number;
  conversionRate: number;
  topDemo: {
    demoId: string;
    demoName: string;
    demoSlug: string;
    registrations: number;
  } | null;
  registrationsByDemo: Array<{
    demoId: string;
    demoName: string;
    demoSlug: string;
    visitors: number;
    registrations: number;
    viewedCount: number;
    activeCount: number;
    expiredCount: number;
    convertedCount: number;
    conversionRate: number;
  }>;
  registrationsByDate: Array<{
    date: string;
    registrations: number;
    visitors: number;
  }>;
  eventCounts: Record<DemoAnalyticsEventType, number>;
}

export interface DashboardSummary {
  kpi: {
    totalConsultations: number;
    newConsultations: number;
    activeClients?: number;
    totalClients?: number;
    totalCustomers?: number;
    pendingProposals: number;
    activeProjects: number;
    unpaidInvoices?: number;
    estimatedRevenue?: number;
    collectedRevenue?: number;
    totalRevenue?: number;
    pendingInvoicesAmount?: number;
    totalLeads?: number;
    newLeads?: number;
    unfollowedLeads?: number;
    followUpPending?: number;
    pendingDemoApprovals?: number;
    activeDemoCodes?: number;
    expiredDemoCodes?: number;
    unreadNotifications?: number;
  };
  followUps?: Array<{
    id: string;
    type: string;
    title: string;
    client: string;
    priority: string;
    url: string;
    time: string;
  }>;
  pendingDemoRequests?: Array<{
    id: string;
    leadId: string;
    fullName: string;
    businessName: string;
    demoName: string;
    demoSlug: string;
    whatsapp: string;
    approvalStatus: DemoApprovalStatus;
    registeredAt: string;
  }>;
  followUpLeads?: Lead[];
  pendingProposalsList?: Proposal[];
  unpaidInvoicesList?: Invoice[];
  recentLeads?: Lead[];
  recentActivity?: ActivityLog[];
  recentConsultations: Consultation[];
  activeProjects?: Project[];
  activeProjectsList?: Project[];
  recentInvoices?: Invoice[];
  upcomingEvents?: CalendarEvent[];
  unreadNotifications?: AdminNotification[];
}

export type MediaAssetCategory = 'logo' | 'profile' | 'portfolio' | 'demo' | 'media';

export interface MediaAssetRecord {
  id: string;
  category: MediaAssetCategory;
  entityKey?: string;
  originalFilename: string;
  objectKey: string;
  variantKeys?: string[];
  url: string;
  variants: Record<string, string>;
  mimeType: string;
  sizeBytes: number;
  originalSizeBytes?: number;
  width: number | null;
  height: number | null;
  storageProvider: 'supabase-storage' | 'local-filesystem' | 'cloudflare-r2';
  optimizedToWebp: boolean;
  uploadedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioMediaOverride {
  url: string;
  variants?: Record<string, string>;
  objectKey?: string;
  updatedAt: string;
}

export interface PublicMediaConfig {
  logoUrl: string;
  logoVersion: number;
  logoVariants?: Record<string, string>;
  profileImageUrl?: string;
  portfolioImages: Record<string, PortfolioMediaOverride>;
}

export type ReferralAttributionSource = 'referral_link' | 'manual_input' | 'admin_assigned';

export type MarketingAccountStatus = 'active' | 'inactive';

export interface MarketingAccount {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  referralCode: string;
  status: MarketingAccountStatus;
  passwordHash: string;
  passwordSalt: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MarketingAccountPublic {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  referralCode: string;
  referralLink: string;
  status: MarketingAccountStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type MarketingReferralEventType = 'click' | 'demo_register' | 'lead_submit' | 'manual_entry';

export interface MarketingReferralEvent {
  id: string;
  marketingId: string;
  referralCode: string;
  eventType: MarketingReferralEventType;
  leadId?: string;
  demoSlug?: string;
  sourcePage?: string;
  landingPage?: string;
  visitorKey?: string;
  createdAt: string;
}

export type CommissionStatus = 'Pending' | 'Approved' | 'Paid' | 'Cancelled' | 'Refunded';

export interface MarketingCommission {
  id: string;
  marketingId: string;
  referralCode: string;
  leadId?: string;
  clientId?: string;
  clientName?: string;
  projectId?: string;
  invoiceId?: string;
  orderId?: string;
  transactionRef: string;
  paymentStageLabel?: string;
  grossTransactionAmount: number;
  netPaymentReceived: number;
  commissionRate: number;
  commissionAmount: number;
  status: CommissionStatus;
  paymentId?: string;
  notes?: string;
  approvedAt?: string;
  approvedBy?: string;
  paidAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MarketingCommissionPayment {
  id: string;
  marketingId: string;
  marketingName: string;
  commissionIds: string[];
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber?: string;
  notes?: string;
  paidBy: string;
  createdAt: string;
}

export interface ReferralSettings {
  defaultCommissionRate: number;
  attributionWindowDays: number;
  allowManualReferralCode: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface MarketingPerformanceSummary {
  account: MarketingAccountPublic;
  totalClicks: number;
  totalLeads: number;
  totalDemoRequests: number;
  totalConvertedClients: number;
  totalTransactionValue: number;
  totalCommission: number;
  pendingCommission: number;
  approvedCommission: number;
  paidCommission: number;
  cancelledCommission: number;
}

// ============================================================================
// SMARTTECH CENTRAL COMMAND CENTER: RBAC, IMPERSONATION, SUPPORT & HEALTH
// ============================================================================

export type StaffRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'SALES'
  | 'MARKETING'
  | 'PROJECT_MANAGER'
  | 'DEVELOPER'
  | 'SUPPORT'
  | 'FINANCE';

export type PermissionKey =
  | 'command.overview'
  | 'clients.view'
  | 'clients.manage'
  | 'clients.impersonate'
  | 'projects.view'
  | 'projects.manage'
  | 'crm.view'
  | 'crm.manage'
  | 'demo.view'
  | 'demo.manage'
  | 'support.view'
  | 'support.manage'
  | 'finance.view'
  | 'finance.manage'
  | 'team.view'
  | 'activity.view'
  | 'notifications.view'
  | 'system_health.view'
  | 'users_roles.manage'
  | 'audit_logs.view'
  | 'settings.manage';

export interface StaffUserRecord {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  status: 'active' | 'inactive';
  passwordHash: string;
  passwordSalt: string;
  phone?: string;
  department?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffUserPublic {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  status: 'active' | 'inactive';
  phone?: string;
  department?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
  isPrimaryOwner?: boolean;
}

export interface RolePermissionEntry {
  role: StaffRole;
  label: string;
  description: string;
  permissions: PermissionKey[];
  isSystemImmutable?: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface ImpersonationActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  path?: string;
  details?: string;
  blocked?: boolean;
}

export interface ImpersonationSessionRecord {
  id: string;
  tokenHash: string;
  superAdminEmail: string;
  superAdminName: string;
  clientId: string;
  clientName: string;
  clientCompany?: string;
  startedAt: string;
  expiresAt: string;
  endedAt?: string;
  endedReason?: 'manual_exit' | 'expired' | 'revoked';
  activities: ImpersonationActivityEntry[];
}

export type SupportTicketCategory =
  | 'Sales Inquiry'
  | 'Technical Support'
  | 'General Inquiry'
  | 'Project Revision'
  | 'Billing & Payment';

export type SupportTicketPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type SupportTicketStatus =
  | 'Submitted'
  | 'In Progress'
  | 'Waiting for Customer'
  | 'Resolved'
  | 'Closed';

export interface SupportTicketMessage {
  id: string;
  ticketId: string;
  senderType: 'customer' | 'staff' | 'system';
  senderName: string;
  senderRole?: string;
  message: string;
  isInternal?: boolean;
  createdAt: string;
}

export interface SupportTicketAttachmentMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  previewDataUrl?: string;
}

export interface SupportTicketRecord {
  id: string;
  ticketNumber: string;
  name: string;
  email: string;
  company?: string;
  phone?: string;
  clientId?: string;
  projectId?: string;
  leadId?: string;
  category: SupportTicketCategory;
  subject: string;
  description: string;
  priority: SupportTicketPriority;
  status: SupportTicketStatus;
  assignedTo?: string;
  takenOverBy?: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  closedAt?: string;
  attachmentMeta?: SupportTicketAttachmentMeta;
  source: 'floating_support' | 'about_support' | 'client_portal' | 'admin_manual';
  messages: SupportTicketMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface SystemIncidentRecord {
  id: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  service: string;
  message: string;
  details?: string;
  resolved: boolean;
  createdAt: string;
  resolvedAt?: string;
}

export interface CommandOverviewData {
  generatedAt: string;
  companyOverview: {
    totalClients: number;
    activeClients: number;
    newClients: number;
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    overdueProjects: number;
    staleProjects: number;
    totalStaffUsers: number;
    openSupportTickets: number;
    urgentSupportTickets: number;
    unreadNotifications: number;
  };
  salesAndCrm: {
    totalLeads: number;
    newLeadsToday: number;
    inFollowUpLeads: number;
    wonLeads: number;
    pendingFollowUpLeads: number;
    totalConsultations: number;
    pendingProposals: number;
    approvedProposals: number;
    leadConversionRate: number;
    totalDemoRequests: number;
    pendingDemoApprovals: number;
    activeDemoSessions: number;
    expiredDemoSessions: number;
  };
  clientService: {
    totalTickets: number;
    submittedTickets: number;
    unassignedTickets: number;
    inProgressTickets: number;
    waitingCustomerTickets: number;
    resolvedTickets: number;
    urgentHighTickets: number;
    avgFirstResponseMinutes: number;
    activeImpersonations: number;
  };
  finance: {
    totalInvoicesCount: number;
    paidInvoicesCount: number;
    unpaidInvoicesCount: number;
    totalInvoicedAmount: number;
    paidInvoiceRevenue: number;
    pendingInvoiceAmount: number;
    overdueInvoicesCount: number;
    overdueInvoicesAmount: number;
    totalCheckoutOrders: number;
    paidCheckoutRevenue: number;
    pendingCheckoutAmount: number;
    combinedCollectedRevenue: number;
  };
  teamPerformance: {
    totalStaffUsers: number;
    activeStaffUsers: number;
    members: Array<{
      name: string;
      email: string;
      role: StaffRole | 'MARKETING';
      assignedProjects: number;
      completedTasks: number;
      pendingTasks: number;
      overdueTasks: number;
      totalTasks: number;
      projectUpdatesCount: number;
      assignedTickets: number;
      resolvedTickets: number;
      assignedLeads: number;
    }>;
  };
}

export interface SystemHealthReport {
  checkedAt: string;
  overallStatus: 'healthy' | 'degraded' | 'unavailable';
  api: {
    status: 'operational';
    uptimeSeconds: number;
    nodeVersion: string;
    environment: 'serverless' | 'node_server';
  };
  database: {
    provider: 'postgresql' | 'local_json_fallback';
    configured: boolean;
    connected: boolean;
    latencyMs: number | null;
    error?: string;
  };
  services: {
    adminAuthConfigured: boolean;
    sessionSigningReady: boolean;
    emailSmtpConfigured: boolean;
    mediaStorageProvider: 'supabase-storage' | 'local-filesystem' | 'serverless-unconfigured';
    paymentGatewayMode: 'production' | 'sandbox';
    paymentGatewayConfigured: boolean;
  };
  incidents: SystemIncidentRecord[];
  unresolvedIncidentsCount: number;
}


