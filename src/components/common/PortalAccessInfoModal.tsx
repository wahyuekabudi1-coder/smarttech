import React, { useState, useEffect, useCallback } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '../../i18n';

interface PortalAccessInfoPayload {
  enabled: boolean;
  portal: 'admin' | 'client';
  portalLabel: string;
  portalPath: string;
  portalUrl: string;
  environmentMode: 'development' | 'staging' | 'production' | 'test';
  username?: string;
  passwordAvailable: boolean;
  password?: string;
  passwordSource?: 'env' | 'temporary_generated' | 'unavailable';
  canGenerateTemp: boolean;
  envPasswordLocked?: boolean;
  recoveryConfigured?: boolean;
  requiresRecoveryAuth?: boolean;
  notice: string;
}

interface PortalAccessInfoModalProps {
  portal: 'admin' | 'client';
  onCredentialsGenerated?: (username?: string) => void;
  onBackToLogin?: (username?: string) => void;
}

export const PortalAccessInfoModal: React.FC<PortalAccessInfoModalProps> = ({
  portal,
  onCredentialsGenerated,
  onBackToLogin,
}) => {
  const { bi } = useLanguage();
  const [info, setInfo] = useState<PortalAccessInfoPayload | null>(null);
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState('');
  const [error, setError] = useState('');

  // Recovery authorization input required for Admin temp password generation
  const [showRecoveryForm, setShowRecoveryForm] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [showRecoveryCode, setShowRecoveryCode] = useState(false);

  const isAdminPortal = portal === 'admin';
  const endpointBase = isAdminPortal
    ? '/api/portal-access-info/admin'
    : '/api/portal-access-info/client';

  const fetchInfo = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(endpointBase, { credentials: 'same-origin' });
      const data = await res.json();
      if (res.ok && data?.success && data.data) {
        setInfo(data.data);
      } else {
        setInfo(null);
      }
    } catch {
      setError(
        bi(
          'Gagal memuat informasi akses sementara dari server.',
          'Failed to load temporary access details from the server.'
        )
      );
    } finally {
      setLoading(false);
      setChecked(true);
    }
  }, [endpointBase, bi]);

  useEffect(() => {
    fetchInfo();
  }, [fetchInfo]);

  const handleClose = useCallback(() => {
    setOpen(false);
    setShowRecoveryForm(false);
    setRecoveryCode('');
    setShowRecoveryCode(false);
    setShowPassword(false);
    // Clear one-time generated password once user explicitly returns/closes
    setInfo((prev) =>
      prev && prev.passwordSource === 'temporary_generated'
        ? { ...prev, passwordAvailable: false, password: undefined, passwordSource: 'unavailable' }
        : prev
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  const handleOpen = () => {
    setShowPassword(false);
    setCopiedMsg('');
    setError('');
    setShowRecoveryForm(false);
    setRecoveryCode('');
    setShowRecoveryCode(false);
    setOpen(true);
    if (!info?.password) {
      fetchInfo();
    }
  };

  const handleBackToLogin = () => {
    const email = info?.username;
    handleClose();
    if (onBackToLogin) {
      onBackToLogin(email);
    }
  };

  const handleGenerateTempPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (generating) return;

    if (isAdminPortal && !recoveryCode.trim()) {
      setShowRecoveryForm(true);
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
    setCopiedMsg('');
    try {
      const res = await fetch(`${endpointBase}/generate-temp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechQuickAccess',
        },
        credentials: 'same-origin',
        body: isAdminPortal
          ? JSON.stringify({ recoveryCode: recoveryCode.trim() })
          : undefined,
      });
      const data = await res.json();
      if (res.ok && data?.success && data.data) {
        setInfo(data.data);
        setShowPassword(false);
        setShowRecoveryForm(false);
        setRecoveryCode('');
        if (onCredentialsGenerated) {
          onCredentialsGenerated(data.data.username);
        }
      } else {
        setError(
          data?.error ||
            bi(
              'Tidak dapat membuat kata sandi sementara saat ini.',
              'Unable to generate a temporary password right now.'
            )
        );
      }
    } catch {
      setError(
        bi(
          'Gagal menghubungi server untuk membuat kata sandi sementara.',
          'Failed to contact the server to generate a temporary password.'
        )
      );
    } finally {
      setGenerating(false);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedMsg(
        label === 'Password'
          ? bi('Kata sandi berhasil disalin', 'Password Copied Successfully')
          : bi(`Berhasil disalin — ${label}`, `Copied Successfully — ${label}`)
      );
      window.setTimeout(() => {
        setCopiedMsg('');
      }, 3000);
    } catch {
      setError(bi('Gagal menyalin ke clipboard browser.', 'Failed to copy to clipboard.'));
    }
  };

  const handleCopyAll = () => {
    if (!info) return;
    const lines = [
      `Portal: ${info.portalLabel}`,
      `URL: ${info.portalUrl}`,
      `Username / Email: ${info.username || '-'}`,
      `Password: ${
        info.passwordAvailable && info.password
          ? info.password
          : bi('(Gunakan tombol Buat Kata Sandi Sementara)', '(Use the Generate Temporary Password button)')
      }`,
    ];
    copyToClipboard(lines.join('\n'), bi('Semua Kredensial', 'All Credentials'));
  };

  // Hide completely when disabled on server (e.g. default production mode)
  if (checked && (!info || !info.enabled)) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label={
          isAdminPortal
            ? bi('Akses Cepat Admin', 'Admin Quick Access')
            : bi('Akses Demo Portal Klien', 'Client Portal Demo Access')
        }
        title={
          isAdminPortal
            ? bi('Akses Cepat Admin', 'Admin Quick Access')
            : bi('Informasi akses pengujian sementara', 'Temporary testing access details')
        }
        className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-500 hover:text-[#171E24] hover:bg-slate-100/80 transition-colors cursor-pointer"
      >
        <span className="material-symbols-outlined text-[15px]">vpn_key</span>
        <span>
          {isAdminPortal
            ? bi('Akses Cepat Admin', 'Admin Quick Access')
            : bi('Akses Demo', 'Demo Access')}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-access-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-start sm:items-center justify-center p-4 pt-6 sm:pt-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="w-full max-w-[calc(100vw-2rem)] sm:max-w-md max-h-[85dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 text-left">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block text-[10px] uppercase tracking-wider font-semibold text-[#2F70F2] mb-1">
                  {isAdminPortal
                    ? bi('Akses Cepat Aman', 'Secure Quick Access')
                    : bi('Akses Pengujian Sementara', 'Temporary Testing Access')}
                </span>
                <h3
                  id="portal-access-modal-title"
                  className="font-heading font-extrabold text-base sm:text-lg text-[#171E24] leading-snug"
                >
                  {isAdminPortal
                    ? bi('PORTAL ADMIN', 'ADMIN PORTAL')
                    : info?.portalLabel || bi('Portal Klien Smart Tech', 'Smart Tech Client Portal')}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={bi('Tutup panel akses', 'Close access panel')}
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 -mr-2 -mt-2 rounded-lg text-slate-400 hover:text-[#171E24] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            {/* Copied Toast */}
            {copiedMsg && (
              <div
                role="status"
                aria-live="polite"
                className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-base shrink-0">check_circle</span>
                <span>{copiedMsg}</span>
              </div>
            )}

            {/* Error Alert */}
            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2"
              >
                <span className="material-symbols-outlined text-base shrink-0 mt-0.5">error</span>
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {loading && !info ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                <span className="material-symbols-outlined animate-spin text-[#2F70F2] text-2xl">
                  progress_activity
                </span>
                <span>{bi('Memuat informasi akses dari server...', 'Loading access details from server...')}</span>
              </div>
            ) : info ? (
              <div className="space-y-3.5">
                {/* Email / Username */}
                <div className="p-3.5 rounded-xl bg-[#F0F7FF] border border-slate-200 space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-600">
                    {isAdminPortal ? 'Email' : bi('Nama Pengguna / Email', 'Username / Email')}
                  </span>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <code className="flex-1 min-w-0 font-mono text-xs sm:text-sm text-[#171E24] bg-white border border-slate-200 rounded-lg px-3 py-2.5 break-all">
                      {info.username || '-'}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(info.username || '', 'Email')}
                      disabled={!info.username}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-white border border-slate-300 hover:border-[#2F70F2] hover:text-[#2F70F2] text-[#171E24] text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-base">content_copy</span>
                      <span>
                        {isAdminPortal ? bi('Salin Email', 'Copy Email') : bi('Salin Akun', 'Copy Username')}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Password */}
                <div className="p-3.5 rounded-xl bg-[#F0F7FF] border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">
                      {bi('Kata Sandi', 'Password')}
                    </span>
                    {info.passwordAvailable && (
                      <span className="text-[10px] font-semibold text-emerald-700">
                        {info.passwordSource === 'temporary_generated'
                          ? bi('Ditampilkan Satu Kali', 'Shown Once')
                          : bi('Aktif', 'Active')}
                      </span>
                    )}
                  </div>

                  {info.passwordAvailable && info.password ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <code className="flex-1 min-w-0 font-mono text-xs sm:text-sm text-[#171E24] bg-white border border-slate-200 rounded-lg px-3 py-2.5 break-all tracking-wider">
                          {showPassword ? info.password : '••••••••••••'}
                        </code>
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? bi('Sembunyikan Kata Sandi', 'Hide Password')
                              : bi('Tampilkan Kata Sandi', 'Show Password')
                          }
                          className="inline-flex items-center justify-center gap-1 min-w-[64px] min-h-[44px] px-2.5 rounded-lg bg-white border border-slate-300 hover:border-[#2F70F2] hover:text-[#2F70F2] text-[#171E24] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          <span className="material-symbols-outlined text-base">
                            {showPassword ? 'visibility_off' : 'visibility'}
                          </span>
                          <span>{showPassword ? bi('Tutup', 'Hide') : bi('Lihat', 'Show')}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => copyToClipboard(info.password || '', 'Password')}
                        className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">content_copy</span>
                        <span>{bi('Salin Kata Sandi', 'Copy Password')}</span>
                      </button>
                    </div>
                  ) : isAdminPortal ? (
                    <div className="space-y-3">
                      <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 leading-relaxed">
                        {info.envPasswordLocked
                          ? info.notice
                          : bi(
                              'Kata sandi belum tersedia. Buat kata sandi sementara melalui proses pemulihan yang aman.',
                              'Password not available yet. Generate a temporary password via secure recovery.'
                            )}
                      </div>

                      {info.canGenerateTemp && !info.envPasswordLocked && (
                        <>
                          {!showRecoveryForm ? (
                            <button
                              type="button"
                              onClick={() => {
                                setError('');
                                setShowRecoveryForm(true);
                              }}
                              className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-[#171E24] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-base">key_vertical</span>
                              <span>
                                {bi('Buat Kata Sandi Sementara Baru', 'Generate New Temporary Password')}
                              </span>
                            </button>
                          ) : (
                            <form onSubmit={handleGenerateTempPassword} className="space-y-2.5">
                              <div>
                                <label
                                  htmlFor="quick-access-recovery-code"
                                  className="block text-[11px] font-semibold text-[#171E24] mb-1"
                                >
                                  {bi('Kode Pemulihan (ADMIN_RECOVERY_TOKEN)', 'Recovery Code (ADMIN_RECOVERY_TOKEN)')}
                                </label>
                                <div className="relative">
                                  <input
                                    id="quick-access-recovery-code"
                                    type={showRecoveryCode ? 'text' : 'password'}
                                    required
                                    autoComplete="off"
                                    value={recoveryCode}
                                    onChange={(e) => setRecoveryCode(e.target.value)}
                                    placeholder={bi('Masukkan kode pemulihan server', 'Enter server recovery code')}
                                    className="w-full min-h-[44px] pl-3 pr-11 py-2 rounded-lg border border-slate-300 bg-white text-base sm:text-xs text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowRecoveryCode((prev) => !prev)}
                                    aria-label={
                                      showRecoveryCode
                                        ? bi('Sembunyikan kode pemulihan', 'Hide recovery code')
                                        : bi('Tampilkan kode pemulihan', 'Show recovery code')
                                    }
                                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-500 hover:text-[#171E24] cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-base">
                                      {showRecoveryCode ? 'visibility_off' : 'visibility'}
                                    </span>
                                  </button>
                                </div>
                              </div>

                              <button
                                type="submit"
                                disabled={generating}
                                className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                              >
                                <span className="material-symbols-outlined text-base">
                                  {generating ? 'progress_activity' : 'key_vertical'}
                                </span>
                                <span>
                                  {generating
                                    ? bi('Membuat Kata Sandi...', 'Generating Password...')
                                    : bi('Buat Kata Sandi Sementara Baru', 'Generate New Temporary Password')}
                                </span>
                              </button>
                            </form>
                          )}
                        </>
                      )}
                    </div>
                  ) : (
                    /* Client Portal flow preserved intact */
                    <div className="space-y-2.5">
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                        {bi(
                          'Kata sandi disimpan terenkripsi (scrypt hash) di server sehingga tidak dapat dibaca ulang dalam bentuk teks biasa.',
                          'Password is stored as an encrypted scrypt hash on the server and cannot be read back in plaintext.'
                        )}
                      </div>
                      {info.canGenerateTemp && (
                        <button
                          type="button"
                          onClick={() => handleGenerateTempPassword()}
                          disabled={generating}
                          className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-lg bg-[#171E24] hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <span className="material-symbols-outlined text-base">
                            {generating ? 'progress_activity' : 'key_vertical'}
                          </span>
                          <span>
                            {generating
                              ? bi('Membuat Kata Sandi...', 'Generating Password...')
                              : bi('Buat Kata Sandi Sementara', 'Generate Temporary Password')}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Bottom Actions */}
                {isAdminPortal ? (
                  <div className="flex flex-col gap-2 pt-1">
                    {info.passwordAvailable && info.canGenerateTemp && !info.envPasswordLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          setInfo((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  passwordAvailable: false,
                                  password: undefined,
                                  passwordSource: 'unavailable',
                                }
                              : prev
                          );
                          setShowRecoveryForm(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">refresh</span>
                        <span>
                          {bi('Buat Kata Sandi Sementara Baru', 'Generate New Temporary Password')}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleBackToLogin}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-[#171E24] hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{bi('Kembali ke Login', 'Back to Login')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCopyAll}
                      disabled={!info.username}
                      className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-base">assignment</span>
                      <span>{bi('Salin Semua Kredensial', 'Copy All Credentials')}</span>
                    </button>

                    {info.passwordAvailable && info.canGenerateTemp && (
                      <button
                        type="button"
                        onClick={() => handleGenerateTempPassword()}
                        disabled={generating}
                        className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-sm">refresh</span>
                        <span>
                          {generating
                            ? bi('Memperbarui...', 'Updating...')
                            : bi('Buat Ulang Kata Sandi Sementara', 'Regenerate Temporary Password')}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Security Notice */}
                <p className="text-[11px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                  {info.notice}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
};
