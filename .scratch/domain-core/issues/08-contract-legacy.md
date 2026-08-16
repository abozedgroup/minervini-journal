# 08 — Contract: remove legacy ledgers and throttles

**What to build:** Once every caller uses the domain core, delete stored remainingShares, pyramidEntries/partialExits as separate ledgers, live portfolioSize-as-balance, and easy/normal/hard + Kelly as size drivers. CI stays green. The journal still behaves as tickets 02–07 specify.

**Blocked by:** 03, 04, 05, 06, 07

**Status:** ready-for-agent

- [ ] No stored remainingShares; position is derived from Executions
- [ ] No pyramidEntries/partialExits ledgers beside Executions
- [ ] No hand-edited live portfolioSize; Starting Capital + derived Account Equity only
- [ ] No easy/normal/hard or Kelly size throttle
- [ ] Full test suite green; characterization tests that encoded the old math are updated or gone
