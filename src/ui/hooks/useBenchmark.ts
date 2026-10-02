import { useCallback, useEffect, useRef, useState } from 'react';
import { runBenchmark, type LiveUpdate } from '../../engine/runner.ts';
import type { BenchmarkResult, TimelinePoint } from '../../engine/types.ts';
import { createProvider } from '../../providers/registry.ts';
import { customSuite, getSuite, type PromptSuite } from '../../suites/index.ts';
import type { GaugeState } from '../components/SpeedGauge.tsx';
import { explainError } from '../lib/errors.ts';
import { pickScale } from '../lib/gauge.ts';
import type { Settings } from '../lib/settings.ts';

export function suiteFor(s: Settings): PromptSuite {
  return s.suite === 'custom' ? customSuite(s.customPrompt || 'Say hello.', s.maxTokens) : getSuite(s.suite);
}

export function providerFor(s: Settings, id: string) {
  return createProvider(id, { apiKey: s.keys[id] || undefined, baseUrl: s.baseUrls[id] || undefined });
}

export interface BenchState {
  status: GaugeState;
  live?: LiveUpdate;
  timeline: TimelinePoint[];
  result?: BenchmarkResult;
  error?: string;
  /** Gauge full scale; only grows during a run so the needle never jumps backwards. */
  scale: number;
}

const INITIAL: BenchState = { status: 'idle', timeline: [], scale: 100 };

export function useBenchmark(onComplete: (r: BenchmarkResult) => void) {
  const [state, setState] = useState<BenchState>(INITIAL);
  const abortRef = useRef<AbortController | null>(null);
  const pending = useRef<{ live?: LiveUpdate; points: TimelinePoint[]; newRun: boolean }>({ points: [], newRun: false });
  const frame = useRef(0);

  // Batch per-token updates into one React render per animation frame.
  const flush = useCallback(() => {
    frame.current = 0;
    const p = pending.current;
    pending.current = { points: [], newRun: false };
    setState((s) => {
      const timeline = p.newRun ? p.points : s.timeline.concat(p.points);
      const live = p.live ?? s.live;
      return { ...s, live, timeline, scale: Math.max(s.scale, pickScale(live?.liveTps ?? 0)) };
    });
  }, []);

  const start = useCallback(
    async (settings: Settings) => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setState({ ...INITIAL, status: 'running', scale: 50 });
      let lastRun = 0;
      try {
        const suite = suiteFor(settings);
        const result = await runBenchmark({
          provider: providerFor(settings, settings.provider),
          model: settings.model,
          suite,
          runs: settings.runs,
          warmup: settings.warmup,
          concurrency: settings.concurrency,
          timeoutMs: settings.timeoutSec * 1000,
          maxTokens: settings.maxTokens ?? suite.maxTokens,
          signal: ac.signal,
          onUpdate: (u) => {
            const p = pending.current;
            if (u.run !== lastRun) {
              lastRun = u.run;
              p.newRun = true;
              p.points = [];
            }
            p.live = u;
            if (u.point) p.points.push(u.point);
            if (!frame.current) frame.current = requestAnimationFrame(flush);
          },
        });
        if (ac.signal.aborted) return;
        cancelAnimationFrame(frame.current);
        frame.current = 0;
        setState((s) => ({ ...s, status: 'done', result, timeline: result.timeline, scale: Math.max(s.scale, pickScale(result.metrics.decodeTps)) }));
        onComplete(result);
      } catch (err) {
        if (ac.signal.aborted) {
          setState((s) => ({ ...s, status: 'idle' }));
          return;
        }
        setState((s) => ({ ...s, status: 'error', error: explainError(err instanceof Error ? err.message : String(err), settings.provider) }));
      }
    },
    [flush, onComplete],
  );

  const cancel = useCallback(() => abortRef.current?.abort(new Error('Cancelled')), []);

  useEffect(() => () => {
    abortRef.current?.abort();
    cancelAnimationFrame(frame.current);
  }, []);

  return { state, start, cancel };
}
