import { runBenchmark } from '../../engine/runner.ts';
import { getProviderInfo } from '../../providers/registry.ts';
import { palette, useColor } from '../ansi.ts';
import type { CliOptions } from '../args.ts';
import { emit, makeProvider, resolvePricing, resolveSuite, type IO } from '../context.ts';
import { formatSummary } from '../format.ts';
import { LiveProgress } from '../progress.ts';

export async function runCommand(o: CliOptions, io: IO): Promise<number> {
  const model = o.model ?? getProviderInfo(o.provider).defaultModel;
  const provider = makeProvider(o.provider, o, io);
  const suite = resolveSuite(o);
  const maxTokens = o.maxTokens ?? suite.maxTokens;
  const label = `${o.provider}:${model}`;

  const progress = new LiveProgress([label], maxTokens, palette(useColor(io.stderr, o.color)), io.stderr as NodeJS.WriteStream);
  let result;
  try {
    result = await runBenchmark({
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
    });
  } finally {
    progress.stop();
  }

  if (!emit([result], o, io)) io.stdout.write(formatSummary(result, palette(useColor(io.stdout, o.color))) + '\n');
  if (o.out) io.stderr.write(`Saved report to ${o.out}\n`);
  return 0;
}
