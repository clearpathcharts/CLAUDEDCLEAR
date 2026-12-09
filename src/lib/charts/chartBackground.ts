/**
 * Legacy chart background helpers.
 * New code should prefer chartAppearance.ts (clearpath_chart_appearance_v1).
 * These APIs stay so older call sites keep working and map onto appearance.
 */
import {
  chartAppearancePaint,
  isChartAppearanceId,
  readChartAppearance,
  writeChartAppearance,
  type ChartAppearanceId,
} from "./chartAppearance";

export type ChartBackgroundMode =
  | "profile"
  | "white"
  | "black"
  | "charcoal"
  | "mid_gray"
  | "light_gray";

export const CHART_BACKGROUND_STORAGE_KEY = "clearpath_chart_background";
export const CHART_BACKGROUND_EVENT = "clearpath-chart-background";

export const CHART_BACKGROUND_PRESETS = {
  white: {
    background: "#ffffff",
    text: "#111827",
    grid: "#e5e7eb",
  },
  black: {
    background: "#000000",
    text: "#f8fafc",
    grid: "#222222",
  },
  charcoal: {
    background: "#1A1A1A",
    text: "#F3F4F6",
    grid: "#333333",
  },
  mid_gray: {
    background: "#808080",
    text: "#111318",
    grid: "#5C5C5C",
  },
  light_gray: {
    background: "#D0D5DD",
    text: "#111318",
    grid: "#98A2B3",
  },
} as const;

export function isChartBackgroundMode(value: unknown): value is ChartBackgroundMode {
  return (
    value === "profile" ||
    value === "white" ||
    value === "black" ||
    value === "charcoal" ||
    value === "mid_gray" ||
    value === "light_gray"
  );
}

function appearanceToBackgroundMode(id: ChartAppearanceId): ChartBackgroundMode {
  return id;
}

function backgroundModeToAppearance(mode: ChartBackgroundMode): ChartAppearanceId {
  if (mode === "profile") return "black";
  return mode;
}

export function readChartBackgroundMode(): ChartBackgroundMode {
  return appearanceToBackgroundMode(readChartAppearance());
}

export function writeChartBackgroundMode(mode: ChartBackgroundMode): void {
  writeChartAppearance(backgroundModeToAppearance(mode));
}

export function chartBackgroundColors(
  mode: ChartBackgroundMode,
  fallback: { background: string; text: string; grid: string },
  customHex?: string | null,
): { background: string; text: string; grid: string } {
  if (customHex && /^#[0-9A-Fa-f]{6}$/.test(customHex)) {
    const light =
      parseInt(customHex.slice(1, 3), 16) +
        parseInt(customHex.slice(3, 5), 16) +
        parseInt(customHex.slice(5, 7), 16) >
      380;
    return {
      background: customHex.toUpperCase(),
      text: light ? "#111318" : "#F5F7FF",
      grid: light ? "#D0D5DD" : "#252A34",
    };
  }
  if (mode === "profile") return fallback;
  if (isChartAppearanceId(mode)) {
    const paint = chartAppearancePaint(mode);
    return {
      background: paint.background,
      text: paint.text,
      grid: paint.grid,
    };
  }
  return fallback;
}
