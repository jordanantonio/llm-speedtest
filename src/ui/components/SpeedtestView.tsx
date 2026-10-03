import type { BenchmarkResult } from '../../engine/types.ts';
import { getProviderInfo } from '../../providers/registry.ts';
import { useBenchmark } from '../hooks/useBenchmark.ts';
import { missingConfig, type Settings } from '../lib/settings.ts';
import { MetricsStrip } from './MetricsStrip.tsx';
import { SpeedGauge } from './SpeedGauge.tsx';
import { ThroughputChart } from './ThroughputChart.tsx';

interface Props {
  settings: Settings;
  onComplete: (r: BenchmarkResult) => void;
  onOpenSettings: () => void;
}

export function SpeedtestView({ settings, onComplete, onOpenSettings }: Props) {
  const { state, start, cancel } = useBenchmark(onComplete);
  const blocker = missingConfig(settings);
  const live = state.live;
  const gaugeValue = state.status === 'done' && state.result ? state.result.metrics.decodeTps : (live?.liveTps ?? 0);
  const caption =
    state.status === 'running'
      ? live
        ? live.runs > 1 ? `run ${live.run} of ${live.runs}` : `${live.outputTokens} tokens`
        : 'connecting…'
      : state.status === 'done' && state.result
        ? `decode · avg of ${state.result.runs} run${state.result.runs > 1 ? 's' : ''}`
        : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <button
          type="button"
          onClick={onOpenSettings}
          className="rounded-full border border-ink-700 bg-ink-900 px-4 py-1.5 font-mono text-slate-200 hover:border-accent"
        >
          {getProviderInfo(settings.provider).label} · {settings.model}
        </button>
        <span className="rounded-full border border-ink-700 px-3 py-1.5 text-slate-400">
          suite: {settings.suite} · {settings.runs}× run
        </span>
      </div>

      <SpeedGauge
        value={gaugeValue}
        max={state.scale}
        state={state.status === 'error' ? 'done' : state.status}
        caption={caption}
        onGo={() => start(settings)}
        onCancel={cancel}
        disabled={!!blocker}
      />

      <p className="sr-only" aria-live="polite">
        {state.status === 'running' && !live ? 'Test started. Waiting for the first token.' : ''}
        {state.status === 'done' && state.result
          ? `Test complete. ${Math.round(state.result.metrics.decodeTps)} tokens per second decode, first token after ${Math.round(state.result.metrics.ttftMs)} milliseconds.`
          : ''}
      </p>

      {blocker && state.status === 'idle' && (
        <p className="text-center text-sm text-amber-300">
          {blocker}.{' '}
          <button type="button" onClick={onOpenSettings} className="underline underline-offset-2 hover:text-amber-200">
            Open settings
          </button>
        </p>
      )}
      {state.status === 'error' && (
        <p role="alert" className="mx-auto max-w-2xl rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {state.error}
        </p>
      )}

      <MetricsStrip
        metrics={state.status === 'done' ? state.result?.metrics : undefined}
        live={live && state.status === 'running' ? { ...live, ttftMs: live.ttftMs } : undefined}
      />
      <ThroughputChart timeline={state.timeline} />

      {state.result?.text && (
        <details className="rounded-2xl border border-ink-700 bg-ink-900 p-4 text-sm">
          <summary className="cursor-pointer text-slate-400">Model output</summary>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap font-mono text-xs text-slate-300">{state.result.text}</pre>
        </details>
      )}
    </div>
  );
}
