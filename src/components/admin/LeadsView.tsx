import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Lead, LeadStatus, LeadNote, LeadSourceCategory } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';
import { invalidateAdminCache } from '../../lib/adminDataCache';
import { isSampleContohLead, SAMPLE_CONTOH_DESCRIPTION, SAMPLE_CONTOH_LABEL } from '../../lib/crmSampleLead';
import { DEMO_CATEGORY_OPTIONS } from '../../lib/demoCategoryMap';
import {
  buildDemoConfirmationWhatsAppMessage,
  buildValidatedWhatsAppUrl,
  isValidWhatsAppPhone,
  resolveLeadDemoCategory,
} from '../../lib/demoRequestWhatsApp';
import { useLanguage, type Language } from '../../i18n';
import {
  INDUSTRY_OPTIONS,
  SERVICE_INTEREST_OPTIONS,
  REQUEST_TYPE_OPTIONS,
  BUDGET_OPTIONS,
  TIMELINE_OPTIONS,
  FOLLOWUP_PREFERENCE_OPTIONS,
} from '../public/InquirySection';

interface LeadsViewProps {
  mode: 'list' | 'detail' | 'new' | 'edit';
  id?: string;
  preset?: 'all' | 'new' | 'followup';
  basePath?: '/admin/crm-leads' | '/admin/leads';
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const MARKETING_TEAM = [
  'Belum Ditugaskan',
  'Rian Pratama',
  'Sarah Wijaya',
  'Budi Haryanto',
  'Aditya Pratama (Technical Lead)',
  'Dimas Wicaksono',
];

export const PRIMARY_CRM_STATUSES: LeadStatus[] = [
  'New Lead',
  'Contacted',
  'Follow-up',
  'Negotiation',
  'Won',
  'Lost',
];

export const EXTENDED_CRM_STATUSES: LeadStatus[] = [
  'Uncontacted',
  'Waiting for Response',
  'Consultation Scheduled',
  'Consultation Completed',
  'Proposal Sent',
  'Not Qualified',
  'New Demo Request',
  'Demo Access Granted',
  'Demo Viewed',
  'Follow-up Required',
];

export const CRM_LEAD_STATUSES: LeadStatus[] = [
  ...PRIMARY_CRM_STATUSES,
  ...EXTENDED_CRM_STATUSES,
];

interface SimpleLeadStatusOption {
  key: 'baru' | 'dihubungi' | 'negosiasi' | 'pelanggan' | 'tidak-lanjut';
  labelId: string;
  labelEn: string;
  saveValue: LeadStatus;
  rawStatuses: string[];
  badgeClass: string;
}

const SIMPLE_LEAD_STATUSES: SimpleLeadStatusOption[] = [
  {
    key: 'baru',
    labelId: 'Baru Masuk',
    labelEn: 'New',
    saveValue: 'New Lead',
    rawStatuses: ['New Lead', 'New Demo Request', 'New', 'Uncontacted', 'Baru', 'Belum Dihubungi'],
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  {
    key: 'dihubungi',
    labelId: 'Sudah Dihubungi',
    labelEn: 'Contacted',
    saveValue: 'Contacted',
    rawStatuses: [
      'Contacted',
      'Sudah Dihubungi',
      'Follow-up',
      'Follow-up Required',
      'Waiting for Response',
      'Follow-up Lagi',
      'Demo Access Granted',
      'Demo Viewed',
      'Consultation Scheduled',
      'Consultation Completed',
      'Tertarik',
    ],
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    key: 'negosiasi',
    labelId: 'Negosiasi',
    labelEn: 'Negotiation',
    saveValue: 'Negotiation',
    rawStatuses: ['Negotiation', 'Proposal Sent'],
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  {
    key: 'pelanggan',
    labelId: 'Menjadi Pelanggan',
    labelEn: 'Customer',
    saveValue: 'Won',
    rawStatuses: ['Won', 'Converted / Won', 'Converted', 'Menjadi Klien'],
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    key: 'tidak-lanjut',
    labelId: 'Tidak Lanjut',
    labelEn: 'Closed',
    saveValue: 'Lost',
    rawStatuses: ['Lost', 'Lost / Not Interested', 'Not Qualified', 'Not Interested', 'Tidak Tertarik'],
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
];

function getSimpleStatusOption(rawStatus: string): SimpleLeadStatusOption {
  const found = SIMPLE_LEAD_STATUSES.find((opt) => opt.rawStatuses.includes(rawStatus));
  return found || SIMPLE_LEAD_STATUSES[0];
}

function getLeadServiceDisplay(lead: Lead, lang: Language): string {
  const resolved = resolveLeadDemoCategory(lead);
  if (resolved.valid && resolved.categoryLabel) {
    return resolved.isDemoRequest
      ? resolved.categoryLabel
      : translateLeadOption(resolved.categoryLabel, lang);
  }
  if (lead.demoName) return lead.demoName;
  if (lead.serviceInterest) return translateLeadOption(lead.serviceInterest, lang);
  if (lead.requestType) return translateLeadOption(lead.requestType, lang);
  return '-';
}

function buildSafeLeadWhatsAppAction(lead: Lead, lang: Language): {
  valid: boolean;
  waUrl: string;
  message: string;
} {
  if (isSampleContohLead(lead) || !lead.whatsapp || !isValidWhatsAppPhone(lead.whatsapp)) {
    return { valid: false, waUrl: '', message: '' };
  }
  const resolved = resolveLeadDemoCategory(lead);
  if (!resolved.valid) {
    return { valid: false, waUrl: '', message: '' };
  }
  const message = buildDefaultWhatsAppTemplate(lead, lang);
  if (!message) {
    return { valid: false, waUrl: '', message: '' };
  }
  const checked = buildValidatedWhatsAppUrl({
    whatsapp: lead.whatsapp,
    fullName: lead.name,
    demoCategoryLabel: resolved.categoryLabel,
    message,
    requireCategory: resolved.isDemoRequest,
  });
  return {
    valid: checked.valid,
    waUrl: checked.valid ? checked.waUrl : '',
    message,
  };
}

const LEAD_SOURCE_OPTIONS: LeadSourceCategory[] = [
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
  'Google Ads',
  'Organic Search',
  'Direct Traffic',
  'Referral',
  'Other',
];

const getStatusBadgeClass = (status: LeadStatus) => {
  switch (status) {
    case 'New Lead':
    case 'New Demo Request':
    case 'Baru':
      return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'Uncontacted':
    case 'Belum Dihubungi':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'Contacted':
    case 'Sudah Dihubungi':
      return 'bg-purple-100 text-purple-800 border-purple-200';
    case 'Follow-up':
    case 'Follow-up Required':
    case 'Waiting for Response':
    case 'Follow-up Lagi':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'Consultation Scheduled':
    case 'Demo Access Granted':
    case 'Demo Viewed':
      return 'bg-indigo-100 text-indigo-800 border-indigo-200';
    case 'Consultation Completed':
    case 'Tertarik':
      return 'bg-violet-100 text-violet-800 border-violet-200';
    case 'Proposal Sent':
      return 'bg-cyan-100 text-cyan-800 border-cyan-200';
    case 'Negotiation':
      return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'Won':
    case 'Converted / Won':
    case 'Menjadi Klien':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'Lost':
    case 'Lost / Not Interested':
      return 'bg-red-100 text-red-700 border-red-200';
    case 'Not Qualified':
    case 'Tidak Tertarik':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    case 'Contoh':
      return 'bg-slate-100 text-slate-700 border-slate-300 border-dashed';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const LEAD_OPTION_TRANSLATIONS: Record<string, { id: string; en: string }> = {
  'Belum Ditugaskan': { id: 'Belum Ditugaskan', en: 'Unassigned' },
  'Retail / E-commerce': { id: 'Ritel / E-commerce', en: 'Retail / E-commerce' },
  'Food & Beverage': { id: 'Makanan & Minuman', en: 'Food & Beverage' },
  'Travel & Tourism': { id: 'Perjalanan & Pariwisata', en: 'Travel & Tourism' },
  Property: { id: 'Properti', en: 'Property' },
  'Professional Services': { id: 'Layanan Profesional', en: 'Professional Services' },
  Education: { id: 'Pendidikan', en: 'Education' },
  Healthcare: { id: 'Kesehatan', en: 'Healthcare' },
  Other: { id: 'Lainnya', en: 'Other' },
  'Website Company Profile': { id: 'Website Company Profile', en: 'Company Profile Website' },
  'Custom Website / Web Application': { id: 'Website Kustom / Aplikasi Web', en: 'Custom Website / Web Application' },
  'E-commerce Website': { id: 'Website E-commerce', en: 'E-commerce Website' },
  'Mobile Application Development': { id: 'Pengembangan Aplikasi Mobile', en: 'Mobile Application Development' },
  'Sistem Informasi / Dashboard': { id: 'Sistem Informasi / Dashboard', en: 'Information System / Dashboard' },
  'Digital Marketing': { id: 'Digital Marketing', en: 'Digital Marketing' },
  'SEO Optimization': { id: 'Optimasi SEO', en: 'SEO Optimization' },
  'Website Redesign': { id: 'Redesign Website', en: 'Website Redesign' },
  'Belum tahu, ingin konsultasi': { id: 'Belum tahu, ingin konsultasi', en: 'Not sure yet, would like a consultation' },
  'Minta Demo': { id: 'Minta Demo', en: 'Request Demo' },
  'Konsultasi Proyek': { id: 'Konsultasi Proyek', en: 'Project Consultation' },
  'Minta Penawaran Harga': { id: 'Minta Penawaran Harga', en: 'Request Quotation' },
  'Informasi Layanan': { id: 'Informasi Layanan', en: 'Service Information' },
  'Di bawah Rp3 juta': { id: 'Di bawah Rp3 juta', en: 'Under IDR 3M' },
  'Rp3–5 juta': { id: 'Rp3–5 juta', en: 'IDR 3M–5M' },
  'Rp5–10 juta': { id: 'Rp5–10 juta', en: 'IDR 5M–10M' },
  'Rp10–20 juta': { id: 'Rp10–20 juta', en: 'IDR 10M–20M' },
  'Rp20–50 juta': { id: 'Rp20–50 juta', en: 'IDR 20M–50M' },
  'Rp50–100 juta': { id: 'Rp50–100 juta', en: 'IDR 50M–100M' },
  'Di atas Rp50 juta': { id: 'Di atas Rp50 juta', en: 'Above IDR 50M' },
  'Di atas Rp100 juta': { id: 'Di atas Rp100 juta', en: 'Above IDR 100M' },
  'Belum menentukan': { id: 'Belum menentukan', en: 'Undecided' },
  Secepatnya: { id: 'Secepatnya', en: 'As soon as possible' },
  'Dalam 1 bulan': { id: 'Dalam 1 bulan', en: 'Within 1 month' },
  'Dalam 1–3 bulan': { id: 'Dalam 1–3 bulan', en: 'Within 1–3 months' },
  'Masih tahap perencanaan': { id: 'Masih tahap perencanaan', en: 'Still in planning stage' },
  'Tidak ingin dihubungi dahulu, hanya meminta informasi': {
    id: 'Tidak ingin dihubungi dahulu, hanya meminta informasi',
    en: 'Do not contact yet, requesting information only',
  },
  'Website Demo Request': { id: 'Permintaan Demo Website', en: 'Website Demo Request' },
  'Website Demo Registration': { id: 'Registrasi Demo Website', en: 'Website Demo Registration' },
  Consultation: { id: 'Konsultasi', en: 'Consultation' },
  'Quote Request': { id: 'Permintaan Penawaran', en: 'Quote Request' },
  'Contact Form': { id: 'Formulir Kontak', en: 'Contact Form' },
  'Digital Marketing & SEO': { id: 'Digital Marketing & SEO', en: 'Digital Marketing & SEO' },
  Homepage: { id: 'Beranda', en: 'Homepage' },
  Services: { id: 'Layanan', en: 'Services' },
  Pricing: { id: 'Harga', en: 'Pricing' },
  Portfolio: { id: 'Portofolio', en: 'Portfolio' },
  'Demo Showcase': { id: 'Etalase Demo', en: 'Demo Showcase' },
  'Google Ads': { id: 'Google Ads', en: 'Google Ads' },
  'Organic Search': { id: 'Pencarian Organik', en: 'Organic Search' },
  'Direct Traffic': { id: 'Kunjungan Langsung', en: 'Direct Traffic' },
  Referral: { id: 'Referral', en: 'Referral' },
  Telepon: { id: 'Telepon', en: 'Phone' },
  Catatan: { id: 'Catatan', en: 'Note' },
  Schedule: { id: 'Jadwal', en: 'Schedule' },
};

function translateLeadOption(value: string, lang: Language): string {
  const entry = LEAD_OPTION_TRANSLATIONS[value];
  if (!entry) return value;
  return lang === 'en' ? entry.en : entry.id;
}

function buildDefaultWhatsAppTemplate(lead: Lead, lang: Language = 'id'): string {
  const resolved = resolveLeadDemoCategory(lead);
  if (!resolved.valid) {
    // NEVER return a static default or guessed product/category name!
    return '';
  }
  const additionalCategories = resolved.allRequestedDemos
    .map((d) => d.demoName)
    .filter((name) => name.toLowerCase() !== resolved.categoryLabel.toLowerCase());

  if (resolved.isDemoRequest) {
    try {
      return buildDemoConfirmationWhatsAppMessage({
        fullName: lead.name,
        demoCategoryLabel: resolved.categoryLabel,
        lang,
        additionalCategories,
        requestId: lead.demoRequestId,
      });
    } catch {
      return '';
    }
  }

  if (lang === 'en') {
    const serviceLabel = translateLeadOption(resolved.categoryLabel, 'en');
    return (
      `Hello ${lead.name}, thank you for contacting Smart Tech Digital Indonesia.\n\n` +
      `We have received your inquiry regarding *${serviceLabel}*.\n\n` +
      `Our team is ready to walk you through our solution or schedule a tailored session for your business needs.\n\n` +
      `Would now be a convenient time for a brief discussion?\n\n` +
      `Best regards,\n*Smart Tech Digital Indonesia*`
    );
  }
  return (
    `Halo ${lead.name}, terima kasih telah menghubungi Smart Tech Digital Indonesia.\n\n` +
    `Kami telah menerima permintaan Anda terkait *${resolved.categoryLabel}*.\n\n` +
    `Tim Smart Tech siap membantu menjelaskan solusi sesuai kebutuhan bisnis Anda.\n\n` +
    `Apakah waktu ini nyaman untuk kami diskusikan lebih lanjut?\n\n` +
    `Salam,\n*Smart Tech Digital Indonesia*`
  );
}

function buildDefaultEmailSubject(lead: Lead, lang: Language = 'id'): string {
  if (lang === 'en') {
    const serviceLabel = lead.serviceInterest
      ? translateLeadOption(lead.serviceInterest, 'en')
      : 'Smart Tech Digital Solutions';
    return `Follow-up on Your ${serviceLabel} Inquiry — Smart Tech (${lead.id})`;
  }
  const serviceLabel = lead.serviceInterest || 'Solusi Digital Smart Tech';
  return `Tindak Lanjut Permintaan ${serviceLabel} — Smart Tech (${lead.id})`;
}

function buildDefaultEmailBody(lead: Lead, lang: Language = 'id'): string {
  if (lang === 'en') {
    const serviceLabel = lead.serviceInterest
      ? translateLeadOption(lead.serviceInterest, 'en')
      : 'Smart Tech Digital Solutions';
    const companyLine = lead.company ? ` for ${lead.company}` : '';
    return (
      `Hello ${lead.name},\n\n` +
      `Thank you for reaching out to Smart Tech regarding ${serviceLabel}${companyLine}.\n\n` +
      `Our team has reviewed the details you submitted and is ready to help prepare architecture recommendations, a dedicated demo session, or a tailored quotation aligned with your business goals.\n\n` +
      `Please reply to this email with a time that works best for a brief 15–30 minute discussion.\n\n` +
      `Warm regards,\nSmart Tech Team\ninfo@smarttechindo.com`
    );
  }
  const serviceLabel = lead.serviceInterest || 'Solusi Digital Smart Tech';
  const companyLine = lead.company ? ` untuk ${lead.company}` : '';
  return (
    `Halo ${lead.name},\n\n` +
    `Terima kasih telah menghubungi Smart Tech terkait kebutuhan ${serviceLabel}${companyLine}.\n\n` +
    `Tim kami telah meninjau informasi yang Anda kirimkan dan siap membantu menyusun rekomendasi arsitektur, sesi demo khusus, atau estimasi penawaran sesuai target bisnis Anda.\n\n` +
    `Silakan balas email ini dengan jadwal yang paling nyaman bagi Anda untuk diskusi singkat (15–30 menit).\n\n` +
    `Salam hangat,\nSmart Tech Team\ninfo@smarttechindo.com`
  );
}

export const LeadsView: React.FC<LeadsViewProps> = ({
  mode,
  id,
  preset = 'all',
  basePath = '/admin/leads',
  onNavigate,
  onToast,
}) => {
  const { lang, bi, translateStatus } = useLanguage();
  const locale = lang === 'en' ? 'en-US' : 'id-ID';
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [simpleStatusFilter, setSimpleStatusFilter] = useState<'all' | SimpleLeadStatusOption['key']>(() =>
    preset === 'new' ? 'baru' : preset === 'followup' ? 'dihubungi' : 'all'
  );
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [marketingFilter, setMarketingFilter] = useState('Semua');
  const [sourceFilter, setSourceFilter] = useState('Semua');
  const [serviceFilter, setServiceFilter] = useState('Semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dynamicSources, setDynamicSources] = useState<string[]>([]);
  const [dynamicServices, setDynamicServices] = useState<string[]>([]);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Super Admin CRM & Demo Data Cleanup Audit Modal State
  const [cleanupModalOpen, setCleanupModalOpen] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [cleanupExecuting, setCleanupExecuting] = useState(false);
  const [cleanupReport, setCleanupReport] = useState<any | null>(null);
  const [cleanupError, setCleanupError] = useState<string | null>(null);

  // Digital Follow-up Tabs in Detail View
  const [followUpTab, setFollowUpTab] = useState<'whatsapp' | 'email' | 'schedule' | 'note'>('whatsapp');
  const [waMessage, setWaMessage] = useState('');
  const [waSending, setWaSending] = useState(false);
  const [preparedWaLink, setPreparedWaLink] = useState<string | null>(null);

  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailSending, setEmailSending] = useState(false);

  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [scheduleNote, setScheduleNote] = useState('');
  const [scheduleAddCalendar, setScheduleAddCalendar] = useState(true);
  const [scheduleSaving, setScheduleSaving] = useState(false);

  // Follow-up note form
  const [noteType, setNoteType] = useState<LeadNote['type']>('WhatsApp');
  const [noteContent, setNoteContent] = useState('');
  const [noteAuthor, setNoteAuthor] = useState(() => (lang === 'en' ? 'Marketing Team' : 'Tim Marketing'));
  const [submittingNote, setSubmittingNote] = useState(false);

  // Status & Assignment Quick Updates in Detail View
  const [detailStatus, setDetailStatus] = useState<LeadStatus>('New Lead');
  const [detailMarketing, setDetailMarketing] = useState('Belum Ditugaskan');
  const [detailNextFollowUp, setDetailNextFollowUp] = useState('');
  const [savingDetailChanges, setSavingDetailChanges] = useState(false);
  const [convertingToConsultation, setConvertingToConsultation] = useState(false);
  const [convertingToClient, setConvertingToClient] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [convertForm, setConvertForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    productName: '',
    packageName: '',
    dealValue: '',
    projectNotes: '',
    createProject: true,
    projectTargetDate: '',
  });
  const [convertedResult, setConvertedResult] = useState<{
    clientId: string;
    portalAccessCode?: string;
    projectId?: string;
    whatsappMessage?: string;
    whatsappUrl?: string;
  } | null>(null);

  // Edit Lead Info Form State
  const [editLeadData, setEditLeadData] = useState({
    name: '',
    company: '',
    industry: '',
    serviceInterest: '',
    demoName: '',
    demoSlug: '',
    requestType: '',
    description: '',
    whatsapp: '',
    phone: '',
    email: '',
    budget: '',
    timeline: '',
    followUpPreference: 'WhatsApp',
    address: '',
    source: 'Other' as LeadSourceCategory,
    sourcePage: '',
    assignedMarketing: 'Belum Ditugaskan',
    status: 'New Lead' as LeadStatus,
    nextFollowUpDate: '',
  });
  const [savingEditLead, setSavingEditLead] = useState(false);
  const [manualCategoryConfirmed, setManualCategoryConfirmed] = useState(false);
  const activeLeadReqRef = useRef(0);

  // New Lead Form State
  const [newLeadData, setNewLeadData] = useState({
    name: '',
    company: '',
    industry: '',
    serviceInterest: 'Website Company Profile',
    requestType: 'Konsultasi Proyek',
    description: '',
    whatsapp: '',
    phone: '',
    email: '',
    budget: 'Belum menentukan',
    timeline: 'Dalam 1 bulan',
    followUpPreference: 'WhatsApp',
    address: '',
    leadSource: 'Other' as LeadSourceCategory,
    assignedMarketing: 'Belum Ditugaskan',
    status: 'New Lead' as LeadStatus,
    initialNote: '',
  });
  const [submittingNewLead, setSubmittingNewLead] = useState(false);

  const buildFilterQueryParams = () => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.append('search', searchQuery.trim());
    if (statusFilter !== 'Semua') params.append('status', statusFilter);
    if (marketingFilter !== 'Semua') params.append('marketing', marketingFilter);
    if (sourceFilter !== 'Semua') params.append('source', sourceFilter);
    if (serviceFilter !== 'Semua') params.append('service', serviceFilter);
    if (dateFrom) params.append('dateFrom', dateFrom);
    if (dateTo) params.append('dateTo', dateTo);
    return params;
  };

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const params = buildFilterQueryParams();
      const res = await adminFetch(`/api/admin/leads?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setLeads(data.data || []);
        if (data.filters?.sources && Array.isArray(data.filters.sources)) {
          setDynamicSources(data.filters.sources);
        }
        if (data.filters?.services && Array.isArray(data.filters.services)) {
          setDynamicServices(data.filters.services);
        }
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal memuat daftar lead.', 'Failed to load leads list.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchLeadDetail = async (leadId: string) => {
    const reqSeq = ++activeLeadReqRef.current;
    // Immediately clear previous lead state to prevent cross-lead category leakage
    setSelectedLead(null);
    setWaMessage('');
    setPreparedWaLink(null);
    setManualCategoryConfirmed(false);
    setLoading(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${leadId}`);
      const data = await res.json();
      if (reqSeq !== activeLeadReqRef.current) return;
      if (data.success && data.data) {
        const lead: Lead = data.data;
        setSelectedLead(lead);
        setDetailStatus(lead.status);
        setDetailMarketing(lead.assignedMarketing || 'Belum Ditugaskan');
        setDetailNextFollowUp(lead.nextFollowUpDate || '');
        setEditLeadData({
          name: lead.name || '',
          company: lead.company || '',
          industry: lead.industry || '',
          serviceInterest: lead.serviceInterest || '',
          demoName: lead.demoName || '',
          demoSlug: lead.demoSlug || '',
          requestType: lead.requestType || '',
          description: lead.description || '',
          whatsapp: lead.whatsapp || '',
          phone: lead.phone || '',
          email: lead.email || '',
          budget: lead.budget || '',
          timeline: lead.timeline || '',
          followUpPreference: lead.followUpPreference || 'WhatsApp',
          address: lead.address || '',
          source: (lead.source || 'Other') as LeadSourceCategory,
          sourcePage: lead.sourcePage || lead.landingPage || '',
          assignedMarketing: lead.assignedMarketing || 'Belum Ditugaskan',
          status: lead.status,
          nextFollowUpDate: lead.nextFollowUpDate || '',
        });
        setWaMessage(buildDefaultWhatsAppTemplate(lead, lang));
        setEmailSubject(buildDefaultEmailSubject(lead, lang));
        setEmailBody(buildDefaultEmailBody(lead, lang));
        setPreparedWaLink(null);
      } else {
        onToast(bi('Terjadi Kesalahan', 'Error'), bi('Data lead tidak ditemukan.', 'Lead record not found.'), 'error');
        onNavigate(basePath);
      }
    } catch {
      if (reqSeq !== activeLeadReqRef.current) return;
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal memuat detail lead.', 'Failed to load lead details.'), 'error');
    } finally {
      if (reqSeq === activeLeadReqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (mode === 'list') {
      fetchLeads();
    } else if (id && (mode === 'detail' || mode === 'edit')) {
      fetchLeadDetail(id);
    } else {
      setLoading(false);
    }
  }, [mode, id, statusFilter, marketingFilter, sourceFilter, serviceFilter, dateFrom, dateTo]);

  useEffect(() => {
    setSimpleStatusFilter(preset === 'new' ? 'baru' : preset === 'followup' ? 'dihubungi' : 'all');
  }, [preset]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads();
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('Semua');
    setSimpleStatusFilter('all');
    setMarketingFilter('Semua');
    setSourceFilter('Semua');
    setServiceFilter('Semua');
    setDateFrom('');
    setDateTo('');
  };

  const handleQuickStatusChange = async (lead: Lead, nextStatus: LeadStatus) => {
    if (!lead?.id || lead.status === nextStatus || isSampleContohLead(lead)) return;
    setUpdatingStatusId(lead.id);
    try {
      const res = await adminFetch(`/api/admin/leads/${lead.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        invalidateAdminCache('dashboard:summary');
        setLeads((prev) =>
          prev.map((item) => (item.id === lead.id ? { ...item, status: nextStatus } : item))
        );
        const simple = getSimpleStatusOption(nextStatus);
        onToast(
          bi('Status Diperbarui', 'Status Updated'),
          bi(
            `${lead.name}: ${simple.labelId}`,
            `${lead.name}: ${simple.labelEn}`
          ),
          'success'
        );
      } else {
        onToast(
          bi('Gagal Memperbarui Status', 'Status Update Failed'),
          json?.error || bi('Tidak dapat menyimpan perubahan status.', 'Unable to save status change.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Koneksi terputus saat memperbarui status.', 'Connection lost while updating status.'),
        'error'
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const params = buildFilterQueryParams();
      const res = await adminFetch(`/api/admin/leads/export?${params.toString()}`);
      if (!res.ok) {
        onToast(
          bi('Gagal Ekspor CSV', 'CSV Export Failed'),
          bi('Tidak dapat mengunduh data lead saat ini.', 'Unable to download leads data right now.'),
          'error'
        );
        return;
      }
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `smarttech-crm-leads-${stamp}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onToast(
        bi('Ekspor CSV Berhasil', 'CSV Exported'),
        bi('File CSV data CRM Leads berhasil diunduh.', 'CRM Leads CSV file has been downloaded.')
      );
    } catch {
      onToast(
        bi('Terjadi Kesalahan', 'Error'),
        bi('Terjadi kendala saat mengekspor data CSV.', 'An error occurred while exporting CSV data.'),
        'error'
      );
    } finally {
      setExportingCsv(false);
    }
  };

  const handleSaveEditedLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !editLeadData.name.trim() || savingEditLead) return;
    const origDemoName = (selectedLead?.demoName || '').trim();
    const origDemoSlug = (selectedLead?.demoSlug || '').trim().toLowerCase();
    const newDemoName = editLeadData.demoName.trim();
    const newDemoSlug = editLeadData.demoSlug.trim().toLowerCase();
    const demoCategoryChanged = newDemoName !== origDemoName || newDemoSlug !== origDemoSlug;
    if (demoCategoryChanged && !manualCategoryConfirmed) {
      onToast(
        bi('Konfirmasi Perubahan Kategori', 'Confirm Category Change'),
        bi(
          'Anda mengubah kategori demo secara manual. Centang konfirmasi terlebih dahulu sebelum menyimpan.',
          'You modified the demo category manually. Check the confirmation box before saving.'
        ),
        'error'
      );
      return;
    }
    setSavingEditLead(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editLeadData.name.trim(),
          company: editLeadData.company.trim(),
          industry: editLeadData.industry.trim(),
          serviceInterest: editLeadData.serviceInterest.trim(),
          demoName: newDemoName,
          demoSlug: newDemoSlug,
          requestType: editLeadData.requestType.trim(),
          description: editLeadData.description.trim(),
          whatsapp: editLeadData.whatsapp.trim(),
          phone: editLeadData.phone.trim(),
          email: editLeadData.email.trim(),
          budget: editLeadData.budget.trim(),
          timeline: editLeadData.timeline.trim(),
          followUpPreference: editLeadData.followUpPreference.trim(),
          address: editLeadData.address.trim(),
          source: editLeadData.source,
          sourcePage: editLeadData.sourcePage.trim(),
          assignedMarketing: editLeadData.assignedMarketing,
          status: editLeadData.status,
          nextFollowUpDate: editLeadData.nextFollowUpDate,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        invalidateAdminCache('dashboard:summary');
        setManualCategoryConfirmed(false);
        onToast(
          bi('Berhasil', 'Success'),
          demoCategoryChanged
            ? bi(
                'Kategori demo diperbarui dan dicatat di audit log. Pesan WhatsApp tidak dikirim otomatis — silakan tinjau kembali sebelum konfirmasi.',
                'Demo category updated and recorded in audit log. WhatsApp was not sent automatically — please review before confirming.'
              )
            : bi(
                'Informasi lead berhasil diperbarui dan dicatat di riwayat aktivitas.',
                'Lead details have been updated and logged in the activity history.'
              )
        );
        onNavigate(`${basePath}/${id}`);
      } else {
        onToast(
          bi('Peringatan', 'Warning'),
          data.error || bi('Gagal memperbarui informasi lead.', 'Failed to update lead details.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    } finally {
      setSavingEditLead(false);
    }
  };

  // Digital Follow-up: WhatsApp
  const handleSendWhatsAppFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !selectedLead || waSending) return;
    const resolvedCategory = resolveLeadDemoCategory(selectedLead);
    const waCheck = buildValidatedWhatsAppUrl({
      whatsapp: selectedLead.whatsapp,
      fullName: selectedLead.name,
      demoCategoryLabel: resolvedCategory.categoryLabel,
      message: waMessage.trim(),
      requireCategory: resolvedCategory.isDemoRequest,
    });
    if (!waCheck.valid) {
      onToast(
        bi('Validasi WhatsApp Gagal', 'WhatsApp Validation Failed'),
        waCheck.error || bi('Data WhatsApp atau kategori demo tidak valid.', 'Invalid WhatsApp or demo category data.'),
        'error'
      );
      return;
    }
    setWaSending(true);
    setPreparedWaLink(null);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'WhatsApp',
          message: waMessage.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.waUrl) {
          setPreparedWaLink(data.waUrl);
          onToast(
            bi('Follow-up WhatsApp Siap', 'WhatsApp Follow-up Ready'),
            bi(
              'Riwayat follow-up tercatat. Klik tombol "Buka WhatsApp Sekarang" untuk mengirim pesan.',
              'Follow-up logged. Click "Open WhatsApp Now" to send the message.'
            )
          );
        } else {
          onToast(
            bi('Follow-up WhatsApp Terkirim', 'WhatsApp Follow-up Sent'),
            bi(
              'Pesan WhatsApp berhasil dikirim dan dicatat ke CRM.',
              'WhatsApp message has been sent and recorded in the CRM.'
            )
          );
        }
        fetchLeadDetail(id);
      } else {
        onToast(
          bi('Gagal Follow-up WhatsApp', 'WhatsApp Follow-up Failed'),
          data.error || bi('Tidak dapat memproses follow-up WhatsApp.', 'Unable to process WhatsApp follow-up.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Terjadi Kesalahan', 'Error'),
        bi('Terjadi kendala saat memproses follow-up WhatsApp.', 'An error occurred while processing the WhatsApp follow-up.'),
        'error'
      );
    } finally {
      setWaSending(false);
    }
  };

