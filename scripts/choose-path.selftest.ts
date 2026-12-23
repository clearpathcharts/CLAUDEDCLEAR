/**
 * Login choose-your-path: heading, no guest Enter (Private Login only),
 * public full-size chart with search, manifesto copy must not remain on login.
 *
 * Run: npx tsx scripts/choose-path.selftest.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { LEARNING_PHILOSOPHY, PATH_CARDS } from '../src/content/chooseYourPath.ts';

const root = path.resolve('.');

async function assertNativeImage(rel: string, width: number, height: number) {
  const abs = path.join(root, 'public', rel.replace(/^\//, ''));
  assert.ok(fs.existsSync(abs), `missing ${rel}`);
  const meta = await sharp(abs).metadata();
  assert.equal(meta.width, width, `${rel} width`);
  assert.equal(meta.height, height, `${rel} height`);
}

const auth = fs.readFileSync(path.join(root, 'src/components/Auth.tsx'), 'utf8');
assert.match(auth, /ChooseYourPath/);
assert.match(auth, /#choose-path/);
assert.match(auth, /enterChosenPath/);
assert.match(auth, /rememberTraderDesk/);
assert.match(auth, /openPrivateLogin\('login'\)/);
assert.match(auth, /if \(user\) \{\s*navigateToDesk\(deskId\)/);
assert.doesNotMatch(auth, /loginChosenPath/);
assert.match(auth, /PublicLiveChart/);
assert.match(auth, /#public-chart/);
assert.match(auth, /data-auth-chart-first/);
assert.match(auth, /order-1 md:order-2/);
assert.match(auth, /Site menu/);
assert.match(auth, /auth-site-menu/);
assert.match(auth, /fixed left-3 right-3/);
assert.match(auth, /Professional opinions and publications/);
assert.doesNotMatch(auth, /Some people see patterns/);
assert.doesNotMatch(auth, /KNOWLEDGE BEFORE EXECUTION/);
assert.doesNotMatch(auth, /Charts should adapt to people/);
assert.doesNotMatch(auth, /CONNECTED REALM/);
assert.doesNotMatch(auth, /THE CLEARPATH GLOBAL NETWORK/);
assert.doesNotMatch(auth, /EXPERIENCE THE LIVING NETWORK/);
assert.doesNotMatch(auth, /DISCOVER SWARMS/);
assert.doesNotMatch(auth, /COGNITIVE 2D WORLD MAP/);
assert.doesNotMatch(auth, /MediaGrid/);
assert.doesNotMatch(auth, /GlobalNetworkGlobe/);
assert.doesNotMatch(auth, /globe_country_configs/);
assert.doesNotMatch(auth, /CEO Rollout Wave Mission-Control/);
assert.doesNotMatch(auth, /SOFT LAUNCH STARTS IN/);
assert.doesNotMatch(auth, /Your Private Login Desk/);
assert.doesNotMatch(auth, /id=["']ecosystem["']/);
assert.doesNotMatch(auth, /id=["']soft-launch["']/);
assert.doesNotMatch(auth, /The Ecosystem/);
assert.doesNotMatch(auth, /Soft Launch/);

const ui = fs.readFileSync(path.join(root, 'src/components/ChooseYourPath.tsx'), 'utf8');
assert.match(ui, /Welcome to ClearPath Trader Please choose your path/);
assert.match(ui, /onChoosePath/);
assert.match(ui, /Private Login to open/);
assert.match(ui, /data-learning-philosophy/);
assert.match(ui, /LEARNING_PHILOSOPHY/);
assert.match(ui, /data-professional-opinion="sarah-weber"/);
assert.doesNotMatch(ui, /data-board-quote/);
assert.match(ui, /PROFESSIONAL_OPINIONS_PATH/);
assert.match(ui, /PROFESSIONAL_OPINIONS_TITLE/);
assert.doesNotMatch(ui, /\/meet-the-board#sarah-weber/);
assert.match(ui, /onChoosePath\('neurodivergent'\)/);
assert.doesNotMatch(ui, /neurodivergent-traders\.(png|webp)/);
assert.doesNotMatch(ui, />\s*Enter\s*</);
assert.doesNotMatch(ui, /PathEnter/);
assert.doesNotMatch(ui, />\s*Login\s*</);
assert.match(ui, /grid-cols-3/);
assert.doesNotMatch(ui, /hover:scale/);
assert.match(ui, /maxWidth/);

const pathContent = fs.readFileSync(path.join(root, 'src/content/chooseYourPath.ts'), 'utf8');
assert.match(pathContent, /LEARNING_PHILOSOPHY/);
assert.match(LEARNING_PHILOSOPHY.quote.text, /adapt to the trader instead of the trader adapting/);
assert.doesNotMatch(pathContent, /neurodivergent-traders\.(png|webp)/);
assert.doesNotMatch(pathContent, /Board Member/);
assert.doesNotMatch(pathContent, /board member/);
assert.match(LEARNING_PHILOSOPHY.photo, /sarah-weber\.jpg/);
assert.equal(LEARNING_PHILOSOPHY.roleLine, 'Behavioral Therapist');
assert.doesNotMatch(LEARNING_PHILOSOPHY.quote.attributionLine, /Board Member/);

const about = fs.readFileSync(path.join(root, 'src/components/ExternalAboutPage.tsx'), 'utf8');
assert.match(about, /ABOUT_MANIFESTO_LEAD/);

const publicChart = fs.readFileSync(path.join(root, 'src/components/PublicLiveChart.tsx'), 'utf8');
assert.match(publicChart, /id=["']public-chart["']/);
assert.match(publicChart, /ChartSymbolSearch/);
assert.match(publicChart, /LightweightCandles/);
assert.match(publicChart, /min-h-\[85vh\]/);
assert.doesNotMatch(publicChart, /import\s*\{[^}]*NeuroProfilePicker/);
assert.doesNotMatch(publicChart, /<NeuroProfilePicker/);
const symbolSearch = fs.readFileSync(
  path.join(root, 'src/components/charts/ChartSymbolSearch.tsx'),
  'utf8',
);
assert.match(symbolSearch, /role="option"/);
assert.match(symbolSearch, /aria-selected=\{asset\.symbol === activeSymbol\}/);
assert.doesNotMatch(symbolSearch, /<li key=\{asset\.symbol\} role="option">/);

for (const card of PATH_CARDS) {
  await assertNativeImage(card.png, card.width, card.height);
  await assertNativeImage(card.webp, card.width, card.height);
}
await assertNativeImage(
  LEARNING_PHILOSOPHY.photo,
  LEARNING_PHILOSOPHY.photoWidth,
  LEARNING_PHILOSOPHY.photoHeight,
);

console.log('choose-path.selftest: ok');
