# 05 — Progressive Exposure Engine, Market Health, calculator advice

**What to build:** The calculator and dashboard show Halt / Pilot / Normal / Aggressive from recent CLOSED Trades (R-gated, stateless). Pilot prefills half size. Crossing an Exposure cap warns in red and still saves. Manual Market Health demotes a level (pressure floored at Pilot; correction → Halt). Kelly and easy/normal/hard risk% no longer drive size.

**Blocked by:** 04 — Dashboard capital

**Status:** ready-for-agent

- [ ] Last 5 CLOSED all losses → Halt; fewer than 10 CLOSED → Pilot
- [ ] Aggressive requires Batting Average ≥ 50% and avgWinR ≥ 2 × avgLossR in the last 15
- [ ] Caps 0 / 25 / 75 / 100; Pilot half-size prefill; default risk 1.5% otherwise
- [ ] Halt and cap warnings do not refuse save
- [ ] Market Health is manual; pressure demotes one (floor Pilot); correction forces Halt
- [ ] easy/normal/hard and Kelly are not parallel throttles
