"use client";

import { useState, useEffect, useMemo, useRef, memo } from "react";
import { createChart, ColorType, Time, CandlestickData, CandlestickSeries, BarSeries, BaselineSeries, CrosshairMode, LineSeries, LineStyle, LineType, AreaSeries, HistogramSeries, createSeriesMarkers, SeriesMarker, type IChartApi, type ISeriesApi, type SeriesType } from "lightweight-charts";
import { IndicatorEngine } from "../../core/engine/IndicatorEngine";
import { calculateCOT, fetchCotReportsForChart } from "../../indicators/sentiment/COT";
import { getActiveRiverIndicator, runPine } from "../../river/riverEngine";
import {
  themeProfiles,
  type ThemeProfileId,
} from "../../lib/theme/profiles";
import { chartThemes } from "../../config/chartThemes";
import { ChartWatermark } from "../brand/BrandMark";
import { GoldBarChartVideoTrigger } from "../explain/GoldBarChartVideoTrigger";
import { lightweightThemeAdapter } from "../../lib/charts/lightweightThemeAdapter";
import { cleanCandleSeriesOptions } from "../../lib/charts/cleanCandleSeries";
import { ChartFeedAdapter } from "../../engine/chartFeedAdapter";
import { getCandleLimit } from "../../config/tierLimits";
import { fetchTieredHistoricalData } from "../../services/marketData";
import { executeActiveRirOnCandles, applyRirColorsToCandles, getActiveRirProgram } from "../../river/runtime";
import { buildPatternLineOverlays, buildCandlestickMarkers, buildPatternPeakMarkers, filterDismissedChartPatterns, scheduleChartVisionImmediate, cancelChartVision } from "../../patterns";
import type { PatternScanResult, FormingStructureBrief } from "../../patterns";
import { ChartPatternHud } from "./ChartPatternHud";
import { PatternDismissPins } from "./PatternDismissPins";
import { PatternCalloutLabels } from "./PatternCalloutLabels";
import { ChartFormingWatch } from "./ChartFormingWatch";
import { ChartZoomControls } from "./ChartZoomControls";
import { ChartBackgroundToggle } from "./ChartBackgroundToggle";
import { ChartSeriesStylePicker } from "./ChartSeriesStylePicker";
import { useChartDrawings, useRegisterChartDrawingSession } from "./drawings";
import { useChartSeriesStyle } from "../../hooks/useChartSeriesStyle";
import {
  seriesFamily,
  showsVolumeOverlay,
  transformOhlc,
  volumeAtPrice,
  relativeVolumes,
  isBrickTransform,
  type PriceSeriesType,
  type OhlcBar,
} from "../../lib/charts/priceSeriesStyles";
import { Crosshair, Scan, Radio, Focus, Maximize2, Minimize2 } from "lucide-react";
import { useVisibilityPause } from "../../hooks/useVisibilityPause";
import { focusRecentBars, visibleBarTarget } from "../../lib/charts/chartZoom";
import { isChartDisposedError, isEmptyVisibleRange } from "../../lib/charts/chartLifecycle";
import {
  attachShiftWheelPriceScale,
  attachTouchPriceScale,
  chartHandleScroll,
  CHART_HANDLE_SCALE,
  CHART_PRICE_SCALE_GESTURE,
  CHART_TIME_SCALE_GESTURE,
} from "../../lib/charts/chartInteraction";
import { MARKET_CHART_DESKTOP_CANDLE_HEIGHT } from "../../constants/chartLayout";
import { chartTimeframeStepSeconds } from "../../constants/chartTimeframes";
import { nextChartPixelSize } from "../../lib/charts/chartResize";
import { chartBackgroundColors } from "../../lib/charts/chartBackground";
import { useChartBackgroundMode } from "../../hooks/useChartBackgroundMode";
import { useChartAppearance } from "../../hooks/useChartAppearance";
import {
  chartAppearancePaint,
  isLightChartAppearance,
} from "../../lib/charts/chartAppearance";
import { useChartColorPreference } from "../../hooks/useChartColorPreference";
import {
  CEO_DAILY_TRADING_COLORS,
  ceoGoldBarWick,
  isLightChartBackground,
} from "../../lib/charts/ceoDailyColors";
import { useOptionalDeskAppearance } from "../desks/DeskAppearanceContext";
import type { DeskVisualPaint } from "../../lib/deskColorChart";
import {
  FORMING_WATCH_OPEN_KEY,
  NARROW_CHART_MQ,
  PATTERN_HUD_OPEN_KEY,
  SHORT_CHART_MQ,
  defaultChartOverlayOpen,
  hideDesktopAxisHints,
  isNarrowChartViewport,
  isShortChartViewport,
  readOverlayOpen,
  writeOverlayOpen,
} from "../../lib/charts/chartOverlayPrefs";
import { MARKET_CHART_MOBILE_LANDSCAPE_MIN_BODY_HEIGHT } from "../../constants/chartLayout";
import {
  applyHardcodedGoldBar,
  GOLD_BAR_COLOR,
  readGoldBarEnabled,
  subscribeGoldBarEnabled,
  writeGoldBarEnabled,
} from "../../lib/charts/goldBarOverlay";

/** Visible in the chart chrome — if live does not show this string, Cloud Run is on an old build. */
export const CHART_UI_BUILD_STAMP = "CHART-BUILD-2026-12-16-PATTERN-CALLOUTS";

export type { PriceSeriesType };

type Candle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

/** Seconds per bar for live updates. Keep `1M` (month) distinct from `1m` (minute). */
function timeframeStepSeconds(timeframe: string): number {
  return chartTimeframeStepSeconds(timeframe);
}

/** Minimum price change that counts as a real new bar (blocks weekend flat-bar spam). */
function minMeaningfulPriceMove(price: number): number {
  const p = Math.abs(price) || 1;
  if (p >= 200) return Math.max(0.08, p * 0.00003); // gold / indices
  if (p >= 20) return Math.max(0.01, p * 0.00005);
  if (p >= 2) return Math.max(0.0005, p * 0.00008); // many FX pairs
  return Math.max(0.00005, p * 0.0001);
}

function candleRange(c: Candle): number {
  return Math.max(0, c.high - c.low);
}

/**
 * Drop trailing near-flat clones painted while the market was closed.
 * Keeps weekend analysis on real session history instead of a barcode of last-price ticks.
 */
function trimTrailingStagnantBars(candles: Candle[]): Candle[] {
  if (candles.length < 8) return candles;
  const out = candles.slice();
  while (out.length > 4) {
    const last = out[out.length - 1];
    const prev = out[out.length - 2];
    const floor = minMeaningfulPriceMove(last.close);
    const flat =
      candleRange(last) < floor &&
      Math.abs(last.close - prev.close) < floor &&
      Math.abs(last.open - last.close) < floor;
    if (!flat) break;
    out.pop();
  }
  return out;
}

/**
 * Oscillator indicators output values on a scale completely unrelated to price
 * (e.g. RSI is 0-100, MACD oscillates around zero). If they share the candle
 * price scale, the chart stretches to fit both price (~700) and the oscillator
 * (~30), crushing the candles into a flat ribbon. These MUST live on their own
 * separate price scale. Price-based overlays (SMA, EMA, BB, VWAP, Ichimoku,
 * River) belong ON the candle scale and are deliberately excluded here.
 */
const OSCILLATOR_INDICATORS = new Set([
  "RSI", "MACD", "ATR", "ADX", "DMI", "OBV", "AO", "STOCH", "STOCHRSI",
  "CCI", "WPR", "ROC", "PPO", "CMO", "DPO", "RVI", "TRIX", "TSI", "UO",
  "KST", "FT", "CC", "BBW", "HV", "CHV", "AD", "A/D", "CMF", "MFI",
  "EFI", "EOM", "VOL", "NETVOL", "VO", "COT",
]);
const OSCILLATOR_SCALE_ID = "oscillator-scale";

function uniqueAscendingTimes<T extends { time: number }>(candles: T[]): T[] {
  const out: T[] = [];
  for (const c of candles) {
    if (!Number.isFinite(c.time)) continue;
    const prev = out[out.length - 1];
    if (!prev) {
      out.push(c);
      continue;
    }
    if (c.time === prev.time) {
      out[out.length - 1] = c;
      continue;
    }
    if (c.time > prev.time) out.push(c);
  }
  return out;
}

type PriceBar = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
  color?: string;
  wickColor?: string;
  borderColor?: string;
};

