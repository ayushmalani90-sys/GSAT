import type { TechnicalCandle } from "./technical";

export type MarketRegimeCode =
  | "STRONG_UPTREND"
  | "WEAK_UPTREND"
  | "CONSOLIDATION"
  | "WEAK_DOWNTREND"
  | "STRONG_DOWNTREND"
  | "TRANSITION"
  | "INSUFFICIENT_DATA";

export type MarketRegime = {
  code: MarketRegimeCode;
  label: string;
  direction: "bullish" | "bearish" | "neutral";
  strength: "strong" | "weak" | "range" | "mixed" | "unavailable";
  confidence: number | null;
  evidenceCoverage: number;
  adx14: number | null;
  efficiencyRatio20: number | null;
  atrCompression: number | null;
  emaAlignment: "bullish" | "bearish" | "mixed" | "unavailable";
  priceVsEma20: "above" | "below" | "unavailable";
  explanation: string;
  limitations: string;
};

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : null;
};

function emaSeries(values: number[], period: number): Array<number | null> {
  const output: Array<number | null> = Array(values.length).fill(null);
  if (values.length < period) return output;
  let current = mean(values.slice(0, period));
  output[period - 1] = current;
  const alpha = 2 / (period + 1);
  for (let i = period; i < values.length; i += 1) {
    current = alpha * values[i] + (1 - alpha) * current;
    output[i] = current;
  }
  return output;
}

function adx14(candles: TechnicalCandle[]): number | null {
  const period = 14;
  if (candles.length < period * 2 + 1) return null;
  const tr: number[] = [];
  const plusDm: number[] = [];
  const minusDm: number[] = [];
  for (let i = 1; i < candles.length; i += 1) {
    const current = candles[i], previous = candles[i - 1];
    const up = current.h - previous.h;
    const down = previous.l - current.l;
    tr.push(Math.max(current.h - current.l, Math.abs(current.h - previous.c), Math.abs(current.l - previous.c)));
    plusDm.push(up > down && up > 0 ? up : 0);
    minusDm.push(down > up && down > 0 ? down : 0);
  }
  let smoothTr = tr.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothPlus = plusDm.slice(0, period).reduce((a, b) => a + b, 0);
  let smoothMinus = minusDm.slice(0, period).reduce((a, b) => a + b, 0);
  const dx: number[] = [];
  const pushDx = () => {
    if (!(smoothTr > 0)) { dx.push(0); return; }
    const plus = 100 * smoothPlus / smoothTr;
    const minus = 100 * smoothMinus / smoothTr;
    const total = plus + minus;
    dx.push(total > 0 ? 100 * Math.abs(plus - minus) / total : 0);
  };
  pushDx();
  for (let i = period; i < tr.length; i += 1) {
    smoothTr = smoothTr - smoothTr / period + tr[i];
    smoothPlus = smoothPlus - smoothPlus / period + plusDm[i];
    smoothMinus = smoothMinus - smoothMinus / period + minusDm[i];
    pushDx();
  }
  if (dx.length < period) return null;
  let value = mean(dx.slice(0, period));
  for (let i = period; i < dx.length; i += 1) value = ((period - 1) * value + dx[i]) / period;
  return Number.isFinite(value) ? value : null;
}

function atrSeries(candles: TechnicalCandle[], period = 14): Array<number | null> {
  const ranges = candles.map((candle, index) => {
    const previous = candles[index - 1]?.c;
    return previous == null ? candle.h - candle.l : Math.max(candle.h - candle.l, Math.abs(candle.h - previous), Math.abs(candle.l - previous));
  });
  const output: Array<number | null> = Array(candles.length).fill(null);
  if (ranges.length < period) return output;
  let value = mean(ranges.slice(0, period));
  output[period - 1] = value;
  for (let i = period; i < ranges.length; i += 1) {
    value = ((period - 1) * value + ranges[i]) / period;
    output[i] = value;
  }
  return output;
}

