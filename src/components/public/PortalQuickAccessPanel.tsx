import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useLanguage } from '../../i18n';

export type QuickAccessPortalType = 'admin' | 'client';

interface PortalQuickAccessData {
  enabled: boolean;
  portal: QuickAccessPortalType;
  portalLabel: string;
  portalPath: string;
  portalUrl: string;
  environmentMode: 'development' | 'staging' | 'production' | 'test';
  username?: string;
  passwordAvailable: boolean;
  password?: string;
  passwordSource?: 'env' | 'temporary_generated' | 'unavailable';
  canGenerateTemp: boolean;
  requiresRecoveryAuth?: boolean;
  envPasswordLocked?: boolean;
  notice: string;
}

interface PortalQuickAccessPanelProps {
  isOpen: boolean;
  initialPortal?: QuickAccessPortalType | null;
  onClose: () => void;
  onOpenPortalLogin: (portal: QuickAccessPortalType) => void;
}

export const PortalQuickAccessPanel: React.FC<PortalQuickAccessPanelProps> = ({
  isOpen,
  initialPortal = null,
  onClose,
  onOpenPortalLogin,
}) => {
  const { bi, isId } = useLanguage();
  const [selectedPortal, setSelectedPortal] = useState<QuickAccessPortalType | null>(
    initialPortal
  );
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState<PortalQuickAccessData | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copyToast, setCopyToast] = useState<'Email copied' | 'Password copied' | null>(null);
  const [recoveryCode, setRecoveryCode] = useState('');

  // Sync initial portal selection when opened from footer buttons
  useEffect(() => {
    if (isOpen) {
      setSelectedPortal(initialPortal);
      setShowPassword(false);
      setCopyToast(null);
      setError('');
      setRecoveryCode('');
      if (!initialPortal) {
        setInfo(null);
      }
    }
  }, [isOpen, initialPortal]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const fetchPortalInfo = useCallback(async (portal: QuickAccessPortalType) => {
    setLoading(true);
    setError('');
    setShowPassword(false);
    setCopyToast(null);
    try {
      const res = await fetch(`/api/portal-access-info/${portal}`, {
        credentials: 'same-origin',
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(
          json.error ||
            bi('Gagal memuat informasi login portal.', 'Failed to load portal login details.')
        );
        setInfo(null);
      } else {
        setInfo(json.data as PortalQuickAccessData);
      }
    } catch {
      setError(bi('Tidak dapat terhubung ke server.', 'Unable to connect to the server.'));
      setInfo(null);
    } finally {
      setLoading(false);
    }
  }, [bi]);

  useEffect(() => {
    if (isOpen && selectedPortal) {
      fetchPortalInfo(selectedPortal);
    }
  }, [isOpen, selectedPortal, fetchPortalInfo]);

  const handleSelectPortal = (portal: QuickAccessPortalType) => {
    setSelectedPortal(portal);
  };

  const handlePrepareTestPassword = async () => {
    if (!selectedPortal || generating) return;
    if (selectedPortal === 'admin' && !recoveryCode.trim()) {
      setError(
        bi(
          'Masukkan kode pemulihan untuk membuat kata sandi sementara admin.',
          'Enter the recovery code to generate a temporary admin password.'
        )
      );
      return;
    }
    setGenerating(true);
    setError('');
    try {
      const res = await fetch(`/api/portal-access-info/${selectedPortal}/generate-temp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechQuickAccess',
        },
        credentials: 'same-origin',
        body:
          selectedPortal === 'admin'
            ? JSON.stringify({ recoveryCode: recoveryCode.trim() })
            : undefined,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(
          json.error ||
            bi('Gagal menyiapkan kata sandi pengujian.', 'Failed to generate a temporary password.')
        );
      } else {
        setInfo(json.data as PortalQuickAccessData);
        setShowPassword(false);
        setRecoveryCode('');
      }
    } catch {
      setError(bi('Gagal menghubungi server.', 'Failed to reach the server.'));
    } finally {
      setGenerating(false);
    }
  };

  const copyText = async (value: string, label: 'Email copied' | 'Password copied') => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopyToast(label);
      window.setTimeout(() => {
        setCopyToast((prev) => (prev === label ? null : prev));
      }, 2200);
    } catch {
      setError(bi('Gagal menyalin ke clipboard.', 'Failed to copy to clipboard.'));
    }
  };

  const handleGoToLogin = (portal: QuickAccessPortalType) => {
    onClose();
    onOpenPortalLogin(portal);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#172554]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="portal-quick-access-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[380px] max-h-[85dvh] overflow-y-auto rounded-2xl bg-white text-[#171E24] border border-slate-200 shadow-2xl">
        {/* Compact Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 bg-[#172554] text-white">
          <div className="min-w-0">
            <h3
              id="portal-quick-access-title"
              className="font-heading font-bold text-sm text-white leading-tight truncate"
            >
              {bi('Akses Cepat Portal', 'Portal Quick Access')}
            </h3>
            <p className="text-[11px] text-blue-100/80 mt-0.5 truncate">
              Smart Tech Digital Indonesia
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={bi('Tutup panel akses cepat', 'Close quick access panel')}
            className="w-9 h-9 rounded-lg hover:bg-white/10 inline-flex items-center justify-center text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">
          {/* Two Simple Portal Choices */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              id="quick-select-admin"
              onClick={() => handleSelectPortal('admin')}
              className={`min-h-[44px] px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                selectedPortal === 'admin'
                  ? 'bg-[#2F70F2] text-white border-[#2F70F2] shadow-xs'
                  : 'bg-[#F0F7FF] text-[#172554] border-slate-200 hover:border-[#2F70F2]/50'
              }`}
            >
              <span className="material-symbols-outlined text-base shrink-0" aria-hidden="true">
                admin_panel_settings
              </span>
              <span className="truncate">{bi('Portal Admin', 'Admin Portal')}</span>
            </button>

            <button
              type="button"
              id="quick-select-client"
              onClick={() => handleSelectPortal('client')}
              className={`min-h-[44px] px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                selectedPortal === 'client'
                  ? 'bg-[#2F70F2] text-white border-[#2F70F2] shadow-xs'
                  : 'bg-[#F0F7FF] text-[#172554] border-slate-200 hover:border-[#2F70F2]/50'
              }`}
            >
              <span className="material-symbols-outlined text-base shrink-0" aria-hidden="true">
                person
              </span>
              <span className="truncate">{bi('Portal Klien', 'Client Portal')}</span>
            </button>
          </div>

          {/* Small Copy Toast */}
          {copyToast && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
            >
              <span className="material-symbols-outlined text-sm text-emerald-600" aria-hidden="true">
                check_circle
              </span>
              <span>
                {copyToast === 'Email copied'
                  ? bi('Email disalin', 'Email copied')
                  : bi('Kata sandi disalin', 'Password copied')}
              </span>
            </div>
          )}

          {/* Error Notice */}
          {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {error}
            </div>
          )}

          {/* Prompt to Pick a Portal */}
          {!selectedPortal && (
            <p className="text-xs text-slate-500 text-center py-3">
              {isId ? (
                <>
                  Pilih <strong>Portal Admin</strong> atau <strong>Portal Klien</strong> untuk melihat informasi login pengujian.
                </>
              ) : (
                <>
                  Select <strong>Admin Portal</strong> or <strong>Client Portal</strong> to view testing login credentials.
                </>
              )}
            </p>
          )}

          {/* Loading State */}
          {selectedPortal && loading && (
            <div className="py-6 text-center text-xs text-slate-500">
              {bi('Memuat informasi login...', 'Loading login information...')}
            </div>
          )}

          {/* Production Disabled State */}
          {selectedPortal && !loading && info && !info.enabled && (
            <div className="space-y-3">
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 leading-relaxed">
                {bi(
                  'Akses quick login hanya tersedia di lingkungan pengujian.',
                  'Quick login access is only available in testing environments.'
                )}
              </div>
              <button
                type="button"
                onClick={() => handleGoToLogin(selectedPortal)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#172554] hover:bg-[#2F70F2] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>
                  {isId
                    ? `Buka Halaman Login ${selectedPortal === 'admin' ? 'Portal Admin' : 'Portal Klien'}`
                    : `Open ${selectedPortal === 'admin' ? 'Admin Portal' : 'Client Portal'} Login`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Active Testing Portal Credentials View */}
          {selectedPortal && !loading && info && info.enabled && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <span className="font-heading font-extrabold text-xs tracking-wider uppercase text-[#172554]">
                  {selectedPortal === 'admin' ? 'ADMIN PORTAL' : 'CLIENT PORTAL'}
                </span>
                <span className="text-[11px] font-medium text-slate-500">
                  {bi('Akun Pengujian', 'Testing Account')}
                </span>
              </div>

              {/* Email Row */}
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-500">
                  Email
                </label>
                <div className="flex items-center gap-2 rounded-xl bg-[#F0F7FF] border border-slate-200 px-3 py-2">
                  <span className="text-xs sm:text-sm font-medium text-[#171E24] truncate flex-1 min-w-0 select-all">
                    {info.username || '-'}
                  </span>
                  {info.username && (
                    <button
                      type="button"
                      onClick={() => copyText(info.username!, 'Email copied')}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-[#172554] text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                    >
                      {bi('Salin', 'Copy')}
                    </button>
                  )}
                </div>
              </div>

              {/* Password Row */}
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-500">
                  {bi('Kata Sandi', 'Password')}
                </label>
                {info.passwordAvailable && info.password ? (
                  <div className="flex items-center gap-1.5 rounded-xl bg-[#F0F7FF] border border-slate-200 px-3 py-2">
                    <span className="text-xs sm:text-sm font-medium text-[#171E24] truncate flex-1 min-w-0">
                      {showPassword ? info.password : '••••••••••••'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                    >
                      {isId ? (showPassword ? 'Tutup' : 'Lihat') : showPassword ? 'Hide' : 'Show'}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(info.password!, 'Password copied')}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                    >
                      {bi('Salin', 'Copy')}
                    </button>
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      {selectedPortal === 'admin'
                        ? info.notice
                        : bi(
                            'Kata sandi akun tersimpan terenkripsi (hash) di server. Siapkan kata sandi uji sementara agar dapat disalin untuk masuk.',
                            'Account password is stored as a secure server hash. Generate a temporary test password to copy and sign in.'
                          )}
                    </p>
                    {selectedPortal === 'admin' && info.canGenerateTemp && !info.envPasswordLocked && (
                      <input
                        type="password"
                        autoComplete="off"
                        value={recoveryCode}
                        onChange={(e) => setRecoveryCode(e.target.value)}
                        placeholder={bi('Masukkan kode pemulihan admin', 'Enter admin recovery code')}
                        className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                      />
                    )}
                    {info.canGenerateTemp && (
                      <button
                        type="button"
                        onClick={handlePrepareTestPassword}
                        disabled={generating}
                        className="w-full min-h-[38px] px-3 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        {generating
                          ? bi('Menyiapkan...', 'Preparing...')
                          : bi('Tampilkan Kata Sandi Pengujian', 'Show Test Password')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Direct Login Page Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => handleGoToLogin(selectedPortal)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#172554] hover:bg-[#2F70F2] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {isId
                      ? `Buka Halaman Login ${selectedPortal === 'admin' ? 'Portal Admin' : 'Portal Klien'}`
                      : `Open ${selectedPortal === 'admin' ? 'Admin Portal' : 'Client Portal'} Login`}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
