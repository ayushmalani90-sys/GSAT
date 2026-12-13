import type { RegimeTransition } from "../lib/regime-transition";

function TransitionCard({ title, value }: { title: string; value?: RegimeTransition }) {
  if (!value || value.status === "insufficient_data") {
    return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">Not enough completed candle history to compare two regime states.</div></article>;
  }
  const label = value.status === "changed" ? "REGIME CHANGED" : "REGIME HELD";
  const tone = value.status === "changed" ? "neutral" : "positive";
  const format = (code: string | null) => code ? code.replaceAll("_", " ") : "--";
  return <article className="gsat-regime-card">
    <div className="gsat-regime-head">
      <div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">Latest completed candle vs previous completed candle</div></div>
      <span className={`gsat-regime-label ${tone}`}>{label}</span>
    </div>
    <div className="gsat-regime-metrics">
      <div className="gsat-regime-metric"><span>Previous regime</span><strong>{format(value.previousCode)}</strong></div>
      <div className="gsat-regime-metric"><span>Current regime</span><strong>{format(value.currentCode)}</strong></div>
      <div className="gsat-regime-metric"><span>Previous candle</span><strong>{value.previousCandleAt ? new Date(value.previousCandleAt).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "--"}</strong></div>
      <div className="gsat-regime-metric"><span>Latest candle</span><strong>{value.currentCandleAt ? new Date(value.currentCandleAt).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "--"}</strong></div>
    </div>
    <div className="gsat-regime-disclaimer">This compares two adjacent completed candles only. A changed label is a classifier state change, not proof of a durable trend reversal or a forecast.</div>
  </article>;
}

export function RegimeTransitionPanel({ gold, silver, timeframe }: { gold?: RegimeTransition; silver?: RegimeTransition; timeframe: string }) {
  return <div className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 5 · REGIME TRANSITION</div><h2>Did the Market State Change?</h2></div><div className="gsat-card-subtitle">Adjacent completed-candle comparison · {timeframe}</div></div>
    <div className="gsat-regime-grid">
      <TransitionCard title={`GOLD · ${timeframe}`} value={gold}/>
      <TransitionCard title={`SILVER · ${timeframe}`} value={silver}/>
    </div>
  </div>;
}
