import React, { useState, useEffect, useCallback } from 'react';
import { setAdminSession, type AdminUserInfo } from '../../lib/adminAuthClient';

interface AdminLoginProps {
  onAuthenticated: (user: AdminUserInfo) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
  sessionNotice?: string;
}

const REMEMBER_EMAIL_STORAGE_KEY = 'smarttech_admin_remember_email';

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onAuthenticated,
  onNavigate,
  logoVersion,
  sessionNotice,
}) => {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [sessionSecretConfigured, setSessionSecretConfigured] = useState(true);
  const [sessionConfigError, setSessionConfigError] = useState('');
  const [detectedAdminEmail, setDetectedAdminEmail] = useState('');

  const [email, setEmail] = useState('');
  const [rememberEmail, setRememberEmail] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [emailCopied, setEmailCopied] = useState(false);

  const fetchAuthStatus = useCallback(() => {
    let mounted = true;
    fetch('/api/admin/auth/status', { credentials: 'same-origin' })
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return;
        const payload = data?.data || data || {};
        if (typeof payload.sessionSecretConfigured === 'boolean') {
          setSessionSecretConfigured(payload.sessionSecretConfigured);
        }
        if (typeof payload.sessionConfigError === 'string' && payload.sessionConfigError.trim()) {
          setSessionConfigError(payload.sessionConfigError.trim());
        } else {
          setSessionConfigError('');
        }
        const hint = typeof payload.adminEmailHint === 'string' ? payload.adminEmailHint.trim() : '';
        if (hint) {
          setDetectedAdminEmail(hint);
          setEmail(hint);
        } else {
          try {
            const remembered = window.localStorage.getItem(REMEMBER_EMAIL_STORAGE_KEY) || '';
            if (remembered) {
              setEmail(remembered);
            }
          } catch {
            // ignore storage failure
          }
        }
      })
      .catch(() => {
        if (mounted) setError('Gagal memeriksa status autentikasi server.');
      })
      .finally(() => {
        if (mounted) setCheckingStatus(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    return fetchAuthStatus();
  }, [fetchAuthStatus]);

  const handleCopyEmail = async () => {
    const target = (email || detectedAdminEmail).trim();
    if (!target) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(target);
      } else {
        const ta = document.createElement('textarea');
        ta.value = target;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setEmailCopied(true);
      window.setTimeout(() => setEmailCopied(false), 2400);
    } catch {
      setError('Gagal menyalin email ke clipboard browser.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Email dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechAdminLogin',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const data = await res.json();

      if (res.ok && data.success && data.token && data.user) {
        try {
          if (rememberEmail) {
            window.localStorage.setItem(REMEMBER_EMAIL_STORAGE_KEY, cleanEmail);
          } else {
            window.localStorage.removeItem(REMEMBER_EMAIL_STORAGE_KEY);
          }
        } catch {
          // ignore storage failure
        }
        setAdminSession(data.token, data.user);
        onAuthenticated(data.user);
      } else {
        setError(data.error || 'Autentikasi gagal. Periksa kembali email dan password Anda.');
      }
    } catch {
      setError('Gagal terhubung ke server autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F0F7FF] text-[#171E24] font-body flex flex-col items-center justify-center px-3 py-5 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-[440px] bg-white rounded-2xl border border-slate-200/90 shadow-[0_14px_40px_-14px_rgba(23,30,36,0.12)] overflow-hidden my-auto">
        <div className="h-1 w-full bg-gradient-to-r from-[#2F70F2] to-[#00D2D3]" />

        <div className="p-5 sm:p-8 space-y-6">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#171E24] p-2.5 flex items-center justify-center shadow-sm ring-1 ring-[#171E24]/10">
              <img
                src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
                alt="Smart Tech Digital Indonesia"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
                }}
              />
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-wide text-[#2F70F2] uppercase">
                Smart Tech Digital Indonesia
              </p>
              <h1 className="font-heading font-extrabold text-xl sm:text-2xl text-[#171E24] tracking-tight">
                Administrator Login
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed max-w-sm mx-auto">
                Akses khusus administrator untuk mengelola CRM, persetujuan demo, dan operasional proyek.
              </p>
            </div>
          </div>

          {checkingStatus ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs text-slate-500">
              <span className="material-symbols-outlined animate-spin text-[#2F70F2] text-2xl">
                progress_activity
              </span>
              <span>Memeriksa status autentikasi admin...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!sessionSecretConfigured && sessionConfigError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2"
                >
                  <span className="material-symbols-outlined text-base shrink-0 mt-0.5">warning</span>
                  <span className="leading-relaxed">{sessionConfigError}</span>
                </div>
              )}

              {sessionNotice && !error && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-[#F0F7FF] border border-[#2F70F2]/25 text-[#171E24] text-xs flex items-start gap-2"
                >
                  <span className="material-symbols-outlined text-base text-[#2F70F2] shrink-0 mt-0.5">info</span>
                  <span className="leading-relaxed">{sessionNotice}</span>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2"
                >
                  <span className="material-symbols-outlined text-base shrink-0 mt-0.5">error</span>
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              {/* Email Admin */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="admin-login-email"
                    className="block text-xs font-semibold text-[#171E24]"
                  >
                    Email Admin
                  </label>
                  {emailCopied && (
                    <span className="text-[11px] font-semibold text-emerald-700">
                      Email disalin
                    </span>
                  )}
                </div>
                <div className="flex items-stretch gap-2">
                  <input
                    id="admin-login-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@smarttech.id"
                    className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15 transition-shadow"
                  />
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    disabled={!email.trim()}
                    aria-label="Copy Email Admin"
                    title="Copy Email"
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-[#F0F7FF] hover:border-[#2F70F2] hover:text-[#2F70F2] text-xs font-semibold text-[#171E24] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-base">
                      {emailCopied ? 'check' : 'content_copy'}
                    </span>
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="admin-login-password"
                  className="block text-xs font-semibold text-[#171E24] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password admin"
                    className="w-full min-h-[44px] pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15 transition-shadow"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[40px] min-h-[40px] w-10 h-10 rounded-lg text-slate-500 hover:text-[#171E24] hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <span className="material-symbols-outlined text-lg">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label className="inline-flex items-center gap-2 min-h-[40px] text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberEmail}
                    onChange={(e) => setRememberEmail(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#2F70F2] focus:ring-[#2F70F2]"
                  />
                  <span>Remember Email</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-lg">login</span>
                <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Admin Dashboard'}</span>
              </button>
            </form>
          )}

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-slate-200/80 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[44px] px-1 text-slate-600 hover:text-[#171E24] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">arrow_back</span>
              <span>Kembali ke Website</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
