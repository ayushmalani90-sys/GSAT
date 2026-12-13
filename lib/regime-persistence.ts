import type { TechnicalCandle } from "./technical";
import { classifyMarketRegime, type MarketRegimeCode } from "./market-regime";

export type RegimePersistence = {
  code: MarketRegimeCode;
  candles: number;
  capped: boolean;
  from: string | null;
  through: string | null;
  elapsedMs: number | null;
  status: "available" | "insufficient_data";
};

export function calculateRegimePersistence(input: TechnicalCandle[], maxLookback = 20): RegimePersistence {
  const candles = [...input]
    .filter(c => [c.o, c.h, c.l, c.c].every(Number.isFinite) && c.h >= c.l)
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const latest = classifyMarketRegime(candles);
  if (latest.code === "INSUFFICIENT_DATA" || !Number.isInteger(maxLookback) || maxLookback < 1) {
    return { code: latest.code, candles: 0, capped: false, from: null, through: candles.at(-1)?.t ?? null, elapsedMs: null, status: "insufficient_data" };
  }

  const lastIndex = candles.length - 1;
  let count = 1;
  let startIndex = lastIndex;
  const earliestIndex = Math.max(59, lastIndex - maxLookback + 1);
  for (let index = lastIndex - 1; index >= earliestIndex; index -= 1) {
    const prior = classifyMarketRegime(candles.slice(0, index + 1));
    if (prior.code !== latest.code) break;
    count += 1;
    startIndex = index;
  }
  const from = candles[startIndex]?.t ?? null;
  const through = candles[lastIndex]?.t ?? null;
  const elapsedMs = from && through ? Math.max(0, Date.parse(through) - Date.parse(from)) : null;
  return {
    code: latest.code,
    candles: count,
    capped: count === maxLookback && startIndex > 59,
    from,
    through,
    elapsedMs,
    status: "available",
  };
}
