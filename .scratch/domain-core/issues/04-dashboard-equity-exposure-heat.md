# 04 — Dashboard capital: Starting Capital, Equity Curve, Exposure vs Heat

**What to build:** The dashboard sizes and reports off Account Equity. Deposits/withdrawals move Starting Capital only. Exposure is capital in the market; Heat is dollars to Current Stop. A Trade with Current Stop at or above Average Cost contributes zero Heat. Unrealized P&L is shown and does not enter the Equity Curve or Max Drawdown.

**Blocked by:** 01 — Expand domain core; 02 — Stock is watch identity; Trade is one campaign

**Status:** ready-for-agent

- [ ] Account Equity is derived and is the base for sizing, Exposure, and Heat
- [ ] Cash movements adjust Starting Capital only
- [ ] Exposure = remaining-share market value ÷ Account Equity
- [ ] Heat = dollars to Current Stop ÷ Account Equity; breakeven stop → 0 Heat for that Trade
- [ ] Equity Curve and Max Drawdown ignore Unrealized P&L
- [ ] Heat warning at 6% is advice, not a Hard Block
