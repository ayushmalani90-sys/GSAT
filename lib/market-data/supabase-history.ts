import type { TechnicalCandle } from "../technical";

export type StoredBiquoteCandleRow = {
  symbol?: unknown;
  timeframe?: unknown;
  candle_open?: unknown;
  open_price?: unknown;
  high_price?: unknown;
  low_price?: unknown;
  close_price?: unknown;
  volume?: unknown;
  tick_volume?: unknown;
  source?: unknown;
  last_ingested_at?: unknown;
};

export type StoredHistoryResult = {
  candles: TechnicalCandle[];
  source: "Supabase BiQuote archive";
  pagesRead: number;
  storedRows: number;
  duplicatesRemoved: number;
  rejectedRows: number;
  firstCandleAt: string | null;
  lastCandleAt: string | null;
  lastIngestedAt: string | null;
};

const PAGE_SIZE = 1000;
const MAX_STORED_CANDLES = 50_000;
const TIMEFRAME_MS: Record<string, number> = {
  "15m": 15 * 60_000,
  "1h": 60 * 60_000,
  "4h": 4 * 60 * 60_000,
  "1d": 24 * 60 * 60_000,
};

function finite(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function normalizeStoredBiquoteRows(
  rows: StoredBiquoteCandleRow[],
  symbol: "XAUUSD" | "XAGUSD",
  timeframe: string,
): { candles: TechnicalCandle[]; duplicatesRemoved: number; rejectedRows: number; lastIngestedAt: string | null } {
  const interval = TIMEFRAME_MS[timeframe];
  if (!interval) throw new Error("Unsupported stored candle timeframe: " + timeframe);
  const unique = new Map<string, TechnicalCandle>();
  let rejectedRows = 0;
  let lastIngestedAt: string | null = null;

  for (const row of rows) {
    const t = typeof row.candle_open === "string" ? row.candle_open : "";
    const timestamp = Date.parse(t);
    const o = finite(row.open_price), h = finite(row.high_price), l = finite(row.low_price), c = finite(row.close_price);
    const volume = finite(row.volume), tickVolume = finite(row.tick_volume);
    const valid = row.symbol === symbol && row.timeframe === timeframe && row.source === "BiQuote" &&
      Number.isFinite(timestamp) && timestamp % interval === 0 &&
      o !== null && h !== null && l !== null && c !== null &&
      o > 0 && h >= Math.max(o, c, l) && l <= Math.min(o, c, h) &&
      (volume === null || volume >= 0) && (tickVolume === null || tickVolume >= 0);
    if (!valid) { rejectedRows += 1; continue; }

    unique.set(new Date(timestamp).toISOString(), {
      t: new Date(timestamp).toISOString(), o: o!, h: h!, l: l!, c: c!,
      ...(volume === null ? {} : { volume }),
      ...(tickVolume === null ? {} : { tickVolume }),
    });
    if (typeof row.last_ingested_at === "string" && Number.isFinite(Date.parse(row.last_ingested_at))) {
      if (!lastIngestedAt || Date.parse(row.last_ingested_at) > Date.parse(lastIngestedAt)) lastIngestedAt = row.last_ingested_at;
    }
  }

  const candles = [...unique.values()].sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  return { candles, duplicatesRemoved: Math.max(0, rows.length - rejectedRows - candles.length), rejectedRows, lastIngestedAt };
}

/**
 * Reads the accumulated, completed BiQuote archive through the read-only Supabase Data API.
 * Returns null only when the preview/runtime has not been configured with archive credentials.
 * A configured-but-failing archive throws; it never silently falls back to a shorter provider window.
 */
export async function fetchStoredBiquoteHistory(
  symbol: "XAUUSD" | "XAGUSD",
  timeframe: string,
): Promise<StoredHistoryResult | null> {
  const baseUrl = process.env.GSAT_HISTORY_SUPABASE_URL;
  const publishableKey = process.env.GSAT_HISTORY_SUPABASE_PUBLISHABLE_KEY;
  if (!baseUrl && !publishableKey) return null;
  if (!baseUrl || !publishableKey) throw new Error("Supabase history configuration is incomplete.");

  const allRows: StoredBiquoteCandleRow[] = [];
  let cursor: string | null = null;
  let pagesRead = 0;

  while (allRows.length < MAX_STORED_CANDLES) {
    const url = new URL("/rest/v1/gsat_market_candles", baseUrl);
    url.searchParams.set("select", "symbol,timeframe,candle_open,open_price,high_price,low_price,close_price,volume,tick_volume,source,last_ingested_at");
    url.searchParams.set("symbol", "eq." + symbol);
    url.searchParams.set("timeframe", "eq." + timeframe);
    url.searchParams.set("source", "eq.BiQuote");
    url.searchParams.set("order", "candle_open.desc");
    url.searchParams.set("limit", String(Math.min(PAGE_SIZE, MAX_STORED_CANDLES - allRows.length)));
    if (cursor) url.searchParams.set("candle_open", "lt." + cursor);

    const response = await fetch(url, {
      method: "GET",
      headers: { apikey: publishableKey, accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error("Supabase BiQuote history read failed (" + response.status + "): " + body.slice(0, 300));
    }
    const page = await response.json() as StoredBiquoteCandleRow[];
    pagesRead += 1;
    if (!Array.isArray(page)) throw new Error("Supabase history endpoint returned an invalid response.");
    if (page.length === 0) break;
    allRows.push(...page);

    const oldest = page.at(-1)?.candle_open;
    if (typeof oldest !== "string" || page.length < PAGE_SIZE) break;
    const nextCursor = oldest;
    if (nextCursor === cursor) throw new Error("Supabase history pagination cursor did not advance.");
    cursor = nextCursor;
  }

  const normalized = normalizeStoredBiquoteRows(allRows, symbol, timeframe);
  if (normalized.candles.length === 0) {
    throw new Error("Supabase BiQuote archive contains no valid " + symbol + " " + timeframe + " candles.");
  }
  return {
    candles: normalized.candles,
    source: "Supabase BiQuote archive",
    pagesRead,
    storedRows: allRows.length,
    duplicatesRemoved: normalized.duplicatesRemoved,
    rejectedRows: normalized.rejectedRows,
    firstCandleAt: normalized.candles[0]?.t ?? null,
    lastCandleAt: normalized.candles.at(-1)?.t ?? null,
    lastIngestedAt: normalized.lastIngestedAt,
  };
}
