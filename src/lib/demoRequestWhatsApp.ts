import type { Lead } from '../types.ts';
import { getDemoCategoryForSlug, getDemoCategoryOptionByKey } from './demoCategoryMap.ts';

export type SupportedWhatsAppLang = 'id' | 'en';

export interface ResolvedDemoCategory {
  valid: boolean;
  isDemoRequest: boolean;
  categoryLabel: string;
  demoSlug?: string;
  demoId?: string;
  sourceField:
    | 'demoName'
    | 'demoAccessHistory'
    | 'demoSlug'
    | 'interestSource'
    | 'serviceInterest'
    | 'missing';
  allRequestedDemos: Array<{
    registrationId?: string;
    demoId?: string;
    demoSlug?: string;
    demoName: string;
    registeredAt?: string;
  }>;
  reason?: string;
}

export interface WhatsAppValidationResult {
  valid: boolean;
  waUrl: string;
  normalizedPhone: string;
  error?: string;
}

const INVALID_PLACEHOLDER_VALUES = new Set([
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
  'solusi digital smart tech',
  'smart tech digital solutions',
]);

function isMeaningfulLabel(value?: string | null): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 2) return false;
  return !INVALID_PLACEHOLDER_VALUES.has(trimmed.toLowerCase());
}

/**
 * Checks whether a lead originated from a Demo Request / Private Demo Registration flow.
 */
export function isDemoRequestLead(lead: Partial<Lead>): boolean {
  if (!lead) return false;
  if (lead.formType === 'private_demo_registration' || lead.formType === 'demo_request') {
    return true;
  }
  if (
    lead.source === 'Website Demo Registration' ||
    lead.source === 'Website Demo Request' ||
    lead.source === 'Demo Showcase'
  ) {
    return true;
  }
  if (typeof lead.requestType === 'string' && /pengajuan demo|minta demo|request demo/i.test(lead.requestType)) {
    return true;
  }
  if (isMeaningfulLabel(lead.demoName) || isMeaningfulLabel(lead.demoSlug) || isMeaningfulLabel(lead.demoId)) {
    return true;
  }
  if (Array.isArray(lead.demoAccessHistory) && lead.demoAccessHistory.length > 0) {
    return true;
  }
  return false;
}

/**
 * Parses an interestSource string written by registerDemoAccess:
 * e.g. "DEMO001: Fashion Rental & Boutique (fashion-boutique)"
 */
function parseStructuredInterestSource(raw?: string | null): {
  demoId?: string;
  demoName?: string;
  demoSlug?: string;
} | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(/^(DEMO\d+)\s*:\s*(.+?)\s*\(([a-z0-9-]+)\)\s*$/i);
  if (match) {
    return {
      demoId: match[1].toUpperCase(),
      demoName: match[2].trim(),
      demoSlug: match[3].toLowerCase(),
    };
  }
  return null;
}

/**
 * Resolves the authoritative product/category label strictly from the stored Request Demo / Lead record.
 * NEVER uses a static default category or unrelated template product name.
 */
