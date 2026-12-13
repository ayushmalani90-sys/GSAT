import type { RegimeStability } from "../lib/regime-stability";

function StabilityCard({ title, value }: { title: string; value?: RegimeStability }) {
  if (!value || value.status === "insufficient_data") return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">A complete 20-candle regime history is not available.</div></article>;
  return <article className="gsat-regime-card">
    <div className="gsat-regime-head"><div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">Latest {value.windowCandles} completed regime classifications</div></div><span className="gsat-regime-label neutral">{value.stabilityPercent}% current-state share</span></div>
    <div className="gsat-regime-metrics">
      <div className="gsat-regime-metric"><span>Current regime</span><strong>{value.currentCode.replaceAll("_", " ")}</strong></div>
      <div className="gsat-regime-metric"><span>Regime changes</span><strong>{value.transitionCount}</strong></div>
      <div className="gsat-regime-metric"><span>Current consecutive run</span><strong>{value.currentRunCandles} candles</strong></div>
      <div className="gsat-regime-metric"><span>Longest run in window</span><strong>{value.longestRunCandles} candles</strong></div>
    </div>
    <div className="gsat-regime-disclaimer">{value.explanation} Window: {value.from ? new Date(value.from).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "--"} to {value.through ? new Date(value.through).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "--"}. This is a stability statistic, not a forecast.</div>
  </article>;
}

export function RegimeStabilityPanel({ gold, silver, timeframe }: { gold?: RegimeStability; silver?: RegimeStability; timeframe: string }) {
  return <div className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 7 · REGIME STABILITY</div><h2>Is the Market State Stable or Choppy?</h2></div><div className="gsat-card-subtitle">20 completed-candle classifications · {timeframe}</div></div>
    <div className="gsat-regime-grid"><StabilityCard title={`GOLD · ${timeframe}`} value={gold}/><StabilityCard title={`SILVER · ${timeframe}`} value={silver}/></div>
  </div>;
}
