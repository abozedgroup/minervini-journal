# 02 — Stock is watch identity; Trade is one campaign

**What to build:** Closing a Trade leaves the Stock on the watchlist as Watching or Ready, with notes and Strategy intact. The open column is derived from an OPEN Trade. The closed column is an archive of CLOSED Trades. A second campaign on the same ticker is a new Trade. Legacy nested `trade` records migrate into `trades[]` + Executions without dropping notes or Plan.

**Blocked by:** 01 — Expand domain core

**Status:** done

- [x] Stock status is only Watching or Ready; OPEN/CLOSED live on the Trade
- [x] After close, Stock returns to Watching unless a new Plan is already saved
- [x] At most one OPEN Trade per Stock (Hard Block on a second)
- [x] Watchlist open column is derived; closed column lists CLOSED Trades
- [x] Migration preserves notes, Strategy ids, Plan, and infers Executions from entry / adds / partials / close
- [x] `portfolioSize` migrates to Starting Capital
