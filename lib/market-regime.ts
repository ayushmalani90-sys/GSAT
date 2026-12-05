import type { TechnicalCandle } from "./technical";

export type MarketRegimeLabel = "Uptrend" | "Consolidation" | "Downtrend" | "Transition / Uncertain";
export type MarketRegime = {
  label: MarketRegimeLabel;
  evidenceScore: number;
  evidenceCoverage: number;
  adx: number | null;
  plusDI: number | null;
  minusDI: number | null;
  choppiness: number | null;
  structure: "Bullish (HH/HL)" | "Bearish (LH/LL)" | "Mixed" | "Unclear";
  emaState: "Bullish" | "Bearish" | "Mixed" | "Unavailable";
  ema20SlopePct: number | null;
  reasons: string[];
  warnings: string[];
};

const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const finite = (value: number) => Number.isFinite(value);

function cleanCandles(candles: TechnicalCandle[]) {
  const sorted = [...candles]
    .filter(c => [c.o, c.h, c.l, c.c].every(finite) && c.h >= c.l && c.h >= Math.max(c.o, c.c) && c.l <= Math.min(c.o, c.c))
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const unique = new Map<string, TechnicalCandle>();
  for (const candle of sorted) unique.set(candle.t, candle);
  return [...unique.values()];
}

function emaSeries(values: number[], period: number): Array<number | null> {
  const result: Array<number | null> = Array(values.length).fill(null);
  if (values.length < period) return result;
  let current = values.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  result[period - 1] = current;
  const alpha = 2 / (period + 1);
  for (let i = period; i < values.length; i += 1) {
    current = alpha * values[i] + (1 - alpha) * current;
    result[i] = current;
  }
  return result;
}

function calculateDmi(candles: TechnicalCandle[], period = 14) {
  if (candles.length < period * 2 + 1) return { adx: null, plusDI: null, minusDI: null };
  const tr: number[] = [];
  const plusDM: number[] = [];
  const minusDM: number[] = [];
  for (let i = 1; i < candles.length; i += 1) {
    const current = candles[i];
    const previous = candles[i - 1];
    const upMove = current.h - previous.h;
    const downMove = previous.l - current.l;
    tr.push(Math.max(current.h - current.l, Math.abs(current.h - previous.c), Math.abs(current.l - previous.c)));
    plusDM.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDM.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }
  let smoothTR = tr.slice(0, period).reduce((sum, value) => sum + value, 0);
  let smoothPlus = plusDM.slice(0, period).reduce((sum, value) => sum + value, 0);
  let smoothMinus = minusDM.slice(0, period).reduce((sum, value) => sum + value, 0);
  const dx: number[] = [];
  let plusDI: number | null = null;
  let minusDI: number | null = null;
  for (let i = period; i < tr.length; i += 1) {
    smoothTR = smoothTR - smoothTR / period + tr[i];
    smoothPlus = smoothPlus - smoothPlus / period + plusDM[i];
    smoothMinus = smoothMinus - smoothMinus / period + minusDM[i];
    if (smoothTR <= 0) continue;
    plusDI = 100 * smoothPlus / smoothTR;
    minusDI = 100 * smoothMinus / smoothTR;
    const denominator = plusDI + minusDI;
    dx.push(denominator > 0 ? 100 * Math.abs(plusDI - minusDI) / denominator : 0);
  }
  if (dx.length < period || plusDI == null || minusDI == null) return { adx: null, plusDI, minusDI };
  let adx = dx.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  for (let i = period; i < dx.length; i += 1) adx = ((adx * (period - 1)) + dx[i]) / period;
  return { adx: round(adx), plusDI: round(plusDI), minusDI: round(minusDI) };
}

function calculateChoppiness(candles: TechnicalCandle[], period = 14): number | null {
  if (candles.length < period + 1) return null;
  const recent = candles.slice(-(period + 1));
  let trueRangeSum = 0;
  for (let i = 1; i < recent.length; i += 1) {
    const current = recent[i];
    const previous = recent[i - 1];
    trueRangeSum += Math.max(current.h - current.l, Math.abs(current.h - previous.c), Math.abs(current.l - previous.c));
  }
  const highest = Math.max(...recent.slice(1).map(c => c.h));
  const lowest = Math.min(...recent.slice(1).map(c => c.l));
  const range = highest - lowest;
  if (!(range > 0) || !(trueRangeSum > 0)) return range === 0 ? 100 : null;
  const value = 100 * Math.log10(trueRangeSum / range) / Math.log10(period);
  return finite(value) ? round(Math.max(0, Math.min(100, value))) : null;
}

