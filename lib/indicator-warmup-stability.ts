import { calculateIndicators, type TechnicalCandle } from "./technical-reference";

const WINDOWS = [200, 300, 500, 1000] as const;
const KEYS = ["ema20", "ema50", "ema200", "rsi14", "macd", "macdSignal", "macdHistogram", "atr14"] as const;
type Key = (typeof KEYS)[number];

function relativeDifference(value: number | null, baseline: number | null) {
  if (value == null || baseline == null) return null;
  return Math.abs(value - baseline) / Math.max(Math.abs(baseline), 1e-12) * 100;
}

export function calculateIndicatorWarmupStability(candles: TechnicalCandle[]) {
  const sorted = [...candles]
    .filter(candle => [candle.o, candle.h, candle.l, candle.c].every(Number.isFinite) && Number.isFinite(Date.parse(candle.t)))
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const baseline = calculateIndicators(sorted);
  const comparisons = WINDOWS
    .filter(window => sorted.length >= window)
    .map(window => {
      const values = calculateIndicators(sorted.slice(-window));
      const indicators = KEYS.map(key => {
        const value = values[key];
        const reference = baseline[key];
        return {
          indicator: key,
          windowValue: value,
          fullHistoryValue: reference,
          absoluteDifference: value == null || reference == null ? null : Math.abs(value - reference),
          relativeDifferencePct: relativeDifference(value, reference),
          available: value != null && reference != null,
        };
      });
      return {
        candlesUsed: window,
        firstCandleAt: sorted.at(-window)?.t ?? null,
        lastCandleAt: sorted.at(-1)?.t ?? null,
        availableIndicators: indicators.filter(item => item.available).length,
        indicators,
      };
    });
  return {
    sampleCount: sorted.length,
    firstCandleAt: sorted[0]?.t ?? null,
    lastCandleAt: sorted.at(-1)?.t ?? null,
    baseline: {
      method: "Full available archive history",
      indicators: baseline,
    },
    windowsCompared: comparisons.map(item => item.candlesUsed),
    comparisons,
    interpretation: "Window drift is descriptive: it measures how much indicator values change when calculations start from shorter history. It is not an accuracy score. More history can change EMA initialization and Wilder smoothing; the full archive calculation is the GSAT baseline.",
  };
}

export function runIndicatorWarmupSelfTests() {
  const stable: TechnicalCandle[] = Array.from({ length: 1200 }, (_, index) => {
    const close = 2000 + Math.sin(index / 15) * 2 + Math.cos(index / 37);
    return {
      t: new Date(Date.UTC(2025, 0, 1) + index * 15 * 60_000).toISOString(),
      o: close - 0.2,
      h: close + 0.8,
      l: close - 0.9,
      c: close,
    };
  });
  const full = calculateIndicatorWarmupStability(stable);
  if (full.sampleCount !== 1200 || full.windowsCompared.join(",") !== "200,300,500,1000") {
    throw new Error("Warm-up window coverage test failed.");
  }
  const short = calculateIndicatorWarmupStability(stable.slice(0, 199));
  if (short.comparisons.length !== 0 || short.baseline.indicators.ema200 !== null) {
    throw new Error("Insufficient-history warm-up boundary test failed.");
  }
  const reversed = calculateIndicatorWarmupStability([...stable].reverse());
  if (reversed.baseline.indicators.ema200 !== full.baseline.indicators.ema200) {
    throw new Error("Warm-up analysis must be invariant to input ordering.");
  }
  return { passed: true, cases: 3 };
}