export function resolveLeadDemoCategory(lead: Partial<Lead>): ResolvedDemoCategory {
  const isDemo = isDemoRequestLead(lead);

  // Collect all unique requested demos from history (newest first) without mutating source
  const seenKeys = new Set<string>();
  const allRequestedDemos: ResolvedDemoCategory['allRequestedDemos'] = [];

  if (Array.isArray(lead.demoAccessHistory)) {
    const sorted = [...lead.demoAccessHistory].sort((a, b) => {
      const ta = new Date(a?.registeredAt || 0).getTime();
      const tb = new Date(b?.registeredAt || 0).getTime();
      return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
    });
    for (const h of sorted) {
      const name = isMeaningfulLabel(h?.demoName) ? h.demoName.trim() : '';
      const slug = isMeaningfulLabel(h?.demoSlug) ? h.demoSlug.trim().toLowerCase() : '';
      if (!name && !slug) continue;
      const key = `${slug || name.toLowerCase()}::${h.registrationId || ''}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      const opt = slug ? getDemoCategoryForSlug(slug) : undefined;
      allRequestedDemos.push({
        registrationId: h.registrationId,
        demoId: h.demoId,
        demoSlug: slug || undefined,
        demoName: name || opt?.labelId || slug,
        registeredAt: h.registeredAt,
      });
    }
  }

  // 1. Authoritative stored demoName directly on the lead record
  if (isMeaningfulLabel(lead.demoName)) {
    const cleanName = lead.demoName.trim();
    const cleanSlug = isMeaningfulLabel(lead.demoSlug) ? lead.demoSlug.trim().toLowerCase() : undefined;
    // Prevent swapped label/slug (if demoName happens to equal raw slug, prefer canonical option label when available)
    let resolvedLabel = cleanName;
    if (cleanSlug && cleanName.toLowerCase() === cleanSlug) {
      const opt = getDemoCategoryForSlug(cleanSlug) || getDemoCategoryOptionByKey(cleanSlug);
      if (opt) resolvedLabel = opt.labelId;
    }
    return {
      valid: true,
      isDemoRequest: isDemo,
      categoryLabel: resolvedLabel,
      demoSlug: cleanSlug,
      demoId: isMeaningfulLabel(lead.demoId) ? lead.demoId.trim() : undefined,
      sourceField: 'demoName',
      allRequestedDemos:
        allRequestedDemos.length > 0
          ? allRequestedDemos
          : [
              {
                demoId: lead.demoId,
                demoSlug: cleanSlug,
                demoName: resolvedLabel,
              },
            ],
    };
  }

  // 2. Most recent entry in demoAccessHistory
  if (allRequestedDemos.length > 0 && isMeaningfulLabel(allRequestedDemos[0].demoName)) {
    const latest = allRequestedDemos[0];
    return {
      valid: true,
      isDemoRequest: true,
      categoryLabel: latest.demoName,
      demoSlug: latest.demoSlug,
      demoId: latest.demoId,
      sourceField: 'demoAccessHistory',
      allRequestedDemos,
    };
  }

  // 3. Canonical lookup from stored demoSlug
  if (isMeaningfulLabel(lead.demoSlug)) {
    const slug = lead.demoSlug.trim().toLowerCase();
    const opt = getDemoCategoryForSlug(slug) || getDemoCategoryOptionByKey(slug);
    if (opt) {
      return {
        valid: true,
        isDemoRequest: true,
        categoryLabel: opt.labelId,
        demoSlug: slug,
        demoId: isMeaningfulLabel(lead.demoId) ? lead.demoId.trim() : undefined,
        sourceField: 'demoSlug',
        allRequestedDemos,
      };
    }
    return {
      valid: false,
      isDemoRequest: true,
      categoryLabel: '',
      demoSlug: slug,
      demoId: isMeaningfulLabel(lead.demoId) ? lead.demoId.trim() : undefined,
      sourceField: 'missing',
      allRequestedDemos,
      reason: `Slug demo "${slug}" tidak dikenali dalam katalog kategori.`,
    };
  }

  // 4. Structured interestSource written by registerDemoAccess ("DEMO001: <Name> (<slug>)")
  const parsedInterest = parseStructuredInterestSource(lead.interestSource);
  if (parsedInterest && isMeaningfulLabel(parsedInterest.demoName)) {
    return {
      valid: true,
      isDemoRequest: true,
      categoryLabel: parsedInterest.demoName,
      demoSlug: parsedInterest.demoSlug,
      demoId: parsedInterest.demoId,
      sourceField: 'interestSource',
      allRequestedDemos,
    };
  }

  // 5. If this is a Demo Request WITHOUT a valid stored demo category -> DO NOT GUESS!
  if (isDemo) {
    return {
      valid: false,
      isDemoRequest: true,
      categoryLabel: '',
      sourceField: 'missing',
      allRequestedDemos,
      reason:
        'Kategori demo belum tercatat atau tidak valid pada data permintaan customer ini. Mohon periksa atau perbarui kategori demo sebelum mengirim WhatsApp.',
    };
  }

  // 6. Non-demo inquiry lead (Consultation / Contact / Pricing) -> use stored serviceInterest
  if (isMeaningfulLabel(lead.serviceInterest)) {
    return {
      valid: true,
      isDemoRequest: false,
      categoryLabel: lead.serviceInterest.trim(),
      sourceField: 'serviceInterest',
      allRequestedDemos,
    };
  }

  return {
    valid: false,
    isDemoRequest: false,
    categoryLabel: '',
    sourceField: 'missing',
    allRequestedDemos,
    reason: 'Layanan atau kategori produk yang diminati belum tercatat pada lead ini.',
  };
}

/**
 * Normalizes an Indonesian/international phone number to digits-only for wa.me links.
 */
export function normalizeWhatsAppPhone(rawPhone?: string | null): string {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return digits;
}

/**
 * Checks whether a raw phone string represents a valid WhatsApp number (8-15 digits after normalization).
 */
export function isValidWhatsAppPhone(rawPhone?: string | null): boolean {
  const normalized = normalizeWhatsAppPhone(rawPhone);
  return normalized.length >= 8 && normalized.length <= 15;
}

/**
 * Builds the INITIAL RECEIPT WhatsApp message (penerimaan Request Demo).
 * STRICTLY NOT an approval message and NEVER claims a demo code has been issued.
 * For approved demos with a generated DEMOSDI### code, ALWAYS use buildDemoCodeWhatsAppMessage().
 */
export function buildDemoConfirmationWhatsAppMessage(params: {
  fullName: string;
  demoCategoryLabel: string;
  lang?: SupportedWhatsAppLang;
  additionalCategories?: string[];
  requestId?: string;
}): string {
  const fullName = String(params.fullName || '').trim();
  const category = String(params.demoCategoryLabel || '').trim();

  if (!fullName) {
    throw new Error('Nama customer wajib tersedia untuk membuat pesan WhatsApp.');
  }
  if (!isMeaningfulLabel(category)) {
    throw new Error('Kategori demo wajib valid untuk membuat pesan WhatsApp.');
  }

  const extras = (params.additionalCategories || [])
    .map((c) => c.trim())
    .filter((c) => isMeaningfulLabel(c) && c.toLowerCase() !== category.toLowerCase());
  const uniqueExtras = Array.from(new Set(extras));

  const lang = params.lang || 'id';

  if (lang === 'en') {
    const productText =
      uniqueExtras.length > 0
        ? `*[${category}, ${uniqueExtras.join(', ')}]*`
        : `*${category}*`;
    const refLine = params.requestId ? `\nRequest ID: ${params.requestId}\n` : '';
    return (
      `Hello ${fullName},\n\n` +
      `Thank you for submitting a demo request for the ${productText} product from Smart Tech Digital Indonesia.\n\n` +
      `Your demo request has been received.${refLine}\n` +
      `Our team will assist you with the demo access process and provide further information shortly.\n\n` +
      `Thank you for your interest.\n\n` +
      `*Smart Tech Digital Indonesia*`
    );
  }

  const productText =
    uniqueExtras.length > 0
      ? `*${category}* (serta permintaan lainnya: ${uniqueExtras.join(', ')})`
      : `*${category}*`;
  const refLine = params.requestId ? `\nID Permintaan: ${params.requestId}\n` : '';

  return (
    `Halo ${fullName},\n\n` +
    `Terima kasih telah mengajukan permintaan demo untuk produk ${productText} dari Smart Tech Digital Indonesia.\n\n` +
    `Permintaan demo Anda telah kami terima.${refLine}\n` +
    `Tim kami akan membantu proses akses demo dan memberikan informasi selanjutnya.\n\n` +
    `Terima kasih atas ketertarikan Anda.\n\n` +
    `*Smart Tech Digital Indonesia*`
  );
}

/**
 * Validates customer name, WhatsApp number, and demo category BEFORE building a wa.me deep link.
 * Never returns a link when category or phone is missing/invalid.
 */
export function buildValidatedWhatsAppUrl(params: {
  whatsapp?: string | null;
  fullName?: string | null;
  demoCategoryLabel?: string | null;
  message: string;
  requireCategory?: boolean;
}): WhatsAppValidationResult {
  const fullName = String(params.fullName || '').trim();
  const normalizedPhone = normalizeWhatsAppPhone(params.whatsapp);
  const category = String(params.demoCategoryLabel || '').trim();
  const message = String(params.message || '').trim();

  if (!fullName) {
    return {
      valid: false,
      waUrl: '',
      normalizedPhone,
      error: 'Nama customer tidak tersedia pada data lead ini.',
    };
  }

  if (!isValidWhatsAppPhone(params.whatsapp)) {
    return {
      valid: false,
      waUrl: '',
      normalizedPhone,
      error: 'Nomor WhatsApp tidak valid atau belum lengkap (harus 8–15 digit).',
    };
  }

  if (params.requireCategory !== false && !isMeaningfulLabel(category)) {
    return {
      valid: false,
      waUrl: '',
      normalizedPhone,
      error:
        'Kategori demo tidak ditemukan atau tidak valid. Sistem mencegah pengiriman pesan WhatsApp dengan kategori tebakan.',
    };
  }

  if (!message) {
    return {
      valid: false,
      waUrl: '',
      normalizedPhone,
      error: 'Isi pesan WhatsApp tidak boleh kosong.',
    };
  }

  return {
    valid: true,
    waUrl: `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`,
    normalizedPhone,
  };
}

const SMARTTECH_MAIN_HOST_REGEX = /(^|\.)(smarttech\.id|smarttechindo\.com)$/i;
const PLATFORM_HOST_REGEX = /(^localhost$|^127\.0\.0\.1$|\.(run\.app|vercel\.app|localhost)$)/i;
const NON_PRODUCT_PATHS = new Set(['', '/', '/index.html', '/home', '/demos', '/demo-access']);

export interface DemoProductUrlValidationResult {
  valid: boolean;
  url: string;
  error?: string;
}

/**
 * Validates that a WhatsApp confirmation "Halaman Akses" URL points to a real,
 * configured demo product page — NEVER the SmartTech main homepage, catalog, or generic portal.
 */
export function validateDemoProductAccessUrl(
  rawUrl?: string | null,
  options?: { appOrigin?: string | null }
): DemoProductUrlValidationResult {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      url: '',
      error:
        'URL demo produk belum dikonfigurasi di database. Pesan WhatsApp tidak dibuat agar tidak mengirim tautan yang salah.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      url: '',
      error:
        'URL demo produk tidak valid (harus berupa URL lengkap http/https). Pesan WhatsApp diblokir.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      url: '',
      error:
        'Protokol URL demo produk tidak diizinkan (hanya http/https). Pesan WhatsApp diblokir.',
    };
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const hostname = parsed.hostname.toLowerCase();
  let matchesAppOrigin = false;
  if (options?.appOrigin) {
    try {
      const appUrl = new URL(String(options.appOrigin).trim());
      matchesAppOrigin = parsed.host.toLowerCase() === appUrl.host.toLowerCase();
    } catch {
      matchesAppOrigin = false;
    }
  }

  const isMainOrAppHost =
    SMARTTECH_MAIN_HOST_REGEX.test(hostname) ||
    PLATFORM_HOST_REGEX.test(hostname) ||
    matchesAppOrigin;

  if (isMainOrAppHost && NON_PRODUCT_PATHS.has(normalizedPath)) {
    return {
      valid: false,
      url: '',
      error:
        'URL demo produk tidak boleh mengarah ke homepage utama SmartTech atau halaman umum. Konfigurasikan URL demo spesifik produk di Manajemen Demo.',
    };
  }

  if (
    isMainOrAppHost &&
    /^#(inspirasi|katalog|home|top)?$/i.test(parsed.hash || '') &&
    normalizedPath === '/'
  ) {
    return {
      valid: false,
      url: '',
      error:
        'URL demo produk tidak boleh mengarah ke homepage utama SmartTech. Konfigurasikan URL demo spesifik produk di Manajemen Demo.',
    };
  }

  // Strip accidental trailing slash only on non-root paths to keep links clean
  const cleanUrl =
    normalizedPath !== '/' && parsed.pathname.endsWith('/') && !parsed.search && !parsed.hash
      ? parsed.toString().replace(/\/+$/, '')
      : parsed.toString();

  return {
    valid: true,
    url: cleanUrl,
  };
}

/**
 * Builds the LOCKED official SmartTech Digital Indonesia WhatsApp approval message.
 * Do NOT modify wording, punctuation, or structure without explicit authorization.
 * All placeholders ([Nama Customer], [Nama Produk Demo], [Kode Demo], URL) are populated dynamically.
 * NEVER falls back to the SmartTech main homepage if the product demo URL is missing or invalid.
 */
export function buildDemoCodeWhatsAppMessage(params: {
  fullName?: string | null;
  demoCategoryLabel?: string | null;
  accessCode?: string | null;
  demoUrl?: string | null;
  websiteUrl?: string | null;
  apkUrl?: string | null;
  appOrigin?: string | null;
  lang?: SupportedWhatsAppLang;
}): string {
  const fullName = String(params.fullName || '').trim();
  const productLabel = String(params.demoCategoryLabel || '').trim();
  const code = String(params.accessCode || '').trim().toUpperCase();

  if (!fullName || INVALID_PLACEHOLDER_VALUES.has(fullName.toLowerCase())) {
    throw new Error('Nama customer wajib tersedia untuk membuat pesan kode demo WhatsApp.');
  }
  if (!isMeaningfulLabel(productLabel)) {
    throw new Error('Kategori produk demo tidak valid. Pesan WhatsApp diblokir.');
  }
  if (!code || !/^(DEMOSDI\d{3,6}|ST-[A-Z0-9-]+)$/.test(code)) {
    throw new Error('Kode demo tidak valid atau belum diterbitkan oleh backend.');
  }

  // Product-specific demo URL takes strict priority; NEVER fall back to SmartTech homepage.
  const candidateUrl = String(params.demoUrl || params.websiteUrl || '').trim();
  const validatedUrl = validateDemoProductAccessUrl(candidateUrl, {
    appOrigin: params.appOrigin,
  });
  if (!validatedUrl.valid) {
    throw new Error(
      validatedUrl.error ||
        'URL demo produk belum tersedia atau tidak valid di database. Pesan WhatsApp diblokir.'
    );
  }
  const accessUrl = validatedUrl.url;

  const rawApkUrl = String(params.apkUrl || '').trim();
  const safeApkLine =
    rawApkUrl && /^https:\/\//i.test(rawApkUrl)
      ? `Download Aplikasi Android: ${rawApkUrl}`
      : rawApkUrl && /^\/downloads\/[a-zA-Z0-9._/-]+$/i.test(rawApkUrl) && params.appOrigin
        ? `Download Aplikasi Android: ${String(params.appOrigin).replace(/\/+$/, '')}${rawApkUrl}`
        : '';

  const message = [
    '*SMARTTECH DIGITAL INDONESIA*',
    '',
    '*PEMBERITAHUAN PERSETUJUAN AKSES DEMO*',
    '',
    `Yth. Bapak/Ibu ${fullName},`,
    '',
    'Terima kasih atas ketertarikan Anda terhadap produk dan solusi digital yang kami kembangkan.',
    '',
    'Menindaklanjuti permohonan akses demo yang telah Anda ajukan, kami informasikan bahwa permohonan akses Anda telah *DISETUJUI*.',
    '',
    'Berikut informasi produk dan akses demo Anda:',
    '',
    '*INFORMASI PRODUK*',
    `Nama Produk: ${productLabel}`,
    '',
    '*INFORMASI AKSES DEMO*',
    `Kode Akses: \`${code}\``,
    `Halaman Akses: ${accessUrl}`,
    ...(safeApkLine ? [safeApkLine] : []),
    '',
    'Untuk menggunakan akses demo, silakan kunjungi halaman website kami dan masukkan kode akses yang telah diberikan pada menu Demo Access.',
    '',
    'Kode akses dapat digunakan berulang kali selama masa berlaku masih aktif.',
    '',
    'Kami berharap kesempatan ini dapat memberikan gambaran mengenai fitur, kapabilitas, serta potensi penerapan solusi teknologi yang kami tawarkan untuk kebutuhan Anda.',
    '',
    'Apabila Anda membutuhkan informasi lebih lanjut atau ingin mendiskusikan kebutuhan pengembangan teknologi dan solusi digital, tim kami siap membantu.',
    '',
    'Terima kasih atas kepercayaan dan ketertarikan Anda.',
    '',
    'Hormat kami,',
    '',
    '*PT. SmartTech Digital Indonesia*',
    '*THE NEXT INTELLIGENCE*',
  ].join('\n');

  if (
    message.includes('[Nama Customer]') ||
    message.includes('[Nama Produk Demo]') ||
    message.includes('[Kode Demo]') ||
    message.includes('[Nama Pelanggan]') ||
    message.includes('[Nama Kategori Demo]') ||
    message.includes('[KODE DEMO]') ||
    message.includes('[NAMA CUSTOMER]')
  ) {
    throw new Error('Template WhatsApp memiliki variabel kosong yang belum terisi.');
  }

  return message;
}

/**
 * Builds the official Sara / Customer Relations follow-up WhatsApp message for
 * active, expiring-soon, or expired demo requests.
 */
export function buildDemoFollowUpWhatsAppMessage(params: {
  fullName?: string | null;
  demoCategoryLabel?: string | null;
  status?: 'active' | 'expiring_soon' | 'expired';
  expiresAtLabel?: string | null;
}): string {
  const fullName = String(params.fullName || '').trim();
  const productLabel = String(params.demoCategoryLabel || '').trim();
  if (!fullName || INVALID_PLACEHOLDER_VALUES.has(fullName.toLowerCase())) {
    throw new Error('Nama customer wajib tersedia untuk membuat pesan follow-up WhatsApp.');
  }
  if (!isMeaningfulLabel(productLabel)) {
    throw new Error('Kategori produk demo tidak valid untuk pesan follow-up.');
  }

  const statusLine =
    params.status === 'expired'
      ? `Sebelumnya Bapak/Ibu telah mencoba demo *${productLabel}* dan masa aktif akses demo tersebut telah berakhir.`
      : params.status === 'expiring_soon'
        ? `Masa aktif akses demo *${productLabel}* Bapak/Ibu akan segera berakhir${params.expiresAtLabel ? ` (${params.expiresAtLabel})` : ''}.`
        : `Kami ingin menindaklanjuti akses demo *${productLabel}* yang telah kami kirimkan sebelumnya.`;

  return [
    `Halo Bapak/Ibu ${fullName},`,
    '',
    statusLine,
    '',
    'Apakah ada fitur yang ingin Bapak/Ibu tanyakan lebih lanjut, atau ingin kami bantu menjadwalkan diskusi kebutuhan bisnis beserta estimasi pengembangannya?',
    '',
    'Silakan membalas pesan ini apabila Bapak/Ibu membutuhkan perpanjangan akses demo atau konsultasi langsung dengan tim kami.',
    '',
    'Salam hangat,',
    'Sara',
    'Customer Relations',
    'PT Smart Tech Digital Indonesia',
  ].join('\n');
}

/**
 * Builds the official Client Portal activation WhatsApp message after Lead-to-Customer conversion.
 */
export function buildPortalActivationWhatsAppMessage(params: {
  fullName?: string | null;
  companyName?: string | null;
  portalAccessCode?: string | null;
  portalUrl?: string | null;
  productName?: string | null;
}): string {
  const fullName = String(params.fullName || '').trim();
  if (!fullName || INVALID_PLACEHOLDER_VALUES.has(fullName.toLowerCase())) {
    throw new Error('Nama customer wajib tersedia untuk pesan aktivasi Client Portal.');
  }
  const code = String(params.portalAccessCode || '').trim();
  const portalUrl = String(params.portalUrl || 'https://www.smarttechindo.com/portal').trim();
  const productLine = params.productName ? `\nLayanan / Produk: ${params.productName}` : '';
  const companyLine = params.companyName ? ` (${params.companyName})` : '';

  return [
    `Halo Bapak/Ibu ${fullName}${companyLine},`,
    '',
    'Selamat datang di PT Smart Tech Digital Indonesia! Akun Client Portal Anda kini sudah aktif.',
    ...(productLine ? [productLine.trim()] : []),
    '',
    'Anda dapat memantau progres proyek, dokumen, invoice, dan komunikasi bersama tim kami melalui Client Portal:',
    `Link Client Portal: ${portalUrl}`,
    ...(code ? [`Kode Akses Portal: ${code}`] : []),
    '',
    'Jika Bapak/Ibu membutuhkan bantuan saat masuk ke Client Portal, silakan membalas pesan ini.',
    '',
    'Salam hangat,',
    'Sara',
    'Customer Relations',
    'PT Smart Tech Digital Indonesia',
  ].join('\n');
}
