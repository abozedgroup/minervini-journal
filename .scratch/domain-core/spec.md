Status: ready-for-agent

# Spec: Domain core — Stock, Trade, and portfolio advisor

Respect `CONTEXT.md` and `docs/adr/0001`–`0007`. Use glossary terms only.

## Problem Statement

I keep a Minervini/O'Neil journal in this app because it is the more complete workspace (watchlist, notes, Strategy builder, SEPA, sizing). I also built a second Momentum Trade Manager whose numbers I trust more: a Trade is one campaign of Executions, 1R is frozen, equity is derived from Realized P&L, Exposure is advised in Halt/Pilot/Normal/Aggressive, and an 8-week Potential Leader latches once.

Today this journal still treats a Stock as a four-state record (`watching | ready | open | closed`). Closing NVDA consumes the identity I need for the next campaign. Share count is stored three ways and drifts. R sometimes uses Current Stop. Portfolio size is a number I type by hand. “Progressive exposure” only tweaks risk % from my last-10 win rate (and a parallel Kelly path), so a streak of tiny wins looks like an easy market. I cannot re-trade a name without fighting the model, and I cannot trust Heat, Exposure, or expectancy as Minervini would.

I will continue on this platform. I need its math and lifecycle to match the agreed domain — without throwing away the journal and Strategy builder.

## Solution

Keep this app as the journal. Change the domain so that:

- A **Stock** is the watch identity (Watching / Ready only). A **Trade** is one campaign. I can close a Trade and still have the Stock, notes, Strategy, and Trend Template.
- Every fill is an **Execution**. Remaining shares, Average Cost, OPEN/CLOSED, Realized P&L, and Unrealized P&L are derived.
- **1R** freezes at Initial Entry. R-Multiples never use Current Stop or Average Cost as the denominator.
- **Account Equity** = Starting Capital + Realized P&L. Sizing, Exposure, and Heat use that, not a hand-edited balance and not open marks.
- A **Progressive Exposure Engine** recommends Halt / Pilot / Normal / Aggressive (R-gated, stateless) and **Market Health** adjusts it. It warns; it does not lock saves except **Hard Blocks**.
- O'Neil sell rules are badges (including a latched **Potential Leader**). **Strategy** exit rules stay mine. **Trend Template** is the eight-condition SEPA filter and is not mixed into Ready.

The dashboard, watchlist columns, calculator, and SEPA page then read this model instead of the old nested trade blob.

## User Stories

