import { describe, expect, it } from 'vitest';
import {
  rMultiple,
  initialRisk,
  rewardRisk,
  sizePosition,
  evaluatePortfolio,
  evaluateTrade,
  accountEquity,
  watchlistBuckets,
  openTrade,
  hardBlocks,
  chaseWarning,
} from './r.js';

describe('rMultiple', () => {
  it('returns positive R from named prices (no argument-order trap)', () => {
    expect(rMultiple({ entry: 100, stop: 90, price: 120 })).toBe(2);
  });

  it('returns negative R on a loss', () => {
    expect(rMultiple({ entry: 100, stop: 90, price: 80 })).toBe(-2);
  });

  it('returns 0 when stop is at or above entry', () => {
    expect(rMultiple({ entry: 100, stop: 110, price: 120 })).toBe(0);
  });
});

describe('initialRisk', () => {
  it('returns dollar risk of the initial stop', () => {
    expect(initialRisk({ entry: 100, stop: 90, shares: 50 })).toBe(500);
  });
});

describe('rewardRisk', () => {
  it('returns reward/risk to a target', () => {
    expect(rewardRisk({ entry: 100, stop: 90, target: 120 })).toBe(2);
  });

  it('returns 0 when there is no risk', () => {
    expect(rewardRisk({ entry: 100, stop: 100, target: 120 })).toBe(0);
  });
});

describe('sizePosition', () => {
  it('sizes shares from percent risk (settings shape: 1.5 means 1.5%)', () => {
    const pos = sizePosition({
      pivot: 100,
      stop: 90,
      portfolioSize: 100000,
      riskPct: 1.5,
      maxPositionPct: 25,
    });
    expect(pos.shares).toBe(150);
    expect(pos.wasCapped).toBe(false);
  });

  it('accepts fractional riskPct used by the live engine (0.015 = 1.5%)', () => {
    const pos = sizePosition({
      pivot: 100,
      stop: 90,
      portfolioSize: 100000,
      riskPct: 0.015,
      maxPositionPct: 0.25,
    });
    expect(pos.shares).toBe(150);
  });

  it('returns null when pivot is not above stop', () => {
    expect(sizePosition({ pivot: 100, stop: 100, portfolioSize: 100000, riskPct: 1.5 })).toBeNull();
  });

  it('caps shares at max position percent', () => {
    const pos = sizePosition({
      pivot: 100,
      stop: 99,
      portfolioSize: 100000,
      riskPct: 5,
      maxPositionPct: 10,
    });
    expect(pos.wasCapped).toBe(true);
    expect(pos.shares).toBe(100);
    expect(pos.positionPct).toBeCloseTo(0.1);
  });
});

describe('evaluatePortfolio', () => {
  it('returns empty heat and null metrics with no trades', () => {
    const snap = evaluatePortfolio({ open: [], closed: [], portfolioSize: 50000 });
    expect(snap.metrics).toBeNull();
    expect(snap.heat.openCount).toBe(0);
    expect(snap.heat.heatPct).toBe(0);
    expect(snap.kpis.avgR).toBeNull();
    expect(snap.consecutiveLosses).toBe(0);
  });

  it('reads Stock close.finalR without the caller flattening', () => {
    const closed = [
      { status: 'closed', close: { finalR: 2, closeDate: '2026-01-01' }, trade: { entryPrice: 100 } },
      { status: 'closed', close: { finalR: -1, closeDate: '2026-06-01' }, trade: { entryPrice: 50 } },
    ];
    const snap = evaluatePortfolio({ open: [], closed, portfolioSize: 50000 });
    expect(snap.metrics.n).toBe(2);
    expect(snap.metrics.winRate).toBe(0.5);
    expect(snap.metrics.consecutiveLosses).toBe(1);
    expect(snap.kpis.winRate).toBe(50);
  });

  it('computes heat from an open Stock nested trade', () => {
    const open = [
      {
        ticker: 'AAPL',
        status: 'open',
        trade: { entryPrice: 100, currentStop: 90, sharesActual: 50 },
      },
    ];
    const snap = evaluatePortfolio({ open, closed: [], portfolioSize: 50000 });
    expect(snap.heat.openCount).toBe(1);
    expect(snap.heat.totalRiskUSD).toBe(500);
    expect(snap.heat.heatPct).toBeCloseTo(0.01);
  });
});

