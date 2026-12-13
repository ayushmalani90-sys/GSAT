import type { RegimeHistoryStats } from "../lib/regime-history";
const labels:Record<string,string>={STRONG_UPTREND:"Strong uptrend",WEAK_UPTREND:"Weak uptrend",CONSOLIDATION:"Consolidation",WEAK_DOWNTREND:"Weak downtrend",STRONG_DOWNTREND:"Strong downtrend",TRANSITION:"Transition"};
function HistoryCard({title,value}:{title:string;value?:RegimeHistoryStats}){
 if(!value||value.status!=="available")return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">Not enough valid regime history for distribution statistics.</div></article>;
 const entries=Object.entries(value.counts).filter(([code,count])=>code!=="INSUFFICIENT_DATA"&&(count??0)>0).sort((a,b)=>(b[1]??0)-(a[1]??0));
 const transitions=Object.entries(value.transitions).map(([pair,count])=>({pair,count:count??0})).sort((a,b)=>b.count-a.count).slice(0,5);
 return <article className="gsat-regime-card">
  <div className="gsat-regime-head"><div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">{value.classifiedCandles} valid classifications from {value.sourceCandles} candles</div></div><span className="gsat-regime-label neutral">{value.transitionCount} regime changes</span></div>
  <div className="gsat-regime-metrics"><div className="gsat-regime-metric"><span>Most frequent regime</span><strong>{value.mostFrequent?labels[value.mostFrequent]??value.mostFrequent:"--"}</strong></div><div className="gsat-regime-metric"><span>Current regime</span><strong>{labels[value.currentCode]??value.currentCode}</strong></div></div>
  <div className="gsat-section-label">REGIME DISTRIBUTION</div>
  {entries.map(([code,count])=><div className="gsat-inline-row" key={code}><span>{labels[code]??code}</span><strong>{count} · {value.percentages[code as keyof typeof value.percentages]??0}%</strong></div>)}
  <div className="gsat-section-label">MOST OBSERVED TRANSITIONS</div>
  {transitions.length?transitions.map(({pair,count})=><div className="gsat-inline-row" key={pair}><span>{pair.split("->").map(x=>labels[x]??x).join(" → ")}</span><strong>{count}</strong></div>):<div className="gsat-empty">No regime changes in the available window.</div>}
  <div className="gsat-regime-disclaimer">{value.explanation} {value.limitation}</div>
 </article>;
}
export function RegimeHistoryPanel({gold,silver,timeframe}:{gold?:RegimeHistoryStats;silver?:RegimeHistoryStats;timeframe:string}){
 return <div className="gsat-regime-section"><div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 9 · HISTORICAL REGIME DISTRIBUTION</div><h2>Which Market States Have Dominated?</h2></div><div className="gsat-card-subtitle">Available BiQuote rolling history · {timeframe}</div></div><div className="gsat-regime-grid"><HistoryCard title={`GOLD · ${timeframe}`} value={gold}/><HistoryCard title={`SILVER · ${timeframe}`} value={silver}/></div></div>;
}
