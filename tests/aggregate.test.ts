import { describe, expect, it } from 'vitest';
import { aggregateRuns } from '../src/engine/aggregate.ts';
import type { RunMetrics, RunResult } from '../src/engine/types.ts';

function run(over: Partial<RunMetrics>, text = ''): RunResult {
  const base: RunMetrics = {
    ttftMs: 0, totalMs: 0, decodeMs: 0, inputTokens: 0, outputTokens: 0, tpotMs: 0, throughputTps: 0,
    decodeTps: 0, itlP50Ms: 0, itlP95Ms: 0, itlP99Ms: 0, jitterMs: 0, costUsd: 0, costPer1M: 0,
  };
  return {
    provider: 'demo', model: 'fast', suite: 'short', startedAt: '2026-01-01T00:00:00.000Z',
    metrics: { ...base, ...over }, timeline: [{ t: 1, tokens: 1 }], text,
  };
}

describe('aggregateRuns', () => {
  it('averages metrics and reports run-to-run spread', () => {
    const r = aggregateRuns([
      run({ ttftMs: 100, decodeTps: 50, costUsd: 0.000001 }, 'a'),
      run({ ttftMs: 200, decodeTps: 70, costUsd: 0.000002 }, 'b'),
      run({ ttftMs: 300, decodeTps: 60, costUsd: 0.000003 }, 'c'),
    ]);
    expect(r.runs).toBe(3);
    expect(r.metrics.ttftMs).toBe(200);
    expect(r.metrics.decodeTps).toBe(60);
    expect(r.metrics.costUsd).toBe(0.000002);
    expect(r.stdev.ttftMs).toBeCloseTo(81.65, 2);
    expect(r.text).toBe('c'); // closest to mean decode rate
  });

  it('rejects an empty list', () => {
    expect(() => aggregateRuns([])).toThrow();
  });
});
