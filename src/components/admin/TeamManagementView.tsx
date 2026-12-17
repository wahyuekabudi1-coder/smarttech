import React, { useEffect, useState } from 'react';
import { Briefcase, CheckCircle2, RefreshCw, Users } from 'lucide-react';
import type { MarketingAccountPublic, StaffRole, StaffUserPublic } from '../../types';
import { adminFetch, isSuperAdminUser, type AdminUserInfo } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

interface TeamWorkloadMember {
  name: string;
  email: string;
  role: StaffRole | 'MARKETING';
  assignedProjects: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  totalTasks: number;
  projectUpdatesCount: number;
  assignedTickets: number;
  resolvedTickets: number;
  assignedLeads: number;
}

interface StudioMember {
  id?: string;
  name: string;
  role?: string;
  email?: string;
}

interface TeamManagementViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const TeamManagementView: React.FC<TeamManagementViewProps> = ({
  adminUser,
  onNavigate,
  onToast,
}) => {
  const { bi, translateStatus, translateRole } = useLanguage();
  const [staffUsers, setStaffUsers] = useState<StaffUserPublic[]>([]);
  const [studioMembers, setStudioMembers] = useState<StudioMember[]>([]);
  const [marketingAccounts, setMarketingAccounts] = useState<MarketingAccountPublic[]>([]);
  const [workload, setWorkload] = useState<TeamWorkloadMember[]>([]);
  const [loading, setLoading] = useState(true);

  const isSuperAdmin = isSuperAdminUser(adminUser);

  const fetchTeam = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/command/team');
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setStaffUsers(Array.isArray(json.data.staffUsers) ? json.data.staffUsers : []);
        setStudioMembers(Array.isArray(json.data.studioMembers) ? json.data.studioMembers : []);
        setMarketingAccounts(Array.isArray(json.data.marketingAccounts) ? json.data.marketingAccounts : []);
        setWorkload(Array.isArray(json.data.workload) ? json.data.workload : []);
      } else {
        onToast(
          bi('Gagal Memuat Tim', 'Failed to Load Team'),
          json.error || bi('Tidak dapat memuat data tim.', 'Unable to load team data.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan Jaringan', 'Network Error'),
        bi('Koneksi gagal saat memuat Manajemen Tim.', 'Connection failed while loading Team Management.'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeam();
  }, []);

  const totalPendingTasks = workload.reduce((sum, m) => sum + (m.pendingTasks || 0), 0);
  const totalOverdueTasks = workload.reduce((sum, m) => sum + (m.overdueTasks || 0), 0);
  const totalCompletedTasks = workload.reduce((sum, m) => sum + (m.completedTasks || 0), 0);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <Users className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>{bi('Kinerja & Beban Kerja Tim', 'Team Performance & Workload')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Pantau kapasitas staf internal, proyek yang ditangani, tugas tertunda, tiket bantuan, dan jaringan pemasaran rujukan.',
              'Monitor internal staff capacity, assigned projects, pending tasks, support tickets, and referral marketing partners.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchTeam}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{bi('Muat Ulang', 'Refresh')}</span>
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => onNavigate('/admin/users-roles')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer"
            >
              {bi('Kelola Akun Staf & Peran', 'Manage Staff Accounts & Roles')}
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Akun Staf Terdaftar', 'Registered Staff Accounts')}
          </span>
          <span className="font-heading font-extrabold text-2xl text-[#171E24] tabular-nums">
            {staffUsers.length}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Tugas Selesai', 'Completed Tasks')}
          </span>
          <span className="font-heading font-extrabold text-2xl text-emerald-600 tabular-nums">
            {totalCompletedTasks}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <span className="text-[11px] font-semibold text-slate-500 block">
            {bi('Tugas Tertunda', 'Pending Tasks')}
          </span>
          <span className="font-heading font-extrabold text-2xl text-[#2F70F2] tabular-nums">
            {totalPendingTasks}
          </span>
        </div>
        <div className="bg-white p-4 rounded-xl border border-rose-200">
          <span className="text-[11px] font-semibold text-rose-700 block">
            {bi('Melewati Tenggat', 'Overdue Tasks')}
          </span>
          <span className="font-heading font-extrabold text-2xl text-rose-600 tabular-nums">
            {totalOverdueTasks}
          </span>
        </div>
      </div>

      {/* Team Workload Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-heading font-bold text-sm text-[#171E24]">
            {bi('Matriks Beban Kerja & Produktivitas Staf', 'Staff Workload & Productivity Matrix')} ({workload.length})
          </h2>
        </div>

        {loading ? (
          <div className="p-12 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2F70F2]" />
          </div>
        ) : workload.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {bi('Belum ada aktivitas beban kerja staf yang tercatat.', 'No staff workload activity recorded yet.')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F0F7FF] text-slate-600 border-b border-slate-200">
                  <th className="py-3 px-4 font-bold">{bi('Anggota Tim', 'Team Member')}</th>
                  <th className="py-3 px-4 font-bold">{bi('Peran', 'Role')}</th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Proyek', 'Projects')}</th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Tugas Selesai', 'Completed')}</th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Tertunda', 'Pending')}</th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Terlambat', 'Overdue')}</th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Pembaruan Proyek', 'Project Updates')}</th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Tiket Bantuan', 'Support Tickets')}</th>
                  <th className="py-3 px-4 font-bold text-right">{bi('Prospek CRM', 'CRM Leads')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workload.map((m, idx) => (
                  <tr key={`${m.email || m.name}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#171E24]">{m.name}</div>
                      {m.email && <div className="text-[11px] text-slate-400">{m.email}</div>}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {translateRole(m.role)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {m.assignedProjects}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                      {m.completedTasks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#2F70F2] font-semibold">
                      {m.pendingTasks}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">
                      <span className={m.overdueTasks > 0 ? 'text-rose-600' : 'text-slate-400'}>
                        {m.overdueTasks}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {m.projectUpdatesCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {m.assignedTickets} ({bi(`${m.resolvedTickets} selesai`, `${m.resolvedTickets} resolved`)})
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      {m.assignedLeads}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Studio & Marketing Partners */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-[#171E24] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#2F70F2]" aria-hidden="true" />
              <span>{bi('Tim Studio Operasional', 'Operational Studio Team')} ({studioMembers.length})</span>
            </h2>
          </div>
          {studioMembers.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('Belum ada data anggota studio pada konfigurasi.', 'No studio team members configured yet.')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {studioMembers.map((sm, idx) => (
                <div key={sm.id || idx} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#171E24]">{sm.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {sm.role || bi('Rekayasa / Operasional', 'Engineering / Operations')}
                    </p>
                  </div>
                  {sm.email && <span className="font-mono text-[11px] text-slate-400">{sm.email}</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm text-[#171E24] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
              <span>{bi('Mitra Pemasaran & Rujukan', 'Marketing & Referral Partners')} ({marketingAccounts.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/admin/marketing')}
              className="text-xs font-semibold text-[#2F70F2] hover:underline cursor-pointer"
            >
              {bi('Kelola Pemasaran', 'Manage Marketing')}
            </button>
          </div>
          {marketingAccounts.length === 0 ? (
            <p className="text-xs text-slate-500">
              {bi('Belum ada akun pemasaran rujukan yang terdaftar.', 'No referral marketing accounts registered yet.')}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {marketingAccounts.map((mk) => (
                <div key={mk.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#171E24]">{mk.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {bi('Kode:', 'Code:')} {mk.referralCode} · {mk.email}
                    </p>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      mk.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {translateStatus(mk.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
