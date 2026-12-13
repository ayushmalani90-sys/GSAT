import type { MarketRegime } from "../lib/market-regime";

function tone(regime: MarketRegime) {
  if (regime.direction === "bullish") return "positive";
  if (regime.direction === "bearish") return "negative";
  return "neutral";
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="gsat-regime-metric"><span>{label}</span><strong>{value}</strong></div>;
}

export function MarketRegimeCard({ title, regime }: { title: string; regime?: MarketRegime }) {
  if (!regime) return <article className="gsat-regime-card"><div className="gsat-kicker">{title}</div><div className="gsat-empty">Regime data unavailable.</div></article>;
  return <article className="gsat-regime-card">
    <div className="gsat-regime-head">
      <div><div className="gsat-kicker">{title}</div><div className="gsat-card-subtitle">BiQuote completed candles · rule-based classification</div></div>
      <span className={`gsat-regime-label ${tone(regime)}`}>{regime.label}</span>
    </div>
    <div className="gsat-regime-metrics">
      <Metric label="ADX 14 · trend strength" value={regime.adx14 == null ? "--" : regime.adx14.toFixed(1)} />
      <Metric label="Efficiency · 20 bars" value={regime.efficiencyRatio20 == null ? "--" : regime.efficiencyRatio20.toFixed(2)} />
      <Metric label="ATR compression" value={regime.atrCompression == null ? "--" : regime.atrCompression.toFixed(2) + "×"} />
      <Metric label="EMA alignment" value={regime.emaAlignment} />
      <Metric label="Price vs EMA20" value={regime.priceVsEma20} />
      <Metric label="Evidence coverage" value={regime.evidenceCoverage + "%"} />
    </div>
    <div className="gsat-regime-explanation">{regime.explanation}</div>
    <div className="gsat-regime-disclaimer">{regime.confidence == null ? "Classification withheld." : "Rule strength " + regime.confidence + "/100 · not a probability."} {regime.limitations}</div>
  </article>;
}

export function MarketRegimePanel({ gold, silver, timeframe }: { gold?: MarketRegime; silver?: MarketRegime; timeframe: string }) {
  return <div className="gsat-regime-section">
    <div className="gsat-section-heading"><div><div className="gsat-kicker">PHASE 1 · MARKET REGIME ENGINE</div><h2>Market State</h2></div><div className="gsat-card-subtitle">Gold and silver classified independently · {timeframe}</div></div>
    <div className="gsat-regime-grid">
      <MarketRegimeCard title={`GOLD · ${timeframe}`} regime={gold}/>
      <MarketRegimeCard title={`SILVER · ${timeframe}`} regime={silver}/>
    </div>
  </section>;
}
