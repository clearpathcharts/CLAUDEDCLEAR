import React from 'react';
import { Scan, TrendingUp, TrendingDown, Minus, X } from 'lucide-react';
import type { PatternScanResult, PatternGroup } from '../../patterns';
import { PATTERN_GROUP_LABELS, chartPatternDismissKey } from '../../patterns';

const DIRECTION_ICON = {
  bullish: TrendingUp,
  bearish: TrendingDown,
  neutral: Minus,
};

const GROUP_ORDER: PatternGroup[] = ['continuation', 'reversal'];

const GROUP_BADGE: Record<PatternGroup, string> = {
  continuation: 'text-[#FF1493] border-[#FF1493]/40 bg-[#FF1493]/10',
  reversal: 'text-[#BF00FF] border-[#BF00FF]/40 bg-[#BF00FF]/10',
};

interface ChartPatternHudProps {
  symbol: string;
  scan: PatternScanResult | null;
  onClose?: () => void;
  onDismissPattern?: (key: string) => void;
  /**
   * overlay = float on the candle canvas (phones + desktop).
   * inline kept for callers that still want document-flow panels.
   */
  placement?: 'overlay' | 'inline';
}

/** Per-chart pattern panel — always mounted beside the chart that produced the scan. */
export function ChartPatternHud({ symbol, scan, onClose, onDismissPattern, placement = 'overlay' }: ChartPatternHudProps) {
  const chartPatterns = scan?.patterns.filter((p) => p.category === 'chart') ?? [];
  const candlePatterns = scan?.patterns.filter((p) => p.category === 'candlestick') ?? [];
  const total = scan?.patterns.length ?? 0;

  const byGroup = GROUP_ORDER.map((group) => ({
    group,
    items: chartPatterns.filter((p) => p.patternGroup === group),
  })).filter((g) => g.items.length > 0);

  const inline = placement === 'inline';

  return (
    <div
      className={
        inline
          ? 'relative z-10 w-full max-h-36 overflow-y-auto rounded-xl border border-[#FF1493]/40 bg-black/92 p-2.5 pt-3 font-mono shadow-[0_0_28px_rgba(255,20,147,0.25)] backdrop-blur-md pointer-events-auto'
          : 'absolute bottom-3 left-2 right-2 z-[55] max-h-[42%] overflow-visible rounded-xl border border-[#FF1493]/40 bg-black/92 p-3 pt-4 font-mono shadow-[0_0_28px_rgba(255,20,147,0.25)] backdrop-blur-md pointer-events-auto md:left-3 md:right-auto md:w-72 md:max-h-64'
      }
      id={`pattern-hud-${symbol}`}
      data-pattern-hud-placement={placement}
    >
      {onClose && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Close pattern scanner"
          title="Close pattern scanner"
          className="absolute top-2 right-2 z-[70] flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#FF1493] bg-[#1a0010] text-[#FF1493] shadow-[0_0_18px_rgba(255,20,147,0.55)] transition-all hover:scale-110 hover:bg-[#FF1493] hover:text-white"
        >
          <X size={16} strokeWidth={3} />
        </button>
      )}
      <div className={inline ? undefined : 'max-h-full overflow-y-auto'}>
      <div className="mb-2 flex items-center gap-2 overflow-hidden rounded-t-lg border-b border-[#BF00FF]/30 pb-2 pr-10">
        <Scan size={14} className="text-[#FF1493]" />
        <span className="text-[10px] font-black uppercase tracking-wider text-white">Pattern Scanner</span>
        <span className="ml-auto text-[10px] text-[#BF00FF]">{symbol}</span>
      </div>

      <p className="mb-2 text-[9px] leading-relaxed text-white/50">
        {!scan
          ? 'Loading candles… pattern scan runs as soon as bars arrive.'
          : total > 0
          ? `${total} live hit${total === 1 ? '' : 's'} on latest candles · neon lines trace outside candles only · nested cyan lines are retrace triangles along the same trendline`
          : `Scanned ${scan.scannedBars.toLocaleString()} bars · nothing forming on the latest candles`}
      </p>

      {byGroup.map(({ group, items }) => (
        <div key={group} className="mb-2">
          <p className={`mb-1 inline-block rounded border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest ${GROUP_BADGE[group]}`}>
            {PATTERN_GROUP_LABELS[group]}
          </p>
          <div className="mt-1 space-y-1">
            {items.map((p, i) => {
              const Icon = DIRECTION_ICON[p.direction];
              return (
                <div key={`${group}-${p.id}-${p.startIndex}-${p.time}-${i}`} className="flex items-center gap-1.5 rounded border border-[#FF00CC]/15 bg-[#BF00FF]/5 px-2 py-1 text-[10px]">
                  <Icon size={10} className={p.scale === 'nested' ? 'text-[#00D9FF]' : 'text-[#FF1493]'} />
                  <span className="flex-1 truncate text-white/90">{p.label}</span>
                  {p.scale === 'nested' && (
                    <span className="rounded border border-[#00D9FF]/50 px-1 text-[7px] font-bold uppercase tracking-widest text-[#00D9FF]">
                      Nested
                    </span>
                  )}
                  <span className="text-[#9D00FF]">{Math.round(p.confidence * 100)}%</span>
                  {onDismissPattern ? (
                    <button
                      type="button"
                      data-pattern-dismiss={chartPatternDismissKey(p)}
                      aria-label={`Remove ${p.label} from this chart`}
                      title="Remove this pattern"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismissPattern(chartPatternDismissKey(p));
                      }}
                      className="flex h-4 w-4 items-center justify-center rounded-full border border-[#FF1493]/60 text-[#FF1493] hover:bg-[#FF1493] hover:text-white"
                    >
                      <X size={9} strokeWidth={3} />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {candlePatterns.length > 0 && (
        <div>
          <p className="mb-1 text-[8px] font-bold uppercase tracking-widest text-white/30">Latest Candlesticks</p>
          <div className="max-h-16 space-y-1 overflow-y-auto">
            {candlePatterns.map((p, i) => {
              const Icon = DIRECTION_ICON[p.direction];
              return (
                <div key={`candle-${p.id}-${p.time}-${i}`} className="flex items-center gap-1.5 rounded bg-white/5 px-2 py-1 text-[10px]">
                  <Icon size={10} className={p.direction === 'bullish' ? 'text-green-400' : p.direction === 'bearish' ? 'text-red-400' : 'text-yellow-400'} />
                  <span className="flex-1 truncate text-white/75">{p.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
