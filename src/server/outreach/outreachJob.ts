/**
 * Two-step partnership invite job.
 * Step 1: Monday. Step 2: the following Saturday. Then stop for that recipient.
 * Never emails the same address more than once per step.
 * Safe by default: dry-run unless CEO enables sending (and copy approved).
 */
import crypto from 'node:crypto';
import { normalizeEmail } from '../activationKey';
import { isSmtpConfigured } from '../registrationEmail';
import {
  buildOutreachEmail,
  getOutreachCronSecret,
  getOutreachFromAddress,
  getOutreachPostalAddress,
  loadOutreachCopy,
  previewOutreachEmails,
  sendOutreachEmail,
} from './outreachEmail';
import {
  appendDryRunSink,
  claimRecipientStep,
  isSuppressed,
  loadAllRecipientStates,
  loadOutreachConfig,
  markRecipientStepResult,
  type OutreachJobConfig,
} from './outreachStore';
import {
  listEligibleProspects,
  listExcludedInvestors,
  prospectCounts,
  type OutreachProspect,
} from './prospectList';

const LA_TZ = 'America/Los_Angeles';

export type OutreachRunOptions = {
  /** Force dry-run even if sending is enabled (CEO dry-run button / tests). */
  forceDryRun?: boolean;
  /** Override "now" for tests (ISO or Date). */
  now?: Date | string;
  /** Skip weekday/hour window (CEO dry-run / tests). Cron must NOT set this. */
  ignoreScheduleWindow?: boolean;
  /** Limit recipients processed (tests). */
  limit?: number;
};

export type OutreachRunResult = {
  ok: boolean;
  dryRun: boolean;
  step: 1 | 2 | null;
  skipped?: string;
  processed: number;
  sent: number;
  failed: number;
  skippedAlreadySent: number;
  skippedSuppressed: number;
  skippedExcluded: number;
  message: string;
  config: OutreachJobConfig;
  at: string;
};

function asDate(now?: Date | string): Date {
  if (!now) return new Date();
  return now instanceof Date ? now : new Date(now);
}

