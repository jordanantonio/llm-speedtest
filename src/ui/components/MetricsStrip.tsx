import type { RunMetrics } from '../../engine/types.ts';
import { fmtCost, fmtMs, fmtTps } from '../lib/format.ts';

export interface LiveStats {
  ttftMs?: number;
  elapsedMs: number;
  outputTokens: number;
  liveTps: number;
}

interface Props {
  metrics?: RunMetrics;
  live?: LiveStats;
}

interface Cell {
  label: string;
  value: string;
  unit?: string;
  hint: string;
}

export function MetricsStrip({ metrics: m, live }: Props) {
  const cells: Cell[] = [
    { label: 'TTFT', value: fmtMs(m?.ttftMs ?? live?.ttftMs), hint: 'Time to first token' },
    { label: 'Decode', value: fmtTps(m?.decodeTps ?? live?.liveTps), unit: 'tok/s', hint: 'Tokens/sec after the first token' },
    { label: 'Jitter', value: fmtMs(m?.jitterMs), hint: 'Standard deviation of inter-token latency' },
    { label: 'p95 ITL', value: fmtMs(m?.itlP95Ms), hint: '95th percentile gap between tokens' },
    { label: 'Total', value: fmtMs(m?.totalMs ?? live?.elapsedMs), hint: 'Request start to last token' },
    { label: 'Cost', value: m ? fmtCost(m.costUsd) : live ? `${live.outputTokens} tok` : '—', hint: 'Estimated cost of this request' },
  ];
  return (
    <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl border border-ink-700 bg-ink-700 sm:grid-cols-6">
      {cells.map((c) => (
        <div key={c.label} className="bg-ink-900 px-3 py-3 text-center" title={c.hint}>
          <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">{c.label}</dt>
          <dd className="mt-1 font-mono text-lg tabular-nums text-slate-100">
            {c.value}
            {c.unit && c.value !== '—' && <span className="ml-1 text-xs text-slate-500">{c.unit}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
