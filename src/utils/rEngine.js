/**
 * Adapter over the deep R module.
 * Characterization tests lock calcRMultiple(exit, entry, stop) — do not swap.
 */

import { rMultiple, initialRisk, sizePosition, systemMetrics, computeHeat } from './r.js';

/** R value (initial risk in $) */
export const calcR = (entry, stop, shares) =>
  initialRisk({ entry, stop, shares });

/** R-multiple for a closed trade — argument order is exit, entry, stop */
export const calcRMultiple = (exitPrice, entry, stop) =>
  rMultiple({ entry, stop, price: exitPrice });

/** Current R-multiple for an open trade (live price) */
export const calcCurrentR = (currentPrice, entry, originalStop) =>
  rMultiple({ entry, stop: originalStop, price: currentPrice });

export function calcSystemMetrics(closedTrades) {
  return systemMetrics(closedTrades);
}

export function calcDynamicRisk(metrics, settings = {}) {
  const {
    winRate = 0.5,
    payoffRatio = 2,
    expectancy = 0,
    consecutiveLosses = 0,
  } = metrics || {};

  const fullKelly = winRate - (1 - winRate) / Math.max(payoffRatio, 0.01);
  const halfKelly = Math.max(0.005, Math.min(0.5, fullKelly / 2));

  const maxRisk = settings.maxRiskPct ?? 0.02;
  let riskPct = Math.min(halfKelly, maxRisk);

  const last10WinRate = metrics?.last10WinRate ?? winRate;
  let marketCondition;
  let marketLabel;
  if (last10WinRate >= 0.6) {
    marketCondition = 'easy';
    marketLabel = 'سوق سهل 🟢';
    riskPct = Math.min(riskPct * 1.0, maxRisk);
  } else if (last10WinRate >= 0.4) {
    marketCondition = 'normal';
    marketLabel = 'طبيعي 🟡';
    riskPct = Math.min(riskPct * 0.75, maxRisk * 0.75);
  } else {
    marketCondition = 'hard';
    marketLabel = 'سوق صعب 🔴';
    riskPct = Math.min(riskPct * 0.5, maxRisk * 0.5);
  }

  let penaltyLabel = '';
  if (consecutiveLosses >= 5) {
    riskPct *= 0.5;
    penaltyLabel = '⚠️ 5 خسائر متتالية — نصف الحجم';
  } else if (consecutiveLosses >= 3) {
    riskPct *= 0.75;
    penaltyLabel = '⚠️ 3 خسائر متتالية — تخفيض 25%';
  }

  if ((metrics?.sqn || 0) > 2 && consecutiveLosses === 0) {
    riskPct = Math.min(riskPct * 1.1, maxRisk);
  }

  return {
    riskPct: Math.max(0.005, riskPct),
    fullKelly,
    halfKelly,
    marketCondition,
    marketLabel,
    penaltyLabel,
    reasoning: `${marketLabel}${penaltyLabel ? ' + ' + penaltyLabel : ''}`,
  };
}

export function calcPosition({
  pivot,
  stop,
  portfolioSize,
  riskPct,
  maxPositionPct = 0.25,
}) {
  return sizePosition({ pivot, stop, portfolioSize, riskPct, maxPositionPct });
}

export function calcTargets(entry, stop, metrics = {}) {
  if (!entry || !stop || entry <= stop) return null;
  const riskPerShare = entry - stop;
  const avgRR = metrics?.avgWinR ?? 2;

  return {
    target1R: entry + 1 * riskPerShare,
    target2R: entry + 2 * riskPerShare,
    target3R: entry + 3 * riskPerShare,
    targetAvg: entry + avgRR * riskPerShare,
    riskPerShare,
    breakevenStop: entry,
  };
}

export function calcPortfolioHeat(openTrades, portfolioSize) {
  return computeHeat(openTrades, portfolioSize);
}
