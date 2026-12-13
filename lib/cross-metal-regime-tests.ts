import { compareMetalRegimes, buildCrossMetalRegimeMatrix } from "./cross-metal-regime";
import type { MarketRegimeCode } from "./market-regime";
function assert(ok:boolean,message:string){if(!ok)throw new Error(message);}
export function runCrossMetalRegimeTests(){
 const cases=[
  compareMetalRegimes("WEAK_UPTREND","STRONG_UPTREND","15m"),
  compareMetalRegimes("WEAK_DOWNTREND","STRONG_DOWNTREND","1H"),
  compareMetalRegimes("CONSOLIDATION","CONSOLIDATION","4H"),
  compareMetalRegimes("WEAK_UPTREND","WEAK_DOWNTREND","1D"),
  compareMetalRegimes("WEAK_UPTREND","CONSOLIDATION","15m"),
  compareMetalRegimes("TRANSITION","WEAK_UPTREND","1H"),
  compareMetalRegimes("INSUFFICIENT_DATA","CONSOLIDATION","4H")
 ];
 const expected=["BULLISH_ALIGNMENT","BEARISH_ALIGNMENT","BOTH_NEUTRAL","DIRECTIONAL_DIVERGENCE","TREND_VS_NEUTRAL","TRANSITION_PRESENT","INSUFFICIENT_DATA"];
 cases.forEach((x,i)=>assert(x.relation===expected[i],`Case ${i+1} expected ${expected[i]}, got ${x.relation}`));
 const matrix=buildCrossMetalRegimeMatrix(
  {"15m":"WEAK_UPTREND","1H":"CONSOLIDATION","4H":"CONSOLIDATION","1D":"WEAK_DOWNTREND"} as Record<string,MarketRegimeCode>,
  {"15m":"CONSOLIDATION","1H":"CONSOLIDATION","4H":"CONSOLIDATION","1D":"WEAK_DOWNTREND"} as Record<string,MarketRegimeCode>,
  ["15m","1H","4H","1D"]
 );
 assert(matrix.comparisons.length===4 && matrix.summary.alignedTimeframes===2 && matrix.summary.divergentTimeframes===0,"Matrix summary should count alignment and divergence correctly.");
 return {passed:true,cases:7,matrix};
}
