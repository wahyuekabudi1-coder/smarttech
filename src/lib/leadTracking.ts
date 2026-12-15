import type { LeadSourceCategory, LeadUtmParams, ReferralAttributionSource } from '../types';

const TRACKING_STORAGE_KEY = 'smarttech_lead_attribution_v1';
const REFERRAL_STORAGE_KEY = 'smarttech_referral_attribution_v1';
const VISITOR_STORAGE_KEY = 'smarttech_visitor_key_v1';
const DEFAULT_REFERRAL_WINDOW_DAYS = 30;

export interface LeadAttributionData {
  leadSource: LeadSourceCategory;
  interestSource: string;
  utm: LeadUtmParams;
  landingPage: string;
  referrer: string;
}

export interface StoredReferralAttribution {
  referralCode: string;
  marketingName?: string;
  referralSource: Exclude<ReferralAttributionSource, 'admin_assigned'>;
  attributedAt: string;
  expiresAt: string;
  landingPage: string;
}

function normalizeReferralCode(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 32);
}

export function getOrCreateVisitorKey(): string {
  if (typeof window === 'undefined') return 'ssr-visitor';
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `vis_${Date.now().toString(36)}`;
  }
}

export function getStoredReferralAttribution(): StoredReferralAttribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(REFERRAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredReferralAttribution>;
    const code = normalizeReferralCode(parsed.referralCode);
    const expiresAtMs = parsed.expiresAt ? Date.parse(parsed.expiresAt) : NaN;
    if (!code || Number.isNaN(expiresAtMs) || expiresAtMs <= Date.now()) {
      window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
      return null;
    }
    return {
      referralCode: code,
      marketingName: parsed.marketingName,
      referralSource: parsed.referralSource === 'manual_input' ? 'manual_input' : 'referral_link',
      attributedAt: parsed.attributedAt || new Date().toISOString(),
      expiresAt: parsed.expiresAt!,
      landingPage: parsed.landingPage || '/',
    };
  } catch {
    return null;
  }
}

export function saveReferralAttribution(
  referralCode: string,
  options?: {
    referralSource?: Exclude<ReferralAttributionSource, 'admin_assigned'>;
    marketingName?: string;
    windowDays?: number;
    landingPage?: string;
  }
): StoredReferralAttribution | null {
  if (typeof window === 'undefined') return null;
  const normalized = normalizeReferralCode(referralCode);
  if (!normalized || normalized.length < 3) return null;

  const days = Math.max(1, Number(options?.windowDays || DEFAULT_REFERRAL_WINDOW_DAYS));
  const now = Date.now();
  const payload: StoredReferralAttribution = {
    referralCode: normalized,
    marketingName: options?.marketingName,
    referralSource: options?.referralSource || 'referral_link',
    attributedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + days * 24 * 60 * 60 * 1000).toISOString(),
    landingPage:
      options?.landingPage || `${window.location.pathname || '/'}${window.location.search || ''}`,
  };

  try {
    window.localStorage.setItem(REFERRAL_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota / privacy restrictions
  }
  return payload;
}

