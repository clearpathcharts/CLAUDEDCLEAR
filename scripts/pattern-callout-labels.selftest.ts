/**
 * Full pattern names + callout leader layout (no bar-tag abbreviations).
 * Run: npx tsx scripts/pattern-callout-labels.selftest.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Candle } from '../src/types/indicators.ts';
import type { DetectedPattern } from '../src/patterns/types.ts';
import {
  buildCandlestickMarkers,
  buildPatternPeakMarkers,
  buildPatternCallouts,
  layoutPatternCallouts,
  patternAnnotationLabel,
} from '../src/patterns/overlay.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const candles: Candle[] = Array.from({ length: 24 }, (_, i) => ({
  time: 1_700_000_000 + i * 3600,
  open: 100 + i * 0.1,
  high: 101 + i * 0.1,
  low: 99 + i * 0.1,
  close: 100.5 + i * 0.1,
}));

const hammer: DetectedPattern = {
  id: 'hammer',
  category: 'candlestick',
  label: 'Hammer',
  direction: 'bullish',
  startIndex: 20,
  endIndex: 20,
  time: candles[20].time,
  confidence: 0.7,
};

const engulf: DetectedPattern = {
  id: 'bullish_engulfing',
  category: 'candlestick',
  label: 'Bullish Engulfing',
  direction: 'bullish',
  startIndex: 18,
  endIndex: 19,
  time: candles[19].time,
  confidence: 0.75,
};

const doji: DetectedPattern = {
  id: 'doji',
  category: 'candlestick',
  label: 'Doji',
  direction: 'neutral',
  startIndex: 21,
  endIndex: 21,
  time: candles[21].time,
  confidence: 0.6,
};

const soldiers: DetectedPattern = {
  id: 'three_white_soldiers',
  category: 'candlestick',
  label: 'Three White Soldiers',
  direction: 'bullish',
  startIndex: 15,
  endIndex: 17,
  time: candles[17].time,
  confidence: 0.8,
};

const wedge: DetectedPattern = {
  id: 'rising_wedge',
  category: 'chart',
  label: 'Rising Wedge',
  direction: 'bearish',
  startIndex: 4,
  endIndex: 22,
  time: candles[22].time,
  confidence: 0.72,
  scale: 'nested',
  geometry: {
    lines: [
      { role: 'upper', from: { index: 4, time: candles[4].time, price: 105 }, to: { index: 22, time: candles[22].time, price: 108 } },
      { role: 'lower', from: { index: 5, time: candles[5].time, price: 102 }, to: { index: 22, time: candles[22].time, price: 106 } },
    ],
    markerIndex: 22,
    markerPrice: 108,
  },
};

// Full names — never Ham / Bul / Ris / etc.
assert.equal(patternAnnotationLabel(hammer), 'Hammer');
assert.equal(patternAnnotationLabel(engulf), 'Bullish Engulfing');
assert.equal(patternAnnotationLabel(doji), 'Doji');
assert.equal(patternAnnotationLabel(soldiers), 'Three White Soldiers');
assert.equal(patternAnnotationLabel(wedge), 'Rising Wedge (nested)');

const candleMarkers = buildCandlestickMarkers(candles, [hammer, engulf, doji, soldiers]);
assert.ok(candleMarkers.every((m) => m.text === ''), 'bar markers must not carry abbreviated text');

const peakMarkers = buildPatternPeakMarkers(candles, [wedge]);
assert.ok(peakMarkers.every((m) => m.text === ''), 'peak markers must not carry abbreviated text');

const callouts = buildPatternCallouts(candles, [hammer, engulf, doji, soldiers, wedge]);
assert.ok(callouts.length >= 5);
assert.ok(callouts.some((c) => c.label === 'Hammer'));
assert.ok(callouts.some((c) => c.label === 'Bullish Engulfing'));
assert.ok(callouts.some((c) => c.label === 'Doji'));
assert.ok(callouts.some((c) => c.label === 'Three White Soldiers'));
assert.ok(callouts.some((c) => c.label === 'Rising Wedge (nested)'));
assert.ok(callouts.every((c) => c.label.length >= 4 || c.label === 'Doji'));
assert.ok(!callouts.some((c) => c.label === 'Ham' || c.label === 'Bul' || c.label === 'Ris'));

// Nearby bullish hits should stack without identical boxY
const nearbyInputs = [
  { id: 'a', label: 'Hammer', color: '#0f0', side: 'below' as const, anchorX: 200, anchorY: 180, category: 'candlestick' as const },
  { id: 'b', label: 'Bullish Engulfing', color: '#0f0', side: 'below' as const, anchorX: 204, anchorY: 182, category: 'candlestick' as const },
  { id: 'c', label: 'Morning Star', color: '#0f0', side: 'below' as const, anchorX: 208, anchorY: 184, category: 'candlestick' as const },
];
const stacked = layoutPatternCallouts(nearbyInputs, { width: 640, height: 360 });
assert.equal(stacked.length, 3);
const ys = new Set(stacked.map((s) => s.boxY));
assert.equal(ys.size, 3, 'overlapping callouts must stack to distinct vertical slots');
assert.ok(stacked.every((s) => s.tipX !== s.anchorX || s.tipY !== s.anchorY), 'leader must leave the candle tip');

// Mobile-width layout still keeps full names and stays in pane
const mobile = layoutPatternCallouts(nearbyInputs, { width: 360, height: 280 }, { compact: true });
assert.ok(mobile.every((s) => s.boxX >= 0 && s.boxX + s.boxW <= 360));
assert.ok(mobile.every((s) => s.boxY >= 0 && s.boxY + s.boxH <= 280));
assert.ok(mobile.every((s) => s.label.includes('Hammer') || s.label.includes('Engulfing') || s.label.includes('Morning')));

// Source guards: no leftover abbreviation slices, wiring present
const overlaySrc = fs.readFileSync(path.join(root, 'src/patterns/overlay.ts'), 'utf8');
assert.doesNotMatch(overlaySrc, /label\.slice\(0,\s*[34]\)/);
assert.match(overlaySrc, /buildPatternCallouts/);
assert.match(overlaySrc, /layoutPatternCallouts/);

const calloutUi = fs.readFileSync(path.join(root, 'src/components/charts/PatternCalloutLabels.tsx'), 'utf8');
assert.match(calloutUi, /data-pattern-callout-labels/);
assert.match(calloutUi, /data-pattern-callout-leader/);
assert.match(calloutUi, /buildPatternCallouts/);

const lc = fs.readFileSync(path.join(root, 'src/components/charts/LightweightCandles.tsx'), 'utf8');
assert.match(lc, /PatternCalloutLabels/);
assert.match(lc, /PATTERN-CALLOUTS/);

console.log('pattern-callout-labels.selftest: ok');
