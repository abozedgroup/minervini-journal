import { beforeEach, describe, expect, it, vi } from 'vitest';
import { autoGrade, migrateStock, migrateSettings, saveUser, loadUser } from './storage.js';

function stubLocalStorage() {
  const store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: (k) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  });
}

describe('autoGrade', () => {
  it('grades A when finalR >= 3', () => {
    expect(autoGrade({ close: { finalR: 3 } }).grade).toBe('A');
  });

  it('grades A when finalR >= 2', () => {
    expect(autoGrade({ close: { finalR: 2 } }).grade).toBe('A');
  });

  it('grades B when finalR >= 1', () => {
    expect(autoGrade({ close: { finalR: 1 } }).grade).toBe('B');
  });

  it('grades C when finalR >= 0', () => {
    expect(autoGrade({ close: { finalR: 0 } }).grade).toBe('C');
  });

  it('grades C when finalR > -1', () => {
    expect(autoGrade({ close: { finalR: -0.5 } }).grade).toBe('C');
  });

  it('grades D when finalR <= -1', () => {
    expect(autoGrade({ close: { finalR: -1 } }).grade).toBe('D');
  });
});

describe('migrateStock', () => {
  it('preserves watch, style, stars, and name fields', () => {
    const stock = {
      ticker: 'AAPL',
      watch: { reason: 'SEPA' },
      style: 'growth',
      stars: 4,
      name: 'Apple',
    };
    const result = migrateStock(stock);
    expect(result.watch.reason).toBe('SEPA');
    expect(result.style).toBe('growth');
    expect(result.stars).toBe(4);
    expect(result.name).toBe('Apple');
    expect(result.ticker).toBe('AAPL');
  });

  it('turns a legacy open Stock into Watching/Ready plus an OPEN Trade of Executions', () => {
    const result = migrateStock({
      ticker: 'NVDA',
      status: 'open',
      notes: { chart: 'keep-me' },
      strategies: ['sep'],
      plan: { pivot: 100, stop: 90 },
      trade: {
        entryPrice: 100,
        entryDate: '2026-01-01T00:00:00.000Z',
        sharesActual: 80,
        originalStop: 90,
        currentStop: 90,
        pyramidEntries: [{ price: 110, shares: 20, date: '2026-01-10T00:00:00.000Z' }],
      },
    });
    expect(result.status).toBe('ready');
    expect(result.notes.chart).toBe('keep-me');
    expect(result.strategies).toEqual(['sep']);
    expect(result.trades).toHaveLength(1);
    const buys = result.trades[0].executions.filter((e) => e.side === 'BUY');
    expect(buys).toHaveLength(2);
    expect(result.trades[0].initialStop).toBe(90);
    expect(result.trades[0].pivot).toBe(100);
  });

  it('archives a legacy closed Stock as Watching with a CLOSED Trade and keeps notes', () => {
    const result = migrateStock({
      ticker: 'NVDA',
      status: 'closed',
      notes: { chart: 'old thesis' },
      plan: { pivot: 100, stop: 90 },
      trade: {
        entryPrice: 100,
        entryDate: '2026-01-01T00:00:00.000Z',
        sharesActual: 50,
        originalStop: 90,
        currentStop: 90,
      },
      close: { closePrice: 120, closeDate: '2026-02-01T00:00:00.000Z', finalR: 2 },
    });
    expect(result.status).toBe('watching');
    expect(result.plan.pivot).toBeNull();
    expect(result.notes.chart).toBe('old thesis');
    expect(result.trades).toHaveLength(1);
    const sides = result.trades[0].executions.map((e) => e.side);
    expect(sides).toEqual(['BUY', 'SELL']);
  });
});

describe('migrateSettings', () => {
  it('copies portfolioSize into Starting Capital when missing', () => {
    const s = migrateSettings({ portfolioSize: 50000 });
    expect(s.startingCapital).toBe(50000);
    expect(s.portfolioSize).toBe(50000);
  });
});

describe('saveUser / loadUser', () => {
  beforeEach(() => {
    stubLocalStorage();
  });

  it('round-trips user data via localStorage', () => {
    const user = { username: 'ali', pin: 'eA==', portfolioSize: 10000 };
    saveUser('ali', user);
    const loaded = loadUser('ali');
    expect(loaded.portfolioSize).toBe(10000);
  });
});
