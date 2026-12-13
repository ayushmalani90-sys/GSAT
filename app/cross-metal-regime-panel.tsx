import type { CrossMetalRegime } from "../lib/cross-metal-regime";
const labels:Record<string,string>={
 BULLISH_ALIGNMENT:"Bullish alignment",BEARISH_ALIGNMENT:"Bearish alignment",BOTH_NEUTRAL:"Both consolidating",
 DIRECTIONAL_DIVERGENCE:"Directional divergence",TREND_VS_NEUTRAL:"Trend vs consolidation",
 TRANSITION_PRESENT:"Transition present",INSUFFICIENT_DATA:"Insufficient data"
};
export function CrossMetalRegimePanel({comparisons,limitation}:{comparisons?:CrossMetalRegime[];limitation?:string}){
 if(!comparisons?.length)return <div className="gsat-regime-section"><div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 8 · GOLD–SILVER REGIME RELATIONSHIP</div><h2>Are Gold and Silver in the Same Market State?</h2></div></div><div className="gsat-empty">Waiting for cross-metal regime comparison.</div></div>;
 return <div className="gsat-regime-section">
  <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 8 · GOLD–SILVER REGIME RELATIONSHIP</div><h2>Are Gold and Silver in the Same Market State?</h2></div><div className="gsat-card-subtitle">Same-timeframe comparison · BiQuote classifications</div></div>
  <div className="gsat-regime-grid">{comparisons.map(x=><article className="gsat-regime-card" key={x.timeframe}>
   <div className="gsat-regime-head"><div><div className="gsat-kicker">{x.timeframe}</div><div className="gsat-card-subtitle">Gold: {x.gold.replaceAll("_"," ")} · Silver: {x.silver.replaceAll("_"," ")}</div></div><span className="gsat-regime-label neutral">{labels[x.relation]}</span></div>
   <div className="gsat-regime-disclaimer">{x.explanation}</div>
  </article>)}</div>
  <div className="gsat-regime-disclaimer">{limitation||"This is a regime-label comparison, not a correlation or forecast."}</div>
 </div>;
}
