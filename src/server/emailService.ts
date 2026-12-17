import nodemailer from 'nodemailer';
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

export interface OtpEmailDispatchResult {
  success: boolean;
  status: 'sent' | 'failed' | 'not_configured';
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

// ============================================================================
// STRICT OTP EMAIL DELIVERY (RESEND API OR SMTP — ZERO FAKE FALLBACKS)
// ============================================================================

export type TestOtpTransportFn = (payload: {
  to: string;
  subject: string;
  otpCode: string;
  text: string;
  html: string;
}) => Promise<{ success: boolean; messageId?: string; error?: string }>;

let testOtpTransport: TestOtpTransportFn | null = null;

/**
 * Registers an isolated transport hook ONLY when NODE_ENV === 'test'.
 * Never available in development or production environments.
 */
export function registerTestOtpEmailTransport(fn: TestOtpTransportFn | null): void {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('registerTestOtpEmailTransport is strictly restricted to NODE_ENV=test');
  }
  testOtpTransport = fn;
}

export function getOtpEmailProviderStatus(): {
  configured: boolean;
  provider: 'resend' | 'smtp' | 'test_transport' | 'none';
} {
  if (process.env.NODE_ENV === 'test' && testOtpTransport) {
    return { configured: true, provider: 'test_transport' };
  }
  if (process.env.RESEND_API_KEY?.trim()) {
    return { configured: true, provider: 'resend' };
  }
  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function escapeEmailHtml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Strictly delivers a 6-digit verification OTP via a real configured email provider
 * (Resend API or SMTP via Nodemailer). NEVER pretends success if unconfigured or failed,
 * and NEVER logs plaintext OTP codes.
 */
export async function sendDemoGeneratorOtpEmail(params: {
  to: string;
  adminName: string;
  otpCode: string;
  expiresMinutes?: number;
}): Promise<OtpEmailDispatchResult> {
  const recipient = (params.to || '').trim().toLowerCase();
  const expiresMinutes = params.expiresMinutes ?? 5;
  const subject = 'Kode Verifikasi OTP — Generate Demo Code | PT. SmartTech Digital Indonesia';
  const fromAddress = (process.env.EMAIL_FROM || OFFICIAL_EMAIL || 'halo@smarttech.id').trim();

  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return {
      success: false,
      status: 'failed',
      provider: 'none',
      subject,
      recipient,
      error: 'Alamat email tujuan tidak valid.',
    };
  }

  const safeName = (params.adminName || 'Admin Smart Tech').trim();
  const text = [
    `Halo ${safeName},`,
    '',
    'Berikut adalah kode verifikasi OTP untuk membuka fitur Generate Demo Code PT. SmartTech Digital Indonesia:',
    '',
    `KODE OTP: ${params.otpCode}`,
    '',
    `Berlaku selama ${expiresMinutes} menit dan hanya dapat digunakan satu kali.`,
    'Demi keamanan, jangan bagikan kode OTP ini kepada siapa pun.',
    '',
    'Jika Anda tidak meminta verifikasi ini, abaikan email ini.',
    '',
    'PT. SmartTech Digital Indonesia',
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #171E24; max-width: 520px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 14px; overflow: hidden; background: #FFFFFF;">
      <div style="background: #172554; color: #FFFFFF; padding: 20px 24px;">
        <h2 style="margin: 0; font-size: 18px; letter-spacing: 0.01em;">PT. SmartTech Digital Indonesia</h2>
        <p style="margin: 4px 0 0; font-size: 12px; color: #BFDBFE;">Verifikasi OTP · Generate Demo Code</p>
      </div>
      <div style="padding: 24px; font-size: 14px; line-height: 1.6;">
        <p style="margin-top: 0;">Halo <strong>${escapeEmailHtml(safeName)}</strong>,</p>
        <p>Gunakan kode verifikasi berikut untuk mengaktifkan akses generator kode demo:</p>
        <div style="margin: 20px 0; padding: 18px; border-radius: 12px; background: #F0F7FF; border: 1px solid #BFDBFE; text-align: center;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: #475569; margin-bottom: 6px;">Kode Verifikasi OTP</div>
          <div style="font-family: 'Courier New', monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.28em; color: #172554;">${escapeEmailHtml(params.otpCode)}</div>
        </div>
        <ul style="padding-left: 18px; margin: 0 0 16px; color: #475569; font-size: 13px;">
          <li>Berlaku maksimal <strong>${expiresMinutes} menit</strong>.</li>
          <li>Hanya dapat digunakan <strong>satu kali</strong>.</li>
          <li>Jangan bagikan kode ini kepada siapa pun.</li>
        </ul>
        <p style="font-size: 12px; color: #64748B; margin-bottom: 0;">Jika Anda tidak meminta kode verifikasi ini, abaikan email ini.</p>
      </div>
    </div>
  `;

  // 1. Isolated test transport hook (strictly NODE_ENV === 'test')
  if (process.env.NODE_ENV === 'test' && testOtpTransport) {
    try {
      const testRes = await testOtpTransport({
        to: recipient,
        subject,
        otpCode: params.otpCode,
        text,
        html,
      });
      if (testRes.success) {
        return {
          success: true,
          status: 'sent',
          provider: 'test_transport',
          subject,
          recipient,
          messageId: testRes.messageId || `test-${Date.now()}`,
        };
      }
      return {
        success: false,
        status: 'failed',
        provider: 'test_transport',
        subject,
        recipient,
        error: testRes.error || 'Pengiriman email OTP gagal.',
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'failed',
        provider: 'test_transport',
        subject,
        recipient,
        error: err?.message || 'Pengiriman email OTP gagal.',
      };
    }
  }

  // 2. Resend HTTPS API (Preferred serverless transactional email provider)
  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipient],
          subject,
          text,
          html,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && (data as any)?.id) {
        return {
          success: true,
          status: 'sent',
          provider: 'resend',
          subject,
          recipient,
          messageId: String((data as any).id),
        };
      }
      return {
        success: false,
        status: 'failed',
        provider: 'resend',
        subject,
        recipient,
        error: (data as any)?.message || `Resend HTTP ${response.status}`,
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'failed',
        provider: 'resend',
        subject,
        recipient,
        error: err?.name === 'AbortError' ? 'Timeout saat menghubungi layanan Resend.' : (err?.message || 'Gagal menghubungi provider email Resend.'),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // 3. Standard SMTP via Nodemailer
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpHost && smtpUser && smtpPass) {
    const smtpPort = Number(process.env.SMTP_PORT || 587);
    const smtpSecureEnv = (process.env.SMTP_SECURE || '').trim().toLowerCase();
    const secure =
      smtpSecureEnv === 'true' || smtpSecureEnv === '1' || smtpPort === 465;

    try {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: Number.isFinite(smtpPort) && smtpPort > 0 ? smtpPort : 587,
        secure,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
      });

      const info = await transporter.sendMail({
        from: fromAddress,
        to: recipient,
        subject,
        text,
        html,
      });

      if (info?.messageId) {
        return {
          success: true,
          status: 'sent',
          provider: 'smtp',
          subject,
          recipient,
          messageId: String(info.messageId),
        };
      }

      return {
        success: false,
        status: 'failed',
        provider: 'smtp',
        subject,
        recipient,
        error: 'Server SMTP tidak mengonfirmasi pengiriman email OTP.',
      };
    } catch (err: any) {
      return {
        success: false,
        status: 'failed',
        provider: 'smtp',
        subject,
        recipient,
        error: err?.message || 'Gagal mengirim email OTP melalui server SMTP.',
      };
    }
  }

  // 4. Unconfigured email provider: NEVER fake OTP delivery
  return {
    success: false,
    status: 'not_configured',
    provider: 'none',
    subject,
    recipient,
    error: 'Layanan email OTP belum dikonfigurasi pada server (RESEND_API_KEY atau SMTP).',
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
