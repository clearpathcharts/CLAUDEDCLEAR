import assert from 'node:assert/strict';
import { monthGrid, shiftMonth } from '../src/lib/monthCalendar.ts';

const december2026 = monthGrid(2026, 11);
assert.equal(december2026.length % 7, 0);
assert.equal(december2026.filter((day) => day !== null).length, 31);
assert.equal(december2026[0], null); // 2026-12-01 is a Tuesday
assert.equal(december2026[2], 1);
assert.equal(december2026.find((day) => day === 31), 31);

const january = shiftMonth(2026, 11, 1);
assert.deepEqual(january, { year: 2027, monthIndex: 0 });
const previous = shiftMonth(2026, 0, -1);
assert.deepEqual(previous, { year: 2025, monthIndex: 11 });

console.log('month-calendar.selftest.ts: OK');
