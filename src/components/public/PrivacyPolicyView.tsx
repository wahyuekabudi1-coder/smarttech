import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { PageBreadcrumb } from '../common/PageBreadcrumb';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

interface PrivacyPolicyViewProps {
  onNavigate: (path: string) => void;
  logoVersion?: number;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  onNavigate,
  logoVersion = 1,
}) => {
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [reason, setReason] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmitDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid email address so we can locate and verify your record.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/privacy/data-deletion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          whatsapp: whatsapp.trim() || undefined,
          reason: reason.trim() || undefined,
          _hp: honeypot,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setErrorMsg(json.error || 'Unable to submit your request right now. Please try again.');
      } else {
        setSubmittedRef(json.data?.id || 'DEL-REQ');
        setEmail('');
        setWhatsapp('');
        setReason('');
      }
    } catch {
      setErrorMsg('Connection error. Please try submitting again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F7FF] text-[#171E24] font-sans">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 safe-top">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left group min-w-0 cursor-pointer"
          >
            <div className="h-9 w-9 rounded-lg bg-[#172554] p-1.5 flex items-center justify-center shrink-0">
              <img
                src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
                alt="Smart Tech Digital Indonesia"
                width="36"
                height="36"
                decoding="async"
                className="w-full h-full object-contain block"
                onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
              />
            </div>
            <div className="min-w-0">
              <div className="text-[13px] sm:text-sm font-bold text-[#171E24] leading-tight truncate">
                Smart Tech Digital Indonesia
              </div>
              <div className="text-[11px] text-slate-500 hidden sm:block">
                Privacy &amp; Data Protection
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2 text-xs sm:text-sm font-semibold text-[#2F70F2] hover:text-[#1D55CC] transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Back</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <PageBreadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Privacy Policy' },
          ]}
          onNavigate={onNavigate}
        />
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2F70F2] mb-3">
            <span className="w-2 h-2 rounded-full bg-[#00D2D3]" />
            Privacy Policy &amp; Data Governance
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171E24] tracking-tight mb-4">
            How Smart Tech Digital Indonesia Protects Your Information
          </h1>
          <p className="text-slate-600 leading-relaxed max-w-3xl mb-8">
            Smart Tech Digital Indonesia respects your privacy and processes personal business contact details responsibly in accordance with Indonesian Personal Data Protection principles (UU PDP).
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-[#F0F7FF]/70 border border-blue-100">
              <h2 className="text-base font-bold text-[#171E24] mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[#2F70F2] text-xl">verified_user</span>
                1. Purpose of Collection
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                When you register to explore an interactive website demo or request a consultation, we collect your name, business email, WhatsApp number, and business context solely to grant demo access and follow up on your digital project inquiry.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-[#F0F7FF]/70 border border-blue-100">
              <h2 className="text-base font-bold text-[#171E24] mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[#2F70F2] text-xl">shield_lock</span>
                2. Data Minimization &amp; No Passwords
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                We only request essential business contact details. Visitors accessing demos are never asked to create passwords or connect personal Google/social accounts. Demo access sessions are protected using signed server-side tokens.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-[#F0F7FF]/70 border border-blue-100">
              <h2 className="text-base font-bold text-[#171E24] mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[#2F70F2] text-xl">lock</span>
                3. Confidentiality &amp; No Third-Party Sale
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Your contact information is stored securely within Smart Tech Digital Indonesia&apos;s internal CRM and is accessible only to authorized team members. We never sell, rent, or distribute your data to unrelated third parties without your explicit consent.
              </p>
            </div>

            <div className="p-5 rounded-xl bg-[#F0F7FF]/70 border border-blue-100">
              <h2 className="text-base font-bold text-[#171E24] mb-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[#2F70F2] text-xl">delete_forever</span>
                4. Your Rights &amp; Data Deletion
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                You may request access, correction, withdrawal of communication consent, or complete deletion of your CRM record at any time using the Data Deletion Request form below or by emailing{' '}
                <a href="mailto:halo@smarttech.id" className="font-semibold text-[#171E24] hover:text-[#2F70F2] underline">halo@smarttech.id</a>.
              </p>
            </div>
          </div>
        </section>

        <section
          id="data-deletion"
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10"
        >
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold text-[#171E24] mb-2">
              Request Personal Data Deletion
            </h2>
            <p className="text-sm text-slate-600 mb-6">
              Submit the email address (and optional WhatsApp number) you previously used on our website. Our team will verify and process your deletion request within 7 business days.
            </p>

            {submittedRef ? (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-5 text-emerald-900">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-emerald-600 text-2xl">check_circle</span>
                  <div>
                    <div className="font-bold text-base mb-1">
                      Deletion Request Recorded ({submittedRef})
                    </div>
                    <p className="text-sm text-emerald-800 leading-relaxed">
                      Thank you. Your data deletion request has been logged with Smart Tech Digital Indonesia&apos;s privacy team and will be processed promptly.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitDeletion} className="space-y-4">
                <input
                  type="text"
                  name="website_hp"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="hidden"
                />

                {errorMsg && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-[#171E24] mb-1.5">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#171E24] focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#171E24] mb-1.5">
                      WhatsApp Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#171E24] focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#171E24] mb-1.5">
                    Additional Details (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Optional notes regarding your request..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#171E24] focus:border-[#2F70F2] focus:ring-2 focus:ring-[#2F70F2]/20 outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#171E24] hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm px-6 py-3 transition-colors"
                >
                  {submitting ? 'Submitting Request...' : 'Submit Data Deletion Request'}
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
