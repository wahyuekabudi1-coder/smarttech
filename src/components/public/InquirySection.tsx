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
import { TechnologyWave } from './TechVisualMotifs';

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

const OPTION_LABEL_EN: Record<string, string> = {
  // Ad budgets
  'Rp3–5 juta / bulan': 'IDR 3–5M / month',
  'Rp5–10 juta / bulan': 'IDR 5–10M / month',
  'Rp10–25 juta / bulan': 'IDR 10–25M / month',
  'Rp25–50 juta / bulan': 'IDR 25–50M / month',
  'Di atas Rp50 juta / bulan': 'Above IDR 50M / month',
  'Belum menentukan': 'Not decided yet',
  // Addons
  'Domain & Hosting': 'Domain & Hosting',
  'Multi-Bahasa (ID / EN)': 'Multilingual (ID / EN)',
  'Integrasi Payment Gateway': 'Payment Gateway Integration',
  'Integrasi Ongkir / Kurir': 'Shipping & Courier Integration',
  'Copywriting Konten': 'Content Copywriting',
  'Kontrak Maintenance Berkala': 'Ongoing Maintenance Retainer',
  // Industries
  'Retail / E-commerce': 'Retail / E-Commerce',
  'Food & Beverage': 'Food & Beverage',
  'Travel & Tourism': 'Travel & Tourism',
  Property: 'Property & Real Estate',
  'Professional Services': 'Professional Services',
  Education: 'Education',
  Healthcare: 'Healthcare',
  Other: 'Other',
  // Service interests
  'Website Company Profile': 'Company Profile Website',
  'Custom Website / Web Application': 'Custom Website / Web Application',
  'E-commerce Website': 'E-Commerce Website',
  'Mobile Application Development': 'Mobile Application Development',
  'Sistem Informasi / Dashboard': 'Information System / Dashboard',
  'Digital Marketing': 'Digital Marketing',
  'SEO Optimization': 'SEO Optimization',
  'Website Redesign': 'Website Redesign',
  'Belum tahu, ingin konsultasi': 'Not sure yet — need consultation',
  // Request types
  'Minta Demo': 'Request a Demo',
  'Konsultasi Proyek': 'Project Consultation',
  'Minta Penawaran Harga': 'Request a Quote',
  'Informasi Layanan': 'Service Information',
  // Budgets
  'Di bawah Rp3 juta': 'Under IDR 3M',
  'Rp3–5 juta': 'IDR 3–5M',
  'Rp5–10 juta': 'IDR 5–10M',
  'Rp10–20 juta': 'IDR 10–20M',
  'Rp20–50 juta': 'IDR 20–50M',
  'Rp50–100 juta': 'IDR 50–100M',
  'Di atas Rp50 juta': 'Above IDR 50M',
  'Di atas Rp100 juta': 'Above IDR 100M',
  // Timelines
  Secepatnya: 'As soon as possible',
  'Dalam 1 bulan': 'Within 1 month',
  'Dalam 1–3 bulan': 'Within 1–3 months',
  'Masih tahap perencanaan': 'Still in planning stage',
  // Follow-up
  WhatsApp: 'WhatsApp',
  Email: 'Email',
  'Tidak ingin dihubungi dahulu, hanya meminta informasi':
    'Do not contact yet — requesting information only',
};

const OPTION_LABEL_ID: Record<string, string> = {
  'Retail / E-commerce': 'Ritel / E-Commerce',
  'Food & Beverage': 'Kuliner (Food & Beverage)',
  'Travel & Tourism': 'Perjalanan & Pariwisata',
  Property: 'Properti & Real Estat',
  'Professional Services': 'Jasa Profesional',
  Education: 'Pendidikan',
  Healthcare: 'Kesehatan',
  Other: 'Lainnya',
};

