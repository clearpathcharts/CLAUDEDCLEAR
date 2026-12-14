/**
 * User-selectable chart appearance (black / gray / white).
 * Persists under a dedicated key so desks can load without a flash.
 * Display preference only — does not change candle signal logic.
 */

import { clearChartColorPreference } from "./ceoDailyColors";

export type ChartAppearanceId =
  | "black"
  | "charcoal"
  | "mid_gray"
  | "light_gray"
  | "white";

export const CHART_APPEARANCE_STORAGE_KEY = "clearpath_chart_appearance_v1";
export const CHART_APPEARANCE_EVENT = "clearpath-chart-appearance";
export const DEFAULT_CHART_APPEARANCE: ChartAppearanceId = "black";

/** Legacy key from the white/black/theme toggle — migrated on first read. */
export const LEGACY_CHART_BACKGROUND_STORAGE_KEY = "clearpath_chart_background";

export type ChartAppearancePaint = {
  background: string;
  text: string;
  grid: string;
  candleUp: string;
  candleDown: string;
  volumeUp: string;
  volumeDown: string;
};

export type ChartAppearancePreset = ChartAppearancePaint & {
  id: ChartAppearanceId;
  label: string;
  description: string;
};

/**
 * Contrast-tuned presets. Candles/volume stay vivid on dark themes and
 * deepen on light/mid themes so bodies stay readable (WCAG-minded).
 */
export const CHART_APPEARANCE_PRESETS: Record<ChartAppearanceId, ChartAppearancePreset> = {
  black: {
    id: "black",
    label: "Black",
    description: "Pure black chart — default, lowest glare",
    background: "#000000",
    text: "#F8FAFC",
    grid: "#222222",
    candleUp: "#00E5FF",
    candleDown: "#FF1493",
    volumeUp: "rgba(0, 229, 255, 0.55)",
    volumeDown: "rgba(255, 20, 147, 0.55)",
  },
  charcoal: {
    id: "charcoal",
    label: "Charcoal",
    description: "Near-black gray for soft contrast",
    background: "#1A1A1A",
    text: "#F3F4F6",
    grid: "#333333",
    candleUp: "#22D3EE",
    candleDown: "#FB7185",
    volumeUp: "rgba(34, 211, 238, 0.55)",
    volumeDown: "rgba(251, 113, 133, 0.55)",
  },
  mid_gray: {
    id: "mid_gray",
    label: "Mid gray",
    description: "Balanced gray for medium light sensitivity",
    background: "#808080",
    text: "#111318",
    grid: "#5C5C5C",
    candleUp: "#003D33",
    candleDown: "#5C001A",
    volumeUp: "rgba(0, 61, 51, 0.65)",
    volumeDown: "rgba(92, 0, 26, 0.65)",
  },
  light_gray: {
    id: "light_gray",
    label: "Light gray",
    description: "Soft light field without full white glare",
    background: "#D0D5DD",
    text: "#111318",
    grid: "#98A2B3",
    candleUp: "#007A5E",
    candleDown: "#B00040",
    volumeUp: "rgba(0, 122, 94, 0.55)",
    volumeDown: "rgba(176, 0, 64, 0.55)",
  },
  white: {
    id: "white",
    label: "White",
    description: "High-contrast light chart",
    background: "#FFFFFF",
    text: "#111827",
    grid: "#E5E7EB",
    candleUp: "#0F766E",
    candleDown: "#9F1239",
    volumeUp: "rgba(15, 118, 110, 0.5)",
    volumeDown: "rgba(159, 18, 57, 0.5)",
  },
};

export const CHART_APPEARANCE_OPTIONS: readonly ChartAppearancePreset[] = [
  CHART_APPEARANCE_PRESETS.black,
  CHART_APPEARANCE_PRESETS.charcoal,
  CHART_APPEARANCE_PRESETS.mid_gray,
  CHART_APPEARANCE_PRESETS.light_gray,
  CHART_APPEARANCE_PRESETS.white,
];

export function isChartAppearanceId(value: unknown): value is ChartAppearanceId {
  return (
    value === "black" ||
    value === "charcoal" ||
    value === "mid_gray" ||
    value === "light_gray" ||
    value === "white"
  );
}

function migrateLegacyBackground(raw: string | null): ChartAppearanceId | null {
  if (raw === "white") return "white";
  if (raw === "black") return "black";
  if (raw === "profile") return DEFAULT_CHART_APPEARANCE;
  return null;
}

export function readChartAppearance(): ChartAppearanceId {
  try {
    const raw = localStorage.getItem(CHART_APPEARANCE_STORAGE_KEY);
    if (isChartAppearanceId(raw)) return raw;
    const legacy = migrateLegacyBackground(
      localStorage.getItem(LEGACY_CHART_BACKGROUND_STORAGE_KEY),
    );
    if (legacy) {
      try {
        localStorage.setItem(CHART_APPEARANCE_STORAGE_KEY, legacy);
      } catch {
        /* quota / private mode */
      }
      return legacy;
    }
  } catch {
    /* private mode / SSR */
  }
  return DEFAULT_CHART_APPEARANCE;
}

export function writeChartAppearance(id: ChartAppearanceId): void {
  try {
    localStorage.setItem(CHART_APPEARANCE_STORAGE_KEY, id);
    // Keep legacy readers in sync for white/black only.
    if (id === "white" || id === "black") {
      localStorage.setItem(LEGACY_CHART_BACKGROUND_STORAGE_KEY, id);
    } else {
      // Gray presets are appearance-only; drop stale legacy white/black so
      // older readers do not fight the new gray theme after reload.
      localStorage.removeItem(LEGACY_CHART_BACKGROUND_STORAGE_KEY);
    }
  } catch {
    /* quota / private mode */
  }
  // Stale clearpath_chart_bg_hex / CEO-daily flags silently override appearance
  // paint with no UI left to clear them — drop them when the user picks a theme.
  clearChartColorPreference();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHART_APPEARANCE_EVENT));
    // Legacy listeners on the old background event.
    window.dispatchEvent(new Event("clearpath-chart-background"));
  }
}

export function chartAppearancePaint(id: ChartAppearanceId): ChartAppearancePaint {
  const preset = CHART_APPEARANCE_PRESETS[id] ?? CHART_APPEARANCE_PRESETS.black;
  return {
    background: preset.background,
    text: preset.text,
    grid: preset.grid,
    candleUp: preset.candleUp,
    candleDown: preset.candleDown,
    volumeUp: preset.volumeUp,
    volumeDown: preset.volumeDown,
  };
}

export function isLightChartAppearance(id: ChartAppearanceId): boolean {
  return id === "white" || id === "light_gray" || id === "mid_gray";
}
