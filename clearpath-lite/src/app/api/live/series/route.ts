import { fetchLiveCandles, fetchLiveQuote } from "@/lib/clearpathLive";
import { json, readSymbol } from "@/lib/marketRoute";

export async function GET(request: Request) {
  const symbol = readSymbol(request);
  if (!symbol) return json({ candles: [], unavailable: true, error: "invalid_symbol" }, 400);
  const interval = new URL(request.url).searchParams.get("interval") || "1h";
  if (!["15min", "1h", "4h", "1day"].includes(interval)) {
    return json({ candles: [], unavailable: true, error: "invalid_interval" }, 400);
  }
  const [quote, series] = await Promise.allSettled([
    fetchLiveQuote(symbol),
    fetchLiveCandles(symbol, interval, 100),
  ]);
  const candles = series.status === "fulfilled" && !series.value.error ? series.value.candles : [];
  const q = quote.status === "fulfilled" && !quote.value.unavailable ? quote.value : null;
  return json({
    symbol,
    candles,
    price: q ? q.price : null,
    vendor: (series.status === "fulfilled" ? series.value.vendor : undefined) || q?.vendor || null,
    source: "clearpathtrader.com",
    unavailable: candles.length === 0,
  }, candles.length === 0 ? 503 : 200);
}
