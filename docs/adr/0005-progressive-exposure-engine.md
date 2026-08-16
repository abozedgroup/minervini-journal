# The Progressive Exposure Engine is a stateless R-gated advisor

The engine reads recent CLOSED Trades and recommends Halt / Pilot / Normal / Aggressive, each with a new-position size rule and an Exposure cap (0 / 25% / 75% / 100%). It recommends; it never blocks a save. We replaced this repo's easy/normal/hard risk% plus Kelly throttle, which pressed on a high batting average even when payoff in R was poor, and which never capped Exposure.

Aggressive is gated on the R-based win/loss ratio, not %. The level is recomputed from the trailing window every time — no stored halt/recovery. Manual Market Health adjusts it: Uptrend Under Pressure demotes one step floored at Pilot; Market in Correction forces Halt; Confirmed Uptrend leaves the performance level unchanged. Exposure (% invested) and Heat (% to Current Stop) are separate checks. Hard Blocks are only: averaging down, a second OPEN Trade on the same Stock, and a new position above ~50% of Account Equity.
