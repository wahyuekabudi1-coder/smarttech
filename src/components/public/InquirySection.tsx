import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { type Language, translations } from '../../i18n';
import {
  getLeadAttribution,
  getStoredReferralAttribution,
  saveReferralAttribution,
} from '../../lib/leadTracking';
import {
  PRICING_PACKAGES,
  MOBILE_APP_PACKAGES,
  DIGITAL_MARKETING_PACKAGES,
  type PricingPackageConfig,
  type MobileAppPackageConfig,
  type MobilePlatformOption,
  type DigitalMarketingPackageConfig,
} from '../../data/pricingPackages';
import type { LeadSourceCategory } from '../../types';

type ConsultationServiceLine =
  | 'Website Development'
  | 'Mobile Application Development'
  | 'Digital Marketing';

const MOBILE_PLATFORM_OPTIONS: MobilePlatformOption[] = ['Android', 'iOS', 'Android + iOS'];

interface InquirySectionProps {
  currentLang: Language;
  prefillCategory?: string;
  prefillIndustry?: string;
  prefillServiceInterest?: string;
  prefillMessage?: string;
  prefillRequestType?: string;
  prefillLeadSource?: LeadSourceCategory;
  prefillInterestSource?: string;
  prefillPackageName?: string;
  prefillPackagePrice?: string;
  prefillBudget?: string;
  prefillIsEnterprise?: boolean;
  prefillServiceLine?: ConsultationServiceLine | '';
  prefillServiceSubcategory?: string;
  prefillCampaignQuota?: string;
  prefillSelectedPlatform?: MobilePlatformOption | '';
  onSuccessToast: (title: string, msg: string) => void;
}

const AD_BUDGET_OPTIONS = [
  'Rp3–5 juta / bulan',
  'Rp5–10 juta / bulan',
  'Rp10–25 juta / bulan',
  'Rp25–50 juta / bulan',
  'Di atas Rp50 juta / bulan',
  'Belum menentukan',
] as const;

const OPTIONAL_ADDON_FEATURES = [
  'Domain & Hosting',
  'Multi-Bahasa (ID / EN)',
  'Integrasi Payment Gateway',
  'Integrasi Ongkir / Kurir',
  'Copywriting Konten',
  'Kontrak Maintenance Berkala',
] as const;

export const INDUSTRY_OPTIONS = [
  'Retail / E-commerce',
  'Food & Beverage',
  'Travel & Tourism',
  'Property',
  'Professional Services',
  'Education',
  'Healthcare',
  'Other',
] as const;

export const SERVICE_INTEREST_OPTIONS = [
  'Website Company Profile',
  'Custom Website / Web Application',
  'E-commerce Website',
  'Mobile Application Development',
  'Sistem Informasi / Dashboard',
  'Digital Marketing',
  'SEO Optimization',
  'Website Redesign',
  'Belum tahu, ingin konsultasi',
] as const;

export const REQUEST_TYPE_OPTIONS = [
  'Minta Demo',
  'Konsultasi Proyek',
  'Minta Penawaran Harga',
  'Informasi Layanan',
] as const;

export const BUDGET_OPTIONS = [
  'Di bawah Rp3 juta',
  'Rp3–5 juta',
  'Rp5–10 juta',
  'Rp10–20 juta',
  'Rp20–50 juta',
  'Rp50–100 juta',
  'Di atas Rp50 juta',
  'Di atas Rp100 juta',
  'Belum menentukan',
] as const;

export const TIMELINE_OPTIONS = [
  'Secepatnya',
  'Dalam 1 bulan',
  'Dalam 1–3 bulan',
  'Masih tahap perencanaan',
] as const;

export const FOLLOWUP_PREFERENCE_OPTIONS = [
  'WhatsApp',
  'Email',
  'Tidak ingin dihubungi dahulu, hanya meminta informasi',
] as const;

function mapCategoryToService(category?: string): string {
  switch (category) {
    case 'website':
      return 'Website Company Profile';
    case 'ecommerce':
      return 'E-commerce Website';
    case 'webapp':
      return 'Custom Website / Web Application';
    case 'marketplace':
      return 'Sistem Informasi / Dashboard';
    case 'ai-integration':
      return 'Custom Website / Web Application';
    case 'maintenance':
      return 'Website Redesign';
    default:
      return '';
  }
}

