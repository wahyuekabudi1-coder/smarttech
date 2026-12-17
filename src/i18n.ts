import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Language = 'id' | 'en';

export const LANGUAGE_STORAGE_KEY = 'smarttech_language';

export function getStoredLanguage(): Language {
  if (typeof window === 'undefined') return 'id';
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved === 'id' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage access restrictions (e.g. sandboxed iframe / private mode)
  }
  return 'id';
}

export function persistLanguage(lang: Language): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
  }
}

const idTranslations = {
  // Navigation
  nav_home: 'Beranda',
  nav_about: 'Tentang Kami',
  nav_services: 'Layanan',
  nav_portfolio: 'Portofolio',
  nav_demos: 'Demo Website & Aplikasi',
  nav_process: 'Alur Kerja',
  nav_pricing: 'Harga',
  nav_faq: 'FAQ',
  nav_contact: 'Hubungi Kami',
  nav_consultation: 'Konsultasi',
  nav_privacy: 'Kebijakan Privasi',
  btn_portal: 'Portal Klien',
  btn_cta: 'Mulai Konsultasi',

  // Hero
  hero_badge: 'Solusi Digital & Software Development Indonesia',
  hero_title: 'Website & Sistem Digital yang Siap Mendukung Pertumbuhan Bisnis',
  hero_subtitle:
    'Dari company profile profesional, toko online e-commerce, sistem booking, aplikasi mobile, hingga custom web application yang dirancang sesuai alur operasional perusahaan Anda.',
  hero_cta_primary: 'Mulai Konsultasi',
  hero_cta_secondary: 'Lihat Demo Website',
  hero_cta_pricing: 'Lihat Harga Paket',

  // Services
  services_tag: 'Layanan Kami',
  services_title: 'Solusi Digital Terstruktur untuk Bisnis',
  services_subtitle:
    'Fokus pada sistem yang praktis digunakan tim internal, siap menerima transaksi pelanggan, dan mudah dikembangkan di masa depan.',
  service_detail: 'Pelajari Selengkapnya',

  // Portfolio
  portfolio_tag: 'Portofolio & Studi Kasus',
  portfolio_title: 'Sistem yang Dirancang untuk Kinerja & Skalabilitas',
  portfolio_subtitle:
    'Ragam arsitektur website, aplikasi bisnis, dan sistem transaksi lintas industri yang kami kembangkan.',
  portfolio_btn: 'Lihat Detail Arsitektur',

  // Process
  process_tag: 'Alur Kerja',
  process_title: 'Tahapan Kerja yang Jelas & Terukur',
  process_subtitle:
    'Dari analisis kebutuhan hingga peluncuran dan pendampingan teknis, setiap milestone disepakati secara transparan.',

  // Pricing
  pricing_tag: 'Investasi Transparan',
  pricing_title: 'Paket Pengembangan Website & Sistem Digital',
  pricing_subtitle:
    'Pilih paket sesuai kebutuhan bisnis Anda dengan rincian ruang lingkup, estimasi waktu, dan deliverables yang jelas.',
  pricing_popular: 'PALING POPULER',
  pricing_cta: 'Pilih Paket',
  pricing_custom_cta: 'Diskusikan Proyek Custom',

  // Contact / Consultation
  contact_tag: 'Konsultasi Proyek',
  contact_title: 'Mari Diskusikan Proyek Anda',
  contact_subtitle:
    'Ceritakan kebutuhan bisnis dan solusi digital yang sedang Anda cari. Tim kami akan meninjau kebutuhan Anda dan segera menghubungi kembali.',
  contact_submit: 'Kirim Permintaan Konsultasi',
  contact_submitting: 'Mengirim...',
  contact_success_title: 'Permintaan Konsultasi Diterima',
  contact_success_desc:
    'Terima kasih. Tim konsultan kami telah menerima pesan Anda dan akan menghubungi Anda kembali dalam 1 hari kerja.',
  contact_another: 'Kirim Permintaan Lain',

  // Form Labels
  form_name: 'Nama Lengkap',
  form_company: 'Nama Perusahaan / Usaha',
  form_email: 'Alamat Email',
  form_whatsapp: 'Nomor WhatsApp / Telepon',
  form_service: 'Layanan yang Dibutuhkan',
  form_budget: 'Estimasi Anggaran',
  form_timeline: 'Target Waktu Peluncuran',
  form_message: 'Ceritakan Kebutuhan Proyek Anda',
  form_submit: 'Kirim',
  form_cancel: 'Batal',
  form_save: 'Simpan Perubahan',
  form_close: 'Tutup',
  form_back: 'Kembali',
  form_next: 'Lanjutkan',
  form_previous: 'Sebelumnya',
  form_search: 'Cari...',
  form_filter: 'Filter',
  form_reset: 'Atur Ulang',
  form_refresh: 'Muat Ulang',
  form_export: 'Ekspor',
  form_download: 'Unduh',
  form_delete: 'Hapus',
  form_edit: 'Ubah',
  form_create: 'Buat Baru',
  form_view: 'Lihat Detail',
  form_approve: 'Setujui',
  form_reject: 'Tolak',
  form_confirm: 'Konfirmasi',
  form_copy: 'Salin',
  form_copied: 'Berhasil disalin',
  form_optional: 'Opsional',
  form_required: 'Wajib diisi',

  // Common States
  state_loading: 'Memuat...',
  state_processing: 'Memproses...',
  state_saving: 'Menyimpan...',
  state_no_data: 'Belum Ada Data',
  state_empty_search: 'Tidak ada data yang cocok dengan pencarian Anda.',
  state_error_generic: 'Terjadi kesalahan. Silakan coba lagi.',
  state_error_network: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
  state_success_saved: 'Perubahan berhasil disimpan.',

  // Support & Portals
  support_title: 'Layanan Bantuan Pelanggan',
  support_need_help: 'Butuh Bantuan?',
  portal_client_title: 'Portal Klien',
  portal_admin_title: 'Portal Admin',
  portal_marketing_title: 'Portal Marketing',
  portal_overview: 'Ringkasan Proyek',
  portal_settings: 'Pengaturan Akun',
  portal_sign_in: 'Masuk',
  portal_sign_out: 'Keluar',

  // Footer
  footer_desc:
    'Partner teknologi dan solusi digital di Indonesia untuk pengembangan website profesional, aplikasi mobile Android & iOS, custom software, dan digital marketing terukur.',
  footer_rights: 'Hak cipta dilindungi.',
} as const;

