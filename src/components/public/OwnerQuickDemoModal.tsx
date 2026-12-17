import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Building2,
  Check,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { OwnerDemoCodeRecord } from '../../types';
import { DEMO_CATEGORY_OPTIONS } from '../../lib/demoCategoryMap';
import { useLanguage } from '../../i18n';

interface OwnerQuickDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ModalStep = 'checking' | 'verify' | 'generator';

interface VerifiedSessionInfo {
  email: string;
  name: string;
  role: string;
  expiresAt: string;
}

const REQUEST_TIMEOUT_MS = 12000;
const LIST_TIMEOUT_MS = 10000;
const RECOVERY_TIMEOUT_MS = 6000;

let clientReqSeq = 0;

function createClientRequestId(prefix: 'ODC-S' | 'ODC-V' | 'ODC-L' | 'ODC-G' | 'ODC-X'): string {
  clientReqSeq += 1;
  const ts = Date.now().toString(36).toUpperCase();
  try {
    const bytes = new Uint8Array(3);
    window.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    return `${prefix}-${ts}-${hex}`;
  } catch {
    return `${prefix}-${ts}-${String(clientReqSeq).padStart(4, '0')}`;
  }
}

function formatWibDateTime(iso?: string, isId = true): string {
  if (!iso) return '-';
  try {
    return (
      new Intl.DateTimeFormat(isId ? 'id-ID' : 'en-GB', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(iso)) + ' WIB'
    );
  } catch {
    return iso;
  }
}

function formatMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

async function parseSafeJson(res: Response): Promise<any | null> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return null;
  }
  return res.json().catch(() => null);
}

