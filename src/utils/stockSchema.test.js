import { describe, it, expect } from 'vitest';
import {
  migrateStockToPhaseModel,
  tradeToStock,
  mergeTradesIntoWatchlist,
  STATUS,
} from './stockSchema.js';

const hybrid = {
  id: 's_1',
  ticker: 'AAPL',
  name: 'Apple',
  company: 'Apple Inc',
  sector: 'Technology',
  style: 'growth',
  stars: 4,
  status: 'watching',
  watch: { reason: 'SEPA', tags: ['ep'] },
  notes: { chart: null, financial: null, daily: null, sources: null },
  phases: {
    trend: { label: 'الاتجاه', items: ['x'], checks: [false] },
    pattern: { label: 'النموذج', items: ['x'], checks: [false] },
    entry: { label: 'الدخول', items: ['x'], checks: [false] },
  },
  strategies: ['minervini'],
  readiness: 40,
  plan: { pivot: 10, stop: 9, riskPct: 1.5 },
  extraKeep: 'must-survive',
};

describe('migrateStockToPhaseModel', () => {
  it('preserves watch, name, style, stars, and unknown fields', () => {
    const result = migrateStockToPhaseModel(hybrid);

    expect(result.watch.reason).toBe('SEPA');
    expect(result.name).toBe('Apple');
    expect(result.style).toBe('growth');
    expect(result.stars).toBe(4);
    expect(result.extraKeep).toBe('must-survive');
    expect(result.ticker).toBe('AAPL');
    expect(result.status === STATUS.WATCHING || result.status === 'watching').toBe(true);
    expect(result.plan.pivot).toBe(10);
  });
});

describe('tradeToStock', () => {
  it('still maps closed trades with finalR', () => {
    const result = tradeToStock({
      id: 1,
      ticker: 'MSFT',
      company: 'M',
      status: 'closed',
      entryPrice: 100,
      stopLoss: 90,
      shares: 10,
      closePrice: 110,
      closeDate: '2026-01-01',
      rMultiple: 1,
      entryDate: '2025-12-01',
    });

    expect(result.status).toBe('closed');
    expect(result.close.finalR).toBe(1);
  });
});
