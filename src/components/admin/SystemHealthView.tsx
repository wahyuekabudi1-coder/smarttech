import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import type { SystemHealthReport } from '../../types';
import { adminFetch, hasAdminPermission, type AdminUserInfo } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';

interface SystemHealthViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate?: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const SystemHealthView: React.FC<SystemHealthViewProps> = ({
  adminUser,
  onToast,
}) => {
  const { bi, translateStatus, formatDate } = useLanguage();
  const [report, setReport] = useState<SystemHealthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const canResolve = hasAdminPermission(adminUser, 'settings.manage');

  const fetchHealth = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/command/system-health');
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setReport(json.data as SystemHealthReport);
      } else {
        onToast(
          bi('Gagal Memuat Kesehatan Sistem', 'Failed to Load System Health'),
          json.error || bi('Tidak dapat memuat status sistem.', 'Unable to load system status.'),
          'error'
        );
      }
    } catch {
      onToast(
        bi('Kesalahan Jaringan', 'Network Error'),
        bi('Koneksi server gagal saat memeriksa Kesehatan Sistem.', 'Server connection failed while checking System Health.'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const handleResolveIncident = async (id: string) => {
    if (!canResolve || resolvingId) return;
    setResolvingId(id);
    try {
      const res = await adminFetch(`/api/command/system-health/incidents/${encodeURIComponent(id)}/resolve`, {
        method: 'POST',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast(
          bi('Insiden Diselesaikan', 'Incident Resolved'),
          bi('Status insiden telah ditandai selesai.', 'Incident status has been marked as resolved.')
        );
        await fetchHealth();
      } else {
        onToast(
          bi('Gagal', 'Failed'),
          json.error || bi('Tidak dapat memperbarui status insiden.', 'Unable to update incident status.'),
          'error'
        );
      }
    } catch {
      onToast(bi('Terjadi Kesalahan', 'Error'), bi('Koneksi gagal.', 'Connection failed.'), 'error');
    } finally {
      setResolvingId(null);
    }
  };

  const formatUptime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return bi(`${h}j ${m}m ${s}d`, `${h}h ${m}m ${s}s`);
  };

  const overallBadge = (status?: SystemHealthReport['overallStatus']) => {
    if (status === 'healthy') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (status === 'degraded') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-rose-50 text-rose-800 border-rose-200';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <Server className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>{bi('Pemantauan Kesehatan Sistem', 'System Health Monitor')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {bi(
              'Diagnostik kesiapan API, koneksi basis data PostgreSQL, layanan email, penyimpanan, ArtoPay, dan insiden operasional.',
              'API readiness diagnostics, PostgreSQL database connectivity, email service, storage, ArtoPay, and operational incidents.'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={fetchHealth}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{bi('Periksa Ulang', 'Recheck')}</span>
        </button>
      </div>

      {loading && !report ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2F70F2]" />
        </div>
      ) : report ? (
        <>
          {/* Top Status Banner */}
          <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${overallBadge(report.overallStatus)}`}>
            <div className="flex items-center gap-3">
              {report.overallStatus === 'healthy' ? (
                <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-7 h-7 text-amber-600 shrink-0" aria-hidden="true" />
              )}
              <div>
                <h2 className="font-heading font-extrabold text-base uppercase tracking-wide">
                  {bi('Status Sistem:', 'System Status:')} {translateStatus(report.overallStatus)}
                </h2>
                <p className="text-xs opacity-90">
                  {bi('Terakhir diperiksa:', 'Last checked:')}{' '}
                  {formatDate(report.checkedAt, {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {bi('Insiden belum selesai:', 'Unresolved incidents:')}{' '}
                  <strong>{report.unresolvedIncidentsCount}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Core Infrastructure Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#171E24]">
                <Activity className="w-4 h-4 text-[#2F70F2]" aria-hidden="true" />
                <h3 className="font-heading font-bold text-sm">
                  {bi('Runtime API', 'API Runtime')}
                </h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between">
                  <span className="text-slate-500">{bi('Status', 'Status')}</span>
                  <span className="font-bold text-emerald-700 uppercase">{translateStatus(report.api.status)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-500">{bi('Waktu Aktif Server', 'Server Uptime')}</span>
                  <span className="font-mono font-semibold text-[#171E24]">{formatUptime(report.api.uptimeSeconds)}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-500">Node Runtime</span>
                  <span className="font-mono text-[#171E24]">{report.api.nodeVersion}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-500">{bi('Mode Deployment', 'Deployment Mode')}</span>
                  <span className="font-mono text-[#171E24]">{report.api.environment}</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <div className="flex items-center gap-2 text-[#171E24]">
                <Database className="w-4 h-4 text-[#2F70F2]" aria-hidden="true" />
                <h3 className="font-heading font-bold text-sm">
                  {bi('Koneksi Basis Data', 'Database Connection')}
                </h3>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex justify-between">
                  <span className="text-slate-500">{bi('Penyedia', 'Provider')}</span>
                  <span className="font-mono font-semibold text-[#171E24]">{report.database.provider}</span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-500">{bi('Status Koneksi', 'Connection Status')}</span>
                  <span className={`font-bold ${report.database.connected ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {report.database.connected ? bi('Terhubung', 'Connected') : bi('Terputus', 'Disconnected')}
                  </span>
                </div>
                <div className="py-2 flex justify-between">
                  <span className="text-slate-500">{bi('Latensi Ping', 'Ping Latency')}</span>
                  <span className="font-mono text-[#171E24]">
                    {report.database.latencyMs !== null ? `${report.database.latencyMs} ms` : 'N/A'}
                  </span>
                </div>
                {report.database.error && (
                  <div className="py-2 text-rose-700 font-medium">{report.database.error}</div>
                )}
              </div>
            </div>
          </div>

          {/* Service Readiness Matrix (No Secrets) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center gap-2 text-[#171E24]">
              <ShieldCheck className="w-4 h-4 text-[#2F70F2]" aria-hidden="true" />
              <h3 className="font-heading font-bold text-sm">
                {bi('Kesiapan Layanan Terintegrasi', 'Integrated Service Readiness')}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {[
                {
                  label: bi('Autentikasi Admin', 'Admin Authentication'),
                  ok: report.services.adminAuthConfigured,
                  value: report.services.adminAuthConfigured
                    ? bi('Terkonfigurasi', 'Configured')
                    : bi('Belum Siap', 'Not Configured'),
                },
                {
                  label: bi('Kunci Penandatanganan Sesi', 'Session Signing Secret'),
                  ok: report.services.sessionSigningReady,
                  value: report.services.sessionSigningReady
                    ? bi('Aktif (HttpOnly)', 'Active (HttpOnly)')
                    : bi('Cadangan / Peringatan', 'Fallback / Warning'),
                },
                {
                  label: bi('Layanan Email SMTP', 'Email SMTP Service'),
                  ok: report.services.emailSmtpConfigured,
                  value: report.services.emailSmtpConfigured
                    ? bi('SMTP Terkonfigurasi', 'SMTP Configured')
                    : bi('Mode Log Lokal', 'Local Log Mode'),
                },
                {
                  label: bi('Penyedia Penyimpanan Media', 'Media Storage Provider'),
                  ok: report.services.mediaStorageProvider !== 'serverless-unconfigured',
                  value: report.services.mediaStorageProvider,
                },
                {
                  label: bi('Gateway Pembayaran ArtoPay', 'ArtoPay Payment Gateway'),
                  ok: report.services.paymentGatewayConfigured || report.services.paymentGatewayMode === 'sandbox',
                  value: `${report.services.paymentGatewayMode.toUpperCase()} (${
                    report.services.paymentGatewayConfigured
                      ? bi('Kunci Terpasang', 'Key Installed')
                      : bi('Sandbox Bawaan', 'Default Sandbox')
                  })`,
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="p-3.5 rounded-xl bg-[#F0F7FF] border border-slate-200 flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-[#171E24]">{s.label}</span>
                  <span
                    className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                      s.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {s.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* System Incidents Log */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-heading font-bold text-sm text-[#171E24]">
                {bi('Catatan Insiden & Kegagalan Sistem', 'System Incident & Failure Log')} ({report.incidents.length})
              </h3>
            </div>
            {report.incidents.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {bi(
                  'Tidak ada insiden sistem yang tercatat. Seluruh modul berjalan normal.',
                  'No system incidents recorded. All modules are operating normally.'
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {report.incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            inc.severity === 'critical' || inc.severity === 'error'
                              ? 'bg-rose-100 text-rose-800'
                              : inc.severity === 'warning'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-50 text-[#2F70F2]'
                          }`}
                        >
                          {inc.severity}
                        </span>
                        <span className="font-semibold text-[#171E24]">{inc.service}</span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {formatDate(inc.createdAt, {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="font-medium text-slate-700">{inc.message}</p>
                      {inc.details && <p className="text-slate-500">{inc.details}</p>}
                    </div>
                    <div className="shrink-0">
                      {inc.resolved ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{bi('Selesai', 'Resolved')}</span>
                        </span>
                      ) : canResolve ? (
                        <button
                          type="button"
                          disabled={resolvingId === inc.id}
                          onClick={() => handleResolveIncident(inc.id)}
                          className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#2F70F2] text-white font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {resolvingId === inc.id
                            ? bi('Menyimpan...', 'Saving...')
                            : bi('Tandai Selesai', 'Mark Resolved')}
                        </button>
                      ) : (
                        <span className="text-amber-700 font-semibold">{bi('Terbuka', 'Open')}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
};
