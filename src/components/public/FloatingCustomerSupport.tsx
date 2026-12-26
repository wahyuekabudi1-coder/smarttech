import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Headset,
  HelpCircle,
  Loader2,
  Mail,
  Search,
  Send,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import type { SupportTicketCategory, SupportTicketRecord } from '../../types';
import { useLanguage } from '../../i18n';

export type SupportCategoryId = 'sales' | 'technical' | 'general' | 'billing';

interface SupportCategoryOption {
  id: SupportCategoryId;
  title: SupportTicketCategory;
  titleId: string;
  descriptionId: string;
  descriptionEn: string;
  subjectPlaceholderId: string;
  subjectPlaceholderEn: string;
  messagePlaceholderId: string;
  messagePlaceholderEn: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

const SUPPORT_CATEGORIES: SupportCategoryOption[] = [
  {
    id: 'sales',
    title: 'Sales Inquiry',
    titleId: 'Pertanyaan Penjualan',
    descriptionId:
      'Untuk calon pelanggan yang ingin bertanya mengenai layanan, harga, atau kerja sama.',
    descriptionEn:
      'For prospective clients asking about our services, pricing, or project partnerships.',
    subjectPlaceholderId: 'Contoh: Permintaan penawaran website perusahaan / aplikasi mobile',
    subjectPlaceholderEn: 'e.g. Quotation request for company website / mobile app',
    messagePlaceholderId:
      'Jelaskan kebutuhan solusi digital, ruang lingkup proyek, atau pertanyaan kerja sama Anda...',
    messagePlaceholderEn:
      'Describe your digital solution needs, project scope, or partnership inquiry...',
    icon: Briefcase,
  },
  {
    id: 'technical',
    title: 'Technical Support',
    titleId: 'Dukungan Teknis',
    descriptionId:
      'Untuk pelanggan yang membutuhkan bantuan teknis terkait website, aplikasi, atau sistem.',
    descriptionEn:
      'For clients requiring technical assistance with websites, applications, or systems.',
    subjectPlaceholderId: 'Contoh: Kendala akses dashboard atau integrasi API produksi',
    subjectPlaceholderEn: 'e.g. Dashboard access issue or production API integration',
    messagePlaceholderId:
      'Jelaskan kendala teknis yang dialami, URL atau modul terkait, dan langkah reproduksi singkat...',
    messagePlaceholderEn:
      'Describe the technical issue, affected URL or module, and brief steps to reproduce...',
    icon: Wrench,
  },
  {
    id: 'general',
    title: 'General Inquiry',
    titleId: 'Pertanyaan Umum',
    descriptionId:
      'Untuk pertanyaan umum mengenai perusahaan dan layanan Smart Tech Digital Indonesia.',
    descriptionEn:
      'For general questions about Smart Tech Digital Indonesia and our services.',
    subjectPlaceholderId: 'Contoh: Pertanyaan informasi layanan atau kemitraan resmi',
    subjectPlaceholderEn: 'e.g. Service information or official partnership inquiry',
    messagePlaceholderId:
      'Tuliskan pertanyaan umum Anda untuk tim Smart Tech Digital Indonesia...',
    messagePlaceholderEn:
      'Write your general inquiry for the Smart Tech Digital Indonesia team...',
    icon: HelpCircle,
  },
];

interface SubmissionResult {
  id: string;
  ticketNumber: string;
  status: string;
  priority?: string;
  categoryTitle: string;
  email: string;
  confirmationEmailStatus?: string;
  createdAt?: string;
}

interface FloatingCustomerSupportProps {
  currentPath: string;
  onSuccessToast?: (title: string, message: string) => void;
}

const SUPPORT_REQUEST_TIMEOUT_MS = 15000;

function isValidEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export const FloatingCustomerSupport: React.FC<FloatingCustomerSupportProps> = ({
  currentPath,
  onSuccessToast,
}) => {
  const { isId, lang, bi, translateStatus, translatePriority } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'new' | 'track'>('new');
  const [selectedCategory, setSelectedCategory] = useState<SupportCategoryOption | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<SubmissionResult | null>(null);

  // Ticket tracking state
  const [trackNumber, setTrackNumber] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedTicket, setTrackedTicket] = useState<SupportTicketRecord | null>(null);
  const [trackReplyMsg, setTrackReplyMsg] = useState('');
  const [trackReplySending, setTrackReplySending] = useState(false);

