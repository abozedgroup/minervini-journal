# Stock is the watch identity; Trade is one campaign

A Stock is the persistent watchlist identity of one ticker (notes, Strategy, Trend Template, Plan) and takes only Watching or Ready. A Trade is one idea on that Stock, from Initial Entry to full exit, OPEN or CLOSED. We rejected keeping the current four-status Stock record (`watching | ready | open | closed`) because closing a campaign would consume the identity, and we rejected replacing this journal with Trade-only from the other platform because the watch/journal layer is this repo's strength.

Plan lives on the Stock as the next idea. At Initial Entry, Pivot and Initial Stop snapshot onto the Trade and never change. After a Trade closes, the Stock returns to Watching unless a new Plan is already saved. At most one OPEN Trade per Stock.
