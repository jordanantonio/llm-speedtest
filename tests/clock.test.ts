import { describe, expect, it } from 'vitest';
import { VirtualClock } from '../src/engine/clock.ts';

describe('VirtualClock', () => {
  it('interleaves concurrent sleepers in time order', async () => {
    const clock = new VirtualClock();
    const log: string[] = [];
    const worker = async (name: string, gap: number) => {
      for (let i = 0; i < 3; i++) {
        await clock.sleep(gap);
        log.push(`${name}@${clock.now()}`);
      }
    };
    await Promise.all([worker('a', 10), worker('b', 25)]);
    expect(log).toEqual(['a@10', 'a@20', 'b@25', 'a@30', 'b@50', 'b@75']);
  });
});
