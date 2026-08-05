import type { BenchmarkResult } from '../engine/types.ts';

const COLUMNS = [
  ['provider', (r: BenchmarkResult) => r.provider],
  ['model', (r: BenchmarkResult) => r.model],
  ['suite', (r: BenchmarkResult) => r.suite],
  ['runs', (r: BenchmarkResult) => r.runs],
  ['ttft_ms', (r: BenchmarkResult) => r.metrics.ttftMs],
  ['decode_tps', (r: BenchmarkResult) => r.metrics.decodeTps],
  ['throughput_tps', (r: BenchmarkResult) => r.metrics.throughputTps],
  ['tpot_ms', (r: BenchmarkResult) => r.metrics.tpotMs],
  ['itl_p50_ms', (r: BenchmarkResult) => r.metrics.itlP50Ms],
  ['itl_p95_ms', (r: BenchmarkResult) => r.metrics.itlP95Ms],
  ['itl_p99_ms', (r: BenchmarkResult) => r.metrics.itlP99Ms],
  ['jitter_ms', (r: BenchmarkResult) => r.metrics.jitterMs],
  ['total_ms', (r: BenchmarkResult) => r.metrics.totalMs],
  ['input_tokens', (r: BenchmarkResult) => r.metrics.inputTokens],
  ['output_tokens', (r: BenchmarkResult) => r.metrics.outputTokens],
  ['cost_usd', (r: BenchmarkResult) => r.metrics.costUsd],
  ['cost_per_1m_usd', (r: BenchmarkResult) => r.metrics.costPer1M],
  ['started_at', (r: BenchmarkResult) => r.startedAt],
] as const;

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(results: readonly BenchmarkResult[]): string {
  const rows = [COLUMNS.map(([h]) => h).join(',')];
  for (const r of results) rows.push(COLUMNS.map(([, get]) => csvCell(get(r))).join(','));
  return rows.join('\n') + '\n';
}

const fmt = (n: number, d = 0) => n.toFixed(d);

export function toMarkdown(results: readonly BenchmarkResult[]): string {
  const head = '| # | Target | Suite | TTFT (ms) | Decode tok/s | E2E tok/s | p95 ITL (ms) | Jitter (ms) | Total (s) | Cost |';
  const sep = '|--:|---|---|--:|--:|--:|--:|--:|--:|--:|';
  const rows = results.map((r, i) => {
    const m = r.metrics;
    const target = `${r.provider}:${r.model}`.replace(/\|/g, '\\|');
    const cost = m.costUsd > 0 ? `$${m.costUsd.toFixed(5)}` : '—';
    return `| ${i + 1} | \`${target}\` | ${r.suite} | ${fmt(m.ttftMs)} | ${fmt(m.decodeTps, 1)} | ${fmt(m.throughputTps, 1)} | ${fmt(m.itlP95Ms, 1)} | ${fmt(m.jitterMs, 1)} | ${fmt(m.totalMs / 1000, 2)} | ${cost} |`;
  });
  return [head, sep, ...rows].join('\n') + '\n';
}
