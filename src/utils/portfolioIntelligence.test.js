import { describe, expect, it } from 'vitest';
import { getPortfolioIntelligence } from './portfolioIntelligence.js';

function makeClosedTrade(closeDate, finalR) {
  return {
    status: 'closed',
    close: { finalR, closeDate },
    trade: { entryPrice: 100, shares: 10 },
  };
}

describe('getPortfolioIntelligence', () => {
  it('uses newest closed trades for last-10 window and loss streaks', () => {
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
    const stocks = [
      ...oldestDates.map((closeDate) => makeClosedTrade(closeDate, 3)),
      makeClosedTrade('2026-07-01', -1),
      makeClosedTrade('2026-08-01', -1),
    ];

    const intel = getPortfolioIntelligence({ portfolioSize: 100000 }, stocks);

    expect(intel.consecutiveLosses).toBe(2);
    expect(intel.consecutiveWins).toBe(0);
    expect(intel.last10WinRate).toBe(0.8);
    expect(intel.last10WinRate).not.toBe(1);
  });
});
