import { mean, stddev } from './stats.ts';
import type { BenchmarkResult, RunMetrics, RunResult } from './types.ts';

const KEYS: (keyof RunMetrics)[] = [
  'ttftMs', 'totalMs', 'decodeMs', 'inputTokens', 'outputTokens', 'tpotMs', 'throughputTps',
  'decodeTps', 'itlP50Ms', 'itlP95Ms', 'itlP99Ms', 'jitterMs', 'costUsd', 'costPer1M',
];

/** Average repeated runs of the same target into one result. */
export function aggregateRuns(runs: readonly RunResult[]): BenchmarkResult {
  if (runs.length === 0) throw new Error('aggregateRuns needs at least one run');
  const metrics = {} as RunMetrics;
  for (const k of KEYS) {
    const v = mean(runs.map((r) => r.metrics[k]));
    metrics[k] = k === 'costUsd' ? Math.round(v * 1e6) / 1e6 : Math.round(v * 100) / 100;
  }
  // Keep the timeline of the run closest to the mean decode rate as the representative one.
  const rep = runs.reduce((a, b) =>
    Math.abs(b.metrics.decodeTps - metrics.decodeTps) < Math.abs(a.metrics.decodeTps - metrics.decodeTps) ? b : a,
  );
  const [first] = runs;
  return {
    provider: first.provider,
    model: first.model,
    suite: first.suite,
    startedAt: first.startedAt,
    runs: runs.length,
    metrics,
    stdev: {
      ttftMs: Math.round(stddev(runs.map((r) => r.metrics.ttftMs)) * 100) / 100,
      decodeTps: Math.round(stddev(runs.map((r) => r.metrics.decodeTps)) * 100) / 100,
    },
    timeline: rep.timeline,
    text: rep.text,
  };
}
