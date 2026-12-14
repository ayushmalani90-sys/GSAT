import type { TechnicalCandle } from "./technical";
import { classifyMarketRegimeSeries, type MarketRegimeCode } from "./market-regime";

const MIN_CLASSIFICATION_CANDLES = 60;
const HORIZONS = [5, 10, 20] as const;
type Direction = "up" | "down";
type OutcomeSample = { direction: Direction; returnPct: number; atrMultiple: number };

export type TransitionHorizonQuality = {
  horizon: number;
  sampleCount: number;
  positiveFollowThrough: number;
  positiveRatePct: number | null;
  averageDirectionalReturnPct: number | null;
  medianDirectionalReturnPct: number | null;
  averageAtrMultiple: number | null;
};

export type RegimeTransitionQuality = {
  status: "available" | "insufficient_data";
  sourceCandles: number;
  classifiedCandles: number;
  directionalTransitions: number;
  from: string | null;
  through: string | null;
  horizons: TransitionHorizonQuality[];
  limitation: string;
};

const UP = new Set<MarketRegimeCode>(["STRONG_UPTREND", "WEAK_UPTREND"]);
const DOWN = new Set<MarketRegimeCode>(["STRONG_DOWNTREND", "WEAK_DOWNTREND"]);
const validCode = (code: MarketRegimeCode) => UP.has(code) || DOWN.has(code);

export function isNewDirectionalRegime(previous: MarketRegimeCode, current: MarketRegimeCode): boolean {
  const previousDirection = UP.has(previous) ? "up" : DOWN.has(previous) ? "down" : null;
  const currentDirection = UP.has(current) ? "up" : DOWN.has(current) ? "down" : null;
  return currentDirection !== null && previousDirection !== currentDirection;
}

function trueRange(candle: TechnicalCandle, previousClose?: number): number {
  if (previousClose == null) return candle.h - candle.l;
  return Math.max(candle.h - candle.l, Math.abs(candle.h - previousClose), Math.abs(candle.l - previousClose));
}

function atrSeries(candles: TechnicalCandle[], period = 14): Array<number | null> {
  const ranges = candles.map((candle, index) => trueRange(candle, index > 0 ? candles[index - 1].c : undefined));
  const output: Array<number | null> = Array(candles.length).fill(null);
  if (ranges.length < period) return output;
  let value = ranges.slice(0, period).reduce((sum, item) => sum + item, 0) / period;
  output[period - 1] = value;
  for (let i = period; i < ranges.length; i += 1) {
    value = ((period - 1) * value + ranges[i]) / period;
    output[i] = value;
  }
  return output;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function summarizeTransitionOutcomes(horizon: number, samples: OutcomeSample[]): TransitionHorizonQuality {
  const returns = samples.map(x => x.returnPct).filter(Number.isFinite);
  const atrMultiples = samples.map(x => x.atrMultiple).filter(Number.isFinite);
  const wins = samples.filter(x => x.returnPct > 0).length;
  return {
    horizon,
    sampleCount: returns.length,
    positiveFollowThrough: wins,
    positiveRatePct: returns.length ? Number((wins / returns.length * 100).toFixed(1)) : null,
    averageDirectionalReturnPct: returns.length ? Number((returns.reduce((a, b) => a + b, 0) / returns.length).toFixed(3)) : null,
    medianDirectionalReturnPct: median(returns) == null ? null : Number(median(returns)!.toFixed(3)),
    averageAtrMultiple: atrMultiples.length ? Number((atrMultiples.reduce((a, b) => a + b, 0) / atrMultiples.length).toFixed(3)) : null,
  };
}

export function calculateRegimeTransitionQuality(input: TechnicalCandle[]): RegimeTransitionQuality {
  const candles = [...input]
    .filter(c => [c.o, c.h, c.l, c.c].every(Number.isFinite) && c.o > 0 && c.h >= c.l && c.h >= Math.max(c.o, c.c) && c.l <= Math.min(c.o, c.c) && Number.isFinite(Date.parse(c.t)))
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const { codes } = classifyMarketRegimeSeries(candles);
  const atrValues = atrSeries(candles);
  const events: Array<{ index: number; direction: Direction }> = [];
  for (let index = MIN_CLASSIFICATION_CANDLES; index < codes.length; index += 1) {
    const previous = codes[index - 1], current = codes[index];
    if (!validCode(current)) continue;
    if (!isNewDirectionalRegime(previous, current)) continue;
    events.push({ index, direction: UP.has(current) ? "up" : "down" });
  }

  const horizons = HORIZONS.map(horizon => {
    const samples: OutcomeSample[] = [];
    for (const event of events) {
      const futureIndex = event.index + horizon;
      if (futureIndex >= candles.length) continue;
      const start = candles[event.index].c;
      const finish = candles[futureIndex].c;
      const rawReturn = (finish - start) / start * 100;
      const directionalReturn = event.direction === "up" ? rawReturn : -rawReturn;
      const atr = atrValues[event.index];
      samples.push({ direction: event.direction, returnPct: directionalReturn, atrMultiple: atr && atr > 0 ? (directionalReturn / 100 * start) / atr : Number.NaN });
    }
    return summarizeTransitionOutcomes(horizon, samples);
  });
  const classifiedCandles = codes.length;
  const directionalTransitions = events.length;
  const available = horizons.some(x => x.sampleCount > 0);
  return {
    status: available ? "available" : "insufficient_data",
    sourceCandles: candles.length,
    classifiedCandles: Math.max(0, codes.length - MIN_CLASSIFICATION_CANDLES),
    directionalTransitions,
    from: candles[MIN_CLASSIFICATION_CANDLES - 1]?.t ?? null,
    through: candles.at(-1)?.t ?? null,
    horizons,
    limitation: "Measures historical close-to-close follow-through after a rule-based directional regime change. It is descriptive, not predictive; excludes spread, slippage, fees and intrabar path. Results are limited to the available rolling BiQuote window and overlapping events are not independent.",
  };
}
