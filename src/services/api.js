const BASE = 'http://localhost:8000';

const get = async (url) => {
  const res = await fetch(BASE + url);
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
};

const post = async (url, body) => {
  const res = await fetch(BASE + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
};

export const api = {
  health: () => get('/health'),
  price: (ticker) => get(`/price/${ticker}`),
  indicators: (ticker) => get(`/indicators/${ticker}`),
  fundamentals: (ticker) => get(`/fundamentals/${ticker}`),
  rMultiple: (ticker, entry, stop) => get(`/r/${ticker}?entry=${entry}&stop=${stop}`),
  batchR: (trades) => post('/batch_r', trades),
};
