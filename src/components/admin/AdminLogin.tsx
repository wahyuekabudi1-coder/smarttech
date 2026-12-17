import React, { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { setAdminUser, type AdminUserInfo } from '../../lib/adminAuthClient';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { useLanguage } from '../../i18n';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

interface AdminLoginProps {
  onAuthenticated: (user: AdminUserInfo) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
  sessionNotice?: string;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onAuthenticated,
  onNavigate,
  logoVersion,
  sessionNotice,
}) => {
  const { bi } = useLanguage();
  const [sessionSecretConfigured, setSessionSecretConfigured] = useState(true);
  const [sessionConfigError, setSessionConfigError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/auth/status', { credentials: 'same-origin' })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const payload = data?.data || data || {};
        if (typeof payload.sessionSecretConfigured === 'boolean') {
          setSessionSecretConfigured(payload.sessionSecretConfigured);
        }
        if (typeof payload.sessionConfigError === 'string' && payload.sessionConfigError.trim()) {
          setSessionConfigError(payload.sessionConfigError.trim());
        } else {
          setSessionConfigError('');
        }
      })
      .catch(() => {
        // Login form stays usable; server validates directly upon submit
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError(
        bi('Email dan kata sandi wajib diisi.', 'Email address and password are required.')
      );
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

      const data = await res.json().catch(() => null);

      if (res.ok && data?.success && data?.user) {
        setAdminUser(data.user as AdminUserInfo);
        onAuthenticated(data.user as AdminUserInfo);
        return;
      }

      if (res.status === 401) {
        setError(
          bi('Email atau kata sandi tidak sesuai.', 'Invalid email address or password.')
        );
        return;
      }

      setError(
        data?.error ||
          bi(
            'Tidak dapat memproses login saat ini. Silakan coba beberapa saat lagi.',
            'Unable to process sign in right now. Please try again shortly.'
          )
      );
    } catch {
      setError(
        bi(
          'Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.',
          'Unable to connect to the authentication server. Please check your internet connection.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F0F7FF] text-[#171E24] font-body flex flex-col items-center justify-center px-3 py-5 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-[420px] bg-white rounded-2xl border border-slate-200/90 shadow-[0_14px_40px_-14px_rgba(23,30,36,0.12)] overflow-hidden my-auto">
        <div className="h-1 w-full bg-gradient-to-r from-[#2F70F2] to-[#00D2D3]" />

        <div className="p-5 sm:p-8 space-y-6">
          <div className="flex justify-end -mb-3">
            <LanguageSwitcher variant="light" size="sm" />
          </div>

          {/* Brand Header */}
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#171E24] p-2.5 flex items-center justify-center shadow-sm ring-1 ring-[#171E24]/10">
              <img
                src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
                alt="Smart Tech Digital Indonesia"
                width="56"
                height="56"
                decoding="async"
                className="w-full h-full object-contain"
                onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
              />
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-wide text-[#2F70F2] uppercase">
                Smart Tech Digital Indonesia
              </p>
              <h1 className="font-heading font-extrabold text-xl sm:text-2xl text-[#171E24] tracking-tight">
                {bi('Masuk Administrator', 'Administrator Login')}
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed max-w-xs mx-auto">
                {bi(
                  'Masuk menggunakan akun administrator untuk mengakses Dashboard Admin.',
                  'Sign in with your administrator account to access the Admin Dashboard.'
                )}
              </p>
            </div>
          </div>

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
                className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  /dikunci|lockout/i.test(sessionNotice)
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-[#F0F7FF] border-[#2F70F2]/25 text-[#171E24]'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-base shrink-0 mt-0.5 ${
                    /dikunci|lockout/i.test(sessionNotice) ? 'text-amber-700' : 'text-[#2F70F2]'
                  }`}
                >
                  {/dikunci|lockout/i.test(sessionNotice) ? 'lock' : 'info'}
                </span>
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

            {/* Email */}
            <div>
              <label
                htmlFor="admin-login-email"
                className="block text-xs font-semibold text-[#171E24] mb-1.5"
              >
                {bi('Alamat Email', 'Email Address')}
              </label>
              <input
                id="admin-login-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={bi('nama@perusahaan.com', 'name@company.com')}
                disabled={submitting}
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15 transition-shadow disabled:bg-slate-50"
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="admin-login-password"
                className="block text-xs font-semibold text-[#171E24] mb-1.5"
              >
                {bi('Kata Sandi', 'Password')}
              </label>
              <div className="relative">
                <input
                  id="admin-login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={bi('Masukkan kata sandi', 'Enter your password')}
                  disabled={submitting}
                  className="w-full min-h-[44px] pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15 transition-shadow disabled:bg-slate-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? bi('Sembunyikan kata sandi', 'Hide password')
                      : bi('Tampilkan kata sandi', 'Show password')
                  }
                  className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[40px] min-h-[40px] w-10 h-10 rounded-lg text-slate-500 hover:text-[#171E24] hover:bg-slate-100 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-lg">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <span className={`material-symbols-outlined text-lg ${submitting ? 'animate-spin' : ''}`}>
                {submitting ? 'progress_activity' : 'login'}
              </span>
              <span>
                {submitting ? bi('Memverifikasi...', 'Verifying...') : bi('Masuk', 'Sign In')}
              </span>
            </button>
          </form>

          {/* Footer Link */}
          <div className="pt-4 border-t border-slate-200/80 flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[44px] px-1 text-slate-600 hover:text-[#171E24] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Kembali ke Website', 'Back to Website')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
