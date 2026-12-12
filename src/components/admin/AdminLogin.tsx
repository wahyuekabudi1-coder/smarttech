import React, { useState, useEffect } from 'react';
import { setAdminSession, type AdminUserInfo } from '../../lib/adminAuthClient';

interface AdminLoginProps {
  onAuthenticated: (user: AdminUserInfo) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({
  onAuthenticated,
  onNavigate,
  logoVersion,
}) => {
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);

  const [name, setName] = useState('Administrator Smart Tech');
  const [email, setEmail] = useState('admin@smarttech.id');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    fetch('/api/admin/auth/status')
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return;
        setNeedsSetup(Boolean(data?.data?.needsSetup ?? data?.needsSetup));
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi.');
      return;
    }

    if (needsSetup) {
      if (password.length < 8) {
        setError('Password admin minimal 8 karakter.');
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
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.ok && data.success && data.token && data.user) {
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

  return (
    <div className="min-h-screen bg-ice flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-neutral-border shadow-md p-7 sm:p-8 space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-navy p-2.5 flex items-center justify-center shadow-sm">
            <img
              src={`/public/images/smart-tech-logo.png?v=${logoVersion}`}
              alt="Smart Tech"
              className="w-full h-full object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `/smart-tech-logo.png?v=${logoVersion}`;
              }}
            />
          </div>
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-blue font-semibold">
              Smart Tech CRM &amp; Admin Workspace
            </span>
            <h1 className="font-heading font-extrabold text-2xl text-navy mt-1">
              {needsSetup ? 'Aktivasi Akun Admin Utama' : 'Login Administrator'}
            </h1>
            <p className="text-xs text-neutral-muted mt-1 leading-relaxed">
              {needsSetup
                ? 'Belum ada kredensial admin yang terdaftar. Buat akun admin utama untuk mengamankan akses CRM & data pelanggan privat.'
                : 'Akses terbatas khusus tim Smart Tech yang berwenang untuk mengelola leads, follow-up, dan proyek.'}
            </p>
          </div>
        </div>

        {checkingStatus ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <span className="material-symbols-outlined animate-spin text-blue text-2xl">
              progress_activity
            </span>
            <span>Memeriksa status keamanan admin...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-sm shrink-0">error</span>
                <span>{error}</span>
              </div>
            )}

            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-navy mb-1.5">
                  Nama Administrator
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Email Admin
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@smarttech.id"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Password {needsSetup && <span className="text-slate-400 font-normal">(min. 8 karakter)</span>}
              </label>
              <input
                type="password"
                required
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-navy mb-1.5">
                  Konfirmasi Password
                </label>
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-blue hover:bg-blue-hover text-white font-semibold text-sm shadow-xs transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-base">
                {needsSetup ? 'verified_user' : 'login'}
              </span>
              <span>
                {submitting
                  ? 'Memverifikasi...'
                  : needsSetup
                  ? 'Aktifkan & Masuk Dashboard'
                  : 'Masuk ke Admin Workspace'}
              </span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-neutral-border flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-slate-500 hover:text-navy font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            <span>Kembali ke Website</span>
          </button>
          <span className="font-mono text-[10px] text-slate-400">Protected CRM Session</span>
        </div>
      </div>
    </div>
  );
};