export const OwnerQuickDemoModal: React.FC<OwnerQuickDemoModalProps> = ({ isOpen, onClose }) => {
  const { bi, isId } = useLanguage();

  const [step, setStep] = useState<ModalStep>('checking');
  const [adminEmail, setAdminEmail] = useState('');
  const [secretPin, setSecretPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [verifiedSession, setVerifiedSession] = useState<VerifiedSessionInfo | null>(null);
  const [sessionRemainingSec, setSessionRemainingSec] = useState(0);

  const [latestCode, setLatestCode] = useState<OwnerDemoCodeRecord | null>(null);
  const [recentCodes, setRecentCodes] = useState<OwnerDemoCodeRecord[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [revokingCode, setRevokingCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Path B: Sales customer identity + target demo category inputs
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerWhatsapp, setCustomerWhatsapp] = useState('');
  const [customerBusiness, setCustomerBusiness] = useState('');
  const [demoCategory, setDemoCategory] = useState<string>(DEMO_CATEGORY_OPTIONS[0].key);
  const [expiresInDays, setExpiresInDays] = useState<number>(7);

  const [error, setError] = useState('');
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<'generate' | 'load' | null>(null);

  const isMountedRef = useRef(true);
  const inFlightGenerateRef = useRef(false);
  const inFlightLoadRef = useRef(false);
  const activeControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeControllerRef.current?.abort();
    };
  }, []);

  // Countdown timer for active 15-minute verified session
  useEffect(() => {
    if (!isOpen || step !== 'generator') return;
    const interval = window.setInterval(() => {
      setSessionRemainingSec((prev) => {
        if (prev <= 0) return 0;
        if (prev === 1) {
          setVerifiedSession(null);
          setSecretPin('');
          setShowPin(false);
          setStep('verify');
          setError(
            bi(
              'Sesi verifikasi 15 menit telah berakhir. Silakan masukkan email Admin dan PIN kembali.',
              'Your 15-minute verification session has expired. Please enter your Admin email and PIN again.'
            )
          );
          setErrorRequestId(null);
          setLastFailedAction(null);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [bi, isOpen, step]);

  const handleSessionExpired = useCallback(
    (msg?: string) => {
      setVerifiedSession(null);
      setSessionRemainingSec(0);
      setSecretPin('');
      setShowPin(false);
      setStep('verify');
      setError(
        msg ||
          bi(
            'Sesi verifikasi telah berakhir. Silakan masukkan email Admin dan PIN kembali.',
            'Verification session has expired. Please enter your Admin email and PIN again.'
          )
      );
      setLastFailedAction(null);
    },
    [bi]
  );

  const loadCodes = useCallback(
    async (options?: { silent?: boolean; timeoutMs?: number }): Promise<OwnerDemoCodeRecord[] | null> => {
      if (inFlightLoadRef.current) return null;
      inFlightLoadRef.current = true;
      if (!options?.silent) {
        setLoadingList(true);
        setError('');
        setErrorRequestId(null);
        setLastFailedAction(null);
      }

      const clientRequestId = createClientRequestId('ODC-L');
      const controller = new AbortController();
      const timeoutId = window.setTimeout(
        () => controller.abort(),
        options?.timeoutMs ?? LIST_TIMEOUT_MS
      );

      try {
        const res = await fetch('/api/owner-demo-codes', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'SmartTechDemoGenerator',
            'X-Request-Id': clientRequestId,
          },
        });
        const json = await parseSafeJson(res);
        const respRequestId =
          (typeof json?.requestId === 'string' && json.requestId) ||
          res.headers.get('x-request-id') ||
          clientRequestId;
        if (!isMountedRef.current) return null;

        if (res.status === 401) {
          handleSessionExpired(json?.error);
          return null;
        }

        if (!res.ok || !json?.success) {
          if (!options?.silent) {
            setError(
              json?.error ||
                bi('Gagal memuat daftar kode demo. Silakan coba lagi.', 'Failed to load demo codes.')
            );
            setErrorRequestId(respRequestId);
            setLastFailedAction('load');
          }
          return null;
        }

        if (typeof json?.session?.remainingSec === 'number') {
          setSessionRemainingSec(json.session.remainingSec);
        }

        const list: OwnerDemoCodeRecord[] = Array.isArray(json.data?.codes) ? json.data.codes : [];
        setRecentCodes(list);
        setLatestCode((prev) => {
          if (!prev) return list[0] || null;
          return list.find((c) => c.id === prev.id) || list[0] || prev;
        });
        return list;
      } catch (err: any) {
        if (!isMountedRef.current) return null;
        if (!options?.silent) {
          setError(
            err?.name === 'AbortError'
              ? bi(
                  'Permintaan memuat daftar kode terlalu lama. Silakan coba lagi.',
                  'Loading demo codes timed out. Please try again.'
                )
              : bi(
                  'Koneksi ke server terputus. Periksa jaringan internet Anda lalu coba lagi.',
                  'Unable to connect to the server. Please check your internet connection.'
                )
          );
          setErrorRequestId(clientRequestId);
          setLastFailedAction('load');
        }
        return null;
      } finally {
        window.clearTimeout(timeoutId);
        inFlightLoadRef.current = false;
        if (isMountedRef.current && !options?.silent) {
          setLoadingList(false);
        }
      }
    },
    [bi, handleSessionExpired]
  );

  // Always verify session status directly with backend on modal open (never trust client-side flags)
  const checkExistingSession = useCallback(async () => {
    setStep('checking');
    setError('');
    setErrorRequestId(null);
    setLastFailedAction(null);
    const clientRequestId = createClientRequestId('ODC-S');
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), LIST_TIMEOUT_MS);

    try {
      const res = await fetch('/api/owner-demo-codes/session', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
          'X-Request-Id': clientRequestId,
        },
      });
      const json = await parseSafeJson(res);
      if (!isMountedRef.current) return;

      if (res.ok && json?.success && json?.verified && json?.session) {
        setVerifiedSession({
          email: json.session.email,
          name: json.session.name,
          role: json.session.role,
          expiresAt: json.session.expiresAt,
        });
        setAdminEmail(json.session.email || '');
        setSessionRemainingSec(Number(json.session.remainingSec || 0));
        setStep('generator');
        loadCodes();
        return;
      }

      setVerifiedSession(null);
      setSessionRemainingSec(0);
      setStep('verify');
    } catch {
      if (!isMountedRef.current) return;
      setStep('verify');
    } finally {
      window.clearTimeout(timeoutId);
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    }
  }, [loadCodes]);

  useEffect(() => {
    if (isOpen) {
      setCopiedCode(null);
      setSecretPin('');
      setShowPin(false);
      checkExistingSession();
    } else {
      setSecretPin('');
      setShowPin(false);
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
    }
  }, [isOpen, checkExistingSession]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !generating && !verifying && !loggingOut) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, generating, verifying, loggingOut, onClose]);

  const handleVerifyAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;

    const cleanEmail = adminEmail.trim().toLowerCase();
    const cleanPin = secretPin.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !cleanPin) {
      setError(
        bi(
          'Masukkan email Admin dan PIN rahasia generator terlebih dahulu.',
          'Please enter both the Admin email and the secret generator PIN.'
        )
      );
      setErrorRequestId(null);
      return;
    }

    setVerifying(true);
    setError('');
    setErrorRequestId(null);
    setLastFailedAction(null);

    const clientRequestId = createClientRequestId('ODC-V');
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch('/api/owner-demo-codes/verify', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
          'X-Request-Id': clientRequestId,
        },
        body: JSON.stringify({ email: cleanEmail, pin: cleanPin }),
      });
      const json = await parseSafeJson(res);
      const respRequestId =
        (typeof json?.requestId === 'string' && json.requestId) ||
        res.headers.get('x-request-id') ||
        clientRequestId;
      if (!isMountedRef.current) return;

      if (!res.ok || !json?.success || !json?.session) {
        setSecretPin('');
        setShowPin(false);
        setError(
          json?.error ||
            bi(
              'Verifikasi gagal. Periksa kembali data yang Anda masukkan.',
              'Verification failed. Please check the details you entered.'
            )
        );
        setErrorRequestId(respRequestId);
        return;
      }

      // Immediately purge PIN from React state after backend verification succeeds
      setSecretPin('');
      setShowPin(false);
      setVerifiedSession({
        email: json.session.email,
        name: json.session.name,
        role: json.session.role,
        expiresAt: json.session.expiresAt,
      });
      setSessionRemainingSec(Number(json.session.expiresInSec || 900));
      setError('');
      setErrorRequestId(null);
      setStep('generator');
      loadCodes();
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setSecretPin('');
      setShowPin(false);
      setError(
        err?.name === 'AbortError'
          ? bi(
              'Verifikasi memakan waktu terlalu lama. Silakan coba lagi.',
              'Verification timed out. Please try again.'
            )
          : bi(
              'Koneksi ke server terputus. Periksa jaringan internet Anda lalu coba lagi.',
              'Unable to connect to the server. Please check your internet connection.'
            )
      );
      setErrorRequestId(clientRequestId);
    } finally {
      window.clearTimeout(timeoutId);
      if (activeControllerRef.current === controller) activeControllerRef.current = null;
      if (isMountedRef.current) setVerifying(false);
    }
  };

  const handleGenerate = useCallback(async () => {
    if (inFlightGenerateRef.current || generating) return;

    const cleanName = customerName.trim();
    const cleanEmail = customerEmail.trim().toLowerCase();
    const cleanWa = customerWhatsapp.trim();
    const cleanBusiness = customerBusiness.trim();
    const waDigits = cleanWa.replace(/\D/g, '');

    if (cleanName.length < 2) {
      setError(bi('Nama calon pelanggan wajib diisi minimal 2 karakter.', 'Customer full name is required (min. 2 characters).'));
      setErrorRequestId(null);
      setLastFailedAction(null);
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(bi('Email calon pelanggan wajib diisi dengan format yang valid.', 'A valid customer email address is required.'));
      setErrorRequestId(null);
      setLastFailedAction(null);
      return;
    }
    if (waDigits.length < 8 || waDigits.length > 16) {
      setError(bi('Nomor WhatsApp calon pelanggan wajib diisi (8–16 digit).', 'A valid customer WhatsApp number is required (8–16 digits).'));
      setErrorRequestId(null);
      setLastFailedAction(null);
      return;
    }
    if (cleanBusiness.length < 2) {
      setError(bi('Nama bisnis / perusahaan calon pelanggan wajib diisi.', 'Customer business / company name is required.'));
      setErrorRequestId(null);
      setLastFailedAction(null);
      return;
    }
    if (!demoCategory) {
      setError(bi('Pilih kategori demo yang sesuai untuk pelanggan.', 'Please select a target demo category.'));
      setErrorRequestId(null);
      setLastFailedAction(null);
      return;
    }

    inFlightGenerateRef.current = true;
    setGenerating(true);
    setError('');
    setErrorRequestId(null);
    setLastFailedAction(null);

    const requestStartedAt = Date.now();
    const clientRequestId = createClientRequestId('ODC-G');
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch('/api/owner-demo-codes/generate', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
          'X-Request-Id': clientRequestId,
        },
        body: JSON.stringify({
          customerName: cleanName,
          customerEmail: cleanEmail,
          customerWhatsapp: cleanWa,
          customerBusiness: cleanBusiness,
          demoCategory,
          expiresInDays,
        }),
      });
      const json = await parseSafeJson(res);
      const respRequestId =
        (typeof json?.requestId === 'string' && json.requestId) ||
        res.headers.get('x-request-id') ||
        clientRequestId;
      if (!isMountedRef.current) return;

      if (res.status === 401) {
        handleSessionExpired(json?.error);
        return;
      }

      if (!res.ok || !json?.success || !json?.data?.code) {
        if (res.status === 504) {
          const verified = await loadCodes({ silent: true, timeoutMs: RECOVERY_TIMEOUT_MS });
          const recovered = verified?.find(
            (item) => Date.parse(item.createdAt || '') >= requestStartedAt - 2000
          );
          if (recovered && isMountedRef.current) {
            setLatestCode(recovered);
            setError('');
            setErrorRequestId(null);
            setLastFailedAction(null);
            return;
          }
        }
        setError(
          json?.error ||
            bi(
              'Terjadi gangguan pada server saat menghasilkan kode demo. Silakan coba lagi.',
              'A server error occurred while generating the demo code. Please try again.'
            )
        );
        setErrorRequestId(respRequestId);
        setLastFailedAction(res.status >= 500 ? 'generate' : null);
        return;
      }

      // STRICT RULE: Only show & record the generated code; NEVER open a demo or set customer access!
      const created = json.data as OwnerDemoCodeRecord;
      setLatestCode(created);
      setRecentCodes((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setCustomerName('');
      setCustomerEmail('');
      setCustomerWhatsapp('');
      setCustomerBusiness('');
      setError('');
      setErrorRequestId(null);
      setLastFailedAction(null);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      const isTimeout = err?.name === 'AbortError';
      if (isTimeout) {
        const verified = await loadCodes({ silent: true, timeoutMs: RECOVERY_TIMEOUT_MS });
        const recovered = verified?.find(
          (item) => Date.parse(item.createdAt || '') >= requestStartedAt - 2000
        );
        if (recovered && isMountedRef.current) {
          setLatestCode(recovered);
          setError('');
          setErrorRequestId(null);
          setLastFailedAction(null);
          return;
        }
        setError(
          bi(
            'Permintaan memakan waktu terlalu lama. Silakan coba lagi.',
            'The request took too long to complete. Please try again.'
          )
        );
      } else {
        setError(
          bi(
            'Koneksi ke server terputus. Periksa jaringan internet Anda lalu coba lagi.',
            'Unable to connect to the server. Please check your internet connection.'
          )
        );
      }
      setErrorRequestId(clientRequestId);
      setLastFailedAction('generate');
    } finally {
      window.clearTimeout(timeoutId);
      if (activeControllerRef.current === controller) activeControllerRef.current = null;
      inFlightGenerateRef.current = false;
      if (isMountedRef.current) setGenerating(false);
    }
  }, [
    bi,
    customerBusiness,
    customerEmail,
    customerName,
    customerWhatsapp,
    demoCategory,
    expiresInDays,
    generating,
    handleSessionExpired,
    loadCodes,
  ]);

  const handleRevokeCode = useCallback(
    async (codeValue: string) => {
      if (revokingCode) return;
      setRevokingCode(codeValue);
      setError('');
      setErrorRequestId(null);
      const clientRequestId = createClientRequestId('ODC-X');
      try {
        const res = await fetch(`/api/owner-demo-codes/${encodeURIComponent(codeValue)}/revoke`, {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'SmartTechDemoGenerator',
            'X-Request-Id': clientRequestId,
          },
          body: JSON.stringify({ reason: 'Dicabut dari panel Sales Generator' }),
        });
        const json = await parseSafeJson(res);
        if (!isMountedRef.current) return;
        if (res.status === 401) {
          handleSessionExpired(json?.error);
          return;
        }
        if (!res.ok || !json?.success || !json?.data) {
          setError(json?.error || bi('Gagal mencabut kode demo.', 'Failed to revoke demo code.'));
          return;
        }
        const updated = json.data as OwnerDemoCodeRecord;
        setRecentCodes((prev) => prev.map((c) => (c.code === updated.code ? updated : c)));
        setLatestCode((prev) => (prev && prev.code === updated.code ? updated : prev));
      } catch {
        if (isMountedRef.current) {
          setError(bi('Gagal menghubungi server untuk mencabut kode.', 'Unable to reach server to revoke code.'));
        }
      } finally {
        if (isMountedRef.current) setRevokingCode(null);
      }
    },
    [bi, handleSessionExpired, revokingCode]
  );

  const handleLogoutSession = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    const clientRequestId = createClientRequestId('ODC-X');
    try {
      await fetch('/api/owner-demo-codes/logout', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
          'X-Request-Id': clientRequestId,
        },
        body: JSON.stringify({}),
      });
    } catch {
      // Ignore network errors on logout and still clear UI session
    } finally {
      if (isMountedRef.current) {
        setLoggingOut(false);
        setVerifiedSession(null);
        setSessionRemainingSec(0);
        setRecentCodes([]);
        setLatestCode(null);
        setSecretPin('');
        setShowPin(false);
        setError('');
        setErrorRequestId(null);
        setStep('verify');
      }
    }
  };

  const handleCopy = async (codeValue: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(codeValue);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = codeValue;
        textarea.readOnly = true;
        textarea.setAttribute('aria-hidden', 'true');
        textarea.style.position = 'fixed';
        textarea.style.top = '0';
        textarea.style.left = '-9999px';
        textarea.style.opacity = '0';
        textarea.style.fontSize = '16px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, 99999);
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!copied) throw new Error('Clipboard copy rejected');
      }
      setCopiedCode(codeValue);
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedCode((prev) => (prev === codeValue ? null : prev));
        }
      }, 2200);
    } catch {
      setError(
        bi(
          'Gagal menyalin otomatis. Tekan dan tahan kode untuk menyalin secara manual.',
          'Unable to copy automatically. Tap and hold the code to copy it manually.'
        )
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#172554]/65 backdrop-blur-xs overflow-x-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-quick-demo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !generating && !verifying && !loggingOut) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[440px] max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-2xl bg-white text-[#171E24] border border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[#172554] text-white sticky top-0 z-10">
          <div className="min-w-0 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-[#00D2D3]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3
                id="owner-quick-demo-title"
                className="font-heading font-bold text-sm text-white leading-tight truncate"
              >
                Generate Demo Code
              </h3>
              <p className="text-[11px] text-blue-100/80 mt-0.5 truncate">
                {step === 'generator'
                  ? bi('Sesi Administrator Aktif', 'Active Administrator Session')
                  : bi('PT. SmartTech Digital Indonesia', 'PT. SmartTech Digital Indonesia')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('Tutup panel Generate Demo Code', 'Close Generate Demo Code panel')}
            className="min-w-[44px] min-h-[44px] -mr-1.5 rounded-lg hover:bg-white/10 inline-flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer touch-manipulation"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed space-y-2"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <span className="break-words block">{error}</span>
                  {errorRequestId && (
                    <span className="block font-mono text-[10px] text-rose-700/80 select-all">
                      Ref: {errorRequestId}
                    </span>
                  )}
                </div>
              </div>
              {step === 'generator' && lastFailedAction && (
                <div>
                  <button
                    type="button"
                    id="btn-retry-owner-demo-code"
                    onClick={() => (lastFailedAction === 'load' ? loadCodes() : handleGenerate())}
                    disabled={generating || loadingList}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{bi('Coba Lagi', 'Try Again')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 0: Checking existing 15-min backend session */}
          {step === 'checking' && (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-slate-500 text-xs">
              <Loader2 className="w-6 h-6 text-[#2F70F2] animate-spin" aria-hidden="true" />
              <span>{bi('Memeriksa sesi administrator...', 'Checking administrator session...')}</span>
            </div>
          )}

          {/* STEP 1: Verify Admin Email + Secret Generator PIN */}
          {step === 'verify' && (
            <form onSubmit={handleVerifyAccess} className="space-y-4" autoComplete="off">
              <div className="rounded-xl bg-[#F0F7FF] border border-blue-100 p-3.5 text-xs text-slate-700 leading-relaxed flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#2F70F2] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {bi(
                    'Verifikasi akses administrator untuk membuat kode demo pelanggan.',
                    'Verify administrator access to generate customer demo codes.'
                  )}
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="demo-gen-admin-email"
                  className="block text-xs font-semibold text-[#172554]"
                >
                  {bi('Email Admin', 'Admin Email')}
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="demo-gen-admin-email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@smarttech.id"
                    disabled={verifying}
                    className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none text-base text-[#171E24] placeholder:text-slate-400 bg-white transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="demo-gen-secret-pin"
                  className="block text-xs font-semibold text-[#172554]"
                >
                  {bi('PIN Rahasia Generator', 'Secret Generator PIN')}
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="demo-gen-secret-pin"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="current-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={secretPin}
                    onChange={(e) => setSecretPin(e.target.value)}
                    placeholder={bi('Masukkan PIN rahasia', 'Enter secret PIN')}
                    disabled={verifying}
                    className="w-full min-h-[48px] pl-10 pr-12 py-2.5 rounded-xl border border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none text-base text-[#171E24] placeholder:text-slate-400 bg-white transition-colors"
                  />
                  <button
                    type="button"
                    id="btn-toggle-demo-gen-pin"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={
                      showPin
                        ? bi('Sembunyikan PIN', 'Hide PIN')
                        : bi('Tampilkan PIN', 'Show PIN')
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] rounded-lg text-slate-500 hover:text-[#172554] inline-flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                  >
                    {showPin ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                id="btn-verify-admin-pin"
                disabled={verifying}
                aria-busy={verifying}
                className="w-full min-h-[50px] px-4 py-3 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-65 text-white text-sm font-bold shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
              >
                {verifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>{bi('Memverifikasi...', 'Verifying...')}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{bi('Verifikasi & Masuk', 'Verify & Enter')}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: Mini Generator Dashboard (Active 15-Min Session) */}
          {step === 'generator' && (
            <div className="space-y-4">
              {/* Active Session Status & Remaining Time + Logout */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px]">
                <div className="min-w-0 flex items-center gap-2 text-emerald-900">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span className="font-mono font-semibold truncate max-w-[175px]">
                    {verifiedSession?.email || adminEmail}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    aria-label={bi('Sisa waktu sesi', 'Session remaining time')}
                    className="inline-flex items-center gap-1 font-mono font-bold text-emerald-800 bg-white/85 px-2 py-0.5 rounded-md border border-emerald-200"
                  >
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {formatMmSs(sessionRemainingSec)}
                  </span>
                  <button
                    type="button"
                    id="btn-logout-demo-generator"
                    onClick={handleLogoutSession}
                    disabled={loggingOut}
                    title={bi('Akhiri sesi generator', 'End generator session')}
                    className="min-h-[32px] px-2.5 py-1 rounded-md text-slate-700 hover:text-rose-700 hover:bg-white transition-colors inline-flex items-center gap-1 font-semibold cursor-pointer touch-manipulation"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>

              {/* Path B Sales Customer & Target Demo Category Form */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#172554]">
                  {bi('Data Calon Pelanggan & Kategori Demo', 'Customer Identity & Demo Category')}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="relative">
                    <User
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="sales-demo-customer-name"
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={bi('Nama Pelanggan *', 'Customer Name *')}
                      disabled={generating}
                      className="w-full min-h-[44px] pl-8.5 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-[#171E24] placeholder:text-slate-400 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Mail
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="sales-demo-customer-email"
                      type="email"
                      inputMode="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder={bi('Email Pelanggan *', 'Customer Email *')}
                      disabled={generating}
                      className="w-full min-h-[44px] pl-8.5 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-[#171E24] placeholder:text-slate-400 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Phone
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="sales-demo-customer-whatsapp"
                      type="tel"
                      inputMode="tel"
                      value={customerWhatsapp}
                      onChange={(e) => setCustomerWhatsapp(e.target.value)}
                      placeholder={bi('WhatsApp Pelanggan *', 'Customer WhatsApp *')}
                      disabled={generating}
                      className="w-full min-h-[44px] pl-8.5 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-[#171E24] placeholder:text-slate-400 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                  <div className="relative">
                    <Building2
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="sales-demo-customer-business"
                      type="text"
                      value={customerBusiness}
                      onChange={(e) => setCustomerBusiness(e.target.value)}
                      placeholder={bi('Nama Bisnis / PT *', 'Business / Company *')}
                      disabled={generating}
                      className="w-full min-h-[44px] pl-8.5 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-[#171E24] placeholder:text-slate-400 focus:border-[#2F70F2] outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2 relative">
                    <Layers
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <select
                      id="sales-demo-category"
                      value={demoCategory}
                      onChange={(e) => setDemoCategory(e.target.value)}
                      disabled={generating}
                      aria-label={bi('Kategori Demo', 'Demo Category')}
                      className="w-full min-h-[44px] pl-8.5 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-[#171E24] focus:border-[#2F70F2] outline-none"
                    >
                      {DEMO_CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {isId ? opt.labelId : opt.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                  <select
                    id="sales-demo-expiry-days"
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(Number(e.target.value) || 7)}
                    disabled={generating}
                    aria-label={bi('Masa Berlaku Kode', 'Code Expiry')}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white text-base sm:text-xs text-[#171E24] focus:border-[#2F70F2] outline-none"
                  >
                    <option value={1}>{bi('Berlaku 24 Jam', 'Valid 24 Hours')}</option>
                    <option value={3}>{bi('Berlaku 3 Hari', 'Valid 3 Days')}</option>
                    <option value={7}>{bi('Berlaku 7 Hari', 'Valid 7 Days')}</option>
                    <option value={14}>{bi('Berlaku 14 Hari', 'Valid 14 Days')}</option>
                  </select>
                </div>
              </div>

              {/* Primary Generate Action */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  id="btn-generate-owner-demo-code"
                  onClick={handleGenerate}
                  disabled={generating}
                  aria-busy={generating}
                  className="flex-1 min-h-[50px] px-4 py-3 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-65 disabled:cursor-not-allowed text-white text-sm font-bold shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
                >
                  {generating ? (
                    <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {generating
                      ? bi('Membuat kode baru...', 'Generating new code...')
                      : 'Generate New Code'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => loadCodes()}
                  disabled={loadingList || generating}
                  aria-label={bi('Muat ulang riwayat kode', 'Refresh code history')}
                  className="min-h-[50px] w-[50px] rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-600 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer touch-manipulation"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>

              {/* Highlighted Latest Generated Code */}
              {latestCode ? (
                <div className="rounded-2xl bg-[#F0F7FF] border border-blue-200 p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {bi('Kode Demo Terbaru', 'Latest Demo Code')}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                        latestCode.status === 'REVOKED'
                          ? 'bg-rose-100 text-rose-800'
                          : latestCode.status === 'USED'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          latestCode.status === 'REVOKED'
                            ? 'bg-rose-600'
                            : latestCode.status === 'USED'
                              ? 'bg-slate-500'
                              : 'bg-emerald-600'
                        }`}
                      />
                      {latestCode.status === 'REVOKED'
                        ? bi('REVOKED · Dicabut', 'REVOKED')
                        : latestCode.status === 'USED'
                          ? bi('USED · Sudah Digunakan', 'USED · Redeemed')
                          : bi('ACTIVE · Siap Digunakan', 'ACTIVE · Ready')}
                    </span>
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3 py-2.5 sm:px-3.5 sm:py-3">
                    <span
                      id="owner-generated-demo-code"
                      className="font-mono font-extrabold text-lg sm:text-2xl tracking-[0.08em] sm:tracking-[0.12em] text-[#172554] select-all break-all"
                    >
                      {latestCode.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(latestCode.code)}
                      className="min-h-[44px] px-4 py-2 rounded-lg bg-[#172554] hover:bg-[#2F70F2] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer touch-manipulation"
                    >
                      {copiedCode === latestCode.code ? (
                        <>
                          <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{bi('Disalin', 'Copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{bi('Salin', 'Copy')}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-600 space-y-1 leading-relaxed">
                    {latestCode.demoCategoryLabel && (
                      <div className="font-semibold text-[#172554]">
                        {bi('Kategori Demo:', 'Demo Category:')} {latestCode.demoCategoryLabel}
                      </div>
                    )}
                    {latestCode.customerName && (
                      <div>
                        {bi('Calon Pelanggan:', 'Customer:')} {latestCode.customerName}
                        {latestCode.customerBusiness ? ` (${latestCode.customerBusiness})` : ''}
                      </div>
                    )}
                    <div>
                      {bi('Waktu pembuatan:', 'Created:')}{' '}
                      {formatWibDateTime(latestCode.createdAt, isId)}
                      {latestCode.expiresAt
                        ? ` · ${bi('Berlaku s/d', 'Expires')}: ${formatWibDateTime(latestCode.expiresAt, isId)}`
                        : ''}
                    </div>
                    {latestCode.status === 'USED' ? (
                      <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-[11px] space-y-0.5 break-words">
                        <div className="font-semibold text-[#171E24]">
                          {bi('Digunakan oleh:', 'Used by:')} {latestCode.usedByName || '-'}
                          {latestCode.usedByBusiness ? ` (${latestCode.usedByBusiness})` : ''}
                        </div>
                        <div className="text-slate-500">
                          {latestCode.usedByEmail || '-'}
                          {latestCode.usedDemoName ? ` · ${latestCode.usedDemoName}` : ''}
                        </div>
                        <div className="text-slate-500">
                          {bi('Waktu pakai:', 'Used at:')}{' '}
                          {formatWibDateTime(latestCode.usedAt, isId)}
                        </div>
                      </div>
                    ) : latestCode.status === 'REVOKED' ? (
                      <p className="text-rose-700 font-medium">
                        {bi(
                          'Kode ini telah dicabut dan tidak dapat digunakan untuk membuka demo.',
                          'This code has been revoked and cannot be used to unlock a demo.'
                        )}
                      </p>
                    ) : (
                      <p className="text-slate-500">
                        {bi(
                          'Kode hanya diterbitkan untuk pelanggan (1× pakai). Pelanggan wajib memasukkan kode ini secara manual di halaman Private Demo Access.',
                          'Single-use customer code only. The customer must manually enter this code on the Private Demo Access page.'
                        )}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center text-xs text-slate-500 leading-relaxed">
                  {loadingList
                    ? bi('Memuat daftar kode...', 'Loading code list...')
                    : bi(
                        'Isi identitas calon pelanggan dan pilih kategori demo, lalu tekan Generate New Code (format: DEMOSDI482).',
                        'Enter customer details and target demo category, then tap Generate New Code (format: DEMOSDI482).'
                      )}
                </div>
              )}

              {/* Code History & Customer Usage */}
              {recentCodes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <span>{bi('Riwayat Kode', 'Code History')}</span>
                    <span>
                      {recentCodes.filter((c) => c.status === 'ACTIVE').length}{' '}
                      {bi('Aktif', 'Active')} ·{' '}
                      {recentCodes.filter((c) => c.status === 'USED').length}{' '}
                      {bi('Terpakai', 'Used')}
                    </span>
                  </div>
                  <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {recentCodes.slice(0, 15).map((item) => (
                      <div
                        key={item.id}
                        className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-[#172554]">{item.code}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                item.status === 'REVOKED'
                                  ? 'bg-rose-50 text-rose-700'
                                  : item.status === 'USED'
                                    ? 'bg-slate-100 text-slate-600'
                                    : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {item.status === 'USED'
                              ? `${item.usedByName || '-'}${item.usedByBusiness ? ` (${item.usedByBusiness})` : ''} · ${item.usedDemoName || item.usedDemoSlug || '-'}`
                              : `${item.customerName ? `${item.customerName} · ` : ''}${item.demoCategoryLabel || formatWibDateTime(item.createdAt, isId)}`}
                          </div>
                          {item.status === 'USED' && item.usedAt && (
                            <div className="text-[10px] text-slate-400 truncate">
                              {item.usedByEmail ? `${item.usedByEmail} · ` : ''}
                              {formatWibDateTime(item.usedAt, isId)}
                            </div>
                          )}
                        </div>
                        {item.status === 'ACTIVE' && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCopy(item.code)}
                              aria-label={`${bi('Salin', 'Copy')} ${item.code}`}
                              className="min-w-[44px] min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-[#172554] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer touch-manipulation"
                            >
                              {copiedCode === item.code ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{copiedCode === item.code ? bi('OK', 'OK') : bi('Salin', 'Copy')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevokeCode(item.code)}
                              disabled={revokingCode === item.code}
                              aria-label={`${bi('Cabut', 'Revoke')} ${item.code}`}
                              title={bi('Cabut kode ini', 'Revoke this code')}
                              className="min-w-[38px] min-h-[38px] px-2 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-700 disabled:opacity-50 inline-flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
                            >
                              {revokingCode === item.code ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