1. As a trader, I want a Stock to stay on my watchlist after I close a Trade, so that notes, Strategy, and Trend Template survive the campaign.
2. As a trader, I want to run a second Trade on the same ticker months later, so that March's NVDA close is not overwritten by June's VCP.
3. As a trader, I want at most one OPEN Trade per Stock, so that I never run two ideas on the same name.
4. As a trader, I want Stock states to be only Watching or Ready, so that “open” and “closed” mean Trades, not identities.
5. As a trader, I want Ready to mean I have a Plan (Pivot and planned stop), so that checklist scores cannot fake a buy point.
6. As a trader, I want Watching to be the default after a Trade closes, unless I already saved a new Plan, so that the next idea is explicit.
7. As a trader, I want the watchlist “open” column to list Stocks that currently have an OPEN Trade, so that I still see work-in-progress the way I do today.
8. As a trader, I want the “closed” column to be an archive of CLOSED Trades, so that I review campaigns rather than dead Stocks.
9. As a trader, I want a Plan to live on the Stock as the next intended entry, so that preparing a buy does not mutate a past Trade.
10. As a trader, I want Pivot and Initial Stop copied onto the Trade at Initial Entry and frozen, so that a later Plan cannot rewrite March's buy point.
11. As a trader, I want Pivot to remain the reference for gain-from-pivot, the 20–25% zone, and the 8-week rule, so that O'Neil rules use the planned buy — not the fill and not Average Cost.
12. As a trader, I want every fill recorded as an Execution (BUY or SELL), so that there is one ledger for the Trade.
13. As a trader, I want remaining shares derived from Executions, so that a stored share count cannot lie after I edit an add or a partial.
14. As a trader, I want Average Cost derived from BUY Executions, so that the position is one blended idea.
15. As a trader, I want Initial Entry to be the first BUY, so that 1R has a stable anchor.
16. As a trader, I want a Pyramid Add to be a later BUY on the same Trade, so that adding is not a new campaign.
17. As a trader, I want Initial Entry sized as the full 1R unit, so that O'Neil 50/30/20 does not shrink my risk basis.
18. As a trader, I want Pyramid Adds optional and smaller (up to ~25% of Initial Entry shares, at most two), so that I can press a winner without redefining 1R.
19. As a trader, I want a Pyramid Add refused when price is at or below Average Cost, so that I cannot average down.
20. As a trader, I want a Chase warning when Initial Entry is more than ~5% above Pivot, so that I see I am chasing — without locking later adds.
21. As a trader, I want 1R frozen as `(Initial Entry price − Initial Stop) × Initial Entry shares`, so that raising the stop or adding shares cannot rewrite the denominator.
22. As a trader, I want open R to be Unrealized P&L ÷ 1R, so that a live mark is still in R.
23. As a trader, I want Trade R to be Realized P&L ÷ 1R, so that a closed campaign's headline R matches booked money.
24. As a trader, I want pyramiding into a winner to produce a large R-Multiple, so that the reward signal is not “corrected” away.
25. As a trader, I want each SELL priced against Average Cost frozen at that sell, so that a later add cannot rewrite yesterday's realized result.
26. As a trader, I want FIFO/LIFO rejected, so that the same exit cannot flip between win and loss by lot order.
27. As a trader, I want Unrealized P&L shown live and excluded from the Equity Curve, so that a 10% pullback does not manufacture a drawdown.
28. As a trader, I want Starting Capital changed only by deposits and withdrawals, so that trading P&L cannot hide inside a typed balance.
29. As a trader, I want Account Equity derived as Starting Capital + cumulative Realized P&L, so that sizing compounds from booked results.
30. As a trader, I want the Equity Curve and Max Drawdown taken from that derived series, so that editing a past SELL redraws history instead of leaving a stale number.
31. As a trader, I want position size, Exposure, and Heat keyed off Account Equity, so that I stop using a hand-edited portfolio size as if it were live capital.
32. As a trader, I want Exposure to mean remaining-share market value ÷ Account Equity, so that I see how much capital is in the market.
33. As a trader, I want Heat to mean dollars to Current Stop ÷ Account Equity, so that a breakeven stop shows zero Heat for that Trade.
34. As a trader, I want Exposure and Heat checked separately when I size a new position, so that 80% invested with protected stops is not treated the same as 30% invested with wide stops.
35. As a trader, I want Current Stop raisable only (including a one-click move toward breakeven around 2R), so that I cannot silently widen risk.
36. As a trader, I want lowering Current Stop to require double confirmation and a Rule Breach log, so that a discipline break is visible and does not change Initial Stop or 1R.
37. As a trader, I want Batting Average to mean fraction of CLOSED Trades with Realized P&L > 0, so that “win” is booked money, not a %-gain story.
38. As a trader, I want the R-based win/loss ratio to gate Aggressive, so that twelve +0.3R wins and three −1R losses cannot look like an easy market.
39. As a trader, I want Expectancy in R as the headline edge, so that I compare campaigns the way Minervini publishes skill.
40. As a trader, I want a %-based win/loss ratio on stats for comparison only, so that I can still read it against published figures without driving size.
41. As a trader, I want the Progressive Exposure Engine to recommend Halt / Pilot / Normal / Aggressive from the trailing CLOSED window, so that exposure follows this cycle's results.
42. As a trader, I want Halt when the last five CLOSED Trades are all losses, so that I get a hard sit-in-cash recommendation after a streak.
43. As a trader, I want Pilot when I have fewer than ten CLOSED Trades, or Batting Average under 30% in the last 10–15, so that I start small.
44. As a trader, I want Normal when Batting Average is 30–50% in that window, so that I trade full size with a 75% Exposure cap.
45. As a trader, I want Aggressive only when Batting Average ≥ 50% and avgWinR ≥ 2 × avgLossR, so that I press only with both hit rate and payoff in R.
46. As a trader, I want Pilot to pre-fill half size and Aggressive to allow positions up to 25% of Account Equity, so that the level changes the calculator, not just a badge.
47. As a trader, I want a warning (not a lock) when a new position would push Exposure past the level's cap, so that the engine is present at the moment of sizing.
48. As a trader, I want the engine stateless — recomputed every time from the window — so that there is no stuck halt-memory to “fix.”
49. As a trader, I want Kelly and easy/normal/hard risk% removed as parallel throttles, so that one advisor owns size and Exposure.
50. As a trader, I want to set Market Health by hand (Confirmed Uptrend / Uptrend Under Pressure / Market in Correction), so that the index pulse is not inferred from my Batting Average.
51. As a trader, I want Uptrend Under Pressure to demote Exposure Level one step, floored at Pilot, so that distribution pressure reduces me without forcing Halt by itself.
52. As a trader, I want Market in Correction to force Halt, so that I am advised not to start new Trades until a Confirmed Uptrend.
53. As a trader, I want Confirmed Uptrend to leave the performance-derived level unchanged, so that a good market does not auto-promote me to Aggressive.
54. As a trader, I want a persistent Market Health bar on the dashboard, so that I see the overlay before I size.
55. As a trader, I want Halt, Exposure cap, Heat cap, Chase, a stop wider than ~8%, and Correction to warn in red if needed but still allow save, so that the journal never becomes a lockout.
56. As a trader, I want a Hard Block on averaging down, so that that save is refused.
57. As a trader, I want a Hard Block on a second OPEN Trade on the same Stock, so that that save is refused.
58. As a trader, I want a Hard Block when a new position would exceed ~50% of Account Equity, so that concentration has a hard ceiling.
59. As a trader, I want the usual 25% position cap to size/warn rather than refuse, so that Aggressive can still use size up to the hard max with a warning.
60. As a trader, I want Breakout Date on the Trade, defaulting to Initial Entry date when I do not know the true breakout, so that the 8-week rule has an anchor.
61. As a trader, I want Potential Leader latched the first time price is ~20% above Pivot within ≤15 trading days of Breakout Date, so that the badge does not expire on day 15 or flicker under +20%.
62. As a trader, I want an 8-week hold countdown from Breakout Date after that latch, so that I see the O'Neil exception while it is in force.
63. As a trader, I want the 20–25% profit-zone badge muted during that window, so that the app does not nag me to sell a Potential Leader at the usual target.
64. As a trader, I want all of those badges to be advice, so that I can still exit via my Strategy rules or judgment.
65. As a trader, I want a stop-hit badge when price is at or below Current Stop, so that I see “sell now” without the app placing an order.
66. As a trader, I want a near-stop warning when price is within ~2% of Current Stop, so that I can act before the hit.
67. As a trader, I want a 20–25% from Pivot badge when not in a latched 8-week window, so that I remember O'Neil's standard profit zone.
68. As a trader, I want Trend Template as Minervini's eight conditions on every Stock, so that SEPA is a market filter, not a custom Strategy.
69. As a trader, I want conditions 1–7 computed from a year of daily bars when data exists, and RS ≥ 70 entered by hand, so that the template matches the methodology.
70. As a trader, I want the SEPA page to use those eight conditions, so that the current seven-item list (including Volume Dry-Up in the template) is gone.
71. As a trader, I want Strategy to remain my playbook (fundamentals, pattern, entry, exit) attachable to a Stock, so that this platform's distinctive layer is not replaced by a template-only watchlist.
72. As a trader, I want Trend Template score and Strategy checklist shown separately, so that passing pattern boxes cannot hide a failed template.
73. As a trader, I want existing journal notes (chart, financial, daily, sources) to stay on the Stock across Trades, so that the diary is not wiped on close.
74. As a trader, I want daily notes during an OPEN Trade to belong to that Trade, so that campaign journal is distinct from the Stock's standing thesis.
75. As a trader, I want auto-grade and lessons on close to remain, so that the review ritual I already use still exists.
76. As a trader, I want the calculator to size from Account Equity, Exposure Level, Heat, and the 25%/50% caps, so that the number I trade is the advisor's number plus my Plan.
77. As a trader, I want Pilot to offer a half-size prefill, so that I do not have to remember to cut size.
78. As a trader, I want to record a deposit or withdrawal, so that Starting Capital (and therefore Account Equity) moves for real cash only.
79. As a trader, I want migration of current local data: a Stock with status open/closed becomes Watching/Ready plus a Trade with Executions inferred from entry, pyramid adds, partials, and close, so that I do not re-type history.
80. As a trader, I want notes, Strategy links, and Plan preserved through that migration, so that the watch identity is not rebuilt from scratch.
81. As a trader, I want `portfolioSize` treated as Starting Capital on migrate, so that I am not asked to invent a new baseline.
82. As a trader, I want Arabic RTL UI with English trading terms (VCP, Pivot, 1R, R-Multiple, Exposure, Heat), so that the voice of the journal does not change.
83. As a trader, I want this to remain a local decision-support journal, so that nothing pretends to send orders to a broker.

