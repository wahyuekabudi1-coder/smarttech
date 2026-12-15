import React, { useState, useEffect } from 'react';
import { ArrowDown, ArrowRight, ArrowUp } from 'lucide-react';
import type { ActivityLog, MediaAssetRecord, PortfolioMediaOverride } from '../../types';
import type {
  PricingPackageConfig,
  MobileAppPackageConfig,
  MobilePlatformOption,
  DigitalMarketingPackageConfig,
} from '../../data/pricingPackages';
import { formatPackagePrice } from '../../data/pricingPackages';
import type { ServiceCatalogItem, ServiceLineCategory } from '../../data/servicesCatalog';
import { adminFetch } from '../../lib/adminAuthClient';
import type { AdminUserInfo } from '../../lib/adminAuthClient';
import { applyBrandLogoFallback, getBrandLogoSrc } from '../../lib/imageOptimization';
import { MediaManagerPanel, type AdminMediaStorageStatus } from './MediaManagerPanel';

interface SettingsViewProps {
  sectionMode?: 'settings' | 'public-content';
  adminUser?: AdminUserInfo | null;
  logoVersion?: number;
  onLogoUpdated?: (newVersion: number, nextUrl?: string) => void;
  onPortfolioUpdated?: (portfolioImages: Record<string, PortfolioMediaOverride>) => void;
  onNavigate?: (path: string) => void;
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

type SettingsTab =
  | 'company'
  | 'media-storage'
  | 'users-roles'
  | 'portal-security'
  | 'integrations'
  | 'logs'
  | 'pricing'
  | 'mobile-pricing'
  | 'dm-pricing'
  | 'services';

export const SettingsView: React.FC<SettingsViewProps> = ({
  sectionMode = 'settings',
  adminUser,
  logoVersion = 1,
  onLogoUpdated,
  onPortfolioUpdated,
  onNavigate,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    sectionMode === 'public-content' ? 'pricing' : 'company'
  );
  const [serviceFilter, setServiceFilter] = useState<ServiceLineCategory>('website-development');
  const [settings, setSettings] = useState<any>(null);
  const [pricingPackages, setPricingPackages] = useState<PricingPackageConfig[]>([]);
  const [mobilePackages, setMobilePackages] = useState<MobileAppPackageConfig[]>([]);
  const [dmPackages, setDmPackages] = useState<DigitalMarketingPackageConfig[]>([]);
  const [servicesCatalog, setServicesCatalog] = useState<ServiceCatalogItem[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingPricing, setSavingPricing] = useState(false);
  const [savingMobilePricing, setSavingMobilePricing] = useState(false);
  const [savingDmPricing, setSavingDmPricing] = useState(false);
  const [savingServices, setSavingServices] = useState(false);

  // Official Logo Upload state (Cloudflare R2 + WebP optimization)
  const [selectedLogoFile, setSelectedLogoFile] = useState<File | null>(null);
  const [selectedLogoPreview, setSelectedLogoPreview] = useState<string | null>(null);
  const [logoFileDetails, setLogoFileDetails] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const [logoUploadSuccess, setLogoUploadSuccess] = useState<string | null>(null);
  const [activeLogoUrl, setActiveLogoUrl] = useState<string | null>(null);

  // Company / Admin Profile Image upload state
  const [activeProfileImageUrl, setActiveProfileImageUrl] = useState<string | null>(null);
  const [isUploadingProfileImage, setIsUploadingProfileImage] = useState(false);
  const [profileUploadError, setProfileUploadError] = useState<string | null>(null);
  const [profileUploadSuccess, setProfileUploadSuccess] = useState<string | null>(null);

  // Cloudflare R2 Storage & Media Library state
  const [mediaStorageStatus, setMediaStorageStatus] = useState<AdminMediaStorageStatus | null>(null);
  const [mediaAssets, setMediaAssets] = useState<MediaAssetRecord[]>([]);
  const [portfolioImages, setPortfolioImages] = useState<Record<string, PortfolioMediaOverride>>({});

  useEffect(() => {
    setActiveTab(sectionMode === 'public-content' ? 'pricing' : 'company');
  }, [sectionMode]);

  const refreshMediaLibrary = async () => {
    try {
      const [statusRes, mediaRes] = await Promise.all([
        adminFetch('/api/admin/media/status').catch(() => null),
        adminFetch('/api/admin/media').catch(() => null),
      ]);
      if (statusRes && statusRes.ok) {
        const stJson = await statusRes.json();
        if (stJson?.success && stJson?.data) {
          setMediaStorageStatus(stJson.data as AdminMediaStorageStatus);
        }
      }
      if (mediaRes && mediaRes.ok) {
        const mJson = await mediaRes.json();
        if (mJson?.success && mJson?.data) {
          setMediaAssets(Array.isArray(mJson.data.assets) ? mJson.data.assets : []);
          const nextPortfolio = mJson.data.portfolioImages || {};
          setPortfolioImages(nextPortfolio);
          onPortfolioUpdated?.(nextPortfolio);
          if (mJson.data.logoUrl) setActiveLogoUrl(mJson.data.logoUrl);
          if (mJson.data.profileImageUrl) setActiveProfileImageUrl(mJson.data.profileImageUrl);
          if (mJson.data.storageStatus) {
            setMediaStorageStatus(mJson.data.storageStatus as AdminMediaStorageStatus);
          }
        }
      }
    } catch {
      // ignore non-blocking media status refresh errors
    }
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setLogoUploadError(null);
    setLogoUploadSuccess(null);
    if (!file) return;
    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      const msg = 'Format logo tidak didukung. Gunakan file PNG, JPG, atau WebP.';
      setLogoUploadError(msg);
      onToast('Format Tidak Didukung', msg, 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const msg = 'Ukuran file logo melebihi batas maksimal 2 MB.';
      setLogoUploadError(msg);
      onToast('Ukuran File Terlalu Besar', msg, 'error');
      e.target.value = '';
      return;
    }
    setSelectedLogoFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      setSelectedLogoPreview(event.target?.result as string);
      setLogoFileDetails(`${file.name} (${Math.round(file.size / 1024)} KB)`);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLogo = async () => {
    if (!selectedLogoFile && !selectedLogoPreview) return;
    setLogoUploadError(null);
    setLogoUploadSuccess(null);
    if (mediaStorageStatus && !mediaStorageStatus.writable) {
      const msg =
        mediaStorageStatus.message ||
        'Supabase Storage belum dikonfigurasi pada environment serverless Vercel. Logo default tetap aktif dan aman.';
      setLogoUploadError(msg);
      onToast('Supabase Storage Belum Dikonfigurasi', msg, 'info');
      return;
    }
    setIsUploadingLogo(true);
    try {
      let res: Response;
      if (selectedLogoFile) {
        const formData = new FormData();
        formData.append('file', selectedLogoFile);
        formData.append('category', 'logo');
        formData.append('entityKey', 'brand-logo');
        res = await adminFetch('/api/upload-logo', {
          method: 'POST',
          body: formData,
        });
      } else {
        res = await adminFetch('/api/upload-logo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageData: selectedLogoPreview }),
        });
      }
      const resData = await res.json();
      if (res.ok && resData.success) {
        const nextVersion = Number(resData.version) || Date.now();
        const nextUrl = typeof resData.url === 'string' ? resData.url : undefined;
        setSelectedLogoFile(null);
        setSelectedLogoPreview(null);
        setLogoFileDetails(null);
        if (nextUrl) setActiveLogoUrl(nextUrl);
        const origKB = resData.data?.originalSizeBytes
          ? Math.max(1, Math.round(resData.data.originalSizeBytes / 1024))
          : null;
        const savedKB = resData.data?.sizeBytes
          ? Math.max(1, Math.round(resData.data.sizeBytes / 1024))
          : null;
        const providerLabel =
          resData.storageProvider === 'supabase-storage'
            ? 'Supabase Storage'
            : 'Mode Lokal Development';
        setLogoUploadSuccess(
          `Logo berhasil diunggah ke ${providerLabel} dalam format WebP${
            origKB && savedKB ? ` (${origKB} KB → ${savedKB} KB)` : ''
          }.`
        );
        onLogoUpdated?.(nextVersion, nextUrl);
        await refreshMediaLibrary();
      } else if (
        res.status === 503 ||
        res.status === 501 ||
        resData.code === 'SUPABASE_STORAGE_NOT_CONFIGURED' ||
        resData.code === 'SERVERLESS_STORAGE_REQUIRED'
      ) {
        const errMsg =
          resData.error ||
          'Supabase Storage belum dikonfigurasi pada environment serverless Vercel. Logo default tetap aktif.';
        setLogoUploadError(errMsg);
        if (Array.isArray(resData.missingEnvVars)) {
          setMediaStorageStatus({
            writable: false,
            supabaseConfigured: false,
            storageMode: 'serverless-unconfigured',
            missingEnvVars: resData.missingEnvVars,
            bucketName: 'smarttech-media',
            publicBaseUrl: null,
            serverless: true,
            message: errMsg,
          });
        }
        onToast('Supabase Storage Belum Dikonfigurasi', errMsg, 'info');
      } else {
        const errMsg = resData.error || 'Terjadi kesalahan saat mengunggah logo.';
        setLogoUploadError(errMsg);
        onToast('Upload Gagal', errMsg, 'error');
      }
    } catch {
      const errMsg = 'Koneksi ke server gagal saat mengunggah logo.';
      setLogoUploadError(errMsg);
      onToast('Error', errMsg, 'error');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleProfileImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setProfileUploadError(null);
    setProfileUploadSuccess(null);
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      const msg = 'Format gambar profil tidak didukung. Gunakan PNG, JPG, atau WebP.';
      setProfileUploadError(msg);
      onToast('Format Tidak Didukung', msg, 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const msg = 'Ukuran gambar profil melebihi batas maksimal 2 MB.';
      setProfileUploadError(msg);
      onToast('Ukuran File Terlalu Besar', msg, 'error');
      return;
    }

    setIsUploadingProfileImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'profile');
      formData.append('entityKey', 'company-profile');

      const res = await adminFetch('/api/admin/media/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (res.ok && json.success && json.url) {
        setActiveProfileImageUrl(json.url);
        const savedKB = json.data?.sizeBytes
          ? Math.max(1, Math.round(json.data.sizeBytes / 1024))
          : null;
        const providerLabel =
          json.storageProvider === 'supabase-storage'
            ? 'Supabase Storage'
            : 'Mode Lokal Development';
        const msg = `Foto profil disimpan ke ${providerLabel} dalam format WebP${
          savedKB ? ` (${savedKB} KB)` : ''
        }.`;
        setProfileUploadSuccess(msg);
        onToast('Foto Profil Diperbarui', msg, 'success');
        await refreshMediaLibrary();
      } else {
        const msg = json.error || 'Gagal mengunggah gambar profil.';
        setProfileUploadError(msg);
        onToast('Gagal Upload Foto Profil', msg, 'error');
      }
    } catch {
      const msg = 'Koneksi ke server gagal saat mengunggah foto profil.';
      setProfileUploadError(msg);
      onToast('Error', msg, 'error');
    } finally {
      setIsUploadingProfileImage(false);
    }
  };

