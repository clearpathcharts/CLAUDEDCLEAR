import type { Candle } from "@/lib/marketData";

export const CLEARPATH_LIVE_ORIGIN =
  process.env.CLEARPATH_LIVE_API_BASE?.replace(/\/$/, "") ||
  "https://clearpathtrader.com";

export type LiveQuote = {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePct: number;
  vendor?: string;
  unavailable?: boolean;
  error?: string;
};

function num(v: unknown): number {
  if (v === null || v === undefined || v === "" || typeof v === "boolean") return NaN;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : NaN;
}

function parseTime(v: unknown): number {
  if (typeof v !== "string" || !v) return NaN;
  let value = v.trim().replace(" ", "T");
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) value += "T00:00:00Z";
  else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value)) value += "Z";
  return Date.parse(value);
}

function invalidData(data: Record<string, unknown>): boolean {
  const provenance = (data.provenance && typeof data.provenance === "object"
    ? data.provenance : {}) as Record<string, unknown>;
  const sources = [data.vendor, data.source, provenance.provider, provenance.priceSource]
    .filter((v): v is string => typeof v === "string").join(" ");
  return data.unavailable === true || data.status === "error" ||
    data.demo === true || data.isDemo === true || data.synthetic === true ||
    provenance.synthetic === true || provenance.isDemo === true ||
    /demo|mock|synthetic|simulated|generated/i.test(sources);
}

export async function fetchLiveQuote(symbol: string): Promise<LiveQuote> {
  const url = `${CLEARPATH_LIVE_ORIGIN}/api/quote?symbol=${encodeURIComponent(symbol)}`;
  const res = await fetch(url, {
    cache: "no-store",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
        return {
      symbol,
      name: "DATA UNAVAILABLE",
      price: 0,
      change: 0,
      changePct: 0,
      unavailable: true,
      error: `HTTP ${res.status}`,
    };
  }
  const data = (await res.json()) as Record<string, unknown>;
  if (invalidData(data)) {
    return { symbol, name: symbol, price: 0, change: 0, changePct: 0, unavailable: true };
  }
  const price = num(data.price ?? data.close);
  const change = num(data.change);
  const changePct = num(data.percent_change ?? data.percentChange);
  return {
    symbol: String(data.symbol || symbol),
    name: String(data.name || symbol),
    price: Number.isFinite(price) ? price : 0,
    change: Number.isFinite(change) ? change : 0,
    changePct: Number.isFinite(changePct) ? changePct : 0,
    vendor: typeof data.vendor === "string" ? data.vendor : undefined,
    unavailable: !Number.isFinite(price) || price <= 0,
  };
}

export async function fetchLiveCandles(
  symbol: string,
  interval = "1h",
  limit = 100,
): Promise<{ candles: Candle[]; vendor?: string; error?: string }> {
  const url = `${CLEARPATH_LIVE_ORIGIN}/api/candles?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`;
  const res = await fetch(url, {
    cache: "no-store",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) {
        return {
      candles: [],
      error: `HTTP ${res.status}`,
    };
  }
  const data = (await res.json()) as {
    values?: Array<Record<string, unknown>>;
    vendor?: string;
    provenance?: { provider?: string };
  };
  if (invalidData(data as unknown as Record<string, unknown>)) {
    return { candles: [], error: "unavailable" };
  }
  const values = Array.isArray(data.values) ? data.values : [];
  const candles: Candle[] = values
    .map((row) => {
      const t = parseTime(row.datetime || row.date);
      return {
        t: Number.isFinite(t) ? t : 0,
        o: num(row.open),
        h: num(row.high),
        l: num(row.low),
        c: num(row.close),
      };
    })
    .filter((c) => c.t > 0 && [c.o, c.h, c.l, c.c].every((n) => Number.isFinite(n) && n > 0) &&
      c.h >= Math.max(c.o, c.c, c.l) && c.l <= Math.min(c.o, c.c))
    .sort((a, b) => a.t - b.t);

  return {
    candles,
    vendor: data.vendor || data.provenance?.provider,
  };
}
