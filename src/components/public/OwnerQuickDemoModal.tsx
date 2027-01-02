import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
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
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { OwnerDemoCodeRecord } from '../../types';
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

const REQUEST_TIMEOUT_MS = 25000;
const LIST_TIMEOUT_MS = 15000;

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
  const [adminPassword, setAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [verifiedSession, setVerifiedSession] = useState<VerifiedSessionInfo | null>(null);

  const [latestCode, setLatestCode] = useState<OwnerDemoCodeRecord | null>(null);
  const [recentCodes, setRecentCodes] = useState<OwnerDemoCodeRecord[]>([]);
  const [verifying, setVerifying] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [revokingCode, setRevokingCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Optional prospect note (never required for instant quick code generation)
  const [showOptionalNote, setShowOptionalNote] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerBusiness, setCustomerBusiness] = useState('');

  const [error, setError] = useState('');
  const [errorRequestId, setErrorRequestId] = useState<string | null>(null);
  const [errorStage, setErrorStage] = useState<string | null>(null);
  const [lastFailedAction, setLastFailedAction] = useState<'generate' | 'load' | null>(null);

  const isMountedRef = useRef(true);
  const inFlightGenerateRef = useRef(false);
  const inFlightLoadRef = useRef(false);
  const pendingIdempotencyKeyRef = useRef<string | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeControllerRef.current?.abort();
    };
  }, []);

  const handleSessionExpired = useCallback(
    (msg?: string) => {
      setVerifiedSession(null);
      setAdminPassword('');
      setShowPassword(false);
      setStep('verify');
      setError(
        msg ||
          bi(
            'Sesi Admin telah berakhir. Silakan verifikasi ulang dengan akun Admin terdaftar.',
            'Your Admin session has expired. Please verify again with your registered Admin account.'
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
          credentials: 'include',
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

        if (res.status === 401 || res.status === 403) {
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
          const isTimeout = err?.name === 'AbortError';
          setError(
            isTimeout
              ? bi(
                  'Permintaan memuat daftar kode terlalu lama. Silakan klik Coba Lagi.',
                  'Loading demo codes timed out. Please try again.'
                )
              : bi(
                  'Koneksi ke server terganggu saat memuat daftar kode.',
                  'Connection error while loading demo codes.'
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

  const handleGenerateCode = useCallback(
    async (opts?: { skipOptionalFields?: boolean }) => {
      if (inFlightGenerateRef.current) return;
      inFlightGenerateRef.current = true;
      setGenerating(true);
      setError('');
      setErrorRequestId(null);
      setErrorStage(null);
      setLastFailedAction(null);

      const idempotencyKey =
        pendingIdempotencyKeyRef.current || createClientRequestId('ODC-G');
      pendingIdempotencyKeyRef.current = idempotencyKey;
      const clientRequestId = idempotencyKey;
      const controller = new AbortController();
      activeControllerRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const bodyPayload: Record<string, any> = { idempotencyKey };
        if (!opts?.skipOptionalFields) {
          if (customerName.trim()) bodyPayload.customerName = customerName.trim();
          if (customerBusiness.trim()) bodyPayload.customerBusiness = customerBusiness.trim();
        }

        const res = await fetch('/api/owner-demo-codes/generate', {
          method: 'POST',
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'SmartTechDemoGenerator',
            'X-Request-Id': clientRequestId,
            'X-Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(bodyPayload),
        });
        const json = await parseSafeJson(res);
        const respRequestId =
          (typeof json?.requestId === 'string' && json.requestId) ||
          res.headers.get('x-request-id') ||
          clientRequestId;

        if (!isMountedRef.current) return;

        if (res.status === 401 || res.status === 403) {
          handleSessionExpired(json?.error);
          return;
        }

        if (!res.ok || !json?.success || !json?.data) {
          // Clear idempotency key ONLY on confirmed non-commit 400/409 responses;
          // keep it on 504/503 so clicking "Coba Lagi" never creates a duplicate code.
          if (res.status === 400 || res.status === 409) {
            pendingIdempotencyKeyRef.current = null;
          }
          setError(
            json?.error ||
              bi(
                'Gagal menghasilkan kode demo baru. Silakan coba lagi.',
                'Failed to generate a new demo code. Please try again.'
              )
          );
          setErrorRequestId(respRequestId);
          setErrorStage(typeof json?.failedStage === 'string' ? json.failedStage : null);
          setLastFailedAction('generate');
          return;
        }

        const created: OwnerDemoCodeRecord = json.data;
        pendingIdempotencyKeyRef.current = null;
        setErrorStage(null);
        setLatestCode(created);
        setRecentCodes((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
        setCustomerName('');
        setCustomerBusiness('');
      } catch (err: any) {
        if (!isMountedRef.current) return;
        const isTimeout = err?.name === 'AbortError';
        setError(
          isTimeout
            ? bi(
                'Server membutuhkan waktu terlalu lama saat membuat kode. Silakan coba lagi.',
                'Generating code timed out. Please try again.'
              )
            : bi(
                'Gagal terhubung ke server saat menghasilkan kode demo.',
                'Network error while generating demo code.'
              )
        );
        setErrorRequestId(clientRequestId);
        setErrorStage(isTimeout ? 'FRONTEND_TIMEOUT' : 'NETWORK_ERROR');
        setLastFailedAction('generate');
      } finally {
        window.clearTimeout(timeoutId);
        activeControllerRef.current = null;
        inFlightGenerateRef.current = false;
        if (isMountedRef.current) {
          setGenerating(false);
        }
      }
    },
    [bi, customerBusiness, customerName, handleSessionExpired]
  );

  // Check existing Admin session when modal opens
  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    setStep('checking');
    setError('');
    setErrorRequestId(null);
    setLastFailedAction(null);
    setCopiedCode(null);

    const checkSession = async () => {
      const clientRequestId = createClientRequestId('ODC-S');
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch('/api/owner-demo-codes/session', {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'SmartTechDemoGenerator',
            'X-Request-Id': clientRequestId,
          },
        });
        const json = await parseSafeJson(res);
        if (cancelled || !isMountedRef.current) return;

        if (res.ok && json?.success && json?.verified && json?.session) {
          setVerifiedSession({
            email: json.session.email,
            name: json.session.name,
            role: json.session.role,
            expiresAt: json.session.expiresAt,
          });
          setStep('generator');
          void loadCodes();
          return;
        }

        setVerifiedSession(null);
        setStep('verify');
      } catch {
        if (cancelled || !isMountedRef.current) return;
        setVerifiedSession(null);
        setStep('verify');
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    void checkSession();

    return () => {
      cancelled = true;
    };
  }, [isOpen, loadCodes]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleVerifyAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verifying) return;

    const cleanEmail = adminEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(bi('Masukkan alamat email Admin terdaftar yang valid.', 'Please enter a valid registered Admin email.'));
      return;
    }
    if (!adminPassword) {
      setError(bi('Masukkan password akun Admin terdaftar.', 'Please enter your registered Admin password.'));
      return;
    }

    setVerifying(true);
    setError('');
    setErrorRequestId(null);

    const clientRequestId = createClientRequestId('ODC-V');
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch('/api/owner-demo-codes/verify', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
          'X-Request-Id': clientRequestId,
        },
        body: JSON.stringify({ email: cleanEmail, password: adminPassword }),
      });
      const json = await parseSafeJson(res);
      const respRequestId =
        (typeof json?.requestId === 'string' && json.requestId) ||
        res.headers.get('x-request-id') ||
        clientRequestId;

      if (!isMountedRef.current) return;

      if (!res.ok || !json?.success || !json?.verified || !json?.session) {
        setError(
          json?.error ||
            bi(
              'Verifikasi gagal. Pastikan email dan password akun Admin terdaftar sudah benar.',
              'Verification failed. Please check your registered Admin email and password.'
            )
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
      setAdminPassword('');
      setShowPassword(false);
      setStep('generator');

      // Immediately generate a quick code after successful Admin verification, then sync recent list
      await handleGenerateCode({ skipOptionalFields: true });
      void loadCodes({ silent: true });
    } catch (err: any) {
      if (!isMountedRef.current) return;
      const isTimeout = err?.name === 'AbortError';
      setError(
        isTimeout
          ? bi('Verifikasi terlalu lama. Silakan coba kembali.', 'Verification timed out. Please try again.')
          : bi('Gagal terhubung ke server verifikasi.', 'Unable to connect to verification server.')
      );
      setErrorRequestId(clientRequestId);
    } finally {
      window.clearTimeout(timeoutId);
      activeControllerRef.current = null;
      if (isMountedRef.current) {
        setVerifying(false);
      }
    }
  };

  const handleRevokeCode = async (code: string) => {
    if (revokingCode) return;
    setRevokingCode(code);
    setError('');
    try {
      const res = await fetch(`/api/owner-demo-codes/${encodeURIComponent(code)}/revoke`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
          'X-Request-Id': createClientRequestId('ODC-X'),
        },
        body: JSON.stringify({ reason: 'Dicabut oleh Admin dari Quick Demo Generator' }),
      });
      const json = await parseSafeJson(res);
      if (!isMountedRef.current) return;
      if (res.status === 401 || res.status === 403) {
        handleSessionExpired(json?.error);
        return;
      }
      if (!res.ok || !json?.success) {
        setError(json?.error || bi('Gagal mencabut kode demo.', 'Failed to revoke demo code.'));
        return;
      }
      const updated: OwnerDemoCodeRecord = json.data;
      setRecentCodes((prev) => prev.map((item) => (item.code === updated.code ? updated : item)));
      setLatestCode((prev) => (prev && prev.code === updated.code ? updated : prev));
    } catch {
      if (isMountedRef.current) {
        setError(bi('Gagal terhubung ke server saat mencabut kode.', 'Connection error while revoking code.'));
      }
    } finally {
      if (isMountedRef.current) {
        setRevokingCode(null);
      }
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch('/api/owner-demo-codes/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGenerator',
          'X-Request-Id': createClientRequestId('ODC-X'),
        },
      });
    } catch {
      // Ignore network errors on logout
    } finally {
      if (isMountedRef.current) {
        setLoggingOut(false);
        setVerifiedSession(null);
        setLatestCode(null);
        setRecentCodes([]);
        setAdminPassword('');
        setShowPassword(false);
        setError('');
        setStep('verify');
      }
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedCode((prev) => (prev === code ? null : prev));
        }
      }, 2500);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedCode(code);
      window.setTimeout(() => {
        if (isMountedRef.current) {
          setCopiedCode((prev) => (prev === code ? null : prev));
        }
      }, 2500);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-[#171E24]/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-quick-demo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden text-[#171E24]">
        {/* Header */}
        <div className="bg-[#171E24] text-white px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#2F70F2]/20 border border-[#2F70F2]/40 text-[#93C5FD] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-quick-demo-title"
                className="text-base sm:text-lg font-extrabold tracking-tight truncate"
              >
                {bi('Generate Kode Demo Cepat', 'Admin Quick Demo Code')}
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {bi(
                  'Berlaku maksimal 3 jam sejak dibuat · akses global seluruh kategori demo',
                  'Valid up to 3 hours from creation · global access across all demo categories'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('Tutup modal', 'Close modal')}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {step === 'checking' && (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-8 h-8 text-[#2F70F2] animate-spin" />
              <p className="text-sm font-medium text-slate-600">
                {bi('Memeriksa sesi autentikasi Admin...', 'Checking Admin authentication session...')}
              </p>
            </div>
          )}

          {step === 'verify' && (
            <form onSubmit={handleVerifyAdmin} className="space-y-4">
              <div className="rounded-2xl bg-[#F0F7FF] border border-blue-100 p-4 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#2F70F2] shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <div className="font-bold text-[#171E24] mb-0.5">
                    {bi('Verifikasi Super Admin / Owner', 'Super Admin / Owner Verification')}
                  </div>
                  {bi(
                    'Masuk dengan akun Super Admin / Owner terautentikasi untuk menghasilkan kode presentasi global (SDI + 6 digit, berlaku maksimal 3 jam untuk seluruh produk demo).',
                    'Sign in with an authenticated Super Admin / Owner account to generate a global presentation code (SDI + 6 digits, valid max 3 hours across all demo products).'
                  )}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-semibold">{error}</p>
                    {errorRequestId && (
                      <p className="text-[11px] font-mono text-rose-600">Ref: {errorRequestId}</p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="quick-demo-admin-email"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  {bi('Email Admin Terdaftar', 'Registered Admin Email')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="quick-demo-admin-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={adminEmail}
                    onChange={(e) => {
                      setAdminEmail(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="admin@smarttechindo.com"
                    className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 focus:border-[#2F70F2] focus:ring-4 focus:ring-[#2F70F2]/15 text-sm text-[#171E24] outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="quick-demo-admin-password"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                >
                  {bi('Password Admin', 'Admin Password')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="quick-demo-admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder={bi('Masukkan password Admin', 'Enter Admin password')}
                    className="w-full min-h-[46px] pl-10 pr-11 py-2.5 rounded-xl border border-slate-300 focus:border-[#2F70F2] focus:ring-4 focus:ring-[#2F70F2]/15 text-sm text-[#171E24] outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? bi('Sembunyikan password', 'Hide password') : bi('Lihat password', 'Show password')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={verifying}
                className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-[#2F70F2]/25 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {verifying ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{bi('Memverifikasi & Membuat Kode...', 'Verifying & Generating Code...')}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{bi('Verifikasi & Generate Kode Demo', 'Verify & Generate Demo Code')}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {step === 'generator' && (
            <div className="space-y-5">
              {/* Verified Admin bar */}
              {verifiedSession && (
                <div className="rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#171E24] truncate">
                        {verifiedSession.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {verifiedSession.email}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{bi('Keluar', 'Sign Out')}</span>
                  </button>
                </div>
              )}

              {/* Error banner */}
              {error && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold">{error}</p>
                      {errorRequestId && (
                        <p className="text-[11px] font-mono text-rose-600">
                          Ref: {errorRequestId}
                          {errorStage ? ` · ${errorStage}` : ''}
                        </p>
                      )}
                    </div>
                  </div>
                  {lastFailedAction && (
                    <button
                      type="button"
                      onClick={() => {
                        if (lastFailedAction === 'generate') void handleGenerateCode();
                        else void loadCodes();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{bi('Coba Lagi', 'Retry')}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Latest generated code spotlight */}
              {latestCode && (
                <div className="rounded-2xl bg-[#F0F7FF] border-2 border-[#2F70F2]/30 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#2F70F2]">
                      <Layers className="w-3.5 h-3.5" />
                      {bi('Akses Global — Maksimal 3 Jam', 'Global Access — Max 3 Hours')}
                    </span>
                    {(() => {
                      const isExpired =
                        latestCode.status === 'ACTIVE' &&
                        Boolean(latestCode.expiresAt) &&
                        new Date(latestCode.expiresAt!).getTime() <= Date.now();
                      const displayStatus = isExpired ? 'EXPIRED' : latestCode.status;
                      return (
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${
                            displayStatus === 'ACTIVE'
                              ? 'bg-emerald-100 text-emerald-800'
                              : displayStatus === 'REVOKED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {displayStatus}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex-1 bg-white border border-blue-200 rounded-xl px-4 py-3 text-center">
                      <div className="text-2xl sm:text-3xl font-mono font-extrabold tracking-[0.16em] text-[#171E24] select-all">
                        {latestCode.code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(latestCode.code)}
                      className={`min-h-[48px] px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 ${
                        copiedCode === latestCode.code
                          ? 'bg-emerald-600 text-white'
                          : 'bg-[#171E24] hover:bg-slate-800 text-white'
                      }`}
                    >
                      {copiedCode === latestCode.code ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>{bi('Tersalin', 'Copied')}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>{bi('Salin Kode', 'Copy Code')}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600 bg-white/80 rounded-xl px-3.5 py-2.5 border border-blue-100">
                    <div>
                      <span className="text-slate-400 block">{bi('Dibuat', 'Created')}</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatWibDateTime(latestCode.createdAt, isId)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">{bi('Kedaluwarsa', 'Expires')}</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatWibDateTime(latestCode.expiresAt, isId)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {bi(
                      'Berlaku maksimal 3 jam sejak dibuat · akses global seluruh kategori demo (Demo Website, Demo Application, SmartPOS Website, dan SmartPOS Android APK). Durasi tidak direset saat berpindah produk atau perangkat.',
                      'Valid up to 3 hours from creation · global access across all demo categories (Website Demos, App Demos, SmartPOS Web, and SmartPOS Android APK). Duration never resets across products or devices.'
                    )}
                  </p>
                </div>
              )}

              {/* Optional lightweight prospect label */}
              <div className="rounded-2xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowOptionalNote((prev) => !prev)}
                  className="w-full px-4 py-3 bg-slate-50 hover:bg-slate-100/80 flex items-center justify-between text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    {bi('Catatan Prospek (Opsional — tidak wajib diisi)', 'Prospect Note (Optional)')}
                  </span>
                  {showOptionalNote ? (
                    <ChevronUp className="w-4 h-4 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </button>
                {showOptionalNote && (
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border-t border-slate-200">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={bi('Nama prospek (opsional)', 'Prospect name (optional)')}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 focus:border-[#2F70F2] text-sm outline-none"
                    />
                    <input
                      type="text"
                      value={customerBusiness}
                      onChange={(e) => setCustomerBusiness(e.target.value)}
                      placeholder={bi('Nama perusahaan / meeting (opsional)', 'Company / meeting note (optional)')}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 focus:border-[#2F70F2] text-sm outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Primary 1-click Generate Button */}
              <button
                type="button"
                onClick={() => handleGenerateCode()}
                disabled={generating}
                className="w-full min-h-[50px] py-3.5 px-5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-md shadow-[#2F70F2]/25 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {generating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{bi('Menghasilkan Kode Demo Baru...', 'Generating New Demo Code...')}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{bi('Generate Kode Presentasi (SDI + 6 Digit)', 'Generate Presentation Code (SDI + 6 Digits)')}</span>
                  </>
                )}
              </button>

              {/* Recent codes history */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {bi('Riwayat Kode Terbaru', 'Recent Generated Codes')} ({recentCodes.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => loadCodes()}
                    disabled={loadingList}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F70F2] hover:text-[#1D55CC] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
                    <span>{bi('Muat Ulang', 'Refresh')}</span>
                  </button>
                </div>

                {loadingList && recentCodes.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#2F70F2]" />
                    <span>{bi('Memuat riwayat kode...', 'Loading code history...')}</span>
                  </div>
                ) : recentCodes.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 rounded-xl bg-slate-50 border border-slate-200">
                    {bi(
                      'Belum ada kode demo yang dibuat. Klik tombol di atas untuk membuat kode pertama.',
                      'No demo codes generated yet. Click above to create your first code.'
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {recentCodes.slice(0, 12).map((item) => {
                      const isExpired =
                        item.status === 'ACTIVE' &&
                        Boolean(item.expiresAt) &&
                        new Date(item.expiresAt!).getTime() <= Date.now();
                      const isActive = item.status === 'ACTIVE' && !isExpired;
                      const isUsed = item.status === 'USED';
                      return (
                        <div
                          key={item.id || item.code}
                          className="rounded-xl border border-slate-200 bg-white px-3.5 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-sm text-[#171E24]">
                                {item.code}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                                  isActive
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : isExpired
                                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                      : isUsed
                                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}
                              >
                                {isActive
                                  ? bi('Aktif', 'Active')
                                  : isExpired
                                    ? bi('Kedaluwarsa', 'Expired')
                                    : isUsed
                                      ? bi('Terpakai', 'Used')
                                      : bi('Dicabut', 'Revoked')}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {formatWibDateTime(item.createdAt, isId)}
                              </span>
                              {item.expiresAt && (
                                <span className="text-slate-400">
                                  → {formatWibDateTime(item.expiresAt, isId)}
                                </span>
                              )}
                              {(item.customerName || item.customerBusiness) && (
                                <span className="truncate">
                                  · {[item.customerName, item.customerBusiness].filter(Boolean).join(' — ')}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isActive && (
                              <button
                                type="button"
                                onClick={() => handleCopyCode(item.code)}
                                title={bi('Salin kode', 'Copy code')}
                                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
                              >
                                {copiedCode === item.code ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            {item.status !== 'REVOKED' && (
                              <button
                                type="button"
                                onClick={() => handleRevokeCode(item.code)}
                                disabled={revokingCode === item.code}
                                title={bi('Cabut kode', 'Revoke code')}
                                className="p-2 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 disabled:opacity-50 cursor-pointer"
                              >
                                {revokingCode === item.code ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Ban className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