describe('evaluateTrade', () => {
  const initialStop = 90;

  it('derives remaining shares from BUY minus SELL Executions', () => {
    const t = evaluateTrade({
      initialStop,
      executions: [
        { side: 'BUY', shares: 100, price: 100 },
        { side: 'SELL', shares: 30, price: 110, avgCostAtSell: 100 },
      ],
    });
    expect(t.remainingShares).toBe(70);
    expect(t.status).toBe('OPEN');
  });

  it('is CLOSED when remaining shares reach zero', () => {
    const t = evaluateTrade({
      initialStop,
      executions: [
        { side: 'BUY', shares: 100, price: 100 },
        { side: 'SELL', shares: 100, price: 110, avgCostAtSell: 100 },
      ],
    });
    expect(t.remainingShares).toBe(0);
    expect(t.status).toBe('CLOSED');
  });

  it('freezes 1R at Initial Entry and ignores a later BUY and Current Stop', () => {
    const t = evaluateTrade({
      initialStop,
      currentStop: 105,
      executions: [
        { side: 'BUY', shares: 100, price: 100 },
        { side: 'BUY', shares: 50, price: 110 },
      ],
    });
    expect(t.initialRisk).toBe(1000);
    expect(t.initialEntryPrice).toBe(100);
    expect(t.initialEntryShares).toBe(100);
  });

  it('derives Average Cost from BUY Executions only', () => {
    const t = evaluateTrade({
      initialStop,
      executions: [
        { side: 'BUY', shares: 100, price: 100 },
        { side: 'BUY', shares: 50, price: 110 },
      ],
    });
    expect(t.avgCost).toBeCloseTo(103.333, 2);
  });

  it('does not let a later BUY rewrite a prior SELL Realized P&L', () => {
    const first = evaluateTrade({
      initialStop,
      executions: [
        { side: 'BUY', shares: 100, price: 100 },
        { side: 'BUY', shares: 50, price: 110 },
        { side: 'SELL', shares: 50, price: 120, avgCostAtSell: 103.33333333333333 },
      ],
    });
    const afterAdd = evaluateTrade({
      initialStop,
      executions: [
        { side: 'BUY', shares: 100, price: 100 },
        { side: 'BUY', shares: 50, price: 110 },
        { side: 'SELL', shares: 50, price: 120, avgCostAtSell: 103.33333333333333 },
        { side: 'BUY', shares: 50, price: 130 },
      ],
    });
    expect(first.realizedPnL).toBeCloseTo((120 - 103.33333333333333) * 50, 6);
    expect(afterAdd.realizedPnL).toBeCloseTo(first.realizedPnL, 6);
  });

  it('computes open R from Unrealized P&L over frozen 1R, not Current Stop', () => {
    const t = evaluateTrade({
      initialStop,
      currentStop: 100,
      currentPrice: 120,
      executions: [{ side: 'BUY', shares: 100, price: 100 }],
    });
    expect(t.unrealizedPnL).toBe(2000);
    expect(t.openR).toBe(2);
  });

  it('computes Trade R from Realized P&L over frozen 1R after a full exit', () => {
    const t = evaluateTrade({
      initialStop,
      executions: [
        { side: 'BUY', shares: 100, price: 100 },
        { side: 'SELL', shares: 100, price: 120, avgCostAtSell: 100 },
      ],
    });
    expect(t.realizedPnL).toBe(2000);
    expect(t.tradeR).toBe(2);
  });
});

describe('accountEquity', () => {
  it('is Starting Capital plus cash movements plus Realized P&L', () => {
    const equity = accountEquity({
      startingCapital: 100000,
      cashMovements: [{ amount: 5000 }],
      trades: [
        evaluateTrade({
          initialStop: 90,
          executions: [
            { side: 'BUY', shares: 100, price: 100 },
            { side: 'SELL', shares: 100, price: 110, avgCostAtSell: 100 },
          ],
        }),
      ],
    });
    expect(equity).toBe(106000);
  });

  it('ignores Unrealized P&L on OPEN Trades', () => {
    const equity = accountEquity({
      startingCapital: 100000,
      cashMovements: [],
      trades: [
        evaluateTrade({
          initialStop: 90,
          currentPrice: 150,
          executions: [{ side: 'BUY', shares: 100, price: 100 }],
        }),
      ],
    });
    expect(equity).toBe(100000);
  });
});

