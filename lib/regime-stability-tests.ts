import { summarizeRegimeSequence } from "./regime-stability";
import type { MarketRegimeCode } from "./market-regime";

function assert(ok: boolean, message: string) { if (!ok) throw new Error(message); }
const up: MarketRegimeCode = "STRONG_UPTREND";
const down: MarketRegimeCode = "WEAK_DOWNTREND";
const flat: MarketRegimeCode = "CONSOLIDATION";

export function runRegimeStabilityTests() {
  const stable = summarizeRegimeSequence(Array(20).fill(up));
  const mixed = summarizeRegimeSequence([...Array(5).fill(up), ...Array(5).fill(down), ...Array(10).fill(up)]);
  const oneFlip = summarizeRegimeSequence([...Array(19).fill(up), down]);
  const incomplete = summarizeRegimeSequence(Array(19).fill(up));
  const unavailable = summarizeRegimeSequence([...Array(19).fill(flat), "INSUFFICIENT_DATA"]);
  const neutral = summarizeRegimeSequence(Array(20).fill(flat));
  assert(stable.status === "available" && stable.stabilityPercent === 100 && stable.transitionCount === 0 && stable.currentRunCandles === 20, "Stable sequence should report 100% current regime stability and no changes.");
  assert(mixed.status === "available" && mixed.transitionCount === 2 && mixed.currentRunCandles === 10 && mixed.longestRunCandles === 10 && mixed.stabilityPercent === 75, "Multiple regime runs should count switches, current run, longest run and current-state share.");
  assert(oneFlip.status === "available" && oneFlip.transitionCount === 1 && oneFlip.currentRunCandles === 1 && oneFlip.stabilityPercent === 5, "Single flip should count transitions and current run correctly.");
  assert(incomplete.status === "insufficient_data" && incomplete.stabilityPercent === null, "Incomplete windows must not publish percentages.");
  assert(unavailable.status === "insufficient_data" && unavailable.transitionCount === null, "Unavailable classifications must withhold stability metrics.");
  assert(neutral.status === "available" && neutral.currentCode === flat && neutral.longestRunCandles === 20, "Stable consolidation should be counted as a valid regime.");
  return { passed: true, cases: 6, stable, mixed, oneFlip, incomplete, unavailable, neutral };
}
