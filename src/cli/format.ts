import type { RaceEntry } from '../engine/race.ts';
import type { BenchmarkResult } from '../engine/types.ts';
import { pad, visibleLength, type Palette } from './ansi.ts';

/** Render rows as an aligned table with a header rule. First column left-aligned, rest right. */
export function table(head: string[], rows: string[][], c: Palette): string {
  const widths = head.map((h, i) => Math.max(visibleLength(h), ...rows.map((r) => visibleLength(r[i] ?? ''))));
  const line = (cells: string[]) => cells.map((cell, i) => pad(cell, widths[i], i === 0 ? 'left' : 'right')).join('  ');
  return [c.bold(line(head)), c.dim(widths.map((w) => '─'.repeat(w)).join('  ')), ...rows.map(line)].join('\n');
}

const n = (x: number, d = 0) => x.toFixed(d);
const ms = (x: number) => `${n(x, x < 10 ? 1 : 0)} ms`;
const cost = (x: number) => (x > 0 ? `$${x.toFixed(5)}` : 'free');

/** Hero summary for one benchmark result. */
export function formatSummary(r: BenchmarkResult, c: Palette): string {
  const m = r.metrics;
  const spread = (v: number, sd: number, unit: string) => (r.runs > 1 && sd > 0 ? `${v} ${unit} ${c.dim(`± ${n(sd, 1)}`)}` : `${v} ${unit}`);
  const rows: [string, string][] = [
    ['Time to first token', spread(Math.round(m.ttftMs), r.stdev.ttftMs, 'ms')],
    ['Decode speed', spread(Number(n(m.decodeTps, 1)), r.stdev.decodeTps, 'tok/s')],
    ['End-to-end speed', `${n(m.throughputTps, 1)} tok/s`],
    ['Time per output token', ms(m.tpotMs)],
    ['Inter-token p50 / p95 / p99', `${n(m.itlP50Ms, 1)} / ${n(m.itlP95Ms, 1)} / ${n(m.itlP99Ms, 1)} ms`],
    ['Jitter (ITL std dev)', ms(m.jitterMs)],
    ['Total latency', `${n(m.totalMs / 1000, 2)} s`],
    ['Tokens in / out', `${m.inputTokens} / ${m.outputTokens}`],
    ['Cost (this run)', cost(m.costUsd)],
    ['Blended cost / 1M tok', m.costPer1M > 0 ? `$${n(m.costPer1M, 2)}` : '—'],
  ];
  const width = Math.max(...rows.map(([k]) => k.length));
  const title = `${c.bold(c.cyan(`${r.provider}:${r.model}`))} ${c.dim(`· suite ${r.suite} · ${r.runs} run${r.runs > 1 ? 's' : ''}`)}`;
  const big = `${c.bold(c.green(n(m.decodeTps, 1)))} ${c.dim('tok/s')}   ${c.bold(c.yellow(String(Math.round(m.ttftMs))))} ${c.dim('ms TTFT')}`;
  return [title, '', `  ${big}`, '', ...rows.map(([k, v]) => `  ${c.dim(k.padEnd(width))}  ${v}`)].join('\n');
}

/** One row per prompt suite for a single target (`run --suite all`). */
export function formatSuites(results: BenchmarkResult[], c: Palette): string {
  const r0 = results[0];
  const rows = results.map((r) => {
    const m = r.metrics;
    return [r.suite, n(m.ttftMs), n(m.decodeTps, 1), n(m.throughputTps, 1), n(m.itlP95Ms, 1), n(m.jitterMs, 1), `${m.inputTokens}/${m.outputTokens}`, n(m.totalMs / 1000, 2)];
  });
  return `${c.bold(c.cyan(`${r0.provider}:${r0.model}`))} ${c.dim('· all suites')}\n\n` +
    table(['Suite', 'TTFT ms', 'Decode tok/s', 'E2E tok/s', 'p95 ITL ms', 'Jitter ms', 'Tok in/out', 'Total s'], rows, c);
}

const MEDALS = ['🥇', '🥈', '🥉', '4.'];

/** Leaderboard table for a race. */
export function formatRace(entries: RaceEntry[], c: Palette): string {
  const rows = entries.map((e) => {
    if (!e.result) return [`✗ ${e.target}`, c.red(e.error ?? 'failed'), '', '', '', '', ''];
    const m = e.result.metrics;
    return [
      `${MEDALS[(e.place ?? 4) - 1] ?? ''} ${e.target}`,
      n(m.throughputTps, 1),
      n(m.decodeTps, 1),
      n(m.ttftMs),
      n(m.itlP95Ms, 1),
      n(m.jitterMs, 1),
      n(m.totalMs / 1000, 2),
    ];
  });
  return table(['Target', 'E2E tok/s', 'Decode tok/s', 'TTFT ms', 'p95 ITL ms', 'Jitter ms', 'Total s'], rows, c);
}
