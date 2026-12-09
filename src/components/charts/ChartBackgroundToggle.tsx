import React from "react";
import { useChartAppearance } from "../../hooks/useChartAppearance";
import {
  CHART_APPEARANCE_OPTIONS,
  type ChartAppearanceId,
} from "../../lib/charts/chartAppearance";

export function ChartBackgroundToggle({
  compact = false,
  prominent = false,
}: {
  compact?: boolean;
  /** Larger labels + helper copy for Neurodivergent desk. */
  prominent?: boolean;
}) {
  const [appearance, setAppearance] = useChartAppearance();

  return (
    <div
      role="radiogroup"
      aria-label="Chart appearance"
      className={`flex flex-col ${prominent ? "gap-2" : "gap-1"}`}
      data-chart-appearance-picker={prominent ? "prominent" : "compact"}
    >
      {prominent ? (
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-black uppercase tracking-[0.16em] text-zinc-200">
            Chart appearance
          </span>
          <span className="text-xs font-bold text-zinc-400">
            Black, white, or gray backgrounds for light sensitivity and contrast
          </span>
        </div>
      ) : null}
      <div
        className={`flex flex-wrap items-center ${
          compact && !prominent ? "gap-0.5" : "gap-1"
        }`}
      >
        {CHART_APPEARANCE_OPTIONS.map((opt) => {
          const active = appearance === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${opt.label} chart appearance. ${opt.description}`}
              title={opt.description}
              onClick={() => setAppearance(opt.id as ChartAppearanceId)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  const idx = CHART_APPEARANCE_OPTIONS.findIndex((o) => o.id === appearance);
                  const next =
                    CHART_APPEARANCE_OPTIONS[(idx + 1) % CHART_APPEARANCE_OPTIONS.length];
                  setAppearance(next.id);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const idx = CHART_APPEARANCE_OPTIONS.findIndex((o) => o.id === appearance);
                  const prev =
                    CHART_APPEARANCE_OPTIONS[
                      (idx - 1 + CHART_APPEARANCE_OPTIONS.length) %
                        CHART_APPEARANCE_OPTIONS.length
                    ];
                  setAppearance(prev.id);
                }
              }}
              className={`rounded-md border font-mono font-black uppercase tracking-wider cursor-pointer transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
                prominent
                  ? "h-10 px-3 text-[11px]"
                  : compact
                    ? "h-7 px-1.5 text-[8px]"
                    : "h-8 px-2 text-[9px]"
              }`}
              style={{
                color: isDarkSwatch(opt.id) ? "#F8FAFC" : "#111827",
                borderColor: active
                  ? opt.id === "white"
                    ? "#111827"
                    : "#00D9FF"
                  : "rgba(255,255,255,0.2)",
                background: opt.background,
                boxShadow: active ? "0 0 0 2px rgba(0,217,255,0.55)" : "none",
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function isDarkSwatch(id: ChartAppearanceId): boolean {
  return id === "black" || id === "charcoal";
}
