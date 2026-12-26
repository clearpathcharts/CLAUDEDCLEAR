"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { Candle } from "@/lib/marketData";
import { lessonIds, type LessonId } from "@/lib/lessons";
import type { Language, TextKey, Translate } from "@/lib/i18n";

type Series = {
  symbol: string;
  candles: Candle[];
  price: number | null;
  unavailable: boolean;
  source: string;
};

const markets: { symbol: string; name: TextKey }[] = [
  { symbol: "BTC/USD", name: "btc" },
  { symbol: "ETH/USD", name: "eth" },
  { symbol: "XAU/USD", name: "gold" },
  { symbol: "EUR/USD", name: "eur" },
  { symbol: "2330:TWSE", name: "tsmc" },
  { symbol: "AAPL", name: "apple" },
];

const intervals: { id: string; name: TextKey }[] = [
  { id: "15min", name: "tf15" },
  { id: "1h", name: "tf1h" },
  { id: "4h", name: "tf4h" },
  { id: "1day", name: "tf1d" },
];

function formatPrice(n: number, lang: Language) {
  return new Intl.NumberFormat(lang === "fil" ? "en-PH" : lang, {
    minimumFractionDigits: n < 10 ? 4 : 2,
    maximumFractionDigits: n < 10 ? 5 : 2,
  }).format(n);
}

function formatTime(t: number, lang: Language) {
  return new Intl.DateTimeFormat(lang === "fil" ? "en-PH" : lang, {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    hour12: false, timeZone: "UTC",
  }).format(t);
}

