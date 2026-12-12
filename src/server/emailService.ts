import type { Lead, LeadFollowUpRecord } from '../types.ts';

export interface EmailDispatchResult {
  success: boolean;
  status: 'sent' | 'queued_local' | 'failed';
  provider: string;
  subject: string;
  recipient: string;
  messageId?: string;
  error?: string;
}

export interface WhatsAppDispatchResult {
  success: boolean;
  mode: 'api' | 'link_ready';
  status: 'sent' | 'opened_link' | 'failed';
  provider: string;
  waUrl: string;
  error?: string;
}

const OFFICIAL_EMAIL = process.env.EMAIL_FROM || 'halo@smarttech.id';

export function buildCustomerConfirmationEmail(lead: Lead): { subject: string; text: string; html: string } {
  const serviceLabel = lead.serviceInterest || 'Solusi Digital Smart Tech';
  const requestLabel = lead.requestType || 'Konsultasi Proyek';
  const subject = `[Smart Tech] Permintaan Anda Telah Kami Terima (${lead.id})`;

  const text = [
    `Halo ${lead.name},`,
    '',
    `Terima kasih telah menghubungi Smart Tech terkait ${requestLabel} untuk layanan ${serviceLabel}.`,
    '',
    `Nomor Referensi Permintaan: ${lead.id}`,
    `Perusahaan / Bisnis: ${lead.company || '-'}`,
    `Layanan Diminati: ${serviceLabel}`,
    `Preferensi Tindak Lanjut: ${lead.followUpPreference || 'Email'}`,
    '',
    'Tim digital dan konsultan teknis Smart Tech sedang meninjau kebutuhan Anda dan akan menindaklanjuti sesuai preferensi komunikasi yang Anda pilih dalam 1x24 jam kerja.',
    '',
    'Jika Anda ingin menambahkan informasi tambahan, silakan balas email ini ke halo@smarttech.id.',
    '',
    'Salam hangat,',
    'Smart Tech Team',
    'Software Engineering & Product Design Studio',
  ].join('\n');

  const escapeHtml = (val: string) =>
    val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #172554; max-width: 600px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden;">
      <div style="background: #172554; color: #FFFFFF; padding: 24px;">
        <h2 style="margin: 0; font-size: 20px;">Smart Tech Indonesia</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #BFDBFE;">Software Engineering &amp; Product Design</p>
      </div>
      <div style="padding: 24px; background: #FFFFFF; font-size: 14px; line-height: 1.6;">
        <p>Halo <strong>${escapeHtml(lead.name)}</strong>,</p>
        <p>Terima kasih telah menghubungi Smart Tech. Kami telah menerima permintaan Anda terkait <strong>${escapeHtml(serviceLabel)}</strong>.</p>
        <div style="background: #F5F8FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 14px; margin: 16px 0; font-size: 13px;">
          <div><strong>ID Referensi:</strong> ${escapeHtml(lead.id)}</div>
          <div><strong>Jenis Permintaan:</strong> ${escapeHtml(requestLabel)}</div>
          <div><strong>Layanan:</strong> ${escapeHtml(serviceLabel)}</div>
          <div><strong>Preferensi Follow-up:</strong> ${escapeHtml(lead.followUpPreference || 'Email')}</div>
        </div>
        <p>Tim Smart Tech akan segera meninjau kebutuhan Anda dan menindaklanjuti sesuai preferensi komunikasi yang telah Anda setujui.</p>
        <p style="margin-top: 24px;">Salam,<br/><strong>Smart Tech Team</strong><br/><span style="color: #64748B; font-size: 12px;">halo@smarttech.id</span></p>
      </div>
    </div>
  `;

  return { subject, text, html };
}

export function buildFollowUpEmailTemplate(lead: Lead): { subject: string; body: string } {
  const serviceLabel = lead.serviceInterest || 'Solusi Digital Bisnis';
  const subject = `Tindak Lanjut Permintaan ${serviceLabel} — Smart Tech (${lead.id})`;
  const body = [
    `Halo ${lead.name}, terima kasih telah menghubungi Smart Tech.`,
    '',
    `Kami telah menerima permintaan Anda terkait ${serviceLabel}${lead.company ? ` untuk ${lead.company}` : ''}.`,
    '',
    'Kami ingin memahami kebutuhan bisnis Anda lebih lanjut agar dapat memberikan solusi, estimasi anggaran, serta jadwal pengerjaan yang tepat.',
    '',
    'Apakah Anda bersedia melanjutkan diskusi mengenai kebutuhan tersebut? Anda dapat membalas email ini dengan jadwal yang nyaman bagi Anda.',
    '',
    'Salam,',
    'Smart Tech Team',
    'halo@smarttech.id',
  ].join('\n');

  return { subject, body };
}

export async function sendEmailNotification(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<EmailDispatchResult> {
  const recipient = (params.to || '').trim();
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return {
      success: false,
      status: 'failed',
      provider: 'none',
      subject: params.subject,
      recipient,
      error: 'Alamat email tujuan tidak valid.',
    };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey && process.env.NODE_ENV !== 'test') {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: OFFICIAL_EMAIL,
          to: [recipient],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        return {
          success: true,
          status: 'sent',
          provider: 'resend',
          subject: params.subject,
          recipient,
          messageId: (data as any).id,
        };
      }

      return {
        success: false,
        status: 'failed',
        provider: 'resend',
        subject: params.subject,
        recipient,
        error: (data as any).message || `Resend HTTP ${response.status}`,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'failed',
        provider: 'resend',
        subject: params.subject,
        recipient,
        error: err.message || 'Gagal menghubungi provider email',
      };
    }
  }

  // Clean local audit queue when external provider key is not configured yet
  console.log(`[EmailService] Queued confirmation/follow-up email to ${recipient} | Subject: ${params.subject}`);
  return {
    success: true,
    status: 'queued_local',
    provider: 'internal_queue',
    subject: params.subject,
    recipient,
  };
}

export function normalizeWhatsAppDigits(raw: string): string {
  const digits = (raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  return digits;
}

export async function dispatchWhatsAppFollowUp(params: {
  whatsapp: string;
  message: string;
}): Promise<WhatsAppDispatchResult> {
  const digits = normalizeWhatsAppDigits(params.whatsapp);
  const waUrl = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent(params.message)}`
    : '';

  if (!digits) {
    return {
      success: false,
      mode: 'link_ready',
      status: 'failed',
      provider: 'none',
      waUrl: '',
      error: 'Nomor WhatsApp pelanggan tidak tersedia.',
    };
  }

  const waToken = process.env.WHATSAPP_API_TOKEN?.trim();
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (waToken && waPhoneId && process.env.NODE_ENV !== 'test') {
    try {
      const res = await fetch(`https://graph.facebook.com/v19.0/${encodeURIComponent(waPhoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digits,
          type: 'text',
          text: { body: params.message },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return {
          success: true,
          mode: 'api',
          status: 'sent',
          provider: 'whatsapp_business_cloud_api',
          waUrl,
        };
      }

      return {
        success: false,
        mode: 'api',
        status: 'failed',
        provider: 'whatsapp_business_cloud_api',
        waUrl,
        error: (data as any)?.error?.message || `WhatsApp API HTTP ${res.status}`,
      };
    } catch (err: any) {
      return {
        success: false,
        mode: 'api',
        status: 'failed',
        provider: 'whatsapp_business_cloud_api',
        waUrl,
        error: err.message || 'Gagal menghubungi WhatsApp Business API',
      };
    }
  }

  // Fallback to prepared official WhatsApp link for manual admin confirmation
  return {
    success: true,
    mode: 'link_ready',
    status: 'opened_link',
    provider: 'whatsapp_web_link',
    waUrl,
  };
}

export function createFollowUpRecord(input: Omit<LeadFollowUpRecord, 'id' | 'date'>): LeadFollowUpRecord {
  return {
    id: `FUP-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toISOString(),
    ...input,
  };
}