function getOptionLabel(value: string, isId: boolean): string {
  if (isId) return OPTION_LABEL_ID[value] || value;
  return OPTION_LABEL_EN[value] || value;
}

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
  const isId = currentLang === 'id';
  const bi = (idText: string, enText: string) => (isId ? idText : enText);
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
      errors.name = bi(
        'Nama lengkap wajib diisi (minimal 2 karakter).',
        'Full name is required (at least 2 characters).'
      );
    }
    if (!formData.company.trim() || formData.company.trim().length < 2) {
      errors.company = bi(
        'Nama perusahaan atau bisnis wajib diisi.',
        'Company or business name is required.'
      );
    }
    if (!formData.industry) {
      errors.industry = bi('Silakan pilih bidang usaha Anda.', 'Please select your industry.');
    }
    if (!formData.serviceInterest) {
      errors.serviceInterest = bi(
        'Silakan pilih layanan yang diminati.',
        'Please select the service you are interested in.'
      );
    }
    if (!formData.requestType) {
      errors.requestType = bi(
        'Silakan pilih jenis permintaan.',
        'Please select a request type.'
      );
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage(
        bi(
          'Mohon lengkapi informasi bisnis dan kebutuhan pada Tahap 1.',
          'Please complete all required business and project fields in Step 1.'
        )
      );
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
        errors.whatsapp = bi(
          'Nomor WhatsApp wajib diisi dengan format valid (9–16 digit, misal 08123456789).',
          'A valid WhatsApp number is required (9–16 digits, e.g. +628123456789).'
        );
      }
    } else if (formData.whatsapp.trim() && (cleanWA.length < 9 || cleanWA.length > 16)) {
      errors.whatsapp = bi(
        'Format nomor WhatsApp tidak valid (9–16 digit).',
        'Invalid WhatsApp number format (9–16 digits).'
      );
    }

    const emailTrim = formData.email.trim();
    if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      errors.email = bi(
        'Email aktif wajib diisi dengan format yang valid.',
        'Please enter a valid active email address.'
      );
    }

    if (!formData.budget) {
      errors.budget = bi(
        'Silakan pilih estimasi anggaran proyek.',
        'Please select an estimated project budget.'
      );
    }

    if (!formData.timeline) {
      errors.timeline = bi(
        'Silakan pilih target pengerjaan.',
        'Please select your target timeline.'
      );
    }

    if (!formData.followUpPreference) {
      errors.followUpPreference = bi(
        'Silakan pilih preferensi follow-up.',
        'Please select your preferred follow-up method.'
      );
    }

    if (!formData.communicationConsent) {
      errors.communicationConsent = bi(
        'Anda wajib menyetujui penggunaan data untuk menindaklanjuti permintaan ini.',
        'You must agree to data usage so our team can follow up on your request.'
      );
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMessage(
        bi(
          'Mohon periksa kembali informasi kontak, kualifikasi, dan persetujuan komunikasi.',
          'Please review your contact details, qualification answers, and communication consent.'
        )
      );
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
          bi('Permintaan Berhasil Dikirim', 'Request Submitted Successfully'),
          isId
            ? data.message ||
                'Tim Smart Tech telah menerima permintaan Anda dan akan menindaklanjuti sesuai preferensi Anda.'
            : 'Our team has received your inquiry and will follow up according to your preferred channel.'
        );
      } else {
        setErrorMessage(
          data.message ||
            bi(
              'Gagal mengirim formulir. Silakan periksa kembali data Anda.',
              'Failed to submit the form. Please review your details and try again.'
            )
        );
      }
    } catch {
      setErrorMessage(
        bi(
          'Terjadi kendala jaringan saat mengirim data. Silakan coba kembali.',
          'A network error occurred while submitting your request. Please try again.'
        )
      );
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
    <section id="kontak" className="relative overflow-hidden py-20 bg-ice border-t border-neutral-border">
      <TechnologyWave surface="light" />
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Heading, Structured Process & Official Email Only (No Public WhatsApp) */}
          <div className="lg:col-span-5 space-y-6">
            <span className="font-mono text-xs text-blue font-semibold uppercase tracking-wider block">
              {bi('Konsultasi Proyek', 'Project Consultation')}
            </span>
            <h1 className="font-heading font-bold text-3xl sm:text-4xl text-navy tracking-tight leading-tight text-balance">
              {isId ? 'Diskusikan Proyek Anda Bersama Kami' : <>Let&apos;s Discuss Your Project</>}
            </h1>
            <p className="text-neutral-muted text-base leading-relaxed">
              {isId ? (
                'Ceritakan kebutuhan bisnis dan solusi digital yang Anda cari. Tim kami akan meninjau kebutuhan Anda dan segera menghubungi Anda kembali.'
              ) : (
                <>
                  Tell us about your business needs and the digital solution you&apos;re looking for. Our team will review your requirements and get back to you.
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600">
              <span>{bi('Pengembangan Website', 'Website Development')}</span>
              <span aria-hidden="true" className="text-blue">·</span>
              <span>{bi('Pengembangan Aplikasi Mobile', 'Mobile Application Development')}</span>
              <span aria-hidden="true" className="text-blue">·</span>
              <span>{bi('Pemasaran Digital', 'Digital Marketing')}</span>
            </div>

            {/* Structured Consultation Assurance */}
            <div className="bg-white rounded-2xl border border-neutral-border p-5 space-y-3.5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-blue font-semibold">
                <span className="material-symbols-outlined text-base">verified_user</span>
                <span>{bi('Alur Konsultasi Profesional', 'Structured Consultation Process')}</span>
              </div>
              <ul className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-soft text-blue font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    {bi(
                      'Lengkapi kebutuhan bisnis dan kualifikasi singkat Anda melalui formulir 2 tahap di samping.',
                      'Share your business objectives and brief project qualification through the 2-step form.'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-soft text-blue font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    {bi(
                      'Anda langsung menerima email konfirmasi otomatis beserta ID permintaan resmi.',
                      'Receive an immediate automated confirmation email along with your official inquiry ID.'
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-blue-soft text-blue font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    {bi(
                      'Tim konsultan digital Smart Tech akan menghubungi Anda sesuai preferensi komunikasi yang Anda pilih dalam 1x24 jam kerja.',
                      'Our digital consultants will follow up via your preferred communication channel within one business day.'
                    )}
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
                    {bi('Email Resmi Perusahaan', 'Official Corporate Email')}
                  </span>
                  <a
                    href="mailto:info@smarttechindo.com"
                    className="font-medium text-navy hover:text-blue transition-colors"
                  >
                    info@smarttechindo.com
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <div className="w-10 h-10 rounded-xl bg-white border border-neutral-border flex items-center justify-center text-blue shadow-xs shrink-0">
                  <span className="material-symbols-outlined text-xl">pin_drop</span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-neutral-muted uppercase">
                    {bi('Lokasi Studio', 'Studio Location')}
                  </span>
                  <span className="font-medium text-navy">
                    {bi('Malang, Jawa Timur, Indonesia', 'Malang, East Java, Indonesia')}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 text-sm">
                <div className="w-10 h-10 rounded-xl bg-white border border-neutral-border flex items-center justify-center text-blue shadow-xs shrink-0">
                  <span className="material-symbols-outlined text-xl">lock</span>
                </div>
                <div>
                  <span className="block font-mono text-[11px] text-neutral-muted uppercase">
                    {bi('Privasi & Keamanan Data', 'Data Privacy & Security')}
                  </span>
                  <span className="text-xs text-slate-600">
                    {bi(
                      'Data kontak Anda tersimpan privat dan tidak dibagikan ke pihak ketiga.',
                      'Your contact information is kept strictly confidential and never shared with third parties.'
                    )}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-border">
                <span className="block font-mono text-[11px] text-neutral-muted uppercase mb-2.5">
                  {bi('Eksplorasi Layanan & Harga', 'Explore Services & Pricing')}
                </span>
                <div className="flex flex-wrap gap-2 text-xs font-medium">
                  {[
                    {
                      label: bi('Layanan Website', 'Website Services'),
                      href: '/services/website-development',
                    },
                    {
                      label: bi('Layanan Aplikasi Mobile', 'Mobile App Services'),
                      href: '/services/mobile-application-development',
                    },
                    {
                      label: bi('Layanan Pemasaran Digital', 'Digital Marketing Services'),
                      href: '/services/digital-marketing',
                    },
                    {
                      label: bi('Harga Website', 'Website Pricing'),
                      href: '/pricing/website-development',
                    },
                    {
                      label: bi('Harga Aplikasi Mobile', 'Mobile App Pricing'),
                      href: '/pricing/mobile-application-development',
                    },
                    {
                      label: bi('Harga Google Ads', 'Google Ads Pricing'),
                      href: '/pricing/digital-marketing',
                    },
                    {
                      label: bi('Demo Website & Aplikasi', 'Website & App Demos'),
                      href: '/demos',
                    },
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
          <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-border p-5 sm:p-8 shadow-sm">
            {isSubmitted ? (
              <div className="flex flex-col items-center justify-center py-6 text-center space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <span className="material-symbols-outlined text-3xl">check_circle</span>
                </div>
                <div className="space-y-2">
                  <span className="inline-block font-mono text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-blue-soft text-blue font-semibold">
                    {bi('Permintaan Terdaftar', 'Inquiry Registered')} • {submittedSummary?.leadId}
                  </span>
                  <h2 className="font-heading font-bold text-2xl text-navy">
                    {bi(
                      'Terima Kasih! Permintaan Anda Telah Kami Terima',
                      'Thank You! We Have Received Your Request'
                    )}
                  </h2>
                  <p className="text-neutral-muted text-sm max-w-md mx-auto leading-relaxed">
                    {bi(
                      'Tim Smart Tech sedang meninjau kebutuhan Anda dan akan menindaklanjuti melalui kanal yang Anda pilih dalam 1x24 jam kerja.',
                      'Our team is reviewing your requirements and will follow up via your preferred channel within one business day.'
                    )}
                  </p>
                </div>

                {submittedSummary && (
                  <div className="w-full max-w-md bg-ice rounded-xl border border-neutral-border p-4 text-left text-xs space-y-2">
                    {submittedSummary.selectedPackage && (
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">
                          {bi('Paket Terpilih:', 'Selected Package:')}
                        </span>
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
                        <span className="text-slate-500">
                          {bi('Platform Aplikasi:', 'App Platform:')}
                        </span>
                        <span className="font-semibold text-navy">
                          {submittedSummary.selectedPlatform}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">
                        {bi('Jenis Permintaan:', 'Request Type:')}
                      </span>
                      <span className="font-semibold text-navy">
                        {getOptionLabel(submittedSummary.requestType, isId)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">
                        {bi('Layanan Diminati:', 'Service of Interest:')}
                      </span>
                      <span className="font-semibold text-navy">
                        {getOptionLabel(submittedSummary.serviceInterest, isId)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">
                        {bi('Preferensi Follow-up:', 'Follow-Up Preference:')}
                      </span>
                      <span className="font-semibold text-blue">
                        {getOptionLabel(submittedSummary.followUpPreference, isId)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-neutral-border flex items-center gap-2 text-emerald-700">
                      <span className="material-symbols-outlined text-base">mail</span>
                      <span>
                        {bi(
                          'Konfirmasi penerimaan telah dicatat untuk email aktif Anda.',
                          'A receipt confirmation has been logged for your active email address.'
                        )}
                      </span>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="mt-2 px-6 py-2.5 rounded-lg bg-blue hover:bg-blue-hover text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  {bi('Ajukan Permintaan Lainnya', 'Submit Another Request')}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* Multi-step Progress Header */}
                <div className="space-y-3 pb-4 border-b border-neutral-border">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold text-blue uppercase tracking-wider">
                      {isId ? `Tahap ${step} dari 2` : `Step ${step} of 2`}
                    </span>
                    <span className="text-slate-500 font-medium">
                      {step === 1
                        ? bi('Informasi Bisnis & Kebutuhan', 'Business & Project Details')
                        : bi('Informasi Kontak & Kualifikasi', 'Contact & Qualification')}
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
                          {bi('Bisnis & Kebutuhan', 'Business & Needs')}
                        </span>
                        <span className="block text-[10px] text-slate-500 truncate">
                          {bi('Profil & jenis layanan', 'Profile & service scope')}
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
                          {bi('Kontak & Kualifikasi', 'Contact & Qualification')}
                        </span>
                        <span className="block text-[10px] text-slate-500 truncate">
                          {bi('Anggaran, jadwal & persetujuan', 'Budget, timeline & consent')}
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
                      <span className="font-bold block text-blue-950">
                        {bi('Referensi Minat Solusi:', 'Selected Solution Reference:')}
                      </span>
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
                          {bi('Nama Lengkap', 'Full Name')} <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="lead-name"
                          type="text"
                          name="name"
                          required
                          value={formData.name}
                          onChange={handleChange}
                          placeholder={bi('Contoh: Budi Santoso', 'e.g. Alex Morgan')}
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
                          {bi('Nama Perusahaan / Bisnis', 'Company / Business Name')}{' '}
                          <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="lead-company"
                          type="text"
                          name="company"
                          required
                          value={formData.company}
                          onChange={handleChange}
                          placeholder={bi('Contoh: PT Nusantara Digital', 'e.g. Acme Digital Corp')}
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
                          {bi('Bidang Usaha', 'Industry')} <span className="text-red-500">*</span>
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
                          <option value="">
                            {bi('-- Pilih Bidang Usaha --', '-- Select Industry --')}
                          </option>
                          {INDUSTRY_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {getOptionLabel(opt, isId)}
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
                          {bi('Layanan yang Diminati', 'Service of Interest')}{' '}
                          <span className="text-red-500">*</span>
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
                          <option value="">
                            {bi('-- Pilih Layanan --', '-- Select Service --')}
                          </option>
                          {SERVICE_INTEREST_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {getOptionLabel(opt, isId)}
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
                        {bi('Jenis Permintaan', 'Request Type')}{' '}
                        <span className="text-red-500">*</span>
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
                              <span>{getOptionLabel(opt, isId)}</span>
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
                          {bi('Kategori Layanan Utama', 'Primary Service Category')}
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
                            {bi('Pengembangan Website', 'Website Development')}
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
                            {bi('Aplikasi Mobile', 'Mobile Application')}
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
                            {bi('Pemasaran Digital', 'Digital Marketing')}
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
                                {bi(
                                  'Paket Pengembangan Aplikasi Mobile',
                                  'Mobile Application Development Package'
                                )}
                              </label>
                              <select
                                id="lead-package"
                                name="selectedPackage"
                                value={formData.selectedPackage}
                                onChange={(e) => handleSelectPackageOption(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                              >
                                <option value="">
                                  {bi('-- Belum menentukan paket --', '-- Not decided on a package yet --')}
                                </option>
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
                                {bi('Estimasi Biaya Pengembangan', 'Estimated Development Fee')}
                              </label>
                              <input
                                id="lead-package-price"
                                type="text"
                                name="selectedPackagePrice"
                                readOnly
                                value={
                                  formData.selectedPackagePrice ||
                                  bi(
                                    'Mulai Rp25.000.000 (sesuai platform)',
                                    'Starting from Rp25,000,000 (depends on platform)'
                                  )
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-[#2F70F2] tabular-nums"
                              />
                            </div>
                          </div>

                          <div>
                            <span className="block text-xs font-semibold text-[#171E24] mb-1.5">
                              {bi('Platform Aplikasi Target', 'Target App Platform')}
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
                                {isId
                                  ? 'Biaya Pengembangan Saja — Tidak Termasuk Biaya Pihak Ketiga.'
                                  : 'Development Fee Only — Third-Party Costs Not Included.'}
                              </strong>{' '}
                              {bi(
                                'Akun Google Play, Apple Developer, cloud server, dan layanan pihak ketiga didaftarkan atas nama klien.',
                                'Google Play, Apple Developer, cloud hosting, and third-party accounts are registered under the client’s own name.'
                              )}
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
                                {bi('Paket Google Ads Management', 'Google Ads Management Package')}
                              </label>
                              <select
                                id="lead-package"
                                name="selectedPackage"
                                value={formData.selectedPackage}
                                onChange={(e) => handleSelectPackageOption(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                              >
                                <option value="">
                                  {bi('-- Belum menentukan paket --', '-- Not decided on a package yet --')}
                                </option>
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
                                {bi('Biaya Pengelolaan (Bulanan)', 'Monthly Management Fee')}
                              </label>
                              <input
                                id="lead-package-price"
                                type="text"
                                name="selectedPackagePrice"
                                readOnly
                                value={
                                  formData.selectedPackagePrice
                                    ? `${formData.selectedPackagePrice}${formData.campaignQuota ? ` · ${formData.campaignQuota}` : ''}`
                                    : bi('Mulai Rp1.500.000 / bulan', 'Starting from Rp1,500,000 / month')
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
                              {bi(
                                'Estimasi Anggaran Iklan Bulanan (Terpisah dari Biaya Pengelolaan)',
                                'Estimated Monthly Advertising Budget (Separate from Management Fee)'
                              )}
                            </label>
                            <select
                              id="lead-ad-budget"
                              name="advertisingBudget"
                              value={formData.advertisingBudget}
                              onChange={handleChange}
                              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                            >
                              <option value="">
                                {bi(
                                  '-- Pilih Estimasi Anggaran Iklan ke Google --',
                                  '-- Select Estimated Google Ad Spend --'
                                )}
                              </option>
                              {AD_BUDGET_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {getOptionLabel(opt, isId)}
                                </option>
                              ))}
                            </select>
                            <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                              <strong className="text-[#171E24]">
                                {isId
                                  ? 'Biaya Pengelolaan Saja — Tidak Termasuk Anggaran Iklan.'
                                  : 'Management Fee Only — Advertising Budget Not Included.'}
                              </strong>{' '}
                              {bi(
                                'Saldo iklan dibayarkan langsung oleh klien ke akun Google Ads milik klien sendiri.',
                                'Advertising spend is paid directly by the client to their own Google Ads account.'
                              )}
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
                                {bi(
                                  'Paket Pengembangan Website Referensi',
                                  'Reference Website Development Package'
                                )}
                              </label>
                              <select
                                id="lead-package"
                                name="selectedPackage"
                                value={formData.selectedPackage}
                                onChange={(e) => handleSelectPackageOption(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#171E24] focus:outline-none focus:border-[#2F70F2]"
                              >
                                <option value="">
                                  {bi('-- Belum menentukan paket --', '-- Not decided on a package yet --')}
                                </option>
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
                                {bi('Harga Paket Referensi (Sekali Bayar)', 'Reference Package Price (One-Time)')}
                              </label>
                              <input
                                id="lead-package-price"
                                type="text"
                                name="selectedPackagePrice"
                                readOnly
                                value={
                                  formData.selectedPackagePrice ||
                                  bi('Menyesuaikan ruang lingkup', 'Tailored to project scope')
                                }
                                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono font-bold text-[#2F70F2] tabular-nums"
                              />
                            </div>
                          </div>

                          {/* Fitur Tambahan Opsional */}
                          <div>
                            <span className="block text-[11px] font-semibold text-slate-600 mb-2">
                              {bi(
                                'Kebutuhan / Fitur Tambahan (opsional)',
                                'Additional Requirements / Add-Ons (optional)'
                              )}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {OPTIONAL_ADDON_FEATURES.map((feat) => {
                                const active = formData.additionalFeatures.includes(feat);
                                const featLabel = getOptionLabel(feat, isId);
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
                                    {active ? `✓ ${featLabel}` : `+ ${featLabel}`}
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
                            {bi('KONSULTASI KHUSUS ENTERPRISE', 'DEDICATED ENTERPRISE CONSULTATION')}
                          </span>
                          <span className="text-[11px] text-slate-300 font-mono tabular-nums">
                            {formData.selectedPackagePrice || bi('Mulai Rp25.000.000', 'From Rp25,000,000')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {bi(
                            'Harga final Enterprise ditentukan setelah analisis kebutuhan, kompleksitas fitur, integrasi, dan estimasi waktu pengerjaan.',
                            'Final Enterprise pricing is determined after scoping requirements, feature complexity, system integrations, and delivery timeline.'
                          )}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="enterprise-system-needs"
                              className="block text-xs font-semibold text-white mb-1"
                            >
                              {bi('Kebutuhan Sistem Utama', 'Core System Requirements')}
                            </label>
                            <input
                              id="enterprise-system-needs"
                              type="text"
                              name="enterpriseSystemNeeds"
                              value={formData.enterpriseSystemNeeds}
                              onChange={handleChange}
                              placeholder={bi(
                                'Contoh: ERP, CRM, Portal Multi-Cabang, Workflow',
                                'e.g. ERP, CRM, Multi-Branch Portal, Workflow'
                              )}
                              className="w-full px-3 py-2 rounded-lg border border-white/15 bg-white/10 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#00D2D3]"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="enterprise-integrations"
                              className="block text-xs font-semibold text-white mb-1"
                            >
                              {bi('Jenis Integrasi yang Dibutuhkan', 'Required Integrations')}
                            </label>
                            <input
                              id="enterprise-integrations"
                              type="text"
                              name="enterpriseIntegrations"
                              value={formData.enterpriseIntegrations}
                              onChange={handleChange}
                              placeholder={bi(
                                'Contoh: API Akuntansi, Payment Gateway, SSO, ERP',
                                'e.g. Accounting API, Payment Gateway, SSO, ERP'
                              )}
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
                        {isEnterpriseSelected
                          ? bi('Gambaran Proyek & Skala Pengguna', 'Project Overview & User Scale')
                          : bi('Deskripsi Kebutuhan', 'Project Requirements')}{' '}
                        <span className="text-slate-400 font-normal">
                          ({bi('opsional', 'optional')})
                        </span>
                      </label>
                      <textarea
                        id="lead-description"
                        name="description"
                        rows={3}
                        value={formData.description}
                        onChange={handleChange}
                        placeholder={
                          isEnterpriseSelected
                            ? bi(
                                'Jelaskan gambaran proyek, jumlah user/cabang, alur kerja bisnis utama, dan target SLA yang diharapkan...',
                                'Describe your project overview, number of users/branches, core workflows, and expected SLA...'
                              )
                            : bi(
                                'Ceritakan singkat tujuan bisnis, fitur yang diinginkan, atau kendala yang ingin diselesaikan...',
                                'Briefly describe your business goals, desired features, or challenges you want to solve...'
                              )
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-border bg-white text-sm text-navy focus:outline-none focus:border-blue"
                      />
                    </div>

                    {/* Step 1 Button: Lanjutkan */}
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm px-6 sm:px-7 py-3 sm:py-3.5 rounded-lg shadow-sm transition-all cursor-pointer"
                      >
                        <span>{bi('Lanjutkan', 'Continue')}</span>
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
                        <span className="text-blue font-medium">
                          {getOptionLabel(formData.serviceInterest, isId)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        className="text-blue hover:underline font-semibold text-[11px] cursor-pointer"
                      >
                        {bi('Ubah Tahap 1', 'Edit Step 1')}
                      </button>
                    </div>

                    {/* 1. WhatsApp & 2. Email */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="lead-whatsapp"
                          className="block text-xs font-semibold text-navy mb-1.5"
                        >
                          {bi('Nomor WhatsApp', 'WhatsApp Number')}{' '}
                          {requiresWhatsApp ? (
                            <span className="text-red-500">*</span>
                          ) : (
                            <span className="text-slate-400 font-normal">
                              ({bi('opsional', 'optional')})
                            </span>
                          )}
                        </label>
                        <input
                          id="lead-whatsapp"
                          type="tel"
                          name="whatsapp"
                          required={requiresWhatsApp}
                          value={formData.whatsapp}
                          onChange={handleChange}
                          placeholder={bi('Contoh: 08123456789', 'e.g. +628123456789')}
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
                          {bi('Email Aktif', 'Active Email')} <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="lead-email"
                          type="email"
                          name="email"
                          required
                          value={formData.email}
                          onChange={handleChange}
                          placeholder={bi('Contoh: budi@perusahaan.com', 'e.g. alex@company.com')}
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
                          {bi('Estimasi Anggaran', 'Estimated Budget')}{' '}
                          <span className="text-red-500">*</span>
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
                          <option value="">
                            {bi('-- Pilih Estimasi Anggaran --', '-- Select Estimated Budget --')}
                          </option>
                          {BUDGET_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {getOptionLabel(opt, isId)}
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
                          {bi('Target Pengerjaan', 'Target Timeline')}{' '}
                          <span className="text-red-500">*</span>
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
                          <option value="">
                            {bi('-- Pilih Target Pengerjaan --', '-- Select Target Timeline --')}
                          </option>
                          {TIMELINE_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {getOptionLabel(opt, isId)}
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
                        {bi('Preferensi Follow-up', 'Follow-Up Preference')}{' '}
                        <span className="text-red-500">*</span>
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
                              <span>{getOptionLabel(opt, isId)}</span>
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
                          {bi('Kode Referral Marketing', 'Marketing Referral Code')}{' '}
                          <span className="text-slate-400 font-normal">
                            ({bi('opsional', 'optional')})
                          </span>
                        </label>
                        {formData.referralCode && (
                          <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                            {bi('Terhubung ke Kode:', 'Linked to Code:')}{' '}
                            {formData.referralCode.toUpperCase()}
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
                        placeholder={bi(
                          'Contoh: BUDI10 (otomatis terisi jika membuka link referral)',
                          'e.g. PARTNER10 (auto-filled when opening a referral link)'
                        )}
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
                            <strong className="text-navy">
                              {bi(
                                'Persetujuan Komunikasi Permintaan *',
                                'Inquiry Communication Consent *'
                              )}
                            </strong>{' '}
                            —{' '}
                            {bi(
                              'Saya menyetujui bahwa data di atas digunakan oleh tim Smart Tech untuk memproses dan menindaklanjuti permintaan konsultasi, demo, atau penawaran saya.',
                              'I agree that the information above may be used by the Smart Tech team to process and follow up on my consultation, demo, or quotation request.'
                            )}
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
                            <strong className="text-navy">
                              {bi(
                                'Persetujuan Informasi Pemasaran (Opsional)',
                                'Marketing Updates Consent (Optional)'
                              )}
                            </strong>{' '}
                            —{' '}
                            {bi(
                              'Saya bersedia menerima informasi promo, studi kasus, dan pembaruan layanan digital dari Smart Tech secara berkala.',
                              'I would like to occasionally receive promotional offers, case studies, and digital service updates from Smart Tech.'
                            )}
                          </span>
                        </label>
                      </div>
                    </div>

                    {/* Step 2 Buttons: Kembali & Kirim Permintaan */}
                    <div className="pt-2 pb-2 flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        disabled={isSubmitting}
                        className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-lg border border-neutral-border bg-white hover:bg-slate-50 text-navy font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{bi('Kembali', 'Back')}</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-auto max-w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 bg-blue hover:bg-blue-hover text-white font-semibold text-sm px-6 sm:px-8 py-3 rounded-lg shadow-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? (
                          <>
                            <span className="material-symbols-outlined animate-spin text-base shrink-0">
                              progress_activity
                            </span>
                            <span>{bi('Mengirim Permintaan...', 'Submitting Request...')}</span>
                          </>
                        ) : (
                          <>
                            <span>{bi('Kirim Permintaan', 'Submit Request')}</span>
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
