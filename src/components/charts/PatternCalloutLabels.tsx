import { useEffect, useState } from 'react';
import type { IChartApi, ISeriesApi, SeriesType } from 'lightweight-charts';
import type { DetectedPattern } from '../../patterns';
import {
  buildPatternCallouts,
  layoutPatternCallouts,
  type PatternCalloutLayout,
} from '../../patterns/overlay';
import type { Candle } from '../../types/indicators';

type CalloutPaint = PatternCalloutLayout;

function collectCallouts(
  chart: IChartApi,
  series: ISeriesApi<SeriesType>,
  candles: Candle[],
  patterns: DetectedPattern[],
): CalloutPaint[] {
  const specs = buildPatternCallouts(candles, patterns);
  if (specs.length === 0) return [];

  const pane = chart.chartElement();
  const width = pane?.clientWidth ?? 0;
  const height = pane?.clientHeight ?? 0;
  if (width < 40 || height < 40) return [];

  const inputs = [];
  for (const spec of specs) {
    const x = chart.timeScale().timeToCoordinate(spec.time as never);
    const y = series.priceToCoordinate(spec.price);
    if (x == null || y == null) continue;
    if (x < -20 || x > width + 20 || y < -20 || y > height + 20) continue;
    inputs.push({
      id: spec.id,
      label: spec.label,
      color: spec.color,
      side: spec.side,
      anchorX: x,
      anchorY: y,
      category: spec.category,
    });
  }

  return layoutPatternCallouts(inputs, { width, height }, { compact: width < 480 });
}

export function PatternCalloutLabels({
  chart,
  series,
  candles,
  patterns,
}: {
  chart: IChartApi | null;
  series: ISeriesApi<SeriesType> | null;
  candles: Candle[] | null | undefined;
  patterns: DetectedPattern[];
}) {
  const [callouts, setCallouts] = useState<CalloutPaint[]>([]);

  useEffect(() => {
    if (!chart || !series || !candles?.length || patterns.length === 0) {
      setCallouts([]);
      return;
    }

    const sync = () => setCallouts(collectCallouts(chart, series, candles, patterns));
    sync();

    const ts = chart.timeScale();
    ts.subscribeVisibleLogicalRangeChange(sync);
    ts.subscribeVisibleTimeRangeChange(sync);

    const pane = chart.chartElement();
    const ro = typeof ResizeObserver !== 'undefined' && pane
      ? new ResizeObserver(sync)
      : null;
    if (pane && ro) ro.observe(pane);

    return () => {
      ts.unsubscribeVisibleLogicalRangeChange(sync);
      ts.unsubscribeVisibleTimeRangeChange(sync);
      ro?.disconnect();
    };
  }, [chart, series, candles, patterns]);

  if (!chart || callouts.length === 0) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[44] overflow-hidden"
      data-pattern-callout-labels=""
      aria-hidden="true"
    >
      <svg className="absolute inset-0 h-full w-full" width="100%" height="100%">
        {callouts.map((c) => (
          <g key={`line-${c.id}`} data-pattern-callout-leader={c.id}>
            <line
              x1={c.anchorX}
              y1={c.anchorY}
              x2={c.tipX}
              y2={c.tipY}
              stroke={c.color}
              strokeWidth={1.15}
              strokeOpacity={0.85}
            />
            <circle cx={c.anchorX} cy={c.anchorY} r={2.5} fill={c.color} />
          </g>
        ))}
      </svg>
      {callouts.map((c) => (
        <div
          key={`label-${c.id}`}
          data-pattern-callout={c.id}
          data-pattern-callout-label={c.label}
          data-pattern-callout-category={c.category}
          className="absolute max-w-[200px] truncate rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-tight shadow-[0_0_10px_rgba(0,0,0,0.55)] sm:text-[11px]"
          style={{
            left: c.boxX,
            top: c.boxY,
            width: c.boxW,
            height: c.boxH,
            color: c.color,
            borderColor: c.color,
            backgroundColor: 'rgba(5,5,8,0.92)',
          }}
          title={c.label}
        >
          {c.label}
        </div>
      ))}
    </div>
  );
}
