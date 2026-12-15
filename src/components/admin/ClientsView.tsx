import React, { useState, useEffect, useMemo } from 'react';
import { Eye, Search, ShieldCheck } from 'lucide-react';
import type { Client, Invoice, Project, Proposal, SupportTicketRecord } from '../../types';
import { adminFetch, getAdminUser, isSuperAdminUser } from '../../lib/adminAuthClient';

interface GlobalClientSummary extends Client {
  activeProjectsCount: number;
  totalProjectsCount: number;
  totalPaid: number;
  overdueInvoicesCount: number;
  openTicketsCount: number;
}

interface ClientCommandDossier {
  client: Client;
  projects: Array<Project & { stage?: string; calculatedProgress?: number; isOverdue?: boolean }>;
  timeline: Array<{ projectId: string; projectName: string; id: string; title: string; status: string; dueDate?: string; description?: string }>;
  documents: Array<{ id: string; title: string; type: string; relatedProject: string; size?: string; url?: string; updatedAt?: string; source: string }>;
  invoices: Invoice[];
  orders: any[];
  proposals: Proposal[];
  communications: { meetings: any[]; leads: any[]; consultations: any[] };
  supportTickets: SupportTicketRecord[];
  loginHistory: any[];
  impersonationHistory: any[];
  portalActivities: Array<{ id: string; timestamp: string; user: string; action: string; details: string; projectName: string }>;
}

