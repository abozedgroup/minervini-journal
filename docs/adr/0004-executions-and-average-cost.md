# The Trade ledger is Executions; sells are priced at Average Cost

A Trade's position is the sum of its Executions (BUY or SELL). Remaining shares and Average Cost are derived; `remainingShares`, `pyramidEntries`, and `partialExits` are not separate ledgers. We rejected FIFO/LIFO because a Trade is one blended idea, tax lots are out of scope, and lot order would flip the same exit between a win and a loss.

Each SELL is priced against Average Cost frozen at that moment (`avgCostAtSell`), so a later Pyramid Add cannot rewrite realized history. Realized P&L is the numerator of Trade R; Unrealized P&L is the numerator of open R.
