/**
 * Deep R module.
 *
 * Callers learn three verbs:
 *   rMultiple({ entry, stop, price })
 *   sizePosition({ pivot, stop, portfolioSize, riskPct, maxPositionPct })
 *   evaluatePortfolio({ open, closed, portfolioSize })
 *
 * Named prices hide the entry/exit argument-order trap that existed across
 * calculations.js and rEngine.js. Those files stay as thin adapters.
 */

function asFraction(value, { percentIfGreaterThanOne = true } = {}) {
  if (value == null || Number.isNaN(Number(value))) return 0;
  const n = Number(value);
  if (percentIfGreaterThanOne && n > 1) return n / 100;
  return n;
}

function flattenTrade(item) {
  if (!item || typeof item !== 'object') return item;
  const nested = item.trade || {};
  const close = item.close || {};
  return {
    ...nested,
    id: item.id ?? nested.id,
    ticker: item.ticker ?? nested.ticker,
    company: item.company ?? nested.company,
    status: item.status ?? nested.status,
    sector: item.sector ?? nested.sector,
    entryPrice: nested.entryPrice ?? item.entryPrice,
    shares: nested.sharesActual ?? nested.shares ?? item.sharesActual ?? item.shares,
    sharesActual: nested.sharesActual ?? item.sharesActual,
    currentStop: nested.currentStop ?? nested.stopLoss ?? item.plan?.stop ?? item.currentStop ?? item.stopLoss,
    stopLoss: nested.stopLoss ?? item.stopLoss,
    originalStop: nested.originalStop ?? item.originalStop,
    rMultiple: close.finalR ?? nested.finalR ?? nested.rMultiple ?? item.rMultiple,
    closePrice: close.closePrice ?? nested.closePrice ?? item.closePrice,
    closeDate: close.closeDate ?? nested.closeDate ?? item.closeDate,
    entryDate: nested.entryDate ?? item.entryDate,
    pyramidEntries: nested.pyramidEntries ?? item.pyramidEntries,
    remainingShares: nested.remainingShares ?? item.remainingShares,
  };
}

function tradeShares(t) {
  return t.sharesActual ?? t.shares ?? t.remainingShares ?? 0;
}

function daysBetween(dateA, dateB) {
  if (!dateA || !dateB) return 0;
  const a = new Date(dateA).getTime();
  const b = new Date(dateB).getTime();
  return Math.max(0, Math.abs(Math.round((b - a) / 86400000)));
}

/**
 * R-multiple from named prices. `price` is mark (open) or exit (closed).
 * Returns 0 when stop does not sit below entry.
 */
export function rMultiple({ entry, stop, price }) {
  const risk = entry - stop;
  if (!risk || risk <= 0) return 0;
  return (price - entry) / risk;
}

/** Initial dollar risk at the original stop. */
export function initialRisk({ entry, stop, shares }) {
  return (entry - stop) * shares;
}

/** Reward-to-risk versus a target price. Rounded to 2 decimals. */
export function rewardRisk({ entry, stop, target }) {
  const risk = entry - stop;
  const reward = target - entry;
  if (risk <= 0) return 0;
  return parseFloat((reward / risk).toFixed(2));
}

/**
 * Size a new position. `riskPct` and `maxPositionPct` accept either
 * percent (1.5, 25) or fraction (0.015, 0.25) — the conversion is hidden.
 */
export function sizePosition({
  pivot,
  stop,
  portfolioSize,
  riskPct = 1.5,
  maxPositionPct = 25,
}) {
  if (!pivot || !stop || pivot <= stop || !portfolioSize) return null;

  const riskFrac = asFraction(riskPct);
  const maxFrac = asFraction(maxPositionPct);
  const riskAmount = portfolioSize * riskFrac;
  const riskPerShare = pivot - stop;
  if (riskPerShare <= 0) return null;

  const sharesRaw = Math.floor(riskAmount / riskPerShare);
  const positionValue = sharesRaw * pivot;
  const positionPct = positionValue / portfolioSize;
  const capped = positionPct > maxFrac;
  const shares = capped ? Math.floor((portfolioSize * maxFrac) / pivot) : sharesRaw;
  const finalValue = shares * pivot;
  const finalPct = finalValue / portfolioSize;
  const actualRiskUSD = shares * riskPerShare;
  const actualRiskPct = actualRiskUSD / portfolioSize;

  return {
    shares,
    positionValue: finalValue,
    positionPct: finalPct,
    riskAmount: actualRiskUSD,
    riskPct: actualRiskPct,
    riskPerShare,
    wasCapped: capped,
  };
}

