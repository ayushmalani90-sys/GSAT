import { calculateIndicators, type TechnicalCandle } from "./technical-reference";

type IndicatorKey = "ema20" | "ema50" | "ema200" | "rsi14" | "macd" | "macdSignal" | "macdHistogram" | "atr14";

function mean(values: number[]): number | null {
  if (!values.length) return null;
  let total = 0;
  for (const value of values) total += value;
  return total / values.length;
}

// Independent reference implementation: explicit array/loop calculations,
// intentionally separate from the production indicator functions.
function referenceEma(values: number[], length: number): number | null {
  if (values.length < length || length < 1) return null;
  let previous = mean(values.slice(0, length));
  if (previous == null) return null;
  const multiplier = 2 / (length + 1);
  for (let index = length; index < values.length; index += 1) {
    previous = previous + multiplier * (values[index] - previous);
  }
  return previous;
}

function referenceEmaSeries(values: number[], length: number): Array<number | null> {
  const output: Array<number | null> = Array(values.length).fill(null);
  if (values.length < length) return output;
  let previous = mean(values.slice(0, length));
  if (previous == null) return output;
  output[length - 1] = previous;
  const multiplier = 2 / (length + 1);
  for (let index = length; index < values.length; index += 1) {
    previous = previous + multiplier * (values[index] - previous);
    output[index] = previous;
  }
  return output;
}

function referenceRma(values: number[], length: number): number | null {
  if (values.length < length || length < 1) return null;
  let previous = mean(values.slice(0, length));
  if (previous == null) return null;
  for (let index = length; index < values.length; index += 1) {
    previous += (values[index] - previous) / length;
  }
  return previous;
}

function referenceRsi(closes: number[], length: number): number | null {
  if (closes.length <= length) return null;
  const upward: number[] = [];
  const downward: number[] = [];
  for (let index = 1; index < closes.length; index += 1) {
    const movement = closes[index] - closes[index - 1];
    upward.push(movement > 0 ? movement : 0);
    downward.push(movement < 0 ? -movement : 0);
  }
  const averageUp = referenceRma(upward, length);
  const averageDown = referenceRma(downward, length);
  if (averageUp == null || averageDown == null) return null;
  if (averageUp === 0 && averageDown === 0) return 50;
  if (averageDown === 0) return 100;
  if (averageUp === 0) return 0;
  const relativeStrength = averageUp / averageDown;
  return 100 - 100 / (1 + relativeStrength);
}

function referenceMacd(closes: number[]) {
  const fast = referenceEmaSeries(closes, 12);
  const slow = referenceEmaSeries(closes, 26);
  const macdValues: number[] = [];
  for (let index = 0; index < closes.length; index += 1) {
    if (fast[index] != null && slow[index] != null) macdValues.push(fast[index]! - slow[index]!);
  }
  const signal = referenceEma(macdValues, 9);
  const line = macdValues.at(-1) ?? null;
  return { line, signal, histogram: line == null || signal == null ? null : line - signal };
}

function referenceAtr(candles: TechnicalCandle[], length: number): number | null {
  if (candles.length < length) return null;
  const ranges: number[] = [];
  for (let index = 0; index < candles.length; index += 1) {
    const candle = candles[index];
    const previousClose = candles[index - 1]?.c;
    const intrabar = candle.h - candle.l;
    const highGap = previousClose == null ? 0 : Math.abs(candle.h - previousClose);
    const lowGap = previousClose == null ? 0 : Math.abs(candle.l - previousClose);
    ranges.push(Math.max(intrabar, highGap, lowGap));
  }
  return referenceRma(ranges, length);
}

function referenceValues(candles: TechnicalCandle[]) {
  const chronological = [...candles]
    .filter(candle => [candle.o, candle.h, candle.l, candle.c].every(Number.isFinite))
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const closes = chronological.map(candle => candle.c);
  const macd = referenceMacd(closes);
  return {
    ema20: referenceEma(closes, 20),
    ema50: referenceEma(closes, 50),
    ema200: referenceEma(closes, 200),
    rsi14: referenceRsi(closes, 14),
    macd: macd.line,
    macdSignal: macd.signal,
    macdHistogram: macd.histogram,
    atr14: referenceAtr(chronological, 14),
  };
}

export function compareIndicatorsToIndependentReference(candles: TechnicalCandle[], tolerance = 1e-8) {
  const chronological = [...candles].sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const actual = calculateIndicators(chronological);
  const expected = referenceValues(chronological);
  const keys: IndicatorKey[] = ["ema20", "ema50", "ema200", "rsi14", "macd", "macdSignal", "macdHistogram", "atr14"];
  const comparisons = keys.map(key => {
    const observed = actual[key];
    const reference = expected[key];
    const bothUnavailable = observed == null && reference == null;
    const delta = observed == null || reference == null ? null : Math.abs(observed - reference);
    const passed = bothUnavailable || (delta != null && delta <= tolerance);
    return { indicator: key, actual: observed, reference, absoluteDelta: delta, passed };
  });
  const deltas = comparisons.map(item => item.absoluteDelta).filter((value): value is number => value != null);
  return {
    passed: comparisons.every(item => item.passed),
    sampleCount: chronological.length,
    firstCandleAt: chronological[0]?.t ?? null,
    lastCandleAt: chronological.at(-1)?.t ?? null,
    tolerance,
    testedIndicators: comparisons.length,
    mismatchCount: comparisons.filter(item => !item.passed).length,
    maxAbsoluteDelta: deltas.length ? Math.max(...deltas) : null,
    comparisons,
  };
}

export function runIndependentIndicatorSelfTests() {
  const candles: TechnicalCandle[] = Array.from({ length: 320 }, (_, index) => {
    const close = 2300 + index * 0.17 + Math.sin(index / 6) * 4 + Math.cos(index / 19) * 1.7;
    return {
      t: new Date(Date.UTC(2026, 0, 1) + index * 15 * 60_000).toISOString(),
      o: close - Math.sin(index / 3) * 0.4,
      h: close + 1.1 + (index % 7) * 0.03,
      l: close - 1.0 - (index % 5) * 0.04,
      c: close,
    };
  });
  const chronological = compareIndicatorsToIndependentReference(candles);
  if (!chronological.passed) throw new Error("Independent reference comparison failed on deterministic fixture.");

  const reversed = compareIndicatorsToIndependentReference([...candles].reverse());
  if (!reversed.passed) throw new Error("Indicator calculations changed when input candle order was reversed.");

  const short = compareIndicatorsToIndependentReference(candles.slice(0, 20));
  if (!short.passed || short.comparisons.find(item => item.indicator === "ema50")?.actual !== null) {
    throw new Error("Insufficient-history boundary validation failed.");
  }

  return {
    passed: true,
    cases: 3,
    indicatorComparisons: chronological.testedIndicators + reversed.testedIndicators + short.testedIndicators,
  };
}
