import type { TechnicalCandle } from "./technical";
import { classifyMarketRegime, type MarketRegimeCode } from "./market-regime";

export type RegimeTransition = {
  currentCode: MarketRegimeCode;
  previousCode: MarketRegimeCode | null;
  changed: boolean | null;
  status: "changed" | "unchanged" | "insufficient_data";
  previousCandleAt: string | null;
  currentCandleAt: string | null;
};

export function compareRegimeStates(previousCode: MarketRegimeCode | null, currentCode: MarketRegimeCode): Pick<RegimeTransition, "previousCode" | "currentCode" | "changed" | "status"> {
  if (!previousCode || previousCode === "INSUFFICIENT_DATA" || currentCode === "INSUFFICIENT_DATA") {
    return { previousCode, currentCode, changed: null, status: "insufficient_data" };
  }
  const changed = previousCode !== currentCode;
  return { previousCode, currentCode, changed, status: changed ? "changed" : "unchanged" };
}

export function calculateRegimeTransition(input: TechnicalCandle[]): RegimeTransition {
  const candles = [...input]
    .filter(c => [c.o, c.h, c.l, c.c].every(Number.isFinite) && c.h >= c.l)
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const currentCandle = candles.at(-1) ?? null;
  const previousCandle = candles.at(-2) ?? null;
  const currentCode = classifyMarketRegime(candles).code;
  const previousCode = previousCandle ? classifyMarketRegime(candles.slice(0, -1)).code : null;
  return {
    ...compareRegimeStates(previousCode, currentCode),
    previousCandleAt: previousCandle?.t ?? null,
    currentCandleAt: currentCandle?.t ?? null,
  };
}
