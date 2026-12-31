import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import type { DemoAccessCodeStatus, DemoAccessStatus, DemoApprovalStatus } from '../../types';
import { DemoImage } from '../demo/shared/DemoPrimitives';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';
import {
  getStoredReferralAttribution,
  saveReferralAttribution,
} from '../../lib/leadTracking';
import { useLanguage, type Language } from '../../i18n';
import { LanguageSwitcher } from '../common/LanguageSwitcher';

export interface PublicDemoPreview {
  id: string;
  name: string;
  category: string;
  shortDescription: string;
  slug: string;
  aliases?: string[];
  targetRoute: string;
  thumbnail: string;
  thumbnailVariants?: Record<string, string>;
  accentColor?: string;
  active: boolean;
}

interface DemoGrantMetadata {
  requestId: string;
  sessionId?: string;
  approvalStatus?: DemoApprovalStatus;
  codeStatus?: DemoAccessCodeStatus;
  approvedAt?: string;
  codeRedeemedAt?: string;
  demoAccessStartedAt?: string;
  grantedAt?: string;
  expiresAt?: string;
  remainingMs: number;
  accessStatus: DemoAccessStatus;
  durationHours?: number;
  allCategories?: boolean;
  totalAccessCount: number;
  lastAccessedAt?: string;
}

interface DemoRequestStatusInfo {
  requestId: string;
  demoName: string;
  demoSlug: string;
  approvalStatus: DemoApprovalStatus;
  codeStatus?: DemoAccessCodeStatus;
  accessStatus: DemoAccessStatus;
  submittedAt: string;
  approvedAt?: string;
  codeIssuedAt?: string;
  codeExpiresAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  fullName: string;
  businessName: string;
  customerNotificationMessage: string;
  customerNotificationStatus?: 'recorded_in_system' | 'sent' | 'failed';
}

interface ExpiredGrantInfo {
  requestId: string;
  demoName: string;
  demoSlug: string;
  grantedAt?: string;
  expiresAt?: string;
  durationHours?: number;
  allCategories?: boolean;
  fullName: string;
  businessName: string;
}

interface DemoAccessGateProps {
  slugOrAlias: string;
  demoToken: string | null;
  onTokenIssued: (token: string) => void;
  onTokenCleared?: () => void;
  onPrefetchDemo?: (demo: PublicDemoPreview) => void;
  onNavigate: (path: string) => void;
  logoVersion?: number;
  children: (resolvedDemo: PublicDemoPreview) => React.ReactNode;
}

// Strictly non-authoritative metadata cache (public preview metadata only, NEVER used to bypass backend auth).
// Authorization ALWAYS starts in 'verifying' and requires a live backend grant from /verify or /redeem.
const demoPreviewMetadataCache = new Map<string, PublicDemoPreview>();

function clearAllCachedDemoGrants(): void {
  demoPreviewMetadataCache.clear();
}

const SERVICE_OPTIONS = [
  'Website Development',
  'Mobile Application Development',
  'E-Commerce Website',
  'Custom Web Application',
  'Digital Marketing',
  'Other',
] as const;

const BUSINESS_CATEGORIES = [
  'Fashion & Retail',
  'Culinary & Restaurant',
  'Hospitality & Travel',
  'Wedding & Event Organizer',
  'Healthcare & Clinic',
  'Property & Real Estate',
  'Education & Course',
  'Corporate & Consulting',
  'Automotive & Logistics',
  'Beauty, Spa & Wellness',
  'Technology & SaaS',
  'Other',
];

const PENDING_MESSAGE =
  'Your demo access request has been successfully submitted.\n\nOur team will review your request. Once approved, your demo access code will be provided through WhatsApp.';
const PENDING_MESSAGE_EN =
  'Your demo access request has been successfully submitted.\n\nOur team will review your request. Once approved, your demo access code will be provided through WhatsApp.';

const AWAITING_REDEMPTION_MESSAGE =
  'Pengajuan akses demo Anda telah disetujui oleh Smart Tech Digital Indonesia. Masukkan kode akses khusus yang dikirimkan melalui WhatsApp untuk mulai menggunakan demo.';
const AWAITING_REDEMPTION_MESSAGE_EN =
  'Your demo access request has been approved by Smart Tech Digital Indonesia. Enter the private access code sent to your WhatsApp to launch the demo.';

const APPROVED_MESSAGE =
  'Kode berhasil diverifikasi. Masa penggunaan demo berlaku selama maksimal 7 × 24 jam sejak sekarang.';
const APPROVED_MESSAGE_EN =
  'Code verified successfully. Your private demo session is active for up to 7 × 24 hours (168 hours) starting now.';

const REJECTED_MESSAGE =
  'Terima kasih atas ketertarikan Anda terhadap Smart Tech Digital Indonesia. Saat ini pengajuan akses demo Anda belum dapat kami setujui. Silakan hubungi tim kami jika ingin mendapatkan informasi lebih lanjut.';
const REJECTED_MESSAGE_EN =
  'Thank you for your interest in Smart Tech Digital Indonesia. We are unable to approve your demo access request at this time. Please contact our team if you would like more information.';

const DEMO_OPTION_LABELS_ID: Record<string, string> = {
  'Website Development': 'Pengembangan Website',
  'Mobile Application Development': 'Pengembangan Aplikasi Mobile',
  'E-Commerce Website': 'Website E-Commerce',
  'Custom Web Application': 'Aplikasi Web Kustom',
  'Digital Marketing': 'Pemasaran Digital',
  Other: 'Lainnya',
  'Fashion & Retail': 'Fashion & Ritel',
  'Culinary & Restaurant': 'Kuliner & Restoran',
  'Hospitality & Travel': 'Perhotelan & Wisata',
  'Wedding & Event Organizer': 'Pernikahan & Event Organizer',
  'Healthcare & Clinic': 'Kesehatan & Klinik',
  'Property & Real Estate': 'Properti & Real Estat',
  'Education & Course': 'Pendidikan & Kursus',
  'Corporate & Consulting': 'Korporat & Konsultasi',
  'Automotive & Logistics': 'Otomotif & Logistik',
  'Beauty, Spa & Wellness': 'Kecantikan, Spa & Kebugaran',
  'Technology & SaaS': 'Teknologi & SaaS',
};

function formatJakartaTime(isoUtc?: string, lang: Language = 'id'): string {
  if (!isoUtc) return '-';
  try {
    return (
      new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(isoUtc)) + ' WIB'
    );
  } catch {
    return isoUtc;
  }
}

function formatRemainingTime(ms: number, lang: Language = 'id'): string {
  const isId = lang === 'id';
  if (ms <= 0) return isId ? 'Berakhir' : 'Expired';
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) {
    return isId ? `${days} hari ${hours} jam tersisa` : `${days}d ${hours}h remaining`;
  }
  if (hours > 0) {
    return isId ? `${hours} jam ${minutes} menit tersisa` : `${hours}h ${minutes}m remaining`;
  }
  const m = Math.max(1, minutes);
  return isId ? `${m} menit tersisa` : `${m}m remaining`;
}