function hexAlpha(hex: string, a: number): string {
  const raw = hex.trim().replace("#", "");
  if (raw.length !== 6) return hex;
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  if (![r, g, b].every(Number.isFinite)) return hex;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`;
}

function applyVolumeTint(candles: PriceBar[], up: string, down: string): PriceBar[] {
  const rel = relativeVolumes(candles);
  return candles.map((c, i) => {
    const bull = c.close >= c.open;
    const tint = hexAlpha(bull ? up : down, 0.35 + rel[i] * 0.35);
    return { ...c, color: tint, wickColor: bull ? up : down, borderColor: bull ? up : down };
  });
}

function toPriceSeriesData(
  candles: PriceBar[],
  type: PriceSeriesType,
  colors: { up: string; down: string },
) {
  candles = uniqueAscendingTimes(candles);
  const family = seriesFamily(type);
  if (family === "line" || family === "area" || family === "baseline" || family === "histogram") {
    return candles.map((c) => ({
      time: c.time as Time,
      value: c.close,
      color: type === "columns" ? (c.close >= c.open ? colors.up : colors.down) : undefined,
    }));
  }
  const painted = type === "volume_candles" ? applyVolumeTint(candles, colors.up, colors.down) : candles;
  return painted.map((c) => {
    const bar: CandlestickData<Time> = {
      time: c.time as Time,
      open: c.open,
      high: c.high,
      low: c.low,
      close: c.close,
    };
    if (c.color) {
      bar.color = c.color;
      bar.wickColor = c.wickColor ?? c.color;
      bar.borderColor = c.borderColor ?? c.color;
    }
    return bar;
  });
}

function toGoldPriceSeriesData(
  candles: PriceBar[],
  type: PriceSeriesType,
  colors: { up: string; down: string },
  goldBarOn: boolean,
) {
  return toPriceSeriesData(applyHardcodedGoldBar(candles, goldBarOn), type, colors);
}

function toPriceSeriesUpdate(
  bar: { time: number; open: number; high: number; low: number; close: number },
  type: PriceSeriesType,
) {
  const family = seriesFamily(type);
  if (family === "line" || family === "area" || family === "baseline" || family === "histogram") {
    return { time: bar.time as Time, value: bar.close };
  }
  return {
    time: bar.time as Time,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
  };
}

export const LightweightCandles = memo(function LightweightCandles({
  data,
  symbol = "UNKNOWN",
  profileId,
  height = MARKET_CHART_DESKTOP_CANDLE_HEIGHT,
  isExpanded = false,
  fillParent = false,
  timeframe = "1h",
  theme: customTheme,
  userTier = "BRONZE",
  takeSnapshotRef,
  activeIndicators = [],
  showMineIndicator = false,
  mineIndicatorName = "",
  ichimokuSettings = {
    conversionPeriods: 9,
    basePeriods: 26,
    laggingSpan2Periods: 52,
    displacement: 26
  },
  embedMode = false,
  useDedicatedPatternPanel = false,
  /** Publish drawing controls to the Pattern Scanner column toolbox (Charts tab). */
  publishDrawingSession = false,
  hideChartToolbar = false,
  hideAppearanceToggle = false,
  hidePatternOverlays = false,
  /** Market Replay: chart is driven only by parent-sliced history (no live quotes). */
  replayMode = false,
  priceSeriesType,
  onPriceSeriesTypeChange,
  onExpandToggle,
  visualPaint: visualPaintProp,
}: {
  data?: Candle[];
  symbol?: string;
  profileId: string;
  height?: number;
  isExpanded?: boolean;
  /** Fill the parent flex box (phone stacked full-viewport panels). */
  fillParent?: boolean;
  timeframe?: string;
  theme?: any;
  userTier?: string;
  takeSnapshotRef?: React.MutableRefObject<(() => string | null) | null>;
  activeIndicators?: string[];
  showMineIndicator?: boolean;
  mineIndicatorName?: string;
  ichimokuSettings?: {
    conversionPeriods: number;
    basePeriods: number;
    laggingSpan2Periods: number;
    displacement: number;
  };
  blackoutMode?: boolean;
  /** Compact embed: hide HUD chrome for bento mini-charts. */
  embedMode?: boolean;
  /** When true, pattern readout lives in the left sidebar — no floating HUD on the chart. */
  useDedicatedPatternPanel?: boolean;
  /** When true, this chart owns the left-column Drawing Tools panel. */
  publishDrawingSession?: boolean;
  /** Hide the in-plot CROSSHAIR/zoom bar so candles fill the empty-slot box. */
  hideChartToolbar?: boolean;
  /** Parent already renders ChartBackgroundToggle — avoid a second picker. */
  hideAppearanceToggle?: boolean;
  /** Hide forming/pattern HUD (Retail Door keeps the chart visually quiet). */
  hidePatternOverlays?: boolean;
  /**
   * Market Replay isolation: do not fetch live quotes or invent bars.
   * Parent must pass look-ahead-safe `data` (candles[0..current] only).
   */
  replayMode?: boolean;
  /** Price series style. When omitted, the chart remembers the last style in this browser. */
  priceSeriesType?: PriceSeriesType;
  onPriceSeriesTypeChange?: (type: PriceSeriesType) => void;
  /** Full-window expand for this slot — not zoom-reset. */
  onExpandToggle?: () => void;
  /** Desk color-chart overrides (charts, candles, indicators). */
  visualPaint?: DeskVisualPaint;
}) {
  const deskAppearance = useOptionalDeskAppearance();
  const visualPaint = visualPaintProp ?? deskAppearance?.visualPaint;
  const hidePatternChrome = embedMode || useDedicatedPatternPanel || hidePatternOverlays;
  const hidePatternOverlaysRef = useRef(hidePatternOverlays);
  hidePatternOverlaysRef.current = hidePatternOverlays;

  const [goldBarOn, setGoldBarOn] = useState(true);
  const goldBarOnRef = useRef(true);
  useEffect(() => {
    setGoldBarOn(readGoldBarEnabled());
    return subscribeGoldBarEnabled((on) => {
      goldBarOnRef.current = on;
      setGoldBarOn(on);
    });
  }, []);
  goldBarOnRef.current = goldBarOn;
  const [storedSeriesStyle, setStoredSeriesStyle] = useChartSeriesStyle();
  const seriesStyle = priceSeriesType ?? storedSeriesStyle;
  const setSeriesStyle = onPriceSeriesTypeChange ?? setStoredSeriesStyle;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const disposedRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const dataSig = !replayMode && Array.isArray(data) && data.length
    ? `${data.length}:${data[0]?.time}:${data[data.length - 1]?.time}`
    : "";
  const candleColorsRef = useRef({ up: "#00E5FF", down: "#FF1493" });
  const layoutRef = useRef({ isExpanded, fillParent });
  layoutRef.current = { isExpanded, fillParent };
  const candleSeriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const [chartReadyKey, setChartReadyKey] = useState(0);
  const [liveChartApi, setLiveChartApi] = useState<IChartApi | null>(null);
  const [liveCandleSeries, setLiveCandleSeries] = useState<ISeriesApi<SeriesType> | null>(null);
  const barCountRef = useRef(0);
  const [crosshairEnabled, setCrosshairEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [patternScan, setPatternScan] = useState<PatternScanResult | null>(null);
  const [dismissedPatternKeys, setDismissedPatternKeys] = useState<Set<string>>(() => new Set());
  const dismissedPatternKeysRef = useRef<Set<string>>(new Set());
  dismissedPatternKeysRef.current = dismissedPatternKeys;
  const patternOverlaySeriesRef = useRef<ISeriesApi<SeriesType>[]>([]);
  const scanCandlesRef = useRef<Candle[] | null>(null);
  const [scanCandles, setScanCandles] = useState<Candle[] | null>(null);
  const [formingBrief, setFormingBrief] = useState<FormingStructureBrief | null>(null);
  const [narrowViewport, setNarrowViewport] = useState(() => isNarrowChartViewport());
  const [shortViewport, setShortViewport] = useState(() => isShortChartViewport());
  const [hideAxisHints, setHideAxisHints] = useState(() => hideDesktopAxisHints());
  const [showPatternHud, setShowPatternHud] = useState(() =>
    readOverlayOpen(PATTERN_HUD_OPEN_KEY, defaultChartOverlayOpen(isNarrowChartViewport())),
  );
  const [showFormingWatch, setShowFormingWatch] = useState(() =>
    readOverlayOpen(FORMING_WATCH_OPEN_KEY, defaultChartOverlayOpen(isNarrowChartViewport())),
  );
  const visiblePatternScan = useMemo(() => {
    if (!patternScan) return null;
    if (dismissedPatternKeys.size === 0) return patternScan;
    return {
      ...patternScan,
      patterns: filterDismissedChartPatterns(patternScan.patterns, dismissedPatternKeys),
    };
  }, [patternScan, dismissedPatternKeys]);
  const dismissChartPattern = (key: string) => {
    setDismissedPatternKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const narrowMq = window.matchMedia(NARROW_CHART_MQ);
    const shortMq = window.matchMedia(SHORT_CHART_MQ);
    const apply = () => {
      setNarrowViewport(isNarrowChartViewport());
      setShortViewport(isShortChartViewport());
      setHideAxisHints(hideDesktopAxisHints());
    };
    apply();
    narrowMq.addEventListener("change", apply);
    shortMq.addEventListener("change", apply);
    window.addEventListener("orientationchange", apply);
    window.addEventListener("resize", apply);
    return () => {
      narrowMq.removeEventListener("change", apply);
      shortMq.removeEventListener("change", apply);
      window.removeEventListener("orientationchange", apply);
      window.removeEventListener("resize", apply);
    };
  }, []);
  const visible = useVisibilityPause();
  const sym = useMemo(() => (symbol || "UNKNOWN").toUpperCase(), [symbol]);

  useEffect(() => {
    setDismissedPatternKeys(new Set());
    dismissedPatternKeysRef.current = new Set();
  }, [sym, timeframe]);
  const registerDrawingSession = useRegisterChartDrawingSession();

  // Drawings attach on the candle series (engine only — toolbar lives under Pattern Scanner).
  const drawings = useChartDrawings({
    chartRef,
    seriesRef: candleSeriesRef,
    symbol: sym,
    timeframe,
    enabled: !embedMode,
    chartReadyKey,
  });

  useEffect(() => {
    if (!publishDrawingSession || embedMode || !registerDrawingSession) return;
    return registerDrawingSession({
      symbol: sym,
      timeframe,
      activeTool: drawings.activeTool,
      setActiveTool: drawings.setActiveTool,
      drawColor: drawings.drawColor,
      setDrawColor: drawings.setDrawColor,
      hint: drawings.hint,
      canUndo: drawings.canUndo,
      undo: drawings.undo,
      clearAll: drawings.clearAll,
      annotationText: drawings.annotationText,
      setAnnotationText: drawings.setAnnotationText,
      annotationGlyph: drawings.annotationGlyph,
      setAnnotationGlyph: drawings.setAnnotationGlyph,
    });
  }, [
    publishDrawingSession,
    embedMode,
    registerDrawingSession,
    sym,
    timeframe,
    drawings.activeTool,
    drawings.drawColor,
    drawings.hint,
    drawings.canUndo,
    drawings.annotationText,
    drawings.annotationGlyph,
    drawings.setActiveTool,
    drawings.setDrawColor,
    drawings.undo,
    drawings.clearAll,
    drawings.setAnnotationText,
    drawings.setAnnotationGlyph,
  ]);

  const marketBarsRef = useRef<OhlcBar[]>([]);
  useEffect(() => {
    drawings.setMarketBars(marketBarsRef.current);
    if (showsVolumeOverlay(seriesStyle) && marketBarsRef.current.length) {
      const mode = seriesStyle === "tpo" ? "tpo" : seriesStyle === "volume_footprint" ? "footprint" : "profile";
      drawings.setVolumeOverlay(volumeAtPrice(marketBarsRef.current), mode);
    }
  }, [chartReadyKey, drawings.setMarketBars, drawings.setVolumeOverlay, seriesStyle]);

  const normalizedProfileId = (profileId || "").toLowerCase();
  const safeProfileId = normalizedProfileId in themeProfiles ? (normalizedProfileId as ThemeProfileId) : "calm_focus";
  const profile = useMemo(() => themeProfiles[safeProfileId] || themeProfiles.calm_focus, [safeProfileId]);
  const defaultTheme = useMemo(() => lightweightThemeAdapter(profile), [profile]);

  // Load globally selected chart theme from localStorage if no customTheme is explicitly provided
  const savedTheme = useMemo(() => {
    try {
      const savedKey = localStorage.getItem('clearpath_selected_chart_theme_key');
      if (savedKey && savedKey in chartThemes) {
        return chartThemes[savedKey as keyof typeof chartThemes];
      }
    } catch (e) {
      console.warn(e);
    }
    return null;
  }, [customTheme]);

  // Accessibility / Neuro-adaptive profiles specify their own custom contrast, borders and colors.
  // We should prioritize the active profile's specialized styling instead of let a generic saved custom theme override it.
  // When returning to 'calm_focus', we restore the user's custom-selected chart theme safely.
  const activeCustomTheme = (safeProfileId === "calm_focus") ? (customTheme || savedTheme) : null;
  const [backgroundMode] = useChartBackgroundMode();
  const [appearanceId] = useChartAppearance();
  const appearance = useMemo(() => chartAppearancePaint(appearanceId), [appearanceId]);
  const colorPref = useChartColorPreference();
  const profileOwnsLook = safeProfileId !== "calm_focus";
  const useCeoDaily = colorPref.ceoDaily && !profileOwnsLook;
  const paint = useMemo(() => {
    const fallback = {
      background: appearance.background,
      text: appearance.text,
      grid: appearance.grid,
    };
    const chosenBg = useCeoDaily
      ? colorPref.backgroundHex || CEO_DAILY_TRADING_COLORS.chartBackground
      : colorPref.backgroundHex;
    // Appearance owns glare-safe bg/grid/text. Custom hex / CEO daily still win
    // when set (the Colors box). Picking an appearance theme clears those prefs
    // so White / Mid gray / Light gray / Charcoal always take effect.
    // Desk visualPaint may still tint candle inks — not the chart background.
    const base = chartBackgroundColors(backgroundMode, fallback, chosenBg);
    const themeCandleUp = activeCustomTheme
      ? (activeCustomTheme.upColor || activeCustomTheme.candleUp || appearance.candleUp)
      : appearance.candleUp;
    const themeCandleDown = activeCustomTheme
      ? (activeCustomTheme.downColor || activeCustomTheme.candleDown || appearance.candleDown)
      : appearance.candleDown;
    if (useCeoDaily || colorPref.backgroundHex) {
      const background = base.background;
      return {
        background,
        text: useCeoDaily
          ? isLightChartBackground(background)
            ? CEO_DAILY_TRADING_COLORS.secondaryBackground
            : CEO_DAILY_TRADING_COLORS.priceLabels
          : base.text,
        grid: useCeoDaily ? CEO_DAILY_TRADING_COLORS.chartGrid : base.grid,
        frame: useCeoDaily ? CEO_DAILY_TRADING_COLORS.secondaryBackground : undefined,
        candleUp: themeCandleUp,
        candleDown: themeCandleDown,
        volumeUp: appearance.volumeUp,
        volumeDown: appearance.volumeDown,
      };
    }
    return {
      background: base.background,
      text: base.text,
      grid: base.grid,
      frame: undefined as string | undefined,
      candleUp: visualPaint?.candleUp || themeCandleUp,
      candleDown: visualPaint?.candleDown || themeCandleDown,
      volumeUp: appearance.volumeUp,
      volumeDown: appearance.volumeDown,
    };
  }, [backgroundMode, appearance, activeCustomTheme, useCeoDaily, visualPaint, colorPref.backgroundHex]);

  // Use custom theme if provided, otherwise fallback to profile-based theme
  const theme = useMemo(() => {
    return activeCustomTheme || {
      layout: {
        background: { bottomColor: defaultTheme.layout.background.bottomColor },
        textColor: defaultTheme.layout.textColor
      },
      grid: defaultTheme.grid,
      candleSeries: {
        upColor: defaultTheme.candleSeries.upColor,
        downColor: defaultTheme.candleSeries.downColor,
        wickUpColor: defaultTheme.candleSeries.wickUpColor,
        wickDownColor: defaultTheme.candleSeries.wickDownColor,
        borderUpColor: defaultTheme.candleSeries.borderUpColor,
        borderDownColor: defaultTheme.candleSeries.borderDownColor,
      }
    };
  }, [activeCustomTheme, defaultTheme]);

  useEffect(() => {
    if (!visible) return;
    if (!containerRef.current) return;

    let active = true;
    disposedRef.current = false;

    const initialWidth = containerRef.current.clientWidth || 500;
    const initialHeight = containerRef.current.clientHeight || height || 450;

    const chart = createChart(containerRef.current, {
      // Library ResizeObserver fills the flex parent. Explicit width/height
      // are fallbacks only if that observer is missing.
      autoSize: true,
      width: initialWidth,
      height: initialHeight,
      layout: {
        background: {
          type: ColorType.Solid,
          color: paint.background,
        },
        textColor: paint.text,
        fontFamily: '"IBM Plex Mono", ui-monospace, "SF Mono", Consolas, monospace',
        fontSize: 13,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: paint.grid },
        horzLines: { color: paint.grid },
      },
      crosshair: {
        ...defaultTheme.crosshair,
        mode: crosshairEnabled ? CrosshairMode.Normal : CrosshairMode.Hidden,
      },
      rightPriceScale: {
        ...defaultTheme.rightPriceScale,
        ...CHART_PRICE_SCALE_GESTURE,
        borderColor: paint.grid,
      },
      timeScale: {
        ...defaultTheme.timeScale,
        ...CHART_TIME_SCALE_GESTURE,
        borderColor: paint.grid,
      },
      // Phone stacked charts keep vertTouchDrag off so a vertical swipe can
      // snap to the next full-screen slot. Expanded / desktop / tablet keep
      // vertical pan. Time stretch = drag the bottom axis; price lift/squish =
      // drag the right axis (or the axis buttons / Shift+wheel).
      handleScroll: chartHandleScroll(Boolean(layoutRef.current.isExpanded || !layoutRef.current.fillParent)),
      handleScale: CHART_HANDLE_SCALE,
    });

    chartRef.current = chart;
    candleSeriesRef.current = null;

    // Keep the candle series in the top ~70% of the chart ONLY when an oscillator
    // sub-pane is actually shown. With no oscillator active, candles use the full
    // height so they don't get crushed into a detached ribbon.
    const hasOscillator = activeIndicators.some((i) => OSCILLATOR_INDICATORS.has(i));
    series_priceScaleMargins(chart, hasOscillator);

    if (takeSnapshotRef) {
      takeSnapshotRef.current = () => {
        try {
          const snapshotCanvas = chart.takeScreenshot();
          if (snapshotCanvas) {
            return snapshotCanvas.toDataURL("image/png");
          }
        } catch (e) {
          console.error("Take screenshot failed", e);
        }
        return null;
      };
    }

    // Candle inks: CEO daily → desk paint / saved theme / appearance.
    // Gold-bar / up-down signal logic is unchanged.
    const rawCandleColors = useCeoDaily
      ? {
          upColor: CEO_DAILY_TRADING_COLORS.bullishCandle,
          downColor: CEO_DAILY_TRADING_COLORS.bearishCandle,
          wickUpColor: CEO_DAILY_TRADING_COLORS.bullishWick,
          wickDownColor: CEO_DAILY_TRADING_COLORS.bearishWick,
          borderUpColor: CEO_DAILY_TRADING_COLORS.bullishCandle,
          borderDownColor: CEO_DAILY_TRADING_COLORS.bearishCandle,
        }
      : activeCustomTheme
        ? {
            upColor: visualPaint?.candleUp || (activeCustomTheme.upColor || activeCustomTheme.candleUp || paint.candleUp),
            downColor: visualPaint?.candleDown || (activeCustomTheme.downColor || activeCustomTheme.candleDown || paint.candleDown),
            wickUpColor: visualPaint?.candleUp || (activeCustomTheme.wickUpColor || activeCustomTheme.wickUp || activeCustomTheme.upColor || activeCustomTheme.candleUp || paint.candleUp),
            wickDownColor: visualPaint?.candleDown || (activeCustomTheme.wickDownColor || activeCustomTheme.wickDown || activeCustomTheme.downColor || activeCustomTheme.candleDown || paint.candleDown),
            borderUpColor: visualPaint?.candleUp || (activeCustomTheme.borderUpColor || activeCustomTheme.borderUp || activeCustomTheme.upColor || activeCustomTheme.candleUp || paint.candleUp),
            borderDownColor: visualPaint?.candleDown || (activeCustomTheme.borderDownColor || activeCustomTheme.borderDown || activeCustomTheme.downColor || activeCustomTheme.candleDown || paint.candleDown),
          }
        : {
            upColor: visualPaint?.candleUp || paint.candleUp,
            downColor: visualPaint?.candleDown || paint.candleDown,
            wickUpColor: visualPaint?.candleUp || paint.candleUp,
            wickDownColor: visualPaint?.candleDown || paint.candleDown,
            borderUpColor: visualPaint?.candleUp || paint.candleUp,
            borderDownColor: visualPaint?.candleDown || paint.candleDown,
          };
    // CEO daily colors keep a brighter wick than the body.
    const vividCandles = useCeoDaily
      ? { ...rawCandleColors, borderVisible: false as const }
      : cleanCandleSeriesOptions(rawCandleColors, activeCustomTheme ? 1.05 : 0);
    candleColorsRef.current = { up: vividCandles.upColor, down: vividCandles.downColor };

    const series = addStyledPriceSeries(chart, seriesStyle, vividCandles);
    candleSeriesRef.current = series;
    setLiveChartApi(chart);
    setLiveCandleSeries(series);
    setChartReadyKey((k) => k + 1);

    /**
     * Adds a line series to its own dedicated oscillator price scale, pinned to
     * the bottom 25% of the chart. This is what stops RSI/MACD/etc. from
     * flattening the candles.
     */
    const addOscillatorSeries = (opts: {
      color: string;
      lineWidth: any;
      title: string;
      lineStyle?: any;
      lineType?: LineType;
    }) => {
      const s = chart.addSeries(LineSeries, {
        color: opts.color,
        lineWidth: opts.lineWidth,
        title: opts.title,
        lineStyle: opts.lineStyle,
        lineType: opts.lineType,
        priceScaleId: OSCILLATOR_SCALE_ID,
      });
      chart.priceScale(OSCILLATOR_SCALE_ID).applyOptions({
        scaleMargins: { top: 0.78, bottom: 0 },
        borderVisible: false,
      });
      return s;
    };

    const stepSeconds = timeframeStepSeconds(timeframe);

    let displayData: Candle[] = [];
    let lastCandle: Candle | null = null;
    let interval: any;

    async function load() {
      try {
        if (!active) return;
        // Clear any error left over from a previous load (e.g. a transient
        // rate-limit) so a stale overlay never covers freshly loaded candles.
        setError(null);
        setIsLoading(true);

        const allowedLimit = getCandleLimit(userTier);

        const incoming = dataRef.current;
        // Parent-fed desks (Institutional) mount with `data={[]}` before history
        // arrives. An empty array is "not ready", not a terminal miss — fetch
        // via the shared cache so ticks/indicators/vision still start. Later
        // parent candles update in place through the live setData effect.
        const parentHasBars = Array.isArray(incoming) && incoming.length > 0;
        if (parentHasBars) {
          if (!active || disposedRef.current) return;
          displayData = incoming;
        } else {
          let fetched: Candle[] | null = null;
          let lastFetchError: string | null = null;

          try {
            fetched = await fetchTieredHistoricalData(sym, timeframe, userTier);
          } catch (err: any) {
            lastFetchError = err?.message || String(err);
            console.warn("Primary fetch failed for", sym, err);
            // On rate limit, do NOT burn a second credit path via ChartFeedAdapter.
            const msg = String(lastFetchError).toLowerCase();
            if (msg.includes("429") || msg.includes("rate limit") || msg.includes("rate limited")) {
              setError(`Rate limited — charts paused briefly. (${lastFetchError})`);
              setIsLoading(false);
              return;
            }
          }

          if ((!fetched || fetched.length === 0) && active) {
            const primaryWasRateLimited = String(lastFetchError || "")
              .toLowerCase()
              .match(/429|rate limit/);
            if (!primaryWasRateLimited) {
              try {
                fetched = await ChartFeedAdapter.getCandles(sym, timeframe);
              } catch (adapterErr: any) {
                console.error(adapterErr);
                lastFetchError = lastFetchError || adapterErr?.message || String(adapterErr);
              }
            }
          }

          if (!active) return;

          if (fetched && fetched.length > 0) {
            displayData = fetched;
          } else {
            const hint = lastFetchError?.includes("API Key not configured")
              ? " Set TWELVEDATA_API_KEY in .env and restart the server."
              : "";
            setError(
              lastFetchError
                ? `No historical data available for this timeframe. (${lastFetchError})${hint}`
                : "No historical data available for this timeframe."
            );
            setIsLoading(false);
            return;
          }
        }

        if (!active) return;

        // SLICE DATA BOUND TO THE SUBSCRIPTION LEVEL RESTRICTIONS (Up to 40k)
        const tierOptimizedData = uniqueAscendingTimes(trimTrailingStagnantBars(displayData.slice(-allowedLimit)));

        let chartCandles = tierOptimizedData as CandlestickData<Time>[];
        if (getActiveRirProgram()) {
          const rirExec = executeActiveRirOnCandles(tierOptimizedData);
          if (rirExec) {
            chartCandles = applyRirColorsToCandles(tierOptimizedData, rirExec) as CandlestickData<Time>[];
          }
        }

        const rawBars = chartCandles as PriceBar[];
        const plotBars = transformOhlc(rawBars, seriesStyle);
        series.setData(toGoldPriceSeriesData(plotBars, seriesStyle, {
          up: vividCandles.upColor,
          down: vividCandles.downColor,
        }, goldBarOnRef.current) as any);
        drawings.setMarketBars(rawBars as OhlcBar[]);
        marketBarsRef.current = rawBars as OhlcBar[];
        if (showsVolumeOverlay(seriesStyle)) {
          const mode = seriesStyle === "tpo" ? "tpo" : seriesStyle === "volume_footprint" ? "footprint" : "profile";
          drawings.setVolumeOverlay(volumeAtPrice(rawBars as OhlcBar[]), mode);
        } else {
          drawings.setVolumeOverlay([], null);
        }
        if (seriesStyle === "hlc_area") {
          const hi = chart.addSeries(LineSeries, {
            color: hexAlpha(vividCandles.upColor, 0.55),
            lineWidth: 1,
            title: "High",
            priceLineVisible: false,
            lastValueVisible: false,
          });
          const lo = chart.addSeries(LineSeries, {
            color: hexAlpha(vividCandles.downColor, 0.55),
            lineWidth: 1,
            title: "Low",
            priceLineVisible: false,
            lastValueVisible: false,
          });
          hi.setData(plotBars.map((c) => ({ time: c.time as Time, value: c.high })));
          lo.setData(plotBars.map((c) => ({ time: c.time as Time, value: c.low })));
        }

        if (hidePatternOverlaysRef.current) {
          cancelChartVision(sym, timeframe);
          scanCandlesRef.current = null;
          setScanCandles(null);
          setPatternScan(null);
          setFormingBrief(null);
        } else {
          scheduleChartVisionImmediate(
            { candles: tierOptimizedData, symbol: sym, timeframe },
            (output) => {
              if (!active) return;
              scanCandlesRef.current = tierOptimizedData;
              setScanCandles(tierOptimizedData);
              setPatternScan(output.scan);
              setFormingBrief(output.forming);
            },
          );
        }

        chart.timeScale().applyOptions({
          ...CHART_TIME_SCALE_GESTURE,
          barSpacing: tierOptimizedData.length > 800 ? 6 : 8,
        });

        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        const visibleBars = embedMode ? 72 : isMobile ? 96 : 160;
        const totalBars = tierOptimizedData.length;
        if (totalBars > 0) {
          const from = Math.max(0, totalBars - Math.min(visibleBars, totalBars));
          chart.timeScale().setVisibleLogicalRange({ from, to: totalBars });
        }

        barCountRef.current = tierOptimizedData.length;
        const isMobileViewport =
          typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
        focusRecentBars(
          chart.timeScale(),
          tierOptimizedData.length,
          visibleBarTarget(isMobileViewport, isExpanded),
        );

        lastCandle = tierOptimizedData[tierOptimizedData.length - 1];

        const COLOR_MAP: Record<string, string> = {
          "SMA": visualPaint?.indicator || "#00FFFF",
          "EMA": visualPaint?.indicator || "#FF6D00",
          "RSI": visualPaint?.indicator || "#00FF66",
          "BB": visualPaint?.indicator || "#9D00FF",
          "ADX": visualPaint?.indicator || "#00F5FF",
          "ATR": visualPaint?.indicator || "#FF4500",
          "AO": visualPaint?.indicator || "#4169FF",
          "MACD": visualPaint?.indicator || "#FF00C8",
          "COT": "#00FF66",
        };

        let cotPack: Awaited<ReturnType<typeof fetchCotReportsForChart>> | null = null;
        if (activeIndicators.includes("COT")) {
          cotPack = await fetchCotReportsForChart(sym);
          // The chart may have been removed while COT was in flight.
          if (!active || disposedRef.current) return;
        }

        if (activeIndicators && activeIndicators.length > 0) {
          activeIndicators.forEach((indAbbr) => {
            const color = COLOR_MAP[indAbbr] || "#00FFFF"; // premium non-magenta cyan fallback
            try {
              // ---- PRICE-SCALE OVERLAYS (stay on the candle axis) ----
              if (indAbbr === "SMA") {
                const lineData = IndicatorEngine.calculate("SMA", tierOptimizedData, { period: 20 });
                const smaLine = chart.addSeries(LineSeries, {
                  color: "#00FFFF",
                  lineWidth: 2,
                  title: "SMA (20)",
                });
                smaLine.setData(lineData as any[]);
              }
              else if (indAbbr === "EMA") {
                const lineData = IndicatorEngine.calculate("EMA", tierOptimizedData, { period: 50 });
                const emaLine = chart.addSeries(LineSeries, {
                  color: "#FF6D00",
                  lineWidth: 2,
                  title: "EMA (50)",
                });
                emaLine.setData(lineData as any[]);
              }
              else if (indAbbr === "BB") {
                const bbData = IndicatorEngine.calculate("BB", tierOptimizedData, { period: 20, multiplier: 2 });
                const basisData = bbData.map((d: any) => ({ time: d.time as Time, value: d.basis }));
                const upperData = bbData.map((d: any) => ({ time: d.time as Time, value: d.upper }));
                const lowerData = bbData.map((d: any) => ({ time: d.time as Time, value: d.lower }));

                const mLine = chart.addSeries(LineSeries, { color: "#9D00FF", lineWidth: 1, title: "BB basis" });
                const uLine = chart.addSeries(LineSeries, { color: "#00FF66", lineWidth: 2, title: "BB upper" });
                const lLine = chart.addSeries(LineSeries, { color: "#FF1744", lineWidth: 2, title: "BB lower" });

                mLine.setData(basisData);
                uLine.setData(upperData);
                lLine.setData(lowerData);
              }
              else if (indAbbr === "ICHIMOKU") {
                const ichiData = IndicatorEngine.calculate("ICHIMOKU", tierOptimizedData, ichimokuSettings);
                const linePts = (key: "tenkan" | "kijun" | "spanA" | "spanB" | "chikou") =>
                  ichiData
                    .filter((d: any) => d[key] != null && Number.isFinite(d[key]))
                    .map((d: any) => ({ time: d.time as Time, value: d[key] as number }));

                const convLine = chart.addSeries(LineSeries, { color: "#2979FF", lineWidth: 2, title: "Conversion (Tenkan)" });
                convLine.setData(linePts("tenkan"));

                const bsLine = chart.addSeries(LineSeries, { color: "#FF1744", lineWidth: 2, title: "Base (Kijun)" });
                bsLine.setData(linePts("kijun"));

                const lagLine = chart.addSeries(LineSeries, { color: "#00FF66", lineWidth: 1, title: "Lagging (Chikou)" });
                lagLine.setData(linePts("chikou"));

                const spanALine = chart.addSeries(LineSeries, { color: "#00FFB3", lineWidth: 1, lineStyle: LineStyle.Dashed, title: "Span A" });
                spanALine.setData(linePts("spanA"));

                const spanBLine = chart.addSeries(LineSeries, { color: "#FF4D6D", lineWidth: 1, lineStyle: LineStyle.Dashed, title: "Span B" });
                spanBLine.setData(linePts("spanB"));

                const bullCloudData = ichiData.map((d: any) => {
                  if (d.spanA == null || d.spanB == null) return { time: d.time as Time, value: null };
                  const val = d.spanA >= d.spanB ? d.spanA : null;
                  return { time: d.time as Time, value: val };
                }).filter((d: any) => d.value !== null);

                const bearCloudData = ichiData.map((d: any) => {
                  if (d.spanA == null || d.spanB == null) return { time: d.time as Time, value: null };
                  const val = d.spanA < d.spanB ? d.spanB : null;
                  return { time: d.time as Time, value: val };
                }).filter((d: any) => d.value !== null);

                if (bullCloudData.length > 0) {
                  const bullCloud = chart.addSeries(AreaSeries, {
                    topColor: "rgba(0, 255, 0, 0.25)",
                    bottomColor: "rgba(0, 255, 0, 0.0)",
                    lineColor: "rgba(0, 255, 0, 0.15)",
                    lineWidth: 1,
                  });
                  bullCloud.setData(bullCloudData as any[]);
                }

                if (bearCloudData.length > 0) {
                  const bearCloud = chart.addSeries(AreaSeries, {
                    topColor: "rgba(255, 0, 0, 0.25)",
                    bottomColor: "rgba(255, 0, 0, 0.0)",
                    lineColor: "rgba(255, 0, 0, 0.15)",
                    lineWidth: 1,
                  });
                  bearCloud.setData(bearCloudData as any[]);
                }
              }
              else if (indAbbr === "VWAP") {
                const vwapData = IndicatorEngine.calculate("VWAP", tierOptimizedData);
                const vwapLine = chart.addSeries(LineSeries, {
                  color: "#FF1493",
                  lineWidth: 2,
                  title: "VWAP",
                });
                vwapLine.setData(vwapData as any[]);
              }
              // ---- OSCILLATORS (own separate scale, pinned to bottom) ----
              else if (indAbbr === "RSI") {
                const rsiData = IndicatorEngine.calculate("RSI", tierOptimizedData, { period: 14 });
                const rsiLine = addOscillatorSeries({ color: "#00FF66", lineWidth: 2, title: "RSI (14)" });
                rsiLine.setData(rsiData as any[]);
              }
              else if (indAbbr === "MACD") {
                const macdOutput = IndicatorEngine.calculate("MACD", tierOptimizedData, { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 });
                const macdLineData = macdOutput.map((d: any) => ({ time: d.time as Time, value: d.macd }));
                const signalLineData = macdOutput.map((d: any) => ({ time: d.time as Time, value: d.signal }));

                const mLine = addOscillatorSeries({ color: "#2979FF", lineWidth: 2, title: "MACD Line" });
                const sLine = addOscillatorSeries({ color: "#FF6D00", lineWidth: 2, title: "Smoothed Average" });
                mLine.setData(macdLineData);
                sLine.setData(signalLineData);
              }
              else if (indAbbr === "COT") {
                const cotSeries = calculateCOT(tierOptimizedData, {
                  reports: cotPack?.reports ?? [],
                  hideCurrentWeek: true,
                  nowSec: Date.now() / 1000,
                  barDurationSec: stepSeconds,
                });
                const unavailable = cotSeries.length === 0;
                const commTitle = unavailable
                  ? `COT COMM — ${cotPack?.note || "DATA UNAVAILABLE"}`
                  : "Commercials";
                const largeTitle = unavailable ? "Large Traders — DATA UNAVAILABLE" : "Large Traders";
                const commLine = addOscillatorSeries({
                  color: "#00FF66",
                  lineWidth: 2,
                  title: commTitle,
                  lineType: LineType.WithSteps,
                });
                const largeLine = addOscillatorSeries({
                  color: "#FF1744",
                  lineWidth: 2,
                  title: largeTitle,
                  lineType: LineType.WithSteps,
                });
                commLine.setData(
                  cotSeries
                    .filter((d) => d.commercial != null)
                    .map((d) => ({ time: d.time as Time, value: d.commercial as number })),
                );
                largeLine.setData(
                  cotSeries
                    .filter((d) => d.large != null)
                    .map((d) => ({ time: d.time as Time, value: d.large as number })),
                );
                commLine.createPriceLine({
                  price: 0,
                  color: "#94A3B8",
                  lineWidth: 1,
                  lineStyle: LineStyle.Solid,
                  axisLabelVisible: true,
                  title: unavailable ? (cotPack?.note || "DATA UNAVAILABLE") : "0",
                });
              }
              else if (indAbbr === "ATR") {
                const atrData = IndicatorEngine.calculate("ATR", tierOptimizedData, { period: 14 });
                const atrLine = addOscillatorSeries({ color: "#FF4500", lineWidth: 2, title: "ATR (14)" });
                atrLine.setData(atrData as any[]);
              }
              else if (indAbbr === "OBV") {
                const obvData = IndicatorEngine.calculate("OBV", tierOptimizedData);
                const obvLine = addOscillatorSeries({ color: "#00A8FF", lineWidth: 2, title: "OBV" });
                obvLine.setData(obvData as any[]);
              }
              else if (indAbbr === "ADX" || indAbbr === "DMI") {
                const adxData = IndicatorEngine.calculate(indAbbr, tierOptimizedData, { period: 14 });
                const adxValueData = adxData.map((d: any) => ({ time: d.time as Time, value: d.adx }));
                const plusData = adxData.map((d: any) => ({ time: d.time as Time, value: d.plusDI }));
                const minusData = adxData.map((d: any) => ({ time: d.time as Time, value: d.minusDI }));
                addOscillatorSeries({ color: "#00F5FF", lineWidth: 2, title: "ADX (14)" }).setData(adxValueData);
                if (indAbbr === "DMI") {
                  addOscillatorSeries({ color: "#00FF66", lineWidth: 1, title: "+DI" }).setData(plusData);
                  addOscillatorSeries({ color: "#FF1744", lineWidth: 1, title: "-DI" }).setData(minusData);
                }
              }
              else if (indAbbr === "STOCH" || indAbbr === "STOCHRSI") {
                const st = IndicatorEngine.calculate(indAbbr, tierOptimizedData);
                addOscillatorSeries({ color: "#FF00CC", lineWidth: 2, title: `${indAbbr} %K` }).setData(
                  st.map((d: any) => ({ time: d.time as Time, value: d.k }))
                );
                addOscillatorSeries({ color: "#FFD700", lineWidth: 1, title: `${indAbbr} %D` }).setData(
                  st.map((d: any) => ({ time: d.time as Time, value: d.d }))
                );
              }
              else if (indAbbr === "DC" || indAbbr === "KC") {
                const ch = IndicatorEngine.calculate(indAbbr, tierOptimizedData);
                const midKey = indAbbr === "DC" ? "middle" : "middle";
                chart.addSeries(LineSeries, { color: "#FF1493", lineWidth: 1, title: `${indAbbr} mid` }).setData(
                  ch.map((d: any) => ({ time: d.time as Time, value: d[midKey] }))
                );
                chart.addSeries(LineSeries, { color: "#00FF66", lineWidth: 1, title: `${indAbbr} upper` }).setData(
                  ch.map((d: any) => ({ time: d.time as Time, value: d.upper }))
                );
                chart.addSeries(LineSeries, { color: "#FF1744", lineWidth: 1, title: `${indAbbr} lower` }).setData(
                  ch.map((d: any) => ({ time: d.time as Time, value: d.lower }))
                );
              }
              else if (indAbbr === "SUPERTREND" || indAbbr === "PSAR") {
                const series = IndicatorEngine.calculate(indAbbr, tierOptimizedData);
                chart.addSeries(LineSeries, {
                  color: indAbbr === "PSAR" ? "#FFD700" : "#00FFD1",
                  lineWidth: 2,
                  title: indAbbr,
                }).setData(series.map((d: any) => ({ time: d.time as Time, value: d.value })));
              }
              else if (indAbbr === "PIVOT") {
                const piv = IndicatorEngine.calculate("PIVOT", tierOptimizedData);
                for (const key of ["pp", "r1", "s1"] as const) {
                  chart.addSeries(LineSeries, {
                    color: key === "pp" ? "#FF1493" : key === "r1" ? "#00FF66" : "#FF1744",
                    lineWidth: 1,
                    lineStyle: LineStyle.Dashed,
                    title: key.toUpperCase(),
                  }).setData(piv.map((d: any) => ({ time: d.time as Time, value: d[key] })));
                }
              }
              else if (indAbbr === "PPO" || indAbbr === "RVI" || indAbbr === "KST" || indAbbr === "TSI" || indAbbr === "FT") {
                const multi = IndicatorEngine.calculate(indAbbr, tierOptimizedData);
                const primaryKey = indAbbr === "PPO" ? "ppo" : indAbbr === "RVI" ? "rvi" : indAbbr === "KST" ? "kst" : indAbbr === "TSI" ? "tsi" : "fisher";
                const secondaryKey = indAbbr === "FT" ? "trigger" : "signal";
                addOscillatorSeries({ color, lineWidth: 2, title: indAbbr }).setData(
                  multi.map((d: any) => ({ time: d.time as Time, value: d[primaryKey] }))
                );
                addOscillatorSeries({ color: "#FF6D00", lineWidth: 1, title: `${indAbbr} smoothed average` }).setData(
                  multi.map((d: any) => ({ time: d.time as Time, value: d[secondaryKey] }))
                );
              }
              else {
                // Generic single-line series from IndicatorBank
                const lineData = IndicatorEngine.calculate(indAbbr, tierOptimizedData);
                const points = Array.isArray(lineData)
                  ? lineData
                      .map((d: any) => ({
                        time: d.time as Time,
                        value: typeof d.value === "number" ? d.value : d.adx ?? d.k ?? d.ppo ?? null,
                      }))
                      .filter((d: any) => d.value != null)
                  : [];
                const isOscillator = OSCILLATOR_INDICATORS.has(indAbbr);
                const otherLine = isOscillator
                  ? addOscillatorSeries({ color, lineWidth: 2, title: `${indAbbr} (Live)` })
                  : chart.addSeries(LineSeries, { color, lineWidth: 2, title: `${indAbbr} (Live)` });
                otherLine.setData(points as any[]);
              }
            } catch (err) {
              console.error(`Error loading indicator line for ${indAbbr}`, err);
            }
          });
        }

        // THE RIVER: execute the user's compiled Pine Script bar-by-bar over the
        // REAL candles on this chart and render its actual output — plots,
        // buy/sell shape markers, and signal-colored (gold) candles.
        if (showMineIndicator) {
          try {
            const activeScript = getActiveRiverIndicator();
            if (!activeScript) {
              console.warn("[The River] MINE is on but no compiled indicator is active. Import one in The River workstation.");
            } else {
              const result = runPine(activeScript.source, tierOptimizedData, {
                inputOverrides: activeScript.inputs,
                symbol: sym,
                timeframe,
              });

              const RIVER_PLOT_FALLBACKS = ["#FF1493", "#00F5FF", "#FFD700", "#00FF66", "#FF6D00", "#9D00FF"];
              result.plots.forEach((plot, plotIdx) => {
                const color = plot.color || RIVER_PLOT_FALLBACKS[plotIdx % RIVER_PLOT_FALLBACKS.length];
                const isHistogram = plot.style === "histogram" || plot.style === "columns";
                let plotSeries;
                if (isHistogram) {
                  plotSeries = chart.addSeries(HistogramSeries, {
                    color,
                    title: plot.title,
                    priceScaleId: result.meta.overlay ? "right" : OSCILLATOR_SCALE_ID,
                  });
                } else if (result.meta.overlay) {
                  plotSeries = chart.addSeries(LineSeries, {
                    color,
                    lineWidth: (plot.lineWidth || 2) as any,
                    title: plot.title,
                    lineStyle: plot.style === "circles" || plot.style === "cross" ? LineStyle.Dotted : LineStyle.Solid,
                  });
                } else {
                  // Non-overlay scripts (RSI-like) live on the oscillator sub-scale.
                  plotSeries = addOscillatorSeries({ color, lineWidth: (plot.lineWidth || 2) as any, title: plot.title });
                  series_priceScaleMargins(chart, true);
                }
                // na points become whitespace so warm-up gaps render honestly.
                const plotData = plot.points.map(p =>
                  p.value === null ? { time: p.time as Time } : { time: p.time as Time, value: p.value }
                );
                plotSeries.setData(plotData as any[]);
              });

              if (result.markers.length > 0) {
                const markers: SeriesMarker<Time>[] = result.markers.map(m => ({
                  time: m.time as Time,
                  position: m.position,
                  shape: m.shape,
                  color: m.color,
                  text: m.text,
                }));
                createSeriesMarkers(series, markers);
              }

              // barcolor() repaints the candle. bgcolor() marks the border only.
              if (result.barColors.length > 0 || result.backgrounds.length > 0) {
                const colorByTime = new Map(result.barColors.map(bc => [bc.time, bc.color]));
                const borderByTime = new Map(result.backgrounds.map(bg => [bg.time, bg.color]));
                const riverPainted = tierOptimizedData.map(d => {
                  const c = colorByTime.get(d.time);
                  const border = borderByTime.get(d.time);
                  if (c) {
                    const wick = ceoGoldBarWick(c, colorPref.ceoDaily) || c;
                    return { ...d, time: d.time as Time, color: c, wickColor: wick, borderColor: c } as PriceBar;
                  }
                  if (border) {
                    return { ...d, time: d.time as Time, borderColor: border, wickColor: border } as PriceBar;
                  }
                  return d as PriceBar;
                });
                series.setData(toGoldPriceSeriesData(riverPainted, seriesStyle, {
                  up: vividCandles.upColor,
                  down: vividCandles.downColor,
                }, goldBarOnRef.current) as any);
              }

              result.segments.slice(0, 80).forEach((seg, i) => {
                const left = seg.time1 <= seg.time2 ? seg : { ...seg, time1: seg.time2, value1: seg.value2, time2: seg.time1, value2: seg.value1 };
                if (left.time1 === left.time2) return;
                const segment = chart.addSeries(LineSeries, {
                  color: seg.color,
                  lineWidth: 1,
                  title: `Draw ${i + 1}`,
                  priceScaleId: result.meta.overlay ? "right" : OSCILLATOR_SCALE_ID,
                  lastValueVisible: false,
                  priceLineVisible: false,
                });
                segment.setData([
                  { time: left.time1 as Time, value: left.value1 },
                  { time: left.time2 as Time, value: left.value2 },
                ]);
              });

              result.hlines.forEach(hl => {
                series.createPriceLine({ price: hl.value, color: hl.color, lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: true, title: hl.title });
              });

              result.warnings.forEach(w => console.warn(`[The River] ${activeScript.name}: ${w}`));
            }
          } catch (err) {
            console.error("[The River] Compiled indicator failed on this chart's data:", err);
          }
        }

        // Live tick — align with server quote cache (CACHE_TTL_QUOTE ≈ 5s).
        // Disabled in Market Replay (look-ahead / live mix forbidden).
        const stepSec = timeframeStepSeconds(timeframe);
        let tickDelay = 5000;
        if (stepSec <= 1800) tickDelay = 5000;
        else if (stepSec >= 86400) tickDelay = 10000;

        // Never arm a live tick for a chart whose effect cleanup already ran.
        if (!replayMode && active && !disposedRef.current) {
        interval = setInterval(async () => {
          if (!active || disposedRef.current || !lastCandle) return;

          let livePrice: number | null = null;
          try {
            const quote = await ChartFeedAdapter.getLiveQuote(sym);
            if (quote && typeof quote.price === "number" && quote.price > 0) {
              livePrice = quote.price;
            }
          } catch (err) {
            console.error(`[LightweightCandles] Live quote fetch failed for ${sym}:`, err);
          }

          // No real price available — do nothing this tick. Do NOT fabricate movement.
          if (livePrice === null) return;

          const nowRaw = Math.floor(Date.now() / 1000);
          const currentTime = nowRaw - (nowRaw % stepSeconds);
          const newClose = livePrice;
          const moveFloor = minMeaningfulPriceMove(lastCandle.close);

          // Weekend / closed market: wall-clock keeps ticking, but the quote is
          // stuck at last print. Never invent new flat bars — that barcodes M1–M15
          // and ruins weekend analysis of real session history.
          if (currentTime > lastCandle.time) {
            if (Math.abs(newClose - lastCandle.close) < moveFloor) {
              return;
            }
            // Meaningful gap/move (e.g. Monday open) → open a real new bar.
            const updateObj = {
              time: currentTime,
              open: lastCandle.close,
              high: Math.max(lastCandle.close, newClose),
              low: Math.min(lastCandle.close, newClose),
              close: newClose,
            };
            if (!active || disposedRef.current) return;
            if (!isBrickTransform(seriesStyle)) {
              try {
                series.update(toPriceSeriesUpdate(updateObj, seriesStyle) as any);
              } catch (err) {
                if (isChartDisposedError(err)) return;
                throw err;
              }
            }
            lastCandle = { ...updateObj, time: currentTime };
            return;
          }

          // Same bucket as the last real bar — update in place only.
          const newHigh = Math.max(lastCandle.high, newClose);
          const newLow = Math.min(lastCandle.low, newClose);
          if (
            newClose === lastCandle.close &&
            newHigh === lastCandle.high &&
            newLow === lastCandle.low
          ) {
            return;
          }

          if (!active || disposedRef.current) return;

          const updateObj = {
            time: lastCandle.time,
            open: lastCandle.open,
            high: newHigh,
            low: newLow,
            close: newClose,
          };

          try {
            series.update(toPriceSeriesUpdate(updateObj, seriesStyle) as any);
          } catch (err) {
            if (isChartDisposedError(err)) return;
            throw err;
          }
          lastCandle = { ...updateObj, time: lastCandle.time };
        }, tickDelay);
        } // end !replayMode live ticks

        if (active) setIsLoading(false);
      } catch (err) {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn("[LightweightCandles load error]", err);
        setError(msg || "Chart failed to load.");
        setIsLoading(false);
      }
    }

    load().catch(err => {
      console.warn("[LightweightCandles load promise catch]", err);
      if (active) {
        setError(err instanceof Error ? err.message : String(err));
        setIsLoading(false);
      }
    });

    const resizeObserver = new ResizeObserver((entries) => {
      if (!active || disposedRef.current || !entries || entries.length === 0) return;
      try {
        if (!chart.autoSizeActive()) {
          const { width, height: rectHeight } = entries[0].contentRect;
          const next = nextChartPixelSize(width, rectHeight);
          if (next) chart.applyOptions(next);
        }
        const range = chart.timeScale().getVisibleLogicalRange();
        if (isEmptyVisibleRange(range) && barCountRef.current > 0) {
          const isMobileViewport =
            typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
          focusRecentBars(
            chart.timeScale(),
            barCountRef.current,
            visibleBarTarget(isMobileViewport, layoutRef.current.isExpanded),
          );
        }
      } catch (err) {
        if (isChartDisposedError(err)) return;
        console.warn("[LightweightCandles] resize skipped", err);
      }
    });

    resizeObserver.observe(containerRef.current);

    const detachTouchPrice = attachTouchPriceScale(
      containerRef.current,
      () => (active && !disposedRef.current ? chart : null),
    );

    const detachShiftWheel = attachShiftWheelPriceScale(
      containerRef.current,
      () => (active && !disposedRef.current ? chart : null),
    );

    return () => {
      active = false;
      disposedRef.current = true;
      detachShiftWheel();
      detachTouchPrice();
      chartRef.current = null;
      candleSeriesRef.current = null;
      setLiveChartApi(null);
      setLiveCandleSeries(null);
      patternOverlaySeriesRef.current = [];
      barCountRef.current = 0;
      cancelChartVision(sym, timeframe);
      if (takeSnapshotRef) {
        takeSnapshotRef.current = null;
      }
      if (interval) clearInterval(interval);
      resizeObserver.disconnect();
      try {
        chart.remove();
      } catch (err) {
        if (!isChartDisposedError(err)) {
          console.warn("[LightweightCandles] chart.remove skipped", err);
        }
      }
    };
  // NOTE: `data` is read via dataRef so parent array identity (quotes/search
  // re-renders) cannot remount the chart. `error` is also omitted — re-running
  // the effect on error changes caused a chart-rebuild/refetch loop.
  }, [replayMode, profile, theme, activeCustomTheme, defaultTheme, timeframe, sym, userTier, takeSnapshotRef, visible, activeIndicators.join(","), showMineIndicator, mineIndicatorName, JSON.stringify(ichimokuSettings), seriesStyle, JSON.stringify(visualPaint ?? null), colorPref.ceoDaily]);

  // Live parent candles: update series in place — never remount the chart.
  useEffect(() => {
    if (replayMode) return;
    if (disposedRef.current) return;
    const incoming = dataRef.current;
    const series = candleSeriesRef.current;
    const chart = chartRef.current;
    if (!series || !chart || !Array.isArray(incoming) || incoming.length === 0) return;
    try {
      const rawBars = uniqueAscendingTimes(trimTrailingStagnantBars(incoming)) as PriceBar[];
      const plotBars = transformOhlc(rawBars, seriesStyle);
      series.setData(toGoldPriceSeriesData(plotBars, seriesStyle, candleColorsRef.current, goldBarOnRef.current) as any);
      barCountRef.current = rawBars.length;
      setError(null);
      const range = chart.timeScale().getVisibleLogicalRange();
      if (isEmptyVisibleRange(range)) {
        const isMobileViewport =
          typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
        focusRecentBars(
          chart.timeScale(),
          rawBars.length,
          visibleBarTarget(isMobileViewport, isExpanded),
        );
      }
    } catch (err) {
      if (isChartDisposedError(err)) return;
      console.warn("[LightweightCandles] live setData skipped", err);
    }
  }, [replayMode, dataSig, chartReadyKey, seriesStyle, isExpanded]);

  // Opt-out / opt-in without remounting the chart.
  useEffect(() => {
    const series = candleSeriesRef.current;
    const raw = marketBarsRef.current;
    if (!series || raw.length === 0) return;
    try {
      const plotBars = transformOhlc(raw as PriceBar[], seriesStyle);
      series.setData(
        toGoldPriceSeriesData(plotBars, seriesStyle, candleColorsRef.current, goldBarOn) as any,
      );
    } catch (err) {
      if (isChartDisposedError(err)) return;
      console.warn("[LightweightCandles] gold bar toggle skipped", err);
    }
  }, [goldBarOn, seriesStyle]);

  // Market Replay: push newly revealed candles without rebuilding the chart (no look-ahead).
  useEffect(() => {
    if (!replayMode || !candleSeriesRef.current || !Array.isArray(data)) return;
    const mapped = applyHardcodedGoldBar(
      data.map((d): PriceBar => ({
        time: d.time,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
      })),
      goldBarOnRef.current,
    ).map((d) => ({
      time: d.time as Time,
      open: d.open,
      high: d.high,
      low: d.low,
      close: d.close,
      color: d.color,
      wickColor: d.wickColor,
      borderColor: d.borderColor,
    }));
    try {
      candleSeriesRef.current.setData(mapped as any);
      barCountRef.current = mapped.length;
      const chart = chartRef.current;
      if (chart && mapped.length) {
        focusRecentBars(chart.timeScale(), mapped.length, Math.min(120, mapped.length));
      }
    } catch (err) {
      if (isChartDisposedError(err)) return;
      console.warn('[LightweightCandles] replay setData skipped', err);
    }
  }, [replayMode, data, chartReadyKey]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || disposedRef.current) return;
    try {
      chart.applyOptions({
        handleScroll: chartHandleScroll(Boolean(isExpanded || !fillParent)),
      });
    } catch (err) {
      if (isChartDisposedError(err)) return;
    }
  }, [isExpanded, fillParent, chartReadyKey]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || disposedRef.current) return;
    try {
      chart.applyOptions({
        layout: {
          background: { type: ColorType.Solid, color: paint.background },
          textColor: paint.text,
          fontFamily: '"IBM Plex Mono", ui-monospace, "SF Mono", Consolas, monospace',
        },
        grid: {
          vertLines: { color: paint.grid },
          horzLines: { color: paint.grid },
        },
        rightPriceScale: { borderColor: paint.grid },
        timeScale: { borderColor: paint.grid },
      });
    } catch (err) {
      if (isChartDisposedError(err)) return;
    }
  }, [paint, chartReadyKey]);

  // Restyle candle/volume inks in place when appearance (or theme overlay) changes —
  // never remount the chart (keeps pan/zoom).
  useEffect(() => {
    const series = candleSeriesRef.current;
    if (!series || disposedRef.current) return;
    const rawCandleColors = useCeoDaily
      ? {
          upColor: CEO_DAILY_TRADING_COLORS.bullishCandle,
          downColor: CEO_DAILY_TRADING_COLORS.bearishCandle,
          wickUpColor: CEO_DAILY_TRADING_COLORS.bullishWick,
          wickDownColor: CEO_DAILY_TRADING_COLORS.bearishWick,
          borderUpColor: CEO_DAILY_TRADING_COLORS.bullishCandle,
          borderDownColor: CEO_DAILY_TRADING_COLORS.bearishCandle,
        }
      : activeCustomTheme
        ? {
            upColor: visualPaint?.candleUp || (activeCustomTheme.upColor || activeCustomTheme.candleUp || paint.candleUp),
            downColor: visualPaint?.candleDown || (activeCustomTheme.downColor || activeCustomTheme.candleDown || paint.candleDown),
            wickUpColor: visualPaint?.candleUp || (activeCustomTheme.wickUpColor || activeCustomTheme.wickUp || activeCustomTheme.upColor || activeCustomTheme.candleUp || paint.candleUp),
            wickDownColor: visualPaint?.candleDown || (activeCustomTheme.wickDownColor || activeCustomTheme.wickDown || activeCustomTheme.downColor || activeCustomTheme.candleDown || paint.candleDown),
            borderUpColor: visualPaint?.candleUp || (activeCustomTheme.borderUpColor || activeCustomTheme.borderUp || activeCustomTheme.upColor || activeCustomTheme.candleUp || paint.candleUp),
            borderDownColor: visualPaint?.candleDown || (activeCustomTheme.borderDownColor || activeCustomTheme.borderDown || activeCustomTheme.downColor || activeCustomTheme.candleDown || paint.candleDown),
          }
        : {
            upColor: visualPaint?.candleUp || paint.candleUp,
            downColor: visualPaint?.candleDown || paint.candleDown,
            wickUpColor: visualPaint?.candleUp || paint.candleUp,
            wickDownColor: visualPaint?.candleDown || paint.candleDown,
            borderUpColor: visualPaint?.candleUp || paint.candleUp,
            borderDownColor: visualPaint?.candleDown || paint.candleDown,
          };
    const vividCandles = useCeoDaily
      ? { ...rawCandleColors, borderVisible: false as const }
      : cleanCandleSeriesOptions(rawCandleColors, activeCustomTheme ? 1.05 : 0);
    candleColorsRef.current = { up: vividCandles.upColor, down: vividCandles.downColor };
    try {
      series.applyOptions(vividCandles as any);
      const raw = marketBarsRef.current;
      if (raw.length > 0) {
        const plotBars = transformOhlc(raw as PriceBar[], seriesStyle);
        series.setData(
          toGoldPriceSeriesData(plotBars, seriesStyle, candleColorsRef.current, goldBarOnRef.current) as any,
        );
      }
    } catch (err) {
      if (isChartDisposedError(err)) return;
      console.warn("[LightweightCandles] appearance candle restyle skipped", err);
    }
  }, [
    chartReadyKey,
    useCeoDaily,
    activeCustomTheme,
    visualPaint?.candleUp,
    visualPaint?.candleDown,
    paint.candleUp,
    paint.candleDown,
    seriesStyle,
  ]);

  useEffect(() => {
    const chart = chartRef.current;
    const series = candleSeriesRef.current;
    const candles = scanCandlesRef.current;

    const clearOverlays = () => {
      if (!chart || disposedRef.current) return;
      for (const overlaySeries of patternOverlaySeriesRef.current) {
        try {
          chart.removeSeries(overlaySeries);
        } catch {
          /* series already detached with the last chart */
        }
      }
      patternOverlaySeriesRef.current = [];
    };

    if (disposedRef.current || !chart || !series || hidePatternOverlays || !candles || !patternScan) {
      clearOverlays();
      return;
    }

    clearOverlays();

    const visiblePatterns = filterDismissedChartPatterns(patternScan.patterns, dismissedPatternKeys);
    try {
      const patternLines = buildPatternLineOverlays(candles, visiblePatterns);
      for (const overlay of patternLines) {
        const line = chart.addSeries(LineSeries, {
          color: overlay.color,
          lineWidth: overlay.lineWidth as 1 | 2 | 3 | 4,
          lineStyle: overlay.dashed ? LineStyle.Dashed : LineStyle.Solid,
          title: '',
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        line.setData(overlay.points);
        patternOverlaySeriesRef.current.push(line);
      }
      const candleMarkers = [
        ...buildCandlestickMarkers(candles, visiblePatterns),
        ...buildPatternPeakMarkers(candles, visiblePatterns),
      ];
      createSeriesMarkers(series, candleMarkers as any);
    } catch (overlayErr) {
      if (isChartDisposedError(overlayErr)) return;
      console.warn('[LightweightCandles] Pattern overlay draw skipped:', overlayErr);
    }
  }, [patternScan, dismissedPatternKeys, chartReadyKey, hidePatternOverlays]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || disposedRef.current) return;
    try {
      chart.applyOptions({
        crosshair: {
          ...defaultTheme.crosshair,
          mode: crosshairEnabled ? CrosshairMode.Normal : CrosshairMode.Hidden,
        },
      });
    } catch (err) {
      if (isChartDisposedError(err)) return;
    }
  }, [crosshairEnabled, defaultTheme.crosshair, chartReadyKey]);

  const handleFocusRecent = () => {
    const chart = chartRef.current;
    if (!chart || disposedRef.current || barCountRef.current <= 0) return;
    const isMobileViewport =
      typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
    focusRecentBars(
      chart.timeScale(),
      barCountRef.current,
      visibleBarTarget(isMobileViewport, isExpanded),
    );
  };

  const frameHeight = isExpanded || fillParent ? "100%" : `${height}px`;

  return (
    <div
      className="flex w-full flex-col overflow-hidden rounded-[20px]"
      style={{
        height: frameHeight,
        minHeight:
          isExpanded || fillParent
            ? Math.max(MARKET_CHART_MOBILE_LANDSCAPE_MIN_BODY_HEIGHT, height || 0) ||
              MARKET_CHART_MOBILE_LANDSCAPE_MIN_BODY_HEIGHT
            : undefined,
        background: paint.frame,
        boxShadow:
          defaultTheme.physics.glowBlur > 0
            ? `0 0 ${defaultTheme.physics.glowBlur}px ${profile.borderA}55`
            : "none",
      }}
    >
      {/* Chrome ABOVE the canvas only — drawing toolbox lives under Pattern Scanner */}
      {!embedMode && !hideChartToolbar && (
        <>
        <div
          className="flex shrink-0 flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-white/10 bg-black/95 px-2 py-1"
          aria-label="Chart controls"
        >
          <button
            type="button"
            onClick={() => setCrosshairEnabled(!crosshairEnabled)}
            className="flex h-8 items-center gap-1.5 rounded-md border border-white/15 px-2 font-mono text-[9px] tracking-wider text-zinc-300 transition-all hover:border-[#00F5FF]/40"
            title="Toggle Crosshair"
            id={`crosshair_toggle_${symbol}`}
          >
            <Crosshair size={10} className={crosshairEnabled ? "text-[#00F5FF] animate-pulse" : "text-zinc-500"} />
            <span>{crosshairEnabled ? "CROSSHAIR ON" : "CROSSHAIR OFF"}</span>
          </button>
          <ChartSeriesStylePicker compact value={seriesStyle} onChange={setSeriesStyle} />
          <button
            type="button"
            onClick={() => writeGoldBarEnabled(!goldBarOn)}
            className="flex h-8 items-center gap-1.5 rounded-md border px-2 font-mono text-[9px] font-black uppercase tracking-wider transition-all"
            style={{
              color: GOLD_BAR_COLOR,
              borderColor: goldBarOn ? "rgba(255,204,0,0.55)" : "rgba(255,255,255,0.15)",
              background: goldBarOn ? "rgba(255,204,0,0.12)" : "transparent",
            }}
            aria-pressed={goldBarOn}
            title={goldBarOn ? "Gold Bar is on every chart. Click to hide it." : "Show the bright gold bar on every chart."}
            data-testid="gold-bar-toggle"
          >
            Gold Bar {goldBarOn ? "on" : "off"}
          </button>
          <GoldBarChartVideoTrigger compact />
          {hideAppearanceToggle ? null : <ChartBackgroundToggle compact />}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={handleFocusRecent}
              aria-label="Focus recent bars"
              title="Snap to recent price action"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[#00F5FF]/25 text-[#00F5FF] transition-all hover:border-[#00F5FF]/60 hover:bg-[#00F5FF]/10 active:scale-95"
            >
              <Focus size={13} strokeWidth={2.5} />
            </button>
            {onExpandToggle ? (
              <button
                type="button"
                onClick={onExpandToggle}
                aria-label={isExpanded ? "Exit full size" : "Expand chart to fill the window"}
                title={isExpanded ? "Exit full size (Esc)" : "Expand chart to fill the window"}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-emerald-400/40 text-emerald-300 transition-all hover:border-emerald-300/70 hover:bg-emerald-400/10 active:scale-95"
              >
                {isExpanded ? <Minimize2 size={13} strokeWidth={2.5} /> : <Maximize2 size={13} strokeWidth={2.5} />}
              </button>
            ) : null}
            <ChartZoomControls chartRef={chartRef} className="flex-row" />
          </div>
        </div>
        {useDedicatedPatternPanel || hideAxisHints ? null : (
        <p className="hidden md:block px-2 pb-1 text-[8px] font-mono uppercase tracking-wider text-zinc-600">
          Drag the right axis to lift/squish · drag the bottom axis to stretch time · Shift+wheel = price
        </p>
        )}
        </>
      )}
      {narrowViewport && !shortViewport && !hidePatternChrome ? (
        <div
          className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-white/10 bg-black/90 px-2 py-1"
          data-chart-mobile-intel=""
        >
          {!showPatternHud ? (
            <button
              type="button"
              onClick={() => {
                setShowPatternHud(true);
                writeOverlayOpen(PATTERN_HUD_OPEN_KEY, true);
              }}
              aria-label="Open pattern scanner"
              className="flex items-center gap-1 rounded-md border border-[#FF1493]/35 bg-black/85 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-[#FF1493]"
            >
              <Scan size={10} />
              Patterns
            </button>
          ) : null}
          {!showFormingWatch ? (
            <button
              type="button"
              onClick={() => {
                setShowFormingWatch(true);
                writeOverlayOpen(FORMING_WATCH_OPEN_KEY, true);
              }}
              aria-label="Open forming watch"
              className="flex items-center gap-1 rounded-md border border-[#BF00FF]/35 bg-black/85 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-[#BF00FF]"
            >
              <Radio size={10} className="animate-pulse" />
              Forming
            </button>
          ) : null}
          <span className="sr-only">
            {showPatternHud || showFormingWatch
              ? 'Intel floats on the candles — tap X to park'
              : 'Candles first — open intel from these chips'}
          </span>
        </div>
      ) : null}

      <div
        ref={containerRef}
        className="relative min-h-0 w-full flex-1 overflow-hidden"
        style={{
          touchAction: fillParent && !isExpanded ? 'pan-y' : 'none',
          background: paint.background,
        }}
        data-chart-candle-canvas=""
      >
        <ChartWatermark />
        {!embedMode && !hidePatternOverlays ? (
          <>
            <PatternCalloutLabels
              chart={liveChartApi}
              series={liveCandleSeries}
              candles={scanCandles}
              patterns={visiblePatternScan?.patterns ?? []}
            />
            <PatternDismissPins
              chart={liveChartApi}
              series={liveCandleSeries}
              patterns={visiblePatternScan?.patterns ?? []}
              onDismiss={dismissChartPattern}
            />
          </>
        ) : null}
        {!embedMode && hideChartToolbar ? (
          <button
            type="button"
            onClick={() => writeGoldBarEnabled(!goldBarOn)}
            className="absolute top-2 left-2 z-[60] flex h-8 items-center rounded-md border bg-black/75 px-2 font-mono text-[9px] font-black uppercase tracking-wider shadow-lg backdrop-blur-md"
            style={{
              color: GOLD_BAR_COLOR,
              borderColor: goldBarOn ? "rgba(255,204,0,0.55)" : "rgba(255,255,255,0.2)",
            }}
            aria-pressed={goldBarOn}
            title={goldBarOn ? "Gold Bar is on. Click to hide it." : "Show the bright gold bar."}
            data-testid="gold-bar-toggle-overlay"
          >
            Gold Bar {goldBarOn ? "on" : "off"}
          </button>
        ) : null}
        {!embedMode && hideChartToolbar && onExpandToggle ? (
          <button
            type="button"
            onClick={onExpandToggle}
            aria-label={isExpanded ? "Exit full size" : "Expand chart to fill the window"}
            title={isExpanded ? "Exit full size (Esc)" : "Expand chart to fill the window"}
            className="absolute top-2 right-2 z-[60] flex h-8 w-8 items-center justify-center rounded-md border border-emerald-400/40 bg-black/75 text-emerald-300 shadow-lg backdrop-blur-md transition-all hover:border-emerald-300/70 hover:bg-emerald-400/10"
          >
            {isExpanded ? <Minimize2 size={14} strokeWidth={2.5} /> : <Maximize2 size={14} strokeWidth={2.5} />}
          </button>
        ) : null}
        {isLoading && !error && (
          <div
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 p-4 text-center font-mono text-xs"
            style={{ backgroundColor: paint.background, color: paint.text }}
          >
            <span className="animate-pulse">Loading {sym} chart…</span>
          </div>
        )}
        {error && (
          <div
            className="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 p-6 text-center font-mono text-sm"
            style={{ backgroundColor: paint.background, color: paint.text }}
          >
            <span className="text-xs font-bold uppercase tracking-wider text-red-500">Chart data unavailable</span>
            <span>{error}</span>
            <button
              type="button"
              className="mt-1 rounded-md border px-3 py-1.5 text-xs font-bold uppercase tracking-wide hover:opacity-90"
              style={{
                borderColor: isLightChartAppearance(appearanceId) ? "#111827" : "rgba(34,211,238,0.4)",
                backgroundColor: isLightChartAppearance(appearanceId) ? "rgba(17,24,39,0.06)" : "rgba(6,182,212,0.1)",
                color: isLightChartAppearance(appearanceId) ? "#111827" : "#67e8f9",
              }}
              onClick={() => {
                setError(null);
                setIsLoading(true);
                window.location.reload();
              }}
            >
              Retry chart
            </button>
          </div>
        )}
        {!hidePatternChrome && showFormingWatch ? (
          <ChartFormingWatch
            symbol={sym}
            brief={formingBrief}
            placement="overlay"
            onClose={() => {
              setShowFormingWatch(false);
              writeOverlayOpen(FORMING_WATCH_OPEN_KEY, false);
            }}
          />
        ) : null}
        {(!narrowViewport || shortViewport) && !hidePatternChrome && !showFormingWatch ? (
          <button
            type="button"
            onClick={() => {
              setShowFormingWatch(true);
              writeOverlayOpen(FORMING_WATCH_OPEN_KEY, true);
            }}
            aria-label="Open forming watch"
            className="absolute top-3 right-16 z-50 flex items-center gap-1.5 rounded-lg border border-[#BF00FF]/35 bg-black/85 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-wider text-[#BF00FF] shadow-lg backdrop-blur-md transition-all hover:border-[#FF1493]/50 hover:text-[#FF1493]"
          >
            <Radio size={10} className="animate-pulse" />
            Forming
          </button>
        ) : null}
        {!hidePatternChrome && showPatternHud ? (
          <ChartPatternHud
            symbol={sym}
            scan={visiblePatternScan}
            onDismissPattern={dismissChartPattern}
            placement="overlay"
            onClose={() => {
              setShowPatternHud(false);
              writeOverlayOpen(PATTERN_HUD_OPEN_KEY, false);
            }}
          />
        ) : null}
        {(!narrowViewport || shortViewport) && !hidePatternChrome && !showPatternHud ? (
          <button
            type="button"
            onClick={() => {
              setShowPatternHud(true);
              writeOverlayOpen(PATTERN_HUD_OPEN_KEY, true);
            }}
            aria-label="Open pattern scanner"
            className="absolute bottom-3 left-3 z-50 flex items-center gap-1.5 rounded-lg border border-[#FF1493]/35 bg-black/85 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-wider text-[#FF1493] shadow-lg backdrop-blur-md transition-all hover:border-[#BF00FF]/50 hover:text-[#BF00FF]"
          >
            <Scan size={10} />
            Patterns
          </button>
        ) : null}
      </div>
    </div>
  );
});

function addStyledPriceSeries(
  chart: IChartApi,
  type: PriceSeriesType,
  vividCandles: {
    upColor: string;
    downColor: string;
    wickUpColor: string;
    wickDownColor: string;
    borderUpColor: string;
    borderDownColor: string;
    borderVisible?: boolean;
  },
) {
  const family = seriesFamily(type);
  if (family === "line") {
    return chart.addSeries(LineSeries, {
      color: vividCandles.upColor,
      lineWidth: 2,
      title: "Close",
      lineType: type === "step_line" ? LineType.WithSteps : LineType.Simple,
      pointMarkersVisible: type === "line_markers",
    });
  }
  if (family === "area") {
    return chart.addSeries(AreaSeries, {
      lineColor: vividCandles.upColor,
      topColor: `${vividCandles.upColor}99`,
      bottomColor: `${vividCandles.upColor}08`,
      lineWidth: 2,
      title: "Close",
    });
  }
  if (family === "baseline") {
    return chart.addSeries(BaselineSeries, {
      topLineColor: vividCandles.upColor,
      bottomLineColor: vividCandles.downColor,
      topFillColor1: hexAlpha(vividCandles.upColor, 0.28),
      topFillColor2: hexAlpha(vividCandles.upColor, 0.05),
      bottomFillColor1: hexAlpha(vividCandles.downColor, 0.05),
      bottomFillColor2: hexAlpha(vividCandles.downColor, 0.28),
      lineWidth: 2,
      title: "Close",
    });
  }
  if (family === "histogram") {
    return chart.addSeries(HistogramSeries, {
      color: vividCandles.upColor,
      title: "Close",
    });
  }
  if (family === "bar") {
    return chart.addSeries(BarSeries, {
      upColor: vividCandles.upColor,
      downColor: vividCandles.downColor,
      thinBars: false,
    });
  }
  if (type === "hollow") {
    return chart.addSeries(CandlestickSeries, {
      ...vividCandles,
      upColor: "rgba(0,0,0,0)",
      downColor: vividCandles.downColor,
      borderVisible: true,
      wickUpColor: vividCandles.wickUpColor,
      wickDownColor: vividCandles.wickDownColor,
      borderUpColor: vividCandles.borderUpColor,
      borderDownColor: vividCandles.borderDownColor,
    });
  }
  // Solid candles: matched wick/border + no outline = TradingView-clean neon.
  return chart.addSeries(CandlestickSeries, {
    upColor: vividCandles.upColor,
    downColor: vividCandles.downColor,
    wickUpColor: vividCandles.wickUpColor,
    wickDownColor: vividCandles.wickDownColor,
    borderUpColor: vividCandles.borderUpColor,
    borderDownColor: vividCandles.borderDownColor,
    borderVisible: vividCandles.borderVisible ?? false,
  });
}

/**
 * Reserves the bottom slice of the main price scale so candles occupy the top
 * ~70% of the chart, leaving visual room for the oscillator sub-pane — but ONLY
 * when an oscillator is actually active. With no oscillator, candles use nearly
 * the full height (symmetric small margins) instead of being squashed into a
 * detached ribbon with empty space below.
 */
function series_priceScaleMargins(chart: any, hasOscillator: boolean) {
  try {
    chart.priceScale("right").applyOptions({
      ...CHART_PRICE_SCALE_GESTURE,
      scaleMargins: hasOscillator
        ? { top: 0.08, bottom: 0.28 }   // leave room for the oscillator sub-pane
        : { top: 0.04, bottom: 0.04 },  // no oscillator: candles fill the chart
    });
  } catch (e) {
    console.warn("Could not apply candle price-scale margins:", e);
  }
}
