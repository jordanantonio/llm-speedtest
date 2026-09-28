import type { PromptSuite } from '../suites/index.ts';
import type { Provider } from '../providers/types.ts';
import { aggregateRuns } from './aggregate.ts';
import { realClock, type Clock } from './clock.ts';
import { lookupPricing } from './pricing.ts';
import { StreamProfiler, type Pricing, type Usage } from './profiler.ts';
import type { BenchmarkResult, RunResult, TimelinePoint } from './types.ts';

export interface LiveUpdate {
  /** 1-based run number; 0 while warming up. */
  run: number;
  runs: number;
  /** Ms since this run started. */
  elapsedMs: number;
  outputTokens: number;
  /** Rolling tokens/sec over the last second. */
  liveTps: number;
  ttftMs?: number;
  point?: TimelinePoint;
  done: boolean;
}

export interface RunOptions {
  provider: Provider;
  model: string;
  suite: PromptSuite;
  runs?: number;
  /** Unmeasured runs first, to warm caches, connections and cold-started servers. */
  warmup?: number;
  /** Requests in flight at once; runs are sent in waves of this size to measure under load. */
  concurrency?: number;
  /** Overrides the suite's maxTokens. */
  maxTokens?: number;
  pricing?: Pricing;
  clock?: Clock;
  signal?: AbortSignal;
  /** Abort a single request that takes longer than this, ms. */
  timeoutMs?: number;
  onUpdate?: (u: LiveUpdate) => void;
}

export class TimeoutError extends Error {
  constructor(ms: number) {
    super(`Request timed out after ${ms} ms`);
    this.name = 'TimeoutError';
  }
}

/** Stream one completion and profile it. */
export async function runOnce(opts: RunOptions, run = 1): Promise<RunResult> {
  const clock = opts.clock ?? realClock;
  const runs = opts.runs ?? 1;
  const profiler = new StreamProfiler(clock);
  const usage: Usage = {};
  let text = '';
  let ttftMs: number | undefined;
  const startedAt = new Date().toISOString();

  const timeout = opts.timeoutMs ? AbortSignal.timeout(opts.timeoutMs) : undefined;
  const signal = timeout && opts.signal ? AbortSignal.any([opts.signal, timeout]) : (timeout ?? opts.signal);

  profiler.begin();
  try {
    for await (const ev of opts.provider.stream(
      { model: opts.model, prompt: opts.suite.prompt, system: opts.suite.system, maxTokens: opts.maxTokens ?? opts.suite.maxTokens },
      signal,
    )) {
      if (ev.type === 'usage') {
        usage.inputTokens = ev.inputTokens ?? usage.inputTokens;
        usage.outputTokens = ev.outputTokens ?? usage.outputTokens;
        continue;
      }
      text += ev.text;
      const point = profiler.onChunk(ev.text, ev.tokens);
      if (!point) continue;
      ttftMs ??= point.t;
      opts.onUpdate?.({ run, runs, elapsedMs: point.t, outputTokens: point.tokens, liveTps: profiler.liveTps(), ttftMs, point, done: false });
    }
  } catch (err) {
    // Only translate our own timeout; user cancellation keeps its original reason.
    if (timeout?.aborted && !opts.signal?.aborted) throw new TimeoutError(opts.timeoutMs!);
    throw err;
  }

  const pricing = opts.pricing ?? lookupPricing(opts.provider.id, opts.model);
  const { metrics, timeline } = profiler.finish(usage, pricing);
  opts.onUpdate?.({ run, runs, elapsedMs: metrics.totalMs, outputTokens: metrics.outputTokens, liveTps: metrics.decodeTps, ttftMs: metrics.ttftMs, done: true });
  return { provider: opts.provider.id, model: opts.model, suite: opts.suite.id, startedAt, metrics, timeline, text };
}

/** Run a target `runs` times (in waves of `concurrency`) and average the results. */
export async function runBenchmark(opts: RunOptions): Promise<BenchmarkResult> {
  const runs = Math.max(1, Math.floor(opts.runs ?? 1));
  for (let i = 0; i < (opts.warmup ?? 0); i++) {
    opts.signal?.throwIfAborted();
    await runOnce({ ...opts, runs }, 0);
  }
  const wave = Math.max(1, Math.min(Math.floor(opts.concurrency ?? 1), runs));
  const results: RunResult[] = [];
  for (let i = 1; i <= runs; i += wave) {
    opts.signal?.throwIfAborted();
    const batch: Promise<RunResult>[] = [];
    for (let j = i; j < i + wave && j <= runs; j++) batch.push(runOnce({ ...opts, runs }, j));
    results.push(...(await Promise.all(batch)));
  }
  return aggregateRuns(results);
}
