import React, { useState, useEffect } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Lead, LeadStatus, LeadNote, LeadSourceCategory } from '../../types';
import { adminFetch } from '../../lib/adminAuthClient';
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
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

function buildDefaultWhatsAppTemplate(lead: Lead): string {
  const serviceLabel = lead.serviceInterest || lead.interestSource || 'Solusi Digital Smart Tech';
  return (
    `Halo ${lead.name}, terima kasih telah menghubungi Smart Tech.\n\n` +
    `Kami telah menerima permintaan Anda terkait ${serviceLabel}.\n\n` +
    `Tim Smart Tech siap membantu menjelaskan solusi atau menjadwalkan sesi demo sesuai kebutuhan bisnis Anda.\n\n` +
    `Apakah waktu ini nyaman untuk kami diskusikan lebih lanjut?\n\n` +
    `Salam,\nSmart Tech Team.`
  );
}

function buildDefaultEmailSubject(lead: Lead): string {
  const serviceLabel = lead.serviceInterest || 'Solusi Digital Smart Tech';
  return `Tindak Lanjut Permintaan ${serviceLabel} — Smart Tech (${lead.id})`;
}

function buildDefaultEmailBody(lead: Lead): string {
  const serviceLabel = lead.serviceInterest || 'Solusi Digital Smart Tech';
  const companyLine = lead.company ? ` untuk ${lead.company}` : '';
  return (
    `Halo ${lead.name},\n\n` +
    `Terima kasih telah menghubungi Smart Tech terkait kebutuhan ${serviceLabel}${companyLine}.\n\n` +
    `Tim kami telah meninjau informasi yang Anda kirimkan dan siap membantu menyusun rekomendasi arsitektur, sesi demo khusus, atau estimasi penawaran sesuai target bisnis Anda.\n\n` +
    `Silakan balas email ini dengan jadwal yang paling nyaman bagi Anda untuk diskusi singkat (15–30 menit).\n\n` +
    `Salam hangat,\nSmart Tech Team\nhalo@smarttech.id`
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
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [marketingFilter, setMarketingFilter] = useState('Semua');
  const [sourceFilter, setSourceFilter] = useState('Semua');
  const [serviceFilter, setServiceFilter] = useState('Semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [dynamicSources, setDynamicSources] = useState<string[]>([]);
  const [dynamicServices, setDynamicServices] = useState<string[]>([]);
  const [exportingCsv, setExportingCsv] = useState(false);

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
  const [noteAuthor, setNoteAuthor] = useState('Tim Marketing');
  const [submittingNote, setSubmittingNote] = useState(false);

  // Status & Assignment Quick Updates in Detail View
  const [detailStatus, setDetailStatus] = useState<LeadStatus>('New Lead');
  const [detailMarketing, setDetailMarketing] = useState('Belum Ditugaskan');
  const [detailNextFollowUp, setDetailNextFollowUp] = useState('');
  const [savingDetailChanges, setSavingDetailChanges] = useState(false);
  const [convertingToConsultation, setConvertingToConsultation] = useState(false);
  const [convertingToClient, setConvertingToClient] = useState(false);

  // Edit Lead Info Form State
  const [editLeadData, setEditLeadData] = useState({
    name: '',
    company: '',
    industry: '',
    serviceInterest: '',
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
      onToast('Error', 'Gagal memuat daftar leads', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchLeadDetail = async (leadId: string) => {
    setLoading(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${leadId}`);
      const data = await res.json();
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
        setWaMessage(buildDefaultWhatsAppTemplate(lead));
        setEmailSubject(buildDefaultEmailSubject(lead));
        setEmailBody(buildDefaultEmailBody(lead));
        setPreparedWaLink(null);
      } else {
        onToast('Error', 'Data lead tidak ditemukan', 'error');
        onNavigate(basePath);
      }
    } catch {
      onToast('Error', 'Gagal memuat detail lead', 'error');
    } finally {
      setLoading(false);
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLeads();
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setStatusFilter('Semua');
    setMarketingFilter('Semua');
    setSourceFilter('Semua');
    setServiceFilter('Semua');
    setDateFrom('');
    setDateTo('');
  };

  const handleExportCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      const params = buildFilterQueryParams();
      const res = await adminFetch(`/api/admin/leads/export?${params.toString()}`);
      if (!res.ok) {
        onToast('Gagal Ekspor CSV', 'Tidak dapat mengunduh data leads saat ini.', 'error');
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
      onToast('Ekspor CSV Berhasil', 'File CSV data CRM Leads berhasil diunduh.');
    } catch {
      onToast('Error', 'Terjadi kendala saat mengekspor data CSV.', 'error');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleSaveEditedLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !editLeadData.name.trim() || savingEditLead) return;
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
        onToast('Berhasil', 'Informasi lead berhasil diperbarui dan dicatat di riwayat aktivitas.');
        onNavigate(`${basePath}/${id}`);
      } else {
        onToast('Peringatan', data.error || 'Gagal memperbarui informasi lead', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server', 'error');
    } finally {
      setSavingEditLead(false);
    }
  };

  // Digital Follow-up: WhatsApp
  const handleSendWhatsAppFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !waMessage.trim() || waSending) return;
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
            'Follow-up WhatsApp Siap',
            'Riwayat follow-up tercatat. Klik tombol "Buka WhatsApp Sekarang" untuk mengirim pesan.'
          );
        } else {
          onToast('Follow-up WhatsApp Terkirim', 'Pesan WhatsApp berhasil dikirim dan dicatat ke CRM.');
        }
        fetchLeadDetail(id);
      } else {
        onToast('Gagal Follow-up WhatsApp', data.error || 'Tidak dapat memproses follow-up WhatsApp.', 'error');
      }
    } catch {
      onToast('Error', 'Terjadi kendala saat memproses follow-up WhatsApp.', 'error');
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
          'Follow-up Email Diproses',
          data.status === 'sent'
            ? 'Email follow-up berhasil dikirim ke calon pelanggan.'
            : 'Email follow-up dicatat ke sistem CRM (konfigurasikan RESEND_API_KEY untuk pengiriman SMTP/API langsung).'
        );
        fetchLeadDetail(id);
      } else {
        onToast('Gagal Follow-up Email', data.error || 'Tidak dapat mengirim follow-up email.', 'error');
      }
    } catch {
      onToast('Error', 'Terjadi kendala saat memproses follow-up email.', 'error');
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
          message: scheduleNote.trim() || `Follow-up terjadwal dengan ${selectedLead?.name}`,
          addToCalendar: scheduleAddCalendar,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast('Jadwal Tersimpan', `Follow-up dijadwalkan pada ${scheduleDate} pukul ${scheduleTime} WIB.`);
        setScheduleNote('');
        fetchLeadDetail(id);
      } else {
        onToast('Gagal Menjadwalkan', data.error || 'Tidak dapat menyimpan jadwal follow-up.', 'error');
      }
    } catch {
      onToast('Error', 'Terjadi kendala saat menyimpan jadwal follow-up.', 'error');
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
        onToast('Berhasil', 'Catatan follow-up berhasil dicatat');
        setNoteContent('');
        fetchLeadDetail(id);
      } else {
        onToast('Peringatan', data.error || 'Gagal menyimpan catatan', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server', 'error');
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
        onToast('Berhasil', 'Status dan penugasan lead berhasil disimpan');
        fetchLeadDetail(id);
      } else {
        onToast('Peringatan', data.error || 'Gagal menyimpan perubahan', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server', 'error');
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
        onToast('Berhasil Dikonversi', data.message || 'Lead berhasil diteruskan ke Konsultasi');
        fetchLeadDetail(id);
      } else {
        onToast('Peringatan', data.error || 'Gagal meneruskan ke konsultasi', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server', 'error');
    } finally {
      setConvertingToConsultation(false);
    }
  };

  // Convert Lead to Client
  const handleConvertToClient = async () => {
    if (!id || convertingToClient) return;

    setConvertingToClient(true);
    try {
      const res = await adminFetch(`/api/admin/leads/${id}/convert-to-client`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        onToast('Berhasil Dikonversi ke Klien', data.message || 'Lead resmi tercatat sebagai Klien.');
        fetchLeadDetail(id);
      } else {
        onToast('Peringatan', data.error || 'Gagal mengonversi lead ke klien', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server', 'error');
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
        onToast('Berhasil', 'Lead baru berhasil ditambahkan ke CRM');
        onNavigate(basePath);
      } else {
        onToast('Peringatan', data.error || 'Gagal membuat lead baru', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server', 'error');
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
              Tambah Lead Calon Pelanggan Baru
            </h2>
            <p className="text-neutral-muted text-xs">
              Pendaftaran data prospek lead secara manual ke dalam CRM Smart Tech
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(basePath)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-border bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Kembali ke Daftar</span>
          </button>
        </div>

        <form onSubmit={handleCreateLead} className="bg-white rounded-xl border border-neutral-border p-6 shadow-xs max-w-4xl space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Nama Lengkap <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newLeadData.name}
                onChange={(e) => setNewLeadData({ ...newLeadData, name: e.target.value })}
                placeholder="Contoh: Hendra Wijaya"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Nama Perusahaan / Bisnis
              </label>
              <input
                type="text"
                value={newLeadData.company}
                onChange={(e) => setNewLeadData({ ...newLeadData, company: e.target.value })}
                placeholder="Contoh: PT Maju Bersama"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Bidang Usaha</label>
              <select
                value={newLeadData.industry}
                onChange={(e) => setNewLeadData({ ...newLeadData, industry: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                <option value="">-- Pilih Bidang --</option>
                {INDUSTRY_OPTIONS.map((i) => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Layanan Diminati</label>
              <select
                value={newLeadData.serviceInterest}
                onChange={(e) => setNewLeadData({ ...newLeadData, serviceInterest: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {SERVICE_INTEREST_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Jenis Permintaan</label>
              <select
                value={newLeadData.requestType}
                onChange={(e) => setNewLeadData({ ...newLeadData, requestType: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {REQUEST_TYPE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Nomor WhatsApp <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={newLeadData.whatsapp}
                onChange={(e) => setNewLeadData({ ...newLeadData, whatsapp: e.target.value })}
                placeholder="Contoh: 08123456789"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Email Aktif</label>
              <input
                type="email"
                value={newLeadData.email}
                onChange={(e) => setNewLeadData({ ...newLeadData, email: e.target.value })}
                placeholder="hendra@perusahaan.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Estimasi Anggaran</label>
              <select
                value={newLeadData.budget}
                onChange={(e) => setNewLeadData({ ...newLeadData, budget: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {BUDGET_OPTIONS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Target Pengerjaan</label>
              <select
                value={newLeadData.timeline}
                onChange={(e) => setNewLeadData({ ...newLeadData, timeline: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {TIMELINE_OPTIONS.map((tm) => (
                  <option key={tm} value={tm}>{tm}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Preferensi Follow-up</label>
              <select
                value={newLeadData.followUpPreference}
                onChange={(e) => setNewLeadData({ ...newLeadData, followUpPreference: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {FOLLOWUP_PREFERENCE_OPTIONS.map((fp) => (
                  <option key={fp} value={fp}>{fp}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Sumber Lead</label>
              <select
                value={newLeadData.leadSource}
                onChange={(e) => setNewLeadData({ ...newLeadData, leadSource: e.target.value as LeadSourceCategory })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {LEAD_SOURCE_OPTIONS.map((src) => (
                  <option key={src} value={src}>{src}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">PIC Marketing</label>
              <select
                value={newLeadData.assignedMarketing}
                onChange={(e) => setNewLeadData({ ...newLeadData, assignedMarketing: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {MARKETING_TEAM.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Status Awal</label>
              <select
                value={newLeadData.status}
                onChange={(e) => setNewLeadData({ ...newLeadData, status: e.target.value as LeadStatus })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                <optgroup label="Status Utama CRM">
                  {PRIMARY_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </optgroup>
                <optgroup label="Status Lanjutan">
                  {EXTENDED_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1.5">Deskripsi Kebutuhan / Catatan Awal</label>
            <textarea
              rows={3}
              value={newLeadData.initialNote}
              onChange={(e) => setNewLeadData({ ...newLeadData, initialNote: e.target.value, description: e.target.value })}
              placeholder="Ringkasan kebutuhan bisnis, konteks prospek, atau hasil kontak awal..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
            />
          </div>

          <div className="pt-3 border-t border-neutral-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate(basePath)}
              className="px-4 py-2 rounded-lg border border-neutral-border text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingNewLead}
              className="px-5 py-2 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">person_add</span>
              <span>{submittingNewLead ? 'Menyimpan...' : 'Simpan Data Lead'}</span>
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
          <span>Memuat data lead untuk diedit...</span>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-border">
          <div>
            <h2 className="font-heading font-bold text-2xl text-navy">
              Edit Informasi Lead {selectedLead ? `— ${selectedLead.name}` : ''}
            </h2>
            <p className="text-neutral-muted text-xs">
              Perbarui data kontak, layanan diminati, kategori bisnis, sumber, dan status follow-up calon pelanggan
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(id ? `${basePath}/${id}` : basePath)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-border bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer self-start"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Kembali ke Detail</span>
          </button>
        </div>

        <form onSubmit={handleSaveEditedLead} className="bg-white rounded-xl border border-neutral-border p-6 shadow-xs max-w-4xl space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Nama Lengkap <span className="text-red-500">*</span>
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
                Nama Perusahaan / Bisnis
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
              <label className="block text-xs font-semibold text-navy mb-1.5">Email</label>
              <input
                type="email"
                value={editLeadData.email}
                onChange={(e) => setEditLeadData({ ...editLeadData, email: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Nomor WhatsApp</label>
              <input
                type="tel"
                value={editLeadData.whatsapp}
                onChange={(e) => setEditLeadData({ ...editLeadData, whatsapp: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Telepon Alternatif</label>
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
              <label className="block text-xs font-semibold text-navy mb-1.5">Kategori Bisnis</label>
              <input
                type="text"
                list="crm-industry-options"
                value={editLeadData.industry}
                onChange={(e) => setEditLeadData({ ...editLeadData, industry: e.target.value })}
                placeholder="Contoh: Retail / E-commerce"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              />
              <datalist id="crm-industry-options">
                {INDUSTRY_OPTIONS.map((i) => (
                  <option key={i} value={i} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Layanan Diminati</label>
              <input
                type="text"
                list="crm-service-options"
                value={editLeadData.serviceInterest}
                onChange={(e) => setEditLeadData({ ...editLeadData, serviceInterest: e.target.value })}
                placeholder="Contoh: Website Company Profile"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              />
              <datalist id="crm-service-options">
                {SERVICE_INTEREST_OPTIONS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Jenis Permintaan</label>
              <input
                type="text"
                list="crm-request-type-options"
                value={editLeadData.requestType}
                onChange={(e) => setEditLeadData({ ...editLeadData, requestType: e.target.value })}
                placeholder="Contoh: Minta Demo"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              />
              <datalist id="crm-request-type-options">
                {REQUEST_TYPE_OPTIONS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Status Follow-up CRM</label>
              <select
                value={editLeadData.status}
                onChange={(e) => setEditLeadData({ ...editLeadData, status: e.target.value as LeadStatus })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                <optgroup label="Status Utama CRM">
                  {PRIMARY_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </optgroup>
                <optgroup label="Status Lanjutan / Demo">
                  {EXTENDED_CRM_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">PIC Marketing</label>
              <select
                value={editLeadData.assignedMarketing}
                onChange={(e) => setEditLeadData({ ...editLeadData, assignedMarketing: e.target.value })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {MARKETING_TEAM.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Tanggal Follow-up Berikutnya</label>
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
              <label className="block text-xs font-semibold text-navy mb-1.5">Sumber Lead</label>
              <select
                value={editLeadData.source}
                onChange={(e) => setEditLeadData({ ...editLeadData, source: e.target.value as LeadSourceCategory })}
                className="w-full px-3 py-2.5 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
              >
                {LEAD_SOURCE_OPTIONS.map((src) => (
                  <option key={src} value={src}>{src}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Halaman Asal</label>
              <input
                type="text"
                value={editLeadData.sourcePage}
                onChange={(e) => setEditLeadData({ ...editLeadData, sourcePage: e.target.value })}
                placeholder="/konsultasi atau /demo/..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-xs font-mono text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">Estimasi Anggaran</label>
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
            <label className="block text-xs font-semibold text-navy mb-1.5">Pesan / Kebutuhan Pelanggan</label>
            <textarea
              rows={4}
              value={editLeadData.description}
              onChange={(e) => setEditLeadData({ ...editLeadData, description: e.target.value })}
              placeholder="Detail kebutuhan, catatan proyek, atau pertanyaan pelanggan..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
            />
          </div>

          <div className="pt-3 border-t border-neutral-border flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => onNavigate(id ? `${basePath}/${id}` : basePath)}
              className="px-4 py-2 rounded-lg border border-neutral-border text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingEditLead}
              className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">save</span>
              <span>{savingEditLead ? 'Menyimpan...' : 'Simpan Perubahan Lead'}</span>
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
              title="Kembali ke Daftar Leads"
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
                  {selectedLead.status}
                </span>
                {selectedLead.referralCode && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    Referral: {selectedLead.referralCode}
                  </span>
                )}
              </div>
              <span className="font-mono text-xs text-neutral-muted">
                ID: {selectedLead.id} • Sumber: {selectedLead.source} • Masuk:{' '}
                {new Date(selectedLead.createdAt).toLocaleDateString('id-ID', {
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
              <span>Edit Informasi Lead</span>
            </button>
            {selectedLead.clientId ? (
              <button
                type="button"
                onClick={() => onNavigate(`/admin/clients/${selectedLead.clientId}`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">verified</span>
                <span>Lihat Klien ({selectedLead.clientId})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConvertToClient}
                disabled={convertingToClient}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-sm">person_check</span>
                <span>{convertingToClient ? 'Mengonversi...' : 'Konversi ke Klien'}</span>
              </button>
            )}
            {selectedLead.consultationId ? (
              <button
                type="button"
                onClick={() => onNavigate(`/admin/consultations/${selectedLead.consultationId}`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm">open_in_new</span>
                <span>Lihat Konsultasi ({selectedLead.consultationId})</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConvertToConsultation}
                disabled={convertingToConsultation}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-sm">rocket_launch</span>
                <span>{convertingToConsultation ? 'Mengonversi...' : 'Teruskan ke Konsultasi'}</span>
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
                <span>Profil &amp; Kualifikasi Prospek</span>
              </h3>

              <div className="divide-y divide-neutral-border text-xs">
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Nama Lengkap</span>
                  <span className="font-semibold text-navy text-right">{selectedLead.name}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Perusahaan / Bisnis</span>
                  <span className="font-medium text-navy text-right">{selectedLead.company || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Bidang Usaha</span>
                  <span className="text-slate-700 text-right">{selectedLead.industry || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Layanan Diminati</span>
                  <span className="font-semibold text-blue text-right">{selectedLead.serviceInterest || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Jenis Permintaan</span>
                  <span className="text-slate-700 text-right">{selectedLead.requestType || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Estimasi Anggaran</span>
                  <span className="font-mono font-semibold text-navy text-right">{selectedLead.budget || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Target Pengerjaan</span>
                  <span className="text-slate-700 text-right">{selectedLead.timeline || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Preferensi Follow-up</span>
                  <span className="font-semibold text-indigo-700 text-right">{selectedLead.followUpPreference || 'WhatsApp'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">WhatsApp (Privat)</span>
                  <span className="font-mono font-semibold text-emerald-700 text-right">{selectedLead.whatsapp || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Email Aktif</span>
                  <span className="text-slate-700 text-right break-all">{selectedLead.email || '-'}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted">Sumber Lead</span>
                  <span className="font-mono text-navy font-semibold text-right">{selectedLead.source}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-neutral-muted shrink-0">Halaman Asal</span>
                  <span className="font-mono text-slate-700 text-right break-all">
                    {selectedLead.sourcePage || selectedLead.landingPage || '-'}
                  </span>
                </div>
                {selectedLead.interestSource && (
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-neutral-muted shrink-0">Demo / Konteks Dilihat</span>
                    <span className="text-slate-700 text-right">
                      {selectedLead.interestSource}
                    </span>
                  </div>
                )}
                {selectedLead.referralCode && (
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-neutral-muted shrink-0">Referral Marketing</span>
                    <span className="font-mono font-bold text-indigo-700 text-right">
                      {selectedLead.referralCode}
                      {selectedLead.assignedMarketing ? ` (${selectedLead.assignedMarketing})` : ''}
                      {selectedLead.referralSource ? ` · ${selectedLead.referralSource}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {selectedLead.description && (
                <div className="p-3 rounded-lg bg-ice border border-neutral-border text-xs">
                  <span className="block font-semibold text-navy mb-1">Deskripsi Kebutuhan:</span>
                  <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{selectedLead.description}</p>
                </div>
              )}

              {/* Consent & Attribution Metadata */}
              <div className="pt-3 border-t border-neutral-border space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-muted">Persetujuan Komunikasi</span>
                  <span className={selectedLead.communicationConsent !== false ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                    {selectedLead.communicationConsent !== false ? 'Disetujui ✓' : 'Tidak Disetujui'}
                    {selectedLead.communicationConsentAt && (
                      <span className="font-mono font-normal text-slate-400 ml-1">
                        ({new Date(selectedLead.communicationConsentAt).toLocaleDateString('id-ID')})
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-muted">Persetujuan Pemasaran</span>
                  <span className={selectedLead.marketingConsent ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                    {selectedLead.marketingConsent ? 'Disetujui ✓' : 'Tidak Dicentang'}
                  </span>
                </div>
                {selectedLead.utm && Object.values(selectedLead.utm).some(Boolean) && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-neutral-muted block mb-1 font-mono uppercase text-[10px]">UTM Tracking:</span>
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
            </div>

            {/* Management & Status Update Form */}
            <form onSubmit={handleSaveDetailUpdates} className="bg-white rounded-xl border border-neutral-border p-5 shadow-xs space-y-4">
              <h3 className="font-heading font-bold text-sm text-navy flex items-center gap-2">
                <span className="material-symbols-outlined text-blue text-base">manage_accounts</span>
                <span>Ubah Status &amp; Penugasan PIC</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-navy mb-1">
                    Status Pipeline CRM
                  </label>
                  <select
                    value={detailStatus}
                    onChange={(e) => setDetailStatus(e.target.value as LeadStatus)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-border bg-white text-navy focus:outline-none focus:border-blue text-xs"
                  >
                    <optgroup label="Status Utama CRM">
                      {PRIMARY_CRM_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Status Lanjutan / Demo">
                      {EXTENDED_CRM_STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-navy mb-1">
                    PIC Marketing yang Ditugaskan
                  </label>
                  <select
                    value={detailMarketing}
                    onChange={(e) => setDetailMarketing(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-neutral-border bg-white text-navy focus:outline-none focus:border-blue text-xs"
                  >
                    {MARKETING_TEAM.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-navy mb-1">
                    Tanggal Follow-up Berikutnya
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
                  <span>{savingDetailChanges ? 'Menyimpan...' : 'Simpan Perubahan Status'}</span>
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
                  <span>Sistem Follow-up Digital</span>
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
                    <span>Follow-up WhatsApp</span>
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
                    <span>Follow-up Email</span>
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
                    <span>Jadwalkan</span>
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
                    <span>Catatan</span>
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
                            ? 'Perhatian: Calon pelanggan memilih "Tidak ingin dihubungi dahulu, hanya meminta informasi". Pastikan menghormati preferensi privasi mereka.'
                            : 'Catatan: Calon pelanggan memilih preferensi follow-up melalui Email.'}
                        </span>
                      </div>
                    )}

                    {!cleanWA ? (
                      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        Lead ini tidak mencantumkan nomor WhatsApp. Gunakan kanal Follow-up Email.
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-semibold text-navy">
                              Template Pesan WhatsApp (Dapat Diedit Sebelum Dikirim)
                            </label>
                            <span className="font-mono text-[11px] text-emerald-700">
                              Tujuan: {selectedLead.whatsapp}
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
                              <strong className="block">Riwayat Follow-up Tercatat di CRM</strong>
                              <span>Klik tombol di samping untuk membuka pesan yang sudah disiapkan di WhatsApp.</span>
                            </div>
                            <a
                              href={preparedWaLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                            >
                              <span className="material-symbols-outlined text-sm">open_in_new</span>
                              <span>Buka WhatsApp Sekarang</span>
                            </a>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setWaMessage(buildDefaultWhatsAppTemplate(selectedLead))}
                            className="text-xs text-slate-500 hover:text-navy underline cursor-pointer"
                          >
                            Reset Template Default
                          </button>
                          <button
                            type="submit"
                            disabled={waSending || !waMessage.trim()}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">send</span>
                            <span>{waSending ? 'Memproses...' : 'Catat & Siapkan Follow-up WhatsApp'}</span>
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
                        Lead ini tidak memiliki alamat email terdaftar.
                      </div>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-semibold text-navy">Subjek Email</label>
                            <span className="font-mono text-[11px] text-blue">Kepada: {selectedLead.email}</span>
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
                            Isi Email Follow-up (Dapat Diedit)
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
                              setEmailSubject(buildDefaultEmailSubject(selectedLead));
                              setEmailBody(buildDefaultEmailBody(selectedLead));
                            }}
                            className="text-xs text-slate-500 hover:text-navy underline cursor-pointer"
                          >
                            Reset Template Default
                          </button>
                          <button
                            type="submit"
                            disabled={emailSending || !emailSubject.trim() || !emailBody.trim()}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">mail</span>
                            <span>{emailSending ? 'Mengirim...' : 'Kirim & Catat Follow-up Email'}</span>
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
                        <label className="block font-semibold text-navy mb-1">Tanggal Follow-up *</label>
                        <input
                          type="date"
                          required
                          value={scheduleDate}
                          onChange={(e) => setScheduleDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border text-navy font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-navy mb-1">Jam (WIB)</label>
                        <input
                          type="time"
                          value={scheduleTime}
                          onChange={(e) => setScheduleTime(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border text-navy font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Agenda / Catatan Jadwal</label>
                      <textarea
                        rows={3}
                        value={scheduleNote}
                        onChange={(e) => setScheduleNote(e.target.value)}
                        placeholder="Misal: Presentasi demo custom website e-commerce & estimasi biaya..."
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
                      <span>Sinkronkan otomatis ke Kalender Jadwal Admin</span>
                    </label>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={scheduleSaving || !scheduleDate}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">event_available</span>
                        <span>{scheduleSaving ? 'Menyimpan...' : 'Simpan Jadwal Follow-up'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* TAB 4: TAMBAHKAN CATATAN */}
                {followUpTab === 'note' && (
                  <form onSubmit={handleAddNote} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-semibold text-navy mb-1">Kanal Interaksi</label>
                        <select
                          value={noteType}
                          onChange={(e) => setNoteType(e.target.value as LeadNote['type'])}
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border bg-white text-navy text-xs"
                        >
                          <option value="WhatsApp">WhatsApp Chat</option>
                          <option value="Email">Email</option>
                          <option value="Telepon">Panggilan Telepon</option>
                          <option value="Meeting">Meeting / Presentasi</option>
                          <option value="Catatan">Catatan Internal</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-navy mb-1">Marketing / Petugas</label>
                        <input
                          type="text"
                          value={noteAuthor}
                          onChange={(e) => setNoteAuthor(e.target.value)}
                          placeholder="Nama Marketing"
                          className="w-full px-3 py-2 rounded-lg border border-neutral-border text-navy text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-semibold text-navy text-xs mb-1">Isi Catatan</label>
                      <textarea
                        rows={3}
                        required
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                        placeholder="Tuliskan poin hasil diskusi, feedback pelanggan, atau langkah berikutnya..."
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
                        <span>{submittingNote ? 'Menyimpan...' : 'Simpan Catatan'}</span>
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
                  Riwayat Follow-up Digital ({selectedLead.followUpHistory?.length || 0})
                </h3>
              </div>
              {!selectedLead.followUpHistory || selectedLead.followUpHistory.length === 0 ? (
                <div className="py-5 text-center text-xs text-neutral-muted">
                  Belum ada riwayat follow-up digital. Gunakan panel di atas untuk menghubungi via WhatsApp, Email, atau menjadwalkan follow-up.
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
                            {fu.channel}
                          </span>
                          <span className="font-semibold text-navy">{fu.author}</span>
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono text-[10px] text-slate-600">
                            {fu.status}
                          </span>
                        </div>
                        <span className="text-neutral-muted font-mono">
                          {new Date(fu.date).toLocaleString('id-ID', {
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
                Catatan Internal ({selectedLead.notes?.length || 0})
              </h3>

              {!selectedLead.notes || selectedLead.notes.length === 0 ? (
                <div className="py-5 text-center text-xs text-neutral-muted">
                  Belum ada catatan internal.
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
                            {note.type}
                          </span>
                          <span className="font-semibold text-navy">{note.author}</span>
                        </div>
                        <span className="text-neutral-muted font-mono">
                          {new Date(note.date).toLocaleString('id-ID', {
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
                  Riwayat Aktivitas &amp; Komunikasi ({selectedLead.activities?.length || 0})
                </h3>
              </div>
              {!selectedLead.activities || selectedLead.activities.length === 0 ? (
                <div className="py-4 text-center text-xs text-neutral-muted">
                  Belum ada riwayat aktivitas tercatat.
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
                              {act.channel}
                            </span>
                          )}
                          <span className="font-semibold text-navy">{act.action}</span>
                          <span className="text-slate-500">— {act.user}</span>
                        </div>
                        <span className="font-mono">
                          {new Date(act.date).toLocaleDateString('id-ID', {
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
  const totalLeads = leads.length;
  const uncontactedLeads = leads.filter(
    (l) =>
      l.status === 'New Lead' ||
      l.status === 'New Demo Request' ||
      l.status === 'Uncontacted' ||
      l.status === 'Baru' ||
      l.status === 'Belum Dihubungi'
  ).length;
  const inProgressLeads = leads.filter((l) =>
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
  const wonLeads = leads.filter((l) => l.status === 'Won' || l.status === 'Menjadi Klien').length;

  const mergedSourceOptions = Array.from(
    new Set([...LEAD_SOURCE_OPTIONS, ...dynamicSources].filter(Boolean))
  );
  const mergedServiceOptions = Array.from(
    new Set([...SERVICE_INTEREST_OPTIONS, ...dynamicServices].filter(Boolean))
  );
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'Semua' ||
    marketingFilter !== 'Semua' ||
    sourceFilter !== 'Semua' ||
    serviceFilter !== 'Semua' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-border">
        <div>
          <h2 className="font-heading font-bold text-2xl text-navy">
            {basePath === '/admin/crm-leads' ? 'CRM & Leads' : 'CRM Leads & Follow-up Digital'}
          </h2>
          <p className="text-neutral-muted text-xs">
            Kelola seluruh calon pelanggan dari demo, konsultasi, penawaran harga, kontak, hingga layanan digital marketing secara terpusat
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exportingCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-neutral-border bg-white hover:bg-slate-50 text-navy text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-sm">download</span>
            <span>{exportingCsv ? 'Mengekspor...' : 'Ekspor CSV'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate(`${basePath}/new`)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">person_add</span>
            <span>Tambah Lead Manual</span>
          </button>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-neutral-border shadow-xs">
          <span className="text-neutral-muted text-[11px] font-mono block mb-1">TOTAL LEADS</span>
          <span className="font-heading font-bold text-2xl text-navy">{totalLeads}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-amber-200/80 bg-amber-50/20 shadow-xs">
          <span className="text-amber-800 text-[11px] font-mono block mb-1">NEW / BELUM DI-FOLLOW-UP</span>
          <span className="font-heading font-bold text-2xl text-amber-600">{uncontactedLeads}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-blue-border/80 bg-blue-soft/30 shadow-xs">
          <span className="text-blue text-[11px] font-mono block mb-1">FOLLOW-UP &amp; NEGOSIASI</span>
          <span className="font-heading font-bold text-2xl text-blue">{inProgressLeads}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/20 shadow-xs">
          <span className="text-emerald-800 text-[11px] font-mono block mb-1">WON / KLIEN</span>
          <span className="font-heading font-bold text-2xl text-emerald-600">{wonLeads}</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-neutral-border shadow-xs space-y-3">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-slate-400 text-lg">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, email, nomor WhatsApp, perusahaan, layanan, atau halaman asal..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-neutral-border text-xs text-navy focus:outline-none focus:border-blue"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-navy hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Cari Leads
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3.5 py-2 rounded-lg border border-neutral-border bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            <select
              aria-label="Filter Status CRM"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
            >
              <option value="Semua">Semua Status</option>
              <optgroup label="Status Utama CRM">
                {PRIMARY_CRM_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </optgroup>
              <optgroup label="Status Lanjutan / Demo">
                {EXTENDED_CRM_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </optgroup>
            </select>

            <select
              aria-label="Filter Sumber Lead"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
            >
              <option value="Semua">Semua Sumber</option>
              {mergedSourceOptions.map((src) => (
                <option key={src} value={src}>{src}</option>
              ))}
            </select>

            <select
              aria-label="Filter Layanan"
              value={serviceFilter}
              onChange={(e) => setServiceFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
            >
              <option value="Semua">Semua Layanan</option>
              {mergedServiceOptions.map((srv) => (
                <option key={srv} value={srv}>{srv}</option>
              ))}
            </select>

            <select
              aria-label="Filter PIC Marketing"
              value={marketingFilter}
              onChange={(e) => setMarketingFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-border text-xs text-navy bg-white focus:outline-none focus:border-blue"
            >
              <option value="Semua">Semua PIC</option>
              {MARKETING_TEAM.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Filter Dari Tanggal"
              title="Dari tanggal"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-border text-xs font-mono text-navy bg-white focus:outline-none focus:border-blue"
            />

            <input
              type="date"
              aria-label="Filter Sampai Tanggal"
              title="Sampai tanggal"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-2 rounded-lg border border-neutral-border text-xs font-mono text-navy bg-white focus:outline-none focus:border-blue"
            />
          </div>
        </form>
      </div>

      {/* Table / Mobile Card List View */}
      {(() => {
        const newStatuses = new Set(['New Lead', 'New Demo Request', 'New', 'Uncontacted', 'Baru', 'Belum Dihubungi']);
        const followUpStatuses = new Set([
          'New Lead',
          'New Demo Request',
          'New',
          'Uncontacted',
          'Baru',
          'Belum Dihubungi',
          'Follow-up',
          'Follow-up Required',
          'Waiting for Response',
          'Follow-up Lagi',
        ]);
        const visibleLeads =
          preset === 'new'
            ? leads.filter((l) => newStatuses.has(l.status))
            : preset === 'followup'
            ? leads.filter((l) => followUpStatuses.has(l.status))
            : leads;

        return (
          <div className="bg-white rounded-xl border border-neutral-border shadow-xs overflow-hidden">
            {loading ? (
              <div className="p-8 text-center text-xs text-neutral-muted flex items-center justify-center gap-2">
                <span className="material-symbols-outlined animate-spin text-base">progress_activity</span>
                <span>Memuat data leads CRM...</span>
              </div>
            ) : visibleLeads.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
                  <span className="material-symbols-outlined text-2xl">person_search</span>
                </div>
                <h4 className="font-semibold text-navy text-sm">Belum Ada Data Lead</h4>
                <p className="text-neutral-muted text-xs max-w-sm mx-auto">
                  {preset === 'new'
                    ? 'Tidak ada lead baru yang belum dihubungi saat ini.'
                    : preset === 'followup'
                    ? 'Tidak ada lead yang menunggu follow-up saat ini.'
                    : hasActiveFilters
                    ? 'Tidak ada data lead yang cocok dengan filter pencarian Anda.'
                    : 'Belum ada prospek lead yang terdaftar. Permintaan dari seluruh formulir website akan masuk ke sini secara otomatis.'}
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="md:hidden divide-y divide-slate-100">
                  {visibleLeads.map((lead) => {
                    const waDigits = (lead.whatsapp || '').replace(/\D/g, '').replace(/^0/, '62');
                    return (
                      <div key={lead.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#171E24] truncate">
                              {lead.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {lead.company || 'Personal'} · {lead.source}
                            </p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border shrink-0 ${getStatusBadgeClass(lead.status)}`}>
                            {lead.status}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600 space-y-0.5">
                          <p className="font-medium text-[#171E24] truncate">
                            {lead.serviceInterest || lead.interestSource || 'Konsultasi Digital'}
                          </p>
                          <p className="text-slate-500">
                            PIC: {lead.assignedMarketing || 'Belum Ditugaskan'}
                            {lead.referralCode ? ` · Ref: ${lead.referralCode}` : ''}
                            {lead.nextFollowUpDate ? ` · Follow-up: ${lead.nextFollowUpDate}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          {waDigits && (
                            <a
                              href={`https://wa.me/${waDigits}?text=${encodeURIComponent(buildDefaultWhatsAppTemplate(lead))}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold"
                            >
                              <span>WhatsApp</span>
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onNavigate(`${basePath}/${lead.id}/edit`)}
                            className="min-h-[42px] inline-flex items-center justify-center px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-navy text-xs font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onNavigate(`${basePath}/${lead.id}`)}
                            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer"
                          >
                            <span>Detail</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Data Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-neutral-border text-neutral-muted font-mono uppercase text-[11px]">
                      <tr>
                        <th className="px-4 py-3">Calon Pelanggan &amp; Bisnis</th>
                        <th className="px-4 py-3">Layanan &amp; Kualifikasi</th>
                        <th className="px-4 py-3">Kontak Privat</th>
                        <th className="px-4 py-3">Sumber &amp; Tanggal</th>
                        <th className="px-4 py-3">Status CRM</th>
                        <th className="px-4 py-3">PIC &amp; Jadwal</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-border">
                      {visibleLeads.map((lead) => (
                        <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-navy text-sm">{lead.name}</div>
                            {lead.company && (
                              <div className="text-[11px] font-medium text-slate-600 truncate max-w-[200px]">
                                {lead.company}{lead.industry ? ` · ${lead.industry}` : ''}
                              </div>
                            )}
                            <span className="text-[10px] text-slate-400 font-mono">
                              {lead.id}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-navy truncate max-w-[200px]">
                              {lead.serviceInterest || lead.interestSource || '-'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {lead.requestType || 'Konsultasi'}
                              {lead.budget ? ` · ${lead.budget}` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {lead.whatsapp && (
                              <div className="font-mono text-emerald-700 font-medium">
                                {lead.whatsapp}
                              </div>
                            )}
                            {lead.email && (
                              <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                                {lead.email}
                              </div>
                            )}
                            {lead.followUpPreference && (
                              <span className="inline-block mt-0.5 text-slate-500 text-[10px]">
                                Pref: {lead.followUpPreference === 'Tidak ingin dihubungi dahulu, hanya meminta informasi' ? 'Info Saja' : lead.followUpPreference}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-semibold text-navy text-[11px]">
                              {lead.source}
                            </div>
                            {(lead.sourcePage || lead.interestSource) && (
                              <div
                                className="text-[10px] text-blue truncate max-w-[160px] font-mono"
                                title={lead.sourcePage || lead.interestSource}
                              >
                                {lead.sourcePage || lead.interestSource}
                              </div>
                            )}
                            <div className="font-mono tabular-nums text-[10px] text-slate-400 mt-0.5">
                              {new Date(lead.createdAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border ${getStatusBadgeClass(lead.status)}`}>
                              {lead.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-medium text-slate-700 text-[11px]">
                              {lead.assignedMarketing || 'Belum Ditugaskan'}
                            </div>
                            {lead.referralCode && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-mono font-bold">
                                Ref: {lead.referralCode}
                              </span>
                            )}
                            {lead.nextFollowUpDate && (
                              <span className="block mt-0.5 text-sky-700 text-[10px] font-mono tabular-nums">
                                {lead.nextFollowUpDate}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => onNavigate(`${basePath}/${lead.id}/edit`)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-neutral-border bg-white hover:bg-slate-50 text-navy text-xs font-semibold transition-colors cursor-pointer"
                                title="Edit Informasi Lead"
                              >
                                <span className="material-symbols-outlined text-sm">edit</span>
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onNavigate(`${basePath}/${lead.id}`)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <span>Detail</span>
                                <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        );
      })()}
    </div>
  );
};
