/**
 * Phone chart-first overlays: Pattern Scanner / Forming Watch float on candles.
 * Run: npx tsx scripts/chart-overlay-prefs.selftest.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "node:url";
import {
  FORMING_WATCH_OPEN_KEY,
  NARROW_CHART_MQ,
  PATTERN_HUD_OPEN_KEY,
  SHORT_CHART_MQ,
  defaultChartOverlayOpen,
  hideDesktopAxisHints,
  isNarrowChartViewport,
  isShortChartViewport,
} from "../src/lib/charts/chartOverlayPrefs.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

assert.equal(defaultChartOverlayOpen(true), false);
assert.equal(defaultChartOverlayOpen(false), true);
assert.equal(PATTERN_HUD_OPEN_KEY, "cp_chart_pattern_hud_open_v3");
assert.equal(FORMING_WATCH_OPEN_KEY, "cp_chart_forming_watch_open_v3");
assert.match(NARROW_CHART_MQ, /767px/);
assert.match(NARROW_CHART_MQ, /landscape/);
assert.match(NARROW_CHART_MQ, /1100px/);
assert.match(SHORT_CHART_MQ, /landscape/);
assert.match(SHORT_CHART_MQ, /1100px/);

assert.equal(
  isNarrowChartViewport({ innerWidth: 390, matchMedia: (q) => ({ matches: q.includes("767") }) }),
  true,
);
assert.equal(
  isNarrowChartViewport({
    innerWidth: 844,
    innerHeight: 390,
    matchMedia: (q) => ({ matches: q.includes("landscape") && q.includes("1100") }),
  }),
  true,
);
assert.equal(
  isNarrowChartViewport({
    innerWidth: 1400,
    innerHeight: 400,
    matchMedia: () => ({ matches: false }),
  }),
  false,
  "short wide desktops stay on the desktop chart layout",
);
assert.equal(
  isNarrowChartViewport({ innerWidth: 1280, innerHeight: 800, matchMedia: () => ({ matches: false }) }),
  false,
);
assert.equal(
  isNarrowChartViewport({ innerWidth: 844, innerHeight: 390 }),
  true,
  "fallback path treats short landscape as narrow",
);
assert.equal(
  isShortChartViewport({
    innerWidth: 844,
    innerHeight: 390,
    matchMedia: (q) => ({ matches: q.includes("SHORT") ? false : q.includes("landscape") && q.includes("1100") }),
  }),
  true,
);
assert.equal(
  isShortChartViewport({ innerWidth: 390, innerHeight: 844, matchMedia: () => ({ matches: false }) }),
  false,
  "portrait phones are not short-chrome mode",
);
assert.equal(
  isShortChartViewport({ innerWidth: 844, innerHeight: 390 }),
  true,
  "fallback short landscape uses layout size, not visualViewport",
);
assert.equal(
  hideDesktopAxisHints({
    matchMedia: (q) => ({ matches: q.includes("coarse") || q.includes("hover") }),
  }),
  true,
);
assert.equal(hideDesktopAxisHints({ matchMedia: () => ({ matches: false }) }), false);

const lc = fs.readFileSync(path.join(root, "src/components/charts/LightweightCandles.tsx"), "utf8");
assert.match(lc, /PATTERN_HUD_OPEN_KEY/);
assert.match(lc, /FORMING_WATCH_OPEN_KEY/);
assert.match(lc, /data-chart-mobile-intel/);
assert.match(lc, /data-chart-candle-canvas/);
assert.match(lc, /shortViewport/);
assert.match(lc, /SHORT_CHART_MQ/);
assert.match(lc, /MARKET_CHART_MOBILE_LANDSCAPE_MIN_BODY_HEIGHT/);
assert.match(lc, /placement="overlay"/);
assert.doesNotMatch(lc, /data-chart-mobile-intel-panels/);
assert.doesNotMatch(lc, /placement="inline"/);
assert.match(lc, /CHART-BUILD-2026-12-16-PATTERN-CALLOUTS/);
assert.match(lc, /hidden md:block/);
assert.doesNotMatch(lc, /cp_chart_pattern_hud_open"/);
assert.doesNotMatch(lc, /localStorage\.getItem\("cp_chart_pattern_hud_open"\)/);

const hud = fs.readFileSync(path.join(root, "src/components/charts/ChartPatternHud.tsx"), "utf8");
assert.match(hud, /placement\?: 'overlay' \| 'inline'/);
assert.match(hud, /data-pattern-hud-placement/);
assert.match(hud, /overflow-visible/);
assert.match(hud, /top-2 right-2/);

const forming = fs.readFileSync(path.join(root, "src/components/charts/ChartFormingWatch.tsx"), "utf8");
assert.match(forming, /data-forming-watch-placement/);
assert.match(forming, /overflow-visible/);
assert.match(forming, /top-2 right-2/);

const pub = fs.readFileSync(path.join(root, "src/components/PublicLiveChart.tsx"), "utf8");
assert.match(pub, /data-mobile-chart-first/);
assert.match(pub, /data-public-chart-plot/);
assert.match(pub, /hideChartToolbar=\{narrow\}/);
assert.match(pub, /orientationchange/);
assert.match(pub, /ChartBackgroundToggle/);
assert.match(pub, /data-short-viewport/);
assert.match(pub, /data-public-chart-controls/);
assert.match(pub, /isShortChartViewport/);
assert.match(pub, /SHORT_CHART_MQ/);
assert.match(pub, /showActiveSymbol=\{!shortViewport\}/);

const auth = fs.readFileSync(path.join(root, "src/components/Auth.tsx"), "utf8");
assert.match(auth, /data-auth-chart-first/);
assert.match(auth, /order-1 md:order-2/);
assert.match(auth, /Site menu/);
assert.match(auth, /hidden md:block/);
assert.match(auth, /hidden md:flex/);
assert.doesNotMatch(auth, /\.auth-nav-tabs-row \{\s*display: flex;/);

const market = fs.readFileSync(path.join(root, "src/components/markets/LightweightMarketUI.tsx"), "utf8");
assert.match(market, /Pattern Scanner \+ drawing tools — tap to open/);
assert.match(market, /<details className="lg:hidden/);
assert.match(market, /data-market-chart-asset/);
assert.match(market, /data-market-chart-type-row/);
assert.match(market, /NARROW_CHART_MQ/);
assert.match(market, /SHORT_CHART_MQ/);
assert.match(market, /isShortChartViewport/);
assert.match(market, /showActiveSymbol=\{false\}/);
assert.match(market, /updateSlot\(activeSlot, \{ timeframe: tf \}\)/);
assert.match(market, /ChartIntervalBar/);

const manifest = fs.readFileSync(path.join(root, "public/manifest.json"), "utf8");
assert.match(manifest, /"orientation":\s*"any"/);
assert.doesNotMatch(manifest, /portrait-primary/);

const androidManifest = fs.readFileSync(
  path.join(root, "android/app/src/main/AndroidManifest.xml"),
  "utf8",
);
assert.match(androidManifest, /android:screenOrientation="fullSensor"/);

console.log("chart-overlay-prefs.selftest: ok");
