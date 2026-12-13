import React, { useState, useEffect, useCallback } from 'react';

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
  notice: string;
}

interface PortalAccessInfoModalProps {
  portal: 'admin' | 'client';
  onCredentialsGenerated?: (username?: string) => void;
}

export const PortalAccessInfoModal: React.FC<PortalAccessInfoModalProps> = ({
  portal,
  onCredentialsGenerated,
}) => {
  const [info, setInfo] = useState<PortalAccessInfoPayload | null>(null);
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState('');
  const [error, setError] = useState('');

  const endpointBase =
    portal === 'admin'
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
      setError('Gagal memuat informasi akses sementara dari server.');
    } finally {
      setLoading(false);
      setChecked(true);
    }
  }, [endpointBase]);

  useEffect(() => {
    fetchInfo();
  }, [fetchInfo]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleOpen = () => {
    setShowPassword(false);
    setCopiedMsg('');
    setError('');
    setOpen(true);
    if (!info?.password) {
      fetchInfo();
    }
  };

  const handleGenerateTempPassword = async () => {
    if (generating) return;
    setGenerating(true);
    setError('');
    setCopiedMsg('');
    try {
      const res = await fetch(`${endpointBase}/generate-temp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (res.ok && data?.success && data.data) {
        setInfo(data.data);
        setShowPassword(false);
        if (onCredentialsGenerated) {
          onCredentialsGenerated(data.data.username);
        }
      } else {
        setError(data?.error || 'Tidak dapat membuat password sementara saat ini.');
      }
    } catch {
      setError('Gagal menghubungi server untuk membuat password sementara.');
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
      setCopiedMsg(`Copied Successfully — ${label}`);
      window.setTimeout(() => {
        setCopiedMsg('');
      }, 2800);
    } catch {
      setError('Gagal menyalin ke clipboard browser.');
    }
  };

  const handleCopyAll = () => {
    if (!info) return;
    const lines = [
      `Portal: ${info.portalLabel}`,
      `URL: ${info.portalUrl}`,
      `Username / Email: ${info.username || '-'}`,
      `Password: ${info.passwordAvailable && info.password ? info.password : '(Gunakan tombol Generate Password Sementara)'}`,
    ];
    copyToClipboard(lines.join('\n'), 'All Credentials');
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
        aria-label={`Demo Access ${portal === 'admin' ? 'Portal Admin' : 'Portal Client'}`}
        title="Informasi akses pengujian sementara"
        className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-slate-400 hover:text-slate-600 hover:bg-slate-100/80 transition-colors cursor-pointer"
      >
        <span className="material-symbols-outlined text-[15px]">vpn_key</span>
        <span>Demo Access</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-access-modal-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-start sm:items-center justify-center p-4 pt-6 sm:pt-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="w-full max-w-[calc(100vw-2rem)] sm:max-w-md max-h-[85dvh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 text-left">
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block font-mono text-[10px] uppercase tracking-wider font-semibold text-blue mb-1">
                  Temporary Testing Access
                </span>
                <h3
                  id="portal-access-modal-title"
                  className="font-heading font-bold text-base sm:text-lg text-navy leading-snug"
                >
                  {info?.portalLabel ||
                    (portal === 'admin' ? 'Portal Admin Smart Tech' : 'Portal Client Smart Tech')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup panel akses"
                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 -mr-2 -mt-2 rounded-lg text-slate-400 hover:text-navy hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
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
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-base shrink-0">error</span>
                <span>{error}</span>
              </div>
            )}

            {loading && !info ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                <span className="material-symbols-outlined animate-spin text-blue text-2xl">
                  progress_activity
                </span>
                <span>Memuat informasi akses dari server...</span>
              </div>
            ) : info ? (
              <div className="space-y-3.5">
                {/* Portal URL */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[11px] font-semibold text-slate-500">Portal URL</span>
                    <span className="font-mono text-[10px] uppercase text-slate-400">
                      {info.environmentMode}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-navy break-all select-all">
                    {info.portalUrl}
                  </p>
                </div>

                {/* Username / Email */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-500">
                    Username / Email
                  </span>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <code className="flex-1 min-w-0 font-mono text-xs sm:text-sm text-navy bg-white border border-slate-200 rounded-lg px-3 py-2.5 break-all">
                      {info.username || '-'}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(info.username || '', 'Username')}
                      disabled={!info.username}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-white border border-slate-300 hover:border-blue hover:text-blue text-navy text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-base">content_copy</span>
                      <span>Copy Username</span>
                    </button>
                  </div>
                </div>

                {/* Password */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-500">Password</span>
                    {info.passwordAvailable && (
                      <span className="text-[10px] font-mono text-emerald-700 font-semibold">
                        {info.passwordSource === 'temporary_generated'
                          ? 'Temporary Hash Active'
                          : 'Server Env Active'}
                      </span>
                    )}
                  </div>

                  {info.passwordAvailable && info.password ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5">
                        <code className="flex-1 min-w-0 font-mono text-xs sm:text-sm text-navy bg-white border border-slate-200 rounded-lg px-3 py-2.5 break-all tracking-wider">
                          {showPassword ? info.password : '••••••••••••'}
                        </code>
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                          title={showPassword ? 'Hide Password' : 'Show Password'}
                          className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 rounded-lg bg-white border border-slate-300 hover:border-blue hover:text-blue text-slate-600 transition-colors cursor-pointer shrink-0"
                        >
                          <span className="material-symbols-outlined text-lg">
                            {showPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(info.password || '', 'Password')}
                        className="w-full inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg bg-white border border-slate-300 hover:border-blue hover:text-blue text-navy text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">content_copy</span>
                        <span>Copy Password</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                        Password disimpan terenkripsi (scrypt hash) di server sehingga tidak dapat dibaca ulang dalam plaintext.
                      </div>
                      {info.canGenerateTemp && (
                        <button
                          type="button"
                          onClick={handleGenerateTempPassword}
                          disabled={generating}
                          className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 rounded-lg bg-navy hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <span className="material-symbols-outlined text-base">
                            {generating ? 'progress_activity' : 'key_vertical'}
                          </span>
                          <span>
                            {generating ? 'Membuat Password...' : 'Generate Password Sementara'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Copy All Credentials */}
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyAll}
                    disabled={!info.username}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl bg-blue hover:bg-blue-hover text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-base">assignment</span>
                    <span>Copy All Credentials</span>
                  </button>

                  {info.passwordAvailable && info.canGenerateTemp && (
                    <button
                      type="button"
                      onClick={handleGenerateTempPassword}
                      disabled={generating}
                      className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-sm">refresh</span>
                      <span>
                        {generating ? 'Memperbarui...' : 'Buat Ulang Password Sementara'}
                      </span>
                    </button>
                  )}
                </div>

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