function systemMetrics(closedTrades) {
  if (!closedTrades || closedTrades.length === 0) return null;

  const rMultiples = closedTrades
    .map((t) => t.close?.finalR ?? t.finalR ?? t.rMultiple)
    .filter((r) => r !== undefined && r !== null);

  if (rMultiples.length === 0) return null;

  const n = rMultiples.length;
  const winners = rMultiples.filter((r) => r > 0);
  const losers = rMultiples.filter((r) => r <= 0);
  const winRate = winners.length / n;
  const avgWinR =
    winners.length > 0 ? winners.reduce((s, r) => s + r, 0) / winners.length : 0;
  const avgLossR =
    losers.length > 0 ? losers.reduce((s, r) => s + r, 0) / losers.length : -1;
  const expectancy = winRate * avgWinR + (1 - winRate) * avgLossR;
  const totalWins = winners.reduce((s, r) => s + r, 0);
  const totalLosses = Math.abs(losers.reduce((s, r) => s + r, 0));
  const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? Infinity : 0;
  const payoffRatio = Math.abs(avgLossR) > 0 ? avgWinR / Math.abs(avgLossR) : 0;
  const mean = expectancy;
  const variance = rMultiples.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / n;
  const stdDev = Math.sqrt(variance);
  const sqn = stdDev > 0 ? (expectancy / stdDev) * Math.sqrt(n) : 0;
  const sqnLabel =
    sqn >= 3 ? 'ممتاز 🔥' :
    sqn >= 2 ? 'جيد جداً ✅' :
    sqn >= 1.6 ? 'مقبول 🟡' : 'ضعيف ⚠️';
  const breakevenWinRate = (rr) => 1 / (1 + rr);
  const largestWin = winners.length > 0 ? Math.max(...winners, 0) : 0;
  const largestLoss = losers.length > 0 ? Math.min(...losers, 0) : 0;

  let consecutiveLosses = 0;
  let consecutiveWins = 0;
  for (let i = rMultiples.length - 1; i >= 0; i--) {
    if (rMultiples[i] <= 0) {
      if (consecutiveWins > 0) break;
      consecutiveLosses++;
    } else {
      if (consecutiveLosses > 0) break;
      consecutiveWins++;
    }
  }

  let maxDrawdownR = 0;
  let currentDrawdown = 0;
  rMultiples.forEach((r) => {
    if (r < 0) {
      currentDrawdown += r;
      maxDrawdownR = Math.min(maxDrawdownR, currentDrawdown);
    } else {
      currentDrawdown = 0;
    }
  });

  let cumR = 0;
  const cumulativeR = rMultiples.map((r) => {
    cumR += r;
    return cumR;
  });

  const sortedClosed = [...(closedTrades || [])].sort(
    (a, b) =>
      new Date(a.close?.closeDate ?? a.closeDate ?? 0) -
      new Date(b.close?.closeDate ?? b.closeDate ?? 0)
  );
  const firstDate = sortedClosed[0]?.close?.closeDate ?? sortedClosed[0]?.closeDate;
  const lastDate = sortedClosed[sortedClosed.length - 1]?.close?.closeDate ?? sortedClosed[sortedClosed.length - 1]?.closeDate;
  const days = daysBetween(firstDate, lastDate);
  const months = Math.max(1, days / 30);
  const tradesPerYear = n >= 1 ? (n / months) * 12 : n;
  const annualRProjection = expectancy * tradesPerYear;

  return {
    n,
    winRate,
    avgWinR,
    avgLossR,
    expectancy,
    profitFactor,
    payoffRatio,
    sqn,
    sqnLabel,
    largestWin,
    largestLoss,
    consecutiveLosses,
    consecutiveWins,
    maxDrawdownR,
    cumulativeR,
    rMultiples,
    annualRProjection,
    tradesPerYear,
    breakevenAt2R: breakevenWinRate(2),
    breakevenAt3R: breakevenWinRate(3),
    last10WinRate:
      rMultiples.length >= 10
        ? rMultiples.slice(-10).filter((r) => r > 0).length / 10
        : winRate,
  };
}

