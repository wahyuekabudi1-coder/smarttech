import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  MessageSquarePlus,
  RefreshCw,
  Users,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { adminFetch, type AdminUserInfo } from '../../lib/adminAuthClient';
import {
  buildValidatedWhatsAppUrl,
} from '../../lib/demoRequestWhatsApp';
import { getDemoCategoryForSlug } from '../../lib/demoCategoryMap';
import type {
  DemoMarketingFollowUpNote,
  DemoMarketingStatus,
  DemoRegistrationRecord,
} from '../../types';
import { useLanguage } from '../../i18n';

interface MarketingDemoDashboardViewProps {
  adminUser?: AdminUserInfo | null;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

type MarketingDemoItem = DemoRegistrationRecord & {
  marketingStatus?: DemoMarketingStatus;
};

interface MarketingSummary {
  totalAssigned: number;
  unassignedCount: number;
  needsFollowUp: number;
  contacted: number;
  waitingAdminConfirmation: number;
  approved: number;
  notContinuing: number;
}

interface WhatsAppConfigInfo {
  whatsappMode: string;
  sharedInboxConfigured: boolean;
  officialCompanyPhone: string | null;
  notice: string;
}

const MARKETING_ALLOWED_STATUSES: DemoMarketingStatus[] = [
  'Sudah Ditugaskan',
  'Sedang Follow-up',
  'Menunggu Konfirmasi Admin',
  'Tidak Lanjut',
];

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'Sudah Ditugaskan', label: 'Perlu Follow-up' },
  { value: 'Sedang Follow-up', label: 'Sedang Follow-up' },
  { value: 'Menunggu Konfirmasi Admin', label: 'Menunggu Admin' },
  { value: 'Demo Disetujui', label: 'Demo Disetujui' },
  { value: 'Tidak Lanjut', label: 'Tidak Lanjut' },
];

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Demo Disetujui':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Menunggu Konfirmasi Admin':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Sedang Follow-up':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Sudah Ditugaskan':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Tidak Lanjut':
      return 'bg-slate-100 text-slate-600 border-slate-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}

function resolveProductLabel(item: MarketingDemoItem): string {
  const rawLabel = String(item.demoName || '').trim();
  const rawSlug = String(item.demoSlug || '').trim().toLowerCase();
  if (rawSlug && rawLabel.toLowerCase() === rawSlug) {
    const opt = getDemoCategoryForSlug(rawSlug);
    if (opt?.labelId) return opt.labelId;
  }
  return rawLabel;
}

function buildMarketingFollowUpWa(item: MarketingDemoItem): {
  valid: boolean;
  waUrl: string;
  error?: string;
} {
  const productLabel = resolveProductLabel(item);
  const message =
    `Halo Kak ${item.fullName},\n\n` +
    `Saya dari tim Marketing PT. SmartTech Digital Indonesia menindaklanjuti permintaan demo Anda untuk produk ${productLabel}.\n\n` +
    `Apakah ada waktu luang atau informasi tambahan yang bisa kami bantu sebelum Admin kami menyiapkan akses demo Anda?\n\n` +
    `Terima kasih.\n` +
    `PT. SmartTech Digital Indonesia`;

  const res = buildValidatedWhatsAppUrl({
    whatsapp: item.whatsapp,
    fullName: item.fullName,
    demoCategoryLabel: productLabel,
    message,
    requireCategory: true,
  });
  return { valid: res.valid, waUrl: res.waUrl, error: res.error };
}

