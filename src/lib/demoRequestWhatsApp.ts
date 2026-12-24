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
 * Builds the dynamic WhatsApp confirmation message strictly from the stored customer name and category label.
 * Never inserts a static/default category name.
 */
export function buildDemoConfirmationWhatsAppMessage(params: {
  fullName: string;
  demoCategoryLabel: string;
  lang?: SupportedWhatsAppLang;
  additionalCategories?: string[];
  requestId?: string;
  demoUrl?: string;
  accessCode?: string;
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
    const codeBlock =
      params.accessCode && params.demoUrl
        ? `\nAccess Code: *${params.accessCode}*\nDemo Link: ${params.demoUrl}\n`
        : '';
    return (
      `Hello ${fullName},\n\n` +
      `Thank you for submitting a demo request for the ${productText} product from Smart Tech Digital Indonesia.\n\n` +
      `Your demo request has been received.${refLine}${codeBlock}\n` +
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
  const codeBlock =
    params.accessCode && params.demoUrl
      ? `\nKode Akses Khusus: *${params.accessCode}*\nLink Demo: ${params.demoUrl}\n`
      : '';

  return (
    `Halo ${fullName},\n\n` +
    `Terima kasih telah mengajukan permintaan demo untuk produk ${productText} dari Smart Tech Digital Indonesia.\n\n` +
    `Permintaan demo Anda telah kami terima.${refLine}${codeBlock}\n` +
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

/**
 * Builds the official Demo Code WhatsApp message using ONLY backend-stored customer & request data.
 * Throws if customer name, demo product name, or access code is missing/placeholder.
 */
export function buildDemoCodeWhatsAppMessage(params: {
  fullName?: string | null;
  demoCategoryLabel?: string | null;
  accessCode?: string | null;
  demoUrl?: string | null;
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
  if (!code || !/^DEMOSDI\d{3}$/.test(code)) {
    throw new Error('Kode demo DEMOSDI### tidak valid atau belum diterbitkan oleh backend.');
  }

  const message =
    params.lang === 'en'
      ? [
          `Hello ${fullName},`,
          '',
          'Thank you for your interest in PT. SmartTech Digital Indonesia services.',
          '',
          `Your demo request for the ${productLabel} product has been approved.`,
          '',
          'Here is your demo access information:',
          '',
          `*Access Code:* ${code}`,
          `*Product:* ${productLabel}`,
          '*Validity:* 7 days from the time the code was issued.',
          '',
          'Please use this code to access and explore our product demo.',
          '',
          'We hope you can get to know the features and solutions we offer.',
          '',
          'If you encounter any issues or have questions, please contact us via this WhatsApp.',
          '',
          'Thank you for your trust.',
          '',
          'PT. SmartTech Digital Indonesia',
          'Technology Solutions for Your Business',
        ].join('\n')
      : [
          `Halo Kak ${fullName},`,
          '',
          'Terima kasih telah tertarik dengan layanan PT. SmartTech Digital Indonesia.',
          '',
          `Permintaan demo untuk produk ${productLabel} telah kami setujui.`,
          '',
          'Berikut informasi akses demo Anda:',
          '',
          `*Kode Akses:* ${code}`,
          `*Produk:* ${productLabel}`,
          '*Masa Berlaku:* 7 hari sejak kode diterbitkan.',
          '',
          'Silakan gunakan kode tersebut untuk mengakses dan mencoba demo produk kami.',
          '',
          'Kami berharap Anda dapat mengenal lebih jauh fitur dan solusi yang kami tawarkan.',
          '',
          'Apabila mengalami kendala atau memiliki pertanyaan, silakan hubungi kami melalui WhatsApp ini.',
          '',
          'Terima kasih atas kepercayaan Anda.',
          '',
          'PT. SmartTech Digital Indonesia',
          'Technology Solutions for Your Business',
        ].join('\n');

  if (
    message.includes('[Nama Pelanggan]') ||
    message.includes('[Nama Kategori Demo]') ||
    message.includes('[KODE DEMO]')
  ) {
    throw new Error('Template WhatsApp memiliki variabel kosong yang belum terisi.');
  }

  return message;
}

