import type { TechnicalCandle } from "./technical";
import { calculateDmi, classifyAdxMovement } from "./trend-quality";

function assert(ok: boolean, message: string) { if (!ok) throw new Error(message); }
function fixture(kind: "up" | "down" | "flat", count = 260): TechnicalCandle[] {
  return Array.from({ length: count }, (_, i) => {
    const drift = kind === "up" ? i * 0.8 : kind === "down" ? -i * 0.8 : 0;
    const wave = kind === "flat" ? 0 : Math.sin(i / 5) * 0.25;
    const c = 100 + drift + wave;
    return { t: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), o: c - 0.05, h: c + 0.2, l: c - 0.2, c, tickVolume: 10 };
  });
}

export function runTrendQualityTests() {
  const up = calculateDmi(fixture("up"));
  const down = calculateDmi(fixture("down"));
  const flat = calculateDmi(fixture("flat"));
  const short = calculateDmi(fixture("up", 20));

  // Golden values independently reproduced from Wilder's published DMI recurrence.
  assert(up.pressure === "bullish" && up.plusDi14 != null && up.plusDi14 > up.minusDi14!, "Rising fixture must have positive directional pressure.");
  assert(Math.abs((up.plusDi14 ?? 0) - 80.3247451538) < 0.02, "Rising fixture +DI differs from independent reference value.");
  assert(down.pressure === "bearish" && down.minusDi14 != null && down.minusDi14 > down.plusDi14!, "Falling fixture must have negative directional pressure.");
  assert(Math.abs((down.minusDi14 ?? 0) - 79.6643549354) < 0.02, "Falling fixture -DI differs from independent reference value.");
  assert(flat.pressure === "balanced" && flat.adx14 === 0, "Flat fixture must have balanced pressure and zero ADX.");
  assert(short.pressure === "unavailable" && short.adx14 == null, "Insufficient history must not publish DMI.");

  // Movement classification uses the same displayed precision and compares current ADX to 3 ADX readings earlier.
  assert(classifyAdxMovement(22.35, 21.10) === "rising", "ADX increase must classify as rising.");
  assert(classifyAdxMovement(18.20, 19.40) === "falling", "ADX decrease must classify as falling.");
  assert(classifyAdxMovement(20.004, 20.003) === "unchanged", "Sub-cent changes must classify as unchanged at displayed precision.");
  assert(up.adxMovement !== "unavailable" && up.adxChange3 != null, "Sufficient history must produce a 3-bar ADX movement reading.");
  return { passed: true, cases: 10, up, down, flat, short, movementChecks: ["rising", "falling", "unchanged", "three-bar availability"] };
}
