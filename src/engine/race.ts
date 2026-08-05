import type { Provider } from '../providers/types.ts';
import { runBenchmark, type LiveUpdate, type RunOptions } from './runner.ts';
import type { BenchmarkResult } from './types.ts';

export interface RaceTarget {
  provider: Provider;
  model: string;
}

export interface RaceEntry {
  target: string;
  result?: BenchmarkResult;
  error?: string;
  /** 1-based finishing place by end-to-end tokens/sec; undefined for failures. */
  place?: number;
}

export type RaceOptions = Omit<RunOptions, 'provider' | 'model' | 'onUpdate'> & {
  onUpdate?: (target: string, u: LiveUpdate) => void;
};

export const targetLabel = (t: { provider: { id: string } | string; model: string }) =>
  `${typeof t.provider === 'string' ? t.provider : t.provider.id}:${t.model}`;

/** Run all targets concurrently. One failing target does not stop the others. */
export async function runRace(targets: RaceTarget[], opts: RaceOptions): Promise<RaceEntry[]> {
  const settled = await Promise.allSettled(
    targets.map((t) =>
      runBenchmark({ ...opts, provider: t.provider, model: t.model, onUpdate: (u) => opts.onUpdate?.(targetLabel(t), u) }),
    ),
  );
  const entries: RaceEntry[] = settled.map((s, i) => ({
    target: targetLabel(targets[i]),
    ...(s.status === 'fulfilled' ? { result: s.value } : { error: s.reason instanceof Error ? s.reason.message : String(s.reason) }),
  }));
  return rankEntries(entries);
}

/** Sort by end-to-end throughput (rewards both low TTFT and fast decode), failures last. */
export function rankEntries(entries: RaceEntry[]): RaceEntry[] {
  const ok = entries.filter((e) => e.result).sort((a, b) => b.result!.metrics.throughputTps - a.result!.metrics.throughputTps);
  ok.forEach((e, i) => (e.place = i + 1));
  return [...ok, ...entries.filter((e) => !e.result)];
}