  const formLoadedAtRef = useRef<number>(Date.now());
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const localizeCategoryLabel = (title: string): string => {
    const matched = SUPPORT_CATEGORIES.find((c) => c.title === title);
    if (matched) return isId ? matched.titleId : matched.title;
    if (title === 'Billing & Finance') return bi('Penagihan & Keuangan', 'Billing & Finance');
    return title;
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleOpenPanel = () => {
    formLoadedAtRef.current = Date.now();
    setSubmitError('');
    setIsOpen(true);
  };

  const handleClosePanel = () => {
    setIsOpen(false);
  };

  const handleSelectCategory = (category: SupportCategoryOption) => {
    setSelectedCategory(category);
    setSubmittedResult(null);
    setSubmitError('');
    setFieldErrors({});
    formLoadedAtRef.current = Date.now();
  };

  const handleBackToCategories = () => {
    setSelectedCategory(null);
    setSubmitError('');
    setFieldErrors({});
  };

  const handleResetAfterSuccess = () => {
    setSubmittedResult(null);
    setSelectedCategory(null);
    setFullName('');
    setEmail('');
    setCompanyName('');
    setPhone('');
    setSubject('');
    setMessage('');
    setFieldErrors({});
    setSubmitError('');
    formLoadedAtRef.current = Date.now();
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2 || cleanName.length > 120) {
      errors.fullName = bi(
        'Nama lengkap wajib diisi (2–120 karakter).',
        'Full name is required (2–120 characters).'
      );
    }
    if (!cleanEmail || !isValidEmailFormat(cleanEmail)) {
      errors.email = bi(
        'Masukkan alamat email yang valid.',
        'Please enter a valid email address.'
      );
    }
    if (cleanSubject.length < 3 || cleanSubject.length > 140) {
      errors.subject = bi(
        'Subjek wajib diisi (minimal 3 karakter).',
        'Subject is required (at least 3 characters).'
      );
    }
    if (cleanMessage.length < 10 || cleanMessage.length > 2000) {
      errors.message = bi(
        'Pesan wajib diisi (minimal 10 karakter).',
        'Message is required (at least 10 characters).'
      );
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedCategory || isSubmitting) return;

    setSubmitError('');
    if (!validateForm()) return;

    const elapsed = Date.now() - formLoadedAtRef.current;
    const safeLoadedAt = elapsed < 1250 ? Date.now() - 1500 : formLoadedAtRef.current;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), SUPPORT_REQUEST_TIMEOUT_MS);

    setIsSubmitting(true);
    try {
      const cleanName = fullName.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanCompany = companyName.trim();
      const cleanPhone = phone.trim();
      const cleanSubject = subject.trim();
      const cleanMessage = message.trim();

      const response = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          company: cleanCompany || undefined,
          phone: cleanPhone || undefined,
          category: selectedCategory.title,
          subject: cleanSubject,
          description: cleanMessage,
          source: currentPath === '/about' ? 'about_support' : 'floating_support',
          formLoadedAt: safeLoadedAt,
        }),
      });

      const rawText = await response.text();
      let payload: any = null;
      try {
        payload = rawText ? JSON.parse(rawText) : null;
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.success || !payload?.data?.id) {
        if (payload?.field === 'fullName' || payload?.field === 'name') {
          setFieldErrors((prev) => ({ ...prev, fullName: payload.message }));
        } else if (payload?.field === 'email') {
          setFieldErrors((prev) => ({ ...prev, email: payload.message }));
        } else if (payload?.field === 'subject') {
          setFieldErrors((prev) => ({ ...prev, subject: payload.message }));
        } else if (payload?.field === 'message') {
          setFieldErrors((prev) => ({ ...prev, message: payload.message }));
        }
        setSubmitError(
          payload?.message ||
            bi(
              'Permintaan tidak dapat diproses saat ini. Silakan periksa data Anda atau coba lagi.',
              'Your request could not be processed right now. Please review your details and try again.'
            )
        );
        return;
      }

      const resultData: SubmissionResult = {
        id: String(payload.data.id),
        ticketNumber: String(payload.data.ticketNumber || payload.data.id),
        status: String(payload.data.status || 'Submitted'),
        priority: payload.data.priority,
        categoryTitle: selectedCategory.title,
        email: cleanEmail,
        confirmationEmailStatus: payload.data.confirmationEmailStatus,
        createdAt: payload.data.createdAt,
      };

      setSubmittedResult(resultData);
      setTrackNumber(resultData.ticketNumber);
      setTrackEmail(cleanEmail);

      if (onSuccessToast) {
        onSuccessToast(
          bi('Tiket Bantuan Dibuat', 'Support Ticket Created'),
          bi(
            `Tiket ${resultData.ticketNumber} telah diteruskan ke Pusat Bantuan SmartTech.`,
            `Ticket ${resultData.ticketNumber} has been forwarded to the SmartTech Support Center.`
          )
        );
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setSubmitError(
          bi(
            'Permintaan melebihi batas waktu koneksi. Silakan periksa koneksi Anda dan coba lagi.',
            'The request timed out. Please check your internet connection and try again.'
          )
        );
      } else {
        setSubmitError(
          bi(
            'Gagal menghubungi server Layanan Bantuan Pelanggan Smart Tech. Silakan coba beberapa saat lagi.',
            'Unable to reach the Smart Tech Support Center server. Please try again shortly.'
          )
        );
      }
    } finally {
      window.clearTimeout(timer);
      setIsSubmitting(false);
    }
  };

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trackLoading) return;
    setTrackError('');
    setTrackedTicket(null);

    if (!trackNumber.trim() || !isValidEmailFormat(trackEmail)) {
      setTrackError(
        bi(
          'Masukkan Nomor Tiket (mis. TKT-2026-0001) dan alamat email yang valid.',
          'Please enter a valid Ticket Number (e.g. TKT-2026-0001) and email address.'
        )
      );
      return;
    }

    setTrackLoading(true);
    try {
      const res = await fetch('/api/support/tickets/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketNumber: trackNumber.trim(),
          email: trackEmail.trim().toLowerCase(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json?.data) {
        setTrackedTicket(json.data);
      } else {
        setTrackError(
          json?.message || bi('Tiket tidak ditemukan.', 'Ticket not found.')
        );
      }
    } catch {
      setTrackError(
        bi(
          'Gagal menghubungi server Pusat Bantuan.',
          'Unable to connect to the Support Center server.'
        )
      );
    } finally {
      setTrackLoading(false);
    }
  };

  const handleSendTrackReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackedTicket || !trackReplyMsg.trim() || trackReplySending) return;
    setTrackReplySending(true);
    setTrackError('');
    try {
      const res = await fetch('/api/support/tickets/track/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketNumber: trackedTicket.ticketNumber,
          email: trackedTicket.email,
          message: trackReplyMsg.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json?.data) {
        setTrackedTicket(json.data);
        setTrackReplyMsg('');
        onSuccessToast?.(
          bi('Balasan Terkirim', 'Reply Sent'),
          bi(
            `Balasan untuk tiket ${trackedTicket.ticketNumber} telah tersimpan.`,
            `Your reply to ticket ${trackedTicket.ticketNumber} has been saved.`
          )
        );
      } else {
        setTrackError(
          json?.message || bi('Gagal mengirim balasan.', 'Failed to send reply.')
        );
      }
    } catch {
      setTrackError(
        bi(
          'Koneksi gagal saat mengirim balasan.',
          'Connection error while sending your reply.'
        )
      );
    } finally {
      setTrackReplySending(false);
    }
  };

  return (
    <>
      {/* Support Center Panel */}
      {isOpen && (
        <div
          ref={panelRef}
          id="smarttech-support-center-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="smarttech-support-center-title"
          className="fixed bottom-3 left-3 right-3 sm:left-auto sm:right-6 sm:bottom-24 z-40 sm:w-[416px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-1.5rem)] sm:max-h-[min(640px,calc(100dvh-7.5rem))] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden transition-all duration-200"
        >
          {/* Deep Navy & Electric Blue Header */}
          <div className="bg-gradient-to-r from-[#0B1433] via-[#172554] to-[#1D4ED8] text-white px-5 py-4 shrink-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#93C5FD] mb-1">
                  <Headset className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {bi('Layanan Bantuan Pelanggan', 'SmartTech Customer Support')}
                  </span>
                </div>
                <h2
                  id="smarttech-support-center-title"
                  className="font-heading font-bold text-lg text-white leading-snug"
                >
                  {bi('Pusat Bantuan SmartTech', 'SmartTech Support Center')}
                </h2>
                <p className="text-xs sm:text-[13px] text-blue-100/90 mt-1">
                  {bi(
                    'Terhubung langsung ke Pusat Bantuan & Command Center tim kami.',
                    'Connected directly to our Support Center and operations team.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClosePanel}
                aria-label={bi('Tutup Pusat Bantuan SmartTech', 'Close SmartTech Support Center')}
                className="min-h-[44px] min-w-[44px] -mr-1 -mt-0.5 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Panel Tabs */}
            <div className="mt-3 grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/10">
              <button
                type="button"
                onClick={() => setPanelTab('new')}
                className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  panelTab === 'new'
                    ? 'bg-white text-[#172554]'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                {bi('Buat Tiket Bantuan', 'Submit Ticket')}
              </button>
              <button
                type="button"
                onClick={() => setPanelTab('track')}
                className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  panelTab === 'track'
                    ? 'bg-white text-[#172554]'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                {bi('Lacak Status Tiket', 'Track Ticket Status')}
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 bg-white">
            {panelTab === 'track' ? (
              <div className="space-y-4">
                <form onSubmit={handleTrackLookup} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#172554] mb-1">
                      {bi('Nomor Tiket *', 'Ticket Number *')}
                    </label>
                    <input
                      type="text"
                      value={trackNumber}
                      onChange={(e) => setTrackNumber(e.target.value.toUpperCase())}
                      placeholder={bi('Contoh: TKT-2026-0001', 'e.g. TKT-2026-0001')}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 font-mono text-xs uppercase text-[#171E24] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#172554] mb-1">
                      {bi('Email Pengajuan *', 'Registered Email *')}
                    </label>
                    <input
                      type="email"
                      value={trackEmail}
                      onChange={(e) => setTrackEmail(e.target.value)}
                      placeholder={bi('nama@perusahaan.co.id', 'name@company.com')}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 text-xs text-[#171E24] focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  {trackError && (
                    <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {trackError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={trackLoading}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#172554] hover:bg-[#1E3A8A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {trackLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>
                      {trackLoading
                        ? bi('Mencari Tiket...', 'Searching Ticket...')
                        : bi('Cek Status Tiket', 'Check Ticket Status')}
                    </span>
                  </button>
                </form>

                {trackedTicket && (
                  <div className="border-t border-slate-200 pt-4 space-y-3">
                    <div className="rounded-xl bg-[#F0F7FF] border border-blue-200 p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#172554]">
                          {trackedTicket.ticketNumber}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#2563EB] text-white text-[10px] font-semibold">
                          {translateStatus(trackedTicket.status)}
                        </span>
                      </div>
                      <p className="font-semibold text-[#171E24]">{trackedTicket.subject}</p>
                      <p className="text-[11px] text-slate-600">
                        {bi('Kategori', 'Category')}: {localizeCategoryLabel(trackedTicket.category)} ·{' '}
                        {bi('Prioritas', 'Priority')}: {translatePriority(trackedTicket.priority)}
                        {trackedTicket.assignedTo
                          ? ` · ${bi('Penanggung Jawab', 'Assigned To')}: ${trackedTicket.assignedTo}`
                          : ''}
                      </p>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {(trackedTicket.messages || []).map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-xl p-2.5 text-xs border ${
                            msg.senderType === 'staff'
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 mb-1">
                            <span className="font-semibold text-[#171E24]">
                              {msg.senderName} (
                              {msg.senderType === 'staff'
                                ? bi('Tim SmartTech', 'SmartTech Team')
                                : bi('Anda', 'You')}
                              )
                            </span>
                            <span>
                              {new Date(msg.createdAt).toLocaleTimeString(
                                lang === 'id' ? 'id-ID' : 'en-US',
                                {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                }
                              )}
                            </span>
                          </div>
                          <p className="text-slate-700 whitespace-pre-wrap">{msg.message}</p>
                        </div>
                      ))}
                    </div>

                    {trackedTicket.status !== 'Closed' && (
                      <form onSubmit={handleSendTrackReply} className="flex gap-2">
                        <input
                          type="text"
                          value={trackReplyMsg}
                          onChange={(e) => setTrackReplyMsg(e.target.value)}
                          placeholder={bi('Tulis balasan tambahan...', 'Write a follow-up reply...')}
                          className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#2563EB]"
                        />
                        <button
                          type="submit"
                          disabled={trackReplySending || !trackReplyMsg.trim()}
                          aria-label={bi('Kirim Balasan', 'Send Reply')}
                          className="min-h-[38px] px-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-50 cursor-pointer flex items-center justify-center"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            ) : submittedResult ? (
              /* Step 3: Real Backend Confirmation View */
              <div className="space-y-5">
                <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#172554] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading font-bold text-sm sm:text-base text-[#172554]">
                      {bi('Tiket Bantuan Berhasil Dibuat', 'Support Ticket Submitted')}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {isId ? (
                        <>
                          Tim Smart Tech Digital Indonesia telah menerima tiket{' '}
                          <span className="font-semibold text-[#172554]">
                            {localizeCategoryLabel(submittedResult.categoryTitle)}
                          </span>{' '}
                          Anda dan langsung meneruskannya ke Pusat Bantuan.
                        </>
                      ) : (
                        <>
                          Smart Tech Digital Indonesia has received your{' '}
                          <span className="font-semibold text-[#172554]">
                            {localizeCategoryLabel(submittedResult.categoryTitle)}
                          </span>{' '}
                          ticket and routed it directly to our Support Center.
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">{bi('Nomor Tiket', 'Ticket Number')}</span>
                    <span className="font-mono font-bold text-[#172554] tabular-nums">
                      {submittedResult.ticketNumber}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">{bi('Kategori', 'Category')}</span>
                    <span className="font-medium text-slate-800">
                      {localizeCategoryLabel(submittedResult.categoryTitle)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">{bi('Status Tiket', 'Ticket Status')}</span>
                    <span className="font-semibold text-[#2563EB]">
                      {translateStatus(submittedResult.status)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">{bi('Email Terdaftar', 'Registered Email')}</span>
                    <span className="font-medium text-slate-800 truncate max-w-[200px]">
                      {submittedResult.email}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    {isId ? (
                      <>
                        Simpan Nomor Tiket{' '}
                        <span className="font-mono font-semibold text-[#172554]">
                          {submittedResult.ticketNumber}
                        </span>{' '}
                        untuk melacak progres &amp; membalas tim kami langsung melalui tab{' '}
                        <span className="font-semibold text-[#172554]">Lacak Status Tiket</span>.
                      </>
                    ) : (
                      <>
                        Keep Ticket Number{' '}
                        <span className="font-mono font-semibold text-[#172554]">
                          {submittedResult.ticketNumber}
                        </span>{' '}
                        to track progress and reply to our team directly under the{' '}
                        <span className="font-semibold text-[#172554]">Track Ticket Status</span> tab.
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPanelTab('track')}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#172554] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {bi('Lacak Tiket Ini', 'Track This Ticket')}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAfterSuccess}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-[#172554] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {bi('Tiket Baru', 'New Ticket')}
                  </button>
                  <button
                    type="button"
                    onClick={handleClosePanel}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#172554] hover:bg-[#1E3A8A] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {bi('Selesai', 'Done')}
                  </button>
                </div>
              </div>
            ) : !selectedCategory ? (
              /* Step 1: Official Service Categories */
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  {bi(
                    'Pilih kategori layanan di bawah ini agar permintaan Anda diteruskan langsung ke tim Smart Tech yang tepat.',
                    'Select a category below so your request is routed directly to the right Smart Tech team.'
                  )}
                </p>

                <div className="space-y-2.5">
                  {SUPPORT_CATEGORIES.map((category) => {
                    const IconComponent = category.icon;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => handleSelectCategory(category)}
                        className="w-full text-left rounded-xl border border-slate-200 hover:border-[#2563EB] bg-white hover:bg-[#F5F8FF] p-3.5 transition-all duration-150 flex items-start gap-3.5 group cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] group-hover:bg-[#2563EB] text-[#172554] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                          <IconComponent className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-heading font-bold text-sm text-[#172554]">
                              {isId ? category.titleId : category.title}
                            </span>
                            <ArrowRight
                              className="w-4 h-4 text-slate-400 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {isId ? category.descriptionId : category.descriptionEn}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                    <span>{bi('Kanal Bantuan Resmi', 'Official Support Channel')}</span>
                  </span>
                  <a
                    href="mailto:info@smarttechindo.com"
                    className="font-medium text-[#172554] hover:text-[#2563EB] transition-colors"
                  >
                    info@smarttechindo.com
                  </a>
                </div>
              </div>
            ) : (
              /* Step 2: Digital Support Ticket Form */
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={handleBackToCategories}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] min-h-[36px] px-1 -ml-1 rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Ganti Kategori', 'Change Category')}</span>
                  </button>
                  <span className="text-xs font-semibold text-[#172554]">
                    {isId ? selectedCategory.titleId : selectedCategory.title}
                  </span>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="support-full-name"
                    className="block text-xs font-semibold text-[#172554] mb-1"
                  >
                    {bi('Nama Lengkap', 'Full Name')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="support-full-name"
                    name="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) setFieldErrors((p) => ({ ...p, fullName: '' }));
                    }}
                    placeholder={bi('Contoh: Budi Santoso', 'e.g. Alex Morgan')}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] ${
                      fieldErrors.fullName ? 'border-red-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.fullName && (
                    <p className="text-[11px] text-red-600 mt-1">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="support-email"
                    className="block text-xs font-semibold text-[#172554] mb-1"
                  >
                    {bi('Alamat Email', 'Email Address')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="support-email"
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                    }}
                    placeholder={bi('nama@perusahaan.co.id', 'name@company.com')}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] ${
                      fieldErrors.email ? 'border-red-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="text-[11px] text-red-600 mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="support-company"
                      className="block text-xs font-semibold text-[#172554] mb-1"
                    >
                      {bi('Perusahaan', 'Company')}{' '}
                      <span className="font-normal text-slate-400">
                        ({bi('opsional', 'optional')})
                      </span>
                    </label>
                    <input
                      id="support-company"
                      name="companyName"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder={bi('PT / Merek', 'Company / Brand')}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="support-phone"
                      className="block text-xs font-semibold text-[#172554] mb-1"
                    >
                      WhatsApp{' '}
                      <span className="font-normal text-slate-400">
                        ({bi('opsional', 'optional')})
                      </span>
                    </label>
                    <input
                      id="support-phone"
                      name="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={bi('0812...', '+62 812...')}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="support-subject"
                    className="block text-xs font-semibold text-[#172554] mb-1"
                  >
                    {bi('Subjek', 'Subject')} <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="support-subject"
                    name="subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      if (fieldErrors.subject) setFieldErrors((p) => ({ ...p, subject: '' }));
                    }}
                    placeholder={
                      isId
                        ? selectedCategory.subjectPlaceholderId
                        : selectedCategory.subjectPlaceholderEn
                    }
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] ${
                      fieldErrors.subject ? 'border-red-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.subject && (
                    <p className="text-[11px] text-red-600 mt-1">{fieldErrors.subject}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="support-message"
                    className="block text-xs font-semibold text-[#172554] mb-1"
                  >
                    {bi('Pesan', 'Message')} <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="support-message"
                    name="message"
                    rows={3}
                    required
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (fieldErrors.message) setFieldErrors((p) => ({ ...p, message: '' }));
                    }}
                    placeholder={
                      isId
                        ? selectedCategory.messagePlaceholderId
                        : selectedCategory.messagePlaceholderEn
                    }
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-y ${
                      fieldErrors.message ? 'border-red-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.message && (
                    <p className="text-[11px] text-red-600 mt-1">{fieldErrors.message}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-gradient-to-r from-[#172554] to-[#2563EB] hover:from-[#1E3A8A] hover:to-[#1D4ED8] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>{bi('Mengirim Tiket...', 'Submitting Ticket...')}</span>
                    </>
                  ) : (
                    <>
                      <span>{bi('Kirim Permintaan', 'Submit Request')}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Floating Customer Support Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (isOpen ? handleClosePanel() : handleOpenPanel())}
        aria-expanded={isOpen}
        aria-controls="smarttech-support-center-panel"
        aria-label={bi(
          'Layanan Bantuan Pelanggan SmartTech — Butuh Bantuan?',
          'SmartTech Customer Support — Need Help?'
        )}
        className={`fixed bottom-3.5 right-3.5 sm:bottom-6 sm:right-6 z-40 min-h-[44px] rounded-2xl bg-gradient-to-r from-[#0F1B44] via-[#172554] to-[#2563EB] hover:from-[#172554] hover:to-[#1D4ED8] text-white border border-white/15 shadow-lg hover:shadow-xl px-3 py-2 sm:px-4 sm:py-2.5 inline-flex items-center gap-2 sm:gap-3 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
          isOpen ? 'hidden sm:inline-flex' : 'inline-flex'
        }`}
      >
        <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          {isOpen ? (
            <X className="w-4 h-4 text-white" aria-hidden="true" />
          ) : (
            <Headset className="w-4 h-4 text-white" aria-hidden="true" />
          )}
        </span>
        <span className="text-left leading-tight pr-0.5">
          <span className="block font-heading font-bold text-xs sm:text-sm text-white whitespace-nowrap">
            {bi('Butuh Bantuan?', 'Need Help?')}
          </span>
          <span className="hidden sm:block text-[11px] text-blue-100/90 font-medium whitespace-nowrap">
            {bi('Layanan Pelanggan', 'Customer Support')}
          </span>
        </span>
      </button>
    </>
  );
};
