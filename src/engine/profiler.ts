import { realClock, type Clock } from './clock.ts';
import { stddev, percentile } from './stats.ts';
import { estimateTokens } from './tokens.ts';
import type { RunMetrics, TimelinePoint } from './types.ts';

export interface Usage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface Pricing {
  /** USD per 1M input tokens. */
  inputPer1M: number;
  /** USD per 1M output tokens. */
  outputPer1M: number;
}

interface Chunk {
  t: number;
  tokens: number;
}

/** Records chunk arrival times for one streamed completion and turns them into metrics. */
export class StreamProfiler {
  private startedAt = 0;
  private chunks: Chunk[] = [];
  private total = 0;
  private readonly clock: Clock;

  constructor(clock: Clock = realClock) {
    this.clock = clock;
  }

  begin(): void {
    this.startedAt = this.clock.now();
    this.chunks = [];
    this.total = 0;
  }

  /** Ms since begin(). */
  elapsed(): number {
    return this.clock.now() - this.startedAt;
  }

  /** Record a streamed text delta. Empty deltas are ignored. */
  onChunk(text: string, tokens = estimateTokens(text)): TimelinePoint | undefined {
    if (tokens <= 0) return undefined;
    const t = this.elapsed();
    this.chunks.push({ t, tokens });
    this.total += tokens;
    return { t, tokens: this.total };
  }

  get outputTokens(): number {
    return this.total;
  }

  get timeline(): TimelinePoint[] {
    let sum = 0;
    return this.chunks.map((c) => ({ t: c.t, tokens: (sum += c.tokens) }));
  }

  /** Tokens/sec over the trailing window, for live gauges. */
  liveTps(windowMs = 1000): number {
    if (this.chunks.length === 0) return 0;
    const now = this.elapsed();
    const from = Math.max(now - windowMs, this.chunks[0].t);
    // count tokens arriving in (from, now] so the boundary chunk is not double counted
    let tokens = 0;
    for (let i = this.chunks.length - 1; i >= 0 && this.chunks[i].t > from; i--) tokens += this.chunks[i].tokens;
    const span = now - from;
    return span > 0 ? (tokens / span) * 1000 : 0;
  }

  finish(usage: Usage = {}, pricing?: Pricing): { metrics: RunMetrics; timeline: TimelinePoint[] } {
    const totalMs = this.elapsed();
    const estimated = this.total;
    const outputTokens = usage.outputTokens ?? estimated;
    const inputTokens = usage.inputTokens ?? 0;
    // Provider-reported totals are authoritative; rescale per-chunk estimates to match.
    const scale = estimated > 0 ? outputTokens / estimated : 1;

    const timeline = this.timeline.map((p) => ({ t: p.t, tokens: round(p.tokens * scale) }));
    const first = this.chunks[0];
    const last = this.chunks[this.chunks.length - 1];
    const ttftMs = first ? first.t : totalMs;
    const decodeMs = first && last ? last.t - first.t : 0;

    const itl: number[] = [];
    for (let i = 1; i < this.chunks.length; i++) {
      itl.push((this.chunks[i].t - this.chunks[i - 1].t) / (this.chunks[i].tokens * scale));
    }

    const decodeTokens = Math.max(0, outputTokens - (first ? first.tokens * scale : 0));
    const costUsd = pricing
      ? (inputTokens * pricing.inputPer1M + outputTokens * pricing.outputPer1M) / 1e6
      : 0;

    const metrics: RunMetrics = {
      ttftMs: round(ttftMs),
      totalMs: round(totalMs),
      decodeMs: round(decodeMs),
      inputTokens,
      outputTokens,
      tpotMs: decodeTokens > 0 ? round(decodeMs / decodeTokens) : 0,
      throughputTps: totalMs > 0 ? round((outputTokens / totalMs) * 1000) : 0,
      decodeTps: decodeMs > 0 ? round((decodeTokens / decodeMs) * 1000) : 0,
      itlP50Ms: round(percentile(itl, 50)),
      itlP95Ms: round(percentile(itl, 95)),
      itlP99Ms: round(percentile(itl, 99)),
      jitterMs: round(stddev(itl)),
      costUsd: round(costUsd, 6),
      costPer1M: inputTokens + outputTokens > 0 ? round((costUsd / (inputTokens + outputTokens)) * 1e6, 4) : 0,
    };
    return { metrics, timeline };
  }
}

function round(x: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(x * f) / f;
}