function generateSubmissionId(): string {
  return `sub-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface FieldErrors {
  name?: string;
  company?: string;
  industry?: string;
  serviceInterest?: string;
  requestType?: string;
  whatsapp?: string;
  email?: string;
  budget?: string;
  timeline?: string;
  followUpPreference?: string;
  communicationConsent?: string;
}

export const InquirySection: React.FC<InquirySectionProps> = ({
  currentLang,
  prefillCategory,
  prefillIndustry,
  prefillServiceInterest,
  prefillMessage,
  prefillRequestType,
  prefillLeadSource,
  prefillInterestSource,
  prefillPackageName,
  prefillPackagePrice,
  prefillBudget,
  prefillIsEnterprise,
  prefillServiceLine,
  prefillServiceSubcategory,
  prefillCampaignQuota,
  prefillSelectedPlatform,
  onSuccessToast,
}) => {
  const t = translations[currentLang];
  const [step, setStep] = useState<1 | 2>(1);
  const [availablePackages, setAvailablePackages] = useState<PricingPackageConfig[]>(PRICING_PACKAGES);
  const [availableMobilePackages, setAvailableMobilePackages] =
    useState<MobileAppPackageConfig[]>(MOBILE_APP_PACKAGES);
  const [availableDmPackages, setAvailableDmPackages] = useState<DigitalMarketingPackageConfig[]>(
    DIGITAL_MARKETING_PACKAGES
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/api/pricing').then((res) => (res.ok ? res.json() : null)).catch(() => null),
      fetch('/api/pricing/mobile-application')
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch('/api/pricing/digital-marketing')
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ]).then(([webRes, mobileRes, dmRes]) => {
      if (cancelled) return;
      if (webRes?.success && Array.isArray(webRes.data) && webRes.data.length > 0) {
        setAvailablePackages(webRes.data);
      }
      if (mobileRes?.success && Array.isArray(mobileRes.data) && mobileRes.data.length > 0) {
        setAvailableMobilePackages(mobileRes.data);
      }
      if (dmRes?.success && Array.isArray(dmRes.data) && dmRes.data.length > 0) {
        setAvailableDmPackages(dmRes.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const [formData, setFormData] = useState({
    // Step 1 – Informasi Bisnis dan Kebutuhan
    name: '',
    company: '',
    industry: prefillIndustry || '',
    serviceLine: (prefillServiceLine || 'Website Development') as ConsultationServiceLine,
    serviceSubcategory: prefillServiceSubcategory || '',
    campaignQuota: prefillCampaignQuota || '',
    selectedPlatform: (prefillSelectedPlatform || '') as MobilePlatformOption | '',
    advertisingBudget: '',
    serviceInterest: prefillServiceInterest || mapCategoryToService(prefillCategory),
    requestType: prefillRequestType || 'Konsultasi Proyek',
    selectedPackage: prefillPackageName || '',
    selectedPackagePrice: prefillPackagePrice || '',
    additionalFeatures: [] as string[],
    enterpriseSystemNeeds: '',
    enterpriseIntegrations: '',
    description: '',
    // Step 2 – Informasi Kontak dan Kualifikasi
    whatsapp: '',
    email: '',
    budget: prefillBudget || '',
    timeline: '',
    followUpPreference: 'WhatsApp',
    referralCode: getStoredReferralAttribution()?.referralCode || '',
    communicationConsent: false, // Default tidak dicentang
    marketingConsent: false, // Default tidak dicentang & terpisah
    // Honeypot anti-spam
    website_url: '',
  });

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState<{
    leadId: string;
    serviceInterest: string;
    requestType: string;
    followUpPreference: string;
    selectedPackage?: string;
    selectedPackagePrice?: string;
    selectedPlatform?: string;
    confirmationEmailSent?: boolean;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const formLoadedAtRef = useRef<number>(Date.now());
  const submissionIdRef = useRef<string>(generateSubmissionId());

  useEffect(() => {
    const mapped = prefillServiceInterest || mapCategoryToService(prefillCategory);
    if (mapped) {
      setFormData((prev) => ({
        ...prev,
        serviceInterest: prefillServiceInterest || prev.serviceInterest || mapped,
      }));
    }
  }, [prefillCategory, prefillServiceInterest]);

  useEffect(() => {
    if (prefillIndustry) {
      setFormData((prev) => ({
        ...prev,
        industry: prefillIndustry,
      }));
    }
  }, [prefillIndustry]);

  useEffect(() => {
    if (prefillRequestType) {
      setFormData((prev) => ({
        ...prev,
        requestType: prefillRequestType,
      }));
    }
  }, [prefillRequestType]);

  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      serviceLine: prefillServiceLine || prev.serviceLine,
      serviceSubcategory: prefillServiceSubcategory ?? prev.serviceSubcategory,
      campaignQuota: prefillCampaignQuota ?? prev.campaignQuota,
      selectedPlatform: prefillSelectedPlatform ?? prev.selectedPlatform,
      selectedPackage: prefillPackageName ?? prev.selectedPackage,
      selectedPackagePrice: prefillPackagePrice ?? prev.selectedPackagePrice,
      budget: prefillBudget || prev.budget,
    }));
  }, [
    prefillServiceLine,
    prefillServiceSubcategory,
    prefillCampaignQuota,
    prefillSelectedPlatform,
    prefillPackageName,
    prefillPackagePrice,
    prefillBudget,
  ]);

  const isDigitalMarketing = formData.serviceLine === 'Digital Marketing';
  const isMobileApp = formData.serviceLine === 'Mobile Application Development';

  const resolveMobileBudget = (priceNumeric: number | null | undefined): string => {
    if (!priceNumeric) return 'Di atas Rp100 juta';
    if (priceNumeric >= 100000000) return 'Di atas Rp100 juta';
    if (priceNumeric >= 50000000) return 'Rp50–100 juta';
    return 'Rp20–50 juta';
  };

  const handleSwitchServiceLine = (nextLine: ConsultationServiceLine) => {
    setFormData((prev) => ({
      ...prev,
      serviceLine: nextLine,
      serviceSubcategory:
        nextLine === 'Digital Marketing'
          ? 'Google Ads Management'
          : nextLine === 'Mobile Application Development'
            ? 'Mobile Application Development'
            : 'Website Development',
      serviceInterest:
        nextLine === 'Digital Marketing'
          ? 'Digital Marketing'
          : nextLine === 'Mobile Application Development'
            ? 'Mobile Application Development'
            : prev.serviceInterest === 'Digital Marketing' ||
                prev.serviceInterest === 'Mobile Application Development'
              ? 'Website Company Profile'
              : prev.serviceInterest,
      selectedPackage: '',
      selectedPackagePrice: '',
      campaignQuota: '',
      selectedPlatform: nextLine === 'Mobile Application Development' ? prev.selectedPlatform || 'Android + iOS' : '',
    }));
  };

  const handleSelectMobilePlatform = (platform: MobilePlatformOption) => {
    setFormData((prev) => {
      const foundMobile = availableMobilePackages.find(
        (p) => p.name.toLowerCase() === prev.selectedPackage.toLowerCase()
      );
      if (!foundMobile) {
        return { ...prev, selectedPlatform: platform };
      }
      const platformPricing = foundMobile.platformPrices[platform];
      return {
        ...prev,
        selectedPlatform: platform,
        selectedPackagePrice: platformPricing?.display || prev.selectedPackagePrice,
        budget: resolveMobileBudget(platformPricing?.price),
      };
    });
  };

  const handleSelectPackageOption = (pkgName: string) => {
    if (!pkgName) {
      setFormData((prev) => ({
        ...prev,
        selectedPackage: '',
        selectedPackagePrice: '',
        campaignQuota: '',
      }));
      return;
    }

    if (isDigitalMarketing) {
      const foundDm = availableDmPackages.find(
        (p) => p.name.toLowerCase() === pkgName.toLowerCase()
      );
      setFormData((prev) => ({
        ...prev,
        serviceSubcategory: 'Google Ads Management',
        selectedPackage: foundDm ? foundDm.name : pkgName,
        selectedPackagePrice: foundDm
          ? `${foundDm.priceDisplay} ${foundDm.billingPeriod}`
          : prev.selectedPackagePrice,
        campaignQuota: foundDm ? foundDm.campaignQuota : prev.campaignQuota,
        serviceInterest: 'Digital Marketing',
      }));
      return;
    }

    if (isMobileApp) {
      const foundMobile = availableMobilePackages.find(
        (p) => p.name.toLowerCase() === pkgName.toLowerCase()
      );
      setFormData((prev) => {
        const nextPlatform =
          prev.selectedPlatform || foundMobile?.defaultPlatform || 'Android + iOS';
        const platformPricing = foundMobile?.platformPrices[nextPlatform];
        return {
          ...prev,
          serviceSubcategory: 'Mobile Application Development',
          serviceInterest: 'Mobile Application Development',
          selectedPlatform: nextPlatform,
          selectedPackage: foundMobile ? foundMobile.name : pkgName,
          selectedPackagePrice:
            platformPricing?.display || foundMobile?.priceDisplay || prev.selectedPackagePrice,
          budget: resolveMobileBudget(platformPricing?.price ?? foundMobile?.startingPrice),
          requestType: foundMobile?.requestType || prev.requestType,
        };
      });
      return;
    }

    const found = availablePackages.find(
      (p) => p.name.toLowerCase() === pkgName.toLowerCase()
    );
    setFormData((prev) => ({
      ...prev,
      selectedPackage: found ? found.name : pkgName,
      selectedPackagePrice: found ? found.priceDisplay : prev.selectedPackagePrice,
      serviceInterest: found?.serviceInterestLabel || prev.serviceInterest,
      budget: found?.budgetOption || prev.budget,
      requestType: found?.requestType || prev.requestType,
    }));
  };

  const toggleAdditionalFeature = (feature: string) => {
    setFormData((prev) => {
      const exists = prev.additionalFeatures.includes(feature);
      return {
        ...prev,
        additionalFeatures: exists
          ? prev.additionalFeatures.filter((f) => f !== feature)
          : [...prev.additionalFeatures, feature],
      };
    });
  };

  const isEnterpriseSelected =
    !isDigitalMarketing &&
    (Boolean(prefillIsEnterprise) ||
      formData.selectedPackage.toLowerCase().includes('enterprise'));

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, type } = e.target;
    const value = type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name as keyof FieldErrors]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
    if (errorMessage) setErrorMessage('');
  };

  const validateStep1 = (): boolean => {
    const errors: FieldErrors = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      errors.name = 'Nama lengkap wajib diisi (minimal 2 karakter).';
    }
    if (!formData.company.trim() || formData.company.trim().length < 2) {
      errors.company = 'Nama perusahaan atau bisnis wajib diisi.';
    }
    if (!formData.industry) {
      errors.industry = 'Silakan pilih bidang usaha Anda.';
    }
    if (!formData.serviceInterest) {
      errors.serviceInterest = 'Silakan pilih layanan yang diminati.';
    }
    if (!formData.requestType) {
      errors.requestType = 'Silakan pilih jenis permintaan.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage('Mohon lengkapi informasi bisnis dan kebutuhan pada Tahap 1.');
      return false;
    }
    setErrorMessage('');
    return true;
  };

  const validateStep2 = (): boolean => {
    const errors: FieldErrors = {};
    const requiresWhatsApp =
      formData.followUpPreference !== 'Tidak ingin dihubungi dahulu, hanya meminta informasi';
    const cleanWA = formData.whatsapp.replace(/\D/g, '');

    if (requiresWhatsApp) {
      if (!cleanWA || cleanWA.length < 9 || cleanWA.length > 16) {
        errors.whatsapp = 'Nomor WhatsApp wajib diisi dengan format valid (9–16 digit, misal 08123456789).';
      }
    } else if (formData.whatsapp.trim() && (cleanWA.length < 9 || cleanWA.length > 16)) {
      errors.whatsapp = 'Format nomor WhatsApp tidak valid (9–16 digit).';
    }

    const emailTrim = formData.email.trim();
    if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      errors.email = 'Email aktif wajib diisi dengan format yang valid.';
    }

    if (!formData.budget) {
      errors.budget = 'Silakan pilih estimasi anggaran proyek.';
    }

    if (!formData.timeline) {
      errors.timeline = 'Silakan pilih target pengerjaan.';
    }

    if (!formData.followUpPreference) {
      errors.followUpPreference = 'Silakan pilih preferensi follow-up.';
    }

    if (!formData.communicationConsent) {
      errors.communicationConsent =
        'Anda wajib menyetujui penggunaan data untuk menindaklanjuti permintaan ini.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage('Mohon periksa kembali informasi kontak, kualifikasi, dan persetujuan komunikasi.');
      return false;
    }
    setErrorMessage('');
    return true;
  };

  const handleNextStep = () => {
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handlePrevStep = () => {
    setErrorMessage('');
    setStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleNextStep();
      return;
    }
    if (isSubmitting) return;
    if (!validateStep2()) return;

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const attribution = getLeadAttribution();
      const currentSourcePage =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : attribution.landingPage || '/';
      const resolvedLeadSource = prefillLeadSource || attribution.leadSource;
      const resolvedInterestSource =
        prefillInterestSource || attribution.interestSource || prefillMessage || undefined;

      const reqTypeLower = (formData.requestType || '').toLowerCase();
      const serviceLower = `${formData.serviceLine || ''} ${formData.serviceInterest || ''}`.toLowerCase();
      const derivedFormType = reqTypeLower.includes('demo')
        ? 'demo_request'
        : reqTypeLower.includes('penawaran') || reqTypeLower.includes('harga') || Boolean(formData.selectedPackage)
        ? 'quote_request'
        : serviceLower.includes('digital marketing') || serviceLower.includes('seo') || serviceLower.includes('google ads')
        ? 'digital_marketing_seo'
        : currentSourcePage.startsWith('/kontak') || reqTypeLower.includes('informasi')
        ? 'contact'
        : 'consultation';

      const storedReferral = getStoredReferralAttribution();
      const normalizedReferralInput = formData.referralCode
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '');
      const finalReferralCode = normalizedReferralInput || storedReferral?.referralCode || undefined;
      const finalReferralSource = finalReferralCode
        ? storedReferral &&
          storedReferral.referralCode === finalReferralCode &&
          storedReferral.referralSource === 'referral_link'
          ? 'referral_link'
          : 'manual_input'
        : undefined;

      if (finalReferralCode && finalReferralSource === 'manual_input') {
        saveReferralAttribution(finalReferralCode, { referralSource: 'manual_input' });
      }

      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          formVersion: 'v2',
          formType: derivedFormType,
          submissionId: submissionIdRef.current,
          formLoadedAt: formLoadedAtRef.current,
          website_url: formData.website_url,
          // Step 1
          name: formData.name.trim(),
          company: formData.company.trim(),
          industry: formData.industry,
          serviceLine: formData.serviceLine,
          serviceSubcategory: formData.serviceSubcategory || undefined,
          selectedPlatform: isMobileApp ? formData.selectedPlatform || undefined : undefined,
          campaignQuota: isDigitalMarketing ? formData.campaignQuota || undefined : undefined,
          advertisingBudget: isDigitalMarketing ? formData.advertisingBudget || undefined : undefined,
          serviceInterest: formData.serviceInterest,
          requestType: formData.requestType,
          selectedPackage: formData.selectedPackage || undefined,
          selectedPackagePrice: formData.selectedPackagePrice || undefined,
          additionalFeatures:
            !isDigitalMarketing && !isMobileApp && formData.additionalFeatures.length > 0
              ? formData.additionalFeatures
              : undefined,
          enterpriseSystemNeeds: isEnterpriseSelected
            ? formData.enterpriseSystemNeeds.trim() || undefined
            : undefined,
          enterpriseIntegrations: isEnterpriseSelected
            ? formData.enterpriseIntegrations.trim() || undefined
            : undefined,
          description: formData.description.trim() || undefined,
          // Step 2
          whatsapp: formData.whatsapp.trim(),
          email: formData.email.trim(),
          budget: formData.budget,
          timeline: formData.timeline,
          followUpPreference: formData.followUpPreference,
          communicationConsent: formData.communicationConsent,
          marketingConsent: formData.marketingConsent,
          consent: formData.communicationConsent,
          // Attribution, Marketing Referral & Demo/Portfolio interest
          referralCode: finalReferralCode,
          referralSource: finalReferralSource,
          leadSource: resolvedLeadSource,
          interestSource: resolvedInterestSource,
          demoInterest: prefillMessage || undefined,
          utm: attribution.utm,
          landingPage: attribution.landingPage,
          sourcePage: currentSourcePage,
          referrer: attribution.referrer,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setIsSubmitted(true);
        setSubmittedSummary({
          leadId: data.data?.id || 'TERCATAT',
          serviceInterest: formData.serviceInterest,
          requestType: formData.requestType,
          followUpPreference: formData.followUpPreference,
          selectedPackage: formData.selectedPackage || undefined,
          selectedPackagePrice: formData.selectedPackagePrice || undefined,
          selectedPlatform: isMobileApp ? formData.selectedPlatform || undefined : undefined,
          confirmationEmailSent: data.data?.confirmationEmailSent,
        });
        onSuccessToast(
          'Permintaan Berhasil Dikirim',
          data.message || 'Tim Smart Tech telah menerima permintaan Anda dan akan menindaklanjuti sesuai preferensi Anda.'
        );
      } else {
        setErrorMessage(data.message || 'Gagal mengirim formulir. Silakan periksa kembali data Anda.');
      }
    } catch {
      setErrorMessage('Terjadi kendala jaringan saat mengirim data. Silakan coba kembali.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData({
      name: '',
      company: '',
      industry: '',
      serviceLine: prefillServiceLine || 'Website Development',
      serviceSubcategory: prefillServiceSubcategory || '',
      campaignQuota: prefillCampaignQuota || '',
      selectedPlatform: prefillSelectedPlatform || '',
      advertisingBudget: '',
      serviceInterest: prefillServiceInterest || mapCategoryToService(prefillCategory),
      requestType: prefillRequestType || 'Konsultasi Proyek',
      selectedPackage: prefillPackageName || '',
      selectedPackagePrice: prefillPackagePrice || '',
      additionalFeatures: [],
      enterpriseSystemNeeds: '',
      enterpriseIntegrations: '',
      description: '',
      whatsapp: '',
      email: '',
      budget: prefillBudget || '',
      timeline: '',
      followUpPreference: 'WhatsApp',
      referralCode: getStoredReferralAttribution()?.referralCode || '',
      communicationConsent: false,
      marketingConsent: false,
      website_url: '',
    });
    setFieldErrors({});
    setStep(1);
    setIsSubmitted(false);
    setSubmittedSummary(null);
    setErrorMessage('');
    formLoadedAtRef.current = Date.now();
    submissionIdRef.current = generateSubmissionId();
  };

  const requiresWhatsApp =
    formData.followUpPreference !== 'Tidak ingin dihubungi dahulu, hanya meminta informasi';

  return (
    <section id="kontak" className="py-20 bg-ice border-t border-neutral-border">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Heading, Structured Process & Official Email Only (No Public WhatsApp) */}
          <div className="lg:col-span-5 space-y-6">
            <span className="font-mono text-xs text-blue font-semibold uppercase tracking-wider block">
              Project Consultation
            </span>
            <h1 className="font-heading font-bold text-3xl sm:text-4xl text-navy tracking-tight leading-tight text-balance">
              Let&apos;s Discuss Your Project
            </h1>
            <p className="text-neutral-muted text-base leading-relaxed">
              Tell us about your business needs and the digital solution you&apos;re looking for. Our team will review your requirements and get back to you.
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600">
              <span>Website Development</span>
              <span aria-hidden="true" className="text-blue">·</span>
              <span>Mobile Application Development</span>
              <span aria-hidden="true" className="text-blue">·</span>
              <span>Digital Marketing</span>
            </div>

            {/* Structured Consultation Assurance */}
            <div className="bg-white rounded-2xl border border-neutral-border p-5 space-y-3.5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-blue font-semibold">
                <span className="material-symbols-outlined text-base">verified_user</span>
                <span>Alur Konsultasi Profesional</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-soft text-blue font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Lengkapi kebutuhan bisnis dan kualifikasi singkat Anda melalui formulir 2 tahap di samping.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-soft text-blue font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Anda langsung menerima email konfirmasi otomatis beserta ID permintaan resmi.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-soft text-blue font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Tim konsultan digital Smart Tech akan menghubungi Anda sesuai preferensi komunikasi yang Anda pilih dalam 1x24 jam kerja.
                  </span>
                </li>
              </ul>
            </div>

            {/* Official Non-WhatsApp Contact Details */}
            <div className="space-y-4 pt-4 border-t border-neutral-border">
              <div className="flex items-center gap-3 text-sm">
                <div className="w-10 h-10 rounded-xl bg-white border border-neutral-border flex items-center justify-center text-blue shadow-xs shrink-0">
                  <span className="material-symbols-outlined text-xl">mark_email_read</span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-neutral-muted uppercase">
                    Email Resmi Perusahaan
                  </span>
                  <a
                    href="mailto:halo@smarttech.id"
                    className="font-medium text-navy hover:text-blue transition-colors"
                  >
                    halo@smarttech.id
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <div className="w-10 h-10 rounded-xl bg-white border border-neutral-border flex items-center justify-center text-blue shadow-xs shrink-0">
                  <span className="material-symbols-outlined text-xl">pin_drop</span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-neutral-muted uppercase">
                    Lokasi Studio
                  </span>
                  <span className="font-medium text-navy">
                    Malang, Jawa Timur, Indonesia
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <div className="w-10 h-10 rounded-xl bg-white border border-neutral-border flex items-center justify-center text-blue shadow-xs shrink-0">
                  <span className="material-symbols-outlined text-xl">lock</span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-neutral-muted uppercase">
                    Privasi &amp; Keamanan Data
                  </span>
                  <span className="text-xs text-slate-600">
                    Data kontak Anda tersimpan privat dan tidak dibagikan ke pihak ketiga.
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-border">
                <span className="block font-mono text-[11px] text-neutral-muted uppercase mb-2.5">
                  Eksplorasi Layanan &amp; Harga
                </span>
                <div className="flex flex-wrap gap-2 text-xs font-medium">
                  {[
                    { label: 'Layanan Website', href: '/services/website-development' },
                    { label: 'Layanan Mobile App', href: '/services/mobile-application-development' },
                    { label: 'Layanan Digital Marketing', href: '/services/digital-marketing' },
                    { label: 'Harga Website', href: '/pricing/website-development' },
                    { label: 'Harga Mobile App', href: '/pricing/mobile-application-development' },
                    { label: 'Harga Google Ads', href: '/pricing/digital-marketing' },
                    { label: 'Demo Website & Aplikasi', href: '/demos' },
                  ].map((link) => (
                    <a
                      key={link.href}
                      href={link.href}
                      onClick={(e) => {
                        e.preventDefault();
                        window.history.pushState({}, '', link.href);
                        window.dispatchEvent(new PopStateEvent('popstate'));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-neutral-border text-slate-700 hover:border-blue hover:text-blue transition-colors"
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Two-Step Lead Capture Form or Success State */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-border p-6 sm:p-8 shadow-sm">
            {isSubmitted ? (
              <div className="flex flex-col items-center justify-center py-6 text-center space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <span className="material-symbols-outlined text-3xl">check_circle</span>
                </div>
                <div className="space-y-2">
                  <span className="inline-block font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-blue-soft text-blue font-semibold">
                    Permintaan Terdaftar • {submittedSummary?.leadId}
                  </span>
                  <h2 className="font-heading font-bold text-2xl text-navy">
                    Terima Kasih! Permintaan Anda Telah Kami Terima
                  </h2>
                  <p className="text-neutral-muted text-sm max-w-md mx-auto leading-relaxed">
                    Tim Smart Tech sedang meninjau kebutuhan Anda dan akan menindaklanjuti melalui kanal yang Anda pilih dalam 1x24 jam kerja.
                  </p>
                </div>

                {submittedSummary && (
                  <div className="w-full max-w-md bg-ice rounded-xl border border-neutral-border p-4 text-left text-xs space-y-2">
                    {submittedSummary.selectedPackage && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Paket Terpilih:</span>
                        <span className="font-semibold text-navy tabular-nums">
                          {submittedSummary.selectedPackage}
                          {submittedSummary.selectedPackagePrice
                            ? ` (${submittedSummary.selectedPackagePrice})`
                            : ''}
                        </span>
                      </div>
                    )}
                    {submittedSummary.selectedPlatform && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Platform Aplikasi:</span>
                        <span className="font-semibold text-navy">
                          {submittedSummary.selectedPlatform}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Jenis Permintaan:</span>
                      <span className="font-semibold text-navy">{submittedSummary.requestType}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Layanan Diminati:</span>
                      <span className="font-semibold text-navy">{submittedSummary.serviceInterest}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Preferensi Follow-up:</span>
                      <span className="font-semibold text-blue">{submittedSummary.followUpPreference}</span>
                    </div>
                    <div className="pt-2 border-t border-neutral-border flex items-center gap-2 text-emerald-700">
                      <span className="material-symbols-outlined text-base">mail</span>
                      <span>
                        Konfirmasi penerimaan telah dicatat untuk email aktif Anda.
                      </span>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-2 px-6 py-2.5 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  Ajukan Permintaan Lainnya
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* Multi-step Progress Header */}
                <div className="space-y-3 pb-4 border-b border-neutral-border">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-blue uppercase tracking-wider">
                      Tahap {step} dari 2
                    </span>
                    <span className="text-slate-500 font-medium">
                      {step === 1
                        ? 'Informasi Bisnis & Kebutuhan'
                        : 'Informasi Kontak & Kualifikasi'}
                    </span>
                  </div>

                  {/* Visual Progress Indicator */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        step === 1
                          ? 'bg-blue-soft/60 border-blue text-navy'
                          : 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                          step === 1
                            ? 'bg-blue text-white'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {step === 2 ? '✓' : '1'}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[11px] font-bold truncate">
                          Bisnis &amp; Kebutuhan
                        </span>
                        <span className="block text-[10px] text-slate-500 truncate">
                          Profil &amp; jenis layanan
                        </span>
                      </div>
                    </button>

                    <div
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all ${
                        step === 2
                          ? 'bg-blue-soft/60 border-blue text-navy'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-mono font-bold flex items-center justify-center shrink-0 ${
                          step === 2
                            ? 'bg-blue text-white'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        2
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[11px] font-bold truncate">
                          Kontak &amp; Kualifikasi
                        </span>
                        <span className="block text-[10px] text-slate-500 truncate">
                          Anggaran, jadwal &amp; persetujuan
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Context Banner when redirected from Demo / Pricing / Portfolio */}
                {prefillMessage && (
                  <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 text-xs rounded-xl flex items-start gap-2.5">
                    <span className="material-symbols-outlined text-blue text-base shrink-0 mt-0.5">
                      auto_awesome
                    </span>
                    <div>
                      <span className="font-bold block text-blue-950">Referensi Minat Solusi:</span>
                      <span className="text-slate-700 leading-relaxed">{prefillMessage}</span>
                    </div>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-sm shrink-0">error</span>
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Honeypot anti-spam field (visually hidden from real users) */}
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="website_url">Website</label>
                  <input
                    id="website_url"
                    type="text"
                    name="website_url"
                    tabIndex={-1}
                    autoComplete="off"
                    value={formData.website_url}
                    onChange={handleChange}
                  />
                </div>

                {/* =========================================================
                    STEP 1 – INFORMASI BISNIS DAN KEBUTUHAN
                ========================================================= */}
                {step === 1 && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* 1. Nama Lengkap */}
                      <div>
                        <label
                          htmlFor="lead-name"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Nama Lengkap <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="lead-name"
                          type="text"
                          name="name"
                          required
                          value={formData.name}
                          onChange={handleChange}
                          placeholder="Contoh: Budi Santoso"
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.name ? 'border-red-400 bg-red-50/30' : 'border-neutral-border'
                          }`}
                        />
                        {fieldErrors.name && (
                          <p className="text-[11px] text-red-600 mt-1">{fieldErrors.name}</p>
                        )}
                      </div>

                      {/* 2. Nama Perusahaan / Bisnis */}
                      <div>
                        <label
                          htmlFor="lead-company"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Nama Perusahaan / Bisnis <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="lead-company"
                          type="text"
                          name="company"
                          required
                          value={formData.company}
                          onChange={handleChange}
                          placeholder="Contoh: PT Nusantara Digital"
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.company ? 'border-red-400 bg-red-50/30' : 'border-neutral-border'
                          }`}
                        />
                        {fieldErrors.company && (
                          <p className="text-[11px] text-red-600 mt-1">{fieldErrors.company}</p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* 3. Bidang Usaha */}
                      <div>
                        <label
                          htmlFor="lead-industry"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Bidang Usaha <span className="text-red-500">*</span>
                        </label>
                        <select
                          id="lead-industry"
                          name="industry"
                          required
                          value={formData.industry}
                          onChange={handleChange}
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.industry ? 'border-red-400 bg-red-50/30' : 'border-neutral-border'
                          }`}
                        >
                          <option value="">-- Pilih Bidang Usaha --</option>
                          {INDUSTRY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.industry && (
                          <p className="text-[11px] text-red-600 mt-1">{fieldErrors.industry}</p>
                        )}
                      </div>

                      {/* 4. Layanan yang Diminati */}
                      <div>
                        <label
                          htmlFor="lead-service"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Layanan yang Diminati <span className="text-red-500">*</span>
                        </label>
                        <select
                          id="lead-service"
                          name="serviceInterest"
                          required
                          value={formData.serviceInterest}
                          onChange={handleChange}
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.serviceInterest
                              ? 'border-red-400 bg-red-50/30'
                              : 'border-neutral-border'
                          }`}
                        >
                          <option value="">-- Pilih Layanan --</option>
                          {SERVICE_INTEREST_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.serviceInterest && (
                          <p className="text-[11px] text-red-600 mt-1">
                            {fieldErrors.serviceInterest}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* 5. Jenis Permintaan */}
                    <div>
                      <span className="block text-xs font-semibold text-navy mb-2">
                        Jenis Permintaan <span className="text-red-500">*</span>
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {REQUEST_TYPE_OPTIONS.map((opt) => {
                          const selected = formData.requestType === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, requestType: opt }));
                                if (fieldErrors.requestType) {
                                  setFieldErrors((prev) => ({ ...prev, requestType: undefined }));
                                }
                              }}
                              className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold text-left transition-all flex items-center justify-between cursor-pointer ${
                                selected
                                  ? 'bg-blue-soft border-blue text-navy shadow-xs'
                                  : 'bg-white border-neutral-border text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              <span>{opt}</span>
                              <span
                                className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                                  selected
                                    ? 'border-blue bg-blue text-white'
                                    : 'border-slate-300'
                                }`}
                              >
                                {selected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      {fieldErrors.requestType && (
                        <p className="text-[11px] text-red-600 mt-1">{fieldErrors.requestType}</p>
                      )}
                    </div>

                    {/* Kategori Layanan Utama + Paket & Harga Referensi */}
                    <div className="p-4 rounded-xl bg-[#F0F7FF] border border-slate-200 space-y-3.5">
                      {/* Service Line Switcher (3 Business Lines) */}
                      <div>
                        <span className="block text-xs font-semibold text-[#171E24] mb-1.5">
                          Kategori Layanan Utama
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => handleSwitchServiceLine('Website Development')}
                            className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              !isDigitalMarketing && !isMobileApp
                                ? 'bg-[#2F70F2] border-[#2F70F2] text-white'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#2F70F2]/50'
                            }`}
                          >
                            Website Development
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchServiceLine('Mobile Application Development')}
                            className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              isMobileApp
                                ? 'bg-[#2F70F2] border-[#2F70F2] text-white'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#2F70F2]/50'
                            }`}
                          >
                            Mobile Application
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSwitchServiceLine('Digital Marketing')}
                            className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              isDigitalMarketing
                                ? 'bg-[#2F70F2] border-[#2F70F2] text-white'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#2F70F2]/50'
                            }`}
                          >
                            Digital Marketing
                          </button>
                        </div>
                      </div>

                      {isMobileApp ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="lead-package"
                                className="block text-xs font-semibold text-[#171E24] mb-1.5"
                              >
                                Paket Mobile Application Development
                              </label>
                              <select
                                id="lead-package"
                                name="selectedPackage"
                                value={formData.selectedPackage}
                                onChange={(e) => handleSelectPackageOption(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                              >
                                <option value="">-- Belum menentukan paket --</option>
                                {availableMobilePackages.map((pkg) => (
                                  <option key={pkg.id} value={pkg.name}>
                                    {pkg.name} ({pkg.priceDisplay} · {pkg.defaultPlatform})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor="lead-package-price"
                                className="block text-xs font-semibold text-[#171E24] mb-1.5"
                              >
                                Estimasi Biaya Pengembangan
                              </label>
                              <input
                                id="lead-package-price"
                                type="text"
                                name="selectedPackagePrice"
                                readOnly
                                value={
                                  formData.selectedPackagePrice || 'Mulai Rp25.000.000 (sesuai platform)'
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-[#2F70F2] tabular-nums"
                              />
                            </div>
                          </div>

                          <div>
                            <span className="block text-xs font-semibold text-[#171E24] mb-1.5">
                              Platform Aplikasi Target
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {MOBILE_PLATFORM_OPTIONS.map((platform) => {
                                const active =
                                  (formData.selectedPlatform || 'Android + iOS') === platform;
                                return (
                                  <button
                                    key={platform}
                                    type="button"
                                    onClick={() => handleSelectMobilePlatform(platform)}
                                    className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-[#171E24] border-[#171E24] text-white'
                                        : 'bg-white border-slate-200 text-slate-600 hover:border-[#2F70F2]/50'
                                    }`}
                                  >
                                    {platform}
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[11px] text-slate-600 mt-2 leading-relaxed">
                              <strong className="text-[#171E24]">
                                Development Fee Only — Third-Party Costs Not Included.
                              </strong>{' '}
                              Akun Google Play, Apple Developer, cloud server, dan layanan pihak ketiga didaftarkan atas nama klien.
                            </p>
                          </div>
                        </div>
                      ) : isDigitalMarketing ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="lead-package"
                                className="block text-xs font-semibold text-[#171E24] mb-1.5"
                              >
                                Paket Google Ads Management
                              </label>
                              <select
                                id="lead-package"
                                name="selectedPackage"
                                value={formData.selectedPackage}
                                onChange={(e) => handleSelectPackageOption(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                              >
                                <option value="">-- Belum menentukan paket --</option>
                                {availableDmPackages.map((pkg) => (
                                  <option key={pkg.id} value={pkg.name}>
                                    {pkg.name} ({pkg.priceDisplay} {pkg.billingPeriod} · {pkg.campaignQuota})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor="lead-package-price"
                                className="block text-xs font-semibold text-[#171E24] mb-1.5"
                              >
                                Management Fee (Bulanan)
                              </label>
                              <input
                                id="lead-package-price"
                                type="text"
                                name="selectedPackagePrice"
                                readOnly
                                value={
                                  formData.selectedPackagePrice
                                    ? `${formData.selectedPackagePrice}${formData.campaignQuota ? ` · ${formData.campaignQuota}` : ''}`
                                    : 'Mulai Rp1.500.000 / bulan'
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-[#2F70F2] tabular-nums"
                              />
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="lead-ad-budget"
                              className="block text-xs font-semibold text-[#171E24] mb-1.5"
                            >
                              Estimasi Advertising Budget Bulanan (Terpisah dari Management Fee)
                            </label>
                            <select
                              id="lead-ad-budget"
                              name="advertisingBudget"
                              value={formData.advertisingBudget}
                              onChange={handleChange}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                            >
                              <option value="">-- Pilih Estimasi Budget Iklan ke Google --</option>
                              {AD_BUDGET_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                              <strong className="text-[#171E24]">Management Fee Only — Advertising Budget Not Included.</strong>{' '}
                              Saldo iklan dibayarkan langsung oleh klien ke akun Google Ads milik klien sendiri.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="lead-package"
                                className="block text-xs font-semibold text-[#171E24] mb-1.5"
                              >
                                Paket Website Development Referensi
                              </label>
                              <select
                                id="lead-package"
                                name="selectedPackage"
                                value={formData.selectedPackage}
                                onChange={(e) => handleSelectPackageOption(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                              >
                                <option value="">-- Belum menentukan paket --</option>
                                {availablePackages.map((pkg) => (
                                  <option key={pkg.id} value={pkg.name}>
                                    {pkg.name} ({pkg.priceDisplay})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor="lead-package-price"
                                className="block text-xs font-semibold text-[#171E24] mb-1.5"
                              >
                                Harga Paket Referensi (One-Time)
                              </label>
                              <input
                                id="lead-package-price"
                                type="text"
                                name="selectedPackagePrice"
                                readOnly
                                value={formData.selectedPackagePrice || 'Menyesuaikan ruang lingkup'}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-[#2F70F2] tabular-nums"
                              />
                            </div>
                          </div>

                          {/* Fitur Tambahan Opsional */}
                          <div>
                            <span className="block text-[11px] font-semibold text-slate-600 mb-2">
                              Kebutuhan / Fitur Tambahan (opsional)
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {OPTIONAL_ADDON_FEATURES.map((feat) => {
                                const active = formData.additionalFeatures.includes(feat);
                                return (
                                  <button
                                    key={feat}
                                    type="button"
                                    onClick={() => toggleAdditionalFeature(feat)}
                                    className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                                      active
                                        ? 'bg-[#2F70F2] border-[#2F70F2] text-white'
                                        : 'bg-white border-slate-200 text-slate-600 hover:border-[#2F70F2]/50'
                                    }`}
                                  >
                                    {active ? `✓ ${feat}` : `+ ${feat}`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Dedicated Enterprise Consultation Fields */}
                    {isEnterpriseSelected && (
                      <div className="p-4 rounded-xl bg-[#171E24] text-white space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#00D2D3] tracking-wider">
                            KONSULTASI KHUSUS ENTERPRISE
                          </span>
                          <span className="text-[11px] text-slate-300 font-mono tabular-nums">
                            {formData.selectedPackagePrice || 'Mulai Rp25.000.000'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          Harga final Enterprise ditentukan setelah analisis kebutuhan, kompleksitas fitur, integrasi, dan estimasi waktu pengerjaan.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="enterprise-system-needs"
                              className="block text-xs font-semibold text-white mb-1"
                            >
                              Kebutuhan Sistem Utama
                            </label>
                            <input
                              id="enterprise-system-needs"
                              type="text"
                              name="enterpriseSystemNeeds"
                              value={formData.enterpriseSystemNeeds}
                              onChange={handleChange}
                              placeholder="Contoh: ERP, CRM, Portal Multi-Cabang, Workflow"
                              className="w-full px-3 py-2 rounded-lg border border-white/15 bg-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2D3]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="enterprise-integrations"
                              className="block text-xs font-semibold text-white mb-1"
                            >
                              Jenis Integrasi yang Dibutuhkan
                            </label>
                            <input
                              id="enterprise-integrations"
                              type="text"
                              name="enterpriseIntegrations"
                              value={formData.enterpriseIntegrations}
                              onChange={handleChange}
                              placeholder="Contoh: API Akuntansi, Payment Gateway, SSO, ERP"
                              className="w-full px-3 py-2 rounded-lg border border-white/15 bg-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2D3]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 6. Deskripsi Kebutuhan / Gambaran Proyek */}
                    <div>
                      <label
                        htmlFor="lead-description"
                        className="block text-xs font-semibold text-navy mb-1.5"
                      >
                        {isEnterpriseSelected ? 'Gambaran Proyek & Skala Pengguna' : 'Deskripsi Kebutuhan'}{' '}
                        <span className="text-slate-400 font-normal">(opsional)</span>
                      </label>
                      <textarea
                        id="lead-description"
                        name="description"
                        rows={3}
                        value={formData.description}
                        onChange={handleChange}
                        placeholder={
                          isEnterpriseSelected
                            ? 'Jelaskan gambaran proyek, jumlah user/cabang, alur kerja bisnis utama, dan target SLA yang diharapkan...'
                            : 'Ceritakan singkat tujuan bisnis, fitur yang diinginkan, atau kendala yang ingin diselesaikan...'
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border bg-white text-sm text-navy focus:outline-none focus:border-blue"
                      />
                    </div>

                    {/* Step 1 Button: Lanjutkan */}
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm px-7 py-3.5 rounded-lg shadow-sm transition-all cursor-pointer"
                      >
                        <span>Lanjutkan</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {/* =========================================================
                    STEP 2 – INFORMASI KONTAK DAN KUALIFIKASI
                ========================================================= */}
                {step === 2 && (
                  <div className="space-y-4">
                    {/* Compact Summary of Step 1 */}
                    <div className="p-3 rounded-xl bg-ice border border-neutral-border flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 text-slate-600">
                        <span className="font-semibold text-navy">{formData.name}</span>
                        <span>•</span>
                        <span>{formData.company}</span>
                        <span>•</span>
                        <span className="text-blue font-medium">{formData.serviceInterest}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        className="text-blue hover:underline font-semibold text-[11px] cursor-pointer"
                      >
                        Ubah Tahap 1
                      </button>
                    </div>

                    {/* 1. WhatsApp & 2. Email */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="lead-whatsapp"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Nomor WhatsApp{' '}
                          {requiresWhatsApp ? (
                            <span className="text-red-500">*</span>
                          ) : (
                            <span className="text-slate-400 font-normal">(opsional)</span>
                          )}
                        </label>
                        <input
                          id="lead-whatsapp"
                          type="tel"
                          name="whatsapp"
                          required={requiresWhatsApp}
                          value={formData.whatsapp}
                          onChange={handleChange}
                          placeholder="Contoh: 08123456789"
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.whatsapp
                              ? 'border-red-400 bg-red-50/30'
                              : 'border-neutral-border'
                          }`}
                        />
                        {fieldErrors.whatsapp && (
                          <p className="text-[11px] text-red-600 mt-1">{fieldErrors.whatsapp}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="lead-email"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Email Aktif <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="lead-email"
                          type="email"
                          name="email"
                          required
                          value={formData.email}
                          onChange={handleChange}
                          placeholder="Contoh: budi@perusahaan.com"
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.email
                              ? 'border-red-400 bg-red-50/30'
                              : 'border-neutral-border'
                          }`}
                        />
                        {fieldErrors.email && (
                          <p className="text-[11px] text-red-600 mt-1">{fieldErrors.email}</p>
                        )}
                      </div>
                    </div>

                    {/* 3. Estimasi Anggaran & 4. Target Pengerjaan */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="lead-budget"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Estimasi Anggaran <span className="text-red-500">*</span>
                        </label>
                        <select
                          id="lead-budget"
                          name="budget"
                          required
                          value={formData.budget}
                          onChange={handleChange}
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.budget
                              ? 'border-red-400 bg-red-50/30'
                              : 'border-neutral-border'
                          }`}
                        >
                          <option value="">-- Pilih Estimasi Anggaran --</option>
                          {BUDGET_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.budget && (
                          <p className="text-[11px] text-red-600 mt-1">{fieldErrors.budget}</p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="lead-timeline"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          Target Pengerjaan <span className="text-red-500">*</span>
                        </label>
                        <select
                          id="lead-timeline"
                          name="timeline"
                          required
                          value={formData.timeline}
                          onChange={handleChange}
                          className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-navy bg-white focus:outline-none focus:border-blue ${
                            fieldErrors.timeline
                              ? 'border-red-400 bg-red-50/30'
                              : 'border-neutral-border'
                          }`}
                        >
                          <option value="">-- Pilih Target Pengerjaan --</option>
                          {TIMELINE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.timeline && (
                          <p className="text-[11px] text-red-600 mt-1">{fieldErrors.timeline}</p>
                        )}
                      </div>
                    </div>

                    {/* 5. Preferensi Follow-up */}
                    <div>
                      <span className="block text-xs font-semibold text-navy mb-2">
                        Preferensi Follow-up <span className="text-red-500">*</span>
                      </span>
                      <div className="space-y-2">
                        {FOLLOWUP_PREFERENCE_OPTIONS.map((opt) => {
                          const selected = formData.followUpPreference === opt;
                          return (
                            <label
                              key={opt}
                              className={`flex items-center gap-3 p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                                selected
                                  ? 'bg-blue-soft/70 border-blue text-navy font-semibold'
                                  : 'bg-white border-neutral-border text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              <input
                                type="radio"
                                name="followUpPreference"
                                value={opt}
                                checked={selected}
                                onChange={handleChange}
                                className="h-4 w-4 text-blue focus:ring-blue"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                      {fieldErrors.followUpPreference && (
                        <p className="text-[11px] text-red-600 mt-1">
                          {fieldErrors.followUpPreference}
                        </p>
                      )}
                    </div>

                    {/* 5b. Kode Referral Marketing (Opsional / Auto-Terisi) */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor="lead-referral-code"
                          className="block text-xs font-semibold text-navy"
                        >
                          Kode Referral Marketing{' '}
                          <span className="text-slate-400 font-normal">(opsional)</span>
                        </label>
                        {formData.referralCode && (
                          <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            Terhubung ke Kode: {formData.referralCode.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <input
                        id="lead-referral-code"
                        type="text"
                        name="referralCode"
                        value={formData.referralCode}
                        onChange={(e) => {
                          const nextVal = e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
                          setFormData((prev) => ({ ...prev, referralCode: nextVal }));
                        }}
                        placeholder="Contoh: BUDI10 (otomatis terisi jika membuka link referral)"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border bg-white text-sm font-mono uppercase text-navy focus:outline-none focus:border-blue"
                      />
                    </div>

                    {/* 6. Persetujuan Komunikasi (2 Checkbox Terpisah, Default Unchecked) */}
                    <div className="pt-2 space-y-3 border-t border-neutral-border">
                      <div
                        className={`p-3.5 rounded-xl border ${
                          fieldErrors.communicationConsent
                            ? 'bg-red-50/60 border-red-300'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <label className="flex items-start gap-3 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            name="communicationConsent"
                            checked={formData.communicationConsent}
                            onChange={handleChange}
                            className="mt-0.5 h-5 w-5 rounded border-neutral-border text-blue focus:ring-blue shrink-0"
                          />
                          <span className="text-xs text-slate-700 leading-relaxed">
                            <strong className="text-navy">Persetujuan Komunikasi Permintaan *</strong> — Saya menyetujui bahwa data di atas digunakan oleh tim Smart Tech untuk memproses dan menindaklanjuti permintaan konsultasi, demo, atau penawaran saya.
                          </span>
                        </label>
                        {fieldErrors.communicationConsent && (
                          <p className="text-[11px] text-red-600 mt-1.5 pl-8">
                            {fieldErrors.communicationConsent}
                          </p>
                        )}
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
                        <label className="flex items-start gap-3 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            name="marketingConsent"
                            checked={formData.marketingConsent}
                            onChange={handleChange}
                            className="mt-0.5 h-5 w-5 rounded border-neutral-border text-blue focus:ring-blue shrink-0"
                          />
                          <span className="text-xs text-slate-600 leading-relaxed">
                            <strong className="text-navy">Persetujuan Informasi Pemasaran (Opsional)</strong> — Saya bersedia menerima informasi promo, studi kasus, dan pembaruan layanan digital dari Smart Tech secara berkala.
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Step 2 Buttons: Kembali & Kirim Permintaan */}
                    <div className="pt-2 pb-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        disabled={isSubmitting}
                        className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-1.5 px-5 py-3.5 rounded-lg border border-neutral-border bg-white hover:bg-slate-50 text-navy font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Kembali</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full sm:flex-initial min-h-[48px] inline-flex items-center justify-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm px-8 py-3.5 rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? (
                          <>
                            <span className="material-symbols-outlined animate-spin text-base shrink-0">
                              progress_activity
                            </span>
                            <span>Mengirim Permintaan...</span>
                          </>
                        ) : (
                          <>
                            <span>Kirim Permintaan</span>
                            <span className="material-symbols-outlined text-base shrink-0">send</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