function classifyStructure(candles: TechnicalCandle[], window = 3) {
  const highs: number[] = [];
  const lows: number[] = [];
  for (let i = window; i < candles.length - window; i += 1) {
    const current = candles[i];
    const left = candles.slice(i - window, i);
    const right = candles.slice(i + 1, i + window + 1);
    if (left.every(c => current.h >= c.h) && right.every(c => current.h >= c.h) && (left.some(c => current.h > c.h) || right.some(c => current.h > c.h))) highs.push(current.h);
    if (left.every(c => current.l <= c.l) && right.every(c => current.l <= c.l) && (left.some(c => current.l < c.l) || right.some(c => current.l < c.l))) lows.push(current.l);
  }
  if (highs.length < 2 || lows.length < 2) return "Unclear" as const;
  const highDelta = highs.at(-1)! - highs.at(-2)!;
  const lowDelta = lows.at(-1)! - lows.at(-2)!;
  const scale = Math.max(Math.abs(candles.at(-1)!.c) * 0.0001, 1e-8);
  const highDirection = highDelta > scale ? 1 : highDelta < -scale ? -1 : 0;
  const lowDirection = lowDelta > scale ? 1 : lowDelta < -scale ? -1 : 0;
  if (highDirection === 1 && lowDirection === 1) return "Bullish (HH/HL)" as const;
  if (highDirection === -1 && lowDirection === -1) return "Bearish (LH/LL)" as const;
  if (highDirection === 0 && lowDirection === 0) return "Mixed" as const;
  return "Mixed" as const;
}

function calculateEmaState(candles: TechnicalCandle[]) {
  const closes = candles.map(c => c.c);
  const e20 = emaSeries(closes, 20);
  const e50 = emaSeries(closes, 50);
  const e200 = emaSeries(closes, 200);
  const last = closes.length - 1;
  const slopeIndex = Math.max(0, last - 5);
  const current20 = e20[last];
  const prior20 = e20[slopeIndex];
  const current50 = e50[last];
  const current200 = e200[last];
  const ema20SlopePct = current20 != null && prior20 != null && prior20 !== 0
    ? round((current20 - prior20) / Math.abs(prior20) * 100, 4)
    : null;
  if (current20 == null || current50 == null) return { state: "Unavailable" as const, ema20SlopePct };
  const price = closes[last];
  const bullish = price > current20 && current20 > current50 && (current200 == null || current50 > current200) && (ema20SlopePct ?? 0) > 0;
  const bearish = price < current20 && current20 < current50 && (current200 == null || current50 < current200) && (ema20SlopePct ?? 0) < 0;
  return { state: bullish ? "Bullish" as const : bearish ? "Bearish" as const : "Mixed" as const, ema20SlopePct };
}

