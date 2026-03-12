import { useState, useEffect } from 'react';
import { api } from '../services/api';

export const useStockData = (ticker) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!ticker) return;
    setLoading(true);
    setError(null);
    setData(null);

    Promise.all([api.indicators(ticker), api.price(ticker)])
      .then(([ind, price]) => {
        setData({
          ...ind,
          currentPrice: price.price,
          changePct: price.changePct,
          name: price.name,
          high52w: price.high52w,
          low52w: price.low52w,
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [ticker]);

  return { data, loading, error };
};