## Implementation Decisions

- **One domain core, existing seam.** Expand the existing named-argument R / portfolio evaluator (the module that already exposes `rMultiple`, `sizePosition`, `evaluatePortfolio`) until it is the only place that derives 1R, R-Multiple, remaining shares, Average Cost, Realized/Unrealized P&L, Account Equity, Equity Curve, Max Drawdown, Exposure, Heat, Exposure Level, Hard Blocks, and Potential Leader latch. Older positional R helpers and the easy/normal/hard + Kelly paths become thin adapters or go away once callers are wired. Do not add a second parallel math core.

- **Inputs to that core (shape).** Callers pass domain snapshots, not UI state. The agreed records:

```
Execution: { side: 'BUY' | 'SELL', shares, price, at, avgCostAtSell? }
Trade: {
  executions, pivot, initialStop, currentStop,
  breakoutDate?, qualifiedAsLeaderAt?, ruleBreaches[]
}
Stock: {
  ticker, status: 'watching' | 'ready',
  plan?, trades[], trendTemplate, strategies[], notes
}
Settings: {
  startingCapital, cashMovements[],
  marketHealth: 'ConfirmedUptrend' | 'UptrendUnderPressure' | 'MarketInCorrection',
  defaultRiskPct, maxPositionPct, hardMaxPositionPct, heatCapPct
}
```

