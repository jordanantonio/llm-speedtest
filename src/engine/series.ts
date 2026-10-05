import type { TimelinePoint } from './types.ts';

export interface SeriesPoint {
  /** Bucket end time, ms since request start. */
  t: number;
  /** Tokens/sec within the bucket. */
  tps: number;
}

/** Bucket a cumulative timeline into evenly spaced tokens/sec samples (starting at first token). */
export function throughputSeries(timeline: readonly TimelinePoint[], buckets = 40): SeriesPoint[] {
  if (timeline.length < 2 || buckets < 1) return [];
  const start = timeline[0].t;
  const end = timeline[timeline.length - 1].t;
  const span = end - start;
  if (span <= 0) return [];
  const width = span / buckets;
  const out: SeriesPoint[] = [];
  let i = 1;
  for (let b = 1; b <= buckets; b++) {
    const until = start + width * b;
    let tokens = 0;
    for (; i < timeline.length && timeline[i].t <= until + 1e-9; i++) tokens += timeline[i].tokens - timeline[i - 1].tokens;
    out.push({ t: until, tps: (tokens / width) * 1000 });
  }
  return out;
}

/**
 * Bucket count that keeps ~8 tokens per bucket, so integer token arrivals
 * don't alias into a zig-zag line, clamped to [min, max].
 */
export function autoBuckets(timeline: readonly TimelinePoint[], min = 8, max = 48): number {
  const tokens = (timeline.at(-1)?.tokens ?? 0) - (timeline[0]?.tokens ?? 0);
  return Math.max(min, Math.min(max, Math.floor(tokens / 8)));
}

/** Inter-token gaps (ms per token) for each arrival after the first. */
export function itlSeries(timeline: readonly TimelinePoint[]): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  for (let i = 1; i < timeline.length; i++) {
    const dTok = timeline[i].tokens - timeline[i - 1].tokens;
    if (dTok > 0) out.push({ t: timeline[i].t, tps: (timeline[i].t - timeline[i - 1].t) / dTok });
  }
  return out;
}
