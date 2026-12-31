import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthGrid, shiftMonth, WEEKDAY_LABELS } from '../../lib/monthCalendar';

function monthTitle(year: number, monthIndex: number): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(
    new Date(year, monthIndex, 1),
  );
}

/** Readable month calendar. Does not invent market events. */
export function MonthCalendarPanel() {
  const [today, setToday] = useState(() => new Date());
  const [view, setView] = useState(() => {
    const current = new Date();
    return { year: current.getFullYear(), monthIndex: current.getMonth() };
  });

  useEffect(() => {
    const id = window.setInterval(() => setToday(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const cells = useMemo(() => monthGrid(view.year, view.monthIndex), [view.year, view.monthIndex]);
  const todayInView =
    today.getFullYear() === view.year && today.getMonth() === view.monthIndex ? today.getDate() : null;

  return (
    <section
      data-site-calendar-panel=""
      className="mb-6 rounded-3xl border border-[#00E5FF]/30 bg-[#050505] p-5"
      aria-label="Month calendar"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setView((prev) => shiftMonth(prev.year, prev.monthIndex, -1))}
          aria-label="Previous month"
          className="rounded-md border border-[#9D00FF]/50 p-1.5 text-[#9D00FF] hover:bg-[#9D00FF]/15"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <h2 className="text-sm font-black uppercase tracking-wider text-[#FF5A1F]">
          {monthTitle(view.year, view.monthIndex)}
        </h2>
        <button
          type="button"
          onClick={() => setView((prev) => shiftMonth(prev.year, prev.monthIndex, 1))}
          aria-label="Next month"
          className="rounded-md border border-[#9D00FF]/50 p-1.5 text-[#9D00FF] hover:bg-[#9D00FF]/15"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="py-1 font-mono text-[10px] font-black uppercase tracking-wider text-[#00E5FF]/80">
            {label}
          </div>
        ))}
        {cells.map((day, index) => {
          const isToday = day !== null && day === todayInView;
          return (
            <div
              key={`${view.year}-${view.monthIndex}-${index}`}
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
    </section>
  );
}
