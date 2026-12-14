import { NextResponse } from "next/server";
import { normalizeMasterCandles } from "../../../../lib/market-data/master-ohlc";

export const dynamic = "force-dynamic";

const CASES = [
  { symbol: "XAUUSD", interval: "15m", from: "2026-11-10T00:00:00Z", to: "2026-11-11T00:00:00Z" },
  { symbol: "XAGUSD", interval: "15m", from: "2026-11-10T00:00:00Z", to: "2026-11-11T00:00:00Z" },
  { symbol: "XAUUSD", interval: "1d", from: "2025-12-09T00:00:00Z", to: "2025-12-16T00:00:00Z" },
  { symbol: "XAGUSD", interval: "1d", from: "2025-12-09T00:00:00Z", to: "2025-12-16T00:00:00Z" },
  { symbol: "XAUUSD", interval: "1d", from: "2025-03-01T00:00:00Z", to: "2025-03-08T00:00:00Z" },
  { symbol: "XAGUSD", interval: "1d", from: "2025-03-01T00:00:00Z", to: "2025-03-08T00:00:00Z" },
] as const;

type ProviderPayload = {
  bars?: Array<Record<string, unknown>>;
  message?: string;
  error?: string;
  interval?: string;
  symbol?: string;
};

async function probe(testCase: (typeof CASES)[number]) {
  const url = new URL("https://biquote.io/api/" + testCase.symbol + "/ohlc");
  url.searchParams.set("interval", testCase.interval);
  url.searchParams.set("from", testCase.from);
  url.searchParams.set("to", testCase.to);
  url.searchParams.set("limit", "1000");

  const response = await fetch(url, {
    method: "GET",
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const body = await response.json().catch(() => null) as ProviderPayload | null;
  if (!response.ok) {
    return {
      ...testCase,
      httpStatus: response.status,
      status: "http_error",
      message: body?.message ?? body?.error ?? "Provider returned a non-JSON error response.",
      rawBars: null,
      closedBars: 0,
      validBars: 0,
      firstCandleAt: null,
      lastCandleAt: null,
      outOfRangeBars: null,
      invalidOhlcBars: null,
      duplicateTimestamps: null,
    };
  }

  const rawBars = Array.isArray(body?.bars) ? body.bars : [];
  const normalized = normalizeMasterCandles(rawBars, testCase.symbol);
  const start = Date.parse(testCase.from), end = Date.parse(testCase.to);
  const intervalMs = testCase.interval === "15m" ? 15 * 60_000 : 24 * 60 * 60_000;
  const seen = new Set<number>();
  let outOfRangeBars = 0, invalidOhlcBars = 0, duplicateTimestamps = 0, unalignedTimestamps = 0;
  for (const bar of rawBars) {
    const timestamp = Date.parse(String(bar.openTime ?? bar.t ?? ""));
    if (!Number.isFinite(timestamp) || timestamp < start || timestamp > end) outOfRangeBars += 1;
    if (seen.has(timestamp)) duplicateTimestamps += 1;
    seen.add(timestamp);
    const open = Number(bar.open ?? bar.o), high = Number(bar.high ?? bar.h);
    const low = Number(bar.low ?? bar.l), close = Number(bar.close ?? bar.c);
    if (![open, high, low, close].every(Number.isFinite) || open <= 0 ||
      high < Math.max(open, close, low) || low > Math.min(open, close, high)) invalidOhlcBars += 1;
    if (Number.isFinite(timestamp) && timestamp % intervalMs !== 0) unalignedTimestamps += 1;
  }
  const closedBars = rawBars.filter(bar => bar.isOpen !== true).length;
  const status = rawBars.length === 0 ? "no_data" :
    outOfRangeBars || invalidOhlcBars || duplicateTimestamps || unalignedTimestamps ? "data_quality_issue" :
    normalized.length === 0 ? "no_closed_bars" : "historical_data_returned";

  return {
    ...testCase,
    httpStatus: response.status,
    status,
    providerSymbol: body?.symbol ?? null,
    providerInterval: body?.interval ?? null,
    rawBars: rawBars.length,
    closedBars,
    validBars: normalized.length,
    firstCandleAt: normalized[0]?.t ?? null,
    lastCandleAt: normalized.at(-1)?.t ?? null,
    outOfRangeBars,
    invalidOhlcBars,
    duplicateTimestamps,
    unalignedTimestamps,
    message: body?.message ?? body?.error ?? null,
  };
}

export async function GET() {
  try {
    const results = await Promise.all(CASES.map(probe));
    const historicalCases = results.filter(result => result.status === "historical_data_returned").length;
    const qualityIssues = results.filter(result => result.status === "data_quality_issue" || result.status === "http_error").length;
    return NextResponse.json({
      ok: historicalCases === results.length && qualityIssues === 0,
      phase: 12,
      name: "Read-only BiQuote historical from/to range validation",
      writesPerformed: 0,
      source: "BiQuote",
      documentation: "https://biquote.io/docs/",
      summary: {
        cases: results.length,
        historicalDataReturned: historicalCases,
        noData: results.filter(result => result.status === "no_data").length,
        qualityIssues,
      },
      results,
      interpretation: "A successful HTTP response with no bars is not proof that the date-range parameters are unsupported. BiQuote treats the to timestamp as inclusive in the observed response; valid, closed candles must fall between from and to inclusive.",
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      phase: 12,
      name: "Read-only BiQuote historical from/to range validation",
      writesPerformed: 0,
      error: error instanceof Error ? error.message : "Provider range validation failed",
    }, { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
