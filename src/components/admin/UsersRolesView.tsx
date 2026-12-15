import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  UserCog,
} from 'lucide-react';
import type { PermissionKey, RolePermissionEntry, StaffRole, StaffUserPublic } from '../../types';
import { adminFetch, isSuperAdminUser, type AdminUserInfo } from '../../lib/adminAuthClient';

interface UsersRolesViewProps {
  adminUser?: AdminUserInfo | null;
  onNavigate?: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const ASSIGNABLE_ROLES: StaffRole[] = [
  'ADMIN',
  'SALES',
  'PROJECT_MANAGER',
  'DEVELOPER',
  'SUPPORT',
  'FINANCE',
  'SUPER_ADMIN',
];

export const UsersRolesView: React.FC<UsersRolesViewProps> = ({
  adminUser,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'roles'>('users');
  const [users, setUsers] = useState<StaffUserPublic[]>([]);
  const [roleMatrix, setRoleMatrix] = useState<RolePermissionEntry[]>([]);
  const [allPermissions, setAllPermissions] = useState<PermissionKey[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Staff User inline form
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffRole>('SALES');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline Edit user
  const [editingUser, setEditingUser] = useState<StaffUserPublic | null>(null);
  const [editRole, setEditRole] = useState<StaffRole>('ADMIN');
  const [editStatus, setEditStatus] = useState<'active' | 'inactive'>('active');
  const [editPassword, setEditPassword] = useState('');
  const [savingRole, setSavingRole] = useState<string | null>(null);

  const isSuperAdmin = isSuperAdminUser(adminUser);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        adminFetch('/api/command/users'),
        adminFetch('/api/command/roles'),
      ]);
      const [uJson, rJson] = await Promise.all([uRes.json(), rRes.json()]);
      if (uRes.ok && uJson.success && Array.isArray(uJson.data)) {
        setUsers(uJson.data);
      }
      if (rRes.ok && rJson.success) {
        setRoleMatrix(Array.isArray(rJson.data) ? rJson.data : []);
        setAllPermissions(Array.isArray(rJson.allPermissions) ? rJson.allPermissions : []);
      }
    } catch {
      onToast('Error Jaringan', 'Gagal memuat data pengguna & hak akses.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || submitting) return;
    setSubmitting(true);
    try {
      const res = await adminFetch('/api/command/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          role,
          department: department.trim() || undefined,
          phone: phone.trim() || undefined,
          password,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast('User Ditambahkan', `Akun staff ${email.trim()} (${role}) berhasil dibuat.`);
        setName('');
        setEmail('');
        setDepartment('');
        setPhone('');
        setPassword('');
        setShowCreate(false);
        await fetchAll();
      } else {
        onToast('Gagal Membuat User', json.error || 'Validasi gagal.', 'error');
      }
    } catch {
      onToast('Error', 'Koneksi server gagal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !editingUser || submitting) return;
    setSubmitting(true);
    try {
      const res = await adminFetch(`/api/command/users/${encodeURIComponent(editingUser.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: editRole,
          status: editStatus,
          password: editPassword.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast('User Diperbarui', `Hak akses ${editingUser.email} berhasil diperbarui.`);
        setEditingUser(null);
        setEditPassword('');
        await fetchAll();
      } else {
        onToast('Gagal Memperbarui', json.error || 'Tidak dapat menyimpan perubahan.', 'error');
      }
    } catch {
      onToast('Error', 'Koneksi gagal.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteUser = async (u: StaffUserPublic) => {
    if (!isSuperAdmin || u.isPrimaryOwner) return;
    try {
      const res = await adminFetch(`/api/command/users/${encodeURIComponent(u.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast('User Dihapus', `Akun ${u.email} telah dihapus.`);
        await fetchAll();
      } else {
        onToast('Gagal Menghapus', json.error || 'Tidak dapat menghapus user.', 'error');
      }
    } catch {
      onToast('Error', 'Koneksi gagal.', 'error');
    }
  };

  const toggleRolePerm = (roleKey: StaffRole, perm: PermissionKey) => {
    if (!isSuperAdmin || roleKey === 'SUPER_ADMIN') return;
    setRoleMatrix((prev) =>
      prev.map((entry) => {
        if (entry.role !== roleKey) return entry;
        const exists = entry.permissions.includes(perm);
        return {
          ...entry,
          permissions: exists
            ? entry.permissions.filter((p) => p !== perm)
            : [...entry.permissions, perm],
        };
      })
    );
  };

  const handleSaveRolePermissions = async (entry: RolePermissionEntry) => {
    if (!isSuperAdmin || entry.role === 'SUPER_ADMIN' || savingRole) return;
    setSavingRole(entry.role);
    try {
      const res = await adminFetch(`/api/command/roles/${encodeURIComponent(entry.role)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: entry.permissions }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onToast('Permission Tersimpan', `Matriks izin untuk role ${entry.role} berhasil diperbarui.`);
        await fetchAll();
      } else {
        onToast('Gagal Menyimpan Role', json.error || 'Tidak dapat memperbarui izin role.', 'error');
      }
    } catch {
      onToast('Error', 'Koneksi server gagal.', 'error');
    } finally {
      setSavingRole(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="type-h2 font-heading font-extrabold text-[#171E24] flex items-center gap-2">
            <UserCog className="w-6 h-6 text-[#2F70F2]" aria-hidden="true" />
            <span>User &amp; Role Management (RBAC)</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Kelola akun staff internal, otorisasi berbasis role di backend, dan isolasi penuh terhadap Client Portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchAll}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {isSuperAdmin && activeTab === 'users' && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{showCreate ? 'Tutup Form' : 'Tambah Staff Internal'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Isolation Policy Notice */}
      <div className="p-4 rounded-2xl bg-[#172554] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5">
          <Shield className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Kebijakan Keamanan &amp; Isolasi Role:</strong> Registrasi publik maupun login Client Portal (role{' '}
            <code className="font-mono bg-white/10 px-1 rounded">CLIENT</code>) tidak pernah mendapatkan akses ke modul Admin atau Command Center. Akun utama{' '}
            <code className="font-mono bg-white/10 px-1 rounded">SUPER_ADMIN</code> bersifat terlindungi.
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            activeTab === 'users' ? 'bg-[#2F70F2] text-white' : 'text-slate-600 hover:text-[#171E24]'
          }`}
        >
          Daftar Akun Staff ({users.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('roles')}
          className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            activeTab === 'roles' ? 'bg-[#2F70F2] text-white' : 'text-slate-600 hover:text-[#171E24]'
          }`}
        >
          Matriks Permission Role ({roleMatrix.length})
        </button>
      </div>

      {activeTab === 'users' && (
        <div className="space-y-5">
          {showCreate && isSuperAdmin && (
            <form
              onSubmit={handleCreateUser}
              className="bg-white rounded-2xl border border-blue-200 p-5 space-y-4"
            >
              <h2 className="font-heading font-bold text-sm text-[#171E24]">Tambah Akun Staff Baru</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nama Lengkap *"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Perusahaan *"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as StaffRole)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Departemen (opsional)"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
                <input
                  type="text"
                  placeholder="Nomor Telepon / WA (opsional)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Password Awal (min. 8 karakter) *"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="min-h-[38px] px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[38px] px-5 py-2 rounded-xl bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Buat Akun Staff'}
                </button>
              </div>
            </form>
          )}

          {editingUser && isSuperAdmin && (
            <form
              onSubmit={handleUpdateUser}
              className="bg-amber-50 rounded-2xl border border-amber-200 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading font-bold text-sm text-[#171E24]">
                  Ubah Akses Staff: {editingUser.name} ({editingUser.email})
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as StaffRole)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as 'active' | 'inactive')}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
                <input
                  type="password"
                  placeholder="Password Baru (kosongkan jika tetap)"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  className="min-h-[40px] px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="min-h-[36px] px-4 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {loading ? (
              <div className="p-12 flex justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2F70F2]" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F0F7FF] text-slate-600 border-b border-slate-200">
                      <th className="py-3 px-4 font-bold">Nama &amp; Email</th>
                      <th className="py-3 px-4 font-bold">Role</th>
                      <th className="py-3 px-4 font-bold">Departemen</th>
                      <th className="py-3 px-4 font-bold">Status</th>
                      <th className="py-3 px-4 font-bold">Login Terakhir</th>
                      <th className="py-3 px-4 font-bold text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#171E24] flex items-center gap-1.5">
                            <span>{u.name}</span>
                            {u.isPrimaryOwner && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#172554] text-white">
                                <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                OWNER
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#2F70F2] border border-blue-200">
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{u.department || '-'}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              u.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                          {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('id-ID') : 'Belum pernah'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {u.isPrimaryOwner ? (
                            <span className="text-[11px] text-slate-400 italic">Terlindungi</span>
                          ) : isSuperAdmin ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUser(u);
                                  setEditRole(u.role);
                                  setEditStatus(u.status);
                                  setEditPassword('');
                                }}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                aria-label={`Hapus ${u.email}`}
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400">Hanya SUPER_ADMIN</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'roles' && (
        <div className="space-y-4">
          {roleMatrix.map((entry) => {
            const locked = entry.role === 'SUPER_ADMIN' || entry.isSystemImmutable;
            return (
              <div
                key={entry.role}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#2F70F2]" aria-hidden="true" />
                      <h3 className="font-heading font-extrabold text-sm text-[#171E24]">
                        {entry.label} ({entry.role})
                      </h3>
                      {locked && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#172554] text-white">
                          IMMUTABLE FULL ACCESS
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{entry.description}</p>
                  </div>

                  {!locked && isSuperAdmin && (
                    <button
                      type="button"
                      disabled={savingRole === entry.role}
                      onClick={() => handleSaveRolePermissions(entry)}
                      className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {savingRole === entry.role ? 'Menyimpan...' : `Simpan Izin ${entry.role}`}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {allPermissions.map((perm) => {
                    const checked = entry.permissions.includes(perm);
                    return (
                      <label
                        key={perm}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-xs ${
                          checked
                            ? 'bg-[#F0F7FF] border-blue-200 text-[#171E24] font-semibold'
                            : 'bg-slate-50/70 border-slate-200 text-slate-500'
                        } ${locked || !isSuperAdmin ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked || !isSuperAdmin}
                          onChange={() => toggleRolePerm(entry.role, perm)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-[#2F70F2]"
                        />
                        <span className="font-mono text-[11px] truncate">{perm}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 flex items-start gap-2.5 text-xs text-slate-600">
            <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="text-[#171E24]">Role CLIENT (Portal Klien):</strong> Terisolasi penuh di endpoint{' '}
              <code className="font-mono">/portal</code> dan <code className="font-mono">/api/portal/*</code>. Setiap klien hanya bisa membaca proyek, dokumen, invoice, dan tiket miliknya sendiri.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
