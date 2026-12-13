/**
 * Partnership outreach invite sequence:
 * - dedupe by email
 * - investor exclusion (never email)
 * - Monday → Saturday sequence timing
 * - no-double-send claim guard
 * - dry-run does not mark durable "sent"
 *
 * Run: npx tsx scripts/outreach-invite.selftest.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  classifyInvestorExclusion,
  contactFirstName,
  dedupeProspectsByEmail,
  greetingForProspect,
  KNOWN_INVESTOR_ORGS,
  listEligibleProspects,
  listExcludedInvestors,
  loadProspectFile,
  prospectCounts,
} from '../src/server/outreach/prospectList';
import {
  claimRecipientStep,
  loadRecipientState,
  markRecipientStepResult,
  resetOutreachLocalFilesForTests,
  saveOutreachConfig,
} from '../src/server/outreach/outreachStore';
import {
  isEligibleForStep2,
  isLaNineAmWindow,
  laParts,
  resolveDryRun,
  runOutreachInviteJob,
  scheduledStepForLa,
} from '../src/server/outreach/outreachJob';
import {
  buildOutreachEmail,
  mintUnsubscribeToken,
  verifyUnsubscribeToken,
} from '../src/server/outreach/outreachEmail';

process.env.CLEARPATH_DISABLE_FIRESTORE_ADMIN = '1';
process.env.OUTREACH_CRON_SECRET = 'test-outreach-cron-secret';
process.env.OUTREACH_POSTAL_ADDRESS = '123 Example St, Example City, CA 90000, USA';
process.env.OUTREACH_FROM_ADDRESS =
  'Clear Path Markets Science Corp. <outreach@clearpathtrader.com>';

const root = path.resolve('.');

const dataDir = path.join(root, 'data', 'outreach');
if (fs.existsSync(dataDir)) {
  for (const f of fs.readdirSync(dataDir)) {
    fs.unlinkSync(path.join(dataDir, f));
  }
}
resetOutreachLocalFilesForTests();

/* ---------- file + counts ---------- */
const file = loadProspectFile();
assert.equal(file.schemaVersion, 1);
const counts = prospectCounts();
assert.equal(counts.total, 135, 'source rows preserved in prospects.json');
assert.equal(counts.excludedInvestor, 7);
assert.ok(counts.eligible === 126, `eligible expected 126, got ${counts.eligible}`);
assert.ok(counts.skippedNoEmail >= 1);

const excluded = listExcludedInvestors();
assert.equal(excluded.length, 7);
for (const name of KNOWN_INVESTOR_ORGS) {
  assert.ok(
    excluded.some((p) => p.organization === name),
    `missing excluded investor ${name}`
  );
  assert.ok(excluded.every((p) => p.excluded === 'investor'));
}

const eligible = listEligibleProspects();
assert.ok(eligible.every((p) => p.excluded === null && p.email?.includes('@')));
assert.ok(
  !eligible.some((p) =>
    /accelerate@plaid|ttvcapital|fintech\.io|tenity|wingscv|launchpad\.vc|velocityfintech/i.test(
      p.email || ''
    )
  )
);

/* ---------- classifyInvestorExclusion ---------- */
assert.equal(classifyInvestorExclusion('TTV Capital', 'fintech, partner').excluded, true);
assert.equal(
  classifyInvestorExclusion('Plaid Accelerate', 'fintech, accelerator, investor').excluded,
  true
);
assert.equal(
  classifyInvestorExclusion('Investors Underground', 'trading education, day trading chat room')
    .excluded,
  false
);

/* ---------- dedupe ---------- */
const duped = dedupeProspectsByEmail([
  {
    id: 'a',
    organization: 'A',
    contact: 'Ann',
    email: 'Partner@Example.com',
    website: null,
    linkedinUrl: null,
    location: null,
    industryTags: 'fintech',
    reasonToContact: 'x',
    sourceUrl: null,
    publiclySourced: true,
    excluded: null,
    exclusionReason: null,
  },
  {
    id: 'b',
    organization: 'B',
    contact: 'Bob',
    email: 'partner@example.com',
    website: null,
    linkedinUrl: null,
    location: null,
    industryTags: 'fintech',
    reasonToContact: 'y',
    sourceUrl: null,
    publiclySourced: true,
    excluded: null,
    exclusionReason: null,
  },
]);
assert.equal(duped.duplicates.length, 1);
assert.equal(duped.kept[1]?.excluded, 'duplicate_email');

/* ---------- greeting ---------- */
assert.equal(contactFirstName('Christina Qi, Co-founder & CEO'), 'Christina');
assert.equal(contactFirstName('No public contact found'), null);
assert.equal(greetingForProspect({ contact: 'No public contact found' }), 'Hello,');
assert.equal(greetingForProspect({ contact: 'Alex Smith, CEO' }), 'Hi Alex,');

/* ---------- sequence timing (LA / DST) ---------- */
const monPdt = new Date('2026-03-09T16:30:00Z');
assert.equal(scheduledStepForLa(monPdt), 1);
assert.equal(isLaNineAmWindow(monPdt), true);
assert.equal(laParts(monPdt).weekday, 'Monday');

