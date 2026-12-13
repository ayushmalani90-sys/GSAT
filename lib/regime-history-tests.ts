import { summarizeRegimeHistory } from "./regime-history";
import type { MarketRegimeCode } from "./market-regime";
function assert(ok:boolean,message:string){if(!ok)throw new Error(message);}
export function runRegimeHistoryTests(){
 const codes=["STRONG_UPTREND","STRONG_UPTREND","WEAK_UPTREND","CONSOLIDATION","CONSOLIDATION","WEAK_DOWNTREND","WEAK_DOWNTREND"] as MarketRegimeCode[];
 const stats=summarizeRegimeHistory(codes,100,"2026-01-01T00:00:00Z","2026-01-02T00:00:00Z");
 assert(stats.status==="available"&&stats.classifiedCandles===7,"Valid history should be available.");
 assert(stats.counts.STRONG_UPTREND===2&&stats.counts.CONSOLIDATION===2&&stats.counts.WEAK_DOWNTREND===2,"Regime distribution counts should be exact.");
 assert(stats.percentages.STRONG_UPTREND===28.6&&stats.percentages.WEAK_UPTREND===14.3,"Regime percentages should be normalized to valid classifications.");
 assert(stats.transitionCount===3,"Adjacent regime changes should be counted.");
 assert(stats.transitions["STRONG_UPTREND->WEAK_UPTREND"]===1&&stats.transitions["CONSOLIDATION->WEAK_DOWNTREND"]===1,"Transition pairs should be counted.");
 const withInitialMissing=summarizeRegimeHistory(["INSUFFICIENT_DATA","INSUFFICIENT_DATA",...codes] as MarketRegimeCode[],100,null,null);
 assert(withInitialMissing.classifiedCandles===7&&withInitialMissing.transitionCount===3,"Initial unavailable classifications must not distort valid regime statistics.");
 const insufficient=summarizeRegimeHistory(["INSUFFICIENT_DATA"] as MarketRegimeCode[],60,null,null);
 assert(insufficient.status==="insufficient_data"&&insufficient.transitionCount===null,"Insufficient history must withhold transition statistics.");
 return {passed:true,cases:5,stats,withInitialMissing,insufficient};
}
