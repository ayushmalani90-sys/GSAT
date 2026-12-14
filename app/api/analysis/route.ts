import { NextResponse } from "next/server";
import { analyzeVerified } from "../../../lib/technical-advanced";
import type { TechnicalCandle } from "../../../lib/technical";
import { ANALYSIS_SOURCE_POLICY, analysisSourceNote } from "../../../lib/analysis-source-policy";
import { fetchStoredBiquoteHistory } from "../../../lib/market-data/supabase-history";
import { classifyMarketRegime } from "../../../lib/market-regime";
import { calculateDmi } from "../../../lib/trend-quality";
import { calculateMtfRegimeAlignment } from "../../../lib/mtf-regime-alignment";

type BiquoteTick = {
  symbol?: string; mid?: number; bid?: number; ask?: number;
  dayDiffPercent?: number; timestamp?: string; stale?: boolean;
  marketState?: string; quoteAgeSeconds?: number;
};
const TIMEFRAMES = ["15m", "1H", "4H", "1D"] as const;
type Timeframe = (typeof TIMEFRAMES)[number];
type SymbolCode = "XAUUSD" | "XAGUSD";
const TF_AGGREGATION: Record<Timeframe, "15m" | "1h" | "4h" | "1d"> = {
  "15m": "15m", "1H": "1h", "4H": "4h", "1D": "1d",
};

type HistoryResult = {
  candles: TechnicalCandle[];
  diagnostics: {
    source: "Supabase BiQuote archive";
    pagesRead: number;
    storedRows: number;
    duplicatesRemoved: number;
    rejectedRows: number;
    firstCandleAt: string | null;
    lastCandleAt: string | null;
    lastIngestedAt: string | null;
  };
};

async function fetchHistory(symbol: SymbolCode, timeframe: "15m" | "1h" | "4h" | "1d"): Promise<HistoryResult> {
  const stored = await fetchStoredBiquoteHistory(symbol, timeframe);
  if (!stored) {
    throw new Error("Supabase BiQuote archive is not configured; refusing to substitute a shorter provider window.");
  }
  if (stored.rejectedRows > 0 || stored.duplicatesRemoved > 0) {
    throw new Error(
      "Supabase BiQuote archive quality check failed for " + symbol + " " + timeframe +
      ": rejected=" + stored.rejectedRows + ", duplicates=" + stored.duplicatesRemoved,
    );
  }
  return {
    candles: stored.candles,
    diagnostics: {
      source: stored.source,
      pagesRead: stored.pagesRead,
      storedRows: stored.storedRows,
      duplicatesRemoved: stored.duplicatesRemoved,
      rejectedRows: stored.rejectedRows,
      firstCandleAt: stored.firstCandleAt,
      lastCandleAt: stored.lastCandleAt,
      lastIngestedAt: stored.lastIngestedAt,
    },
  };
}

async function fetchBiquoteTick(symbol: SymbolCode) {
  const response = await fetch("https://biquote.io/api/" + symbol, { cache: "no-store" });
  if (!response.ok) throw new Error("BiQuote " + symbol + " quote unavailable (" + response.status + ")");
  const data = (await response.json()) as BiquoteTick;
  if (!Number.isFinite(data.mid)) throw new Error("BiQuote returned an invalid " + symbol + " mid price");
  return data;
}

function analyzeWithHistory(result: HistoryResult) {
  const sorted = [...result.candles].sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  return {
    ...analyzeVerified(sorted),
    regime: classifyMarketRegime(sorted),
    trendQuality: calculateDmi(sorted),
    historyWindow: {
      firstClosedCandleAt: sorted[0]?.t ?? null,
      lastClosedCandleAt: sorted.at(-1)?.t ?? null,
      sampleCount: sorted.length,
      ema200Ready: sorted.length >= 200,
      lastIngestedAt: result.diagnostics.lastIngestedAt,
      source: result.diagnostics.source,
    },
  };
}

type MtfBundle = {
  analysis: Record<Timeframe, ReturnType<typeof analyzeWithHistory>>;
  history: Record<Timeframe, HistoryResult["diagnostics"]>;
};

