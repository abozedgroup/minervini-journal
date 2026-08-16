# Account Equity is derived from Starting Capital plus Realized P&L

Account Equity, the Equity Curve, and Max Drawdown are Starting Capital (deposits and withdrawals only) plus cumulative Realized P&L. We rejected the current hand-edited `portfolioSize`, which drifts from booked results, and we rejected marking equity to Unrealized P&L, which would size the next Trade off paper and manufacture drawdowns from normal pullbacks.

Position sizing, Exposure, and Heat all key off derived Account Equity. Unrealized P&L is shown live and never enters the curve. Editing a past SELL recomputes the whole curve.
