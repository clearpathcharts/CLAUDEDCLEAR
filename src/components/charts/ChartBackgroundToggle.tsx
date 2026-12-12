import React, { useRef } from "react";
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
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const moveTo = (index: number) => {
    const len = CHART_APPEARANCE_OPTIONS.length;
    const nextIndex = ((index % len) + len) % len;
    const next = CHART_APPEARANCE_OPTIONS[nextIndex];
    setAppearance(next.id);
    requestAnimationFrame(() => buttonRefs.current[nextIndex]?.focus());
  };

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
        className={`flex items-center ${
          compact && !prominent
            ? "max-w-full flex-nowrap gap-0.5 overflow-x-auto no-scrollbar"
            : "flex-wrap gap-1"
        }`}
      >
        {CHART_APPEARANCE_OPTIONS.map((opt, index) => {
          const active = appearance === opt.id;
          return (
            <button
              key={opt.id}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={active ? 0 : -1}
              aria-label={`${opt.label} chart appearance. ${opt.description}`}
              title={opt.description}
              onClick={() => setAppearance(opt.id as ChartAppearanceId)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  moveTo(index + 1);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  moveTo(index - 1);
                } else if (e.key === "Home") {
                  e.preventDefault();
                  moveTo(0);
                } else if (e.key === "End") {
                  e.preventDefault();
                  moveTo(CHART_APPEARANCE_OPTIONS.length - 1);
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
