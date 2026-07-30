import { describe, expect, it } from 'vitest';
import { parseSSE, readLines } from '../src/providers/sse.ts';
import { bytes } from './helpers.ts';

async function collect<T>(it: AsyncIterable<T>): Promise<T[]> {
  const out: T[] = [];
  for await (const x of it) out.push(x);
  return out;
}

describe('readLines', () => {
  it('splits across chunk boundaries and strips CR', async () => {
    expect(await collect(readLines(bytes(['ab', 'c\r\nde', 'f\n', 'tail'])))).toEqual(['abc', 'def', 'tail']);
  });

  it('keeps multi-byte characters split between chunks intact', async () => {
    const enc = new TextEncoder().encode('héllo\n');
    async function* split() {
      yield enc.slice(0, 2);
      yield enc.slice(2);
    }
    expect(await collect(readLines(split()))).toEqual(['héllo']);
  });
});

describe('parseSSE', () => {
  it('parses events, multi-line data and ignores comments', async () => {
    const msgs = await collect(
      parseSSE(bytes([': keep-alive\n', 'event: delta\ndata: {"a":1}\n\n', 'data: line1\ndata: line2\n\n', 'data:[DONE]\n\n'])),
    );
    expect(msgs).toEqual([
      { event: 'delta', data: '{"a":1}' },
      { event: undefined, data: 'line1\nline2' },
      { event: undefined, data: '[DONE]' },
    ]);
  });

  it('flushes a final message without trailing blank line', async () => {
    expect(await collect(parseSSE(bytes(['data: last'])))).toEqual([{ event: undefined, data: 'last' }]);
  });
});
