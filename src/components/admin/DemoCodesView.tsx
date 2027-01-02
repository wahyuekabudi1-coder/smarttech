import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldBan,
  X,
} from 'lucide-react';
import { useLanguage } from '../../i18n';
import { adminFetch, getAdminUser, isSuperAdminUser } from '../../lib/adminAuthClient';
import {
  buildDemoCodeWhatsAppMessage,
  buildDemoFollowUpWhatsAppMessage,
  buildValidatedWhatsAppUrl,
  validateDemoProductAccessUrl,
} from '../../lib/demoRequestWhatsApp';

interface DemoCodeRow {
  id: string;
  code: string;
  status: 'ACTIVE' | 'USED' | 'REVOKED';
  displayStatus: 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'USED';
  sourceType: 'request_demo' | 'manual_admin' | 'quick_meeting';
  createdByName: string;
  createdByEmail: string;
  createdAt: string;
  expiresAt?: string;
  effectiveExpiresAt?: string;
  isExpired?: boolean;
  isExpiringSoon?: boolean;
  demoCategory?: string;
  demoCategoryLabel?: string;
  customerName?: string;
  customerEmail?: string;
  customerWhatsapp?: string;
  customerBusiness?: string;
  leadId?: string;
  demoRequestId?: string;
  marketingId?: string;
  referralCode?: string;
  notes?: string;
  usageCount?: number;
  lastUsedAt?: string;
  resolvedDemoUrl?: string;
  resolvedApkUrl?: string;
  demoUrlConfigured?: boolean;
  demoUrlWarning?: string;
}

interface MarketingOption {
  id: string;
  name: string;
  referralCode: string;
  status: string;
}

interface DemoCodesViewProps {
  onNavigate?: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  EXPIRED: 'bg-amber-50 text-amber-700 border border-amber-200',
  REVOKED: 'bg-red-50 text-red-700 border border-red-200',
  USED: 'bg-slate-100 text-slate-600 border border-slate-200',
};

const SOURCE_LABEL: Record<string, { id: string; en: string }> = {
  request_demo: { id: 'Request Demo', en: 'Request Demo' },
  manual_admin: { id: 'Manual Admin', en: 'Manual Admin' },
  quick_meeting: { id: 'Meeting Cepat (3 Jam)', en: 'Quick Meeting (3h)' },
};

