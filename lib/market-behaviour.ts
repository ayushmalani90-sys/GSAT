import type { TechnicalCandle } from "./technical";
import { classifyMarketRegime, type MarketRegimeCode } from "./market-regime";

const VALID = new Set<MarketRegimeCode>(["STRONG_UPTREND","WEAK_UPTREND","CONSOLIDATION","WEAK_DOWNTREND","STRONG_DOWNTREND","TRANSITION"]);
type RegimeGroup = "uptrend" | "downtrend" | "consolidation" | "transition";
type Bucket = { samples:number; averageAtrPct:number|null; averageDuration:number|null; maxDuration:number };
export type MarketBehaviour = {
 status:"available"|"insufficient_data"; sourceCandles:number; classifiedCandles:number;
 regimeFrequency:Record<RegimeGroup,{candles:number;percentage:number|null}>;
 regimeDuration:Record<RegimeGroup,{episodes:number;averageCandles:number|null;maximumCandles:number}>;
 volatilityByRegime:Record<RegimeGroup,Bucket>;
 consolidationEpisodes:number; averageConsolidationCandles:number|null; maximumConsolidationCandles:number;
 breakout:{events:number;returnedToRangeWithin5:number;returnRatePct:number|null;definition:string};
 volatilityExpansion:{events:number;followedByDirectionalMoveWithin5:number;followThroughRatePct:number|null;threshold:string};
 from:string|null;through:string|null;limitations:string[];
};

function group(code:MarketRegimeCode):RegimeGroup {
 if(code==="STRONG_UPTREND"||code==="WEAK_UPTREND") return "uptrend";
 if(code==="STRONG_DOWNTREND"||code==="WEAK_DOWNTREND") return "downtrend";
 if(code==="CONSOLIDATION") return "consolidation";
 return "transition";
}
function median(values:number[]):number|null {
 if(!values.length)return null; const s=[...values].sort((a,b)=>a-b); const m=Math.floor(s.length/2);
 return s.length%2?s[m]:(s[m-1]+s[m])/2;
}
function atrSeries(candles:TechnicalCandle[]):number[] {
 const out:number[]=[]; let atr=0;
 for(let i=0;i<candles.length;i++){
  const p=candles[i-1]?.c;
  const tr=p==null?candles[i].h-candles[i].l:Math.max(candles[i].h-candles[i].l,Math.abs(candles[i].h-p),Math.abs(candles[i].l-p));
  if(i<13){atr+=tr;out.push(Number.NaN);}
  else if(i===13){atr=(atr+tr)/14;out.push(atr);}
  else {atr=((13*atr)+tr)/14;out.push(atr);}
 }
 return out;
}
function emptyBucket():Bucket{return {samples:0,averageAtrPct:null,averageDuration:null,maxDuration:0};}