export type TranslationKey = keyof typeof idTranslations;

const enTranslations: Record<TranslationKey, string> = {
  // Navigation
  nav_home: 'Home',
  nav_about: 'About Us',
  nav_services: 'Services',
  nav_portfolio: 'Portfolio',
  nav_demos: 'Website & App Demos',
  nav_process: 'Our Process',
  nav_pricing: 'Pricing',
  nav_faq: 'FAQ',
  nav_contact: 'Contact Us',
  nav_consultation: 'Consultation',
  nav_privacy: 'Privacy Policy',
  btn_portal: 'Client Portal',
  btn_cta: 'Start Consultation',

  // Hero
  hero_badge: 'Digital Solutions & Software Development Indonesia',
  hero_title: 'Websites & Digital Systems Built for Sustainable Business Growth',
  hero_subtitle:
    'From corporate company profiles, e-commerce platforms, and booking systems to mobile applications and custom web software tailored to your operational workflows.',
  hero_cta_primary: 'Start Consultation',
  hero_cta_secondary: 'Explore Website Demos',
  hero_cta_pricing: 'View Pricing Packages',

  // Services
  services_tag: 'Our Services',
  services_title: 'Structured Digital Solutions for Modern Businesses',
  services_subtitle:
    'Focused on practical systems for internal teams, reliable customer transactions, and long-term technical scalability.',
  service_detail: 'Learn More',

  // Portfolio
  portfolio_tag: 'Portfolio & Case Studies',
  portfolio_title: 'Systems Engineered for Performance & Scalability',
  portfolio_subtitle:
    'Selected web platforms, enterprise applications, and transaction architectures delivered across industries.',
  portfolio_btn: 'View Architecture Details',

  // Process
  process_tag: 'Our Process',
  process_title: 'A Clear & Structured Delivery Workflow',
  process_subtitle:
    'From requirement analysis to production launch and post-release support, every milestone is defined transparently.',

  // Pricing
  pricing_tag: 'Transparent Investment',
  pricing_title: 'Website & Digital System Development Packages',
  pricing_subtitle:
    'Choose a package aligned with your business goals, complete with clear scope, timeline, and deliverables.',
  pricing_popular: 'MOST POPULAR',
  pricing_cta: 'Choose Package',
  pricing_custom_cta: 'Discuss Custom Project',

  // Contact / Consultation
  contact_tag: 'Project Consultation',
  contact_title: "Let's Discuss Your Project",
  contact_subtitle:
    "Tell us about your business needs and the digital solution you're looking for. Our team will review your requirements and get back to you.",
  contact_submit: 'Submit Consultation Request',
  contact_submitting: 'Submitting...',
  contact_success_title: 'Consultation Request Received',
  contact_success_desc:
    'Thank you. Our consulting team has received your inquiry and will follow up within 1 business day.',
  contact_another: 'Submit Another Request',

  // Form Labels
  form_name: 'Full Name',
  form_company: 'Company / Business Name',
  form_email: 'Email Address',
  form_whatsapp: 'WhatsApp / Phone Number',
  form_service: 'Service Needed',
  form_budget: 'Estimated Budget',
  form_timeline: 'Target Launch Timeline',
  form_message: 'Tell Us About Your Project',
  form_submit: 'Submit',
  form_cancel: 'Cancel',
  form_save: 'Save Changes',
  form_close: 'Close',
  form_back: 'Back',
  form_next: 'Next',
  form_previous: 'Previous',
  form_search: 'Search...',
  form_filter: 'Filter',
  form_reset: 'Reset',
  form_refresh: 'Refresh',
  form_export: 'Export',
  form_download: 'Download',
  form_delete: 'Delete',
  form_edit: 'Edit',
  form_create: 'Create New',
  form_view: 'View Details',
  form_approve: 'Approve',
  form_reject: 'Reject',
  form_confirm: 'Confirm',
  form_copy: 'Copy',
  form_copied: 'Copied successfully',
  form_optional: 'Optional',
  form_required: 'Required',

  // Common States
  state_loading: 'Loading...',
  state_processing: 'Processing...',
  state_saving: 'Saving...',
  state_no_data: 'No Data Available',
  state_empty_search: 'No records match your search criteria.',
  state_error_generic: 'Something went wrong. Please try again.',
  state_error_network: 'Unable to connect to the server. Please check your internet connection.',
  state_success_saved: 'Changes saved successfully.',

  // Support & Portals
  support_title: 'Customer Support',
  support_need_help: 'Need Help?',
  portal_client_title: 'Client Portal',
  portal_admin_title: 'Admin Portal',
  portal_marketing_title: 'Marketing Portal',
  portal_overview: 'Project Overview',
  portal_settings: 'Account Settings',
  portal_sign_in: 'Sign In',
  portal_sign_out: 'Sign Out',

  // Footer
  footer_desc:
    'Technology and digital solutions partner in Indonesia for professional websites, custom Android & iOS mobile applications, software development, and measurable digital marketing.',
  footer_rights: 'All rights reserved.',
};

