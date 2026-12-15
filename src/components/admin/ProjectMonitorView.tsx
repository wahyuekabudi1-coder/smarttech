import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FolderKanban, RefreshCw, Search } from 'lucide-react';
import type { Project } from '../../types';
import { adminFetch, hasAdminPermission, type AdminUserInfo } from '../../lib/adminAuthClient';

interface CommandProjectItem extends Project {
  title: string;
  stage: NonNullable<Project['stage']>;
  calculatedProgress: number;
  completedTasks: number;
  totalTasks: number;
  completedMilestones: number;
  totalMilestones: number;
  isOverdue: boolean;
  isStale: boolean;
  daysSinceUpdate: number;
}

interface ProjectMonitorViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const STAGES: Array<NonNullable<Project['stage']>> = [
  'Planning',
  'Design',
  'Development',
  'Testing',
  'Review',
  'Deployment',
  'Completed',
];

export const ProjectMonitorView: React.FC<ProjectMonitorViewProps> = ({
  adminUser,
  onNavigate,
  onToast,
}) => {
  const [projects, setProjects] = useState<CommandProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [alertFilter, setAlertFilter] = useState<'all' | 'overdue' | 'stale'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const canManageProjects = hasAdminPermission(adminUser, 'projects.manage');

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/command/projects');
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data)) {
        setProjects(data.data);
      } else {
        onToast('Gagal Memuat Monitor Proyek', data.error || 'Tidak dapat memuat daftar proyek.', 'error');
      }
    } catch {
      onToast('Error Jaringan', 'Koneksi ke server gagal saat memuat Project Monitor.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleStageChange = async (projectId: string, nextStage: NonNullable<Project['stage']>) => {
    if (!canManageProjects || updatingId) return;
    setUpdatingId(projectId);
    try {
      const res = await adminFetch(`/api/command/projects/${encodeURIComponent(projectId)}/stage`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: nextStage }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast('Stage Diperbarui', `Stage proyek diperbarui menjadi ${nextStage}.`);
        await fetchProjects();
      } else {
        onToast('Gagal Mengubah Stage', json.error || 'Stage tidak dapat diperbarui.', 'error');
      }
    } catch {
      onToast('Error', 'Gagal menghubungi server untuk memperbarui stage.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const stats = useMemo(() => {
    const total = projects.length;
    const completed = projects.filter((p) => p.stage === 'Completed').length;
    const active = total - completed;
    const overdue = projects.filter((p) => p.isOverdue).length;
    const stale = projects.filter((p) => p.isStale).length;
    return { total, active, completed, overdue, stale };
  }, [projects]);

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of STAGES) map[s] = 0;
    for (const p of projects) {
      map[p.stage] = (map[p.stage] || 0) + 1;
    }
    return map;
  }, [projects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (stageFilter !== 'all' && p.stage !== stageFilter) return false;
      if (alertFilter === 'overdue' && !p.isOverdue) return false;
      if (alertFilter === 'stale' && !p.isStale) return false;
      if (q) {
        const hay = `${p.id} ${p.title || p.name || ''} ${p.clientName || ''} ${p.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, search, stageFilter, alertFilter]);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>Global Project Monitor</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Pipeline progres proyek lintas stage, perhitungan task/milestone riil, serta deteksi keterlambatan &amp; proyek stagnan (&gt;7 hari).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchProjects}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/projects')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer"
          >
            Kelola Daftar Proyek
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">Total Proyek</span>
          <span className="font-heading font-extrabold text-2xl text-[#171E24] tabular-nums">{stats.total}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">Proyek Berjalan</span>
          <span className="font-heading font-extrabold text-2xl text-[#2F70F2] tabular-nums">{stats.active}</span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">Proyek Selesai</span>
          <span className="font-heading font-extrabold text-2xl text-emerald-600 tabular-nums">{stats.completed}</span>
        </div>
        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'overdue' ? 'all' : 'overdue')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            alertFilter === 'overdue' ? 'bg-rose-50 border-rose-300' : 'bg-white border-slate-200 hover:border-rose-200'
          }`}
        >
          <span className="text-[11px] font-semibold text-rose-700 block">Terlambat (Overdue)</span>
          <span className="font-heading font-extrabold text-2xl text-rose-600 tabular-nums">{stats.overdue}</span>
        </button>
        <button
          type="button"
          onClick={() => setAlertFilter(alertFilter === 'stale' ? 'all' : 'stale')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            alertFilter === 'stale' ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200 hover:border-amber-200'
          }`}
        >
          <span className="text-[11px] font-semibold text-amber-700 block">Tidak Diperbarui &gt;7h</span>
          <span className="font-heading font-extrabold text-2xl text-amber-600 tabular-nums">{stats.stale}</span>
        </button>
      </div>

      {/* 7-Stage Pipeline Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-500">
            Pipeline Tahapan Proyek
          </h2>
          {stageFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
            >
              Tampilkan Semua Stage
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {STAGES.map((stage) => {
            const isSelected = stageFilter === stage;
            return (
              <button
                key={stage}
                type="button"
                onClick={() => setStageFilter(isSelected ? 'all' : stage)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#2F70F2] border-[#2F70F2] text-white'
                    : 'bg-[#F0F7FF] border-slate-200 text-[#171E24] hover:border-[#2F70F2]'
                }`}
              >
                <span className={`text-[11px] font-semibold block truncate ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                  {stage}
                </span>
                <span className="font-heading font-extrabold text-lg tabular-nums">
                  {stageCounts[stage] || 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari proyek, ID, klien, atau kategori..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter stage proyek"
            className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:border-[#2F70F2]"
          >
            <option value="all">Semua Stage ({projects.length})</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s} ({stageCounts[s] || 0})
              </option>
            ))}
          </select>
          <select
            value={alertFilter}
            onChange={(e) => setAlertFilter(e.target.value as 'all' | 'overdue' | 'stale')}
            aria-label="Filter peringatan proyek"
            className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white outline-none focus:border-[#2F70F2]"
          >
            <option value="all">Semua Kondisi</option>
            <option value="overdue">Hanya Overdue ({stats.overdue})</option>
            <option value="stale">Tidak Diperbarui &gt;7 Hari ({stats.stale})</option>
          </select>
        </div>
      </div>

      {/* Projects List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2F70F2]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <p className="font-heading font-bold text-sm text-[#171E24]">Tidak ada proyek yang sesuai filter</p>
          <p className="text-xs text-slate-500">Ubah kata kunci pencarian atau reset filter untuk melihat seluruh proyek.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <div
              key={p.id}
              className={`bg-white rounded-2xl border p-4 sm:p-5 transition-colors ${
                p.isOverdue
                  ? 'border-rose-200 bg-rose-50/20'
                  : p.isStale
                    ? 'border-amber-200 bg-amber-50/20'
                    : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#2F70F2] bg-[#F0F7FF] px-2 py-0.5 rounded-md border border-blue-100">
                      {p.id}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {p.category || 'Custom System'}
                    </span>
                    {p.isOverdue && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800">
                        <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                        OVERDUE ({p.deadline})
                      </span>
                    )}
                    {p.isStale && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        Stagnan {p.daysSinceUpdate} hari
                      </span>
                    )}
                    {p.stage === 'Completed' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                        Selesai
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className="font-heading font-bold text-base text-[#171E24] truncate">
                      {p.title || p.name}
                    </h3>
                    <span className="text-xs text-slate-500">Klien: <strong className="text-slate-700">{p.clientName}</strong></span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>
                      Tasks: <strong className="text-[#171E24] tabular-nums">{p.completedTasks}/{p.totalTasks}</strong>
                    </span>
                    <span>
                      Milestones: <strong className="text-[#171E24] tabular-nums">{p.completedMilestones}/{p.totalMilestones}</strong>
                    </span>
                    <span>
                      Deadline: <strong className="text-[#171E24] font-mono">{p.deadline || '-'}</strong>
                    </span>
                    <span>
                      Update terakhir: <strong className="text-[#171E24]">{p.daysSinceUpdate}h lalu</strong>
                    </span>
                  </div>
                </div>

                {/* Progress + Stage Control + Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
                  <div className="w-full sm:w-44 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">Progress Riil</span>
                      <span className="font-mono font-bold text-[#171E24] tabular-nums">{p.calculatedProgress}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          p.isOverdue ? 'bg-rose-500' : p.stage === 'Completed' ? 'bg-emerald-500' : 'bg-[#2F70F2]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, p.calculatedProgress))}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={p.stage}
                      disabled={!canManageProjects || updatingId === p.id}
                      onChange={(e) =>
                        handleStageChange(p.id, e.target.value as NonNullable<Project['stage']>)
                      }
                      aria-label={`Ubah stage ${p.title || p.name}`}
                      className="min-h-[38px] px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white text-[#171E24] outline-none focus:border-[#2F70F2] disabled:opacity-60"
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => onNavigate(`/admin/projects/${p.id}`)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                    >
                      Detail
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