export const MarketingDemoDashboardView: React.FC<MarketingDemoDashboardViewProps> = ({
  adminUser,
  onToast,
}) => {
  const { bi, formatDate } = useLanguage();
  const [items, setItems] = useState<MarketingDemoItem[]>([]);
  const [summary, setSummary] = useState<MarketingSummary>({
    totalAssigned: 0,
    unassignedCount: 0,
    needsFollowUp: 0,
    contacted: 0,
    waitingAdminConfirmation: 0,
    approved: 0,
    notContinuing: 0,
  });
  const [waConfig, setWaConfig] = useState<WhatsAppConfigInfo | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('marketingStatus', statusFilter);

      const [sumRes, listRes, cfgRes] = await Promise.all([
        adminFetch('/api/admin/marketing-demo/summary'),
        adminFetch(`/api/admin/demo-approvals${qs.toString() ? `?${qs.toString()}` : ''}`),
        adminFetch('/api/admin/marketing-demo/config'),
      ]);

      const [sumJson, listJson, cfgJson] = await Promise.all([
        sumRes.json(),
        listRes.json(),
        cfgRes.json(),
      ]);

      if (sumRes.ok && sumJson.success && sumJson.data) {
        setSummary(sumJson.data);
      }
      if (listRes.ok && listJson.success && Array.isArray(listJson.data?.registrations)) {
        setItems(listJson.data.registrations);
      }
      if (cfgRes.ok && cfgJson.success && cfgJson.data) {
        setWaConfig(cfgJson.data);
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal memuat dashboard marketing.', 'Failed to load marketing dashboard.'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, bi, onToast]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleStatusChange = async (item: MarketingDemoItem, newStatus: DemoMarketingStatus) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(item.id)}/marketing-status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        onToast(
          bi('Berhasil', 'Success'),
          json.message || bi('Status follow-up diperbarui.', 'Follow-up status updated.'),
          'success'
        );
        await fetchDashboard();
      } else {
        onToast(
          bi('Perhatian', 'Attention'),
          json.error || bi('Gagal memperbarui status.', 'Failed to update status.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Failed to reach server.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveNote = async (item: MarketingDemoItem, e: React.FormEvent) => {
    e.preventDefault();
    const content = noteDraft.trim();
    if (!content || busyId) return;
    setBusyId(item.id);
    try {
      const res = await adminFetch(
        `/api/admin/demo-approvals/${encodeURIComponent(item.id)}/notes`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content, channel: 'WhatsApp' }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        setNoteDraft('');
        setActiveNoteId(null);
        onToast(
          bi('Berhasil', 'Success'),
          bi('Catatan hasil komunikasi tersimpan.', 'Communication note saved.'),
          'success'
        );
        await fetchDashboard();
      } else {
        onToast(
          bi('Perhatian', 'Attention'),
          json.error || bi('Gagal menyimpan catatan.', 'Failed to save note.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Kesalahan', 'Error'), bi('Gagal menghubungi server.', 'Failed to reach server.'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
            {bi('Dashboard Marketing', 'Marketing Dashboard')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              `Permintaan demo yang ditugaskan kepada ${adminUser?.name || 'Anda'}. Persetujuan demo dan kode akses hanya dikelola oleh Admin Utama.`,
              `Demo requests assigned to ${adminUser?.name || 'you'}. Demo approval and access codes are managed exclusively by Super Admin.`
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={fetchDashboard}
          disabled={loading}
          className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#171E24] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{bi('Muat Ulang', 'Refresh')}</span>
        </button>
      </div>

      {/* 4 Summary Cards (no charts) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>{bi('Total Ditugaskan', 'Total Assigned')}</span>
            <Users className="w-4 h-4 text-[#2F70F2]" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E24] mt-2">
            {summary.totalAssigned}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>{bi('Perlu Follow-up', 'Needs Follow-up')}</span>
            <AlertCircle className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E24] mt-2">
            {summary.needsFollowUp}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>{bi('Sudah Dihubungi', 'Contacted')}</span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E24] mt-2">
            {summary.contacted}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>{bi('Menunggu Admin', 'Awaiting Admin')}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-[#171E24] mt-2">
            {summary.waitingAdminConfirmation}
          </div>
        </div>
      </div>

      {/* Honest WhatsApp mode notice */}
      {waConfig && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 leading-relaxed">
          <strong>{bi('Status WhatsApp:', 'WhatsApp Status:')}</strong>{' '}
          {waConfig.notice}
          {waConfig.officialCompanyPhone && (
            <span className="ml-1 font-semibold">
              ({bi('Nomor resmi perusahaan:', 'Official company number:')}{' '}
              {waConfig.officialCompanyPhone})
            </span>
          )}
        </div>
      )}

      {/* Status Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#2F70F2] text-white border-[#2F70F2]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Assigned Demo Requests List */}
      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          {bi('Memuat permintaan demo yang ditugaskan...', 'Loading assigned demo requests...')}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-1">
          <div className="text-sm font-bold text-[#171E24]">
            {bi('Belum ada permintaan demo', 'No demo requests found')}
          </div>
          <p className="text-xs text-slate-500">
            {bi(
              'Permintaan demo yang ditugaskan Admin Utama kepada Anda akan muncul di sini.',
              'Demo requests assigned to you by Super Admin will appear here.'
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const currentStatus = (item.marketingStatus || 'Sudah Ditugaskan') as DemoMarketingStatus;
            const isApproved = currentStatus === 'Demo Disetujui';
            const wa = buildMarketingFollowUpWa(item);
            const productLabel = resolveProductLabel(item);
            const notesList: Array<DemoMarketingFollowUpNote | { id: string; date: string; authorName: string; content: string; channel?: string }> =
              Array.isArray(item.marketingFollowUpNotes) && item.marketingFollowUpNotes.length > 0
                ? item.marketingFollowUpNotes
                : (item.adminNotes || []).map((n) => ({
                    id: n.id,
                    date: n.date,
                    authorName: n.author,
                    content: n.content,
                  }));
            const isHistoryOpen = expandedHistoryId === item.id;
            const isNoteOpen = activeNoteId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#2F70F2]">
                        {item.id}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${getStatusBadgeClass(
                          currentStatus
                        )}`}
                      >
                        {currentStatus}
                      </span>
                    </div>
                    <h3 className="font-heading font-bold text-sm sm:text-base text-[#171E24]">
                      {item.fullName}
                    </h3>
                    <div className="text-xs text-slate-600 space-y-0.5">
                      <div>
                        <span className="text-slate-400">{bi('Kategori Demo:', 'Demo Category:')}</span>{' '}
                        <strong className="text-[#171E24]">{productLabel}</strong>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                        <span>{item.email}</span>
                        <span>{item.whatsapp}</span>
                      </div>
                    </div>
                  </div>

                  {/* Status selector (Strictly excludes Demo Disetujui) */}
                  <div className="w-full sm:w-56 shrink-0">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      {bi('Status Tindak Lanjut', 'Follow-up Status')}
                    </label>
                    {isApproved ? (
                      <div className="min-h-[42px] px-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 flex items-center">
                        {bi('Disetujui Admin Utama', 'Approved by Super Admin')}
                      </div>
                    ) : (
                      <select
                        value={
                          MARKETING_ALLOWED_STATUSES.includes(currentStatus)
                            ? currentStatus
                            : 'Sudah Ditugaskan'
                        }
                        disabled={busyId === item.id}
                        onChange={(e) =>
                          handleStatusChange(item, e.target.value as DemoMarketingStatus)
                        }
                        className="w-full min-h-[42px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#171E24] disabled:opacity-60"
                      >
                        {MARKETING_ALLOWED_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {wa.valid ? (
                    <a
                      href={wa.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{bi('Hubungi via WhatsApp', 'Contact via WhatsApp')}</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled
                      title={wa.error}
                      className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-100 text-slate-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-not-allowed"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{bi('Nomor WA Tidak Valid', 'Invalid WA Number')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (isNoteOpen) {
                        setActiveNoteId(null);
                      } else {
                        setActiveNoteId(item.id);
                        setNoteDraft('');
                      }
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#171E24] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquarePlus className="w-4 h-4 text-[#2F70F2]" />
                    <span>{bi('Tambah Catatan', 'Add Note')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedHistoryId(isHistoryOpen ? null : item.id)}
                    className="min-h-[42px] px-3 py-2 rounded-lg text-slate-600 hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ml-auto"
                  >
                    <span>
                      {bi('Riwayat Follow-up', 'Follow-up History')} ({notesList.length})
                    </span>
                    {isHistoryOpen ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* Add Note Inline Form */}
                {isNoteOpen && (
                  <form
                    onSubmit={(e) => handleSaveNote(item, e)}
                    className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2"
                  >
                    <textarea
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      rows={3}
                      placeholder={bi(
                        'Tulis ringkasan hasil komunikasi dengan pelanggan...',
                        'Write a brief summary of your conversation with the customer...'
                      )}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs text-[#171E24] outline-none focus:border-[#2F70F2]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveNoteId(null)}
                        className="min-h-[38px] px-3 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        {bi('Batal', 'Cancel')}
                      </button>
                      <button
                        type="submit"
                        disabled={busyId === item.id || noteDraft.trim().length < 2}
                        className="min-h-[38px] px-4 rounded-lg bg-[#2F70F2] hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        {bi('Simpan Catatan', 'Save Note')}
                      </button>
                    </div>
                  </form>
                )}

                {/* Follow-up History */}
                {isHistoryOpen && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                    {notesList.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        {bi('Belum ada catatan follow-up.', 'No follow-up notes yet.')}
                      </p>
                    ) : (
                      notesList.map((note) => (
                        <div
                          key={note.id}
                          className="bg-white rounded-lg border border-slate-200 p-2.5 text-xs space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                            <span className="font-semibold text-[#171E24]">
                              {note.authorName}
                              {note.channel ? ` · ${note.channel}` : ''}
                            </span>
                            <span>{formatDate(note.date, true)}</span>
                          </div>
                          <p className="text-slate-700 whitespace-pre-wrap">{note.content}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
