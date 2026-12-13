import type { TechnicalCandle } from "./technical";
import { classifyMarketRegime } from "./market-regime";

function assert(ok: boolean, message: string) { if (!ok) throw new Error(message); }
function fixture(kind: "up" | "down" | "flat", count = 260): TechnicalCandle[] {
  return Array.from({ length: count }, (_, i) => {
    const drift = kind === "up" ? i * 0.8 : kind === "down" ? -i * 0.8 : 0;
    const wave = kind === "flat" ? Math.sin(i * 1.7) * 0.12 : Math.sin(i / 5) * 0.25;
    const c = 100 + drift + wave;
    return { t: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), o: c - 0.05, h: c + 0.2, l: c - 0.2, c, tickVolume: 10 };
  });
}
export function runMarketRegimeTests() {
  const up = classifyMarketRegime(fixture("up"));
  const down = classifyMarketRegime(fixture("down"));
  const flat = classifyMarketRegime(fixture("flat"));
  const short = classifyMarketRegime(fixture("up", 40));
  assert(up.code === "STRONG_UPTREND", "Monotonic rising fixture should classify as strong uptrend.");
  assert(down.code === "STRONG_DOWNTREND", "Monotonic falling fixture should classify as strong downtrend.");
  assert(flat.code === "CONSOLIDATION", "Low-range fixture should classify as consolidation.");
  assert(short.code === "INSUFFICIENT_DATA", "Short fixture must not be assigned a regime.");
  assert(up.confidence != null && up.confidence <= 95, "Confidence must remain bounded and not be described as probability.");
  return { passed: true, cases: 5, up: up.code, down: down.code, flat: flat.code, short: short.code };
}
