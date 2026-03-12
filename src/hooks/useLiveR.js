import { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

const isMarketHours = () => {
  const now = new Date();
  const day = now.getUTCDay();
  const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  return day >= 1 && day <= 5 && mins >= 810 && mins <= 1200;
};

export const useLiveR = (trades = []) => {
  const [liveData, setLiveData] = useState({});
  const [loading, setLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);

  const refresh = useCallback(async () => {
    const open = trades.filter((t) => t.status === 'open');
    if (open.length === 0) return;

    setLoading(true);
    try {
      const payload = open.map((t) => ({
        ticker: t.ticker,
        entry: t.entryPrice,
        stop: t.stopLoss,
      }));
      const res = await api.batchR(payload);
      const map = {};
      res.results.forEach((r) => {
        if (r.ticker) map[r.ticker] = r;
      });
      setLiveData(map);
      setLastUpdate(new Date());
    } catch (err) {
      console.error('useLiveR:', err);
    } finally {
      setLoading(false);
    }
  }, [trades]);

  useEffect(() => {
    refresh();
    const interval = isMarketHours() ? 5 * 60000 : 15 * 60000;
    const timer = setInterval(refresh, interval);
    return () => clearInterval(timer);
  }, [refresh]);

  return { liveData, loading, lastUpdate, refresh };
};
