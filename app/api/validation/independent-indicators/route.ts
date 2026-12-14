import { NextResponse } from "next/server";
import { normalizeMasterCandles } from "../../../../lib/market-data/master-ohlc";
import { compareIndicatorsToIndependentReference, runIndependentIndicatorSelfTests } from "../../../../lib/indicator-independent-validation";

export const dynamic = "force-dynamic";

const SYMBOLS = ["XAUUSD", "XAGUSD"] as const;
const TIMEFRAMES = ["15m", "1h", "4h", "1d"] as const;

async function validateLive(symbol: (typeof SYMBOLS)[number], interval: (typeof TIMEFRAMES)[number]) {
  const url = new URL("https://biquote.io/api/" + symbol + "/ohlc");
  url.searchParams.set("interval", interval);
  url.searchParams.set("limit", "1000");
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error("BiQuote " + symbol + " " + interval + " returned HTTP " + response.status);
  const payload = await response.json() as { bars?: Array<Record<string, unknown>> };
  if (!Array.isArray(payload.bars)) throw new Error("BiQuote " + symbol + " " + interval + " response has no bars array.");
  const candles = normalizeMasterCandles(payload.bars, symbol);
  return {
    symbol,
    timeframe: interval,
    source: "BiQuote",
    providerBars: payload.bars.length,
    closedCandles: candles.length,
    ...compareIndicatorsToIndependentReference(candles),
  };
}

export async function GET() {
  try {
    const selfTests = runIndependentIndicatorSelfTests();
    const liveResults = await Promise.all(SYMBOLS.flatMap(symbol => TIMEFRAMES.map(interval => validateLive(symbol, interval))));
    const failed = liveResults.filter(result => !result.passed);
    return NextResponse.json({
      ok: selfTests.passed && failed.length === 0,
      phase: 13,
      name: "Independent EMA / RSI / MACD / ATR Calculation Validation",
      writesPerformed: 0,
      referenceMethod: "Separate loop-based reference calculations using TradingView's published EMA, Wilder RSI/RMA, MACD and ATR formulas; compared against GSAT production outputs on the same completed BiQuote candles.",
      referenceSources: [
        "https://www.tradingview.com/support/solutions/43000502589-moving-averages/",
        "https://www.tradingview.com/support/solutions/43000502338-relative-strength-index-rsi/",
        "https://www.tradingview.com/support/solutions/43000502344-moving-average-convergence-divergence-macd-indicator/",
        "https://www.tradingview.com/support/solutions/43000501823-average-true-range-atr/",
      ],
      selfTests,
      summary: {
        liveDatasets: liveResults.length,
        passedDatasets: liveResults.length - failed.length,
        failedDatasets: failed.length,
        indicatorComparisons: liveResults.reduce((sum, item) => sum + item.testedIndicators, 0),
        mismatches: liveResults.reduce((sum, item) => sum + item.mismatchCount, 0),
      },
      results: liveResults,
      limitation: "This verifies GSAT against an independent implementation of published calculation formulas using identical BiQuote candles. It does not claim a direct live-value match to TradingView charts; source feed, session boundaries, candle timestamps, and warm-up history must also match for that comparison.",
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      phase: 13,
      name: "Independent indicator validation",
      writesPerformed: 0,
      error: error instanceof Error ? error.message : "Independent indicator validation failed",
    }, { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
