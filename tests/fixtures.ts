import type { BenchmarkResult } from '../src/engine/types.ts';

export function sampleResult(over: Partial<BenchmarkResult> = {}): BenchmarkResult {
  return {
    provider: 'demo',
    model: 'fast',
    suite: 'short',
    startedAt: '2026-08-01T12:00:00.000Z',
    runs: 3,
    metrics: {
      ttftMs: 182.4, totalMs: 1320.5, decodeMs: 1138.1, inputTokens: 24, outputTokens: 160, tpotMs: 7.16,
      throughputTps: 121.17, decodeTps: 139.7, itlP50Ms: 7.1, itlP95Ms: 8.9, itlP99Ms: 9.4, jitterMs: 1.1,
      costUsd: 0, costPer1M: 0,
    },
    stdev: { ttftMs: 12.3, decodeTps: 2.1 },
    timeline: Array.from({ length: 160 }, (_, i) => ({ t: 182 + i * 7.16, tokens: i + 1 })),
    text: 'hello',
    ...over,
  };
}
