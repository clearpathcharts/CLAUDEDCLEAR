import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('.');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

// Founder order 2026-11-29: the pitch deck is hidden from the public site, not deleted.
assert.match(read('src/App.tsx'), /isPitchPath/, 'App must keep the pitch route guard');
assert.match(read('src/App.tsx'), /return false;/, 'isPitchPath must stay disabled until founder restores it');
const data = read('src/pitch/pitchDeckData.ts');
assert.match(data, /export const PITCH_SLIDES/, 'pitch slides stay in the repo');
const slideCount = (data.match(/^\s+id: '/gm) || []).length;
assert.ok(slideCount >= 10, `expected 10 pitch slides, saw ${slideCount}`);
assert.match(read('src/components/pitch/InvestorPitchDeck.tsx'), /BrandMark/, 'deck must use flame brand mark');

const pub = read('src/lib/publicIdentityRoutes.ts');
assert.doesNotMatch(pub, /'\/pitch'/, 'pitch is no longer a public route');

console.log('pitch-deck.selftest: ok');
