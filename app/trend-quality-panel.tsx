import type { DmiResult } from "../lib/trend-quality";

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="gsat-regime-metric"><span>{label}</span><strong>{value}</strong></div>;
}

function DmiCard({ title, value, regimeAdx }: { title: string; value?: DmiResult; regimeAdx?: number | null }) {
  if (!value || value.pressure === "unavailable") {
    return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">Insufficient completed candles for DMI 14.</div></article>;
  }
  const pressureClass = value.pressure === "bullish" ? "positive" : value.pressure === "bearish" ? "negative" : "neutral";
  const adxCheck = value.adx14 == null || regimeAdx == null ? "--" : Math.abs(value.adx14 - regimeAdx).toFixed(2);
  return <article className="gsat-regime-card">
    <div className="gsat-regime-head">
      <div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">Wilder DMI 14 · completed BiQuote candles</div></div>
      <span className={`gsat-regime-label ${pressureClass}`}>{value.pressure === "balanced" ? "Balanced pressure" : value.pressure === "bullish" ? "Bullish pressure" : "Bearish pressure"}</span>
    </div>
    <div className="gsat-regime-metrics">
      <Metric label="+DI 14" value={value.plusDi14 == null ? "--" : value.plusDi14.toFixed(2)} />
      <Metric label="-DI 14" value={value.minusDi14 == null ? "--" : value.minusDi14.toFixed(2)} />
      <Metric label="DI spread (+DI − -DI)" value={value.spread == null ? "--" : value.spread.toFixed(2)} />
      <Metric label="ADX 14 · trend strength" value={value.adx14 == null ? "--" : value.adx14.toFixed(2)} />
      <Metric label="ADX cross-check delta" value={adxCheck} />
    </div>
    <div className="gsat-regime-disclaimer">DI indicates directional pressure; ADX measures trend strength, not direction. A small DI spread is not a confirmed reversal.</div>
  </article>;
}

export function TrendQualityPanel({ gold, silver, goldAdx, silverAdx, timeframe }: {
  gold?: DmiResult; silver?: DmiResult; goldAdx?: number | null; silverAdx?: number | null; timeframe: string;
}) {
  return <div className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 2 · TREND QUALITY</div><h2>Directional Pressure</h2></div><div className="gsat-card-subtitle">+DI / −DI with independent ADX cross-check · {timeframe}</div></div>
    <div className="gsat-regime-grid">
      <DmiCard title={`GOLD · ${timeframe}`} value={gold} regimeAdx={goldAdx}/>
      <DmiCard title={`SILVER · ${timeframe}`} value={silver} regimeAdx={silverAdx}/>
    </div>
  </div>;
}