function formatDateTimeId(iso?: string): string {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const DemoCodesView: React.FC<DemoCodesViewProps> = ({ onNavigate, onToast }) => {
  const { bi } = useLanguage();
  const currentUser = getAdminUser();
  const canGenerateManual = isSuperAdminUser(currentUser);

  const [items, setItems] = useState<DemoCodeRow[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, expired: 0, revoked: 0, used: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [revokingCode, setRevokingCode] = useState<string | null>(null);

  // Manual demo generator modal state (SUPER_ADMIN only)
  const [showManualModal, setShowManualModal] = useState(false);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [marketingOptions, setMarketingOptions] = useState<MarketingOption[]>([]);
  const [demoProducts, setDemoProducts] = useState<
    Array<{ id: string; slug: string; name: string; demoUrlConfigured?: boolean }>
  >([]);
  const [manualForm, setManualForm] = useState({
    demoSlug: 'all',
    customerName: '',
    customerBusiness: '',
    customerEmail: '',
    customerWhatsapp: '',
    validityDays: 7,
    marketingId: '',
    notes: '',
  });
  const [generatedResult, setGeneratedResult] = useState<{
    code: string;
    demoCategoryLabel: string;
    customerName: string;
    customerWhatsapp?: string;
    expiresAt?: string;
    whatsappUrl?: string;
    whatsappMessage?: string;
    whatsappError?: string;
  } | null>(null);

  const loadCodes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (sourceFilter !== 'all') qs.set('sourceType', sourceFilter);
      const res = await adminFetch(`/api/admin/demo-codes?${qs.toString()}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setError(json?.error || bi('Gagal memuat daftar kode demo.', 'Failed to load demo codes.'));
        return;
      }
      setItems(Array.isArray(json.data?.items) ? json.data.items : []);
      if (json.data?.summary) setSummary(json.data.summary);
    } catch {
      setError(bi('Gagal menghubungi server.', 'Unable to reach the server.'));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sourceFilter, bi]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      loadCodes();
    }, 150);
    return () => window.clearTimeout(t);
  }, [loadCodes]);

  const loadMarketingOptions = useCallback(async () => {
    if (!canGenerateManual) return;
    try {
      const res = await adminFetch('/api/admin/marketing/accounts');
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data)) {
        setMarketingOptions(json.data.filter((m: MarketingOption) => m.status === 'active'));
      }
    } catch {
      // optional dropdown
    }
  }, [canGenerateManual]);

  const loadDemoProducts = useCallback(async () => {
    try {
      const res = await adminFetch('/api/admin/demos');
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data)) {
        setDemoProducts(
          json.data.map((d: any) => ({
            id: String(d.id || ''),
            slug: String(d.slug || ''),
            name: String(d.name || d.slug || ''),
            demoUrlConfigured: d.demoUrlConfigured !== false,
          }))
        );
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const handleOpenManualModal = () => {
    setGeneratedResult(null);
    setManualForm({
      demoSlug: 'all',
      customerName: '',
      customerBusiness: '',
      customerEmail: '',
      customerWhatsapp: '',
      validityDays: 7,
      marketingId: '',
      notes: '',
    });
    setShowManualModal(true);
    loadMarketingOptions();
    loadDemoProducts();
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(text);
      onToast(bi('Disalin', 'Copied'), bi(`Kode ${text} disalin ke clipboard.`, `Code ${text} copied to clipboard.`));
      window.setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      onToast(bi('Gagal menyalin', 'Copy failed'), bi('Salin kode secara manual.', 'Please copy manually.'), 'error');
    }
  };

  const handleGenerateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canGenerateManual || submittingManual) return;
    if (manualForm.customerName.trim().length < 2) {
      onToast(bi('Perhatian', 'Attention'), bi('Nama calon pelanggan wajib diisi.', 'Customer name is required.'), 'error');
      return;
    }
    setSubmittingManual(true);
    try {
      const selectedProduct = demoProducts.find((p) => p.slug === manualForm.demoSlug);
      const selectedMkt = marketingOptions.find((m) => m.id === manualForm.marketingId);
      const res = await adminFetch('/api/admin/demo-codes/generate-manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          demoId: selectedProduct?.id || undefined,
          demoSlug: manualForm.demoSlug,
          demoCategoryLabel:
            manualForm.demoSlug === 'all'
              ? 'Semua Kategori Demo'
              : selectedProduct?.name || manualForm.demoSlug,
          customerName: manualForm.customerName.trim(),
          customerBusiness: manualForm.customerBusiness.trim() || undefined,
          customerEmail: manualForm.customerEmail.trim() || undefined,
          customerWhatsapp: manualForm.customerWhatsapp.trim() || undefined,
          validityDays: Number(manualForm.validityDays) || 7,
          marketingId: selectedMkt?.id || undefined,
          referralCode: selectedMkt?.referralCode || undefined,
          notes: manualForm.notes.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        onToast(
          bi('Gagal Menerbitkan Kode', 'Failed to Generate Code'),
          json?.error || bi('Terjadi kesalahan saat menerbitkan kode.', 'An error occurred.'),
          'error'
        );
        return;
      }
      setGeneratedResult({
        code: json.data.code,
        demoCategoryLabel: json.data.demoCategoryLabel || 'Demo Smart Tech',
        customerName: json.data.customerName || manualForm.customerName.trim(),
        customerWhatsapp: json.data.customerWhatsapp,
        expiresAt: json.data.expiresAt,
        whatsappUrl: json.data.whatsappUrl,
        whatsappMessage: json.data.whatsappMessage,
        whatsappError: json.data.whatsappError || json.data.demoUrlWarning,
      });
      onToast(
        bi('Kode Demo Diterbitkan', 'Demo Code Generated'),
        json.message || bi(`Kode ${json.data.code} aktif.`, `Code ${json.data.code} is active.`),
        'success'
      );
      loadCodes();
    } catch {
      onToast(bi('Error', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach server.'), 'error');
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleRevoke = async (code: string) => {
    if (!canGenerateManual || revokingCode) return;
    setRevokingCode(code);
    try {
      const res = await adminFetch(`/api/admin/demo-codes/${encodeURIComponent(code)}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Dicabut oleh Super Admin melalui halaman Kode Demo.' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        onToast(bi('Gagal', 'Failed'), json?.error || bi('Tidak dapat mencabut kode.', 'Unable to revoke code.'), 'error');
        return;
      }
      onToast(bi('Kode Dicabut', 'Code Revoked'), bi(`Kode ${code} sudah dinonaktifkan.`, `Code ${code} has been revoked.`));
      loadCodes();
    } catch {
      onToast(bi('Error', 'Error'), bi('Gagal menghubungi server.', 'Unable to reach server.'), 'error');
    } finally {
      setRevokingCode(null);
    }
  };

  const buildRowWaUrl = (row: DemoCodeRow): string => {
    if (!row.customerWhatsapp || !row.customerName) return '';
    try {
      const categoryLabel = row.demoCategoryLabel || 'Demo Produk Smart Tech';
      const isFollowUp = row.displayStatus === 'EXPIRED' || row.isExpiringSoon;
      const msg = isFollowUp
        ? buildDemoFollowUpWhatsAppMessage({
            fullName: row.customerName,
            demoCategoryLabel: categoryLabel,
            status: row.displayStatus === 'EXPIRED' ? 'expired' : 'expiring_soon',
            expiresAtLabel: formatDateTimeId(row.effectiveExpiresAt || row.expiresAt),
          })
        : (() => {
            const urlCheck = validateDemoProductAccessUrl(row.resolvedDemoUrl);
            if (!urlCheck.valid) {
              throw new Error(urlCheck.error || 'URL demo produk belum tersedia di database.');
            }
            return buildDemoCodeWhatsAppMessage({
              fullName: row.customerName,
              demoCategoryLabel: categoryLabel,
              accessCode: row.code,
              demoUrl: urlCheck.url,
              apkUrl: row.resolvedApkUrl,
            });
          })();
      const validated = buildValidatedWhatsAppUrl({
        whatsapp: row.customerWhatsapp,
        fullName: row.customerName,
        demoCategoryLabel: categoryLabel,
        message: msg,
        requireCategory: true,
      });
      return validated.valid ? validated.waUrl : '';
    } catch {
      return '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Summary */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-bold text-base sm:text-lg text-[#171E24] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#2F70F2]" aria-hidden="true" />
            <span>{bi('Manajemen Kode Demo', 'Demo Codes Management')}</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {bi(
              'Pantau semua kode akses demo dari Request Demo maupun kode manual Super Admin.',
              'Monitor all demo access codes from Request Demo and Super Admin manual generation.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadCodes}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#171E24] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bi('Muat Ulang', 'Refresh')}</span>
          </button>

          {canGenerateManual && (
            <button
              type="button"
              id="btn-generate-demo-manual"
              onClick={handleOpenManualModal}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{bi('GENERATE DEMO MANUAL', 'GENERATE MANUAL DEMO')}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: bi('Total Kode', 'Total Codes'), val: summary.total, cls: 'text-[#171E24]' },
          { label: bi('Aktif', 'Active'), val: summary.active, cls: 'text-emerald-700' },
          { label: bi('Kedaluwarsa', 'Expired'), val: summary.expired, cls: 'text-amber-700' },
          { label: bi('Dicabut', 'Revoked'), val: summary.revoked, cls: 'text-red-600' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-xl border border-slate-200 p-3.5">
            <span className="text-[11px] font-medium text-slate-500 block">{stat.label}</span>
            <span className={`font-heading font-extrabold text-xl tabular-nums mt-0.5 block ${stat.cls}`}>
              {stat.val}
            </span>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={bi('Cari kode, nama customer, kategori, referral...', 'Search code, customer, category, referral...')}
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs text-[#171E24] focus:border-[#2F70F2] outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#171E24] bg-white"
        >
          <option value="ALL">{bi('Semua Status', 'All Status')}</option>
          <option value="ACTIVE">{bi('Aktif', 'Active')}</option>
          <option value="EXPIRED">{bi('Kedaluwarsa', 'Expired')}</option>
          <option value="REVOKED">{bi('Dicabut', 'Revoked')}</option>
          <option value="USED">{bi('Digunakan', 'Used')}</option>
        </select>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs text-[#171E24] bg-white"
        >
          <option value="all">{bi('Semua Sumber', 'All Sources')}</option>
          <option value="request_demo">{bi('Request Demo', 'Request Demo')}</option>
          <option value="manual_admin">{bi('Manual Admin', 'Manual Admin')}</option>
          <option value="quick_meeting">{bi('Meeting Cepat', 'Quick Meeting')}</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {error ? (
          <div className="p-8 text-center text-xs text-red-600">{error}</div>
        ) : loading ? (
          <div className="p-8 text-center text-xs text-slate-500 animate-pulse">
            {bi('Memuat daftar kode demo...', 'Loading demo codes...')}
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {bi('Belum ada kode demo yang sesuai filter.', 'No demo codes match the current filter.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">{bi('Kode Demo', 'Demo Code')}</th>
                  <th className="px-4 py-3">{bi('Customer / Prospek', 'Customer / Prospect')}</th>
                  <th className="px-4 py-3">{bi('Kategori', 'Category')}</th>
                  <th className="px-4 py-3">{bi('Sumber & Penerbit', 'Source & Issuer')}</th>
                  <th className="px-4 py-3">{bi('Masa Berlaku', 'Validity')}</th>
                  <th className="px-4 py-3">{bi('Status', 'Status')}</th>
                  <th className="px-4 py-3 text-right">{bi('Aksi', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {items.map((row) => {
                  const waUrl = buildRowWaUrl(row);
                  const srcLbl = SOURCE_LABEL[row.sourceType] || SOURCE_LABEL.quick_meeting;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-[#171E24] flex items-center gap-1.5">
                          <span>{row.code}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(row.code)}
                            title={bi('Salin kode', 'Copy code')}
                            className="p-1 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
                          >
                            {copiedCode === row.code ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                        {typeof row.usageCount === 'number' && row.usageCount > 0 && (
                          <span className="text-[10px] text-slate-500">
                            {bi(`Digunakan ${row.usageCount}×`, `Used ${row.usageCount}×`)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#171E24]">
                          {row.customerName || '-'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {row.customerBusiness || row.customerWhatsapp || row.customerEmail || '-'}
                        </div>
                        {row.referralCode && (
                          <span className="inline-block mt-0.5 text-[10px] font-mono bg-blue-50 text-[#2F70F2] border border-blue-100 px-1.5 py-0.5 rounded">
                            Ref: {row.referralCode}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div className="font-medium">{row.demoCategoryLabel || row.demoCategory || '-'}</div>
                        {row.leadId && onNavigate && (
                          <button
                            type="button"
                            onClick={() => onNavigate(`/admin/leads/${row.leadId}`)}
                            className="text-[11px] text-[#2F70F2] hover:underline cursor-pointer"
                          >
                            {row.leadId}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="font-medium text-[#171E24]">{bi(srcLbl.id, srcLbl.en)}</div>
                        <div className="text-[11px] text-slate-500">{row.createdByName}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums">
                        <div>{bi('Terbit:', 'Issued:')} {formatDateTimeId(row.createdAt)}</div>
                        <div className="text-[11px]">
                          {bi('Berakhir:', 'Expires:')} {formatDateTimeId(row.effectiveExpiresAt || row.expiresAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${STATUS_BADGE[row.displayStatus] || STATUS_BADGE.USED}`}>
                          {row.displayStatus}
                        </span>
                        {row.isExpiringSoon && row.displayStatus === 'ACTIVE' && (
                          <span className="block text-[10px] font-semibold text-amber-700 mt-0.5">
                            {bi('Segera berakhir', 'Expiring soon')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                              title={bi('Kirim via WhatsApp', 'Send via WhatsApp')}
                            >
                              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>WA</span>
                            </a>
                          )}
                          {canGenerateManual && row.displayStatus === 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={revokingCode === row.code}
                              onClick={() => handleRevoke(row.code)}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <ShieldBan className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{bi('Cabut', 'Revoke')}</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SUPER_ADMIN Manual Demo Code Generator Modal */}
      {showManualModal && canGenerateManual && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] bg-slate-950/70 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#171E24] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-heading font-bold text-base">
                  {bi('Generate Kode Demo Manual', 'Generate Manual Demo Code')}
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {bi('Khusus Super Admin · Berlaku 7 hari default & dapat digunakan ulang selama aktif.', 'Super Admin only · Default 7-day validity & reusable while active.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white cursor-pointer"
                aria-label={bi('Tutup', 'Close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {generatedResult ? (
              <div className="p-5 space-y-4">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
                  <span className="text-xs font-semibold text-emerald-700 block">
                    {bi('Kode Demo Manual Berhasil Diterbitkan', 'Manual Demo Code Issued')}
                  </span>
                  <div className="font-mono font-extrabold text-3xl tracking-wider text-[#171E24]">
                    {generatedResult.code}
                  </div>
                  <p className="text-xs text-slate-600">
                    {generatedResult.customerName} · {generatedResult.demoCategoryLabel}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {bi('Berlaku hingga:', 'Valid until:')} {formatDateTimeId(generatedResult.expiresAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(generatedResult.code)}
                    className="flex-1 min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#171E24] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>{bi('Salin Kode', 'Copy Code')}</span>
                  </button>
                  {generatedResult.whatsappUrl && (
                    <a
                      href={generatedResult.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{bi('KIRIM VIA WHATSAPP', 'SEND VIA WHATSAPP')}</span>
                    </a>
                  )}
                </div>

                {generatedResult.whatsappMessage ? (
                  <pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap max-h-40 overflow-y-auto font-sans">
                    {generatedResult.whatsappMessage}
                  </pre>
                ) : (
                  generatedResult.whatsappError && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900"
                    >
                      <strong className="block mb-0.5">
                        {bi('Pesan WhatsApp Tidak Dibuat', 'WhatsApp Message Blocked')}
                      </strong>
                      <span>{generatedResult.whatsappError}</span>
                    </div>
                  )
                )}

                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="w-full min-h-[40px] rounded-lg bg-[#171E24] text-white text-xs font-semibold cursor-pointer"
                >
                  {bi('Selesai', 'Done')}
                </button>
              </div>
            ) : (
              <form onSubmit={handleGenerateManual} className="p-5 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#171E24] mb-1">
                    {bi('Kategori Demo', 'Demo Category')}
                  </label>
                  <select
                    value={manualForm.demoSlug}
                    onChange={(e) => setManualForm((f) => ({ ...f, demoSlug: e.target.value }))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24] bg-white"
                  >
                    <option value="all">{bi('Semua Produk Demo', 'All Demo Products')}</option>
                    {demoProducts.map((opt) => (
                      <option key={opt.id || opt.slug} value={opt.slug}>
                        {opt.name}
                        {opt.demoUrlConfigured === false ? bi(' (URL belum diatur)', ' (URL not set)') : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#171E24] mb-1">
                      {bi('Nama Prospek', 'Prospect Name')} *
                    </label>
                    <input
                      type="text"
                      required
                      value={manualForm.customerName}
                      onChange={(e) => setManualForm((f) => ({ ...f, customerName: e.target.value }))}
                      placeholder={bi('Nama lengkap', 'Full name')}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171E24] mb-1">
                      {bi('Nama Bisnis / Perusahaan', 'Business / Company')}
                    </label>
                    <input
                      type="text"
                      value={manualForm.customerBusiness}
                      onChange={(e) => setManualForm((f) => ({ ...f, customerBusiness: e.target.value }))}
                      placeholder={bi('Opsional', 'Optional')}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#171E24] mb-1">
                      {bi('Nomor WhatsApp', 'WhatsApp Number')}
                    </label>
                    <input
                      type="text"
                      value={manualForm.customerWhatsapp}
                      onChange={(e) => setManualForm((f) => ({ ...f, customerWhatsapp: e.target.value }))}
                      placeholder="0812xxxxxxxx"
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171E24] mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={manualForm.customerEmail}
                      onChange={(e) => setManualForm((f) => ({ ...f, customerEmail: e.target.value }))}
                      placeholder={bi('Opsional', 'Optional')}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#171E24] mb-1">
                      {bi('Masa Berlaku (Hari)', 'Validity (Days)')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={manualForm.validityDays}
                      onChange={(e) => setManualForm((f) => ({ ...f, validityDays: Number(e.target.value) || 7 }))}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171E24] mb-1">
                      {bi('Atribusi Marketing Referral', 'Marketing Referral')}
                    </label>
                    <select
                      value={manualForm.marketingId}
                      onChange={(e) => setManualForm((f) => ({ ...f, marketingId: e.target.value }))}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24] bg-white"
                    >
                      <option value="">{bi('Tidak ada / Langsung', 'None / Direct')}</option>
                      {marketingOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.referralCode})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#171E24] mb-1">
                    {bi('Catatan Internal', 'Internal Notes')}
                  </label>
                  <textarea
                    rows={2}
                    value={manualForm.notes}
                    onChange={(e) => setManualForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder={bi('Kebutuhan prospek atau konteks pemberian kode...', 'Prospect needs or context...')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-[#171E24]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowManualModal(false)}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    {bi('Batal', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingManual}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                  >
                    {submittingManual
                      ? bi('Menerbitkan...', 'Generating...')
                      : bi('Terbitkan Kode Demo', 'Generate Code')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
