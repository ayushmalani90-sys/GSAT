import type { TechnicalCandle } from "./technical";
import { classifyMarketRegime, type MarketRegimeCode } from "./market-regime";

const VALID: MarketRegimeCode[] = ["STRONG_UPTREND","WEAK_UPTREND","CONSOLIDATION","WEAK_DOWNTREND","STRONG_DOWNTREND","TRANSITION"];
export type RegimeHistoryStats = {
 status:"available"|"insufficient_data"; sourceCandles:number; classifiedCandles:number;
 from:string|null; through:string|null; counts:Partial<Record<MarketRegimeCode,number>>;
 percentages:Partial<Record<MarketRegimeCode,number>>;
 transitionCount:number|null; transitions:Partial<Record<string,number>>;
 mostFrequent:MarketRegimeCode|null; currentCode:MarketRegimeCode;
 explanation:string; limitation:string;
};
export function summarizeRegimeHistory(codes:MarketRegimeCode[],sourceCandles:number,from:string|null,through:string|null):RegimeHistoryStats {
 const valid=codes.filter(code=>VALID.includes(code));
 const counts:Partial<Record<MarketRegimeCode,number>>={};
 for(const code of valid) counts[code]=(counts[code]??0)+1;
 if(valid.length<2) return {status:"insufficient_data",sourceCandles,classifiedCandles:valid.length,from,through,counts,percentages:{},transitionCount:null,transitions:{},mostFrequent:null,currentCode:codes.at(-1)??"INSUFFICIENT_DATA",explanation:"At least two valid historical regime classifications are required.",limitation:"Statistics cover only the available rolling BiQuote candle window."};
 const percentages:Partial<Record<MarketRegimeCode,number>>={};
 for(const code of VALID) if(counts[code]) percentages[code]=Math.round((counts[code]!/valid.length)*1000)/10;
 const transitions:Record<string,number>={};
 let transitionCount=0;
 for(let i=1;i<valid.length;i++){
  if(valid[i]!==valid[i-1]){const key=valid[i-1]+"->"+valid[i];transitions[key]=(transitions[key]??0)+1;transitionCount++;}
 }
 const mostFrequent=[...VALID].sort((a,b)=>(counts[b]??0)-(counts[a]??0))[0];
 return {status:"available",sourceCandles,classifiedCandles:valid.length,from,through,counts,percentages,transitionCount,transitions,mostFrequent,currentCode:codes.at(-1)??"INSUFFICIENT_DATA",explanation:`Across ${valid.length} valid classifications, the most frequent regime was ${mostFrequent.replaceAll("_"," ")} (${percentages[mostFrequent]??0}%). ${transitionCount} regime changes occurred in the observed window.`,limitation:"These frequencies describe only the available rolling BiQuote candle window. They are not long-term historical probabilities, forecasts, or trading signals."};
}
export function calculateRegimeHistory(input:TechnicalCandle[]):RegimeHistoryStats{
 const candles=[...input].filter(c=>[c.o,c.h,c.l,c.c].every(Number.isFinite)&&c.h>=c.l&&Number.isFinite(Date.parse(c.t))).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t));
 const codes:MarketRegimeCode[]=[];
 for(let end=1;end<=candles.length;end++) codes.push(classifyMarketRegime(candles.slice(0,end)).code);
 const validIndexes=codes.map((code,i)=>VALID.includes(code)?i:-1).filter(i=>i>=0);
 const first=validIndexes.length?candles[validIndexes[0]]?.t??null:null;
 const last=validIndexes.length?candles[validIndexes[validIndexes.length-1]]?.t??null:null;
 return summarizeRegimeHistory(codes,candles.length,first,last);
}
