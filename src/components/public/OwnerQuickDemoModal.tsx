import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, RefreshCw, Sparkles, X } from 'lucide-react';
import type { OwnerDemoCodeRecord } from '../../types';
import { useLanguage } from '../../i18n';

interface OwnerQuickDemoModalProps {
  isOpen: boolean;
  onClose: () => void;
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

export const OwnerQuickDemoModal: React.FC<OwnerQuickDemoModalProps> = ({ isOpen, onClose }) => {
  const { bi, isId } = useLanguage();
  const [latestCode, setLatestCode] = useState<OwnerDemoCodeRecord | null>(null);
  const [recentCodes, setRecentCodes] = useState<OwnerDemoCodeRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadCodes = useCallback(async () => {
    setLoadingList(true);
    setError('');
    try {
      const res = await fetch('/api/owner-demo-codes', {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'SmartTechOwnerClient',
        },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(
          json?.error ||
            bi(
              'Akses ditolak: fitur ini khusus untuk Owner / SUPER_ADMIN.',
              'Access denied: this feature is restricted to Owner / SUPER_ADMIN.'
            )
        );
        return;
      }
      const list: OwnerDemoCodeRecord[] = Array.isArray(json.data?.codes) ? json.data.codes : [];
      setRecentCodes(list);
      setLatestCode((prev) => {
        if (!prev) return list[0] || null;
        return list.find((c) => c.id === prev.id) || list[0] || prev;
      });
    } catch {
      setError(bi('Gagal terhubung ke server.', 'Unable to connect to the server.'));
    } finally {
      setLoadingList(false);
    }
  }, [bi]);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setCopiedCode(null);
      loadCodes();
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

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    setError('');
    try {
      const res = await fetch('/api/owner-demo-codes/generate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechOwnerClient',
        },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data) {
        setError(
          json?.error ||
            bi('Gagal menghasilkan kode demo baru.', 'Failed to generate a new demo code.')
        );
        return;
      }
      const created = json.data as OwnerDemoCodeRecord;
      setLatestCode(created);
      setRecentCodes((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
    } catch {
      setError(bi('Gagal menghubungi server.', 'Failed to reach the server.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (codeValue: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(codeValue);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = codeValue;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedCode(codeValue);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === codeValue ? null : prev));
      }, 2200);
    } catch {
      setError(bi('Gagal menyalin kode ke clipboard.', 'Failed to copy code to clipboard.'));
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172554]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-quick-demo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[440px] max-h-[88dvh] overflow-y-auto rounded-2xl bg-white text-[#171E24] border border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[#172554] text-white">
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
            className="w-9 h-9 rounded-lg hover:bg-white/10 inline-flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed"
            >
              {error}
            </div>
          )}

          {/* Primary Generate Action */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-generate-owner-demo-code"
              onClick={handleGenerate}
              disabled={generating}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-sm font-bold shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {generating
                  ? bi('Menghasilkan Kode...', 'Generating Code...')
                  : 'Generate Demo'}
              </span>
            </button>
            <button
              type="button"
              onClick={loadCodes}
              disabled={loadingList}
              aria-label={bi('Muat ulang status kode', 'Refresh code status')}
              className="min-h-[46px] w-[46px] rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Highlighted Latest Generated Code */}
          {latestCode ? (
            <div className="rounded-2xl bg-[#F0F7FF] border border-blue-200 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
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

              <div className="flex items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-3">
                <span
                  id="owner-generated-demo-code"
                  className="font-mono font-extrabold text-xl sm:text-2xl tracking-[0.12em] text-[#172554] select-all"
                >
                  {latestCode.code}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(latestCode.code)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#172554] hover:bg-[#2F70F2] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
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
                  <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-[11px] space-y-0.5">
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
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-center text-xs text-slate-500">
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
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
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
                      <div className="flex items-center gap-2">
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
                        className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#172554] text-[11px] font-semibold shrink-0 cursor-pointer"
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
