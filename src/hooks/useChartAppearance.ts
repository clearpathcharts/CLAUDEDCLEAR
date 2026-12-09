import { useCallback, useEffect, useState } from "react";
import {
  CHART_APPEARANCE_EVENT,
  readChartAppearance,
  writeChartAppearance,
  type ChartAppearanceId,
  DEFAULT_CHART_APPEARANCE,
} from "../lib/charts/chartAppearance";

export function useChartAppearance(): [
  ChartAppearanceId,
  (id: ChartAppearanceId) => void,
] {
  const [appearance, setAppearance] = useState<ChartAppearanceId>(() =>
    typeof window === "undefined" ? DEFAULT_CHART_APPEARANCE : readChartAppearance(),
  );

  useEffect(() => {
    const sync = () => setAppearance(readChartAppearance());
    window.addEventListener("storage", sync);
    window.addEventListener(CHART_APPEARANCE_EVENT, sync);
    window.addEventListener("clearpath-chart-background", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(CHART_APPEARANCE_EVENT, sync);
      window.removeEventListener("clearpath-chart-background", sync);
    };
  }, []);

  const update = useCallback((next: ChartAppearanceId) => {
    writeChartAppearance(next);
    setAppearance(next);
  }, []);

  return [appearance, update];
}
