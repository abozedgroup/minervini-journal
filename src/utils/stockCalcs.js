import { rMultiple, evaluatePortfolio } from './r.js';

const round2 = (n) => (n != null && !Number.isNaN(n) ? Math.round(n * 100) / 100 : null);

export const calcPlan = (pivot, stop, settings, overrides = {}) => {
  if (!pivot || !stop || pivot <= stop) return null;
  const portfolio = settings.portfolioSize || 0;
  const riskPct = overrides.riskPct ?? settings.defaultRiskPct ?? 1.5;
  const riskAmount = portfolio * (riskPct / 100);
  const riskPerShare = pivot - stop;
  const shares = Math.floor(riskAmount / riskPerShare);
  const positionVal = shares * pivot;
  const positionPct = portfolio > 0 ? (positionVal / portfolio) * 100 : 0;
  return {
    riskAmount: round2(riskAmount),
    riskPerShare: round2(riskPerShare),
    shares,
    positionValue: round2(positionVal),
    positionPct: round2(positionPct),
    riskPct,
  };
};

export const calcRR = (pivot, stop, resistance = null, rrManual = null) => {
  if (!pivot || !stop) return null;
  const rps = pivot - stop;
  if (rps <= 0) return null;
  if (resistance != null && resistance > pivot) {
    const rr = (resistance - pivot) / rps;
    return {
      rr: round2(rr),
      targetRef: round2(resistance),
      mode: 'resistance',
    };
  }
  if (rrManual != null && rrManual > 0) {
    return {
      rr: round2(rrManual),
      targetRef: round2(pivot + rrManual * rps),
      mode: 'manual',
    };
  }
  return null;
};

export const calcSlippage = (entryPrice, pivot) => {
  if (entryPrice == null || !pivot) return null;
  const diff = entryPrice - pivot;
  const pct = (diff / pivot) * 100;
  const quality =
    pct <= 1 ? 'excellent' : pct <= 3 ? 'acceptable' : 'late';
  return {
    amount: round2(diff),
    pct: round2(pct),
    quality,
  };
};

export const calcCurrentR = (currentPrice, entry, currentStop) => {
  if (currentPrice == null || !entry || currentStop == null) return null;
  const r = rMultiple({ entry, stop: currentStop, price: currentPrice });
  if (entry - currentStop <= 0) return null;
  return round2(r);
};

export const calcFinalR = (closePrice, entry, originalStop) => {
  if (closePrice == null || entry == null || originalStop == null) return null;
  if (entry - originalStop <= 0) return null;
  return round2(rMultiple({ entry, stop: originalStop, price: closePrice }));
};

export const calcPortfolioRisk = (openTrades, portfolioSize) => {
  const snap = evaluatePortfolio({ open: openTrades, closed: [], portfolioSize });
  return snap.portfolioRisk;
};

export const calcProgressiveExposure = (closedStocks) => {
  const snap = evaluatePortfolio({ open: [], closed: closedStocks, portfolioSize: 1 });
  return snap.progressiveExposure;
};

export { round2 };
