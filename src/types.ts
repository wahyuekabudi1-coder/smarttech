export type LeadStatus =
  | 'New Lead'
  | 'Uncontacted'
  | 'Contacted'
  | 'Waiting for Response'
  | 'Consultation Scheduled'
  | 'Consultation Completed'
  | 'Proposal Sent'
  | 'Negotiation'
  | 'Won'
  | 'Lost'
  | 'Not Qualified'
  // Legacy statuses preserved for backward compatibility with existing records/tests
  | 'Baru'
  | 'Belum Dihubungi'
  | 'Sudah Dihubungi'
  | 'Tertarik'
  | 'Follow-up Lagi'
  | 'Tidak Tertarik'
  | 'Menjadi Klien';

export type LeadSourceCategory =
  | 'Homepage'
  | 'Services'
  | 'Pricing'
  | 'Portfolio'
  | 'Demo Showcase'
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
  type: 'Telepon' | 'WhatsApp' | 'Email' | 'Catatan';
  content: string;
}

export interface LeadActivity {
  date: string;
  user: string;
  action: string;
  note?: string;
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
  interestSource?: string;
  utm?: LeadUtmParams;
  landingPage?: string;
  referrer?: string;
  status: LeadStatus;
  assignedMarketing?: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface AdminNotification {
  id: string;
  type: 'new_lead' | 'follow_up_due' | 'system';
  title: string;
  message: string;
  leadId?: string;
  leadName?: string;
  serviceInterest?: string;
  leadSource?: string;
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
  meetings: Array<{ id: string; date: string; title: string; notes: string; pic: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface Proposal {
  id: string;
  consultationId?: string;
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
  milestones: Milestone[];
  tasks: ProjectTask[];
  revisions: ProjectRevision[];
  files: ProjectFile[];
  createdAt: string;
  updatedAt: string;
}

export interface Invoice {
  id: string;
  projectId: string;
  projectTitle: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  title: string;
  type: 'DP (Down Payment)' | 'Termin Berkala' | 'Pelunasan Akhir' | 'Maintenance Bulanan';
  amount: number;
  dueDate: string;
  status: 'Menunggu Pembayaran' | 'Lunas' | 'Terlambat' | 'Dibatalkan';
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
  module: 'Lead' | 'Consultation' | 'Client' | 'Proposal' | 'Project' | 'Invoice' | 'Settings' | 'Portal' | 'Auth';
  action: string;
  details: string;
}

export interface DashboardSummary {
  kpi: {
    totalConsultations: number;
    newConsultations: number;
    activeClients?: number;
    totalClients?: number;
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
    unreadNotifications?: number;
  };
  recentLeads?: Lead[];
  recentConsultations: Consultation[];
  activeProjects?: Project[];
  activeProjectsList?: Project[];
  recentInvoices?: Invoice[];
  upcomingEvents?: CalendarEvent[];
  unreadNotifications?: AdminNotification[];
}
