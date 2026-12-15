import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, ExternalLink, RefreshCw, Search } from 'lucide-react';
import type { AdminNotification } from '../../types';
import { adminFetch, type AdminUserInfo } from '../../lib/adminAuthClient';

interface NotificationCenterViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
  onNotificationsUpdated?: () => void;
}

export const NotificationCenterView: React.FC<NotificationCenterViewProps> = ({
  onNavigate,
  onToast,
  onNotificationsUpdated,
}) => {
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'critical' | 'high' | 'normal'>('all');
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');
  const [search, setSearch] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/command/notifications');
      const json = await res.json();
      if (res.ok && json.success && Array.isArray(json.data)) {
        setNotifications(json.data);
      } else {
        onToast('Gagal Memuat Notifikasi', json.error || 'Tidak dapat memuat daftar notifikasi.', 'error');
      }
    } catch {
      onToast('Error Jaringan', 'Koneksi gagal saat memuat Notification Center.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notifications.filter((n) => {
      const p = n.priority || 'normal';
      if (priorityFilter !== 'all' && p !== priorityFilter) return false;
      if (readFilter === 'unread' && n.read) return false;
      if (readFilter === 'read' && !n.read) return false;
      if (q) {
        const hay = `${n.title} ${n.message} ${n.type} ${n.leadName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notifications, priorityFilter, readFilter, search]);

  const handleMarkRead = async (notif: AdminNotification, navigateAfter = false) => {
    try {
      if (!notif.read) {
        await adminFetch('/api/admin/notifications/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: notif.id }),
        });
        setNotifications((prev) =>
          prev.map((item) => (item.id === notif.id ? { ...item, read: true } : item))
        );
        onNotificationsUpdated?.();
      }
    } catch {
      // non-blocking
    }
    if (navigateAfter) {
      if (notif.linkUrl) {
        onNavigate(notif.linkUrl);
      } else if (notif.leadId) {
        onNavigate(`/admin/leads/${notif.leadId}`);
      }
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const res = await adminFetch('/api/admin/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        onNotificationsUpdated?.();
        onToast('Semua Dibaca', 'Seluruh notifikasi telah ditandai sudah dibaca.');
      }
    } catch {
      onToast('Error', 'Gagal menandai notifikasi.', 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  const priorityPill = (priority?: string) => {
    if (priority === 'critical') return 'bg-rose-100 text-rose-800 border-rose-200';
    if (priority === 'high') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-blue-50 text-[#2F70F2] border-blue-200';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <Bell className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>Notification &amp; Alert Center</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Peringatan otomatis leads baru, proyek terlambat, invoice jatuh tempo, tiket prioritas tinggi, dan kegagalan sistem.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchNotifications}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={markingAll || unreadCount === 0}
            onClick={handleMarkAllRead}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4" aria-hidden="true" />
            <span>Tandai Semua Dibaca ({unreadCount})</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul peringatan, tipe, atau deskripsi..."
            className="w-full min-h-[40px] pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[#2F70F2]"
          />
        </div>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as any)}
          aria-label="Filter prioritas"
          className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="all">Semua Prioritas</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="normal">Normal</option>
        </select>

        <select
          value={readFilter}
          onChange={(e) => setReadFilter(e.target.value as any)}
          aria-label="Filter status baca"
          className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
        >
          <option value="all">Semua ({notifications.length})</option>
          <option value="unread">Belum Dibaca ({unreadCount})</option>
          <option value="read">Sudah Dibaca ({notifications.length - unreadCount})</option>
        </select>
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-12 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2F70F2]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-500">
            Tidak ada notifikasi pada filter ini.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((n) => {
              const targetUrl = n.linkUrl || (n.leadId ? `/admin/leads/${n.leadId}` : '');
              return (
                <div
                  key={n.id}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    !n.read ? 'bg-[#F0F7FF]/60' : 'bg-white'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.read && (
                        <span className="w-2 h-2 rounded-full bg-[#2F70F2]" aria-label="Belum dibaca" />
                      )}
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${priorityPill(
                          n.priority
                        )}`}
                      >
                        {n.priority || 'normal'}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        {n.type}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {new Date(n.createdAt).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <h3 className="font-heading font-bold text-sm text-[#171E24]">{n.title}</h3>
                    <p className="text-xs text-slate-600">{n.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n, false)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                    {targetUrl && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n, true)}
                        className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#172554] hover:bg-[#1e3a8a] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>Tindak Lanjuti</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
