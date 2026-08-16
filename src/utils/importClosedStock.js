import { tradeToStock } from './stockSchema.js';
import { calcRMultiple } from './calculations.js';

export function buildImportedClosedStock(input) {
  const { ticker, company = '', entry, exit, stop, shares, dateStr, notes = '' } = input;
  const rMult = calcRMultiple(entry, exit, stop);
  const closeDate =
    dateStr.length === 10 ? `${dateStr}T12:00:00.000Z` : dateStr;
  const entryDate =
    dateStr.length === 10 ? `${dateStr}T09:00:00.000Z` : dateStr;
  const newTrade = {
    id: input.id ?? Date.now(),
    source: 'import',
    ticker: (ticker || '').toUpperCase().trim(),
    company: (company || '').trim(),
    setup: 'Minervini Core',
    strategy: 'Minervini Core',
    entryPrice: entry,
    stopLoss: stop,
    target: entry + (entry - stop) * 2,
    shares,
    status: 'closed',
    closePrice: exit,
    closeDate,
    closeNote: notes,
    closeReason: null,
    grade: null,
    rMultiple: rMult,
    entryDate,
    dailyNotes: [],
  };
  return tradeToStock(newTrade);
}
