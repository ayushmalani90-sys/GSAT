export const REGIME_TIMEFRAMES = ["15m", "1H", "4H", "1D"] as const;
export type RegimeTimeframe = (typeof REGIME_TIMEFRAMES)[number];
export type RegimeCode = "STRONG_UPTREND" | "WEAK_UPTREND" | "CONSOLIDATION" | "WEAK_DOWNTREND" | "STRONG_DOWNTREND" | "TRANSITION" | "INSUFFICIENT_DATA";
export type MtfRegimeAlignment = {
  status: "aligned_bullish" | "bullish_lean" | "aligned_bearish" | "bearish_lean" | "neutral" | "conflicting" | "insufficient_data";
  label: string;
  directionalBias: "bullish" | "bearish" | "neutral" | "mixed" | "unavailable";
  availableTimeframes: number;
  requiredTimeframes: number;
  counts: { bullish: number; bearish: number; neutral: number; unavailable: number };
  timeframes: Record<RegimeTimeframe, RegimeCode>;
  explanation: string;
};

const BULLISH = new Set<RegimeCode>(["STRONG_UPTREND", "WEAK_UPTREND"]);
const BEARISH = new Set<RegimeCode>(["STRONG_DOWNTREND", "WEAK_DOWNTREND"]);
const NEUTRAL = new Set<RegimeCode>(["CONSOLIDATION", "TRANSITION"]);

export function calculateMtfRegimeAlignment(input: Partial<Record<RegimeTimeframe, RegimeCode>>): MtfRegimeAlignment {
  const timeframes = Object.fromEntries(REGIME_TIMEFRAMES.map(tf => [tf, input[tf] ?? "INSUFFICIENT_DATA"])) as Record<RegimeTimeframe, RegimeCode>;
  const counts = { bullish: 0, bearish: 0, neutral: 0, unavailable: 0 };
  for (const code of Object.values(timeframes)) {
    if (BULLISH.has(code)) counts.bullish += 1;
    else if (BEARISH.has(code)) counts.bearish += 1;
    else if (NEUTRAL.has(code)) counts.neutral += 1;
    else counts.unavailable += 1;
  }
  const availableTimeframes = REGIME_TIMEFRAMES.length - counts.unavailable;
  const base = { availableTimeframes, requiredTimeframes: REGIME_TIMEFRAMES.length, counts, timeframes };
  if (availableTimeframes !== REGIME_TIMEFRAMES.length) {
    return { ...base, status: "insufficient_data", label: "Insufficient timeframe coverage", directionalBias: "unavailable", explanation: `Only ${availableTimeframes} of 4 timeframe classifications are available. Full alignment is withheld until all four are available.` };
  }
  if (counts.bullish > 0 && counts.bearish > 0) {
    return { ...base, status: "conflicting", label: "Conflicting directions", directionalBias: "mixed", explanation: "Bullish and bearish regime classifications coexist across the four timeframes. The market structure is not aligned." };
  }
  if (counts.bullish === 4) return { ...base, status: "aligned_bullish", label: "Aligned bullish", directionalBias: "bullish", explanation: "All four timeframes classify as an uptrend. This describes agreement, not continuation probability." };
  if (counts.bearish === 4) return { ...base, status: "aligned_bearish", label: "Aligned bearish", directionalBias: "bearish", explanation: "All four timeframes classify as a downtrend. This describes agreement, not continuation probability." };
  if (counts.bullish > 0) return { ...base, status: "bullish_lean", label: "Bullish lean · mixed with neutral", directionalBias: "bullish", explanation: "At least one timeframe is bullish and none are bearish; remaining timeframes are neutral or transitional." };
  if (counts.bearish > 0) return { ...base, status: "bearish_lean", label: "Bearish lean · mixed with neutral", directionalBias: "bearish", explanation: "At least one timeframe is bearish and none are bullish; remaining timeframes are neutral or transitional." };
  return { ...base, status: "neutral", label: "Neutral / range structure", directionalBias: "neutral", explanation: "All four timeframes are classified as consolidation or transition; no directional agreement is present." };
}
