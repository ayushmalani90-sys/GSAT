import type { MtfRegimeAlignment } from "../lib/mtf-regime-alignment";

function AlignmentCard({ title, value }: { title: string; value?: MtfRegimeAlignment }) {
  if (!value) return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">Waiting for all four timeframe classifications.</div></article>;
  const tone = value.directionalBias === "bullish" ? "positive" : value.directionalBias === "bearish" ? "negative" : "neutral";
  return <article className="gsat-regime-card">
    <div className="gsat-regime-head"><div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">15m · 1H · 4H · 1D regime agreement</div></div><span className={`gsat-regime-label ${tone}`}>{value.label}</span></div>
    <div className="gsat-regime-metrics">
      {(["15m", "1H", "4H", "1D"] as const).map(tf => <div className="gsat-regime-metric" key={tf}><span>{tf}</span><strong>{value.timeframes[tf].replaceAll("_", " ")}</strong></div>)}
      <div className="gsat-regime-metric"><span>Bullish / Bearish</span><strong>{value.counts.bullish} / {value.counts.bearish}</strong></div>
      <div className="gsat-regime-metric"><span>Neutral / unavailable</span><strong>{value.counts.neutral} / {value.counts.unavailable}</strong></div>
    </div>
    <div className="gsat-regime-disclaimer">{value.explanation} Descriptive context only—not a signal, forecast, or probability.</div>
  </article>;
}

export function MtfRegimeAlignmentPanel({ gold, silver }: { gold?: MtfRegimeAlignment; silver?: MtfRegimeAlignment }) {
  return <div className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 6 · MULTI-TIMEFRAME ALIGNMENT</div><h2>Do the Timeframes Agree?</h2></div><div className="gsat-card-subtitle">Four timeframe regime comparison · BiQuote OHLC</div></div>
    <div className="gsat-regime-grid"><AlignmentCard title="GOLD" value={gold}/><AlignmentCard title="SILVER" value={silver}/></div>
  </div>;
}