  // Digital Follow-up: Email
  const handleSendEmailFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !emailSubject.trim() || !emailBody.trim() || emailSending) return;
    setEmailSending(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'Email',
          subject: emailSubject.trim(),
          message: emailBody.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast(
          bi('Follow-up Email Diproses', 'Email Follow-up Processed'),
          data.status === 'sent'
            ? bi('Email follow-up berhasil dikirim ke calon pelanggan.', 'Follow-up email has been sent to the prospect.')
            : bi(
                'Email follow-up dicatat ke sistem CRM (konfigurasikan RESEND_API_KEY untuk pengiriman SMTP/API langsung).',
                'Follow-up email has been logged in the CRM (configure RESEND_API_KEY for direct SMTP/API delivery).'
              )
        );
        fetchLeadDetail(id);
      } else {
        onToast(
          bi('Gagal Follow-up Email', 'Email Follow-up Failed'),
          data.error || bi('Tidak dapat mengirim follow-up email.', 'Unable to send follow-up email.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Terjadi Kesalahan', 'Error'),
        bi('Terjadi kendala saat memproses follow-up email.', 'An error occurred while processing the email follow-up.'),
        'error'
      );
    } finally {
      setEmailSending(false);
    }
  };

  // Digital Follow-up: Schedule
  const handleScheduleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !scheduleDate || scheduleSaving) return;
    setScheduleSaving(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}/follow-up`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'Schedule',
          scheduleDate,
          scheduleTime,
          message:
            scheduleNote.trim() ||
            bi(
              `Follow-up terjadwal dengan ${selectedLead?.name}`,
              `Scheduled follow-up with ${selectedLead?.name}`
            ),
          addToCalendar: scheduleAddCalendar,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast(
          bi('Jadwal Tersimpan', 'Schedule Saved'),
          bi(
            `Follow-up dijadwalkan pada ${scheduleDate} pukul ${scheduleTime} WIB.`,
            `Follow-up scheduled for ${scheduleDate} at ${scheduleTime} WIB.`
          )
        );
        setScheduleNote('');
        fetchLeadDetail(id);
      } else {
        onToast(
          bi('Gagal Menjadwalkan', 'Scheduling Failed'),
          data.error || bi('Tidak dapat menyimpan jadwal follow-up.', 'Unable to save follow-up schedule.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Terjadi Kesalahan', 'Error'),
        bi('Terjadi kendala saat menyimpan jadwal follow-up.', 'An error occurred while saving the follow-up schedule.'),
        'error'
      );
    } finally {
      setScheduleSaving(false);
    }
  };

  // Add Follow-up Note
  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !noteContent.trim() || submittingNote) return;

    setSubmittingNote(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: noteAuthor,
          type: noteType,
          content: noteContent.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast(bi('Berhasil', 'Success'), bi('Catatan follow-up berhasil dicatat.', 'Follow-up note has been saved.'));
        setNoteContent('');
        fetchLeadDetail(id);
      } else {
        onToast(
          bi('Peringatan', 'Warning'),
          data.error || bi('Gagal menyimpan catatan.', 'Failed to save note.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    } finally {
      setSubmittingNote(false);
    }
  };

  // Save Lead Status, PIC, & Next Follow-up
  const handleSaveDetailUpdates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || savingDetailChanges) return;

    setSavingDetailChanges(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: detailStatus,
          assignedMarketing: detailMarketing,
          nextFollowUpDate: detailNextFollowUp,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast(
          bi('Berhasil', 'Success'),
          bi('Status dan penugasan lead berhasil disimpan.', 'Lead status and assignment have been saved.')
        );
        invalidateAdminCache('dashboard:summary');
        fetchLeadDetail(id);
      } else {
        onToast(
          bi('Peringatan', 'Warning'),
          data.error || bi('Gagal menyimpan perubahan.', 'Failed to save changes.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    } finally {
      setSavingDetailChanges(false);
    }
  };

  // Convert Lead to Consultation
  const handleConvertToConsultation = async () => {
    if (!id || convertingToConsultation) return;

    setConvertingToConsultation(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}/convert-to-consultation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast(
          bi('Berhasil Dikonversi', 'Converted Successfully'),
          data.message || bi('Lead berhasil diteruskan ke Konsultasi.', 'Lead has been converted to a Consultation.')
        );
        fetchLeadDetail(id);
      } else {
        onToast(
          bi('Peringatan', 'Warning'),
          data.error || bi('Gagal meneruskan ke konsultasi.', 'Failed to convert lead to consultation.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    } finally {
      setConvertingToConsultation(false);
    }
  };

  // Open Convert Lead to Customer Modal
  const openConvertToClientModal = () => {
    if (!selectedLead) return;
    setConvertedResult(null);
    setConvertForm({
      name: selectedLead.name || '',
      company: selectedLead.company || selectedLead.name || '',
      email: selectedLead.email || '',
      phone: selectedLead.whatsapp || selectedLead.phone || '',
      productName: selectedLead.demoName || selectedLead.serviceInterest || '',
      packageName: '',
      dealValue: selectedLead.dealValue ? String(selectedLead.dealValue) : '',
      projectNotes: '',
      createProject: true,
      projectTargetDate: '',
    });
    setShowConvertModal(true);
  };

  // Convert Lead to Client
  const handleConvertToClient = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!id || convertingToClient) return;

    setConvertingToClient(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}/convert-to-client`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: convertForm.name.trim() || undefined,
          company: convertForm.company.trim() || undefined,
          email: convertForm.email.trim() || undefined,
          phone: convertForm.phone.trim() || undefined,
          productName: convertForm.productName.trim() || undefined,
          packageName: convertForm.packageName.trim() || undefined,
          dealValue: convertForm.dealValue ? Number(convertForm.dealValue) : undefined,
          projectNotes: convertForm.projectNotes.trim() || undefined,
          createProject: convertForm.createProject,
          projectTargetDate: convertForm.projectTargetDate.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const clientRec = data.data?.client;
        const projRec = data.data?.project;
        const portalMsg: string | undefined = data.data?.portalActivationMessage;
        let waUrl = '';
        const rawPhone = (convertForm.phone || selectedLead?.whatsapp || selectedLead?.phone || '').replace(/\D/g, '');
        if (rawPhone && portalMsg) {
          const normPhone = rawPhone.startsWith('0') ? `62${rawPhone.slice(1)}` : rawPhone.startsWith('8') ? `62${rawPhone}` : rawPhone;
          if (normPhone.length >= 8 && normPhone.length <= 15) {
            waUrl = `https://wa.me/${normPhone}?text=${encodeURIComponent(portalMsg)}`;
          }
        }
        setConvertedResult({
          clientId: clientRec?.id || '',
          portalAccessCode: clientRec?.portalAccessCode,
          projectId: projRec?.id,
          whatsappMessage: portalMsg,
          whatsappUrl: waUrl,
        });
        onToast(
          bi('Berhasil Dikonversi ke Customer', 'Converted to Customer'),
          data.message || bi('Lead resmi tercatat sebagai Customer & akses Client Portal aktif.', 'Lead registered as Customer with active Client Portal.')
        );
        invalidateAdminCache('dashboard:summary');
        fetchLeadDetail(id);
      } else {
        onToast(
          bi('Peringatan', 'Warning'),
          data.error || bi('Gagal mengonversi lead ke klien.', 'Failed to convert lead to client.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    } finally {
      setConvertingToClient(false);
    }
  };

  // Submit New Lead Form
  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadData.name.trim() || (!newLeadData.whatsapp.trim() && !newLeadData.email.trim()) || submittingNewLead) {
      return;
    }

    setSubmittingNewLead(true);
    try {
      const res = await adminFetch('/api/admin/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newLeadData.name.trim(),
          company: newLeadData.company.trim() || undefined,
          industry: newLeadData.industry || undefined,
          serviceInterest: newLeadData.serviceInterest || undefined,
          requestType: newLeadData.requestType || undefined,
          description: newLeadData.description.trim() || undefined,
          whatsapp: newLeadData.whatsapp.trim(),
          phone: newLeadData.phone.trim(),
          email: newLeadData.email.trim(),
          budget: newLeadData.budget || undefined,
          timeline: newLeadData.timeline || undefined,
          followUpPreference: newLeadData.followUpPreference || undefined,
          address: newLeadData.address.trim(),
          source: newLeadData.leadSource,
          assignedMarketing: newLeadData.assignedMarketing,
          status: newLeadData.status,
          consentGiven: true,
          communicationConsent: true,
          communicationConsentAt: new Date().toISOString(),
          notes: newLeadData.initialNote.trim()
            ? [
                {
                  id: `NOTE-${Date.now()}`,
                  date: new Date().toISOString(),
                  author: 'Admin',
                  type: 'Catatan',
                  content: newLeadData.initialNote.trim(),
                },
              ]
            : [],
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast(
          bi('Berhasil', 'Success'),
          bi('Lead baru berhasil ditambahkan ke CRM.', 'New lead has been added to the CRM.')
        );
        invalidateAdminCache('dashboard:summary');
        onNavigate(basePath);
      } else {
        onToast(
          bi('Peringatan', 'Warning'),
          data.error || bi('Gagal membuat lead baru.', 'Failed to create new lead.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach the server.'), 'error');
    } finally {
      setSubmittingNewLead(false);
    }
  };

  // ==========================================================================
  // VIEW: NEW LEAD (Full Page Route)
  // ==========================================================================
  if (mode === 'new') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-neutral-border">
          <div>
            <h2 className="font-heading font-bold text-2xl text-navy">
              {bi('Tambah Lead Calon Pelanggan Baru', 'Add New Prospect Lead')}
            </h2>
            <p className="text-neutral-muted text-xs">
              {bi(
                'Pendaftaran data prospek lead secara manual ke dalam CRM Smart Tech',
                'Manually register a prospect lead into the Smart Tech CRM'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(basePath)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-border bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{bi('Kembali ke Daftar', 'Back to List')}</span>
          </button>
        </div>

        <form onSubmit={handleCreateLead} className="bg-white rounded-xl border border-neutral-border p-6 shadow-xs max-w-4xl space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Nama Lengkap', 'Full Name')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newLeadData.name}
                onChange={(e) => setNewLeadData({ ...newLeadData, name: e.target.value })}
                placeholder={bi('Contoh: Hendra Wijaya', 'e.g., Hendra Wijaya')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Nama Perusahaan / Bisnis', 'Company / Business Name')}
              </label>
              <input
                type="text"
                value={newLeadData.company}
                onChange={(e) => setNewLeadData({ ...newLeadData, company: e.target.value })}
                placeholder={bi('Contoh: PT Maju Bersama', 'e.g., PT Maju Bersama')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Bidang Usaha', 'Industry')}
              </label>
              <select
                value={newLeadData.industry}
                onChange={(e) => setNewLeadData({ ...newLeadData, industry: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                <option value="">{bi('-- Pilih Bidang --', '-- Select Industry --')}</option>
                {INDUSTRY_OPTIONS.map((i) => (
                  <option key={i} value={i}>{translateLeadOption(i, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Layanan Diminati', 'Service of Interest')}
              </label>
              <select
                value={newLeadData.serviceInterest}
                onChange={(e) => setNewLeadData({ ...newLeadData, serviceInterest: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {SERVICE_INTEREST_OPTIONS.map((s) => (
                  <option key={s} value={s}>{translateLeadOption(s, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Jenis Permintaan', 'Request Type')}
              </label>
              <select
                value={newLeadData.requestType}
                onChange={(e) => setNewLeadData({ ...newLeadData, requestType: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {REQUEST_TYPE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{translateLeadOption(r, lang)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Nomor WhatsApp', 'WhatsApp Number')} <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={newLeadData.whatsapp}
                onChange={(e) => setNewLeadData({ ...newLeadData, whatsapp: e.target.value })}
                placeholder={bi('Contoh: 08123456789', 'e.g., 08123456789')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Email Aktif', 'Active Email')}
              </label>
              <input
                type="email"
                value={newLeadData.email}
                onChange={(e) => setNewLeadData({ ...newLeadData, email: e.target.value })}
                placeholder={bi('hendra@perusahaan.com', 'hendra@company.com')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Estimasi Anggaran', 'Estimated Budget')}
              </label>
              <select
                value={newLeadData.budget}
                onChange={(e) => setNewLeadData({ ...newLeadData, budget: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b} value={b}>{translateLeadOption(b, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Target Pengerjaan', 'Target Timeline')}
              </label>
              <select
                value={newLeadData.timeline}
                onChange={(e) => setNewLeadData({ ...newLeadData, timeline: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {TIMELINE_OPTIONS.map((tm) => (
                  <option key={tm} value={tm}>{translateLeadOption(tm, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Preferensi Follow-up', 'Follow-up Preference')}
              </label>
              <select
                value={newLeadData.followUpPreference}
                onChange={(e) => setNewLeadData({ ...newLeadData, followUpPreference: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {FOLLOWUP_PREFERENCE_OPTIONS.map((fp) => (
                  <option key={fp} value={fp}>{translateLeadOption(fp, lang)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Sumber Lead', 'Lead Source')}
              </label>
              <select
                value={newLeadData.leadSource}
                onChange={(e) => setNewLeadData({ ...newLeadData, leadSource: e.target.value as LeadSourceCategory })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {LEAD_SOURCE_OPTIONS.map((src) => (
                  <option key={src} value={src}>{translateLeadOption(src, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('PIC Marketing', 'Assigned Marketing PIC')}
              </label>
              <select
                value={newLeadData.assignedMarketing}
                onChange={(e) => setNewLeadData({ ...newLeadData, assignedMarketing: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {MARKETING_TEAM.map((m) => (
                  <option key={m} value={m}>{translateLeadOption(m, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Status Awal', 'Initial Status')}
              </label>
              <select
                value={newLeadData.status}
                onChange={(e) => setNewLeadData({ ...newLeadData, status: e.target.value as LeadStatus })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                <optgroup label={bi('Status Utama CRM', 'Primary CRM Statuses')}>
                  {PRIMARY_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{translateStatus(s)}</option>
                  ))}
                </optgroup>
                <optgroup label={bi('Status Lanjutan', 'Extended Statuses')}>
                  {EXTENDED_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{translateStatus(s)}</option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1.5">
              {bi('Deskripsi Kebutuhan / Catatan Awal', 'Requirements / Initial Note')}
            </label>
            <textarea
              rows={3}
              value={newLeadData.initialNote}
              onChange={(e) => setNewLeadData({ ...newLeadData, initialNote: e.target.value, description: e.target.value })}
              placeholder={bi(
                'Ringkasan kebutuhan bisnis, konteks prospek, atau hasil kontak awal...',
                'Summary of business requirements, prospect context, or initial contact notes...'
              )}
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
            />
          </div>

          <div className="pt-3 border-t border-neutral-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate(basePath)}
              className="px-4 py-2 rounded-lg border border-neutral-border text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {bi('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={submittingNewLead}
              className="px-5 py-2 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">person_add</span>
              <span>
                {submittingNewLead
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Simpan Data Lead', 'Save Lead')}
              </span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ==========================================================================
  // VIEW: EDIT LEAD INFORMATION & STATUS (Full Page Route)
  // ==========================================================================
  if (mode === 'edit') {
    if (loading && !selectedLead) {
      return (
        <div className="bg-white rounded-xl border border-neutral-border p-10 text-center text-xs text-neutral-muted flex items-center justify-center gap-2">
          <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
          <span>{bi('Memuat data lead untuk diedit...', 'Loading lead data for editing...')}</span>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-border">
          <div>
            <h2 className="font-heading font-bold text-2xl text-navy">
              {bi('Edit Informasi Lead', 'Edit Lead Information')}{selectedLead ? ` — ${selectedLead.name}` : ''}
            </h2>
            <p className="text-neutral-muted text-xs">
              {bi(
                'Perbarui data kontak, layanan diminati, kategori bisnis, sumber, dan status follow-up calon pelanggan',
                'Update prospect contact details, service interest, industry, source, and follow-up status'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(id ? `${basePath}/${id}` : basePath)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-border bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer self-start"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{bi('Kembali ke Detail', 'Back to Details')}</span>
          </button>
        </div>

        <form onSubmit={handleSaveEditedLead} className="bg-white rounded-xl border border-neutral-border p-6 shadow-xs max-w-4xl space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Nama Lengkap', 'Full Name')} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={editLeadData.name}
                onChange={(e) => setEditLeadData({ ...editLeadData, name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Nama Perusahaan / Bisnis', 'Company / Business Name')}
              </label>
              <input
                type="text"
                value={editLeadData.company}
                onChange={(e) => setEditLeadData({ ...editLeadData, company: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">{bi('Email', 'Email')}</label>
              <input
                type="email"
                value={editLeadData.email}
                onChange={(e) => setEditLeadData({ ...editLeadData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Nomor WhatsApp', 'WhatsApp Number')}
              </label>
              <input
                type="tel"
                value={editLeadData.whatsapp}
                onChange={(e) => setEditLeadData({ ...editLeadData, whatsapp: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Telepon Alternatif', 'Alternative Phone')}
              </label>
              <input
                type="tel"
                value={editLeadData.phone}
                onChange={(e) => setEditLeadData({ ...editLeadData, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Kategori Bisnis', 'Business Category')}
              </label>
              <input
                type="text"
                list="crm-industry-options"
                value={editLeadData.industry}
                onChange={(e) => setEditLeadData({ ...editLeadData, industry: e.target.value })}
                placeholder={bi('Contoh: Retail / E-commerce', 'e.g., Retail / E-commerce')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              />
              <datalist id="crm-industry-options">
                {INDUSTRY_OPTIONS.map((i) => (
                  <option key={i} value={i} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Layanan Diminati', 'Service of Interest')}
              </label>
              <input
                type="text"
                list="crm-service-options"
                value={editLeadData.serviceInterest}
                onChange={(e) => setEditLeadData({ ...editLeadData, serviceInterest: e.target.value })}
                placeholder={bi('Contoh: Website Company Profile', 'e.g., Company Profile Website')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              />
              <datalist id="crm-service-options">
                {SERVICE_INTEREST_OPTIONS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Jenis Permintaan', 'Request Type')}
              </label>
              <input
                type="text"
                list="crm-request-type-options"
                value={editLeadData.requestType}
                onChange={(e) => setEditLeadData({ ...editLeadData, requestType: e.target.value })}
                placeholder={bi('Contoh: Minta Demo', 'e.g., Request Demo')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              />
              <datalist id="crm-request-type-options">
                {REQUEST_TYPE_OPTIONS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Manual Demo Category Override (with explicit confirmation & audit protection) */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-navy flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-blue text-base">category</span>
                  <span>{bi('Kategori Demo yang Diminta (Manual Override)', 'Requested Demo Category (Manual Override)')}</span>
                </h4>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {bi(
                    'Riwayat permintaan asli customer tetap tersimpan tanpa diubah. Perubahan manual akan dicatat di audit log dan tidak langsung mengirim WhatsApp.',
                    'The customer’s original request history remains untouched. Manual edits are recorded in the audit log and do not auto-send WhatsApp.'
                  )}
                </p>
              </div>
              {selectedLead?.demoName && (
                <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-700">
                  {bi('Tersimpan', 'Stored')}: {selectedLead.demoName}
                  {selectedLead.demoSlug ? ` (${selectedLead.demoSlug})` : ''}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">
                  {bi('Nama Kategori / Produk Demo', 'Demo Category / Product Name')}
                </label>
                <input
                  type="text"
                  list="crm-demo-category-names"
                  value={editLeadData.demoName}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    const matched = DEMO_CATEGORY_OPTIONS.find(
                      (opt) => opt.labelId.toLowerCase() === nextVal.trim().toLowerCase()
                    );
                    setEditLeadData({
                      ...editLeadData,
                      demoName: nextVal,
                      demoSlug: matched && !editLeadData.demoSlug ? (matched.slugs[0] || matched.key) : editLeadData.demoSlug,
                    });
                    setManualCategoryConfirmed(false);
                  }}
                  placeholder={bi('Contoh: E-Commerce, Hotel Management', 'e.g., E-Commerce, Hotel Management')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
                />
                <datalist id="crm-demo-category-names">
                  {DEMO_CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.labelId} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">
                  {bi('Slug Demo (Referensi Teknis)', 'Demo Slug (Technical Reference)')}
                </label>
                <input
                  type="text"
                  list="crm-demo-category-slugs"
                  value={editLeadData.demoSlug}
                  onChange={(e) => {
                    setEditLeadData({ ...editLeadData, demoSlug: e.target.value });
                    setManualCategoryConfirmed(false);
                  }}
                  placeholder={bi('Contoh: toko-baju', 'e.g., toko-baju')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs font-mono text-navy bg-white focus:outline-none focus:border-blue"
                />
                <datalist id="crm-demo-category-slugs">
                  {DEMO_CATEGORY_OPTIONS.flatMap((opt) =>
                    opt.slugs.map((slug) => (
                      <option key={`${opt.key}-${slug}`} value={slug}>
                        {opt.labelId}
                      </option>
                    ))
                  )}
                </datalist>
              </div>
            </div>

            {(() => {
              const origName = (selectedLead?.demoName || '').trim();
              const origSlug = (selectedLead?.demoSlug || '').trim().toLowerCase();
              const hasChanged =
                editLeadData.demoName.trim() !== origName ||
                editLeadData.demoSlug.trim().toLowerCase() !== origSlug;
              if (!hasChanged) return null;
              return (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 space-y-2 text-xs text-amber-950">
                  <div className="flex items-start gap-2">
                    <span className="material-symbols-outlined text-amber-600 text-base shrink-0">warning</span>
                    <div>
                      <strong className="block">
                        {bi('Konfirmasi Perubahan Kategori Demo Manual', 'Confirm Manual Demo Category Change')}
                      </strong>
                      <span>
                        {bi(
                          `Anda mengubah kategori dari "${origName || '-'}" menjadi "${editLeadData.demoName.trim() || '-'}"${editLeadData.demoSlug.trim() ? ` (${editLeadData.demoSlug.trim().toLowerCase()})` : ''}. WhatsApp tidak akan dikirim otomatis.`,
                          `You are changing the category from "${origName || '-'}" to "${editLeadData.demoName.trim() || '-'}"${editLeadData.demoSlug.trim() ? ` (${editLeadData.demoSlug.trim().toLowerCase()})` : ''}. WhatsApp will not be sent automatically.`
                        )}
                      </span>
                    </div>
                  </div>
                  <label className="flex items-start gap-2 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={manualCategoryConfirmed}
                      onChange={(e) => setManualCategoryConfirmed(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400 text-blue focus:ring-blue"
                    />
                    <span>
                      {bi(
                        'Saya memastikan perubahan kategori demo ini benar, dicatat pada audit log, dan akan meninjau pesan WhatsApp secara manual sebelum mengirim.',
                        'I confirm this manual demo category change is accurate, will be logged in the audit trail, and I will review the WhatsApp message manually before sending.'
                      )}
                    </span>
                  </label>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Status Follow-up CRM', 'CRM Follow-up Status')}
              </label>
              <select
                value={editLeadData.status}
                onChange={(e) => setEditLeadData({ ...editLeadData, status: e.target.value as LeadStatus })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                <optgroup label={bi('Status Utama CRM', 'Primary CRM Statuses')}>
                  {PRIMARY_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{translateStatus(s)}</option>
                  ))}
                </optgroup>
                <optgroup label={bi('Status Lanjutan / Demo', 'Extended / Demo Statuses')}>
                  {EXTENDED_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{translateStatus(s)}</option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('PIC Marketing', 'Assigned Marketing PIC')}
              </label>
              <select
                value={editLeadData.assignedMarketing}
                onChange={(e) => setEditLeadData({ ...editLeadData, assignedMarketing: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {MARKETING_TEAM.map((m) => (
                  <option key={m} value={m}>{translateLeadOption(m, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Tanggal Follow-up Berikutnya', 'Next Follow-up Date')}
              </label>
              <input
                type="date"
                value={editLeadData.nextFollowUpDate}
                onChange={(e) => setEditLeadData({ ...editLeadData, nextFollowUpDate: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs font-mono text-navy bg-white focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Sumber Lead', 'Lead Source')}
              </label>
              <select
                value={editLeadData.source}
                onChange={(e) => setEditLeadData({ ...editLeadData, source: e.target.value as LeadSourceCategory })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {LEAD_SOURCE_OPTIONS.map((src) => (
                  <option key={src} value={src}>{translateLeadOption(src, lang)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Halaman Asal', 'Source Page')}
              </label>
              <input
                type="text"
                value={editLeadData.sourcePage}
                onChange={(e) => setEditLeadData({ ...editLeadData, sourcePage: e.target.value })}
                placeholder={bi('/konsultasi atau /demo/...', '/konsultasi or /demo/...')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs font-mono text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                {bi('Estimasi Anggaran', 'Estimated Budget')}
              </label>
              <input
                type="text"
                list="crm-budget-options"
                value={editLeadData.budget}
                onChange={(e) => setEditLeadData({ ...editLeadData, budget: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy focus:outline-none focus:border-blue"
              />
              <datalist id="crm-budget-options">
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1.5">
              {bi('Pesan / Kebutuhan Pelanggan', 'Client Message / Requirements')}
            </label>
            <textarea
              rows={4}
              value={editLeadData.description}
              onChange={(e) => setEditLeadData({ ...editLeadData, description: e.target.value })}
              placeholder={bi(
                'Detail kebutuhan, catatan proyek, atau pertanyaan pelanggan...',
                'Project requirements, notes, or client questions...'
              )}
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
            />
          </div>

          <div className="pt-3 border-t border-neutral-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate(id ? `${basePath}/${id}` : basePath)}
              className="px-4 py-2 rounded-lg border border-neutral-border text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {bi('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={savingEditLead}
              className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">save</span>
              <span>
                {savingEditLead
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Simpan Perubahan Lead', 'Save Lead Changes')}
              </span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  // ==========================================================================
  // VIEW: DETAIL LEAD (Full Page Route with Digital Follow-up Center)
  // ==========================================================================
  if (mode === 'detail' && selectedLead) {
    const cleanWA = selectedLead.whatsapp ? selectedLead.whatsapp.replace(/[^0-9]/g, '') : '';
    const isWaPhoneValid = isValidWhatsAppPhone(selectedLead.whatsapp);
    const resolvedDemoCat = resolveLeadDemoCategory(selectedLead);
    const demoRequestedAtRaw =
      selectedLead.demoRequestedAt ||
      (selectedLead.registrationDate
        ? `${selectedLead.registrationDate}${selectedLead.registrationTime ? ` ${selectedLead.registrationTime}` : ''}`
        : selectedLead.createdAt);
    const isDoNotContact =
      selectedLead.followUpPreference === 'Tidak ingin dihubungi dahulu, hanya meminta informasi';
    const prefersEmailOnly = selectedLead.followUpPreference === 'Email';

    return (
      <div className="space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-border">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate(basePath)}
              className="p-1.5 rounded-lg border border-neutral-border bg-white text-slate-600 hover:text-navy hover:bg-slate-50 transition-colors cursor-pointer"
              title={bi('Kembali ke Daftar Leads', 'Back to Leads List')}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading font-bold text-2xl text-navy">
                  {selectedLead.name}
                </h2>
                {selectedLead.company && (
                  <span className="text-xs font-medium text-slate-500">
                    ({selectedLead.company})
                  </span>
                )}
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getStatusBadgeClass(selectedLead.status)}`}>
                  {translateStatus(selectedLead.status)}
                </span>
                {selectedLead.referralCode && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    Referral: {selectedLead.referralCode}
                  </span>
                )}
              </div>
              <span className="font-mono text-xs text-neutral-muted">
                ID: {selectedLead.id} • {bi('Sumber', 'Source')}: {translateLeadOption(selectedLead.source, lang)} • {bi('Masuk', 'Received')}:{' '}
                {new Date(selectedLead.createdAt).toLocaleDateString(locale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate(`${basePath}/${selectedLead.id}/edit`)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-border bg-white hover:bg-slate-50 text-navy text-xs font-semibold transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">edit</span>
              <span>{bi('Edit Informasi Lead', 'Edit Lead Info')}</span>
            </button>
            {selectedLead.clientId ? (
              <button
                type="button"
                onClick={() => onNavigate(`/admin/clients/${selectedLead.clientId}`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">verified</span>
                <span>{bi('Lihat Klien', 'View Client')} ({selectedLead.clientId})</span>
              </button>
            ) : (
              <>
              <button
                type="button"
                onClick={openConvertToClientModal}
                disabled={convertingToClient}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-sm">person_check</span>
                <span>
                  {convertingToClient
                    ? bi('Mengonversi...', 'Converting...')
                    : bi('CONVERT TO CUSTOMER', 'CONVERT TO CUSTOMER')}
                </span>
              </button>
              {showConvertModal && (
                <div
                  role="dialog"
                  aria-modal="true"
                  className="fixed inset-0 z-[70] bg-slate-950/70 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
                >
                  <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
                    <div className="bg-[#171E24] text-white px-5 py-4 flex items-center justify-between">
                      <div>
                        <h3 className="font-heading font-bold text-base">
                          {bi('Convert Lead to Customer', 'Convert Lead to Customer')}
                        </h3>
                        <p className="text-[11px] text-slate-300 mt-0.5">
                          {bi('Data lead, riwayat demo, & atribusi referral tetap tersimpan.', 'Lead, demo history, and referral attribution are preserved.')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowConvertModal(false)}
                        className="text-white/80 hover:text-white text-lg px-2 cursor-pointer"
                        aria-label={bi('Tutup', 'Close')}
                      >
                        ×
                      </button>
                    </div>
                    {convertedResult ? (
                      <div className="p-5 space-y-4">
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5 text-xs">
                          <div className="font-bold text-emerald-800">
                            {bi('Customer & Akses Client Portal Aktif', 'Customer & Client Portal Activated')}
                          </div>
                          <div>ID Customer: <span className="font-mono font-bold">{convertedResult.clientId}</span></div>
                          {convertedResult.portalAccessCode && (
                            <div>Kode Akses Client Portal: <span className="font-mono font-bold">{convertedResult.portalAccessCode}</span></div>
                          )}
                          {convertedResult.projectId && (
                            <div>ID Proyek Awal: <span className="font-mono font-bold">{convertedResult.projectId}</span></div>
                          )}
                        </div>
                        {convertedResult.whatsappUrl && (
                          <a
                            href={convertedResult.whatsappUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                          >
                            <span>{bi('Kirim Akses Client Portal via WhatsApp', 'Send Client Portal Access via WhatsApp')}</span>
                          </a>
                        )}
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowConvertModal(false);
                              onNavigate(`/admin/clients/${convertedResult.clientId}`);
                            }}
                            className="flex-1 min-h-[40px] rounded-lg bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
                          >
                            {bi('Lihat Profil Customer', 'View Customer Profile')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowConvertModal(false)}
                            className="px-4 min-h-[40px] rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                          >
                            {bi('Tutup', 'Close')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleConvertToClient} className="p-5 space-y-3 text-left">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">{bi('Nama Customer', 'Customer Name')}</label>
                            <input
                              type="text"
                              required
                              value={convertForm.name}
                              onChange={(e) => setConvertForm((f) => ({ ...f, name: e.target.value }))}
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">{bi('Perusahaan / Bisnis', 'Company')}</label>
                            <input
                              type="text"
                              value={convertForm.company}
                              onChange={(e) => setConvertForm((f) => ({ ...f, company: e.target.value }))}
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">Email</label>
                            <input
                              type="email"
                              value={convertForm.email}
                              onChange={(e) => setConvertForm((f) => ({ ...f, email: e.target.value }))}
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">WhatsApp</label>
                            <input
                              type="text"
                              value={convertForm.phone}
                              onChange={(e) => setConvertForm((f) => ({ ...f, phone: e.target.value }))}
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">{bi('Produk / Layanan', 'Product / Service')}</label>
                            <input
                              type="text"
                              value={convertForm.productName}
                              onChange={(e) => setConvertForm((f) => ({ ...f, productName: e.target.value }))}
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">{bi('Paket', 'Package')}</label>
                            <input
                              type="text"
                              value={convertForm.packageName}
                              onChange={(e) => setConvertForm((f) => ({ ...f, packageName: e.target.value }))}
                              placeholder="Starter / Business / Enterprise"
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">{bi('Nilai Deal (Rp)', 'Deal Value (IDR)')}</label>
                            <input
                              type="number"
                              min={0}
                              value={convertForm.dealValue}
                              onChange={(e) => setConvertForm((f) => ({ ...f, dealValue: e.target.value }))}
                              placeholder="0"
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-[#171E24] mb-1">{bi('Target Selesai', 'Target Date')}</label>
                            <input
                              type="text"
                              value={convertForm.projectTargetDate}
                              onChange={(e) => setConvertForm((f) => ({ ...f, projectTargetDate: e.target.value }))}
                              placeholder="Contoh: 30 Maret 2027"
                              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#171E24] mb-1">{bi('Catatan Proyek', 'Project Notes')}</label>
                          <textarea
                            rows={2}
                            value={convertForm.projectNotes}
                            onChange={(e) => setConvertForm((f) => ({ ...f, projectNotes: e.target.value }))}
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={convertForm.createProject}
                            onChange={(e) => setConvertForm((f) => ({ ...f, createProject: e.target.checked }))}
                            className="rounded border-slate-300"
                          />
                          <span>{bi('Sekaligus buat proyek awal di Project Management & Client Portal', 'Also create initial project in Project Management & Client Portal')}</span>
                        </label>
                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setShowConvertModal(false)}
                            className="min-h-[38px] px-4 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                          >
                            {bi('Batal', 'Cancel')}
                          </button>
                          <button
                            type="submit"
                            disabled={convertingToClient}
                            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {convertingToClient ? bi('Memproses...', 'Converting...') : bi('Konversi Sekarang', 'Confirm Conversion')}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>
              )}
              </>
            )}
            {selectedLead.consultationId ? (
              <button
                type="button"
                onClick={() => onNavigate(`/admin/consultations/${selectedLead.consultationId}`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">open_in_new</span>
                <span>{bi('Lihat Konsultasi', 'View Consultation')} ({selectedLead.consultationId})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConvertToConsultation}
                disabled={convertingToConsultation}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-sm">rocket_launch</span>
                <span>
                  {convertingToConsultation
                    ? bi('Mengonversi...', 'Converting...')
                    : bi('Teruskan ke Konsultasi', 'Convert to Consultation')}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 2-Column Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (5 cols): Full Qualification Profile, Consent & Status Management */}
          <div className="lg:col-span-5 space-y-6">
            {/* Business & Contact Profile */}
            <div className="bg-white rounded-xl border border-neutral-border p-5 shadow-xs space-y-4">
              <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                <span className="material-symbols-outlined text-blue text-base">person</span>
                <span>{bi('Profil & Kualifikasi Prospek', 'Prospect Profile & Qualification')}</span>
              </h3>

              <div className="divide-y divide-neutral-border text-xs">
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Nama Lengkap', 'Full Name')}</span>
                  <span className="font-semibold text-navy text-right">{selectedLead.name}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Perusahaan / Bisnis', 'Company / Business')}</span>
                  <span className="font-medium text-navy text-right">{selectedLead.company || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Bidang Usaha', 'Industry')}</span>
                  <span className="text-slate-700 text-right">
                    {selectedLead.industry ? translateLeadOption(selectedLead.industry, lang) : '-'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Layanan Diminati', 'Service of Interest')}</span>
                  <span className="font-semibold text-blue text-right">
                    {selectedLead.serviceInterest ? translateLeadOption(selectedLead.serviceInterest, lang) : '-'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Jenis Permintaan', 'Request Type')}</span>
                  <span className="text-slate-700 text-right">
                    {selectedLead.requestType ? translateLeadOption(selectedLead.requestType, lang) : '-'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2 items-start">
                  <span className="text-neutral-muted shrink-0">{bi('Kategori Demo yang Diminta', 'Requested Demo Category')}</span>
                  <div className="text-right space-y-1">
                    {resolvedDemoCat.valid ? (
                      <>
                        <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue border border-blue-200 font-semibold">
                          {resolvedDemoCat.categoryLabel}
                        </span>
                        {resolvedDemoCat.demoSlug && (
                          <div className="font-mono text-[10px] text-slate-500">
                            slug: {resolvedDemoCat.demoSlug}
                            {resolvedDemoCat.demoId ? ` · ${resolvedDemoCat.demoId}` : ''}
                          </div>
                        )}
                        {resolvedDemoCat.allRequestedDemos.length > 1 && (
                          <div className="text-[10px] text-indigo-700">
                            {bi(
                              `Riwayat (${resolvedDemoCat.allRequestedDemos.length} demo): ${resolvedDemoCat.allRequestedDemos.map((d) => d.demoName).join(', ')}`,
                              `History (${resolvedDemoCat.allRequestedDemos.length} demos): ${resolvedDemoCat.allRequestedDemos.map((d) => d.demoName).join(', ')}`
                            )}
                          </div>
                        )}
                      </>
                    ) : resolvedDemoCat.isDemoRequest ? (
                      <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 font-semibold">
                        {bi('Kategori belum valid / kosong', 'Category missing / invalid')}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </div>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted shrink-0">{bi('Tanggal Permintaan', 'Request Date')}</span>
                  <span className="font-mono text-slate-700 text-right">
                    {demoRequestedAtRaw
                      ? (() => {
                          const parsed = new Date(demoRequestedAtRaw);
                          return Number.isNaN(parsed.getTime())
                            ? demoRequestedAtRaw
                            : parsed.toLocaleDateString(locale, {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              });
                        })()
                      : '-'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted shrink-0">{bi('Status Permintaan', 'Request Status')}</span>
                  <span className="font-semibold text-navy text-right">
                    {selectedLead.accessStatus || translateStatus(selectedLead.status)}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted shrink-0">{bi('Status Persetujuan Demo', 'Demo Approval Status')}</span>
                  <span className="text-right">
                    {selectedLead.demoApprovalStatus ? (
                      <span
                        className={`inline-block px-2 py-0.5 rounded border font-semibold text-[11px] ${
                          selectedLead.demoApprovalStatus === 'Approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : selectedLead.demoApprovalStatus === 'Rejected'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        {selectedLead.demoApprovalStatus}
                      </span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Estimasi Anggaran', 'Estimated Budget')}</span>
                  <span className="font-mono font-semibold text-navy text-right">
                    {selectedLead.budget ? translateLeadOption(selectedLead.budget, lang) : '-'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Target Pengerjaan', 'Target Timeline')}</span>
                  <span className="text-slate-700 text-right">
                    {selectedLead.timeline ? translateLeadOption(selectedLead.timeline, lang) : '-'}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Preferensi Follow-up', 'Follow-up Preference')}</span>
                  <span className="font-semibold text-indigo-700 text-right">
                    {translateLeadOption(selectedLead.followUpPreference || 'WhatsApp', lang)}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('WhatsApp (Privat)', 'WhatsApp (Private)')}</span>
                  <span className="font-mono font-semibold text-emerald-700 text-right">{selectedLead.whatsapp || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Email Aktif', 'Active Email')}</span>
                  <span className="text-slate-700 text-right break-all">{selectedLead.email || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">{bi('Sumber Lead', 'Lead Source')}</span>
                  <span className="font-mono text-navy font-semibold text-right">
                    {translateLeadOption(selectedLead.source, lang)}
                  </span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted shrink-0">{bi('Halaman Asal', 'Source Page')}</span>
                  <span className="font-mono text-slate-700 text-right break-all">
                    {selectedLead.sourcePage || selectedLead.landingPage || '-'}
                  </span>
                </div>
                {selectedLead.interestSource && (
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-neutral-muted shrink-0">{bi('Demo / Konteks Dilihat', 'Demo / Context Viewed')}</span>
                    <span className="text-slate-700 text-right">
                      {selectedLead.interestSource}
                    </span>
                  </div>
                )}
                {selectedLead.referralCode && (
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-neutral-muted shrink-0">{bi('Referral Marketing', 'Marketing Referral')}</span>
                    <span className="font-mono font-bold text-indigo-700 text-right">
                      {selectedLead.referralCode}
                      {selectedLead.assignedMarketing ? ` (${translateLeadOption(selectedLead.assignedMarketing, lang)})` : ''}
                      {selectedLead.referralSource ? ` · ${selectedLead.referralSource}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {selectedLead.description && (
                <div className="p-3 rounded-lg bg-ice border border-neutral-border text-xs">
                  <span className="block font-semibold text-navy mb-1">
                    {bi('Deskripsi Kebutuhan:', 'Requirements Description:')}
                  </span>
                  <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{selectedLead.description}</p>
                </div>
              )}

              {/* Consent & Attribution Metadata (collapsed for simplicity) */}
              <details className="pt-3 border-t border-neutral-border text-[11px]">
                <summary className="cursor-pointer font-semibold text-slate-500 hover:text-navy select-none">
                  {bi('Informasi Teknis & Persetujuan', 'Technical Info & Consent')}
                </summary>
                <div className="pt-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-muted">{bi('Persetujuan Komunikasi', 'Communication Consent')}</span>
                    <span className={selectedLead.communicationConsent !== false ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                      {selectedLead.communicationConsent !== false
                        ? bi('Disetujui ✓', 'Approved ✓')
                        : bi('Tidak Disetujui', 'Not Approved')}
                      {selectedLead.communicationConsentAt && (
                        <span className="font-mono font-normal text-slate-400 ml-1">
                          ({new Date(selectedLead.communicationConsentAt).toLocaleDateString(locale)})
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-neutral-muted">{bi('Persetujuan Pemasaran', 'Marketing Consent')}</span>
                    <span className={selectedLead.marketingConsent ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                      {selectedLead.marketingConsent
                        ? bi('Disetujui ✓', 'Approved ✓')
                        : bi('Tidak Dicentang', 'Not Checked')}
                    </span>
                  </div>
                  {selectedLead.utm && Object.values(selectedLead.utm).some(Boolean) && (
                    <div className="pt-2 border-t border-slate-100">
                      <span className="text-neutral-muted block mb-1 font-mono uppercase text-[10px]">
                        {bi('Pelacakan UTM:', 'UTM Tracking:')}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {Object.entries(selectedLead.utm).map(([k, v]) =>
                          v ? (
                            <span key={k} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">
                              {k}: {v}
                            </span>
                          ) : null
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </details>
            </div>

            {/* Management & Status Update Form */}
            <form onSubmit={handleSaveDetailUpdates} className="bg-white rounded-xl border border-neutral-border p-5 shadow-xs space-y-4">
              <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                <span className="material-symbols-outlined text-blue text-base">manage_accounts</span>
                <span>{bi('Ubah Status Tindak Lanjut', 'Update Follow-Up Status')}</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-navy mb-1">
                    {bi('Status Tindak Lanjut', 'Follow-Up Status')}
                  </label>
                  <select
                    value={detailStatus}
                    onChange={(e) => setDetailStatus(e.target.value as LeadStatus)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-neutral-border bg-white text-navy focus:outline-none focus:border-blue text-xs font-medium"
                  >
                    {SIMPLE_LEAD_STATUSES.map((opt) => (
                      <option key={opt.key} value={opt.saveValue}>
                        {bi(opt.labelId, opt.labelEn)}
                      </option>
                    ))}
                    {!SIMPLE_LEAD_STATUSES.some((opt) => opt.saveValue === detailStatus) && (
                      <option value={detailStatus}>
                        {bi(getSimpleStatusOption(detailStatus).labelId, getSimpleStatusOption(detailStatus).labelEn)} ({translateStatus(detailStatus)})
                      </option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-navy mb-1">
                    {bi('PIC Marketing yang Ditugaskan', 'Assigned Marketing PIC')}
                  </label>
                  <select
                    value={detailMarketing}
                    onChange={(e) => setDetailMarketing(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-border bg-white text-navy focus:outline-none focus:border-blue text-xs"
                  >
                    {MARKETING_TEAM.map((m) => (
                      <option key={m} value={m}>{translateLeadOption(m, lang)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-navy mb-1">
                    {bi('Tanggal Follow-up Berikutnya', 'Next Follow-up Date')}
                  </label>
                  <input
                    type="date"
                    value={detailNextFollowUp}
                    onChange={(e) => setDetailNextFollowUp(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-border bg-white text-navy focus:outline-none focus:border-blue text-xs font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingDetailChanges}
                  className="w-full mt-2 py-2.5 rounded-lg bg-navy hover:bg-slate-800 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-sm">save</span>
                  <span>
                    {savingDetailChanges
                      ? bi('Menyimpan...', 'Saving...')
                      : bi('Simpan Perubahan Status', 'Save Status Changes')}
                  </span>
                </button>
              </div>
            </form>
          </div>

          {/* Right Column (7 cols): Digital Follow-up System, History & Notes */}
          <div className="lg:col-span-7 space-y-6">
            {/* Digital Follow-up System Tabs */}
            <div className="bg-white rounded-xl border border-neutral-border shadow-xs overflow-hidden">
              <div className="px-5 pt-4 pb-3 border-b border-neutral-border flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
                <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                  <span className="material-symbols-outlined text-blue text-base">send_and_archive</span>
                  <span>{bi('Sistem Follow-up Digital', 'Digital Follow-up Center')}</span>
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFollowUpTab('whatsapp')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      followUpTab === 'whatsapp'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white border border-neutral-border text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">chat</span>
                    <span>{bi('Follow-up WhatsApp', 'WhatsApp Follow-up')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpTab('email')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      followUpTab === 'email'
                        ? 'bg-blue text-white'
                        : 'bg-white border border-neutral-border text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">mail</span>
                    <span>{bi('Follow-up Email', 'Email Follow-up')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpTab('schedule')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      followUpTab === 'schedule'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white border border-neutral-border text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">event</span>
                    <span>{bi('Jadwalkan', 'Schedule')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpTab('note')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      followUpTab === 'note'
                        ? 'bg-navy text-white'
                        : 'bg-white border border-neutral-border text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm">note_add</span>
                    <span>{bi('Catatan', 'Note')}</span>
                  </button>
                </div>
              </div>

              <div className="p-5">
                {/* TAB 1: FOLLOW-UP WHATSAPP */}
                {followUpTab === 'whatsapp' && (
                  <form onSubmit={handleSendWhatsAppFollowUp} className="space-y-4">
                    {(isDoNotContact || prefersEmailOnly) && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">warning</span>
                        <span>
                          {isDoNotContact
                            ? bi(
                                'Perhatian: Calon pelanggan memilih "Tidak ingin dihubungi dahulu, hanya meminta informasi". Pastikan menghormati preferensi privasi mereka.',
                                'Notice: The prospect selected "Do not contact yet, requesting information only". Please respect their privacy preference.'
                              )
                            : bi(
                                'Catatan: Calon pelanggan memilih preferensi follow-up melalui Email.',
                                'Note: The prospect selected Email as their preferred follow-up channel.'
                              )}
                        </span>
                      </div>
                    )}

                    {!cleanWA || !isWaPhoneValid ? (
                      <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                        <span className="material-symbols-outlined text-amber-600 text-base shrink-0">warning</span>
                        <span>
                          {!cleanWA
                            ? bi(
                                'Lead ini tidak mencantumkan nomor WhatsApp. Gunakan kanal Follow-up Email.',
                                'This lead has no WhatsApp number on file. Please use the Email Follow-up channel.'
                              )
                            : bi(
                                `Nomor WhatsApp "${selectedLead.whatsapp}" tidak valid (harus 8–15 digit). Perbarui nomor terlebih dahulu sebelum mengirim pesan.`,
                                `WhatsApp number "${selectedLead.whatsapp}" is invalid (must be 8–15 digits). Please update it before sending.`
                              )}
                        </span>
                      </div>
                    ) : resolvedDemoCat.isDemoRequest && !resolvedDemoCat.valid ? (
                      <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-start gap-2">
                        <span className="material-symbols-outlined text-rose-600 text-base shrink-0">error</span>
                        <div className="space-y-1">
                          <strong className="block">
                            {bi('Pengiriman WhatsApp Diblokir: Kategori Demo Belum Valid', 'WhatsApp Blocked: Demo Category Missing or Invalid')}
                          </strong>
                          <p>
                            {resolvedDemoCat.reason ||
                              bi(
                                'Kategori demo tidak ditemukan pada record customer ini. Sistem tidak menggunakan kategori default.',
                                'No demo category found on this customer record. The system will not fall back to a default category.'
                              )}
                          </p>
                          <button
                            type="button"
                            onClick={() => onNavigate(`${basePath}/${selectedLead.id}/edit`)}
                            className="inline-flex items-center gap-1 underline font-semibold text-rose-800 cursor-pointer"
                          >
                            {bi('Periksa / Edit Informasi Lead', 'Review / Edit Lead Info')}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {resolvedDemoCat.valid && (
                          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-navy flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="material-symbols-outlined text-blue text-base shrink-0">verified</span>
                              <span>
                                {bi('Kategori Sumber Pesan', 'Message Source Category')}:{' '}
                                <strong className="text-blue">{resolvedDemoCat.categoryLabel}</strong>
                                {resolvedDemoCat.demoSlug ? (
                                  <span className="font-mono text-[10px] text-slate-600 ml-1">
                                    ({resolvedDemoCat.demoSlug})
                                  </span>
                                ) : null}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-600">
                              {bi('Sumber', 'Source')}: {resolvedDemoCat.sourceField}
                              {selectedLead.demoRequestId ? ` · ${selectedLead.demoRequestId}` : ''}
                            </span>
                          </div>
                        )}
                        {resolvedDemoCat.isDemoRequest && (
                          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div className="space-y-0.5">
                              <strong className="block">
                                {bi(
                                  'Ini hanya follow-up awal (penerimaan request, TANPA kode demo).',
                                  'This is only an initial receipt follow-up (NO demo code).'
                                )}
                              </strong>
                              <span className="text-[11px] text-amber-900">
                                {bi(
                                  'Untuk menyetujui permintaan, menerbitkan kode akses DEMOSDI### (berlaku 7 hari), dan membuka konfirmasi WhatsApp resmi, gunakan menu Permintaan Demo.',
                                  'To approve the request, issue a 7-day DEMOSDI### access code, and open the official WhatsApp confirmation, open Demo Requests.'
                                )}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const q = (
                                  selectedLead.demoRequestId ||
                                  selectedLead.email ||
                                  selectedLead.name ||
                                  ''
                                ).trim();
                                onNavigate(
                                  q
                                    ? `/admin/demo-approvals?search=${encodeURIComponent(q)}`
                                    : '/admin/demo-approvals'
                                );
                              }}
                              className="shrink-0 min-h-[38px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                            >
                              {bi('Buka Persetujuan Demo', 'Open Demo Approvals')}
                            </button>
                          </div>
                        )}
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-semibold text-navy">
                              {bi(
                                'Template Pesan WhatsApp (Dapat Diedit Sebelum Dikirim)',
                                'WhatsApp Message Template (Editable Before Sending)'
                              )}
                            </label>
                            <span className="font-mono text-[11px] text-emerald-700">
                              {bi('Tujuan', 'Recipient')}: {selectedLead.whatsapp}
                            </span>
                          </div>
                          <textarea
                            rows={7}
                            required
                            value={waMessage}
                            onChange={(e) => setWaMessage(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy leading-relaxed focus:outline-none focus:border-emerald-500"
                          />
                        </div>

                        {preparedWaLink && (
                          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="text-xs text-emerald-900">
                              <strong className="block">
                                {bi('Riwayat Follow-up Tercatat di CRM', 'Follow-up Logged in CRM')}
                              </strong>
                              <span>
                                {bi(
                                  'Klik tombol di samping untuk membuka pesan yang sudah disiapkan di WhatsApp.',
                                  'Click the button on the right to open the prepared message in WhatsApp.'
                                )}
                              </span>
                            </div>
                            <a
                              href={preparedWaLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                            >
                              <span className="material-symbols-outlined text-sm">open_in_new</span>
                              <span>{bi('Buka WhatsApp Sekarang', 'Open WhatsApp Now')}</span>
                            </a>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setWaMessage(buildDefaultWhatsAppTemplate(selectedLead, lang))}
                            className="text-xs text-slate-500 hover:text-navy underline cursor-pointer"
                          >
                            {bi('Reset Template Default', 'Reset Default Template')}
                          </button>
                          <button
                            type="submit"
                            disabled={waSending || !waMessage.trim()}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">send</span>
                            <span>
                              {waSending
                                ? bi('Memproses...', 'Processing...')
                                : bi('Catat & Siapkan Follow-up WhatsApp', 'Log & Prepare WhatsApp Follow-up')}
                            </span>
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}

                {/* TAB 2: FOLLOW-UP EMAIL */}
                {followUpTab === 'email' && (
                  <form onSubmit={handleSendEmailFollowUp} className="space-y-4">
                    {!selectedLead.email ? (
                      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        {bi(
                          'Lead ini tidak memiliki alamat email terdaftar.',
                          'This lead does not have a registered email address.'
                        )}
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-semibold text-navy">
                              {bi('Subjek Email', 'Email Subject')}
                            </label>
                            <span className="font-mono text-[11px] text-blue">
                              {bi('Kepada', 'To')}: {selectedLead.email}
                            </span>
                          </div>
                          <input
                            type="text"
                            required
                            value={emailSubject}
                            onChange={(e) => setEmailSubject(e.target.value)}
                            className="w-full px-3.5 py-2 rounded-lg border border-neutral-border text-xs text-navy focus:outline-none focus:border-blue"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-navy mb-1">
                            {bi('Isi Email Follow-up (Dapat Diedit)', 'Follow-up Email Body (Editable)')}
                          </label>
                          <textarea
                            rows={7}
                            required
                            value={emailBody}
                            onChange={(e) => setEmailBody(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy leading-relaxed focus:outline-none focus:border-blue"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEmailSubject(buildDefaultEmailSubject(selectedLead, lang));
                              setEmailBody(buildDefaultEmailBody(selectedLead, lang));
                            }}
                            className="text-xs text-slate-500 hover:text-navy underline cursor-pointer"
                          >
                            {bi('Reset Template Default', 'Reset Default Template')}
                          </button>
                          <button
                            type="submit"
                            disabled={emailSending || !emailSubject.trim() || !emailBody.trim()}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">mail</span>
                            <span>
                              {emailSending
                                ? bi('Mengirim...', 'Sending...')
                                : bi('Kirim & Catat Follow-up Email', 'Send & Log Email Follow-up')}
                            </span>
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}

                {/* TAB 3: JADWALKAN FOLLOW-UP */}
                {followUpTab === 'schedule' && (
                  <form onSubmit={handleScheduleFollowUp} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-semibold text-navy mb-1">
                          {bi('Tanggal Follow-up *', 'Follow-up Date *')}
                        </label>
                        <input
                          type="date"
                          required
                          value={scheduleDate}
                          onChange={(e) => setScheduleDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border text-navy font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-navy mb-1">
                          {bi('Jam (WIB)', 'Time (WIB)')}
                        </label>
                        <input
                          type="time"
                          value={scheduleTime}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border text-navy font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">
                        {bi('Agenda / Catatan Jadwal', 'Agenda / Schedule Notes')}
                      </label>
                      <textarea
                        rows={3}
                        value={scheduleNote}
                        onChange={(e) => setScheduleNote(e.target.value)}
                        placeholder={bi(
                          'Misal: Presentasi demo custom website e-commerce & estimasi biaya...',
                          'e.g., Custom e-commerce website demo presentation & cost estimate...'
                        )}
                        className="w-full px-3 py-2 rounded-lg border border-neutral-border text-xs text-navy focus:outline-none focus:border-blue"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={scheduleAddCalendar}
                        onChange={(e) => setScheduleAddCalendar(e.target.checked)}
                        className="rounded border-neutral-border text-blue"
                      />
                      <span>
                        {bi(
                          'Sinkronkan otomatis ke Kalender Jadwal Admin',
                          'Automatically sync to Admin Schedule Calendar'
                        )}
                      </span>
                    </label>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={scheduleSaving || !scheduleDate}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">event_available</span>
                        <span>
                          {scheduleSaving
                            ? bi('Menyimpan...', 'Saving...')
                            : bi('Simpan Jadwal Follow-up', 'Save Follow-up Schedule')}
                        </span>
                      </button>
                    </div>
                  </form>
                )}

                {/* TAB 4: TAMBAHKAN CATATAN */}
                {followUpTab === 'note' && (
                  <form onSubmit={handleAddNote} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-navy mb-1">
                          {bi('Kanal Interaksi', 'Interaction Channel')}
                        </label>
                        <select
                          value={noteType}
                          onChange={(e) => setNoteType(e.target.value as LeadNote['type'])}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border bg-white text-navy text-xs"
                        >
                          <option value="WhatsApp">{bi('Chat WhatsApp', 'WhatsApp Chat')}</option>
                          <option value="Email">Email</option>
                          <option value="Telepon">{bi('Panggilan Telepon', 'Phone Call')}</option>
                          <option value="Meeting">{bi('Meeting / Presentasi', 'Meeting / Presentation')}</option>
                          <option value="Catatan">{bi('Catatan Internal', 'Internal Note')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-navy mb-1">
                          {bi('Marketing / Petugas', 'Marketing / Staff')}
                        </label>
                        <input
                          type="text"
                          value={noteAuthor}
                          onChange={(e) => setNoteAuthor(e.target.value)}
                          placeholder={bi('Nama Marketing', 'Marketing Representative')}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border text-navy text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-navy text-xs mb-1">
                        {bi('Isi Catatan', 'Note Content')}
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                        placeholder={bi(
                          'Tuliskan poin hasil diskusi, feedback pelanggan, atau langkah berikutnya...',
                          'Write key discussion points, prospect feedback, or next steps...'
                        )}
                        className="w-full px-3 py-2 rounded-lg border border-neutral-border text-navy text-xs focus:outline-none focus:border-blue"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingNote || !noteContent.trim()}
                        className="px-4 py-2 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">send</span>
                        <span>
                          {submittingNote
                            ? bi('Menyimpan...', 'Saving...')
                            : bi('Simpan Catatan', 'Save Note')}
                        </span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>

            {/* Digital Follow-up History */}
            <div className="bg-white rounded-xl border border-neutral-border p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-sm text-navy">
                  {bi('Riwayat Follow-up Digital', 'Digital Follow-up History')} ({selectedLead.followUpHistory?.length || 0})
                </h3>
              </div>
              {!selectedLead.followUpHistory || selectedLead.followUpHistory.length === 0 ? (
                <div className="py-5 text-center text-xs text-neutral-muted">
                  {bi(
                    'Belum ada riwayat follow-up digital. Gunakan panel di atas untuk menghubungi via WhatsApp, Email, atau menjadwalkan follow-up.',
                    'No digital follow-up history yet. Use the panel above to reach out via WhatsApp, Email, or schedule a follow-up.'
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedLead.followUpHistory.map((fu) => (
                    <div key={fu.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded font-mono font-semibold ${
                            fu.channel === 'WhatsApp'
                              ? 'bg-emerald-100 text-emerald-800'
                              : fu.channel === 'Email'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-indigo-100 text-indigo-800'
                          }`}>
                            {translateLeadOption(fu.channel, lang)}
                          </span>
                          <span className="font-semibold text-navy">{fu.author}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] text-slate-600">
                            {translateStatus(fu.status)}
                          </span>
                        </div>
                        <span className="text-neutral-muted font-mono">
                          {new Date(fu.date).toLocaleString(locale, {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      {fu.subject && <div className="font-semibold text-navy">{fu.subject}</div>}
                      <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">{fu.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes List */}
            <div className="bg-white rounded-xl border border-neutral-border p-5 shadow-xs space-y-4">
              <h3 className="font-heading font-bold text-sm text-navy">
                {bi('Catatan Internal', 'Internal Notes')} ({selectedLead.notes?.length || 0})
              </h3>

              {!selectedLead.notes || selectedLead.notes.length === 0 ? (
                <div className="py-5 text-center text-xs text-neutral-muted">
                  {bi('Belum ada catatan internal.', 'No internal notes yet.')}
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedLead.notes.map((note) => (
                    <div key={note.id} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded font-mono font-medium ${
                            note.type === 'WhatsApp'
                              ? 'bg-emerald-100 text-emerald-800'
                              : note.type === 'Telepon'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {translateLeadOption(note.type, lang)}
                          </span>
                          <span className="font-semibold text-navy">{note.author}</span>
                        </div>
                        <span className="text-neutral-muted font-mono">
                          {new Date(note.date).toLocaleString(locale, {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                        {note.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity History Timeline */}
            <div className="bg-white rounded-xl border border-neutral-border p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-sm text-navy">
                  {bi('Riwayat Aktivitas & Komunikasi', 'Activity & Communication History')} ({selectedLead.activities?.length || 0})
                </h3>
              </div>
              {!selectedLead.activities || selectedLead.activities.length === 0 ? (
                <div className="py-4 text-center text-xs text-neutral-muted">
                  {bi('Belum ada riwayat aktivitas tercatat.', 'No activity history recorded yet.')}
                </div>
              ) : (
                <div className="space-y-2.5 border-l-2 border-slate-200 ml-2 pl-3.5 text-xs">
                  {selectedLead.activities.map((act, idx) => (
                    <div key={act.id || idx} className="relative py-1">
                      <div className="absolute -left-[21px] top-2.5 w-2.5 h-2.5 rounded-full bg-blue border-2 border-white"></div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-muted">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {act.channel && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue font-mono text-[10px] font-semibold">
                              {translateLeadOption(act.channel, lang)}
                            </span>
                          )}
                          <span className="font-semibold text-navy">{act.action}</span>
                          <span className="text-slate-500">— {act.user}</span>
                        </div>
                        <span className="font-mono">
                          {new Date(act.date).toLocaleDateString(locale, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      {act.note && <p className="text-slate-600 mt-0.5 leading-relaxed">{act.note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // VIEW: LIST OF LEADS (Default Full Page)
  // ==========================================================================
  const openCleanupAuditModal = async () => {
    setCleanupModalOpen(true);
    setCleanupLoading(true);
    setCleanupError(null);
    setCleanupReport(null);
    try {
      const res = await adminFetch('/api/admin/leads/cleanup-audit');
      const data = await res.json();
      if (!res.ok || !data.success) {
        setCleanupError(
          data.error ||
            bi(
              'Hanya Super Admin yang dapat menjalankan audit pembersihan CRM.',
              'Only Super Admin can run CRM cleanup audits.'
            )
        );
      } else {
        setCleanupReport(data.data);
      }
    } catch {
      setCleanupError(bi('Gagal memuat audit pembersihan database.', 'Failed to load cleanup audit.'));
    } finally {
      setCleanupLoading(false);
    }
  };

  const handleExecuteCleanup = async () => {
    setCleanupExecuting(true);
    setCleanupError(null);
    try {
      const res = await adminFetch('/api/admin/leads/cleanup-execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setCleanupError(
          data.error || bi('Gagal mengeksekusi pembersihan database.', 'Failed to execute cleanup.')
        );
      } else {
        setCleanupReport(data.data);
        onToast(
          bi('Pembersihan CRM Selesai', 'CRM Cleanup Complete'),
          bi(
            `${data.data.provenDummyDeleted} dummy leads & ${data.data.deletedDemoRegistrationIds?.length || 0} dummy demo dihapus. ${data.data.realCustomerKept} leads asli dipertahankan + 1 sample CONTOH.`,
            `${data.data.provenDummyDeleted} dummy leads & ${data.data.deletedDemoRegistrationIds?.length || 0} dummy demo records removed. ${data.data.realCustomerKept} real leads kept + 1 CONTOH sample.`
          ),
          'success'
        );
        // Refresh leads list immediately
        const listRes = await adminFetch('/api/admin/leads');
        if (listRes.ok) {
          const listJson = await listRes.json();
          if (listJson.success && Array.isArray(listJson.data)) {
            setLeads(listJson.data);
          }
        }
      }
    } catch {
      setCleanupError(bi('Terjadi kesalahan jaringan saat cleanup.', 'Network error during cleanup.'));
    } finally {
      setCleanupExecuting(false);
    }
  };

  // Exclude canonical SAMPLE DATA (CONTOH) from all CRM KPI counts
  const realCustomerLeads = leads.filter((l) => !isSampleContohLead(l));
  const totalLeads = realCustomerLeads.length;
  const uncontactedLeads = realCustomerLeads.filter(
    (l) =>
      l.status === 'New Lead' ||
      l.status === 'New Demo Request' ||
      l.status === 'Uncontacted' ||
      l.status === 'Baru' ||
      l.status === 'Belum Dihubungi'
  ).length;
  const inProgressLeads = realCustomerLeads.filter((l) =>
    [
      'Contacted',
      'Follow-up',
      'Follow-up Required',
      'Waiting for Response',
      'Consultation Scheduled',
      'Consultation Completed',
      'Proposal Sent',
      'Negotiation',
      'Demo Access Granted',
      'Demo Viewed',
      'Sudah Dihubungi',
      'Tertarik',
      'Follow-up Lagi',
    ].includes(l.status)
  ).length;
  const wonLeads = realCustomerLeads.filter((l) => l.status === 'Won' || l.status === 'Menjadi Klien').length;

  const mergedSourceOptions = Array.from(
    new Set([...LEAD_SOURCE_OPTIONS, ...dynamicSources].filter(Boolean))
  );
  const mergedServiceOptions = Array.from(
    new Set([...SERVICE_INTEREST_OPTIONS, ...dynamicServices].filter(Boolean))
  );
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    simpleStatusFilter !== 'all' ||
    statusFilter !== 'Semua' ||
    marketingFilter !== 'Semua' ||
    sourceFilter !== 'Semua' ||
    serviceFilter !== 'Semua' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const visibleLeads = leads.filter((lead) => {
    if (simpleStatusFilter === 'all') return true;
    if (isSampleContohLead(lead)) return false;
    const option = SIMPLE_LEAD_STATUSES.find((opt) => opt.key === simpleStatusFilter);
    if (!option) return true;
    if (simpleStatusFilter === 'dihubungi' && preset === 'followup') {
      return (
        option.rawStatuses.includes(lead.status) ||
        SIMPLE_LEAD_STATUSES[0].rawStatuses.includes(lead.status)
      );
    }
    return option.rawStatuses.includes(lead.status);
  });

  return (
    <div className="space-y-4">
      {/* Compact Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-600 tabular-nums">
          {bi(
            `Menampilkan ${visibleLeads.length} lead`,
            `Showing ${visibleLeads.length} leads`
          )}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exportingCsv}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#171E24] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-sm">download</span>
            <span>
              {exportingCsv
                ? bi('Mengekspor...', 'Exporting...')
                : bi('Ekspor CSV', 'Export CSV')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate(`${basePath}/new`)}
            className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">person_add</span>
            <span>{bi('Tambah Lead', 'Add Lead')}</span>
          </button>
        </div>
      </div>

      {/* Simple Search & 5-Status Filter Bar */}
      <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 space-y-3">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-lg">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={bi(
                  'Cari nama, WhatsApp, email, atau layanan...',
                  'Search name, WhatsApp, email, or service...'
                )}
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
              />
            </div>

            <select
              aria-label={bi('Filter Status Tindak Lanjut', 'Filter Follow-Up Status')}
              value={simpleStatusFilter}
              onChange={(e) => {
                setSimpleStatusFilter(e.target.value as 'all' | SimpleLeadStatusOption['key']);
                setStatusFilter('Semua');
              }}
              className="min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-[#171E24] bg-white focus:outline-none focus:border-[#2F70F2]"
            >
              <option value="all">{bi('Semua Status', 'All Statuses')}</option>
              {SIMPLE_LEAD_STATUSES.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {bi(opt.labelId, opt.labelEn)}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="min-h-[42px] px-4 py-2 rounded-lg bg-[#171E24] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {bi('Cari', 'Search')}
              </button>
              <button
                type="button"
                onClick={() => setShowMoreFilters((prev) => !prev)}
                className="min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                {showMoreFilters ? bi('Tutup Filter', 'Hide Filters') : bi('Filter Lain', 'More Filters')}
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {bi('Reset', 'Reset')}
                </button>
              )}
            </div>
          </div>

          {showMoreFilters && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <select
                  aria-label={bi('Filter Sumber Lead', 'Filter Lead Source')}
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value)}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#171E24] bg-white focus:outline-none focus:border-[#2F70F2]"
                >
                  <option value="Semua">{bi('Semua Sumber', 'All Sources')}</option>
                  {mergedSourceOptions.map((src) => (
                    <option key={src} value={src}>{translateLeadOption(src, lang)}</option>
                  ))}
                </select>

                <select
                  aria-label={bi('Filter Layanan', 'Filter Service')}
                  value={serviceFilter}
                  onChange={(e) => setServiceFilter(e.target.value)}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#171E24] bg-white focus:outline-none focus:border-[#2F70F2]"
                >
                  <option value="Semua">{bi('Semua Layanan', 'All Services')}</option>
                  {mergedServiceOptions.map((srv) => (
                    <option key={srv} value={srv}>{translateLeadOption(srv, lang)}</option>
                  ))}
                </select>

                <select
                  aria-label={bi('Filter PIC Marketing', 'Filter Marketing PIC')}
                  value={marketingFilter}
                  onChange={(e) => setMarketingFilter(e.target.value)}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#171E24] bg-white focus:outline-none focus:border-[#2F70F2]"
                >
                  <option value="Semua">{bi('Semua PIC', 'All PICs')}</option>
                  {MARKETING_TEAM.map((m) => (
                    <option key={m} value={m}>{translateLeadOption(m, lang)}</option>
                  ))}
                </select>

                <input
                  type="date"
                  aria-label={bi('Filter Dari Tanggal', 'Filter From Date')}
                  title={bi('Dari tanggal', 'From date')}
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono text-[#171E24] bg-white focus:outline-none focus:border-[#2F70F2]"
                />

                <input
                  type="date"
                  aria-label={bi('Filter Sampai Tanggal', 'Filter To Date')}
                  title={bi('Sampai tanggal', 'To date')}
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono text-[#171E24] bg-white focus:outline-none focus:border-[#2F70F2]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={openCleanupAuditModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">cleaning_services</span>
                  <span>{bi('Audit & Bersihkan Dummy', 'Audit & Clean Dummy Data')}</span>
                </button>
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Table / Mobile Card List View — ONLY the 6 Required Columns + Actions */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
            <span>{bi('Memuat data leads...', 'Loading leads...')}</span>
          </div>
        ) : visibleLeads.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <h4 className="font-semibold text-[#171E24] text-sm">
              {bi('Belum Ada Data Lead', 'No Leads Found')}
            </h4>
            <p className="text-slate-500 text-xs max-w-sm mx-auto">
              {hasActiveFilters
                ? bi(
                    'Tidak ada data lead yang cocok dengan pencarian Anda.',
                    'No leads match your current filter.'
                  )
                : bi(
                    'Permintaan baru dari formulir website akan masuk ke sini secara otomatis.',
                    'New inquiries from website forms will appear here automatically.'
                  )}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {visibleLeads.map((lead) => {
                const isSample = isSampleContohLead(lead);
                const simpleStatus = getSimpleStatusOption(lead.status);
                const serviceLabel = getLeadServiceDisplay(lead, lang);
                const waAction = buildSafeLeadWhatsAppAction(lead, lang);
                const enteredDate = new Date(lead.createdAt).toLocaleDateString(locale, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                });

                return (
                  <div key={lead.id} className={`p-4 space-y-3 ${isSample ? 'bg-slate-50/90' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#171E24] truncate">
                          {lead.name}
                          {isSample && (
                            <span className="ml-2 text-[10px] font-mono font-semibold text-slate-500">
                              · {SAMPLE_CONTOH_LABEL}
                            </span>
                          )}
                        </p>
                        {!isSample && lead.company && (
                          <p className="text-xs text-slate-500 truncate">{lead.company}</p>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">{enteredDate}</span>
                    </div>

                    <div className="grid grid-cols-1 gap-1 text-xs text-slate-600">
                      <p className="truncate">
                        <span className="text-slate-400">{bi('WhatsApp:', 'WhatsApp:')}</span>{' '}
                        <span className="font-mono font-medium text-[#171E24]">{lead.whatsapp || '-'}</span>
                      </p>
                      <p className="truncate">
                        <span className="text-slate-400">{bi('Email:', 'Email:')}</span>{' '}
                        <span className="text-[#171E24]">{lead.email || '-'}</span>
                      </p>
                      <p className="truncate">
                        <span className="text-slate-400">{bi('Layanan:', 'Service:')}</span>{' '}
                        <span className="font-semibold text-[#171E24]">{serviceLabel}</span>
                      </p>
                    </div>

                    <div className="space-y-2">
                      {isSample ? (
                        <span className="inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold border bg-slate-100 text-slate-600 border-slate-300 border-dashed">
                          Contoh
                        </span>
                      ) : (
                        <select
                          aria-label={bi(`Status untuk ${lead.name}`, `Status for ${lead.name}`)}
                          value={simpleStatus.saveValue}
                          disabled={updatingStatusId === lead.id}
                          onChange={(e) => handleQuickStatusChange(lead, e.target.value as LeadStatus)}
                          className={`w-full min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${simpleStatus.badgeClass} disabled:opacity-60`}
                        >
                          {SIMPLE_LEAD_STATUSES.map((opt) => (
                            <option key={opt.key} value={opt.saveValue}>
                              {bi(opt.labelId, opt.labelEn)}
                            </option>
                          ))}
                        </select>
                      )}

                      <div className="flex items-center gap-2">
                        {resolveLeadDemoCategory(lead).isDemoRequest ? (
                          <button
                            type="button"
                            onClick={() => {
                              const q = (lead.demoRequestId || lead.email || lead.name || '').trim();
                              onNavigate(
                                q
                                  ? `/admin/demo-approvals?search=${encodeURIComponent(q)}`
                                  : '/admin/demo-approvals'
                              );
                            }}
                            className="flex-1 min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {bi('Konfirmasi & Kode Demo', 'Approve & Demo Code')}
                          </button>
                        ) : waAction.valid ? (
                          <a
                            href={waAction.waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-h-[44px] inline-flex items-center justify-center px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            {bi('Hubungi via WhatsApp', 'Contact via WhatsApp')}
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => onNavigate(`${basePath}/${lead.id}`)}
                          className={`${resolveLeadDemoCategory(lead).isDemoRequest || waAction.valid ? '' : 'flex-1'} min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#171E24] text-xs font-semibold cursor-pointer`}
                        >
                          {bi('Detail', 'Details')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Data Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold">
                  <tr>
                    <th className="px-4 py-3">{bi('Nama Pelanggan', 'Customer Name')}</th>
                    <th className="px-4 py-3">{bi('No. WhatsApp', 'WhatsApp Number')}</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">{bi('Layanan Diminati', 'Service of Interest')}</th>
                    <th className="px-4 py-3">{bi('Tanggal Masuk', 'Date Received')}</th>
                    <th className="px-4 py-3">{bi('Status', 'Status')}</th>
                    <th className="px-4 py-3 text-right">{bi('Aksi', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleLeads.map((lead) => {
                    const isSample = isSampleContohLead(lead);
                    const simpleStatus = getSimpleStatusOption(lead.status);
                    const serviceLabel = getLeadServiceDisplay(lead, lang);
                    const waAction = buildSafeLeadWhatsAppAction(lead, lang);
                    const enteredDate = new Date(lead.createdAt).toLocaleDateString(locale, {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    });

                    return (
                      <tr
                        key={lead.id}
                        className={`transition-colors ${
                          isSample ? 'bg-slate-50/90' : 'hover:bg-[#F0F7FF]/50'
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-[#171E24] text-sm">
                            {lead.name}
                            {isSample && (
                              <span className="ml-2 text-[10px] font-mono font-semibold text-slate-500">
                                · {SAMPLE_CONTOH_LABEL}
                              </span>
                            )}
                          </div>
                          {!isSample && lead.company && (
                            <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                              {lead.company}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[#171E24] whitespace-nowrap">
                          {lead.whatsapp || '-'}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 max-w-[190px] truncate">
                          {lead.email || '-'}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-[#171E24] max-w-[190px] truncate">
                          {serviceLabel}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {enteredDate}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {isSample ? (
                            <span className="inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold border bg-slate-100 text-slate-600 border-slate-300 border-dashed">
                              Contoh
                            </span>
                          ) : (
                            <select
                              aria-label={bi(`Status untuk ${lead.name}`, `Status for ${lead.name}`)}
                              value={simpleStatus.saveValue}
                              disabled={updatingStatusId === lead.id}
                              onChange={(e) => handleQuickStatusChange(lead, e.target.value as LeadStatus)}
                              className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${simpleStatus.badgeClass} disabled:opacity-60`}
                            >
                              {SIMPLE_LEAD_STATUSES.map((opt) => (
                                <option key={opt.key} value={opt.saveValue}>
                                  {bi(opt.labelId, opt.labelEn)}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {resolveLeadDemoCategory(lead).isDemoRequest ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const q = (lead.demoRequestId || lead.email || lead.name || '').trim();
                                  onNavigate(
                                    q
                                      ? `/admin/demo-approvals?search=${encodeURIComponent(q)}`
                                      : '/admin/demo-approvals'
                                  );
                                }}
                                className="min-h-[36px] inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                              >
                                {bi('Konfirmasi & Kode Demo', 'Approve & Demo Code')}
                              </button>
                            ) : waAction.valid ? (
                              <a
                                href={waAction.waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[36px] inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                              >
                                {bi('Hubungi via WhatsApp', 'Contact via WhatsApp')}
                              </a>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => onNavigate(`${basePath}/${lead.id}`)}
                              className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-[#171E24] hover:text-[#2F70F2] text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <span>{bi('Detail', 'Details')}</span>
                              <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Super Admin CRM & Demo Data Cleanup Audit Modal */}
      {cleanupModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={() => !cleanupExecuting && setCleanupModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h3 className="font-heading font-bold text-lg text-navy">
                  {bi('Audit & Pembersihan Data Dummy CRM', 'CRM Dummy Data Audit & Cleanup')}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {bi(
                    'Mempertahankan 100% leads asli customer, menghapus data dummy/testing/seed/demo yang terbukti, dan menyisakan tepat 1 sample CONTOH dengan backup otomatis.',
                    'Preserves 100% of real customer leads, deletes proven dummy/testing/seed/demo records, and keeps exactly 1 CONTOH sample with automatic backup.'
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={cleanupExecuting}
                onClick={() => setCleanupModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label="Close"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {cleanupLoading && (
              <div className="py-8 text-center text-sm text-slate-500">
                {bi('Memeriksa seluruh tabel CRM & Demo di database...', 'Auditing CRM & Demo tables in database...')}
              </div>
            )}

            {cleanupError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                {cleanupError}
              </div>
            )}

            {!cleanupLoading && cleanupReport && (
              <div className="space-y-4">
                <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <span>
                    <strong>Database:</strong> {cleanupReport.databaseTarget}
                  </span>
                  <span>
                    <strong>Sample ID:</strong> {cleanupReport.sampleLeadId}
                  </span>
                  {cleanupReport.backupId && (
                    <span>
                      <strong>Backup ID:</strong> {cleanupReport.backupId}
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="px-3 py-2.5">{bi('Kategori', 'Category')}</th>
                        <th className="px-3 py-2.5 text-right">{bi('Sebelum', 'Before')}</th>
                        <th className="px-3 py-2.5 text-right">{bi('Dihapus', 'Deleted')}</th>
                        <th className="px-3 py-2.5 text-right">{bi('Sesudah', 'After')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 tabular-nums">
                      <tr>
                        <td className="px-3 py-2 font-medium text-emerald-700">Real Customer Leads</td>
                        <td className="px-3 py-2 text-right">{cleanupReport.audit?.realCustomerCount ?? 0}</td>
                        <td className="px-3 py-2 text-right">0</td>
                        <td className="px-3 py-2 text-right font-semibold">{cleanupReport.realCustomerKept ?? 0}</td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 font-medium text-red-700">Dummy / Testing / Demo Leads</td>
                        <td className="px-3 py-2 text-right">{cleanupReport.audit?.provenDummyCount ?? 0}</td>
                        <td className="px-3 py-2 text-right">
                          {cleanupReport.executed ? cleanupReport.provenDummyDeleted : 0}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {cleanupReport.executed ? 0 : cleanupReport.audit?.provenDummyCount ?? 0}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 font-medium text-slate-700">Sample CONTOH</td>
                        <td className="px-3 py-2 text-right">{cleanupReport.sampleContohBefore ?? 0}</td>
                        <td className="px-3 py-2 text-right">0</td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {cleanupReport.executed ? cleanupReport.sampleContohAfter : cleanupReport.sampleContohBefore ?? 0}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2 font-medium text-slate-600">
                          Dummy Demo Registrations / Sessions / Codes
                        </td>
                        <td className="px-3 py-2 text-right">
                          {(cleanupReport.audit?.demoDataAudit?.dummyDemoRegistrationsCount ?? 0) +
                            (cleanupReport.audit?.demoDataAudit?.dummyDemoSessionIds?.length ?? 0) +
                            (cleanupReport.audit?.demoDataAudit?.dummyOwnerDemoCodeIds?.length ?? 0)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {cleanupReport.executed
                            ? (cleanupReport.deletedDemoRegistrationIds?.length ?? 0) +
                              (cleanupReport.deletedDemoSessionIds?.length ?? 0) +
                              (cleanupReport.deletedOwnerDemoCodeIds?.length ?? 0)
                            : 0}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold">
                          {cleanupReport.executed
                            ? 0
                            : (cleanupReport.audit?.demoDataAudit?.dummyDemoRegistrationsCount ?? 0) +
                              (cleanupReport.audit?.demoDataAudit?.dummyDemoSessionIds?.length ?? 0) +
                              (cleanupReport.audit?.demoDataAudit?.dummyOwnerDemoCodeIds?.length ?? 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {(cleanupReport.audit?.provenDummyLeads?.length > 0 ||
                  cleanupReport.audit?.demoDataAudit?.dummyDemoDetails?.length > 0) &&
                  !cleanupReport.executed && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-navy">
                        {bi(
                          'Target ID Dummy yang akan dihapus (0 leads asli dalam daftar ini):',
                          'Dummy target IDs to be deleted (0 real leads in this list):'
                        )}
                      </p>
                      <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] font-mono text-slate-600 space-y-1">
                        {(cleanupReport.audit?.provenDummyLeads || []).slice(0, 40).map((item: any) => (
                          <div key={item.id}>
                            [LEAD] {item.id} — {item.name} ({item.email || '-'})
                          </div>
                        ))}
                        {(cleanupReport.audit?.demoDataAudit?.dummyDemoDetails || [])
                          .slice(0, 40)
                          .map((item: any) => (
                            <div key={`${item.entityType}-${item.id}`}>
                              [{item.entityType.toUpperCase()}] {item.id} — {item.name || item.code || item.demoSlug}
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                {cleanupReport.executed && (
                  <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
                    {bi(
                      `Pembersihan berhasil dieksekusi dengan backup ${cleanupReport.backupId}. Seluruh ${cleanupReport.realCustomerKept} leads asli customer tetap aman dan tepat 1 data sample (${cleanupReport.sampleLeadId}) dipertahankan.`,
                      `Cleanup executed with backup ${cleanupReport.backupId}. All ${cleanupReport.realCustomerKept} real customer leads remain intact with 1 sample record (${cleanupReport.sampleLeadId}).`
                    )}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={cleanupExecuting}
                    onClick={() => setCleanupModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {bi('Tutup', 'Close')}
                  </button>
                  {!cleanupReport.executed && (
                    <button
                      type="button"
                      disabled={cleanupExecuting}
                      onClick={handleExecuteCleanup}
                      className="px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {cleanupExecuting
                        ? bi('Mengeksekusi Backup & Cleanup...', 'Running Backup & Cleanup...')
                        : bi('Backup & Eksekusi Pembersihan', 'Backup & Execute Cleanup')}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
