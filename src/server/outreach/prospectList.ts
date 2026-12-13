/**
 * Load + classify the partnership prospect list under outreach/.
 * Investor / accelerator / venture-fund rows are permanently excluded from email.
 */
import fs from 'node:fs';
import path from 'node:path';
import { normalizeEmail } from '../activationKey';

export type OutreachExclusion = 'investor' | 'no_email' | 'duplicate_email' | null;

export type OutreachProspect = {
  id: string;
  organization: string;
  contact: string;
  email: string | null;
  website: string | null;
  linkedinUrl: string | null;
  location: string | null;
  industryTags: string;
  reasonToContact: string;
  sourceUrl: string | null;
  publiclySourced: boolean;
  excluded: OutreachExclusion;
  exclusionReason: string | null;
};

export type OutreachProspectFile = {
  schemaVersion: number;
  generatedAt?: string;
  counts: {
    sourceRows: number;
    eligible: number;
    excludedInvestor: number;
    skippedNoEmail: number;
    duplicateEmails: number;
  };
  notes: string[];
  prospects: OutreachProspect[];
};

const PROSPECTS_PATH = path.join(process.cwd(), 'outreach', 'prospects.json');

/** Explicit investor / accelerator / venture orgs (founder list + peers found in CSV). */
export const KNOWN_INVESTOR_ORGS = [
  'Plaid Accelerate',
  'TTV Capital',
  'FinTech Collective',
  'Tenity',
  'Wings Capital Ventures',
  'Castle Creek Launchpad',
  'Velocity Capital Fintech Ventures',
] as const;

const INVESTOR_TAG_TOKENS = new Set([
  'investor',
  'venture capital',
  'accelerator',
  'incubator',
  'vc',
]);

function splitTags(raw: string): string[] {
  return String(raw || '')
    .split(/[;,]/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * True when the row is an investor, venture fund, or accelerator.
 * Education brands that merely contain the word "Investors" (e.g. Investors Underground)
 * are NOT excluded unless tags mark them as investor/VC/accelerator.
 */
export function classifyInvestorExclusion(
  organization: string,
  industryTags: string
): { excluded: boolean; reason: string | null } {
  const org = String(organization || '').trim();
  const orgLower = org.toLowerCase();
  const tags = splitTags(industryTags);
  const reasons: string[] = [];

  if (KNOWN_INVESTOR_ORGS.some((n) => n.toLowerCase() === orgLower)) {
    reasons.push(`known investor/accelerator org: ${org}`);
  }

  const hitTags = tags.filter(
    (t) => INVESTOR_TAG_TOKENS.has(t) || t.includes('venture capital')
  );
  if (hitTags.length) {
    reasons.push(`tags: ${hitTags.join(', ')}`);
  }

  if (/\b(ventures|venture capital|accelerator|launchpad)\b/i.test(org)) {
    reasons.push(`org looks like VC/accelerator: ${org}`);
  }

  if (
    orgLower.includes('capital') &&
    /\b(venture|ventures|fintech ventures)\b/i.test(org)
  ) {
    reasons.push(`org capital/venture: ${org}`);
  }

  return reasons.length
    ? { excluded: true, reason: reasons.join('; ') }
    : { excluded: false, reason: null };
}

export function loadProspectFile(filePath = PROSPECTS_PATH): OutreachProspectFile {
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw) as OutreachProspectFile;
  if (!parsed || !Array.isArray(parsed.prospects)) {
    throw new Error('outreach/prospects.json is missing prospects[]');
  }
  return parsed;
}

export function listAllProspects(filePath = PROSPECTS_PATH): OutreachProspect[] {
  return loadProspectFile(filePath).prospects;
}

export function listEligibleProspects(filePath = PROSPECTS_PATH): OutreachProspect[] {
  return listAllProspects(filePath).filter(
    (p) => !p.excluded && p.email && p.email.includes('@')
  );
}

export function listExcludedInvestors(filePath = PROSPECTS_PATH): OutreachProspect[] {
  return listAllProspects(filePath).filter((p) => p.excluded === 'investor');
}

export function prospectCounts(filePath = PROSPECTS_PATH) {
  const file = loadProspectFile(filePath);
  const all = file.prospects;
  return {
    total: all.length,
    eligible: all.filter((p) => !p.excluded && p.email?.includes('@')).length,
    excludedInvestor: all.filter((p) => p.excluded === 'investor').length,
    skippedNoEmail: all.filter((p) => p.excluded === 'no_email').length,
    duplicateEmails: all.filter((p) => p.excluded === 'duplicate_email').length,
    notes: file.notes || [],
    generatedAt: file.generatedAt || null,
  };
}

/** Dedupe by normalized email; first row wins. Rows without @ are kept as no_email. */
export function dedupeProspectsByEmail(
  rows: OutreachProspect[]
): { kept: OutreachProspect[]; duplicates: string[] } {
  const seen = new Set<string>();
  const kept: OutreachProspect[] = [];
  const duplicates: string[] = [];
  for (const row of rows) {
    const email = row.email ? normalizeEmail(row.email) : '';
    if (!email || !email.includes('@')) {
      kept.push({ ...row, email: email || null, excluded: row.excluded || 'no_email' });
      continue;
    }
    if (seen.has(email)) {
      duplicates.push(email);
      kept.push({
        ...row,
        email,
        excluded: 'duplicate_email',
        exclusionReason: row.exclusionReason || `Duplicate of earlier row with email ${email}`,
      });
      continue;
    }
    seen.add(email);
    kept.push({ ...row, email });
  }
  return { kept, duplicates };
}

/** Verified first name for greeting, or null → neutral greeting. */
export function contactFirstName(contact: string | null | undefined): string | null {
  const raw = String(contact || '').trim();
  if (!raw) return null;
  if (/no public contact found/i.test(raw)) return null;
  // "Christina Qi, Co-founder & CEO" → Christina
  const beforeComma = raw.split(',')[0]?.trim() || '';
  const first = beforeComma.split(/\s+/)[0]?.trim() || '';
  if (!first || first.length < 2) return null;
  if (!/^[A-Za-z][A-Za-z'.-]*$/.test(first)) return null;
  return first;
}

export function greetingForProspect(prospect: Pick<OutreachProspect, 'contact'>): string {
  const first = contactFirstName(prospect.contact);
  return first ? `Hi ${first},` : 'Hello,';
}
