/**
 * Durable outreach state: per-recipient step status + job config.
 * Firestore when Admin is up; local JSON under data/outreach/ as fallback
 * (same pattern as invite send-log / password-reset / daily-pattern-review).
 */
import fs from 'node:fs';
import path from 'node:path';
import { normalizeEmail } from '../activationKey';
import { getAdminFirestore } from '../firebaseAdmin';

export type OutreachStepStatus = 'queued' | 'sending' | 'sent' | 'failed' | 'unsubscribed';

export type OutreachRecipientState = {
  email: string;
  prospectId: string;
  organization: string;
  step1Status: OutreachStepStatus;
  step2Status: OutreachStepStatus;
  step1SentAt?: string;
  step2SentAt?: string;
  step1ClaimId?: string;
  step2ClaimId?: string;
  lastError?: string;
  unsubscribedAt?: string;
  updatedAt: string;
};

export type OutreachJobConfig = {
  /** Master enable — false by default. Dry-run until true. */
  sendingEnabled: boolean;
  /** Soft pause — cron still runs but skips sends. */
  paused: boolean;
  /** Founder marked email-drafts reviewed. */
  copyApproved: boolean;
  updatedAt: string;
  updatedBy?: string;
};

export type OutreachDryRunSinkEntry = {
  at: string;
  step: 1 | 2;
  email: string;
  subject: string;
  dryRun: true;
};

const DIR = path.join(process.cwd(), 'data', 'outreach');
const RECIPIENTS_FILE = path.join(DIR, 'recipients.json');
const CONFIG_FILE = path.join(DIR, 'config.json');
const SUPPRESSION_FILE = path.join(DIR, 'suppression.json');
const DRY_RUN_SINK_FILE = path.join(DIR, 'dry-run-sink.json');

const RECIPIENTS_COLLECTION = 'outreach_invite_recipients';
const CONFIG_DOC = 'outreach_invite_config';
const CONFIG_COLLECTION = 'outreach_invite_meta';
const SUPPRESSION_COLLECTION = 'outreach_invite_suppression';

const DEFAULT_CONFIG: OutreachJobConfig = {
  sendingEnabled: false,
  paused: false,
  copyApproved: false,
  updatedAt: new Date(0).toISOString(),
};

function ensureDir() {
  if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  ensureDir();
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, value: unknown) {
  ensureDir();
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
}

function emailDocId(email: string): string {
  return normalizeEmail(email).replace(/[^a-z0-9@._+-]/gi, '_').slice(0, 700);
}

/* ---------- config ---------- */

export function readLocalConfig(): OutreachJobConfig {
  return { ...DEFAULT_CONFIG, ...readJsonFile<Partial<OutreachJobConfig>>(CONFIG_FILE, {}) };
}

export async function loadOutreachConfig(): Promise<OutreachJobConfig> {
  const local = readLocalConfig();
  const db = getAdminFirestore();
  if (!db) return local;
  try {
    const snap = await db.collection(CONFIG_COLLECTION).doc(CONFIG_DOC).get();
    if (!snap.exists) return local;
    const data = snap.data() as Partial<OutreachJobConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...local,
      ...data,
      sendingEnabled: Boolean(data.sendingEnabled ?? local.sendingEnabled),
      paused: Boolean(data.paused ?? local.paused),
      copyApproved: Boolean(data.copyApproved ?? local.copyApproved),
    };
  } catch (err) {
    console.warn('[outreach] config Firestore read failed:', err);
    return local;
  }
}

export async function saveOutreachConfig(
  patch: Partial<OutreachJobConfig>,
  updatedBy?: string
): Promise<OutreachJobConfig> {
  const prev = await loadOutreachConfig();
  const next: OutreachJobConfig = {
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy || prev.updatedBy,
  };
  writeJsonFile(CONFIG_FILE, next);
  const db = getAdminFirestore();
  if (db) {
    try {
      await db.collection(CONFIG_COLLECTION).doc(CONFIG_DOC).set(next, { merge: true });
    } catch (err) {
      console.warn('[outreach] config Firestore write failed:', err);
    }
  }
  return next;
}

/* ---------- recipients ---------- */

function readLocalRecipients(): Record<string, OutreachRecipientState> {
  return readJsonFile<Record<string, OutreachRecipientState>>(RECIPIENTS_FILE, {});
}

