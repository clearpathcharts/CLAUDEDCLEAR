/**
 * Chart appearance (black / gray / white): storage, color resolve, and UI wiring.
 *
 * Run: npx tsx scripts/chart-background.selftest.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHART_BACKGROUND_PRESETS,
  CHART_BACKGROUND_STORAGE_KEY,
  chartBackgroundColors,
  isChartBackgroundMode,
} from '../src/lib/charts/chartBackground.ts';
import {
  CHART_APPEARANCE_OPTIONS,
  CHART_APPEARANCE_PRESETS,
  CHART_APPEARANCE_STORAGE_KEY,
  DEFAULT_CHART_APPEARANCE,
  chartAppearancePaint,
  isChartAppearanceId,
  isLightChartAppearance,
  readChartAppearance,
  writeChartAppearance,
} from '../src/lib/charts/chartAppearance.ts';
import {
  CEO_DAILY_TRADING_COLORS,
  CHART_BACKGROUND_GRAYS,
  ceoGoldBarWick,
} from '../src/lib/charts/ceoDailyColors.ts';

assert.equal(isChartBackgroundMode('white'), true);
assert.equal(isChartBackgroundMode('black'), true);
assert.equal(isChartBackgroundMode('charcoal'), true);
assert.equal(isChartBackgroundMode('mid_gray'), true);
assert.equal(isChartBackgroundMode('light_gray'), true);
assert.equal(isChartBackgroundMode('profile'), true);
assert.equal(isChartBackgroundMode('neon'), false);
assert.equal(CHART_BACKGROUND_STORAGE_KEY, 'clearpath_chart_background');

assert.equal(CHART_APPEARANCE_STORAGE_KEY, 'clearpath_chart_appearance_v1');
assert.equal(DEFAULT_CHART_APPEARANCE, 'black');
assert.equal(isChartAppearanceId('charcoal'), true);
assert.equal(isChartAppearanceId('mid_gray'), true);
assert.equal(isChartAppearanceId('profile'), false);
assert.equal(CHART_APPEARANCE_OPTIONS.length, 5);
assert.equal(CHART_APPEARANCE_PRESETS.black.background, '#000000');
assert.equal(CHART_APPEARANCE_PRESETS.white.background, '#FFFFFF');
assert.equal(CHART_APPEARANCE_PRESETS.charcoal.background, '#1A1A1A');
assert.equal(CHART_APPEARANCE_PRESETS.mid_gray.background, '#808080');
assert.equal(CHART_APPEARANCE_PRESETS.light_gray.background, '#D0D5DD');
assert.ok(CHART_APPEARANCE_PRESETS.black.candleUp);
assert.ok(CHART_APPEARANCE_PRESETS.white.candleDown);
assert.ok(CHART_APPEARANCE_PRESETS.mid_gray.volumeUp);
assert.equal(isLightChartAppearance('white'), true);
assert.equal(isLightChartAppearance('black'), false);
assert.deepEqual(chartAppearancePaint('black').background, '#000000');

const fallback = { background: '#07111f', text: '#dbeafe', grid: 'rgba(125,211,252,0.15)' };
assert.deepEqual(chartBackgroundColors('white', fallback), {
  background: CHART_APPEARANCE_PRESETS.white.background,
  text: CHART_APPEARANCE_PRESETS.white.text,
  grid: CHART_APPEARANCE_PRESETS.white.grid,
});
assert.deepEqual(chartBackgroundColors('black', fallback), {
  background: CHART_APPEARANCE_PRESETS.black.background,
  text: CHART_APPEARANCE_PRESETS.black.text,
  grid: CHART_APPEARANCE_PRESETS.black.grid,
});
assert.deepEqual(chartBackgroundColors('charcoal', fallback), {
  background: CHART_APPEARANCE_PRESETS.charcoal.background,
  text: CHART_APPEARANCE_PRESETS.charcoal.text,
  grid: CHART_APPEARANCE_PRESETS.charcoal.grid,
});
assert.deepEqual(chartBackgroundColors('profile', fallback), fallback);
assert.equal(CHART_BACKGROUND_PRESETS.white.background, '#ffffff');
assert.equal(CHART_BACKGROUND_PRESETS.black.background, '#000000');
assert.equal(chartBackgroundColors('profile', fallback, '#000000').background, '#000000');
assert.equal(chartBackgroundColors('profile', fallback, '#FFFFFF').text, '#111318');
assert.deepEqual(chartBackgroundColors('profile', fallback, 'nope'), fallback);

// Persistence + migration (node localStorage shim)
const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => {
    mem.set(k, String(v));
  },
  removeItem: (k: string) => {
    mem.delete(k);
  },
};
assert.equal(readChartAppearance(), 'black');
writeChartAppearance('charcoal');
assert.equal(readChartAppearance(), 'charcoal');
assert.equal(mem.get(CHART_APPEARANCE_STORAGE_KEY), 'charcoal');
mem.clear();
mem.set('clearpath_chart_background', 'white');
assert.equal(readChartAppearance(), 'white');
assert.equal(mem.get(CHART_APPEARANCE_STORAGE_KEY), 'white');

assert.equal(CHART_BACKGROUND_GRAYS[0], '#000000');
assert.equal(CHART_BACKGROUND_GRAYS[CHART_BACKGROUND_GRAYS.length - 1], '#FFFFFF');
assert.equal(CEO_DAILY_TRADING_COLORS.bullishCandle, '#00F5FF');
assert.equal(CEO_DAILY_TRADING_COLORS.bearishCandle, '#FF00CC');
assert.equal(CEO_DAILY_TRADING_COLORS.goldBarCandle, '#FFD700');
assert.equal(CEO_DAILY_TRADING_COLORS.bullishWick, '#00FFFF');
assert.equal(CEO_DAILY_TRADING_COLORS.bearishWick, '#FF1493');
assert.equal(ceoGoldBarWick('#FFD700', true), '#FFFF00');
assert.equal(ceoGoldBarWick('#FFD700', false), null);

const root = path.resolve('.');
const candles = fs.readFileSync(path.join(root, 'src/components/charts/LightweightCandles.tsx'), 'utf8');
assert.match(candles, /ChartBackgroundToggle/);
assert.match(candles, /paint\.background/);
assert.match(candles, /useChartAppearance/);
assert.match(candles, /chartAppearancePaint/);
assert.match(candles, /backgroundColor: paint\.background/);

const toggle = fs.readFileSync(path.join(root, 'src/components/charts/ChartBackgroundToggle.tsx'), 'utf8');
assert.match(toggle, /CHART_APPEARANCE_OPTIONS/);
assert.match(toggle, /opt\.label/);
assert.match(toggle, /aria-label="Chart appearance"/);
assert.match(toggle, /role="radiogroup"/);
assert.match(toggle, /role="radio"/);
assert.match(toggle, /prominent/);
assert.match(toggle, /tabIndex=\{active \? 0 : -1\}/);
assert.match(toggle, /moveTo/);
assert.match(toggle, /flex-nowrap/);
assert.match(toggle, /overflow-x-auto/);
assert.equal(CHART_APPEARANCE_OPTIONS.map((o) => o.label).join(','), 'Black,Charcoal,Mid gray,Light gray,White');

assert.match(candles, /appearance candle restyle skipped/);
assert.doesNotMatch(
  candles,
  /colorPref\.ceoDaily, appearanceId, paint\.candleUp, paint\.candleDown\]/,
);
assert.match(candles, /activeCustomTheme\.upColor \|\| activeCustomTheme\.candleUp/);
assert.match(candles, /hideAppearanceToggle/);
assert.match(candles, /hideAppearanceToggle \? null : <ChartBackgroundToggle/);

const appearanceLib = fs.readFileSync(path.join(root, 'src/lib/charts/chartAppearance.ts'), 'utf8');
assert.match(appearanceLib, /clearpath_chart_appearance_v1/);
assert.match(appearanceLib, /DEFAULT_CHART_APPEARANCE/);
assert.match(
  appearanceLib,
  /clearChartColorPreference/,
  'picking an appearance theme must clear stale hex/CEO-daily overrides',
);
assert.match(
  candles,
  /background: base\.background/,
  'appearance owns chart background — desk visualPaint.chart must not override it',
);
assert.doesNotMatch(
  candles,
  /background: visualPaint\?\.chart \|\| base\.background/,
);

// Stale hex override is cleared when the user picks a gray/white theme
mem.clear();
mem.set('clearpath_chart_bg_hex', '#000000');
mem.set('clearpath_ceo_daily_colors', '1');
writeChartAppearance('light_gray');
assert.equal(readChartAppearance(), 'light_gray');
assert.equal(mem.get(CHART_APPEARANCE_STORAGE_KEY), 'light_gray');
assert.equal(mem.has('clearpath_chart_bg_hex'), false);
assert.equal(mem.get('clearpath_ceo_daily_colors'), '0');

const publicChart = fs.readFileSync(path.join(root, 'src/components/PublicLiveChart.tsx'), 'utf8');
assert.match(publicChart, /ChartBackgroundToggle/);
assert.match(
  publicChart,
  /narrow \|\| shortViewport \? \([\s\S]*ChartBackgroundToggle/,
  'public chart must not double-render appearance on desktop',
);

const market = fs.readFileSync(path.join(root, 'src/components/markets/LightweightMarketUI.tsx'), 'utf8');
assert.match(market, /ChartBackgroundToggle/);
assert.match(market, /data-market-chart-slot-header/);
assert.match(market, /data-market-chart-asset/);
assert.match(market, /data-market-chart-type-row/);
assert.match(
  market,
  /data-market-chart-slot-header[\s\S]*ChartSymbolSearch[\s\S]*ChartBackgroundToggle/,
  'appearance sits under the asset/search row — never beside it on phones',
);

const neuro = fs.readFileSync(path.join(root, 'src/components/desks/neuro/NeurodivergentDashboard.tsx'), 'utf8');
assert.match(neuro, /ChartBackgroundToggle/);
assert.match(neuro, /prominent/);
assert.match(neuro, /data-neuro-chart-appearance/);

const retail = fs.readFileSync(path.join(root, 'src/components/desks/retail/RetailDashboard.tsx'), 'utf8');
assert.match(retail, /ChartBackgroundToggle/);

const institutional = fs.readFileSync(
  path.join(root, 'src/components/desks/institutional/InstitutionalDashboard.tsx'),
  'utf8',
);
assert.match(institutional, /ChartBackgroundToggle/);

const nav = fs.readFileSync(path.join(root, 'src/components/nav/ClearNav.tsx'), 'utf8');
const mobileNav = fs.readFileSync(path.join(root, 'src/components/nav/MobileCommandCenter.tsx'), 'utf8');
assert.doesNotMatch(nav, /RecommendedChartColorsBox/);
assert.doesNotMatch(mobileNav, /RecommendedChartColorsBox/);
const box = fs.readFileSync(path.join(root, 'src/components/nav/RecommendedChartColorsBox.tsx'), 'utf8');
assert.match(box, /ClearPath recommended colors for your charts/);
assert.match(box, /Not financial advice/);
assert.match(box, /Use CEO daily colors/);
assert.match(box, /clearpath_chart_colors_box_v2/);
assert.match(box, /Close recommended colors/);
assert.match(box, /Show recommended chart colors/);
assert.match(box, /clearpath-chart-layout/);
assert.match(market, /clearpath-chart-layout/);

console.log('chart-background.selftest: ok');
