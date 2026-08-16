# 06 — Current Stop, Rule Breach, O'Neil badges, Potential Leader

**What to build:** Current Stop only rises (including a breakeven suggestion around 2R). Lowering it needs double confirmation and a Rule Breach log, and does not change Initial Stop or 1R. Open Trades show advisory badges: stop hit, near stop, 20–25% from Pivot. Potential Leader latches once (~20% from Pivot within 15 trading days of Breakout Date) and then shows an 8-week hold; the 20–25% nag is muted in that window. Nothing auto-sells.

**Blocked by:** 03 — Execution ledger in the UI

**Status:** ready-for-agent

- [ ] Current Stop raises only; lowering is Rule Breach + double confirm
- [ ] Initial Stop and 1R unchanged by stop moves
- [ ] Breakout Date defaults to Initial Entry date when unknown
- [ ] Potential Leader latches and survives day 15 and a dip under +20%
- [ ] 20–25% badge muted during the 8-week window; all badges are advice
- [ ] Strategy exit rules still apply; no auto-sell
