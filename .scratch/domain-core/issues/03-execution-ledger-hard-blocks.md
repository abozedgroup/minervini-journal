# 03 — Execution ledger in the UI: entry, pyramid, sell, Hard Blocks

**What to build:** Initial Entry, Pyramid Add, and SELL each write an Execution. Averaging down is refused. A new position above ~50% of Account Equity is refused. Chase > 5% above Pivot warns on Initial Entry only and does not lock a Pyramid Add. Adds are optional, smaller than the initial unit, and do not redefine 1R.

**Blocked by:** 02 — Stock is watch identity; Trade is one campaign

**Status:** ready-for-agent

- [ ] Every fill is an Execution (BUY or SELL)
- [ ] Pyramid Add at or below Average Cost is a Hard Block
- [ ] Second OPEN Trade on the same Stock is a Hard Block
- [ ] New position above ~50% of Account Equity is a Hard Block
- [ ] Chase warning on Initial Entry > ~5% above Pivot; not a pyramid lock
- [ ] Initial Entry is the full 1R unit; adds ≤ ~25% of Initial Entry shares, at most two
