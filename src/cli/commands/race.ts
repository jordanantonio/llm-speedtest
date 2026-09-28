import { runRace, targetLabel } from '../../engine/race.ts';
import { parseTarget } from '../../providers/registry.ts';
import { palette, useColor } from '../ansi.ts';
import type { CliOptions } from '../args.ts';
import { emit, makeProvider, resolvePricing, resolveSuite, type IO } from '../context.ts';
import { formatRace } from '../format.ts';
import { LiveProgress } from '../progress.ts';

export async function raceCommand(o: CliOptions, io: IO): Promise<number> {
  const parsed = o.targets.map(parseTarget);
  // Build every provider first so a missing key fails before any request is sent.
  const targets = parsed.map((t) => ({ provider: makeProvider(t.provider, o, io), model: t.model }));
  const suite = resolveSuite(o);
  const maxTokens = o.maxTokens ?? suite.maxTokens;

  const progress = new LiveProgress(targets.map(targetLabel), maxTokens, palette(useColor(io.stderr, o.color)), io.stderr as NodeJS.WriteStream);
  let entries;
  try {
    // Pricing differs per target, so let the runner look it up unless the user overrode it.
    const override = o.priceIn !== undefined || o.priceOut !== undefined ? resolvePricing(o, '', '') : undefined;
    entries = await runRace(targets, {
      suite,
      runs: o.runs,
      warmup: o.warmup,
      concurrency: o.concurrency,
      maxTokens,
      pricing: override,
      clock: io.clock,
      signal: io.signal,
      timeoutMs: o.timeoutMs,
      onUpdate: (label, u) => progress.update(label, u),
    });
  } finally {
    progress.stop();
  }

  const results = entries.flatMap((e) => (e.result ? [e.result] : []));
  if (!emit(results, o, io)) {
    const c = palette(useColor(io.stdout, o.color));
    io.stdout.write(`${c.bold('Race results')} ${c.dim(`· suite ${suite.id} · ranked by end-to-end tok/s`)}\n\n${formatRace(entries, c)}\n`);
  }
  for (const e of entries) if (e.error) io.stderr.write(`${e.target} failed: ${e.error}\n`);
  return results.length > 0 ? 0 : 1;
}