  const refreshLogs = async () => {
    try {
      const lRes = await adminFetch('/api/admin/activity-logs');
      const lData = await lRes.json();
      if (lData.success) setLogs(lData.data || []);
    } catch {
      // ignore
    }
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [sRes, pRes, mobRes, dmRes, srvRes, lRes, mediaRes] = await Promise.all([
        adminFetch('/api/admin/settings'),
        adminFetch('/api/admin/pricing'),
        adminFetch('/api/admin/pricing/mobile-application'),
        adminFetch('/api/admin/pricing/digital-marketing'),
        adminFetch('/api/admin/services'),
        adminFetch('/api/admin/activity-logs'),
        adminFetch('/api/admin/media').catch(() => null),
      ]);
      const [sData, pData, mobData, dmData, srvData, lData] = await Promise.all([
        sRes.json(),
        pRes.json(),
        mobRes.json(),
        dmRes.json(),
        srvRes.json(),
        lRes.json(),
      ]);
      if (sData.success) {
        setSettings(sData.data);
        if (sData.data?.logoUrl) setActiveLogoUrl(sData.data.logoUrl);
        if (sData.data?.profileImageUrl) setActiveProfileImageUrl(sData.data.profileImageUrl);
      }
      if (pData.success && Array.isArray(pData.data)) setPricingPackages(pData.data);
      if (mobData.success && Array.isArray(mobData.data)) setMobilePackages(mobData.data);
      if (dmData.success && Array.isArray(dmData.data)) setDmPackages(dmData.data);
      if (srvData.success && Array.isArray(srvData.data)) setServicesCatalog(srvData.data);
      if (lData.success) setLogs(lData.data || []);
      if (mediaRes && mediaRes.ok) {
        const mJson = await mediaRes.json();
        if (mJson?.success && mJson?.data) {
          setMediaAssets(Array.isArray(mJson.data.assets) ? mJson.data.assets : []);
          const nextPortfolio = mJson.data.portfolioImages || {};
          setPortfolioImages(nextPortfolio);
          onPortfolioUpdated?.(nextPortfolio);
          if (mJson.data.logoUrl) setActiveLogoUrl(mJson.data.logoUrl);
          if (mJson.data.profileImageUrl) setActiveProfileImageUrl(mJson.data.profileImageUrl);
          if (mJson.data.storageStatus) {
            setMediaStorageStatus(mJson.data.storageStatus as AdminMediaStorageStatus);
          }
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await adminFetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        onToast('Pengaturan Disimpan', 'Konfigurasi sistem berhasil diperbarui.');
        fetchAll();
      } else {
        onToast('Gagal Menyimpan', data.error || 'Terjadi kesalahan saat menyimpan pengaturan.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // Website Development Pricing Handlers
  const updatePackageField = <K extends keyof PricingPackageConfig>(
    index: number,
    field: K,
    value: PricingPackageConfig[K]
  ) => {
    setPricingPackages((prev) =>
      prev.map((pkg, idx) => (idx === index ? { ...pkg, [field]: value } : pkg))
    );
  };

  const movePackageOrder = (index: number, direction: -1 | 1) => {
    setPricingPackages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy.map((pkg, i) => ({ ...pkg, order: i + 1 }));
    });
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricing(true);
    try {
      const payload = pricingPackages.map((pkg, idx) => ({ ...pkg, order: idx + 1 }));
      const res = await adminFetch('/api/admin/pricing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packages: payload }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPricingPackages(data.data || payload);
        onToast(
          'Website Development Pricing Diperbarui',
          'Perubahan paket Website Development langsung tampil di website publik.'
        );
        await refreshLogs();
      } else {
        onToast('Validasi Gagal', data.error || 'Gagal memperbarui paket Website Development.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingPricing(false);
    }
  };

  const handleResetPricing = async () => {
    setSavingPricing(true);
    try {
      const res = await adminFetch('/api/admin/pricing/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setPricingPackages(data.data || []);
        onToast('Reset Berhasil', '4 paket Website Development dikembalikan ke konfigurasi standar.');
        await refreshLogs();
      } else {
        onToast('Gagal Reset', data.error || 'Tidak dapat mereset paket.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingPricing(false);
    }
  };

  // Mobile Application Development Pricing Handlers
  const updateMobilePackageField = <K extends keyof MobileAppPackageConfig>(
    index: number,
    field: K,
    value: MobileAppPackageConfig[K]
  ) => {
    setMobilePackages((prev) =>
      prev.map((pkg, idx) => (idx === index ? { ...pkg, [field]: value } : pkg))
    );
  };

  const updateMobilePlatformPrice = (
    index: number,
    platform: MobilePlatformOption,
    display: string
  ) => {
    setMobilePackages((prev) =>
      prev.map((pkg, idx) => {
        if (idx !== index) return pkg;
        const parsedDigits = display.replace(/[^\d]/g, '');
        const priceVal =
          display.trim().toLowerCase() === 'custom'
            ? null
            : parsedDigits
              ? Number(parsedDigits)
              : pkg.platformPrices[platform]?.price ?? null;
        return {
          ...pkg,
          platformPrices: {
            ...pkg.platformPrices,
            [platform]: {
              display,
              price: priceVal,
            },
          },
        };
      })
    );
  };

  const moveMobilePackageOrder = (index: number, direction: -1 | 1) => {
    setMobilePackages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy.map((pkg, i) => ({ ...pkg, order: i + 1 }));
    });
  };

  const handleSaveMobilePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMobilePricing(true);
    try {
      const payload = mobilePackages.map((pkg, idx) => ({ ...pkg, order: idx + 1 }));
      const res = await adminFetch('/api/admin/pricing/mobile-application', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packages: payload }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMobilePackages(data.data || payload);
        onToast(
          'Mobile App Pricing Diperbarui',
          'Perubahan paket Mobile Application Development langsung tampil di website publik.'
        );
        await refreshLogs();
      } else {
        onToast(
          'Validasi Gagal',
          data.error || 'Gagal memperbarui paket Mobile Application Development.',
          'error'
        );
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingMobilePricing(false);
    }
  };

  const handleResetMobilePricing = async () => {
    setSavingMobilePricing(true);
    try {
      const res = await adminFetch('/api/admin/pricing/mobile-application/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setMobilePackages(data.data || []);
        onToast(
          'Reset Berhasil',
          '4 paket Mobile Application Development & tabel harga platform dikembalikan ke standar.'
        );
        await refreshLogs();
      } else {
        onToast('Gagal Reset', data.error || 'Tidak dapat mereset paket Mobile App.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingMobilePricing(false);
    }
  };

  // Digital Marketing Pricing (Google Ads Management) Handlers
  const updateDmPackageField = <K extends keyof DigitalMarketingPackageConfig>(
    index: number,
    field: K,
    value: DigitalMarketingPackageConfig[K]
  ) => {
    setDmPackages((prev) =>
      prev.map((pkg, idx) => (idx === index ? { ...pkg, [field]: value } : pkg))
    );
  };

  const moveDmPackageOrder = (index: number, direction: -1 | 1) => {
    setDmPackages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy.map((pkg, i) => ({ ...pkg, order: i + 1 }));
    });
  };

  const handleSaveDmPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDmPricing(true);
    try {
      const payload = dmPackages.map((pkg, idx) => ({ ...pkg, order: idx + 1 }));
      const res = await adminFetch('/api/admin/pricing/digital-marketing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packages: payload }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDmPackages(data.data || payload);
        onToast(
          'Google Ads Pricing Diperbarui',
          'Perubahan paket Digital Marketing langsung tampil di halaman Pricing publik.'
        );
        await refreshLogs();
      } else {
        onToast('Validasi Gagal', data.error || 'Gagal memperbarui paket Google Ads.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingDmPricing(false);
    }
  };

  const handleResetDmPricing = async () => {
    setSavingDmPricing(true);
    try {
      const res = await adminFetch('/api/admin/pricing/digital-marketing/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setDmPackages(data.data || []);
        onToast('Reset Berhasil', '4 paket Google Ads Management dikembalikan ke standar.');
        await refreshLogs();
      } else {
        onToast('Gagal Reset', data.error || 'Tidak dapat mereset paket Google Ads.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingDmPricing(false);
    }
  };

  // Services Catalog Handlers
  const updateServiceField = <K extends keyof ServiceCatalogItem>(
    serviceId: string,
    field: K,
    value: ServiceCatalogItem[K]
  ) => {
    setServicesCatalog((prev) =>
      prev.map((item) => (item.id === serviceId ? { ...item, [field]: value } : item))
    );
  };

  const handleSaveServices = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingServices(true);
    try {
      const res = await adminFetch('/api/admin/services', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ services: servicesCatalog }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setServicesCatalog(data.data || servicesCatalog);
        onToast(
          'Katalog Layanan Diperbarui',
          'Perubahan layanan Website, Mobile Application & Digital Marketing telah disimpan.'
        );
        await refreshLogs();
      } else {
        onToast('Validasi Gagal', data.error || 'Gagal memperbarui katalog layanan.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingServices(false);
    }
  };

  const handleResetServices = async () => {
    setSavingServices(true);
    try {
      const res = await adminFetch('/api/admin/services/reset', { method: 'POST' });
      const data = await res.json();
      if (res.ok && data.success) {
        setServicesCatalog(data.data || []);
        onToast('Reset Berhasil', 'Seluruh 27 layanan standar (8 Web + 11 Mobile + 8 DM) berhasil dipulihkan.');
        await refreshLogs();
      } else {
        onToast('Gagal Reset', data.error || 'Tidak dapat mereset katalog layanan.', 'error');
      }
    } catch (err: any) {
      onToast('Error', err.message || 'Gagal menghubungi server.', 'error');
    } finally {
      setSavingServices(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-24">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue"></div>
      </div>
    );
  }

  const filteredServices = servicesCatalog.filter((s) => s.category === serviceFilter);

  const settingsTabs: Array<{ id: SettingsTab; label: string }> =
    sectionMode === 'public-content'
      ? [
          { id: 'pricing', label: `Website Pricing (${pricingPackages.length})` },
          { id: 'mobile-pricing', label: `Mobile App Pricing (${mobilePackages.length})` },
          { id: 'dm-pricing', label: `Digital Marketing Pricing (${dmPackages.length})` },
          { id: 'services', label: `Layanan Publik (${servicesCatalog.length})` },
          { id: 'media-storage', label: `Media & Portfolio (${mediaAssets.length})` },
        ]
      : [
          { id: 'company', label: 'Company Profile' },
          { id: 'media-storage', label: `Media & Supabase Storage (${mediaAssets.length})` },
          { id: 'users-roles', label: 'Users & Roles' },
          { id: 'portal-security', label: 'Client Portal & Security' },
          { id: 'integrations', label: 'Integrations & System' },
          { id: 'logs', label: `Audit Logs (${logs.length})` },
        ];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col gap-3">
        {sectionMode === 'settings' && (
          <div>
            <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
              Settings
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Kelola profil perusahaan, akun admin &amp; hak akses, Client Portal, keamanan sistem, integrasi, dan audit logs.
            </p>
          </div>
        )}

        {/* Clean Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label={sectionMode === 'public-content' ? 'Konten Publik' : 'Pengaturan Sistem'}
          className="inline-flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl overflow-x-auto max-w-full self-start"
        >
          {settingsTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[#2F70F2] text-white'
                  : 'text-slate-600 hover:text-[#171E24] hover:bg-[#F0F7FF]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {sectionMode === 'public-content' && onNavigate && (
          <div className="bg-white px-4 py-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Kelola paket harga, katalog layanan, serta tinjau halaman Portfolio &amp; Showcase publik secara langsung.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/portfolio')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
              >
                Lihat Portfolio Publik
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/pricing/website-development')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
              >
                Lihat Pricing Publik
              </button>
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: WEBSITE DEVELOPMENT PRICING */}
      {activeTab === 'pricing' && (
        <form onSubmit={handleSavePricing} className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-heading font-bold text-base text-navy">
                Website Development Pricing (One-Time Project)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola 4 paket pembuatan website dan aplikasi kustom. Perubahan langsung tayang di `/pricing/website-development` dan Homepage.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingPricing}
                onClick={handleResetPricing}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Reset Standar
              </button>
              <button
                type="submit"
                disabled={savingPricing}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingPricing ? 'Menyimpan...' : 'Simpan Website Pricing'}
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {pricingPackages.map((pkg, idx) => (
              <div
                key={pkg.id}
                className={`bg-white p-6 rounded-2xl border transition-colors space-y-5 ${
                  pkg.isActive === false
                    ? 'border-slate-200 opacity-70'
                    : pkg.isPopular
                    ? 'border-[#2F70F2]'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-[#2F70F2] tabular-nums">
                      #{idx + 1}
                    </span>
                    <div>
                      <h4 className="font-heading font-bold text-base text-navy">{pkg.name}</h4>
                      <span className="text-[11px] font-mono text-slate-400">
                        ID: {pkg.id} · {pkg.priceDisplay} · One-Time
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => movePackageOrder(idx, -1)}
                        disabled={idx === 0}
                        title="Naikkan urutan"
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePackageOrder(idx, 1)}
                        disabled={idx === pricingPackages.length - 1}
                        title="Turunkan urutan"
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(pkg.isPopular)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updatePackageField(idx, 'isPopular', checked);
                          if (checked && !pkg.badgeLabel) {
                            updatePackageField(idx, 'badgeLabel', 'MOST POPULAR');
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-[#2F70F2]"
                      />
                      <span>Most Popular</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pkg.isActive !== false}
                        onChange={(e) => updatePackageField(idx, 'isActive', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>{pkg.isActive !== false ? 'Aktif' : 'Nonaktif'}</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Nama Paket</label>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => updatePackageField(idx, 'name', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Harga Numerik (IDR)</label>
                    <input
                      type="number"
                      min={0}
                      step={100000}
                      value={pkg.startingPrice}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        updatePackageField(idx, 'startingPrice', val);
                        updatePackageField(
                          idx,
                          'priceDisplay',
                          formatPackagePrice(val, pkg.id === 'enterprise' ? 'Mulai' : undefined)
                        );
                      }}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Tampilan Harga</label>
                    <input
                      type="text"
                      value={pkg.priceDisplay}
                      onChange={(e) => updatePackageField(idx, 'priceDisplay', e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Label CTA Tombol</label>
                    <input
                      type="text"
                      value={pkg.ctaLabel}
                      onChange={(e) => updatePackageField(idx, 'ctaLabel', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy mb-1">Deskripsi Paket</label>
                    <textarea
                      rows={2}
                      value={pkg.description}
                      onChange={(e) => updatePackageField(idx, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Label Badge</label>
                      <input
                        type="text"
                        placeholder="MOST POPULAR"
                        value={pkg.badgeLabel || ''}
                        onChange={(e) => updatePackageField(idx, 'badgeLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Estimasi Pengerjaan</label>
                      <input
                        type="text"
                        value={pkg.timeline}
                        onChange={(e) => updatePackageField(idx, 'timeline', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      Daftar Fitur Lengkap (1 fitur per baris)
                    </label>
                    <textarea
                      rows={5}
                      value={pkg.allFeatures.join('\n')}
                      onChange={(e) =>
                        updatePackageField(
                          idx,
                          'allFeatures',
                          e.target.value.split('\n').map((line) => line.trim()).filter(Boolean)
                        )
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2] leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      Ringkasan Fitur di Kartu (maks. 6 baris)
                    </label>
                    <textarea
                      rows={5}
                      value={pkg.highlights.join('\n')}
                      onChange={(e) =>
                        updatePackageField(
                          idx,
                          'highlights',
                          e.target.value.split('\n').map((line) => line.trim()).filter(Boolean)
                        )
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2] leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* TAB 1.5: MOBILE APPLICATION DEVELOPMENT PRICING */}
      {activeTab === 'mobile-pricing' && (
        <form onSubmit={handleSaveMobilePricing} className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-heading font-bold text-base text-navy">
                Mobile Application Development Pricing (Android &amp; iOS)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola 4 paket pengembangan aplikasi mobile, platform default, harga Android / iOS / Android + iOS, fitur, dan CTA. Perubahan langsung tayang di `/pricing/mobile-application-development`.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingMobilePricing}
                onClick={handleResetMobilePricing}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Reset Standar
              </button>
              <button
                type="submit"
                disabled={savingMobilePricing}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingMobilePricing ? 'Menyimpan...' : 'Simpan Mobile App Pricing'}
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {mobilePackages.map((pkg, idx) => (
              <div
                key={pkg.id}
                className={`bg-white p-6 rounded-2xl border transition-colors space-y-5 ${
                  pkg.isActive === false
                    ? 'border-slate-200 opacity-70'
                    : pkg.isPopular
                    ? 'border-[#2F70F2]'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-[#2F70F2] tabular-nums">
                      #{idx + 1}
                    </span>
                    <div>
                      <h4 className="font-heading font-bold text-base text-navy">{pkg.name}</h4>
                      <span className="text-[11px] font-mono text-slate-400">
                        ID: {pkg.id} · {pkg.priceDisplay} · Default: {pkg.defaultPlatform}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => moveMobilePackageOrder(idx, -1)}
                        disabled={idx === 0}
                        title="Naikkan urutan"
                        aria-label="Naikkan urutan"
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMobilePackageOrder(idx, 1)}
                        disabled={idx === mobilePackages.length - 1}
                        title="Turunkan urutan"
                        aria-label="Turunkan urutan"
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(pkg.isPopular)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateMobilePackageField(idx, 'isPopular', checked);
                          if (checked && !pkg.badgeLabel) {
                            updateMobilePackageField(idx, 'badgeLabel', 'MOST POPULAR');
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-[#2F70F2]"
                      />
                      <span>Most Popular</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pkg.isActive !== false}
                        onChange={(e) => updateMobilePackageField(idx, 'isActive', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>{pkg.isActive !== false ? 'Aktif' : 'Nonaktif'}</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Nama Paket</label>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => updateMobilePackageField(idx, 'name', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Platform Default</label>
                    <select
                      value={pkg.defaultPlatform}
                      onChange={(e) =>
                        updateMobilePackageField(
                          idx,
                          'defaultPlatform',
                          e.target.value as MobilePlatformOption
                        )
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2] bg-white"
                    >
                      <option value="Android">Android</option>
                      <option value="iOS">iOS</option>
                      <option value="Android + iOS">Android + iOS</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Harga Dasar (IDR)</label>
                    <input
                      type="number"
                      min={0}
                      step={500000}
                      value={pkg.startingPrice}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        updateMobilePackageField(idx, 'startingPrice', val);
                        updateMobilePackageField(
                          idx,
                          'priceDisplay',
                          formatPackagePrice(
                            val,
                            pkg.id === 'mobile-enterprise-custom' ? 'Mulai' : undefined
                          )
                        );
                      }}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Tampilan Harga Default</label>
                    <input
                      type="text"
                      value={pkg.priceDisplay}
                      onChange={(e) => updateMobilePackageField(idx, 'priceDisplay', e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                </div>

                {/* Per-Platform Pricing Matrix Row */}
                <div className="p-3.5 rounded-xl bg-[#F0F7FF] border border-slate-200">
                  <span className="block text-[11px] font-mono uppercase tracking-wider font-semibold text-[#2F70F2] mb-2.5">
                    Harga Berdasarkan Platform (Tabel Perbandingan)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(['Android', 'iOS', 'Android + iOS'] as MobilePlatformOption[]).map((plat) => (
                      <div key={plat}>
                        <label className="block text-xs font-semibold text-navy mb-1">
                          {plat}
                        </label>
                        <input
                          type="text"
                          value={pkg.platformPrices?.[plat]?.display || ''}
                          onChange={(e) => updateMobilePlatformPrice(idx, plat, e.target.value)}
                          className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy mb-1">Deskripsi Paket</label>
                    <textarea
                      rows={2}
                      value={pkg.description}
                      onChange={(e) => updateMobilePackageField(idx, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Label CTA Tombol</label>
                      <input
                        type="text"
                        value={pkg.ctaLabel}
                        onChange={(e) => updateMobilePackageField(idx, 'ctaLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Label Badge</label>
                      <input
                        type="text"
                        placeholder="MOST POPULAR"
                        value={pkg.badgeLabel || ''}
                        onChange={(e) => updateMobilePackageField(idx, 'badgeLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Daftar Fitur Pengembangan (1 fitur per baris)
                  </label>
                  <textarea
                    rows={5}
                    value={pkg.features.join('\n')}
                    onChange={(e) =>
                      updateMobilePackageField(
                        idx,
                        'features',
                        e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                      )
                    }
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2] leading-relaxed"
                  />
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* TAB 2: DIGITAL MARKETING PRICING (GOOGLE ADS MANAGEMENT) */}
      {activeTab === 'dm-pricing' && (
        <form onSubmit={handleSaveDmPricing} className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-heading font-bold text-base text-navy">
                Digital Marketing Pricing — Google Ads Management (Bulanan)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola paket Management Fee bulanan, kuota campaign, fitur, dan CTA. Label wajib &ldquo;Management Fee Only — Advertising Budget Not Included&rdquo; selalu dijaga otomatis.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingDmPricing}
                onClick={handleResetDmPricing}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Reset Standar
              </button>
              <button
                type="submit"
                disabled={savingDmPricing}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingDmPricing ? 'Menyimpan...' : 'Simpan Digital Marketing Pricing'}
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {dmPackages.map((pkg, idx) => (
              <div
                key={pkg.id}
                className={`bg-white p-6 rounded-2xl border transition-colors space-y-5 ${
                  pkg.isActive === false
                    ? 'border-slate-200 opacity-70'
                    : pkg.isPopular
                    ? 'border-[#2F70F2]'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-[#2F70F2] tabular-nums">
                      #{idx + 1}
                    </span>
                    <div>
                      <h4 className="font-heading font-bold text-base text-navy">{pkg.name}</h4>
                      <span className="text-[11px] font-mono text-slate-400">
                        ID: {pkg.id} · {pkg.priceDisplay} {pkg.billingPeriod} · {pkg.campaignQuota}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => moveDmPackageOrder(idx, -1)}
                        disabled={idx === 0}
                        title="Naikkan urutan"
                        aria-label="Naikkan urutan"
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDmPackageOrder(idx, 1)}
                        disabled={idx === dmPackages.length - 1}
                        title="Turunkan urutan"
                        aria-label="Turunkan urutan"
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(pkg.isPopular)}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          updateDmPackageField(idx, 'isPopular', checked);
                          if (checked && !pkg.badgeLabel) {
                            updateDmPackageField(idx, 'badgeLabel', 'MOST POPULAR');
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-[#2F70F2]"
                      />
                      <span>Most Popular</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pkg.isActive !== false}
                        onChange={(e) => updateDmPackageField(idx, 'isActive', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>{pkg.isActive !== false ? 'Aktif' : 'Nonaktif'}</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Nama Paket</label>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => updateDmPackageField(idx, 'name', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      Management Fee (IDR/bln)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={pkg.startingPrice}
                      onChange={(e) => {
                        const val = Number(e.target.value) || 0;
                        updateDmPackageField(idx, 'startingPrice', val);
                        updateDmPackageField(idx, 'priceDisplay', formatPackagePrice(val));
                      }}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Jumlah Campaign</label>
                    <input
                      type="text"
                      value={pkg.campaignQuota}
                      onChange={(e) => updateDmPackageField(idx, 'campaignQuota', e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Periode Tagihan</label>
                    <input
                      type="text"
                      value={pkg.billingPeriod}
                      onChange={(e) => updateDmPackageField(idx, 'billingPeriod', e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-navy mb-1">Deskripsi Paket</label>
                    <textarea
                      rows={2}
                      value={pkg.description}
                      onChange={(e) => updateDmPackageField(idx, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Label CTA Tombol</label>
                      <input
                        type="text"
                        value={pkg.ctaLabel}
                        onChange={(e) => updateDmPackageField(idx, 'ctaLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">Label Badge</label>
                      <input
                        type="text"
                        placeholder="MOST POPULAR"
                        value={pkg.badgeLabel || ''}
                        onChange={(e) => updateDmPackageField(idx, 'badgeLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">
                    Ruang Lingkup &amp; Fitur Pengelolaan (1 item per baris)
                  </label>
                  <textarea
                    rows={5}
                    value={pkg.features.join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value
                        .split('\n')
                        .map((l) => l.trim())
                        .filter(Boolean);
                      updateDmPackageField(idx, 'features', lines);
                    }}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2] leading-relaxed"
                  />
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* TAB 3: SERVICES CATALOG MANAGEMENT (3 BUSINESS LINES) */}
      {activeTab === 'services' && (
        <form onSubmit={handleSaveServices} className="space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-heading font-bold text-base text-navy">
                Katalog Layanan Publik (Website, Mobile Application &amp; Digital Marketing)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Edit judul, deskripsi, fitur cakupan, CTA, dan status aktif masing-masing layanan per kategori.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingServices}
                onClick={handleResetServices}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                Reset Standar
              </button>
              <button
                type="submit"
                disabled={savingServices}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingServices ? 'Menyimpan...' : 'Simpan Katalog Layanan'}
              </button>
            </div>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={() => setServiceFilter('website-development')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                serviceFilter === 'website-development'
                  ? 'bg-[#2F70F2] text-white'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              Website Development ({servicesCatalog.filter((s) => s.category === 'website-development').length})
            </button>
            <button
              type="button"
              onClick={() => setServiceFilter('mobile-application')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                serviceFilter === 'mobile-application'
                  ? 'bg-[#2F70F2] text-white'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              Mobile Application ({servicesCatalog.filter((s) => s.category === 'mobile-application').length})
            </button>
            <button
              type="button"
              onClick={() => setServiceFilter('digital-marketing')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                serviceFilter === 'digital-marketing'
                  ? 'bg-[#2F70F2] text-white'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              Digital Marketing ({servicesCatalog.filter((s) => s.category === 'digital-marketing').length})
            </button>
          </div>

          <div className="space-y-4">
            {filteredServices.map((srv, idx) => (
              <div
                key={srv.id}
                className={`bg-white p-5 rounded-2xl border space-y-4 ${
                  srv.isActive === false ? 'border-slate-200 opacity-70' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#2F70F2]">0{idx + 1}</span>
                    <h4 className="font-heading font-bold text-sm text-navy">{srv.title}</h4>
                    <span className="font-mono text-[11px] text-slate-400">({srv.id})</span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={srv.isActive !== false}
                      onChange={(e) => updateServiceField(srv.id, 'isActive', e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                    />
                    <span>{srv.isActive !== false ? 'Aktif' : 'Nonaktif'}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Judul Layanan</label>
                    <input
                      type="text"
                      value={srv.title}
                      onChange={(e) => updateServiceField(srv.id, 'title', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Label CTA</label>
                    <input
                      type="text"
                      value={srv.ctaLabel}
                      onChange={(e) => updateServiceField(srv.id, 'ctaLabel', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">Deskripsi</label>
                    <textarea
                      rows={3}
                      value={srv.description}
                      onChange={(e) => updateServiceField(srv.id, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      Cakupan / Fitur Utama (1 per baris)
                    </label>
                    <textarea
                      rows={3}
                      value={srv.features.join('\n')}
                      onChange={(e) =>
                        updateServiceField(
                          srv.id,
                          'features',
                          e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
                        )
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </form>
      )}

      {/* TAB: COMPANY PROFILE, BANK & OFFICIAL LOGO */}
      {activeTab === 'company' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveSettings}
            className="bg-white p-6 rounded-xl border border-slate-200 space-y-5"
          >
            <h3 className="font-heading font-bold text-base text-[#171E24] pb-3 border-b border-slate-100">
              Profil Perusahaan &amp; Rekening Bank
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">Nama Perusahaan</label>
                <input
                  type="text"
                  value={settings?.studioName || settings?.companyName || 'Smart Tech Digital Indonesia'}
                  onChange={(e) => setSettings({ ...settings, studioName: e.target.value, companyName: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">Email Resmi</label>
                <input
                  type="email"
                  value={settings?.studioEmail || settings?.email || 'halo@smarttech.id'}
                  onChange={(e) => setSettings({ ...settings, studioEmail: e.target.value, email: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">Bank Penerima</label>
                <input
                  type="text"
                  value={settings?.bankInfo?.bankName || settings?.bankName || 'BCA (Bank Central Asia)'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      bankName: e.target.value,
                      bankInfo: { ...(settings?.bankInfo || {}), bankName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">Nomor Rekening</label>
                <input
                  type="text"
                  value={settings?.bankInfo?.accountNo || settings?.bankAccount || '8820-192-888'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      bankAccount: e.target.value,
                      bankInfo: { ...(settings?.bankInfo || {}), accountNo: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">Atas Nama</label>
                <input
                  type="text"
                  value={settings?.bankInfo?.accountName || settings?.bankHolder || 'PT SMART TECH REKAYASA DIGITAL'}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      bankHolder: e.target.value,
                      bankInfo: { ...(settings?.bankInfo || {}), accountName: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold px-5 py-2 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Profil Perusahaan'}
              </button>
            </div>
          </form>

          {/* Official Brand Logo Upload (Supabase Storage + Auto WebP) */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-bold text-base text-[#171E24]">
                  Logo Resmi Smart Tech
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Konversi otomatis ke WebP responsif dan tersimpan permanen di Supabase Storage (URL disimpan di PostgreSQL).
                </p>
              </div>
              {mediaStorageStatus && (
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold border shrink-0 ${
                    mediaStorageStatus.supabaseConfigured
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : mediaStorageStatus.writable
                        ? 'bg-blue-50 text-blue-800 border-blue-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {mediaStorageStatus.supabaseConfigured
                    ? `Supabase Storage Aktif${mediaStorageStatus.bucketName ? ` (${mediaStorageStatus.bucketName})` : ''}`
                    : mediaStorageStatus.writable
                      ? 'Mode Lokal Development'
                      : 'Supabase Storage Belum Dikonfigurasi'}
                </span>
              )}
            </div>

            {mediaStorageStatus && !mediaStorageStatus.writable && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 leading-relaxed space-y-1">
                <strong className="font-semibold block">
                  Supabase Storage Belum Dikonfigurasi
                </strong>
                <p>
                  {mediaStorageStatus.message ||
                    'Environment serverless Vercel bersifat read-only. Logo resmi aktif tetap menggunakan aset statis /images/smart-tech-logo.png hingga environment variables Supabase Storage diisi.'}
                </p>
                {mediaStorageStatus.missingEnvVars.length > 0 && (
                  <p className="font-mono text-[11px]">
                    Variabel belum diisi: {mediaStorageStatus.missingEnvVars.join(', ')}
                  </p>
                )}
              </div>
            )}

            {logoUploadError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
              >
                <strong className="font-semibold">Upload Gagal:</strong> {logoUploadError}
              </div>
            )}

            {logoUploadSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                <strong className="font-semibold">Upload Berhasil:</strong> {logoUploadSuccess}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-4 flex flex-col items-center p-4 bg-[#F0F7FF] rounded-xl border border-slate-200">
                <div className="w-20 h-20 rounded-xl bg-[#171E24] p-2.5 flex items-center justify-center">
                  <img
                    src={
                      selectedLogoPreview ||
                      activeLogoUrl ||
                      getBrandLogoSrc(logoVersion, '/images/smart-tech-logo.png')
                    }
                    alt="Pratinjau Logo Smart Tech"
                    width="80"
                    height="80"
                    decoding="async"
                    className="w-full h-full object-contain"
                    onError={(e) => applyBrandLogoFallback(e.currentTarget, logoVersion)}
                  />
                </div>
                {logoFileDetails ? (
                  <span className="text-[11px] font-mono text-[#2F70F2] mt-2 text-center break-all">
                    {logoFileDetails}
                  </span>
                ) : activeLogoUrl ? (
                  <span className="text-[10px] font-mono text-slate-500 mt-2 text-center break-all line-clamp-2">
                    {activeLogoUrl}
                  </span>
                ) : null}
              </div>

              <div className="md:col-span-8 space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#171E24] mb-1.5">
                    Pilih File Logo Baru (PNG / JPG / WebP — Maks. 2 MB)
                  </label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={
                      isUploadingLogo || (mediaStorageStatus ? !mediaStorageStatus.writable : false)
                    }
                    onChange={handleLogoFileChange}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#2F70F2] file:text-white hover:file:bg-[#255ED4] file:cursor-pointer cursor-pointer border border-slate-200 rounded-lg p-1 bg-white disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleSaveLogo}
                    disabled={
                      (!selectedLogoFile && !selectedLogoPreview) ||
                      isUploadingLogo ||
                      (mediaStorageStatus ? !mediaStorageStatus.writable : false)
                    }
                    className="min-h-[40px] bg-[#171E24] hover:bg-[#2F70F2] text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isUploadingLogo ? 'Mengonversi WebP & Mengunggah...' : 'Terapkan Logo Baru'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('media-storage')}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
                  >
                    Kelola Portfolio &amp; Media Storage
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Company / Admin Profile Image Upload */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="font-heading font-bold text-base text-[#171E24]">
                Gambar Profil Perusahaan / Admin
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unggah gambar profil resmi (otomatis dikonversi ke WebP, maks. 2 MB) dengan URL permanen di PostgreSQL.
              </p>
            </div>

            {profileUploadError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
              >
                <strong className="font-semibold">Gagal Upload Profil:</strong> {profileUploadError}
              </div>
            )}

            {profileUploadSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                <strong className="font-semibold">Upload Berhasil:</strong> {profileUploadSuccess}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-200 bg-[#F0F7FF] flex items-center justify-center shrink-0">
                {activeProfileImageUrl ? (
                  <img
                    src={activeProfileImageUrl}
                    alt="Foto Profil Perusahaan"
                    width="64"
                    height="64"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <span className="font-heading font-bold text-lg text-[#2F70F2]">ST</span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={
                    isUploadingProfileImage ||
                    (mediaStorageStatus ? !mediaStorageStatus.writable : false)
                  }
                  onChange={handleProfileImageChange}
                  className="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#171E24] file:text-white hover:file:bg-[#2F70F2] file:cursor-pointer cursor-pointer border border-slate-200 rounded-lg p-1 bg-white disabled:opacity-50 disabled:cursor-not-allowed"
                />
                {isUploadingProfileImage ? (
                  <p className="text-[11px] text-[#2F70F2] font-medium">
                    Mengonversi ke WebP dan mengunggah gambar profil...
                  </p>
                ) : activeProfileImageUrl ? (
                  <p className="text-[11px] font-mono text-slate-500 truncate">
                    URL aktif: {activeProfileImageUrl}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Belum ada foto profil kustom yang diunggah.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MEDIA & CLOUDFLARE R2 STORAGE */}
      {activeTab === 'media-storage' && (
        <MediaManagerPanel
          storageStatus={mediaStorageStatus}
          mediaAssets={mediaAssets}
          portfolioImages={portfolioImages}
          onMediaUploaded={refreshMediaLibrary}
          onPortfolioUpdated={(nextPortfolio) => {
            setPortfolioImages(nextPortfolio);
            onPortfolioUpdated?.(nextPortfolio);
          }}
          onToast={onToast}
        />
      )}

      {/* TAB: USERS & ROLES */}
      {activeTab === 'users-roles' && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="font-heading font-bold text-base text-[#171E24]">
                Admin Users &amp; Sesi Aktif
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Akun administrator yang terautentikasi untuk mengakses Smart Tech Control Center.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F0F7FF] border border-slate-200">
              <div>
                <p className="font-semibold text-sm text-[#171E24]">
                  {adminUser?.name || 'Administrator Smart Tech'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {adminUser?.email || 'admin@smarttech.id'} · Role: {adminUser?.role || 'Super Admin'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-emerald-700">
                  Terautentikasi (HttpOnly Session)
                </span>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin/users-roles')}
                    className="px-3 py-1.5 rounded-lg bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
                  >
                    Kelola User &amp; Matriks RBAC
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-heading font-bold text-base text-[#171E24]">
              Matriks Roles &amp; Permissions
            </h3>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                {
                  role: 'Super Admin',
                  scope: 'Akses penuh: Overview, Leads & Sales, Demo Approval, Projects, Finance, Website & Demo, Settings & Audit Logs.',
                },
                {
                  role: 'Sales / Marketing PIC',
                  scope: 'Mengelola Leads, Follow-up WhatsApp/Email, Proposal, dan peninjauan antrean Demo Requests.',
                },
                {
                  role: 'Project Operations',
                  scope: 'Mengelola Projects, Milestones, Sprint Tasks, Revisi, Dokumen Proyek, dan Jadwal.',
                },
                {
                  role: 'Client Portal User',
                  scope: 'Akses terbatas khusus klien untuk melihat progres proyek, berkas deliverable, dan invoice miliknya di /portal.',
                },
              ].map((item) => (
                <div key={item.role} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                  <span className="font-semibold text-[#171E24] sm:w-48 shrink-0">{item.role}</span>
                  <span className="text-slate-600 flex-1">{item.scope}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: CLIENT PORTAL & SECURITY */}
      {activeTab === 'portal-security' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white p-6 rounded-xl border border-slate-200 space-y-5"
        >
          <div className="pb-3 border-b border-slate-100">
            <h3 className="font-heading font-bold text-base text-[#171E24]">
              Client Portal &amp; Security Settings
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Konfigurasi keamanan akses portal, persetujuan demo 168 jam, dan kontrol akses pengujian.
            </p>
          </div>

          <div className="p-4 bg-[#F0F7FF] rounded-xl border border-slate-200 space-y-1.5 text-xs">
            <p className="font-semibold text-[#171E24]">Client Portal Endpoint: /portal</p>
            <p className="text-slate-600">
              Klien dapat memantau progres milestone, mengunduh dokumen yang diizinkan, serta mengecek status invoice termin menggunakan kode akses / akun klien.
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/portal')}
                className="inline-flex items-center gap-1 text-[#2F70F2] font-semibold hover:underline cursor-pointer pt-1"
              >
                <span>Buka Client Portal</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings?.enablePortalDemoAccess)}
                onChange={(e) =>
                  setSettings({ ...settings, enablePortalDemoAccess: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#2F70F2]"
              />
              <div className="space-y-0.5">
                <span className="block text-xs font-bold text-[#171E24]">
                  Aktifkan Tombol &ldquo;Demo Access&rdquo; pada Halaman Login Portal (Production Override)
                </span>
                <span className="block text-[11px] text-slate-500 leading-relaxed">
                  Secara default fitur informasi akses pengujian hanya aktif di lingkungan development/staging dan nonaktif otomatis di production. Centang hanya jika diperlukan sementara saat pengujian.
                </span>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-lg border border-slate-200">
              <span className="font-semibold text-[#171E24] block">Demo Access Gate Policy</span>
              <span className="text-slate-500 mt-0.5 block">
                Wajib persetujuan admin sebelum token akses 168 jam aktif.
              </span>
            </div>
            <div className="p-3.5 rounded-lg border border-slate-200">
              <span className="font-semibold text-[#171E24] block">Session &amp; Password Hashing</span>
              <span className="text-slate-500 mt-0.5 block">
                Token sesi server-side &amp; password terenkripsi scrypt.
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold px-5 py-2 rounded-lg cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan Keamanan'}
            </button>
          </div>
        </form>
      )}

      {/* TAB: INTEGRATIONS & SYSTEM CONFIGURATION */}
      {activeTab === 'integrations' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="font-heading font-bold text-base text-[#171E24]">
              Integrations &amp; System Configuration
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ringkasan integrasi operasional Smart Tech yang sedang aktif.
            </p>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {[
              {
                name: 'CRM & Demo Access Gate (168 Jam)',
                desc: 'Sinkronisasi otomatis registrasi demo ke CRM Leads, antrean persetujuan admin, dan notifikasi kedaluwarsa.',
                status: 'Aktif',
              },
              {
                name: 'WhatsApp Follow-Up Template',
                desc: 'Tautan tindak lanjut WhatsApp langsung dari Overview, Leads & Sales, dan Demo Approval Requests.',
                status: 'Aktif',
              },
              {
                name: 'Email Notification Service',
                desc: 'Pengiriman email konfirmasi pengajuan demo, persetujuan, penolakan, dan tindak lanjut leads.',
                status: 'Terkonfigurasi',
              },
              {
                name: 'Manual Invoicing & Bank Transfer',
                desc: 'Alur penagihan DP, termin proyek, pelunasan akhir, dan verifikasi transfer internal.',
                status: 'Aktif',
              },
            ].map((item) => (
              <div key={item.name} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#171E24]">{item.name}</p>
                  <p className="text-slate-500 mt-0.5">{item.desc}</p>
                </div>
                <span className="text-emerald-700 font-semibold shrink-0">{item.status}</span>
              </div>
            ))}
          </div>

          {onNavigate && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Pengaturan katalog layanan &amp; paket harga publik tersedia pada menu Website &amp; Demo.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/admin/website-demo')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
              >
                Buka Website &amp; Demo
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB: ACTIVITY LOGS */}
      {activeTab === 'logs' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading font-bold text-base text-[#171E24]">
              Audit Aktivitas Sistem ({logs.length})
            </h3>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/admin/audit-logs')}
                className="px-3 py-1.5 rounded-lg bg-[#172554] text-white text-xs font-semibold cursor-pointer"
              >
                Buka Audit Logs &amp; Impersonation Lengkap
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
            {logs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Belum ada log audit.</p>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-[#171E24]">
                      {log.action}
                      <span className="font-normal text-slate-400"> · {log.module}</span>
                    </span>
                    <p className="text-slate-600 mt-0.5">{log.details}</p>
                  </div>
                  <div className="sm:text-right shrink-0 font-mono tabular-nums text-[11px] text-slate-400">
                    <span className="block text-[#171E24] font-sans font-medium">{log.user}</span>
                    <span>{new Date(log.timestamp).toLocaleString('id-ID')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
