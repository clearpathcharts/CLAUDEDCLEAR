/**
 * Daily Ops catalog + leftover-grant invariants.
 * Run: npx tsx scripts/daily-ops.selftest.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CATALOG,
  itemsForDay,
  pacificDateKey,
  SHIPPED_AS_OF_2026_08_18,
  OPEN_SITE_WORK,
} from "../src/server/dailyOpsCatalog";
import { featuredStocks } from "../src/server/crawlCatalog";
import { AFFILIATE_PROGRAM_ENABLED } from "../src/server/affiliateService";
import { SUPPORTED_CHART_INDICATORS } from "../src/config/tradingViewIndicators";
import { themeProfiles } from "../src/lib/theme/profiles";
import {
  LEGAL_NON_ADVISORY_CLAUSE,
  LEGAL_POSITIONING_BLURB,
  legalNonAdvisoryClausePresent,
} from "../src/legal/nonAdvisoryCopy";
import { QUIZZES, isQuizPassed } from "../src/education/quizData";

const ids = CATALOG.map((c) => c.id);
assert.equal(ids.length, new Set(ids).size, "catalog ids must be unique");
assert.ok(CATALOG.some((c) => c.survival), "need a survival subset");
assert.ok(CATALOG.filter((c) => c.kind === "auto").length >= 8, "auto checks too thin");
assert.ok(SHIPPED_AS_OF_2026_08_18.length >= 10, "shipped list should record real work");
assert.ok(OPEN_SITE_WORK.some((w) => w.id === "ava_voice"));
assert.ok(OPEN_SITE_WORK.some((w) => w.id === "cloud_run_after_merge"));
assert.ok(OPEN_SITE_WORK.some((w) => w.id === "google_flow_section_guides"));
assert.equal(
  OPEN_SITE_WORK.some((w) => w.id === "stripe_first_charge"),
  false,
  "payments are hard-off — do not list first Stripe charge as open site work"
);
assert.equal(
  OPEN_SITE_WORK.some((w) => w.id === "github_token"),
  false,
  "GITHUB_TOKEN is optional skip, not open site work"
);

const today = itemsForDay();
assert.ok(today.some((i) => i.id === "auto_site_doctor"));
assert.ok(today.some((i) => i.id === "human_user_flow"));
assert.ok(today.some((i) => i.id === "human_money"));
assert.ok(today.some((i) => i.id === "human_outreach_one"));
assert.equal(
  CATALOG.filter((c) => c.kind === "human" && c.survival).map((c) => c.id).sort().join(","),
  ["human_money", "human_outreach_one", "human_user_flow"].join(",")
);
assert.ok(
  today.filter((i) => i.section === "marketing" && i.kind === "human" && i.id.startsWith("human_post_")).length <= 2,
  "should not schedule four native posts on one day"
);

const date = pacificDateKey();
assert.match(date, /^\d{4}-\d{2}-\d{2}$/);

assert.equal(CATALOG.some((c) => /investor/i.test(`${c.id} ${c.title}`)), false, "investor tasks stay removed from Daily Ops");

const featured = featuredStocks(8);
const jpm = featured.find((s: { ticker?: string }) => String(s.ticker).toUpperCase() === "JPM");
assert.ok(jpm, "featured stocks should include JPM");
assert.match(String(jpm.company), /JPMorgan/i, "JPM must not be a procedural fake issuer");

assert.ok(SUPPORTED_CHART_INDICATORS.length >= 20);
assert.equal(Object.keys(themeProfiles).length, 13);

const membership = fs.readFileSync(path.join(process.cwd(), "src/hooks/useMembership.ts"), "utf8");
const tab = fs.readFileSync(path.join(process.cwd(), "src/components/MembershipTab.tsx"), "utf8");
assert.equal(/legacyPaid\s*=/.test(membership), false);
assert.equal(/handleSelfUpgrade/.test(tab), false);
assert.equal(/create-checkout-session/.test(tab), false);
assert.equal(/buy\.stripe\.com/.test(tab), false);
assert.equal(AFFILIATE_PROGRAM_ENABLED, false, "membership affiliate program stays removed");
assert.equal(/vipStatus\s*===\s*['"]vip_pro['"]/.test(membership), false);
assert.equal(/vipStatus\s*===\s*['"]vip_pro['"]/.test(tab), false);

assert.ok(legalNonAdvisoryClausePresent(LEGAL_NON_ADVISORY_CLAUSE));
assert.ok(legalNonAdvisoryClausePresent(LEGAL_POSITIONING_BLURB));
const footerSrc = fs.readFileSync(path.join(process.cwd(), "src/components/LegalFooter.tsx"), "utf8");
assert.ok(footerSrc.includes("LEGAL_POSITIONING_BLURB"), "LegalFooter must use bundled legal constant");

const quizzes = Object.values(QUIZZES);
assert.ok(quizzes.length >= 1, "need at least one education quiz");
assert.ok(quizzes.every((q) => q.passingScore >= 1));
const sample = quizzes[0]!;
assert.equal(isQuizPassed(sample.passingScore, sample), true);
assert.equal(isQuizPassed(Math.max(0, sample.passingScore - 1), sample), false);
const quizEngine = fs.readFileSync(path.join(process.cwd(), "src/education/QuizEngine.tsx"), "utf8");
assert.ok(quizEngine.includes("isQuizPassed"), "QuizEngine must use shared isQuizPassed helper");

const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
assert.ok(rules.includes("vipStatus"));
assert.ok(rules.includes("noClientPrivilegeKeys"));

console.log(
  `daily-ops.selftest ok · catalog=${CATALOG.length} today=${today.length} date=${date}`
);
