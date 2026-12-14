import { calculateRegimeTransitionQuality, isNewDirectionalRegime, summarizeTransitionOutcomes } from "./regime-transition-quality";
import type { TechnicalCandle } from "./technical";

function assert(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

export function runRegimeTransitionQualityTests() {
  const summary = summarizeTransitionOutcomes(5, [
    { direction: "up", returnPct: 1.2, atrMultiple: 0.6 },
    { direction: "down", returnPct: -0.4, atrMultiple: -0.2 },
    { direction: "up", returnPct: 0.8, atrMultiple: 0.4 },
  ]);
  assert(summary.sampleCount === 3, "All finite directional outcomes should be counted.");
  assert(summary.positiveFollowThrough === 2 && summary.positiveRatePct === 66.7, "Positive follow-through rate should be exact.");
  assert(summary.averageDirectionalReturnPct === 0.533, "Average directional return should be rounded to three decimals.");
  assert(summary.medianDirectionalReturnPct === 0.8, "Median directional return should be exact.");
  assert(summary.averageAtrMultiple === 0.267, "Average ATR multiple should be normalized and rounded.");

  assert(!isNewDirectionalRegime("WEAK_UPTREND", "STRONG_UPTREND"), "A same-direction strength-tier change must not count as a new directional transition.");
  assert(isNewDirectionalRegime("STRONG_UPTREND", "WEAK_DOWNTREND"), "A bullish-to-bearish direction reversal must count as a transition.");
  assert(isNewDirectionalRegime("CONSOLIDATION", "WEAK_UPTREND"), "A neutral-to-bullish directional change must count as a transition.");

  const empty = summarizeTransitionOutcomes(10, []);
  assert(empty.sampleCount === 0 && empty.positiveRatePct === null && empty.averageAtrMultiple === null, "Empty samples must not be presented as zero-percent quality.");

  const candles: TechnicalCandle[] = Array.from({ length: 40 }, (_, i) => {
    const close = 2000 + i * 2;
    return { t: new Date(Date.UTC(2026, 0, 1, 0, i * 15)).toISOString(), o: close - 1, h: close + 1, l: close - 2, c: close };
  });
  const short = calculateRegimeTransitionQuality(candles);
  assert(short.status === "insufficient_data" && short.classifiedCandles === 0, "Fewer than 60 candles must not produce regime transition statistics.");
  assert(short.horizons.every(x => x.sampleCount === 0 && x.positiveRatePct === null), "Insufficient history must withhold outcome rates.");

  const exactSixty = [...candles, ...Array.from({ length: 20 }, (_, i) => {
    const close = 2080 + i * 2;
    return { t: new Date(Date.UTC(2026, 0, 1, 10, (i + 40) * 15)).toISOString(), o: close - 1, h: close + 1, l: close - 2, c: close };
  })];
  const boundary = calculateRegimeTransitionQuality(exactSixty);
  assert(boundary.classifiedCandles === 1, "Exactly 60 valid candles must yield one classified candle.");

  const malformed = [...candles, { t: "not-a-date", o: 1, h: 2, l: 0, c: 1 }];
  const filtered = calculateRegimeTransitionQuality(malformed);
  assert(filtered.sourceCandles === 40, "Invalid timestamps must be excluded before classification.");

  return { passed: true, cases: 8, sample: summary, insufficient: short, boundaryClassifications: boundary.classifiedCandles };
}
