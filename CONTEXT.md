# Minervini Journal

A journal and decision-support workspace for a single momentum trader following Minervini (SEPA) and O'Neil (CAN SLIM). English trading terms stay in English; the UI is Arabic RTL.

## Language

### Identity

**Stock** (سهم):
The persistent watchlist identity of one ticker — notes, Strategy, Trend Template, and Plan. It outlives every Trade, is never itself closed, and takes only setup states: Watching or Ready.
_Avoid_: treating a Stock as a trade, collapsing a Stock into a closed record.

**Trade** (صفقة / حملة):
One idea on one Stock, from initial entry to full exit. A Stock may have many Trades over time, and at most one OPEN Trade at a time. Pyramid adds belong to the same Trade, not a new one.
_Avoid_: campaign as a separate type, round, position (when meaning the whole idea).

### Lifecycle

**Watching**:
A Stock with no complete Plan. Default setup state after a Trade closes, unless a new Plan is already saved.
_Avoid_: idle, closed (for a Stock).

**Ready**:
A Stock that has a Plan (Pivot and planned stop at minimum). Not a mixed checklist score, not yet an OPEN Trade, and not a second idea while a Trade is already OPEN.
_Avoid_: planned, staged, using Trend Template + Strategy checkboxes as the definition of Ready.

**OPEN**:
A Trade whose remaining shares, derived from its Executions, are still above zero. The watchlist "open" column is derived from this, not a Stock state.
_Avoid_: putting OPEN on a Stock.

**CLOSED**:
A Trade whose remaining shares, derived from its Executions, have reached zero. Closed Trades are history on the Stock, not an archive of Stocks.
_Avoid_: putting CLOSED on a Stock.

### Plan & entry

**Plan**:
The Stock's next intended entry — at minimum a Pivot and a planned stop. Having a Plan makes the Stock Ready. After a Trade closes the Plan is cleared unless a new one is saved. While a Trade is OPEN, the Plan is not replaced by a second idea.
_Avoid_: treating Plan as the Trade's live stop, mutating Plan to rewrite a closed Trade.

**Pivot**:
The planned buy price for that Plan, snapshotted onto the Trade at Initial Entry. It is the reference for gain-from-pivot, the 20–25% profit zone, and the 8-week rule. It never changes for the life of the Trade.
_Avoid_: buy point, trigger, entry price (entry is the fill, Pivot is the plan).

**Initial Stop**:
The stop price snapshotted onto the Trade at Initial Entry. It never changes for the life of the Trade.
_Avoid_: original stop, plan stop (after entry).

**Initial Entry**:
The first BUY Execution of a Trade. Its price, share count, and Initial Stop are the Trade's frozen anchors.
_Avoid_: fill, order.

### Fills

**Execution**:
A single fill — a BUY or a SELL — belonging to a Trade. Remaining shares and average cost are derived by summing Executions; there is no stored share count.
_Avoid_: fill, order, transaction, pyramidEntries, partialExits as separate ledgers.

**Pyramid Add**:
A later BUY Execution that increases an OPEN Trade after Initial Entry. Optional and smaller than the initial unit (up to ~25% of Initial Entry shares, at most two adds). Allowed only while price is above Average Cost — a fill at or below Average Cost is a Hard Block. It does not redefine 1R, and O'Neil 50/30/20 is not the sizing model.
_Avoid_: scale-in, top-up, a second Trade, shrinking Initial Entry to 50% of a target so that 1R changes.

**Chase**:
An Initial Entry fill more than ~5% above Pivot. A warning on the first buy only — not a lock on Pyramid Add (adds happen after price has already advanced).
_Avoid_: treating extension past Pivot as a pyramid ban.

### Setups & leaders

**Breakout Date**:
The date price cleared the Pivot. Anchors the 8-week rule. Defaults to the Initial Entry date when unknown. A Trade without one does not evaluate that rule.
_Avoid_: using a later Pyramid Add date as the breakout.

**Potential Leader**:
A Trade that has latched the 8-week qualification — it rose ~20% from Pivot within ≤15 trading days of Breakout Date. Once qualified, an 8-week hold is advised from the breakout regardless of later price. The qualification is a captured event, not a live condition. During that window the 20–25% profit-zone badge is muted. Advice only — it does not block an exit or replace Strategy exit rules.
_Avoid_: recomputing the badge live so it expires at day 15 or flickers under +20%.

**Trend Template**:
Minervini's eight-condition SEPA screen on every Stock. Conditions 1–7 are computed from a year of daily data when available; condition 8 (RS ≥ 70) is entered by hand. It is a market filter, not a Strategy and not what makes a Stock Ready.
_Avoid_: the current 7-item SEPA list, mixing template checks into pattern/entry phases.

**Strategy**:
A trader-authored playbook of fundamental, pattern, entry, and exit conditions attached to a Stock. This platform's distinctive strength. A Stock may attach one or more. It does not replace the Trend Template.
_Avoid_: merging Strategy checklists into the Trend Template, using Strategy completion as Ready.

**Rule Breach**:
A logged, deliberate violation of a sell or stop rule — currently: lowering Current Stop. Requires double confirmation. It does not rewrite Initial Stop or 1R, and it does not block trading afterward.
_Avoid_: silently allowing a wider stop, treating a breach as a hard lockout.

**Hard Block**:
The only saves that are refused: a Pyramid Add at or below Average Cost; a second OPEN Trade on the same Stock; a new position above the hard max (~50% of Account Equity). Halt, Exposure/Heat caps, Chase, wide stops, and Market in Correction warn — they do not refuse.
_Avoid_: locking save on Halt, treating the 25% position cap as a hard lock (it sizes/warns; Aggressive may use up to the hard max).

