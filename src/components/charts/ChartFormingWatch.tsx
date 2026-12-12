import React from 'react';
import { Radio, ChevronRight, X } from 'lucide-react';
import type { FormingPossibility, FormingStructureBrief } from '../../patterns/forming';

const STATUS_STYLE: Record<FormingPossibility['status'], string> = {
  forming: 'text-[#FF1493] border-[#FF1493]/50 bg-[#FF1493]/10',
  possible: 'text-[#BF00FF] border-[#BF00FF]/40 bg-[#BF00FF]/10',
  watch: 'text-[#9D00FF] border-[#9D00FF]/30 bg-[#9D00FF]/5',
};

interface ChartFormingWatchProps {
  symbol: string;
  brief: FormingStructureBrief | null;
  onClose?: () => void;
  /**
   * overlay = float on the candle canvas (phones + desktop).
   * inline kept for callers that still want document-flow panels.
   */
  placement?: 'overlay' | 'inline';
}

/** Live forming-pattern probabilities — per chart, every symbol and timeframe. */
export function ChartFormingWatch({ symbol, brief, onClose, placement = 'overlay' }: ChartFormingWatchProps) {
  const inline = placement === 'inline';

  return (
    <div
      className={
        inline
          ? 'relative z-10 w-full max-h-32 overflow-y-auto rounded-xl border border-[#BF00FF]/35 bg-black/92 p-2.5 pt-3 font-mono shadow-[0_0_24px_rgba(191,0,255,0.2)] backdrop-blur-md pointer-events-auto'
          : 'absolute top-12 left-2 right-2 z-[55] max-h-[40%] overflow-visible rounded-xl border border-[#BF00FF]/35 bg-black/92 p-3 pt-4 font-mono shadow-[0_0_24px_rgba(191,0,255,0.2)] backdrop-blur-md pointer-events-auto md:top-3 md:right-16 md:left-auto md:w-72 md:max-h-52'
      }
      id={`forming-watch-${symbol}`}
      data-forming-watch-placement={placement}
    >
      {onClose && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Close forming watch"
          title="Close forming watch"
          className="absolute top-2 right-2 z-[70] flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#BF00FF] bg-[#100018] text-[#BF00FF] shadow-[0_0_18px_rgba(191,0,255,0.55)] transition-all hover:scale-110 hover:bg-[#BF00FF] hover:text-white"
        >
          <X size={16} strokeWidth={3} />
        </button>
      )}
      <div className={inline ? undefined : 'max-h-full overflow-y-auto'}>
      <div className="mb-2 flex items-center gap-2 overflow-hidden rounded-t-lg border-b border-[#FF1493]/25 pb-2 pr-10">
        <Radio size={13} className="text-[#FF1493] animate-pulse" />
        <span className="text-[10px] font-black uppercase tracking-wider text-white">Forming Watch</span>
        <span className="ml-auto text-[9px] text-[#BF00FF]">{brief ? `${brief.symbol} · ${brief.timeframe}` : symbol}</span>
      </div>

      {brief?.clock.active && (
        <p className="mb-2 text-[9px] leading-relaxed text-[#FF00CC]/90">
          {brief.clock.type === '16-bar-retrace' ? '16' : '12'}-bar clock:{' '}
          <strong>
            {brief.clock.bar}/{brief.clock.total}
          </strong>{' '}
          — {brief.clock.reason}
        </p>
      )}

      {!brief || brief.possibilities.length === 0 ? (
        <p className="text-[9px] text-white/45">Scanning structure… ask C.P.T. Buddy what may be forming.</p>
      ) : (
        <div className="space-y-1 overflow-y-auto max-h-32">
          {brief.possibilities.map((p, i) => (
            <div
              key={`${p.id}-${p.scale ?? 'major'}-${p.startIndex ?? i}-${p.label}`}
              className={`rounded border px-2 py-1.5 text-[10px] ${STATUS_STYLE[p.status]}`}
            >
              <div className="flex items-center gap-1">
                <ChevronRight size={10} />
                <span className="font-bold uppercase tracking-wide">{p.status}</span>
                <span className="flex-1 truncate text-white/90">{p.label}</span>
                {p.scale === 'nested' && (
                  <span className="rounded border border-[#00D9FF]/50 px-1 text-[7px] font-bold uppercase tracking-widest text-[#00D9FF]">
                    Nested
                  </span>
                )}
                <span>{Math.round(p.probability * 100)}%</span>
              </div>
              <p className="mt-0.5 pl-3 text-[8px] text-white/50 leading-snug">{p.detail}</p>
            </div>
          ))}
        </div>
      )}

      <p className="mt-2 text-[8px] text-white/30">Possible only — not confirmed. Ask C.P.T. for detail.</p>
      </div>
    </div>
  );
}
