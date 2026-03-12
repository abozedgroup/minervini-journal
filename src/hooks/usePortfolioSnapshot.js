import { useState, useEffect, useCallback } from 'react';
import { getPortfolioIntelligence } from '../utils/portfolioIntelligence';
import { api } from '../services/api';

/**
 * Live portfolio snapshot: intelligence + Yahoo Finance prices for open positions.
 * @param {object} settings - { portfolioSize, ... }
 * @returns { snapshot, loading, refresh, lastUpdated }
 */
export function usePortfolioSnapshot(settings) {
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const intel = getPortfolioIntelligence(settings || {});
      const openTrades = Array.isArray(intel.openTrades) ? intel.openTrades : [];

      const tickers = openTrades.map((t) => t.ticker).filter(Boolean);
      let livePrices = {};

      if (tickers.length > 0) {
        try {
          const payload = openTrades.map((t) => ({
            ticker: t.ticker,
            entry: t.trade?.entryPrice ?? 0,
            stop: t.trade?.currentStop ?? t.plan?.stop ?? 0,
          }));
          const res = await api.batchR(payload);
          (res.results || []).forEach((r) => {
            if (r.ticker) {
              livePrices[r.ticker] = {
                price: r.current ?? r.price,
                r: r.r_multiple,
                change_pct: r.pnl_pct ?? r.changePct ?? 0,
              };
            }
          });
        } catch (e) {
          console.warn('Yahoo Finance unavailable, using last known prices');
        }
      }

      const openWithLive = openTrades.map((t) => {
        const live = livePrices[t.ticker] || {};
        const entry = t.trade?.entryPrice ?? 0;
        const origStop = t.trade?.currentStop ?? t.plan?.stop ?? t.trade?.entryPrice ?? 0;
        const currentPrice =
          live.price ?? t.trade?.lastKnownPrice ?? t.trade?.entryPrice ?? 0;
        const shares = t.trade?.sharesActual ?? t.trade?.shares ?? 0;

        const unrealizedPnL = (currentPrice - entry) * shares;
        const unrealizedPnLPct = entry > 0 ? ((currentPrice - entry) / entry) * 100 : 0;
        const riskPerShare = Math.max(0, entry - origStop);
        const currentR =
          riskPerShare > 0 ? (currentPrice - entry) / riskPerShare : 0;
        const currentStop = t.trade?.currentStop ?? origStop;
        const currentRisk = Math.max(0, (entry - currentStop) * shares);

        return {
          ...t,
          live: {
            currentPrice,
            unrealizedPnL,
            unrealizedPnLPct,
            currentR: live.r ?? currentR,
            changePct: live.change_pct ?? 0,
            currentRisk,
          },
        };
      });

      const portfolioSize = settings?.portfolioSize ?? 0;
      const totalUnrealizedPnL = openWithLive.reduce(
        (s, t) => s + (t.live?.unrealizedPnL ?? 0),
        0
      );
      const totalUnrealizedPnLPct =
        portfolioSize > 0 ? (totalUnrealizedPnL / portfolioSize) * 100 : 0;
      const totalCurrentRisk = openWithLive.reduce(
        (s, t) => s + (t.live?.currentRisk ?? 0),
        0
      );
      const totalCurrentRiskPct =
        portfolioSize > 0 ? (totalCurrentRisk / portfolioSize) * 100 : 0;
      const totalInvested = openWithLive.reduce(
        (s, t) =>
          s +
          ((t.trade?.sharesActual ?? t.trade?.shares ?? 0) * (t.trade?.entryPrice ?? 0)),
        0
      );
      const exposurePct =
        portfolioSize > 0 ? (totalInvested / portfolioSize) * 100 : 0;

      const closedPnL = (intel.closedTrades || []).reduce(
        (s, t) => s + (intel.pnlUSD ? intel.pnlUSD(t) : 0),
        0
      );
      const closedPnLPct =
        portfolioSize > 0 ? (closedPnL / portfolioSize) * 100 : 0;
      const currentPortfolioValue = portfolioSize + closedPnL + totalUnrealizedPnL;
      const totalReturnPct =
        portfolioSize > 0
          ? ((currentPortfolioValue - portfolioSize) / portfolioSize) * 100
          : 0;

      setSnapshot({
        ...intel,
        openWithLive,
        livePrices,
        totalUnrealizedPnL,
        totalUnrealizedPnLPct,
        totalCurrentRisk,
        totalCurrentRiskPct,
        totalInvested,
        exposurePct,
        closedPnL,
        closedPnLPct,
        currentPortfolioValue,
        totalReturnPct,
      });
      setLastUpdated(new Date());
    } catch (err) {
      console.error('usePortfolioSnapshot:', err);
      setSnapshot(null);
    } finally {
      setLoading(false);
    }
  }, [settings?.portfolioSize]);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 60000);
    return () => clearInterval(interval);
  }, [refresh]);

  return { snapshot, loading, refresh, lastUpdated };
}
