import { describe, expect, it } from 'vitest';
import { VirtualClock } from '../src/engine/clock.ts';
import { mockProvider, mulberry32 } from '../src/providers/mockProvider.ts';
import type { StreamEvent } from '../src/providers/types.ts';

async function stream(model: string, seed = 1, maxTokens = 100) {
  const clock = new VirtualClock();
  const events: { t: number; e: StreamEvent }[] = [];
  for await (const e of mockProvider({ clock, seed }).stream({ model, prompt: 'hello world', maxTokens })) {
    events.push({ t: clock.now(), e });
  }
  return events;
}

describe('mockProvider', () => {
  it('is deterministic for a given seed', async () => {
    expect(await stream('jittery', 7)).toEqual(await stream('jittery', 7));
    expect(await stream('jittery', 7)).not.toEqual(await stream('jittery', 8));
  });

  it('respects maxTokens and reports usage', async () => {
    const events = await stream('fast', 1, 20);
    expect(events.filter((x) => x.e.type === 'text')).toHaveLength(20);
    expect(events.at(-1)?.e).toEqual({ type: 'usage', inputTokens: 3, outputTokens: 20 });
  });

  it('profiles produce clearly different speeds', async () => {
    const duration = async (m: string) => (await stream(m)).at(-1)!.t;
    const fast = await duration('fast');
    const slow = await duration('slow');
    expect(fast).toBeLessThan(1500);
    expect(slow).toBeGreaterThan(5000);
  });

  it('long prompts take longer to the first token (prefill)', async () => {
    const ttft = async (prompt: string) => {
      const clock = new VirtualClock();
      for await (const _ of mockProvider({ clock, seed: 1 }).stream({ model: 'medium', prompt, maxTokens: 1 })) {
        void _;
        return clock.now();
      }
      return 0;
    };
    expect(await ttft('x'.repeat(16000))).toBeGreaterThan((await ttft('hi')) + 400);
  });

  it('stops when aborted', async () => {
    const ac = new AbortController();
    const it = mockProvider({ clock: new VirtualClock(), seed: 1 }).stream({ model: 'fast', prompt: 'p', maxTokens: 50 }, ac.signal);
    let n = 0;
    const run = async () => {
      for await (const _ of it) {
        void _;
        if (++n === 3) ac.abort(new Error('stop'));
      }
    };
    await expect(run()).rejects.toThrow('stop');
    expect(n).toBe(3);
  });

  it('mulberry32 stays in [0, 1)', () => {
    const r = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const x = r();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});
