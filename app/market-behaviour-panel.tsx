import type { MarketBehaviour } from "../lib/market-behaviour";
const groups=["uptrend","downtrend","consolidation","transition"] as const;
const label=(x:string)=>x==="uptrend"?"UPTREND":x==="downtrend"?"DOWNTREND":x==="consolidation"?"CONSOLIDATION":"TRANSITION";
function MetalCard({title,value}:{title:string;value?:MarketBehaviour}){
 if(!value||value.status!=="available")return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">Insufficient classified BiQuote history.</div></article>;
 return <article className="gsat-regime-card">
  <div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">{value.classifiedCandles} classified candles · {value.sourceCandles} source candles</div>
  <div className="gsat-section-label">REGIME FREQUENCY & DURATION</div>
  {groups.map(g=><div className="gsat-inline-row" key={g}><span>{label(g)} · {value.regimeDuration[g].episodes} episodes</span><strong>{value.regimeFrequency[g].percentage??"--"}% · avg {value.regimeDuration[g].averageCandles??"--"} candles · max {value.regimeDuration[g].maximumCandles}</strong></div>)}
  <div className="gsat-section-label">AVERAGE ATR AS % OF PRICE</div>
  {groups.map(g=><div className="gsat-inline-row" key={"atr-"+g}><span>{label(g)} · n={value.volatilityByRegime[g].samples}</span><strong>{value.volatilityByRegime[g].averageAtrPct==null?"--":value.volatilityByRegime[g].averageAtrPct+"%"}</strong></div>)}
  <div className="gsat-section-label">RANGE BREAKS & VOLATILITY EXPANSION</div>
  <div className="gsat-inline-row"><span>Breakouts · returned within 5 candles</span><strong>{value.breakout.returnedToRangeWithin5}/{value.breakout.events} · {value.breakout.returnRatePct??"--"}%</strong></div>
  <div className="gsat-inline-row"><span>ATR expansion · followed by 1 ATR move</span><strong>{value.volatilityExpansion.followedByDirectionalMoveWithin5}/{value.volatilityExpansion.events} · {value.volatilityExpansion.followThroughRatePct??"--"}%</strong></div>
  <div className="gsat-regime-disclaimer">Small samples are unstable. These are retrospective descriptions, not forecasts or trading signals.</div>
  <div className="gsat-regime-disclaimer">{value.limitations.join(" ")}</div>
 </article>;
}
export function MarketBehaviourPanel({gold,silver,timeframe}:{gold?:MarketBehaviour;silver?:MarketBehaviour;timeframe:string}){
 return <section className="gsat-regime-section"><div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 11 · HISTORICAL MARKET BEHAVIOUR</div><h2>How Gold & Silver Behave Across Regimes</h2></div><div className="gsat-card-subtitle">BiQuote · {timeframe}</div></div><div className="gsat-regime-grid"><MetalCard title={"GOLD · "+timeframe} value={gold}/><MetalCard title={"SILVER · "+timeframe} value={silver}/></div></section>;
}
