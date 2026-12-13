import type { TechnicalCandle } from "./technical";
import { calculateRegimePersistence } from "./regime-persistence";

function assert(ok: boolean, message: string) { if (!ok) throw new Error(message); }
function fixture(kind: "up" | "down" | "flat", count = 260): TechnicalCandle[] {
  return Array.from({ length: count }, (_, i) => {
    const drift = kind === "up" ? i * 0.8 : kind === "down" ? -i * 0.8 : 0;
    const wave = kind === "flat" ? 0 : Math.sin(i / 5) * 0.25;
    const c = 100 + drift + wave;
    return { t: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), o: c - 0.05, h: c + 0.2, l: c - 0.2, c, tickVolume: 10 };
  });
}

export function runRegimePersistenceTests() {
  const up = calculateRegimePersistence(fixture("up"));
  const down = calculateRegimePersistence(fixture("down"));
  const flat = calculateRegimePersistence(fixture("flat"));
  const short = calculateRegimePersistence(fixture("up", 40));
  assert(up.status === "available" && up.code === "STRONG_UPTREND" && up.candles === 20 && up.capped, "Persistent uptrend should report the 20-candle lookback cap.");
  assert(down.status === "available" && down.code === "STRONG_DOWNTREND" && down.candles === 20 && down.capped, "Persistent downtrend should report the 20-candle lookback cap.");
  assert(flat.status === "available" && flat.code === "CONSOLIDATION" && flat.candles === 20 && flat.capped, "Persistent range should report the 20-candle lookback cap.");
  assert(short.status === "insufficient_data" && short.candles === 0, "Insufficient history must not report persistence.");
  assert(up.elapsedMs != null && up.elapsedMs > 0 && up.from != null && up.through != null, "Persistence must expose an auditable candle interval.");
  return { passed: true, cases: 5, up, down, flat, short };
}
