import { realClock, type Clock } from '../engine/clock.ts';
import { estimateTokens } from '../engine/tokens.ts';
import type { ChatRequest, Provider, StreamEvent } from './types.ts';

export interface MockProfile {
  /** Mean time to first token for a tiny prompt, ms. */
  ttftMs: number;
  /** Extra prefill time per 1K prompt tokens, ms (long prompts get slower first tokens). */
  prefillMsPer1K: number;
  /** Mean decode speed, tokens/sec. */
  tps: number;
  /** Relative spread of each inter-token gap, 0..1. */
  jitter: number;
  /** Chance per token of a stall (simulates batching hiccups / network buffering). */
  stallChance?: number;
  stallMs?: number;
}

export const MOCK_PROFILES = {
  fast: { ttftMs: 180, prefillMsPer1K: 60, tps: 140, jitter: 0.15 },
  medium: { ttftMs: 450, prefillMsPer1K: 150, tps: 60, jitter: 0.25 },
  slow: { ttftMs: 1200, prefillMsPer1K: 500, tps: 18, jitter: 0.3 },
  jittery: { ttftMs: 600, prefillMsPer1K: 200, tps: 45, jitter: 0.9, stallChance: 0.04, stallMs: 400 },
} satisfies Record<string, MockProfile>;

export type MockProfileName = keyof typeof MOCK_PROFILES;

const WORDS = (
  'Large language model inference speed depends on two phases. Prefill processes the whole prompt in ' +
  'parallel and sets the time to first token. Decode then emits one token at a time, so memory ' +
  'bandwidth and batch size bound tokens per second. Network buffering, queueing and speculative ' +
  'decoding all show up as jitter between tokens.'
).split(/(?=\s)/);

/** Small seeded PRNG so simulated runs are reproducible. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MockOptions {
  clock?: Clock;
  seed?: number;
  /** Cap on simulated output length so demos finish quickly. */
  maxOutputTokens?: number;
}

/** Simulated streaming provider. The model name picks the profile (fast/medium/slow/jittery). */
export function mockProvider(opts: MockOptions = {}): Provider {
  const clock = opts.clock ?? realClock;
  let seed = opts.seed ?? Date.now();
  return {
    id: 'demo',
    async *stream(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
      const profile: MockProfile = MOCK_PROFILES[req.model as MockProfileName] ?? MOCK_PROFILES.medium;
      const rand = mulberry32(seed++);
      const spread = (base: number, j: number) => Math.max(0.5, base * (1 + j * (rand() * 2 - 1)));
      const n = Math.min(req.maxTokens, opts.maxOutputTokens ?? 160);

      const inputTokens = estimateTokens(req.prompt + (req.system ?? ''));
      await clock.sleep(spread(profile.ttftMs + (inputTokens / 1000) * profile.prefillMsPer1K, 0.2), signal);
      for (let i = 0; i < n; i++) {
        if (i > 0) {
          let gap = spread(1000 / profile.tps, profile.jitter);
          if (profile.stallChance && rand() < profile.stallChance) gap += profile.stallMs ?? 0;
          await clock.sleep(gap, signal);
        }
        yield { type: 'text', text: WORDS[i % WORDS.length], tokens: 1 };
      }
      yield { type: 'usage', inputTokens, outputTokens: n };
    },
  };
}
