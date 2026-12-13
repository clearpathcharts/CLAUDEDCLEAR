/**
 * Partnership outreach mail — reuses nodemailer/SMTP from registrationEmail.
 * CAN-SPAM: accurate From/Reply-To, postal address, List-Unsubscribe, one-click link.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  isSmtpConfigured,
  sendTransactionalEmail,
} from '../registrationEmail';
import {
  greetingForProspect,
  type OutreachProspect,
} from './prospectList';

export type OutreachEmailStep = 1 | 2;

export type OutreachCopyFile = {
  schemaVersion: number;
  approvedForSend: boolean;
  steps: Record<
    string,
    {
      id: string;
      weekday: string;
      subject: string;
      body: string;
    }
  >;
};

const COPY_PATH = path.join(process.cwd(), 'outreach', 'email-copy.json');

export function siteOrigin(): string {
  return (process.env.SITE_URL || 'https://clearpathtrader.com').replace(/\/$/, '');
}

export function getOutreachPostalAddress(): string {
  return String(process.env.OUTREACH_POSTAL_ADDRESS || '').trim();
}

export function getOutreachFromAddress(): string {
  return (
    String(process.env.OUTREACH_FROM_ADDRESS || '').trim() ||
    String(process.env.SMTP_FROM || '').trim() ||
    'Clear Path Markets Science Corp. <outreach@clearpathtrader.com>'
  );
}

export function getOutreachReplyTo(): string {
  return (
    String(process.env.OUTREACH_REPLY_TO || '').trim() ||
    'Clear Path Markets Science Corp. <outreach@clearpathtrader.com>'
  );
}

export function getOutreachCronSecret(): string {
  return String(process.env.OUTREACH_CRON_SECRET || '').trim();
}

/** HMAC secret for unsubscribe tokens — cron secret preferred, else session. */
function unsubHmacSecret(): string {
  return (
    getOutreachCronSecret() ||
    String(process.env.SESSION_SECRET || '').trim() ||
    'dev-only-outreach-unsub'
  );
}

export function loadOutreachCopy(filePath = COPY_PATH): OutreachCopyFile {
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as OutreachCopyFile;
}

export function mintUnsubscribeToken(email: string): string {
  const payload = Buffer.from(email.trim().toLowerCase(), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', unsubHmacSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', unsubHmacSecret())
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const email = Buffer.from(payload, 'base64url').toString('utf8').trim().toLowerCase();
    return email.includes('@') ? email : null;
  } catch {
    return null;
  }
}

export function unsubscribeUrl(email: string): string {
  const token = mintUnsubscribeToken(email);
  return `${siteOrigin()}/api/outreach/unsubscribe?token=${encodeURIComponent(token)}`;
}

function applyPlaceholders(
  template: string,
  prospect: Pick<OutreachProspect, 'organization' | 'contact'>
): string {
  return template
    .replaceAll('{{greeting}}', greetingForProspect(prospect))
    .replaceAll('{{organization}}', prospect.organization || 'your team');
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildOutreachEmail(params: {
  prospect: Pick<OutreachProspect, 'organization' | 'contact' | 'email'>;
  step: OutreachEmailStep;
  copy?: OutreachCopyFile;
}): {
  subject: string;
  text: string;
  html: string;
  listUnsubscribeUrl: string;
} {
  const copy = params.copy || loadOutreachCopy();
  const stepCopy = copy.steps[String(params.step)];
  if (!stepCopy) throw new Error(`Missing email copy for step ${params.step}`);

  const email = String(params.prospect.email || '');
  const unsub = unsubscribeUrl(email);
  const postal = getOutreachPostalAddress() || '[OUTREACH_POSTAL_ADDRESS not set]';

  const body = applyPlaceholders(stepCopy.body, params.prospect);
  const subject = applyPlaceholders(stepCopy.subject, params.prospect);

  const footer = [
    '',
    '—',
    'Clear Path Markets Science Corp.',
    postal,
    `Unsubscribe: ${unsub}`,
  ].join('\n');

  const text = `${body}\n${footer}`;
  const html = `
    <div style="font-family: Arial, sans-serif; color:#111; line-height:1.5; max-width:640px;">
      <div style="white-space:pre-wrap;">${escapeHtml(body)}</div>
      <hr style="border:none;border-top:1px solid #ddd;margin:24px 0;" />
      <p style="font-size:12px;color:#555;">
        Clear Path Markets Science Corp.<br/>
        ${escapeHtml(postal)}<br/>
        <a href="${escapeHtml(unsub)}">Unsubscribe</a>
      </p>
    </div>
  `;

  return { subject, text, html, listUnsubscribeUrl: unsub };
}

export type OutreachSendResult = {
  ok: boolean;
  dryRun: boolean;
  reason?: string;
};

/**
 * Send one outreach email via existing SMTP transporter.
 * Refuses when postal address unset (live mode). Dry-run never hits SMTP.
 */
export async function sendOutreachEmail(params: {
  to: string;
  prospect: Pick<OutreachProspect, 'organization' | 'contact' | 'email'>;
  step: OutreachEmailStep;
  dryRun: boolean;
}): Promise<OutreachSendResult> {
  const built = buildOutreachEmail({
    prospect: { ...params.prospect, email: params.to },
    step: params.step,
  });

  if (params.dryRun) {
    return { ok: true, dryRun: true, reason: 'dry_run' };
  }

  const postal = getOutreachPostalAddress();
  if (!postal) {
    return {
      ok: false,
      dryRun: false,
      reason: 'OUTREACH_POSTAL_ADDRESS is unset — refusing to send (CAN-SPAM).',
    };
  }

  if (!isSmtpConfigured()) {
    return {
      ok: false,
      dryRun: false,
      reason: 'SMTP is not configured (SMTP_HOST / SMTP_USER / SMTP_PASS).',
    };
  }

  const ok = await sendTransactionalEmail({
    to: params.to,
    subject: built.subject,
    text: built.text,
    html: built.html,
    from: getOutreachFromAddress(),
    replyTo: getOutreachReplyTo(),
    headers: {
      'List-Unsubscribe': `<${built.listUnsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });

  return ok
    ? { ok: true, dryRun: false }
    : { ok: false, dryRun: false, reason: 'SMTP send failed' };
}

export function previewOutreachEmails(): {
  step1: { subject: string; text: string };
  step2: { subject: string; text: string };
  copyApprovedFlag: boolean;
} {
  const sample = {
    organization: 'Example Partner Co.',
    contact: 'Alex Founder, CEO',
    email: 'partnerships@example.com',
  };
  const copy = loadOutreachCopy();
  const s1 = buildOutreachEmail({ prospect: sample, step: 1, copy });
  const s2 = buildOutreachEmail({ prospect: sample, step: 2, copy });
  return {
    step1: { subject: s1.subject, text: s1.text },
    step2: { subject: s2.subject, text: s2.text },
    copyApprovedFlag: Boolean(copy.approvedForSend),
  };
}
