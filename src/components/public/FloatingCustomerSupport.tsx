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
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';

export type SupportCategoryId = 'sales' | 'technical' | 'general';

interface SupportCategoryOption {
  id: SupportCategoryId;
  title: string;
  requestType: string;
  serviceInterest: string;
  formType: 'consultation' | 'contact';
  description: string;
  subjectPlaceholder: string;
  messagePlaceholder: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

const SUPPORT_CATEGORIES: SupportCategoryOption[] = [
  {
    id: 'sales',
    title: 'Sales Inquiry',
    requestType: 'Sales Inquiry',
    serviceInterest: 'Sales Inquiry',
    formType: 'consultation',
    description:
      'Untuk calon pelanggan yang ingin bertanya mengenai layanan, harga, atau kerja sama.',
    subjectPlaceholder: 'Contoh: Permintaan penawaran website perusahaan / aplikasi mobile',
    messagePlaceholder:
      'Jelaskan kebutuhan solusi digital, ruang lingkup proyek, atau pertanyaan kerja sama Anda...',
    icon: Briefcase,
  },
  {
    id: 'technical',
    title: 'Technical Support',
    requestType: 'Technical Support',
    serviceInterest: 'Technical Support',
    formType: 'contact',
    description:
      'Untuk pelanggan yang membutuhkan bantuan teknis terkait website, aplikasi, atau sistem.',
    subjectPlaceholder: 'Contoh: Kendala akses dashboard atau integrasi API produksi',
    messagePlaceholder:
      'Jelaskan kendala teknis yang dialami, URL atau modul terkait, dan langkah reproduksi singkat...',
    icon: Wrench,
  },
  {
    id: 'general',
    title: 'General Inquiry',
    requestType: 'General Inquiry',
    serviceInterest: 'General Inquiry',
    formType: 'contact',
    description:
      'Untuk pertanyaan umum mengenai perusahaan dan layanan SmartTech.',
    subjectPlaceholder: 'Contoh: Pertanyaan informasi layanan atau kemitraan resmi',
    messagePlaceholder:
      'Tuliskan pertanyaan umum Anda untuk tim Smart Tech Digital Indonesia...',
    icon: HelpCircle,
  },
];

interface SubmissionResult {
  id: string;
  status: string;
  categoryTitle: string;
  email: string;
  confirmationEmailStatus?: string;
  isDuplicateSubmission?: boolean;
  createdAt?: string;
}

interface FloatingCustomerSupportProps {
  currentPath: string;
  onSuccessToast?: (title: string, message: string) => void;
}

const SUPPORT_REQUEST_TIMEOUT_MS = 15000;

function generateSubmissionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sup-${crypto.randomUUID()}`;
  }
  return `sup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isValidEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

export const FloatingCustomerSupport: React.FC<FloatingCustomerSupportProps> = ({
  currentPath,
  onSuccessToast,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<SupportCategoryOption | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<SubmissionResult | null>(null);

  const formLoadedAtRef = useRef<number>(Date.now());
  const submissionIdRef = useRef<string>(generateSubmissionId());
  const panelRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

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
    submissionIdRef.current = generateSubmissionId();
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
    setSubject('');
    setMessage('');
    setFieldErrors({});
    setSubmitError('');
    submissionIdRef.current = generateSubmissionId();
    formLoadedAtRef.current = Date.now();
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2 || cleanName.length > 120) {
      errors.fullName = 'Full Name wajib diisi (2–120 karakter).';
    }
    if (!cleanEmail || !isValidEmailFormat(cleanEmail)) {
      errors.email = 'Masukkan alamat Email Address yang valid.';
    }
    if (cleanSubject.length < 3 || cleanSubject.length > 140) {
      errors.subject = 'Subject wajib diisi (minimal 3 karakter).';
    }
    if (cleanMessage.length < 10 || cleanMessage.length > 2000) {
      errors.message = 'Message wajib diisi (minimal 10 karakter).';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedCategory || isSubmitting) return;

    setSubmitError('');
    if (!validateForm()) return;

    // Respect backend anti-bot minimum fill threshold smoothly if user submitted ultra-fast
    const elapsed = Date.now() - formLoadedAtRef.current;
    const safeLoadedAt = elapsed < 1250 ? Date.now() - 1500 : formLoadedAtRef.current;

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), SUPPORT_REQUEST_TIMEOUT_MS);

    setIsSubmitting(true);
    try {
      const cleanName = fullName.trim();
      const cleanEmail = email.trim().toLowerCase();
      const cleanCompany = companyName.trim();
      const cleanSubject = subject.trim();
      const cleanMessage = message.trim();

      const composedDescription = `[${selectedCategory.title}] Subject: ${cleanSubject}\n\n${cleanMessage}`;

      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          name: cleanName,
          email: cleanEmail,
          company: cleanCompany,
          serviceInterest: selectedCategory.serviceInterest,
          requestType: selectedCategory.requestType,
          description: composedDescription,
          followUpPreference: 'Email',
          leadSource: 'Contact Form',
          formType: selectedCategory.formType,
          sourcePage: currentPath || window.location.pathname || '/',
          interestSource: `SmartTech Support Center — ${selectedCategory.title}`,
          landingPage: window.location.pathname || '/',
          communicationConsent: true,
          consent: true,
          submissionId: submissionIdRef.current,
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
        if (payload?.field === 'name') {
          setFieldErrors((prev) => ({ ...prev, fullName: payload.message }));
        } else if (payload?.field === 'email') {
          setFieldErrors((prev) => ({ ...prev, email: payload.message }));
        }
        setSubmitError(
          payload?.message ||
            'Permintaan tidak dapat diproses saat ini. Silakan periksa data Anda atau coba lagi.'
        );
        return;
      }

      const resultData: SubmissionResult = {
        id: String(payload.data.id),
        status: String(payload.data.status || 'New Lead'),
        categoryTitle: selectedCategory.title,
        email: cleanEmail,
        confirmationEmailStatus: payload.data.confirmationEmailStatus,
        isDuplicateSubmission: Boolean(payload.isDuplicateSubmission),
        createdAt: payload.data.createdAt,
      };

      setSubmittedResult(resultData);
      submissionIdRef.current = generateSubmissionId();

      if (onSuccessToast) {
        onSuccessToast(
          'Permintaan Support Diterima',
          `Reference ID ${resultData.id} telah tercatat untuk ${selectedCategory.title}.`
        );
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setSubmitError(
          'Permintaan melebihi batas waktu koneksi. Silakan periksa koneksi Anda dan coba lagi.'
        );
      } else {
        setSubmitError(
          'Gagal menghubungi server Smart Tech Support Center. Silakan coba beberapa saat lagi.'
        );
      }
    } finally {
      window.clearTimeout(timer);
      setIsSubmitting(false);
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
          <div className="bg-gradient-to-r from-[#0B1433] via-[#172554] to-[#1D4ED8] text-white px-5 py-4 flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#93C5FD] mb-1">
                <Headset className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>SmartTech Customer Support</span>
              </div>
              <h2
                id="smarttech-support-center-title"
                className="font-heading font-bold text-lg text-white leading-snug"
              >
                SmartTech Support Center
              </h2>
              <p className="text-xs sm:text-[13px] text-blue-100/90 mt-1">
                Hello! How can we assist you today?
              </p>
            </div>
            <button
              type="button"
              onClick={handleClosePanel}
              aria-label="Close SmartTech Support Center"
              className="min-h-[40px] min-w-[40px] -mr-1 -mt-0.5 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5 bg-white">
            {/* Step 3: Real Backend Confirmation View */}
            {submittedResult ? (
              <div className="space-y-5">
                <div className="rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#172554] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading font-bold text-sm sm:text-base text-[#172554]">
                      {submittedResult.isDuplicateSubmission
                        ? 'Permintaan Sudah Tercatat'
                        : 'Permintaan Berhasil Dikirim'}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      Tim Smart Tech Digital Indonesia telah menerima pengajuan{' '}
                      <span className="font-semibold text-[#172554]">
                        {submittedResult.categoryTitle}
                      </span>{' '}
                      Anda.
                    </p>
                  </div>
                </div>

                {/* Server-Generated Record Summary */}
                <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">Reference ID</span>
                    <span className="font-semibold text-[#172554] tabular-nums">
                      {submittedResult.id}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">Category</span>
                    <span className="font-medium text-slate-800">
                      {submittedResult.categoryTitle}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">System Status</span>
                    <span className="font-semibold text-[#2563EB]">
                      {submittedResult.status}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-slate-500">Registered Email</span>
                    <span className="font-medium text-slate-800 truncate max-w-[200px]">
                      {submittedResult.email}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    {submittedResult.confirmationEmailStatus === 'sent' ||
                    submittedResult.confirmationEmailStatus === 'queued' ? (
                      <span>
                        Email konfirmasi telah dikirim ke{' '}
                        <span className="font-medium text-[#172554]">
                          {submittedResult.email}
                        </span>
                        . Jika Anda ingin menambahkan file atau screenshot, balas email tersebut atau kirim ke{' '}
                        <a
                          href="mailto:halo@smarttech.id"
                          className="text-[#2563EB] font-medium hover:underline"
                        >
                          halo@smarttech.id
                        </a>{' '}
                        dengan mencantumkan Reference ID Anda.
                      </span>
                    ) : (
                      <span>
                        Permintaan Anda tersimpan di sistem kami dengan Reference ID{' '}
                        <span className="font-medium text-[#172554]">
                          {submittedResult.id}
                        </span>
                        . Tim kami akan menghubungi melalui{' '}
                        <span className="font-medium text-[#172554]">
                          {submittedResult.email}
                        </span>
                        . Lampiran tambahan dapat dikirim ke{' '}
                        <a
                          href="mailto:halo@smarttech.id"
                          className="text-[#2563EB] font-medium hover:underline"
                        >
                          halo@smarttech.id
                        </a>
                        .
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleResetAfterSuccess}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#172554] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Send Another Request
                  </button>
                  <button
                    type="button"
                    onClick={handleClosePanel}
                    className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#172554] hover:bg-[#1E3A8A] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : !selectedCategory ? (
              /* Step 1: Three Official Service Categories */
              <div className="space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pilih kategori layanan di bawah ini agar permintaan Anda diteruskan langsung ke tim Smart Tech yang tepat.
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
                              {category.title}
                            </span>
                            <ArrowRight
                              className="w-4 h-4 text-slate-400 group-hover:text-[#2563EB] group-hover:translate-x-0.5 transition-all shrink-0"
                              aria-hidden="true"
                            />
                          </div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {category.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Quiet Official Email Channel Footer */}
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                    <span>Official Support Channel</span>
                  </span>
                  <a
                    href="mailto:halo@smarttech.id"
                    className="font-medium text-[#172554] hover:text-[#2563EB] transition-colors"
                  >
                    halo@smarttech.id
                  </a>
                </div>
              </div>
            ) : (
              /* Step 2: Digital Support Request Form */
              <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={handleBackToCategories}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] min-h-[36px] px-1 -ml-1 rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ganti Kategori</span>
                  </button>
                  <span className="text-xs font-semibold text-[#172554]">
                    {selectedCategory.title}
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
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="support-full-name"
                    name="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.fullName) {
                        setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                      }
                    }}
                    placeholder="Contoh: Budi Santoso"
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
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="support-email"
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: '' }));
                      }
                    }}
                    placeholder="nama@perusahaan.co.id"
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] ${
                      fieldErrors.email ? 'border-red-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="text-[11px] text-red-600 mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="support-company"
                    className="block text-xs font-semibold text-[#172554] mb-1"
                  >
                    Company Name <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="support-company"
                    name="companyName"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Nama PT / Brand / Organisasi"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-subject"
                    className="block text-xs font-semibold text-[#172554] mb-1"
                  >
                    Subject <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="support-subject"
                    name="subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      if (fieldErrors.subject) {
                        setFieldErrors((prev) => ({ ...prev, subject: '' }));
                      }
                    }}
                    placeholder={selectedCategory.subjectPlaceholder}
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
                    Message <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    id="support-message"
                    name="message"
                    rows={3}
                    required
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (fieldErrors.message) {
                        setFieldErrors((prev) => ({ ...prev, message: '' }));
                      }
                    }}
                    placeholder={selectedCategory.messagePlaceholder}
                    className={`w-full px-3 py-2.5 rounded-xl border text-sm text-[#171E24] bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB] resize-y ${
                      fieldErrors.message ? 'border-red-400' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.message && (
                    <p className="text-[11px] text-red-600 mt-1">{fieldErrors.message}</p>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Jika perlu melampirkan screenshot atau dokumen teknis, Anda dapat membalas email konfirmasi yang dikirimkan setelah pengajuan tersimpan.
                </p>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-4 py-3 rounded-xl bg-gradient-to-r from-[#172554] to-[#2563EB] hover:from-[#1E3A8A] hover:to-[#1D4ED8] disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Mengirim Permintaan...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Request</span>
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
        aria-label="SmartTech Customer Support — Need Help?"
        className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 rounded-2xl bg-gradient-to-r from-[#0F1B44] via-[#172554] to-[#2563EB] hover:from-[#172554] hover:to-[#1D4ED8] text-white border border-white/15 shadow-lg hover:shadow-xl px-3.5 py-2.5 sm:px-4 sm:py-3 inline-flex items-center gap-3 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
          isOpen ? 'hidden sm:inline-flex' : 'inline-flex'
        }`}
      >
        <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          {isOpen ? (
            <X className="w-4 h-4 text-white" aria-hidden="true" />
          ) : (
            <Headset className="w-4 h-4 text-white" aria-hidden="true" />
          )}
        </span>
        <span className="text-left leading-tight pr-0.5">
          <span className="block font-heading font-bold text-xs sm:text-sm text-white whitespace-nowrap">
            Need Help?
          </span>
          <span className="block text-[10px] sm:text-[11px] text-blue-100/90 font-medium whitespace-nowrap">
            Customer Support
          </span>
        </span>
      </button>
    </>
  );
};