export const translations: Record<Language, Record<TranslationKey, string>> = {
  id: idTranslations,
  en: enTranslations,
};

export function biText(lang: Language, idText: string, enText: string): string {
  return lang === 'id' ? idText : enText;
}

const STATUS_MAP: Record<string, { id: string; en: string }> = {
  new: { id: 'Baru', en: 'New' },
  contacted: { id: 'Sudah Dihubungi', en: 'Contacted' },
  qualified: { id: 'Terkualifikasi', en: 'Qualified' },
  'proposal sent': { id: 'Proposal Terkirim', en: 'Proposal Sent' },
  proposal_sent: { id: 'Proposal Terkirim', en: 'Proposal Sent' },
  negotiation: { id: 'Negosiasi', en: 'Negotiation' },
  won: { id: 'Menang / Deal', en: 'Won' },
  converted: { id: 'Terkonversi', en: 'Converted' },
  lost: { id: 'Tidak Lanjut', en: 'Lost' },
  archived: { id: 'Diarsipkan', en: 'Archived' },
  pending: { id: 'Menunggu', en: 'Pending' },
  pending_approval: { id: 'Menunggu Persetujuan', en: 'Pending Approval' },
  'pending approval': { id: 'Menunggu Persetujuan', en: 'Pending Approval' },
  approved: { id: 'Disetujui', en: 'Approved' },
  rejected: { id: 'Ditolak', en: 'Rejected' },
  revoked: { id: 'Dicabut', en: 'Revoked' },
  expired: { id: 'Kedaluwarsa', en: 'Expired' },
  active: { id: 'Aktif', en: 'Active' },
  inactive: { id: 'Nonaktif', en: 'Inactive' },
  suspended: { id: 'Ditangguhkan', en: 'Suspended' },
  draft: { id: 'Draf', en: 'Draft' },
  sent: { id: 'Terkirim', en: 'Sent' },
  accepted: { id: 'Disetujui', en: 'Accepted' },
  declined: { id: 'Ditolak', en: 'Declined' },
  unpaid: { id: 'Belum Dibayar', en: 'Unpaid' },
  paid: { id: 'Lunas', en: 'Paid' },
  overdue: { id: 'Jatuh Tempo', en: 'Overdue' },
  partial: { id: 'Sebagian', en: 'Partial' },
  cancelled: { id: 'Dibatalkan', en: 'Cancelled' },
  canceled: { id: 'Dibatalkan', en: 'Cancelled' },
  planning: { id: 'Perencanaan', en: 'Planning' },
  'in progress': { id: 'Sedang Berjalan', en: 'In Progress' },
  in_progress: { id: 'Sedang Berjalan', en: 'In Progress' },
  review: { id: 'Peninjauan', en: 'Review' },
  completed: { id: 'Selesai', en: 'Completed' },
  done: { id: 'Selesai', en: 'Done' },
  'on hold': { id: 'Ditunda', en: 'On Hold' },
  on_hold: { id: 'Ditunda', en: 'On Hold' },
  open: { id: 'Terbuka', en: 'Open' },
  waiting_client: { id: 'Menunggu Klien', en: 'Waiting for Client' },
  'waiting client': { id: 'Menunggu Klien', en: 'Waiting for Client' },
  resolved: { id: 'Terselesaikan', en: 'Resolved' },
  closed: { id: 'Ditutup', en: 'Closed' },
  scheduled: { id: 'Terjadwal', en: 'Scheduled' },
  queued: { id: 'Dalam Antrean', en: 'Queued' },
  processing: { id: 'Diproses', en: 'Processing' },
  healthy: { id: 'Sehat', en: 'Healthy' },
  ok: { id: 'Normal', en: 'Healthy' },
  degraded: { id: 'Menurun', en: 'Degraded' },
  warning: { id: 'Peringatan', en: 'Warning' },
  critical: { id: 'Kritis', en: 'Critical' },
  error: { id: 'Bermasalah', en: 'Error' },
  unread: { id: 'Belum Dibaca', en: 'Unread' },
  read: { id: 'Sudah Dibaca', en: 'Read' },
  aktif: { id: 'Aktif', en: 'Active' },
  nonaktif: { id: 'Nonaktif', en: 'Inactive' },
  selesai: { id: 'Selesai', en: 'Completed' },
  lunas: { id: 'Lunas', en: 'Paid' },
};

