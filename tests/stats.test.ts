import { describe, expect, it } from 'vitest';
import { mean, median, percentile, stddev } from '../src/engine/stats.ts';

describe('stats', () => {
  it('mean handles empty and normal input', () => {
    expect(mean([])).toBe(0);
    expect(mean([1, 2, 3, 4])).toBe(2.5);
  });

  it('stddev is population standard deviation', () => {
    expect(stddev([5])).toBe(0);
    expect(stddev([2, 4, 4, 4, 5, 5, 7, 9])).toBe(2);
  });

  it('percentile interpolates between ranks', () => {
    const xs = [10, 20, 30, 40, 50];
    expect(percentile(xs, 0)).toBe(10);
    expect(percentile(xs, 100)).toBe(50);
    expect(percentile(xs, 50)).toBe(30);
    expect(percentile(xs, 25)).toBe(20);
    expect(percentile([1, 2], 95)).toBeCloseTo(1.95);
    expect(percentile([], 95)).toBe(0);
  });

  it('percentile does not mutate input and median works', () => {
    const xs = [3, 1, 2];
    expect(median(xs)).toBe(2);
    expect(xs).toEqual([3, 1, 2]);
  });
});
