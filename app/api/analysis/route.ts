import { NextResponse } from "next/server";
import { analyzeVerified } from "../../../lib/technical-advanced";
import type { TechnicalCandle } from "../../../lib/technical";
import { normalizeMasterCandles } from "../../../lib/market-data/master-ohlc";
import { ANALYSIS_SOURCE_POLICY, analysisSourceNote } from "../../../lib/analysis-source-policy";
import { classifyMarketRegime } from "../../../lib/market-regime";
import { calculateDmi } from "../../../lib/trend-quality";
import { calculateRegimePersistence } from "../../../lib/regime-persistence";
import { calculateRegimeTransition } from "../../../lib/regime-transition";
import { calculateMtfRegimeAlignment } from "../../../lib/mtf-regime-alignment";
import { calculateRegimeStability } from "../../../lib/regime-stability";
import { buildCrossMetalRegimeMatrix } from "../../../lib/cross-metal-regime";
import { calculateRegimeHistory } from "../../../lib/regime-history";
import { calculateRegimeTransitionQuality } from "../../../lib/regime-transition-quality";
import { calculateMarketBehaviour } from "../../../lib/market-behaviour";
import { fetchStoredBiquoteHistory } from "../../../lib/market-data/supabase-history";

type BiquoteTick = { symbol?: string; mid?: number; bid?: number; ask?: number; dayDiffPercent?: number; timestamp?: string; stale?: boolean; marketState?: string; quoteAgeSeconds?: number };
type CandleResponse = { bars?: Array<Record<string, unknown>>; message?: string; nextCursor?: string; next_cursor?: string };
const TIMEFRAMES = ["15m", "1H", "4H", "1D"] as const;
type Timeframe = (typeof TIMEFRAMES)[number];
type SymbolCode = "XAUUSD" | "XAGUSD";
const MAX_CANDLES = 10_000;
const PROVIDER_ROLLING_WINDOW: Record<Timeframe, number> = { "15m": 192, "1H": 168, "4H": 180, "1D": 500 };
const TF_AGGREGATION: Record<Timeframe, "15m" | "1h" | "4h" | "1d"> = { "15m": "15m", "1H": "1h", "4H": "4h", "1D": "1d" };

type HistoryResult = {
  candles: TechnicalCandle[];
  diagnostics: {
    source: "Supabase BiQuote archive" | "BiQuote rolling fallback";
    pagesRead: number;
    storedRows: number;
    duplicatesRemoved: number;
    rejectedRows: number;
    firstCandleAt: string | null;
    lastCandleAt: string | null;
    lastIngestedAt: string | null;
  };
};

async function fetchHistory(symbol: SymbolCode, interval: string): Promise<HistoryResult> {
  const stored = await fetchStoredBiquoteHistory(symbol, interval);
  if (stored) {
    return { candles: stored.candles, diagnostics: {
      source: stored.source, pagesRead: stored.pagesRead, storedRows: stored.storedRows,
      duplicatesRemoved: stored.duplicatesRemoved, rejectedRows: stored.rejectedRows,
      firstCandleAt: stored.firstCandleAt, lastCandleAt: stored.lastCandleAt,
      lastIngestedAt: stored.lastIngestedAt,
    }};
  }
  const all: Array<Record<string, unknown>> = [];
  const seen = new Set<string>();
  let cursor: string | null = null, pagesRead = 0;
  for (let page = 0; page < 20 && all.length < MAX_CANDLES; page += 1) {
    const url = new URL("https://biquote.io/api/" + symbol + "/ohlc");
    url.searchParams.set("interval", interval);
    url.searchParams.set("limit", String(Math.min(1000, MAX_CANDLES - all.length)));
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      if (all.length) break;
      throw new Error("BiQuote " + symbol + " " + interval + " candles unavailable (" + response.status + ")");
    }
    const data = (await response.json()) as CandleResponse;
    pagesRead += 1;
    if (!Array.isArray(data.bars) || data.bars.length === 0) break;
    all.push(...data.bars);
    const next = data.nextCursor ?? data.next_cursor ?? null;
    if (!next || seen.has(next)) break;
    seen.add(next); cursor = next;
  }
  const candles = normalizeMasterCandles(all, symbol).map(({ symbol: _symbol, volume, tickVolume, ...c }) => ({ ...c, volume, tickVolume }));
  return { candles, diagnostics: {
    source: "BiQuote rolling fallback", pagesRead, storedRows: 0,
    duplicatesRemoved: Math.max(0, all.length - candles.length),
    rejectedRows: Math.max(0, all.length - candles.length),
    firstCandleAt: candles[0]?.t ?? null, lastCandleAt: candles.at(-1)?.t ?? null, lastIngestedAt: null,
  }};
}

