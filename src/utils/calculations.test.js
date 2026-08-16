import { describe, expect, it } from 'vitest';
import { calcRR, calcShares, calcRMultiple } from './calculations.js';

describe('calculations', () => {
  it('calcRR returns reward/risk ratio', () => {
    expect(calcRR(100, 90, 120)).toBe(2);
  });

  it('calcRR returns 0 when risk <= 0', () => {
    expect(calcRR(100, 100, 120)).toBe(0);
  });

  it('calcShares returns floor of risk amount / risk per share', () => {
    expect(calcShares(100000, 1.5, 100, 90)).toBe(150);
  });

  it('calcShares returns 0 when risk per share <= 0', () => {
    expect(calcShares(100000, 1.5, 100, 100)).toBe(0);
  });

  it('calcRMultiple returns positive R-multiple', () => {
    expect(calcRMultiple(100, 120, 90)).toBe(2);
  });

  it('calcRMultiple returns negative R-multiple', () => {
    expect(calcRMultiple(100, 80, 90)).toBe(-2);
  });

  it('calcRMultiple returns 0 when stop above entry', () => {
    expect(calcRMultiple(100, 120, 110)).toBe(0);
  });
});
