import { describe, expect, it } from 'vitest';
import { rMultiple, initialRisk, rewardRisk, sizePosition, evaluatePortfolio } from './r.js';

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
