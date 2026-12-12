import type { LeadSourceCategory, LeadUtmParams } from '../types';

const TRACKING_STORAGE_KEY = 'smarttech_lead_attribution_v1';

export interface LeadAttributionData {
  leadSource: LeadSourceCategory;
  interestSource: string;
  utm: LeadUtmParams;
  landingPage: string;
  referrer: string;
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

    const detectedSource = hasFreshUtm || !existing.leadSource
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
  // Preserve external paid/organic campaign attribution if already set via UTM,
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
