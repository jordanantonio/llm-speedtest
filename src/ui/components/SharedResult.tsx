import type { BenchmarkResult } from '../../engine/types.ts';
import { fmtDate } from '../lib/format.ts';
import { MetricsStrip } from './MetricsStrip.tsx';
import { ShareCard } from './ShareCard.tsx';
import { ThroughputChart } from './ThroughputChart.tsx';

interface Props {
  result: BenchmarkResult;
  onClose: () => void;
}

/** A result opened from a permalink. */
export function SharedResult({ result, onClose }: Props) {
  return (
    <section aria-label="Shared result" className="space-y-4 rounded-3xl border border-accent/30 bg-ink-900/60 p-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">Shared result</p>
          <h2 className="font-mono text-lg text-white">{result.provider}:{result.model}</h2>
          <p className="text-xs text-slate-500">
            suite {result.suite} · {result.runs} run{result.runs > 1 ? 's' : ''} · {fmtDate(result.startedAt)}
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full border border-ink-700 px-4 py-1.5 text-sm text-slate-300 hover:border-accent">
          Run your own test
        </button>
      </header>
      <MetricsStrip metrics={result.metrics} />
      <ThroughputChart timeline={result.timeline} />
      <ShareCard results={[result]} />
    </section>
  );
}
