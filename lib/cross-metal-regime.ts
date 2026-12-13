import type { MarketRegimeCode } from "./market-regime";

export type CrossMetalRelation =
  | "BULLISH_ALIGNMENT" | "BEARISH_ALIGNMENT" | "BOTH_NEUTRAL"
  | "DIRECTIONAL_DIVERGENCE" | "TREND_VS_NEUTRAL" | "TRANSITION_PRESENT" | "INSUFFICIENT_DATA";
export type CrossMetalRegime = {
  timeframe: string; gold: MarketRegimeCode; silver: MarketRegimeCode;
  relation: CrossMetalRelation; explanation: string;
};
function direction(code: MarketRegimeCode): "bullish" | "bearish" | "neutral" | "transition" | "unavailable" {
  if (code === "STRONG_UPTREND" || code === "WEAK_UPTREND") return "bullish";
  if (code === "STRONG_DOWNTREND" || code === "WEAK_DOWNTREND") return "bearish";
  if (code === "CONSOLIDATION") return "neutral";
  if (code === "TRANSITION") return "transition";
  return "unavailable";
}
export function compareMetalRegimes(gold: MarketRegimeCode, silver: MarketRegimeCode, timeframe: string): CrossMetalRegime {
  const g=direction(gold), s=direction(silver);
  let relation: CrossMetalRelation;
  if (g==="unavailable" || s==="unavailable") relation="INSUFFICIENT_DATA";
  else if (g==="transition" || s==="transition") relation="TRANSITION_PRESENT";
  else if (g===s && g==="bullish") relation="BULLISH_ALIGNMENT";
  else if (g===s && g==="bearish") relation="BEARISH_ALIGNMENT";
  else if (g===s && g==="neutral") relation="BOTH_NEUTRAL";
  else if ((g==="bullish" && s==="bearish") || (g==="bearish" && s==="bullish")) relation="DIRECTIONAL_DIVERGENCE";
  else relation="TREND_VS_NEUTRAL";
  const explanations: Record<CrossMetalRelation,string> = {
    BULLISH_ALIGNMENT:"Gold and silver are both classified in uptrends.",
    BEARISH_ALIGNMENT:"Gold and silver are both classified in downtrends.",
    BOTH_NEUTRAL:"Both metals are classified as consolidation.",
    DIRECTIONAL_DIVERGENCE:"Gold and silver have opposite directional regime classifications.",
    TREND_VS_NEUTRAL:"One metal has a directional regime while the other is in consolidation.",
    TRANSITION_PRESENT:"At least one metal is classified as transitioning; directional agreement is not established.",
    INSUFFICIENT_DATA:"At least one metal lacks a valid regime classification."
  };
  return {timeframe,gold,silver,relation,explanation:explanations[relation]};
}
export function buildCrossMetalRegimeMatrix(gold: Record<string,MarketRegimeCode>, silver: Record<string,MarketRegimeCode>, timeframes: string[]) {
  const comparisons=timeframes.map(tf=>compareMetalRegimes(gold[tf]??"INSUFFICIENT_DATA",silver[tf]??"INSUFFICIENT_DATA",tf));
  const comparable=comparisons.filter(x=>x.relation!=="INSUFFICIENT_DATA" && x.relation!=="TRANSITION_PRESENT");
  return {
    comparisons,
    summary:{
      comparableTimeframes:comparable.length,
      alignedTimeframes:comparable.filter(x=>["BULLISH_ALIGNMENT","BEARISH_ALIGNMENT","BOTH_NEUTRAL"].includes(x.relation)).length,
      divergentTimeframes:comparable.filter(x=>x.relation==="DIRECTIONAL_DIVERGENCE").length,
      transitionTimeframes:comparisons.filter(x=>x.relation==="TRANSITION_PRESENT").length,
      unavailableTimeframes:comparisons.filter(x=>x.relation==="INSUFFICIENT_DATA").length
    },
    limitation:"This compares rule-based regime labels between the two metals. It does not measure correlation, causation, lead-lag, or predict future prices."
  };
}
