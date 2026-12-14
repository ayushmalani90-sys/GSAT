import type { TechnicalCandle } from "./technical";

export type AdxMovement = "rising" | "falling" | "unchanged" | "unavailable";
export type DmiResult = {
  plusDi14: number | null;
  minusDi14: number | null;
  adx14: number | null;
  pressure: "bullish" | "bearish" | "balanced" | "unavailable";
  spread: number | null;
  adxMovement: AdxMovement;
  adxChange3: number | null;
};

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

// Compare at the same 0.01 precision displayed in GSAT; no instrument-specific tolerance.
export function classifyAdxMovement(current: number, prior: number): AdxMovement {
  const change = Number((current - prior).toFixed(2));
  return change > 0 ? "rising" : change < 0 ? "falling" : "unchanged";
}

// Wilder DMI: directional movement and true range are smoothed with Wilder's RMA.
export function calculateDmi(candles: TechnicalCandle[], period = 14): DmiResult {
  const invalid: DmiResult = { plusDi14: null, minusDi14: null, adx14: null, pressure: "unavailable", spread: null, adxMovement: "unavailable", adxChange3: null };
  if (!Number.isInteger(period) || period < 2 || candles.length < period * 2 + 1) return invalid;

  const bars = [...candles]
    .filter(c => [c.h, c.l, c.c].every(Number.isFinite) && c.h >= c.l)
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  if (bars.length < period * 2 + 1) return invalid;

  const tr: number[] = [];
  const plusDm: number[] = [];
  const minusDm: number[] = [];
  for (let i = 1; i < bars.length; i += 1) {
    const current = bars[i];
    const previous = bars[i - 1];
    const upMove = current.h - previous.h;
    const downMove = previous.l - current.l;
    tr.push(Math.max(current.h - current.l, Math.abs(current.h - previous.c), Math.abs(current.l - previous.c)));
    plusDm.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDm.push(downMove > upMove && downMove > 0 ? downMove : 0);
  }

  let smoothTr = tr.slice(0, period).reduce((sum, value) => sum + value, 0);
  let smoothPlus = plusDm.slice(0, period).reduce((sum, value) => sum + value, 0);
  let smoothMinus = minusDm.slice(0, period).reduce((sum, value) => sum + value, 0);
  const dx: number[] = [];
  const currentDi = () => {
    const plus = smoothTr > 0 ? 100 * smoothPlus / smoothTr : 0;
    const minus = smoothTr > 0 ? 100 * smoothMinus / smoothTr : 0;
    return { plus, minus, dx: plus + minus > 0 ? 100 * Math.abs(plus - minus) / (plus + minus) : 0 };
  };
  dx.push(currentDi().dx);

  for (let i = period; i < tr.length; i += 1) {
    smoothTr = smoothTr - smoothTr / period + tr[i];
    smoothPlus = smoothPlus - smoothPlus / period + plusDm[i];
    smoothMinus = smoothMinus - smoothMinus / period + minusDm[i];
    dx.push(currentDi().dx);
  }
  if (dx.length < period) return invalid;

  let adx = average(dx.slice(0, period));
  const adxSeries = [adx];
  for (let i = period; i < dx.length; i += 1) {
    adx = ((period - 1) * adx + dx[i]) / period;
    adxSeries.push(adx);
  }
  const { plus, minus } = currentDi();
  const spread = plus - minus;
  const adx14 = Number(adx.toFixed(2));
  const priorAdx3 = adxSeries.length >= 4 ? Number(adxSeries[adxSeries.length - 4].toFixed(2)) : null;
  const adxChange3 = priorAdx3 == null ? null : Number((adx14 - priorAdx3).toFixed(2));
  return {
    plusDi14: Number(plus.toFixed(2)),
    minusDi14: Number(minus.toFixed(2)),
    adx14,
    pressure: spread > 0 ? "bullish" : spread < 0 ? "bearish" : "balanced",
    spread: Number(spread.toFixed(2)),
    adxMovement: priorAdx3 == null ? "unavailable" : classifyAdxMovement(adx14, priorAdx3),
    adxChange3,
  };
}