export function translateStatus(status: string | undefined | null, lang: Language): string {
  if (!status) return '-';
  const key = status.trim().toLowerCase();
  const mapped = STATUS_MAP[key];
  if (mapped) return mapped[lang];
  return status;
}

const PRIORITY_MAP: Record<string, { id: string; en: string }> = {
  low: { id: 'Rendah', en: 'Low' },
  normal: { id: 'Normal', en: 'Normal' },
  medium: { id: 'Sedang', en: 'Medium' },
  high: { id: 'Tinggi', en: 'High' },
  urgent: { id: 'Mendesak', en: 'Urgent' },
  critical: { id: 'Kritis', en: 'Critical' },
};

export function translatePriority(priority: string | undefined | null, lang: Language): string {
  if (!priority) return '-';
  const key = priority.trim().toLowerCase();
  const mapped = PRIORITY_MAP[key];
  if (mapped) return mapped[lang];
  return priority;
}

const ROLE_MAP: Record<string, { id: string; en: string }> = {
  super_admin: { id: 'Super Admin', en: 'Super Admin' },
  'super admin': { id: 'Super Admin', en: 'Super Admin' },
  admin: { id: 'Administrator', en: 'Administrator' },
  manager: { id: 'Manajer', en: 'Manager' },
  project_manager: { id: 'Manajer Proyek', en: 'Project Manager' },
  'project manager': { id: 'Manajer Proyek', en: 'Project Manager' },
  sales: { id: 'Tim Penjualan', en: 'Sales' },
  finance: { id: 'Keuangan', en: 'Finance' },
  support: { id: 'Layanan Bantuan', en: 'Customer Support' },
  marketing: { id: 'Pemasaran', en: 'Marketing' },
  developer: { id: 'Pengembang', en: 'Developer' },
  designer: { id: 'Desainer UI/UX', en: 'UI/UX Designer' },
  staff: { id: 'Staf Operasional', en: 'Operations Staff' },
  viewer: { id: 'Pengamat', en: 'Viewer' },
  client: { id: 'Klien', en: 'Client' },
};