async function buildMtf(symbol: SymbolCode): Promise<MtfBundle> {
  const fetched = await Promise.all(TIMEFRAMES.map(async tf => {
    const result = await fetchHistory(symbol, TF_AGGREGATION[tf]);
    return [tf, result] as const;
  }));
  const analysis = {} as MtfBundle["analysis"];
  const history = {} as MtfBundle["history"];
  for (const [tf, result] of fetched) {
    analysis[tf] = analyzeWithHistory(result);
    history[tf] = result.diagnostics;
  }
  return { analysis, history };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const timeframeParam = params.get("timeframe") ?? "1H";
  if (!(TIMEFRAMES as readonly string[]).includes(timeframeParam)) {
    return NextResponse.json({ error: "Unsupported timeframe: " + timeframeParam }, { status: 400 });
  }
  const timeframe = timeframeParam as Timeframe;
  try {
    const [goldTick, silverTick, goldMtf, silverMtf] = await Promise.all([
      fetchBiquoteTick("XAUUSD"),
      fetchBiquoteTick("XAGUSD"),
      buildMtf("XAUUSD"),
      buildMtf("XAGUSD"),
    ]);
    const gold = goldMtf.analysis[timeframe];
    const silver = silverMtf.analysis[timeframe];
    const mtfRegimeAlignment = {
      gold: calculateMtfRegimeAlignment(
        Object.fromEntries(TIMEFRAMES.map(tf => [tf, goldMtf.analysis[tf].regime.code])),
      ),
      silver: calculateMtfRegimeAlignment(
        Object.fromEntries(TIMEFRAMES.map(tf => [tf, silverMtf.analysis[tf].regime.code])),
      ),
    };

    return NextResponse.json({
      source: ANALYSIS_SOURCE_POLICY.liveQuotes,
      dataArchitecture: "biquote-native-timeframe",
      generatedAt: new Date().toISOString(),
      timeframe,
      feed: {
        gold: { ...goldTick, price: goldTick.mid, source: "BiQuote" },
        silver: { ...silverTick, price: silverTick.mid, source: "BiQuote" },
      },
      history: {
        source: "Supabase BiQuote archive",
        goldSamples: gold.historyWindow.sampleCount,
        silverSamples: silver.historyWindow.sampleCount,
        goldWindow: gold.historyWindow,
        silverWindow: silver.historyWindow,
        archive: { gold: goldMtf.history, silver: silverMtf.history },
      },
      gold: { intraday: gold },
      silver: { intraday: silver },
      mtf: { gold: goldMtf.analysis, silver: silverMtf.analysis },
      mtfRegimeAlignment,
      methodology: {
        note: analysisSourceNote(),
        indicators: "EMA 20/50/200 use close prices with SMA-seeded EMA recursion; RSI 14 uses Wilder RMA of gains/losses; MACD uses EMA 12/26 and EMA 9 signal; ATR 14 uses True Range smoothed with Wilder RMA.",
        advanced: "Structural zones use confirmed pivots and distance-independent strength; Fibonacci uses the latest qualifying alternating confirmed swing; Volume Profile distributes BiQuote tick-count proxy across candle ranges and calculates a 70% value area; candlestick quality is geometric and not a win probability.",
        dataQuality: "All technical calculations use completed BiQuote OHLC candles read from the Supabase archive. The analysis endpoint fails closed if archive access is missing or archive rows fail quality checks; it never silently falls back to the provider's shorter rolling window. EMA200 availability is shown from the actual candle count. First/last candle timestamps and archive ingestion timestamps are returned for audit. TradingView OANDA widgets remain display-only and are not used for calculations.",
        regime: "Market regime is a rule-based classification using EMA alignment and slope, Wilder ADX, 20-candle efficiency ratio and ATR compression. Strong/weak trend, consolidation and transition labels describe current structure; confidence is a rule-strength score, not a probability or forecast.",
        trendQuality: "DMI uses Wilder-smoothed +DI, -DI and ADX. ADX measures trend strength, not direction; directional pressure comes from the +DI/-DI spread.",
        display: "TradingView OANDA widgets remain display-only. No OANDA API is used.",
      },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "BiQuote analysis unavailable" },
      { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
