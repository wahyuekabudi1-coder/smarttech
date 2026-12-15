import React, { useState } from 'react';
import { adminFetch } from '../../lib/adminAuthClient';
import type { MediaAssetRecord, PortfolioMediaOverride } from '../../types';

export interface AdminMediaStorageStatus {
  writable: boolean;
  supabaseConfigured: boolean;
  storageMode: 'supabase-storage' | 'local-filesystem' | 'serverless-unconfigured' | string;
  missingEnvVars: string[];
  bucketName: string | null;
  publicBaseUrl: string | null;
  serverless?: boolean;
  message: string;
}

interface MediaManagerPanelProps {
  storageStatus: AdminMediaStorageStatus | null;
  mediaAssets: MediaAssetRecord[];
  portfolioImages: Record<string, PortfolioMediaOverride>;
  onMediaUploaded: () => Promise<void> | void;
  onPortfolioUpdated?: (portfolioImages: Record<string, PortfolioMediaOverride>) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

const PORTFOLIO_SLOTS = [
  {
    key: 'omnicommerce',
    title: 'OmniCommerce Engine',
    tag: 'E-Commerce Platform',
    fallbackImage:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuA3wyt7kB-1v5b3v1mfAKHLdomzey2Fn1xoIL9SzxrffvCStZaaA2yH41k8JsyV43jvpAwDfgqUgi1hJmhqM5InAdGnlEYz7Kj1Yu0uT-WhYhBrnxFBCjkiym0a-bR7VQjhYxIf0ObBi2P5L2ifF0DWBzXIzfV0QlAqeswW21uaP7eF67yvnwfkcmuoUWZY5VNgmmeY4BATSuegv4CmkRggV9BCc4yLU0Ft0HOmvYWMVZZmSwJ6no1q_A',
  },
  {
    key: 'healthflow',
    title: 'HealthFlow Clinic',
    tag: 'Booking & Telemedisin',
    fallbackImage:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCR1s_50ZOIaQ4ikDh3-DeJSyHsF1MmLo9rsQW_6bywacWszsuk-5DKlhGyBkCr0Vf-vELOXWZdt0QLrwc43wkuZBqp937-twzbx46wETQ0xSRe1Nml6b4jkacrSUha8-h4x5_jUT54_y8uiuaEhDcQRaDVuP-KFDfFX-x_ISxilTggp2YV9l--jg0PXrCzH6nKB5b377gY8_1jdpACkEJiGc143ptvquCgj_L7MBg-xHpUBLh1ar-VnA',
  },
  {
    key: 'logix',
    title: 'Logix ERP Core',
    tag: 'Aplikasi Bisnis / ERP',
    fallbackImage:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDg5FFLn9LJ2gFk9MvTa2ssf8qViQBczvAs4QSfbsuWrPYR1eFrp-m6CeKuepcpAJDqkrGXWOlRzoy1SJtVupkYYX9fZ2k6-K3KRzDH_N7WDbIzDA3hhvw-chY7fmFDypnMBISgB8bSHRKsVnmEvJTryuaYBKg_oaVapKhZfMj7KEteiGT7ie6IKHDhqbu0oTjDtWyErrfDHTBvP2kK5daQH4xhXJZinCVtYjQuOYiCZTn7Jc8UdSz6PA',
  },
  {
    key: 'finpay',
    title: 'FinPay Gateway Portal',
    tag: 'Fintech Infrastructure',
    fallbackImage: '/screen.png',
  },
];

const ALLOWED_CLIENT_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

export const MediaManagerPanel: React.FC<MediaManagerPanelProps> = ({
  storageStatus,
  mediaAssets,
  portfolioImages,
  onMediaUploaded,
  onPortfolioUpdated,
  onToast,
}) => {
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastUploadSuccess, setLastUploadSuccess] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isWritable = storageStatus ? storageStatus.writable : true;

