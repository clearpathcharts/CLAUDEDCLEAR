import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeAllValuations,
  formatUsd,
  primaryValuation,
} from '../src/content/companyValuation.ts';

const rows = computeAllValuations();
assert.equal(rows.length, 3);
for (const row of rows) {
  assert.ok(row.arrCents > 0, `${row.scenario.id} ARR`);
  assert.ok(row.equityValueCents >= row.arrCents, `${row.scenario.id} equity >= ARR`);
}

const primary = primaryValuation();
assert.equal(primary.scenario.id, 'base');
assert.match(formatUsd(primary.equityValueUsd), /^\$/);

const ceoDash = fs.readFileSync(path.join(process.cwd(), 'src/components/CeoDashboard.tsx'), 'utf8');
assert.match(ceoDash, /CeoCompanyValuation/, 'CEO Dashboard must mount valuation panel');

const panel = fs.readFileSync(
  path.join(process.cwd(), 'src/components/ceo/CeoCompanyValuation.tsx'),
  'utf8',
);
assert.match(panel, /data-ceo-company-valuation/);

console.log('company-valuation.selftest: ok');
