import React, { useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { PortalAccessInfoModal } from '../common/PortalAccessInfoModal';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

interface PortalLoginProps {
  onLoginSuccess: (
    client: any,
    activeProject: any,
    accessCode: string,
    extra?: { projects?: any[]; invoices?: any[]; supportTickets?: any[] }
  ) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
}

export const PortalLogin: React.FC<PortalLoginProps> = ({
  onLoginSuccess,
  onNavigate,
  logoVersion,
}) => {
  const [authMode, setAuthMode] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');

    let payload: Record<string, string>;
    if (authMode === 'email') {
      const cleanEmail = email.trim();
      if (!cleanEmail || !password) {
        setError('Masukkan email dan password akun Portal Client Anda.');
        return;
      }
      payload = { email: cleanEmail, password };
    } else {
      const cleanCode = accessCode.trim();
      if (!cleanCode) {
        setError('Masukkan kode akses portal klien Anda.');
        return;
      }
      payload = { code: cleanCode };
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        onLoginSuccess(
          data.client,
          data.activeProject,
          data.accessCode || accessCode.trim(),
          {
            projects: Array.isArray(data.projects) ? data.projects : undefined,
            invoices: Array.isArray(data.invoices) ? data.invoices : undefined,
            supportTickets: Array.isArray(data.supportTickets) ? data.supportTickets : undefined,
          }
        );
      } else {
        setError(data.error || 'Kredensial Portal Client tidak valid.');
      }
    } catch {
      setError('Koneksi server gagal. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ice flex flex-col justify-center items-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-neutral-border p-6 sm:p-8 shadow-md">
        <div className="text-center space-y-3 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-navy flex items-center justify-center p-2.5 mx-auto shadow-sm">
            <img
              src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
              alt="Smart Tech Logo"
              width="56"
              height="56"
              decoding="async"
              className="w-full h-full object-contain"
              onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
            />
          </div>
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-blue font-semibold">
              Smart Tech Client Portal
            </span>
            <h1 className="font-heading font-extrabold text-2xl text-navy mt-1">
              Login Portal Klien
            </h1>
            <p className="text-neutral-muted text-xs leading-relaxed mt-1">
              Akses privat untuk memantau progres proyek, unduh berkas spesifikasi, dan pelunasan termin resmi.
            </p>
          </div>
        </div>

        {/* Auth Method Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 mb-5">
          <button
            type="button"
            onClick={() => {
              setAuthMode('email');
              setError('');
            }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              authMode === 'email'
                ? 'bg-white text-navy shadow-xs'
                : 'text-slate-500 hover:text-navy'
            }`}
          >
            Email &amp; Password
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('code');
              setError('');
            }}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              authMode === 'code'
                ? 'bg-white text-navy shadow-xs'
                : 'text-slate-500 hover:text-navy'
            }`}
          >
            Kode Akses Klien
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 mb-4 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-base shrink-0">error</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {authMode === 'email' ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-navy mb-1.5">
                  Email Klien
                </label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.id"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-lg border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-9 h-9 rounded-md text-slate-400 hover:text-navy cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-navy mb-1.5">
                Kode Akses Proyek
              </label>
              <input
                type="text"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                placeholder="Masukkan kode akses dari Project Manager"
                required
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-neutral-border font-mono text-sm uppercase text-navy focus:outline-none focus:border-blue tracking-wider"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-[48px] bg-blue hover:bg-blue-hover text-white font-semibold text-sm py-3 rounded-lg shadow-xs transition-all cursor-pointer disabled:opacity-70 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <span className="material-symbols-outlined animate-spin text-base">
                  progress_activity
                </span>
                <span>Memverifikasi...</span>
              </>
            ) : (
              <>
                <span>Masuk ke Portal Klien</span>
                <span className="material-symbols-outlined text-base">lock_open</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-neutral-border space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[40px] text-slate-500 hover:text-navy font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kembali ke Website</span>
            </button>

            <PortalAccessInfoModal
              portal="client"
              onCredentialsGenerated={(generatedEmail) => {
                if (generatedEmail) {
                  setEmail(generatedEmail);
                  setAuthMode('email');
                }
              }}
            />
          </div>

          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => onNavigate('/admin/dashboard')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue hover:underline cursor-pointer"
            >
              <span>Login Administrator</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