OPEN/CLOSED, remaining shares, Average Cost, 1R, and P&L are not stored fields on the Trade; they are derived from Executions + frozen anchors. `avgCostAtSell` is stored on each SELL so later BUYs cannot rewrite that fill (ADR-0004). `qualifiedAsLeaderAt` is stored because it cannot be reconstructed without daily highs (ADR-0006).

- **Persistence.** Keep per-user local storage. A Stock is one watch identity; its `trades` array holds campaigns. Drop Stock `open`/`closed`. Nested `trade` / `pyramidEntries` / `partialExits` / `remainingShares` migrate into Executions once and are not written again. Settings: `portfolioSize` migrates to `startingCapital`; Account Equity is never a stored live balance.

- **Engine constants (ADR-0005).** Trailing window last 15 CLOSED Trades for Batting Average and R win/loss; Halt if last 5 are all Realized P&L ≤ 0; fewer than 10 CLOSED → Pilot. Caps: Halt 0%, Pilot 25%, Normal 75%, Aggressive 100% Exposure. Pilot half-size prefill. Heat warning at 6% of Account Equity (current product threshold; not a Hard Block). Soft position cap 25%; Hard Block at 50%. Default risk % stays this journal's 1.5 unless the level says half or none. Engine output is advice plus calculator prefill/warnings.

- **Market Health.** Stored on settings, shown as a dashboard bar, applied as a pure function on top of the performance-derived Exposure Level (pressure: demote one, floor Pilot; correction: Halt). Not inferred from Batting Average. Distribution-day counters and Follow-Through may be displayed as manual fields; they do not compute the level beyond the three-state overlay.

- **UI mapping.** Watchlist columns: Watching, Ready, Open (derived), Closed Trades (archive). Stock detail: Plan + Trend Template + Strategy on the identity; Executions / Current Stop / badges on the OPEN Trade; history of CLOSED Trades on the same page. Calculator reads Account Equity + Exposure Level. SEPA uses the eight-condition Trend Template. Strategy builder unchanged in purpose; it must not write Ready or Trend Template.

