import type { Lead } from '../types';

export const SAMPLE_CONTOH_LEAD_ID = 'LEAD-SAMPLE-CONTOH';
export const SAMPLE_CONTOH_LABEL = 'SAMPLE DATA';
export const SAMPLE_CONTOH_STATUS = 'Contoh' as const;
export const SAMPLE_CONTOH_DESCRIPTION =
  'Data contoh untuk referensi tampilan CRM Leads.';

/**
 * Identifies the single canonical CONTOH sample lead record.
 * Used across backend analytics, dashboard KPIs, sales reports, CSV exports,
 * and frontend CRM views so sample data is NEVER counted as a real customer.
 */
export function isSampleContohLead(
  lead:
    | Partial<Pick<Lead, 'id' | 'name' | 'status' | 'company' | 'isSample' | 'sampleLabel' | 'description'>>
    | null
    | undefined
): boolean {
  if (!lead) return false;
  if (lead.id === SAMPLE_CONTOH_LEAD_ID) return true;
  if (lead.isSample === true) return true;
  if (String(lead.sampleLabel || '').trim().toUpperCase() === SAMPLE_CONTOH_LABEL) {
    return true;
  }
  const cleanName = String(lead.name || '').trim().toUpperCase();
  const cleanStatus = String(lead.status || '').trim().toLowerCase();
  const cleanCompany = String(lead.company || '').trim().toUpperCase();
  return (
    cleanName === 'CONTOH' &&
    (cleanStatus === 'contoh' || cleanCompany === SAMPLE_CONTOH_LABEL)
  );
}

/**
 * Builds the single canonical CONTOH sample lead record.
 * Deliberately uses NO real customer identity, email, or phone number.
 */
export function createCanonicalContohLead(timestampIso = '2026-01-01T00:00:00.000Z'): Lead {
  return {
    id: SAMPLE_CONTOH_LEAD_ID,
    name: 'CONTOH',
    company: SAMPLE_CONTOH_LABEL,
    industry: 'Referensi CRM',
    serviceInterest: 'Referensi Tampilan CRM (Sample)',
    requestType: SAMPLE_CONTOH_LABEL,
    description: SAMPLE_CONTOH_DESCRIPTION,
    email: '',
    whatsapp: '-',
    phone: '',
    address: '-',
    source: 'Other',
    interestSource: SAMPLE_CONTOH_LABEL,
    formType: 'other',
    status: SAMPLE_CONTOH_STATUS,
    assignedMarketing: 'Belum Ditugaskan',
    isSample: true,
    sampleLabel: SAMPLE_CONTOH_LABEL,
    notes: [
      {
        id: 'NOTE-SAMPLE-CONTOH',
        date: timestampIso,
        author: 'System',
        type: 'Catatan',
        content: SAMPLE_CONTOH_DESCRIPTION,
      },
    ],
    activities: [
      {
        id: 'LACT-SAMPLE-CONTOH',
        leadId: SAMPLE_CONTOH_LEAD_ID,
        activityType: 'created',
        channel: 'System',
        date: timestampIso,
        user: 'System',
        action: 'Data Sample Referensi CRM',
        note: SAMPLE_CONTOH_DESCRIPTION,
      },
    ],
    consentGiven: false,
    createdAt: timestampIso,
    updatedAt: timestampIso,
  };
}
