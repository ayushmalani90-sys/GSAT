import { NextResponse } from "next/server";
import { fetchStoredBiquoteHistory } from "../../../../lib/market-data/supabase-history";
import { normalizeMasterCandles } from "../../../../lib/market-data/master-ohlc";

export const dynamic = "force-dynamic";
const SYMBOLS = ["XAUUSD", "XAGUSD"] as const;
const TIMEFRAMES = ["15m", "1h", "4h", "1d"] as const;

async function compare(symbol: typeof SYMBOLS[number], timeframe: typeof TIMEFRAMES[number]) {
  const [archive, response] = await Promise.all([
    fetchStoredBiquoteHistory(symbol, timeframe),
    fetch("https://biquote.io/api/" + symbol + "/ohlc?interval=" + timeframe + "&limit=1000", { cache: "no-store", signal: AbortSignal.timeout(12_000) }),
  ]);
  if (!archive) throw new Error("Supabase archive is not configured.");
  if (!response.ok) throw new Error("BiQuote returned HTTP " + response.status);
  const payload = await response.json() as { bars?: Array<Record<string, unknown>> };
  if (!Array.isArray(payload.bars)) throw new Error("BiQuote response did not contain bars.");
  const provider = normalizeMasterCandles(payload.bars, symbol);
  const stored = new Map(archive.candles.map(c => [Date.parse(c.t), c]));
  let matched = 0, mismatches = 0, maxAbsDelta = 0;
  for (const candle of provider) {
    const archived = stored.get(Date.parse(candle.t));
    if (!archived) continue;
    matched += 1;
    const deltas = [Math.abs(archived.o - candle.o), Math.abs(archived.h - candle.h), Math.abs(archived.l - candle.l), Math.abs(archived.c - candle.c)];
    const max = Math.max(...deltas);
    maxAbsDelta = Math.max(maxAbsDelta, max);
    if (max > 1e-8) mismatches += 1;
  }
  return {
    symbol, timeframe, providerCandles: provider.length, archiveCandles: archive.candles.length,
    overlapMatched: matched, mismatchedCandles: mismatches,
    maxAbsOhlcDelta: Number(maxAbsDelta.toFixed(10)),
    status: matched === 0 ? "no_overlap" : mismatches === 0 ? "matched" : "mismatch",
    comparedProviderRange: { from: provider[0]?.t ?? null, through: provider.at(-1)?.t ?? null },
    archiveRange: { from: archive.firstCandleAt, through: archive.lastCandleAt },
  };
}

export async function GET() {
  try {
    const results = await Promise.all(SYMBOLS.flatMap(symbol => TIMEFRAMES.map(timeframe => compare(symbol, timeframe))));
    const totalCompared = results.reduce((sum, item) => sum + item.overlapMatched, 0);
    const totalMismatches = results.reduce((sum, item) => sum + item.mismatchedCandles, 0);
    const noOverlap = results.filter(item => item.status === "no_overlap").length;
    return NextResponse.json({
      ok: totalCompared > 0 && totalMismatches === 0 && noOverlap === 0,
      phase: 12, name: "Supabase Archive vs Live BiQuote OHLC Parity",
      source: "BiQuote", totalCompared, totalMismatches, noOverlap, results,
      limitation: "Only the provider's currently exposed rolling window is independently compared. Older stored candles cannot be re-verified against a live provider response if BiQuote no longer serves those timestamps.",
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json({ ok: false, phase: 12, error: error instanceof Error ? error.message : "Archive parity validation failed" }, { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