async function fetchBiquoteTick(symbol: SymbolCode) {
  const response = await fetch("https://biquote.io/api/" + symbol, { cache: "no-store" });
  if (!response.ok) throw new Error("BiQuote " + symbol + " quote unavailable (" + response.status + ")");
  const data = (await response.json()) as BiquoteTick;
  if (!Number.isFinite(data.mid)) throw new Error("BiQuote returned an invalid " + symbol + " mid price");
  return data;
}

function analyzeWithHistory(candles: TechnicalCandle[]) {
  const sorted = [...candles].sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  return {
    ...analyzeVerified(sorted),
    regime: classifyMarketRegime(sorted),
    regimePersistence: calculateRegimePersistence(sorted),
    regimeTransition: calculateRegimeTransition(sorted),
    regimeStability: calculateRegimeStability(sorted),
    regimeHistory: calculateRegimeHistory(sorted),
    regimeTransitionQuality: calculateRegimeTransitionQuality(sorted),
    marketBehaviour: calculateMarketBehaviour(sorted),
    trendQuality: calculateDmi(sorted),
    historyWindow: {
      firstClosedCandleAt: sorted[0]?.t ?? null,
      lastClosedCandleAt: sorted.at(-1)?.t ?? null,
      sampleCount: sorted.length,
      ema200Ready: sorted.length >= 200,
    },
  };
}

type MtfBundle = {
  analysis: Record<Timeframe, ReturnType<typeof analyzeWithHistory>>;
  history: Record<Timeframe, HistoryResult["diagnostics"]>;
};