function writeLocalRecipients(map: Record<string, OutreachRecipientState>) {
  writeJsonFile(RECIPIENTS_FILE, map);
}

export async function loadRecipientState(email: string): Promise<OutreachRecipientState | null> {
  const key = normalizeEmail(email);
  const local = readLocalRecipients()[key];
  if (local) return local;
  const db = getAdminFirestore();
  if (!db) return null;
  try {
    const snap = await db.collection(RECIPIENTS_COLLECTION).doc(emailDocId(key)).get();
    if (!snap.exists) return null;
    const data = snap.data() as OutreachRecipientState;
    return data?.email ? data : null;
  } catch (err) {
    console.warn('[outreach] recipient Firestore read failed:', err);
    return null;
  }
}

export async function loadAllRecipientStates(): Promise<Map<string, OutreachRecipientState>> {
  const map = new Map<string, OutreachRecipientState>();
  for (const [email, row] of Object.entries(readLocalRecipients())) {
    map.set(normalizeEmail(email), row);
  }
  const db = getAdminFirestore();
  if (db) {
    try {
      const snap = await db.collection(RECIPIENTS_COLLECTION).limit(5000).get();
      for (const doc of snap.docs) {
        const d = doc.data() as OutreachRecipientState;
        const email = normalizeEmail(String(d.email || doc.id));
        if (email) map.set(email, { ...d, email });
      }
    } catch (err) {
      console.warn('[outreach] recipient Firestore list failed:', err);
    }
  }
  return map;
}

export async function upsertRecipientState(
  state: OutreachRecipientState
): Promise<OutreachRecipientState> {
  const email = normalizeEmail(state.email);
  const next = { ...state, email, updatedAt: new Date().toISOString() };
  const local = readLocalRecipients();
  local[email] = next;
  writeLocalRecipients(local);
  const db = getAdminFirestore();
  if (db) {
    try {
      await db.collection(RECIPIENTS_COLLECTION).doc(emailDocId(email)).set(next, { merge: true });
    } catch (err) {
      console.warn('[outreach] recipient Firestore write failed:', err);
    }
  }
  return next;
}

/**
 * Claim a step for send (no double-send). Returns null if already sent/sending/unsubscribed.
 * Durable claim is written before SMTP so a restart cannot double-send the same step.
 */
export async function claimRecipientStep(params: {
  email: string;
  prospectId: string;
  organization: string;
  step: 1 | 2;
  claimId: string;
}): Promise<OutreachRecipientState | null> {
  const email = normalizeEmail(params.email);
  const existing =
    (await loadRecipientState(email)) ||
    ({
      email,
      prospectId: params.prospectId,
      organization: params.organization,
      step1Status: 'queued',
      step2Status: 'queued',
      updatedAt: new Date().toISOString(),
    } satisfies OutreachRecipientState);

  if (existing.step1Status === 'unsubscribed' || existing.step2Status === 'unsubscribed') {
    return null;
  }

  const statusKey = params.step === 1 ? 'step1Status' : 'step2Status';
  const claimKey = params.step === 1 ? 'step1ClaimId' : 'step2ClaimId';
  const current = existing[statusKey];

  if (current === 'sent' || current === 'sending') {
    return null;
  }
  if (current === 'unsubscribed') return null;

  const next: OutreachRecipientState = {
    ...existing,
    prospectId: params.prospectId,
    organization: params.organization,
    [statusKey]: 'sending',
    [claimKey]: params.claimId,
    updatedAt: new Date().toISOString(),
  };

  // Firestore transaction when available
  const db = getAdminFirestore();
  if (db) {
    try {
      const ref = db.collection(RECIPIENTS_COLLECTION).doc(emailDocId(email));
      const claimed = await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const data = (snap.exists ? (snap.data() as OutreachRecipientState) : existing) || existing;
        const st = params.step === 1 ? data.step1Status : data.step2Status;
        if (st === 'sent' || st === 'sending' || st === 'unsubscribed') {
          return null;
        }
        if (data.step1Status === 'unsubscribed' || data.step2Status === 'unsubscribed') {
          return null;
        }
        const merged: OutreachRecipientState = {
          ...data,
          email,
          prospectId: params.prospectId,
          organization: params.organization,
          step1Status: data.step1Status || 'queued',
          step2Status: data.step2Status || 'queued',
          [statusKey]: 'sending',
          [claimKey]: params.claimId,
          updatedAt: new Date().toISOString(),
        };
        tx.set(ref, merged, { merge: true });
        return merged;
      });
      if (!claimed) return null;
      const local = readLocalRecipients();
      local[email] = claimed;
      writeLocalRecipients(local);
      return claimed;
    } catch (err) {
      console.warn('[outreach] claim transaction failed; using local claim:', err);
    }
  }

  // Local-file claim (dev / no Firestore)
  const local = readLocalRecipients();
  const prior = local[email];
  if (prior) {
    const st = params.step === 1 ? prior.step1Status : prior.step2Status;
    if (st === 'sent' || st === 'sending' || st === 'unsubscribed') return null;
  }
  local[email] = next;
  writeLocalRecipients(local);
  return next;
}

