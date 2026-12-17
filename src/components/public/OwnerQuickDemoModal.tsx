import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, KeyRound, Loader2, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react';
import type { OwnerDemoCodeRecord } from '../../types';
import { useLanguage } from '../../i18n';

interface OwnerQuickDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GENERATE_TIMEOUT_MS = 12000;
const LIST_TIMEOUT_MS = 10000;
const RECOVERY_TIMEOUT_MS = 6000;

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
  const [latestCode, setLatestCode] = useState<OwnerDemoCodeRecord | null>(null);
  const [recentCodes, setRecentCodes] = useState<OwnerDemoCodeRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [lastFailedAction, setLastFailedAction] = useState<'generate' | 'load' | null>(null);

  const generateInFlightRef = useRef(false);
  const loadInFlightRef = useRef(false);
  const activeControllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      activeControllerRef.current?.abort();
    };
  }, []);

  const mapHttpErrorMessage = useCallback(
    (status: number, json: any | null, action: 'generate' | 'load'): string => {
      const code = typeof json?.code === 'string' ? json.code : '';
      if (status === 401 || code === 'ADMIN_AUTH_REQUIRED' || code === 'ADMIN_SESSION_INVALID' || code === 'ADMIN_SESSION_REVOKED') {
        return bi(
          'Sesi Owner telah berakhir. Silakan login kembali ke Portal Admin.',
          'Your Owner session has expired. Please sign in again via the Admin Portal.'
        );
      }
      if (status === 403) {
        if (code === 'CSRF_REJECTED' || code === 'ADMIN_CSRF_INVALID') {
          return bi(
            'Validasi keamanan permintaan gagal. Muat ulang halaman lalu coba lagi.',
            'Security validation failed. Please reload the page and try again.'
          );
        }
        return bi(
          'Akses ditolak: fitur ini khusus untuk Owner / SUPER_ADMIN.',
          'Access denied: this feature is restricted to Owner / SUPER_ADMIN.'
        );
      }
      if (status === 504 || code === 'DB_TIMEOUT') {
        return bi(
          'Permintaan memakan waktu terlalu lama. Silakan coba lagi.',
          'The request took too long to complete. Please try again.'
        );
      }
      if (code === 'DB_UNAVAILABLE') {
        return bi(
          'Koneksi database sedang terganggu. Silakan coba lagi dalam beberapa saat.',
          'Database connection is temporarily unavailable. Please try again shortly.'
        );
      }
      if (code === 'DB_SAVE_ERROR') {
        return bi(
          'Gagal menyimpan kode demo ke database. Silakan coba lagi.',
          'Failed to save the demo code to the database. Please try again.'
        );
      }
      if (typeof json?.error === 'string' && json.error.trim().length > 0) {
        return json.error.trim();
      }
      return action === 'generate'
        ? bi(
            'Terjadi gangguan pada server saat menghasilkan kode demo. Silakan coba lagi.',
            'A server error occurred while generating the demo code. Please try again.'
          )
        : bi(
            'Gagal memuat daftar kode demo pemilik. Silakan coba lagi.',
            'Failed to load owner demo codes. Please try again.'
          );
    },
    [bi]
  );

  const loadCodes = useCallback(
    async (options?: { silent?: boolean; timeoutMs?: number }): Promise<OwnerDemoCodeRecord[] | null> => {
      if (loadInFlightRef.current) return null;
      loadInFlightRef.current = true;
      if (!options?.silent) {
        setLoadingList(true);
        setError('');
        setLastFailedAction(null);
      }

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
            'X-Requested-With': 'SmartTechOwnerClient',
          },
        });
        const json = await parseSafeJson(res);
        if (!isMountedRef.current) return null;

        if (!res.ok || !json?.success) {
          if (!options?.silent) {
            setError(mapHttpErrorMessage(res.status, json, 'load'));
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
                  'Permintaan memuat daftar kode terlalu lama. Silakan coba lagi.',
                  'Loading the code list timed out. Please try again.'
                )
              : bi(
                  'Koneksi ke server terputus. Periksa jaringan internet Anda lalu coba lagi.',
                  'Unable to reach the server. Check your internet connection and try again.'
                )
          );
          setLastFailedAction('load');
        }
        return null;
      } finally {
        window.clearTimeout(timeoutId);
        loadInFlightRef.current = false;
        if (isMountedRef.current && !options?.silent) {
          setLoadingList(false);
        }
      }
    },
    [bi, mapHttpErrorMessage]
  );

  useEffect(() => {
    if (isOpen) {
      setError('');
      setLastFailedAction(null);
      setCopiedCode(null);
      loadCodes();
    } else {
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
    }
  }, [isOpen, loadCodes]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleGenerate = useCallback(async () => {
    if (generateInFlightRef.current || generating) return;
    generateInFlightRef.current = true;
    setGenerating(true);
    setError('');
    setLastFailedAction(null);

    const requestStartedAt = Date.now();
    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), GENERATE_TIMEOUT_MS);

    try {
      const res = await fetch('/api/owner-demo-codes/generate', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechOwnerClient',
        },
      });
      const json = await parseSafeJson(res);
      if (!isMountedRef.current) return;

      if (!res.ok || !json?.success || !json?.data?.code) {
        // On 504 gateway timeout, check whether the DB insert actually completed before showing retry
        if (res.status === 504) {
          const verified = await loadCodes({ silent: true, timeoutMs: RECOVERY_TIMEOUT_MS });
          const recovered = verified?.find(
            (item) => Date.parse(item.createdAt || '') >= requestStartedAt - 2000
          );
          if (recovered && isMountedRef.current) {
            setLatestCode(recovered);
            setError('');
            setLastFailedAction(null);
            return;
          }
        }
        setError(mapHttpErrorMessage(res.status, json, 'generate'));
        setLastFailedAction('generate');
        return;
      }

      const created = json.data as OwnerDemoCodeRecord;
      setLatestCode(created);
      setRecentCodes((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setError('');
      setLastFailedAction(null);
    } catch (err: any) {
      if (!isMountedRef.current) return;
      const isTimeout = err?.name === 'AbortError';

      if (isTimeout) {
        // Verify whether the server actually persisted a code before the client timeout fired
        const verified = await loadCodes({ silent: true, timeoutMs: RECOVERY_TIMEOUT_MS });
        const recovered = verified?.find(
          (item) => Date.parse(item.createdAt || '') >= requestStartedAt - 2000
        );
        if (recovered && isMountedRef.current) {
          setLatestCode(recovered);
          setError('');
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
            'Unable to reach the server. Check your internet connection and try again.'
          )
        );
      }
      setLastFailedAction('generate');
    } finally {
      window.clearTimeout(timeoutId);
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
      generateInFlightRef.current = false;
      if (isMountedRef.current) {
        setGenerating(false);
      }
    }
  }, [bi, generating, loadCodes, mapHttpErrorMessage]);

  const handleRetry = () => {
    if (lastFailedAction === 'load') {
      loadCodes();
    } else {
      handleGenerate();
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
        if (!copied) {
          throw new Error('Clipboard copy rejected');
        }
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
        if (e.target === e.currentTarget && !generating) onClose();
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
                Generate Demo
              </h3>
              <p className="text-[11px] text-blue-100/80 mt-0.5 truncate">
                {bi('Kode Akses Cepat Khusus Pemilik', 'Owner Quick Demo Code Generator')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('Tutup panel Generate Demo', 'Close Generate Demo panel')}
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
              className="px-3.5 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed space-y-2.5"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="break-words">{error}</span>
              </div>
              {lastFailedAction && (
                <div>
                  <button
                    type="button"
                    id="btn-retry-owner-demo-code"
                    onClick={handleRetry}
                    disabled={generating || loadingList}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{bi('Coba Lagi', 'Try Again')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Primary Generate Action */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-generate-owner-demo-code"
              onClick={handleGenerate}
              disabled={generating}
              aria-busy={generating}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-65 disabled:cursor-not-allowed text-white text-sm font-bold shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">
                {generating
                  ? bi('Sedang membuat kode demo...', 'Generating demo code...')
                  : 'Generate Demo'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => loadCodes()}
              disabled={loadingList || generating}
              aria-label={bi('Muat ulang status kode', 'Refresh code status')}
              className="min-h-[46px] w-[46px] rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-50 text-slate-600 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer touch-manipulation"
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
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#172554] hover:bg-[#2F70F2] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer touch-manipulation"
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
                  {bi('Dibuat:', 'Created:')} {formatWibDateTime(latestCode.createdAt, isId)}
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
                      {bi('Waktu pakai:', 'Used at:')} {formatWibDateTime(latestCode.usedAt, isId)}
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
                    'Klik tombol Generate Demo untuk membuat kode acak baru (format: DEMO SDI 123).',
                    'Click Generate Demo to create a new single-use code (format: DEMO SDI 123).'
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
                  {bi('Aktif', 'Active')} · {recentCodes.filter((c) => c.status === 'USED').length}{' '}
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
                        className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#172554] text-[11px] font-semibold shrink-0 cursor-pointer touch-manipulation"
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
      </div>
    </div>
  );
};
