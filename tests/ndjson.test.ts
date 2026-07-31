import { describe, expect, it } from 'vitest';
import { parseNDJSON } from '../src/providers/ndjson.ts';
import { bytes } from './helpers.ts';

describe('parseNDJSON', () => {
  it('parses objects split across chunks and skips blank lines', async () => {
    const out: unknown[] = [];
    for await (const x of parseNDJSON(bytes(['{"a":', '1}\n\n{"b":2}\n', '{"c":3}']))) out.push(x);
    expect(out).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });

  it('throws on malformed lines', async () => {
    const run = async () => {
      for await (const _ of parseNDJSON(bytes(['nope\n']))) void _;
    };
    await expect(run()).rejects.toThrow();
  });
});