/** Parts in America/Los_Angeles (handles DST). */
export function laParts(now: Date): {
  weekday: string;
  hour: number;
  minute: number;
  dateKey: string;
} {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: LA_TZ,
    weekday: 'long',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(now).map((p) => [p.type, p.value])
  ) as Record<string, string>;
  return {
    weekday: parts.weekday || '',
    hour: Number(parts.hour || 0),
    minute: Number(parts.minute || 0),
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

export function scheduledStepForLa(now: Date): 1 | 2 | null {
  const { weekday } = laParts(now);
  if (weekday === 'Monday') return 1;
  if (weekday === 'Saturday') return 2;
  return null;
}

/** Dual UTC crons fire at 16:00 and 17:00; only the 09:xx LA slot proceeds. */
export function isLaNineAmWindow(now: Date): boolean {
  const { hour } = laParts(now);
  return hour === 9;
}

/**
 * Step 2 only on/after the Saturday following the Monday of step 1.
 * Mon→Sat is 5 calendar days; allow a small retry window through the next few days.
 */
export function isEligibleForStep2(step1SentAt: string | undefined, now: Date): boolean {
  if (!step1SentAt) return false;
  const sent = new Date(step1SentAt);
  if (Number.isNaN(sent.getTime())) return false;
  const ms = asDate(now).getTime() - sent.getTime();
  const days = ms / (24 * 60 * 60 * 1000);
  return days >= 4.5;
}

export function resolveDryRun(config: OutreachJobConfig, forceDryRun?: boolean): boolean {
  if (forceDryRun) return true;
  if (config.paused) return true;
  if (!config.sendingEnabled) return true;
  if (!config.copyApproved) return true;
  const copy = loadOutreachCopy();
  if (!copy.approvedForSend) return true;
  return false;
}

async function processOne(params: {
  prospect: OutreachProspect;
  step: 1 | 2;
  dryRun: boolean;
  now: Date;
}): Promise<'sent' | 'failed' | 'skipped_sent' | 'skipped_suppressed' | 'skipped_step2_timing'> {
  const email = normalizeEmail(params.prospect.email || '');
  if (!email) return 'skipped_suppressed';

  if (await isSuppressed(email)) return 'skipped_suppressed';

  const states = await loadAllRecipientStates();
  const st = states.get(email);

  if (params.step === 1) {
    if (st?.step1Status === 'sent' || st?.step1Status === 'sending') return 'skipped_sent';
  } else {
    if (!st || st.step1Status !== 'sent') return 'skipped_step2_timing';
    if (!isEligibleForStep2(st.step1SentAt, params.now)) return 'skipped_step2_timing';
    if (st.step2Status === 'sent' || st.step2Status === 'sending') return 'skipped_sent';
  }

  const built = buildOutreachEmail({
    prospect: params.prospect,
    step: params.step,
  });

  // Dry-run: test sink only — never claim / never mark sent (so enabling live later still works).
  if (params.dryRun) {
    appendDryRunSink({
      at: params.now.toISOString(),
      step: params.step,
      email,
      subject: built.subject,
      dryRun: true,
    });
    return 'sent';
  }

  const claimId = crypto.randomBytes(8).toString('hex');
  const claimed = await claimRecipientStep({
    email,
    prospectId: params.prospect.id,
    organization: params.prospect.organization,
    step: params.step,
    claimId,
  });
  if (!claimed) return 'skipped_sent';

  const result = await sendOutreachEmail({
    to: email,
    prospect: params.prospect,
    step: params.step,
    dryRun: false,
  });

  await markRecipientStepResult({
    email,
    step: params.step,
    ok: result.ok,
    error: result.reason,
  });
  return result.ok ? 'sent' : 'failed';
}

export async function runOutreachInviteJob(
  opts: OutreachRunOptions = {}
): Promise<OutreachRunResult> {
  const now = asDate(opts.now);
  const config = await loadOutreachConfig();
  const dryRun = resolveDryRun(config, opts.forceDryRun);

  const step = scheduledStepForLa(now);
  if (!opts.ignoreScheduleWindow) {
    if (!step) {
      return {
        ok: true,
        dryRun,
        step: null,
        skipped: 'not_monday_or_saturday_la',
        processed: 0,
        sent: 0,
        failed: 0,
        skippedAlreadySent: 0,
        skippedSuppressed: 0,
        skippedExcluded: listExcludedInvestors().length,
        message: `Skipped — local LA weekday is not Monday or Saturday (${laParts(now).weekday}).`,
        config,
        at: now.toISOString(),
      };
    }
    if (!isLaNineAmWindow(now)) {
      return {
        ok: true,
        dryRun,
        step,
        skipped: 'not_9am_la',
        processed: 0,
        sent: 0,
        failed: 0,
        skippedAlreadySent: 0,
        skippedSuppressed: 0,
        skippedExcluded: listExcludedInvestors().length,
        message: `Skipped — not 09:00 America/Los_Angeles (hour=${laParts(now).hour}). Dual UTC cron DST guard.`,
        config,
        at: now.toISOString(),
      };
    }
  }

  const activeStep: 1 | 2 = step || scheduledStepForLa(now) || 1;
  // When ignoreScheduleWindow and not Mon/Sat, default step 1 for dry-run preview unless step forced via now

  if (!dryRun) {
    const postal = getOutreachPostalAddress();
    if (!postal) {
      return {
        ok: false,
        dryRun: false,
        step: activeStep,
        skipped: 'postal_address_missing',
        processed: 0,
        sent: 0,
        failed: 0,
        skippedAlreadySent: 0,
        skippedSuppressed: 0,
        skippedExcluded: listExcludedInvestors().length,
        message: 'Refusing live send — set OUTREACH_POSTAL_ADDRESS.',
        config,
        at: now.toISOString(),
      };
    }
    if (!isSmtpConfigured()) {
      return {
        ok: false,
        dryRun: false,
        step: activeStep,
        skipped: 'smtp_missing',
        processed: 0,
        sent: 0,
        failed: 0,
        skippedAlreadySent: 0,
        skippedSuppressed: 0,
        skippedExcluded: listExcludedInvestors().length,
        message: 'Refusing live send — SMTP_* not configured.',
        config,
        at: now.toISOString(),
      };
    }
  }

  const eligible = listEligibleProspects();
  const excludedInvestor = listExcludedInvestors().length;
  let processed = 0;
  let sent = 0;
  let failed = 0;
  let skippedAlreadySent = 0;
  let skippedSuppressed = 0;
  let skippedTiming = 0;

  const limit = opts.limit && opts.limit > 0 ? opts.limit : eligible.length;
  const batch = eligible.slice(0, limit);

  for (const prospect of batch) {
    // Never email excluded investors even if somehow in eligible list
    if (prospect.excluded === 'investor') {
      skippedSuppressed += 1;
      continue;
    }
    processed += 1;
    const outcome = await processOne({
      prospect,
      step: activeStep,
      dryRun,
      now,
    });
    if (outcome === 'sent') sent += 1;
    else if (outcome === 'failed') failed += 1;
    else if (outcome === 'skipped_sent') skippedAlreadySent += 1;
    else if (outcome === 'skipped_suppressed') skippedSuppressed += 1;
    else if (outcome === 'skipped_step2_timing') skippedTiming += 1;
  }

  const mode = dryRun ? 'DRY-RUN' : 'LIVE';
  const message = [
    `${mode} step ${activeStep}: processed=${processed}, sent=${sent}, failed=${failed}`,
    `alreadySent=${skippedAlreadySent}, suppressed=${skippedSuppressed}, step2TimingSkip=${skippedTiming}`,
    `excludedInvestors=${excludedInvestor}`,
    config.sendingEnabled ? 'sendingEnabled=true' : 'sendingEnabled=false (safe default)',
    config.paused ? 'paused=true' : 'paused=false',
  ].join(' · ');

  return {
    ok: failed === 0,
    dryRun,
    step: activeStep,
    processed,
    sent,
    failed,
    skippedAlreadySent,
    skippedSuppressed: skippedSuppressed + skippedTiming,
    skippedExcluded: excludedInvestor,
    message,
    config,
    at: now.toISOString(),
  };
}

export async function getOutreachDashboardStatus() {
  const config = await loadOutreachConfig();
  const counts = prospectCounts();
  const states = await loadAllRecipientStates();
  let step1Sent = 0;
  let step2Sent = 0;
  let failed = 0;
  let unsubscribed = 0;
  let queued = 0;
  for (const st of states.values()) {
    if (st.step1Status === 'sent') step1Sent += 1;
    if (st.step2Status === 'sent') step2Sent += 1;
    if (st.step1Status === 'failed' || st.step2Status === 'failed') failed += 1;
    if (st.step1Status === 'unsubscribed' || st.step2Status === 'unsubscribed') unsubscribed += 1;
    if (st.step1Status === 'queued' && st.step2Status === 'queued') queued += 1;
  }

  const preview = previewOutreachEmails();
  const copy = loadOutreachCopy();

  return {
    ok: true,
    safeByDefault: true,
    investorExclusionNote:
      'Rows tagged investor or whose organization is an investor, venture fund, or accelerator are marked excluded: investor and can never be emailed. Investor-relations material was removed pending a securities lawyer’s review.',
    counts: {
      ...counts,
      step1Sent,
      step2Sent,
      failed,
      unsubscribed,
      queued,
      sentTotal: step1Sent + step2Sent,
    },
    config,
    copyApprovedInFile: Boolean(copy.approvedForSend),
    smtpConfigured: isSmtpConfigured(),
    postalAddressConfigured: Boolean(getOutreachPostalAddress()),
    fromAddress: getOutreachFromAddress(),
    cronSecretConfigured: Boolean(getOutreachCronSecret()),
    preview,
    excludedInvestors: listExcludedInvestors().map((p) => ({
      organization: p.organization,
      email: p.email,
      reason: p.exclusionReason,
    })),
  };
}

export function cronSecretOk(provided: string | undefined | null): boolean {
  const expected = getOutreachCronSecret();
  if (!expected) return false;
  const a = Buffer.from(String(provided || ''));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
