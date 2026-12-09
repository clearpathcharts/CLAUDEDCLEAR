import { useCallback, useEffect, useState } from "react";
import {
  CHART_BACKGROUND_EVENT,
  readChartBackgroundMode,
  writeChartBackgroundMode,
  type ChartBackgroundMode,
} from "../lib/charts/chartBackground";
import { CHART_APPEARANCE_EVENT } from "../lib/charts/chartAppearance";

export function useChartBackgroundMode(): [
  ChartBackgroundMode,
  (mode: ChartBackgroundMode) => void,
] {
  const [mode, setMode] = useState<ChartBackgroundMode>(() =>
    typeof window === "undefined" ? "black" : readChartBackgroundMode(),
  );

  useEffect(() => {
    const sync = () => setMode(readChartBackgroundMode());
    window.addEventListener("storage", sync);
    window.addEventListener(CHART_BACKGROUND_EVENT, sync);
    window.addEventListener(CHART_APPEARANCE_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(CHART_BACKGROUND_EVENT, sync);
      window.removeEventListener(CHART_APPEARANCE_EVENT, sync);
    };
  }, []);

  const update = useCallback((next: ChartBackgroundMode) => {
    writeChartBackgroundMode(next);
    setMode(next);
  }, []);

  return [mode, update];
}
