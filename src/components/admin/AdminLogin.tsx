import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { setAdminSession, type AdminUserInfo } from '../../lib/adminAuthClient';
import { PortalAccessInfoModal } from '../common/PortalAccessInfoModal';

interface AdminLoginProps {
  onAuthenticated: (user: AdminUserInfo) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
  sessionNotice?: string;
}

type ViewMode = 'login' | 'recovery';

interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Belum Memenuhi' | 'Lemah' | 'Sedang' | 'Kuat' | 'Sangat Kuat';
  barColor: string;
  textColor: string;
  hasMinLength: boolean;
  hasUpperLower: boolean;
  hasNumberOrSymbol: boolean;
}

const REMEMBER_EMAIL_STORAGE_KEY = 'smarttech_admin_remember_email';

function evaluatePasswordStrength(pw: string): PasswordStrengthResult {
  const hasMinLength = pw.length >= 12;
  const hasUpperLower = /[a-z]/.test(pw) && /[A-Z]/.test(pw);
  const hasNumber = /\d/.test(pw);
  const hasSymbol = /[^a-zA-Z0-9]/.test(pw);
  const hasNumberOrSymbol = hasNumber || hasSymbol;

  if (!pw) {
    return {
      score: 0,
      label: 'Belum Memenuhi',
      barColor: 'bg-slate-200',
      textColor: 'text-slate-500',
      hasMinLength: false,
      hasUpperLower: false,
      hasNumberOrSymbol: false,
    };
  }

  let points = 0;
  if (hasMinLength) points += 1;
  if (hasUpperLower) points += 1;
  if (hasNumber) points += 1;
  if (hasSymbol) points += 1;
  if (pw.length >= 16 && points >= 3) points = 4;

  if (!hasMinLength) {
    return {
      score: 1,
      label: 'Belum Memenuhi',
      barColor: 'bg-red-500',
      textColor: 'text-red-600',
      hasMinLength,
      hasUpperLower,
      hasNumberOrSymbol,
    };
  }

  if (points <= 1) {
    return {
      score: 1,
      label: 'Lemah',
      barColor: 'bg-amber-500',
      textColor: 'text-amber-700',
      hasMinLength,
      hasUpperLower,
      hasNumberOrSymbol,
    };
  }
  if (points === 2) {
    return {
      score: 2,
      label: 'Sedang',
      barColor: 'bg-amber-500',
      textColor: 'text-amber-700',
      hasMinLength,
      hasUpperLower,
      hasNumberOrSymbol,
    };
  }
  if (points === 3) {
    return {
      score: 3,
      label: 'Kuat',
      barColor: 'bg-[#2F70F2]',
      textColor: 'text-[#2F70F2]',
      hasMinLength,
      hasUpperLower,
      hasNumberOrSymbol,
    };
  }
  return {
    score: 4,
    label: 'Sangat Kuat',
    barColor: 'bg-emerald-600',
    textColor: 'text-emerald-700',
    hasMinLength,
    hasUpperLower,
    hasNumberOrSymbol,
  };
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onAuthenticated,
  onNavigate,
  logoVersion,
  sessionNotice,
}) => {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envPasswordLocked, setEnvPasswordLocked] = useState(false);
  const [recoveryConfigured, setRecoveryConfigured] = useState(true);
  const [sessionSecretConfigured, setSessionSecretConfigured] = useState(true);
  const [sessionConfigError, setSessionConfigError] = useState('');
  const [detectedAdminEmail, setDetectedAdminEmail] = useState('');

  const [viewMode, setViewMode] = useState<ViewMode>('login');

  // Login & first-time setup state
  const [name, setName] = useState('Administrator Smart Tech');
  const [email, setEmail] = useState('');
  const [rememberEmail, setRememberEmail] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_EMAIL_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [emailCopied, setEmailCopied] = useState(false);

  // Password recovery state
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [showRecoveryCode, setShowRecoveryCode] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [recoverySubmitting, setRecoverySubmitting] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState(false);
  const [recoverySuccessEmail, setRecoverySuccessEmail] = useState('');
  const [newPassCopied, setNewPassCopied] = useState(false);

  const activeStrength = useMemo(
    () => evaluatePasswordStrength(viewMode === 'recovery' ? newPassword : password),
    [viewMode, newPassword, password]
  );

  const fetchAuthStatus = useCallback(() => {
    let mounted = true;
    fetch('/api/admin/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return;
        const payload = data?.data || data || {};
        const isSetupNeeded = Boolean(payload.needsSetup);
        setNeedsSetup(isSetupNeeded);
        setEnvPasswordLocked(Boolean(payload.envPasswordLocked));
        if (typeof payload.recoveryConfigured === 'boolean') {
          setRecoveryConfigured(payload.recoveryConfigured);
        }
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
          setRecoveryEmail(hint);
        } else {
          try {
            const remembered = window.localStorage.getItem(REMEMBER_EMAIL_STORAGE_KEY) || '';
            if (remembered) {
              setEmail(remembered);
              setRecoveryEmail(remembered);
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

  const copyText = async (value: string, onSuccess: () => void, onFail: (msg: string) => void) => {
    if (!value) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onSuccess();
    } catch {
      onFail('Gagal menyalin ke clipboard browser.');
    }
  };

  const handleCopyEmail = () => {
    const target = (email || detectedAdminEmail).trim();
    if (!target) return;
    copyText(
      target,
      () => {
        setEmailCopied(true);
        window.setTimeout(() => setEmailCopied(false), 2400);
      },
      (msg) => setError(msg)
    );
  };

  const handleCopyNewPassword = () => {
    if (!newPassword) return;
    copyText(
      newPassword,
      () => {
        setNewPassCopied(true);
        window.setTimeout(() => setNewPassCopied(false), 2400);
      },
      (msg) => setRecoveryError(msg)
    );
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

    if (needsSetup) {
      if (password.length < 12) {
        setError('Password admin minimal 12 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi password tidak cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const payload = needsSetup
        ? { name: name.trim(), email: cleanEmail, password }
        : { email: cleanEmail, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechAdminLogin',
        },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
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
        setError(data.error || 'Autentikasi gagal. Periksa kembali kredensial Anda.');
      }
    } catch {
      setError('Gagal terhubung ke server autentikasi.');
    } finally {
      setSubmitting(false);
    }
  };

  const openRecoveryPanel = () => {
    setError('');
    setRecoveryError('');
    setRecoverySuccess(false);
    setRecoveryCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setShowRecoveryCode(false);
    setShowNewPassword(false);
    setNewPassCopied(false);
    setRecoveryEmail((email || detectedAdminEmail).trim());
    setViewMode('recovery');
  };

  const returnToLoginFromRecovery = () => {
    const targetEmail = (recoverySuccessEmail || recoveryEmail || detectedAdminEmail).trim();
    if (targetEmail) {
      setEmail(targetEmail);
    }
    setPassword('');
    setConfirmPassword('');
    setRecoveryCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setRecoveryError('');
    setRecoverySuccess(false);
    setNewPassCopied(false);
    setError('');
    setViewMode('login');
    fetchAuthStatus();
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recoverySubmitting) return;
    setRecoveryError('');

    const cleanEmail = recoveryEmail.trim();
    if (!cleanEmail) {
      setRecoveryError('Email admin wajib diisi.');
      return;
    }
    if (!recoveryCode.trim()) {
      setRecoveryError('Recovery code wajib diisi.');
      return;
    }
    if (newPassword.length < 12) {
      setRecoveryError('Password baru minimal 12 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setRecoveryError('Konfirmasi password baru tidak cocok.');
      return;
    }

    setRecoverySubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/recovery/reset', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechAdminLogin',
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: cleanEmail,
          recoveryCode: recoveryCode.trim(),
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setRecoverySuccess(true);
        setRecoverySuccessEmail(data.email || cleanEmail);
        setRecoveryCode('');
        setNeedsSetup(false);
      } else {
        setRecoveryError(data.error || 'Pemulihan password gagal. Periksa recovery code Anda.');
      }
    } catch {
      setRecoveryError('Gagal terhubung ke server autentikasi.');
    } finally {
      setRecoverySubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F0F7FF] text-[#171E24] font-body flex flex-col items-center justify-center px-3 py-5 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-[440px] bg-white rounded-2xl border border-slate-200/90 shadow-[0_14px_40px_-14px_rgba(23,30,36,0.12)] overflow-hidden my-auto">
        {/* Subtle Brand Top Accent Line */}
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
                {viewMode === 'recovery'
                  ? 'Pemulihan Password Admin'
                  : needsSetup
                  ? 'Aktivasi Akun Admin Utama'
                  : 'Administrator Login'}
              </h1>
              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed max-w-sm mx-auto">
                {viewMode === 'recovery'
                  ? 'Gunakan recovery code dari konfigurasi server untuk mengatur ulang password administrator.'
                  : needsSetup
                  ? 'Belum ada akun admin terdaftar. Tetapkan password utama (min. 12 karakter) untuk mengamankan akses CRM.'
                  : 'Akses khusus administrator untuk mengelola CRM, persetujuan demo, dan operasional proyek.'}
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
          ) : viewMode === 'login' ? (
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

              {needsSetup && (
                <div>
                  <label
                    htmlFor="admin-setup-name"
                    className="block text-xs font-semibold text-[#171E24] mb-1.5"
                  >
                    Nama Administrator
                  </label>
                  <input
                    id="admin-setup-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15 transition-shadow"
                  />
                </div>
              )}

              {/* Email Admin with Auto-Detected Hint & Copy Button */}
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
                  Password{' '}
                  {needsSetup && (
                    <span className="text-slate-500 font-normal">(min. 12 karakter)</span>
                  )}
                </label>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={needsSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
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

              {needsSetup && (
                <>
                  {/* Password Strength Meter during First-Time Activation */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600 font-medium">Kekuatan Password</span>
                      <span className={`font-semibold ${activeStrength.textColor}`}>
                        {activeStrength.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((seg) => (
                        <div
                          key={seg}
                          className={`h-1.5 rounded-full transition-colors ${
                            activeStrength.score >= seg ? activeStrength.barColor : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-setup-confirm"
                      className="block text-xs font-semibold text-[#171E24] mb-1.5"
                    >
                      Konfirmasi Password
                    </label>
                    <input
                      id="admin-setup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15 transition-shadow"
                    />
                  </div>
                </>
              )}

              {!needsSetup && (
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

                  <button
                    type="button"
                    onClick={openRecoveryPanel}
                    className="min-h-[40px] px-1 text-xs font-semibold text-[#2F70F2] hover:text-[#255ED4] hover:underline cursor-pointer"
                  >
                    Lupa Password?
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-lg">
                  {needsSetup ? 'verified_user' : 'login'}
                </span>
                <span>
                  {submitting
                    ? 'Memverifikasi...'
                    : needsSetup
                    ? 'Aktifkan & Masuk Admin Dashboard'
                    : 'Masuk ke Admin Dashboard'}
                </span>
              </button>
            </form>
          ) : envPasswordLocked ? (
            /* Environment Password Lock Notice */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#F0F7FF] border border-[#2F70F2]/25 space-y-2 text-xs text-[#171E24] leading-relaxed">
                <div className="flex items-center gap-2 font-semibold text-[#2F70F2]">
                  <span className="material-symbols-outlined text-base">admin_panel_settings</span>
                  <span>Dikelola oleh Konfigurasi Server</span>
                </div>
                <p>
                  Password admin saat ini dikelola melalui environment variable{' '}
                  <code className="font-mono font-semibold bg-white px-1.5 py-0.5 rounded border border-slate-200">
                    ADMIN_PASSWORD
                  </code>{' '}
                  pada server deployment (misalnya Vercel Environment Variables).
                </p>
                <p className="text-slate-600">
                  Agar tidak menimpa kredensial secara diam-diam, perbarui nilai{' '}
                  <code className="font-mono font-semibold">ADMIN_PASSWORD</code> langsung di
                  pengaturan server deployment lalu lakukan redeploy.
                </p>
              </div>

              <button
                type="button"
                onClick={returnToLoginFromRecovery}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#171E24] hover:bg-slate-800 text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-base">arrow_back</span>
                <span>Kembali ke Login</span>
              </button>
            </div>
          ) : recoverySuccess ? (
            /* Password Reset Success Screen */
            <div className="space-y-4">
              <div
                role="status"
                className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2 text-xs leading-relaxed"
              >
                <div className="flex items-center gap-2 font-bold text-emerald-800 text-sm">
                  <span className="material-symbols-outlined text-lg">check_circle</span>
                  <span>Password Admin Berhasil Diperbarui</span>
                </div>
                <p>
                  Password baru untuk <strong>{recoverySuccessEmail}</strong> telah disimpan dengan
                  hash scrypt aman. Semua sesi admin sebelumnya telah dicabut dan recovery token
                  telah diinvalidasi.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                {newPassword && (
                  <button
                    type="button"
                    onClick={handleCopyNewPassword}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-[#F0F7FF] hover:border-[#2F70F2] text-[#171E24] text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-base">
                      {newPassCopied ? 'check' : 'content_copy'}
                    </span>
                    <span>{newPassCopied ? 'Password Copied' : 'Copy Password Baru'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={returnToLoginFromRecovery}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Lanjut ke Halaman Login</span>
                  <span className="material-symbols-outlined text-base">arrow_forward</span>
                </button>
              </div>
            </div>
          ) : (
            /* Password Recovery Form */
            <form onSubmit={handleRecoverySubmit} className="space-y-4">
              {!recoveryConfigured && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
                  <strong>Catatan Konfigurasi:</strong> Environment variable{' '}
                  <code className="font-mono font-semibold">ADMIN_RECOVERY_TOKEN</code> belum
                  terdeteksi di server. Tambahkan pada pengaturan environment server (Vercel) untuk
                  mengaktifkan reset password.
                </div>
              )}

              {recoveryError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2"
                >
                  <span className="material-symbols-outlined text-base shrink-0 mt-0.5">error</span>
                  <span className="leading-relaxed">{recoveryError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-recovery-email"
                  className="block text-xs font-semibold text-[#171E24] mb-1.5"
                >
                  Email Admin
                </label>
                <input
                  id="admin-recovery-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="admin@smarttech.id"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-recovery-code"
                  className="block text-xs font-semibold text-[#171E24] mb-1.5"
                >
                  Recovery Code
                </label>
                <div className="relative">
                  <input
                    id="admin-recovery-code"
                    type={showRecoveryCode ? 'text' : 'password'}
                    required
                    autoComplete="off"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="Masukkan recovery code server"
                    className="w-full min-h-[44px] pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRecoveryCode((prev) => !prev)}
                    aria-label={
                      showRecoveryCode ? 'Sembunyikan recovery code' : 'Tampilkan recovery code'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[40px] min-h-[40px] w-10 h-10 rounded-lg text-slate-500 hover:text-[#171E24] hover:bg-slate-100 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">
                      {showRecoveryCode ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-recovery-new-password"
                  className="block text-xs font-semibold text-[#171E24] mb-1.5"
                >
                  Password Baru{' '}
                  <span className="text-slate-500 font-normal">(minimal 12 karakter)</span>
                </label>
                <div className="relative">
                  <input
                    id="admin-recovery-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 12 karakter"
                    className="w-full min-h-[44px] pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword ? 'Sembunyikan password baru' : 'Tampilkan password baru'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[40px] min-h-[40px] w-10 h-10 rounded-lg text-slate-500 hover:text-[#171E24] hover:bg-slate-100 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">
                      {showNewPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>

                {/* Password Strength Indicator */}
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 font-medium">Kekuatan Password</span>
                    <span className={`font-semibold ${activeStrength.textColor}`}>
                      {activeStrength.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((seg) => (
                      <div
                        key={seg}
                        className={`h-1.5 rounded-full transition-colors ${
                          activeStrength.score >= seg ? activeStrength.barColor : 'bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 pt-0.5">
                    <span className={activeStrength.hasMinLength ? 'text-emerald-700 font-medium' : ''}>
                      {activeStrength.hasMinLength ? '✓' : '·'} Min. 12 karakter
                    </span>
                    <span className={activeStrength.hasUpperLower ? 'text-emerald-700 font-medium' : ''}>
                      {activeStrength.hasUpperLower ? '✓' : '·'} Huruf besar &amp; kecil
                    </span>
                    <span
                      className={activeStrength.hasNumberOrSymbol ? 'text-emerald-700 font-medium' : ''}
                    >
                      {activeStrength.hasNumberOrSymbol ? '✓' : '·'} Angka / simbol
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-recovery-confirm-password"
                  className="block text-xs font-semibold text-[#171E24] mb-1.5"
                >
                  Konfirmasi Password Baru
                </label>
                <div className="relative">
                  <input
                    id="admin-recovery-confirm-password"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Ulangi password baru"
                    className="w-full min-h-[44px] pl-3.5 pr-12 py-2.5 rounded-xl border border-slate-300 bg-white text-base sm:text-sm text-[#171E24] focus:outline-none focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword
                        ? 'Sembunyikan konfirmasi password'
                        : 'Tampilkan konfirmasi password'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center min-w-[40px] min-h-[40px] w-10 h-10 rounded-lg text-slate-500 hover:text-[#171E24] hover:bg-slate-100 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">
                      {showNewPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                {confirmNewPassword && (
                  <p
                    className={`mt-1 text-[11px] font-medium ${
                      newPassword === confirmNewPassword ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {newPassword === confirmNewPassword
                      ? 'Password cocok'
                      : 'Konfirmasi password belum cocok'}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="submit"
                  disabled={recoverySubmitting}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-lg">lock_reset</span>
                  <span>
                    {recoverySubmitting ? 'Memproses Pemulihan...' : 'Simpan Password Baru'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={returnToLoginFromRecovery}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-[#171E24] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Kembali ke Login
                </button>
              </div>
            </form>
          )}

          {/* Footer Navigation & Subtle Admin Quick Access */}
          <div className="pt-4 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[44px] px-1 text-slate-600 hover:text-[#171E24] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">arrow_back</span>
              <span>Kembali ke Website</span>
            </button>

            <PortalAccessInfoModal
              portal="admin"
              onCredentialsGenerated={(generatedEmail) => {
                if (generatedEmail) {
                  setEmail(generatedEmail);
                  setRecoveryEmail(generatedEmail);
                }
                setNeedsSetup(false);
                setViewMode('login');
              }}
              onBackToLogin={(resolvedEmail) => {
                if (resolvedEmail) {
                  setEmail(resolvedEmail);
                }
                setViewMode('login');
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
