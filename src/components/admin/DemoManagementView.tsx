import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';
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
  resolvedDemoUrl?: string;
  demoUrlConfigured?: boolean;
  demoUrlWarning?: string;
  apkAvailable?: boolean;
};

export function buildDemoShareWhatsAppMessage(demoUrl: string, lang: 'id' | 'en' = 'id'): string {
  if (lang === 'en') {
    return (
      'Hello, we are from Smart Tech Digital Indonesia and would like to share a live website demo tailored to your business needs.\n\n' +
      'Please open the link below to view the demo:\n\n' +
      `${demoUrl}\n\n` +
      'To access the demo, please complete a brief registration form first.\n\n' +
      'Thank you.'
    );
  }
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
  const { lang, bi } = useLanguage();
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
  const [demoUrl, setDemoUrl] = useState('');
  const [apkUrl, setApkUrl] = useState('');
  const [apkVersion, setApkVersion] = useState('');
  const [apkFileSize, setApkFileSize] = useState('');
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
        showToast(
          json.error || bi('Gagal memuat daftar demo.', 'Failed to load demo list.'),
          'error'
        );
      }
    } catch {
      showToast(
        bi(
          'Terjadi kesalahan jaringan saat memuat daftar demo.',
          'A network error occurred while loading the demo list.'
        ),
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast, bi]);

  useEffect(() => {
    fetchDemos();
  }, [fetchDemos]);

  const openCreateForm = () => {
    setFormMode('create');
    setEditingId(null);
    setName('');
    setCategory('');
    setSlug('');
    setDemoUrl('');
    setApkUrl('');
    setApkVersion('');
    setApkFileSize('');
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
    setDemoUrl(demo.demoUrl || '');
    setApkUrl(demo.apkUrl || '');
    setApkVersion(demo.apkVersion || '');
    setApkFileSize(demo.apkFileSize || '');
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
      const msg = bi(
        'Format thumbnail tidak didukung. Gunakan file PNG, JPG, atau WebP.',
        'Unsupported thumbnail format. Please use a PNG, JPG, or WebP file.'
      );
      setThumbnailUploadError(msg);
      showToast(msg, 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const msg = bi(
        'Ukuran file thumbnail melebihi batas maksimal 5 MB.',
        'Thumbnail file size exceeds the 5 MB maximum limit.'
      );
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
            : bi('Mode Lokal Development', 'Local Development Mode');
        const msg = bi(
          `Unggahan berhasil ke ${providerLabel} (WebP${savedKB ? `, ${savedKB} KB` : ''}).`,
          `Successfully uploaded to ${providerLabel} (WebP${savedKB ? `, ${savedKB} KB` : ''}).`
        );
        setThumbnailUploadSuccess(msg);
        showToast(msg, 'success');
      } else {
        const msg =
          json.error || bi('Gagal mengunggah thumbnail demo.', 'Failed to upload demo thumbnail.');
        setThumbnailUploadError(msg);
        showToast(msg, 'error');
      }
    } catch {
      const msg = bi(
        'Koneksi ke server gagal saat mengunggah thumbnail demo.',
        'Server connection failed while uploading the demo thumbnail.'
      );
      setThumbnailUploadError(msg);
      showToast(msg, 'error');
    } finally {
      setUploadingThumbnail(false);
    }
  };

  const handleSaveDemo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !category.trim() || !slug.trim()) {
      showToast(
        bi(
          'Nama demo, kategori, dan URL slug wajib diisi.',
          'Demo name, category, and URL slug are required.'
        ),
        'error'
      );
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
          demoUrl: demoUrl.trim(),
          apkUrl: apkUrl.trim(),
          apkVersion: apkVersion.trim(),
          apkFileSize: apkFileSize.trim(),
          shortDescription: shortDescription.trim(),
          thumbnail: thumbnail.trim() || undefined,
          thumbnailVariants: thumbnailVariants || undefined,
          active,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        if (json.demoUrlConfigured === false) {
          showToast(
            json.demoUrlWarning ||
              bi(
                'Produk disimpan, tetapi URL website demo belum dikonfigurasi. Lengkapi URL sebelum pesan WhatsApp konfirmasi dapat dibuat.',
                'Product saved, but the demo website URL is not configured yet. Configure the URL before WhatsApp confirmation messages can be generated.'
              ),
            'info'
          );
        } else {
          showToast(
            isEdit
              ? bi('Konfigurasi demo berhasil diperbarui.', 'Demo configuration updated successfully.')
              : bi('Demo baru berhasil ditambahkan.', 'New demo added successfully.'),
            'success'
          );
        }
        setFormMode('closed');
        fetchDemos();
      } else {
        showToast(
          json.error || bi('Gagal menyimpan demo.', 'Failed to save demo.'),
          'error'
        );
      }
    } catch {
      showToast(
        bi('Gagal menghubungi server.', 'Unable to reach the server.'),
        'error'
      );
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
        showToast(
          json.message || bi('Status demo diperbarui.', 'Demo status updated.'),
          'success'
        );
        fetchDemos();
      } else {
        showToast(
          json.error || bi('Gagal mengubah status demo.', 'Failed to update demo status.'),
          'error'
        );
      }
    } catch {
      showToast(
        bi('Gagal menghubungi server.', 'Unable to reach the server.'),
        'error'
      );
    }
  };

  const handleCopyLink = async (demo: EnrichedManagedDemo) => {
    if (demo.demoUrlConfigured === false || !demo.resolvedDemoUrl) {
      showToast(
        demo.demoUrlWarning ||
          bi(
            'URL demo produk belum dikonfigurasi. Ubah produk ini dan isi URL website demo terlebih dahulu.',
            'Product demo URL is not configured. Edit this product and enter its demo website URL first.'
          ),
        'error'
      );
      return;
    }
    const fullUrl = demo.resolvedDemoUrl;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
      setCopiedId(demo.id);
      showToast(
        bi(`Tautan demo disalin: ${fullUrl}`, `Demo link copied: ${fullUrl}`),
        'success'
      );
      window.setTimeout(() => setCopiedId(null), 2500);
    } catch {
      showToast(
        bi(`Salin tautan secara manual: ${fullUrl}`, `Copy the link manually: ${fullUrl}`),
        'info'
      );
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
            {bi('Tautan Demo Unik & Pusat Berbagi', 'Unique Demo Links & Share Center')}
          </div>
          <h1 className="text-2xl font-extrabold text-[#171E24] tracking-tight">
            {bi('Manajemen Demo', 'Demo Management')}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {bi(
              'Kelola seluruh demo website, aktifkan atau nonaktifkan akses, dan bagikan tautan demo unik kepada calon klien.',
              'Manage all website demos, enable or disable access, and share unique demo links with prospective clients.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('/admin/demo-leads')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-[#171E24] cursor-pointer"
          >
            <span className="material-symbols-outlined text-base text-[#2F70F2]">
              analytics
            </span>
            {bi('Lihat Prospek Demo', 'View Demo Leads')}
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">add</span>
            {bi('Tambah Demo Baru', 'Add New Demo')}
          </button>
        </div>
      </div>

      {/* Summary & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="text-[#171E24]">
            {bi(`Total: ${demos.length} Demo`, `Total: ${demos.length} Demos`)}
          </span>
          <span className="text-emerald-600">
            {bi(`Aktif: ${activeCount}`, `Active: ${activeCount}`)}
          </span>
          <span className="text-slate-500">
            {bi(`Nonaktif: ${demos.length - activeCount}`, `Inactive: ${demos.length - activeCount}`)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={bi(
              'Cari ID Demo, Nama, Kategori, atau Slug...',
              'Search Demo ID, Name, Category, or Slug...'
            )}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#171E24] focus:border-[#2F70F2] outline-none w-full sm:w-64"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#171E24] outline-none"
          >
            <option value="all">{bi('Semua Status', 'All Statuses')}</option>
            <option value="active">{bi('Aktif', 'Active')}</option>
            <option value="inactive">{bi('Nonaktif', 'Inactive')}</option>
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
              {formMode === 'edit'
                ? bi(`Ubah Demo (${editingId})`, `Edit Demo (${editingId})`)
                : bi('Tambah Demo Website Baru', 'Add New Website Demo')}
            </h2>
            <button
              type="button"
              onClick={() => setFormMode('closed')}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label={bi('Tutup formulir', 'Close form')}
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('Nama Demo *', 'Demo Name *')}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={bi(
                  'cth. ÉLANE BOUTIQUE — Sewa Busana',
                  'e.g. ÉLANE BOUTIQUE — Fashion Rental'
                )}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('Kategori Demo *', 'Demo Category *')}
              </label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={bi('cth. Fashion & Butik', 'e.g. Fashion & Boutique')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('Slug URL Unik * (/demo/slug)', 'Unique URL Slug * (/demo/slug)')}
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder={bi('cth. toko-jam-mewah', 'e.g. luxury-watch-store')}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {bi(
                'URL Website Demo Khusus (Opsional — untuk WhatsApp Konfirmasi)',
                'Custom Demo Website URL (Optional — for WhatsApp Confirmation)'
              )}
            </label>
            <input
              type="text"
              value={demoUrl}
              onChange={(e) => setDemoUrl(e.target.value)}
              placeholder={bi(
                'Kosongkan untuk memakai rute produk bawaan, atau isi URL penuh cth. https://www.smarttechindo.com/demo/kursus-online',
                'Leave blank to use the product route, or enter a full URL e.g. https://www.smarttechindo.com/demo/kursus-online'
              )}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono text-[#171E24]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              {bi(
                'Tidak boleh mengarah ke homepage utama SmartTech. URL ini dipakai langsung pada field "Halaman Akses" pesan WhatsApp konfirmasi.',
                'Cannot point to the SmartTech main homepage. This URL is used directly in the "Halaman Akses" field of WhatsApp confirmations.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('URL Download APK Android (Opsional)', 'Android APK Download URL (Optional)')}
              </label>
              <input
                type="text"
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                placeholder={bi(
                  'Kosongkan jika APK belum dibangun, cth. https://... atau /downloads/smartpos.apk',
                  'Leave blank if APK is not built yet, e.g. https://... or /downloads/smartpos.apk'
                )}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-[#171E24]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('Versi APK', 'APK Version')}
              </label>
              <input
                type="text"
                value={apkVersion}
                onChange={(e) => setApkVersion(e.target.value)}
                placeholder="cth. v1.0.0"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-[#171E24]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('Ukuran File', 'File Size')}
              </label>
              <input
                type="text"
                value={apkFileSize}
                onChange={(e) => setApkFileSize(e.target.value)}
                placeholder="cth. 14.2 MB"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono text-[#171E24]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {bi('Deskripsi Singkat', 'Short Description')}
              </label>
              <textarea
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder={bi(
                  'Deskripsi singkat yang ditampilkan di kartu pratinjau halaman registrasi demo...',
                  'Short summary displayed on the demo registration preview card...'
                )}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
              />
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {bi('URL Thumbnail Pratinjau', 'Preview Thumbnail URL')}
                </label>
                <input
                  type="text"
                  value={thumbnail}
                  onChange={(e) => {
                    setThumbnail(e.target.value);
                    setThumbnailVariants(undefined);
                  }}
                  placeholder={bi('/images/... atau https://...', '/images/... or https://...')}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#171E24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {bi(
                    'Atau Unggah Thumbnail ke Supabase Storage (PNG / JPG / WebP — Maks. 5 MB)',
                    'Or Upload Thumbnail to Supabase Storage (PNG / JPG / WebP — Max 5 MB)'
                  )}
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
                    {bi(
                      'Mengonversi ke WebP responsif dan mengunggah thumbnail...',
                      'Converting to responsive WebP and uploading thumbnail...'
                    )}
                  </p>
                )}
                {thumbnailUploadError && (
                  <p role="alert" className="text-[11px] text-rose-700 font-medium mt-1">
                    {bi('Unggahan gagal:', 'Upload failed:')} {thumbnailUploadError}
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
                {bi('Aktifkan akses publik untuk demo ini', 'Enable public access for this demo')}
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormMode('closed')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 cursor-pointer"
            >
              {bi('Batal', 'Cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#2F70F2] hover:bg-[#1D55CC] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
            >
              {saving
                ? bi('Menyimpan...', 'Saving...')
                : formMode === 'edit'
                  ? bi('Simpan Perubahan', 'Save Changes')
                  : bi('Buat Demo', 'Create Demo')}
            </button>
          </div>
        </form>
      )}

      {/* Demos List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          {bi('Memuat daftar demo website...', 'Loading website demos...')}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredDemos.map((demo) => {
            const fullShareUrl =
              demo.demoUrlConfigured === false
                ? ''
                : demo.resolvedDemoUrl || (demo.targetRoute ? `${origin}${demo.targetRoute}` : '');
            const waShareHref = fullShareUrl
              ? `https://wa.me/?text=${encodeURIComponent(
                  buildDemoShareWhatsAppMessage(fullShareUrl, lang)
                )}`
              : '';
            const emailSubject = bi(
              `Demo Website ${demo.name} — Smart Tech Digital Indonesia`,
              `Website Demo: ${demo.name} — Smart Tech Digital Indonesia`
            );
            const emailBody = fullShareUrl
              ? buildDemoShareWhatsAppMessage(fullShareUrl, lang)
              : '';
            const emailShareHref = fullShareUrl
              ? `mailto:?subject=${encodeURIComponent(
                  emailSubject
                )}&body=${encodeURIComponent(emailBody)}`
              : '';
            const isShareOpen = shareDemoId === demo.id;
            const isUrlMissing = demo.demoUrlConfigured === false || !fullShareUrl;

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
                        className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          demo.active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {demo.active ? bi('Aktif', 'Active') : bi('Nonaktif', 'Inactive')}
                      </button>
                    </div>

                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {demo.shortDescription}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span
                        className={`font-mono px-2 py-0.5 rounded ${
                          isUrlMissing
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-slate-100 text-[#171E24]'
                        }`}
                        title={demo.demoUrlWarning || fullShareUrl}
                      >
                        {isUrlMissing
                          ? bi('URL Demo Belum Dikonfigurasi', 'Demo URL Not Configured')
                          : demo.demoUrl || demo.targetRoute}
                      </span>
                      <span className={isUrlMissing ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                        {isUrlMissing ? bi('Web: Belum Diatur', 'Web: Unset') : bi('Web: Aktif', 'Web: Ready')}
                      </span>
                      <span className={demo.apkUrl ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {demo.apkUrl
                          ? bi(
                              `APK: Tersedia${demo.apkVersion ? ` (${demo.apkVersion})` : ''}${demo.apkFileSize ? ` · ${demo.apkFileSize}` : ''}`,
                              `APK: Available${demo.apkVersion ? ` (${demo.apkVersion})` : ''}${demo.apkFileSize ? ` · ${demo.apkFileSize}` : ''}`
                            )
                          : bi('APK: Belum Tersedia', 'APK: Not Built')}
                      </span>
                      <span>
                        {bi('Pengunjung:', 'Visitors:')}{' '}
                        <strong className="text-[#171E24]">{demo.visitorsCount}</strong>
                      </span>
                      <span>
                        {bi('Prospek:', 'Leads:')}{' '}
                        <strong className="text-[#2F70F2]">{demo.registrationsCount}</strong>
                      </span>
                      <span>
                        {bi('Konversi:', 'Conv:')}{' '}
                        <strong className="text-emerald-600">{demo.conversionRate}%</strong>
                      </span>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-3.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setShareDemoId(isShareOpen ? null : demo.id)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2F70F2] hover:bg-[#1D55CC] text-white text-xs font-semibold cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">share</span>
                        {bi('Bagikan Tautan Demo', 'Share Demo Link')}
                      </button>
                      {!isUrlMissing && (
                        demo.demoUrl && /^https?:\/\//i.test(demo.demoUrl) ? (
                          <a
                            href={demo.demoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F0F7FF] hover:bg-blue-100 text-[#2F70F2] text-xs font-semibold"
                          >
                            <span className="material-symbols-outlined text-sm">visibility</span>
                            {bi('Buka Pratinjau', 'Open Preview')}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onNavigate(demo.targetRoute || `/demo/${demo.slug}`)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F0F7FF] hover:bg-blue-100 text-[#2F70F2] text-xs font-semibold cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-sm">visibility</span>
                            {bi('Buka Pratinjau', 'Open Preview')}
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => openEditForm(demo)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                        {bi('Ubah', 'Edit')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Share Demo Link Drawer */}
                {isShareOpen && (
                  <div className={`border-t px-5 py-4 space-y-3 ${isUrlMissing ? 'bg-amber-50 border-amber-200' : 'bg-[#F0F7FF] border-blue-100'}`}>
                    {isUrlMissing ? (
                      <div className="space-y-2.5">
                        <div className="text-xs font-bold text-amber-900">
                          {bi(
                            'URL Website Demo Belum Dikonfigurasi',
                            'Demo Website URL Not Configured'
                          )}
                        </div>
                        <p className="text-xs text-amber-800 leading-relaxed">
                          {demo.demoUrlWarning ||
                            bi(
                              'Silakan atur URL website demo terlebih dahulu di menu Ubah sebelum membagikan tautan atau membuat pesan konfirmasi WhatsApp.',
                              'Please configure the demo website URL in Edit before sharing the link or generating WhatsApp confirmation messages.'
                            )}
                        </p>
                        <button
                          type="button"
                          onClick={() => openEditForm(demo)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-sm">edit</span>
                          {bi('Atur URL Demo Sekarang', 'Configure Demo URL')}
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="text-xs font-bold text-[#171E24]">
                          {bi('URL Demo Publik untuk Registrasi Prospek', 'Shareable Lead-Capture Demo URL')}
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
                            className="px-3.5 py-1.5 rounded-lg bg-[#171E24] hover:bg-slate-800 text-white text-xs font-bold shrink-0 cursor-pointer"
                          >
                            {copiedId === demo.id
                              ? bi('Tersalin!', 'Copied!')
                              : bi('Salin Tautan', 'Copy Link')}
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
                            {bi('Bagikan via WhatsApp', 'Share via WhatsApp')}
                          </a>
                          <a
                            href={emailShareHref}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#171E24] text-xs font-semibold"
                          >
                            <span className="material-symbols-outlined text-sm text-[#2F70F2]">
                              mail
                            </span>
                            {bi('Bagikan via Email', 'Share via Email')}
                          </a>
                          {demo.demoUrl && /^https?:\/\//i.test(demo.demoUrl) ? (
                            <a
                              href={demo.demoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#2F70F2] text-xs font-semibold"
                            >
                              <span className="material-symbols-outlined text-sm">open_in_new</span>
                              {bi('Buka Pratinjau', 'Open Preview')}
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onNavigate(demo.targetRoute || `/demo/${demo.slug}`)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#2F70F2] text-xs font-semibold cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-sm">open_in_new</span>
                              {bi('Buka Pratinjau', 'Open Preview')}
                            </button>
                          )}
                        </div>
                      </>
                    )}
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
