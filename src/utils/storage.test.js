import { beforeEach, describe, expect, it, vi } from 'vitest';
import { autoGrade, migrateStock, saveUser, loadUser, userExists } from './storage.js';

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

describe('userExists', () => {
  beforeEach(() => {
    stubLocalStorage();
  });

  it('returns false when no user is stored', () => {
    expect(userExists('ali')).toBe(false);
  });

  it('returns true after saveUser', () => {
    saveUser('ali', { username: 'ali', portfolioSize: 1 });
    expect(userExists('ali')).toBe(true);
  });

  it('returns false for a different username', () => {
    saveUser('ali', { username: 'ali', portfolioSize: 1 });
    expect(userExists('bob')).toBe(false);
  });
});
