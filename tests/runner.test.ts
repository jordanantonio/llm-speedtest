import { describe, expect, it } from 'vitest';
import { VirtualClock } from '../src/engine/clock.ts';
import { runBenchmark, type LiveUpdate } from '../src/engine/runner.ts';
import { mockProvider } from '../src/providers/mockProvider.ts';
import type { Provider } from '../src/providers/types.ts';
import { customSuite, getSuite } from '../src/suites/index.ts';

describe('runBenchmark', () => {
  it('profiles the demo provider end to end, deterministically', async () => {
    const go = async () => {
      const clock = new VirtualClock();
      return runBenchmark({ provider: mockProvider({ clock, seed: 3 }), model: 'medium', suite: getSuite('short'), runs: 3, clock });
    };
    const r = await go();
    expect(r).toMatchObject({ provider: 'demo', model: 'medium', suite: 'short', runs: 3 });
    expect(r.metrics.outputTokens).toBe(160);
    expect(r.metrics.ttftMs).toBeGreaterThan(300);
    expect(r.metrics.ttftMs).toBeLessThan(600);
    expect(r.metrics.decodeTps).toBeGreaterThan(45);
    expect(r.metrics.decodeTps).toBeLessThan(75);
    expect(r.metrics.costUsd).toBe(0);
    expect(r.timeline.at(-1)?.tokens).toBe(160);
    expect((await go()).metrics).toEqual(r.metrics);
  });

  it('emits live updates and a final done update per run', async () => {
    const clock = new VirtualClock();
    const updates: LiveUpdate[] = [];
    await runBenchmark({ provider: mockProvider({ clock, seed: 1 }), model: 'fast', suite: getSuite('short'), maxTokens: 10, runs: 2, clock, onUpdate: (u) => updates.push(u) });
    const done = updates.filter((u) => u.done);
    expect(done.map((u) => u.run)).toEqual([1, 2]);
    expect(updates.filter((u) => !u.done)).toHaveLength(20);
    expect(updates[0].ttftMs).toBe(updates[0].elapsedMs);
  });

  it('uses provider usage and pricing for cost', async () => {
    const clock = new VirtualClock();
    const provider: Provider = {
      id: 'openai',
      async *stream() {
        await clock.sleep(100);
        yield { type: 'text', text: 'hello' };
        await clock.sleep(50);
        yield { type: 'text', text: ' world' };
        yield { type: 'usage', inputTokens: 1000, outputTokens: 2 };
      },
    };
    const r = await runBenchmark({ provider, model: 'gpt-4o', suite: customSuite('hi'), clock });
    expect(r.metrics.ttftMs).toBe(100);
    expect(r.metrics.outputTokens).toBe(2);
    expect(r.metrics.costUsd).toBeCloseTo(0.00252, 6);
  });

  it('stops between runs when aborted', async () => {
    const ac = new AbortController();
    ac.abort(new Error('cancelled'));
    await expect(runBenchmark({ provider: mockProvider({ clock: new VirtualClock() }), model: 'fast', suite: getSuite('short'), signal: ac.signal })).rejects.toThrow('cancelled');
  });
});

describe('per-chunk token counts', () => {
  it('uses exact counts from the provider so uniform streams show zero jitter', async () => {
    const clock = new VirtualClock();
    const provider: Provider = {
      id: 'demo',
      async *stream() {
        for (const w of [' a', ' considerably', ' longer', ' word']) {
          await clock.sleep(10);
          yield { type: 'text', text: w, tokens: 1 };
        }
      },
    };
    const r = await runBenchmark({ provider, model: 'x', suite: customSuite('hi'), clock });
    expect(r.metrics.outputTokens).toBe(4);
    expect(r.metrics.jitterMs).toBe(0);
  });
});

describe('timeouts', () => {
  const hanging: Provider = {
    id: 'demo',
    async *stream(_req, signal) {
      yield { type: 'text', text: 'first' };
      await new Promise((_, reject) => signal?.addEventListener('abort', () => reject(signal.reason), { once: true }));
    },
  };

  it('aborts a stalled stream with a clear error', async () => {
    await expect(runBenchmark({ provider: hanging, model: 'x', suite: customSuite('hi'), timeoutMs: 30 })).rejects.toThrow('Request timed out after 30 ms');
  });

  it('keeps the user cancellation reason', async () => {
    const ac = new AbortController();
    setTimeout(() => ac.abort(new Error('user stop')), 10);
    await expect(runBenchmark({ provider: hanging, model: 'x', suite: customSuite('hi'), timeoutMs: 5000, signal: ac.signal })).rejects.toThrow('user stop');
  });
});

describe('warmup', () => {
  it('runs unmeasured warmups first and reports them as run 0', async () => {
    const clock = new VirtualClock();
    const runs: number[] = [];
    const r = await runBenchmark({
      provider: mockProvider({ clock, seed: 1 }), model: 'fast', suite: getSuite('short'), maxTokens: 5, runs: 2, warmup: 2, clock,
      onUpdate: (u) => u.done && runs.push(u.run),
    });
    expect(runs).toEqual([0, 0, 1, 2]);
    expect(r.runs).toBe(2);
  });
});

describe('concurrency', () => {
  it('sends runs in parallel waves', async () => {
    const elapsed = async (concurrency: number) => {
      const clock = new VirtualClock();
      const r = await runBenchmark({ provider: mockProvider({ clock, seed: 9 }), model: 'medium', suite: getSuite('short'), maxTokens: 20, runs: 4, concurrency, clock });
      expect(r.runs).toBe(4);
      return clock.now();
    };
    const serial = await elapsed(1);
    const parallel = await elapsed(4);
    const waves = await elapsed(2);
    expect(parallel).toBeLessThan(serial / 3);
    expect(waves).toBeGreaterThan(parallel);
    expect(waves).toBeLessThan(serial);
  });
});