- **Hard Blocks** run in the save path of Initial Entry, Pyramid Add, and new Trade — not inside React render. Advice warnings (Halt, caps, Chase, wide stop, Correction) attach to the same save but do not refuse.

- **Stay on this stack.** JavaScript, Vite, localStorage. Do not import the other repo's Next/Prisma/Yahoo stack as a rewrite. Live prices may keep feeding marks for Unrealized P&L and badges; they must not enter the Equity Curve. Trend Template 1–7 may stay manual until a history feed exists; the schema and labels must still be the eight Minervini conditions.

- **Callers.** Dashboard KPIs, watchlist, stock detail, smart entry / execution / close / pyramid / stop modals, stats, and SEPA all read the domain core (or a tiny hook that calls it). They must not re-implement R, Heat, or win rate.

## Testing Decisions

**Seam (one):** the domain core — the existing named-argument R / portfolio evaluator, expanded. Tests import that module only. They do not mount React, touch localStorage (except a dedicated migration suite), or assert on CSS/columns.

**What a good test is:** construct Executions, frozen anchors, Starting Capital, Market Health, and optional live price; assert externally visible numbers and decisions (1R, remaining shares, Average Cost, Realized/Unrealized P&L, Trade R, Account Equity, Exposure, Heat, Exposure Level, Hard Block yes/no, Potential Leader latch, Chase warning). Do not assert internal helper names, adapter shims, or how Average Cost is cached.

**Must-cover behaviors (glossary, not implementation):**

- 1R ignores later BUYs and Current Stop (ADR-0002).
- SELL uses frozen `avgCostAtSell`; a later BUY does not change that SELL's Realized P&L (ADR-0004).
- Remaining shares hit zero → CLOSED; Stock stays Watching/Ready (ADR-0001).
- Equity ignores Unrealized P&L; a deposit moves Starting Capital (ADR-0003).
- Heat is zero when Current Stop ≥ Average Cost; Exposure can still be high (ADR-0005).
- Aggressive refused when batting is high but R win/loss < 2; twelve +0.3R vs three −1R stays off Aggressive (ADR-0005).
- Pressure floors at Pilot; Correction → Halt; Halt does not refuse save (ADR-0005).
- Pyramid Add at or below Average Cost is a Hard Block; Chase on Initial Entry is not (ADR-0002, Hard Block).
- Potential Leader stays latched after day 15 and after a dip under +20% (ADR-0006).
- Ready is Plan present, not checklist percentage (ADR-0007).

**Prior art:** Vitest suites already lock `rMultiple` / `sizePosition` / `evaluatePortfolio`, older positional R helpers, and storage `migrateStock` / `autoGrade`. Extend the named-argument suite as the source of truth. Update or retire tests that encode easy/normal/hard, Kelly, stored `remainingShares`, or R-from-Current-Stop once those behaviors are gone. Add a migration suite that turns a legacy nested Stock into Stock + Trade + Executions without dropping notes or Strategy ids.

**Not a seam:** React pages, TipTap notes, Strategy builder UI, Yahoo/live hooks, CSS.

## Out of Scope

- Broker / order routing / exchange execution.
- FIFO/LIFO tax lots.
- Auto-selling or auto-stopping.
- Inferring Market Health from index data or from Batting Average.
- Sector concentration caps and max number of OPEN names (deferred; warning-only settings later, not this spec).
- Replacing Strategy builder with a template-only watchlist.
- Rewriting the app in Next.js/Prisma or copying the other repo's UI.
- TypeScript migration, design-system restyle, lint cleanup as a goal.
- Computing Trend Template 1–7 from history if no feed is wired yet (schema/labels still change).
- Multi-user cloud auth.

## Further Notes

- Vocabulary: never say win rate when you mean Batting Average; never say portfolio size when you mean Account Equity or Starting Capital; never put OPEN on a Stock.
- Heat cap 6% and hard max 50% are the numbers to implement; they were current product / agreed Hard Block, not new methodology research.
- If a change would contradict ADR-0001–0007, stop and surface it — do not “fix” large R after a Pyramid Add, do not mark the Equity Curve to live prices, do not make Halt a save lock, do not recompute Potential Leader live.
