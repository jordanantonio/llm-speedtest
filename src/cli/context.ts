import { writeFileSync } from 'node:fs';
import type { Clock } from '../engine/clock.ts';
import type { Pricing } from '../engine/profiler.ts';
import { lookupPricing } from '../engine/pricing.ts';
import type { BenchmarkResult } from '../engine/types.ts';
import { toMarkdown } from '../export/formats.ts';
import { makeReport } from '../export/report.ts';
import { createProvider, getProviderInfo } from '../providers/registry.ts';
import type { Provider } from '../providers/types.ts';
import { customSuite, getSuite, type PromptSuite } from '../suites/index.ts';
import { UsageError, type CliOptions } from './args.ts';

export interface IO {
  stdout: NodeJS.WriteStream | { write(s: string): unknown; isTTY?: boolean };
  stderr: NodeJS.WriteStream | { write(s: string): unknown; isTTY?: boolean };
  env: Record<string, string | undefined>;
  /** Injected in tests so demo runs finish instantly. */
  clock?: Clock;
  signal?: AbortSignal;
}

export function resolveSuite(o: CliOptions): PromptSuite {
  return o.prompt ? customSuite(o.prompt, o.maxTokens) : getSuite(o.suite);
}

export function makeProvider(id: string, o: CliOptions, io: IO): Provider {
  const info = getProviderInfo(id);
  const apiKey = o.apiKey ?? (info.envKey ? io.env[info.envKey] : undefined);
  if (info.envKey && !apiKey && id !== 'custom') {
    throw new UsageError(`${info.label} needs an API key: set ${info.envKey} (or try --demo for a simulated run)`);
  }
  const baseUrl = o.baseUrl ?? (id === 'ollama' ? io.env.OLLAMA_HOST : undefined);
  return createProvider(id, { apiKey, baseUrl, clock: io.clock, seed: o.seed });
}

export function resolvePricing(o: CliOptions, provider: string, model: string): Pricing | undefined {
  if (o.priceIn === undefined && o.priceOut === undefined) return lookupPricing(provider, model);
  return { inputPer1M: o.priceIn ?? 0, outputPer1M: o.priceOut ?? 0 };
}

/** Write machine-readable output if asked; returns true when stdout got it (so skip the human summary). */
export function emit(results: BenchmarkResult[], o: CliOptions, io: IO): boolean {
  const report = makeReport(results);
  if (o.out) writeFileSync(o.out, JSON.stringify(report, null, 2) + '\n');
  if (o.json) {
    io.stdout.write(JSON.stringify(report, null, 2) + '\n');
    return true;
  }
  if (o.markdown) {
    io.stdout.write(toMarkdown(results));
    return true;
  }
  return false;
}
