import { normalizeStoredBiquoteRows } from "./supabase-history";
import type { StoredBiquoteCandleRow } from "./supabase-history";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

export function runStoredHistoryTests() {
  const base: StoredBiquoteCandleRow = {
    symbol: "XAUUSD", timeframe: "15m", candle_open: "2026-01-01T00:00:00.000Z",
    open_price: 100, high_price: 103, low_price: 99, close_price: 102,
    volume: 12, tick_volume: 8, source: "BiQuote", last_ingested_at: "2026-01-01T00:16:00.000Z",
  };
  const normalized = normalizeStoredBiquoteRows([
    { ...base, candle_open: "2026-01-01T00:15:00.000Z" },
    base,
    { ...base, close_price: 102.5 },
    { ...base, source: "OtherFeed", candle_open: "2026-01-01T00:30:00.000Z" },
    { ...base, candle_open: "2026-01-01T00:07:00.000Z" },
    { ...base, high_price: 98, candle_open: "2026-01-01T00:45:00.000Z" },
  ], "XAUUSD", "15m");
  assert(normalized.candles.length === 2, "Valid, unique aligned BiQuote candles should be retained.");
  assert(normalized.candles[0].t === "2026-01-01T00:00:00.000Z", "Stored candles must be sorted oldest first.");
  assert(normalized.duplicatesRemoved === 1, "Duplicate candle opens must be counted.");
  assert(normalized.rejectedRows === 3, "Wrong source, misaligned timestamps and invalid OHLC must be rejected.");
  assert(normalized.lastIngestedAt === "2026-01-01T00:16:00.000Z", "Latest ingestion timestamp must be retained.");

  let unsupportedRejected = false;
  try { normalizeStoredBiquoteRows([], "XAUUSD", "1w"); } catch { unsupportedRejected = true; }
  assert(unsupportedRejected, "Unsupported timeframes must fail closed.");

  return { passed: true, cases: 6, retained: normalized.candles.length, rejected: normalized.rejectedRows };
}