function classifySortedMarketRegime(candles: TechnicalCandle[]): MarketRegime {
  const unavailable = (explanation: string): MarketRegime => ({
    code: "INSUFFICIENT_DATA", label: "Insufficient data", direction: "neutral", strength: "unavailable",
    confidence: null, evidenceCoverage: 0, adx14: null, efficiencyRatio20: null,
    atrCompression: null, emaAlignment: "unavailable", priceVsEma20: "unavailable",
    explanation, limitations: "No regime classification is published until the minimum completed-candle history is available.",
  });
  if (candles.length < 60) return unavailable("At least 60 valid completed candles are required for a preliminary regime assessment.");

  const closes = candles.map(c => c.c);
  const ema20 = emaSeries(closes, 20);
  const ema50 = emaSeries(closes, 50);
  const ema200 = emaSeries(closes, 200);
  const last = candles.length - 1;
  const price = closes[last];
  const e20 = ema20[last], e50 = ema50[last], e200 = ema200[last];
  const previousEma50 = ema50[Math.max(0, last - 5)];
  const adx = adx14(candles);
  const recent = closes.slice(-21);
  const path = recent.slice(1).reduce((sum, value, i) => sum + Math.abs(value - recent[i]), 0);
  const efficiency = path > 0 ? Math.abs(recent[recent.length - 1] - recent[0]) / path : 0;
  const atrs = atrSeries(candles);
  const currentAtr = atrs[last];
  const atrBaseline = median(atrs.slice(-100).filter((v): v is number => v != null));
  const compression = currentAtr != null && atrBaseline != null && atrBaseline > 0 ? currentAtr / atrBaseline : null;

  const slope = e50 != null && previousEma50 != null ? e50 - previousEma50 : null;
  const bullishStack = e20 != null && e50 != null && price > e20 && e20 > e50 && slope != null && slope > 0;
  const bearishStack = e20 != null && e50 != null && price < e20 && e20 < e50 && slope != null && slope < 0;
  const longTermBull = e200 == null || (e50 != null && e50 > e200);
  const longTermBear = e200 == null || (e50 != null && e50 < e200);
  const bullish = bullishStack && longTermBull;
  const bearish = bearishStack && longTermBear;
  const alignment = bullish ? "bullish" : bearish ? "bearish" : "mixed";
  const priceRelation = e20 == null ? "unavailable" : price > e20 ? "above" : "below";
  const coverage = [adx, efficiency, compression, e20, e50].filter(v => v != null).length / 5 * 100;

  let code: MarketRegimeCode = "TRANSITION";
  let label = "Transition / mixed";
  let direction: MarketRegime["direction"] = "neutral";
  let strength: MarketRegime["strength"] = "mixed";
  let explanation = "Trend structure is not sufficiently aligned. The engine is withholding a directional label.";

  if (adx != null && adx < 18 && efficiency < 0.25) {
    code = "CONSOLIDATION"; label = "Consolidation"; strength = "range";
    explanation = "Low ADX and low directional efficiency indicate a range-like market rather than a confirmed directional trend.";
  } else if (bullish && adx != null && adx >= 18) {
    direction = "bullish";
    if (adx >= 25 && efficiency >= 0.30) {
      code = "STRONG_UPTREND"; label = "Strong uptrend"; strength = "strong";
    } else {
      code = "WEAK_UPTREND"; label = "Weak uptrend"; strength = "weak";
    }
    explanation = "Price is above EMA20, EMA20 is above EMA50, EMA50 is rising, and the directional trend-strength filter is active.";
  } else if (bearish && adx != null && adx >= 18) {
    direction = "bearish";
    if (adx >= 25 && efficiency >= 0.30) {
      code = "STRONG_DOWNTREND"; label = "Strong downtrend"; strength = "strong";
    } else {
      code = "WEAK_DOWNTREND"; label = "Weak downtrend"; strength = "weak";
    }
    explanation = "Price is below EMA20, EMA20 is below EMA50, EMA50 is falling, and the directional trend-strength filter is active.";
  } else if (adx != null && adx < 18 && compression != null && compression < 0.8) {
    code = "CONSOLIDATION"; label = "Consolidation"; strength = "range";
    explanation = "Trend strength is low and current ATR is compressed versus its recent baseline.";
  }

  const confidence = Math.round(Math.min(95, Math.max(35,
    35 + (adx == null ? 0 : Math.min(30, Math.max(0, adx - 15) * 1.2)) +
    efficiency * 25 + (alignment !== "mixed" ? 12 : 0) + (e200 != null ? 5 : 0)
  )));
  return {
    code, label, direction, strength, confidence, evidenceCoverage: Math.round(coverage),
    adx14: adx == null ? null : Number(adx.toFixed(2)),
    efficiencyRatio20: Number(efficiency.toFixed(3)),
    atrCompression: compression == null ? null : Number(compression.toFixed(3)),
    emaAlignment: alignment, priceVsEma20: priceRelation,
    explanation,
    limitations: "Confidence is a rule-coverage/strength score, not a probability or forecast. ADX measures trend strength, not direction. The classifier uses completed BiQuote candles only and must be backtested before relying on it.",
  };
}

export const REGIME_CLASSIFIER_LOOKBACK = 1000;

function prepareRegimeCandles(input: TechnicalCandle[]): TechnicalCandle[] {
  return [...input]
    .filter(c => [c.o, c.h, c.l, c.c].every(Number.isFinite) && c.h >= c.l && Number.isFinite(Date.parse(c.t)))
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
}

export function classifyMarketRegime(input: TechnicalCandle[]): MarketRegime {
  const candles = prepareRegimeCandles(input).slice(-REGIME_CLASSIFIER_LOOKBACK);
  return classifySortedMarketRegime(candles);
}

/**
 * Classifies every candle prefix using the same bounded lookback as the live classifier.
 * This keeps historical regime calculations linear in candle count rather than repeatedly
 * reprocessing the entire history for every prefix.
 */
export function classifyMarketRegimeSeries(input: TechnicalCandle[]): { candles: TechnicalCandle[]; codes: MarketRegimeCode[] } {
  const candles = prepareRegimeCandles(input);
  const codes: MarketRegimeCode[] = Array(candles.length).fill("INSUFFICIENT_DATA");
  for (let end = 60; end <= candles.length; end += 1) {
    const start = Math.max(0, end - REGIME_CLASSIFIER_LOOKBACK);
    codes[end - 1] = classifySortedMarketRegime(candles.slice(start, end)).code;
  }
  return { candles, codes };
}
