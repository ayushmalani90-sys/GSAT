import { calculateMtfRegimeAlignment, type RegimeCode } from "./mtf-regime-alignment";

function assert(ok: boolean, message: string) { if (!ok) throw new Error(message); }
const all = (code: RegimeCode) => ({ "15m": code, "1H": code, "4H": code, "1D": code });

export function runMtfRegimeAlignmentTests() {
  const bullish = calculateMtfRegimeAlignment(all("STRONG_UPTREND"));
  const bearish = calculateMtfRegimeAlignment(all("WEAK_DOWNTREND"));
  const bullishLean = calculateMtfRegimeAlignment({ "15m": "WEAK_UPTREND", "1H": "CONSOLIDATION", "4H": "TRANSITION", "1D": "CONSOLIDATION" });
  const conflict = calculateMtfRegimeAlignment({ "15m": "WEAK_UPTREND", "1H": "CONSOLIDATION", "4H": "WEAK_DOWNTREND", "1D": "TRANSITION" });
  const neutral = calculateMtfRegimeAlignment(all("CONSOLIDATION"));
  const incomplete = calculateMtfRegimeAlignment({ "15m": "WEAK_UPTREND", "1H": "CONSOLIDATION", "4H": "TRANSITION" });
  assert(bullish.status === "aligned_bullish" && bullish.counts.bullish === 4, "Four bullish regimes must produce aligned bullish.");
  assert(bearish.status === "aligned_bearish" && bearish.counts.bearish === 4, "Four bearish regimes must produce aligned bearish.");
  assert(bullishLean.status === "bullish_lean" && bullish.directionalBias === "bullish", "Bullish plus neutral regimes must produce bullish lean.");
  assert(conflict.status === "conflicting" && conflict.directionalBias === "mixed", "Bullish and bearish regimes must be marked conflicting.");
  assert(neutral.status === "neutral" && neutral.directionalBias === "neutral", "Four neutral regimes must remain neutral.");
  assert(incomplete.status === "insufficient_data" && incomplete.availableTimeframes === 3, "Missing timeframe must withhold full alignment.");
  return { passed: true, cases: 6, bullish, bearish, bullishLean, conflict, neutral, incomplete };
}
