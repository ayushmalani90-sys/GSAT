import { calculateMarketBehaviour } from "./market-behaviour";
import { classifyMarketRegime, classifyMarketRegimeSeries, REGIME_CLASSIFIER_LOOKBACK } from "./market-regime";
import type { TechnicalCandle } from "./technical";
function assert(ok:boolean,message:string){if(!ok)throw new Error(message);}
export function runMarketBehaviourTests(){
 const short:TechnicalCandle[]=Array.from({length:40},(_,i)=>{const c=2000+i;return {t:new Date(Date.UTC(2026,0,1,0,i*15)).toISOString(),o:c-0.5,h:c+1,l:c-1,c};});
 const result=calculateMarketBehaviour(short);
 assert(result.status==="insufficient_data","Fewer than 60 candles must not publish classified regime statistics.");
 assert(result.classifiedCandles===0,"Short history must contain zero classified observations.");
 assert(result.breakout.events>=0&&result.volatilityExpansion.events>=0,"Event counts must be non-negative.");
 const malformed=[...short,{t:"bad-date",o:1,h:2,l:0,c:1}];
 const filtered=calculateMarketBehaviour(malformed);
 assert(filtered.sourceCandles===40,"Invalid timestamps must be removed.");
 const flat:TechnicalCandle[]=Array.from({length:80},(_,i)=>({t:new Date(Date.UTC(2026,1,1,0,i*15)).toISOString(),o:100,h:101,l:99,c:100}));
 const flatResult=calculateMarketBehaviour(flat);
 assert(flatResult.regimeFrequency.uptrend.candles+flatResult.regimeFrequency.downtrend.candles+flatResult.regimeFrequency.consolidation.candles+flatResult.regimeFrequency.transition.candles===flatResult.classifiedCandles,"Regime buckets must reconcile to classified candle count.");
 assert(flatResult.regimeDuration.consolidation.maximumCandles>=0,"Duration maximum must be non-negative.");
 const long:TechnicalCandle[]=Array.from({length:1100},(_,i)=>{const c=2000+i*0.2+Math.sin(i/12)*5;return {t:new Date(Date.UTC(2026,2,1,0,i*15)).toISOString(),o:c-0.5,h:c+2,l:c-2,c};});
 const series=classifyMarketRegimeSeries(long);
 assert(REGIME_CLASSIFIER_LOOKBACK===1000,"Classifier lookback must remain explicitly bounded at 1000 candles.");
 assert(series.codes.length===long.length,"Historical classifier must return one label per input candle.");
 assert(series.codes[59]===classifyMarketRegime(long.slice(0,60)).code,"The first valid historical classification must match the direct classifier.");
 assert(series.codes.at(-1)===classifyMarketRegime(long).code,"The final historical classification must match the live classifier.");
 return {passed:true,cases:9,shortHistory:result,flatHistory:{classified:flatResult.classifiedCandles,frequency:flatResult.regimeFrequency},longHistory:{sourceCandles:long.length,lookback:REGIME_CLASSIFIER_LOOKBACK,finalCode:series.codes.at(-1)}};
}
