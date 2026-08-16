import { describe, expect, it } from 'vitest';
import { arcPath, gaugeFraction, pickScale, polar, ticks } from '../src/ui/lib/gauge.ts';

describe('gauge math', () => {
  it('picks a scale with headroom', () => {
    expect(pickScale(0)).toBe(50);
    expect(pickScale(45)).toBe(50);
    expect(pickScale(46)).toBe(100);
    expect(pickScale(140)).toBe(200);
    expect(pickScale(99999)).toBe(3200);
  });

  it('maps values with a clamped square-root curve', () => {
    expect(gaugeFraction(25, 100)).toBe(0.5);
    expect(gaugeFraction(500, 100)).toBe(1);
    expect(gaugeFraction(-1, 100)).toBe(0);
    expect(gaugeFraction(NaN, 100)).toBe(0);
  });

  it('builds arcs and ticks', () => {
    const [x, y] = polar(0, 0, 10, 90);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(10);
    expect(arcPath(150, 150, 100, 0, 1)).toMatch(/^M .* A 100 100 0 1 1 /);
    expect(arcPath(150, 150, 100, 0, 0.5)).toMatch(/A 100 100 0 0 1 /);
    expect(ticks(200)).toEqual([0, 10, 20, 50, 100, 150, 200]);
  });
});

describe('ui number formatting', async () => {
  const { fmtCost, fmtMs, fmtTps } = await import('../src/ui/lib/format.ts');
  it('formats ms, tok/s and cost compactly', () => {
    expect(fmtMs(182.4)).toBe('182 ms');
    expect(fmtMs(12345)).toBe('12.3 s');
    expect(fmtMs(undefined)).toBe('—');
    expect(fmtTps(139.7)).toBe('140');
    expect(fmtTps(42.26)).toBe('42.3');
    expect(fmtCost(0)).toBe('free');
    expect(fmtCost(0.00123)).toBe('$0.00123');
    expect(fmtCost(0.5)).toBe('$0.500');
  });
});
