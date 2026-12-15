import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '../../lib/adminAuthClient';
import type { ManagedDemo } from '../../types';
import { DemoImage } from '../demo/shared/DemoPrimitives';

interface DemoManagementViewProps {
  onNavigate: (path: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type EnrichedManagedDemo = ManagedDemo & {
  visitorsCount: number;
  registrationsCount: number;
  conversionRate: number;
};

export function buildDemoShareWhatsAppMessage(demoUrl: string): string {
  return (
    'Halo, kami dari Smart Tech Digital Indonesia ingin membagikan demo website yang mungkin sesuai dengan kebutuhan bisnis Anda.\n\n' +
    'Silakan buka link berikut untuk melihat demo:\n\n' +
    `${demoUrl}\n\n` +
    'Untuk mengakses demo, silakan isi formulir registrasi singkat terlebih dahulu.\n\n' +
    'Terima kasih.'
  );
}

export const DemoManagementView: React.FC<DemoManagementViewProps> = ({
  onNavigate,
  showToast,
}) => {
  const [demos, setDemos] = useState<EnrichedManagedDemo[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Share Panel state
  const [shareDemoId, setShareDemoId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Edit Form state
  const [formMode, setFormMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [thumbnailVariants, setThumbnailVariants] = useState<Record<string, string> | undefined>(undefined);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [thumbnailUploadError, setThumbnailUploadError] = useState<string | null>(null);
  const [thumbnailUploadSuccess, setThumbnailUploadSuccess] = useState<string | null>(null);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const fetchDemos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/demos');
      const json = await res.json();
      if (res.ok && json.success) {
        setDemos(json.data || []);
      } else {
        showToast(json.error || 'Gagal memuat daftar demo.', 'error');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan saat memuat daftar demo.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchDemos();
  }, [fetchDemos]);

  const openCreateForm = () => {
    setFormMode('create');
    setEditingId(null);
    setName('');
    setCategory('');
    setSlug('');
    setShortDescription('');
    setThumbnail('');
    setThumbnailVariants(undefined);
    setThumbnailUploadError(null);
    setThumbnailUploadSuccess(null);
    setActive(true);
  };

  const openEditForm = (demo: EnrichedManagedDemo) => {
    setFormMode('edit');
    setEditingId(demo.id);
    setName(demo.name);
    setCategory(demo.category);
    setSlug(demo.slug);
    setShortDescription(demo.shortDescription);
    setThumbnail(demo.thumbnail);
    setThumbnailVariants(demo.thumbnailVariants);
    setThumbnailUploadError(null);
    setThumbnailUploadSuccess(null);
    setActive(demo.active);
  };

  const handleThumbnailFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setThumbnailUploadError(null);
    setThumbnailUploadSuccess(null);
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      const msg = 'Format thumbnail tidak didukung. Gunakan file PNG, JPG, atau WebP.';
      setThumbnailUploadError(msg);
      showToast(msg, 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = 'Ukuran file thumbnail melebihi batas maksimal 5 MB.';
      setThumbnailUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    setUploadingThumbnail(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'demo');
      if (editingId || slug.trim()) {
        formData.append('entityKey', editingId || slug.trim());
      }

      const res = await adminFetch('/api/admin/media/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (res.ok && json.success && json.url) {
        setThumbnail(json.url);
        setThumbnailVariants(json.variants || undefined);
        const savedKB = json.data?.sizeBytes
          ? Math.max(1, Math.round(json.data.sizeBytes / 1024))
          : null;
        const providerLabel =
          json.storageProvider === 'supabase-storage'
            ? 'Supabase Storage'
            : 'Mode Lokal Development';
        const msg = `Upload Berhasil ke ${providerLabel} (WebP${savedKB ? `, ${savedKB} KB` : ''}).`;
        setThumbnailUploadSuccess(msg);
        showToast(msg, 'success');
      } else {
        const msg = json.error || 'Gagal mengunggah thumbnail demo.';
        setThumbnailUploadError(msg);
        showToast(msg, 'error');
      }
    } catch {
      const msg = 'Koneksi ke server gagal saat mengunggah thumbnail demo.';
      setThumbnailUploadError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingThumbnail(false);
    }
  };

  const handleSaveDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !category.trim() || !slug.trim()) {
      showToast('Nama demo, kategori, dan URL slug wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      const isEdit = formMode === 'edit' && editingId;
      const endpoint = isEdit
        ? `/api/admin/demos/${encodeURIComponent(editingId)}`
        : '/api/admin/demos';
      const res = await adminFetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          category: category.trim(),
          slug: slug.trim(),
          shortDescription: shortDescription.trim(),
          thumbnail: thumbnail.trim() || undefined,
          thumbnailVariants: thumbnailVariants || undefined,
          active,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(
          isEdit ? 'Konfigurasi demo berhasil diperbarui.' : 'Demo baru berhasil ditambahkan.',
          'success'
        );
        setFormMode('closed');
        fetchDemos();
      } else {
        showToast(json.error || 'Gagal menyimpan demo.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (demo: EnrichedManagedDemo) => {
    try {
      const res = await adminFetch(`/api/admin/demos/${encodeURIComponent(demo.id)}/toggle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !demo.active }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        showToast(json.message || 'Status demo diperbarui.', 'success');
        fetchDemos();
      } else {
        showToast(json.error || 'Gagal mengubah status demo.', 'error');
      }
    } catch {
      showToast('Gagal menghubungi server.', 'error');
    }
  };

  const handleCopyLink = async (demo: EnrichedManagedDemo) => {
    const fullUrl = `${origin}/demo/${demo.slug}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
      setCopiedId(demo.id);
      showToast(`Link demo disalin: ${fullUrl}`, 'success');
      window.setTimeout(() => setCopiedId(null), 2500);
    } catch {
      showToast(`Salin link secara manual: ${fullUrl}`, 'info');
    }
  };

  const filteredDemos = demos.filter((d) => {
    if (statusFilter === 'active' && !d.active) return false;
    if (statusFilter === 'inactive' && d.active) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${d.id} ${d.name} ${d.category} ${d.slug} ${(d.aliases || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeCount = demos.filter((d) => d.active).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2F70F2] mb-1">
            <span className="w-2 h-2 rounded-full bg-[#00D2D3]" />
            Unique Demo Links &amp; Share Center
          </div>
          <h1 className="text-2xl font-extrabold text-[#171E24] tracking-tight">
            Demo Management
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola seluruh demo website, aktifkan/nonaktifkan akses, dan bagikan link demo unik ke calon klien.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('/admin/demo-leads')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#171E24]"
          >
            <span className="material-symbols-outlined text-base text-[#2F70F2]">
              analytics
            </span>
            View Demo Leads
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-sm font-semibold shadow-sm"
          >
            <span className="material-symbols-outlined text-base">add</span>
            Add New Demo
          </button>
        </div>
      </div>

      {/* Summary & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="text-[#171E24]">Total: {demos.length} Demos</span>
          <span className="text-emerald-600">Active: {activeCount}</span>
          <span className="text-slate-500">Inactive: {demos.length - activeCount}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Demo ID, Nama, Kategori, Slug..."
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#171E24] focus:border-[#2F70F2] outline-none w-full sm:w-64"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#171E24] outline-none"
          >
            <option value="all">Semua Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Add / Edit Demo Form */}
      {formMode !== 'closed' && (
        <form
          onSubmit={handleSaveDemo}
          className="bg-white rounded-2xl border-2 border-[#2F70F2]/30 shadow-md p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171E24]">
              {formMode === 'edit' ? `Edit Demo (${editingId})` : 'Add New Website Demo'}
            </h2>
            <button
              type="button"
              onClick={() => setFormMode('closed')}
              className="text-slate-400 hover:text-slate-600"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Demo Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. ÉLANE BOUTIQUE — Fashion Rental"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Demo Category *
              </label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Fashion & Boutique"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Unique URL Slug * (/demo/slug)
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g. luxury-watch-store"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Short Description
              </label>
              <textarea
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Deskripsi singkat yang ditampilkan di Demo Preview Card halaman registrasi..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Preview Thumbnail URL
                </label>
                <input
                  type="text"
                  value={thumbnail}
                  onChange={(e) => {
                    setThumbnail(e.target.value);
                    setThumbnailVariants(undefined);
                  }}
                  placeholder="/images/... or https://..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Atau Unggah Thumbnail ke Supabase Storage (PNG / JPG / WebP — Maks. 5 MB)
                </label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingThumbnail}
                  onChange={handleThumbnailFileUpload}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#171E24] file:text-white hover:file:bg-[#2F70F2] file:cursor-pointer cursor-pointer border border-slate-200 rounded-xl p-1 bg-white disabled:opacity-50"
                />
                {uploadingThumbnail && (
                  <p className="text-[11px] text-[#2F70F2] font-medium mt-1">
                    Mengonversi ke WebP responsif dan mengunggah thumbnail...
                  </p>
                )}
                {thumbnailUploadError && (
                  <p role="alert" className="text-[11px] text-rose-700 font-medium mt-1">
                    Gagal upload: {thumbnailUploadError}
                  </p>
                )}
                {thumbnailUploadSuccess && (
                  <p className="text-[11px] text-emerald-700 font-medium mt-1">
                    {thumbnailUploadSuccess}
                  </p>
                )}
              </div>

              <label className="inline-flex items-center gap-2 pt-1 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#2F70F2]"
                />
                Aktifkan akses publik demo ini
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormMode('closed')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-sm font-bold"
            >
              {saving ? 'Menyimpan...' : formMode === 'edit' ? 'Save Changes' : 'Create Demo'}
            </button>
          </div>
        </form>
      )}

      {/* Demos List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Memuat daftar demo website...
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredDemos.map((demo) => {
            const fullShareUrl = `${origin}/demo/${demo.slug}`;
            const waShareHref = `https://wa.me/?text=${encodeURIComponent(
              buildDemoShareWhatsAppMessage(fullShareUrl)
            )}`;
            const emailSubject = `Demo Website ${demo.name} — Smart Tech Digital Indonesia`;
            const emailBody = buildDemoShareWhatsAppMessage(fullShareUrl);
            const emailShareHref = `mailto:?subject=${encodeURIComponent(
              emailSubject
            )}&body=${encodeURIComponent(emailBody)}`;
            const isShareOpen = shareDemoId === demo.id;

            return (
              <div
                key={demo.id}
                className={`bg-white rounded-2xl border transition-all overflow-hidden ${
                  demo.active ? 'border-slate-200' : 'border-slate-200 opacity-75'
                }`}
              >
                <div className="p-5 flex flex-col sm:flex-row gap-4">
                  {/* Thumbnail */}
                  <div className="sm:w-36 sm:h-28 h-40 rounded-xl overflow-hidden bg-[#171E24] shrink-0 relative">
                    <DemoImage
                      src={demo.thumbnail}
                      variants={demo.thumbnailVariants}
                      alt={demo.name}
                      accentColor={demo.accentColor || '#171E24'}
                      fallbackLabel={demo.name}
                      sizes="(max-width: 640px) 92vw, 144px"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#171E24]/85 text-white text-[10px] font-bold">
                      {demo.id}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block text-[11px] font-semibold text-[#2F70F2]">
                          {demo.category}
                        </span>
                        <h3 className="text-base font-bold text-[#171E24] leading-snug">
                          {demo.name}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleActive(demo)}
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                          demo.active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {demo.active ? 'Active' : 'Inactive'}
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {demo.shortDescription}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span className="font-mono bg-slate-100 text-[#171E24] px-2 py-0.5 rounded">
                        /demo/{demo.slug}
                      </span>
                      <span>
                        Visitors: <strong className="text-[#171E24]">{demo.visitorsCount}</strong>
                      </span>
                      <span>
                        Leads:{' '}
                        <strong className="text-[#2F70F2]">{demo.registrationsCount}</strong>
                      </span>
                      <span>
                        Conv: <strong className="text-emerald-600">{demo.conversionRate}%</strong>
                      </span>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setShareDemoId(isShareOpen ? null : demo.id)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-semibold"
                      >
                        <span className="material-symbols-outlined text-sm">share</span>
                        Share Demo Link
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/demo/${demo.slug}`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F0F7FF] hover:bg-blue-100 text-[#2F70F2] text-xs font-semibold"
                      >
                        <span className="material-symbols-outlined text-sm">visibility</span>
                        Open Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(demo)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                        Edit
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Share Demo Link Drawer */}
                {isShareOpen && (
                  <div className="bg-[#F0F7FF] border-t border-blue-100 px-5 py-4 space-y-3">
                    <div className="text-xs font-bold text-[#171E24]">
                      Shareable Lead-Capture Demo URL
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={fullShareUrl}
                        className="flex-1 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-mono text-[#171E24]"
                      />
                      <button
                        type="button"
                        onClick={() => handleCopyLink(demo)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#171E24] hover:bg-slate-800 text-white text-xs font-bold shrink-0"
                      >
                        {copiedId === demo.id ? 'Copied!' : 'Copy Link'}
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={waShareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <span className="material-symbols-outlined text-sm">chat</span>
                        Share via WhatsApp
                      </a>
                      <a
                        href={emailShareHref}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#171E24] text-xs font-semibold"
                      >
                        <span className="material-symbols-outlined text-sm text-[#2F70F2]">
                          mail
                        </span>
                        Share via Email
                      </a>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/demo/${demo.slug}`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#2F70F2] text-xs font-semibold"
                      >
                        <span className="material-symbols-outlined text-sm">open_in_new</span>
                        Open Preview
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