export function calculateMarketBehaviour(input:TechnicalCandle[]):MarketBehaviour {
 const candles=[...input].filter(c=>[c.o,c.h,c.l,c.c].every(Number.isFinite)&&c.o>0&&c.c>0&&c.h>=Math.max(c.o,c.c)&&c.l<=Math.min(c.o,c.c)&&Number.isFinite(Date.parse(c.t))).sort((a,b)=>Date.parse(a.t)-Date.parse(b.t));
 const codes:Array<MarketRegimeCode|null>=Array(candles.length).fill(null);
 for(let end=60;end<=candles.length;end++) codes[end-1]=classifyMarketRegime(candles.slice(0,end)).code;
 const atr=atrSeries(candles), groups:RegimeGroup[]=["uptrend","downtrend","consolidation","transition"];
 const frequency=Object.fromEntries(groups.map(g=>[g,{candles:0,percentage:null}])) as MarketBehaviour["regimeFrequency"];
 const duration=Object.fromEntries(groups.map(g=>[g,{episodes:0,averageCandles:null,maximumCandles:0}])) as MarketBehaviour["regimeDuration"];
 const volSamples:Record<RegimeGroup,number[]>={uptrend:[],downtrend:[],consolidation:[],transition:[]};
 const durations:Record<RegimeGroup,number[]>={uptrend:[],downtrend:[],consolidation:[],transition:[]};
 let current:RegimeGroup|null=null, run=0, validCount=0;
 const finishRun=()=>{if(current&&run>0){durations[current].push(run);}};
 for(let i=0;i<codes.length;i++){
  const code=codes[i]; if(!code||!VALID.has(code)){finishRun();current=null;run=0;continue;}
  validCount++; const g=group(code); frequency[g].candles++;
  if(Number.isFinite(atr[i])&&candles[i].c>0)volSamples[g].push(atr[i]/candles[i].c*100);
  if(g===current)run++;else{finishRun();current=g;run=1;}
 }
 finishRun();
 for(const g of groups){
  const ds=durations[g];duration[g]={episodes:ds.length,averageCandles:ds.length?Number((ds.reduce((a,b)=>a+b,0)/ds.length).toFixed(1)):null,maximumCandles:ds.length?Math.max(...ds):0};
  frequency[g].percentage=validCount?Number((frequency[g].candles/validCount*100).toFixed(1)):null;
 }
 const vol=Object.fromEntries(groups.map(g=>{const vals=volSamples[g];return [g,{samples:vals.length,averageAtrPct:vals.length?Number((vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(3)):null,averageDuration:duration[g].averageCandles,maxDuration:duration[g].maximumCandles}]})) as MarketBehaviour["volatilityByRegime"];
 const consolidation=durations.consolidation;

 let breakoutEvents=0,returned=0;
 for(let i=20;i<candles.length-5;i++){
  const prior=candles.slice(i-20,i);const hi=Math.max(...prior.map(c=>c.h)),lo=Math.min(...prior.map(c=>c.l));
  const broke=candles[i].c>hi||candles[i].c<lo;if(!broke)continue;
  breakoutEvents++;
  if(candles.slice(i+1,i+6).some(c=>c.c<=hi&&c.c>=lo))returned++;
 }
 let expansionEvents=0,followed=0;
 for(let i=34;i<candles.length-5;i++){
  const baseline=median(atr.slice(i-20,i).filter(Number.isFinite));const currentAtr=atr[i];
  if(baseline==null||!Number.isFinite(currentAtr)||baseline<=0||currentAtr/baseline<1.5)continue;
  expansionEvents++;
  const move=Math.abs(candles[i+5].c-candles[i].c);
  if(move>=currentAtr)followed++;
 }
 const available=validCount>0;
 return {
  status:available?"available":"insufficient_data",sourceCandles:candles.length,classifiedCandles:validCount,
  regimeFrequency:frequency,regimeDuration:duration,volatilityByRegime:vol,
  consolidationEpisodes:consolidation.length,averageConsolidationCandles:duration.consolidation.averageCandles,maximumConsolidationCandles:duration.consolidation.maximumCandles,
  breakout:{events:breakoutEvents,returnedToRangeWithin5:returned,returnRatePct:breakoutEvents?Number((returned/breakoutEvents*100).toFixed(1)):null,definition:"A close outside the preceding 20-candle high/low range; counted as returned if any of the next five closes re-enters that original range."},
  volatilityExpansion:{events:expansionEvents,followedByDirectionalMoveWithin5:followed,followThroughRatePct:expansionEvents?Number((followed/expansionEvents*100).toFixed(1)):null,threshold:"Current ATR(14) at least 1.5× the median ATR(14) of the preceding 20 candles; follow-through means absolute close-to-close movement over the next five candles is at least the event ATR."},
  from:candles.find((_,i)=>codes[i]&&VALID.has(codes[i]!))?.t??null,through:candles.at(-1)?.t??null,
  limitations:["Only the currently available rolling BiQuote history is measured; this is not a long-term archive.","Regime classifications are rule-based and descriptive, not forecasts.","Breakout and volatility-expansion observations overlap and are not independent.","Metrics exclude spread, slippage, fees and intrabar price path.","Small event counts are unstable; no statistical edge is implied."]
 };
}
