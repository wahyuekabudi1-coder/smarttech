import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type { OwnerDemoCodeRecord } from '../../types';
import { useLanguage } from '../../i18n';

interface OwnerQuickDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ModalStep = 'checking' | 'email' | 'otp' | 'generator';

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

function createClientRequestId(prefix: 'ODC-S' | 'ODC-R' | 'ODC-V' | 'ODC-L' | 'ODC-G'): string {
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
  const [otpInput, setOtpInput] = useState('');
  const [otpInfoMessage, setOtpInfoMessage] = useState('');
  const [resendCooldownSec, setResendCooldownSec] = useState(0);
  const [otpExpiresSec, setOtpExpiresSec] = useState(0);

  const [verifiedSession, setVerifiedSession] = useState<VerifiedSessionInfo | null>(null);
  const [sessionRemainingSec, setSessionRemainingSec] = useState(0);

  const [latestCode, setLatestCode] = useState<OwnerDemoCodeRecord | null>(null);
  const [recentCodes, setRecentCodes] = useState<OwnerDemoCodeRecord[]>([]);
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [submittingOtp, setSubmittingOtp] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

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

  // Countdown timers for resend cooldown, OTP expiry (5m), and active verified session (15m)
  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev > 0 ? prev - 1 : 0));
      setOtpExpiresSec((prev) => (prev > 0 ? prev - 1 : 0));
      setSessionRemainingSec((prev) => {
        if (prev <= 0) return 0;
        if (prev === 1 && step === 'generator') {
          setVerifiedSession(null);
          setStep('email');
          setError(
            bi(
              'Sesi verifikasi 15 menit telah berakhir. Silakan verifikasi email Admin kembali.',
              'Your 15-minute verification session has expired. Please verify your Admin email again.'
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
      setStep('email');
      setOtpInput('');
      setError(
        msg ||
          bi(
            'Sesi verifikasi telah berakhir. Silakan verifikasi email Admin kembali.',
            'Verification session has expired. Please verify your Admin email again.'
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

  // Check if a 15-minute verified temporary session is already active on modal open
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
      setStep('email');
    } catch {
      if (!isMountedRef.current) return;
      setStep('email');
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
      setOtpInput('');
      checkExistingSession();
    } else {
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
    }
  }, [isOpen, checkExistingSession]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !generating && !submittingEmail && !submittingOtp) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, generating, submittingEmail, submittingOtp, onClose]);

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (submittingEmail) return;

    const cleanEmail = adminEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(
        bi('Masukkan alamat email Admin Dashboard yang valid.', 'Please enter a valid Admin email.')
      );
      setErrorRequestId(null);
      return;
    }

    setSubmittingEmail(true);
    setError('');
    setErrorRequestId(null);
    setLastFailedAction(null);

    const clientRequestId = createClientRequestId('ODC-R');
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch('/api/owner-demo-codes/request-otp', {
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
        body: JSON.stringify({ email: cleanEmail }),
      });
      const json = await parseSafeJson(res);
      const respRequestId =
        (typeof json?.requestId === 'string' && json.requestId) ||
        res.headers.get('x-request-id') ||
        clientRequestId;
      if (!isMountedRef.current) return;

      if (!res.ok || !json?.success) {
        if (typeof json?.resendCooldownSec === 'number' && json.resendCooldownSec > 0) {
          setResendCooldownSec(json.resendCooldownSec);
        }
        setError(
          json?.error ||
            bi(
              'Gagal mengirim kode OTP ke email Admin. Silakan coba lagi.',
              'Failed to send OTP to the Admin email. Please try again.'
            )
        );
        setErrorRequestId(respRequestId);
        return;
      }

      setAdminEmail(cleanEmail);
      setOtpInput('');
      setOtpInfoMessage(
        json.message ||
          bi(
            'Jika email terdaftar sebagai akun Admin Dashboard, kode OTP 6 digit telah dikirim.',
            'If the email is registered as an Admin Dashboard account, a 6-digit OTP has been sent.'
          )
      );
      setResendCooldownSec(Number(json.resendCooldownSec || 60));
      setOtpExpiresSec(Number(json.otpExpiresInSec || 300));
      setStep('otp');
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setError(
        err?.name === 'AbortError'
          ? bi(
              'Permintaan pengiriman OTP terlalu lama. Silakan coba lagi.',
              'OTP request timed out. Please try again.'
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
      if (isMountedRef.current) setSubmittingEmail(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingOtp) return;

    const cleanOtp = otpInput.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError(bi('Masukkan kode OTP 6 digit angka.', 'Please enter the 6-digit numeric OTP.'));
      setErrorRequestId(null);
      return;
    }

    setSubmittingOtp(true);
    setError('');
    setErrorRequestId(null);

    const clientRequestId = createClientRequestId('ODC-V');
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch('/api/owner-demo-codes/verify-otp', {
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
        body: JSON.stringify({ email: adminEmail.trim().toLowerCase(), otp: cleanOtp }),
      });
      const json = await parseSafeJson(res);
      const respRequestId =
        (typeof json?.requestId === 'string' && json.requestId) ||
        res.headers.get('x-request-id') ||
        clientRequestId;
      if (!isMountedRef.current) return;

      if (!res.ok || !json?.success || !json?.session) {
        setError(
          json?.error ||
            bi('Kode OTP tidak valid atau telah kedaluwarsa.', 'Invalid or expired OTP code.')
        );
        setErrorRequestId(respRequestId);
        return;
      }

      setVerifiedSession({
        email: json.session.email,
        name: json.session.name,
        role: json.session.role,
        expiresAt: json.session.expiresAt,
      });
      setSessionRemainingSec(Number(json.session.expiresInSec || 900));
      setOtpInput('');
      setError('');
      setErrorRequestId(null);
      setStep('generator');
      loadCodes();
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setError(
        err?.name === 'AbortError'
          ? bi(
              'Verifikasi OTP terlalu lama. Silakan coba lagi.',
              'OTP verification timed out. Please try again.'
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
      if (isMountedRef.current) setSubmittingOtp(false);
    }
  };

  const handleGenerate = useCallback(async () => {
    if (inFlightGenerateRef.current || generating) return;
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
        body: JSON.stringify({}),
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
        setLastFailedAction('generate');
        return;
      }

      const created = json.data as OwnerDemoCodeRecord;
      setLatestCode(created);
      setRecentCodes((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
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
  }, [bi, generating, handleSessionExpired, loadCodes]);

  const handleLogoutSession = async () => {
    try {
      await fetch('/api/owner-demo-codes/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
        },
        body: JSON.stringify({}),
      });
    } catch {
      // Ignore network errors on logout
    }
    setVerifiedSession(null);
    setSessionRemainingSec(0);
    setRecentCodes([]);
    setLatestCode(null);
    setError('');
    setErrorRequestId(null);
    setStep('email');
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
        if (e.target === e.currentTarget && !generating && !submittingEmail && !submittingOtp) {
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
                  ? bi('Sesi Terverifikasi Email OTP', 'Email OTP Verified Session')
                  : bi('Verifikasi Email Admin Dashboard', 'Admin Dashboard Email Verification')}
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

          {/* STEP 0: Checking existing 15-min session */}
          {step === 'checking' && (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-slate-500 text-xs">
              <Loader2 className="w-6 h-6 text-[#2F70F2] animate-spin" aria-hidden="true" />
              <span>{bi('Memeriksa sesi verifikasi...', 'Checking verification session...')}</span>
            </div>
          )}

          {/* STEP 1: Enter Registered Admin Dashboard Email */}
          {step === 'email' && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <div className="rounded-xl bg-[#F0F7FF] border border-blue-100 p-3.5 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#2F70F2] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {bi(
                    'Masukkan alamat email yang terdaftar pada akun Admin Dashboard perusahaan. Kode OTP 6 digit akan dikirim ke email tersebut.',
                    'Enter an email registered on the company Admin Dashboard. A 6-digit OTP will be sent to that email.'
                  )}
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="demo-gen-admin-email"
                  className="block text-xs font-semibold text-[#172554]"
                >
                  {bi('Masukkan Email Admin', 'Enter Admin Email')}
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
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@smarttech.id"
                    disabled={submittingEmail}
                    className="w-full min-h-[48px] pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none text-base text-[#171E24] placeholder:text-slate-400 bg-white transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                id="btn-verify-admin-email"
                disabled={submittingEmail}
                aria-busy={submittingEmail}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-65 text-white text-sm font-bold shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
              >
                {submittingEmail ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>{bi('Mengirim OTP...', 'Sending OTP...')}</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{bi('Verifikasi Email', 'Verify Email')}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* STEP 2: Enter 6-Digit Email OTP */}
          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-xl bg-[#F0F7FF] border border-blue-200 p-3.5 space-y-2">
                <p className="text-xs text-[#172554] leading-relaxed break-words">
                  {otpInfoMessage}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-1 border-t border-blue-200/70">
                  <span className="font-mono font-semibold truncate max-w-[230px]">
                    {adminEmail}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('email');
                      setOtpInput('');
                      setError('');
                      setErrorRequestId(null);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-[#2F70F2] hover:underline cursor-pointer touch-manipulation"
                  >
                    <ArrowLeft className="w-3 h-3" aria-hidden="true" />
                    <span>{bi('Ganti Email', 'Change Email')}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="demo-gen-otp-input"
                    className="text-xs font-semibold text-[#172554]"
                  >
                    {bi('Kode OTP (6 Digit)', '6-Digit OTP Code')}
                  </label>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${
                      otpExpiresSec > 0 ? 'text-slate-600' : 'text-rose-600'
                    }`}
                  >
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {otpExpiresSec > 0
                      ? formatMmSs(otpExpiresSec)
                      : bi('Kedaluwarsa', 'Expired')}
                  </span>
                </div>
                <input
                  id="demo-gen-otp-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  disabled={submittingOtp}
                  className="w-full min-h-[54px] px-4 py-3 rounded-xl border border-slate-300 focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none text-center font-mono font-extrabold text-2xl tracking-[0.35em] text-[#172554] placeholder:text-slate-300 bg-white transition-colors"
                />
              </div>

              <button
                type="submit"
                id="btn-confirm-demo-otp"
                disabled={submittingOtp || otpInput.length !== 6}
                aria-busy={submittingOtp}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-sm font-bold shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
              >
                {submittingOtp ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>{bi('Memverifikasi OTP...', 'Verifying OTP...')}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{bi('Konfirmasi OTP', 'Verify OTP')}</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-center pt-1">
                <button
                  type="button"
                  id="btn-resend-demo-otp"
                  onClick={() => handleRequestOtp()}
                  disabled={submittingEmail || resendCooldownSec > 0}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold text-[#172554] hover:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-transparent transition-colors cursor-pointer touch-manipulation"
                >
                  {submittingEmail
                    ? bi('Mengirim ulang OTP...', 'Resending OTP...')
                    : resendCooldownSec > 0
                      ? bi(
                          `Kirim Ulang OTP (${resendCooldownSec}d)`,
                          `Resend OTP (${resendCooldownSec}s)`
                        )
                      : bi('Kirim Ulang OTP', 'Resend OTP')}
                </button>
              </div>
            </form>
          )}

          {/* STEP 3: Verified Generator Panel (Active 15-Min Session) */}
          {step === 'generator' && (
            <div className="space-y-4">
              {/* Session Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px]">
                <div className="min-w-0 flex items-center gap-2 text-emerald-900">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span className="font-mono font-semibold truncate max-w-[180px]">
                    {verifiedSession?.email || adminEmail}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-800 bg-white/80 px-2 py-0.5 rounded-md border border-emerald-200">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {formatMmSs(sessionRemainingSec)}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogoutSession}
                    title={bi('Akhiri sesi verifikasi', 'End verification session')}
                    className="min-h-[30px] px-2 py-1 rounded-md text-slate-600 hover:text-rose-700 hover:bg-white transition-colors inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Keluar', 'Exit')}</span>
                  </button>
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
                      ? bi('Sedang membuat kode demo...', 'Generating demo code...')
                      : 'Generate Demo Code'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => loadCodes()}
                  disabled={loadingList || generating}
                  aria-label={bi('Muat ulang status kode', 'Refresh code status')}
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
                        latestCode.status === 'USED'
                          ? 'bg-slate-200 text-slate-700'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          latestCode.status === 'USED' ? 'bg-slate-500' : 'bg-emerald-600'
                        }`}
                      />
                      {latestCode.status === 'USED'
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
                    <div>
                      {bi('Waktu buat:', 'Created:')} {formatWibDateTime(latestCode.createdAt, isId)}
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
                    ) : (
                      <p className="text-slate-500">
                        {bi(
                          'Berlaku 1× pakai. Pelanggan tetap wajib mengisi Request Demo terlebih dahulu lalu memasukkan kode ini untuk akses langsung.',
                          'Single-use code. Customers must submit a Demo Request first, then enter this code for immediate access.'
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
                        'Tekan tombol Generate Demo Code untuk membuat kode acak baru (format: DEMO SDI 123).',
                        'Tap Generate Demo Code to create a new single-use code (format: DEMO SDI 123).'
                      )}
                </div>
              )}

              {/* Recent Codes History & Usage Status */}
              {recentCodes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <span>{bi('Riwayat Kode Terbaru', 'Recent Codes')}</span>
                    <span>
                      {recentCodes.filter((c) => c.status === 'ACTIVE').length}{' '}
                      {bi('Aktif', 'Active')} ·{' '}
                      {recentCodes.filter((c) => c.status === 'USED').length}{' '}
                      {bi('Terpakai', 'Used')}
                    </span>
                  </div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {recentCodes.slice(0, 10).map((item) => (
                      <div
                        key={item.id}
                        className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-[#172554]">{item.code}</span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                item.status === 'USED'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate mt-0.5">
                            {item.status === 'USED'
                              ? `${item.usedByName || '-'} · ${item.usedDemoName || item.usedDemoSlug || '-'} · ${formatWibDateTime(item.usedAt, isId)}`
                              : `${bi('Dibuat', 'Created')} ${formatWibDateTime(item.createdAt, isId)}`}
                          </div>
                        </div>
                        {item.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.code)}
                            className="min-h-[38px] px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#172554] text-[11px] font-semibold shrink-0 cursor-pointer touch-manipulation"
                          >
                            {copiedCode === item.code ? bi('Disalin', 'Copied') : bi('Salin', 'Copy')}
                          </button>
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
