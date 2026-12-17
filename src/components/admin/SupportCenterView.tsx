import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  LifeBuoy,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import type {
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
} from '../../types';
import {
  adminFetch,
  hasAdminPermission,
  isSuperAdminUser,
  type AdminUserInfo,
} from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

interface SupportCenterViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const CATEGORIES: SupportTicketCategory[] = [
  'Sales Inquiry',
  'Technical Support',
  'General Inquiry',
  'Project Revision',
  'Billing & Payment',
];
const PRIORITIES: SupportTicketPriority[] = ['Low', 'Normal', 'High', 'Urgent'];
const STATUSES: SupportTicketStatus[] = [
  'Submitted',
  'In Progress',
  'Waiting for Customer',
  'Resolved',
  'Closed',
];

export const SupportCenterView: React.FC<SupportCenterViewProps> = ({
  adminUser,
  onNavigate,
  onToast,
}) => {
  const { bi, formatDate, translateStatus, translatePriority } = useLanguage();
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Reply state
  const [replyText, setReplyText] = useState('');
  const [replyInternal, setReplyInternal] = useState(false);
  const [replyNextStatus, setReplyNextStatus] = useState<SupportTicketStatus | ''>('');
  const [sendingReply, setSendingReply] = useState(false);
  const [takingOver, setTakingOver] = useState(false);

  // Manual ticket creation inline form (zero modal)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newCategory, setNewCategory] = useState<SupportTicketCategory>('Technical Support');
  const [newPriority, setNewPriority] = useState<SupportTicketPriority>('Normal');
  const [newSubject, setNewSubject] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const canManage = hasAdminPermission(adminUser, 'support.manage');
  const isSuperAdmin = isSuperAdminUser(adminUser);

  const translateCategory = (cat: SupportTicketCategory | string) => {
    switch (cat) {
      case 'Sales Inquiry':
        return bi('Permintaan Penjualan', 'Sales Inquiry');
      case 'Technical Support':
        return bi('Dukungan Teknis', 'Technical Support');
      case 'General Inquiry':
        return bi('Pertanyaan Umum', 'General Inquiry');
      case 'Project Revision':
        return bi('Revisi Proyek', 'Project Revision');
      case 'Billing & Payment':
        return bi('Tagihan & Pembayaran', 'Billing & Payment');
      default:
        return cat;
    }
  };

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (priorityFilter !== 'all') params.set('priority', priorityFilter);
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (search.trim()) params.set('search', search.trim());

      const res = await adminFetch(`/api/command/support/tickets?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setTickets(json.data);
        if (json.data.length > 0 && (!selectedId || !json.data.some((t: SupportTicketRecord) => t.id === selectedId))) {
          setSelectedId(json.data[0].id);
        }
      } else {
        onToast(
          bi('Gagal Memuat Tiket', 'Failed to Load Tickets'),
          json.error || bi('Tidak dapat memuat tiket dukungan.', 'Unable to load support tickets.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan Jaringan', 'Network Error'),
        bi('Koneksi gagal saat memuat Pusat Bantuan.', 'Connection failed while loading the Support Center.'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [statusFilter, priorityFilter, categoryFilter]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tickets;
    return tickets.filter((t) =>
      `${t.ticketNumber} ${t.name} ${t.email} ${t.company || ''} ${t.subject} ${t.category}`
        .toLowerCase()
        .includes(q)
    );
  }, [tickets, search]);

  const activeTicket = useMemo(
    () => tickets.find((t) => t.id === selectedId) || filteredTickets[0] || null,
    [tickets, filteredTickets, selectedId]
  );

  const metrics = useMemo(() => {
    const total = tickets.length;
    const submitted = tickets.filter((t) => t.status === 'Submitted').length;
    const unassigned = tickets.filter((t) => !t.assignedTo && t.status !== 'Resolved' && t.status !== 'Closed').length;
    const inProgress = tickets.filter((t) => t.status === 'In Progress' || t.status === 'Waiting for Customer').length;
    const resolved = tickets.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length;
    const urgentHigh = tickets.filter(
      (t) => (t.priority === 'High' || t.priority === 'Urgent') && t.status !== 'Resolved' && t.status !== 'Closed'
    ).length;
    return { total, submitted, unassigned, inProgress, resolved, urgentHigh };
  }, [tickets]);

  const handleUpdateTicket = async (
    ticketId: string,
    patch: { status?: SupportTicketStatus; priority?: SupportTicketPriority; assignedTo?: string }
  ) => {
    if (!canManage) return;
    try {
      const res = await adminFetch(`/api/command/support/tickets/${encodeURIComponent(ticketId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast(
          bi('Tiket Diperbarui', 'Ticket Updated'),
          bi('Perubahan status/prioritas tiket berhasil disimpan.', 'Ticket status/priority changes have been saved.')
        );
        await fetchTickets();
      } else {
        onToast(
          bi('Gagal Memperbarui', 'Update Failed'),
          json.error || bi('Tidak dapat memperbarui tiket.', 'Unable to update ticket.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Gagal menghubungi server.', 'Unable to reach the server.'),
        'error'
      );
    }
  };

  const handleTakeOver = async (ticketId: string) => {
    if (!isSuperAdmin || takingOver) return;
    setTakingOver(true);
    try {
      const res = await adminFetch(
        `/api/command/support/tickets/${encodeURIComponent(ticketId)}/takeover`,
        { method: 'POST' }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        onToast(
          bi('Ambil Alih Berhasil', 'Takeover Successful'),
          json.message ||
            bi(
              'Tiket sekarang ditangani langsung oleh Super Admin.',
              'This ticket is now handled directly by Super Admin.'
            )
        );
        await fetchTickets();
      } else {
        onToast(
          bi('Gagal Mengambil Alih', 'Takeover Failed'),
          json.error ||
            bi(
              'Hanya SUPER_ADMIN yang dapat mengambil alih tiket.',
              'Only SUPER_ADMIN can take over tickets.'
            ),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Koneksi server gagal saat mengambil alih tiket.', 'Server connection failed while taking over the ticket.'),
        'error'
      );
    } finally {
      setTakingOver(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !canManage || sendingReply || !replyText.trim()) return;
    setSendingReply(true);
    try {
      const res = await adminFetch(
        `/api/command/support/tickets/${encodeURIComponent(activeTicket.id)}/reply`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: replyText.trim(),
            isInternal: replyInternal,
            nextStatus: replyNextStatus || undefined,
          }),
        }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        setReplyText('');
        setReplyNextStatus('');
        setReplyInternal(false);
        onToast(
          replyInternal
            ? bi('Catatan Internal Disimpan', 'Internal Note Saved')
            : bi('Balasan Terkirim', 'Reply Sent'),
          bi(
            `Pesan telah ditambahkan ke tiket ${activeTicket.ticketNumber}.`,
            `Message has been added to ticket ${activeTicket.ticketNumber}.`
          )
        );
        await fetchTickets();
      } else {
        onToast(
          bi('Gagal Mengirim Balasan', 'Failed to Send Reply'),
          json.error || bi('Tidak dapat mengirim balasan.', 'Unable to send reply.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Koneksi gagal saat mengirim balasan.', 'Connection failed while sending reply.'),
        'error'
      );
    } finally {
      setSendingReply(false);
    }
  };

  const handleCreateManualTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || creating) return;
    setCreating(true);
    try {
      const res = await adminFetch('/api/command/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim(),
          company: newCompany.trim() || undefined,
          category: newCategory,
          priority: newPriority,
          subject: newSubject.trim(),
          description: newDescription.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast(
          bi('Tiket Dibuat', 'Ticket Created'),
          bi(
            `Tiket ${json.data?.ticketNumber || ''} berhasil ditambahkan.`,
            `Ticket ${json.data?.ticketNumber || ''} has been created.`
          )
        );
        setNewName('');
        setNewEmail('');
        setNewCompany('');
        setNewSubject('');
        setNewDescription('');
        setShowCreateForm(false);
        if (json.data?.id) setSelectedId(json.data.id);
        await fetchTickets();
      } else {
        onToast(
          bi('Validasi Gagal', 'Validation Failed'),
          json.error || bi('Gagal membuat tiket baru.', 'Failed to create new ticket.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Koneksi server gagal.', 'Server connection failed.'),
        'error'
      );
    } finally {
      setCreating(false);
    }
  };

  const priorityBadge = (p: SupportTicketPriority) => {
    switch (p) {
      case 'Urgent':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'High':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'Normal':
        return 'bg-blue-50 text-[#2F70F2] border-blue-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <LifeBuoy className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>{bi('Pusat Bantuan Terpadu', 'Global Support Center')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Pusat penanganan seluruh tiket dari Layanan Bantuan Pelanggan, Portal Klien, dan Permintaan Penjualan (tersinkronisasi ke CRM Prospek).',
              'Central workspace for all tickets from Customer Support, Client Portal, and Sales Inquiries (synced with CRM Leads).'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchTickets}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bi('Muat Ulang', 'Refresh')}</span>
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>
                {showCreateForm
                  ? bi('Tutup Formulir', 'Close Form')
                  : bi('Buat Tiket Manual', 'Create Manual Ticket')}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Total Tiket', 'Total Tickets')}
          </span>
          <span className="font-heading font-extrabold text-xl text-[#171E24] tabular-nums">{metrics.total}</span>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Tiket Baru', 'New Tickets')}
          </span>
          <span className="font-heading font-extrabold text-xl text-[#2F70F2] tabular-nums">{metrics.submitted}</span>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Belum Ditangani', 'Unassigned')}
          </span>
          <span className="font-heading font-extrabold text-xl text-amber-600 tabular-nums">{metrics.unassigned}</span>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Sedang Diproses', 'In Progress')}
          </span>
          <span className="font-heading font-extrabold text-xl text-indigo-600 tabular-nums">{metrics.inProgress}</span>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Selesai', 'Resolved')}
          </span>
          <span className="font-heading font-extrabold text-xl text-emerald-600 tabular-nums">{metrics.resolved}</span>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-rose-200">
          <span className="text-[11px] font-semibold text-rose-700 block">
            {bi('Prioritas Tinggi', 'High Priority')}
          </span>
          <span className="font-heading font-extrabold text-xl text-rose-600 tabular-nums">{metrics.urgentHigh}</span>
        </div>
      </div>

      {/* Inline Manual Ticket Form */}
      {showCreateForm && canManage && (
        <form
          onSubmit={handleCreateManualTicket}
          className="bg-white rounded-2xl border border-blue-200 p-5 space-y-4"
        >
          <h2 className="font-heading font-bold text-sm text-[#171E24]">
            {bi('Buat Tiket Bantuan Baru (Manual)', 'Create New Support Ticket (Manual)')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder={bi('Nama Lengkap *', 'Full Name *')}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
            />
            <input
              type="email"
              required
              placeholder={bi('Email Aktif *', 'Active Email *')}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
            />
            <input
              type="text"
              placeholder={bi('Perusahaan (opsional)', 'Company (optional)')}
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as SupportTicketCategory)}
              className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:border-[#2F70F2]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{translateCategory(c)}</option>
              ))}
            </select>
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as SupportTicketPriority)}
              className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:border-[#2F70F2]"
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{translatePriority(p)}</option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder={bi('Subjek Tiket *', 'Ticket Subject *')}
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
            />
          </div>
          <textarea
            rows={3}
            required
            placeholder={bi(
              'Deskripsi kendala atau permintaan bantuan...',
              'Describe the issue or support request...'
            )}
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              {bi('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={creating}
              className="min-h-[38px] px-5 py-2 rounded-xl bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {creating ? bi('Menyimpan...', 'Saving...') : bi('Simpan Tiket', 'Save Ticket')}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={bi(
              'Cari nomor tiket, pengirim, email, atau subjek...',
              'Search ticket number, sender, email, or subject...'
            )}
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label={bi('Filter status tiket', 'Filter ticket status')}
          className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="all">{bi('Semua Status', 'All Statuses')}</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{translateStatus(s)}</option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label={bi('Filter prioritas tiket', 'Filter ticket priority')}
          className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="all">{bi('Semua Prioritas', 'All Priorities')}</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>{translatePriority(p)}</option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label={bi('Filter kategori tiket', 'Filter ticket category')}
          className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="all">{bi('Semua Kategori', 'All Categories')}</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{translateCategory(c)}</option>
          ))}
        </select>
      </div>

      {/* Master-Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Ticket Queue */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <span className="font-heading font-bold text-xs uppercase tracking-wider text-slate-500">
              {bi(`Antrean Tiket (${filteredTickets.length})`, `Ticket Queue (${filteredTickets.length})`)}
            </span>
          </div>
          {loading ? (
            <div className="p-10 flex justify-center">
              <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-[#2F70F2]" />
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {bi('Belum ada tiket bantuan pada filter ini.', 'No support tickets match the selected filters.')}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredTickets.map((t) => {
                const isSelected = activeTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer space-y-1.5 ${
                      isSelected ? 'bg-[#F0F7FF] border-l-4 border-l-[#2F70F2]' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#2F70F2]">
                        {t.ticketNumber}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${priorityBadge(t.priority)}`}>
                        {translatePriority(t.priority)}
                      </span>
                    </div>
                    <p className="font-heading font-bold text-sm text-[#171E24] line-clamp-1">
                      {t.subject}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="truncate">{t.name} ({t.email})</span>
                      <span className="font-semibold text-slate-700 shrink-0">{translateStatus(t.status)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                        {translateCategory(t.category)}
                      </span>
                      {t.takenOverBy && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold">
                          {bi('Diambil Alih:', 'Taken Over:')} {t.takenOverBy}
                        </span>
                      )}
                      {t.leadId && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          {bi('Prospek CRM:', 'CRM Lead:')} {t.leadId}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Ticket Thread & Controls */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          {!activeTicket ? (
            <div className="py-16 text-center text-xs text-slate-500">
              {bi(
                'Pilih tiket di sebelah kiri untuk melihat detail percakapan dan menindaklanjuti.',
                'Select a ticket on the left to view the conversation thread and take action.'
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#2F70F2]">
                      {activeTicket.ticketNumber}
                    </span>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${priorityBadge(activeTicket.priority)}`}>
                      {translatePriority(activeTicket.priority)}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {translateCategory(activeTicket.category)}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {bi('melalui', 'via')} {activeTicket.source}
                    </span>
                  </div>
                  <h2 className="font-heading font-extrabold text-lg text-[#171E24]">
                    {activeTicket.subject}
                  </h2>
                  <p className="text-xs text-slate-600">
                    {bi('Dari', 'From')} <strong className="text-[#171E24]">{activeTicket.name}</strong> ({activeTicket.email})
                    {activeTicket.company ? ` · ${activeTicket.company}` : ''}
                    {activeTicket.phone ? ` · ${activeTicket.phone}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeTicket.leadId && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/admin/leads/${activeTicket.leadId}`)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-semibold cursor-pointer"
                    >
                      {bi('Buka Prospek CRM', 'Open CRM Lead')}
                    </button>
                  )}
                  {activeTicket.clientId && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/admin/clients/${activeTicket.clientId}`)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-blue-200 bg-[#F0F7FF] text-[#2F70F2] text-xs font-semibold cursor-pointer"
                    >
                      {bi('Profil Klien', 'Client Profile')}
                    </button>
                  )}
                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={takingOver}
                      onClick={() => handleTakeOver(activeTicket.id)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#172554] hover:bg-[#1e3a8a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {takingOver
                          ? bi('Memproses...', 'Processing...')
                          : bi('Ambil Alih Tiket', 'Take Over Ticket')}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Ticket Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F0F7FF] p-3.5 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    {bi('Status Tiket', 'Ticket Status')}
                  </label>
                  <select
                    value={activeTicket.status}
                    disabled={!canManage}
                    onChange={(e) =>
                      handleUpdateTicket(activeTicket.id, { status: e.target.value as SupportTicketStatus })
                    }
                    className="w-full min-h-[36px] px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{translateStatus(s)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    {bi('Prioritas', 'Priority')}
                  </label>
                  <select
                    value={activeTicket.priority}
                    disabled={!canManage}
                    onChange={(e) =>
                      handleUpdateTicket(activeTicket.id, { priority: e.target.value as SupportTicketPriority })
                    }
                    className="w-full min-h-[36px] px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{translatePriority(p)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    {bi('PIC / Ditangani Oleh', 'Assignee / Handled By')}
                  </label>
                  <div className="min-h-[36px] px-2.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg flex items-center gap-1.5 text-[#171E24]">
                    <UserCheck className="w-3.5 h-3.5 text-[#2F70F2] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {activeTicket.assignedTo || bi('Belum Ditugaskan', 'Unassigned')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Conversation Thread */}
              <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                {(activeTicket.messages || []).length === 0 ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    {activeTicket.description}
                  </div>
                ) : (
                  activeTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                        m.isInternal
                          ? 'bg-amber-50 border-amber-200'
                          : m.senderType === 'staff'
                            ? 'bg-[#F0F7FF] border-blue-200'
                            : m.senderType === 'system'
                              ? 'bg-slate-100 border-slate-200 text-slate-600'
                              : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-[#171E24]">
                          {m.isInternal && <Lock className="w-3 h-3 text-amber-700" aria-hidden="true" />}
                          <span>{m.senderName}</span>
                          {m.senderRole && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/80 border border-slate-200 text-slate-600">
                              {m.senderRole}
                            </span>
                          )}
                          {m.isInternal && (
                            <span className="text-[10px] font-bold text-amber-800">
                              {bi('CATATAN INTERNAL', 'INTERNAL NOTE')}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          {formatDate(m.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                        </span>
                      </div>
                      <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{m.message}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Attachment Preview (if any) */}
              {activeTicket.attachmentMeta && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertCircle className="w-4 h-4 text-[#2F70F2] shrink-0" aria-hidden="true" />
                    <span className="truncate font-medium text-[#171E24]">
                      {bi('Lampiran:', 'Attachment:')} {activeTicket.attachmentMeta.fileName} (
                      {Math.max(1, Math.round(activeTicket.attachmentMeta.sizeBytes / 1024))} KB)
                    </span>
                  </div>
                  {activeTicket.attachmentMeta.previewDataUrl && (
                    <img
                      src={activeTicket.attachmentMeta.previewDataUrl}
                      alt={activeTicket.attachmentMeta.fileName}
                      className="h-12 w-16 object-cover rounded border border-slate-200"
                    />
                  )}
                </div>
              )}

              {/* Reply Box */}
              {canManage && (
                <form onSubmit={handleSendReply} className="pt-3 border-t border-slate-100 space-y-3">
                  <textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={
                      replyInternal
                        ? bi(
                            'Tulis catatan internal tim (tidak terlihat oleh pelanggan)...',
                            'Write an internal team note (not visible to the customer)...'
                          )
                        : bi(
                            'Tulis balasan resmi untuk pelanggan...',
                            'Write an official reply for the customer...'
                          )
                    }
                    className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={replyInternal}
                          onChange={(e) => setReplyInternal(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-amber-600"
                        />
                        <span>{bi('Catatan Internal (Privat)', 'Internal Note (Private)')}</span>
                      </label>

                      <select
                        value={replyNextStatus}
                        onChange={(e) => setReplyNextStatus(e.target.value as SupportTicketStatus | '')}
                        className="min-h-[36px] px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                      >
                        <option value="">
                          {bi('Otomatis (Sedang Diproses)', 'Automatic (In Progress)')}
                        </option>
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {bi('Atur Status:', 'Set Status:')} {translateStatus(s)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="min-h-[40px] px-5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {sendingReply
                          ? bi('Mengirim...', 'Sending...')
                          : replyInternal
                            ? bi('Simpan Catatan', 'Save Note')
                            : bi('Kirim Balasan', 'Send Reply')}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
