import { NextResponse } from "next/server";
import { fetchStoredBiquoteHistory } from "../../../../lib/market-data/supabase-history";
import { calculateIndicatorWarmupStability, runIndicatorWarmupSelfTests } from "../../../../lib/indicator-warmup-stability";
import { compareIndicatorsToIndependentReference } from "../../../../lib/indicator-independent-validation";

export const dynamic = "force-dynamic";

const SYMBOLS = ["XAUUSD", "XAGUSD"] as const;
const TIMEFRAMES = ["15m", "1h", "4h", "1d"] as const;

export async function GET() {
  try {
    const selfTests = runIndicatorWarmupSelfTests();
    const results = await Promise.all(SYMBOLS.flatMap(async symbol =>
      Promise.all(TIMEFRAMES.map(async timeframe => {
        const history = await fetchStoredBiquoteHistory(symbol, timeframe);
        if (!history) throw new Error("Supabase archive is not configured; refusing to substitute a shorter provider window.");
        return {
          symbol,
          timeframe,
          source: history.source,
          storedRows: history.storedRows,
          pagesRead: history.pagesRead,
          duplicatesRemoved: history.duplicatesRemoved,
          rejectedRows: history.rejectedRows,
          lastIngestedAt: history.lastIngestedAt,
          archiveFormulaValidation: compareIndicatorsToIndependentReference(history.candles),
          ema200Ready: history.candles.length >= 200,
          ...calculateIndicatorWarmupStability(history.candles),
        };
      }))
    ));
    const flat = results.flat();
    const insufficient = flat.filter(item => item.sampleCount < 200);
    const invalid = flat.filter(item => item.rejectedRows > 0 || item.duplicatesRemoved > 0 || !item.archiveFormulaValidation.passed);
    return NextResponse.json({
      ok: selfTests.passed && flat.length === 8 && insufficient.length === 0 && invalid.length === 0,
      phase: 14,
      name: "Indicator Historical Warm-up and Stability Analysis",
      writesPerformed: 0,
      purpose: "Measure how EMA, RSI, MACD and ATR values change when calculated from shorter windows versus the full accumulated BiQuote archive.",
      selfTests,
      summary: {
        datasets: flat.length,
        datasetsWithAtLeast200Candles: flat.filter(item => item.sampleCount >= 200).length,
        datasetsBelow200Candles: insufficient.length,
        archiveRows: flat.reduce((sum, item) => sum + item.storedRows, 0),
        formulaComparisons: flat.reduce((sum, item) => sum + item.archiveFormulaValidation.testedIndicators, 0),
        formulaMismatches: flat.reduce((sum, item) => sum + item.archiveFormulaValidation.mismatchCount, 0),
        ema200ReadyDatasets: flat.filter(item => item.ema200Ready).length,
        rejectedRows: flat.reduce((sum, item) => sum + item.rejectedRows, 0),
        duplicatesRemoved: flat.reduce((sum, item) => sum + item.duplicatesRemoved, 0),
      },
      results: flat,
      methodology: "For each metal/timeframe, compare all eight production indicator outputs on the full Supabase archive against the independent Phase 13 reference implementation, then recalculate on the latest 200, 300, 500 and 1,000 candles where available. Report absolute and relative differences without imposing arbitrary pass thresholds. This is a sensitivity analysis, not a claim that the longest history is always the correct TradingView value.",
      limitation: "TradingView's exact live values still require matching its chart feed, candle session boundaries, closed-bar selection and historical warm-up. No production code or archive rows are modified.",
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      phase: 14,
      name: "Indicator warm-up and stability analysis",
      writesPerformed: 0,
      error: error instanceof Error ? error.message : "Warm-up stability analysis failed",
    }, { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
}
