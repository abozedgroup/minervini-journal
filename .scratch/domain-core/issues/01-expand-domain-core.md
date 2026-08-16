# 01 — Expand domain core: Executions, frozen 1R, derived Account Equity

**What to build:** The domain core derives remaining shares, Average Cost, frozen 1R, Realized/Unrealized P&L, and Account Equity from Executions + Starting Capital. Existing screens keep working via adapters; nothing in the UI has to change yet. A Pyramid Add does not rewrite 1R. A later BUY does not rewrite a prior SELL's Realized P&L. Open marks do not move Account Equity.

**Blocked by:** None — can start immediately.

**Status:** done

- [x] 1R is `(Initial Entry price − Initial Stop) × Initial Entry shares` and ignores later BUYs and Current Stop
- [x] Remaining shares and Average Cost are derived from Executions (no stored share count)
- [x] Each SELL uses frozen `avgCostAtSell`; a later BUY does not change that SELL's Realized P&L
- [x] Account Equity = Starting Capital + cash movements + cumulative Realized P&L; Unrealized P&L is excluded
- [x] Existing named-arg suite (`rMultiple`, `sizePosition`, `evaluatePortfolio`) still passes
- [x] Older positional helpers remain adapters; no second math core
