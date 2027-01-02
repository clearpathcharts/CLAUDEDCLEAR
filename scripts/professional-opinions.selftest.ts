/**
 * Sarah Weber is an external professional, not a board member.
 * Run: npx tsx scripts/professional-opinions.selftest.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PUBLIC_LEADERS } from '../src/content/leadershipPublic.ts';
import {
  EXISTING_PUBLICATIONS,
  PROFESSIONAL_OPINIONS_PATH,
  PROFESSIONAL_OPINIONS_TITLE,
  SARAH_WEBER_OPINION,
} from '../src/content/professionalOpinionsPublic.ts';
import { LEARNING_PHILOSOPHY } from '../src/content/chooseYourPath.ts';
import { isPublicIdentityPath } from '../src/lib/publicIdentityRoutes.ts';
import { enrichHtmlWithMetadata } from '../src/server/semanticDatabase.ts';
import { renderStaticIdentityPageForBots } from '../src/server/contentPages.ts';

const root = process.cwd();

assert.equal(PROFESSIONAL_OPINIONS_TITLE, 'Professional opinions and publications');
assert.equal(PROFESSIONAL_OPINIONS_PATH, '/professional-opinions-and-publications');
assert.equal(PUBLIC_LEADERS.some((leader) => leader.id === 'sarah-weber'), false);
assert.equal(SARAH_WEBER_OPINION.imageUrl, '/team/sarah-weber.jpg');
assert.equal(LEARNING_PHILOSOPHY.quote.text, SARAH_WEBER_OPINION.quote);
assert.doesNotMatch(SARAH_WEBER_OPINION.professionalTitle, /board/i);
assert.doesNotMatch(SARAH_WEBER_OPINION.photoAlt, /board/i);
assert.equal(EXISTING_PUBLICATIONS.length, 0);

const photo = path.join(root, 'public/team/sarah-weber.jpg');
assert.ok(fs.existsSync(photo) && fs.statSync(photo).size > 1000, 'existing Sarah photo must remain');

assert.ok(isPublicIdentityPath(PROFESSIONAL_OPINIONS_PATH));

const boardBot = renderStaticIdentityPageForBots('/meet-the-board');
assert.ok(boardBot);
assert.doesNotMatch(boardBot!, /Sarah Weber/);
assert.match(boardBot!, /Brian Weber/);
assert.match(boardBot!, /src="\/team\/brian-weber\.jpg"/);
assert.match(boardBot!, /src="\/team\/brent\.jpg"/);

const opinionsBot = renderStaticIdentityPageForBots(PROFESSIONAL_OPINIONS_PATH);
assert.ok(opinionsBot, 'crawler HTML for the opinions page');
assert.match(opinionsBot!, /<h1>Professional opinions and publications<\/h1>/);
assert.match(opinionsBot!, /Sarah Weber, LSCSW/);
assert.match(opinionsBot!, /src="\/team\/sarah-weber\.jpg"/);
assert.match(opinionsBot!, /adapt to the trader instead of the trader adapting/);
assert.doesNotMatch(opinionsBot!, /Board Member/);
assert.doesNotMatch(opinionsBot!, /board of directors/i);
assert.doesNotMatch(opinionsBot!, /serves on the board/i);

const html = '<html><head><title>x</title></head><body></body></html>';
const opinionsMeta = enrichHtmlWithMetadata(html, PROFESSIONAL_OPINIONS_PATH);
assert.match(opinionsMeta, /Professional opinions and publications/);
assert.match(opinionsMeta, /"@type": "Person"/);
assert.doesNotMatch(opinionsMeta, /sarah-weber-board/);
assert.doesNotMatch(opinionsMeta, /Board of Directors/);
assert.doesNotMatch(opinionsMeta, /"worksFor"/);

const boardMeta = enrichHtmlWithMetadata(html, '/meet-the-board');
assert.doesNotMatch(boardMeta, /Sarah Weber/);
assert.doesNotMatch(boardMeta, /sarah-weber-board/);

const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
assert.match(app, /currentPath === '\/professional-opinions-and-publications'/);

const nav = fs.readFileSync(path.join(root, 'src/components/Auth.tsx'), 'utf8');
assert.match(nav, /Professional opinions and publications/);
assert.match(nav, /\/professional-opinions-and-publications/);

const sitemap = fs.readFileSync(path.join(root, 'src/server/siteRegistry.ts'), 'utf8');
assert.match(sitemap, /\/professional-opinions-and-publications/);

console.log('professional-opinions.selftest.ts: OK');