describe('watchlistBuckets', () => {
  it('puts a Stock with an OPEN Trade in open, not Watching or Ready', () => {
    const stock = {
      ticker: 'NVDA',
      status: 'ready',
      plan: { pivot: 100, stop: 90 },
      notes: { chart: 'keep' },
      trades: [
        {
          initialStop: 90,
          pivot: 100,
          executions: [{ side: 'BUY', shares: 50, price: 100 }],
        },
      ],
    };
    const b = watchlistBuckets([stock]);
    expect(b.open).toHaveLength(1);
    expect(b.ready).toHaveLength(0);
    expect(b.watching).toHaveLength(0);
    expect(openTrade(stock).status).toBe('OPEN');
  });

  it('keeps the Stock in Watching after a CLOSED Trade and archives the campaign', () => {
    const stock = {
      ticker: 'NVDA',
      status: 'watching',
      notes: { chart: 'thesis' },
      strategies: ['s1'],
      plan: { pivot: null, stop: null },
      trades: [
        {
          initialStop: 90,
          pivot: 100,
          executions: [
            { side: 'BUY', shares: 50, price: 100 },
            { side: 'SELL', shares: 50, price: 120, avgCostAtSell: 100 },
          ],
        },
      ],
    };
    const b = watchlistBuckets([stock]);
    expect(b.watching).toHaveLength(1);
    expect(b.watching[0].notes.chart).toBe('thesis');
    expect(b.open).toHaveLength(0);
    expect(b.closed).toHaveLength(1);
    expect(b.closed[0].stock.ticker).toBe('NVDA');
    expect(b.closed[0].trade.status).toBe('CLOSED');
  });

  it('lists a Stock as Ready when it has a Plan and no OPEN Trade', () => {
    const stock = {
      ticker: 'AAPL',
      status: 'ready',
      plan: { pivot: 200, stop: 180 },
      trades: [],
    };
    const b = watchlistBuckets([stock]);
    expect(b.ready).toHaveLength(1);
    expect(b.watching).toHaveLength(0);
    expect(b.open).toHaveLength(0);
  });
});

describe('hardBlocks', () => {
  const equity = 100000;

  it('refuses a Pyramid Add at or below Average Cost', () => {
    const trade = evaluateTrade({
      initialStop: 90,
      executions: [{ side: 'BUY', shares: 100, price: 100 }],
    });
    expect(hardBlocks({ action: 'pyramidAdd', trade, price: 100, accountEquity: equity }).block).toBe(true);
    expect(hardBlocks({ action: 'pyramidAdd', trade, price: 99, accountEquity: equity }).block).toBe(true);
    expect(hardBlocks({ action: 'pyramidAdd', trade, price: 101, accountEquity: equity }).block).toBe(false);
  });

  it('refuses a second OPEN Trade on the same Stock', () => {
    const stock = {
      trades: [
        {
          initialStop: 90,
          executions: [{ side: 'BUY', shares: 10, price: 100 }],
        },
      ],
    };
    expect(hardBlocks({ action: 'initialEntry', stock, accountEquity: equity, positionValue: 1000 }).block).toBe(true);
  });

  it('refuses a new position above 50% of Account Equity', () => {
    expect(
      hardBlocks({ action: 'initialEntry', stock: { trades: [] }, accountEquity: equity, positionValue: 50001 }).block
    ).toBe(true);
    expect(
      hardBlocks({ action: 'initialEntry', stock: { trades: [] }, accountEquity: equity, positionValue: 49999 }).block
    ).toBe(false);
  });

  it('does not Hard Block a Chase on Initial Entry', () => {
    const advice = chaseWarning({ pivot: 100, fill: 106 });
    expect(advice.warn).toBe(true);
    expect(
      hardBlocks({ action: 'initialEntry', stock: { trades: [] }, accountEquity: equity, positionValue: 10000 }).block
    ).toBe(false);
  });
});