const satPdt = new Date('2026-03-14T16:15:00Z');
assert.equal(scheduledStepForLa(satPdt), 2);
assert.equal(isLaNineAmWindow(satPdt), true);

const monPst = new Date('2026-01-12T17:00:00Z');
assert.equal(scheduledStepForLa(monPst), 1);
assert.equal(isLaNineAmWindow(monPst), true);

const monPdtWrongHour = new Date('2026-03-09T17:00:00Z');
assert.equal(isLaNineAmWindow(monPdtWrongHour), false);

assert.equal(isEligibleForStep2(undefined, satPdt), false);
assert.equal(isEligibleForStep2(monPdt.toISOString(), satPdt), true);
assert.equal(isEligibleForStep2(satPdt.toISOString(), satPdt), false);

/* ---------- safe-by-default dry-run ---------- */
const cfg = await saveOutreachConfig({
  sendingEnabled: false,
  paused: false,
  copyApproved: false,
});
assert.equal(resolveDryRun(cfg), true);

const dry = await runOutreachInviteJob({
  forceDryRun: true,
  ignoreScheduleWindow: true,
  limit: 3,
  now: monPdt,
});
assert.equal(dry.dryRun, true);
assert.ok(dry.sent >= 1);
assert.equal(dry.skippedExcluded, 7);

const sampleEmail = eligible[0]!.email!;
const afterDry = await loadRecipientState(sampleEmail);
assert.ok(!afterDry || afterDry.step1Status !== 'sent', 'dry-run must not mark sent');

/* ---------- no-double-send claim guard ---------- */
const claim1 = await claimRecipientStep({
  email: 'double-send-guard@example.com',
  prospectId: 'test',
  organization: 'Test Co',
  step: 1,
  claimId: 'claim-a',
});
assert.ok(claim1);
assert.equal(claim1!.step1Status, 'sending');

const claim2 = await claimRecipientStep({
  email: 'double-send-guard@example.com',
  prospectId: 'test',
  organization: 'Test Co',
  step: 1,
  claimId: 'claim-b',
});
assert.equal(claim2, null, 'second claim for same step must be rejected');

await markRecipientStepResult({
  email: 'double-send-guard@example.com',
  step: 1,
  ok: true,
});
const claim3 = await claimRecipientStep({
  email: 'double-send-guard@example.com',
  prospectId: 'test',
  organization: 'Test Co',
  step: 1,
  claimId: 'claim-c',
});
assert.equal(claim3, null, 'already-sent step must not reclaim');

/* ---------- unsubscribe token ---------- */
const token = mintUnsubscribeToken('partner@example.com');
assert.equal(verifyUnsubscribeToken(token), 'partner@example.com');
assert.equal(verifyUnsubscribeToken(token + 'x'), null);

/* ---------- email build includes postal + unsub ---------- */
const built = buildOutreachEmail({
  prospect: {
    organization: 'Example Partner Co.',
    contact: 'Alex Founder, CEO',
    email: 'partner@example.com',
  },
  step: 1,
});
assert.match(built.subject, /Partnership introduction/);
assert.match(built.text, /Hi Alex,/);
assert.match(built.text, /Example Partner Co\./);
assert.match(built.text, /123 Example St/);
assert.match(built.text, /Unsubscribe:/);
assert.match(built.listUnsubscribeUrl, /\/api\/outreach\/unsubscribe\?token=/);
assert.doesNotMatch(built.text, /guaranteed returns|SEC[- ]registered/i);

/* ---------- CEO panel + workflow wired ---------- */
const ceo = fs.readFileSync(path.join(root, 'src/components/CeoDashboard.tsx'), 'utf8');
assert.match(ceo, /OutreachInviteDesk/);
const desk = fs.readFileSync(path.join(root, 'src/components/OutreachInviteDesk.tsx'), 'utf8');
assert.match(desk, /excluded: investor/);
assert.match(desk, /Master enable/);
assert.match(desk, /Dry-run/);

const workflow = fs.readFileSync(
  path.join(root, '.github/workflows/outreach-invite-cron.yml'),
  'utf8'
);
assert.match(workflow, /0 16 \* \* 1,6/);
assert.match(workflow, /0 17 \* \* 1,6/);
assert.match(workflow, /OUTREACH_CRON_SECRET/);
assert.match(workflow, /x-outreach-cron-secret/);
assert.doesNotMatch(workflow, /cloudscheduler|Cloud Scheduler/i);
assert.match(workflow, /GitHub Actions only/);

const drafts = fs.readFileSync(path.join(root, 'outreach/email-drafts.md'), 'utf8');
assert.match(drafts, /Step 1/);
assert.match(drafts, /Step 2/);
assert.match(drafts, /No investment solicitation/);

console.log('outreach-invite.selftest: ok');
console.log(
  JSON.stringify(
    {
      total: counts.total,
      eligible: counts.eligible,
      excludedInvestor: counts.excludedInvestor,
      skippedNoEmail: counts.skippedNoEmail,
      step1Sent: 0,
      step2Sent: 0,
    },
    null,
    2
  )
);
