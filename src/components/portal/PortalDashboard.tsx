import React, { useState, useEffect } from 'react';
import { Eye, LifeBuoy, Lock, LogOut, ShieldAlert } from 'lucide-react';
import type { Project, Invoice, ProjectFile, SupportTicketRecord, SupportTicketCategory } from '../../types';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';

export interface PortalImpersonationMeta {
  active: boolean;
  id?: string;
  superAdminEmail?: string;
  superAdminName?: string;
  clientId?: string;
  clientName?: string;
  clientCompany?: string;
  startedAt?: string;
  expiresAt?: string;
}

interface PortalDashboardProps {
  client: {
    id: string;
    name: string;
    company: string;
    email: string;
  };
  initialProject: Project | null;
  projectsList?: Project[];
  initialInvoices?: Invoice[];
  initialSupportTickets?: SupportTicketRecord[];
  accessCode: string;
  mode?: 'client' | 'impersonation';
  impersonation?: PortalImpersonationMeta;
  onExitImpersonation?: () => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string) => void;
  onOpenSimulation?: () => void;
  logoVersion: number;
}

export const PortalDashboard: React.FC<PortalDashboardProps> = ({
  client,
  initialProject,
  projectsList = [],
  initialInvoices = [],
  initialSupportTickets = [],
  accessCode,
  mode = 'client',
  impersonation,
  onExitImpersonation,
  onLogout,
  onNavigate,
  onToast,
  logoVersion,
}) => {
  const isImpersonation = mode === 'impersonation' || Boolean(impersonation?.active);

  const [projects, setProjects] = useState<Project[]>(
    projectsList.length > 0 ? projectsList : initialProject ? [initialProject] : []
  );
  const [project, setProject] = useState<Project | null>(initialProject || projectsList[0] || null);
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices);
  const [documents, setDocuments] = useState<ProjectFile[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicketRecord[]>(initialSupportTickets);
  const [loading, setLoading] = useState(false);
  const [exitingView, setExitingView] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'milestones' | 'documents' | 'invoices' | 'feedback' | 'support'
  >('milestones');

  // Feedback form
  const [feedbackTitle, setFeedbackTitle] = useState('');
  const [feedbackDesc, setFeedbackDesc] = useState('');
  const [feedbackSending, setFeedbackSending] = useState(false);

  // Support Ticket form
  const [ticketCategory, setTicketCategory] = useState<SupportTicketCategory>('Technical Support');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketSending, setTicketSending] = useState(false);

  const buildPortalHeaders = (): HeadersInit => {
    const h: Record<string, string> = {};
    if (!isImpersonation && accessCode && accessCode !== 'VIEW-AS-CLIENT') {
      h['x-portal-code'] = accessCode;
    }
    return h;
  };

  const refreshPortalSession = async () => {
    try {
      const res = await fetch('/api/portal/session', {
        credentials: 'same-origin',
        headers: buildPortalHeaders(),
      });
      const json = await res.json().catch(() => null);
      if (json?.success && json?.authenticated) {
        if (Array.isArray(json.projects)) setProjects(json.projects);
        if (Array.isArray(json.invoices)) setInvoices(json.invoices);
        if (Array.isArray(json.supportTickets)) setSupportTickets(json.supportTickets);
      }
    } catch {
      // keep existing state
    }
  };

  const fetchProjectDetails = async (targetProjectId?: string) => {
    const projId = targetProjectId || project?.id || initialProject?.id;
    if (!projId) {
      await refreshPortalSession();
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/portal/project/${projId}`, {
        credentials: 'same-origin',
        headers: buildPortalHeaders(),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setProject(data.data.project);
        setInvoices(data.data.invoices || []);
        setDocuments(data.data.documents || []);
      }
      await refreshPortalSession();
    } catch (err) {
      console.error('Error fetching portal data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setProject(initialProject || projectsList[0] || null);
    if (projectsList.length > 0) setProjects(projectsList);
    if (initialInvoices.length > 0) setInvoices(initialInvoices);
    if (initialSupportTickets.length > 0) setSupportTickets(initialSupportTickets);
    fetchProjectDetails(initialProject?.id || projectsList[0]?.id);
  }, [initialProject?.id, accessCode, mode]);

  const handleExitViewMode = async () => {
    if (exitingView) return;
    setExitingView(true);
    try {
      await fetch('/api/portal/impersonation/exit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'SmartTechAdminClient',
        },
      });
      if (onExitImpersonation) {
        onExitImpersonation();
      } else {
        onNavigate(`/admin/clients/${client.id}`);
      }
    } catch {
      onToast('Error', 'Gagal mengakhiri sesi View as Client.');
    } finally {
      setExitingView(false);
    }
  };

  const handleSendFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isImpersonation) {
      onToast('Mode View as Client (Baca-Saja)', 'Pengajuan revisi atas nama klien diblokir saat mode pengawasan.');
      return;
    }
    if (!project?.id || !feedbackTitle.trim()) return;

    setFeedbackSending(true);
    try {
      const res = await fetch('/api/portal/feedback', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...buildPortalHeaders(),
        },
        body: JSON.stringify({
          projectId: project.id,
          title: feedbackTitle,
          description: feedbackDesc,
          clientName: client.name || client.company,
        }),
      });

      const data = await res.json();
      if (data.success) {
        onToast('Masukan Diterima', 'Catatan revisi telah dikirim ke Technical Lead Smart Tech.');
        setFeedbackTitle('');
        setFeedbackDesc('');
        fetchProjectDetails(project.id);
      } else {
        onToast('Peringatan', data.error || 'Gagal mengirim revisi.');
      }
    } catch (err: any) {
      onToast('Peringatan', err.message);
    } finally {
      setFeedbackSending(false);
    }
  };

  const handleCreateSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isImpersonation) {
      onToast('Mode View as Client (Baca-Saja)', 'Pembuatan tiket atas nama klien diblokir saat mode pengawasan.');
      return;
    }
    if (!ticketSubject.trim() || ticketDescription.trim().length < 10) {
      onToast('Validasi', 'Subjek wajib diisi dan deskripsi minimal 10 karakter.');
      return;
    }

    setTicketSending(true);
    try {
      const res = await fetch('/api/portal/support/tickets', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...buildPortalHeaders(),
        },
        body: JSON.stringify({
          projectId: project?.id,
          category: ticketCategory,
          subject: ticketSubject.trim(),
          description: ticketDescription.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast('Tiket Dibuat', `Tiket ${json.data?.ticketNumber || ''} telah dikirim ke Support Center.`);
        setTicketSubject('');
        setTicketDescription('');
        await refreshPortalSession();
      } else {
        onToast('Peringatan', json.error || 'Gagal mengirim tiket support.');
      }
    } catch (err: any) {
      onToast('Peringatan', err?.message || 'Gagal menghubungi server.');
    } finally {
      setTicketSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-ice flex flex-col text-slate-800">
      {/* VIEW AS CLIENT IMPERSONATION BANNER */}
      {isImpersonation && (
        <div
          role="region"
          aria-label="Banner Mode View as Client"
          className="bg-amber-500 text-[#0B1433] px-4 sm:px-6 py-3 border-b-2 border-amber-600 sticky top-0 z-50 shadow-md"
        >
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start sm:items-center gap-2.5 text-xs">
              <div className="w-8 h-8 rounded-lg bg-[#0B1433] text-amber-400 flex items-center justify-center shrink-0">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 font-heading font-extrabold text-xs sm:text-sm">
                  <span>VIEW AS CLIENT MODE ACTIVE</span>
                  <span className="px-2 py-0.5 rounded bg-[#0B1433] text-white font-mono text-[10px]">
                    READ-ONLY AUDIT
                  </span>
                </div>
                <p className="text-[11px] font-medium text-[#0B1433]/90">
                  Melihat portal milik <strong>{client.company || client.name}</strong> ({client.email}) sebagai{' '}
                  <strong>{impersonation?.superAdminEmail || 'SUPER_ADMIN'}</strong>.
                  {impersonation?.expiresAt
                    ? ` Berlaku s.d. ${new Date(impersonation.expiresAt).toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })} WIB.`
                    : ''}{' '}
                  Perubahan sensitif, pembayaran, dan pengajuan atas nama klien diblokir otomatis.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExitViewMode}
              disabled={exitingView}
              className="min-h-[38px] px-4 py-2 rounded-lg bg-[#0B1433] hover:bg-[#172554] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{exitingView ? 'Mengakhiri...' : 'Exit View Mode'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Portal Top Bar */}
      <header className="bg-navy text-white px-6 py-4 flex items-center justify-between border-b border-white/10 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center p-1.5 shrink-0">
            <img
              src={getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')}
              alt="Smart Tech Logo"
              width="40"
              height="40"
              decoding="async"
              className="w-full h-full object-contain"
              onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
            />
          </div>
          <div>
            <span className="font-heading font-extrabold text-lg text-white">Smart Tech</span>
            <span className="block font-mono text-[10px] text-blue-soft uppercase">Client Workspace</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:block text-right">
            <span className="block text-xs font-bold text-white">{client.company || client.name}</span>
            <span className="block font-mono text-[10px] text-blue-soft">
              {isImpersonation ? 'Super Admin View Mode' : `Akses: ${accessCode}`}
            </span>
          </div>
          {isImpersonation ? (
            <button
              type="button"
              onClick={handleExitViewMode}
              disabled={exitingView}
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-[#0B1433] hover:bg-amber-300 text-xs font-bold transition-colors cursor-pointer"
            >
              Exit View Mode
            </button>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-mono text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              Keluar Portal
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl w-full mx-auto p-4 sm:p-6 md:p-8 flex-1 space-y-6">
        {/* Multi-project Selector when client owns > 1 projects */}
        {projects.length > 1 && (
          <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-navy px-2">Proyek Anda ({projects.length}):</span>
            {projects.map((p) => {
              const active = project?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => fetchProjectDetails(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#2F70F2] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {p.name || p.title} ({p.progressPercentage}%)
                </button>
              );
            })}
          </div>
        )}

        {project ? (
          <>
            {/* Project Hero Card */}
            <div className="bg-white rounded-2xl border border-neutral-border p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs text-blue bg-blue-soft px-2.5 py-0.5 rounded font-semibold border border-blue-border">
                      {project.id}
                    </span>
                    <span className="font-mono text-xs text-neutral-muted">
                      {project.stage || project.status}
                    </span>
                  </div>
                  <h1 className="type-h1 text-navy">{project.title || project.name}</h1>
                </div>
                <div className="text-left sm:text-right sm:self-center">
                  <span className="block text-xs text-neutral-muted">Estimasi Rilis</span>
                  <span className="font-metric font-bold text-base text-navy">{project.deadline || '-'}</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-baseline text-xs mb-1.5">
                  <span className="text-neutral-muted">Progres Pengembangan Keseluruhan</span>
                  <span className="font-metric text-sm text-blue font-extrabold">{project.progressPercentage}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
                  <div
                    className="bg-blue h-full rounded-full transition-all duration-500"
                    style={{ width: `${project.progressPercentage}%` }}
                  ></div>
                </div>
              </div>

              {project.techStack && project.techStack.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-border">
                  <span className="text-xs font-mono text-neutral-muted self-center mr-1">
                    Arsitektur Stack:
                  </span>
                  {project.techStack.map((st, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-md bg-ice border border-neutral-border text-xs font-mono text-navy"
                    >
                      {st}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-neutral-border gap-2 text-sm font-semibold overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setActiveTab('milestones')}
                className={`pb-3 px-4 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'milestones'
                    ? 'border-b-2 border-blue text-blue'
                    : 'text-neutral-muted hover:text-navy'
                }`}
              >
                Milestones &amp; Jadwal
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('documents')}
                className={`pb-3 px-4 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'documents'
                    ? 'border-b-2 border-blue text-blue'
                    : 'text-neutral-muted hover:text-navy'
                }`}
              >
                Dokumen &amp; Berkas Spesifikasi ({documents.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('invoices')}
                className={`pb-3 px-4 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'invoices'
                    ? 'border-b-2 border-blue text-blue'
                    : 'text-neutral-muted hover:text-navy'
                }`}
              >
                Tagihan &amp; Pembayaran ({invoices.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('feedback')}
                className={`pb-3 px-4 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  activeTab === 'feedback'
                    ? 'border-b-2 border-blue text-blue'
                    : 'text-neutral-muted hover:text-navy'
                }`}
              >
                Kirim Revisi / Masukan
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('support')}
                className={`pb-3 px-4 transition-all cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  activeTab === 'support'
                    ? 'border-b-2 border-blue text-blue'
                    : 'text-neutral-muted hover:text-navy'
                }`}
              >
                <LifeBuoy className="w-4 h-4" />
                <span>Support Center ({supportTickets.length})</span>
              </button>
            </div>

            {/* Tab: Milestones */}
            {activeTab === 'milestones' && (
              <div className="bg-white rounded-2xl border border-neutral-border p-6 shadow-xs space-y-4">
                <h3 className="font-heading font-bold text-lg text-navy">
                  Tahapan Pengerjaan (Milestones)
                </h3>
                <div className="space-y-4">
                  {(project.milestones || []).map((m, idx) => (
                    <div
                      key={m.id || idx}
                      className="p-4 rounded-xl border border-neutral-border bg-ice flex items-start justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                              m.status === 'Selesai'
                                ? 'bg-emerald-500 text-white'
                                : m.status === 'Sedang Berjalan'
                                ? 'bg-blue text-white'
                                : 'bg-slate-300 text-slate-700'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="font-heading font-bold text-base text-navy">
                            {m.title}
                          </span>
                        </div>
                        <p className="text-neutral-muted text-xs leading-relaxed pl-8">
                          {m.description}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-mono font-semibold ${
                            m.status === 'Selesai'
                              ? 'bg-emerald-100 text-emerald-800'
                              : m.status === 'Sedang Berjalan'
                              ? 'bg-blue-soft text-blue border border-blue-border'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {m.status}
                        </span>
                        {m.dueDate && (
                          <span className="block font-mono text-[11px] text-neutral-muted mt-1">
                            {m.dueDate}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab: Documents */}
            {activeTab === 'documents' && (
              <div className="bg-white rounded-2xl border border-neutral-border p-6 shadow-xs space-y-4">
                <h3 className="font-heading font-bold text-lg text-navy">
                  Berkas &amp; Spesifikasi Proyek
                </h3>
                {documents.length === 0 ? (
                  <p className="text-neutral-muted text-xs">Belum ada berkas yang diunggah.</p>
                ) : (
                  <div className="divide-y divide-neutral-border">
                    {documents.map((doc, i) => (
                      <div key={doc.id || i} className="py-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="material-symbols-outlined text-blue text-2xl">
                            description
                          </span>
                          <div>
                            <span className="font-semibold text-sm text-navy block">{doc.name}</span>
                            <span className="font-mono text-xs text-neutral-muted">
                              {doc.category} • {doc.size}
                            </span>
                          </div>
                        </div>
                        <a
                          href={doc.fileUrl || (doc as any).url || '#'}
                          download={doc.name}
                          className="px-3 py-1.5 rounded-lg bg-ice hover:bg-neutral-subtle border border-neutral-border text-xs font-mono text-navy transition-colors inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-sm">download</span>
                          <span>Unduh</span>
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab: Invoices */}
            {activeTab === 'invoices' && (
              <div className="bg-white rounded-2xl border border-neutral-border p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-border">
                  <div>
                    <h3 className="font-heading font-bold text-lg text-navy">
                      Daftar Tagihan &amp; Termin
                    </h3>
                    <p className="text-xs text-neutral-muted mt-0.5">
                      Catatan tagihan termin kontrak proyek. Pembayaran diproses via transfer bank resmi.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 bg-ice px-2.5 py-1 rounded-md border border-neutral-border">
                    Transfer Bank Manual
                  </span>
                </div>

                {invoices.length === 0 ? (
                  <p className="text-xs text-neutral-muted">Belum ada tagihan pada proyek ini.</p>
                ) : (
                  <div className="space-y-4">
                    {invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-4 rounded-xl border border-neutral-border bg-ice flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-blue font-bold">{inv.id}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-mono font-semibold ${
                                inv.status === 'Lunas'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {inv.status}
                            </span>
                          </div>
                          <h4 className="font-heading font-bold text-base text-navy mt-1">
                            {inv.title}
                          </h4>
                          <div className="flex items-center gap-3 text-xs font-mono text-neutral-muted mt-0.5">
                            <span>Jatuh Tempo: {inv.dueDate || '-'}</span>
                            <span>•</span>
                            <span>Metode: {inv.paymentMethod || 'Transfer Bank Manual'}</span>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:text-right">
                          <div>
                            <span className="font-mono text-xs text-neutral-muted block">Jumlah</span>
                            <span className="font-heading font-extrabold text-lg text-navy">
                              Rp {(inv.amount || 0).toLocaleString('id-ID')}
                            </span>
                          </div>

                          {inv.status !== 'Lunas' ? (
                            <div className="bg-amber-50/80 border border-amber-200/80 rounded-lg p-2.5 text-left text-xs font-mono text-amber-900">
                              <div className="font-bold text-[11px] flex items-center gap-1 text-amber-800">
                                <span className="material-symbols-outlined text-sm">account_balance</span>
                                <span>Transfer: BCA 8820-192-888</span>
                              </div>
                              <span className="text-[10px] text-amber-700 block mt-0.5">
                                a.n PT SMART TECH REKAYASA DIGITAL
                              </span>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                              <span className="material-symbols-outlined text-sm">check_circle</span>
                              <span>Lunas</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab: Feedback */}
            {activeTab === 'feedback' && (
              <div className="bg-white rounded-2xl border border-neutral-border p-6 shadow-xs space-y-4">
                <h3 className="font-heading font-bold text-lg text-navy">
                  Catat Revisi / Masukan untuk Tim Smart Tech
                </h3>
                {isImpersonation && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>
                      Anda sedang berada di mode <strong>View as Client</strong>. Pengiriman revisi atas nama klien diblokir untuk menjaga integritas audit.
                    </span>
                  </div>
                )}

                <form onSubmit={handleSendFeedback} className="space-y-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      Judul / Topik Revisi *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={isImpersonation}
                      value={feedbackTitle}
                      onChange={(e) => setFeedbackTitle(e.target.value)}
                      placeholder="Contoh: Perubahan warna tombol CTA & copy formulir registrasi"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border bg-white text-sm text-navy focus:outline-none focus:border-blue disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      Detail Masukan &amp; Lampiran Link
                    </label>
                    <textarea
                      rows={4}
                      disabled={isImpersonation}
                      value={feedbackDesc}
                      onChange={(e) => setFeedbackDesc(e.target.value)}
                      placeholder="Jelaskan secara spesifik halaman dan komponen yang membutuhkan penyesuaian..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border bg-white text-sm text-navy focus:outline-none focus:border-blue disabled:bg-slate-50"
                    ></textarea>
                  </div>

                  <button
                    type="submit"
                    disabled={feedbackSending || isImpersonation}
                    className="bg-blue hover:bg-blue-hover text-white font-semibold text-xs px-5 py-2.5 rounded-lg shadow-xs transition-all cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-sm">
                      {feedbackSending ? 'progress_activity' : 'send'}
                    </span>
                    <span>
                      {isImpersonation
                        ? 'Terkunci pada Mode View as Client'
                        : feedbackSending
                        ? 'Mengirim Masukan...'
                        : 'Kirim Masukan Revisi'}
                    </span>
                  </button>
                </form>
              </div>
            )}

            {/* Tab: Support Center */}
            {activeTab === 'support' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-border p-6 shadow-xs space-y-4">
                  <h3 className="font-heading font-bold text-lg text-navy">
                    Riwayat Tiket Bantuan Anda ({supportTickets.length})
                  </h3>
                  {supportTickets.length === 0 ? (
                    <p className="text-xs text-neutral-muted py-6 text-center">
                      Belum ada tiket bantuan yang tercatat untuk akun Anda.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {supportTickets.map((t) => (
                        <div key={t.id} className="p-4 rounded-xl border border-neutral-border bg-ice space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-blue">{t.ticketNumber}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-medium">
                                {t.category}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#2F70F2] text-white text-[11px] font-semibold">
                                {t.status}
                              </span>
                            </div>
                          </div>
                          <p className="font-heading font-bold text-sm text-navy">{t.subject}</p>
                          <p className="text-xs text-slate-600">{t.description}</p>
                          {Array.isArray(t.messages) && t.messages.length > 1 && (
                            <div className="pt-2 border-t border-slate-200 space-y-1.5">
                              {t.messages.slice(-3).map((m) => (
                                <div key={m.id} className="text-[11px] bg-white rounded-lg p-2 border border-slate-200">
                                  <span className="font-semibold text-navy">{m.senderName}: </span>
                                  <span className="text-slate-700">{m.message}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-border p-6 shadow-xs space-y-4">
                  <h3 className="font-heading font-bold text-base text-navy">
                    Buat Tiket Support Baru
                  </h3>
                  {isImpersonation && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        Pembuatan tiket atas nama klien diblokir selama mode View as Client.
                      </span>
                    </div>
                  )}
                  <form onSubmit={handleCreateSupportTicket} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Kategori</label>
                      <select
                        value={ticketCategory}
                        disabled={isImpersonation}
                        onChange={(e) => setTicketCategory(e.target.value as SupportTicketCategory)}
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-neutral-border text-xs bg-white disabled:bg-slate-50"
                      >
                        <option value="Technical Support">Technical Support</option>
                        <option value="Project Revision">Project Revision</option>
                        <option value="Billing & Payment">Billing &amp; Payment</option>
                        <option value="General Inquiry">General Inquiry</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Subjek *</label>
                      <input
                        type="text"
                        required
                        disabled={isImpersonation}
                        value={ticketSubject}
                        onChange={(e) => setTicketSubject(e.target.value)}
                        placeholder="Ringkasan kendala atau permintaan"
                        className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-neutral-border text-xs bg-white disabled:bg-slate-50"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Deskripsi * (min. 10 karakter)</label>
                      <textarea
                        rows={3}
                        required
                        disabled={isImpersonation}
                        value={ticketDescription}
                        onChange={(e) => setTicketDescription(e.target.value)}
                        placeholder="Jelaskan detail kendala atau pertanyaan Anda..."
                        className="w-full px-3 py-2 rounded-lg border border-neutral-border text-xs bg-white disabled:bg-slate-50"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={ticketSending || isImpersonation}
                      className="w-full min-h-[42px] bg-[#172554] hover:bg-[#1E3A8A] text-white font-semibold text-xs rounded-lg cursor-pointer disabled:opacity-60"
                    >
                      {isImpersonation
                        ? 'Terkunci (View Mode)'
                        : ticketSending
                        ? 'Mengirim...'
                        : 'Kirim Tiket Support'}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="bg-white rounded-2xl border border-neutral-border p-12 text-center text-neutral-muted">
            {loading ? 'Memuat data proyek...' : 'Tidak ada proyek aktif yang ditemukan untuk akun klien ini.'}
          </div>
        )}
      </main>
    </div>
  );
};