function getOrCreateTabVisitorKey(): string {
  try {
    const existing = window.sessionStorage.getItem('st_demo_visitor_key');
    if (existing && existing.length >= 6) return existing;
    const fresh = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem('st_demo_visitor_key', fresh);
    return fresh;
  } catch {
    return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function getRedeemErrorPresentation(
  errorCode: string,
  fallbackMessage: string,
  reason?: string,
  isId = true
): { title: string; detail: string; icon: string } {
  const key = reason === 'not_found' ? 'not_found' : errorCode;
  switch (key) {
    case 'not_found':
      return {
        title: isId ? 'Kode tidak valid.' : 'Invalid Access Code',
        detail: isId
          ? fallbackMessage ||
            'Kode tidak valid. Pastikan kode akses demo yang Anda masukkan sama persis dengan kode dari tim SmartTech.'
          : 'This access code was not found. Please ensure it matches the exact code sent by the SmartTech team.',
        icon: 'search_off',
      };
    case 'wrong_demo':
      return {
        title: isId ? 'Kode tidak sesuai dengan kategori demo.' : 'Code Does Not Match This Demo Category',
        detail: isId
          ? fallbackMessage ||
            'Kode tidak sesuai dengan kategori demo. Pastikan Anda membuka halaman demo yang sesuai dengan kode dari tim SmartTech.'
          : 'This access code was issued for a different demo category. Please open the demo matching your code.',
        icon: 'link_off',
      };
    case 'already_used':
      return {
        title: isId ? 'Kode tidak lagi aktif.' : 'Access Code Inactive',
        detail: isId
          ? fallbackMessage ||
            'Kode akses ini tidak lagi aktif atau telah mencapai batas masa berlaku. Silakan hubungi tim SmartTech.'
          : 'This access code is no longer active or has expired. Please contact SmartTech for assistance.',
        icon: 'task_alt',
      };
    case 'expired':
      return {
        title: isId ? 'Kode kedaluwarsa.' : 'Access Code Expired',
        detail: isId
          ? fallbackMessage ||
            'Kode kedaluwarsa. Silakan hubungi tim SmartTech untuk menerbitkan kode baru.'
          : 'This access code has expired. Please contact SmartTech Sales to request a new code.',
        icon: 'timer_off',
      };
    case 'not_approved':
      return {
        title: isId ? 'Kode belum disetujui.' : 'Code Not Approved Yet',
        detail: isId
          ? fallbackMessage ||
            'Kode belum disetujui. Pengajuan demo Anda masih menunggu persetujuan Admin SmartTech.'
          : 'This demo request has not been approved yet by our administrator.',
        icon: 'hourglass_top',
      };
    case 'revoked':
      return {
        title: isId ? 'Kode tidak valid.' : 'Code Inactive or Revoked',
        detail: isId
          ? fallbackMessage ||
            'Kode tidak valid. Kode akses ini telah dicabut atau digantikan dengan kode baru oleh administrator.'
          : 'This access code has been revoked or replaced with a newer code by an administrator.',
        icon: 'gpp_bad',
      };
    case 'request_demo_required':
      return {
        title: isId ? 'Pengajuan Demo Diperlukan' : 'Demo Request Required',
        detail: isId
          ? fallbackMessage ||
            'Anda wajib mengisi formulir Pengajuan Akses Demo terlebih dahulu sebelum menggunakan kode demo ini.'
          : 'You must complete and submit the Demo Access Request form first before activating this demo code.',
        icon: 'assignment_late',
      };
    case 'rate_limited':
      return {
        title: isId ? 'Terlalu Banyak Percobaan' : 'Too Many Attempts',
        detail: isId
          ? fallbackMessage || 'Silakan tunggu beberapa saat sebelum mencoba memasukkan kode kembali.'
          : 'Please wait a moment before trying to enter your access code again.',
        icon: 'hourglass_disabled',
      };
    case 'inactive':
      return {
        title: isId ? 'Kode tidak aktif.' : 'Access Code Inactive',
        detail: isId
          ? fallbackMessage ||
            'Kode akses ini sedang tidak aktif. Silakan hubungi tim SmartTech.'
          : 'This access code is currently inactive. Please contact the SmartTech team.',
        icon: 'block',
      };
    case 'demo_unavailable':
      return {
        title: isId ? 'Produk demo tidak tersedia.' : 'Demo Product Unavailable',
        detail: isId
          ? fallbackMessage ||
            'Produk demo yang terkait dengan kode ini sedang tidak tersedia.'
          : 'The demo product associated with this code is currently unavailable.',
        icon: 'cloud_off',
      };
    default:
      return {
        title: isId ? 'Kode tidak valid.' : 'Invalid Access Code Format',
        detail: isId
          ? fallbackMessage ||
            'Kode tidak valid. Contoh format resmi: DEMOSDI482 atau ST-XXXX-XXXX-XXXX.'
          : 'Invalid access code. Example format: DEMOSDI482 or ST-XXXX-XXXX-XXXX.',
        icon: 'error',
      };
  }
}

const DEMO_API_TIMEOUT_MS = 12000;

interface SafeJsonFetchResult<T = any> {
  res: Response;
  data: T | null;
  isJson: boolean;
}

async function fetchJsonWithTimeout<T = any>(
  url: string,
  init: RequestInit & { timeoutMs?: number; externalSignal?: AbortSignal } = {}
): Promise<SafeJsonFetchResult<T>> {
  const { timeoutMs = DEMO_API_TIMEOUT_MS, externalSignal, ...fetchInit } = init;
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(url, {
      ...fetchInit,
      signal: controller.signal,
    });
    const rawText = await res.text().catch(() => '');
    let parsed: T | null = null;
    let isJson = false;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText) as T;
        isJson = typeof parsed === 'object' && parsed !== null;
      } catch {
        isJson = false;
      }
    } else {
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      isJson = ct.includes('application/json');
    }
    return { res, data: parsed, isJson };
  } catch (err: any) {
    if (timedOut) {
      const timeoutErr = new Error(
        'Verifikasi akses melebihi batas waktu. Server mungkin sedang sibuk — silakan coba lagi.'
      );
      (timeoutErr as any).isTimeout = true;
      throw timeoutErr;
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

export const DemoAccessGate: React.FC<DemoAccessGateProps> = ({
  slugOrAlias,
  demoToken,
  onTokenIssued,
  onTokenCleared,
  onPrefetchDemo,
  onNavigate,
  logoVersion = 1,
  children,
}) => {
  const { lang, isId, bi } = useLanguage();
  // STRICT RULE: Never initialize status as 'granted' from frontend cache.
  // Always start in 'verifying' until backend /api/demo-access/verify confirms an active redeemed customer session.
  const [status, setStatus] = useState<
    | 'verifying'
    | 'gated'
    | 'pending_approval'
    | 'under_review'
    | 'awaiting_redemption'
    | 'rejected'
    | 'granted'
    | 'expired'
    | 'revoked'
    | 'not_found'
    | 'inactive'
    | 'error'
  >('verifying');
  const [gateTab, setGateTab] = useState<'register' | 'redeem'>('redeem');
  const [demoInfo, setDemoInfo] = useState<PublicDemoPreview | null>(
    () => demoPreviewMetadataCache.get(slugOrAlias.trim().toLowerCase()) || null
  );
  const [accessMode, setAccessMode] = useState<'registered' | null>(null);
  const [grantInfo, setGrantInfo] = useState<DemoGrantMetadata | null>(null);
  const [requestInfo, setRequestInfo] = useState<DemoRequestStatusInfo | null>(null);
  const [expiredInfo, setExpiredInfo] = useState<ExpiredGrantInfo | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [approvedNoticeText, setApprovedNoticeText] = useState(APPROVED_MESSAGE);
  const [hidePreviewBar, setHidePreviewBar] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Inline customer identity fields when redeeming Path 1 (DEMO SDI XXX) without prior Request Demo
  const [showInlineIdentity, setShowInlineIdentity] = useState(false);
  const [inlineFullName, setInlineFullName] = useState('');
  const [inlineEmail, setInlineEmail] = useState('');
  const [inlineWhatsapp, setInlineWhatsapp] = useState('');
  const [inlineBusinessName, setInlineBusinessName] = useState('');

  // Registration Form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessCategory, setBusinessCategory] = useState('');
  const [businessWebsite, setBusinessWebsite] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [referralCode, setReferralCode] = useState<string>(
    () => getStoredReferralAttribution()?.referralCode || ''
  );
  const [selectedService, setSelectedService] = useState<string>(() => {
    const s = slugOrAlias.toLowerCase();
    if (
      s === 'tumpanggo' ||
      s === 'tumpang-go' ||
      s === 'local-super-app' ||
      s === 'marketplace-app' ||
      s === 'marketplace-ecommerce' ||
      s === 'ecommerce-app'
    ) {
      return 'Mobile Application Development';
    }
    return 'Website Development';
  });
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  // Private Access Code Redemption states
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<{
    code: string;
    title: string;
    detail: string;
    icon: string;
  } | null>(null);

  // Status Lookup Form (returning prospect on another device/browser)
  const [showStatusCheck, setShowStatusCheck] = useState(false);
  const [lookupRequestId, setLookupRequestId] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [recheckingStatus, setRecheckingStatus] = useState(false);
  const [justGrantedBanner, setJustGrantedBanner] = useState(false);
  const [liveRemainingMs, setLiveRemainingMs] = useState<number>(0);

  const trackedOpenRef = useRef<string | null>(null);
  const trackedRegViewRef = useRef<string | null>(null);
  const trackedAccessRef = useRef<string | null>(null);
  const visitorKeyRef = useRef<string>(getOrCreateTabVisitorKey());
  const demoTokenRef = useRef<string | null>(demoToken);
  demoTokenRef.current = demoToken;
  const onPrefetchDemoRef = useRef<((demo: PublicDemoPreview) => void) | undefined>(onPrefetchDemo);
  onPrefetchDemoRef.current = onPrefetchDemo;
  const lastIssuedTokenRef = useRef<string | null>(null);
  const prevExternalTokenRef = useRef<string | null>(demoToken);
  const verifyAbortRef = useRef<AbortController | null>(null);
  const verifySeqRef = useRef<number>(0);

  // Sync live remaining countdown whenever grantInfo updates
  useEffect(() => {
    if (!grantInfo) {
      setLiveRemainingMs(0);
      return;
    }
    setLiveRemainingMs(grantInfo.remainingMs);
  }, [grantInfo]);

  useEffect(() => {
    if (status !== 'granted' || accessMode !== 'registered' || !grantInfo?.expiresAt) return;
    const tick = window.setInterval(() => {
      const diff = Date.parse(grantInfo.expiresAt!) - Date.now();
      setLiveRemainingMs(Math.max(0, diff));
    }, 30 * 1000);
    return () => window.clearInterval(tick);
  }, [status, accessMode, grantInfo?.expiresAt]);

  const trackEvent = useCallback(
    async (
      slug: string,
      eventType: 'link_opened' | 'registration_viewed' | 'demo_accessed',
      activeToken?: string | null
    ) => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        const tok = activeToken ?? demoTokenRef.current;
        if (tok) headers['X-Demo-Token'] = tok;
        await fetchJsonWithTimeout('/api/demo-access/track', {
          method: 'POST',
          credentials: 'include',
          headers,
          timeoutMs: 6000,
          body: JSON.stringify({
            slug,
            eventType,
            visitorKey: visitorKeyRef.current,
          }),
        });
      } catch {
        // Non-blocking analytics
      }
    },
    []
  );

  const verifyAccess = useCallback(
    async (overrideToken?: string | null, silent = false) => {
      if (verifyAbortRef.current) {
        verifyAbortRef.current.abort();
      }
      const controller = new AbortController();
      verifyAbortRef.current = controller;
      const seq = ++verifySeqRef.current;

      if (!silent) {
        setStatus('verifying');
      } else {
        setRecheckingStatus(true);
      }
      setSubmitError('');
      setStatusMessage('');
      setExpiredInfo(null);

      try {
        const headers: Record<string, string> = {};
        const effectiveToken = overrideToken !== undefined ? overrideToken : demoTokenRef.current;
        if (effectiveToken) headers['X-Demo-Token'] = effectiveToken;

        const { res, data: json, isJson } = await fetchJsonWithTimeout(
          `/api/demo-access/verify?slug=${encodeURIComponent(slugOrAlias)}`,
          {
            method: 'GET',
            credentials: 'include',
            headers,
            externalSignal: controller.signal,
            timeoutMs: DEMO_API_TIMEOUT_MS,
          }
        );

        if (seq !== verifySeqRef.current) return;

        if (!isJson || !json) {
          setStatus('error');
          setStatusMessage(
            'Respons server tidak valid saat memverifikasi akses demo. Silakan coba lagi.'
          );
          return;
        }

        if (res.status === 404) {
          setStatus('not_found');
          setStatusMessage(json.error || 'Demo tidak ditemukan.');
          return;
        }
        if (res.status === 403 && json.inactive) {
          setStatus('inactive');
          setStatusMessage(
            json.error ||
              'Demo ini sedang tidak aktif. Silakan hubungi tim Smart Tech Digital Indonesia.'
          );
          return;
        }
        if (!res.ok || !json.success || !json.demo) {
          setStatus('error');
          setStatusMessage(json.error || 'Gagal memverifikasi akses demo. Silakan coba lagi.');
          return;
        }

        const resolved: PublicDemoPreview = json.demo;
        setDemoInfo(resolved);

        if (trackedOpenRef.current !== resolved.slug) {
          trackedOpenRef.current = resolved.slug;
          trackEvent(resolved.slug, 'link_opened', effectiveToken);
        }

        if (json.granted && json.mode === 'registered' && json.grant) {
          const resolvedGrant: DemoGrantMetadata = json.grant;

          // Cache ONLY public preview metadata & prefetch bundle AFTER backend authorization succeeds
          demoPreviewMetadataCache.set(slugOrAlias.trim().toLowerCase(), resolved);
          demoPreviewMetadataCache.set(resolved.slug.trim().toLowerCase(), resolved);
          if (onPrefetchDemoRef.current) {
            onPrefetchDemoRef.current(resolved);
          }

          setAccessMode('registered');
          setGrantInfo(resolvedGrant);
          if (json.approvedMessage) {
            setApprovedNoticeText(json.approvedMessage);
          }
          if (silent) {
            setJustGrantedBanner(true);
            window.setTimeout(() => setJustGrantedBanner(false), 7000);
          }
          setStatus('granted');
          if (trackedAccessRef.current !== resolved.slug) {
            trackedAccessRef.current = resolved.slug;
            trackEvent(resolved.slug, 'demo_accessed', effectiveToken);
          }
        } else if (json.accessState === 'Awaiting Redemption') {
          setAccessMode(null);
          setGrantInfo(null);
          setRequestInfo(json.requestInfo || null);
          setStatus('awaiting_redemption');
        } else if (json.accessState === 'Pending Approval') {
          setAccessMode(null);
          setGrantInfo(null);
          setRequestInfo(json.requestInfo || null);
          setStatus('pending_approval');
        } else if (json.accessState === 'Under Review') {
          setAccessMode(null);
          setGrantInfo(null);
          setRequestInfo(json.requestInfo || null);
          setStatus('under_review');
        } else if (json.accessState === 'Rejected') {
          setAccessMode(null);
          setGrantInfo(null);
          setRequestInfo(json.requestInfo || null);
          setStatus('rejected');
        } else if (json.accessState === 'Expired') {
          setAccessMode(null);
          setGrantInfo(null);
          setExpiredInfo(
            json.expiredInfo || {
              requestId: '',
              demoName: resolved.name,
              demoSlug: resolved.slug,
              durationHours: 6,
              fullName: '',
              businessName: '',
            }
          );
          setGateTab('register');
          setStatus('gated');
        } else if (json.accessState === 'Revoked') {
          setAccessMode(null);
          setGrantInfo(null);
          setExpiredInfo(json.expiredInfo || null);
          setStatus('revoked');
        } else {
          setAccessMode(null);
          setGrantInfo(null);
          setRequestInfo(null);
          setStatus('gated');
          if (resolved.category) {
            setBusinessCategory((prev) => prev || resolved.category);
          }
          if (trackedRegViewRef.current !== resolved.slug) {
            trackedRegViewRef.current = resolved.slug;
            trackEvent(resolved.slug, 'registration_viewed', effectiveToken);
          }
        }
      } catch (err: any) {
        if (seq !== verifySeqRef.current) return;
        if (controller.signal.aborted && !err?.isTimeout) return;
        setStatus('error');
        setStatusMessage(
          err?.isTimeout
            ? err.message
            : 'Terjadi gangguan koneksi saat memverifikasi akses demo. Silakan coba lagi.'
        );
      } finally {
        if (seq === verifySeqRef.current) {
          setRecheckingStatus(false);
        }
      }
    },
    [slugOrAlias, trackEvent]
  );

  useEffect(() => {
    // STRICT RULE: On every demo entry or category switch, ALWAYS reset authorization state and verify live with backend.
    // Frontend cache MUST NEVER skip backend session verification.
    setAccessMode(null);
    setGrantInfo(null);
    setRequestInfo(null);
    setExpiredInfo(null);
    setRedeemError(null);
    setAccessCodeInput('');
    setGateTab('redeem');
    setStatus('verifying');
    verifyAccess();
    return () => {
      if (verifyAbortRef.current) {
        verifyAbortRef.current.abort();
      }
    };
  }, [slugOrAlias, verifyAccess]);

  // Trigger re-verification ONLY if demoToken changes externally (never for tokens issued inline by submit/redeem/lookup)
  useEffect(() => {
    if (demoToken === prevExternalTokenRef.current) return;
    prevExternalTokenRef.current = demoToken;
    if (demoToken && demoToken === lastIssuedTokenRef.current) {
      return;
    }
    verifyAccess(demoToken);
  }, [demoToken, verifyAccess]);

  // Periodic server-clock re-check while viewing an active demo (every 3 minutes)
  useEffect(() => {
    if (status !== 'granted' || accessMode !== 'registered' || !demoInfo) return;
    const timer = window.setInterval(async () => {
      try {
        const headers: Record<string, string> = {};
        if (demoTokenRef.current) headers['X-Demo-Token'] = demoTokenRef.current;
        const { res, data: json, isJson } = await fetchJsonWithTimeout(
          `/api/demo-access/content/${encodeURIComponent(demoInfo.slug)}`,
          { method: 'GET', credentials: 'include', headers, timeoutMs: 8000 }
        );
        if (!res.ok && isJson && json) {
          clearAllCachedDemoGrants();
          if (json.accessState === 'Expired') {
            setExpiredInfo({
              requestId: grantInfo?.requestId || '',
              demoName: demoInfo.name,
              demoSlug: demoInfo.slug,
              grantedAt: grantInfo?.grantedAt,
              expiresAt: grantInfo?.expiresAt,
              durationHours: grantInfo?.durationHours,
              fullName: '',
              businessName: '',
            });
            setGateTab('register');
            setStatus('gated');
          } else if (json.accessState === 'Revoked') setStatus('revoked');
          else if (json.accessState === 'Awaiting Redemption') setStatus('awaiting_redemption');
          else if (json.accessState === 'Rejected') setStatus('rejected');
          else if (json.accessState === 'Pending Approval') setStatus('pending_approval');
          else if (res.status === 401 || res.status === 403) setStatus('gated');
        } else if (res.ok && isJson && json?.grant) {
          setGrantInfo(json.grant);
        }
      } catch {
        // ignore transient network glitches
      }
    }, 3 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [status, accessMode, demoInfo]);

  const handleLogoutDemo = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
      };
      if (demoTokenRef.current) headers['X-Demo-Token'] = demoTokenRef.current;
      await fetchJsonWithTimeout('/api/demo-access/logout', {
        method: 'POST',
        credentials: 'include',
        headers,
        timeoutMs: 8000,
        body: JSON.stringify({ slug: demoInfo?.slug || slugOrAlias }),
      });
    } catch {
      // Clear local session state regardless of network failure
    } finally {
      clearAllCachedDemoGrants();
      lastIssuedTokenRef.current = null;
      demoTokenRef.current = null;
      if (onTokenCleared) onTokenCleared();
      setGrantInfo(null);
      setAccessMode(null);
      setJustGrantedBanner(false);
      setShowInlineIdentity(false);
      setGateTab('redeem');
      setStatus('gated');
      setLoggingOut(false);
    }
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errors.fullName = bi(
        'Masukkan nama lengkap Anda (minimal 2 karakter).',
        'Please enter your full name (at least 2 characters).'
      );
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      errors.email = bi(
        'Masukkan alamat email aktif yang valid.',
        'Please enter a valid active email address.'
      );
    }
    const digits = whatsapp.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 16) {
      errors.whatsapp = bi(
        'Masukkan nomor WhatsApp aktif (9–16 digit angka).',
        'Please enter an active WhatsApp number (9–16 digits).'
      );
    }
    if (businessName.trim().length > 140) {
      errors.businessName = bi(
        'Nama perusahaan terlalu panjang (maksimal 140 karakter).',
        'Company name is too long (maximum 140 characters).'
      );
    }
    if (businessWebsite.trim()) {
      const val = businessWebsite.trim();
      if (/^(javascript|data|vbscript|file):/i.test(val) || !val.includes('.')) {
        errors.businessWebsite = bi(
          'Masukkan URL website yang valid (contoh: bisnisanda.co.id).',
          'Please enter a valid website URL (e.g. yourcompany.com).'
        );
      }
    }
    if (!consent) {
      errors.consent = bi(
        'Anda wajib menyetujui Kebijakan Privasi untuk melanjutkan.',
        'You must agree to the Privacy Policy to proceed.'
      );
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!validateForm() || !demoInfo) return;

    setSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
      };
      if (demoToken) headers['X-Demo-Token'] = demoToken;

      const currentSourcePage =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : `/demo/${demoInfo.slug}`;
      const currentReferrer =
        typeof document !== 'undefined' && document.referrer ? document.referrer : undefined;

      const storedReferral = getStoredReferralAttribution();
      const cleanedRef = referralCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const finalReferralCode = cleanedRef || storedReferral?.referralCode || undefined;
      const finalReferralSource = finalReferralCode
        ? storedReferral &&
          storedReferral.referralCode === finalReferralCode &&
          storedReferral.referralSource === 'referral_link'
          ? 'referral_link'
          : 'manual_input'
        : undefined;

      if (finalReferralCode && finalReferralSource === 'manual_input') {
        saveReferralAttribution(finalReferralCode, { referralSource: 'manual_input' });
      }

      const { res, data: json, isJson } = await fetchJsonWithTimeout('/api/demo-access/register', {
        method: 'POST',
        credentials: 'include',
        headers,
        timeoutMs: DEMO_API_TIMEOUT_MS,
        body: JSON.stringify({
          slug: demoInfo.slug,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          whatsapp: whatsapp.trim(),
          businessName: businessName.trim(),
          businessCategory: businessCategory.trim() || demoInfo.category,
          businessWebsite: businessWebsite.trim() || undefined,
          selectedService,
          consent,
          visitorKey: visitorKeyRef.current,
          company_fax: honeypot,
          sourcePage: currentSourcePage,
          referrer: currentReferrer,
          referralCode: finalReferralCode,
          referralSource: finalReferralSource,
          notes: customerNotes.trim() || undefined,
        }),
      });

      if (!isJson || !json || !res.ok || !json.success || !json.data) {
        setSubmitError(
          json?.error ||
            bi(
              'Pengajuan akses demo belum dapat diproses. Mohon periksa kembali data Anda.',
              'Your demo access request could not be processed. Please review your details and try again.'
            )
        );
        return;
      }

      // Private Demo Access: NEVER unlock demo on registration!
      const issuedToken: string | undefined = json.data.token || json.data.requestToken;
      if (issuedToken) {
        lastIssuedTokenRef.current = issuedToken;
        demoTokenRef.current = issuedToken;
        onTokenIssued(issuedToken);
      }
      if (json.data.demo) {
        setDemoInfo(json.data.demo);
      }
      setAccessMode(null);
      setGrantInfo(null);
      setRequestInfo(
        json.data.requestInfo || {
          requestId: json.data.registrationId,
          demoName: demoInfo.name,
          demoSlug: demoInfo.slug,
          approvalStatus: 'Pending Approval',
          codeStatus: 'Not Issued',
          accessStatus: 'Not Granted',
          submittedAt: new Date().toISOString(),
          fullName: fullName.trim(),
          businessName: businessName.trim(),
          customerNotificationMessage: PENDING_MESSAGE,
        }
      );
      setStatus('pending_approval');
    } catch (err: any) {
      setSubmitError(
        err?.isTimeout
          ? bi(
              'Permintaan melebihi batas waktu. Silakan coba mengirim ulang.',
              'The request timed out. Please try submitting again.'
            )
          : bi(
              'Gangguan koneksi. Silakan periksa internet Anda dan coba kembali.',
              'Connection error. Please check your internet connection and try again.'
            )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoInfo || redeeming) return;
    setRedeemError(null);

    const cleanedCode = accessCodeInput
      .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
      .replace(/^[\s\u00A0\u3000]+|[\s\u00A0\u3000]+$/g, '');
    if (!cleanedCode) {
      setRedeemError({
        code: 'invalid',
        title: bi('Kode Akses Belum Diisi', 'Access Code Required'),
        detail: bi(
          'Masukkan kode akses khusus yang dikirimkan oleh tim Smart Tech melalui WhatsApp.',
          'Please enter the private access code sent by our team via WhatsApp.'
        ),
        icon: 'vpn_key',
      });
      return;
    }

    setRedeeming(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'SmartTechDemoGate',
      };
      if (demoTokenRef.current) headers['X-Demo-Token'] = demoTokenRef.current;

      const redeemBody: Record<string, any> = {
        slug: demoInfo.slug,
        code: cleanedCode,
        requestId: requestInfo?.requestId || undefined,
      };
      if (
        showInlineIdentity &&
        inlineFullName.trim().length >= 2 &&
        inlineEmail.trim().includes('@') &&
        inlineWhatsapp.replace(/\D/g, '').length >= 9 &&
        inlineBusinessName.trim().length >= 2
      ) {
        redeemBody.customerInfo = {
          fullName: inlineFullName.trim(),
          email: inlineEmail.trim().toLowerCase(),
          whatsapp: inlineWhatsapp.trim(),
          businessName: inlineBusinessName.trim(),
          businessCategory: demoInfo.category,
          selectedService,
        };
      }

      const { res, data: rawJson, isJson } = await fetchJsonWithTimeout('/api/demo-access/redeem', {
        method: 'POST',
        credentials: 'include',
        headers,
        timeoutMs: DEMO_API_TIMEOUT_MS,
        body: JSON.stringify(redeemBody),
      });

      const json = isJson && rawJson ? rawJson : {};

      if (!isJson || !res.ok || !json.success || !json.granted) {
        if (!isJson || res.status >= 500) {
          setRedeemError({
            code: 'network',
            title: bi('Gangguan Server Verifikasi', 'Verification Server Issue'),
            detail: isId
              ? json.error ||
                'Server sedang sibuk atau sementara tidak dapat memvalidasi kode akses. Silakan coba lagi.'
              : 'The server is temporarily busy and could not validate your access code. Please try again.',
            icon: 'cloud_off',
          });
          return;
        }
        const errCode = String(json.errorCode || 'invalid');
        const errReason = typeof json.reason === 'string' ? json.reason : undefined;
        if (errCode === 'request_demo_required') {
          setShowInlineIdentity(true);
        }
        if (res.status === 410 || errCode === 'expired' || errReason === 'expired' || json.accessState === 'Expired') {
          setExpiredInfo({
            requestId: '',
            demoName: demoInfo.name,
            demoSlug: demoInfo.slug,
            durationHours: 6,
            fullName: '',
            businessName: '',
          });
          setGateTab('register');
          setRedeemError(null);
          return;
        }
        const presentation = getRedeemErrorPresentation(
          errCode,
          json.error || '',
          errReason,
          isId
        );
        setRedeemError({ code: errReason || errCode, ...presentation });
        return;
      }

      if (json.token) {
        lastIssuedTokenRef.current = json.token;
        demoTokenRef.current = json.token;
        onTokenIssued(json.token);
      }
      const resolvedDemo: PublicDemoPreview = json.demo || demoInfo;
      if (json.demo) {
        setDemoInfo(json.demo);
      }
      if (onPrefetchDemo) {
        onPrefetchDemo(resolvedDemo);
      }
      const resolvedGrant: DemoGrantMetadata | null = json.grant || null;
      const resolvedNotice = isId ? json.message || APPROVED_MESSAGE : APPROVED_MESSAGE_EN;
      demoPreviewMetadataCache.set(slugOrAlias.trim().toLowerCase(), resolvedDemo);
      demoPreviewMetadataCache.set(resolvedDemo.slug.trim().toLowerCase(), resolvedDemo);

      setAccessMode('registered');
      setGrantInfo(resolvedGrant);
      setApprovedNoticeText(resolvedNotice);
      setAccessCodeInput('');
      setShowInlineIdentity(false);
      setJustGrantedBanner(true);
      setStatus('granted');
      window.setTimeout(() => setJustGrantedBanner(false), 8000);
    } catch (err: any) {
      setRedeemError({
        code: 'network',
        title: err?.isTimeout
          ? bi('Batas Waktu Verifikasi Habis', 'Verification Timed Out')
          : bi('Gangguan Koneksi', 'Connection Error'),
        detail: err?.isTimeout
          ? bi(
              'Permintaan aktivasi kode memakan waktu terlalu lama. Silakan coba lagi.',
              'Code activation took too long. Please try again.'
            )
          : bi(
              'Tidak dapat terhubung ke server verifikasi. Periksa koneksi Anda dan coba kembali.',
              'Unable to connect to the verification server. Please check your connection and try again.'
            ),
        icon: 'wifi_off',
      });
    } finally {
      setRedeeming(false);
    }
  };

  const handleLookupStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoInfo || lookupLoading) return;
    setLookupError('');

    if (!lookupRequestId.trim() || !lookupEmail.trim()) {
      setLookupError(
        bi(
          'Masukkan ID Pengajuan dan Email bisnis Anda.',
          'Please enter your Request ID and business email.'
        )
      );
      return;
    }

    setLookupLoading(true);
    try {
      const { res, data: json, isJson } = await fetchJsonWithTimeout('/api/demo-access/check-status', {
        method: 'POST',
        credentials: 'include',
        timeoutMs: DEMO_API_TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
        },
        body: JSON.stringify({
          slug: demoInfo.slug,
          requestId: lookupRequestId.trim(),
          email: lookupEmail.trim().toLowerCase(),
        }),
      });
      if (!isJson || !json || !res.ok || !json.success) {
        setLookupError(
          json?.error || bi('Pengajuan tidak ditemukan.', 'Request not found.')
        );
        return;
      }
      // STRICT RULE: Status lookup by Request ID + Email NEVER unlocks a demo without code entry.
      if (json.accessState === 'Awaiting Redemption') {
        setRequestInfo(json.requestInfo || null);
        setStatus('awaiting_redemption');
      } else if (json.accessState === 'Pending Approval') {
        setRequestInfo(json.requestInfo || null);
        setStatus('pending_approval');
      } else if (json.accessState === 'Under Review') {
        setRequestInfo(json.requestInfo || null);
        setStatus('under_review');
      } else if (json.accessState === 'Rejected') {
        setRequestInfo(json.requestInfo || null);
        setStatus('rejected');
      } else if (json.accessState === 'Expired') {
        setExpiredInfo(json.expiredInfo || null);
        setGateTab('register');
        setStatus('gated');
      } else if (json.accessState === 'Revoked') {
        setExpiredInfo(json.expiredInfo || null);
        setStatus('revoked');
      }
    } catch (err: any) {
      setLookupError(
        err?.isTimeout
          ? bi(
              'Permintaan pemeriksaan status melebihi batas waktu. Silakan coba lagi.',
              'Status check timed out. Please try again.'
            )
          : bi(
              'Gagal menghubungi server untuk memeriksa status pengajuan.',
              'Unable to contact the server to check your request status.'
            )
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const openRedeemScreen = () => {
    setRedeemError(null);
    setGateTab('redeem');
    setStatus('awaiting_redemption');
  };

  const renderBrandHeader = () => (
    <header className="bg-white border-b border-slate-200 safe-top sticky top-0 z-30">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          <div className="h-9 w-9 rounded-lg bg-[#172554] p-1.5 flex items-center justify-center shrink-0">
            <img
              src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
              alt="Smart Tech Digital Indonesia"
              width="36"
              height="36"
              decoding="async"
              className="w-full h-full object-contain block"
              onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
            />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] sm:text-sm font-bold text-[#171E24] leading-tight truncate">
              Smart Tech Digital Indonesia
            </div>
            <div className="text-[11px] text-slate-500 hidden sm:block">
              {bi('Portal Akses Private Demo', 'Private Demo Access Portal')}
            </div>
          </div>
        </button>
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <LanguageSwitcher variant="light" size="sm" />
          <button
            type="button"
            onClick={() => onNavigate('/demos')}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs sm:text-sm font-semibold text-[#2F70F2] hover:text-[#1D55CC] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{bi('Semua Demo', 'All Demos')}</span>
          </button>
        </div>
      </div>
    </header>
  );

  // Reusable Private Access Code Redemption Form ("Your Private Demo Access")
  const renderRedeemFormCard = (showBackToRegister = false) => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
      <div className="bg-[#171E24] text-white p-5 sm:p-7">
        <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#00D2D3] mb-2">
          <span className="material-symbols-outlined text-base">vpn_key</span>
          <span>{bi('Private Demo Access', 'Your Private Demo Access')}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
          {bi('Private Demo Access', 'Your Private Demo Access')}
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
          {bi(
            'Masukkan kode akses demo yang diberikan oleh tim SmartTech.',
            'Enter the demo access code provided by the SmartTech team.'
          )}
        </p>
      </div>

      <div className="p-5 sm:p-7 space-y-5">
        {demoInfo && (
          <div className="rounded-xl bg-[#F0F7FF] border border-blue-100 p-3.5 flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#172554] text-[#00D2D3] flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-xl">devices</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {bi('Demo Terkunci', 'Locked Demo')} ({demoInfo.id})
              </div>
              <div className="text-sm font-bold text-[#171E24] truncate">{demoInfo.name}</div>
            </div>
          </div>
        )}

        {requestInfo && requestInfo.approvalStatus === 'Approved' && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <span className="material-symbols-outlined text-emerald-600 text-base">verified</span>
              <span>
                {bi('Pengajuan Disetujui', 'Request Approved')} ({requestInfo.requestId})
              </span>
            </div>
            <p className="leading-relaxed">
              {isId
                ? requestInfo.customerNotificationMessage || AWAITING_REDEMPTION_MESSAGE
                : AWAITING_REDEMPTION_MESSAGE_EN}
            </p>
            {requestInfo.codeExpiresAt && (
              <p className="text-[11px] text-emerald-800 font-medium pt-0.5">
                {bi('Batas penukaran kode:', 'Code redemption deadline:')}{' '}
                {formatJakartaTime(requestInfo.codeExpiresAt, lang)}
              </p>
            )}
          </div>
        )}

        {redeemError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3.5 text-rose-800 flex items-start gap-3"
          >
            <span className="material-symbols-outlined text-rose-600 text-xl mt-0.5 shrink-0">
              {redeemError.icon}
            </span>
            <div className="min-w-0 text-xs sm:text-sm space-y-1.5">
              <div className="font-bold text-rose-900">{redeemError.title}</div>
              <p className="leading-relaxed text-rose-800">{redeemError.detail}</p>
              {redeemError.code === 'request_demo_required' && (
                <button
                  type="button"
                  onClick={() => {
                    setRedeemError(null);
                    setGateTab('register');
                    setStatus('gated');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-sm">edit_document</span>
                  <span>{bi('Isi Formulir Request Demo Lengkap', 'Open Full Request Demo Form')}</span>
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleRedeemCode} className="space-y-4">
          <div>
            <label
              htmlFor="private-demo-access-code"
              className="block text-sm font-bold text-[#171E24] mb-1.5"
            >
              {bi('Kode Akses Demo', 'Demo Access Code')} <span className="text-red-500">*</span>
            </label>
            <input
              id="private-demo-access-code"
              name="accessCode"
              type="text"
              autoComplete="one-time-code"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              value={accessCodeInput}
              onChange={(e) => {
                setAccessCodeInput(
                  e.target.value
                    .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
                    .toUpperCase()
                );
                if (redeemError) setRedeemError(null);
              }}
              placeholder={bi('Masukkan kode demo', 'Enter demo code')}
              className="w-full min-h-[52px] rounded-xl border-2 border-slate-300 focus:border-[#2F70F2] focus:ring-4 focus:ring-[#2F70F2]/15 px-4 py-3 text-base sm:text-lg font-mono font-bold tracking-[0.14em] text-center uppercase text-[#171E24] placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal outline-none transition"
            />
            <p className="text-[11px] text-slate-500 mt-1.5">
              {bi(
                'Kode akses terikat pada produk demo ini dan dapat digunakan kembali selama status masih aktif sebelum tanggal kedaluwarsa.',
                'Your access code is bound to this demo product and can be reused while active until its expiration date.'
              )}
            </p>
          </div>

          {showInlineIdentity && (
            <div className="rounded-xl bg-[#F0F7FF] border border-blue-200 p-4 space-y-3">
              <div className="text-xs font-bold text-[#171E24]">
                {bi(
                  'Lengkapi Identitas Singkat untuk Aktivasi Langsung',
                  'Complete Quick Identity to Activate Immediately'
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={inlineFullName}
                  onChange={(e) => setInlineFullName(e.target.value)}
                  placeholder={bi('Nama Lengkap *', 'Full Name *')}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none focus:border-[#2F70F2]"
                />
                <input
                  type="email"
                  required
                  value={inlineEmail}
                  onChange={(e) => setInlineEmail(e.target.value)}
                  placeholder={bi('Email Aktif *', 'Active Email *')}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none focus:border-[#2F70F2]"
                />
                <input
                  type="tel"
                  required
                  value={inlineWhatsapp}
                  onChange={(e) => setInlineWhatsapp(e.target.value)}
                  placeholder={bi('Nomor WhatsApp *', 'WhatsApp Number *')}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none focus:border-[#2F70F2]"
                />
                <input
                  type="text"
                  required
                  value={inlineBusinessName}
                  onChange={(e) => setInlineBusinessName(e.target.value)}
                  placeholder={bi('Nama Bisnis / Perusahaan *', 'Business / Company Name *')}
                  className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none focus:border-[#2F70F2]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={redeeming}
            className="w-full min-h-[50px] py-3.5 px-6 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white font-bold text-base shadow-md shadow-[#2F70F2]/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {redeeming ? (
              <>
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin shrink-0" />
                <span>{bi('Memvalidasi Kode Akses...', 'Validating Access Code...')}</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-lg shrink-0">lock_open</span>
                <span>{bi('Verifikasi & Masuk Demo', 'Activate Demo')}</span>
              </>
            )}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 text-xs">
          {showBackToRegister ? (
            <button
              type="button"
              onClick={() => {
                setRedeemError(null);
                setGateTab('register');
                setStatus('gated');
              }}
              className="min-h-[44px] px-3 rounded-lg text-[#2F70F2] hover:bg-[#F0F7FF] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">edit_document</span>
              <span>
                {bi('Belum punya kode? Ajukan Akses Demo', "Don't have a code? Request Demo Access")}
              </span>
            </button>
          ) : (
            <span className="text-slate-500">
              {bi('Belum menerima kode melalui WhatsApp?', 'Haven’t received your code via WhatsApp yet?')}
            </span>
          )}
          <button
            type="button"
            onClick={() => onNavigate('/konsultasi')}
            className="min-h-[44px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#171E24] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{bi('Hubungi Tim Smart Tech', 'Contact Smart Tech Team')}</span>
          </button>
        </div>
      </div>
    </div>
  );

  // 1. GRANTED (Redeemed Code + Active 168h Session OR Admin Preview) — Render actual interactive demo
  if (status === 'granted' && demoInfo) {
    const isExpiringSoon =
      grantInfo?.accessStatus === 'Expiring Soon' ||
      (liveRemainingMs > 0 && liveRemainingMs <= 24 * 60 * 60 * 1000);
    return (
      <>
        {justGrantedBanner && (
          <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-[90] sm:max-w-md bg-[#171E24] text-white border border-[#00D2D3]/40 shadow-2xl rounded-xl px-4 py-3.5 flex items-start gap-3">
            <span className="material-symbols-outlined text-[#00D2D3] text-xl mt-0.5 shrink-0">
              verified
            </span>
            <div className="text-xs leading-relaxed min-w-0 flex-1 space-y-1">
              <div className="font-bold text-sm text-white">
                {bi('Akses Demo Diaktifkan', 'Demo Access Activated')}
              </div>
              <div className="text-slate-200">
                {isId ? approvedNoticeText : APPROVED_MESSAGE_EN}
              </div>
              {grantInfo?.expiresAt && (
                <div className="text-[11px] text-[#00D2D3] font-mono">
                  {bi('Berlaku hingga', 'Valid until')} {formatJakartaTime(grantInfo.expiresAt, lang)}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setJustGrantedBanner(false)}
              className="text-slate-400 hover:text-white ml-1 min-w-[36px] min-h-[36px] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label={bi('Tutup konfirmasi', 'Close confirmation')}
            >
              <span className="material-symbols-outlined text-base">close</span>
            </button>
          </div>
        )}
        {accessMode === 'registered' && grantInfo && !hidePreviewBar && (
          <div
            className={`text-xs px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b ${
              isExpiringSoon
                ? 'bg-amber-950 text-amber-100 border-amber-800'
                : 'bg-[#171E24] text-slate-200 border-white/10'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isExpiringSoon ? 'bg-amber-400 animate-pulse' : 'bg-[#00D2D3]'
                }`}
              />
              <span className="font-bold text-white">
                {grantInfo.durationHours === 6
                  ? bi(`Private Demo Aktif · ${demoInfo.name}`, `Private Demo Active · ${demoInfo.name}`)
                  : bi('Private Demo Aktif', 'Private Demo Active')}
              </span>
              <span className="font-semibold text-[#00D2D3]">
                {formatRemainingTime(liveRemainingMs || grantInfo.remainingMs, lang)}
              </span>
              {grantInfo.expiresAt && (
                <span className="opacity-80 hidden sm:inline">
                  ({bi('berakhir', 'expires')} {formatJakartaTime(grantInfo.expiresAt, lang)})
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('/konsultasi')}
                className="text-[#00D2D3] hover:underline font-semibold min-h-[32px] inline-flex items-center cursor-pointer"
              >
                {bi('Konsultasi & Penawaran', 'Consultation & Quote')}
              </button>
              <button
                type="button"
                onClick={handleLogoutDemo}
                disabled={loggingOut}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-rose-600/80 text-white text-[11px] font-semibold min-h-[32px] inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-sm block">logout</span>
                <span>{loggingOut ? bi('Keluar...', 'Exiting...') : bi('Keluar Demo', 'Exit Demo')}</span>
              </button>
              <button
                type="button"
                onClick={() => setHidePreviewBar(true)}
                className="text-slate-400 hover:text-white min-w-[32px] min-h-[32px] flex items-center justify-center cursor-pointer"
                aria-label={bi('Sembunyikan bar status preview', 'Hide preview status bar')}
              >
                <span className="material-symbols-outlined text-sm block">close</span>
              </button>
            </div>
          </div>
        )}
        {children(demoInfo)}
      </>
    );
  }

  // 2. VERIFYING — Never render demo content while verifying
  if (status === 'verifying') {
    return (
      <div className="min-h-screen bg-[#F0F7FF] flex items-center justify-center p-6 font-sans">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm px-8 py-10 max-w-md w-full text-center">
          <div className="w-12 h-12 rounded-full border-4 border-[#2F70F2]/20 border-t-[#2F70F2] animate-spin mx-auto mb-5" />
          <div className="text-base font-bold text-[#171E24] mb-1">
            {bi('Memverifikasi Akses Private Demo', 'Verifying Private Demo Access')}
          </div>
          <p className="text-sm text-slate-500">
            {bi(
              'Memeriksa status sesi dan otorisasi akses pada server Smart Tech Digital Indonesia...',
              'Checking your session status and access authorization on the Smart Tech Digital Indonesia server...'
            )}
          </p>
        </div>
      </div>
    );
  }

  // 3. AWAITING REDEMPTION ("Your Private Demo Access") — Dedicated Mobile-First Code Entry Page
  if (status === 'awaiting_redemption') {
    return (
      <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] font-sans flex flex-col overflow-x-hidden">
        {renderBrandHeader()}
        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-lg w-full">{renderRedeemFormCard(true)}</div>
        </main>
      </div>
    );
  }

  // 4. PENDING APPROVAL / UNDER REVIEW — Dedicated Branded Waiting Screen (ZERO Demo Content Shown)
  if (status === 'pending_approval' || status === 'under_review') {
    const isUnderReview = status === 'under_review';
    return (
      <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] font-sans flex flex-col overflow-x-hidden">
        {renderBrandHeader()}

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg max-w-2xl w-full overflow-hidden">
            <div className="bg-[#171E24] text-white p-6 sm:p-9">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00D2D3] mb-3">
                <span className="material-symbols-outlined text-base">
                  {isUnderReview ? 'fact_check' : 'hourglass_top'}
                </span>
                <span>
                  {isUnderReview
                    ? bi('Sedang Ditinjau', 'Under Review')
                    : bi('Menunggu Persetujuan', 'Pending Approval')}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug mb-3">
                {bi('Pengajuan Akses Demo Diterima', 'Demo Access Request Received')}
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                {requestInfo?.customerNotificationMessage || PENDING_MESSAGE}
              </p>
            </div>

            <div className="p-6 sm:p-9 space-y-6">
              <div className="rounded-2xl bg-[#F0F7FF] border border-blue-100 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="text-slate-500 font-medium">
                    {bi('ID Pengajuan', 'Request ID')}
                  </div>
                  <div className="text-sm font-mono font-bold text-[#2F70F2] mt-0.5 select-all">
                    {requestInfo?.requestId || '-'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-medium">
                    {bi('Status Persetujuan', 'Approval Status')}
                  </div>
                  <div className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                    <span>
                      {isUnderReview
                        ? bi('Sedang Ditinjau', 'Under Review')
                        : bi('Menunggu Persetujuan', 'Pending Approval')}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-medium">
                    {bi('Demo yang Diajukan', 'Requested Demo')}
                  </div>
                  <div className="text-sm font-bold text-[#171E24] mt-0.5">
                    {requestInfo?.demoName || demoInfo?.name}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 font-medium">
                    {bi('Waktu Pengajuan', 'Submitted At')}
                  </div>
                  <div className="font-semibold text-[#171E24] mt-0.5">
                    {formatJakartaTime(requestInfo?.submittedAt, lang)}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 leading-relaxed space-y-1.5">
                <div className="font-semibold text-[#171E24] flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[#2F70F2] text-base">
                    verified_user
                  </span>
                  <span>{bi('Langkah Selanjutnya', 'Next Steps')}</span>
                </div>
                <p>
                  {isId ? (
                    <>
                      Setelah admin menyetujui pengajuan Anda, tim Smart Tech akan menghubungi Anda melalui <strong>WhatsApp</strong> untuk memberikan <strong>Kode Akses Khusus</strong>. Masa penggunaan demo <strong>7 × 24 jam (168 jam)</strong> akan mulai dihitung saat Anda mengaktifkan kode tersebut.
                    </>
                  ) : (
                    <>
                      Once our administrator approves your request, our team will contact you via <strong>WhatsApp</strong> with your <strong>Private Access Code</strong>. Your <strong>7 × 24-hour (168-hour)</strong> demo window begins as soon as you activate the code.
                    </>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={openRedeemScreen}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">vpn_key</span>
                  <span>
                    {bi(
                      'Sudah Terima Kode? Masukkan Kode Akses',
                      'Already Have a Code? Enter Access Code'
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => verifyAccess(undefined, true)}
                  disabled={recheckingStatus}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 disabled:opacity-60 text-[#171E24] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <span
                    className={`material-symbols-outlined text-base ${
                      recheckingStatus ? 'animate-spin' : ''
                    }`}
                  >
                    {recheckingStatus ? 'progress_activity' : 'refresh'}
                  </span>
                  <span>
                    {recheckingStatus
                      ? bi('Memeriksa...', 'Checking...')
                      : bi('Cek Status', 'Check Status')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // 5. REJECTED — Dedicated Branded Rejection Notice (ZERO Demo Content Shown)
  if (status === 'rejected') {
    return (
      <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] font-sans flex flex-col overflow-x-hidden">
        {renderBrandHeader()}

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg max-w-2xl w-full overflow-hidden">
            <div className="bg-[#171E24] text-white p-6 sm:p-9">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300 mb-3">
                <span className="material-symbols-outlined text-base">cancel</span>
                <span>{bi('Pengajuan Belum Disetujui', 'Request Not Approved')}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug mb-3">
                {bi('Status Pengajuan Akses Demo', 'Demo Access Request Status')}
              </h1>
              <p className="text-sm text-slate-200 leading-relaxed">
                {isId
                  ? requestInfo?.customerNotificationMessage || REJECTED_MESSAGE
                  : REJECTED_MESSAGE_EN}
              </p>
            </div>

            <div className="p-6 sm:p-9 space-y-6">
              {requestInfo && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500 font-medium">
                      {bi('ID Pengajuan', 'Request ID')}
                    </div>
                    <div className="text-sm font-mono font-bold text-[#171E24] mt-0.5">
                      {requestInfo.requestId}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 font-medium">Demo</div>
                    <div className="text-sm font-bold text-[#171E24] mt-0.5">
                      {requestInfo.demoName || demoInfo?.name}
                    </div>
                  </div>
                  {requestInfo.rejectedAt && (
                    <div>
                      <div className="text-slate-500 font-medium">
                        {bi('Waktu Peninjauan', 'Reviewed At')}
                      </div>
                      <div className="font-semibold text-[#171E24] mt-0.5">
                        {formatJakartaTime(requestInfo.rejectedAt, lang)}
                      </div>
                    </div>
                  )}
                  <div>
                    <div className="text-slate-500 font-medium">
                      {bi('Status Akses', 'Access Status')}
                    </div>
                    <div className="font-semibold text-rose-700 mt-0.5">
                      {bi('Tidak Diberikan', 'Not Granted')}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/konsultasi')}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white font-bold text-sm shadow-sm transition-colors cursor-pointer"
                >
                  <span>{bi('Hubungi Tim Smart Tech', 'Contact Smart Tech Team')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/')}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-[#171E24] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <span>{bi('Kembali ke Beranda', 'Back to Home')}</span>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // 6. DEMO ACCESS EXPIRED OR REVOKED — Dedicated Branded Page (Zero Demo Content Shown)
  if (status === 'expired' || status === 'revoked') {
    const isRevoked = status === 'revoked';
    return (
      <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] font-sans flex flex-col overflow-x-hidden">
        {renderBrandHeader()}

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-lg max-w-2xl w-full overflow-hidden">
            <div className="bg-[#171E24] text-white p-6 sm:p-9">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300 mb-3">
                <span className="material-symbols-outlined text-base">
                  {isRevoked ? 'gpp_bad' : 'schedule'}
                </span>
                <span>
                  {isRevoked
                    ? bi('Akses Demo Dicabut', 'Demo Access Revoked')
                    : bi('Masa Akses Demo Berakhir', 'Demo Access Expired')}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug mb-2">
                {isRevoked
                  ? bi(
                      'Akses Demo Anda Telah Dinonaktifkan',
                      'Your Demo Access Has Been Deactivated'
                    )
                  : bi(
                      'Masa Penggunaan Demo 7 Hari Telah Berakhir',
                      'Your 7-Day Demo Access Period Has Ended'
                    )}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                {isRevoked
                  ? bi(
                      'Akses preview untuk demo ini telah dicabut oleh tim Smart Tech Digital Indonesia. Hubungi konsultan kami jika Anda membutuhkan peninjauan lanjutan.',
                      'Preview access for this demo has been revoked by Smart Tech Digital Indonesia. Please contact our consultants if you require further evaluation.'
                    )
                  : bi(
                      'Masa penggunaan demo privat Smart Tech berlaku maksimal 7 × 24 jam (168 jam) sejak kode diaktifkan. Tim Sales kami siap membantu mendiskusikan kebutuhan implementasi untuk bisnis Anda.',
                      'Smart Tech private demo access is valid for up to 7 × 24 hours (168 hours) from code activation. Our Sales team is ready to discuss custom implementation for your business.'
                    )}
              </p>
            </div>

            <div className="p-6 sm:p-9 space-y-6">
              {(demoInfo || expiredInfo) && (
                <div className="rounded-2xl bg-[#F0F7FF] border border-blue-100 p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500 font-medium">Demo</div>
                    <div className="text-sm font-bold text-[#171E24] mt-0.5">
                      {expiredInfo?.demoName || demoInfo?.name}
                    </div>
                  </div>
                  {expiredInfo?.requestId && (
                    <div>
                      <div className="text-slate-500 font-medium">
                        {bi('ID Pengajuan', 'Request ID')}
                      </div>
                      <div className="text-sm font-mono font-bold text-[#2F70F2] mt-0.5">
                        {expiredInfo.requestId}
                      </div>
                    </div>
                  )}
                  {expiredInfo?.grantedAt && (
                    <div>
                      <div className="text-slate-500 font-medium">
                        {bi('Akses Dimulai', 'Access Started')}
                      </div>
                      <div className="font-semibold text-[#171E24] mt-0.5">
                        {formatJakartaTime(expiredInfo.grantedAt, lang)}
                      </div>
                    </div>
                  )}
                  {expiredInfo?.expiresAt && (
                    <div>
                      <div className="text-slate-500 font-medium">
                        {bi('Waktu Kedaluwarsa', 'Expired At')}
                      </div>
                      <div className="font-semibold text-red-600 mt-0.5">
                        {formatJakartaTime(expiredInfo.expiresAt, lang)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2 text-sm text-slate-600 leading-relaxed">
                <p className="font-semibold text-[#171E24]">
                  {bi(
                    'Ingin melanjutkan proyek atau sudah menerima kode akses baru?',
                    'Ready to move forward or already received a new access code?'
                  )}
                </p>
                <p>
                  {bi(
                    'Tim Smart Tech Digital Indonesia dapat menyiapkan proposal penawaran, jadwal pengerjaan, atau kode akses baru sesuai kebutuhan evaluasi bisnis Anda.',
                    'Smart Tech Digital Indonesia can prepare a tailored proposal, delivery timeline, or fresh access code for your business evaluation.'
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setGateTab('register');
                    setStatus('gated');
                  }}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white font-bold text-sm shadow-md shadow-[#2F70F2]/20 transition-colors cursor-pointer"
                >
                  <span>{bi('Ajukan Request Demo Baru', 'Submit Request Demo')}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={openRedeemScreen}
                  className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-[#171E24] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">vpn_key</span>
                  <span>{bi('Punya Kode Baru?', 'Have a New Code?')}</span>
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // 7. NOT FOUND / INACTIVE / ERROR
  if (status === 'not_found' || status === 'inactive' || status === 'error') {
    return (
      <div className="min-h-screen bg-[#F0F7FF] flex items-center justify-center p-6 font-sans">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 sm:p-10 max-w-lg w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#F0F7FF] text-[#2F70F2] flex items-center justify-center mx-auto mb-5">
            <span className="material-symbols-outlined text-3xl">
              {status === 'inactive'
                ? 'visibility_off'
                : status === 'not_found'
                ? 'link_off'
                : 'cloud_off'}
            </span>
          </div>
          <h1 className="text-xl font-bold text-[#171E24] mb-2">
            {status === 'inactive'
              ? bi('Demo Sedang Tidak Tersedia', 'Demo Currently Unavailable')
              : status === 'not_found'
              ? bi('Link Demo Tidak Ditemukan', 'Demo Link Not Found')
              : bi('Gagal Memverifikasi Akses Demo', 'Failed to Verify Demo Access')}
          </h1>
          <p className="text-sm text-slate-600 mb-7 leading-relaxed">
            {statusMessage ||
              bi(
                'Terjadi kesalahan saat memproses permintaan demo Anda.',
                'Something went wrong while verifying your demo access.'
              )}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {status === 'error' && (
              <button
                type="button"
                onClick={() => verifyAccess()}
                className="w-auto max-w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">refresh</span>
                <span>{bi('Coba Lagi', 'Try Again')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/demos')}
              className={`w-auto max-w-full min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${
                status === 'error'
                  ? 'border border-slate-300 hover:bg-slate-50 text-[#171E24]'
                  : 'bg-[#2F70F2] hover:bg-[#1D55CC] text-white'
              }`}
            >
              {bi('Lihat Semua Demo', 'View All Demos')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/konsultasi')}
              className="w-auto max-w-full min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-[#171E24] font-semibold text-sm transition-colors cursor-pointer"
            >
              {bi('Konsultasi Proyek', 'Project Consultation')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 8. GATED — Private Demo Information, Registration Request & Direct Code Redemption Switcher
  return (
    <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] font-sans flex flex-col overflow-x-hidden">
      {/* Top Smart Tech Brand Bar */}
      <header className="bg-white border-b border-slate-200 shadow-xs sticky top-0 z-30 safe-top">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
          >
            <div className="h-9 w-9 rounded-lg bg-[#172554] p-1.5 flex items-center justify-center shrink-0">
              <img
                src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
                alt="Smart Tech Digital Indonesia"
                width="36"
                height="36"
                decoding="async"
                className="w-full h-full object-contain block"
                onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
              />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] sm:text-sm font-bold text-[#171E24] leading-tight truncate">
                Smart Tech Digital Indonesia
              </div>
              <div className="text-[11px] text-slate-500 hidden sm:block">
                {bi('Portal Akses Private Demo', 'Private Demo Access Portal')}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSwitcher variant="light" size="sm" />
            <button
              type="button"
              onClick={() => onNavigate('/konsultasi')}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-slate-600 hover:text-[#2F70F2] transition-colors cursor-pointer"
            >
              {bi('Konsultasi', 'Consultation')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/demos')}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs sm:text-sm font-semibold text-[#2F70F2] hover:text-[#1D55CC] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Semua Demo', 'All Demos')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Private Demo Gate Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Left Column: Demo Info & Private Access Flow */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2F70F2] mb-2.5">
                <span className="material-symbols-outlined text-sm">lock</span>
                <span>
                  {bi('Private Demo · Akses Terverifikasi', 'Private Demo · Verified Access')}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold text-[#171E24] tracking-tight leading-[1.18] mb-2.5">
                {bi('Akses Eksklusif Demo Smart Tech', 'Exclusive Smart Tech Demo Access')}
              </h1>
              <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                {bi(
                  'Seluruh demo website dan aplikasi Smart Tech bersifat privat. Ajukan permintaan akses untuk ditinjau tim kami, atau masukkan kode akses khusus yang telah Anda terima melalui WhatsApp.',
                  'All Smart Tech website and mobile application demos are private. Submit an access request for review by our team, or enter the private access code you received via WhatsApp.'
                )}
              </p>
            </div>

            {/* Demo Preview Card */}
            {demoInfo && (
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-md overflow-hidden">
                <div className="relative aspect-[16/10] bg-[#171E24] overflow-hidden">
                  <DemoImage
                    src={demoInfo.thumbnail}
                    variants={demoInfo.thumbnailVariants}
                    alt={demoInfo.name}
                    accentColor={demoInfo.accentColor || '#171E24'}
                    fallbackLabel={demoInfo.name}
                    priority
                    sizes="(max-width: 1024px) 94vw, 480px"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#171E24]/90 via-[#171E24]/30 to-transparent" />
                  <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-[#171E24]/85 backdrop-blur text-white text-[11px] font-bold tracking-wide">
                      {demoInfo.id}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-[#2F70F2] text-white text-[11px] font-semibold">
                      {demoInfo.category}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <div className="text-[11px] uppercase tracking-wider text-[#00D2D3] font-semibold">
                      {bi('Demo yang Dipilih', 'Selected Demo')}
                    </div>
                    <div className="text-lg font-bold leading-snug">{demoInfo.name}</div>
                  </div>
                </div>
                <div className="p-4 sm:p-5 space-y-3.5">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {demoInfo.shortDescription}
                  </p>
                  <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[#2F70F2] text-base shrink-0">
                        vpn_key
                      </span>
                      <span>{bi('Kode akses unik via WA', 'Unique code via WhatsApp')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[#00D2D3] text-base shrink-0">
                        schedule
                      </span>
                      <span>{bi('Aktif 7 × 24 jam (168j)', 'Active 7 × 24 hrs (168h)')}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4-Step Private Access Flow */}
            <div className="rounded-xl bg-[#171E24] text-white p-5 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#00D2D3]">
                {bi('Alur Aktivasi Private Demo', 'Private Demo Activation Flow')}
              </div>
              <ol className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#2F70F2]/30 text-[#00D2D3] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    {bi(
                      'Isi formulir pengajuan akses dengan data kontak & bisnis aktif Anda.',
                      'Complete the access request form with your active contact and business details.'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#2F70F2]/30 text-[#00D2D3] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    {bi(
                      'Tim admin Smart Tech meninjau dan menyetujui pengajuan Anda.',
                      'Our team reviews and approves your access request.'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#2F70F2]/30 text-[#00D2D3] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    {isId ? (
                      <>
                        Tim kami mengirimkan <strong>kode akses khusus</strong> melalui WhatsApp.
                      </>
                    ) : (
                      <>
                        We send your <strong>private access code</strong> directly via WhatsApp.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-md bg-[#2F70F2]/30 text-[#00D2D3] font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                    4
                  </span>
                  <span>
                    {isId ? (
                      <>
                        Masukkan kode akses untuk membuka demo selama maksimal <strong>7 × 24 jam</strong>.
                      </>
                    ) : (
                      <>
                        Redeem your code to unlock the demo for up to <strong>7 × 24 hours</strong>.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            </div>
          </div>

          {/* Right Column: Segmented Mode Switcher (Register vs Redeem Access Code) */}
          <div className="lg:col-span-7 space-y-5">
            {expiredInfo && (
              <div
                role="alert"
                className="rounded-2xl bg-amber-50 border border-amber-200 p-4 sm:p-5 flex items-start gap-3 text-amber-950 shadow-xs"
              >
                <span className="material-symbols-outlined text-amber-600 text-2xl shrink-0 mt-0.5">
                  schedule
                </span>
                <div className="min-w-0 space-y-1 text-xs sm:text-sm">
                  <div className="font-extrabold text-amber-950">
                    {expiredInfo.durationHours === 6 || expiredInfo.allCategories
                      ? bi(
                          'Sesi Demo 6 Jam Anda Telah Berakhir',
                          'Your 6-Hour Demo Session Has Expired'
                        )
                      : bi(
                          'Masa Akses Demo Anda Telah Berakhir',
                          'Your Demo Access Session Has Expired'
                        )}
                  </div>
                  <p className="text-amber-900 leading-relaxed">
                    {bi(
                      'Silakan lengkapi formulir Request Demo di bawah ini untuk mengajukan akses lanjutan kepada tim SmartTech Digital Indonesia, atau masukkan kode akses baru jika Anda sudah menerimanya.',
                      'Please submit the Request Demo form below to request further access from SmartTech Digital Indonesia, or enter a new access code if you already received one.'
                    )}
                  </p>
                  {expiredInfo.expiresAt && (
                    <p className="text-[11px] font-mono text-amber-800">
                      {bi('Berakhir pada:', 'Expired at:')}{' '}
                      {formatJakartaTime(expiredInfo.expiresAt, lang)}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Mobile-Friendly Segmented Switcher */}
            <div
              role="tablist"
              aria-label={bi('Metode akses demo', 'Demo access method')}
              className="grid grid-cols-2 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-xs gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={gateTab === 'redeem'}
                onClick={() => {
                  setGateTab('redeem');
                  setSubmitError('');
                }}
                className={`min-h-[48px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  gateTab === 'redeem'
                    ? 'bg-[#171E24] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="material-symbols-outlined text-base shrink-0">vpn_key</span>
                <span className="truncate">{bi('Masukkan Kode Akses', 'Enter Access Code')}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={gateTab === 'register'}
                onClick={() => {
                  setGateTab('register');
                  setRedeemError(null);
                }}
                className={`min-h-[48px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  gateTab === 'register'
                    ? 'bg-[#2F70F2] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="material-symbols-outlined text-base shrink-0">edit_document</span>
                <span className="truncate">{bi('Ajukan Akses Demo', 'Request Demo Access')}</span>
              </button>
            </div>

            {gateTab === 'redeem' ? (
              renderRedeemFormCard(false)
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-5 sm:p-8 lg:p-9">
                <div className="flex items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-100">
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-[#171E24]">
                      {bi('Formulir Pengajuan Akses Demo', 'Demo Access Request Form')}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                      {bi(
                        'Gratis untuk evaluasi bisnis. Kode akses dikirim via WhatsApp setelah disetujui admin.',
                        'Complimentary for business evaluation. Your access code will be sent via WhatsApp upon approval.'
                      )}
                    </p>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F70F2] bg-[#F0F7FF] border border-blue-100 px-3 py-1.5 rounded-lg shrink-0">
                    <span className="material-symbols-outlined text-sm">verified_user</span>
                    {bi('Akses Privat', 'Private Access')}
                  </span>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-start gap-2.5"
                  >
                    <span className="material-symbols-outlined text-red-600 text-lg mt-0.5 shrink-0">
                      error
                    </span>
                    <span>{submitError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate className="space-y-4 sm:space-y-5">
                  {/* Anti-spam honeypot */}
                  <input
                    type="text"
                    name="company_fax"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    aria-hidden="true"
                    className="hidden"
                  />

                  {/* Demo Requested (Read-only display) */}
                  {demoInfo && (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                        {bi('Demo yang Dipilih', 'Selected Demo')}
                      </label>
                      <div className="w-full min-h-[44px] rounded-xl border border-blue-100 bg-[#F0F7FF] px-3.5 py-2.5 text-sm font-bold text-[#171E24] flex items-center justify-between gap-2">
                        <span className="truncate">{demoInfo.name}</span>
                        <span className="text-[11px] font-mono text-[#2F70F2] shrink-0">
                          {demoInfo.id}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Required Contact Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="demo-reg-fullname"
                        className="block text-sm font-semibold text-[#171E24] mb-1.5"
                      >
                        {bi('Nama Lengkap', 'Full Name')} <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="demo-reg-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          if (formErrors.fullName) setFormErrors((p) => ({ ...p, fullName: '' }));
                        }}
                        placeholder={bi('Contoh: Budi Santoso', 'e.g. Alex Morgan')}
                        className={`w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none transition ${
                          formErrors.fullName
                            ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                            : 'border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20'
                        }`}
                      />
                      {formErrors.fullName && (
                        <p className="text-xs text-red-600 mt-1">{formErrors.fullName}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="demo-reg-email"
                        className="block text-sm font-semibold text-[#171E24] mb-1.5"
                      >
                        {bi('Email Aktif', 'Active Email')} <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="demo-reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (formErrors.email) setFormErrors((p) => ({ ...p, email: '' }));
                        }}
                        placeholder={bi('budi@perusahaan.co.id', 'alex@company.com')}
                        className={`w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none transition ${
                          formErrors.email
                            ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                            : 'border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20'
                        }`}
                      />
                      {formErrors.email && (
                        <p className="text-xs text-red-600 mt-1">{formErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="demo-reg-whatsapp"
                        className="block text-sm font-semibold text-[#171E24] mb-1.5"
                      >
                        {bi('Nomor WhatsApp', 'WhatsApp Number')}{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="demo-reg-whatsapp"
                        type="tel"
                        required
                        value={whatsapp}
                        onChange={(e) => {
                          setWhatsapp(e.target.value);
                          if (formErrors.whatsapp) setFormErrors((p) => ({ ...p, whatsapp: '' }));
                        }}
                        placeholder={bi('0812 3456 7890', '+62 812 3456 7890')}
                        className={`w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none transition ${
                          formErrors.whatsapp
                            ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                            : 'border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20'
                        }`}
                      />
                      {formErrors.whatsapp && (
                        <p className="text-xs text-red-600 mt-1">{formErrors.whatsapp}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="demo-reg-business"
                        className="block text-sm font-semibold text-[#171E24] mb-1.5"
                      >
                        {bi('Nama Perusahaan', 'Company Name')}{' '}
                        <span className="text-slate-400 font-normal">
                          ({bi('Opsional', 'Optional')})
                        </span>
                      </label>
                      <input
                        id="demo-reg-business"
                        type="text"
                        value={businessName}
                        onChange={(e) => {
                          setBusinessName(e.target.value);
                          if (formErrors.businessName)
                            setFormErrors((p) => ({ ...p, businessName: '' }));
                        }}
                        placeholder={bi('Nama PT / Brand / UMKM', 'Company / Brand Name')}
                        className={`w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none transition ${
                          formErrors.businessName
                            ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                            : 'border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20'
                        }`}
                      />
                      {formErrors.businessName && (
                        <p className="text-xs text-red-600 mt-1">{formErrors.businessName}</p>
                      )}
                    </div>
                  </div>

                  {/* Service Interest & Business Category */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="demo-reg-service"
                        className="block text-sm font-semibold text-[#171E24] mb-1.5"
                      >
                        {bi('Layanan yang Diminati', 'Service of Interest')}{' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <select
                        id="demo-reg-service"
                        value={selectedService}
                        onChange={(e) => setSelectedService(e.target.value)}
                        className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none"
                      >
                        {SERVICE_OPTIONS.map((service) => (
                          <option key={service} value={service}>
                            {isId ? DEMO_OPTION_LABELS_ID[service] || service : service}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="demo-reg-category"
                        className="block text-sm font-semibold text-[#171E24] mb-1.5"
                      >
                        {bi('Kategori Bisnis', 'Business Category')}
                      </label>
                      <select
                        id="demo-reg-category"
                        value={businessCategory}
                        onChange={(e) => setBusinessCategory(e.target.value)}
                        className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none"
                      >
                        <option value="">
                          {bi('Pilih Kategori Bisnis', 'Select Business Category')}
                        </option>
                        {demoInfo?.category &&
                          !BUSINESS_CATEGORIES.includes(demoInfo.category) && (
                            <option value={demoInfo.category}>{demoInfo.category}</option>
                          )}
                        {BUSINESS_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {isId ? DEMO_OPTION_LABELS_ID[cat] || cat : cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Optional Website */}
                  <div>
                    <label
                      htmlFor="demo-reg-website"
                      className="block text-sm font-semibold text-[#171E24] mb-1.5"
                    >
                      {bi('Website Bisnis Saat Ini', 'Current Business Website')}{' '}
                      <span className="text-slate-400 font-normal">
                        ({bi('Opsional', 'Optional')})
                      </span>
                    </label>
                    <input
                      id="demo-reg-website"
                      type="text"
                      value={businessWebsite}
                      onChange={(e) => {
                        setBusinessWebsite(e.target.value);
                        if (formErrors.businessWebsite)
                          setFormErrors((p) => ({ ...p, businessWebsite: '' }));
                      }}
                      placeholder={bi('https://bisnisanda.co.id', 'https://yourcompany.com')}
                      className={`w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] outline-none transition ${
                        formErrors.businessWebsite
                          ? 'border-red-400 focus:ring-2 focus:ring-red-200'
                          : 'border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20'
                      }`}
                    />
                    {formErrors.businessWebsite && (
                      <p className="text-xs text-red-600 mt-1">{formErrors.businessWebsite}</p>
                    )}
                  </div>

                  {/* Optional Marketing Referral Code */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="demo-reg-referral"
                        className="block text-sm font-semibold text-[#171E24]"
                      >
                        {bi('Kode Referral Marketing', 'Marketing Referral Code')}{' '}
                        <span className="text-slate-400 font-normal">
                          ({bi('Opsional', 'Optional')})
                        </span>
                      </label>
                      {referralCode && (
                        <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          {bi('Atribusi:', 'Attributed:')} {referralCode.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <input
                      id="demo-reg-referral"
                      type="text"
                      value={referralCode}
                      onChange={(e) =>
                        setReferralCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                      }
                      placeholder={bi(
                        'Contoh: BUDI10 (otomatis terisi dari link referral)',
                        'e.g. PARTNER10 (auto-filled from referral link)'
                      )}
                      className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm font-mono uppercase text-[#171E24] focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none transition"
                    />
                  </div>

                  {/* Optional Additional Message / Business Needs */}
                  <div>
                    <label
                      htmlFor="demo-reg-notes"
                      className="block text-sm font-semibold text-[#171E24] mb-1.5"
                    >
                      {bi('Pesan / Kebutuhan Tambahan', 'Notes / Additional Message')}{' '}
                      <span className="text-slate-400 font-normal">
                        ({bi('Opsional', 'Optional')})
                      </span>
                    </label>
                    <textarea
                      id="demo-reg-notes"
                      rows={3}
                      maxLength={1000}
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      placeholder={bi(
                        'Ceritakan singkat fitur yang ingin Anda lihat atau kebutuhan bisnis Anda...',
                        'Briefly share the features you want to see or your business needs...'
                      )}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-[#171E24] focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none transition resize-y"
                    />
                  </div>

                  {/* Mandatory Privacy Consent Checkbox */}
                  <div className="rounded-xl bg-[#F0F7FF] border border-blue-100 p-4">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input
                        id="demo-reg-consent"
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => {
                          setConsent(e.target.checked);
                          if (formErrors.consent) setFormErrors((p) => ({ ...p, consent: '' }));
                        }}
                        className="mt-0.5 h-5 w-5 rounded border-slate-300 text-[#2F70F2] focus:ring-[#2F70F2] shrink-0"
                      />
                      <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {isId ? (
                          <>
                            Saya menyetujui{' '}
                            <button
                              type="button"
                              onClick={() => onNavigate('/privacy')}
                              className="font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                            >
                              Kebijakan Privasi
                            </button>{' '}
                            dan bersedia dihubungi tim Smart Tech Digital Indonesia melalui WhatsApp untuk pengiriman kode akses demo &amp; konsultasi.{' '}
                            <span className="text-red-500">*</span>
                          </>
                        ) : (
                          <>
                            I agree to the{' '}
                            <button
                              type="button"
                              onClick={() => onNavigate('/privacy')}
                              className="font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                            >
                              Privacy Policy
                            </button>{' '}
                            and consent to being contacted by Smart Tech Digital Indonesia via WhatsApp for demo access code delivery and consultation.{' '}
                            <span className="text-red-500">*</span>
                          </>
                        )}
                      </span>
                    </label>
                    {formErrors.consent && (
                      <p className="text-xs text-red-600 mt-2 pl-8">{formErrors.consent}</p>
                    )}
                  </div>

                  {/* Submit CTA */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full min-h-[50px] py-3.5 px-6 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white font-bold text-base shadow-md shadow-[#2F70F2]/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin shrink-0" />
                        <span>{bi('Mengirim Pengajuan Akses...', 'Submitting Access Request...')}</span>
                      </>
                    ) : (
                      <>
                        <span>{bi('Ajukan Akses Demo', 'Request Demo Access')}</span>
                        <span className="material-symbols-outlined text-lg shrink-0">send</span>
                      </>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                    <span>
                      {bi(
                        'Private demo · Kode akses unik via WhatsApp',
                        'Private demo · Unique access code via WhatsApp'
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('/privacy')}
                      className="hover:text-[#2F70F2] underline underline-offset-2 cursor-pointer"
                    >
                      {bi(
                        'Kebijakan Privasi & Penghapusan Data',
                        'Privacy Policy & Data Deletion'
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Returning Prospect Status Check (No URL Token Exposure) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
              <button
                type="button"
                onClick={() => {
                  setShowStatusCheck((prev) => !prev);
                  setLookupError('');
                }}
                aria-expanded={showStatusCheck}
                className="w-full flex items-center justify-between gap-3 text-left cursor-pointer min-h-[44px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-[#2F70F2] text-xl shrink-0">
                    manage_search
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#171E24]">
                      {bi('Cek Status Pengajuan Sebelumnya', 'Check Existing Request Status')}
                    </div>
                    <div className="text-xs text-slate-500">
                      {bi(
                        'Masukkan ID Pengajuan & Email untuk melihat status persetujuan atau melanjutkan sesi aktif.',
                        'Enter your Request ID and email to check approval status or resume an active session.'
                      )}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                    showStatusCheck ? 'rotate-180 text-[#2F70F2]' : 'rotate-0 text-slate-400'
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showStatusCheck && (
                <form
                  onSubmit={handleLookupStatus}
                  className="mt-4 pt-4 border-t border-slate-100 space-y-3"
                >
                  {lookupError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-base shrink-0">error</span>
                      <span>{lookupError}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#171E24] mb-1">
                        {bi('ID Pengajuan', 'Request ID')}
                      </label>
                      <input
                        type="text"
                        required
                        value={lookupRequestId}
                        onChange={(e) => setLookupRequestId(e.target.value)}
                        placeholder={bi('Contoh: DREQ-2026-0001', 'e.g. DREQ-2026-0001')}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-base sm:text-sm font-mono text-[#171E24] outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#171E24] mb-1">
                        {bi('Email Aktif', 'Active Email')}
                      </label>
                      <input
                        type="email"
                        required
                        value={lookupEmail}
                        onChange={(e) => setLookupEmail(e.target.value)}
                        placeholder={bi('nama@perusahaan.co.id', 'name@company.com')}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2 text-base sm:text-sm text-[#171E24] outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="w-auto max-w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#171E24] hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-base">
                      {lookupLoading ? 'progress_activity' : 'verified'}
                    </span>
                    <span>
                      {lookupLoading
                        ? bi('Memeriksa...', 'Checking...')
                        : bi('Cek Status Pengajuan', 'Check Request Status')}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
