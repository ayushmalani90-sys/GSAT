import type { TechnicalCandle } from "./technical";
import { analyzeMarketRegime } from "./market-regime";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function candle(i: number, close: number, range = 1): TechnicalCandle {
  return {
    t: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    o: close - 0.1, h: close + range, l: close - range, c: close,
  };
}

function trendingFixture(direction: 1 | -1, count = 260): TechnicalCandle[] {
  return Array.from({ length: count }, (_, i) => {
    const close = 100 + direction * i * 0.5 + Math.sin(i / 3) * 0.08;
    return {
      t: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
      o: close - direction * 0.1,
      h: close + 0.3,
      l: close - 0.3,
      c: close,
    };
  });
}

function flatFixture(count = 260): TechnicalCandle[] {
  return Array.from({ length: count }, (_, i) => {
    const close = 100 + Math.sin(i * 1.7) * 0.08;
    return {
      t: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
      o: close, h: close + 0.15, l: close - 0.15, c: close,
    };
  });
}

export function runMarketRegimeTests() {
  let cases = 0;
  const bullish = analyzeMarketRegime(trendingFixture(1));
  assert(bullish.label === "Uptrend", "Monotonic bullish fixture was not classified as Uptrend");
  assert(bullish.adx != null && bullish.adx >= 25, "Bullish fixture did not produce trend-strength ADX");
  assert(bullish.plusDI != null && bullish.minusDI != null && bullish.plusDI > bullish.minusDI, "Bullish fixture has incorrect DMI direction");
  cases += 1;

  const bearish = analyzeMarketRegime(trendingFixture(-1));
  assert(bearish.label === "Downtrend", "Monotonic bearish fixture was not classified as Downtrend");
  assert(bearish.minusDI != null && bearish.plusDI != null && bearish.minusDI > bearish.plusDI, "Bearish fixture has incorrect DMI direction");
  cases += 1;

  const flat = analyzeMarketRegime(flatFixture());
  assert(flat.label === "Consolidation" || flat.label === "Transition / Uncertain", "Flat fixture was incorrectly classified as directional");
  assert(flat.label !== "Uptrend" && flat.label !== "Downtrend", "Flat fixture received a false directional label");
  cases += 1;

  const insufficient = analyzeMarketRegime(Array.from({ length: 30 }, (_, i) => candle(i, 100)));
  assert(insufficient.label === "Transition / Uncertain", "Insufficient history must not receive a regime label");
  assert(insufficient.evidenceCoverage === 0, "Insufficient history reported nonzero evidence coverage");
  cases += 1;

  const limitedHistory = analyzeMarketRegime(trendingFixture(1, 168));
  assert(limitedHistory.warnings.some(warning => warning.includes("EMA200 is unavailable")), "EMA200 history limitation was not disclosed");
  cases += 1;

  const invalid = analyzeMarketRegime([
    ...trendingFixture(1),
    { ...candle(999, 100), h: 90, l: 110 },
  ]);
  assert(invalid.label === "Uptrend", "Invalid OHLC row corrupted an otherwise valid regime classification");
  cases += 1;

  return { passed: true, cases, note: "Deterministic regime tests cover directional trends, flat conditions, minimum history, EMA200 history limitations and invalid OHLC filtering." };
}