export function Practice({ t, lang, initialPattern, onReview }: {
  t: Translate; lang: Language; initialPattern: LessonId; onReview: (id: LessonId) => void;
}) {
  const [pattern, setPattern] = useState<LessonId>(initialPattern);
  const [symbol, setSymbol] = useState("BTC/USD");
  const [custom, setCustom] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  const [interval, setIntervalValue] = useState("1h");
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<{ key: string; data: Series | null } | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [message, setMessage] = useState<TextKey | null>(null);
  const [cursor, setCursor] = useState(0);
  const [width, setWidth] = useState(800);
  const chartRef = useRef<HTMLDivElement>(null);
  const key = `${symbol}|${interval}`;

  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    async function load() {
      if (busy) return;
      busy = true;
      try {
        const res = await fetch(`/api/live/series?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}`, {
          cache: "no-store", signal: controller.signal,
        });
        const data = await res.json() as Series;
        if (!res.ok || data.unavailable || !Array.isArray(data.candles) || data.candles.length === 0) {
          throw new Error("unavailable");
        }
        if (!controller.signal.aborted) {
          setResult({ key: `${symbol}|${interval}`, data });
          const times = new Set(data.candles.slice(-60).map((c) => c.t));
          setSelected((old) => old.every((time) => times.has(time)) ? old : []);
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ key: `${symbol}|${interval}`, data: null });
          setSelected([]);
          setMessage(null);
        }
      } finally {
        busy = false;
      }
    }
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [symbol, interval, reload]);

  const current = result?.key === key ? result : null;
  const data = current?.data ?? null;
  const candles = useMemo(() => data?.candles.slice(-60) ?? [], [data]);

  useEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(Math.max(240, el.clientWidth)));
    observer.observe(el);
    setWidth(Math.max(240, el.clientWidth));
    return () => observer.disconnect();
  }, [data]);

  function clearCount() {
    setSelected([]);
    setMessage(null);
  }

  function changeSymbol(next: string) {
    clearCount();
    setCursor(0);
    setResult(null);
    setSymbol(next);
    if (next === symbol) setReload((n) => n + 1);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next = custom.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9./:=_^-]{0,31}$/.test(next)) {
      setMessage("invalidSymbol");
      return;
    }
    changeSymbol(next);
  }

  function choose(index: number) {
    const c = candles[index];
    if (!c || selected.length >= 4) return;
    const previousTime = selected[selected.length - 1];
    if (previousTime !== undefined) {
      if (c.t <= previousTime) {
        setMessage("orderError");
        return;
      }
      const previous = candles.find((item) => item.t === previousTime);
      if (pattern === "four-up-three-down" && previous) {
        if ((direction === "up" && c.c <= previous.c) || (direction === "down" && c.c >= previous.c)) {
          setMessage("directionError");
          return;
        }
      }
    }
    setSelected([...selected, c.t]);
    setMessage(null);
  }

  const height = width < 600 ? 340 : 450;
  const left = 10;
  const right = width < 600 ? 66 : 82;
  const top = 30;
  const bottom = 32;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const low = candles.length ? Math.min(...candles.map((c) => c.l)) : 0;
  const high = candles.length ? Math.max(...candles.map((c) => c.h)) : 1;
  const padding = (high - low) * 0.08 || Math.abs(high) * 0.001 || 1;
  const min = low - padding;
  const max = high + padding;
  const slot = plotW / Math.max(candles.length, 1);
  const x = (i: number) => left + slot * (i + 0.5);
  const y = (p: number) => top + ((max - p) / (max - min)) * plotH;
  const selectedIndices = selected.map((time) => candles.findIndex((c) => c.t === time)).filter((i) => i >= 0);
  const last = candles[candles.length - 1];
  const safeCursor = Math.min(cursor, Math.max(0, candles.length - 1));

  return (
    <section>
      <div className="page-heading">
        <h1>{t("practice")}</h1>
        <p>{t("practiceIntro")}</p>
      </div>

      <div className="practice-controls">
        <label htmlFor="practice-pattern">
          <span>{t("pattern")}</span>
          <select id="practice-pattern" aria-label={t("pattern")} value={pattern} onChange={(e) => { setPattern(e.target.value as LessonId); clearCount(); }}>
            {lessonIds.map((id) => <option key={id} value={id}>{t(`name.${id}`)}</option>)}
          </select>
        </label>
        <label htmlFor="practice-market">
          <span>{t("market")}</span>
          <select id="practice-market" aria-label={t("market")} value={customOpen ? "__custom" : symbol} onChange={(e) => {
            if (e.target.value === "__custom") {
              setCustomOpen(true);
            } else {
              setCustomOpen(false);
              changeSymbol(e.target.value);
            }
          }}>
            {markets.map((m) => <option key={m.symbol} value={m.symbol}>{m.symbol} — {t(m.name)}</option>)}
            <option value="__custom">{t("custom")}</option>
          </select>
        </label>
        <label className="timeframe" htmlFor="practice-timeframe">
          <span>{t("timeframe")}</span>
          <select id="practice-timeframe" aria-label={t("timeframe")} value={interval} onChange={(e) => {
            clearCount(); setCursor(0); setResult(null); setIntervalValue(e.target.value);
          }}>
            {intervals.map((i) => <option key={i.id} value={i.id}>{t(i.name)}</option>)}
          </select>
        </label>
      </div>

      {customOpen && (
        <form className="symbol-form" onSubmit={submit}>
          <label>
            <span className="sr-only">{t("symbol")}</span>
            <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t("symbolPlaceholder")} maxLength={32} autoComplete="off" />
          </label>
          <button className="button" type="submit">{t("load")}</button>
        </form>
      )}

      <div className="chart-card">
        <div className="chart-header">
          <div>
            <h2>{symbol}</h2>
            {data && <p className="muted">{t("source")}</p>}
          </div>
          <div className="chart-price">
            {data && last && (
              <div>
                <strong>{data.price !== null ? formatPrice(data.price, lang) : formatPrice(last.c, lang)}</strong>
                {data.price === null && <span className="muted small">{t("quoteUnavailable")} · {t("close")}</span>}
              </div>
            )}
            <button className="button subtle" disabled={!current} onClick={() => {
              setResult(null); setReload((n) => n + 1);
            }}>{t("refresh")}</button>
          </div>
        </div>

        {!current && <div className="chart-state" role="status"><span className="spinner" />{t("loadingData")}</div>}
        {current && !data && (
          <div className="chart-state" role="alert">
            <h3>{t("unavailable")}</h3>
            <p>{t("unavailableHelp")}</p>
            <button className="button" onClick={() => { setResult(null); setReload((n) => n + 1); }}>{t("retry")}</button>
          </div>
        )}
        {data && last && (
          <>
            <div className="live-chart" ref={chartRef}>
              <svg
                width={width} height={height} viewBox={`0 0 ${width} ${height}`}
                role="img" aria-label={t("chartLabel", { symbol })}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const px = e.clientX - rect.left;
                  if (px < left || px >= width - right) return;
                  const index = Math.floor((px - left) / slot);
                  if (index >= 0 && index < candles.length) {
                    setCursor(index);
                    choose(index);
                  }
                }}
              >
                {[0, 1, 2, 3, 4].map((i) => {
                  const price = max - ((max - min) * i) / 4;
                  return <g key={i}>
                    <line x1={left} x2={width - right} y1={y(price)} y2={y(price)} stroke="#ffffff" strokeOpacity=".08" />
                    <text x={width - right + 8} y={y(price) + 4} fill="#a6a6b5" fontSize="11">{formatPrice(price, lang)}</text>
                  </g>;
                })}
                {candles.map((c, i) => {
                  const color = c.c >= c.o ? "#00A8FF" : "#B026FF";
                  return <g key={c.t}>
                    <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth="1.2" />
                    <rect x={x(i) - Math.max(1, slot * .3)} y={Math.min(y(c.o), y(c.c))}
                      width={Math.max(2, slot * .6)} height={Math.max(1, Math.abs(y(c.o) - y(c.c)))}
                      fill={c.c >= c.o ? color : "#030307"} stroke={color} strokeWidth="1.1" />
                  </g>;
                })}
                {selectedIndices.length > 1 && (
                  <polyline points={selectedIndices.map((i) => `${x(i)},${y(candles[i].c)}`).join(" ")}
                    fill="none" stroke="#00FFFF" strokeWidth="1.3" strokeDasharray="4 4" pointerEvents="none" />
                )}
                {selectedIndices.map((i, n) => (
                  <g key={candles[i].t} pointerEvents="none">
                    <circle cx={x(i)} cy={Math.max(13, y(candles[i].h) - 14)} r="11" fill="#030307" stroke="#00FFFF" />
                    <text x={x(i)} y={Math.max(13, y(candles[i].h) - 14) + 4} textAnchor="middle" fill="#00FFFF" fontSize="12" fontWeight="600">{n + 1}</text>
                  </g>
                ))}
                <text x={left} y={height - 9} fill="#a6a6b5" fontSize="11">{formatTime(candles[0].t, lang)}</text>
                <text x={width - right} y={height - 9} textAnchor="end" fill="#a6a6b5" fontSize="11">{formatTime(last.t, lang)} {t("utc")}</text>
              </svg>
            </div>
            <div className="chart-footer muted">
              <span>{t("lastCandle")}: {formatTime(last.t, lang)} {t("utc")}</span>
              <span className="legend"><i className="legend-up" />{t("up")}<i className="legend-down" />{t("down")}</span>
            </div>
          </>
        )}
      </div>

      {data && (
        <div className="exercise">
          <div className="exercise-heading">
            <h2>{t("countTo4")}</h2>
            <span className="count" aria-live="polite">{t("count", { count: selected.length })}</span>
          </div>
          <p>{t(pattern === "four-up-three-down" ? "practiceFour" : "practicePattern")}</p>
          {pattern === "four-up-three-down" && (
            <div className="segmented" role="group" aria-label={t("direction")}>
              {(["up", "down"] as const).map((d) => (
                <button key={d} className={direction === d ? "active" : ""} aria-pressed={direction === d}
                  onClick={() => { setDirection(d); clearCount(); }}>{t(d)}</button>
              ))}
            </div>
          )}
          <div className="count-dots" aria-hidden="true">
            {[1, 2, 3, 4].map((n) => <span key={n} className={selected.length >= n ? "filled" : ""}>{n}</span>)}
          </div>
          {message && <p className="feedback error" role="status">{t(message)}</p>}
          {selected.length === 4 && <p className="feedback success" role="status">{t("done")}</p>}
          <div className="exercise-actions">
            <div className="button-row">
              <button className="button" disabled={!selected.length} onClick={() => { setSelected(selected.slice(0, -1)); setMessage(null); }}>{t("undo")}</button>
              <button className="button" disabled={!selected.length} onClick={clearCount}>{t("reset")}</button>
            </div>
            <button className="text-button" onClick={() => onReview(pattern)}>{t("review")}</button>
          </div>
          <details className="keyboard-select">
            <summary>{t("keyboard")}</summary>
            <div className="keyboard-row">
              <label>
                <span>{t("selectCandle")}: {safeCursor + 1} / {candles.length}</span>
                <input type="range" min={1} max={candles.length} value={safeCursor + 1}
                  onChange={(e) => setCursor(Number(e.target.value) - 1)} />
              </label>
              <button className="button" disabled={selected.length >= 4} onClick={() => choose(safeCursor)}>{t("addCandle")}</button>
            </div>
            {candles[safeCursor] && <p className="muted small">{formatTime(candles[safeCursor].t, lang)} {t("utc")} · {t("close")}: {formatPrice(candles[safeCursor].c, lang)}</p>}
          </details>
          <p className="muted small">{t("noPattern")}</p>
        </div>
      )}
      {!data && message && <p className="feedback error" role="status">{t(message)}</p>}
      <p className="disclaimer">{t("disclaimer")}</p>
    </section>
  );
}
