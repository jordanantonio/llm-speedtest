const dash = '—';

export const fmtMs = (ms?: number) => (ms === undefined || !Number.isFinite(ms) ? dash : ms >= 10000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms)} ms`);

export const fmtTps = (tps?: number) => (tps === undefined || !Number.isFinite(tps) ? dash : tps >= 100 ? `${Math.round(tps)}` : tps.toFixed(1));

export const fmtCost = (usd?: number) =>
  usd === undefined ? dash : usd === 0 ? 'free' : usd < 0.01 ? `$${usd.toFixed(5)}` : `$${usd.toFixed(3)}`;

export const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? dash : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};
