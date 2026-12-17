import React, { useEffect, useState } from 'react';
import { Activity, Eye, RefreshCw, Search, ShieldOff } from 'lucide-react';
import type { ActivityLog } from '../../types';
import { adminFetch, isSuperAdminUser, type AdminUserInfo } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

interface EnrichedActivityLog extends ActivityLog {
  userRole?: string;
}

interface ActiveImpersonationSession {
  id: string;
  superAdminEmail: string;
  superAdminName: string;
  clientId: string;
  clientName: string;
  clientCompany?: string;
  startedAt: string;
  expiresAt: string;
  activitiesCount: number;
}

interface ActivityMonitorViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const MODULES = [
  'all',
  'Auth',
  'Lead',
  'Client',
  'Project',
  'Support',
  'Finance',
  'Invoice',
  'Demo',
  'Portal',
  'Impersonation',
  'RBAC',
  'Command',
  'Settings',
  'System',
];

const ROLES = [
  'all',
  'SUPER_ADMIN',
  'ADMIN',
  'SALES',
  'PROJECT_MANAGER',
  'DEVELOPER',
  'SUPPORT',
  'FINANCE',
  'CLIENT',
  'SYSTEM',
];

export const ActivityMonitorView: React.FC<ActivityMonitorViewProps> = ({
  adminUser,
  onNavigate,
  onToast,
}) => {
  const { bi, formatDate, translateRole } = useLanguage();
  const [activities, setActivities] = useState<EnrichedActivityLog[]>([]);
  const [activeImpersonations, setActiveImpersonations] = useState<ActiveImpersonationSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const [moduleFilter, setModuleFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [userFilter, setUserFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');

  const isSuperAdmin = isSuperAdminUser(adminUser);

  const fetchActivities = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (moduleFilter !== 'all') params.set('module', moduleFilter);
      if (roleFilter !== 'all') params.set('role', roleFilter);
      if (userFilter.trim()) params.set('user', userFilter.trim());
      if (actionFilter.trim()) params.set('action', actionFilter.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (search.trim()) params.set('search', search.trim());

      const res = await adminFetch(`/api/command/activities?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setActivities(Array.isArray(json.data.activities) ? json.data.activities : []);
        setActiveImpersonations(
          Array.isArray(json.data.activeImpersonations) ? json.data.activeImpersonations : []
        );
      } else {
        onToast(
          bi('Gagal Memuat Aktivitas', 'Failed to Load Activities'),
          json.error || bi('Tidak dapat memuat log aktivitas.', 'Unable to load activity logs.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan Jaringan', 'Network Error'),
        bi(
          'Koneksi gagal saat memuat Monitor Aktivitas Global.',
          'Connection failed while loading Global Activity Monitor.'
        ),
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, [moduleFilter, roleFilter, dateFrom, dateTo]);

  const handleRevokeImpersonation = async (impId: string) => {
    if (!isSuperAdmin || revokingId) return;
    setRevokingId(impId);
    try {
      const res = await adminFetch(`/api/command/impersonation/${encodeURIComponent(impId)}/revoke`, {
        method: 'POST',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast(
          bi('Sesi Dihentikan', 'Session Revoked'),
          json.message ||
            bi(
              `Sesi Lihat sebagai Klien ${impId} berhasil dihentikan.`,
              `View as Client session ${impId} has been revoked.`
            )
        );
        await fetchActivities();
      } else {
        onToast(
          bi('Gagal Menghentikan Sesi', 'Failed to Revoke Session'),
          json.error || bi('Tidak dapat menghentikan sesi.', 'Unable to revoke session.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan', 'Error'),
        bi('Koneksi gagal saat menghentikan sesi.', 'Connection failed while revoking session.'),
        'error'
      );
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <Activity className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>{bi('Monitor Aktivitas Global', 'Global Activity Monitor')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Pantau aktivitas lintas peran (Super Admin, Staf, Portal Klien, Sistem) dan sesi Lihat sebagai Klien yang sedang berjalan.',
              'Monitor cross-role activity (Super Admin, Staff, Client Portal, System) and active View as Client sessions.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={fetchActivities}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bi('Muat Ulang', 'Refresh')}</span>
        </button>
      </div>

      {/* Live View as Client Monitor */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading font-bold text-sm text-[#171E24] flex items-center gap-2">
            <Eye className="w-4 h-4 text-[#2F70F2]" aria-hidden="true" />
            <span>
              {bi(
                `Sesi Lihat sebagai Klien Aktif (${activeImpersonations.length})`,
                `Active View as Client Sessions (${activeImpersonations.length})`
              )}
            </span>
          </h2>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin/audit-logs')}
              className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
            >
              {bi('Lihat Riwayat Lengkap di Log Audit', 'View Full History in Audit Logs')}
            </button>
          )}
        </div>

        {activeImpersonations.length === 0 ? (
          <p className="text-xs text-slate-500">
            {bi(
              'Tidak ada sesi Lihat sebagai Klien yang sedang aktif saat ini.',
              'There are currently no active View as Client sessions.'
            )}
          </p>
        ) : (
          <div className="space-y-2">
            {activeImpersonations.map((s) => (
              <div
                key={s.id}
                className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-[#171E24]">
                    {s.superAdminName} ({s.superAdminEmail}) → {s.clientCompany || s.clientName}
                  </div>
                  <div className="text-slate-600 font-mono text-[11px]">
                    ID: {s.id} · {bi('Mulai', 'Started')}: {formatDate(s.startedAt, true)} ·{' '}
                    {bi('Kedaluwarsa', 'Expires')}: {formatDate(s.expiresAt, true)} ·{' '}
                    {s.activitiesCount} {bi('aksi tercatat', 'actions logged')}
                  </div>
                </div>
                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={revokingId === s.id}
                    onClick={() => handleRevokeImpersonation(s.id)}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {revokingId === s.id
                        ? bi('Menghentikan...', 'Revoking...')
                        : bi('Hentikan Sesi', 'Revoke Session')}
                    </span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchActivities();
        }}
        className="bg-white p-4 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
      >
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={bi(
              'Cari detail aktivitas, pengguna, atau aksi...',
              'Search activity details, user, or action...'
            )}
            className="w-full min-h-[38px] pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
          />
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          aria-label={bi('Filter modul', 'Filter by module')}
          className="min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
        >
          {MODULES.map((m) => (
            <option key={m} value={m}>
              {m === 'all' ? bi('Semua Modul', 'All Modules') : m}
            </option>
          ))}
        </select>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label={bi('Filter peran', 'Filter by role')}
          className="min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r === 'all' ? bi('Semua Peran', 'All Roles') : translateRole(r)}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label={bi('Dari tanggal', 'Date from')}
          className="min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
        />
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            aria-label={bi('Sampai tanggal', 'Date to')}
            className="flex-1 min-h-[38px] px-2.5 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
          />
          <button
            type="submit"
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
          >
            {bi('Terapkan', 'Apply')}
          </button>
        </div>
        <input
          type="text"
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          placeholder={bi('Filter nama / email pelaku...', 'Filter by actor name / email...')}
          className="sm:col-span-3 min-h-[36px] px-3 py-1.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
        />
        <input
          type="text"
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          placeholder={bi(
            'Filter jenis aksi (misal: Login, Update Stage, Take Over)...',
            'Filter by action type (e.g., Login, Update Stage, Take Over)...'
          )}
          className="sm:col-span-3 min-h-[36px] px-3 py-1.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
        />
      </form>

      {/* Activity Feed */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-heading font-bold text-xs uppercase tracking-wider text-slate-500">
            {bi(
              `Linimasa Aktivitas Perusahaan (${activities.length})`,
              `Company Activity Timeline (${activities.length})`
            )}
          </h2>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2F70F2]" />
          </div>
        ) : activities.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {bi(
              'Tidak ada aktivitas yang cocok dengan kriteria filter.',
              'No activities match the selected filter criteria.'
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {activities.map((a) => (
              <div
                key={a.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/70"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#F0F7FF] text-[#2F70F2] border border-blue-100">
                      {a.module}
                    </span>
                    {a.userRole && (
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {translateRole(a.userRole)}
                      </span>
                    )}
                    <span className="font-bold text-[#171E24]">{a.action}</span>
                  </div>
                  <p className="text-slate-600">{a.details}</p>
                </div>
                <div className="sm:text-right shrink-0">
                  <span className="block font-semibold text-[#171E24]">{a.user}</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {formatDate(a.timestamp, true)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
