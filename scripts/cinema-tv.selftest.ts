import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const exists = (rel: string) => fs.existsSync(path.join(root, rel));

assert.equal(exists('public/tv/index.html'), false, 'public/tv Cinema pages must be permanently removed');
assert.equal(exists('public/tv/player.html'), false, 'public/tv player must be permanently removed');
assert.equal(exists('src/components/CpmsApk.tsx'), false, 'ClearPath Cinema SPA shelf must be removed');
assert.equal(
  exists('src/components/CeoHiddenFeatures.tsx'),
  false,
  'CEO hidden Cinema shelf must be removed',
);

const tvSw = read('public/tv/sw.js');
assert.match(tvSw, /registration\.unregister/);
assert.match(tvSw, /caches\.delete/);
assert.doesNotMatch(tvSw, /caches\.match\(|cache\.addAll\(/, 'tv sw must be kill-switch only');

const serverSrc = read('server.ts');
assert.match(serverSrc, /pathLower === '\/tv'/, 'server.ts must explicitly 404 /tv');
assert.match(serverSrc, /pathLower\.startsWith\('\/tv\/'\)/, 'server.ts must 404 /tv/* pages');
assert.match(serverSrc, /pathLower !== '\/tv\/sw\.js'/, 'server.ts must spare /tv/sw.js kill-switch');

const ceoSrc = read('src/components/CeoDashboard.tsx');
assert.doesNotMatch(ceoSrc, /CeoHiddenFeatures|CpmsApk/, 'CEO Dashboard must not mount Cinema');

const sectionGuides = read('src/sectionGuides/catalog.ts');
assert.doesNotMatch(sectionGuides, /CpmsApk/, 'section guides must not keep Cinema tab');

const cap = read('capacitor.config.ts');
assert.doesNotMatch(cap, /ClearPath Cinema/, 'Capacitor appName must not be ClearPath Cinema');
assert.match(cap, /appName:\s*'ClearPath Trader'/, 'Capacitor appName must be ClearPath Trader');

console.log('cinema-tv.selftest: ok (ClearPath Cinema /tv permanently removed)');