### Risk & reward

**1R** (Initial Risk):
The dollar amount risked on the initial position, frozen at Initial Entry: `(Initial Entry price − Initial Stop) × Initial Entry shares`. It never changes for the life of the Trade — not when pyramiding, not when the stop is raised. It is the denominator for every R-Multiple.
_Avoid_: risk, stop-risk, current risk, recomputing 1R from average cost or remaining shares.

**R-Multiple** (R):
A profit or loss expressed as a multiple of frozen 1R. Open R uses Unrealized P&L; Trade R uses Realized P&L. Pyramiding into a winner produces large R multiples by design.
_Avoid_: R-value, risk-multiple, using Current Stop as the R basis.

### Capital & P&L

**Average Cost**:
The running weighted average of BUY Executions on a Trade. Each SELL is priced against Average Cost frozen at that moment (`avgCostAtSell`), so later Pyramid Adds cannot rewrite history. Not FIFO or LIFO.
_Avoid_: lot, FIFO, LIFO, tax lot.

**Realized P&L**:
Profit or loss booked on a SELL, priced against Average Cost frozen at that sell. The sum of a Trade's sells is that Trade's realized result.
_Avoid_: open P&L, marking a SELL to the original entry price alone.

**Unrealized P&L**:
Mark-to-market P&L of remaining shares at the live price, against current Average Cost. Shown live; it does not enter the Equity Curve.
_Avoid_: open P&L, paper P&L (as the canonical name).

**Starting Capital**:
The baseline account balance, adjusted only for real cash movements (deposits / withdrawals). Trading does not move it.
_Avoid_: portfolioSize as a hand-edited live balance.

**Account Equity**:
Current trading capital = Starting Capital + cumulative Realized P&L. Derived, not hand-maintained. It is the latest point of the Equity Curve and the base for position sizing and Exposure.
_Avoid_: balance, account value, portfolioSize, including Unrealized P&L.

**Equity Curve**:
Time series of Account Equity — Starting Capital plus cumulative Realized P&L over closed SELL history. Excludes open-position marks.
_Avoid_: marking the curve to live prices.

**Max Drawdown**:
Largest peak-to-trough decline on the Equity Curve.
_Avoid_: drawdown computed from Unrealized P&L or from a hand-edited balance.

### Exposure & heat

**Current Stop**:
The live stop used for Heat and alerts. Distinct from Initial Stop. It can only be raised (including a move to breakeven). Raising it does not change 1R. Lowering it is a Rule Breach.
_Avoid_: original stop, using Current Stop as the R basis, silently widening the stop.

**Exposure**:
Total market value of remaining shares across OPEN Trades, as a percentage of Account Equity. How much capital is in the market — not how much is still at risk.
_Avoid_: heat, committed risk, invested (as the canonical name).

**Heat**:
Dollars still at risk to Current Stop across OPEN Trades, as a percentage of Account Equity. A Trade whose Current Stop is at or above Average Cost contributes zero Heat. New positions are checked against a Heat cap and an Exposure cap separately.
_Avoid_: 1R of open Trades as Heat, merging Heat with Exposure.

**Batting Average**:
Fraction of CLOSED Trades that were wins, where a win is Realized P&L > 0. The trailing window (last 10–15) gates Exposure Level. Not the same as a %-gain win rate.
_Avoid_: hit rate, win rate (as the canonical name).

**Win/Loss Ratio**:
Average win size ÷ average loss size. The R-based ratio (`avgWinR ÷ avgLossR`) gates Aggressive. The %-based ratio is reporting only, for comparison against Minervini's published figures. Unqualified, "win/loss ratio" means the R-based one.
_Avoid_: payoff ratio as the name that drives decisions.

**Expectancy**:
Average R expected per Trade: `Batting Average × avgWinR − (1 − Batting Average) × avgLossR`. The headline measure of edge. R is canonical.
_Avoid_: expectancy in % as the decision metric.

**Progressive Exposure Engine**:
The advisor that reads recent CLOSED Trades and recommends an Exposure Level. It recommends; it never blocks saving a Trade. It is stateless — recomputed from the trailing window every time. Consecutive-loss penalties and Kelly sizing are not stacked on top of it.
_Avoid_: easy/normal/hard market labels, Kelly as a parallel throttle, treating Halt as a save lock.

**Exposure Level**:
One of Halt / Pilot / Normal / Aggressive. Each carries a new-position sizing rule and a recommended total-Exposure cap (0 / 25% / 75% / 100%). Derived from recent performance, then adjusted down by Market Health.
_Avoid_: storing halt/recovery state, treating the level as a hard lock (except a separate hard max position size).

### Market

**Market Health**:
A manual IBD-style overlay, not inferred from Batting Average: Confirmed Uptrend, Uptrend Under Pressure, or Market in Correction. It adjusts Exposure Level; the engine still only recommends.
_Avoid_: deriving "easy/hard market" from the last-10 win rate.

**Uptrend Under Pressure**:
Demotes Exposure Level one step, floored at Pilot. Never Halt by itself.
_Avoid_: treating pressure as a correction.

**Market in Correction**:
Forces Exposure Level to Halt. New positions are advised against until a Confirmed Uptrend returns.
_Avoid_: using your own losing streak as the definition of a correction.

**Confirmed Uptrend**:
Leaves the performance-derived Exposure Level unchanged.
_Avoid_: auto-promoting to Aggressive just because the index is up.
