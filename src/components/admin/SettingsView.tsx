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
import { adminFetch, isSuperAdminUser } from '../../lib/adminAuthClient';
import type { AdminUserInfo } from '../../lib/adminAuthClient';
import { useLanguage } from '../../i18n';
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
  const { lang, bi, translateRole } = useLanguage();
  const isSuperAdmin = isSuperAdminUser(adminUser);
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
      const msg = bi(
        'Format logo tidak didukung. Gunakan file PNG, JPG, atau WebP.',
        'Unsupported logo format. Please use a PNG, JPG, or WebP file.'
      );
      setLogoUploadError(msg);
      onToast(bi('Format Tidak Didukung', 'Unsupported Format'), msg, 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const msg = bi(
        'Ukuran file logo melebihi batas maksimal 2 MB.',
        'Logo file size exceeds the 2 MB maximum limit.'
      );
      setLogoUploadError(msg);
      onToast(bi('Ukuran File Terlalu Besar', 'File Too Large'), msg, 'error');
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
        bi(
          'Supabase Storage belum dikonfigurasi pada environment serverless Vercel. Logo default tetap aktif dan aman.',
          'Supabase Storage is not configured in the Vercel serverless environment. The default logo remains active and safe.'
        );
      setLogoUploadError(msg);
      onToast(
        bi('Supabase Storage Belum Dikonfigurasi', 'Supabase Storage Not Configured'),
        msg,
        'info'
      );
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
            : bi('Mode Lokal Development', 'Local Development Mode');
        setLogoUploadSuccess(
          bi(
            `Logo berhasil diunggah ke ${providerLabel} dalam format WebP${
              origKB && savedKB ? ` (${origKB} KB → ${savedKB} KB)` : ''
            }.`,
            `Logo uploaded successfully to ${providerLabel} in WebP format${
              origKB && savedKB ? ` (${origKB} KB → ${savedKB} KB)` : ''
            }.`
          )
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
          bi(
            'Supabase Storage belum dikonfigurasi pada environment serverless Vercel. Logo default tetap aktif.',
            'Supabase Storage is not configured in the Vercel serverless environment. The default logo remains active.'
          );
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
        onToast(
          bi('Supabase Storage Belum Dikonfigurasi', 'Supabase Storage Not Configured'),
          errMsg,
          'info'
        );
      } else {
        const errMsg =
          resData.error ||
          bi('Terjadi kesalahan saat mengunggah logo.', 'An error occurred while uploading the logo.');
        setLogoUploadError(errMsg);
        onToast(bi('Unggah Gagal', 'Upload Failed'), errMsg, 'error');
      }
    } catch {
      const errMsg = bi(
        'Koneksi ke server gagal saat mengunggah logo.',
        'Server connection failed while uploading the logo.'
      );
      setLogoUploadError(errMsg);
      onToast(bi('Kesalahan', 'Error'), errMsg, 'error');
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
      const msg = bi(
        'Format gambar profil tidak didukung. Gunakan PNG, JPG, atau WebP.',
        'Unsupported profile image format. Please use PNG, JPG, or WebP.'
      );
      setProfileUploadError(msg);
      onToast(bi('Format Tidak Didukung', 'Unsupported Format'), msg, 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      const msg = bi(
        'Ukuran gambar profil melebihi batas maksimal 2 MB.',
        'Profile image exceeds the 2 MB maximum limit.'
      );
      setProfileUploadError(msg);
      onToast(bi('Ukuran File Terlalu Besar', 'File Too Large'), msg, 'error');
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
            : bi('Mode Lokal Development', 'Local Development Mode');
        const msg = bi(
          `Foto profil disimpan ke ${providerLabel} dalam format WebP${
            savedKB ? ` (${savedKB} KB)` : ''
          }.`,
          `Profile photo saved to ${providerLabel} in WebP format${
            savedKB ? ` (${savedKB} KB)` : ''
          }.`
        );
        setProfileUploadSuccess(msg);
        onToast(bi('Foto Profil Diperbarui', 'Profile Photo Updated'), msg, 'success');
        await refreshMediaLibrary();
      } else {
        const msg =
          json.error ||
          bi('Gagal mengunggah gambar profil.', 'Failed to upload profile image.');
        setProfileUploadError(msg);
        onToast(bi('Gagal Unggah Foto Profil', 'Profile Photo Upload Failed'), msg, 'error');
      }
    } catch {
      const msg = bi(
        'Koneksi ke server gagal saat mengunggah foto profil.',
        'Server connection failed while uploading the profile photo.'
      );
      setProfileUploadError(msg);
      onToast(bi('Kesalahan', 'Error'), msg, 'error');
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
        onToast(
          bi('Pengaturan Disimpan', 'Settings Saved'),
          bi('Konfigurasi sistem berhasil diperbarui.', 'System configuration updated successfully.')
        );
        fetchAll();
      } else {
        onToast(
          bi('Gagal Menyimpan', 'Save Failed'),
          data.error ||
            bi('Terjadi kesalahan saat menyimpan pengaturan.', 'An error occurred while saving settings.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(bi('Kesalahan', 'Error'), err.message, 'error');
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
          bi('Harga Website Development Diperbarui', 'Website Development Pricing Updated'),
          bi(
            'Perubahan paket Website Development langsung tampil di website publik.',
            'Website Development package updates are now live on the public website.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Validasi Gagal', 'Validation Failed'),
          data.error ||
            bi('Gagal memperbarui paket Website Development.', 'Failed to update Website Development packages.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
        onToast(
          bi('Reset Berhasil', 'Reset Successful'),
          bi(
            '4 paket Website Development dikembalikan ke konfigurasi standar.',
            '4 Website Development packages restored to default configuration.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Gagal Reset', 'Reset Failed'),
          data.error || bi('Tidak dapat mereset paket.', 'Unable to reset packages.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
          bi('Harga Aplikasi Mobile Diperbarui', 'Mobile App Pricing Updated'),
          bi(
            'Perubahan paket Mobile Application Development langsung tampil di website publik.',
            'Mobile Application Development package updates are now live on the public website.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Validasi Gagal', 'Validation Failed'),
          data.error ||
            bi(
              'Gagal memperbarui paket Mobile Application Development.',
              'Failed to update Mobile Application Development packages.'
            ),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
          bi('Reset Berhasil', 'Reset Successful'),
          bi(
            '4 paket Mobile Application Development & tabel harga platform dikembalikan ke standar.',
            '4 Mobile Application Development packages and platform pricing table restored to defaults.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Gagal Reset', 'Reset Failed'),
          data.error ||
            bi('Tidak dapat mereset paket Aplikasi Mobile.', 'Unable to reset Mobile App packages.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
          bi('Harga Google Ads Diperbarui', 'Google Ads Pricing Updated'),
          bi(
            'Perubahan paket Digital Marketing langsung tampil di halaman Harga publik.',
            'Digital Marketing package updates are now live on the public Pricing page.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Validasi Gagal', 'Validation Failed'),
          data.error || bi('Gagal memperbarui paket Google Ads.', 'Failed to update Google Ads packages.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
        onToast(
          bi('Reset Berhasil', 'Reset Successful'),
          bi(
            '4 paket Google Ads Management dikembalikan ke standar.',
            '4 Google Ads Management packages restored to defaults.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Gagal Reset', 'Reset Failed'),
          data.error || bi('Tidak dapat mereset paket Google Ads.', 'Unable to reset Google Ads packages.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
          bi('Katalog Layanan Diperbarui', 'Services Catalog Updated'),
          bi(
            'Perubahan layanan Website, Mobile Application & Digital Marketing telah disimpan.',
            'Updates to Website, Mobile Application & Digital Marketing services have been saved.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Validasi Gagal', 'Validation Failed'),
          data.error || bi('Gagal memperbarui katalog layanan.', 'Failed to update services catalog.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
        onToast(
          bi('Reset Berhasil', 'Reset Successful'),
          bi(
            'Seluruh 27 layanan standar (8 Web + 11 Mobile + 8 DM) berhasil dipulihkan.',
            'All 27 default services (8 Web + 11 Mobile + 8 DM) have been restored.'
          )
        );
        await refreshLogs();
      } else {
        onToast(
          bi('Gagal Reset', 'Reset Failed'),
          data.error || bi('Tidak dapat mereset katalog layanan.', 'Unable to reset services catalog.'),
          'error'
        );
      }
    } catch (err: any) {
      onToast(
        bi('Kesalahan', 'Error'),
        err.message || bi('Gagal menghubungi server.', 'Failed to reach the server.'),
        'error'
      );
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
          {
            id: 'pricing',
            label: `${bi('Harga Website', 'Website Pricing')} (${pricingPackages.length})`,
          },
          {
            id: 'mobile-pricing',
            label: `${bi('Harga Aplikasi Mobile', 'Mobile App Pricing')} (${mobilePackages.length})`,
          },
          {
            id: 'dm-pricing',
            label: `${bi('Harga Digital Marketing', 'Digital Marketing Pricing')} (${dmPackages.length})`,
          },
          {
            id: 'services',
            label: `${bi('Layanan Publik', 'Public Services')} (${servicesCatalog.length})`,
          },
          {
            id: 'media-storage',
            label: `${bi('Media & Portofolio', 'Media & Portfolio')} (${mediaAssets.length})`,
          },
        ]
      : [
          { id: 'company', label: bi('Profil Perusahaan', 'Company Profile') },
          {
            id: 'media-storage',
            label: `${bi('Media & Supabase Storage', 'Media & Supabase Storage')} (${mediaAssets.length})`,
          },
          { id: 'users-roles', label: bi('Pengguna & Peran', 'Users & Roles') },
          {
            id: 'portal-security',
            label: bi('Portal Klien & Keamanan', 'Client Portal & Security'),
          },
          { id: 'integrations', label: bi('Integrasi & Sistem', 'Integrations & System') },
          { id: 'logs', label: `${bi('Log Audit', 'Audit Logs')} (${logs.length})` },
        ];

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col gap-3">
        {sectionMode === 'settings' && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="type-h2 font-heading font-extrabold text-[#171E24]">
                {bi('Pengaturan', 'Settings')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {bi(
                  'Kelola profil perusahaan, akun admin & hak akses, tim internal, integrasi, dan konfigurasi website.',
                  'Manage company profile, admin accounts & permissions, internal team, integrations, and website config.'
                )}
              </p>
            </div>
            {onNavigate && (
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/website-demo')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                >
                  {bi('Demo Produk', 'Product Demos')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/marketing')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                >
                  {bi('Promosi', 'Promotions')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/team')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                >
                  {bi('Tim Internal', 'Internal Team')}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/settings?mode=public-content')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                >
                  {bi('Harga & Konten Website', 'Pricing & Web Content')}
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin/system-health')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer whitespace-nowrap"
                  >
                    {bi('Sistem & Log', 'System & Logs')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Clean Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label={
            sectionMode === 'public-content'
              ? bi('Konten Publik', 'Public Content')
              : bi('Pengaturan Sistem', 'System Settings')
          }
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
              {bi(
                'Kelola paket harga, katalog layanan, serta tinjau halaman Portofolio & Showcase publik secara langsung.',
                'Manage pricing packages, the services catalog, and preview public Portfolio & Showcase pages directly.'
              )}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('/portfolio')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
              >
                {bi('Lihat Portofolio Publik', 'View Public Portfolio')}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/pricing/website-development')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
              >
                {bi('Lihat Harga Publik', 'View Public Pricing')}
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
                {bi(
                  'Harga Website Development (Proyek Sekali Bayar)',
                  'Website Development Pricing (One-Time Project)'
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Kelola 4 paket pembuatan website dan aplikasi kustom. Perubahan langsung tayang di /pricing/website-development dan Beranda.',
                  'Manage 4 custom website and web application packages. Changes go live immediately on /pricing/website-development and the Homepage.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingPricing}
                onClick={handleResetPricing}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {bi('Reset Standar', 'Reset Defaults')}
              </button>
              <button
                type="submit"
                disabled={savingPricing}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingPricing
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Simpan Harga Website', 'Save Website Pricing')}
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
                        ID: {pkg.id} · {pkg.priceDisplay} · {bi('Sekali Bayar', 'One-Time')}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => movePackageOrder(idx, -1)}
                        disabled={idx === 0}
                        title={bi('Naikkan urutan', 'Move up')}
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePackageOrder(idx, 1)}
                        disabled={idx === pricingPackages.length - 1}
                        title={bi('Turunkan urutan', 'Move down')}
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
                      <span>{bi('Paling Populer', 'Most Popular')}</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pkg.isActive !== false}
                        onChange={(e) => updatePackageField(idx, 'isActive', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>
                        {pkg.isActive !== false ? bi('Aktif', 'Active') : bi('Nonaktif', 'Inactive')}
                      </span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Nama Paket', 'Package Name')}
                    </label>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => updatePackageField(idx, 'name', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Harga Numerik (IDR)', 'Numeric Price (IDR)')}
                    </label>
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Tampilan Harga', 'Display Price')}
                    </label>
                    <input
                      type="text"
                      value={pkg.priceDisplay}
                      onChange={(e) => updatePackageField(idx, 'priceDisplay', e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Label Tombol CTA', 'CTA Button Label')}
                    </label>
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Deskripsi Paket', 'Package Description')}
                    </label>
                    <textarea
                      rows={2}
                      value={pkg.description}
                      onChange={(e) => updatePackageField(idx, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">
                        {bi('Label Badge', 'Badge Label')}
                      </label>
                      <input
                        type="text"
                        placeholder="MOST POPULAR"
                        value={pkg.badgeLabel || ''}
                        onChange={(e) => updatePackageField(idx, 'badgeLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">
                        {bi('Estimasi Pengerjaan', 'Estimated Timeline')}
                      </label>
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
                      {bi(
                        'Daftar Fitur Lengkap (1 fitur per baris)',
                        'Full Feature List (1 feature per line)'
                      )}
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
                      {bi(
                        'Ringkasan Fitur di Kartu (maks. 6 baris)',
                        'Card Feature Summary (max. 6 lines)'
                      )}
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
                {bi(
                  'Harga Mobile Application Development (Android & iOS)',
                  'Mobile Application Development Pricing (Android & iOS)'
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Kelola 4 paket pengembangan aplikasi mobile, platform default, harga Android / iOS / Android + iOS, fitur, dan CTA. Perubahan langsung tayang di /pricing/mobile-application-development.',
                  'Manage 4 mobile app development packages, default platforms, Android / iOS / Android + iOS pricing, features, and CTAs. Changes go live immediately on /pricing/mobile-application-development.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingMobilePricing}
                onClick={handleResetMobilePricing}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {bi('Reset Standar', 'Reset Defaults')}
              </button>
              <button
                type="submit"
                disabled={savingMobilePricing}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingMobilePricing
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Simpan Harga Aplikasi Mobile', 'Save Mobile App Pricing')}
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
                        title={bi('Naikkan urutan', 'Move up')}
                        aria-label={bi('Naikkan urutan', 'Move up')}
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMobilePackageOrder(idx, 1)}
                        disabled={idx === mobilePackages.length - 1}
                        title={bi('Turunkan urutan', 'Move down')}
                        aria-label={bi('Turunkan urutan', 'Move down')}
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
                      <span>{bi('Paling Populer', 'Most Popular')}</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pkg.isActive !== false}
                        onChange={(e) => updateMobilePackageField(idx, 'isActive', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>
                        {pkg.isActive !== false ? bi('Aktif', 'Active') : bi('Nonaktif', 'Inactive')}
                      </span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Nama Paket', 'Package Name')}
                    </label>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => updateMobilePackageField(idx, 'name', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Platform Default', 'Default Platform')}
                    </label>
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Harga Dasar (IDR)', 'Base Price (IDR)')}
                    </label>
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Tampilan Harga Default', 'Default Price Display')}
                    </label>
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
                    {bi(
                      'Harga Berdasarkan Platform (Tabel Perbandingan)',
                      'Pricing by Platform (Comparison Table)'
                    )}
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Deskripsi Paket', 'Package Description')}
                    </label>
                    <textarea
                      rows={2}
                      value={pkg.description}
                      onChange={(e) => updateMobilePackageField(idx, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">
                        {bi('Label Tombol CTA', 'CTA Button Label')}
                      </label>
                      <input
                        type="text"
                        value={pkg.ctaLabel}
                        onChange={(e) => updateMobilePackageField(idx, 'ctaLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">
                        {bi('Label Badge', 'Badge Label')}
                      </label>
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
                    {bi(
                      'Daftar Fitur Pengembangan (1 fitur per baris)',
                      'Development Feature List (1 feature per line)'
                    )}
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
                {bi(
                  'Harga Digital Marketing — Pengelolaan Google Ads (Bulanan)',
                  'Digital Marketing Pricing — Google Ads Management (Monthly)'
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Kelola paket biaya pengelolaan bulanan, kuota kampanye, fitur, dan CTA. Label wajib "Biaya Pengelolaan Saja — Belum Termasuk Anggaran Iklan" selalu dijaga otomatis.',
                  'Manage monthly management fee packages, campaign quotas, features, and CTAs. The mandatory "Management Fee Only — Advertising Budget Not Included" label is automatically preserved.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingDmPricing}
                onClick={handleResetDmPricing}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {bi('Reset Standar', 'Reset Defaults')}
              </button>
              <button
                type="submit"
                disabled={savingDmPricing}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingDmPricing
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Simpan Harga Digital Marketing', 'Save Digital Marketing Pricing')}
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
                        title={bi('Naikkan urutan', 'Move up')}
                        aria-label={bi('Naikkan urutan', 'Move up')}
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4 block" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDmPackageOrder(idx, 1)}
                        disabled={idx === dmPackages.length - 1}
                        title={bi('Turunkan urutan', 'Move down')}
                        aria-label={bi('Turunkan urutan', 'Move down')}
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
                      <span>{bi('Paling Populer', 'Most Popular')}</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={pkg.isActive !== false}
                        onChange={(e) => updateDmPackageField(idx, 'isActive', e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                      />
                      <span>
                        {pkg.isActive !== false ? bi('Aktif', 'Active') : bi('Nonaktif', 'Inactive')}
                      </span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Nama Paket', 'Package Name')}
                    </label>
                    <input
                      type="text"
                      value={pkg.name}
                      onChange={(e) => updateDmPackageField(idx, 'name', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Biaya Pengelolaan (IDR/bln)', 'Management Fee (IDR/mo)')}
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Kuota Kampanye', 'Campaign Quota')}
                    </label>
                    <input
                      type="text"
                      value={pkg.campaignQuota}
                      onChange={(e) => updateDmPackageField(idx, 'campaignQuota', e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Periode Tagihan', 'Billing Period')}
                    </label>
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Deskripsi Paket', 'Package Description')}
                    </label>
                    <textarea
                      rows={2}
                      value={pkg.description}
                      onChange={(e) => updateDmPackageField(idx, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">
                        {bi('Label Tombol CTA', 'CTA Button Label')}
                      </label>
                      <input
                        type="text"
                        value={pkg.ctaLabel}
                        onChange={(e) => updateDmPackageField(idx, 'ctaLabel', e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-navy mb-1">
                        {bi('Label Badge', 'Badge Label')}
                      </label>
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
                    {bi(
                      'Ruang Lingkup & Fitur Pengelolaan (1 item per baris)',
                      'Management Scope & Features (1 item per line)'
                    )}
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
                {bi(
                  'Katalog Layanan Publik (Website, Mobile Application & Digital Marketing)',
                  'Public Services Catalog (Website, Mobile Application & Digital Marketing)'
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Edit judul, deskripsi, fitur cakupan, CTA, dan status aktif masing-masing layanan per kategori.',
                  'Edit titles, descriptions, scope features, CTAs, and active status for each service by category.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={savingServices}
                onClick={handleResetServices}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {bi('Reset Standar', 'Reset Defaults')}
              </button>
              <button
                type="submit"
                disabled={savingServices}
                className="px-5 py-2 rounded-lg bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {savingServices
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Simpan Katalog Layanan', 'Save Services Catalog')}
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
                    <span>
                      {srv.isActive !== false ? bi('Aktif', 'Active') : bi('Nonaktif', 'Inactive')}
                    </span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Judul Layanan', 'Service Title')}
                    </label>
                    <input
                      type="text"
                      value={srv.title}
                      onChange={(e) => updateServiceField(srv.id, 'title', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Label CTA', 'CTA Label')}
                    </label>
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
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Deskripsi', 'Description')}
                    </label>
                    <textarea
                      rows={3}
                      value={srv.description}
                      onChange={(e) => updateServiceField(srv.id, 'description', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-navy mb-1">
                      {bi('Cakupan / Fitur Utama (1 per baris)', 'Core Scope / Features (1 per line)')}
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
              {bi('Profil Perusahaan & Rekening Bank', 'Company Profile & Bank Account')}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">
                  {bi('Nama Perusahaan', 'Company Name')}
                </label>
                <input
                  type="text"
                  value={settings?.studioName || settings?.companyName || 'Smart Tech Digital Indonesia'}
                  onChange={(e) => setSettings({ ...settings, studioName: e.target.value, companyName: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">
                  {bi('Email Resmi', 'Official Email')}
                </label>
                <input
                  type="email"
                  value={settings?.studioEmail || settings?.email || 'info@smarttechindo.com'}
                  onChange={(e) => setSettings({ ...settings, studioEmail: e.target.value, email: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-[#2F70F2]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#171E24] mb-1">
                  {bi('Bank Penerima', 'Beneficiary Bank')}
                </label>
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
                <label className="block text-xs font-semibold text-[#171E24] mb-1">
                  {bi('Nomor Rekening', 'Account Number')}
                </label>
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
                <label className="block text-xs font-semibold text-[#171E24] mb-1">
                  {bi('Atas Nama', 'Account Holder')}
                </label>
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
                {saving
                  ? bi('Menyimpan...', 'Saving...')
                  : bi('Simpan Profil Perusahaan', 'Save Company Profile')}
              </button>
            </div>
          </form>

          {/* Official Brand Logo Upload (Supabase Storage + Auto WebP) */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-bold text-base text-[#171E24]">
                  {bi('Logo Resmi Smart Tech', 'Official Smart Tech Logo')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {bi(
                    'Konversi otomatis ke WebP responsif dan tersimpan permanen di Supabase Storage (URL disimpan di PostgreSQL).',
                    'Automatically converted to responsive WebP and stored permanently in Supabase Storage (URL persisted in PostgreSQL).'
                  )}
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
                    ? `${bi('Supabase Storage Aktif', 'Supabase Storage Active')}${mediaStorageStatus.bucketName ? ` (${mediaStorageStatus.bucketName})` : ''}`
                    : mediaStorageStatus.writable
                      ? bi('Mode Lokal Development', 'Local Development Mode')
                      : bi('Supabase Storage Belum Dikonfigurasi', 'Supabase Storage Not Configured')}
                </span>
              )}
            </div>

            {mediaStorageStatus && !mediaStorageStatus.writable && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 leading-relaxed space-y-1">
                <strong className="font-semibold block">
                  {bi('Supabase Storage Belum Dikonfigurasi', 'Supabase Storage Not Configured')}
                </strong>
                <p>
                  {mediaStorageStatus.message ||
                    bi(
                      'Environment serverless Vercel bersifat read-only. Logo resmi aktif tetap menggunakan aset statis /images/smart-tech-logo.png hingga environment variables Supabase Storage diisi.',
                      'The Vercel serverless environment is read-only. The active brand logo will continue using the static /images/smart-tech-logo.png asset until Supabase Storage environment variables are configured.'
                    )}
                </p>
                {mediaStorageStatus.missingEnvVars.length > 0 && (
                  <p className="font-mono text-[11px]">
                    {bi('Variabel belum diisi:', 'Missing variables:')}{' '}
                    {mediaStorageStatus.missingEnvVars.join(', ')}
                  </p>
                )}
              </div>
            )}

            {logoUploadError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
              >
                <strong className="font-semibold">{bi('Unggah Gagal:', 'Upload Failed:')}</strong>{' '}
                {logoUploadError}
              </div>
            )}

            {logoUploadSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                <strong className="font-semibold">
                  {bi('Unggah Berhasil:', 'Upload Successful:')}
                </strong>{' '}
                {logoUploadSuccess}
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
                    alt={bi('Pratinjau Logo Smart Tech', 'Smart Tech Logo Preview')}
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
                    {bi(
                      'Pilih File Logo Baru (PNG / JPG / WebP — Maks. 2 MB)',
                      'Select New Logo File (PNG / JPG / WebP — Max. 2 MB)'
                    )}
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
                    {isUploadingLogo
                      ? bi('Mengonversi WebP & Mengunggah...', 'Converting to WebP & Uploading...')
                      : bi('Terapkan Logo Baru', 'Apply New Logo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('media-storage')}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
                  >
                    {bi('Kelola Portofolio & Media Storage', 'Manage Portfolio & Media Storage')}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Company / Admin Profile Image Upload */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="font-heading font-bold text-base text-[#171E24]">
                {bi('Gambar Profil Perusahaan / Admin', 'Company / Admin Profile Image')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Unggah gambar profil resmi (otomatis dikonversi ke WebP, maks. 2 MB) dengan URL permanen di PostgreSQL.',
                  'Upload an official profile image (automatically converted to WebP, max. 2 MB) with a permanent URL in PostgreSQL.'
                )}
              </p>
            </div>

            {profileUploadError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800"
              >
                <strong className="font-semibold">
                  {bi('Gagal Unggah Profil:', 'Profile Upload Failed:')}
                </strong>{' '}
                {profileUploadError}
              </div>
            )}

            {profileUploadSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
                <strong className="font-semibold">
                  {bi('Unggah Berhasil:', 'Upload Successful:')}
                </strong>{' '}
                {profileUploadSuccess}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-200 bg-[#F0F7FF] flex items-center justify-center shrink-0">
                {activeProfileImageUrl ? (
                  <img
                    src={activeProfileImageUrl}
                    alt={bi('Foto Profil Perusahaan', 'Company Profile Photo')}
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
                    {bi(
                      'Mengonversi ke WebP dan mengunggah gambar profil...',
                      'Converting to WebP and uploading profile image...'
                    )}
                  </p>
                ) : activeProfileImageUrl ? (
                  <p className="text-[11px] font-mono text-slate-500 truncate">
                    {bi('URL aktif:', 'Active URL:')} {activeProfileImageUrl}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    {bi(
                      'Belum ada foto profil kustom yang diunggah.',
                      'No custom profile photo has been uploaded yet.'
                    )}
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
                {bi('Pengguna Admin & Sesi Aktif', 'Admin Users & Active Session')}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {bi(
                  'Akun administrator yang terautentikasi untuk mengakses Pusat Kendali Smart Tech.',
                  'Authenticated administrator account with access to the Smart Tech Control Center.'
                )}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#F0F7FF] border border-slate-200">
              <div>
                <p className="font-semibold text-sm text-[#171E24]">
                  {adminUser?.name || bi('Administrator Smart Tech', 'Smart Tech Administrator')}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {adminUser?.email || 'admin@smarttech.id'} · {bi('Peran', 'Role')}:{' '}
                  {translateRole(adminUser?.role || 'Super Admin')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-emerald-700">
                  {bi('Terautentikasi (Sesi HttpOnly)', 'Authenticated (HttpOnly Session)')}
                </span>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('/admin/users-roles')}
                    className="px-3 py-1.5 rounded-lg bg-[#2F70F2] text-white text-xs font-semibold cursor-pointer"
                  >
                    {bi('Kelola Pengguna & Matriks RBAC', 'Manage Users & RBAC Matrix')}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <h3 className="font-heading font-bold text-base text-[#171E24]">
              {bi('Matriks Peran & Hak Akses', 'Roles & Permissions Matrix')}
            </h3>
            <div className="divide-y divide-slate-100 text-xs">
              {[
                {
                  role: bi('Super Admin', 'Super Admin'),
                  scope: bi(
                    'Akses penuh: Ringkasan, Prospek & Penjualan, Persetujuan Demo, Proyek, Keuangan, Website & Demo, Pengaturan & Log Audit.',
                    'Full access: Overview, Leads & Sales, Demo Approvals, Projects, Finance, Website & Demo, Settings & Audit Logs.'
                  ),
                },
                {
                  role: bi('PIC Penjualan / Pemasaran', 'Sales / Marketing PIC'),
                  scope: bi(
                    'Mengelola Prospek, tindak lanjut WhatsApp/Email, Proposal, dan peninjauan antrean Permintaan Demo.',
                    'Manages Leads, WhatsApp/Email follow-ups, Proposals, and Demo Request review queues.'
                  ),
                },
                {
                  role: bi('Operasional Proyek', 'Project Operations'),
                  scope: bi(
                    'Mengelola Proyek, Milestone, Tugas Sprint, Revisi, Dokumen Proyek, dan Jadwal.',
                    'Manages Projects, Milestones, Sprint Tasks, Revisions, Project Documents, and Schedules.'
                  ),
                },
                {
                  role: bi('Pengguna Portal Klien', 'Client Portal User'),
                  scope: bi(
                    'Akses terbatas khusus klien untuk melihat progres proyek, berkas hasil kerja, dan faktur miliknya di /portal.',
                    'Restricted client-only access to view project progress, deliverable files, and invoices at /portal.'
                  ),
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
              {bi('Pengaturan Portal Klien & Keamanan', 'Client Portal & Security Settings')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Konfigurasi keamanan akses portal, persetujuan demo 168 jam, dan kontrol akses pengujian.',
                'Configure portal access security, 168-hour demo approvals, and testing access controls.'
              )}
            </p>
          </div>

          <div className="p-4 bg-[#F0F7FF] rounded-xl border border-slate-200 space-y-1.5 text-xs">
            <p className="font-semibold text-[#171E24]">
              {bi('Endpoint Portal Klien:', 'Client Portal Endpoint:')} /portal
            </p>
            <p className="text-slate-600">
              {bi(
                'Klien dapat memantau progres milestone, mengunduh dokumen yang diizinkan, serta mengecek status faktur termin menggunakan kode akses / akun klien.',
                'Clients can track milestone progress, download authorized documents, and check installment invoice status using their access code or client account.'
              )}
            </p>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/portal')}
                className="inline-flex items-center gap-1 text-[#2F70F2] font-semibold hover:underline cursor-pointer pt-1"
              >
                <span>{bi('Buka Portal Klien', 'Open Client Portal')}</span>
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
                  {bi(
                    'Aktifkan Tombol "Akses Demo" pada Halaman Masuk Portal (Production Override)',
                    'Enable "Demo Access" Button on Portal Login Page (Production Override)'
                  )}
                </span>
                <span className="block text-[11px] text-slate-500 leading-relaxed">
                  {bi(
                    'Secara default fitur informasi akses pengujian hanya aktif di lingkungan development/staging dan nonaktif otomatis di production. Centang hanya jika diperlukan sementara saat pengujian.',
                    'By default, test access info is only active in development/staging environments and automatically disabled in production. Check only if temporarily required during testing.'
                  )}
                </span>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-lg border border-slate-200">
              <span className="font-semibold text-[#171E24] block">
                {bi('Kebijakan Gerbang Akses Demo', 'Demo Access Gate Policy')}
              </span>
              <span className="text-slate-500 mt-0.5 block">
                {bi(
                  'Wajib persetujuan admin sebelum token akses 168 jam aktif.',
                  'Admin approval is required before the 168-hour access token becomes active.'
                )}
              </span>
            </div>
            <div className="p-3.5 rounded-lg border border-slate-200">
              <span className="font-semibold text-[#171E24] block">
                {bi('Sesi & Enkripsi Kata Sandi', 'Session & Password Hashing')}
              </span>
              <span className="text-slate-500 mt-0.5 block">
                {bi(
                  'Token sesi sisi server & kata sandi terenkripsi scrypt.',
                  'Server-side session tokens & scrypt-hashed passwords.'
                )}
              </span>
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] bg-[#2F70F2] hover:bg-[#255ED4] text-white text-xs font-semibold px-5 py-2 rounded-lg cursor-pointer disabled:opacity-50"
            >
              {saving
                ? bi('Menyimpan...', 'Saving...')
                : bi('Simpan Pengaturan Keamanan', 'Save Security Settings')}
            </button>
          </div>
        </form>
      )}

      {/* TAB: INTEGRATIONS & SYSTEM CONFIGURATION */}
      {activeTab === 'integrations' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="font-heading font-bold text-base text-[#171E24]">
              {bi('Integrasi & Konfigurasi Sistem', 'Integrations & System Configuration')}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {bi(
                'Ringkasan integrasi operasional Smart Tech yang sedang aktif.',
                'Summary of active Smart Tech operational integrations.'
              )}
            </p>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {[
              {
                name: bi('CRM & Gerbang Akses Demo (168 Jam)', 'CRM & Demo Access Gate (168 Hours)'),
                desc: bi(
                  'Sinkronisasi otomatis registrasi demo ke Prospek CRM, antrean persetujuan admin, dan notifikasi kedaluwarsa.',
                  'Automatic sync of demo registrations to CRM Leads, admin approval queues, and expiration alerts.'
                ),
                status: bi('Aktif', 'Active'),
              },
              {
                name: bi('Template Tindak Lanjut WhatsApp', 'WhatsApp Follow-Up Templates'),
                desc: bi(
                  'Tautan tindak lanjut WhatsApp langsung dari Ringkasan, Prospek & Penjualan, dan Permintaan Persetujuan Demo.',
                  'Direct WhatsApp follow-up links from Overview, Leads & Sales, and Demo Approval Requests.'
                ),
                status: bi('Aktif', 'Active'),
              },
              {
                name: bi('Layanan Notifikasi Email', 'Email Notification Service'),
                desc: bi(
                  'Pengiriman email konfirmasi pengajuan demo, persetujuan, penolakan, dan tindak lanjut prospek.',
                  'Sends demo request confirmation, approval, rejection, and lead follow-up emails.'
                ),
                status: bi('Terkonfigurasi', 'Configured'),
              },
              {
                name: bi('Penagihan Manual & Transfer Bank', 'Manual Invoicing & Bank Transfer'),
                desc: bi(
                  'Alur penagihan uang muka (DP), termin proyek, pelunasan akhir, dan verifikasi transfer internal.',
                  'Workflow for down payments, milestone installments, final settlements, and internal transfer verification.'
                ),
                status: bi('Aktif', 'Active'),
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
                {bi(
                  'Pengaturan katalog layanan & paket harga publik tersedia pada menu Website & Demo.',
                  'Public service catalog & pricing package settings are available under the Website & Demo menu.'
                )}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/admin/website-demo')}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#2F70F2] text-xs font-semibold text-[#171E24] hover:text-[#2F70F2] cursor-pointer"
              >
                {bi('Buka Website & Demo', 'Open Website & Demo')}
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
              {bi('Audit Aktivitas Sistem', 'System Activity Audit')} ({logs.length})
            </h3>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/admin/audit-logs')}
                className="px-3 py-1.5 rounded-lg bg-[#172554] text-white text-xs font-semibold cursor-pointer"
              >
                {bi(
                  'Buka Log Audit & Impersonasi Lengkap',
                  'Open Full Audit Logs & Impersonation'
                )}
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
            {logs.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                {bi('Belum ada log audit.', 'No audit logs yet.')}
              </p>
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
                    <span>
                      {new Date(log.timestamp).toLocaleString(lang === 'en' ? 'en-US' : 'id-ID')}
                    </span>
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
