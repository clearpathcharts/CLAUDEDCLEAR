"use client";

import { Pencil, Ruler } from "lucide-react";
import { ChartDrawingToolbar } from "./ChartDrawingToolbar";
import { useChartDrawingSession } from "./ChartDrawingSessionContext";

/**
 * Analytics drawing toolbox — lives under the Pattern Scanner column.
 * Desktop (non-compact): compact flyout group menus so candles stay visible.
 * Mobile (compact): full accordion list inside the collapsed details sheet.
 * Never overlays the candle canvas.
 */
export function ChartDrawingToolsPanel({
  compact = false,
  allowedTools = "all",
}: {
  compact?: boolean;
  allowedTools?: "basic" | "all";
}) {
  const session = useChartDrawingSession();
  const desktopFlyout = !compact;

  return (
    <div
      className={`flex flex-col rounded-2xl border border-[#00D9FF]/30 bg-black/80 backdrop-blur-md font-mono shadow-[0_0_20px_rgba(0,217,255,0.1)] ${
        compact ? "min-h-0" : "w-fit max-w-[3.75rem]"
      }`}
      data-testid="chart-drawing-tools-panel"
      data-drawing-panel-layout={desktopFlyout ? "flyout" : "panel"}
    >
      <div className={`shrink-0 border-b border-[#00D9FF]/20 ${desktopFlyout ? "px-1.5 py-2" : "px-3 py-2.5"}`}>
        <div className={`flex items-center ${desktopFlyout ? "justify-center" : "gap-2"}`}>
          <Pencil size={14} className="text-[#00D9FF]" />
          {desktopFlyout ? null : (
            <span className="text-xs font-black uppercase tracking-wider text-white">Drawing Tools</span>
          )}
        </div>
        {desktopFlyout ? (
          <p className="sr-only">
            Drawing tool groups — open a flyout, pick a tool. Target{" "}
            {session ? `${session.symbol} · ${session.timeframe.toUpperCase()}` : "a loaded chart"}
          </p>
        ) : (
          <p className="mt-1 text-[10px] leading-snug text-zinc-500">
            {session
              ? `Target ${session.symbol} · ${session.timeframe.toUpperCase()} — lines, fibs, Elliott, cycles, text, emojis`
              : "Click a loaded chart (or its 5m / 10m / 15m / 30m buttons) so tools attach to that symbol"}
          </p>
        )}
      </div>

      <div className={`min-h-0 overflow-y-auto ${desktopFlyout ? "p-1.5" : "p-2.5"}`}>
        {session ? (
          <ChartDrawingToolbar
            variant={desktopFlyout ? "flyout" : "panel"}
            activeTool={session.activeTool}
            onToolChange={session.setActiveTool}
            drawColor={session.drawColor}
            onColorChange={session.setDrawColor}
            hint={session.hint}
            canUndo={session.canUndo}
            onUndo={session.undo}
            onClear={session.clearAll}
            annotationText={session.annotationText}
            onAnnotationText={session.setAnnotationText}
            annotationGlyph={session.annotationGlyph}
            onAnnotationGlyph={session.setAnnotationGlyph}
            allowedTools={allowedTools}
          />
        ) : (
          <div
            className={`flex flex-col items-center gap-2 text-center text-[11px] text-zinc-500 ${
              desktopFlyout ? "py-2 px-0.5" : "py-6"
            }`}
          >
            <Ruler size={18} className="text-zinc-600" />
            {desktopFlyout ? (
              <span className="sr-only">Search a symbol so drawing tools attach to that chart.</span>
            ) : (
              <span>Search a symbol in any chart slot, then click that chart so trendlines, fibs, and shapes attach to it.</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
