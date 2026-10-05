import { describe, expect, it } from 'vitest';
import { autoBuckets, itlSeries, throughputSeries } from '../src/engine/series.ts';

const steady = Array.from({ length: 101 }, (_, i) => ({ t: 200 + i * 10, tokens: i + 1 }));

describe('series', () => {
  it('buckets a steady stream into a flat tokens/sec line', () => {
    const s = throughputSeries(steady, 10);
    expect(s).toHaveLength(10);
    for (const p of s) expect(p.tps).toBeCloseTo(100, 5);
    expect(s.at(-1)?.t).toBe(1200);
  });

  it('conserves tokens across buckets', () => {
    const bursty = [{ t: 0, tokens: 1 }, { t: 5, tokens: 4 }, { t: 50, tokens: 5 }, { t: 100, tokens: 20 }];
    const s = throughputSeries(bursty, 4);
    const tokens = s.reduce((sum, p) => sum + (p.tps * 25) / 1000, 0);
    expect(tokens).toBeCloseTo(19, 5);
  });

  it('returns nothing for degenerate timelines', () => {
    expect(throughputSeries([])).toEqual([]);
    expect(throughputSeries([{ t: 5, tokens: 1 }])).toEqual([]);
  });

  it('autoBuckets keeps about 8 tokens per bucket within bounds', () => {
    expect(autoBuckets(steady)).toBe(12);
    expect(autoBuckets(steady.slice(0, 10))).toBe(8);
    expect(autoBuckets(Array.from({ length: 2000 }, (_, i) => ({ t: i, tokens: i + 1 })))).toBe(48);
    expect(autoBuckets([])).toBe(8);
  });

  it('itlSeries reports ms per token', () => {
    expect(itlSeries([{ t: 0, tokens: 1 }, { t: 20, tokens: 2 }, { t: 60, tokens: 4 }])).toEqual([
      { t: 20, tps: 20 },
      { t: 60, tps: 20 },
    ]);
  });
});