function computeHeat(openTrades, portfolioSize) {
  if (!portfolioSize || portfolioSize <= 0)
    return { totalRiskUSD: 0, heatPct: 0, heatLabel: '—', openCount: 0 };

  const totalRiskUSD = (openTrades || []).reduce((sum, trade) => {
    const t = trade.trade || trade;
    const shares = t.sharesActual ?? t.shares ?? 0;
    const entry = t.entryPrice ?? 0;
    const stop = t.currentStop ?? t.stopLoss ?? 0;
    const risk = Math.max(0, entry - stop) * shares;
    return sum + risk;
  }, 0);

  const heatPct = totalRiskUSD / portfolioSize;
  const heatLabel =
    heatPct <= 0.03 ? 'آمن 🟢' :
    heatPct <= 0.06 ? 'متوسط 🟡' : 'عالٍ 🔴';

  return {
    totalRiskUSD,
    heatPct,
    heatLabel,
    openCount: (openTrades || []).length,
  };
}

function positionValue(trade) {
  const t = flattenTrade(trade);
  const initial = t.shares ?? t.sharesActual ?? 0;
  const adds = (t.pyramidEntries || []).reduce((s, e) => s + (e.shares || 0), 0);
  const totalShares = initial + adds;
  const entry = t.entryPrice || 0;
  if (totalShares > 0 && entry > 0) {
    let cost = entry * initial;
    let total = initial;
    (t.pyramidEntries || []).forEach((e) => {
      cost += (e.price || 0) * (e.shares || 0);
      total += e.shares || 0;
    });
    const avg = total > 0 ? cost / total : entry;
    return totalShares * avg;
  }
  return (t.entryPrice || 0) * (t.shares || t.sharesActual || 0);
}

function computeKpis(flatTrades, portfolioSize) {
  const closed = flatTrades.filter((t) => t.status === 'closed');
  const open = flatTrades.filter((t) => t.status === 'open');
  const portfolio = portfolioSize || 1;

  const avgR = closed.length > 0 ? closed.reduce((s, t) => s + (t.rMultiple ?? 0), 0) / closed.length : null;
  const wins = closed.filter((t) => (t.rMultiple ?? 0) > 0).length;
  const winRate = closed.length > 0 ? (wins / closed.length) * 100 : null;

  let profitFactor = null;
  if (closed.length > 0) {
    let grossWins = 0;
    let grossLosses = 0;
    closed.forEach((t) => {
      const shares = tradeShares(t);
      const pnl = (t.closePrice - t.entryPrice) * shares;
      if (pnl > 0) grossWins += pnl;
      else grossLosses += Math.abs(pnl);
    });
    profitFactor = grossLosses > 0 ? grossWins / grossLosses : (grossWins > 0 ? 999 : null);
  }

  const openValue = open.reduce((s, t) => s + (t.entryPrice || 0) * tradeShares(t), 0);
  const exposure = portfolio > 0 ? (openValue / portfolio) * 100 : null;

  let maxDrawdown = null;
  if (closed.length > 0) {
    const sorted = [...closed].sort((a, b) => new Date(a.closeDate || 0) - new Date(b.closeDate || 0));
    let peak = 0;
    let maxDD = 0;
    let cum = 0;
    sorted.forEach((t) => {
      const shares = tradeShares(t);
      const pnl = (t.closePrice - t.entryPrice) * shares;
      cum += pnl;
      if (cum > peak) peak = cum;
      const dd = peak - cum;
      if (dd > maxDD) maxDD = dd;
    });
    maxDrawdown = peak > 0 ? (maxDD / peak) * 100 : 0;
  }
  return { avgR, winRate, profitFactor, exposure, maxDrawdown };
}

function rDistribution(flatTrades) {
  const closed = flatTrades.filter((t) => t.status === 'closed');
  const ranges = [
    { range: '≥2R', min: 2, max: Infinity },
    { range: '1R–2R', min: 1, max: 2 },
    { range: '0–1R', min: 0, max: 1 },
    { range: '-1R–0', min: -1, max: 0 },
    { range: '<-1R', min: -Infinity, max: -1 },
  ];
  return ranges.map((r) => {
    const count = closed.filter((t) => t.rMultiple != null && t.rMultiple >= r.min && t.rMultiple < r.max).length;
    const pct = closed.length > 0 ? (count / closed.length) * 100 : 0;
    return { ...r, count, pct };
  });
}

function monthlyNetR(flatTrades, now = new Date()) {
  const closed = flatTrades.filter((t) => t.status === 'closed' && t.closeDate);
  const byMonth = {};
  closed.forEach((t) => {
    const ym = String(t.closeDate).slice(0, 7);
    if (!byMonth[ym]) byMonth[ym] = 0;
    byMonth[ym] += t.rMultiple ?? 0;
  });
  const last6 = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    last6.push({ month: ym, netR: byMonth[ym] ?? 0 });
  }
  return last6.reverse();
}

