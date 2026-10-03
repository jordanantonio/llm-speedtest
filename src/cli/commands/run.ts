import { runBenchmark } from '../../engine/runner.ts';
import type { BenchmarkResult } from '../../engine/types.ts';
import { getProviderInfo } from '../../providers/registry.ts';
import { SUITES } from '../../suites/index.ts';
import { palette, useColor } from '../ansi.ts';
import type { CliOptions } from '../args.ts';
import { emit, makeProvider, resolvePricing, resolveSuite, type IO } from '../context.ts';
import { formatSuites, formatSummary } from '../format.ts';
import { LiveProgress } from '../progress.ts';

export async function runCommand(o: CliOptions, io: IO): Promise<number> {
  const model = o.model ?? getProviderInfo(o.provider).defaultModel;
  const provider = makeProvider(o.provider, o, io);
  const suites = o.suite === 'all' ? SUITES : [resolveSuite(o)];
  const results: BenchmarkResult[] = [];

  for (const suite of suites) {
    const maxTokens = o.maxTokens ?? suite.maxTokens;
    const label = suites.length > 1 ? `${o.provider}:${model} [${suite.id}]` : `${o.provider}:${model}`;
    const progress = new LiveProgress([label], maxTokens, palette(useColor(io.stderr, o.color)), io.stderr as NodeJS.WriteStream);
    try {
      results.push(
        await runBenchmark({
          provider,
          model,
          suite,
          runs: o.runs,
          warmup: o.warmup,
          concurrency: o.concurrency,
          maxTokens,
          pricing: resolvePricing(o, o.provider, model),
          clock: io.clock,
          signal: io.signal,
          timeoutMs: o.timeoutMs,
          onUpdate: (u) => progress.update(label, u),
        }),
      );
    } finally {
      progress.stop();
    }
  }

  if (!emit(results, o, io)) {
    const c = palette(useColor(io.stdout, o.color));
    io.stdout.write((results.length > 1 ? formatSuites(results, c) : formatSummary(results[0], c)) + '\n');
  }
  if (o.out) io.stderr.write(`Saved report to ${o.out}\n`);
  return 0;
}
