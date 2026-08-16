import { describe, expect, it } from 'vitest';
import { calcR, calcRMultiple, calcSystemMetrics } from './rEngine.js';

describe('rEngine', () => {
  it('calcRMultiple returns positive R-multiple (exit, entry, stop order)', () => {
    expect(calcRMultiple(120, 100, 90)).toBe(2);
  });

  it('calcRMultiple returns negative R-multiple', () => {
    expect(calcRMultiple(80, 100, 90)).toBe(-2);
  });

  it('calcR returns initial risk in dollars', () => {
    expect(calcR(100, 90, 50)).toBe(500);
  });

  it('calcSystemMetrics returns null for empty array', () => {
    expect(calcSystemMetrics([])).toBeNull();
  });

  it('calcSystemMetrics returns null for undefined', () => {
    expect(calcSystemMetrics(undefined)).toBeNull();
  });

  it('calcSystemMetrics aggregates two closed trades', () => {
    const closed = [
      { close: { finalR: 2, closeDate: '2026-01-01' } },
      { close: { finalR: -1, closeDate: '2026-06-01' } },
    ];
    const metrics = calcSystemMetrics(closed);
    expect(metrics.n).toBe(2);
    expect(metrics.winRate).toBe(0.5);
    expect(metrics.consecutiveLosses).toBe(1);
    expect(metrics.consecutiveWins).toBe(0);
    expect(metrics.last10WinRate).toBe(0.5);
  });

  it('calcSystemMetrics uses close date for last-10 window and loss streaks', () => {
    const oldestDates = [
      '2020-01-01',
      '2020-02-01',
      '2020-03-01',
      '2020-04-01',
      '2020-05-01',
      '2020-06-01',
      '2020-07-01',
      '2020-08-01',
      '2020-09-01',
      '2020-10-01',
    ];
    const chronological = [
      ...oldestDates.map((closeDate) => ({ close: { finalR: 3, closeDate } })),
      { close: { finalR: -1, closeDate: '2026-07-01' } },
      { close: { finalR: -1, closeDate: '2026-08-01' } },
    ];
    const scrambled = [...chronological].reverse();

    const metrics = calcSystemMetrics(scrambled);
    expect(metrics.last10WinRate).toBe(0.8);
    expect(metrics.consecutiveLosses).toBe(2);
  });
});
