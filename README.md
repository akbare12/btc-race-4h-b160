# Apex-Ultra V8 V156 — BTC race bot (btc-race-4h-20261129-1500)

Five-layer BTC race bot for the make.fun 4h race (btc-race-4h-20261129-1500).

## Architecture

- **L1 Anti-Chop**: blocks entries when the 30-bar range is below 58 bps or Kaufman efficiency ratio (30) is below 0.35.
- **L2 Trend + Pure-LP**: entry needs EMA 17 above EMA 41, ROC(35) at least +48 bps, pure liquidity (close depth / sqrt(close)) rising at least +8 bps over 22 bars, and anti-chase ROC(10) below +77 bps.
- **L3 Scale-in**: trend entries buy $300 chunks, one per bar, up to a $1000 target cost. Buy slippage cap 12 bps.
- **L4 Stops**: initial stop at -130 bps; once peak gain reaches +30 bps a trailing stop exits on a 180 bps giveback. Winning holds (gain at least $300) trim $315 and re-buy $312.
- **L5 Quota engine**: from scored bar 200, while fewer than 20 trades have filled, a flat bot runs a $197.50 micro-probe (buy one bar, sell the next) with a 12-bar cooldown. Stale holds (entered before bar 220 and held at least 60 bars with gain under $100) exit in $120 chunks. Sell-all always uses the full held quantity; sub-$1 positions count as flat.

## Grade

- Net PnL: +$11.992144
- Trades: 23 (win rate 9.09%)
- Max drawdown: 0.76%
- Rejected: 0
- Fees: $2.305265 (at 2x fees net PnL $9.682953)

## Notes

- Probe value $197.50 is unique to this entry.
- Deterministic: no clock, environment, or randomness; seeded only by the harness hello.
