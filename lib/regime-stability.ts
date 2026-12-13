import type { TechnicalCandle } from "./technical";
import { classifyMarketRegime, type MarketRegimeCode } from "./market-regime";

export type RegimeStability = {
  status: "available" | "insufficient_data";
  windowCandles: number;
  classifiedCandles: number;
  currentCode: MarketRegimeCode;
  stabilityPercent: number | null;
  transitionCount: number | null;
  currentRunCandles: number | null;
  longestRunCandles: number | null;
  counts: Partial<Record<MarketRegimeCode, number>>;
  from: string | null;
  through: string | null;
  explanation: string;
};

export function summarizeRegimeSequence(codes: MarketRegimeCode[], windowCandles = 20): Omit<RegimeStability, "from" | "through"> {
  const window = codes.slice(-windowCandles);
  const currentCode = window.at(-1) ?? "INSUFFICIENT_DATA";
  const counts: Partial<Record<MarketRegimeCode, number>> = {};
  for (const code of window) counts[code] = (counts[code] ?? 0) + 1;
  if (window.length < windowCandles || window.some(code => code === "INSUFFICIENT_DATA")) {
    return {
      status: "insufficient_data", windowCandles, classifiedCandles: window.length, currentCode,
      stabilityPercent: null, transitionCount: null, currentRunCandles: null, longestRunCandles: null, counts,
      explanation: `A complete window of ${windowCandles} valid regime classifications is required. No stability percentage is published for a partial window.`,
    };
  }
  let transitionCount = 0, currentRunCandles = 1, longestRunCandles = 1, run = 1;
  for (let i = 1; i < window.length; i += 1) {
    if (window[i] !== window[i - 1]) { transitionCount += 1; run = 1; }
    else run += 1;
    longestRunCandles = Math.max(longestRunCandles, run);
  }
  for (let i = window.length - 2; i >= 0 && window[i] === currentCode; i -= 1) currentRunCandles += 1;
  const stabilityPercent = Math.round(((counts[currentCode] ?? 0) / window.length) * 100);
  return {
    status: "available", windowCandles, classifiedCandles: window.length, currentCode,
    stabilityPercent, transitionCount, currentRunCandles, longestRunCandles, counts,
    explanation: `The current regime appeared in ${counts[currentCode] ?? 0} of the last ${window.length} classifications. There were ${transitionCount} regime changes in this window. This measures recent label stability, not trend quality or future persistence.`,
  };
}

export function calculateRegimeStability(input: TechnicalCandle[], windowCandles = 20): RegimeStability {
  const candles = [...input]
    .filter(c => [c.o, c.h, c.l, c.c].every(Number.isFinite) && c.h >= c.l && Number.isFinite(Date.parse(c.t)))
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const fromIndex = Math.max(0, candles.length - windowCandles);
  const codes: MarketRegimeCode[] = [];
  for (let end = fromIndex + 1; end <= candles.length; end += 1) {
    codes.push(classifyMarketRegime(candles.slice(0, end)).code);
  }
  const summary = summarizeRegimeSequence(codes, windowCandles);
  return {
    ...summary,
    from: summary.status === "available" ? candles[fromIndex]?.t ?? null : null,
    through: summary.status === "available" ? candles.at(-1)?.t ?? null : null,
  };
}
