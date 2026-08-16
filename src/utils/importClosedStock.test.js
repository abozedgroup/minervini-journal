import { describe, expect, it } from 'vitest';
import { buildImportedClosedStock } from './importClosedStock.js';
import { STATUS } from './stockSchema.js';

describe('buildImportedClosedStock', () => {
  it('maps imported closed trade to closed stock with close object', () => {
    const stock = buildImportedClosedStock({
      id: 1,
      ticker: 'aapl',
      company: 'Apple',
      entry: 100,
      exit: 120,
      stop: 90,
      shares: 10,
      dateStr: '2024-01-15',
      notes: 'test import',
    });

    expect(stock.status).toBe(STATUS.CLOSED);
    expect(stock.status).not.toBe(STATUS.OPEN);
    expect(stock.close.finalR).toBeCloseTo(2);
    expect(stock.close.closePrice).toBe(120);
    expect(stock.ticker).toBe('AAPL');
    expect(stock.trade.entryPrice).toBe(100);
  });
});