export function analyzeMarketRegime(input: TechnicalCandle[]): MarketRegime {
  const candles = cleanCandles(input);
  const warnings: string[] = [];
  const reasons: string[] = [];
  if (candles.length < 50) {
    warnings.push("At least 50 valid completed candles are required for a usable Phase 1 classification.");
    return {
      label: "Transition / Uncertain", evidenceScore: 0, evidenceCoverage: 0,
      adx: null, plusDI: null, minusDI: null, choppiness: null,
      structure: "Unclear", emaState: "Unavailable", ema20SlopePct: null,
      reasons, warnings,
    };
  }

  const dmi = calculateDmi(candles);
  const choppiness = calculateChoppiness(candles);
  const structure = classifyStructure(candles);
  const ema = calculateEmaState(candles);
  if (candles.length < 200) warnings.push("EMA200 is unavailable with the current candle history; EMA regime alignment uses EMA20/EMA50 only.");
  const bullishDI = dmi.plusDI != null && dmi.minusDI != null && dmi.plusDI > dmi.minusDI;
  const bearishDI = dmi.plusDI != null && dmi.minusDI != null && dmi.minusDI > dmi.plusDI;
  const trendStrength = dmi.adx != null && dmi.adx >= 25;
  const directionalChop = choppiness != null && choppiness < 61.8;
  const bullishStructure = structure === "Bullish (HH/HL)";
  const bearishStructure = structure === "Bearish (LH/LL)";
  const bullishVotes = [bullishDI, ema.state === "Bullish", bullishStructure].filter(Boolean).length;
  const bearishVotes = [bearishDI, ema.state === "Bearish", bearishStructure].filter(Boolean).length;

  if (dmi.adx != null) reasons.push("ADX " + dmi.adx.toFixed(1) + (trendStrength ? " indicates a stronger directional phase." : " is below the conventional 25 trend-strength threshold."));
  if (dmi.plusDI != null && dmi.minusDI != null) reasons.push("+DI " + dmi.plusDI.toFixed(1) + " vs -DI " + dmi.minusDI.toFixed(1) + (bullishDI ? " favours buyers." : bearishDI ? " favours sellers." : " is balanced."));
  if (choppiness != null) reasons.push("Choppiness " + choppiness.toFixed(1) + (choppiness >= 61.8 ? " is consistent with a sideways/choppy market." : choppiness < 38.2 ? " indicates relatively directional price action." : " is in the middle zone."));
  reasons.push("Market structure: " + structure + ".");
  reasons.push("EMA structure: " + ema.state + (ema.ema20SlopePct == null ? "." : " (EMA20 slope " + ema.ema20SlopePct.toFixed(4) + "% over five candles)."));

  let label: MarketRegimeLabel = "Transition / Uncertain";
  if (trendStrength && directionalChop && bullishDI && bullishVotes >= 2 &&
      structure !== "Bearish (LH/LL)" && ema.state !== "Bearish" &&
      (bullishStructure || ema.state === "Bullish")) {
    label = "Uptrend";
  } else if (trendStrength && directionalChop && bearishDI && bearishVotes >= 2 &&
      structure !== "Bullish (HH/HL)" && ema.state !== "Bullish" &&
      (bearishStructure || ema.state === "Bearish")) {
    label = "Downtrend";
  } else if ((choppiness != null && choppiness >= 61.8 && (dmi.adx == null || dmi.adx < 25)) ||
             (dmi.adx != null && dmi.adx < 18 && structure === "Mixed" && ema.state === "Mixed")) {
    label = "Consolidation";
  }

  if (dmi.adx == null) warnings.push("ADX/DMI unavailable: more candle history is required.");
  if (choppiness == null) warnings.push("Choppiness Index unavailable: more candle history is required.");
  if (structure === "Unclear") warnings.push("Not enough confirmed swing highs and lows to establish market structure.");
  if (ema.state === "Unavailable") warnings.push("EMA trend alignment unavailable.");
  if (label === "Transition / Uncertain") warnings.push("The evidence is mixed or does not meet the regime thresholds; GSAT is deliberately withholding a directional label.");

  const totalSignals = [dmi.adx != null, dmi.plusDI != null && dmi.minusDI != null, choppiness != null, structure !== "Unclear", ema.state !== "Unavailable"].filter(Boolean).length;
  const consolidationVotes = [choppiness != null && choppiness >= 61.8, dmi.adx != null && dmi.adx < 25, structure === "Mixed", ema.state === "Mixed"].filter(Boolean).length;
  const evidenceCoverage = Math.round(totalSignals / 5 * 100);
  // Evidence score measures agreement among the relevant signals for the displayed
  // regime; it is deliberately not a probability or a forecast confidence.
  const evidenceScore = label === "Uptrend"
    ? Math.round(bullishVotes / 3 * 100)
    : label === "Downtrend"
      ? Math.round(bearishVotes / 3 * 100)
      : label === "Consolidation"
        ? Math.round(consolidationVotes / 4 * 100)
        : Math.round(Math.max(bullishVotes, bearishVotes) / 3 * 100);
  return {
    label, evidenceScore, evidenceCoverage,
    adx: dmi.adx, plusDI: dmi.plusDI, minusDI: dmi.minusDI, choppiness,
    structure, emaState: ema.state, ema20SlopePct: ema.ema20SlopePct,
    reasons, warnings,
  };
}
