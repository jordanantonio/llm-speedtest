import { readLines } from './sse.ts';

/** Parse newline-delimited JSON, skipping blank lines. */
export async function* parseNDJSON<T = unknown>(body: AsyncIterable<Uint8Array>): AsyncGenerator<T> {
  for await (const line of readLines(body)) {
    if (line.trim()) yield JSON.parse(line) as T;
  }
}
