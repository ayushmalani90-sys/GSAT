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
  const movementLabel = value.adxMovement === "rising" ? "Strength increasing" : value.adxMovement === "falling" ? "Strength decreasing" : value.adxMovement === "unchanged" ? "Strength unchanged" : "Movement unavailable";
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
      <Metric label="ADX movement · 3 bars" value={`${movementLabel} (${value.adxChange3 == null ? "--" : (value.adxChange3 > 0 ? "+" : "") + value.adxChange3.toFixed(2)})`} />
      <Metric label="ADX cross-check delta" value={adxCheck} />
    </div>
    <div className="gsat-regime-disclaimer">ADX movement compares the latest completed value with 3 ADX readings earlier, at 0.01 precision. Rising ADX means trend strength is increasing, not that price direction is bullish. Falling ADX does not prove a reversal.</div>
  </article>;
}

export function TrendQualityPanel({ gold, silver, goldAdx, silverAdx, timeframe }: {
  gold?: DmiResult; silver?: DmiResult; goldAdx?: number | null; silverAdx?: number | null; timeframe: string;
}) {
  return <div className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 2 · TREND QUALITY</div><h2>Directional Pressure & Strength Progression</h2></div><div className="gsat-card-subtitle">+DI / −DI · ADX movement · {timeframe}</div></div>
    <div className="gsat-regime-grid">
      <DmiCard title={`GOLD · ${timeframe}`} value={gold} regimeAdx={goldAdx}/>
      <DmiCard title={`SILVER · ${timeframe}`} value={silver} regimeAdx={silverAdx}/>
    </div>
  </div>;
}
