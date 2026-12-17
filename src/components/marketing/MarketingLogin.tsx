import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, Share2 } from 'lucide-react';
import type { MarketingAccountPublic } from '../../types';
import { LanguageSwitcher } from '../common/LanguageSwitcher';
import { useLanguage } from '../../i18n';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

interface MarketingLoginProps {
  onLoginSuccess: (token: string, user: MarketingAccountPublic) => void;
  onNavigate: (path: string) => void;
  logoVersion: number;
}

export const MarketingLogin: React.FC<MarketingLoginProps> = ({
  onLoginSuccess,
  onNavigate,
  logoVersion,
}) => {
  const { bi } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError(
        bi(
          'Masukkan alamat email dan kata sandi akun Pemasaran Anda.',
          'Please enter your Marketing account email and password.'
        )
      );
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/marketing/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.token && json.user) {
        onLoginSuccess(json.token, json.user);
      } else {
        setError(
          json?.error ||
            bi(
              'Email atau kata sandi akun Pemasaran tidak valid.',
              'Invalid Marketing account email or password.'
            )
        );
      }
    } catch {
      setError(
        bi(
          'Gagal terhubung ke server Smart Tech. Silakan coba kembali.',
          'Unable to connect to the Smart Tech server. Please try again.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-ice flex flex-col justify-center items-center p-4 font-body">
      <div className="max-w-md w-full bg-white rounded-2xl border border-neutral-border p-6 sm:p-8 shadow-md">
        <div className="flex justify-end mb-2">
          <LanguageSwitcher variant="light" size="sm" />
        </div>
        <div className="text-center space-y-3 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-navy flex items-center justify-center p-2.5 mx-auto shadow-sm">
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
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-blue font-semibold">
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{bi('Portal Mitra & Referral', 'Partner & Referral Portal')}</span>
            </span>
            <h1 className="font-heading font-extrabold text-2xl text-navy mt-1">
              {bi('Masuk Dashboard Pemasaran', 'Marketing Dashboard Sign In')}
            </h1>
            <p className="text-neutral-muted text-xs leading-relaxed mt-1">
              {bi(
                'Pantau tautan referral pribadi, calon klien yang masuk, status demo, dan perolehan komisi Anda.',
                'Track your personal referral link, incoming prospects, demo status, and earned commissions.'
              )}
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="mkt-login-email" className="block text-xs font-semibold text-navy mb-1.5">
              {bi('Email Akun Pemasaran', 'Marketing Account Email')}
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="mkt-login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@smarttech.id"
                className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 rounded-xl border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mkt-login-password" className="block text-xs font-semibold text-navy mb-1.5">
              {bi('Kata Sandi', 'Password')}
            </label>
            <div className="relative">
              <Lock
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="mkt-login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={bi('Masukkan kata sandi Anda', 'Enter your password')}
                className="w-full min-h-[46px] pl-10 pr-11 py-2.5 rounded-xl border border-neutral-border text-sm text-navy focus:outline-none focus:border-blue"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? bi('Sembunyikan kata sandi', 'Hide password')
                    : bi('Tampilkan kata sandi', 'Show password')
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-navy cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-[48px] bg-[#2F70F2] hover:bg-[#255ED4] disabled:opacity-60 text-white font-semibold text-sm rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {isLoading
                ? bi('Memverifikasi...', 'Verifying...')
                : bi('Masuk ke Dashboard Pemasaran', 'Sign In to Marketing Dashboard')}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-neutral-border flex items-center justify-between text-xs text-slate-500">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 hover:text-navy font-medium cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{bi('Kembali ke Website', 'Back to Website')}</span>
          </button>
          <span className="font-mono text-[11px] text-slate-400">
            {bi('Komisi Standar 10%', '10% Standard Commission')}
          </span>
        </div>
      </div>
    </div>
  );
};