function consecutiveLossesFromFlat(flatTrades) {
  const closed = flatTrades
    .filter((t) => t.status === 'closed' && t.closeDate)
    .sort((a, b) => new Date(b.closeDate) - new Date(a.closeDate));
  let count = 0;
  for (const t of closed) {
    const r = t.rMultiple;
    if (r == null || r >= 0) break;
    count += 1;
  }
  return count;
}

function progressiveExposure(closedStocks) {
  const last10 = (closedStocks || [])
    .filter((s) => s.status === 'closed')
    .sort(
      (a, b) =>
        new Date(b.close?.closeDate || b.closeDate || 0) - new Date(a.close?.closeDate || a.closeDate || 0)
    )
    .slice(0, 10);
  if (last10.length < 3) return null;
  const winners = last10.filter((s) => (s.close?.finalR ?? flattenTrade(s).rMultiple ?? 0) > 0);
  const winRate = (winners.length / last10.length) * 100;
  const suggested = winRate >= 60 ? 2.0 : winRate >= 40 ? 1.5 : 0.75;
  const phase = winRate >= 60 ? 'easy' : winRate >= 40 ? 'normal' : 'hard';
  return {
    winRate: Math.round(winRate * 100) / 100,
    suggested,
    phase,
    count: last10.length,
  };
}

function portfolioRisk(openItems, portfolioSize) {
  if (!portfolioSize || portfolioSize <= 0) return null;
  const trades = (openItems || [])
    .map((stock) => {
      const t = flattenTrade(stock);
      const entry = t.entryPrice ?? stock.trade?.entryPrice;
      const stop = t.currentStop ?? stock.trade?.currentStop ?? stock.plan?.stop;
      const shares = stock.trade?.remainingShares ?? t.remainingShares ?? t.sharesActual ?? t.shares ?? 0;
      if (entry == null || stop == null || !shares) return null;
      const riskAmt = Math.max(0, (entry - stop) * shares);
      const riskPct = (riskAmt / portfolioSize) * 100;
      const isProtected = stop >= entry;
      return {
        ticker: stock.ticker ?? t.ticker,
        riskAmount: Math.round(riskAmt * 100) / 100,
        riskPct: Math.round(riskPct * 100) / 100,
        isProtected,
      };
    })
    .filter(Boolean);
  const totalRisk = trades.reduce((s, t) => s + t.riskAmount, 0);
  const totalRiskPct = (totalRisk / portfolioSize) * 100;
  const level = totalRiskPct <= 3 ? 'low' : totalRiskPct <= 6 ? 'medium' : 'high';
  return {
    trades,
    totalRisk: Math.round(totalRisk * 100) / 100,
    totalRiskPct: Math.round(totalRiskPct * 100) / 100,
    level,
  };
}

/**
 * One snapshot for dashboard / stats. Accepts nested Stock records or flat trades.
 */
export function evaluatePortfolio({ open = [], closed = [], portfolioSize = 0 } = {}) {
  const openItems = open || [];
  const closedItems = closed || [];
  const flatOpen = openItems.map(flattenTrade);
  const flatClosed = closedItems.map((s) => {
    const f = flattenTrade(s);
    return { ...f, status: f.status || 'closed' };
  });
  const flat = flatOpen.map((t) => ({ ...t, status: t.status || 'open' })).concat(flatClosed);

  const exposure = portfolioSize > 0
    ? (flatOpen.reduce((s, t) => s + positionValue(t), 0) / portfolioSize) * 100
    : 0;

  return {
    metrics: systemMetrics(closedItems),
    heat: computeHeat(openItems, portfolioSize),
    kpis: computeKpis(flat, portfolioSize),
    rDistribution: rDistribution(flat),
    monthlyNetR: monthlyNetR(flat),
    consecutiveLosses: consecutiveLossesFromFlat(flat),
    exposure,
    portfolioRisk: portfolioRisk(openItems, portfolioSize),
    progressiveExposure: progressiveExposure(closedItems),
  };
}

export { systemMetrics, computeHeat };

function firstBuy(executions) {
  return (executions || []).find((e) => e && e.side === 'BUY');
}

function runningAvgCost(buys) {
  let cost = 0;
  let shares = 0;
  for (const e of buys) {
    const n = e.shares || 0;
    cost += (e.price || 0) * n;
    shares += n;
  }
  return shares > 0 ? cost / shares : 0;
}

/**
 * Derive one Trade from its Executions and frozen anchors.
 * Remaining shares, Average Cost, 1R, and P&L are not stored.
 */
