/**
 * Chart intel overlays (Pattern Scanner HUD, Forming Watch).
 * Bump storage keys when changing first-visit defaults so an existing
 * localStorage "1" / [] does not keep the packed-on-candles phone layout.
 *
 * v3: phone intel floats on the candles (TradingView-style) instead of
 * stacking under the plot and shrinking the chart. Fresh phones start closed.
 */

export const PATTERN_HUD_OPEN_KEY = "cp_chart_pattern_hud_open_v3";
export const FORMING_WATCH_OPEN_KEY = "cp_chart_forming_watch_open_v3";

/**
 * Portrait phones OR phone-width short landscape.
 * Width cap keeps short wide desktop windows on the desktop chart layout.
 * Uses layout media queries — not visualViewport — so the on-screen keyboard
 * cannot flip chrome into the collapsed "short" mode mid-typing.
 */
export const NARROW_CHART_MQ =
  "(max-width: 767px), (orientation: landscape) and (max-height: 500px) and (max-width: 1100px)";
/** True landscape phone chrome collapse — never tied to visualViewport keyboard shrink. */
export const SHORT_CHART_MQ =
  "(orientation: landscape) and (max-height: 500px) and (max-width: 1100px)";
export const TOUCH_HINT_MQ = "(pointer: coarse), (hover: none)";

export function isNarrowChartViewport(
  win: {
    innerWidth?: number;
    innerHeight?: number;
    matchMedia?: (q: string) => { matches: boolean };
  } | undefined =
    typeof window !== "undefined" ? window : undefined,
): boolean {
  if (!win) return false;
  if (typeof win.matchMedia === "function") {
    return win.matchMedia(NARROW_CHART_MQ).matches;
  }
  const w = typeof win.innerWidth === "number" ? win.innerWidth : 0;
  const h = typeof win.innerHeight === "number" ? win.innerHeight : 0;
  return w < 768 || (h > 0 && h <= 500 && w > 0 && w <= 1100);
}

/**
 * Short landscape chrome mode. Uses layout matchMedia / innerHeight only —
 * never visualViewport — so focusing search does not unmount the field.
 */
export function isShortChartViewport(
  win: {
    innerWidth?: number;
    innerHeight?: number;
    matchMedia?: (q: string) => { matches: boolean };
  } | undefined =
    typeof window !== "undefined" ? window : undefined,
): boolean {
  if (!win) return false;
  if (typeof win.matchMedia === "function") {
    return win.matchMedia(SHORT_CHART_MQ).matches;
  }
  const w = typeof win.innerWidth === "number" ? win.innerWidth : 0;
  const h = typeof win.innerHeight === "number" ? win.innerHeight : 0;
  return h > 0 && h <= 500 && w > 0 && w <= 1100 && w >= h;
}

export function hideDesktopAxisHints(
  win: { matchMedia?: (q: string) => { matches: boolean } } | undefined =
    typeof window !== "undefined" ? window : undefined,
): boolean {
  if (!win?.matchMedia) return isNarrowChartViewport(win);
  return win.matchMedia(NARROW_CHART_MQ).matches || win.matchMedia(TOUCH_HINT_MQ).matches;
}

/** First visit after a key bump: phones start closed so candles stay readable. Desktop stays open. */
export function defaultChartOverlayOpen(narrow: boolean): boolean {
  return !narrow;
}

export function readOverlayOpen(key: string, fallbackOpen: boolean): boolean {
  if (typeof localStorage === "undefined") return fallbackOpen;
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return fallbackOpen;
    return stored === "1";
  } catch {
    return fallbackOpen;
  }
}

export function writeOverlayOpen(key: string, open: boolean): void {
  try {
    localStorage.setItem(key, open ? "1" : "0");
  } catch {
    /* private mode / quota */
  }
}
