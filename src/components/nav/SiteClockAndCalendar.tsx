import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useAccessibleDialog } from '../../hooks/useAccessibleDialog';
import { monthGrid, shiftMonth, WEEKDAY_LABELS } from '../../lib/monthCalendar';

function formatClock(now: Date): { time: string; compact: string; zone: string } {
  const parts = new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZoneName: 'short',
  }).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value || '';
  const zone = pick('timeZoneName') || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const time = `${pick('hour')}:${pick('minute')}:${pick('second')} ${pick('dayPeriod')}`.trim();
  const compact = `${pick('hour')}:${pick('minute')} ${pick('dayPeriod')}`.trim();
  return { time, compact, zone };
}

function monthTitle(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(year, monthIndex, 1),
  );
}

export function SiteClockAndCalendar({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState(() => new Date());
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => {
    const today = new Date();
    return { year: today.getFullYear(), monthIndex: today.getMonth() };
  });
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useAccessibleDialog(dialogRef, {
    open,
    onClose: () => setOpen(false),
    initialFocusRef: closeRef,
  });

  const clock = useMemo(() => formatClock(now), [now]);
  const cells = useMemo(() => monthGrid(view.year, view.monthIndex), [view.year, view.monthIndex]);
  const today = now;
  const todayInView =
    today.getFullYear() === view.year && today.getMonth() === view.monthIndex ? today.getDate() : null;

  const openCalendar = () => {
    const current = new Date();
    setView({ year: current.getFullYear(), monthIndex: current.getMonth() });
    setOpen(true);
  };

  return (
    <div
      className="flex min-w-0 items-center gap-1.5"
      data-site-clock-calendar=""
    >
      <time
        dateTime={now.toISOString()}
        data-site-clock=""
        title={`Current time (${clock.zone})`}
        className={`shrink-0 rounded-md border border-[#00E5FF]/45 bg-[#050505] px-1.5 py-1 font-mono font-bold tabular-nums text-[#00E5FF] ${
          compact ? 'text-[10px]' : 'text-[11px] sm:text-xs'
        }`}
      >
        <span className="sm:hidden">{clock.compact}</span>
        <span className="hidden sm:inline">{clock.time}</span>
        <span className="ml-1 hidden text-[9px] font-black uppercase tracking-wider text-[#9D00FF] md:inline">
          {clock.zone}
        </span>
      </time>

      <button
        type="button"
        data-site-calendar-toggle=""
        onClick={openCalendar}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-[#FF1493]/55 bg-[#050505] px-1.5 py-1 font-black uppercase tracking-wider text-[#FF1493] hover:border-[#FF5A1F] hover:text-[#FF5A1F] ${
          compact ? 'text-[10px]' : 'text-[10px] sm:text-[11px]'
        }`}
      >
        <CalendarDays size={compact ? 12 : 14} aria-hidden="true" />
        <span>Calendar</span>
      </button>

      {open && typeof document !== 'undefined' ? createPortal(
        <div
          className="fixed inset-0 z-[240] flex items-start justify-center bg-black/70 px-3 py-16 sm:items-center sm:py-8"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="site-calendar-title"
            data-site-calendar=""
            className="w-full max-w-md rounded-2xl border border-[#00E5FF]/40 bg-[#050505] p-4 shadow-[0_0_40px_rgba(157,0,255,0.28)]"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2
                id="site-calendar-title"
                className="text-sm font-black uppercase tracking-[0.16em] text-white"
              >
                Calendar
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close calendar"
                className="rounded-md border border-white/15 p-1 text-zinc-300 hover:text-white"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <p className="mb-3 font-mono text-xs text-[#00E5FF]">
              {today.toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
              {' · '}
              {clock.time} {clock.zone}
            </p>

            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setView((prev) => shiftMonth(prev.year, prev.monthIndex, -1))}
                aria-label="Previous month"
                className="rounded-md border border-[#9D00FF]/50 p-1.5 text-[#9D00FF] hover:bg-[#9D00FF]/15"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <p className="text-sm font-black uppercase tracking-wider text-[#FF5A1F]">
                {monthTitle(view.year, view.monthIndex)}
              </p>
              <button
                type="button"
                onClick={() => setView((prev) => shiftMonth(prev.year, prev.monthIndex, 1))}
                aria-label="Next month"
                className="rounded-md border border-[#9D00FF]/50 p-1.5 text-[#9D00FF] hover:bg-[#9D00FF]/15"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center" role="grid" aria-label={monthTitle(view.year, view.monthIndex)}>
              {WEEKDAY_LABELS.map((label) => (
                <div
                  key={label}
                  className="py-1 font-mono text-[10px] font-black uppercase tracking-wider text-[#00E5FF]/80"
                >
                  {label}
                </div>
              ))}
              {cells.map((day, index) => {
                const isToday = day !== null && day === todayInView;
                return (
                  <div
                    key={`${view.year}-${view.monthIndex}-${index}`}
                    role="gridcell"
                    aria-current={isToday ? 'date' : undefined}
                    className={`min-h-9 rounded-md py-1.5 font-mono text-sm tabular-nums ${
                      day === null
                        ? 'text-transparent'
                        : isToday
                          ? 'bg-[#FF1493]/25 font-black text-[#FF1493] ring-1 ring-[#FF1493]'
                          : 'bg-white/5 text-zinc-100'
                    }`}
                  >
                    {day ?? '·'}
                  </div>
                );
              })}
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