async function buildMtf(symbol: SymbolCode): Promise<MtfBundle> {
  const fetched = await Promise.all(TIMEFRAMES.map(async (tf) => [tf, await fetchHistory(symbol, TF_AGGREGATION[tf])] as const));
  const analysis = {} as MtfBundle["analysis"];
  const history = {} as MtfBundle["history"];
  for (const [tf, result] of fetched) {
    analysis[tf] = analyzeWithHistory(result.candles);
    history[tf] = result.diagnostics;
  }
  return { analysis, history };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const timeframeParam = params.get("timeframe") ?? "1H";
  if (!(TIMEFRAMES as readonly string[]).includes(timeframeParam)) return NextResponse.json({ error: "Unsupported timeframe: " + timeframeParam }, { status: 400 });
  const timeframe = timeframeParam as Timeframe;
  try {
    const [goldTick, silverTick, goldMtf, silverMtf] = await Promise.all([
      fetchBiquoteTick("XAUUSD"), fetchBiquoteTick("XAGUSD"),
      buildMtf("XAUUSD"), buildMtf("XAGUSD"),
    ]);
    const gold = goldMtf.analysis[timeframe], silver = silverMtf.analysis[timeframe];
    const allSources = [...Object.values(goldMtf.history), ...Object.values(silverMtf.history)].map(x => x.source);
    const historySource = allSources.every(x => x === "Supabase BiQuote archive") ? "Supabase BiQuote archive" : "BiQuote rolling fallback";
    const sourceMode = "biquote-native-timeframe";
    return NextResponse.json({
      source: ANALYSIS_SOURCE_POLICY.liveQuotes,
      dataArchitecture: sourceMode,
      generatedAt: new Date().toISOString(), timeframe,
      feed: { gold: { ...goldTick, price: goldTick.mid, source: "BiQuote" }, silver: { ...silverTick, price: silverTick.mid, source: "BiQuote" } },
      history: {
        source: historySource, requestedLimit: MAX_CANDLES,
        documentedProviderRollingWindow: PROVIDER_ROLLING_WINDOW[timeframe],
        goldSamples: gold.historyWindow.sampleCount, silverSamples: silver.historyWindow.sampleCount,
        goldWindow: gold.historyWindow, silverWindow: silver.historyWindow,
        archive: { gold: goldMtf.history, silver: silverMtf.history },
      },
      gold: { intraday: gold }, silver: { intraday: silver },
      mtf: { gold: goldMtf.analysis, silver: silverMtf.analysis },
      crossMetalRegime: buildCrossMetalRegimeMatrix(
        Object.fromEntries(TIMEFRAMES.map(tf => [tf, goldMtf.analysis[tf].regime.code])),
        Object.fromEntries(TIMEFRAMES.map(tf => [tf, silverMtf.analysis[tf].regime.code])),
        [...TIMEFRAMES],
      ),
      mtfRegimeAlignment: {
        gold: calculateMtfRegimeAlignment(Object.fromEntries(TIMEFRAMES.map(tf => [tf, goldMtf.analysis[tf].regime.code]))),
        silver: calculateMtfRegimeAlignment(Object.fromEntries(TIMEFRAMES.map(tf => [tf, silverMtf.analysis[tf].regime.code]))),
      },
      methodology: {
        note: analysisSourceNote(),
        indicators: "EMA 20/50/200 use close prices with SMA-seeded EMA recursion; RSI 14 uses Wilder RMA of gains/losses; MACD uses EMA 12/26 and EMA 9 signal; ATR 14 uses True Range smoothed with Wilder RMA.",
        advanced: "Structural zones use confirmed pivots and distance-independent strength; Fibonacci uses the latest qualifying alternating confirmed swing; Volume Profile distributes broker/tick volume across candle ranges and calculates a 70% value area; candlestick quality is geometric and not a win probability.",
        dataQuality: "Only completed BiQuote candles are analyzed. The Phase 12 preview reads the accumulated BiQuote archive from Supabase using a public read-only key and RLS-protected SELECT access; it never writes to the archive. The archive grows only from completed candles actually returned by BiQuote and retained by the collector. Provider rolling windows still limit any new historical backfill. EMA200 remains unavailable on timeframes with fewer than 200 closed candles. The regime classifier uses a bounded 1,000-candle lookback; this preserves the EMA200 warm-up while avoiding repeated full-history calculations. First/last candle timestamps and ingestion diagnostics are returned for audit. OANDA is not used for calculations.",
        regimePersistence: "Regime persistence counts consecutive completed candles with the same rule-based regime classification, recalculated on each historical prefix. It is bounded to the latest 20 candles and reports 20+ when the lookback cap is reached. It describes recent continuity, not future persistence.",
        regimeTransitionQuality: "Historical directional regime changes are evaluated at 5/10/20 completed-candle horizons using close-to-close returns and Wilder ATR normalization. Same-direction strength-tier changes are not counted as new directional transitions. Samples may overlap and are not independent; metrics exclude transaction costs and do not imply predictive probability.",
        marketBehaviour: "Phase 11 groups completed candles by the existing rule-based regime classifier using its bounded 1,000-candle lookback, summarizes regime frequency/duration and ATR percentage by regime, counts closes outside the preceding 20-candle range and their 5-candle re-entry rate, and measures whether 1.5x ATR expansion is followed by at least a 1 ATR close-to-close move over five candles. These are retrospective, overlapping observations—not forecasts or trading signals.",
        display: "TradingView OANDA widgets remain display-only. No OANDA API is used.",
      },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "BiQuote analysis unavailable" }, { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
