import { describe, expect, it } from 'vitest';
import { VirtualClock } from '../src/engine/clock.ts';
import { StreamProfiler } from '../src/engine/profiler.ts';

async function profile(gaps: number[], tokensPerChunk = 1) {
  const clock = new VirtualClock();
  const p = new StreamProfiler(clock);
  p.begin();
  for (const gap of gaps) {
    await clock.sleep(gap);
    p.onChunk('x', tokensPerChunk);
  }
  return { p, clock };
}

describe('StreamProfiler', () => {
  it('computes TTFT, TPOT, throughput and decode rate', async () => {
    // tokens arriving in (now - window, now]; first token after 200ms, then 10 tokens 20ms apart
    const { p } = await profile([200, ...Array(10).fill(20)]);
    const { metrics, timeline } = p.finish();
    expect(metrics.ttftMs).toBe(200);
    expect(metrics.totalMs).toBe(400);
    expect(metrics.decodeMs).toBe(200);
    expect(metrics.outputTokens).toBe(11);
    expect(metrics.tpotMs).toBe(20);
    expect(metrics.decodeTps).toBe(50);
    expect(metrics.throughputTps).toBe(27.5);
    expect(timeline).toHaveLength(11);
    expect(timeline.at(-1)).toEqual({ t: 400, tokens: 11 });
  });

  it('uniform arrivals have zero jitter and equal ITL percentiles', async () => {
    const { p } = await profile([100, 10, 10, 10, 10]);
    const { metrics } = p.finish();
    expect(metrics.jitterMs).toBe(0);
    expect(metrics.itlP50Ms).toBe(10);
    expect(metrics.itlP99Ms).toBe(10);
  });

  it('captures tail latency and jitter for bursty streams', async () => {
    const { p } = await profile([50, 10, 10, 10, 10, 10, 10, 10, 10, 10, 200]);
    const { metrics } = p.finish();
    expect(metrics.itlP50Ms).toBe(10);
    expect(metrics.itlP95Ms).toBeGreaterThan(100);
    expect(metrics.jitterMs).toBeCloseTo(57, 0);
  });

  it('normalizes ITL by tokens per chunk', async () => {
    const { p } = await profile([100, 40, 40], 4);
    expect(p.finish().metrics.itlP50Ms).toBe(10);
  });

  it('rescales estimates to provider-reported usage and prices the run', async () => {
    const { p } = await profile([100, 10, 10, 10]);
    const { metrics, timeline } = p.finish(
      { inputTokens: 1000, outputTokens: 8 },
      { inputPer1M: 1, outputPer1M: 4 },
    );
    expect(metrics.outputTokens).toBe(8);
    expect(timeline.at(-1)?.tokens).toBe(8);
    expect(metrics.itlP50Ms).toBe(5);
    expect(metrics.costUsd).toBeCloseTo(0.001032, 6);
    expect(metrics.costPer1M).toBeCloseTo(1.0238, 3);
  });

  it('handles an empty stream', async () => {
    const clock = new VirtualClock();
    const p = new StreamProfiler(clock);
    p.begin();
    await clock.sleep(300);
    p.onChunk('');
    const { metrics } = p.finish();
    expect(metrics.ttftMs).toBe(300);
    expect(metrics.outputTokens).toBe(0);
    expect(metrics.decodeTps).toBe(0);
    expect(metrics.tpotMs).toBe(0);
  });

  it('reports live tokens/sec over a trailing window', async () => {
    const { p } = await profile([100, ...Array(20).fill(50)]);
    expect(p.liveTps(1000)).toBeCloseTo(20, 0);
  });
});
