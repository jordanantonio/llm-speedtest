/** One point on the token-arrival timeline, relative to request start. */
export interface TimelinePoint {
  /** Milliseconds since the request was sent. */
  t: number;
  /** Cumulative output tokens received so far. */
  tokens: number;
}

/** Metrics for a single streamed completion. */
export interface RunMetrics {
  /** Time to first token, ms. */
  ttftMs: number;
  /** Request start to last token, ms. */
  totalMs: number;
  /** First token to last token, ms. */
  decodeMs: number;
  inputTokens: number;
  outputTokens: number;
  /** Time per output token after the first, ms/token. */
  tpotMs: number;
  /** Output tokens / total time, tokens/sec. */
  throughputTps: number;
  /** Output tokens after the first / decode time, tokens/sec. */
  decodeTps: number;
  itlP50Ms: number;
  itlP95Ms: number;
  itlP99Ms: number;
  /** Standard deviation of inter-token latency, ms. */
  jitterMs: number;
  /** Estimated USD cost of this request (0 when unknown). */
  costUsd: number;
  /** Estimated blended USD per 1M tokens at this run's input/output mix. */
  costPer1M: number;
}

export interface RunResult {
  provider: string;
  model: string;
  suite: string;
  startedAt: string;
  metrics: RunMetrics;
  timeline: TimelinePoint[];
  text: string;
}

/** One target's result, averaged over one or more runs. */
export interface BenchmarkResult {
  provider: string;
  model: string;
  suite: string;
  startedAt: string;
  runs: number;
  /** Mean of each metric across runs. */
  metrics: RunMetrics;
  /** Run-to-run standard deviation of the headline metrics. */
  stdev: { ttftMs: number; decodeTps: number };
  /** Timeline of the most representative run. */
  timeline: TimelinePoint[];
  text: string;
}