export async function markRecipientStepResult(params: {
  email: string;
  step: 1 | 2;
  ok: boolean;
  error?: string;
}): Promise<OutreachRecipientState> {
  const email = normalizeEmail(params.email);
  const existing = (await loadRecipientState(email)) || {
    email,
    prospectId: '',
    organization: '',
    step1Status: 'queued' as OutreachStepStatus,
    step2Status: 'queued' as OutreachStepStatus,
    updatedAt: new Date().toISOString(),
  };
  const now = new Date().toISOString();
  const next: OutreachRecipientState = { ...existing, email, updatedAt: now };
  if (params.step === 1) {
    next.step1Status = params.ok ? 'sent' : 'failed';
    if (params.ok) next.step1SentAt = now;
  } else {
    next.step2Status = params.ok ? 'sent' : 'failed';
    if (params.ok) next.step2SentAt = now;
  }
  if (!params.ok) next.lastError = params.error || 'send failed';
  else delete next.lastError;
  return upsertRecipientState(next);
}

/* ---------- suppression / unsubscribe ---------- */

function readLocalSuppression(): string[] {
  return readJsonFile<string[]>(SUPPRESSION_FILE, []);
}

export async function isSuppressed(email: string): Promise<boolean> {
  const key = normalizeEmail(email);
  if (readLocalSuppression().includes(key)) return true;
  const state = await loadRecipientState(key);
  if (state?.step1Status === 'unsubscribed' || state?.step2Status === 'unsubscribed') return true;
  const db = getAdminFirestore();
  if (!db) return false;
  try {
    const snap = await db.collection(SUPPRESSION_COLLECTION).doc(emailDocId(key)).get();
    return snap.exists;
  } catch {
    return false;
  }
}

export async function addSuppression(email: string): Promise<void> {
  const key = normalizeEmail(email);
  const list = new Set(readLocalSuppression());
  list.add(key);
  writeJsonFile(SUPPRESSION_FILE, [...list].sort());

  const existing = await loadRecipientState(key);
  await upsertRecipientState({
    email: key,
    prospectId: existing?.prospectId || '',
    organization: existing?.organization || '',
    step1Status: 'unsubscribed',
    step2Status: 'unsubscribed',
    step1SentAt: existing?.step1SentAt,
    step2SentAt: existing?.step2SentAt,
    unsubscribedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const db = getAdminFirestore();
  if (db) {
    try {
      await db.collection(SUPPRESSION_COLLECTION).doc(emailDocId(key)).set(
        { email: key, unsubscribedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (err) {
      console.warn('[outreach] suppression Firestore write failed:', err);
    }
  }
}

/* ---------- dry-run sink (never SMTP) ---------- */

export function appendDryRunSink(entry: OutreachDryRunSinkEntry): void {
  const rows = readJsonFile<OutreachDryRunSinkEntry[]>(DRY_RUN_SINK_FILE, []);
  rows.push(entry);
  writeJsonFile(DRY_RUN_SINK_FILE, rows.slice(-5000));
}

export function readDryRunSink(): OutreachDryRunSinkEntry[] {
  return readJsonFile<OutreachDryRunSinkEntry[]>(DRY_RUN_SINK_FILE, []);
}

/** Test helper — wipe local outreach files only. */
export function resetOutreachLocalFilesForTests(): void {
  ensureDir();
  for (const f of [RECIPIENTS_FILE, CONFIG_FILE, SUPPRESSION_FILE, DRY_RUN_SINK_FILE]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
}
