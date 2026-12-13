import type { TechnicalCandle } from "./technical";
import { calculateRegimeTransition, compareRegimeStates } from "./regime-transition";

function assert(ok: boolean, message: string) { if (!ok) throw new Error(message); }
function fixture(kind: "up" | "down" | "flat", count = 260): TechnicalCandle[] {
  return Array.from({ length: count }, (_, i) => {
    const drift = kind === "up" ? i * 0.8 : kind === "down" ? -i * 0.8 : 0;
    const wave = kind === "flat" ? 0 : Math.sin(i / 5) * 0.25;
    const c = 100 + drift + wave;
    return { t: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(), o: c - 0.05, h: c + 0.2, l: c - 0.2, c, tickVolume: 10 };
  });
}

export function runRegimeTransitionTests() {
  const changed = compareRegimeStates("CONSOLIDATION", "STRONG_UPTREND");
  const unchanged = compareRegimeStates("WEAK_DOWNTREND", "WEAK_DOWNTREND");
  const unavailable = compareRegimeStates(null, "STRONG_UPTREND");
  const up = calculateRegimeTransition(fixture("up"));
  const short = calculateRegimeTransition(fixture("up", 40));
  assert(changed.status === "changed" && changed.changed === true, "Different consecutive regimes must be marked changed.");
  assert(unchanged.status === "unchanged" && unchanged.changed === false, "Matching consecutive regimes must be marked unchanged.");
  assert(unavailable.status === "insufficient_data" && unavailable.changed === null, "Missing previous regime must not be treated as a change.");
  assert(up.status === "unchanged" && up.currentCode === "STRONG_UPTREND" && up.previousCandleAt != null && up.currentCandleAt != null, "Stable rising fixture should expose consecutive regime timestamps.");
  assert(short.status === "insufficient_data" && short.changed === null, "Short history must not emit a transition.");
  return { passed: true, cases: 5, changed, unchanged, unavailable, up, short };
}
