import type { RegimeTransitionQuality } from "../lib/regime-transition-quality";

function MetalCard({ title, value }: { title: string; value?: RegimeTransitionQuality }) {
  if (!value || value.status !== "available") return <article className="gsat-regime-card">
    <div className="gsat-kicker">{title}</div>
    <div className="gsat-empty">Insufficient completed BiQuote candles or no eligible directional transitions with measurable follow-through.</div>
    <div className="gsat-regime-disclaimer">{value?.limitation ?? "Statistics are unavailable."}</div>
  </article>;
  return <article className="gsat-regime-card">
    <div className="gsat-regime-head"><div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">{value.directionalTransitions} directional changes · {value.classifiedCandles} classified candles</div></div></div>
    <div className="gsat-section-label">HISTORICAL FOLLOW-THROUGH</div>
    <div className="gsat-regime-disclaimer">SMALL SAMPLE WARNING: current rolling BiQuote history produces fewer than 30 observations per horizon. Percentages are unstable and must not be treated as a proven edge or forecast.</div>
    <div className="gsat-inline-row"><strong>Horizon</strong><strong>Samples · Positive · Avg return</strong></div>
    {value.horizons.map(item => <div className="gsat-inline-row" key={item.horizon}>
      <span>{item.horizon} candles</span>
      <strong>{item.sampleCount} · {item.positiveRatePct == null ? "--" : item.positiveRatePct + "%"} · {item.averageDirectionalReturnPct == null ? "--" : item.averageDirectionalReturnPct + "%"}</strong>
    </div>)}
    <div className="gsat-section-label">ATR-NORMALIZED MOVEMENT</div>
    {value.horizons.map(item => <div className="gsat-inline-row" key={"atr-"+item.horizon}>
      <span>{item.horizon} candles · median return</span>
      <strong>{item.medianDirectionalReturnPct == null ? "--" : item.medianDirectionalReturnPct + "%"} · {item.averageAtrMultiple == null ? "--" : item.averageAtrMultiple + " ATR"}</strong>
    </div>)}
    <div className="gsat-regime-disclaimer">{value.limitation}</div>
  </article>;
}

export function RegimeTransitionQualityPanel({ gold, silver, timeframe }: {
  gold?: RegimeTransitionQuality; silver?: RegimeTransitionQuality; timeframe: string;
}) {
  return <section className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 10 · HISTORICAL TRANSITION QUALITY</div><h2>What Followed a Directional Regime Change?</h2></div><div className="gsat-card-subtitle">BiQuote · {timeframe} · 5 / 10 / 20 candles</div></div>
    <div className="gsat-regime-grid"><MetalCard title={"GOLD · " + timeframe} value={gold}/><MetalCard title={"SILVER · " + timeframe} value={silver}/></div>
  </section>;
}
