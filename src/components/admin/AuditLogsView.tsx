import React, { useEffect, useState } from 'react';
import { Eye, FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import type { ActivityLog, ImpersonationSessionRecord } from '../../types';
import { adminFetch, type AdminUserInfo } from '../../lib/adminAuthClient';

type SafeImpersonationHistory = Omit<ImpersonationSessionRecord, 'tokenHash'>;

interface AuditLogsViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate?: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ onToast }) => {
  const [activeTab, setActiveTab] = useState<'impersonation' | 'system'>('impersonation');
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [impersonationHistory, setImpersonationHistory] = useState<SafeImpersonationHistory[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expandedImpId, setExpandedImpId] = useState<string | null>(null);

  const fetchAudit = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/command/audit-logs');
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setActivityLogs(Array.isArray(json.data.activityLogs) ? json.data.activityLogs : []);
        setImpersonationHistory(
          Array.isArray(json.data.impersonationHistory) ? json.data.impersonationHistory : []
        );
        setActiveCount(Number(json.data.impersonationSessions) || 0);
      } else {
        onToast('Gagal Memuat Audit Logs', json.error || 'Tidak dapat memuat audit log.', 'error');
      }
    } catch {
      onToast('Error Jaringan', 'Koneksi gagal saat memuat Audit Logs.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAudit();
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <FileText className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>Audit Logs &amp; Security Trail</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Rekam jejak tak terbantahkan atas sesi View as Client, perubahan RBAC, login, dan aktivitas penting sistem.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchAudit}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('impersonation')}
          className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'impersonation'
              ? 'bg-[#2F70F2] text-white'
              : 'text-slate-600 hover:text-[#171E24]'
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Audit View as Client ({impersonationHistory.length}) · Aktif: {activeCount}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('system')}
          className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'system'
              ? 'bg-[#2F70F2] text-white'
              : 'text-slate-600 hover:text-[#171E24]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Audit Aktivitas Sistem ({activityLogs.length})</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2F70F2]" />
        </div>
      ) : activeTab === 'impersonation' ? (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {impersonationHistory.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Belum ada riwayat sesi View as Client yang tercatat.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {impersonationHistory.map((s) => {
                const isExpanded = expandedImpId === s.id;
                const isActive = !s.endedAt && Date.parse(s.expiresAt) > Date.now();
                return (
                  <div key={s.id} className="p-4 sm:p-5 space-y-2.5 text-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#2F70F2]">{s.id}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              isActive
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isActive ? 'AKTIF' : s.endedReason || 'SELESAI'}
                          </span>
                        </div>
                        <p className="font-bold text-[#171E24]">
                          {s.superAdminName} ({s.superAdminEmail}) → {s.clientCompany || s.clientName} ({s.clientId})
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          Mulai: {new Date(s.startedAt).toLocaleString('id-ID')} · Selesai:{' '}
                          {s.endedAt ? new Date(s.endedAt).toLocaleString('id-ID') : 'Berjalan / Kedaluwarsa Otomatis'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedImpId(isExpanded ? null : s.id)}
                        className="min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] font-semibold text-[#171E24] self-start sm:self-center cursor-pointer"
                      >
                        {isExpanded
                          ? 'Tutup Rincian'
                          : `Lihat ${(s.activities || []).length} Log Aksi`}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 max-h-60 overflow-y-auto">
                        {(s.activities || []).length === 0 ? (
                          <p className="text-slate-500">Tidak ada aksi terperinci pada sesi ini.</p>
                        ) : (
                          s.activities.map((act) => (
                            <div
                              key={act.id}
                              className={`flex flex-wrap items-center justify-between gap-2 py-1 border-b border-slate-200/60 last:border-0 ${
                                act.blocked ? 'text-rose-700 font-semibold' : 'text-slate-700'
                              }`}
                            >
                              <span>
                                [{act.action}] {act.details || act.path || ''}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {new Date(act.timestamp).toLocaleString('id-ID')}
                              </span>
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
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {activityLogs.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Belum ada audit aktivitas sistem.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 mr-2">
                      {log.module}
                    </span>
                    <span className="font-bold text-[#171E24]">{log.action}</span>
                    <p className="text-slate-600 mt-0.5">{log.details}</p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <span className="block font-semibold text-[#171E24]">{log.user}</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {new Date(log.timestamp).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
