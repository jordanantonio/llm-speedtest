import { describe, expect, it } from 'vitest';
import { VirtualClock } from '../src/engine/clock.ts';
import { runRace } from '../src/engine/race.ts';
import { mockProvider } from '../src/providers/mockProvider.ts';
import type { Provider } from '../src/providers/types.ts';
import { getSuite } from '../src/suites/index.ts';

describe('runRace', () => {
  it('ranks targets by end-to-end throughput and keeps failures', async () => {
    const clock = new VirtualClock();
    const demo = mockProvider({ clock, seed: 5 });
    const broken: Provider = {
      id: 'openai',
      // eslint-disable-next-line require-yield
      async *stream() {
        throw new Error('HTTP 401');
      },
    };
    const seen = new Set<string>();
    const entries = await runRace(
      [
        { provider: demo, model: 'slow' },
        { provider: broken, model: 'gpt-4o' },
        { provider: demo, model: 'fast' },
        { provider: demo, model: 'medium' },
      ],
      { suite: getSuite('short'), maxTokens: 40, clock, onUpdate: (t) => seen.add(t) },
    );
    expect(entries.map((e) => [e.target, e.place])).toEqual([
      ['demo:fast', 1],
      ['demo:medium', 2],
      ['demo:slow', 3],
      ['openai:gpt-4o', undefined],
    ]);
    expect(entries[3].error).toBe('HTTP 401');
    expect([...seen].sort()).toEqual(['demo:fast', 'demo:medium', 'demo:slow']);
  });
});