interface ClientsViewProps {
  mode: 'list' | 'detail' | 'new' | 'edit';
  id?: string;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onImpersonationStarted?: () => void;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  mode,
  id,
  onNavigate,
  onToast,
  onImpersonationStarted,
}) => {
  const [list, setList] = useState<GlobalClientSummary[]>([]);
  const [dossier, setDossier] = useState<ClientCommandDossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Klien Aktif' | 'Calon Klien'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'overdue' | 'clear'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'value' | 'projects'>('recent');
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);

  // Detail sub-navigation (10-part dossier)
  const [dossierSection, setDossierSection] = useState<
    'overview' | 'projects' | 'documents' | 'finance' | 'comms' | 'support' | 'logs'
  >('overview');

  // Meeting log form
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingNotes, setMeetingNotes] = useState('');

  // Client form
  const [formData, setFormData] = useState<Partial<Client>>({
    name: '',
    company: '',
    email: '',
    phone: '',
    industry: 'Teknologi & Retail',
    type: 'Klien Aktif',
    address: 'Jakarta, Indonesia',
    portalAccessCode: '',
    referralCode: '',
    notes: '',
  });

  const currentUser = getAdminUser();
  const isSuperAdmin = isSuperAdminUser(currentUser);

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/command/clients');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setList(data.data);
      } else {
        const fallbackRes = await adminFetch('/api/admin/clients');
        const fallbackJson = await fallbackRes.json();
        if (fallbackJson.success) {
          setList(fallbackJson.data || []);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDetail = async (clientId: string) => {
    setLoading(true);
    try {
      if (mode === 'detail') {
        const res = await adminFetch(`/api/command/clients/${clientId}`);
        const data = await res.json();
        if (data.success && data.data) {
          setDossier(data.data);
          return;
        }
      }
      const res = await adminFetch(`/api/admin/clients/${clientId}`);
      const data = await res.json();
      if (data.success && data.data) {
        if (mode === 'edit') {
          setFormData(data.data);
        } else {
          setDossier({
            client: data.data,
            projects: [],
            timeline: [],
            documents: [],
            invoices: [],
            orders: [],
            proposals: [],
            communications: { meetings: data.data.meetings || [], leads: [], consultations: [] },
            supportTickets: [],
            loginHistory: data.data.loginHistory || [],
            impersonationHistory: [],
            portalActivities: [],
          });
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'list') {
      fetchList();
    } else if (id && (mode === 'detail' || mode === 'edit')) {
      fetchDetail(id);
    } else {
      setLoading(false);
    }
  }, [mode, id]);

  const handleViewAsClient = async (clientId: string, clientLabel: string) => {
    if (!isSuperAdmin) {
      onToast('Akses Terbatas', 'Fitur View as Client hanya tersedia untuk SUPER_ADMIN.', 'error');
      return;
    }
    setImpersonatingId(clientId);
    try {
      const res = await adminFetch(`/api/command/clients/${clientId}/impersonate`, {
        method: 'POST',
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        onToast('View as Client Aktif', `Membuka portal milik ${clientLabel} (Read-Only Audit).`, 'info');
        onImpersonationStarted?.();
        onNavigate('/portal');
      } else {
        onToast('Gagal', json?.error || 'Tidak dapat memulai mode View as Client.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server.', 'error');
    } finally {
      setImpersonatingId(null);
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = mode === 'edit' && id ? `/api/admin/clients/${id}` : '/api/admin/clients';
      const method = mode === 'edit' ? 'PUT' : 'POST';

      const res = await adminFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        onToast('Berhasil', mode === 'edit' ? 'Data klien diperbarui' : 'Klien baru didaftarkan', 'success');
        onNavigate('/admin/clients');
      } else {
        onToast('Gagal', data.error || 'Tidak dapat menyimpan klien.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message, 'error');
    }
  };

  const handleAddMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dossier?.client || !meetingTitle.trim()) return;

    const meetings = [
      ...(dossier.client.meetings || []),
      {
        id: `MTG-${Date.now()}`,
        date: new Date().toISOString(),
        title: meetingTitle,
        notes: meetingNotes,
        pic: currentUser?.name || 'Lead Engineer',
      },
    ];

    try {
      const res = await adminFetch(`/api/admin/clients/${dossier.client.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meetings }),
      });
      const data = await res.json();
      if (data.success) {
        setMeetingTitle('');
        setMeetingNotes('');
        await fetchDetail(dossier.client.id);
        onToast('Meeting Dicatat', 'Notulensi rapat teknis tersimpan.', 'success');
      }
    } catch (err: any) {
      onToast('Error', err.message, 'error');
    }
  };

  const handleDelete = async (clientId: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus data klien ini?')) return;
    try {
      const res = await adminFetch(`/api/admin/clients/${clientId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        onToast('Terhapus', 'Klien telah dihapus', 'success');
        if (mode === 'detail') {
          onNavigate('/admin/clients');
        } else {
          fetchList();
        }
      } else {
        onToast('Gagal', data.error || 'Tidak dapat menghapus klien.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message, 'error');
    }
  };

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = list.filter((c) => {
      if (statusFilter !== 'all' && c.type !== statusFilter) return false;
      if (paymentFilter === 'overdue' && (c.overdueInvoicesCount || 0) === 0) return false;
      if (paymentFilter === 'clear' && (c.overdueInvoicesCount || 0) > 0) return false;
      if (q) {
        const match =
          c.name.toLowerCase().includes(q) ||
          c.company.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          (c.portalAccessCode || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
    return out.sort((a, b) => {
      if (sortBy === 'name') return a.company.localeCompare(b.company);
      if (sortBy === 'value') return (b.totalPaid || 0) - (a.totalPaid || 0);
      if (sortBy === 'projects') return (b.totalProjectsCount || 0) - (a.totalProjectsCount || 0);
      return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
    });
  }, [list, search, statusFilter, paymentFilter, sortBy]);

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue"></div>
      </div>
    );
  }

  // FORM VIEW (new / edit)
  if (mode === 'new' || mode === 'edit') {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-extrabold text-2xl text-navy">
            {mode === 'new' ? 'Daftarkan Klien Baru' : `Edit Klien ${formData.name}`}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('/admin/clients')}
            className="text-xs font-mono text-neutral-muted hover:text-navy cursor-pointer"
          >
            &larr; Kembali ke Daftar
          </button>
        </div>

        <form onSubmit={handleSaveForm} className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Nama Kontak PIC *</label>
              <input
                type="text"
                required
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Nama Perusahaan / Bisnis *</label>
              <input
                type="text"
                required
                value={formData.company || ''}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Email *</label>
              <input
                type="email"
                required
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">WhatsApp *</label>
              <input
                type="text"
                required
                value={formData.phone || ''}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Industri</label>
              <input
                type="text"
                value={formData.industry || ''}
                onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Status Klien</label>
              <select
                value={formData.type || 'Klien Aktif'}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none bg-white"
              >
                <option value="Calon Klien">Calon Klien</option>
                <option value="Klien Aktif">Klien Aktif</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Kode Akses Portal</label>
              <input
                type="text"
                value={formData.portalAccessCode || ''}
                onChange={(e) => setFormData({ ...formData, portalAccessCode: e.target.value.toUpperCase() })}
                placeholder="Auto-generated jika kosong"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Alamat Perusahaan</label>
              <input
                type="text"
                value={formData.address || ''}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Kode Referral Marketing</label>
              <input
                type="text"
                value={formData.referralCode || ''}
                onChange={(e) => setFormData({ ...formData, referralCode: e.target.value.toUpperCase() })}
                placeholder="Opsional"
                className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:border-blue outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-navy mb-1">Catatan Klien</label>
            <textarea
              rows={3}
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-blue outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('/admin/clients')}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer"
            >
              Simpan Data Klien
            </button>
          </div>
        </form>
      </div>
    );
  }

  // DETAIL 10-SECTION CLIENT DOSSIER
  if (mode === 'detail' && dossier?.client) {
    const selected = dossier.client;
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/admin/clients')}
              className="p-2 bg-white rounded-lg border border-slate-200 text-slate-600 hover:text-navy cursor-pointer"
            >
              &larr;
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-blue font-bold">{selected.id}</span>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-mono font-semibold ${
                    selected.type === 'Klien Aktif'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-blue-soft text-blue'
                  }`}
                >
                  {selected.type}
                </span>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  Kode Portal: {selected.portalAccessCode}
                </span>
              </div>
              <h2 className="font-heading font-extrabold text-2xl text-navy mt-1">
                {selected.company} <span className="font-normal text-slate-500 text-lg">({selected.name})</span>
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <button
                type="button"
                disabled={impersonatingId === selected.id}
                onClick={() => handleViewAsClient(selected.id, selected.company || selected.name)}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-[#0B1433] font-bold text-xs inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
              >
                <Eye className="w-4 h-4" />
                <span>
                  {impersonatingId === selected.id ? 'Membuka Portal...' : 'VIEW CLIENT PORTAL'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate(`/admin/clients/${selected.id}/edit`)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-navy cursor-pointer"
            >
              Edit Klien
            </button>
            <button
              type="button"
              onClick={() => handleDelete(selected.id)}
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
            >
              Hapus
            </button>
          </div>
        </div>

        {/* 10-Part Dossier Navigation */}
        <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto">
          {(
            [
              ['overview', '1–2. Profil & Perusahaan'],
              ['projects', `3–4. Proyek & Timeline (${dossier.projects.length})`],
              ['documents', `5. Dokumen (${dossier.documents.length})`],
              ['finance', `6. Invoice & Bayar (${dossier.invoices.length})`],
              ['comms', `7. Komunikasi & Meeting`],
              ['support', `8. Tiket Support (${dossier.supportTickets.length})`],
              ['logs', `9–10. Login & Aktivitas`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setDossierSection(key)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                dossierSection === key
                  ? 'bg-[#2F70F2] text-white'
                  : 'text-slate-600 hover:bg-[#F0F7FF]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Section 1-2: Profil & Informasi Perusahaan */}
        {dossierSection === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="font-heading font-bold text-base text-[#171E24] border-b border-slate-100 pb-2">
                1. Profil Klien
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-slate-400 block">Nama PIC</span><span className="font-semibold text-[#171E24]">{selected.name}</span></div>
                <div><span className="text-slate-400 block">Email</span><span className="font-semibold text-[#171E24]">{selected.email}</span></div>
                <div><span className="text-slate-400 block">WhatsApp / Telepon</span><span className="font-semibold text-[#171E24]">{selected.phone}</span></div>
                <div><span className="text-slate-400 block">Kode Akses Portal</span><span className="font-mono font-bold text-[#2F70F2]">{selected.portalAccessCode}</span></div>
                <div><span className="text-slate-400 block">Tanggal Registrasi</span><span>{new Date(selected.createdAt).toLocaleDateString('id-ID')}</span></div>
                <div><span className="text-slate-400 block">Status Akun</span><span className="font-semibold">{selected.type}</span></div>
              </div>
              {selected.notes && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-slate-400 block mb-1">Catatan Internal</span>
                  <p className="text-slate-700">{selected.notes}</p>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
              <h3 className="font-heading font-bold text-base text-[#171E24] border-b border-slate-100 pb-2">
                2. Informasi Perusahaan
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-slate-400 block">Perusahaan</span><span className="font-semibold text-[#171E24]">{selected.company}</span></div>
                <div><span className="text-slate-400 block">Industri</span><span>{selected.industry || '-'}</span></div>
                <div className="col-span-2"><span className="text-slate-400 block">Alamat</span><span>{selected.address || '-'}</span></div>
                <div><span className="text-slate-400 block">Total Proyek</span><span className="font-bold">{dossier.projects.length}</span></div>
                <div><span className="text-slate-400 block">Referral Marketing</span><span className="font-mono">{selected.referralCode || '-'}</span></div>
              </div>
            </div>
          </div>
        )}

        {/* Section 3-4: Proyek & Timeline Progres */}
        {dossierSection === 'projects' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#171E24]">3. Seluruh Proyek Klien</h3>
              {dossier.projects.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada proyek untuk klien ini.</p>
              ) : (
                <div className="space-y-3">
                  {dossier.projects.map((p) => (
                    <div key={p.id} className="p-3.5 rounded-xl border border-slate-200 bg-[#F0F7FF]/50 space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[#171E24]">{p.name}</span>
                        <span className="font-mono font-bold text-[#2F70F2]">{p.calculatedProgress ?? p.progressPercentage}%</span>
                      </div>
                      <p className="text-slate-600">
                        Stage: {p.stage || p.status} · Kategori: {p.category || '-'} · Deadline: {p.deadline || '-'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/admin/projects/${p.id}`)}
                        className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
                      >
                        Buka Detail Proyek &rarr;
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#171E24]">4. Timeline Progres Proyek</h3>
              {dossier.timeline.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada milestone terjadwal.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs max-h-96 overflow-y-auto">
                  {dossier.timeline.map((m) => (
                    <div key={m.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#171E24]">{m.title}</p>
                        <p className="text-slate-500">{m.projectName} · {m.status}</p>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">{m.dueDate || '-'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section 5: Dokumen */}
        {dossierSection === 'documents' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-heading font-bold text-base text-[#171E24]">5. Dokumen &amp; Berkas Klien</h3>
            {dossier.documents.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada dokumen tercatat.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {dossier.documents.map((doc) => (
                  <div key={doc.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#171E24]">{doc.title}</p>
                      <p className="text-slate-500">{doc.type} · {doc.relatedProject} · {doc.size || '-'}</p>
                    </div>
                    {doc.url && (
                      <a href={doc.url} target="_blank" rel="noopener noreferrer" className="text-[#2F70F2] font-semibold hover:underline">
                        Buka
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 6: Invoice & Pembayaran */}
        {dossierSection === 'finance' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#171E24]">6. Invoice Klien ({dossier.invoices.length})</h3>
              {dossier.invoices.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada invoice.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {dossier.invoices.map((inv) => (
                    <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#171E24]">{inv.invoiceNumber} — {inv.title}</p>
                        <p className="text-slate-500">{inv.status} · Tempo: {inv.dueDate || '-'}</p>
                      </div>
                      <span className="font-mono font-bold">Rp {(inv.amount || 0).toLocaleString('id-ID')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#171E24]">Transaksi ArtoPay ({dossier.orders.length})</h3>
              {dossier.orders.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada order gateway online.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {dossier.orders.map((ord) => (
                    <div key={ord.orderId} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-mono font-bold text-[#171E24]">{ord.orderId}</p>
                        <p className="text-slate-500">{ord.status} · {ord.paymentMethod || '-'}</p>
                      </div>
                      <span className="font-mono font-bold">Rp {(ord.grossAmount || ord.baseAmount || 0).toLocaleString('id-ID')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Section 7: Riwayat Komunikasi & Meeting */}
        {dossierSection === 'comms' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-heading font-bold text-base text-[#171E24]">7. Riwayat Komunikasi &amp; Meeting</h3>
              {(dossier.communications.meetings || []).length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada notulensi meeting dicatat.</p>
              ) : (
                <div className="space-y-2.5">
                  {dossier.communications.meetings.map((m: any) => (
                    <div key={m.id} className="p-3 rounded-lg bg-[#F0F7FF] border border-slate-200 text-xs">
                      <div className="flex justify-between font-semibold text-[#171E24]">
                        <span>{m.title}</span>
                        <span className="font-mono text-[11px] text-slate-500">{new Date(m.date).toLocaleDateString('id-ID')}</span>
                      </div>
                      <p className="text-slate-600 mt-1">{m.notes}</p>
                    </div>
                  ))}
                </div>
              )}
              {(dossier.communications.leads.length > 0 || dossier.communications.consultations.length > 0) && (
                <div className="pt-3 border-t border-slate-100 text-xs space-y-1.5">
                  <p className="font-semibold text-[#171E24]">Riwayat Lead &amp; Konsultasi Terkait:</p>
                  {dossier.communications.leads.map((l: any) => (
                    <p key={l.id} className="text-slate-600">• Lead {l.id}: {l.serviceInterest || l.source} ({l.status})</p>
                  ))}
                  {dossier.communications.consultations.map((c: any) => (
                    <p key={c.id} className="text-slate-600">• Konsultasi {c.id}: {c.categoryName || c.message} ({c.status})</p>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleAddMeeting} className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h4 className="font-heading font-bold text-sm text-[#171E24]">Catat Meeting / Komunikasi Baru</h4>
              <input
                type="text"
                required
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder="Topik meeting / panggilan"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <textarea
                rows={3}
                value={meetingNotes}
                onChange={(e) => setMeetingNotes(e.target.value)}
                placeholder="Ringkasan hasil diskusi..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs"
              />
              <button type="submit" className="w-full min-h-[40px] rounded-lg bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer">
                Simpan Notulensi
              </button>
            </form>
          </div>
        )}

        {/* Section 8: Tiket Support */}
        {dossierSection === 'support' && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-base text-[#171E24]">8. Tiket Support Klien</h3>
              <button
                type="button"
                onClick={() => onNavigate('/admin/support')}
                className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
              >
                Buka Support Center &rarr;
              </button>
            </div>
            {dossier.supportTickets.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada tiket support dari klien ini.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {dossier.supportTickets.map((t) => (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#171E24]">{t.ticketNumber} — {t.subject}</p>
                      <p className="text-slate-500">{t.category} · Prioritas: {t.priority} · PIC: {t.assignedTo || 'Belum ditugaskan'}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#F0F7FF] text-[#2F70F2] font-semibold">{t.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 9-10: Login History, Impersonation Audit & Portal Activities */}
        {dossierSection === 'logs' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#171E24]">9. Aktivitas Login &amp; Audit View-as-Client</h3>
              {dossier.loginHistory.length === 0 && dossier.impersonationHistory.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada riwayat login portal.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs max-h-96 overflow-y-auto">
                  {dossier.loginHistory.map((h: any, idx: number) => (
                    <div key={`login-${idx}`} className="py-2 flex justify-between">
                      <span>Login Portal ({h.method}) · {h.actor}</span>
                      <span className="font-mono text-slate-400">{new Date(h.timestamp).toLocaleString('id-ID')}</span>
                    </div>
                  ))}
                  {dossier.impersonationHistory.map((imp: any) => (
                    <div key={imp.id} className="py-2 flex justify-between text-amber-800">
                      <span>View as Client oleh {imp.superAdminEmail} ({imp.endedReason || 'Aktif'})</span>
                      <span className="font-mono">{new Date(imp.startedAt).toLocaleString('id-ID')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h3 className="font-heading font-bold text-base text-[#171E24]">10. Riwayat Aktivitas Klien</h3>
              {dossier.portalActivities.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada aktivitas portal tercatat.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs max-h-96 overflow-y-auto">
                  {dossier.portalActivities.map((act) => (
                    <div key={act.id} className="py-2.5 flex justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#171E24]">{act.action} <span className="font-normal text-slate-400">· {act.projectName}</span></p>
                        <p className="text-slate-600">{act.details}</p>
                      </div>
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">{new Date(act.timestamp).toLocaleDateString('id-ID')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // GLOBAL CLIENT MANAGEMENT LIST VIEW
  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider font-bold text-[#2F70F2] mb-0.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Global Client Management</span>
          </div>
          <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-[#171E24]">
            Direktori Klien &amp; Akses Portal ({filteredList.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pantau seluruh klien, status pembayaran, proyek aktif, dan buka Client Portal dalam mode View as Client.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/admin/clients/new')}
          className="min-h-[42px] px-4 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          + Klien Baru
        </button>
      </div>

      {/* Search, Filter & Sort Controls */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, perusahaan, email, kode..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#2F70F2]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          aria-label="Filter Status Klien"
          className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
        >
          <option value="all">Semua Status Klien</option>
          <option value="Klien Aktif">Klien Aktif</option>
          <option value="Calon Klien">Calon Klien</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as any)}
          aria-label="Filter Status Pembayaran"
          className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
        >
          <option value="all">Semua Status Pembayaran</option>
          <option value="overdue">Ada Tagihan Jatuh Tempo</option>
          <option value="clear">Pembayaran Lancar</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          aria-label="Urutkan Klien"
          className="min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
        >
          <option value="recent">Urutkan: Aktivitas Terbaru</option>
          <option value="name">Urutkan: Nama Perusahaan (A-Z)</option>
          <option value="projects">Urutkan: Jumlah Proyek</option>
          <option value="value">Urutkan: Pembayaran Diterima</option>
        </select>
      </div>

      {/* Client Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Tidak ada data klien yang sesuai dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F0F7FF]/60 text-[11px] text-slate-600">
                  <th className="py-3 px-4 font-semibold">Klien &amp; Perusahaan</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold tabular-nums">Proyek (Aktif/Total)</th>
                  <th className="py-3 px-4 font-semibold">Pembayaran</th>
                  <th className="py-3 px-4 font-semibold">Aktivitas Terakhir</th>
                  <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredList.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-bold text-sm text-[#171E24]">{c.company}</p>
                      <p className="text-slate-500">{c.name} · {c.email}</p>
                      <p className="font-mono text-[10px] text-slate-400">
                        {c.id} · Portal: {c.portalAccessCode} · Reg: {new Date(c.createdAt).toLocaleDateString('id-ID')}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          c.type === 'Klien Aktif'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-50 text-[#2F70F2]'
                        }`}
                      >
                        {c.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-bold text-[#171E24]">{c.activeProjectsCount ?? 0}</span>
                      <span className="text-slate-400"> / {c.totalProjectsCount ?? c.projectsCount ?? 0}</span>
                      {(c.openTicketsCount || 0) > 0 && (
                        <span className="block text-[10px] text-amber-700 font-semibold">
                          {c.openTicketsCount} tiket terbuka
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 tabular-nums">
                      <span className="font-mono font-bold text-emerald-700 block">
                        Rp {(c.totalPaid || 0).toLocaleString('id-ID')}
                      </span>
                      {(c.overdueInvoicesCount || 0) > 0 ? (
                        <span className="text-[10px] font-semibold text-red-600">
                          {c.overdueInvoicesCount} jatuh tempo
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400">Lancar</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500 font-mono text-[11px]">
                      {c.lastPortalAccessAt
                        ? `Portal: ${new Date(c.lastPortalAccessAt).toLocaleDateString('id-ID')}`
                        : `Update: ${new Date(c.updatedAt || c.createdAt).toLocaleDateString('id-ID')}`}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {isSuperAdmin && (
                          <button
                            type="button"
                            disabled={impersonatingId === c.id}
                            onClick={() => handleViewAsClient(c.id, c.company || c.name)}
                            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-[#0B1433] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View as Client</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onNavigate(`/admin/clients/${c.id}`)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-[#171E24] hover:text-[#2F70F2] font-semibold text-[11px] cursor-pointer"
                        >
                          Dossier
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