export function translateRole(role: string | undefined | null, lang: Language): string {
  if (!role) return '-';
  const key = role.trim().toLowerCase();
  const mapped = ROLE_MAP[key];
  if (mapped) return mapped[lang];
  return role;
}

export function formatLocalizedDate(
  dateInput: string | number | Date | undefined | null,
  lang: Language,
  options?: Intl.DateTimeFormatOptions | boolean
): string {
  if (!dateInput) return '-';
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  const locale = lang === 'id' ? 'id-ID' : 'en-US';
  if (options === true) {
    return date.toLocaleString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return date.toLocaleDateString(
    locale,
    typeof options === 'object' && options
      ? options
      : { day: 'numeric', month: 'short', year: 'numeric' }
  );
}

export function formatLocalizedCurrency(amount: number, lang: Language): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat(lang === 'id' ? 'id-ID' : 'en-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export interface LanguageContextValue {
  lang: Language;
  currentLang: Language;
  isId: boolean;
  isEn: boolean;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: Record<TranslationKey, string>;
  bi: (idText: string, enText: string) => string;
  translateStatus: (status: string | undefined | null) => string;
  translatePriority: (priority: string | undefined | null) => string;
  translateRole: (role: string | undefined | null) => string;
  formatDate: (
    dateInput: string | number | Date | undefined | null,
    options?: Intl.DateTimeFormatOptions | boolean
  ) => string;
  formatCurrency: (amount: number) => string;
}

const defaultContextValue: LanguageContextValue = {
  lang: 'id',
  currentLang: 'id',
  isId: true,
  isEn: false,
  setLang: () => {},
  toggleLang: () => {},
  t: translations.id,
  bi: (idText) => idText,
  translateStatus: (s) => translateStatus(s, 'id'),
  translatePriority: (p) => translatePriority(p, 'id'),
  translateRole: (r) => translateRole(r, 'id'),
  formatDate: (d, o) => formatLocalizedDate(d, 'id', o),
  formatCurrency: (a) => formatLocalizedCurrency(a, 'id'),
};

const LanguageContext = createContext<LanguageContextValue>(defaultContextValue);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => getStoredLanguage());

  useEffect(() => {
    persistLanguage(lang);
  }, [lang]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === LANGUAGE_STORAGE_KEY && (e.newValue === 'id' || e.newValue === 'en')) {
        setLangState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    persistLanguage(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: Language = prev === 'id' ? 'en' : 'id';
      persistLanguage(next);
      return next;
    });
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      currentLang: lang,
      isId: lang === 'id',
      isEn: lang === 'en',
      setLang,
      toggleLang,
      t: translations[lang],
      bi: (idText: string, enText: string) => (lang === 'id' ? idText : enText),
      translateStatus: (status) => translateStatus(status, lang),
      translatePriority: (priority) => translatePriority(priority, lang),
      translateRole: (role) => translateRole(role, lang),
      formatDate: (dateInput, options) => formatLocalizedDate(dateInput, lang, options),
      formatCurrency: (amount) => formatLocalizedCurrency(amount, lang),
    }),
    [lang, setLang, toggleLang]
  );

  return React.createElement(LanguageContext.Provider, { value }, children);
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
