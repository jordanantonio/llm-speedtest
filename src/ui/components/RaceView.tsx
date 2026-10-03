import { useCallback, useEffect, useRef, useState } from 'react';
import { runRace, type RaceEntry } from '../../engine/race.ts';
import type { LiveUpdate } from '../../engine/runner.ts';
import type { BenchmarkResult } from '../../engine/types.ts';
import { getProviderInfo, parseTarget, PROVIDERS } from '../../providers/registry.ts';
import { providerFor, suiteFor } from '../hooks/useBenchmark.ts';
import { explainError } from '../lib/errors.ts';
import { fmtCost, fmtMs, fmtTps } from '../lib/format.ts';
import { missingConfig, type Settings } from '../lib/settings.ts';

interface Props {
  settings: Settings;
  onSettings: (s: Settings) => void;
  onComplete: (r: BenchmarkResult) => void;
}

const LANE_COLORS = ['#22d3ee', '#a78bfa', '#f472b6', '#fbbf24'];
const PODIUM = [
  { place: 2, h: 'h-20', medal: '🥈' },
  { place: 1, h: 'h-28', medal: '🥇' },
  { place: 3, h: 'h-14', medal: '🥉' },
];

export function RaceView({ settings, onSettings, onComplete }: Props) {
  const targets = settings.raceTargets;
  const [live, setLive] = useState<Record<string, LiveUpdate>>({});
  const [entries, setEntries] = useState<RaceEntry[] | null>(null);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const pending = useRef<Record<string, LiveUpdate>>({});
  const frame = useRef(0);

  const suite = suiteFor(settings);
  const maxTokens = settings.maxTokens ?? suite.maxTokens;
  const unique = new Set(targets).size === targets.length;
  const blocker = targets.map((t) => missingConfig(settings, parseTarget(t).provider)).find(Boolean) ?? (unique ? undefined : 'Each target must be different');

  const setTargets = (next: string[]) => onSettings({ ...settings, raceTargets: next });
  const updateTarget = (i: number, provider: string, model: string) => setTargets(targets.map((t, j) => (j === i ? `${provider}:${model}` : t)));

  const start = useCallback(async () => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setRunning(true);
    setEntries(null);
    setLive({});
    pending.current = {};
    const result = await runRace(
      targets.map((t) => {
        const { provider, model } = parseTarget(t);
        return { provider: providerFor(settings, provider), model };
      }),
      {
        suite,
        runs: settings.runs,
        warmup: settings.warmup,
        concurrency: settings.concurrency,
        timeoutMs: settings.timeoutSec * 1000,
        maxTokens,
        signal: ac.signal,
        onUpdate: (label, u) => {
          pending.current[label] = u;
          if (!frame.current) {
            frame.current = requestAnimationFrame(() => {
              frame.current = 0;
              setLive((l) => ({ ...l, ...pending.current }));
            });
          }
        },
      },
    );
    if (ac.signal.aborted) return;
    setRunning(false);
    setEntries(result);
    for (const e of result) if (e.result) onComplete(e.result);
  }, [targets, settings, suite, maxTokens, onComplete]);

  const cancel = () => {
    abortRef.current?.abort(new Error('Cancelled'));
    setRunning(false);
  };

  useEffect(() => () => abortRef.current?.abort(), []);

  const ranked = entries?.filter((e) => e.place) ?? [];

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-2xl border border-ink-700 bg-ink-900 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Racers</h2>
          <span className="text-xs text-slate-500">suite: {suite.id} · {maxTokens} max tokens · {settings.runs}× run</span>
        </div>
        {targets.map((t, i) => {
          const { provider, model } = parseTarget(t);
          const l = live[t];
          const done = l?.done && l.run === l.runs;
          const err = entries?.find((e) => e.target === t)?.error;
          return (
            <div key={i} className="grid grid-cols-[auto_9rem_1fr_auto] items-center gap-2">
              <span className="size-3 rounded-full" style={{ background: LANE_COLORS[i] }} aria-hidden="true" />
              <select
                aria-label={`Racer ${i + 1} provider`}
                disabled={running}
                className="rounded-lg border border-ink-700 bg-ink-950 px-2 py-1.5 text-sm"
                value={provider}
                onChange={(e) => updateTarget(i, e.target.value, getProviderInfo(e.target.value).defaultModel)}
              >
                {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
              <div className="relative">
                <input
                  aria-label={`Racer ${i + 1} model`}
                  disabled={running}
                  className="w-full rounded-lg border border-ink-700 bg-ink-950 px-3 py-1.5 font-mono text-sm"
                  value={model}
                  onChange={(e) => updateTarget(i, provider, e.target.value)}
                />
                <div className="pointer-events-none absolute inset-x-0 -bottom-1 h-1 overflow-hidden rounded-full bg-ink-800">
                  <div
                    className="h-full transition-[width] duration-150"
                    style={{ width: `${done ? 100 : Math.min(100, ((l?.outputTokens ?? 0) / maxTokens) * 100)}%`, background: LANE_COLORS[i] }}
                  />
                </div>
              </div>
              <div className="flex w-36 items-center justify-end gap-2 font-mono text-xs tabular-nums">
                {err ? (
                  <span className="truncate text-red-300" title={err}>failed</span>
                ) : l ? (
                  <span className={done ? 'text-emerald-300' : 'text-slate-300'}>{fmtTps(l.liveTps)} tok/s</span>
                ) : running ? (
                  <span className="text-slate-500">waiting…</span>
                ) : null}
                {targets.length > 2 && !running && (
                  <button type="button" aria-label={`Remove racer ${i + 1}`} onClick={() => setTargets(targets.filter((_, j) => j !== i))} className="text-slate-500 hover:text-red-300">
                    ✕
                  </button>
                )}
              </div>
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {targets.length < 4 && !running && (
            <button type="button" onClick={() => setTargets([...targets, 'demo:slow'])} className="rounded-full border border-dashed border-ink-700 px-4 py-1.5 text-sm text-slate-400 hover:border-accent hover:text-white">
              + Add racer
            </button>
          )}
          <span className="flex-1" />
          {blocker && <span className="text-sm text-amber-300">{blocker}</span>}
          {running ? (
            <button type="button" onClick={cancel} className="rounded-full border border-ink-700 px-5 py-2 text-sm hover:border-red-400 hover:text-red-300">Stop</button>
          ) : (
            <button type="button" onClick={start} disabled={!!blocker} className="rounded-full bg-accent px-6 py-2 text-sm font-bold tracking-widest text-ink-950 hover:brightness-110 disabled:opacity-40">
              START RACE
            </button>
          )}
        </div>
      </section>

      <p className="sr-only" aria-live="polite">
        {running ? 'Race started.' : ranked.length ? `Race finished. Winner: ${ranked[0].target}.` : ''}
      </p>

      {ranked.length > 0 && (
        <section aria-label="Podium" className="flex items-end justify-center gap-3 pt-4">
          {PODIUM.map(({ place, h, medal }) => {
            const e = ranked.find((x) => x.place === place);
            if (!e) return null;
            return (
              <div key={place} className="flex w-36 flex-col items-center gap-2 text-center">
                <span className="text-3xl" aria-hidden="true">{medal}</span>
                <span className="w-full truncate font-mono text-xs text-slate-300" title={e.target}>{e.target}</span>
                <span className="font-mono text-lg text-white">{fmtTps(e.result!.metrics.throughputTps)} <span className="text-xs text-slate-500">tok/s</span></span>
                <div className={`${h} w-full rounded-t-xl border border-b-0 border-ink-700 bg-gradient-to-b from-accent/30 to-ink-900`} />
              </div>
            );
          })}
        </section>
      )}

      {entries && (
        <div className="overflow-x-auto rounded-2xl border border-ink-700">
          <table className="w-full text-sm">
            <thead className="bg-ink-900 text-left text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                {['#', 'Target', 'E2E tok/s', 'Decode tok/s', 'TTFT', 'p95 ITL', 'Jitter', 'Total', 'Cost'].map((h) => (
                  <th key={h} className="px-3 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {entries.map((e) => (
                <tr key={e.target} className="border-t border-ink-800">
                  <td className="px-3 py-2 text-slate-400">{e.place ?? '—'}</td>
                  <td className="px-3 py-2 text-slate-200">{e.target}</td>
                  {e.result ? (
                    <>
                      <td className="px-3 py-2">{fmtTps(e.result.metrics.throughputTps)}</td>
                      <td className="px-3 py-2">{fmtTps(e.result.metrics.decodeTps)}</td>
                      <td className="px-3 py-2">{fmtMs(e.result.metrics.ttftMs)}</td>
                      <td className="px-3 py-2">{fmtMs(e.result.metrics.itlP95Ms)}</td>
                      <td className="px-3 py-2">{fmtMs(e.result.metrics.jitterMs)}</td>
                      <td className="px-3 py-2">{fmtMs(e.result.metrics.totalMs)}</td>
                      <td className="px-3 py-2">{fmtCost(e.result.metrics.costUsd)}</td>
                    </>
                  ) : (
                    <td colSpan={7} className="px-3 py-2 font-sans text-red-300">{explainError(e.error ?? 'failed', e.target.split(':')[0])}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
