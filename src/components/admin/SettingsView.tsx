import React, { useState, useEffect } from 'react';
import type { ActivityLog } from '../../types';
import type {
  PricingPackageConfig,
  MobileAppPackageConfig,
  MobilePlatformOption,
  DigitalMarketingPackageConfig,
} from '../../data/pricingPackages';
import { formatPackagePrice } from '../../data/pricingPackages';
import type { ServiceCatalogItem, ServiceLineCategory } from '../../data/servicesCatalog';
import { adminFetch } from '../../lib/adminAuthClient';

interface SettingsViewProps {
  onToast: (title: string, msg: string, type?: 'success' | 'info' | 'error') => void;
}

type SettingsTab = 'pricing' | 'mobile-pricing' | 'dm-pricing' | 'services' | 'company' | 'logs';

export const SettingsView: React.FC<SettingsViewProps> = ({ onToast }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('pricing');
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
      const [sRes, pRes, mobRes, dmRes, srvRes, lRes] = await Promise.all([
        adminFetch('/api/admin/settings'),
        adminFetch('/api/admin/pricing'),
        adminFetch('/api/admin/pricing/mobile-application'),
        adminFetch('/api/admin/pricing/digital-marketing'),
        adminFetch('/api/admin/services'),
        adminFetch('/api/admin/activity-logs'),
      ]);
      const [sData, pData, mobData, dmData, srvData, lData] = await Promise.all([
        sRes.json(),
        pRes.json(),
        mobRes.json(),
        dmRes.json(),
        srvRes.json(),
        lRes.json(),
      ]);
      if (sData.success) setSettings(sData.data);
      if (pData.success && Array.isArray(pData.data)) setPricingPackages(pData.data);
      if (mobData.success && Array.isArray(mobData.data)) setMobilePackages(mobData.data);
      if (dmData.success && Array.isArray(dmData.data)) setDmPackages(dmData.data);
      if (srvData.success && Array.isArray(srvData.data)) setServicesCatalog(srvData.data);
      if (lData.success) setLogs(lData.data || []);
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

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-navy">
            Pengaturan Layanan, Paket Harga &amp; Sistem
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola paket Website Development, Mobile Application Development, Google Ads Management (Digital Marketing), katalog layanan, profil studio, dan audit sistem.
          </p>
        </div>

        {/* Clean Segmented Tab Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl self-start">
          <button
            type="button"
            onClick={() => setActiveTab('pricing')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'pricing' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            Website Pricing ({pricingPackages.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mobile-pricing')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'mobile-pricing' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            Mobile App Pricing ({mobilePackages.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('dm-pricing')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'dm-pricing' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            Digital Marketing Pricing ({dmPackages.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('services')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'services' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            Layanan ({servicesCatalog.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('company')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'company' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            Profil &amp; Rekening
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logs')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'logs' ? 'bg-navy text-white' : 'text-slate-600 hover:text-navy'
            }`}
          >
            Log Audit ({logs.length})
          </button>
        </div>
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
                        <span className="material-symbols-outlined text-base block">arrow_upward</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => movePackageOrder(idx, 1)}
                        disabled={idx === pricingPackages.length - 1}
                        title="Turunkan urutan"
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base block">arrow_downward</span>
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
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base block">arrow_upward</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMobilePackageOrder(idx, 1)}
                        disabled={idx === mobilePackages.length - 1}
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base block">arrow_downward</span>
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
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base block">arrow_upward</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDmPackageOrder(idx, 1)}
                        disabled={idx === dmPackages.length - 1}
                        className="p-1 text-slate-600 hover:text-navy disabled:opacity-30 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base block">arrow_downward</span>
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

      {/* TAB 4: COMPANY PROFILE & BANK */}
      {activeTab === 'company' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6"
        >
          <h3 className="font-heading font-bold text-base text-navy pb-3 border-b border-slate-100">
            Profil Perusahaan &amp; Rekening Bank
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Nama Studio</label>
              <input
                type="text"
                value={settings?.studioName || settings?.companyName || 'Smart Tech Digital Indonesia'}
                onChange={(e) => setSettings({ ...settings, studioName: e.target.value, companyName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Email Resmi</label>
              <input
                type="email"
                value={settings?.studioEmail || settings?.email || 'halo@smarttech.id'}
                onChange={(e) => setSettings({ ...settings, studioEmail: e.target.value, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Bank Penerima</label>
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
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Nomor Rekening</label>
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
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg outline-none focus:border-blue"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-navy mb-1">Atas Nama</label>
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
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg outline-none focus:border-blue"
              />
            </div>
          </div>

          <div className="p-4 bg-ice rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-navy flex items-center gap-1.5">
                <span className="material-symbols-outlined text-blue text-sm">receipt_long</span>
                <span>Model Bisnis Smart Tech: Lead Generation &amp; Konsultasi</span>
              </span>
              <span className="text-[11px] font-mono font-semibold text-blue">Manual Invoicing</span>
            </div>
            <p className="text-xs text-slate-500">
              Penjualan layanan Website Development &amp; Digital Marketing menggunakan alur Proposal Penawaran dan Tagihan Manual (Transfer Bank / BAST).
            </p>
          </div>

          <div className="flex justify-end pt-3 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="bg-blue hover:bg-blue-hover text-white text-xs font-semibold px-6 py-2.5 rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      )}

      {/* TAB 5: ACTIVITY LOGS */}
      {activeTab === 'logs' && (
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <h3 className="font-heading font-bold text-base text-navy">
            Audit Aktivitas Sistem ({logs.length})
          </h3>

          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {logs.map((log) => (
              <div key={log.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                <div>
                  <span className="font-semibold text-navy">{log.action}</span>
                  <p className="text-slate-500 mt-0.5">{log.details}</p>
                </div>
                <div className="text-right shrink-0 font-mono text-[10px] text-slate-400">
                  <span className="block text-navy font-semibold">{log.user}</span>
                  <span>{new Date(log.timestamp).toLocaleString('id-ID')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
