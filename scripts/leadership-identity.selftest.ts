/**
 * Public leadership / company identity routes and schema hooks.
 * Run: npx tsx scripts/leadership-identity.selftest.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { enrichHtmlWithMetadata } from '../src/server/semanticDatabase.ts';
import { PUBLIC_LEADERS } from '../src/content/leadershipPublic.ts';
import { ORG_INSTAGRAM_URL, ORG_LEGAL_NAME } from '../src/content/organizationPublic.ts';
import { isPublicIdentityPath } from '../src/lib/publicIdentityRoutes.ts';
import { personSchema, publicPersonSchemaDescription } from '../src/server/organizationSchema.ts';

const root = process.cwd();

for (const leader of PUBLIC_LEADERS) {
  assert.ok(leader.imageUrl.startsWith('/team/'), `${leader.id} image must be under /team/`);
  assert.doesNotMatch(leader.displayName, /Miller/i, 'public Brent must not expose surname');
}

const brent = PUBLIC_LEADERS.find((l) => l.id === 'brent');
const brian = PUBLIC_LEADERS.find((l) => l.id === 'brian-weber');
assert.ok(brent && brian, 'Brent and Brian must be on the public board');
// Public bios: neutral board/equity facts — no slap phrasing ("not a founder" / "zero shares").
assert.match(brent.bio, /board/i);
assert.match(brent.bio, /does not hold company stock or options/i);
assert.match(brian.bio, /board/i);
assert.match(brian.bio, /does not hold company stock or options/i);
assert.doesNotMatch(brent.bio, /not a founder/i);
assert.doesNotMatch(brent.bio, /zero shares/i);
assert.doesNotMatch(brian.bio, /not a founder/i);
assert.doesNotMatch(brian.bio, /zero shares/i);
assert.doesNotMatch(brent.roleLine ?? '', /not a founder|zero shares/i);
assert.doesNotMatch(brian.roleLine ?? '', /not a founder|zero shares/i);
assert.doesNotMatch(brent.jobTitle, /Founder/i);
assert.doesNotMatch(brian.jobTitle, /Founder/i);

assert.equal(publicPersonSchemaDescription('Board of Directors · Not a founder · Zero shares'), 'Board of Directors');
assert.equal(publicPersonSchemaDescription('Board of Directors'), 'Board of Directors');
assert.doesNotMatch(JSON.stringify(personSchema(brent)), /not a founder|zero shares/i);
assert.doesNotMatch(JSON.stringify(personSchema(brian)), /not a founder|zero shares/i);

const ownershipBylaw = fs.readFileSync(path.join(root, 'legal/coding-ownership-bylaw.md'), 'utf8');
assert.match(ownershipBylaw, /Richard Anthony Floyd/);
assert.match(ownershipBylaw, /Zero shares/);
assert.match(ownershipBylaw, /Brian Weber/);
assert.match(ownershipBylaw, /personally owns/i);
assert.match(ownershipBylaw, /trademark/i);
assert.match(ownershipBylaw, /clothing/i);
assert.match(ownershipBylaw, /will not sign over \/ assign/i);
assert.match(ownershipBylaw, /Deferred compensation/i);
assert.match(ownershipBylaw, /side GitHub accounts/i);
assert.match(ownershipBylaw, /Are \*\*not founders\*\*/);
assert.match(ownershipBylaw, /own \*\*zero \(0\) shares\*\*/i);

const richard = PUBLIC_LEADERS.find((l) => l.id === 'richard-floyd');
assert.ok(richard);
assert.match(richard.bio, /personally owns/i);
assert.match(richard.bio, /not assigned to the corporation/i);

for (const img of ['richard-floyd.jpg', 'brent.jpg', 'brian-weber.jpg', 'sarah-weber.jpg']) {
  const p = path.join(root, 'public/team', img);
  assert.ok(fs.existsSync(p) && fs.statSync(p).size > 1000, `missing ${img}`);
}
assert.equal(
  PUBLIC_LEADERS.some((l) => l.id === 'sarah-weber'),
  false,
  'Sarah Weber is not a board member and must not appear on the public board',
);
assert.doesNotMatch(
  PUBLIC_LEADERS.map((l) => `${l.displayName} ${l.jobTitle} ${l.roleLine ?? ''} ${l.bio}`).join('\n'),
  /Sarah Weber/i,
);

const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
assert.match(app, /currentPath === '\/company'/);
assert.match(app, /currentPath === '\/meet-the-board'/);
assert.ok(isPublicIdentityPath('/meet-the-board'));
assert.ok(isPublicIdentityPath('/leadership'));
assert.match(app, /currentPath === '\/founder'/);

const sitemap = fs.readFileSync(path.join(root, 'src/server/siteRegistry.ts'), 'utf8');
assert.match(sitemap, /\/company/);
assert.match(sitemap, /\/meet-the-board/);
assert.match(sitemap, /\/press/);

const html = '<html><head><title>x</title></head><body></body></html>';
const enriched = enrichHtmlWithMetadata(html, '/company');
assert.match(enriched, new RegExp(ORG_LEGAL_NAME.replace('.', '\\.')));
assert.match(enriched, /Clear Path Markets Science Corp/);
assert.match(enriched, /instagram\.com\/clearpathtrader/);
assert.match(enriched, /2026-05-12/);

const leadershipHtml = enrichHtmlWithMetadata(html, '/meet-the-board');
assert.match(leadershipHtml, /Brian Weber/);
assert.doesNotMatch(leadershipHtml, /Sarah Weber/);
assert.doesNotMatch(leadershipHtml, /sarah-weber-board/);
assert.match(leadershipHtml, /Chief Communications Officer/);
assert.match(leadershipHtml, /#brent-cco/);
assert.doesNotMatch(leadershipHtml, /Brent Miller/);
assert.doesNotMatch(leadershipHtml, /Dustin/);
assert.doesNotMatch(leadershipHtml, /Not a founder/i);
assert.doesNotMatch(leadershipHtml, /Zero shares/i);

console.log('leadership-identity.selftest.ts: OK');