export function evaluateTrade({
  executions = [],
  initialStop,
  currentStop,
  currentPrice,
  initialEntryPrice,
  initialEntryShares,
} = {}) {
  const fills = executions || [];
  let remainingShares = 0;
  const buys = [];
  let realizedPnL = 0;

  for (const e of fills) {
    if (!e) continue;
    if (e.side === 'BUY') {
      remainingShares += e.shares || 0;
      buys.push(e);
    } else if (e.side === 'SELL') {
      const sold = e.shares || 0;
      remainingShares -= sold;
      const cost =
        e.avgCostAtSell != null ? e.avgCostAtSell : runningAvgCost(buys);
      realizedPnL += ((e.price || 0) - cost) * sold;
    }
  }

  const entry = firstBuy(fills);
  const entryPrice = initialEntryPrice ?? entry?.price ?? 0;
  const entryShares = initialEntryShares ?? entry?.shares ?? 0;
  const stop = initialStop ?? 0;
  const initialRisk$ = (entryPrice - stop) * entryShares;
  const avgCost = runningAvgCost(buys);
  const unrealizedPnL =
    remainingShares > 0 && currentPrice != null
      ? (currentPrice - avgCost) * remainingShares
      : 0;
  const openR = initialRisk$ > 0 ? unrealizedPnL / initialRisk$ : 0;
  const tradeR = initialRisk$ > 0 ? realizedPnL / initialRisk$ : 0;

  return {
    remainingShares: Math.max(0, remainingShares),
    avgCost,
    initialRisk: initialRisk$,
    initialEntryPrice: entryPrice,
    initialEntryShares: entryShares,
    realizedPnL,
    unrealizedPnL,
    openR,
    tradeR,
    status: remainingShares > 0 ? 'OPEN' : 'CLOSED',
    currentStop,
  };
}

/** Account Equity: Starting Capital + cash movements + Realized P&L. */
export function accountEquity({
  startingCapital = 0,
  cashMovements = [],
  trades = [],
} = {}) {
  const cash = (cashMovements || []).reduce((s, m) => s + (m.amount || 0), 0);
  const realized = (trades || []).reduce((s, t) => s + (t.realizedPnL || 0), 0);
  return startingCapital + cash + realized;
}

export function evaluateStoredTrade(trade) {
  if (!trade) return null;
  if (trade.executions) return evaluateTrade(trade);
  return null;
}

export function openTrade(stock) {
  const trades = stock?.trades || [];
  for (const t of trades) {
    const derived = evaluateStoredTrade(t);
    if (derived && derived.status === 'OPEN') return { ...t, ...derived };
  }
  return null;
}

export function setupStatus(stock) {
  const pivot = stock?.plan?.pivot;
  const stop = stock?.plan?.stop;
  if (pivot > 0 && stop != null && pivot > stop) return 'ready';
  return 'watching';
}

/** Split Stocks into Watching / Ready / Open (derived) / CLOSED Trade archive. */
export function watchlistBuckets(stocks = []) {
  const watching = [];
  const ready = [];
  const open = [];
  const closed = [];
  for (const stock of stocks || []) {
    const ot = openTrade(stock);
    if (ot) open.push(stock);
    else if (setupStatus(stock) === 'ready') ready.push(stock);
    else watching.push(stock);
    for (const t of stock.trades || []) {
      const derived = evaluateStoredTrade(t);
      if (derived && derived.status === 'CLOSED') {
        closed.push({ stock, trade: { ...t, ...derived } });
      }
    }
  }
  return { watching, ready, open, closed };
}

const HARD_MAX_POSITION = 0.5;
const CHASE_PCT = 0.05;

export function chaseWarning({ pivot, fill }) {
  if (!pivot || !fill) return { warn: false };
  return { warn: fill > pivot * (1 + CHASE_PCT) };
}

export function hardBlocks({
  action,
  stock,
  trade,
  price,
  accountEquity = 0,
  positionValue = 0,
} = {}) {
  if (action === 'pyramidAdd') {
    const avg = trade?.avgCost ?? 0;
    if (price != null && avg > 0 && price <= avg) {
      return { block: true, reason: 'averaging-down' };
    }
    return { block: false };
  }
  if (action === 'initialEntry') {
    if (openTrade(stock)) {
      return { block: true, reason: 'second-open-trade' };
    }
    if (accountEquity > 0 && positionValue > accountEquity * HARD_MAX_POSITION) {
      return { block: true, reason: 'hard-max-position' };
    }
    return { block: false };
  }
  return { block: false };
}
