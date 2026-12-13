import type { RegimePersistence } from "../lib/regime-persistence";

function PersistenceCard({ title, value }: { title: string; value?: RegimePersistence }) {
  if (!value || value.status !== "available") {
    return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">Insufficient completed candles to measure regime persistence.</div></article>;
  }
  const duration = value.elapsedMs == null ? "--" : value.elapsedMs < 60_000 ? "<1 min" : value.elapsedMs < 3_600_000 ? Math.round(value.elapsedMs / 60_000) + " min" : value.elapsedMs < 86_400_000 ? (value.elapsedMs / 3_600_000).toFixed(1) + " hr" : (value.elapsedMs / 86_400_000).toFixed(1) + " days";
  return <article className="gsat-regime-card">
    <div className="gsat-regime-head">
      <div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">Same regime on consecutive completed candles</div></div>
      <span className="gsat-regime-label neutral">{value.code.replaceAll("_", " ")}</span>
    </div>
    <div className="gsat-regime-metrics">
      <div className="gsat-regime-metric"><span>Consecutive candles</span><strong>{value.candles}{value.capped ? "+" : ""}</strong></div>
      <div className="gsat-regime-metric"><span>Observed span</span><strong>{duration}</strong></div>
      <div className="gsat-regime-metric"><span>Since</span><strong>{value.from ? new Date(value.from).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "--"}</strong></div>
      <div className="gsat-regime-metric"><span>Last completed</span><strong>{value.through ? new Date(value.through).toLocaleString([], { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : "--"}</strong></div>
    </div>
    <div className="gsat-regime-disclaimer">Bounded to the latest 20 completed candles. A value of 20+ means the regime was already active at the start of this measurement window; it does not establish when the regime originally began.</div>
  </article>;
}

export function RegimePersistencePanel({ gold, silver, timeframe }: { gold?: RegimePersistence; silver?: RegimePersistence; timeframe: string }) {
  return <div className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 4 · REGIME PERSISTENCE</div><h2>How Long Has This Market State Held?</h2></div><div className="gsat-card-subtitle">Consecutive completed candles · {timeframe}</div></div>
    <div className="gsat-regime-grid">
      <PersistenceCard title={`GOLD · ${timeframe}`} value={gold}/>
      <PersistenceCard title={`SILVER · ${timeframe}`} value={silver}/>
    </div>
  </div>;
}