export function clearReferralAttribution(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function detectInitialTrafficSource(utm: LeadUtmParams, referrer: string): LeadSourceCategory {
  const src = (utm.utm_source || '').toLowerCase();
  const med = (utm.utm_medium || '').toLowerCase();

  if (
    src.includes('google') &&
    (med.includes('cpc') || med.includes('ppc') || med.includes('paid') || med.includes('ads') || src.includes('adwords'))
  ) {
    return 'Google Ads';
  }

  if (med === 'organic' || src === 'organic') {
    return 'Organic Search';
  }

  if (referrer) {
    try {
      const refUrl = new URL(referrer);
      const host = refUrl.hostname.toLowerCase();
      const currentHost = window.location.hostname.toLowerCase();

      if (host && host !== currentHost) {
        if (
          host.includes('google.') ||
          host.includes('bing.com') ||
          host.includes('yahoo.') ||
          host.includes('duckduckgo.com') ||
          host.includes('yandex.')
        ) {
          return 'Organic Search';
        }
        return 'Referral';
      }
    } catch {
      // ignore invalid referrer URL
    }
  }

  if (src) {
    return 'Other';
  }

  return 'Direct Traffic';
}

export function initLeadAttribution(): LeadAttributionData {
  const existing = getLeadAttribution();

  try {
    const params = new URLSearchParams(window.location.search);
    const refParam = normalizeReferralCode(params.get('ref') || params.get('referral'));

    if (refParam && refParam.length >= 3) {
      const landing = `${window.location.pathname || '/'}${window.location.search || ''}`;
      saveReferralAttribution(refParam, {
        referralSource: 'referral_link',
        windowDays: DEFAULT_REFERRAL_WINDOW_DAYS,
        landingPage: landing,
      });

      const sessionTrackKey = `smarttech_ref_click_${refParam}`;
      const alreadyTrackedInSession = (() => {
        try {
          return sessionStorage.getItem(sessionTrackKey) === '1';
        } catch {
          return false;
        }
      })();

      if (!alreadyTrackedInSession && typeof fetch === 'function') {
        try {
          sessionStorage.setItem(sessionTrackKey, '1');
        } catch {
          // ignore
        }
        fetch('/api/referral/track-click', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            referralCode: refParam,
            sourcePage: landing,
            landingPage: landing,
            visitorKey: getOrCreateVisitorKey(),
          }),
        })
          .then(async (res) => {
            if (res.status === 404) {
              clearReferralAttribution();
              return;
            }
            const json = await res.json().catch(() => null);
            if (json?.success && json.data?.referralCode) {
              saveReferralAttribution(json.data.referralCode, {
                referralSource: 'referral_link',
                marketingName: json.data.marketingName,
                windowDays: json.data.attributionWindowDays || DEFAULT_REFERRAL_WINDOW_DAYS,
                landingPage: landing,
              });
            }
          })
          .catch(() => {
            // Non-blocking background referral click tracker
          });
      }
    } else {
      // Purge expired stored referral attribution on load if needed
      getStoredReferralAttribution();
    }

    const utm: LeadUtmParams = {
      utm_source: params.get('utm_source')?.trim() || existing.utm.utm_source || '',
      utm_medium: params.get('utm_medium')?.trim() || existing.utm.utm_medium || '',
      utm_campaign: params.get('utm_campaign')?.trim() || existing.utm.utm_campaign || '',
      utm_content: params.get('utm_content')?.trim() || existing.utm.utm_content || '',
      utm_term: params.get('utm_term')?.trim() || existing.utm.utm_term || '',
    };

    const hasFreshUtm = Boolean(
      params.get('utm_source') ||
      params.get('utm_medium') ||
      params.get('utm_campaign') ||
      params.get('utm_content') ||
      params.get('utm_term')
    );

    const referrer = existing.referrer || document.referrer || '';
    const landingPage = existing.landingPage || (window.location.pathname + window.location.search);

    const activeReferral = getStoredReferralAttribution();
    const detectedSource = refParam || activeReferral
      ? 'Referral'
      : hasFreshUtm || !existing.leadSource
      ? detectInitialTrafficSource(utm, referrer)
      : existing.leadSource;

    const updated: LeadAttributionData = {
      leadSource: detectedSource,
      interestSource: existing.interestSource || '',
      utm,
      landingPage,
      referrer,
    };

    sessionStorage.setItem(TRACKING_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return existing;
  }
}

export function getLeadAttribution(): LeadAttributionData {
  try {
    const raw = sessionStorage.getItem(TRACKING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        leadSource: parsed.leadSource || 'Direct Traffic',
        interestSource: parsed.interestSource || '',
        utm: parsed.utm || {},
        landingPage: parsed.landingPage || window.location.pathname,
        referrer: parsed.referrer || '',
      };
    }
  } catch {
    // ignore storage restrictions
  }

  return {
    leadSource: 'Direct Traffic',
    interestSource: '',
    utm: {},
    landingPage: typeof window !== 'undefined' ? window.location.pathname : '/',
    referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
  };
}

export function recordLeadTouchpoint(
  source: LeadSourceCategory,
  interestSource?: string
): LeadAttributionData {
  const current = getLeadAttribution();
  // Preserve external paid/organic/referral attribution if already set,
  // unless the touchpoint is an explicit product showcase (Demo, Portfolio, Services, Pricing)
  const preserveCampaign =
    (current.leadSource === 'Google Ads' || current.leadSource === 'Organic Search' || current.leadSource === 'Referral') &&
    source === 'Consultation';

  const updated: LeadAttributionData = {
    ...current,
    leadSource: preserveCampaign ? current.leadSource : source,
    interestSource: interestSource ? interestSource.trim() : current.interestSource,
  };

  try {
    sessionStorage.setItem(TRACKING_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }

  return updated;
}