  const uploadFileToBackend = async (
    file: File,
    category: 'portfolio' | 'media',
    entityKey?: string
  ) => {
    setUploadError(null);
    setLastUploadSuccess(null);

    if (!ALLOWED_CLIENT_MIMES.has(file.type)) {
      const msg = 'Format file tidak didukung. Gunakan gambar PNG, JPG, atau WebP.';
      setUploadError(msg);
      onToast('Format Tidak Didukung', msg, 'error');
      return;
    }
    if (file.size > MAX_MEDIA_BYTES) {
      const msg = 'Ukuran file melebihi batas maksimal 5 MB.';
      setUploadError(msg);
      onToast('Ukuran File Terlalu Besar', msg, 'error');
      return;
    }

    const slotKey = entityKey || category;
    setUploadingSlot(slotKey);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', category);
      if (entityKey) formData.append('entityKey', entityKey);

      const res = await adminFetch('/api/admin/media/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();

      if (res.ok && json.success) {
        const savedKb = Math.max(1, Math.round((json.bytes || 0) / 1024));
        const origKb = Math.max(1, Math.round((json.originalBytes || 0) / 1024));
        const providerLabel =
          json.storageProvider === 'supabase-storage'
            ? 'Supabase Storage'
            : 'Mode Lokal Development';
        const msg = `Upload Berhasil ke ${providerLabel} (${origKb} KB → ${savedKb} KB WebP).`;
        setLastUploadSuccess(msg);
        onToast('Upload Berhasil', msg, 'success');

        if (category === 'portfolio' && entityKey && onPortfolioUpdated) {
          onPortfolioUpdated({
            ...portfolioImages,
            [entityKey]: {
              url: json.url,
              variants: json.variants,
              updatedAt: new Date().toISOString(),
            },
          });
        }
        await onMediaUploaded();
      } else {
        const errMsg = json.error || 'Gagal mengunggah gambar ke server.';
        setUploadError(errMsg);
        onToast('Upload Gagal', errMsg, 'error');
      }
    } catch {
      const errMsg = 'Koneksi terputus saat mengunggah gambar. Silakan coba lagi.';
      setUploadError(errMsg);
      onToast('Error Jaringan', errMsg, 'error');
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleCopyUrl = async (asset: MediaAssetRecord) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(asset.url);
      }
      setCopiedId(asset.id);
      onToast('URL Disalin', asset.url, 'info');
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onToast('Salin Manual', asset.url, 'info');
    }
  };

  const handleDeleteAsset = async (asset: MediaAssetRecord) => {
    setUploadError(null);
    setLastUploadSuccess(null);
    setDeletingId(asset.id);
    try {
      const res = await adminFetch(`/api/admin/media/${encodeURIComponent(asset.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setConfirmDeleteId(null);
        const msg = json.message || 'Aset media berhasil dihapus.';
        setLastUploadSuccess(msg);
        onToast('Media Dihapus', msg, 'success');
        if (json.publicConfig?.portfolioImages && onPortfolioUpdated) {
          onPortfolioUpdated(json.publicConfig.portfolioImages);
        }
        await onMediaUploaded();
      } else {
        const errMsg = json.error || 'Gagal menghapus aset media.';
        setUploadError(errMsg);
        onToast('Gagal Menghapus', errMsg, 'error');
      }
    } catch {
      const errMsg = 'Koneksi terputus saat menghapus aset media.';
      setUploadError(errMsg);
      onToast('Error Jaringan', errMsg, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredAssets =
    categoryFilter === 'all'
      ? mediaAssets
      : mediaAssets.filter((item) => item.category === categoryFilter);

  return (
    <div className="space-y-5">
      {/* Supabase Storage Connection Status Banner */}
      {storageStatus && (
        <div
          className={`rounded-xl border px-5 py-4 text-xs leading-relaxed ${
            storageStatus.supabaseConfigured
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : storageStatus.storageMode === 'serverless-unconfigured'
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-blue-200 bg-[#F0F7FF] text-[#171E24]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <strong className="font-heading font-bold text-sm">
              {storageStatus.supabaseConfigured
                ? `Supabase Storage Aktif (Bucket: ${storageStatus.bucketName || 'smarttech-media'})`
                : storageStatus.storageMode === 'serverless-unconfigured'
                ? 'Supabase Storage Belum Dikonfigurasi'
                : 'Mode Lokal Development'}
            </strong>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                storageStatus.supabaseConfigured
                  ? 'bg-emerald-600 text-white'
                  : storageStatus.writable
                  ? 'bg-[#2F70F2] text-white'
                  : 'bg-amber-600 text-white'
              }`}
            >
              {storageStatus.supabaseConfigured
                ? 'Supabase Storage Aktif'
                : storageStatus.writable
                ? 'Mode Lokal Development'
                : 'Supabase Storage Belum Dikonfigurasi'}
            </span>
          </div>
          <p>{storageStatus.message}</p>
          {storageStatus.publicBaseUrl && (
            <p className="mt-1 font-mono text-[11px] text-emerald-800 break-all">
              Public Storage Base: {storageStatus.publicBaseUrl}
            </p>
          )}
          {!storageStatus.supabaseConfigured && storageStatus.missingEnvVars.length > 0 && (
            <p className="mt-1.5 font-mono text-[11px] opacity-90">
              Environment variables diperlukan di Vercel: {storageStatus.missingEnvVars.join(', ')}
            </p>
          )}
        </div>
      )}

      {/* Upload Feedback Banners */}
      {uploadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>
            <strong className="font-semibold">Upload Gagal: </strong>
            {uploadError}
          </span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="text-rose-700 font-semibold hover:underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}
      {lastUploadSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex items-center justify-between gap-2">
          <span>
            <strong className="font-semibold">Sukses: </strong>
            {lastUploadSuccess}
          </span>
          <button
            type="button"
            onClick={() => setLastUploadSuccess(null)}
            className="text-emerald-800 font-semibold hover:underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Portfolio Images Manager */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h3 className="font-heading font-bold text-base text-[#171E24]">
            Gambar Portfolio Publik (Otomatis WebP &amp; Tersimpan Permanen)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Unggah gambar baru untuk kartu Portfolio. Gambar lama di folder /public tetap menjadi fallback otomatis jika gambar baru gagal dimuat.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PORTFOLIO_SLOTS.map((slot) => {
            const override = portfolioImages[slot.key];
            const activeSrc = override?.url || slot.fallbackImage;
            const isUploading = uploadingSlot === slot.key;

            return (
              <div
                key={slot.key}
                className="rounded-xl border border-slate-200 bg-[#F8FBFF] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-24 h-20 rounded-lg overflow-hidden bg-slate-200 border border-slate-200 shrink-0">
                    <img
                      src={activeSrc}
                      alt={slot.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        if (img.dataset.fallbackApplied) return;
                        img.dataset.fallbackApplied = '1';
                        img.src = slot.fallbackImage;
                      }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#2F70F2] font-semibold">
                      {slot.tag}
                    </span>
                    <h4 className="font-heading font-bold text-sm text-[#171E24] truncate">
                      {slot.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5 font-mono">
                      {override ? override.url : 'Default (/public fallback)'}
                    </p>
                  </div>
                </div>

                <label
                  className={`inline-flex items-center justify-center min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    !isWritable || isUploading
                      ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                      : 'bg-white hover:bg-[#2F70F2] text-[#171E24] hover:text-white border-slate-300 hover:border-[#2F70F2] cursor-pointer'
                  }`}
                >
                  <span>
                    {isUploading ? 'Mengunggah & Mengonversi WebP...' : 'Ganti Gambar Portfolio (PNG/JPG/WebP)'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={!isWritable || isUploading}
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void uploadFileToBackend(file, 'portfolio', slot.key);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* General Media Uploader & Library */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-heading font-bold text-base text-[#171E24]">
              Media Library Admin ({mediaAssets.length} Aset Tersimpan)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah gambar umum (PNG/JPG/WebP maks. 5 MB). Otomatis dikonversi ke WebP responsif dan dicatat URL permanennya di PostgreSQL.
            </p>
          </div>
          <label
            className={`inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
              !isWritable || uploadingSlot === 'media'
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-[#2F70F2] hover:bg-[#255ED4] text-white cursor-pointer'
            }`}
          >
            <span>
              {uploadingSlot === 'media' ? 'Mengunggah WebP...' : '+ Upload Media Baru'}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={!isWritable || uploadingSlot === 'media'}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void uploadFileToBackend(file, 'media');
                }
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {/* Category filter pills */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'logo', label: 'Logo' },
            { id: 'profile', label: 'Profil' },
            { id: 'portfolio', label: 'Portfolio' },
            { id: 'demo', label: 'Demo' },
            { id: 'media', label: 'Media Umum' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-[#171E24] text-white border-[#171E24]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {filteredAssets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            Belum ada aset media terunggah pada kategori ini. Aset bawaan di folder /public tetap digunakan secara otomatis.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredAssets.slice(0, 24).map((asset) => (
              <div
                key={asset.id}
                className="rounded-xl border border-slate-200 overflow-hidden bg-white flex flex-col"
              >
                <div className="h-32 bg-slate-100 relative overflow-hidden">
                  <img
                    src={asset.url}
                    alt={asset.originalFilename}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#171E24]/85 text-white text-[10px] font-semibold uppercase">
                    {asset.category}
                  </span>
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-semibold ${
                      asset.storageProvider === 'supabase-storage'
                        ? 'bg-emerald-600 text-white'
                        : asset.storageProvider === 'cloudflare-r2'
                        ? 'bg-slate-700 text-white'
                        : 'bg-[#2F70F2] text-white'
                    }`}
                  >
                    {asset.storageProvider === 'supabase-storage'
                      ? 'Supabase'
                      : asset.storageProvider === 'cloudflare-r2'
                      ? 'Legacy R2'
                      : 'Local'}
                  </span>
                </div>
                <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold text-[#171E24] truncate">
                      {asset.originalFilename}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                      {Math.max(1, Math.round(asset.sizeBytes / 1024))} KB
                      {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                      {asset.optimizedToWebp ? ' · WebP' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(asset)}
                      className="flex-1 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-[11px] font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
                    >
                      {copiedId === asset.id ? 'URL Disalin!' : 'Salin URL Permanen'}
                    </button>
                    {confirmDeleteId === asset.id ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === asset.id}
                          onClick={() => handleDeleteAsset(asset)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {deletingId === asset.id ? '...' : 'Hapus'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === asset.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-semibold cursor-pointer"
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(asset.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-rose-300 hover:text-rose-700 text-slate-500 text-[11px] font-semibold cursor-pointer"
                        title="Hapus aset media"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
