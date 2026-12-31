import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';
import { useLanguage } from '../../i18n';
import { LanguageSwitcher } from '../common/LanguageSwitcher';

interface DemoAccessPageProps {
  onTokenIssued: (token: string) => void;
  onNavigate: (path: string) => void;
  logoVersion?: number;
}

export const DemoAccessPage: React.FC<DemoAccessPageProps> = ({
  onTokenIssued,
  onNavigate,
  logoVersion = 0,
}) => {
  const { bi } = useLanguage();
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    demoName: string;
    redirectRoute: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code
      .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
      .trim()
      .toUpperCase();

    if (!cleaned) {
      setErrorMsg(
        bi(
          'Masukkan kode akses demo Anda terlebih dahulu.',
          'Please enter your demo access code first.'
        )
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessInfo(null);

    try {
      const res = await fetch('/api/demo-access/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'SmartTechDemoGate',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ code: cleaned }),
      });

      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json?.success || !json?.granted) {
        setErrorMsg(
          json?.error ||
            bi(
              'Kode akses demo tidak valid, sudah kedaluwarsa, atau telah dicabut.',
              'The demo access code is invalid, expired, or has been revoked.'
            )
        );
        return;
      }

      if (json.token) {
        onTokenIssued(json.token);
      }

      const redirectRoute =
        typeof json.redirectRoute === 'string' && json.redirectRoute.startsWith('/demo/')
          ? json.redirectRoute
          : json.demo?.slug
            ? `/demo/${json.demo.slug}`
            : '/';

      setSuccessInfo({
        demoName: json.demo?.name || 'Demo',
        redirectRoute,
      });

      window.setTimeout(() => {
        onNavigate(redirectRoute);
      }, 350);
    } catch {
      setErrorMsg(
        bi(
          'Gagal terhubung ke server. Silakan coba kembali.',
          'Unable to reach the server. Please try again.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] text-[#171E24] flex flex-col">
      {/* Minimal Brand Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <img
              src={getBrandLogoSrc(logoVersion)}
              alt="PT. SmartTech Digital Indonesia"
              onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
              className="h-9 w-auto object-contain"
            />
            <div className="hidden sm:block leading-tight">
              <div className="text-xs font-extrabold tracking-wide text-[#0F2A56]">
                SMARTTECH DIGITAL INDONESIA
              </div>
              <div className="text-[10px] font-semibold tracking-[0.18em] text-[#2F70F2] uppercase">
                THE NEXT INTELLIGENCE
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F2A56] px-3 py-2 rounded-lg hover:bg-slate-100 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{bi('Beranda', 'Home')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-[0_12px_40px_-12px_rgba(15,42,86,0.14)] overflow-hidden">
          <div className="bg-gradient-to-br from-[#0F2A56] via-[#163B76] to-[#1E4F9A] px-6 sm:px-8 py-8 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-semibold tracking-wider uppercase mb-4">
              <Lock className="w-3.5 h-3.5 text-[#5CE1E6]" />
              <span>{bi('Portal Resmi Demo', 'Official Demo Portal')}</span>
            </div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight leading-snug">
              Demo Access
            </h1>
            <p className="text-sm text-blue-100 mt-2 leading-relaxed">
              {bi(
                'Masukkan kode akses demo resmi yang Anda terima dari tim PT. SmartTech Digital Indonesia untuk membuka produk demo.',
                'Enter the official demo access code provided by PT. SmartTech Digital Indonesia to launch your assigned demo product.'
              )}
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 leading-relaxed"
              >
                {errorMsg}
              </div>
            )}

            {successInfo && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  {bi(
                    `Akses terverifikasi! Membuka ${successInfo.demoName}...`,
                    `Access verified! Opening ${successInfo.demoName}...`
                  )}
                </span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="common-demo-access-code"
                  className="block text-sm font-bold text-[#171E24] mb-1.5"
                >
                  {bi('Kode Akses Demo', 'Demo Access Code')}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="common-demo-access-code"
                    type="text"
                    autoFocus
                    autoComplete="one-time-code"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    value={code}
                    onChange={(e) => {
                      setCode(
                        e.target.value
                          .replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '')
                          .toUpperCase()
                      );
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="DEMOSDI001"
                    className="w-full min-h-[52px] rounded-xl border-2 border-slate-300 focus:border-[#2F70F2] focus:ring-4 focus:ring-[#2F70F2]/15 pl-10 pr-4 py-3 text-base font-mono font-bold tracking-[0.14em] uppercase text-[#171E24] placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal outline-none transition"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  {bi(
                    'Kode akses terikat pada satu produk demo dan dapat digunakan kembali selama masih aktif sebelum masa berlaku berakhir.',
                    'Each access code is bound to one specific demo product and remains reusable until it expires or is revoked.'
                  )}
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting || !code.trim()}
                className="w-full min-h-[48px] rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <span>
                  {submitting
                    ? bi('Memverifikasi Kode...', 'Verifying Code...')
                    : bi('Buka Demo Sekarang', 'Access Demo')}
                </span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-200 flex flex-col gap-2 text-center">
              <p className="text-xs text-slate-600">
                {bi('Belum memiliki kode akses demo?', "Don't have a demo access code yet?")}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/demos')}
                className="inline-flex items-center justify-center gap-1.5 text-sm font-bold text-[#2F70F2] hover:text-[#1D55CC] transition cursor-pointer"
              >
                <span>{bi('Pilih Produk & Ajukan Request Demo', 'Browse Demos & Request Access')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-5 px-4 text-center text-xs text-slate-500">
        <span className="font-semibold text-slate-700">PT. SmartTech Digital Indonesia</span>
        {' · '}
        <span className="tracking-wider uppercase">THE NEXT INTELLIGENCE</span>
      </footer>
    </div>
  );
};
